import { Injectable } from "@nestjs/common";
import { ConfigurationResolver, type ConfigurationContext, type ResolvedConfiguration } from "@momken/configuration";

@Injectable()
export class ConfigurationService {
  constructor(private readonly resolver: ConfigurationResolver) {}

  get(key: string, context: ConfigurationContext): Promise<ResolvedConfiguration | undefined> {
    return this.resolver.get(key, context);
  }

  resolveMany(keys: readonly string[], context: ConfigurationContext): Promise<ReadonlyMap<string, ResolvedConfiguration>> {
    return this.resolver.resolveMany(keys, context);
  }
}
