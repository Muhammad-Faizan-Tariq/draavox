import "./tracing";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
    FastifyAdapter,
    NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { AppModule } from "./app/app.module";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import metadata from "./metadata";
import { FastifyAdapter as BullFastifyAdapter } from "@bull-board/fastify";
import { getQueueToken } from "@nestjs/bull";
import { createBullBoard } from "@bull-board/api";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import { ConfigService } from "@nestjs/config";
import { contentParser } from "fastify-multer";
import { trace, context } from "@opentelemetry/api";
import { TillyLogger } from "./app/common/logger/tilly.logger";
import { JwtService } from "@nestjs/jwt";
import { setDayjsDefaultTimezone, DEFAULT_TIMEZONE } from "@tillywork/shared";

async function bootstrap() {
    const logger = new TillyLogger("main.ts");
    const app = await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter(),
        {
            cors: true,
            logger: logger,
        }
    );
    const configService = app.get(ConfigService);
    const port = configService.get("PORT");
    const environment = configService.get("NODE_ENV");
    const appTimezone =
        configService.get<string>("APP_TIMEZONE") || DEFAULT_TIMEZONE;
    setDayjsDefaultTimezone(appTimezone);

    // Enable API URI Versioning
    app.enableVersioning({
        type: VersioningType.URI,
    });

    // Add Global Validation Pipe
    app.useGlobalPipes(
        new ValidationPipe({
            transform: true,
            transformOptions: {
                enableImplicitConversion: true,
            },
        })
    );

    app.register(contentParser);

    await SwaggerModule.loadPluginMetadata(metadata);
    const config = new DocumentBuilder()
        .setTitle("Dravox API")
        .setVersion("1.0")
        .addBearerAuth()
        .addBasicAuth()
        .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("docs", app, document);

    const serverAdapter = new BullFastifyAdapter();
    serverAdapter.setBasePath("/bullmq");

    const automationQueue = app.get(getQueueToken("automations"));
    const notificationQueue = app.get(getQueueToken("notifications"));
    const queues = [
        new BullAdapter(automationQueue),
        new BullAdapter(notificationQueue),
    ];

    // TODO: Redis Queue - Commented out for direct email sending
    // To re-enable Redis queuing, uncomment the email queue registration below
    /*
    if (configService.get("TW_MAIL_ENABLE")) {
        const emailQueue = app.get(getQueueToken("emails"));
        queues.push(new BullAdapter(emailQueue));
    }
    */

    createBullBoard({
        queues,
        serverAdapter,
    });

    app.getHttpAdapter()
        .getInstance()
        .register(serverAdapter.registerPlugin(), {
            basePath: "/bullmq",
            prefix: "/bullmq",
        });

    // Add OpenTelemetry context middleware
    app.use((req, res, next) => {
        const span = trace.getSpan(context.active());
        if (span) {
            span.setAttribute("http.request_id", req.id);
            span.setAttribute("http.route", req.url);
        }
        next();
    });

    await app.listen(port, "0.0.0.0");

    logger.log(`🚀 Dravox API is running on: http://localhost:${port}`);
    logger.log(`Environment: ${environment}`);
}

bootstrap();
