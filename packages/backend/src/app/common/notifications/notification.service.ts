import { Repository } from "typeorm";
import { InjectRepository } from "@nestjs/typeorm";

import { Queue } from "bull";
import { InjectQueue } from "@nestjs/bull";

import { CreateNotificationDto } from "./dto/create.notification.dto";
import { Notification } from "./notification.entity";
import { NotificationType } from "@tillywork/shared";
import { NotificationEvent } from "./events/notification.event";
import { NotificationsGateway } from "./notification.gateway";
import { NotificationPreferenceService } from "./notification-preference/notification.preference.service";
import { SlackIntegrationService } from "../user-integrations/services/slack.integration.service";
import { MailerService } from "../mailer/mailer.service";
import { TillyLogger } from "../logger/tilly.logger";

export class NotificationService {
    private readonly logger = new TillyLogger("NotificationService");
    constructor(
        @InjectRepository(Notification)
        private notificationRepository: Repository<Notification>,
        @InjectQueue("notifications") private notificationQueue: Queue,
        private notificationGateway: NotificationsGateway,
        private notificationPreferenceService: NotificationPreferenceService,
        private slackIntegrationService: SlackIntegrationService,
        private mailerService: MailerService
    ) {}

    async create(data: CreateNotificationDto): Promise<Notification> {
        const notification = this.notificationRepository.create({
            ...data,
            recipient: {
                id: data.recipientId,
            },
            workspace: {
                id: data.workspaceId,
            },
            isRead: data.isRead ?? false,
        });

        await this.notificationRepository.save(notification);

        this.notificationGateway.sendNotificationToUser(
            notification.recipient.id,
            notification
        );

        this.logger.debug(
            `🔔 Created in-app notification id=${notification.id} user=${notification.recipient.id} type=${notification.type}`
        );

        return notification;
    }

    async addToQueue(
        notificationType: NotificationType,
        event: NotificationEvent
    ): Promise<void> {
        await this.notificationQueue.add(
            "notify",
            {
                type: notificationType,
                event,
            },
            { delay: 1000 }
        );

        this.logger.debug(
            `📮 Enqueued notification type=${notificationType} with payload`
        );
    }

    async findAll({
        userId,
        workspaceId,
        isRead,
    }: {
        userId: number;
        workspaceId: number;
        isRead?: boolean;
    }): Promise<Notification[]> {
        const query = this.notificationRepository
            .createQueryBuilder("notification")
            .where("notification.recipientId = :userId", { userId })
            .andWhere("notification.workspaceId = :workspaceId", {
                workspaceId,
            })
            .orderBy("notification.createdAt", "DESC");

        if (isRead !== undefined) {
            query.andWhere("notification.isRead = :isRead", {
                isRead,
            });
        }

        return query.getMany();
    }

    async update(
        notificationId: string,
        updateData: Partial<Pick<Notification, "isRead" | "message">>
    ): Promise<Notification | null> {
        const notification = await this.notificationRepository.findOneBy({
            id: notificationId,
        });

        if (!notification) {
            return null;
        }

        this.notificationRepository.merge(notification, updateData);
        return this.notificationRepository.save(notification);
    }

    async markAllAsRead(userId: string): Promise<void> {
        await this.notificationRepository
            .createQueryBuilder()
            .update(Notification)
            .set({ isRead: true })
            .where("recipientId = :userId", { userId })
            .andWhere("isRead = false")
            .execute();
    }

    async delete(notificationId: string): Promise<boolean> {
        const result = await this.notificationRepository.delete(notificationId);
        return result.affected !== undefined && result.affected > 0;
    }

    async sendUserNotification({
        type,
        recipientId,
        workspaceId,
        relatedResourceId,
        relatedResourceType,
        message,
        title,
        color,
        url,
    }: {
        type: NotificationType;
        recipientId: number;
        workspaceId: number;
        relatedResourceId: string;
        relatedResourceType: string;
        message: string;
        title: string;
        color?: string;
        url?: string;
    }) {
        this.logger.debug(
            `📣 Dispatching notification type=${type} recipientId=${recipientId} title="${title}" url=${
                url ?? "-"
            }`
        );
        if (
            await this.notificationPreferenceService.isInAppEnabled(recipientId)
        ) {
            this.logger.debug(
                `🔔 In-app enabled → creating record for user=${recipientId}`
            );
            await this.create({
                type,
                recipientId,
                workspaceId,
                relatedResourceId,
                relatedResourceType,
                message,
                color,
            });
        } else {
            this.logger.debug(
                `🔕 In-app disabled → skipping user=${recipientId}`
            );
        }

        const slackConfig =
            await this.notificationPreferenceService.isSlackEnabled(
                recipientId
            );

        if (slackConfig.isDmEnabled) {
            this.logger.debug(
                `💬 Slack DM enabled → sending to user=${recipientId}`
            );
            await this.slackIntegrationService.sendDM({
                userId: recipientId,
                message,
                title,
                url,
            });
        } else {
            this.logger.debug(
                `💤 Slack disabled → skipping user=${recipientId}`
            );
        }

        if (
            await this.notificationPreferenceService.isEmailEnabled(recipientId)
        ) {
            this.logger.debug(
                `📧 Email enabled → queueing email to user=${recipientId}`
            );
            await this.mailerService.sendGenericNotificationEmail({
                toUserId: recipientId,
                subject: title,
                html: `<p>${message}</p>${
                    url ? `<p><a href="${url}">Open</a></p>` : ""
                }`,
                text: `${message}${url ? `\n${url}` : ""}`,
            });
        } else {
            this.logger.debug(
                `📭 Email disabled → skipping user=${recipientId}`
            );
        }
    }
}
