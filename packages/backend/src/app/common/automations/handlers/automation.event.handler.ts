import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bull";
import { OnEvent } from "@nestjs/event-emitter";
import { Queue } from "bull";

import { AclContext } from "../../auth/context/acl.context";
import { Automation } from "../entities/automation.entity";
import { AutomationsService } from "../services/automations.service";
import { Card } from "../../cards/card.entity";
import { CardsService } from "../../cards/cards.service";
import { TriggerEvent } from "../events/trigger.event";
import { AutomationHandlerRegistry } from "../registries/automation.handler.registry";
import { AutomationValidationService } from "../services/automation.validation.service";

@Injectable()
export class AutomationEventHandler {
    private readonly logger = new Logger("AutomationEventHandler");

    constructor(
        @InjectQueue("automations") private automationQueue: Queue,
        private automationService: AutomationsService,
        private readonly aclContext: AclContext,
        private readonly cardsService: CardsService,
        private readonly automationHandlerRegistry: AutomationHandlerRegistry,
        private readonly validationService: AutomationValidationService
    ) {}

    @OnEvent("automation.trigger")
    async handleAutomationTrigger(event: TriggerEvent) {
        this.logger.log(
            `📨 Received automation trigger type=${event.triggerType} cardId=${event.cardId}`
        );

        const card = await this.aclContext.run(true, () =>
            this.cardsService.findOne(event.cardId)
        );

        const triggerLocation = this.getCardLocation(card);
        const automations =
            await this.automationService.findAllInListsAndSpaces({
                triggerType: event.triggerType,
                ...triggerLocation,
            });

        this.logger.debug(`Processing trigger ${event.triggerType}..`);
        this.logger.debug({ type: event.triggerType, cardId: event.cardId });
        this.logger.log(
            `🔎 Found ${automations.length} automation(s) for trigger type=${event.triggerType} cardId=${event.cardId}`
        );

        if (!automations.length) {
            this.logger.debug(`No automations found, skipping..`);
            return;
        }

        for (const automation of automations) {
            try {
                // Validate automation before running
                const isValid =
                    await this.validationService.validateAutomationBeforeRun(
                        automation.id
                    );
                if (!isValid) {
                    this.logger.debug(
                        `Automation ${automation.id} failed validation, skipping..`
                    );
                    continue;
                }

                const shouldRun = await this.shouldRunAutomation(
                    automation,
                    event,
                    card
                );

                if (shouldRun) {
                    this.logger.log(
                        `🧳 Enqueue automation id=${automation.id} cardId=${event.cardId} type=${event.triggerType}`
                    );
                    await this.automationQueue.add("executeAutomation", {
                        automationId: automation.id,
                        cardId: event.cardId,
                        payload: event.payload,
                    });
                } else {
                    this.logger.debug(
                        `Automation ${automation.id} conditions not met, skipping..`
                    );
                }
            } catch (error) {
                this.logger.error(
                    `❌❌ Failed to enqueue/validate automation id=${automation.id} cardId=${event.cardId}: ${error.message}`
                );
            }
        }
    }

    private async shouldRunAutomation(
        automation: Automation,
        event: TriggerEvent,
        card: Card
    ): Promise<boolean> {
        const handler = this.automationHandlerRegistry.getTrigger(
            event.triggerType
        );

        return handler.execute(event, {
            card,
            automation,
        });
    }

    private getCardLocation(card: Card) {
        const listIds = (card.cardLists || [])
            .map((cl) => cl.listId)
            .filter((id) => typeof id === "number") as number[];

        const spaceIds = Array.from(
            new Set(
                (card.cardLists || [])
                    .map((cl) => cl.list?.space?.id)
                    .filter((id): id is number => typeof id === "number")
            )
        );

        return { listIds, spaceIds };
    }
}
