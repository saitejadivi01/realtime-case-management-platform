import type { CaseEvent, CaseRecord, Status } from './domain.js';
export interface Repository {
  get(id:string):Promise<CaseRecord|null>;
  list(status?:Status,limit?:number):Promise<CaseRecord[]>;
  save(event:CaseEvent,expectedVersion:number):Promise<boolean>;
  history(id:string):Promise<CaseEvent[]>;
  close():Promise<void>;
}
export class MemoryRepository implements Repository {
 private records=new Map<string,CaseRecord>(); private events:CaseEvent[]=[];
 async get(id:string){return structuredClone(this.records.get(id)??null);}
 async list(status?:Status,limit=100){return [...this.records.values()].filter(x=>!status||x.status===status).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id)).slice(0,limit).map(x=>structuredClone(x));}
 async save(event:CaseEvent,expectedVersion:number){const record=event.case; if((this.records.get(record.id)?.version??0)!==expectedVersion)return false;this.records.set(record.id,structuredClone(record));this.events.push(structuredClone(event));return true;}
 async history(id:string){return this.events.filter(x=>x.case.id===id).sort((a,b)=>b.case.version-a.case.version).map(x=>structuredClone(x));}
 async close(){}
}
