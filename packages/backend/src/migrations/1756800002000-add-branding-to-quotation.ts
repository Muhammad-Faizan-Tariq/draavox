import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBrandingToQuotation1756800002000 implements MigrationInterface {
    name = "AddBrandingToQuotation1756800002000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "quotation"
            ADD COLUMN IF NOT EXISTS "customerAddress" text,
            ADD COLUMN IF NOT EXISTS "companyName" varchar(255),
            ADD COLUMN IF NOT EXISTS "companyAddress" text,
            ADD COLUMN IF NOT EXISTS "companyLogoFileId" uuid;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "quotation"
            DROP COLUMN IF EXISTS "customerAddress",
            DROP COLUMN IF EXISTS "companyName",
            DROP COLUMN IF EXISTS "companyAddress",
            DROP COLUMN IF EXISTS "companyLogoFileId";
        `);
    }
}
