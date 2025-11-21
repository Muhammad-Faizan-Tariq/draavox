import { Injectable } from "@nestjs/common";
import { Workspace } from "./workspace.entity";
import { SpacesService } from "../spaces/spaces.service";
import { DEFAULT_SPACES } from "../spaces/types";
import { CardTypesService } from "../card-types/card.types.service";
import { ListsService } from "../lists/lists.service";
import { List } from "../lists/list.entity";
import { Space } from "../spaces/space.entity";
import { ListType, ViewTypes, WorkspaceTypes } from "@tillywork/shared";

@Injectable()
export class WorkspaceSideEffectsService {
    constructor(
        private spacesService: SpacesService,
        private cardTypesService: CardTypesService,
        private listsService: ListsService
    ) {}

    async handleWorkspaceSetup({
        workspace,
    }: {
        workspace: Workspace;
    }): Promise<Workspace> {
        workspace.cardTypes =
            await this.cardTypesService.createDefaultWorkspaceTypes(workspace);

        switch (workspace.type) {
            case WorkspaceTypes.CRM: {
                const contactCardType = workspace.cardTypes.find(
                    (cardType) => cardType.name === "Contact"
                );
                workspace.defaultCardType =
                    contactCardType ?? workspace.cardTypes[0];
                workspace.defaultCardTypeId = workspace.defaultCardType.id;

                // await this.handleCrmSetup({ workspace });
                // NOTE: Disabled automatic CRM list creation during workspace setup to
                // avoid duplicate lists being created from multiple side-effect flows.
                // If you need to re-enable, uncomment the line above.
                break;
            }

            case WorkspaceTypes.PROJECT_MANAGEMENT:
                workspace.spaces = await this.handleProjectManagementSetup({
                    workspace,
                });

                workspace.defaultCardType = workspace.cardTypes[0];
                workspace.defaultCardTypeId = workspace.defaultCardType.id;
                break;
        }

        return workspace;
    }

    async handleProjectManagementSetup({
        workspace,
    }: {
        workspace: Workspace;
    }): Promise<Space[]> {
        const spacePromises = DEFAULT_SPACES.map((space) => {
            return new Promise((resolve) => {
                this.spacesService
                    .create({
                        name: space.name,
                        workspaceId: workspace.id,
                        createOnboardingData: true,
                    })
                    .then((space) => resolve(space));
            });
        });

        const result = await Promise.allSettled(spacePromises);

        return [(result[0] as any).value];
    }

    async handleCrmSetup({
        workspace,
    }: {
        workspace: Workspace;
    }): Promise<List[]> {
        const lists = [
            {
                name: "Contacts",
                defaultCardType: workspace.cardTypes.find(
                    (cardType) => cardType.name === "Contact"
                ),
                icon: "mdi-account-group",
                type: ListType.CONTACTS,
            },
            {
                name: "Companies",
                defaultCardType: workspace.cardTypes.find(
                    (cardType) => cardType.name === "Company"
                ),
                icon: "mdi-domain",
                type: ListType.COMPANIES,
            },
            {
                name: "Deals",
                defaultCardType: workspace.cardTypes.find(
                    (cardType) => cardType.name === "Deal"
                ),
                icon: "mdi-handshake",
                type: ListType.DEALS,
                defaultViewType: ViewTypes.BOARD,
                createDefaultStages: true,
            },
            {
                name: "Products",
                defaultCardType: workspace.cardTypes.find(
                    (cardType) => cardType.name === "Product"
                ),
                icon: "mdi-package-variant",
                type: ListType.PRODUCTS,
            },
            {
                name: "Leads",
                defaultCardType: workspace.cardTypes.find(
                    (cardType) => cardType.name === "Lead"
                ),
                icon: "mdi-lead-pencil",
                type: ListType.LEADS,
                defaultViewType: ViewTypes.BOARD,
                createDefaultStages: true,
            },
        ];

        // const listPromises = lists.map((list) =>
        //     this.listsService.create({
        //         ...list,
        //         workspaceId: workspace.id,
        //     })
        // );

        // const crmLists = await Promise.all(listPromises);

        // return crmLists;
        // NOTE: Creation above is commented out to prevent duplicates. Function
        // still returns an empty array when disabled.
        return [];
    }
}
