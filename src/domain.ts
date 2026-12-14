import { randomUUID } from 'node:crypto';
export const STATUSES = ['OPEN','INVESTIGATING','WAITING_FOR_CUSTOMER','RESOLVED','CLOSED'] as const;
export const PRIORITIES = ['LOW','MEDIUM','HIGH','CRITICAL'] as const;
export const ROLES = ['VIEWER','AGENT','ADMIN'] as const;
export type Status = typeof STATUSES[number];
export type Priority = typeof PRIORITIES[number];
export type Role = typeof ROLES[number];
export type Actor = {userId:string; role:Role};
export type CaseRecord = {id:string; customerReference:string; title:string; description:string; priority:Priority; status:Status; assignedTo:string|null; createdAt:string; updatedAt:string; version:number};
export type CreateInput = Pick<CaseRecord,'customerReference'|'title'|'description'|'priority'> & {assignedTo?:string|null};
export type UpdateInput = {id:string; status:Status; expectedVersion:number; assignedTo?:string|null};
export type CaseEvent = {id:string; case:CaseRecord; eventType:'CASE_CREATED'|'CASE_STATUS_UPDATED'; occurredAt:string; correlationId:string; actorId:string};
export class AppError extends Error { constructor(public readonly code:string, message:string){super(message);this.name='AppError';} }
const transitions: Record<Status,readonly Status[]> = {OPEN:['OPEN','INVESTIGATING','CLOSED'],INVESTIGATING:['INVESTIGATING','WAITING_FOR_CUSTOMER','RESOLVED','CLOSED'],WAITING_FOR_CUSTOMER:['WAITING_FOR_CUSTOMER','INVESTIGATING','RESOLVED','CLOSED'],RESOLVED:['RESOLVED','INVESTIGATING','CLOSED'],CLOSED:[]};
export function newCase(input:CreateInput):CaseRecord {const now=new Date().toISOString();return {...input,assignedTo:input.assignedTo??null,id:randomUUID(),status:'OPEN',createdAt:now,updatedAt:now,version:1};}
export function changeCase(current:CaseRecord,input:UpdateInput):CaseRecord {
 if(current.version!==input.expectedVersion)throw new AppError('CONFLICT','Case changed. Reload and retry.');
 if(!transitions[current.status].includes(input.status))throw new AppError('BAD_USER_INPUT',`Cannot change ${current.status} to ${input.status}`);
 return {...current,status:input.status,assignedTo:input.assignedTo===undefined?current.assignedTo:input.assignedTo,version:current.version+1,updatedAt:new Date().toISOString()};
}
export function eventFor(record:CaseRecord,actor:Actor,correlationId:string):CaseEvent {return {id:randomUUID(),case:record,eventType:record.version===1?'CASE_CREATED':'CASE_STATUS_UPDATED',occurredAt:record.updatedAt,correlationId,actorId:actor.userId};}
export function requireWrite(actor:Actor){if(actor.role==='VIEWER')throw new AppError('FORBIDDEN','Viewer accounts are read-only.');}
