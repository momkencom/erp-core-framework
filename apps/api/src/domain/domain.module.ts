import { Module } from "@nestjs/common";
import { MetadataModule } from "../metadata/metadata.module";
import { DomainService } from "./domain.service";

@Module({
  imports: [MetadataModule],
  providers: [DomainService],
  exports: [DomainService],
})
export class DomainModule {}
