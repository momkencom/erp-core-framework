import { Module } from "@nestjs/common";
import { ConfigurationResolver } from "@momken/configuration";
import { SequenceService as CoreSequenceService } from "@momken/sequences";
import { AuthModule } from "../auth/auth.module";
import { ConfigurationService } from "./configuration.service";
import { EnterpriseSequenceService } from "./sequence.service";
import { LocalizationService } from "./localization.service";
import { PrismaConfigurationStore } from "./prisma-configuration.store";
import { PrismaSequenceStore } from "./prisma-sequence.store";

@Module({
  imports: [AuthModule],
  providers: [
    PrismaConfigurationStore,
    PrismaSequenceStore,
    ConfigurationService,
    EnterpriseSequenceService,
    LocalizationService,
    {
      provide: ConfigurationResolver,
      useFactory: (store: PrismaConfigurationStore) => new ConfigurationResolver(store),
      inject: [PrismaConfigurationStore],
    },
    {
      provide: CoreSequenceService,
      useFactory: (store: PrismaSequenceStore) => new CoreSequenceService(store),
      inject: [PrismaSequenceStore],
    },
  ],
  exports: [ConfigurationService, EnterpriseSequenceService, LocalizationService],
})
export class EnterpriseServicesModule {}
