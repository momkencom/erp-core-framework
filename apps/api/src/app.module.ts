import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";
import { PrismaService } from "./infrastructure/prisma.service";
import { RedisService } from "./infrastructure/redis.service";
@Module({ controllers: [HealthController], providers: [PrismaService, RedisService] })
export class AppModule {}
