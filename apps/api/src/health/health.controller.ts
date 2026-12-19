import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "../infrastructure/prisma.service";
import { RedisService } from "../infrastructure/redis.service";
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}
  @Get() live() { return { status: "ok", service: "momken-api" }; }
  @Get("ready") async ready() {
    const checks: Record<string, string> = {};
    try { await this.prisma.$queryRawUnsafe("SELECT 1"); checks.database = "ok"; }
    catch { checks.database = "unavailable"; }
    try { await this.redis.ping(); checks.redis = "ok"; }
    catch { checks.redis = "unavailable"; }
    if (Object.values(checks).some((value) => value !== "ok")) throw new ServiceUnavailableException({ status: "not_ready", checks });
    return { status: "ready", checks };
  }
}
