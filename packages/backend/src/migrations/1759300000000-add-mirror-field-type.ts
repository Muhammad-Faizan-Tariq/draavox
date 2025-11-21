import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddMirrorFieldType1759300000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add 'mirror' to the field type enum
        await queryRunner.query(`
            ALTER TYPE "field_type_enum" ADD VALUE IF NOT EXISTS 'mirror'
        `);

        // Add sourceRelationFieldId column
        await queryRunner.addColumn(
            "field",
            new TableColumn({
                name: "source_relation_field_id",
                type: "integer",
                isNullable: true,
            })
        );

        // Add mirrorFieldId column
        await queryRunner.addColumn(
            "field",
            new TableColumn({
                name: "mirror_field_id",
                type: "integer",
                isNullable: true,
            })
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove columns
        await queryRunner.dropColumn("field", "source_relation_field_id");
        await queryRunner.dropColumn("field", "mirror_field_id");

        // Note: Cannot remove enum values in PostgreSQL easily,
        // would require recreating the enum type
    }
}
