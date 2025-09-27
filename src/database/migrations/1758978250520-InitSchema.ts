import { MigrationInterface, QueryRunner } from "typeorm";

export class InitSchema1758978250520 implements MigrationInterface {
    name = 'InitSchema1758978250520'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "driver" RENAME COLUMN "isOnline" TO "status"`);
        await queryRunner.query(`ALTER TABLE "driver" DROP COLUMN "status"`);
        await queryRunner.query(`CREATE TYPE "public"."driver_status_enum" AS ENUM('available', 'busy', 'offline')`);
        await queryRunner.query(`ALTER TABLE "driver" ADD "status" "public"."driver_status_enum" NOT NULL DEFAULT 'offline'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "driver" DROP COLUMN "status"`);
        await queryRunner.query(`DROP TYPE "public"."driver_status_enum"`);
        await queryRunner.query(`ALTER TABLE "driver" ADD "status" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "driver" RENAME COLUMN "status" TO "isOnline"`);
    }

}
