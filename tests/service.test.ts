import {describe,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {CaseService} from '../src/service.js';
import {MemoryRepository} from '../src/repository.js';
import {Auth} from '../src/auth.js';
import {EventBus} from '../src/events.js';
import type {Actor,CaseEvent} from '../src/domain.js';
const actor:Actor={userId:'test-agent',role:'AGENT'};
const input={customerReference:'CUST-200',title:'Payment inquiry',description:'A synthetic payment inquiry.',priority:'HIGH' as const};
describe('service',()=>{
 it('preserves committed state and history when notifications fail',async()=>{const repo=new MemoryRepository();const warn=vi.fn();const service=new CaseService(repo,{publish:async()=>{throw new Error('broker unavailable');}},undefined,warn);const r=await service.create(input,actor,randomUUID());expect(await service.get(r.id)).toEqual(r);expect(await service.history(r.id)).toHaveLength(1);expect(warn).toHaveBeenCalled();});
 it('rejects invalid inputs and viewer writes',async()=>{const service=new CaseService(new MemoryRepository(),{publish:async()=>{}});await expect(service.create({...input,title:'x'},actor,randomUUID())).rejects.toThrow();await expect(service.create(input,{userId:'viewer',role:'VIEWER'},randomUUID())).rejects.toThrow('read-only');});
 it('delivers local subscriptions and cleans them up',async()=>{const bus=new EventBus(()=>{});const iter=bus.subscribe();const service=new CaseService(new MemoryRepository(),bus);const pending=iter.next();const r=await service.create(input,actor,randomUUID());const got=await pending;expect(got.value.caseUpdated.case.id).toBe(r.id);await iter.return?.();expect((await iter.next()).done).toBe(true);await bus.close();});
 it('verifies signed roles and rejects tampered credentials',async()=>{const auth=new Auth('test-secret-longer-than-thirty-two-characters');const token=await auth.issue('VIEWER');expect(await auth.verify(`Bearer ${token}`)).toMatchObject({role:'VIEWER'});await expect(auth.verify('Bearer invalid')).rejects.toThrow();await expect(new Auth('different-secret-longer-than-thirty-two').verify(`Bearer ${token}`)).rejects.toThrow();});
});
