import { ForbiddenException, UseGuards, ValidationPipe } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../../common/guards/gql-auth.guard';
import { UserEntity } from '../../users/models/user.entity';
import { CreateGroupInput } from '../inputs/create-group.input';
import { GroupCreationService } from '../services/group-creation.service';
import { CreateGroupResult } from '../types/create-group-result.type';

const validateInput = new ValidationPipe({ transform: true, whitelist: true });

@UseGuards(GqlAuthGuard)
@Resolver()
export class GroupCreationResolver {
  constructor(private readonly groupCreationService: GroupCreationService) {}

  /** Only a super administrator creates groups */
  @Mutation(() => CreateGroupResult)
  async createGroup(
    @Args({ name: 'input', type: () => CreateGroupInput }, validateInput) input: CreateGroupInput,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<CreateGroupResult> {
    if (!currentUser.isSuperAdmin()) {
      throw new ForbiddenException('You are not allowed to create a group');
    }
    return this.groupCreationService.create(input, currentUser);
  }
}
