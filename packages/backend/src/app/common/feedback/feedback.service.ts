import { Injectable, Logger } from "@nestjs/common";
import { MailerService } from "../mailer/mailer.service";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Feedback } from "./feedback.entity";
import { CreateFeedbackDto } from "./dto/create.feedback.dto";
import { User } from "../users/user.entity";

@Injectable()
export class FeedbackService {
    private readonly logger = new Logger(FeedbackService.name);
    constructor(
        @InjectRepository(Feedback)
        private feedbackRepository: Repository<Feedback>,
        private mailerService: MailerService,
        private configService: ConfigService
    ) {}

    async create(createFeedbackDto: CreateFeedbackDto, user?: User) {
        const entity = this.feedbackRepository.create({
            ...createFeedbackDto,
            createdBy: user ? { id: user.id } as any : undefined,
        });

        const saved = await this.feedbackRepository.save(entity);

        // Send feedback email to company (sender: logged-in user, receiver: company)
        try {
            const companyEmail = "dravoxnt@gmail.com";

            // Use logged-in user's email as sender; fall back to saved.email if user is not provided
            const senderEmail = (user && (user as any).email) || saved.email || undefined;

            const attachmentsHtml = (saved.attachments || [])
                .map((a: any) => `<li><a href=\"${a.url}\">${a.name || a.url}</a></li>`)
                .join("");

            const mailAttachments = (saved.attachments || []).map((a: any) => ({
                filename: a.name || String(a.url).split("/").pop(),
                path: a.url,
            }));

            // Build email body based on feedback type
            let bodyHtml = `<p><strong>From:</strong> ${saved.email || "unknown"}</p>`;
            if (saved.type === "Bug Report") {
                bodyHtml += `<p><strong>Type:</strong> Bug Report</p><p><strong>Description:</strong></p><p>${saved.description || "(no description)"}</p>`;
            } else if (saved.type === "Feature Request") {
                bodyHtml += `<p><strong>Type:</strong> Feature Request</p><p>${saved.description || "(no description)"}</p>`;
            } else if (saved.type === "Improvement") {
                bodyHtml += `<p><strong>Type:</strong> Improvement</p><p>${saved.description || "(no description)"}</p>`;
            } else {
                bodyHtml += `<p><strong>Type:</strong> ${saved.type}</p><p>${saved.description || "(no description)"}</p>`;
            }

            if (attachmentsHtml) {
                bodyHtml += `<p><strong>Attachments:</strong></p><ul>${attachmentsHtml}</ul>`;
            }

            // Recipients: currently send to company email; future: fetch workspace.notificationEmails
            const recipients = [companyEmail];

            this.logger.log(`Sending feedback email to ${recipients.join(", ")} from ${senderEmail || 'unknown'}`);

            await this.mailerService.sendEmail({
                to: recipients.join(", "),
                from: companyEmail,
                replyTo: senderEmail,
                subject: `${saved.type} - ${saved.subject || "(no subject)"}`,
                html: bodyHtml,
                attachments: mailAttachments,
            });

            this.logger.log(`Feedback email send invoked for feedback id=${saved.id}; recipients=${recipients.join(", ")}`);
        } catch (err) {
            // don't block saving feedback on email errors
            // log handled by MailerService
        }

        return saved;
    }

    async findAll(): Promise<Feedback[]> {
        return this.feedbackRepository.find({ order: { createdAt: "DESC" } });
    }
}



