import { HttpModule } from '@nestjs/axios';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupsModule } from '../groups/groups.module';
import { MailsModule } from '../mails/mails.module';
import { OperationEntity } from '../payments/entities/operation.entity';
import { PaymentsModule } from '../payments/payments.module';
import { PlacesModule } from '../places/places.module';
import { ToolsModule } from '../tools/tools.module';
import { UsersModule } from '../users/users.module';
import { ProductEntity } from '../vendors/entities/product.entity';
import { VendorsModule } from '../vendors/vendors.module';
import { BasketEntity } from './entities/basket.entity';
import { DistributionCycleEntity } from './entities/distribution-cycle.entity';
import { DistributionEntity } from './entities/distribution.entity';
import { MultiDistribEntity } from './entities/multi-distrib.entity';
import { UserOrderEntity } from './entities/user-order.entity';
import { DistributionCyclesLoader } from './loaders/distributionCycles.loader';
import { DistributionsOfMultiDistribLoader } from './loaders/distributions.loader';
import { MultiDistribsLoader } from './loaders/multiDistribs.loader';
import { AttendanceListResolver } from './resolvers/attendance-list.resolver';
import { CatalogDistributionsResolver } from './resolvers/catalog-distributions.resolver';
import { CatalogStatsResolver } from './resolvers/catalog-stats.resolver';
import { CatalogSummaryResolver } from './resolvers/catalog-summary.resolver';
import { DistributionCyclesResolver } from './resolvers/distribution-cycles.resolver';
import { DistributionsResolver } from './resolvers/distributions.resolver';
import { MultiDistribsResolver } from './resolvers/multi-distribs.resolver';
import { OrdersResolver } from './resolvers/orders.resolver';
import { CatalogDistributionsService } from './services/catalog-distributions.service';
import { CatalogStatsService } from './services/catalog-stats.service';
import { CatalogSummaryService } from './services/catalog-summary.service';
import { DistributionCyclesService } from './services/distribution-cycles.service';
import { DistributionsService } from './services/distributions.service';
import { MultiDistribsService } from './services/multi-distribs.service';
import { UserOrdersService } from './services/user-orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserOrderEntity,
      MultiDistribEntity,
      DistributionEntity,
      DistributionCycleEntity,
      BasketEntity,
      OperationEntity,
      ProductEntity,
    ]),
    HttpModule,
    PlacesModule,
    forwardRef(() => VendorsModule),
    forwardRef(() => GroupsModule),
    forwardRef(() => PaymentsModule),
    forwardRef(() => UsersModule),
    forwardRef(() => MailsModule),
    forwardRef(() => ToolsModule),
  ],
  providers: [
    DistributionsService,
    MultiDistribsService,
    DistributionCyclesService,
    CatalogDistributionsService,
    CatalogDistributionsResolver,
    CatalogStatsService,
    CatalogStatsResolver,
    CatalogSummaryService,
    CatalogSummaryResolver,
    DistributionsResolver,
    MultiDistribsResolver,
    AttendanceListResolver,
    DistributionCyclesResolver,
    DistributionsOfMultiDistribLoader,
    MultiDistribsLoader,
    DistributionCyclesLoader,
    OrdersResolver,
    UserOrdersService,
  ],
  exports: [MultiDistribsService, DistributionsService, UserOrdersService],
})
export class ShopModule { }
