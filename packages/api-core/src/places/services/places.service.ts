import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { subMonths } from 'date-fns';
import { Repository } from 'typeorm';
import { GroupEntity } from '../../groups/entities/group.entity';
import { MultiDistribEntity } from '../../shop/entities/multi-distrib.entity';
import { PlaceEntity } from '../models/place.entity';

/** Un groupe en pause depuis moins longtemps reste sur la carte */
const RECENT_MONTHS = 6;

@Injectable()
export class PlacesService {
  constructor(
    @InjectRepository(PlaceEntity)
    private readonly placesRepo: Repository<PlaceEntity>,
  ) {}

  findOne(id: number) {
    return this.placesRepo.findOne(id);
  }

  async findByIds(ids: number[]) {
    return this.placesRepo.findByIds(ids);
  }

  /**
   * Un lieu par groupe actif : celui où il a le plus de distributions, à venir ou récentes.
   * À égalité, son lieu principal.
   */
  async findOneByActiveGroup(): Promise<PlaceEntity[]> {
    const usedPlaces = await this.placesRepo
      .createQueryBuilder('p')
      .innerJoin(GroupEntity, 'g', 'g.id = p.groupId AND g.disabled IS NULL')
      .innerJoin(
        MultiDistribEntity,
        'm',
        'm.placeId = p.id AND m.groupId = p.groupId AND m.raw_distribStartDate >= :since',
        { since: subMonths(new Date(), RECENT_MONTHS) },
      )
      .select('p.id', 'id')
      .addSelect('p.groupId', 'groupId')
      .addSelect('COUNT(m.id)', 'distributionsCount')
      .addSelect('g.placeId = p.id', 'isMainPlace')
      .where('p.lat IS NOT NULL AND p.lng IS NOT NULL')
      .groupBy('p.id')
      .orderBy('distributionsCount', 'DESC')
      .addOrderBy('isMainPlace', 'DESC')
      .addOrderBy('p.id', 'ASC')
      .getRawMany<{ id: number; groupId: number }>();

    const placeIdByGroup = new Map<number, number>();
    usedPlaces.forEach(({ id, groupId }) => {
      if (!placeIdByGroup.has(groupId)) placeIdByGroup.set(groupId, id);
    });
    return this.placesRepo.findByIds([...placeIdByGroup.values()]);
  }

  async findFromGroup(groupId: number) {
    return this.placesRepo.find({ where: { groupId } });
  }
}
