import { MigrationInterface, QueryRunner } from "typeorm";
import { FieldTypes, WorkspaceTypes } from "@tillywork/shared";

export class AddDefaultFieldsToCrmCardTypes1748000000000
    implements MigrationInterface
{
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Get all CRM workspaces and their card types
        const crmWorkspaces = await queryRunner.query(
            `
            SELECT w.id as "workspaceId", w.type as "workspaceType"
            FROM workspace w
            WHERE w.type = $1
        `,
            [WorkspaceTypes.CRM]
        );

        for (const workspace of crmWorkspaces) {
            // Get all card types for this CRM workspace
            const cardTypes = await queryRunner.query(
                `
                SELECT id, name, "workspaceId"
                FROM card_type 
                WHERE "workspaceId" = $1
            `,
                [workspace.workspaceId]
            );

            for (const cardType of cardTypes) {
                // Skip card types that already have explicit field definitions
                // We only want to add default fields for truly custom/system types.
                if (
                    ["Lead", "Contact", "Company", "Deal", "Product"].includes(
                        cardType.name
                    )
                ) {
                    continue;
                }

                // Define default fields for custom CRM card types
                const defaultFields = [
                    {
                        name: "Name",
                        slug: "name",
                        type: FieldTypes.TEXT,
                        icon: "mdi-text-recognition",
                        isTitle: true,
                        required: true,
                    },
                    {
                        name: "Lead Stage",
                        slug: "lead_stage",
                        type: FieldTypes.DROPDOWN,
                        icon: "mdi-circle-slice-8",
                        isPinned: true,
                        items: [
                            { item: "New Lead" },
                            { item: "Engaged" },
                            { item: "Qualified Lead" },
                            { item: "Contacted" },
                            { item: "Nurture" },
                            { item: "Customer" },
                            { item: "Unqualified" },
                            { item: "Bad timing" },
                        ],
                    },
                    {
                        name: "Description",
                        slug: "description",
                        type: FieldTypes.RICH,
                        icon: "mdi-text-box",
                        isDescription: true,
                    },
                ];

                for (const field of defaultFields) {
                    // Check if the field already exists
                    const existingField = await queryRunner.query(
                        `
                        SELECT id FROM field 
                        WHERE "cardTypeId" = $1 AND slug = $2
                    `,
                        [cardType.id, field.slug]
                    );

                    if (existingField.length === 0) {
                        // If the field doesn't exist, create it
                        await queryRunner.query(
                            `
                            INSERT INTO field (name, slug, icon, type, "cardTypeId", "workspaceId", "createdAt", "updatedAt", "createdByType", "isTitle", "isDescription", "isPinned", "required", "items")
                            VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW(), 'system', $7, $8, $9, $10, $11)
                        `,
                            [
                                field.name,
                                field.slug,
                                field.icon,
                                field.type,
                                cardType.id,
                                cardType.workspaceId,
                                field.isTitle ?? false,
                                field.isDescription ?? false,
                                field.isPinned ?? false,
                                field.required ?? false,
                                field.items
                                    ? JSON.stringify(field.items)
                                    : null,
                            ]
                        );
                    }
                }
            }
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Get all CRM workspaces
        const crmWorkspaces = await queryRunner.query(
            `
            SELECT w.id as "workspaceId"
            FROM workspace w
            WHERE w.type = $1
        `,
            [WorkspaceTypes.CRM]
        );

        for (const workspace of crmWorkspaces) {
            // Get all custom card types for this CRM workspace (excluding default ones)
            const customCardTypes = await queryRunner.query(
                `
                SELECT id
                FROM card_type 
                WHERE "workspaceId" = $1 AND name NOT IN ('Lead', 'Contact', 'Company', 'Deal', 'Product')
            `,
                [workspace.workspaceId]
            );

            for (const cardType of customCardTypes) {
                // Remove the default fields we added
                await queryRunner.query(
                    `
                    DELETE FROM field 
                    WHERE "cardTypeId" = $1 AND slug IN ('name', 'lead_stage', 'description')
                    AND "createdByType" = 'system'
                `,
                    [cardType.id]
                );
            }
        }
    }
}
