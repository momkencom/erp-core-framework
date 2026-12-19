import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { MetadataModule } from "../metadata/metadata.module";
import { UiController } from "./ui.controller";
import { UiService } from "./ui.service";

@Module({
  imports: [AuthModule, MetadataModule],
  controllers: [UiController],
  providers: [UiService],
})
export class UiModule {}
