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
import { Card } from "../cards/card.entity";

export enum QuotationStatus {
    DRAFT = "draft",
    SENT = "sent",
    ACCEPTED = "accepted",
    REJECTED = "rejected",
}

@Entity()
export class Quotation {
    @PrimaryGeneratedColumn("increment")
    id: number;

    /** Sequential number per workspace to build publicId like QT-5. */
    @Column({ type: "int" })
    number: number;

    /** Human-friendly public id e.g. QT-5 */
    @Column({ type: "varchar", length: 32 })
    publicId: string;

    /** Version number for revisions. */
    @Column({ type: "int", default: 1 })
    version: number;

    /** If this is a revision, link to original quotation id. */
    @Column({ type: "int", nullable: true })
    rootId?: number | null;

    @Column({
        type: "enum",
        enum: QuotationStatus,
        default: QuotationStatus.DRAFT,
    })
    status: QuotationStatus;

    @Column({ type: "varchar", length: 255, nullable: true })
    title?: string | null;

    @Column({ type: "text", nullable: true })
    notes?: string | null;

    @Column({ type: "text", nullable: true })
    terms?: string | null;

    /** Validity date (expiry). */
    @Column({ type: "timestamp", nullable: true })
    validUntil?: Date | null;

    /** Optional linkage to CRM customer card (Contact/Company). */
    @ManyToOne(() => Card, { nullable: true })
    @JoinColumn({ name: "customerCardId" })
    customerCard?: Relation<Card> | null;
    @Column({ type: "int", nullable: true })
    customerCardId?: number | null;

    /** Free text customer name for MVP convenience. */
    @Column({ type: "varchar", length: 255, nullable: true })
    customerName?: string | null;

    /** Optional detailed addresses */
    @Column({ type: "text", nullable: true })
    customerAddress?: string | null;

    /** Company branding (manual) */
    @Column({ type: "varchar", length: 255, nullable: true })
    companyName?: string | null;
    @Column({ type: "text", nullable: true })
    companyAddress?: string | null;
    @ManyToOne(() => TWFile, { nullable: true, eager: true })
    @JoinColumn({ name: "companyLogoFileId" })
    companyLogoFile?: Relation<TWFile> | null;
    @Column({ type: "uuid", nullable: true })
    companyLogoFileId?: string | null;

    /** Totals snapshot for quick display. */
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    subtotal: string;
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    taxTotal: string;
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    discountTotal: string;
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    grandTotal: string;

    /** Generated PDF snapshot when sent. */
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

    @OneToMany(() => QuotationItem, (item) => item.quotation, {
        cascade: ["insert", "update"],
    })
    items: Relation<QuotationItem[]>;
}

@Entity()
export class QuotationItem {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @ManyToOne(() => Quotation, (q) => q.items, { onDelete: "CASCADE" })
    @JoinColumn({ name: "quotationId" })
    quotation: Relation<Quotation>;
    @Column({ type: "int" })
    quotationId: number;

    @Column({ type: "varchar", length: 255 })
    name: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 1 })
    qty: string;

    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    unitPrice: string;

    /** Absolute discount amount for the row. */
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    discount: string;

    /** Absolute tax amount for the row. */
    @Column({ type: "numeric", precision: 12, scale: 2, default: 0 })
    tax: string;

    @Column({ type: "int", default: 0 })
    order: number;
}
