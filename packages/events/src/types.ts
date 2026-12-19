export type JsonObject = Readonly<Record<string, unknown>>;

export interface EventEnvelope {
  readonly id: string;
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly tenantId: string | null;
  readonly branchId: string | null;
  readonly payload: unknown;
  readonly headers: unknown;
  readonly idempotencyKey: string | null;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly occurredAt: Date;
}

export type EventHandler = (event: EventEnvelope) => void | Promise<void>;

export interface EventTransport {
  publish(event: EventEnvelope): Promise<void>;
}

export class EventTransportError extends Error {
  constructor(readonly code: "NO_HANDLERS", message: string) {
    super(message);
    this.name = "EventTransportError";
  }
}
