import type {
  CaseRecord,
  CaseStatus,
  CreateCaseInput,
  UpdateCaseStatusInput,
} from "../domain/case.js";
import type { CaseRepository } from "./caseRepository.js";

export class InMemoryCaseRepository implements CaseRepository {
  private readonly records = new Map<string, CaseRecord>();

  async create(id: string, input: CreateCaseInput): Promise<CaseRecord> {
    const now = new Date().toISOString();
    const record: CaseRecord = {
      id,
      customerReference: input.customerReference,
      title: input.title,
      description: input.description,
      priority: input.priority,
      status: "OPEN",
      assignedTo: input.assignedTo ?? null,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    this.records.set(record.id, record);
    return structuredClone(record);
  }

  async findById(id: string): Promise<CaseRecord | null> {
    const record = this.records.get(id);
    return record ? structuredClone(record) : null;
  }

  async list(status: CaseStatus | undefined, limit: number): Promise<CaseRecord[]> {
    return [...this.records.values()]
      .filter((record) => !status || record.status === status)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map((record) => structuredClone(record));
  }

  async updateStatus(input: UpdateCaseStatusInput): Promise<CaseRecord | null> {
    const current = this.records.get(input.id);
    if (!current || current.version !== input.expectedVersion) {
      return null;
    }

    const updated: CaseRecord = {
      ...current,
      status: input.status,
      assignedTo: input.assignedTo ?? current.assignedTo,
      updatedAt: new Date().toISOString(),
      version: current.version + 1,
    };
    this.records.set(updated.id, updated);
    return structuredClone(updated);
  }

  async close(): Promise<void> {}
}
