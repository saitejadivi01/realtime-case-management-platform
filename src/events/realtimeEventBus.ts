import { EventEmitter, on } from "node:events";
import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import type { CaseUpdateEvent } from "../domain/case.js";

interface WireEvent {
  source: string;
  event: CaseUpdateEvent;
}

export class RealtimeEventBus {
  private readonly emitter = new EventEmitter();
  private readonly instanceId = randomUUID();
  private publisher?: Redis;
  private subscriber?: Redis;
  private readonly channel = "case-updates";

  async connect(redisUrl?: string): Promise<void> {
    if (!redisUrl) return;

    this.publisher = new Redis(redisUrl, { lazyConnect: true });
    this.subscriber = new Redis(redisUrl, { lazyConnect: true });
    await Promise.all([this.publisher.connect(), this.subscriber.connect()]);
    await this.subscriber.subscribe(this.channel);
    this.subscriber.on("message", (_channel: string, raw: string) => {
      const payload = JSON.parse(raw) as WireEvent;
      if (payload.source !== this.instanceId) {
        this.emitter.emit("caseUpdated", payload.event);
      }
    });
  }

  async publish(event: CaseUpdateEvent): Promise<void> {
    this.emitter.emit("caseUpdated", event);
    if (this.publisher) {
      const wireEvent: WireEvent = { source: this.instanceId, event };
      await this.publisher.publish(this.channel, JSON.stringify(wireEvent));
    }
  }

  async *subscribe(): AsyncIterable<{ caseUpdated: CaseUpdateEvent }> {
    for await (const args of on(this.emitter, "caseUpdated")) {
      yield { caseUpdated: args[0] as CaseUpdateEvent };
    }
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
    await Promise.all([
      this.publisher?.quit() ?? Promise.resolve(),
      this.subscriber?.quit() ?? Promise.resolve(),
    ]);
  }
}
