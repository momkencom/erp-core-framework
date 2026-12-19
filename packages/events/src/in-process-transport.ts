import { EventTransportError, type EventEnvelope, type EventHandler, type EventTransport } from "./types";

export class InProcessEventTransport implements EventTransport {
  private readonly handlers = new Map<string, Set<EventHandler>>();

  subscribe(eventType: string, handler: EventHandler): () => void {
    const listeners = this.handlers.get(eventType) ?? new Set<EventHandler>();
    listeners.add(handler);
    this.handlers.set(eventType, listeners);
    return () => {
      listeners.delete(handler);
      if (listeners.size === 0) this.handlers.delete(eventType);
    };
  }

  async publish(event: EventEnvelope): Promise<void> {
    const listeners = this.handlers.get(event.eventType);
    if (!listeners?.size) {
      throw new EventTransportError("NO_HANDLERS", `No in-process handlers registered for ${event.eventType}`);
    }
    for (const handler of [...listeners]) await handler(event);
  }
}
