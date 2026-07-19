import { Pool, type PoolClient, type QueryResultRow } from "pg";
import type {
  CaseRecord,
  CaseStatus,
  CreateCaseInput,
  UpdateCaseStatusInput,
} from "../domain/case.js";
import type { CaseRepository } from "./caseRepository.js";

interface CaseRow extends QueryResultRow {
  id: string;
  customer_reference: string;
  title: string;
  description: string;
  status: CaseStatus;
  priority: CaseRecord["priority"];
  assigned_to: string | null;
  created_at: Date;
  updated_at: Date;
  version: number;
}

const mapRow = (row: CaseRow): CaseRecord => ({
  id: row.id,
  customerReference: row.customer_reference,
  title: row.title,
  description: row.description,
  status: row.status,
  priority: row.priority,
  assignedTo: row.assigned_to,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
  version: row.version,
});

export class PostgresCaseRepository implements CaseRepository {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 10 });
  }

  async create(id: string, input: CreateCaseInput): Promise<CaseRecord> {
    const result = await this.pool.query<CaseRow>(
      `INSERT INTO cases (
        id, customer_reference, title, description, status, priority, assigned_to
      ) VALUES ($1, $2, $3, $4, 'OPEN', $5, $6)
      RETURNING *`,
      [
        id,
        input.customerReference,
        input.title,
        input.description,
        input.priority,
        input.assignedTo ?? null,
      ],
    );
    return mapRow(result.rows[0]!);
  }

  async findById(id: string): Promise<CaseRecord | null> {
    const result = await this.pool.query<CaseRow>(
      "SELECT * FROM cases WHERE id = $1",
      [id],
    );
    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }

  async list(status: CaseStatus | undefined, limit: number): Promise<CaseRecord[]> {
    const result = status
      ? await this.pool.query<CaseRow>(
          "SELECT * FROM cases WHERE status = $1 ORDER BY updated_at DESC LIMIT $2",
          [status, limit],
        )
      : await this.pool.query<CaseRow>(
          "SELECT * FROM cases ORDER BY updated_at DESC LIMIT $1",
          [limit],
        );
    return result.rows.map(mapRow);
  }

  async updateStatus(input: UpdateCaseStatusInput): Promise<CaseRecord | null> {
    const client = await this.pool.connect();
    try {
      return await this.updateWithinTransaction(client, input);
    } finally {
      client.release();
    }
  }

  private async updateWithinTransaction(
    client: PoolClient,
    input: UpdateCaseStatusInput,
  ): Promise<CaseRecord | null> {
    const result = await client.query<CaseRow>(
      `UPDATE cases
       SET status = $2,
           assigned_to = COALESCE($3, assigned_to),
           version = version + 1,
           updated_at = NOW()
       WHERE id = $1 AND version = $4
       RETURNING *`,
      [input.id, input.status, input.assignedTo ?? null, input.expectedVersion],
    );
    const row = result.rows[0];
    return row ? mapRow(row) : null;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
