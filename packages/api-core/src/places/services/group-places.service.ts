import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { utcToZonedTime } from 'date-fns-tz';
import { Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { Coordinates, GeocodingResult, PostalAddress } from '../../geocoding/geocoding.interfaces';
import { GeocodingService } from '../../geocoding/geocoding.service';
import { isSameAddress } from '../../geocoding/geocoding.utils';
import { TZ_PARIS } from '../../common/constants';
import { GroupEntity } from '../../groups/entities/group.entity';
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

/** Dates given to explain why the distributions cannot be moved */
const MAX_CONFLICTING_DATES = 5;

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
    return this.addUsage(places);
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

  /** All or nothing: the distributions, past ones included, may be moved to another place first. */
  @Transactional()
  async delete(id: number, moveToPlaceId?: number | null): Promise<void> {
    // no distribution can be added to the places meanwhile
    const places = await this.placesRepo
      .createQueryBuilder('p')
      .setLock('pessimistic_write')
      .where('p.id IN (:...ids)', { ids: [id, moveToPlaceId ?? id] })
      .orderBy('p.id')
      .getMany();
    if (typeof moveToPlaceId === 'number') {
      const [place, target] = [id, moveToPlaceId].map((placeId) => places.find((p) => p.id === placeId));
      if (!place || !target || place === target || place.groupId !== target.groupId) {
        throw new BadRequestException('placeMoveInvalid');
      }
      await this.moveDistributions(id, moveToPlaceId);
    }
    const usedIds = await this.findUsedIds([id]);
    if (usedIds.has(id)) throw new BadRequestException('placeUsedByDistributions');
    await this.placesRepo.delete(id);
  }

  private async moveDistributions(placeId: number, targetId: number): Promise<void> {
    await this.checkNoSameDate(placeId, targetId);
    const { manager } = this.placesRepo;
    for (const entity of ENTITIES_USING_PLACES) {
      await manager.update(entity, { placeId }, { placeId: targetId });
    }
    // otherwise the main place would be emptied along with the deletion
    await manager.update(GroupEntity, { placeId }, { placeId: targetId });
  }

  /** As when a distribution is edited: a place has only one distribution at a time. */
  private async checkNoSameDate(placeId: number, targetId: number): Promise<void> {
    const rows = await this.placesRepo.manager
      .createQueryBuilder(MultiDistribEntity, 'm')
      .select("DATE_FORMAT(m.raw_distribStartDate, '%d/%m/%Y %H:%i')", 'date')
      .innerJoin(
        MultiDistribEntity,
        'other',
        'other.raw_distribStartDate = m.raw_distribStartDate AND other.placeId = :targetId',
        { targetId },
      )
      .where('m.placeId = :placeId', { placeId })
      .orderBy('m.raw_distribStartDate', 'DESC')
      .getRawMany<{ date: string }>();
    if (rows.length === 0) return;

    const dates = [...new Set(rows.map(({ date }) => date))];
    throw new BadRequestException({
      // without it, @nestjs/apollo does not send the options
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'placeMoveSameDate',
      options: {
        dates:
          dates.slice(0, MAX_CONFLICTING_DATES).join(', ') +
          (dates.length > MAX_CONFLICTING_DATES ? '…' : ''),
      },
    });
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
    const [savedPlace] = await this.addUsage([saved]);
    return { place: savedPlace, location: located.location };
  }

  private checkCountry(country: string): void {
    if (!COUNTRY_CODE.test(country)) throw new BadRequestException('placeCountryInvalid');
  }

  private async addUsage(places: PlaceEntity[]): Promise<GroupPlace[]> {
    if (places.length === 0) return [];
    const ids = places.map(({ id }) => id);
    const [usedIds, rows] = await Promise.all([
      this.findUsedIds(ids),
      this.placesRepo.manager
        .createQueryBuilder(MultiDistribEntity, 'm')
        .select('m.placeId', 'placeId')
        .addSelect('COUNT(*)', 'total')
        .addSelect('SUM(m.raw_distribStartDate > :now)', 'upcoming')
        // the database has the time of Paris
        .setParameter('now', utcToZonedTime(new Date(), TZ_PARIS))
        .where('m.placeId IN (:...ids)', { ids })
        .groupBy('m.placeId')
        .getRawMany<{ placeId: number; total: string; upcoming: string }>(),
    ]);
    return places.map((place) => {
      const counts = rows.find(({ placeId }) => placeId === place.id);
      return {
        ...place,
        isDeletable: !usedIds.has(place.id),
        distributionsCount: Number(counts?.total ?? 0),
        upcomingDistributionsCount: Number(counts?.upcoming ?? 0),
      };
    });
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
