import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    UseGuards,
    Param,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/guards/jwt.auth.guard";
import { CurrentUser } from "../../auth/decorators/current.user.decorator";
import { User } from "../../users/user.entity";
import { NylasEmailService } from "../services/nylas.email.service";

@UseGuards(JwtAuthGuard)
@Controller({
    path: "nylas",
    version: "1",
})
export class NylasEmailController {
    constructor(private readonly nylasEmailService: NylasEmailService) {}

    @Get("emails")
    async listEmails(
        @CurrentUser() user: User,
        @Query("limit") limit?: number,
        @Query("cursor") cursor?: string
    ) {
        const parsed = Number(limit);
        const finalLimit = isNaN(parsed)
            ? 10
            : Math.min(Math.max(parsed, 1), 50);
        return this.nylasEmailService.listEmails({
            userId: user.id,
            limit: finalLimit,
            cursor,
        });
    }

    @Post("emails/send")
    async sendEmail(
        @CurrentUser() user: User,
        @Body()
        body: {
            to: { email: string; name?: string }[] | string[] | string;
            subject: string;
            body: string;
            cc?: { email: string; name?: string }[] | string[] | string;
            bcc?: { email: string; name?: string }[] | string[] | string;
            attachments?: string[];
            replyToMessageId?: string;
        }
    ) {
        if (!body?.to || !body?.subject || !body?.body) {
            return {
                error: "Missing required fields",
            };
        }

        const normalize = (
            value?: { email: string; name?: string }[] | string[] | string
        ) => {
            if (!value) return undefined;
            if (typeof value === "string") return [{ email: value }];
            if (Array.isArray(value)) {
                if (value.length === 0) return undefined;
                if (typeof value[0] === "string")
                    return (value as string[]).map((email) => ({ email }));
                return value as { email: string; name?: string }[];
            }
            return [value] as { email: string; name?: string }[];
        };

        return this.nylasEmailService.sendEmail({
            userId: user.id,
            to: normalize(body.to)!,
            subject: body.subject,
            body: body.body,
            cc: normalize(body.cc),
            bcc: normalize(body.bcc),
            attachments: body.attachments,
            replyToMessageId: body.replyToMessageId,
        });
    }

    @Post("emails/reply")
    async reply(
        @CurrentUser() user: User,
        @Body()
        body: {
            messageId: string;
            body: string;
            to?: { email: string; name?: string }[] | string[] | string;
        }
    ) {
        const normalize = (
            value?: { email: string; name?: string }[] | string[] | string
        ) => {
            if (!value) return undefined;
            if (typeof value === "string") return [{ email: value }];
            if (Array.isArray(value)) {
                if (value.length === 0) return undefined;
                if (typeof value[0] === "string")
                    return (value as string[]).map((email) => ({ email }));
                return value as { email: string; name?: string }[];
            }
            return [value] as { email: string; name?: string }[];
        };

        return this.nylasEmailService.replyEmail({
            userId: user.id,
            messageId: body.messageId,
            body: body.body,
            to: normalize(body.to),
        });
    }

    @Get("threads/:threadId/messages")
    async listThread(
        @CurrentUser() user: User,
        @Param("threadId") threadId: string,
        @Query("limit") limit?: number,
        @Query("cursor") cursor?: string
    ) {
        const parsed = Number(limit);
        const finalLimit = isNaN(parsed)
            ? 10
            : Math.min(Math.max(parsed, 1), 50);
        return this.nylasEmailService.listThreadMessages({
            userId: user.id,
            threadId,
            limit: finalLimit,
            cursor,
        });
    }
}
