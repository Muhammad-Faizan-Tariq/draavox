import { MigrationInterface, QueryRunner } from "typeorm";

export class RenameViewNames20250916 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Rename existing view names: 'Board' -> 'Kanban', 'Table' -> 'Board'
        await queryRunner.query(`
            UPDATE "view" SET name = 'Kanban' WHERE name = 'Board';
            UPDATE "view" SET name = 'Board' WHERE name = 'Table';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert names
        await queryRunner.query(`
            UPDATE "view" SET name = 'Board' WHERE name = 'Kanban';
            UPDATE "view" SET name = 'Table' WHERE name = 'Board';
        `);
    }
}


