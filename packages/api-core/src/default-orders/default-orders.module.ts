import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CsaSubscriptionEntity } from '../groups/entities/csa-subscription.entity';
import { GroupsModule } from '../groups/groups.module';
import { MailsModule } from '../mails/mails.module';
import { NotificationMailEntity } from '../mails/models/notification-mail.entity';
import { DistributionEntity } from '../shop/entities/distribution.entity';
import { UserOrderEntity } from '../shop/entities/user-order.entity';
import { ShopModule } from '../shop/shop.module';
import { ErrorEntity } from '../tools/models/error.entity';
import { ToolsModule } from '../tools/tools.module';
import { UsersModule } from '../users/users.module';
import { ProductEntity } from '../vendors/entities/product.entity';
import { VendorsModule } from '../vendors/vendors.module';
import { DefaultOrdersController } from './default-orders.controller';
import { DefaultOrdersCron } from './default-orders.cron';
import { DefaultOrdersNotificationsService } from './services/default-orders-notifications.service';
import { DefaultOrdersService } from './services/default-orders.service';

/**
 * Default orders of the CSA variable contracts (see DefaultOrdersService)
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      DistributionEntity,
      CsaSubscriptionEntity,
      UserOrderEntity,
      ProductEntity,
      NotificationMailEntity,
      ErrorEntity,
    ]),
    GroupsModule,
    MailsModule,
    ShopModule,
    ToolsModule,
    VendorsModule,
    // GqlAuthGuard of the controller
    forwardRef(() => UsersModule),
  ],
  providers: [DefaultOrdersService, DefaultOrdersNotificationsService, DefaultOrdersCron],
  controllers: [DefaultOrdersController],
  exports: [DefaultOrdersService],
})
export class DefaultOrdersModule {}
