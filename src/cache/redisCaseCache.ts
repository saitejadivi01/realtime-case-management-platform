import { Redis } from "ioredis";
import type { CaseRecord } from "../domain/case.js";
import type { CaseCache } from "./caseCache.js";

export class RedisCaseCache implements CaseCache {
  private readonly redis: Redis;

  constructor(
    redisUrl: string,
    private readonly ttlSeconds: number,
  ) {
    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
  }

  async connect(): Promise<void> {
    await this.redis.connect();
  }

  async get(id: string): Promise<CaseRecord | null> {
    const value = await this.redis.get(`case:${id}`);
    return value ? (JSON.parse(value) as CaseRecord) : null;
  }

  async set(record: CaseRecord): Promise<void> {
    await this.redis.set(
      `case:${record.id}`,
      JSON.stringify(record),
      "EX",
      this.ttlSeconds,
    );
  }

  async delete(id: string): Promise<void> {
    await this.redis.del(`case:${id}`);
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}
