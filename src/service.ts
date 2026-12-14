import { z } from 'zod';
import { AppError, STATUSES, PRIORITIES, changeCase, eventFor, newCase, requireWrite, type Actor, type CaseEvent, type CaseRecord, type CreateInput, type UpdateInput, type Status } from './domain.js';
import type {Repository} from './repository.js';
export interface Notifications { publish(e:CaseEvent):Promise<void>; }
export interface Cache {get(id:string):Promise<CaseRecord|null>;set(record:CaseRecord):Promise<void>}
const assignment=z.string().trim().min(2).max(80).nullable().optional();
const createSchema=z.object({customerReference:z.string().trim().min(3).max(80),title:z.string().trim().min(5).max(120),description:z.string().trim().min(10).max(2000),priority:z.enum(PRIORITIES),assignedTo:assignment});
const updateSchema=z.object({id:z.string().uuid(),status:z.enum(STATUSES),expectedVersion:z.number().int().positive(),assignedTo:assignment});
export class CaseService {
 constructor(private repo:Repository,private notifications:Notifications,private cache?:Cache,private warn:(error:unknown)=>void=()=>{}){}
 async get(id:string){z.string().uuid().parse(id);try{const value=await this.cache?.get(id);if(value)return value;}catch(e){this.warn(e);}const record=await this.repo.get(id);if(!record)throw new AppError('NOT_FOUND','Case not found');await this.cacheRecord(record);return record;}
 async list(status?:Status,limit=100){return this.repo.list(status,Math.max(1,Math.min(100,limit)));}
 async history(id:string){z.string().uuid().parse(id);return this.repo.history(id);}
 async create(input:CreateInput,actor:Actor,correlationId:string){requireWrite(actor);const record=newCase(createSchema.parse(input));return this.persist(eventFor(record,actor,correlationId),0);}
 async update(input:UpdateInput,actor:Actor,correlationId:string){requireWrite(actor);const valid=updateSchema.parse(input);const current=await this.repo.get(valid.id);if(!current)throw new AppError('NOT_FOUND','Case not found');return this.persist(eventFor(changeCase(current,valid),actor,correlationId),valid.expectedVersion);}
 private async cacheRecord(r:CaseRecord){try{await this.cache?.set(r);}catch(e){this.warn(e);}}
 private async persist(event:CaseEvent,expected:number){if(!await this.repo.save(event,expected))throw new AppError('CONFLICT','Case changed. Reload and retry.');await this.cacheRecord(event.case);try{await this.notifications.publish(event);}catch(e){this.warn(e);}return event.case;}
}
