import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { DomainModule } from "./domain/domain.module";
import { IamModule } from "./iam/iam.module";
import { MetadataModule } from "./metadata/metadata.module";
import { HealthController } from "./health/health.controller";

@Module({
  imports: [AuthModule, IamModule, MetadataModule, DomainModule],
  controllers: [HealthController],
})
export class AppModule {}
