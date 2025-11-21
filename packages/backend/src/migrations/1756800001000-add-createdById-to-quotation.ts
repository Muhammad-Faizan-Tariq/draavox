import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCreatedByIdToQuotation1756800001000
    implements MigrationInterface
{
    name = "AddCreatedByIdToQuotation1756800001000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "quotation" ADD COLUMN IF NOT EXISTS "createdById" integer;
        `);
        await queryRunner.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'FK_quotation_createdBy'
          ) THEN
            ALTER TABLE "quotation"
            ADD CONSTRAINT "FK_quotation_createdBy" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL;
          END IF;
        END$$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'FK_quotation_createdBy'
          ) THEN
            ALTER TABLE "quotation" DROP CONSTRAINT "FK_quotation_createdBy";
          END IF;
        END$$;
        `);
        await queryRunner.query(`
            ALTER TABLE "quotation" DROP COLUMN IF EXISTS "createdById";
        `);
    }
}
