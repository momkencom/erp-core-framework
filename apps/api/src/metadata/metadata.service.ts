import { Injectable } from "@nestjs/common";
import { createCoreModelRegistry } from "./core-models";

@Injectable()
export class MetadataService {
  readonly registry = createCoreModelRegistry();

  listModels() {
    return this.registry.list();
  }

  getModel(name: string) {
    return this.registry.get(name);
  }
}
