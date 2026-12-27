import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  FindConditions,
  FindManyOptions,
  FindOneOptions,
  In,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import { Transactional } from 'typeorm-transactional-cls-hooked';
import { throwIfAborted } from '../../common/throw-if-aborted';
import { OrdersService } from '../../payments/services/orders.service';
import { UserEntity } from '../../users/models/user.entity';
import { UsersService } from '../../users/users.service';
import { CatalogEntity } from '../../vendors/entities/catalog.entity';
import { ProductsService } from '../../vendors/services/products.service';
import { GroupEntity } from '../entities/group.entity';
import { UserGroupEntity } from '../entities/user-group.entity';
import { userSortCompare } from 'camap-common';
import { CatalogsService } from 'src/vendors/services/catalogs.service';

export enum UserRight {
  groupAdmin = 'GroupAdmin',
  messages = 'Messages',
  members = 'Membership',
  catalogAdmin = 'ContractAdmin',
}

/** Catalogues d'un groupe gérés par un utilisateur : tous, ou une liste d'ids */
export type ManagedCatalogs = 'all' | number[];

@Injectable()
export class UserGroupsService {
  constructor(
    @InjectRepository(UserGroupEntity)
    private readonly userGroupsRepo: Repository<UserGroupEntity>,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    private readonly productsService: ProductsService,
    private readonly ordersService: OrdersService,
    @Inject(forwardRef(() => CatalogsService))
    private readonly catalogsService: CatalogsService,
  ) { }

  get(
    userOrId: UserEntity | number,
    groupId: number,
  ): Promise<UserGroupEntity | null> {
    const userId = typeof userOrId === 'number' ? userOrId : userOrId.id;

    return this.userGroupsRepo.findOne({ where: { userId, groupId } });
  }

  async getOrCreate(userId: number, groupId: number): Promise<UserGroupEntity> {
    const userGroup = await this.get(userId, groupId);
    if (userGroup) return userGroup;

    return this.create(userId, groupId);
  }

  async findAllUsersOfGroupId(
    groupId: number,
    exceptUserIds: number[] = [],
    sort = false,
  ) {
    const whereCondition: FindConditions<UserGroupEntity> = { groupId };
    if (exceptUserIds.length) {
      whereCondition.userId = Not(In(exceptUserIds));
    }
    const userGroups = await this.userGroupsRepo.find({
      where: whereCondition,
      relations: ['user'],
    });
    const users = await Promise.all(userGroups.map((ug) => ug.user));
    return !sort
      ? users
      : users.sort(userSortCompare);
  }

  async findByIds(ids: number[]) {
    return this.usersService.findByIds(ids);
  }

  /** Member ids only: cheaper than loading every member entity. */
  async findAllUserIdsOfGroupId(groupId: number): Promise<number[]> {
    const userGroups = await this.userGroupsRepo.find({
      select: ['userId'],
      where: { groupId },
    });
    return userGroups.map((ug) => ug.userId);
  }

  find(options: FindManyOptions<UserGroupEntity>) {
    return this.userGroupsRepo.find(options);
  }

  async count(findOption: FindOneOptions<UserGroupEntity>) {
    return this.userGroupsRepo.count(findOption);
  }
  async isGroupAdmin(
    user: UserEntity,
    groupOrId: GroupEntity | number,
  ): Promise<boolean> {
    // super-admin
    if (user.rights === 1) return true;

    const groupId = typeof groupOrId === 'number' ? groupOrId : groupOrId.id;

    return this.hasRight(user, groupId, UserRight.groupAdmin);
  }

  async isGroupMember(user: UserEntity, groupOrId: GroupEntity | number) {
    // super-admin
    if (user.rights === 1) return true;

    const groupId = typeof groupOrId === 'number' ? groupOrId : groupOrId.id;
    const ug = await this.get(user, groupId);
    if (!ug) return false;
    return Boolean(ug);
  }

  async canManageAllCatalogs(user: UserEntity, groupId: number): Promise<boolean> {
    return this.hasRight(user, groupId, UserRight.catalogAdmin);
  }

  /**
   * Droit sur tous les catalogues du groupe, comme `User.canManageAllContracts()` de camap-hx :
   * contrairement à `canManageAllCatalogs()`, un droit limité à certains catalogues ne suffit pas.
   */
  async hasUnrestrictedCatalogAdminRight(user: UserEntity, groupId: number): Promise<boolean> {
    // super-admin
    if (user.rights === 1) return true;

    const userGroup = await this.get(user, groupId);
    if (!userGroup || !userGroup.rights) return false;
    return userGroup.rights.some((r) => r.right === UserRight.catalogAdmin && !r.params);
  }

  /**
   * Catalogues du groupe dont l'utilisateur a la gestion, comme `User.canManageContract()` de camap-hx :
   * ceux de ses droits, et ceux dont il est le producteur.
   */
  async getManagedCatalogs(user: UserEntity, groupId: number): Promise<ManagedCatalogs> {
    if (await this.hasUnrestrictedCatalogAdminRight(user, groupId)) return 'all';

    const userGroup = await this.get(user, groupId);
    if (!userGroup) return [];

    const catalogIds = (userGroup.rights ?? [])
      .filter((r) => r.right === UserRight.catalogAdmin)
      .flatMap((r) => (r.params ?? []).map(Number));
    return [...new Set([...catalogIds, ...(await this.catalogsService.findIdsByVendorUser(user.id, groupId))])];
  }

  async canManageMessages(user: UserEntity, groupId: number): Promise<boolean> {
    return this.hasRight(user, groupId, UserRight.messages);
  }

  async canManageMembers(
    user: UserEntity,
    groupOrId: GroupEntity | number,
  ): Promise<boolean> {
    const groupId = typeof groupOrId === 'number' ? groupOrId : groupOrId.id;
    return this.hasRight(user, groupId, UserRight.members);
  }

  async canManageCatalog(
    user: UserEntity,
    catalogOrId: CatalogEntity | number,
  ): Promise<boolean> {

    const catalog = typeof catalogOrId === 'number' ? await this.catalogsService.findOneById(catalogOrId) : catalogOrId;

    // super-admin
    if (user.rights === 1) return true;

    // claimed vendor
    if((await catalog.vendor).userId === user.id)
      return true;

    const ug = await this.get(user, catalog.groupId);
    if (!ug || !ug.rights) return false;

    const catalogRights = ug.rights.filter(
      (r) => r.right === UserRight.catalogAdmin,
    );
    let hasRight = false;
    catalogRights.forEach((catalogRight) => {
      if (
        !catalogRight.params ||
        catalogRight.params.includes(catalog.id.toString())
      ) {
        hasRight = true;
      }
    });
    return hasRight;
  }

  /** Ajoute des droits à un membre, au format lu par camap-hx (`UserGroup.giveRight`). */
  async giveRights(
    userId: number,
    groupId: number,
    newRights: UserGroupEntity['rights'],
  ): Promise<void> {
    const userGroup = await this.get(userId, groupId);
    if (!userGroup) return;

    const rights = [...(userGroup.rights ?? [])];
    newRights.forEach(({ right, params }) => {
      // un droit sans paramètre porte sur tous les catalogues
      const hasRight = rights.some(
        (r) => r.right === right && (!r.params || (params ?? []).some((param) => r.params.includes(param))),
      );
      if (!hasRight) rights.push({ right, params });
    });
    await this.userGroupsRepo.update({ userId, groupId }, { rights });
  }

  /** Retire la gestion d'un catalogue précis ; la gestion de tous les catalogues est conservée. */
  async removeCatalogRight(userId: number, groupId: number, catalogId: number): Promise<void> {
    const userGroup = await this.get(userId, groupId);
    if (!userGroup?.rights) return;

    const rights = userGroup.rights
      .map((r) =>
        r.right === UserRight.catalogAdmin && r.params
          ? { ...r, params: r.params.filter((param) => param !== catalogId.toString()) }
          : r,
      )
      .filter((r) => r.right !== UserRight.catalogAdmin || !r.params || r.params.length > 0);
    await this.userGroupsRepo.update({ userId, groupId }, { rights });
  }

  private async hasRight(
    user: UserEntity,
    groupId: number,
    right: UserRight,
  ): Promise<boolean> {
    // super-admin
    if (user.rights === 1) return true;

    const ug = await this.get(user, groupId);
    if (!ug || !ug.rights) return false;
    return Boolean(ug.rights.find((r) => r.right === right));
  }

  async getNumberOfMembers(groupId: number) {
    return this.userGroupsRepo.count({ groupId });
  }

  async getNumberOfNewUsers(groupId: number, signal?: AbortSignal) {
    throwIfAborted(signal);
    const userGroups = await this.userGroupsRepo.find({ groupId });
    throwIfAborted(signal);
    const userIds = userGroups.map((ug) => ug.userId);
    const r = await this.usersService.count({
      where: {
        ldate: IsNull(),
        id: In(userIds),
      },
      order: { lastName: 'ASC' },
    });
    return r;
  }

  async getNewUsers(groupId: number) {
    const userGroups = await this.userGroupsRepo.find({ groupId });

    const userIds = userGroups.map((ug) => ug.userId);
    return this.usersService.findByIds(userIds, {
      where: {
        ldate: IsNull(),
      },
      order: { lastName: 'ASC' },
    });
  }

  async findAllAdminsOfGroup(group: GroupEntity): Promise<UserEntity[]>;

  async findAllAdminsOfGroup(
    group: GroupEntity,
    getCount: boolean,
    signal?: AbortSignal,
  ): Promise<number>;

  async findAllAdminsOfGroup(
    group: GroupEntity,
    getCount?: boolean,
    signal?: AbortSignal,
  ): Promise<UserEntity[] | number> {
    throwIfAborted(signal);
    const admins: UserEntity[] = [];
    const adminIds: Set<number> = new Set([]);

    const userGroups = await this.userGroupsRepo.find({
      where: { groupId: group.id, rights: Not(IsNull()) },
    });

    if (userGroups.length) {
      userGroups.forEach((ug) => {
        if (ug.rights !== null && ug.rights.length) {
          adminIds.add(ug.userId);
        }
      });
    }

    // The count only needs the ids: do not load the users.
    if (getCount) return adminIds.size;

    throwIfAborted(signal);
    admins.push(...(await this.usersService.findByIds([...adminIds])));

    return admins;
  }

  async findUsersWithGroupAdminRightInGroup(
    group: Pick<GroupEntity, 'id'>,
  ): Promise<UserEntity[]> {
    const userGroupsWithRights = await this.find({
      where: {
        groupId: group.id,
        rights: Not(IsNull()),
      },
    });
    const adminUserGroups = userGroupsWithRights.filter(
      (ug) => ug.rights && !!ug.rights.find((r) => r.right === UserRight.groupAdmin),
    );

    return Promise.all(
      adminUserGroups.map((ug) => this.usersService.findOne(ug.userId)),
    );
  }

  async findGroupsWithGroupAdminRightOfUser(userId: number): Promise<GroupEntity[]> {
    const userGroupsWithRights = await this.find({
      where: {
        userId,
        rights: Not(IsNull()),
      },
    });
    const adminUserGroups = userGroupsWithRights.filter(
      (ug) => ug.rights && !!ug.rights.find((r) => r.right === UserRight.groupAdmin),
    );

    return Promise.all(adminUserGroups.map((ug) => ug.group));
  }

  async getUsersInCatalog(groupId: number, catalogId: number): Promise<UserEntity[]>;

  async getUsersInCatalog(
    groupId: number,
    catalogId: number,
    getCount: boolean,
  ): Promise<number>;

  async getUsersInCatalog(
    groupId: number,
    catalogId: number,
    getCount?: boolean,
  ): Promise<UserEntity[] | number> {
    const products = await this.productsService.findByCatalogId(catalogId);
    const productsIds = products.map((p) => p.id);
    const usersWithOrderInCatalog =
      await this.ordersService.findUserOrdersByProductIds(productsIds);
    const members = await this.findAllUsersOfGroupId(groupId);
    const usersInCatalogsIds: Set<number> = new Set([]);
    usersWithOrderInCatalog.forEach((order) => {
      const isUser1Member = members.findIndex((m) => m.id === order.userId) !== -1;
      if (isUser1Member) usersInCatalogsIds.add(order.userId);
      const isUser2Member = members.findIndex((m) => m.id === order.userId2) !== -1;
      if (isUser2Member) usersInCatalogsIds.add(order.userId2);
    });

    if (getCount) return usersInCatalogsIds.size;

    const usersInCatalogs = await Promise.all(
      [...usersInCatalogsIds].map((id) => this.usersService.findOne(id)),
    );

    return usersInCatalogs;
  }

  async getUsersInDistribution(distributionId: number): Promise<UserEntity[]>;

  async getUsersInDistribution(
    distributionId: number,
    getCount: boolean,
  ): Promise<number>;

  async getUsersInDistribution(
    distributionId: number,
    getCount?: boolean,
  ): Promise<UserEntity[] | number> {
    const userOrdersInDistribution =
      await this.ordersService.findUserOrdersByDistributionIds([distributionId]);
    const userIds = userOrdersInDistribution.reduce((acc, uo) => {
      acc.add(uo.userId);
      if (uo.userId2) acc.add(uo.userId2);
      return acc;
    }, new Set<number>());

    if (getCount) {
      return userIds.size;
    }

    return Promise.all([...userIds].map((uId) => this.usersService.findOne(uId)));
  }

  @Transactional()
  async create(userId: number, groupId: number): Promise<UserGroupEntity> {
    return this.userGroupsRepo.save({
      userId,
      groupId,
    });
  }

  @Transactional()
  async delete(userGroup: UserGroupEntity) {
    await this.userGroupsRepo.delete({
      groupId: userGroup.groupId,
      userId: userGroup.userId,
    });
    return userGroup;
  }

  @Transactional()
  async update(
    userId: number,
    groupId: number,
    userGroup: DeepPartial<UserGroupEntity>,
  ) {
    return this.userGroupsRepo.update({ userId, groupId }, userGroup);
  }

  userGroupEntityIsAGroupAdmin(userGroup: UserGroupEntity) {
    if (!userGroup.rights) return false;
    if (userGroup.rights.find((r) => r.right === UserRight.groupAdmin)) return true;
    return false;
  }
}
