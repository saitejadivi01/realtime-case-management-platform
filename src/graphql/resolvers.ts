import type { CaseService } from "../caseService.js";
import type {
  CaseStatus,
  CreateCaseInput,
  RequestContext,
  UpdateCaseStatusInput,
} from "../domain/case.js";
import type { RealtimeEventBus } from "../events/realtimeEventBus.js";

export interface GraphQLContext extends RequestContext {
  caseService: CaseService;
}

export const buildResolvers = (realtimeEvents: RealtimeEventBus) => ({
  Query: {
    case: (_parent: unknown, args: { id: string }, context: GraphQLContext) =>
      context.caseService.getCase(args.id),
    cases: (
      _parent: unknown,
      args: { status?: CaseStatus; limit?: number },
      context: GraphQLContext,
    ) => context.caseService.listCases(args.status, args.limit ?? 25),
    health: () => ({
      status: "UP",
      service: "realtime-case-management-platform",
      timestamp: new Date().toISOString(),
    }),
  },
  Mutation: {
    createCase: (
      _parent: unknown,
      args: { input: CreateCaseInput },
      context: GraphQLContext,
    ) => context.caseService.createCase(args.input, context),
    updateCaseStatus: (
      _parent: unknown,
      args: { input: UpdateCaseStatusInput },
      context: GraphQLContext,
    ) => context.caseService.updateCaseStatus(args.input, context),
  },
  Subscription: {
    caseUpdated: {
      subscribe: async function* (_parent: unknown, args: { id?: string }) {
        for await (const payload of realtimeEvents.subscribe()) {
          if (!args.id || payload.caseUpdated.case.id === args.id) {
            yield payload;
          }
        }
      },
    },
  },
});
