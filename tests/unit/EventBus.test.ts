import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { EventBus } from "@/core/EventBus";

describe("EventBus", () => {
  let bus: EventBus;

  beforeEach(() => {
    bus = new EventBus();
  });

  it("should emit and receive events", async () => {
    let received: Record<string, unknown> | null = null;
    bus.on("test", (event) => { received = event.payload; });
    await bus.emit("test", { value: 42 });
    expect(received).toEqual({ value: 42 });
  });

  it("should support multiple handlers", async () => {
    const results: number[] = [];
    bus.on("test", () => { results.push(1); });
    bus.on("test", () => { results.push(2); });
    await bus.emit("test", {});
    expect(results).toEqual([1, 2]);
  });

  it("should handle once handlers", async () => {
    let count = 0;
    bus.once("test", () => { count++; });
    await bus.emit("test", {});
    await bus.emit("test", {});
    expect(count).toBe(1);
  });

  it("should support removing handlers", async () => {
    let count = 0;
    const handler = () => { count++; };
    bus.on("test", handler);
    await bus.emit("test", {});
    bus.off("test", handler);
    await bus.emit("test", {});
    expect(count).toBe(1);
  });

  it("should handle async handlers", async () => {
    let received = false;
    bus.on("async", async () => {
      await new Promise((r) => setTimeout(r, 10));
      received = true;
    });
    await bus.emit("async", {});
    expect(received).toBe(true);
  });

  it("should not crash on handler errors", async () => {
    bus.on("error_test", () => { throw new Error("oops"); });
    let received = false;
    bus.on("error_test", () => { received = true; });
    await bus.emit("error_test", {});
    expect(received).toBe(true);
  });
});