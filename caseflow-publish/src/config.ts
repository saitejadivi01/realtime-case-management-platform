import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.string().default("info"),
  DATA_STORE: z.enum(["memory", "postgres"]).default("memory"),
  DATABASE_URL: z.string().default("postgresql://app:app@localhost:5432/cases"),
  REDIS_URL: z.string().optional(),
  KAFKA_BROKERS: z.string().optional(),
  KAFKA_CLIENT_ID: z.string().default("realtime-case-platform"),
  KAFKA_TOPIC: z.string().default("case-events"),
  CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
});

const parsed = schema.parse(process.env);

export const config = {
  port: parsed.PORT,
  logLevel: parsed.LOG_LEVEL,
  dataStore: parsed.DATA_STORE,
  databaseUrl: parsed.DATABASE_URL,
  redisUrl: parsed.REDIS_URL,
  kafkaBrokers: parsed.KAFKA_BROKERS
    ?.split(",")
    .map((broker) => broker.trim())
    .filter(Boolean),
  kafkaClientId: parsed.KAFKA_CLIENT_ID,
  kafkaTopic: parsed.KAFKA_TOPIC,
  cacheTtlSeconds: parsed.CACHE_TTL_SECONDS,
} as const;
