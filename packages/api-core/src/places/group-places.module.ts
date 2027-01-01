import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeocodingModule } from '../geocoding/geocoding.module';
import { GroupsModule } from '../groups/groups.module';
import { UsersModule } from '../users/users.module';
import { PlaceEntity } from './models/place.entity';
import { GroupPlacesResolver } from './resolvers/group-places.resolver';
import { GroupPlacesService } from './services/group-places.service';

/** Apart from PlacesModule, which GroupsModule imports */
@Module({
  imports: [TypeOrmModule.forFeature([PlaceEntity]), GeocodingModule, GroupsModule, UsersModule],
  providers: [GroupPlacesService, GroupPlacesResolver],
  exports: [GroupPlacesService],
})
export class GroupPlacesModule {}
