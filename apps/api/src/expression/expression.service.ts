import { Injectable } from "@nestjs/common";
import { evaluateExpression } from "@momken/expression";
import { MetadataService } from "../metadata/metadata.service";

@Injectable()
export class ExpressionService {
  constructor(private readonly metadata: MetadataService) {}

  evaluate(modelName: string, expression: unknown, record: Readonly<Record<string, unknown>>) {
    return evaluateExpression(this.metadata.getModel(modelName), expression, record);
  }
}
