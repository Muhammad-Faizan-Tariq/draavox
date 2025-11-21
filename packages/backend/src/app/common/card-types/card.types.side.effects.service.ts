import { Injectable } from "@nestjs/common";
import { CardType } from "./card.type.entity";
import { InjectRepository } from "@nestjs/typeorm";
import { Workspace } from "../workspaces/workspace.entity";
import { Repository } from "typeorm";
import { CardTypeFieldsFactory } from "./card.type.fields.factory";
import { ListsService } from "../lists/lists.service";
import { WorkspaceTypes, ViewTypes } from "@tillywork/shared";

@Injectable()
export class CardTypesSideEffectsService {
    constructor(
        @InjectRepository(Workspace)
        private workspacesRepo: Repository<Workspace>,
        private cardTypeFieldsFactory: CardTypeFieldsFactory,
        private listsService: ListsService
    ) {}

    async postCreate({ cardType }: { cardType: CardType }): Promise<CardType> {
        cardType.workspace = await this.workspacesRepo.findOne({
            where: {
                id: cardType.workspace.id,
            },
        });

        await this.cardTypeFieldsFactory.createFields(cardType);

        // Create a list for the card type if it's in a CRM workspace
        if (cardType.workspace.type === WorkspaceTypes.CRM) {
            // Safety: skip creating a list if one with the same name already exists
            try {
                const existingLists = await this.listsService.findAll({
                    workspaceId: cardType.workspace.id,
                });

                const exists = existingLists.some(
                    (l) => l.name.toLowerCase() === cardType.name.toLowerCase()
                );

                if (!exists) {
                    await this.createListForCardType(cardType);
                }
            } catch (err) {
                // If check fails for any reason, fall back to attempting create
                await this.createListForCardType(cardType);
            }
        }

        return cardType;
    }

    private async createListForCardType(cardType: CardType): Promise<void> {
        try {
            // Get appropriate icon for the card type
            const icon = this.getIconForCardType(cardType.name);

            await this.listsService.create({
                name: cardType.name,
                workspaceId: cardType.workspace.id,
                defaultCardType: cardType,
                createDefaultStages: true,
                // Ensure system-created card-type lists default to BOARD
                defaultViewType: ViewTypes.BOARD,
                icon: icon,
                iconColor: "default",
            });
        } catch (error) {
            // Log error but don't fail the card type creation
            console.error(
                `Failed to create list for card type ${cardType.name}:`,
                error
            );
        }
    }

    private getIconForCardType(cardTypeName: string): string {
        const name = cardTypeName.toLowerCase();

        const iconMap: Record<string, string> = {
            contact: "mdi-account-group",
            contacts: "mdi-account-group",
            person: "mdi-account",
            people: "mdi-account-group",
            companies: "mdi-factory",
            company: "mdi-domain",
            deal: "mdi-handshake",
            deals: "mdi-handshake",
            opportunity: "mdi-trending-up",
            opportunities: "mdi-trending-up",
            lead: "mdi-account-plus",
            leads: "mdi-account-plus",
            task: "mdi-clipboard-list",
            tasks: "mdi-clipboard-list",
            invoice: "mdi-file-document",
            invoices: "mdi-file-document",
            quote: "mdi-file-document-edit",
            quotes: "mdi-file-document-edit",
            purchase: "mdi-cart",
            purchases: "mdi-cart",
            product: "mdi-package-variant",
            products: "mdi-package-variant",
            project: "mdi-folder",
            projects: "mdi-folder",
        };

        return iconMap[name] || "mdi-card-outline";
    }
}
