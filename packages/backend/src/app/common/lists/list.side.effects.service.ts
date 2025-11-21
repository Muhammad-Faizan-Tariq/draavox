import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { List } from "./list.entity";
import { ListStagesService } from "./list-stages/list.stages.service";
import { DEFAULT_LIST_STAGES } from "./types";
import { ViewsService } from "../views/views.service";
import { ListStage } from "./list-stages/list.stage.entity";
import { Field } from "../fields/field.entity";
import { ListGroupOptions, ListType, ViewTypes } from "@tillywork/shared";

@Injectable()
export class ListSideEffectsService {
    constructor(
        @InjectRepository(List)
        private listsRepository: Repository<List>,
        @InjectRepository(Field)
        private fieldsRepository: Repository<Field>,
        private listStagesService: ListStagesService,
        private viewsService: ViewsService
    ) {}

    async postCreate({
        list,
        defaultViewType,
        createDefaultStages,
    }: {
        list: List;
        defaultViewType?: ViewTypes;
        createDefaultStages: boolean;
    }) {
        if (createDefaultStages) {
            if (list.type === ListType.DEALS) {
                list = await this.createCrmDealStages(list);
            } else {
                list = await this.createDefaultStages(list);
            }
        }

        list = await this.createDefaultTableView({
            list,
            defaultViewType,
        });

        // Associate card type fields with the list
        await this.associateCardTypeFields(list);

        return list;
    }

    async createDefaultStages(list: List): Promise<List> {
        const defaultStagesPromises = DEFAULT_LIST_STAGES.map((stage) => {
            return new Promise<ListStage>((resolve) => {
                this.listStagesService
                    .create({
                        name: stage.name,
                        listId: list.id,
                        color: stage.color,
                        order: stage.order,
                        isCompleted: stage.isCompleted,
                    })
                    .then((stage) => resolve(stage));
            });
        });

        list.listStages = await Promise.all(defaultStagesPromises);

        return list;
    }

    async createCrmDealStages(list: List): Promise<List> {
        const dealStages = [
            {
                name: "Lead",
                color: "default",
            },
            {
                name: "Qualified",
                color: "success",
            },
            {
                name: "Meeting Scheduled",
                color: "success",
            },
            {
                name: "Demo",
                color: "success",
            },
            {
                name: "Proposal Made",
                color: "success",
            },
            {
                name: "Negotiations",
                color: "success",
            },
            {
                name: "Won",
                color: "success",
            },
            {
                name: "Lost",
                color: "error",
            },
        ];

        const defaultStagesPromises = dealStages.map((stage, index) => {
            return new Promise<ListStage>((resolve) => {
                this.listStagesService
                    .create({
                        name: stage.name,
                        listId: list.id,
                        color: stage.color,
                        order: index + 1,
                    })
                    .then((stage) => resolve(stage));
            });
        });

        list.listStages = await Promise.all(defaultStagesPromises);

        return list;
    }

    async createDefaultTableView({
        list,
        // Change default from TABLE to BOARD so new lists default to Kanban
        defaultViewType = ViewTypes.BOARD,
    }: {
        list: List;
        defaultViewType: ViewTypes;
    }): Promise<List> {
        const viewOptions = [
            {
                // Rename default names: previous "Table" -> now "Board"
                name: "Board",
                type: ViewTypes.TABLE,
            },
            {
                // Rename previous "Board" -> now "Kanban"
                name: "Kanban",
                type: ViewTypes.BOARD,
            },
        ];
        const selectedViewType = viewOptions.find(
            (option) => option.type === defaultViewType
        );

        const defaultView = await this.viewsService.create({
            name: selectedViewType.name,
            listId: list.id,
            type: selectedViewType.type,
            options: {
                groupBy: {
                    type: ListGroupOptions.ALL,
                },
            },
        });

        list.views = [defaultView];

        return list;
    }

    async associateCardTypeFields(list: List): Promise<void> {
        // Get all fields associated with this list's default card type
        const cardTypeFields = await this.fieldsRepository.find({
            where: {
                cardType: {
                    id: list.defaultCardType.id,
                },
            },
        });

        if (cardTypeFields.length > 0) {
            // Associate these fields with the list
            list.fields = cardTypeFields;
            await this.listsRepository.save(list);
        }
    }
}
