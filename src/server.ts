import { randomUUID } from "node:crypto";
import http from "node:http";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { makeExecutableSchema } from "@graphql-tools/schema";
import cors from "cors";
import express from "express";
import { GraphQLError } from "graphql";
import { useServer } from "graphql-ws/lib/use/ws";
import pino from "pino";
import { WebSocketServer } from "ws";
import type { CaseService } from "./caseService.js";
import type { RequestContext } from "./domain/case.js";
import { AppError } from "./errors.js";
import type { RealtimeEventBus } from "./events/realtimeEventBus.js";
import { buildResolvers, type GraphQLContext } from "./graphql/resolvers.js";
import { typeDefs } from "./graphql/schema.js";

const parseActor = (headers: Record<string, string | string[] | undefined>) => {
  const roleHeader = String(headers["x-user-role"] ?? "VIEWER").toUpperCase();
  const role = ["VIEWER", "AGENT", "ADMIN"].includes(roleHeader)
    ? (roleHeader as RequestContext["actor"]["role"])
    : "VIEWER";
  return {
    userId: String(headers["x-user-id"] ?? "anonymous"),
    role,
  };
};

export interface ServerDependencies {
  caseService: CaseService;
  realtimeEvents: RealtimeEventBus;
  logLevel: string;
}

export const createServer = async ({
  caseService,
  realtimeEvents,
  logLevel,
}: ServerDependencies) => {
  const logger = pino({ level: logLevel });
  const schema = makeExecutableSchema({
    typeDefs,
    resolvers: buildResolvers(realtimeEvents),
  });

  const app = express();
  const httpServer = http.createServer(app);
  const wsServer = new WebSocketServer({ server: httpServer, path: "/graphql" });
  const wsCleanup = useServer(
    {
      schema,
      context: (ctx): GraphQLContext => ({
        caseService,
        correlationId: String(
          ctx.connectionParams?.correlationId ?? randomUUID(),
        ),
        actor: {
          userId: String(ctx.connectionParams?.userId ?? "subscription-client"),
          role: "VIEWER",
        },
      }),
    },
    wsServer as unknown as Parameters<typeof useServer>[1],
  );

  const apollo = new ApolloServer<GraphQLContext>({
    schema,
    formatError: (formattedError, error) => {
      const original = error instanceof GraphQLError ? error.originalError : undefined;
      if (original instanceof AppError) {
        return {
          ...formattedError,
          message: original.message,
          extensions: {
            ...formattedError.extensions,
            code: original.code,
            http: { status: original.statusCode },
          },
        };
      }
      return formattedError;
    },
    plugins: [
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await wsCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  await apollo.start();

  app.get("/health", (_req, res) => {
    res.json({
      status: "UP",
      service: "realtime-case-management-platform",
      timestamp: new Date().toISOString(),
    });
  });

  app.use((req, res, next) => {
    const startedAt = performance.now();
    const correlationId = String(req.headers["x-correlation-id"] ?? randomUUID());
    req.headers["x-correlation-id"] = correlationId;
    res.setHeader("x-correlation-id", correlationId);
    res.on("finish", () => {
      logger.info({
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Number((performance.now() - startedAt).toFixed(2)),
        correlationId,
      });
    });
    next();
  });

  app.use(
    "/graphql",
    cors<cors.CorsRequest>(),
    express.json({ limit: "1mb" }),
    expressMiddleware(apollo, {
      context: async ({ req }): Promise<GraphQLContext> => ({
        caseService,
        correlationId: String(req.headers["x-correlation-id"]),
        actor: parseActor(req.headers),
      }),
    }),
  );

  return {
    httpServer,
    async stop() {
      await apollo.stop();
      await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
};
