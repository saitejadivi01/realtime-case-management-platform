export const CASE_STATUSES = [
  "OPEN",
  "INVESTIGATING",
  "WAITING_FOR_CUSTOMER",
  "RESOLVED",
  "CLOSED",
] as const;

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

export interface CaseRecord {
  id: string;
  customerReference: string;
  title: string;
  description: string;
  status: CaseStatus;
  priority: Priority;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CreateCaseInput {
  customerReference: string;
  title: string;
  description: string;
  priority: Priority;
  assignedTo?: string | null | undefined;
}

export interface UpdateCaseStatusInput {
  id: string;
  status: CaseStatus;
  assignedTo?: string | null | undefined;
  expectedVersion: number;
}

export interface CaseUpdateEvent {
  case: CaseRecord;
  eventType: "CASE_CREATED" | "CASE_STATUS_UPDATED";
  occurredAt: string;
  correlationId: string;
}

export interface RequestContext {
  correlationId: string;
  actor: {
    userId: string;
    role: "VIEWER" | "AGENT" | "ADMIN";
  };
}
