import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinTable,
    OneToMany,
    Relation,
    ManyToMany,
    DeleteDateColumn,
} from "typeorm";
import { Space } from "../spaces/space.entity";
import { CardList } from "../cards/card-lists/card.list.entity";
import { ListStage } from "./list-stages/list.stage.entity";
import { View } from "../views/view.entity";
import { ListGroup } from "./list-groups/list.group.entity";
import { CardType } from "../card-types/card.type.entity";
import { Field } from "../fields/field.entity";
import { Workspace } from "../workspaces/workspace.entity";
import { AccessType } from "@tillywork/shared";
import { ListType } from "@tillywork/shared";

@Entity()
export class List {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @Column({ type: "varchar", length: 255, default: "mdi-list-box-outline" })
    icon: string;

    @Column({ type: "varchar", length: 255, default: "default" })
    iconColor: string;

    @Column({ type: "varchar", length: 255 })
    name: string;

    @Column({ type: "enum", enum: AccessType, default: AccessType.PUBLIC })
    accessType: AccessType;

    @CreateDateColumn({ type: "timestamp" })
    createdAt: Date;
    @UpdateDateColumn({ type: "timestamp" })
    updatedAt: Date;
    @DeleteDateColumn({ type: "timestamp" })
    deletedAt?: Date;

    @ManyToOne(() => Space, { nullable: true, onDelete: "CASCADE" })
    space: Relation<Space>;
    @Column({ type: "bigint", nullable: true })
    spaceId: number;

    @ManyToOne(() => Workspace, { nullable: true })
    workspace: Relation<Workspace>;
    @Column({ type: "bigint", nullable: true })
    workspaceId: number;

    @Column({ type: "enum", enum: ListType })
    type: ListType;

    @Column({ type: "varchar", length: 255 })
    slug: string;

    @OneToMany(() => ListStage, (listStage) => listStage.list)
    listStages: Relation<ListStage[]>;

    @OneToMany(() => ListGroup, (listGroup) => listGroup.list)
    listGroups: Relation<ListGroup[]>;

    @OneToMany(() => CardList, (cardList) => cardList.list)
    cardLists: Relation<CardList[]>;

    @OneToMany(() => View, (view) => view.list)
    views: Relation<View[]>;

    @ManyToOne(() => CardType, { nullable: false, eager: true })
    defaultCardType: Relation<CardType>;
    @Column({ type: "bigint", nullable: true })
    defaultCardTypeId: number;

    @ManyToMany(() => Field, (field) => field.lists, { onDelete: "CASCADE" })
    fields: Relation<Field[]>;
}
