import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddEmailVerificationToUser1748000000000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumns("user", [
            new TableColumn({
                name: "isEmailVerified",
                type: "boolean",
                isNullable: false,
                default: false,
            }),
            new TableColumn({
                name: "emailVerificationCode",
                type: "varchar",
                length: "6",
                isNullable: true,
            }),
            new TableColumn({
                name: "emailVerificationCodeExpiresAt",
                type: "timestamp",
                isNullable: true,
            }),
            new TableColumn({
                name: "passwordResetCode",
                type: "varchar",
                length: "6",
                isNullable: true,
            }),
            new TableColumn({
                name: "passwordResetCodeExpiresAt",
                type: "timestamp",
                isNullable: true,
            }),
        ]);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("user", "passwordResetCodeExpiresAt");
        await queryRunner.dropColumn("user", "passwordResetCode");
        await queryRunner.dropColumn("user", "emailVerificationCodeExpiresAt");
        await queryRunner.dropColumn("user", "emailVerificationCode");
        await queryRunner.dropColumn("user", "isEmailVerified");
    }
}
