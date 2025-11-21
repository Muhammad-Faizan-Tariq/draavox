import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateQuotationTables1756800000000 implements MigrationInterface {
    name = "CreateQuotationTables1756800000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TYPE "public"."quotation_status_enum" AS ENUM('draft','sent','accepted','rejected');
        `);
        await queryRunner.query(`
            CREATE TABLE "quotation" (
                "id" SERIAL NOT NULL,
                "number" integer NOT NULL,
                "publicId" character varying(32) NOT NULL,
                "version" integer NOT NULL DEFAULT 1,
                "rootId" integer,
                "status" "public"."quotation_status_enum" NOT NULL DEFAULT 'draft',
                "title" character varying(255),
                "notes" text,
                "terms" text,
                "validUntil" TIMESTAMP,
                "customerCardId" integer,
                "customerName" character varying(255),
                "subtotal" numeric(12,2) NOT NULL DEFAULT 0,
                "taxTotal" numeric(12,2) NOT NULL DEFAULT 0,
                "discountTotal" numeric(12,2) NOT NULL DEFAULT 0,
                "grandTotal" numeric(12,2) NOT NULL DEFAULT 0,
                "pdfFileId" uuid,
                "workspaceId" bigint NOT NULL,
                "createdById" integer,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "deletedAt" TIMESTAMP,
                CONSTRAINT "PK_quotation_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_quotation_workspace_number" ON "quotation" ("workspaceId","number");
        `);
        // `quotation_item` table removed — items are now stored inline on `quotation` or handled client-side
        // Add back `quotation_item` table to support multiple items per quotation
        await queryRunner.query(`
            CREATE TABLE "quotation_item" (
                "id" SERIAL NOT NULL,
                "quotationId" integer NOT NULL,
                "name" character varying(255) NOT NULL,
                "qty" numeric(12,2) NOT NULL DEFAULT 1,
                "unitPrice" numeric(12,2) NOT NULL DEFAULT 0,
                "discount" numeric(12,2) NOT NULL DEFAULT 0,
                "tax" numeric(12,2) NOT NULL DEFAULT 0,
                "order" integer NOT NULL DEFAULT 0,
                CONSTRAINT "PK_quotation_item_id" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            ALTER TABLE "quotation_item" ADD CONSTRAINT "FK_quotation_item_quotation" FOREIGN KEY ("quotationId") REFERENCES "quotation"("id") ON DELETE CASCADE;
        `);
        await queryRunner.query(`
            ALTER TABLE "quotation" ADD CONSTRAINT "FK_quotation_createdBy" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No action needed for quotation_item since it was removed in the up() migration
        await queryRunner.query(`DROP INDEX "UQ_quotation_workspace_number"`);
        await queryRunner.query(`DROP TABLE "quotation"`);
        await queryRunner.query(`DROP TYPE "public"."quotation_status_enum"`);
    }
}
