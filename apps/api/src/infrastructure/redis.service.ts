import { Injectable, OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", { lazyConnect: true, maxRetriesPerRequest: 1, retryStrategy: () => null });
  async ping(): Promise<string> {
    if (this.client.status === "wait") await this.client.connect();
    return this.client.ping();
  }
  async onModuleDestroy() {
    if (this.client.status === "ready") await this.client.quit();
    else this.client.disconnect();
  }
}
