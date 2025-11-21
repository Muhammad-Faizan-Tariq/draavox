// import { InjectQueue } from "@nestjs/bull";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
// import { Queue } from "bull";
import nodemailer, { Transporter } from "nodemailer";
import { MailOptions } from "nodemailer/lib/json-transport";
import { Repository } from "typeorm";
import { Email } from "./email.entity";
import { UsersService } from "../users/users.service";
import { SendMentionNotificationParams } from "./mailer.controller";
import { EmailStatus } from "./types";

export type EmailOptions = MailOptions & {
    id: string;
};

@Injectable()
export class MailerService implements OnModuleInit {
    private transporter: Transporter | null = null;
    private readonly logger = new Logger("MailerService");
    private environment: string;

    constructor(
        private configService: ConfigService,
        @InjectRepository(Email) private emailRepository: Repository<Email>,
        private usersService: UsersService
    ) {
        this.environment = this.configService.get("NODE_ENV");
    }

    async onModuleInit() {
        const enableMail = this.configService.get("TW_MAIL_ENABLE");
        if (!enableMail) {
            this.logger.debug(
                "Mailer disabled by environment variables. Set TW_MAIL_ENABLE=true to enable mailing."
            );
            return;
        }

        const hasSmtp = Boolean(this.configService.get("TW_MAIL_HOST"));

        if (hasSmtp) {
            const host = this.configService.getOrThrow("TW_MAIL_HOST");
            const port = this.configService.getOrThrow("TW_MAIL_PORT");
            const secure = this.configService.getOrThrow("TW_MAIL_SECURE");
            const auth = {
                user: this.configService.getOrThrow("TW_MAIL_USER"),
                pass: this.configService.getOrThrow("TW_MAIL_PASS"),
            };

            const buildTransport = (useSecure: boolean) =>
                nodemailer.createTransport(
                    {
                        host,
                        port,
                        secure: useSecure,
                        auth,
                        requireTLS: !useSecure,
                    },
                    {
                        from: `Dravox <${this.configService.get(
                            "TW_MAIL_USER"
                        )}>`,
                    }
                );

            this.transporter = buildTransport(secure);
            this.logger.debug(
                `Mailer initialized with SMTP settings (host=${host}, port=${port}, secure=${secure}).`
            );

            try {
                await this.transporter.verify();
                this.logger.log(
                    "✔️✔️ SMTP connection verified; ready to send emails."
                );
            } catch (err) {
                this.logger.error(
                    `❌❌ SMTP verify failed: ${err?.message || err}`
                );
                const toggledSecure = !secure;
                this.logger.warn(
                    `Attempting SMTP fallback with secure=${toggledSecure}. If this works, set TW_MAIL_SECURE=${toggledSecure}.`
                );

                const fallbackTransporter = buildTransport(toggledSecure);
                try {
                    await fallbackTransporter.verify();
                    this.transporter = fallbackTransporter;
                    this.logger.log(
                        `✔️✔️ SMTP fallback succeeded (secure=${toggledSecure}).`
                    );
                } catch (err2) {
                    this.logger.error(
                        `❌❌ SMTP fallback failed: ${err2?.message || err2}`
                    );
                }
            }
        } else {
            try {
                const testAccount = await nodemailer.createTestAccount();
                this.transporter = nodemailer.createTransport(
                    {
                        host: testAccount.smtp.host,
                        port: testAccount.smtp.port,
                        secure: testAccount.smtp.secure,
                        auth: {
                            user: testAccount.user,
                            pass: testAccount.pass,
                        },
                    },
                    {
                        from: `Dravox <${this.configService.get(
                            "TW_MAIL_USER"
                        )}>`,
                    }
                );

                this.logger.debug("Test mailer initialized.");
            } catch (err) {
                this.logger.error(
                    "Failed to create a test account.",
                    err.message
                );
            }
        }
    }

    async sendEmail(emailOptions: MailOptions) {
        const email = await this.createEmailEntity(emailOptions);

        // TODO: Redis Queue - Direct email sending instead of queuing
        // Previous implementation queued emails via Redis:
        // await this.addEmailToQueue({ ...emailOptions, id: email.id });

        // Direct email sending - process immediately
        await this.processEmail({ ...emailOptions, id: email.id });

        return email;
    }

    async processEmail(emailOptions: EmailOptions) {
        const trackingPixel = `<img src="${this.configService.get(
            "TW_VITE_API_URL"
        )}/mailer/tracking/${emailOptions.id}" width="1" height="1" />`;

        if (emailOptions.html) {
            emailOptions.html += trackingPixel;
        }

        try {
            if (!this.transporter) {
                throw new Error("Mailer transporter not initialized");
            }

            const emailResult = await this.transporter.sendMail(emailOptions);
            this.logger.log(
                `✔️✔️ Sent email id=${emailOptions.id} to=${String(
                    emailOptions.to ?? ""
                )} subject="${String(emailOptions.subject ?? "")}"`
            );

            await this.updateStatus({
                id: emailOptions.id,
                newStatus: EmailStatus.SUCCESS,
            });

            if (this.environment === "development") {
                const previewUrl = nodemailer.getTestMessageUrl(emailResult);
                this.logger.debug({ previewUrl });
            }

            return emailResult;
        } catch (err: any) {
            this.logger.error(
                `❌❌ SendMail error id=${emailOptions.id}: ${
                    err?.message || err
                }`
            );
            await this.updateStatus({
                id: emailOptions.id,
                newStatus: EmailStatus.FAILED,
            });
            throw err;
        }
    }

    // TODO: Redis Queue - Commented out for direct email sending
    // This method was used to queue emails via Redis Bull queue
    // To re-enable Redis queuing:
    // 1. Uncomment the imports at the top of the file
    // 2. Add back @InjectQueue("emails") private emailQueue: Queue, in constructor
    // 3. Uncomment this method
    // 4. Update sendEmail() to use addEmailToQueue() instead of direct processEmail()
    // 5. Uncomment BullModule registration in mailer.module.ts
    // 6. Uncomment MailerProcessor in mailer.module.ts
    /*
    async addEmailToQueue(emailOptions: EmailOptions) {
        await this.emailQueue.add(emailOptions);
        await this.updateStatus({
            id: emailOptions.id,
            newStatus: EmailStatus.QUEUED,
        });

        this.logger.log(
            `✔️✔️ Queued email id=${emailOptions.id} to=${String(
                emailOptions.to ?? ""
            )} subject="${String(emailOptions.subject ?? "")}"`
        );
    }
    */

    private async createEmailEntity(emailOptions: MailOptions): Promise<Email> {
        const email = new Email();
        email.to = emailOptions.to as string;
        email.subject = emailOptions.subject as string;
        email.body =
            (emailOptions.text as string) || (emailOptions.html as string);
        email.status = EmailStatus.PENDING;

        await this.emailRepository.save(email);
        return email;
    }

    async findOne(id: string) {
        return this.emailRepository.findOne({ where: { id } });
    }

    async updateStatus({
        id,
        newStatus,
    }: {
        id: string;
        newStatus: EmailStatus;
    }) {
        const email = await this.findOne(id);

        if (!email) {
            this.logger.error(`Email with id ${id} not found`);
            return;
        }

        email.status = newStatus;
        await this.emailRepository.save(email);

        return email;
    }

    async sendMentionNotificationEmail({
        userId,
        mentionedBy,
        cardType,
        route,
    }: SendMentionNotificationParams) {
        const to = await this.usersService.findOne(userId);

        return this.sendEmail({
            to: to.email,
            subject: `${
                mentionedBy.firstName
            } mentioned you in a ${cardType.name.toLowerCase()}`,
            html: `
                <p>Hello ${to.firstName},</p>
                <p>${mentionedBy.firstName} ${
                mentionedBy.lastName
            } mentioned you in a
                <a href="${route}">${cardType.name.toLowerCase()}</a>.
                </p>
            `,
        });
    }

    async sendGenericNotificationEmail({
        toUserId,
        subject,
        html,
        text,
    }: {
        toUserId: number;
        subject: string;
        html?: string;
        text?: string;
    }) {
        const to = await this.usersService.findOne(toUserId);

        return this.sendEmail({
            to: to.email,
            subject,
            html,
            text,
        });
    }

    async trackEmailOpen(id: string) {
        const email = await this.findOne(id);

        if (!email) {
            this.logger.error(`Email with id ${id} not found`);
            return;
        }

        email.openCount = (email.openCount || 0) + 1;
        email.openTimes = email.openTimes || [];
        email.openTimes.push(new Date().toISOString());

        await this.emailRepository.save(email);

        return email;
    }
}
