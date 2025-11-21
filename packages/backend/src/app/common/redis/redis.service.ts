import {
    Injectable,
    OnModuleInit,
    OnModuleDestroy,
    Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private redis: Redis;
    private readonly logger = new Logger(RedisService.name);

    constructor(private readonly configService: ConfigService) {}

    async onModuleInit(): Promise<void> {
        const redisUrl = this.configService.get<string>("TW_REDIS_URL");

        this.redis = redisUrl
            ? new Redis(redisUrl)
            : new Redis({
                  host: this.configService.get<string>("TW_REDIS_HOST"),
                  port: this.configService.get<number>("TW_REDIS_PORT"),
              });

        this.redis.on("ready", () =>
            this.logger.log("✔️✔️ Redis client ready")
        );
        this.redis.on("connect", () =>
            this.logger.log("✔️✔️ Redis client connected")
        );
        this.redis.on("error", (err) =>
            this.logger.error(`Redis error: ${err?.message || err}`)
        );

        try {
            const pong = await this.redis.ping();
            if (pong === "PONG") {
                this.logger.log(
                    "✔️✔️ Redis connection verified; ready to use."
                );
            } else {
                this.logger.warn(`Redis ping returned: ${pong}`);
            }
        } catch (err) {
            this.logger.error(
                `Failed to validate Redis connection: ${err?.message || err}`
            );
        }
    }

    getClient(): Redis {
        return this.redis;
    }

    async onModuleDestroy(): Promise<void> {
        try {
            if (this.redis) await this.redis.quit();
            this.logger.log("✔️✔️ Redis client disconnected.");
        } catch (err) {
            this.logger.error(
                `Error disconnecting Redis: ${err?.message || err}`
            );
        }
    }
}
