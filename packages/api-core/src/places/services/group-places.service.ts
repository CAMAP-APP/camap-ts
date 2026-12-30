import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { Coordinates, GeocodingResult, PostalAddress } from '../../geocoding/geocoding.interfaces';
import { GeocodingService } from '../../geocoding/geocoding.service';
import { isSameAddress } from '../../geocoding/geocoding.utils';
import { DistributionCycleEntity } from '../../shop/entities/distribution-cycle.entity';
import { DistributionEntity } from '../../shop/entities/distribution.entity';
import { MultiDistribEntity } from '../../shop/entities/multi-distrib.entity';
import { PlaceEntity } from '../models/place.entity';
import { GroupPlace, LocatedAddress, PlaceLocation, SavePlaceResult } from '../types/group-place.type';
import { PlaceInput } from '../types/place.input';

/** ISO 3166-1 alpha-2, or « - » for another country */
const COUNTRY_CODE = /^([A-Z]{2}|-)$/;

/** The database deletes them along with their place */
const ENTITIES_USING_PLACES = [DistributionEntity, MultiDistribEntity, DistributionCycleEntity];

const LOCATIONS: Record<GeocodingResult['status'], PlaceLocation> = {
  found: PlaceLocation.FOUND,
  approximate: PlaceLocation.APPROXIMATE,
  notFound: PlaceLocation.NOT_FOUND,
  unavailable: PlaceLocation.UNAVAILABLE,
};

const toLocatedAddress = ({ status, ...coordinates }: GeocodingResult): LocatedAddress => ({
  location: LOCATIONS[status],
  ...coordinates,
});

const NO_COORDINATES = { lat: null, lng: null };

const getCoordinates = ({
  lat,
  lng,
}: Partial<Record<keyof Coordinates, number | null>>): Coordinates | null =>
  typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;

/** Management of the places by the administrators of the group: the access is checked by the resolver. */
@Injectable()
export class GroupPlacesService {
  constructor(
    @InjectRepository(PlaceEntity)
    private readonly placesRepo: Repository<PlaceEntity>,
    private readonly geocodingService: GeocodingService,
  ) {}

  async findOne(id: number): Promise<PlaceEntity> {
    const place = await this.placesRepo.findOne(id);
    if (!place) throw new NotFoundException('Place not found');
    return place;
  }

  async findByGroup(groupId: number): Promise<GroupPlace[]> {
    const places = await this.placesRepo.find({ where: { groupId }, order: { name: 'ASC', id: 'ASC' } });
    const usedIds = await this.findUsedIds(places.map(({ id }) => id));
    return places.map((place) => ({ ...place, isDeletable: !usedIds.has(place.id) }));
  }

  /** For a map, where the position can be corrected: the town is better than nothing */
  async locateOrTown(address: PostalAddress): Promise<LocatedAddress> {
    return toLocatedAddress(await this.geocodingService.geocodeOrTown(address));
  }

  async create(groupId: number, input: PlaceInput): Promise<SavePlaceResult> {
    this.checkCountry(input.country);
    return this.save(
      this.placesRepo.create({ groupId, ...NO_COORDINATES }),
      input,
      getCoordinates(input),
    );
  }

  async update(place: PlaceEntity, input: PlaceInput): Promise<SavePlaceResult> {
    // an older place may have any text
    if (input.country !== place.country) this.checkCountry(input.country);

    const given = getCoordinates(input);
    const isMoved = !!given && (given.lat !== place.lat || given.lng !== place.lng);
    // a position chosen by hand wins over the address
    return this.save(place, input, isMoved || isSameAddress(place, input) ? given : null);
  }

  @Transactional()
  async delete(id: number): Promise<void> {
    // no distribution can be added to the place meanwhile
    await this.placesRepo.findOne(id, { lock: { mode: 'pessimistic_write' } });
    const usedIds = await this.findUsedIds([id]);
    if (usedIds.has(id)) throw new BadRequestException('placeUsedByDistributions');
    await this.placesRepo.delete(id);
  }

  /** The address is geocoded unless its coordinates are known. */
  private async save(
    place: PlaceEntity,
    { name, address1 = null, address2 = null, zipCode, city, country, lat, lng }: PlaceInput,
    known: Coordinates | null,
  ): Promise<SavePlaceResult> {
    const address = { address1, address2, zipCode, city, country };
    const located = known
      ? { location: PlaceLocation.KEPT, ...known }
      : toLocatedAddress(await this.geocodingService.geocode(address));

    // when the address is not found, the previous position stays, unless it was removed
    const coordinates = getCoordinates(located) ?? getCoordinates({ lat, lng }) ?? NO_COORDINATES;
    const saved = await this.placesRepo.save(
      this.placesRepo.merge(place, { name, ...address, ...coordinates }),
    );
    const usedIds = await this.findUsedIds([saved.id]);
    return {
      place: { ...saved, isDeletable: !usedIds.has(saved.id) },
      location: located.location,
    };
  }

  private checkCountry(country: string): void {
    if (!COUNTRY_CODE.test(country)) throw new BadRequestException('placeCountryInvalid');
  }

  private async findUsedIds(ids: number[]): Promise<Set<number>> {
    if (ids.length === 0) return new Set();
    const rows = await Promise.all(
      ENTITIES_USING_PLACES.map((entity) =>
        this.placesRepo.manager
          .createQueryBuilder<{ placeId: number }>(entity, 'e')
          .select('DISTINCT e.placeId', 'placeId')
          .where('e.placeId IN (:...ids)', { ids })
          .getRawMany<{ placeId: number }>(),
      ),
    );
    return new Set(rows.flat().map(({ placeId }) => placeId));
  }
}
