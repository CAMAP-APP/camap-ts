import { HttpModule } from '@nestjs/axios';
import { forwardRef, Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupsModule } from '../groups/groups.module';
import { MailsModule } from '../mails/mails.module';
import { BasketEntity } from '../shop/entities/basket.entity';
import { DistributionEntity } from '../shop/entities/distribution.entity';
import { UserOrderEntity } from '../shop/entities/user-order.entity';
import { ShopModule } from '../shop/shop.module';
import { ToolsModule } from '../tools/tools.module';
import { UserEntity } from '../users/models/user.entity';
import { UsersModule } from '../users/users.module';
import { CatalogEntity } from '../vendors/entities/catalog.entity';
import { BalancesCheckCron } from './balances-check.cron';
// import { PaymentsBridgeController } from './controllers/payments-bridge.controller';
import { OperationEntity } from './entities/operation.entity';
import { RelatedPaymentsLoader } from './loaders/operations.loader';
import { MassPaymentsResolver } from './resolvers/mass-payments.resolver';
import { MemberBalancesResolver } from './resolvers/member-balances.resolver';
import { MyContractsResolver } from './resolvers/my-contracts.resolver';
import { OperationResolver } from './resolvers/operation.resolver';
import { SubscriptionPaymentsResolver } from './resolvers/subscription-payments.resolver';
import { UnsettledSubscriptionsResolver } from './resolvers/unsettled-subscriptions.resolver';
import { BalancesCheckService } from './services/balances-check.service';
import { MassPaymentsService } from './services/mass-payments.service';
import { MyContractsService } from './services/my-contracts.service';
import { OperationsService } from './services/operations.service';
import { OrdersService } from './services/orders.service';
import { PaymentsService } from './services/payments.service';
import { SubscriptionPaymentsService } from './services/subscription-payments.service';
import { SubscriptionSharesService } from './services/subscription-shares.service';
import { UnsettledSubscriptionsService } from './services/unsettled-subscriptions.service';
import { CsaSubscriptionEntity } from '../groups/entities/csa-subscription.entity';


@Module({
  imports: [
    TypeOrmModule.forFeature([OperationEntity, UserOrderEntity, BasketEntity, CsaSubscriptionEntity, CatalogEntity, UserEntity, DistributionEntity]),
    ConfigModule,
    HttpModule,
    forwardRef(() => FilesModule),
    forwardRef(() => MailsModule),
    forwardRef(() => GroupsModule),
    forwardRef(() => ShopModule),
    forwardRef(() => UsersModule),
    forwardRef(() => ToolsModule),
  ],
  providers: [
    PaymentsService,
    OperationsService,
    OperationResolver,
    RelatedPaymentsLoader,
    OrdersService,
    MassPaymentsService,
    MassPaymentsResolver,
    MemberBalancesResolver,
    SubscriptionSharesService,
    SubscriptionPaymentsService,
    SubscriptionPaymentsResolver,
    UnsettledSubscriptionsService,
    UnsettledSubscriptionsResolver,
    MyContractsService,
    MyContractsResolver,
    BalancesCheckService,
    BalancesCheckCron,
  ],
  exports: [PaymentsService, OperationsService, OrdersService, SubscriptionSharesService],
})
export class PaymentsModule { }
