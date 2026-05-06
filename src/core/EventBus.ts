import { BrainEvent } from "./types.js";

type EventHandler = (event: BrainEvent) => void | Promise<void>;

export class EventBus {
  private handlers: Map<string, Set<EventHandler>> = new Map();
  private onceHandlers: Map<string, Set<EventHandler>> = new Map();

  on(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    this.handlers.get(eventType)!.add(handler);
  }

  once(eventType: string, handler: EventHandler): void {
    if (!this.onceHandlers.has(eventType)) {
      this.onceHandlers.set(eventType, new Set());
    }
    this.onceHandlers.get(eventType)!.add(handler);
  }

  off(eventType: string, handler: EventHandler): void {
    this.handlers.get(eventType)?.delete(handler);
    this.onceHandlers.get(eventType)?.delete(handler);
  }

  async emit(eventType: string, payload: Record<string, unknown>): Promise<void> {
    const event: BrainEvent = {
      type: eventType,
      payload,
      timestamp: Date.now(),
    };

    const handlers = this.handlers.get(eventType) ?? new Set();
    const onceHandlers = this.onceHandlers.get(eventType) ?? new Set();

    const allHandlers = [...handlers, ...onceHandlers];
    onceHandlers.clear();

    for (const handler of allHandlers) {
      try {
        await handler(event);
      } catch (err) {
        console.error(`Event handler error for "${eventType}":`, err);
      }
    }
  }

  removeAllHandlers(eventType?: string): void {
    if (eventType) {
      this.handlers.delete(eventType);
      this.onceHandlers.delete(eventType);
    } else {
      this.handlers.clear();
      this.onceHandlers.clear();
    }
  }
}