import { MigrationInterface, QueryRunner } from "typeorm";

export class InitSchema1758726884936 implements MigrationInterface {
    name = 'InitSchema1758726884936'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "driver" ADD "carModel" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "driver" DROP COLUMN "carModel"`);
    }

}
