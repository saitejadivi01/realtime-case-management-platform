import type {
  CaseRecord,
  CaseStatus,
  CreateCaseInput,
  UpdateCaseStatusInput,
} from "../domain/case.js";

export interface CaseRepository {
  create(id: string, input: CreateCaseInput): Promise<CaseRecord>;
  findById(id: string): Promise<CaseRecord | null>;
  list(status: CaseStatus | undefined, limit: number): Promise<CaseRecord[]>;
  updateStatus(input: UpdateCaseStatusInput): Promise<CaseRecord | null>;
  close(): Promise<void>;
}
