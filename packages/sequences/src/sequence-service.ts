import { SequenceError, type SequenceDefinition, type SequenceStore } from "./types";

const CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;

export class SequenceService {
  constructor(private readonly store: SequenceStore) {}

  async next(input: SequenceDefinition): Promise<string> {
    if (!CODE_PATTERN.test(input.code)) throw new SequenceError("INVALID_DEFINITION", "Sequence code must be uppercase alphanumeric with underscores");
    if (input.scopeType === "SYSTEM" ? input.scopeId !== "" : !input.scopeId) {
      throw new SequenceError("INVALID_DEFINITION", "Sequence scope ID does not match its scope type");
    }
    const definition: Required<SequenceDefinition> = {
      scopeType: input.scopeType,
      scopeId: input.scopeId,
      code: input.code,
      initialValue: input.initialValue ?? 1n,
      step: input.step ?? 1n,
      prefix: input.prefix ?? "",
      suffix: input.suffix ?? "",
      padding: input.padding ?? 0,
    };
    if (definition.initialValue < 0n || definition.step <= 0n || !Number.isInteger(definition.padding) || definition.padding < 0 || definition.padding > 32) {
      throw new SequenceError("INVALID_DEFINITION", "Invalid sequence initial value, step, or padding");
    }
    const allocation = await this.store.allocate(definition);
    const digits = allocation.value.toString().padStart(allocation.padding, "0");
    return `${allocation.prefix}${digits}${allocation.suffix}`;
  }
}
