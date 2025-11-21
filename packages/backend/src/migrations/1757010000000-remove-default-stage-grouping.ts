import { MigrationInterface, QueryRunner } from "typeorm";

export class RemoveDefaultStageGrouping1757010000000
    implements MigrationInterface
{
    name = "RemoveDefaultStageGrouping1757010000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Update all views that have groupBy set to LIST_STAGE to ALL
        await queryRunner.query(`
            UPDATE "view" 
            SET options = jsonb_set(
                options, 
                '{groupBy,type}', 
                '"ALL"'
            )
            WHERE options->'groupBy'->>'type' = 'LIST_STAGE'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert views back to LIST_STAGE grouping if they have list stages
        await queryRunner.query(`
            UPDATE "view" 
            SET options = jsonb_set(
                options, 
                '{groupBy,type}', 
                '"LIST_STAGE"'
            )
            WHERE options->'groupBy'->>'type' = 'ALL'
            AND EXISTS (
                SELECT 1 FROM "list" l
                JOIN "list_stage" ls ON l.id = ls."listId"
                WHERE l.id = "view"."listId"
                LIMIT 1
            )
        `);
    }
}
