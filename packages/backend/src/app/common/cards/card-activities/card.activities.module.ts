import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CardActivity } from "./card.activity.entity";
import { CardActivitiesService } from "./card.activities.service";
import { CardActivitiesController } from "./card.activities.controller";
import { CardActivitySubscriber } from "./card.activity.subscriber";
import { UserIntegrationModule } from "../../user-integrations/user.integration.module";

@Module({
    imports: [TypeOrmModule.forFeature([CardActivity]), UserIntegrationModule],
    controllers: [CardActivitiesController],
    providers: [CardActivitiesService, CardActivitySubscriber],
    exports: [CardActivitiesService],
})
export class CardActivitiesModule {}
