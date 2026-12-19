import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { IamModule } from "./iam/iam.module";
import { HealthController } from "./health/health.controller";

@Module({
  imports: [AuthModule, IamModule],
  controllers: [HealthController],
})
export class AppModule {}
