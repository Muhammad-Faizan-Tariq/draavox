import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    OneToMany,
    ManyToOne,
    DeleteDateColumn,
    Relation,
} from "typeorm";
import { Space } from "../spaces/space.entity";
import { Project } from "../projects/project.entity";
import { WorkspaceTypes } from "./types";
import { CardType } from "../card-types/card.type.entity";
import { AccessType } from "@tillywork/shared";

@Entity()
export class Workspace {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @Column({ type: "varchar", length: 255 })
    name: string;

    @Column({ type: "bigint" })
    ownerId: number;

    @Column({ type: "enum", enum: WorkspaceTypes })
    type: WorkspaceTypes;

    @Column({ type: "enum", enum: AccessType, default: AccessType.PUBLIC })
    accessType: AccessType;

    @Column({ type: "varchar", length: 3, default: "AED" })
    currency: string;

    @CreateDateColumn({ type: "timestamp" })
    createdAt: Date;
    @UpdateDateColumn({ type: "timestamp" })
    updatedAt: Date;
    @DeleteDateColumn({ type: "timestamp" })
    deletedAt: Date;

    @ManyToOne(() => Project, (project) => project.workspaces)
    project: Relation<Project>;
    @Column({ type: "bigint", nullable: true })
    projectId: number;

    @OneToMany(() => Space, (space) => space.workspace)
    spaces: Relation<Space[]>;

    @OneToMany(() => CardType, (cardType) => cardType.workspace, {
        eager: true,
    })
    cardTypes: Relation<CardType[]>;

    @ManyToOne(() => CardType, { eager: true })
    defaultCardType: Relation<CardType>;
    @Column({ type: "bigint", nullable: true })
    defaultCardTypeId: number;
}
