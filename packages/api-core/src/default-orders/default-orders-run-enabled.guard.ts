import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Environment variable enabling the on demand run of the default orders (acceptance environments only) */
export const DEFAULT_ORDERS_RUN_ENDPOINT = 'DEFAULT_ORDERS_RUN_ENDPOINT';

/**
 * The route answers 404 to everybody unless DEFAULT_ORDERS_RUN_ENDPOINT=true:
 * a run with a past simulated date would apply the default orders of distributions already closed.
 */
@Injectable()
export class DefaultOrdersRunEnabledGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(): boolean {
    if (this.configService.get<string>(DEFAULT_ORDERS_RUN_ENDPOINT) === 'true') return true;
    throw new NotFoundException();
  }
}
