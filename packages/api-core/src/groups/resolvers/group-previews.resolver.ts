import { NotFoundException, UseGuards } from '@nestjs/common';
import {
  Args,
  Int,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Loader } from '../../common/decorators/dataloder.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { FilesService } from '../../files/file.service';
import { PaymentsService } from '../../payments/services/payments.service';
import { PlacesService } from '../../places/services/places.service';
import { UserEntity } from '../../users/models/user.entity';
import { GroupEntity } from '../entities/group.entity';
import { GroupsLoader } from '../loaders/groups.loader';
import { GroupsService } from '../services/groups.service';
import { UserGroupsService } from '../services/user-groups.service';
import { GroupPreviewMap } from '../types/group-preview-map.type';
import { GroupPreview } from '../types/group-preview.type';
import DataLoader = require('dataloader');

@Resolver(() => GroupPreview)
export class GroupPreviewsResolver {
  constructor(
    private readonly groupsService: GroupsService,
    private readonly placesService: PlacesService,
    private readonly filesService: FilesService,
    private readonly paymentsService: PaymentsService,
    private readonly userGroupsService: UserGroupsService,
  ) { }

  /** */
  @Query(() => GroupPreview, { name: 'groupPreview' })
  async get(
    @Args({ name: 'id', type: () => Int }) id: number,
    @Loader(GroupsLoader) groupLoader: DataLoader<number, GroupEntity>,
  ) {
    const group = await groupLoader.load(id);

    if (!group) {
      throw new NotFoundException();
    }

    return group.getPreview();
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [GroupPreview], { name: 'groupPreviews' })
  async getAll() {
    return this.groupsService.find();
  }

  /** Tous les groupes de la carte publique, avec un seul lieu chacun */
  @Query(() => [GroupPreviewMap])
  async groupsOnMap() {
    const places = await this.placesService.findOneByActiveGroup();
    const groups = await this.groupsService.findByIds(places.map(({ groupId }) => groupId));
    const placeByGroup = new Map(places.map((place) => [place.groupId, place]));

    return groups.map(({ id, name, imageId }) => {
      const place = placeByGroup.get(id);
      return { id, name, image: this.filesService.getUrl(imageId), placeId: place.id, place };
    });
  }

  @UseGuards(GqlAuthGuard)
  @Query(() => [GroupPreview])
  async myGroups(@CurrentUser() currentUser: UserEntity) {
    let usersGroups = await this.userGroupsService.find({
      where: { userId: currentUser.id },
    });

    return Promise.all(
      usersGroups.map((ug) => this.groupsService.findOne(ug.groupId)),
    );
  }

  /**
   *
   */
  @ResolveField(() => Boolean)
  async hasPhoneRequired(@Parent() group: GroupEntity) {
    return this.groupsService.hasPhoneRequired(group);
  }

  @ResolveField(() => Boolean)
  async hasAddressRequired(@Parent() group: GroupEntity) {
    return this.groupsService.hasAddressRequired(group);
  }
}
