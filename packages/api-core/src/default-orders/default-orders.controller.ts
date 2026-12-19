import { Controller, Post, Query, UnauthorizedException, UseGuards, ValidationPipe } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { GqlAuthGuard } from '../common/guards/gql-auth.guard';
import { UserEntity } from '../users/models/user.entity';
import { DefaultOrdersRunEnabledGuard } from './default-orders-run-enabled.guard';
import { RunDefaultOrdersDto } from './dto/run-default-orders.dto';
import { DefaultOrdersRunSummary, DefaultOrdersService } from './services/default-orders.service';

/**
 * Runs the default orders job on demand (super admins only), ie. for acceptance tests with a simulated date.
 * Only the default orders are applied: the camap-hx hourly cron (digests) is not called.
 * Disabled (404) unless DEFAULT_ORDERS_RUN_ENDPOINT=true: never enable it in production.
 */
@UseGuards(DefaultOrdersRunEnabledGuard, GqlAuthGuard)
@Controller('default-orders')
export class DefaultOrdersController {
  constructor(private readonly defaultOrdersService: DefaultOrdersService) {}

  @Post('run')
  async run(
    @Query(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })) { now }: RunDefaultOrdersDto,
    @CurrentUser() currentUser: UserEntity,
  ): Promise<DefaultOrdersRunSummary> {
    if (!currentUser.isSuperAdmin()) {
      throw new UnauthorizedException();
    }
    return this.defaultOrdersService.run(now ? new Date(now) : new Date());
  }
}
