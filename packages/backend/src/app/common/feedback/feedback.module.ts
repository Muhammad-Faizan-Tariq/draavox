import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Feedback } from "./feedback.entity";
import { FeedbackService } from "./feedback.service";
import { FeedbackController } from "./feedback.controller";
import { FilesModule } from "../files/files.module";
import { MailerModule } from "../mailer/mailer.module";
import { ConfigModule } from "@nestjs/config";

@Module({
    imports: [TypeOrmModule.forFeature([Feedback]), FilesModule, MailerModule, ConfigModule],
    controllers: [FeedbackController],
    providers: [FeedbackService],
    exports: [FeedbackService],
})
export class FeedbackModule {}



