import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    Relation,
    UpdateDateColumn,
} from "typeorm";
import { Workspace } from "../workspaces/workspace.entity";
import { User } from "../users/user.entity";
import { TWFile } from "../files/file.entity";

@Entity()
export class Proforma {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @Column({ type: "int" })
    number: number;

    @Column({ type: "varchar", length: 32 })
    publicId: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    title?: string | null;

    @Column({ type: "int", nullable: true })
    rootQuotationId?: number | null;

    @ManyToOne(() => TWFile, { nullable: true, eager: true })
    @JoinColumn({ name: "pdfFileId" })
    pdfFile?: Relation<TWFile> | null;
    @Column({ type: "uuid", nullable: true })
    pdfFileId?: string | null;

    @ManyToOne(() => Workspace, { nullable: false })
    workspace: Relation<Workspace>;
    @Column({ type: "bigint" })
    workspaceId: number;

    @ManyToOne(() => User, { nullable: true })
    @JoinColumn({ name: "createdById" })
    createdBy?: Relation<User> | null;
    @Column({ type: "int", nullable: true })
    createdById?: number | null;

    @CreateDateColumn({ type: "timestamp" })
    createdAt: Date;
    @UpdateDateColumn({ type: "timestamp" })
    updatedAt: Date;
    @DeleteDateColumn({ type: "timestamp" })
    deletedAt: Date;

    @OneToMany(() => ProformaItem, (item) => item.proforma, {
        cascade: ["insert", "update"],
    })
    items: Relation<ProformaItem[]>;
}

@Entity()
export class ProformaItem {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @ManyToOne(() => Proforma, (p) => p.items, { onDelete: "CASCADE" })
    @JoinColumn({ name: "proformaId" })
    proforma: Relation<Proforma>;
    @Column({ type: "int" })
    proformaId: number;

    @Column({ type: "varchar", length: 255 })
    name: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 1 })
    qty: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    unitPrice: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    discount: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    tax: string;

    @Column({ type: "int", default: 0 })
    order: number;
}


