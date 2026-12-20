import { IsISO8601, IsOptional } from 'class-validator';

export class RunDefaultOrdersDto {
  /**
   * Simulated current date (ISO 8601, ie. 2026-12-20T10:05:00+01:00):
   * the distributions whose orders closed during the previous hour are processed. Defaults to now.
   */
  @IsOptional()
  @IsISO8601()
  now?: string;
}
