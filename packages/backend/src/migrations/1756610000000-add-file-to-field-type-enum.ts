import { MigrationInterface, QueryRunner } from "typeorm";

export class AddFileToFieldTypeEnum1756610000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TYPE "field_type_enum" ADD VALUE IF NOT EXISTS 'file';
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {}
}
