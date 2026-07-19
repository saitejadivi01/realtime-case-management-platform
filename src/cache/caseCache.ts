import type { CaseRecord } from "../domain/case.js";

export interface CaseCache {
  get(id: string): Promise<CaseRecord | null>;
  set(record: CaseRecord): Promise<void>;
  delete(id: string): Promise<void>;
  close(): Promise<void>;
}
