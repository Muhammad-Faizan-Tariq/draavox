import {
    Column,
    CreateDateColumn,
    DeleteDateColumn,
    Entity,
    ManyToOne,
    PrimaryGeneratedColumn,
    Relation,
    UpdateDateColumn,
} from "typeorm";
import { User } from "../users/user.entity";

@Entity("feedback")
export class Feedback {
    @PrimaryGeneratedColumn("increment")
    id: number;

    @Column({ type: "varchar", length: 50 })
    type: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    subject?: string;

    @Column({ type: "text", nullable: true })
    description?: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    email?: string;

    // Store array of file ids/keys or metadata as JSON
    @Column({ type: "jsonb", nullable: true })
    attachments?: any[];

    @ManyToOne(() => User, { nullable: true })
    createdBy?: Relation<User>;

    @CreateDateColumn({ type: "timestamp", default: "now()" })
    createdAt: Date;

    @UpdateDateColumn({ type: "timestamp", default: "now()" })
    updatedAt: Date;

    @DeleteDateColumn({ type: "timestamp" })
    deletedAt: Date;
}



