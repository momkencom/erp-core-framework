import { Injectable } from "@nestjs/common";
import { compileDomainToPostgres, evaluateDomain, type DomainScope } from "@momken/domain";
import { MetadataService } from "../metadata/metadata.service";

@Injectable()
export class DomainService {
  constructor(private readonly metadata: MetadataService) {}

  compile(modelName: string, domain: unknown, scope: DomainScope, alias = "t") {
    return compileDomainToPostgres(this.metadata.getModel(modelName), domain, scope, alias);
  }

  matches(modelName: string, domain: unknown, record: Readonly<Record<string, unknown>>, scope: DomainScope) {
    return evaluateDomain(this.metadata.getModel(modelName), domain, record, scope);
  }
}
