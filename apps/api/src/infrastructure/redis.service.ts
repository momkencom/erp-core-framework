import { createHash } from "node:crypto";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", { lazyConnect: true, maxRetriesPerRequest: 1, retryStrategy: () => null });

  private async ensureConnected() {
    if (this.client.status === "wait") await this.client.connect();
  }

  async ping(): Promise<string> {
    await this.ensureConnected();
    return this.client.ping();
  }

  async allowLoginAttempt(clientKey: string, normalizedUsername: string): Promise<boolean> {
    await this.ensureConnected();
    const digest = createHash("sha256").update(`${clientKey}:${normalizedUsername}`).digest("hex");
    const key = `momken:auth:attempts:${digest}`;
    const attempts = await this.client.incr(key);
    if (attempts === 1) await this.client.expire(key, 15 * 60);
    return attempts <= 10;
  }

  async clearLoginAttempts(clientKey: string, normalizedUsername: string): Promise<void> {
    await this.ensureConnected();
    const digest = createHash("sha256").update(`${clientKey}:${normalizedUsername}`).digest("hex");
    await this.client.del(`momken:auth:attempts:${digest}`);
  }

  async onModuleDestroy() {
    if (this.client.status === "ready") await this.client.quit();
    else this.client.disconnect();
  }
}
