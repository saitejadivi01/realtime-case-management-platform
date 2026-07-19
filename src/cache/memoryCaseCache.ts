import type { CaseRecord } from "../domain/case.js";
import type { CaseCache } from "./caseCache.js";

interface CacheEntry {
  value: CaseRecord;
  expiresAt: number;
}

export class MemoryCaseCache implements CaseCache {
  private readonly entries = new Map<string, CacheEntry>();

  constructor(private readonly ttlSeconds: number) {}

  async get(id: string): Promise<CaseRecord | null> {
    const entry = this.entries.get(id);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(id);
      return null;
    }
    return structuredClone(entry.value);
  }

  async set(record: CaseRecord): Promise<void> {
    this.entries.set(record.id, {
      value: structuredClone(record),
      expiresAt: Date.now() + this.ttlSeconds * 1_000,
    });
  }

  async delete(id: string): Promise<void> {
    this.entries.delete(id);
  }

  async close(): Promise<void> {}
}
