import "dotenv/config";
import { Kafka } from "kafkajs";
import { Pool } from "pg";
import pino from "pino";
import { config } from "../config.js";
import type { CaseUpdateEvent } from "../domain/case.js";

const logger = pino({ level: config.logLevel });

if (!config.kafkaBrokers?.length) {
  throw new Error("KAFKA_BROKERS is required to run the audit worker");
}

const kafka = new Kafka({
  clientId: `${config.kafkaClientId}-audit-worker`,
  brokers: config.kafkaBrokers,
});
const consumer = kafka.consumer({ groupId: "case-audit-writers" });
const pool = new Pool({ connectionString: config.databaseUrl });

await consumer.connect();
await consumer.subscribe({ topic: config.kafkaTopic, fromBeginning: true });

await consumer.run({
  eachMessage: async ({ message }) => {
    if (!message.value) return;
    const event = JSON.parse(message.value.toString()) as CaseUpdateEvent;
    await pool.query(
      `INSERT INTO case_audit_events
       (case_id, event_type, correlation_id, payload, occurred_at)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       ON CONFLICT (case_id, event_type, correlation_id) DO NOTHING`,
      [
        event.case.id,
        event.eventType,
        event.correlationId,
        JSON.stringify(event),
        event.occurredAt,
      ],
    );
    logger.info(
      { caseId: event.case.id, eventType: event.eventType },
      "Audit event persisted",
    );
  },
});

const shutdown = async () => {
  await Promise.all([consumer.disconnect(), pool.end()]);
  process.exit(0);
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
