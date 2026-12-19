export type SequenceScopeType = "SYSTEM" | "TENANT" | "COMPANY" | "BRANCH";

export interface SequenceDefinition {
  readonly scopeType: SequenceScopeType;
  readonly scopeId: string;
  readonly code: string;
  readonly initialValue?: bigint;
  readonly step?: bigint;
  readonly prefix?: string;
  readonly suffix?: string;
  readonly padding?: number;
}

export interface SequenceAllocation {
  readonly value: bigint;
  readonly prefix: string;
  readonly suffix: string;
  readonly padding: number;
}

export interface SequenceStore {
  allocate(definition: Required<SequenceDefinition>): Promise<SequenceAllocation>;
}

export class SequenceError extends Error {
  constructor(readonly code: "INVALID_DEFINITION" | "STORE_ERROR", message: string) {
    super(message);
    this.name = "SequenceError";
  }
}
