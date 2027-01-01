import { MigrationInterface, QueryRunner } from 'typeorm';

/** Only camap-hx sets this column, when a distribution is postponed. */
export class DistributionInvertTurns1798732800000 implements MigrationInterface {
  name = 'DistributionInvertTurns1798732800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Distribution` ADD `invertTurns` tinyint(1) NOT NULL DEFAULT 0');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Distribution` DROP COLUMN `invertTurns`');
  }
}
