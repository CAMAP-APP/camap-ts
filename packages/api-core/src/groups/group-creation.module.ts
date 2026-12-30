import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupPlacesModule } from '../places/group-places.module';
import { UsersModule } from '../users/users.module';
import { GroupEntity } from './entities/group.entity';
import { UserGroupEntity } from './entities/user-group.entity';
import { GroupCreationResolver } from './resolvers/group-creation.resolver';
import { GroupCreationService } from './services/group-creation.service';

/** Apart from GroupsModule, which GroupPlacesModule imports */
@Module({
  imports: [TypeOrmModule.forFeature([GroupEntity, UserGroupEntity]), GroupPlacesModule, UsersModule],
  providers: [GroupCreationService, GroupCreationResolver],
})
export class GroupCreationModule {}
