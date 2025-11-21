import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateProformaTables1756800001000 implements MigrationInterface {
    name = "CreateProformaTables1756800001000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "proforma" (
                "id" SERIAL NOT NULL,
                "number" integer NOT NULL,
                "publicId" character varying(32) NOT NULL,
                "title" character varying(255),
                "rootQuotationId" integer,
                "pdfFileId" uuid,
                "workspaceId" bigint NOT NULL,
                "createdById" integer,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "deletedAt" TIMESTAMP,
                CONSTRAINT "PK_proforma_id" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_proforma_workspace_number" ON "proforma" ("workspaceId","number");
        `);

        await queryRunner.query(`
            CREATE TABLE "proforma_item" (
                "id" SERIAL NOT NULL,
                "proformaId" integer NOT NULL,
                "name" character varying(255) NOT NULL,
                "qty" numeric(12,2) NOT NULL DEFAULT 1,
                "unitPrice" numeric(12,2) NOT NULL DEFAULT 0,
                "discount" numeric(12,2) NOT NULL DEFAULT 0,
                "tax" numeric(12,2) NOT NULL DEFAULT 0,
                "order" integer NOT NULL DEFAULT 0,
                CONSTRAINT "PK_proforma_item_id" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            ALTER TABLE "proforma_item"
            ADD CONSTRAINT "FK_item_proforma" FOREIGN KEY ("proformaId") REFERENCES "proforma"("id") ON DELETE CASCADE;
        `);

        await queryRunner.query(`
            ALTER TABLE "proforma" ADD CONSTRAINT "FK_proforma_createdBy" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "proforma" DROP CONSTRAINT "FK_proforma_createdBy"`);
        await queryRunner.query(`ALTER TABLE "proforma_item" DROP CONSTRAINT "FK_item_proforma"`);
        await queryRunner.query(`DROP TABLE "proforma_item"`);
        await queryRunner.query(`DROP INDEX "UQ_proforma_workspace_number"`);
        await queryRunner.query(`DROP TABLE "proforma"`);
    }
}


