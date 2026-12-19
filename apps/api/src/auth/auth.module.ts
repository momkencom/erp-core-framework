import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SessionAuthGuard } from "./session-auth.guard";
import { PrismaService } from "../infrastructure/prisma.service";
import { RedisService } from "../infrastructure/redis.service";

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionAuthGuard, PrismaService, RedisService],
  exports: [AuthService, SessionAuthGuard, PrismaService, RedisService],
})
export class AuthModule {}
