import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { IntegrationType } from "@tillywork/shared";
import { UserIntegrationService } from "./user.integration.service";
import { TillyLogger } from "../../logger/tilly.logger";

@Injectable()
export class NylasIntegrationService {
    constructor(
        private readonly configService: ConfigService,
        private readonly userIntegrationService: UserIntegrationService
    ) {}

    getAuthUrl(userId: number) {
        const logger = new TillyLogger("NylasIntegrationService#getAuthUrl");
        const state = Buffer.from(
            JSON.stringify({ userId, integration: IntegrationType.NYLAS })
        ).toString("base64");

        const params = new URLSearchParams({
            client_id: this.configService.get<string>("NYLAS_CLIENT_ID"),
            redirect_uri: this.configService.get<string>("NYLAS_REDIRECT_URI"),
            response_type: "code",
            access_type: "offline",
            provider: "microsoft",
            state,
        });

        // Request typical Outlook permissions
        params.set(
            "scope",
            [
                "offline_access",
                "https://graph.microsoft.com/Mail.ReadWrite",
                "https://graph.microsoft.com/Mail.Send",
                "https://graph.microsoft.com/Calendars.ReadWrite",
                "https://graph.microsoft.com/Contacts.ReadWrite",
                "openid",
                "email",
                "profile",
            ].join(" ")
        );

        // Nylas Hosted Auth base URL derives from API URI domain
        const apiUri = this.configService.get<string>("NYLAS_API_URI");
        const host = apiUri?.includes("api.eu.nylas.com")
            ? "https://eu.nylas.com/v3/connect/auth"
            : "https://api.us.nylas.com/v3/connect/auth";

        const url = `${host}?${params.toString()}`;
        logger.log(
            `Generated Nylas auth URL with redirect ${this.configService.get<string>(
                "NYLAS_REDIRECT_URI"
            )}`
        );
        return url;
    }

    async handleOAuthCallback(code: string, state: string) {
        const logger = new TillyLogger(
            "NylasIntegrationService#handleOAuthCallback"
        );
        const decoded = JSON.parse(Buffer.from(state, "base64").toString());
        const { userId } = decoded;

        const apiKey = this.configService.get<string>("NYLAS_API_KEY");
        const clientId = this.configService.get<string>("NYLAS_CLIENT_ID");
        const redirectUri =
            this.configService.get<string>("NYLAS_REDIRECT_URI");
        const apiUri = this.configService.get<string>("NYLAS_API_URI");

        const tokenRes = await fetch(`${apiUri}/connect/token`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                client_id: clientId,
                client_secret: apiKey,
                redirect_uri: redirectUri,
                grant_type: "authorization_code",
                code,
            }),
        });

        if (!tokenRes.ok) {
            const text = await tokenRes.text();
            logger.error(`[Nylas] Token exchange failed: ${text}`);
            throw new Error(`[Nylas] Token exchange failed`);
        }

        const tokenJson: any = await tokenRes.json();
        const grantId: string = tokenJson.grant_id;
        logger.log(`Received grantId ${grantId} for user ${userId}`);

        // Optionally fetch grant details to get email/username
        let email: string | undefined;
        let username: string | undefined;
        try {
            const grantRes = await fetch(
                `${apiUri}/connect/grants/${grantId}`,
                {
                    method: "GET",
                    headers: { Authorization: `Bearer ${apiKey}` },
                }
            );
            if (grantRes.ok) {
                const grant = (await grantRes.json()) as any;
                email = grant?.email || grant?.profile?.email;
                username = grant?.name || grant?.profile?.name;
                logger.log(
                    `Grant details resolved: email=${email} username=${username}`
                );
            }
        } catch (err) {
            logger.warn(`Failed to fetch grant details: ${String(err)}`);
        }

        await this.userIntegrationService.upsertForUser(Number(userId), {
            type: IntegrationType.NYLAS,
            config: {
                grantId,
                email,
                username,
                connectedAt: new Date().toISOString(),
            },
        });
        logger.log(`Saved Nylas integration for user ${userId}`);
    }
}
