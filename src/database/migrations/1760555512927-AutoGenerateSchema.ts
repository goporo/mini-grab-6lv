import { MigrationInterface, QueryRunner } from "typeorm";

export class AutoGenerateSchema1760555512927 implements MigrationInterface {
    name = 'AutoGenerateSchema1760555512927'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."user_role_enum" AS ENUM('RIDER', 'DRIVER')`);
        await queryRunner.query(`CREATE TABLE "user" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone" character varying NOT NULL, "name" character varying NOT NULL, "password" character varying NOT NULL, "role" "public"."user_role_enum" NOT NULL DEFAULT 'RIDER', "token_version" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_8e1f623798118e629b46a9e6299" UNIQUE ("phone"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."driver_status_enum" AS ENUM('available', 'busy', 'offline')`);
        await queryRunner.query(`CREATE TABLE "driver" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "status" "public"."driver_status_enum" NOT NULL DEFAULT 'offline', "car_model" character varying, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "user_id" uuid, CONSTRAINT "REL_732fa4b746b5fd36d24e72576e" UNIQUE ("user_id"), CONSTRAINT "PK_61de71a8d217d585ecd5ee3d065" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "ride" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "pickup_lat" double precision NOT NULL, "pickup_lng" double precision NOT NULL, "dropoff_lat" double precision NOT NULL, "dropoff_lng" double precision NOT NULL, "status" character varying NOT NULL, "price" numeric(10,2) NOT NULL, "requested_at" TIMESTAMP NOT NULL DEFAULT now(), "assigned_at" TIMESTAMP, "completed_at" TIMESTAMP, "cancelled_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "riderId" uuid NOT NULL, "driverId" uuid, CONSTRAINT "PK_f6bc30c4dd875370bafcb54af1b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "driver_location" ("driver_id" uuid NOT NULL, "latitude" double precision NOT NULL, "longitude" double precision NOT NULL, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_83430f366b45a7c282a14c2c5ec" PRIMARY KEY ("driver_id"))`);
        await queryRunner.query(`ALTER TABLE "driver" ADD CONSTRAINT "FK_732fa4b746b5fd36d24e72576e7" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ride" ADD CONSTRAINT "FK_b9b4f7b8620f247e424a9c465b5" FOREIGN KEY ("riderId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ride" ADD CONSTRAINT "FK_a212335bd593ecd23b665309e9d" FOREIGN KEY ("driverId") REFERENCES "driver"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "ride" DROP CONSTRAINT "FK_a212335bd593ecd23b665309e9d"`);
        await queryRunner.query(`ALTER TABLE "ride" DROP CONSTRAINT "FK_b9b4f7b8620f247e424a9c465b5"`);
        await queryRunner.query(`ALTER TABLE "driver" DROP CONSTRAINT "FK_732fa4b746b5fd36d24e72576e7"`);
        await queryRunner.query(`DROP TABLE "driver_location"`);
        await queryRunner.query(`DROP TABLE "ride"`);
        await queryRunner.query(`DROP TABLE "driver"`);
        await queryRunner.query(`DROP TYPE "public"."driver_status_enum"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    }

}
