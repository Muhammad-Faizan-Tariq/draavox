import { Injectable, BadRequestException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IntegrationType } from "@tillywork/shared";
import { UserIntegrationService } from "./user.integration.service";
import { TillyLogger } from "../../logger/tilly.logger";
import Nylas from "nylas";

type ListEmailsParams = {
    userId: number;
    limit?: number;
    cursor?: string;
};

type SendEmailParams = {
    userId: number;
    to: { email: string; name?: string }[];
    subject: string;
    body: string;
    cc?: { email: string; name?: string }[];
    bcc?: { email: string; name?: string }[];
    attachments?: any[];
    replyToMessageId?: string;
};

@Injectable()
export class NylasEmailService {
    constructor(
        private readonly configService: ConfigService,
        private readonly userIntegrationService: UserIntegrationService
    ) {}

    private getApiBase() {
        return this.configService.get<string>("NYLAS_API_URI");
    }

    private getApiKey() {
        return this.configService.get<string>("NYLAS_API_KEY");
    }

    private getSdkApiUri() {
        const raw = this.getApiBase();
        if (!raw) return undefined;
        return raw.endsWith("/v3") ? raw.replace(/\/v3$/, "") : raw;
    }

    private createNylasClient() {
        return new Nylas({
            apiKey: this.getApiKey(),
            apiUri: this.getSdkApiUri(),
        });
    }

    private async getGrantIdForUser(userId: number) {
        const integration = await this.userIntegrationService.findOne({
            userId,
            type: IntegrationType.NYLAS,
        });
        const grantId =
            integration?.config && (integration.config as any).grantId;
        if (!grantId) {
            throw new BadRequestException(
                "Nylas integration not configured for this user"
            );
        }
        return grantId as string;
    }

    async listEmails({ userId, limit = 10, cursor }: ListEmailsParams) {
        const logger = new TillyLogger("NylasEmailService#listEmails");
        const grantId = await this.getGrantIdForUser(userId);
        const nylas = this.createNylasClient();
        const queryParams: any = { limit };
        if (cursor) queryParams.page_token = cursor; // Nylas v3 expects page_token
        const response: any = await (nylas as any).messages.list({
            identifier: grantId,
            queryParams,
        });
        if (response?.request_id) {
            logger.log(`Fetched emails. request_id=${response.request_id}`);
        }
        return response;
    }

    async sendEmail(params: SendEmailParams) {
        const {
            userId,
            to,
            subject,
            body,
            cc,
            bcc,
            attachments,
            replyToMessageId,
        } = params;

        const grantId = await this.getGrantIdForUser(userId);
        const nylas = this.createNylasClient();

        const requestBody: any = {
            to,
            subject: subject && subject.trim() ? subject : "(no subject)",
            body,
        };
        // Request read receipt if supported by provider
        (requestBody as any).request_read_receipt = true;
        if (cc?.length) requestBody.cc = cc;
        if (bcc?.length) requestBody.bcc = bcc;
        let attachmentsInput = attachments;
        if (
            (!attachmentsInput || attachmentsInput.length === 0) &&
            typeof body === "string"
        ) {
            attachmentsInput = this.extractAttachmentsFromBody(body);
        }
        let normalized: {
            content: string;
            content_type: string;
            filename: string;
            size?: number;
        }[] = [];
        if (attachmentsInput?.length) {
            normalized = await this.normalizeAttachments(attachmentsInput);
        }
        if (normalized.length) {
            const totalSize = normalized.reduce(
                (sum, a) =>
                    sum + (a.size || this.estimateBase64Size(a.content)),
                0
            );
            const THREE_MB = 3 * 1024 * 1024;
            if (totalSize > THREE_MB) {
                return this.sendMultipartEmail({
                    grantId,
                    to,
                    subject: requestBody.subject,
                    body,
                    cc,
                    bcc,
                    replyToMessageId,
                    attachments: normalized,
                });
            }
            requestBody.attachments = normalized;
        }
        if (replyToMessageId)
            requestBody.reply_to_message_id = replyToMessageId;

        const response: any = await (nylas as any).messages.send({
            identifier: grantId,
            requestBody,
        });
        if (response?.request_id) {
            const logger = new TillyLogger("NylasEmailService#sendEmail");
            logger.log(`Sent email. request_id=${response.request_id}`);
        }
        return response;
    }

    /**
     * Normalizes various attachment input shapes to Nylas v3 expected schema:
     * { content: base64, content_type: string, filename: string, size?: number }
     */
    private async normalizeAttachments(input: any[]): Promise<
        {
            content: string;
            content_type: string;
            filename: string;
            size?: number;
        }[]
    > {
        const results: {
            content: string;
            content_type: string;
            filename: string;
            size?: number;
        }[] = [];

        const tasks = (input || []).map(async (item) => {
            try {
                // If already in correct schema, accept as-is
                if (item && item.content && item.filename) {
                    const content_type =
                        item.content_type ||
                        item.contentType ||
                        "application/octet-stream";
                    results.push({
                        content: String(item.content),
                        content_type,
                        filename: String(item.filename),
                        size: item.size,
                    });
                    return;
                }

                // Data URL string
                if (typeof item === "string" && item.startsWith("data:")) {
                    const match = item.match(/^data:([^;]+);base64,(.*)$/);
                    if (match) {
                        const [, mime, b64] = match;
                        results.push({
                            content: b64,
                            content_type: mime,
                            filename: `attachment.${
                                mime.split("/")[1] || "bin"
                            }`,
                        });
                    }
                    return;
                }

                // URL string or object with url/name
                const url = typeof item === "string" ? item : item?.url;
                if (url && typeof url === "string") {
                    const fetchFn: any = (global as any).fetch;
                    if (!fetchFn) return;
                    const res = await fetchFn(url);
                    if (!res?.ok) return;
                    const arrayBuf = await res.arrayBuffer();
                    const buf = Buffer.from(arrayBuf);
                    const content_type =
                        res.headers?.get?.("content-type") ||
                        item?.content_type ||
                        item?.contentType ||
                        "application/octet-stream";
                    let filename =
                        typeof item === "object" && item?.name
                            ? String(item.name)
                            : undefined;
                    if (!filename) {
                        try {
                            const u = new URL(url);
                            filename = decodeURIComponent(
                                u.pathname.split("/").pop() || "attachment"
                            );
                        } catch (_) {
                            filename = "attachment";
                        }
                    }
                    results.push({
                        content: buf.toString("base64"),
                        content_type,
                        filename: filename!,
                        size: buf.length,
                    });
                    return;
                }
            } catch (_) {
                // Ignore a single bad attachment silently
            }
        });

        await Promise.all(tasks);
        return results;
    }

    private estimateBase64Size(base64: string): number {
        const len = base64?.length || 0;
        return Math.floor((len * 3) / 4);
    }

    private async sendMultipartEmail({
        grantId,
        to,
        subject,
        body,
        cc,
        bcc,
        replyToMessageId,
        attachments,
    }: {
        grantId: string;
        to: { email: string; name?: string }[];
        subject: string;
        body: string;
        cc?: { email: string; name?: string }[];
        bcc?: { email: string; name?: string }[];
        replyToMessageId?: string;
        attachments: {
            content: string;
            content_type: string;
            filename: string;
            size?: number;
        }[];
    }) {
        const apiBase = this.getApiBase();
        const url = `${apiBase}/grants/${grantId}/messages/send`;
        const form = new FormData();
        const message: any = {
            to,
            subject: subject && subject.trim() ? subject : "(no subject)",
            body,
        };
        if (cc?.length) message.cc = cc;
        if (bcc?.length) message.bcc = bcc;
        if (replyToMessageId) message.reply_to_message_id = replyToMessageId;
        form.append("message", JSON.stringify(message));

        for (const a of attachments) {
            const buf = Buffer.from(a.content, "base64");
            const blob = new Blob([buf], {
                type: a.content_type || "application/octet-stream",
            });
            form.append("file", blob, a.filename || "attachment");
        }

        const res: any = await fetch(url, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.getApiKey()}`,
            },
            body: form,
        });

        if (!res?.ok) {
            const text = await res.text().catch(() => "");
            throw new Error(
                `Nylas multipart send failed: ${res.status} ${text}`
            );
        }
        return res.json();
    }

    /**
     * Extract file/image URLs from HTML body produced by the editor.
     * Supports <file name="..." url="..." /> and <img src="..." />.
     */
    private extractAttachmentsFromBody(
        body: string
    ): { url: string; name?: string }[] {
        if (!body) return [];
        const found: { url: string; name?: string }[] = [];

        // <file ...> nodes
        const fileTagRegex = /<file\b([^>]*)>/gi;
        const attrRegex = /(\w+)="([^"]*)"/g;
        let m: RegExpExecArray | null;
        while ((m = fileTagRegex.exec(body))) {
            const attrs = m[1] || "";
            let url: string | undefined;
            let name: string | undefined;
            let a: RegExpExecArray | null;
            while ((a = attrRegex.exec(attrs))) {
                const key = a[1];
                const val = a[2];
                if (key === "url") url = val;
                if (key === "name") name = val;
            }
            if (url) found.push({ url, name });
        }

        // <img ... src="...">
        const imgRegex = /<img[^>]*src="([^"]+)"[^>]*>/gi;
        while ((m = imgRegex.exec(body))) {
            const url = m[1];
            const fileNameFromUrl = (() => {
                try {
                    const u = new URL(url);
                    const last = u.pathname.split("/").pop() || "image";
                    return decodeURIComponent(last.split("?")[0]);
                } catch {
                    return "image";
                }
            })();
            found.push({ url, name: fileNameFromUrl });
        }

        return found;
    }

    async listThreadMessages({
        userId,
        threadId,
        limit = 10,
        cursor,
    }: {
        userId: number;
        threadId: string;
        limit?: number;
        cursor?: string;
    }) {
        const nylas = this.createNylasClient();
        const grantId = await this.getGrantIdForUser(userId);
        const queryParams: any = { limit, thread_id: threadId };
        if (cursor) queryParams.page_token = cursor;
        return (nylas as any).messages.list({
            identifier: grantId,
            queryParams,
        });
    }

    async replyEmail({
        userId,
        messageId,
        body,
        to,
    }: {
        userId: number;
        messageId: string;
        body: string;
        to?: { email: string; name?: string }[];
    }) {
        return this.sendEmail({
            userId,
            to: to ?? [],
            subject: "", // subject derived by provider on reply
            body,
            replyToMessageId: messageId,
        });
    }
}
