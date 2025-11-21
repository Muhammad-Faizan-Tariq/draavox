import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { IsNull, Repository } from "typeorm";
import { Field } from "./field.entity";
import { CreateFieldDto } from "./dto/create.field.dto";
import { UpdateFieldDto } from "./dto/update.field.dto";
import { ClsService } from "nestjs-cls";
import { AccessControlService } from "../auth/services/access.control.service";
import { CreatedByType, PermissionLevel } from "@tillywork/shared";
import { CardType } from "../card-types/card.type.entity";
import { Workspace } from "../workspaces/workspace.entity";
import { AclContext } from "../auth/context/acl.context";

export type FindAllParams = {
    workspaceId?: number;
    listId?: number;
    cardTypeId?: number;
    dataCardTypeId?: number;
    createdByType?: CreatedByType;
    excludeCardTypes?: boolean;
};

@Injectable()
export class FieldsService {
    constructor(
        @InjectRepository(Field)
        private fieldsRepository: Repository<Field>,
        @InjectRepository(Workspace)
        private workspacesRepository: Repository<Workspace>,
        private clsService: ClsService,
        private accessControlService: AccessControlService,
        private aclContext: AclContext
    ) {}

    async findAll({
        workspaceId,
        listId,
        cardTypeId,
        dataCardTypeId,
        createdByType,
        excludeCardTypes,
    }: FindAllParams): Promise<Field[]> {
        if (!workspaceId && !listId && !cardTypeId) {
            throw new BadRequestException(
                "[FieldsService#findAll] One of the following query params is required: workspaceId, listId, cardTypeId"
            );
        }

        const user = this.clsService.get("user");
        let resolvedWorkspaceId = workspaceId;

        if (!this.aclContext.shouldSkipAcl()) {
            if (workspaceId) {
                await this.accessControlService.authorize(
                    user,
                    "workspace",
                    workspaceId,
                    PermissionLevel.VIEWER
                );
            } else if (listId) {
                await this.accessControlService.authorize(
                    user,
                    "list",
                    listId,
                    PermissionLevel.VIEWER
                );
            } else if (cardTypeId) {
                const cardType = await this.fieldsRepository.manager
                    .getRepository(CardType)
                    .findOneOrFail({
                        where: {
                            id: cardTypeId,
                        },
                        loadRelationIds: {
                            relations: ["workspace"],
                        },
                    });

                const workspaceIdFromCardType =
                    cardType.workspace as unknown as number;

                // If the workspace was deleted, return empty fields instead of throwing
                const workspace = await this.workspacesRepository.findOne({
                    where: { id: workspaceIdFromCardType },
                    withDeleted: false,
                });
                if (!workspace) {
                    return [];
                }

                resolvedWorkspaceId = workspace.id;

                await this.accessControlService.authorize(
                    user,
                    "workspace",
                    workspace.id,
                    PermissionLevel.VIEWER
                );
            } else if (dataCardTypeId) {
                // Authorize using the workspace of the referenced data card type
                const dataCardType = await this.fieldsRepository.manager
                    .getRepository(CardType)
                    .findOneOrFail({
                        where: {
                            id: dataCardTypeId,
                        },
                        loadRelationIds: {
                            relations: ["workspace"],
                        },
                    });

                const workspaceIdFromCardType =
                    dataCardType.workspace as unknown as number;

                const workspace = await this.workspacesRepository.findOne({
                    where: { id: workspaceIdFromCardType },
                    withDeleted: false,
                });
                if (!workspace) {
                    return [];
                }

                resolvedWorkspaceId = workspace.id;

                await this.accessControlService.authorize(
                    user,
                    "workspace",
                    workspace.id,
                    PermissionLevel.VIEWER
                );
            }
        }

        return this.fieldsRepository.find({
            where: {
                workspace: {
                    id: resolvedWorkspaceId,
                },
                lists: {
                    id: listId,
                },
                cardType: excludeCardTypes
                    ? IsNull()
                    : cardTypeId
                    ? { id: cardTypeId }
                    : undefined,
                dataCardType: dataCardTypeId
                    ? { id: dataCardTypeId }
                    : undefined,
                createdByType,
            },
            relations: ["lists"],
            order: {
                createdAt: "asc",
            },
        });
    }

    async findOne(id: number): Promise<Field> {
        const user = this.clsService.get("user");
        const field = await this.fieldsRepository.findOne({
            where: { id },
            loadRelationIds: {
                relations: ["workspace"],
            },
        });

        if (!field) {
            throw new NotFoundException(`Field with ID ${id} not found`);
        }

        await this.accessControlService.authorize(
            user,
            "workspace",
            field.workspace as unknown as number,
            PermissionLevel.VIEWER
        );

        return field;
    }

    async findOneBySlug({
        slug,
        workspaceId,
        cardTypeId,
    }: {
        slug: string;
        workspaceId: number;
        cardTypeId?: number;
    }) {
        const user = this.clsService.get("user");
        await this.accessControlService.authorize(
            user,
            "workspace",
            workspaceId,
            PermissionLevel.VIEWER
        );

        return this.fieldsRepository.findOneBy({
            slug,
            workspace: {
                id: workspaceId,
            },
            cardType: {
                id: cardTypeId,
            },
        });
    }

    async create(createFieldDto: CreateFieldDto): Promise<Field> {
        const user = this.clsService.get("user");
        await this.accessControlService.authorize(
            user,
            "workspace",
            createFieldDto.workspaceId,
            PermissionLevel.EDITOR
        );

        const slugExistsInWorkspace = await this.findOneBySlug({
            slug: createFieldDto.slug,
            workspaceId: createFieldDto.workspaceId,
            cardTypeId: createFieldDto.cardType?.id,
        });

        if (slugExistsInWorkspace) {
            throw new ConflictException(
                `This slug is already used in this workspace.`
            );
        }

        const field = this.fieldsRepository.create({
            ...createFieldDto,
            cardType: {
                id: createFieldDto.cardType?.id,
            },
            workspace: {
                id: createFieldDto.workspaceId,
            },
            dataCardType: {
                id: createFieldDto.dataCardType?.id,
            },
        });

        return this.fieldsRepository.save(field);
    }

    async update(id: number, updateFieldDto: UpdateFieldDto): Promise<Field> {
        const user = this.clsService.get("user");
        const field = await this.findOne(id);

        await this.accessControlService.authorize(
            user,
            "workspace",
            field.workspace as unknown as number,
            PermissionLevel.EDITOR
        );

        this.fieldsRepository.merge(field, updateFieldDto);

        return this.fieldsRepository.save(field);
    }

    async remove(id: number): Promise<void> {
        const user = this.clsService.get("user");
        const field = await this.findOne(id);

        await this.accessControlService.authorize(
            user,
            "workspace",
            field.workspace as unknown as number,
            PermissionLevel.EDITOR
        );

        await this.fieldsRepository.softRemove(field);
    }
}
