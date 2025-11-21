import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UserIntegration } from "./user.integration.entity";
import { UserIntegrationService } from "./services/user.integration.service";
import { UserIntegrationController } from "./controllers/user.integration.controller";
import { ConfigModule } from "@nestjs/config";
import { SlackIntegrationService } from "./services/slack.integration.service";
import { SlackIntegrationController } from "./controllers/slack.integration.controller";
import { NylasIntegrationService } from "./services/nylas.integration.service";
import { NylasEmailService } from "./services/nylas.email.service";
import { NylasEmailController } from "./controllers/nylas.email.controller";

@Module({
    imports: [TypeOrmModule.forFeature([UserIntegration]), ConfigModule],
    providers: [
        UserIntegrationService,
        SlackIntegrationService,
        NylasIntegrationService,
        NylasEmailService,
    ],
    controllers: [
        UserIntegrationController,
        SlackIntegrationController,
        NylasEmailController,
    ],
    exports: [
        UserIntegrationService,
        SlackIntegrationService,
        NylasIntegrationService,
        NylasEmailService,
    ],
})
export class UserIntegrationModule {}
