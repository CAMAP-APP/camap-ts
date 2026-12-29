import { MigrationInterface, QueryRunner } from 'typeorm';

/** Existing subscriptions keep their whole amount on the holder: only camap-hx sets this column, on creation. */
export class SubscriptionSplitPayments1798300800000 implements MigrationInterface {
  name = 'SubscriptionSplitPayments1798300800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Subscription` ADD `splitPayments` tinyint(1) NOT NULL DEFAULT 0');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Subscription` DROP COLUMN `splitPayments`');
  }
}
