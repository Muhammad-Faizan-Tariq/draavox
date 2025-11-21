import {
    forwardRef,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
    Brackets,
    FindOptionsWhere,
    Repository,
    UpdateResult,
    In,
} from "typeorm";
import { Card } from "./card.entity";
import { CreateCardDto } from "./dto/create.card.dto";
import { UpdateCardDto } from "./dto/update.card.dto";
import { FilterGroup, QueryFilter } from "../filters/types";
import { QueryBuilderHelper } from "../helpers/query.builder.helper";
import { CardListsService } from "./card-lists/card.lists.service";
import { CardList } from "./card-lists/card.list.entity";
import { List } from "../lists/list.entity";
import { IsNotEmpty, IsNumber } from "class-validator";
import { RelationIdLoader } from "typeorm/query-builder/relation-id/RelationIdLoader";
import { RelationCountLoader } from "typeorm/query-builder/relation-count/RelationCountLoader";
import { RawSqlResultsToEntityTransformer } from "typeorm/query-builder/transformer/RawSqlResultsToEntityTransformer";
import { RelationCountMetadataToAttributeTransformer } from "typeorm/query-builder/relation-count/RelationCountMetadataToAttributeTransformer";
import { RelationIdMetadataToAttributeTransformer } from "typeorm/query-builder/relation-id/RelationIdMetadataToAttributeTransformer";
import { ClsService } from "nestjs-cls";
import {
    assertNotNullOrUndefined,
    PermissionLevel,
    TriggerType,
} from "@tillywork/shared";
import { AccessControlService } from "../auth/services/access.control.service";
import { Field } from "../fields/field.entity";
import { AclContext } from "../auth/context/acl.context";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { TriggerEvent } from "../automations/events/trigger.event";
import { ConfigService } from "@nestjs/config";
import { Content } from "@tiptap/core";

export type CardFindAllResult = {
    total: number;
    cards: Card[];
};

export type CardBacklink = {
    fieldId: number;
    fieldSlug: string;
    fieldName: string;
    fromCardTypeId: number;
    fromCardTypeName: string;
    cards: Card[];
};

export class FindAllParams {
    @IsNotEmpty()
    @IsNumber()
    listId: number;

    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: "ASC" | "DESC";
    hideCompleted?: boolean;
    filters?: QueryFilter;
    hideChildren?: boolean;
}

@Injectable()
export class CardsService {
    private readonly logger = new Logger("CardsService");
    constructor(
        @InjectRepository(Card)
        private cardsRepository: Repository<Card>,
        private cardListsService: CardListsService,
        @Inject(forwardRef(() => AccessControlService))
        private accessControlService: AccessControlService,
        private clsService: ClsService,
        private readonly aclContext: AclContext,
        private eventEmitter: EventEmitter2,
        private configService: ConfigService
    ) {}

    async findAll({
        listId,
        page = 1,
        limit = 10,
        sortBy = "cardLists.order",
        sortOrder = "ASC",
        hideCompleted,
        filters,
        hideChildren,
    }: FindAllParams): Promise<CardFindAllResult> {
        const user = this.clsService.get("user");

        await this.accessControlService.authorize(
            user,
            "list",
            listId,
            PermissionLevel.VIEWER
        );

        const skip = (page - 1) * limit;
        const take = limit != -1 ? limit : undefined;

        // Start building the query
        const queryBuilder = this.cardsRepository
            .createQueryBuilder("card")
            .leftJoinAndSelect("card.cardLists", "cardLists")
            .leftJoinAndSelect("cardLists.listStage", "listStage")
            .leftJoinAndSelect("card.children", "children")
            .leftJoinAndSelect("children.cardLists", "childrenCardLists")
            .leftJoinAndSelect(
                "childrenCardLists.listStage",
                "childrenListStage"
            )
            .innerJoinAndSelect("card.type", "type")
            .where("cardLists.list.id = :listId", { listId });

        if (hideCompleted) {
            queryBuilder.andWhere("listStage.isCompleted IS NOT TRUE");
        }

        if (hideChildren) {
            queryBuilder.andWhere("card.parentId IS NULL");
        }

        if (filters && filters.where) {
            QueryBuilderHelper.buildQuery(
                queryBuilder,
                filters.where as FilterGroup
            );
        }

        if (sortBy && sortOrder) {
            queryBuilder.addOrderBy(sortBy, sortOrder, "NULLS LAST");
        }

        /**
         * TypeORM doesn't support querying while ordering
         * on a JSONB column using getMany or getManyAndCount,
         * so we have to extract the SQL and run it manually.
         */
        const [sql, params] = queryBuilder.getQueryAndParameters();

        const connection = this.cardsRepository.manager.connection;
        const queryRunner = connection.createQueryRunner(
            connection.defaultReplicationModeForReads()
        );

        try {
            // Taken from https://github.com/typeorm/typeorm/blob/master/src/query-builder/SelectQueryBuilder.ts#L3373
            const relationIdLoader = new RelationIdLoader(
                connection,
                queryRunner,
                queryBuilder.expressionMap.relationIdAttributes
            );
            const relationCountLoader = new RelationCountLoader(
                connection,
                queryRunner,
                queryBuilder.expressionMap.relationCountAttributes
            );

            const relationIdMetadataTransformer =
                new RelationIdMetadataToAttributeTransformer(
                    queryBuilder.expressionMap
                );
            relationIdMetadataTransformer.transform();
            const relationCountMetadataTransformer =
                new RelationCountMetadataToAttributeTransformer(
                    queryBuilder.expressionMap
                );
            relationCountMetadataTransformer.transform();

            const rawResults = await queryRunner.query(
                sql + ` OFFSET ${skip} LIMIT ${take}`,
                params,
                true
            );

            const rawRelationIdResults = await relationIdLoader.load(
                rawResults.records
            );
            const rawRelationCountResults = await relationCountLoader.load(
                rawResults.records
            );
            const transformer = new RawSqlResultsToEntityTransformer(
                queryBuilder.expressionMap,
                connection.driver,
                rawRelationIdResults,
                rawRelationCountResults,
                queryRunner
            );

            const totalCountQuery = queryBuilder.clone().orderBy();
            const totalResult = await totalCountQuery.getCount();
            const total = totalResult ?? 0;

            const cards = transformer.transform(
                rawResults.records,
                queryBuilder.expressionMap.mainAlias
            );

            // Resolve mirror field values
            await this.resolveMirrorFields(cards);

            return { cards, total };
        } finally {
            await queryRunner.release();
        }
    }

    async findOne(id: number, relations: string[] = []): Promise<Card> {
        const user = this.clsService.get("user");

        const card = await this.cardsRepository.findOne({
            where: { id },
            relations: [
                "cardLists",
                "cardLists.listStage",
                "cardLists.list.space",
                "parent",
                "children",
                "children.cardLists",
                "children.cardLists.listStage",
                "workspace",
                ...relations,
            ],
        });

        if (!card) {
            throw new NotFoundException(`Card with ID ${id} not found`);
        }

        if (!this.aclContext.shouldSkipAcl()) {
            await this.accessControlService.authorize(
                user,
                "list",
                card.cardLists.map((cardList) => cardList.listId),
                PermissionLevel.VIEWER
            );
        }

        await this.resolveMirrorFields([card]);

        return card;
    }

    /**
     * Resolves mirror field values for an array of cards.
     * For each mirror field in the card type, fetches the related card
     * and populates the mirror field value from it.
     */
    private async resolveMirrorFields(cards: Card[]): Promise<void> {
        if (!cards || cards.length === 0) return;

        const { FieldTypes } = await import("@tillywork/shared");

        // Group cards by type to optimize field queries
        const cardsByType = new Map<number, Card[]>();
        for (const card of cards) {
            const typeId =
                typeof card.type === "object" ? card.type.id : card.type;
            if (!cardsByType.has(typeId)) {
                cardsByType.set(typeId, []);
            }
            const typeCardsList = cardsByType.get(typeId);
            if (typeCardsList) {
                typeCardsList.push(card);
            }
        }

        for (const [typeId, typeCards] of cardsByType.entries()) {
            // Get all mirror fields for this card type
            const mirrorFields = await this.cardsRepository.manager
                .getRepository(Field)
                .find({
                    where: {
                        cardType: { id: typeId },
                        type: FieldTypes.MIRROR,
                    },
                });

            if (mirrorFields.length === 0) continue;

            // For each card, resolve all mirror fields
            for (const card of typeCards) {
                for (const mirrorField of mirrorFields) {
                    if (
                        !mirrorField.sourceRelationFieldId ||
                        !mirrorField.mirrorFieldId
                    ) {
                        continue;
                    }

                    // Get the source relation field
                    const sourceField = await this.cardsRepository.manager
                        .getRepository(Field)
                        .findOne({
                            where: { id: mirrorField.sourceRelationFieldId },
                        });

                    if (!sourceField) continue;

                    // Get the related card ID(s) from the source field (stored by slug)
                    const relatedCardIds = card.data[(sourceField as any).slug];
                    if (
                        !relatedCardIds ||
                        (Array.isArray(relatedCardIds) &&
                            relatedCardIds.length === 0)
                    ) {
                        // Write mirror value using mirror field slug to align with frontend binding
                        card.data[(mirrorField as any).slug] = null;
                        continue;
                    }

                    // Fetch the related card(s)
                    const cardIdArray = Array.isArray(relatedCardIds)
                        ? relatedCardIds.map((id) => Number(id))
                        : [Number(relatedCardIds)];

                    const relatedCards = await this.cardsRepository.find({
                        where: { id: In(cardIdArray) },
                    });

                    if (relatedCards.length === 0) {
                        card.data[mirrorField.id] = null;
                        continue;
                    }

                    // Extract the mirrored field value from the related card(s)
                    // We must resolve the target field slug to access rc.data correctly
                    const mirrorTargetField = await this.cardsRepository.manager
                        .getRepository(Field)
                        .findOne({ where: { id: mirrorField.mirrorFieldId } });
                    const mirrorTargetSlug = (mirrorTargetField as any)
                        ?.slug as string | undefined;
                    if (!mirrorTargetSlug) {
                        card.data[(mirrorField as any).slug] = null;
                        continue;
                    }

                    if (sourceField.multiple) {
                        // If relation is multiple, return array of values
                        card.data[(mirrorField as any).slug] = relatedCards.map(
                            (rc) => rc.data[mirrorTargetSlug] ?? null
                        );
                    } else {
                        // If relation is single, return single value
                        card.data[(mirrorField as any).slug] =
                            relatedCards[0]?.data[mirrorTargetSlug] ?? null;
                    }
                }
            }
        }
    }

    async searchCards({
        keyword,
        workspaceId,
        cardTypeId,
    }: {
        keyword: string;
        cardTypeId: number;
        workspaceId: number;
    }): Promise<Card[]> {
        const titleField = await this.cardsRepository.manager
            .getRepository(Field)
            .findOne({
                where: {
                    cardType: {
                        id: cardTypeId,
                    },
                    isTitle: true,
                },
            });

        const queryBuilder = this.cardsRepository
            .createQueryBuilder("card")
            .where(
                new Brackets((qb) => {
                    qb.where(
                        `card.data ->> '${titleField.slug}' ILIKE :keyword`,
                        { keyword: `%${keyword}%` }
                    );
                })
            )
            .andWhere("card.workspaceId = :workspaceId", { workspaceId })
            .andWhere(`card.typeId = :cardTypeId`, { cardTypeId })
            .orderBy("card.createdAt", "DESC")
            .limit(15);

        const cards = await queryBuilder.getMany();
        await this.resolveMirrorFields(cards);
        return cards;
    }

    async findBySlug({
        keyword,
        workspaceId,
        cardTypeId,
    }: {
        keyword: string;
        workspaceId: number;
        cardTypeId: number;
    }): Promise<Card> {
        const user = this.clsService.get("user");

        // authorize access to workspace
        await this.accessControlService.authorize(
            user,
            "workspace",
            workspaceId,
            PermissionLevel.VIEWER
        );

        const titleField = await this.cardsRepository.manager
            .getRepository(Field)
            .findOne({
                where: {
                    cardType: {
                        id: cardTypeId,
                    },
                    isTitle: true,
                },
            });

        if (!titleField) {
            throw new NotFoundException(
                `Title field not found for cardType ${cardTypeId}`
            );
        }

        const qb = this.cardsRepository
            .createQueryBuilder("card")
            .leftJoinAndSelect("card.type", "type")
            .leftJoinAndSelect("card.cardLists", "cardLists")
            .leftJoinAndSelect("cardLists.listStage", "listStage")
            .leftJoinAndSelect("cardLists.list", "list")
            .where("card.workspaceId = :workspaceId", { workspaceId })
            .andWhere("card.typeId = :cardTypeId", { cardTypeId })
            .andWhere(`card.data ->> '${titleField.slug}' ILIKE :keyword`, {
                keyword: keyword,
            });

        const card = await qb.getOne();

        if (!card) {
            throw new NotFoundException(`Card not found for '${keyword}'`);
        }

        return card;
    }

    async create(createCardDto: CreateCardDto): Promise<Card> {
        // Authorize: only users with EDITOR or OWNER permission on the workspace
        const user = this.clsService.get("user");
        await this.accessControlService.authorize(
            user,
            "workspace",
            createCardDto.workspaceId,
            PermissionLevel.EDITOR
        );

        const card = this.cardsRepository.create({
            parent: {
                id: createCardDto.parentId,
            },
            ...createCardDto,
            type: {
                id: createCardDto.type,
            },
            createdBy: createCardDto.createdBy
                ? {
                      id: createCardDto.createdBy,
                  }
                : undefined,
            workspace: {
                id: createCardDto.workspaceId,
            },
        });

        await this.cardsRepository.save(card);

        if (createCardDto.listId) {
            const cardList = await this.cardListsService.create({
                cardId: card.id,
                listId: createCardDto.listId,
                listStageId:
                    createCardDto.listStageId ?? createCardDto.listStage?.id,
            });
            card.cardLists = [cardList];
        }

        if (createCardDto.createdByType !== "automation") {
            this.eventEmitter.emit(
                "automation.trigger",
                new TriggerEvent(TriggerType.CARD_CREATED, card.id, card)
            );
        }

        return card;
    }

    async createBulk(createCardsDto: CreateCardDto[]): Promise<Card[]> {
        const user = this.clsService.get("user");

        return await this.cardsRepository.manager.transaction(
            async (transactionalEntityManager) => {
                const cardsToInsert: Card[] = [];
                const cardListsToInsert: CardList[] = [];

                // Step 1: Create card entities in memory
                for (const dto of createCardsDto) {
                    await this.accessControlService.authorize(
                        user,
                        "workspace",
                        dto.workspaceId,
                        PermissionLevel.EDITOR
                    );

                    const card = transactionalEntityManager
                        .getRepository(Card)
                        .create({
                            parent: dto.parentId
                                ? { id: dto.parentId }
                                : undefined,
                            ...dto,
                            type: { id: dto.type },
                            createdBy: dto.createdBy
                                ? { id: dto.createdBy }
                                : undefined,
                            workspace: { id: dto.workspaceId },
                        });

                    cardsToInsert.push(card);
                }

                // Step 2: Bulk save cards
                const insertedCards = await transactionalEntityManager
                    .getRepository(Card)
                    .save(cardsToInsert);

                // Step 3: Prepare cardLists for each created card
                for (let i = 0; i < insertedCards.length; i++) {
                    const card = insertedCards[i];
                    const dto = createCardsDto[i];

                    if (dto.listId) {
                        const cardList = transactionalEntityManager
                            .getRepository(CardList)
                            .create({
                                card: { id: card.id },
                                list: { id: dto.listId },
                                listStage: dto.listStageId
                                    ? { id: dto.listStageId }
                                    : dto.listStage
                                    ? { id: dto.listStage.id }
                                    : {},
                            });

                        cardListsToInsert.push(cardList);
                    }
                }

                // Step 4: Bulk save cardLists
                const savedCardLists = await transactionalEntityManager
                    .getRepository(CardList)
                    .save(cardListsToInsert);

                // Step 5: Attach cardLists to their corresponding cards (in-memory)
                const cardListsByCardId = new Map<number, CardList[]>();
                for (const cl of savedCardLists) {
                    const arr = cardListsByCardId.get(cl.card.id) ?? [];
                    arr.push(cl);
                    cardListsByCardId.set(cl.card.id, arr);
                }

                for (const card of insertedCards) {
                    card.cardLists = cardListsByCardId.get(card.id) || [];
                }

                // Step 6: Trigger automation events for each non-automation card
                for (const card of insertedCards) {
                    const dto = createCardsDto.find(
                        (d) => d.workspaceId === card.workspace.id
                    );
                    if (dto?.createdByType !== "automation") {
                        this.eventEmitter.emit(
                            "automation.trigger",
                            new TriggerEvent(
                                TriggerType.CARD_CREATED,
                                card.id,
                                card
                            )
                        );
                    }
                }

                // Step 7: Return cards with attached cardLists (no need to refetch)
                return insertedCards;
            }
        );
    }

    /**
     * Returns cards that reference the given card via any relation (FieldTypes.CARD)
     * fields whose dataCardType matches the current card type. Results are grouped by field.
     */
    async getBacklinks(cardId: number): Promise<CardBacklink[]> {
        const target = await this.findOne(cardId);

        // Find all fields in the same workspace that reference this card's type
        const fields = await this.cardsRepository.manager
            .getRepository(Field)
            .find({
                where: {
                    workspace: { id: target.workspaceId },
                    dataCardType: { id: target.type.id },
                },
                relations: ["cardType"],
            });

        const backlinks: CardBacklink[] = [];

        for (const field of fields) {
            const qb = this.cardsRepository
                .createQueryBuilder("card")
                .innerJoinAndSelect("card.type", "type")
                .leftJoinAndSelect("card.cardLists", "cardLists")
                .leftJoinAndSelect("cardLists.listStage", "listStage")
                .where("card.workspaceId = :workspaceId", {
                    workspaceId: target.workspaceId,
                })
                .andWhere("card.typeId = :cardTypeId", {
                    cardTypeId: (field.cardType as any)?.id,
                });

            // card.data.<slug> contains target id
            QueryBuilderHelper.fieldFilterToQuery(qb, {
                field: `card.data.${field.slug}`,
                operator: "in",
                value: [target.id.toString()],
            } as any);

            const cards = await qb.orderBy("card.createdAt", "DESC").getMany();

            if (cards.length) {
                backlinks.push({
                    fieldId: field.id,
                    fieldSlug: field.slug,
                    fieldName: field.name,
                    fromCardTypeId: (field.cardType as any)?.id,
                    fromCardTypeName: (field.cardType as any)?.name,
                    cards,
                });
            }
        }

        return backlinks;
    }

    async update(id: number, updateCardDto: UpdateCardDto): Promise<Card> {
        const user = this.clsService.get("user");
        const card = await this.findOne(id);

        if (!this.aclContext.shouldSkipAcl()) {
            await this.accessControlService.authorize(
                user,
                "list",
                card.cardLists.map((cardList) => cardList.listId),
                PermissionLevel.EDITOR
            );
        }

        this.cardsRepository.merge(card, updateCardDto);

        return this.cardsRepository.save(card);
    }

    async batchUpdate(
        where: FindOptionsWhere<Card>,
        updateCardDto: UpdateCardDto
    ): Promise<UpdateResult> {
        return this.cardsRepository.update(where, updateCardDto);
    }

    async remove(id: number): Promise<void> {
        const user = this.clsService.get("user");
        const card = await this.findOne(id);

        if (!this.aclContext.shouldSkipAcl()) {
            await this.accessControlService.authorize(
                user,
                "workspace",
                card.workspace.id,
                PermissionLevel.EDITOR
            );
        }

        await this.cardsRepository.softRemove(card);
    }

    async getCardTitle(card: Card): Promise<string> {
        assertNotNullOrUndefined(
            card.type,
            "[CardsService#getCardTitle] Card type is empty"
        );

        const titleField = await this.cardsRepository.manager
            .getRepository(Field)
            .findOne({
                where: {
                    cardType: { id: card.type.id },
                    isTitle: true,
                },
            });

        assertNotNullOrUndefined(
            titleField,
            "[CardsService#getCardTitle] Title field not found"
        );

        return card.data?.[titleField.slug];
    }

    getCardUrl(card: Card): string {
        return `${this.configService.get("TW_FRONTEND_URL")}/card/${card.id}`;
    }

    async getCardFields(card: Card): Promise<Field[]> {
        return this.cardsRepository.manager.getRepository(Field).findBy({
            cardType: {
                id: card.type.id,
            },
        });
    }

    async getDescriptionField(card: Card): Promise<Field | null> {
        return this.cardsRepository.manager.getRepository(Field).findOneBy({
            isDescription: true,
            cardType: {
                id: card.type.id,
            },
        });
    }

    async updateCardDescription(
        cardId: number,
        description: Content
    ): Promise<Card> {
        const card = await this.aclContext.run(true, () =>
            this.findOne(cardId)
        );

        const descriptionField = await this.getDescriptionField(card);
        assertNotNullOrUndefined(descriptionField, "descriptionField");

        card.data[descriptionField.slug] = description;

        await this.cardsRepository.save(card);
        return card;
    }

    async getProductsByWorkspace(workspaceId: number): Promise<Card[]> {
        const user = this.clsService.get("user");

        await this.accessControlService.authorize(
            user,
            "workspace",
            workspaceId,
            PermissionLevel.VIEWER
        );

        // Find the Product and Inventory card types for this workspace
        const cardTypes = await this.cardsRepository.manager
            .getRepository("CardType")
            .find({
                where: {
                    workspace: { id: workspaceId },
                    name: In(["Product", "Inventory"]),
                },
            });

        if (cardTypes.length === 0) {
            return [];
        }

        // Get all cards of Product or Inventory type in this workspace
        const products = await this.cardsRepository.find({
            where: {
                workspaceId,
                type: { id: In(cardTypes.map((ct) => ct.id)) },
            },
            relations: ["type"],
        });

        return products;
    }

    /**
     * Get all contacts from a workspace with their associated company data
     * Fetches Contact and Person type cards and enriches them with company information
     * @param workspaceId - The workspace ID to fetch contacts from
     * @returns Promise<Card[]> - Array of contact cards with company data
     */
    async getContactsByWorkspace(workspaceId: number): Promise<Card[]> {
        const user = this.clsService.get("user");

        // Authorize user access to workspace
        await this.accessControlService.authorize(
            user,
            "workspace",
            workspaceId,
            PermissionLevel.VIEWER
        );

        // Find Contact and Person card types for this workspace
        const cardTypes = await this.cardsRepository.manager
            .getRepository("CardType")
            .find({
                where: {
                    workspace: { id: workspaceId },
                    name: In(["Contact", "Person"]),
                },
            });

        if (cardTypes.length === 0) {
            return [];
        }

        // Fetch all contact cards from the workspace
        const contacts = await this.cardsRepository.find({
            where: {
                workspaceId,
                type: { id: In(cardTypes.map((ct) => ct.id)) },
            },
            relations: ["type"],
        });

        // Find Company card types for this workspace
        const companyCardTypes = await this.cardsRepository.manager
            .getRepository("CardType")
            .find({
                where: {
                    workspace: { id: workspaceId },
                    name: In(["Company"]),
                },
            });

        // Fetch all company cards
        let companies: Card[] = [];
        if (companyCardTypes.length > 0) {
            companies = await this.cardsRepository.find({
                where: {
                    workspaceId,
                    type: { id: In(companyCardTypes.map((ct) => ct.id)) },
                },
                relations: ["type"],
            });
        }

        // Create a map of company ID to company data (name and address)
        const companyMap = new Map();
        companies.forEach((company) => {
            const companyData = company.data as any;
            const companyName =
                companyData?.name ||
                companyData?.company_name ||
                "Unknown Company";

            // Support multiple possible slugs for address that may exist in different workspaces
            const companyAddress = companyData?.location || "";

            companyMap.set(company.id.toString(), {
                name: companyName,
                address: companyAddress,
            });
        });

        // Enrich contact data with company information
        contacts.forEach((contact) => {
            const contactData = contact.data as any;
            if (contactData?.company && Array.isArray(contactData.company)) {
                const companyId = contactData.company[0];
                const companyData = companyMap.get(companyId);
                if (companyData) {
                    contactData.companyName = companyData.name;
                    contactData.companyAddress = companyData.address;
                }
            }
        });

        return contacts;
    }
}
