import { Module } from "@nestjs/common";
import { MetadataModule } from "../metadata/metadata.module";
import { ExpressionService } from "./expression.service";

@Module({
  imports: [MetadataModule],
  providers: [ExpressionService],
  exports: [ExpressionService],
})
export class ExpressionModule {}
