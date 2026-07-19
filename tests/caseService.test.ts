import { describe, expect, it } from "vitest";
import { CaseService } from "../src/caseService.js";
import { MemoryCaseCache } from "../src/cache/memoryCaseCache.js";
import { ConflictError, ForbiddenError } from "../src/errors.js";
import { NoopAuditPublisher } from "../src/events/kafkaAuditPublisher.js";
import { RealtimeEventBus } from "../src/events/realtimeEventBus.js";
import { InMemoryCaseRepository } from "../src/repository/inMemoryCaseRepository.js";

const buildService = () => {
  const repository = new InMemoryCaseRepository();
  const cache = new MemoryCaseCache(60);
  const events = new RealtimeEventBus();
  return new CaseService(
    repository,
    cache,
    events,
    new NoopAuditPublisher(),
  );
};

const agentContext = {
  correlationId: "test-correlation-id",
  actor: { userId: "agent-1", role: "AGENT" as const },
};

describe("CaseService", () => {
  it("creates a case with version 1", async () => {
    const service = buildService();
    const record = await service.createCase(
      {
        customerReference: "CUST-1001",
        title: "Card transaction needs review",
        description: "Customer reported a transaction that they do not recognize.",
        priority: "HIGH",
      },
      agentContext,
    );

    expect(record.status).toBe("OPEN");
    expect(record.version).toBe(1);
    expect(record.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("prevents lost updates with optimistic concurrency", async () => {
    const service = buildService();
    const created = await service.createCase(
      {
        customerReference: "CUST-1002",
        title: "Duplicate charge investigation",
        description: "Customer sees two charges for the same purchase.",
        priority: "MEDIUM",
      },
      agentContext,
    );

    const updated = await service.updateCaseStatus(
      {
        id: created.id,
        status: "INVESTIGATING",
        expectedVersion: 1,
      },
      agentContext,
    );
    expect(updated.version).toBe(2);

    await expect(
      service.updateCaseStatus(
        {
          id: created.id,
          status: "RESOLVED",
          expectedVersion: 1,
        },
        agentContext,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("blocks mutation access for viewers", async () => {
    const service = buildService();
    await expect(
      service.createCase(
        {
          customerReference: "CUST-1003",
          title: "Unauthorized mutation attempt",
          description: "A read-only user should not be able to create a case.",
          priority: "LOW",
        },
        {
          correlationId: "viewer-test",
          actor: { userId: "viewer-1", role: "VIEWER" },
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
