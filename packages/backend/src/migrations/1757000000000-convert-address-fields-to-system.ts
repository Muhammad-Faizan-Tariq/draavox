import { MigrationInterface, QueryRunner } from "typeorm";

export class ConvertAddressFieldsToSystem1757000000000
    implements MigrationInterface
{
    name = "ConvertAddressFieldsToSystem1757000000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Update all Address fields to be system fields
        await queryRunner.query(`
            UPDATE "field" 
            SET "createdByType" = 'system' 
            WHERE "name" = 'Address' 
            AND "slug" = 'address' 
            AND "createdByType" = 'user'
        `);

        // Also update the icon to match system field standards
        await queryRunner.query(`
            UPDATE "field" 
            SET "icon" = 'mdi-map-marker' 
            WHERE "name" = 'Address' 
            AND "slug" = 'address'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert Address fields back to user fields
        await queryRunner.query(`
            UPDATE "field" 
            SET "createdByType" = 'user' 
            WHERE "name" = 'Address' 
            AND "slug" = 'address' 
            AND "createdByType" = 'system'
        `);

        // Revert icon back to default
        await queryRunner.query(`
            UPDATE "field" 
            SET "icon" = 'mdi-text' 
            WHERE "name" = 'Address' 
            AND "slug" = 'address'
        `);
    }
}
