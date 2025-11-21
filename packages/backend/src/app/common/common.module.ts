import { Module, Logger } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { CardsModule } from "./cards/cards.module";
import { ProjectsModule } from "./projects/projects.module";
import { SpacesModule } from "./spaces/spaces.module";
import { UsersModule } from "./users/users.module";
import { ViewsModule } from "./views/views.module";
import { WorkspacesModule } from "./workspaces/workspaces.module";
import { ListsModule } from "./lists/lists.module";
import { HelpersModule } from "./helpers/helpers.module";
import { FieldsModule } from "./fields/fields.module";
import { FiltersModule } from "./filters/filters.module";
import { ClsModule } from "nestjs-cls";
import { CardTypesModule } from "./card-types/card.types.module";
import { MailerModule } from "./mailer/mailer.module";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { FeedbackModule } from "./feedback/feedback.module";
import { FilesModule } from "./files/files.module";
import { AutomationsModule } from "./automations/automations.module";
import { BullModule } from "@nestjs/bull";
import { NotificationModule } from "./notifications/notification.module";
import { WatcherModule } from "./watchers/watcher.module";
import { UserIntegrationModule } from "./user-integrations/user.integration.module";
import { CollaborationModule } from "./collaboration/collaboration.module";
import { SocketModule } from "./sockets/socket.module";
import { QuotationsModule } from "./quotations/quotations.module";
import { HealthModule } from "./health/health.module";
import { RedisService } from "./redis/redis.service";

@Module({
    imports: [
        ClsModule.forRoot({
            global: true,
            middleware: {
                mount: true,
            },
        }),
        BullModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: async (configService: ConfigService) => {
                const redisUrl = configService.get("TW_REDIS_URL");
                const redisConfig = redisUrl
                    ? { url: redisUrl }
                    : {
                          host: configService.get("TW_REDIS_HOST"),
                          port: configService.get("TW_REDIS_PORT"),
                          username: configService.get("TW_REDIS_USERNAME"),
                          password: configService.get("TW_REDIS_PASSWORD"),
                      };
                const logger = new Logger("BullModule");
                logger.log(
                    `${
                        redisUrl
                            ? `Using TW_REDIS_URL=${redisUrl}`
                            : `Using host=${redisConfig.host} port=${redisConfig.port}`
                    }`
                );
                return {
                    redis: redisConfig,
                };
            },
            inject: [ConfigService],
        }),
        AuthModule,
        CardsModule,
        WorkspacesModule,
        ProjectsModule,
        SpacesModule,
        ListsModule,
        UsersModule,
        ViewsModule,
        HelpersModule,
        FieldsModule,
        FiltersModule,
        CardTypesModule,
        MailerModule,
        FilesModule,
        // Feedback module: allows collecting user feedback and attachments
        FeedbackModule,
        AutomationsModule,
        NotificationModule,
        WatcherModule,
        UserIntegrationModule,
        CollaborationModule,
        SocketModule,
        QuotationsModule,
        HealthModule,
    ],
    controllers: [],
    providers: [RedisService],
    exports: [RedisService],
})
export class CommonModule {}
