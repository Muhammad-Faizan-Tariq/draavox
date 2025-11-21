// TODO: Redis Queue - Commented out for direct email sending
// This file contains the Bull queue processor for handling email jobs
// To re-enable Redis queuing:
// 1. Uncomment this entire file
// 2. Add back @InjectQueue("emails") private emailQueue: Queue, in MailerService constructor
// 3. Uncomment BullModule registration in mailer.module.ts
// 4. Uncomment MailerProcessor in mailer.module.ts providers
// 5. Update MailerService to use addEmailToQueue() instead of direct processEmail()

/*
import { Processor, Process } from "@nestjs/bull";
import { Job } from "bull";
import { MailerService, EmailOptions } from "./mailer.service";
import { Logger } from "@nestjs/common";
import { EmailStatus } from "./types";

@Processor("emails")
export class MailerProcessor {
    private readonly logger = new Logger("MailerProcessor");
    constructor(private readonly mailerService: MailerService) {}

    @Process()
    async handleEmailJob(job: Job<EmailOptions>) {
        const emailId = job.data.id;

        this.mailerService.updateStatus({
            id: emailId,
            newStatus: EmailStatus.SENDING,
        });

        this.logger.debug("Processing email job in queue");
        this.logger.debug({
            id: job.id,
            emailId,
            to: job.data.to,
            subject: job.data.subject,
        });

        try {
            return await this.mailerService.processEmail(job.data);
        } catch (err) {
            this.logger.error(
                `❌❌ Failed email id=${emailId} to=${String(
                    job.data.to ?? ""
                )} subject="${String(job.data.subject ?? "")}"`
            );
            this.mailerService.updateStatus({
                id: emailId,
                newStatus: EmailStatus.FAILED,
            });
            throw err;
        }
    }
}
*/
