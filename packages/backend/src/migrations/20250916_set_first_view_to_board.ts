import { MigrationInterface, QueryRunner } from "typeorm";

export class SetFirstViewToBoard20250916 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Make first view for each list a BOARD view (kanban) if it's not already.
        // Uses created_at ordering to determine the "first" view.
        await queryRunner.query(`
            UPDATE "view" SET type = 'board'
            WHERE id IN (
                SELECT id FROM (
                    SELECT id, ROW_NUMBER() OVER (PARTITION BY list_id ORDER BY created_at ASC) AS rn
                    FROM "view"
                ) t WHERE t.rn = 1
            ) AND type != 'board';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op rollback: reverting this reliably would require storing previous types.
        console.warn('Rollback not implemented for SetFirstViewToBoard20250916');
    }
}


