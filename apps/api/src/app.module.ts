import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { DomainModule } from "./domain/domain.module";
import { EnterpriseServicesModule } from "./enterprise/enterprise-services.module";
import { ExpressionModule } from "./expression/expression.module";
import { IamModule } from "./iam/iam.module";
import { MetadataModule } from "./metadata/metadata.module";
import { OutboxModule } from "./events/outbox.module";
import { HealthController } from "./health/health.controller";
import { UiModule } from "./ui/ui.module";

@Module({
  imports: [AuthModule, IamModule, MetadataModule, DomainModule, ExpressionModule, EnterpriseServicesModule, OutboxModule, UiModule],
  controllers: [HealthController],
})
export class AppModule {}
