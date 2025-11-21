import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Y from "yjs";
import { Redis } from "ioredis";

@Injectable()
export class YjsPersistenceService {
    private redis: Redis;
    private readonly logger = new Logger(YjsPersistenceService.name);

    constructor(private readonly configService: ConfigService) {
        const redisUrl = this.configService.get<string>("TW_REDIS_URL");

        this.redis = redisUrl
            ? new Redis(redisUrl)
            : new Redis({
                  host: this.configService.get<string>("TW_REDIS_HOST"),
                  port: this.configService.get<number>("TW_REDIS_PORT"),
                  username: this.configService.get("TW_REDIS_USERNAME"),
                  password: this.configService.get("TW_REDIS_PASSWORD"),
              });

        // Log redis connection details
        this.logger.log(
            redisUrl
                ? `✔️✔️ Connected to Redis via URL: ${redisUrl}`
                : `✔️✔️ Connected to Redis at ${this.configService.get<string>(
                      "TW_REDIS_HOST"
                  )}:{${this.configService.get<number>("TW_REDIS_PORT")}}`
        );

        this.redis.on("ready", () => {
            this.logger.log("✔️✔️ Redis client ready");
        });
        this.redis.on("connect", () => {
            this.logger.log("✔️✔️ Redis client connected");
        });
        this.redis.on("error", (err) => {
            this.logger.error(`Redis error: ${err?.message || err}`);
        });
    }

    async loadDocument(docName: string): Promise<Y.Doc | null> {
        const data = await this.redis.get(`yjs:${docName}`);
        if (data) {
            const doc = new Y.Doc();
            Y.applyUpdate(doc, Buffer.from(data, "base64"));
            return doc;
        }
        return null;
    }

    async saveDocument(docName: string, doc: Y.Doc): Promise<void> {
        const update = Y.encodeStateAsUpdate(doc);
        await this.redis.set(
            `yjs:${docName}`,
            Buffer.from(update).toString("base64")
        );
    }
}
