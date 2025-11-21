import { Module } from "@nestjs/common";
// TODO: Redis Queue - Commented out for direct email sending
// import { BullModule } from "@nestjs/bull";
import { MailerService } from "./mailer.service";
// TODO: Redis Queue - Commented out for direct email sending
// import { MailerProcessor } from "./mailer.processer";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Email } from "./email.entity";
import { MailerController } from "./mailer.controller";
import { UsersModule } from "../users/users.module";

@Module({
    imports: [
        // TODO: Redis Queue - Commented out for direct email sending
        // To re-enable Redis queuing, uncomment the BullModule registration below
        // and uncomment MailerProcessor in providers array
        /*
        BullModule.registerQueue({
            name: "emails",
            // Limited to 1 email per second
            limiter: {
                max: 1,
                duration: 1000 * 1,
            },
        }),
        */
        ConfigModule,
        TypeOrmModule.forFeature([Email]),
        UsersModule,
    ],
    controllers: [MailerController],
    // TODO: Redis Queue - Commented out for direct email sending
    // To re-enable Redis queuing, uncomment MailerProcessor below
    providers: [MailerService], // , MailerProcessor
    exports: [MailerService],
})
export class MailerModule {}
