import { createHash } from "node:crypto";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";

const LOGIN_WINDOW_SECONDS = 15 * 60;

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  private connectionPromise: Promise<void> | null = null;

  private async ensureConnected(): Promise<void> {
    if (this.client.status === "ready") return;
    if (!this.connectionPromise) {
      this.connectionPromise = this.client.connect()
        .then(() => undefined)
        .finally(() => {
          this.connectionPromise = null;
        });
    }
    await this.connectionPromise;
  }

  async ping(): Promise<string> {
    await this.ensureConnected();
    return this.client.ping();
  }

  async allowLoginAttempt(clientKey: string, normalizedUsername: string): Promise<boolean> {
    await this.ensureConnected();
    const digest = createHash("sha256").update(`${clientKey}:${normalizedUsername}`).digest("hex");
    const key = `momken:auth:attempts:${digest}`;
    const attempts = await this.client.eval(
      "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return count",
      1,
      key,
      LOGIN_WINDOW_SECONDS,
    ) as number;
    return attempts <= 10;
  }

  async clearLoginAttempts(clientKey: string, normalizedUsername: string): Promise<void> {
    await this.ensureConnected();
    const digest = createHash("sha256").update(`${clientKey}:${normalizedUsername}`).digest("hex");
    await this.client.del(`momken:auth:attempts:${digest}`);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === "ready") await this.client.quit();
    else this.client.disconnect();
  }
}
