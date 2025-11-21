import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class CreateFeedbackTable1757000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(
            new Table({
                name: "feedback",
                columns: [
                    { name: "id", type: "bigint", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                    { name: "type", type: "varchar", length: "50" },
                    { name: "subject", type: "varchar", length: "255", isNullable: true },
                    { name: "description", type: "text", isNullable: true },
                    { name: "email", type: "varchar", length: "255", isNullable: true },
                    { name: "attachments", type: "jsonb", isNullable: true },
                    { name: "createdById", type: "bigint", isNullable: true },
                    { name: "createdAt", type: "timestamp", default: "now()" },
                    { name: "updatedAt", type: "timestamp", default: "now()" },
                    { name: "deletedAt", type: "timestamp", isNullable: true },
                ],
                foreignKeys: [
                    { columnNames: ["createdById"], referencedTableName: "user", referencedColumnNames: ["id"], onDelete: "SET NULL" },
                ],
            })
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("feedback");
    }
}



