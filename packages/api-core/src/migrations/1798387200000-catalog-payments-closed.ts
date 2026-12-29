import { MigrationInterface, QueryRunner } from 'typeorm';

/** NULL: the accounts of the catalog are closed automatically, some time after its end */
export class CatalogPaymentsClosed1798387200000 implements MigrationInterface {
  name = 'CatalogPaymentsClosed1798387200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Catalog` ADD `paymentsClosed` tinyint(1) NULL');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `Catalog` DROP COLUMN `paymentsClosed`');
  }
}
