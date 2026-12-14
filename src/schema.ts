export const typeDefs=`
 enum CaseStatus { OPEN INVESTIGATING WAITING_FOR_CUSTOMER RESOLVED CLOSED }
 enum Priority { LOW MEDIUM HIGH CRITICAL }
 type Case { id: ID!, customerReference: String!, title: String!, description: String!, status: CaseStatus!, priority: Priority!, assignedTo: String, createdAt: String!, updatedAt: String!, version: Int! }
 type CaseEvent { id: ID!, case: Case!, eventType: String!, occurredAt: String!, correlationId: ID!, actorId: String! }
 type Health { status: String!, service: String!, timestamp: String! }
 input CreateCaseInput { customerReference: String!, title: String!, description: String!, priority: Priority!, assignedTo: String }
 input UpdateCaseStatusInput { id: ID!, status: CaseStatus!, expectedVersion: Int!, assignedTo: String }
 type Query { case(id: ID!): Case!, cases(status: CaseStatus, limit: Int = 100): [Case!]!, caseHistory(id: ID!): [CaseEvent!]!, health: Health! }
 type Mutation { createCase(input: CreateCaseInput!): Case!, updateCaseStatus(input: UpdateCaseStatusInput!): Case! }
 type Subscription { caseUpdated(id: ID): CaseEvent! }
`;
