import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {newCase,changeCase,eventFor,requireWrite,type Actor} from '../src/domain.js';
import {MemoryRepository} from '../src/repository.js';
const actor:Actor={userId:'agent',role:'AGENT'};
const input={customerReference:'CUST-1',title:'Sample investigation',description:'Synthetic case for testing.',priority:'HIGH' as const,assignedTo:'Team A'};
describe('case domain',()=>{
 it('creates an open versioned case',()=>{expect(newCase(input)).toMatchObject({status:'OPEN',version:1,assignedTo:'Team A'});});
 it('rejects stale versions and invalid transitions',()=>{const r=newCase(input);expect(()=>changeCase(r,{id:r.id,status:'INVESTIGATING',expectedVersion:2})).toThrow('Case changed');expect(()=>changeCase(r,{id:r.id,status:'RESOLVED',expectedVersion:1})).toThrow('Cannot change');});
 it('preserves omitted assignment and clears explicit null',()=>{const r=newCase(input);const next=changeCase(r,{id:r.id,status:'INVESTIGATING',expectedVersion:1});expect(next.assignedTo).toBe('Team A');expect(changeCase(next,{id:r.id,status:'RESOLVED',expectedVersion:2,assignedTo:null}).assignedTo).toBeNull();});
 it('keeps closed cases terminal',()=>{const r=newCase(input);const closed=changeCase(r,{id:r.id,status:'CLOSED',expectedVersion:1});expect(()=>changeCase(closed,{id:r.id,status:'INVESTIGATING',expectedVersion:2})).toThrow();});
 it('rejects viewer writes',()=>expect(()=>requireWrite({userId:'v',role:'VIEWER'})).toThrow('read-only'));
 it('accepts just one competing update and records history atomically',async()=>{const repo=new MemoryRepository();const r=newCase(input);await repo.save(eventFor(r,actor,randomUUID()),0);const a=changeCase(r,{id:r.id,status:'INVESTIGATING',expectedVersion:1});const b=changeCase(r,{id:r.id,status:'CLOSED',expectedVersion:1});const results=await Promise.all([repo.save(eventFor(a,actor,randomUUID()),1),repo.save(eventFor(b,actor,randomUUID()),1)]);expect(results.filter(Boolean)).toHaveLength(1);expect((await repo.history(r.id)).map(e=>e.case.version)).toEqual([2,1]);});
});
