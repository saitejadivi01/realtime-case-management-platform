import pino from "pino";
import { CaseService } from "./caseService.js";
import { MemoryCaseCache } from "./cache/memoryCaseCache.js";
import { RedisCaseCache } from "./cache/redisCaseCache.js";
import { config } from "./config.js";
import {
  KafkaAuditPublisher,
  NoopAuditPublisher,
  type AuditPublisher,
} from "./events/kafkaAuditPublisher.js";
import { RealtimeEventBus } from "./events/realtimeEventBus.js";
import { InMemoryCaseRepository } from "./repository/inMemoryCaseRepository.js";
import { PostgresCaseRepository } from "./repository/postgresCaseRepository.js";
import type { CaseRepository } from "./repository/caseRepository.js";
import { createServer } from "./server.js";

const logger = pino({ level: config.logLevel });

const repository: CaseRepository =
  config.dataStore === "postgres"
    ? new PostgresCaseRepository(config.databaseUrl)
    : new InMemoryCaseRepository();

const cache = config.redisUrl
  ? new RedisCaseCache(config.redisUrl, config.cacheTtlSeconds)
  : new MemoryCaseCache(config.cacheTtlSeconds);

const realtimeEvents = new RealtimeEventBus();
const auditPublisher: AuditPublisher = config.kafkaBrokers?.length
  ? new KafkaAuditPublisher(
      config.kafkaBrokers,
      config.kafkaClientId,
      config.kafkaTopic,
    )
  : new NoopAuditPublisher();

try {
  if (cache instanceof RedisCaseCache) await cache.connect();
  await realtimeEvents.connect(config.redisUrl);
  await auditPublisher.connect();

  const caseService = new CaseService(
    repository,
    cache,
    realtimeEvents,
    auditPublisher,
  );
  const server = await createServer({
    caseService,
    realtimeEvents,
    logLevel: config.logLevel,
  });

  server.httpServer.listen(config.port, () => {
    logger.info({
      message: "API started",
      graphql: `http://localhost:${config.port}/graphql`,
      websocket: `ws://localhost:${config.port}/graphql`,
      health: `http://localhost:${config.port}/health`,
      dataStore: config.dataStore,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal, message: "Graceful shutdown started" });
    await Promise.all([
      server.stop(),
      repository.close(),
      cache.close(),
      realtimeEvents.close(),
      auditPublisher.close(),
    ]);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
} catch (error) {
  logger.fatal({ error }, "Application failed to start");
  process.exit(1);
}
