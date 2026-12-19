import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SessionAuthGuard } from "./session-auth.guard";
import { PrismaService } from "../infrastructure/prisma.service";
import { RedisService } from "../infrastructure/redis.service";
import { TenantContextGuard } from "./tenant-context.guard";
import { PermissionsGuard } from "./permissions.guard";

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionAuthGuard, TenantContextGuard, PermissionsGuard, PrismaService, RedisService],
  exports: [AuthService, SessionAuthGuard, TenantContextGuard, PermissionsGuard, PrismaService, RedisService],
})
export class AuthModule {}
