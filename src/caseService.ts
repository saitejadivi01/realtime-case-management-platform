import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CaseCache } from "./cache/caseCache.js";
import {
  CASE_STATUSES,
  PRIORITIES,
  type CaseRecord,
  type CaseStatus,
  type CreateCaseInput,
  type RequestContext,
  type UpdateCaseStatusInput,
} from "./domain/case.js";
import { ConflictError, ForbiddenError, NotFoundError } from "./errors.js";
import type { AuditPublisher } from "./events/kafkaAuditPublisher.js";
import type { RealtimeEventBus } from "./events/realtimeEventBus.js";
import type { CaseRepository } from "./repository/caseRepository.js";

const createSchema = z.object({
  customerReference: z.string().trim().min(3).max(80),
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(10).max(2_000),
  priority: z.enum(PRIORITIES),
  assignedTo: z.string().trim().min(2).max(80).nullable().optional(),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(CASE_STATUSES),
  assignedTo: z.string().trim().min(2).max(80).nullable().optional(),
  expectedVersion: z.number().int().positive(),
});

export class CaseService {
  constructor(
    private readonly repository: CaseRepository,
    private readonly cache: CaseCache,
    private readonly realtimeEvents: RealtimeEventBus,
    private readonly auditPublisher: AuditPublisher,
  ) {}

  async getCase(id: string): Promise<CaseRecord> {
    const cached = await this.cache.get(id);
    if (cached) return cached;

    const record = await this.repository.findById(id);
    if (!record) throw new NotFoundError(`Case ${id} was not found`);
    await this.cache.set(record);
    return record;
  }

  async listCases(status: CaseStatus | undefined, limit: number): Promise<CaseRecord[]> {
    return this.repository.list(status, Math.min(Math.max(limit, 1), 100));
  }

  async createCase(raw: CreateCaseInput, context: RequestContext): Promise<CaseRecord> {
    this.assertCanMutate(context);
    const input = createSchema.parse(raw);
    const record = await this.repository.create(randomUUID(), input);
    await this.cache.set(record);
    await this.emit(record, "CASE_CREATED", context.correlationId);
    return record;
  }

  async updateCaseStatus(
    raw: UpdateCaseStatusInput,
    context: RequestContext,
  ): Promise<CaseRecord> {
    this.assertCanMutate(context);
    const input = updateSchema.parse(raw);
    const existing = await this.repository.findById(input.id);
    if (!existing) throw new NotFoundError(`Case ${input.id} was not found`);

    const updated = await this.repository.updateStatus(input);
    if (!updated) {
      throw new ConflictError(
        `Case ${input.id} changed after version ${input.expectedVersion}; reload and retry`,
      );
    }

    await this.cache.set(updated);
    await this.emit(updated, "CASE_STATUS_UPDATED", context.correlationId);
    return updated;
  }

  private async emit(
    record: CaseRecord,
    eventType: "CASE_CREATED" | "CASE_STATUS_UPDATED",
    correlationId: string,
  ): Promise<void> {
    const event = {
      case: record,
      eventType,
      occurredAt: new Date().toISOString(),
      correlationId,
    } as const;
    await Promise.all([
      this.realtimeEvents.publish(event),
      this.auditPublisher.publish(event),
    ]);
  }

  private assertCanMutate(context: RequestContext): void {
    if (context.actor.role === "VIEWER") {
      throw new ForbiddenError("VIEWER role cannot create or update cases");
    }
  }
}
