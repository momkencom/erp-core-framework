import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { IamModule } from "./iam/iam.module";
import { MetadataModule } from "./metadata/metadata.module";
import { HealthController } from "./health/health.controller";

@Module({
  imports: [AuthModule, IamModule, MetadataModule],
  controllers: [HealthController],
})
export class AppModule {}
