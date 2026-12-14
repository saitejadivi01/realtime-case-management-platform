import {EventEmitter} from 'node:events';
import {randomUUID} from 'node:crypto';
import {Redis} from 'ioredis';
import {Kafka,type Producer} from 'kafkajs';
import type {CaseEvent,CaseRecord} from './domain.js';
import type {Cache,Notifications} from './service.js';
const channel='case-updates-v2';
export class RedisCache implements Cache {
 constructor(private redis:Redis){}
 async get(id:string){const result=await this.redis.get(`case:v2:${id}`);return result?JSON.parse(result) as CaseRecord:null;}
 async set(r:CaseRecord){await this.redis.eval(`local old=redis.call('GET',KEYS[1]); if not old or tonumber(cjson.decode(old).version)<=tonumber(ARGV[1]) then redis.call('SET',KEYS[1],ARGV[2],'EX',30) end; return 1`,1,`case:v2:${r.id}`,r.version,JSON.stringify(r));}
}
export class EventBus implements Notifications {
 private emitter=new EventEmitter();private id=randomUUID();private pub?:Redis;private sub?:Redis;private producer?:Producer;
 constructor(private warn:(error:unknown)=>void){this.emitter.setMaxListeners(0);}
 async connect(redisUrl:string|undefined,brokers:string[],privateTopic:string){this.topic=privateTopic;if(redisUrl){this.pub=new Redis(redisUrl,{lazyConnect:true,maxRetriesPerRequest:1,enableOfflineQueue:false});this.sub=new Redis(redisUrl,{lazyConnect:true});for(const r of [this.pub,this.sub])r.on('error',this.warn);await Promise.all([this.pub.connect(),this.sub.connect()]);await this.sub.subscribe(channel);this.sub.on('message',(_,raw)=>{try{const p=JSON.parse(raw) as {source:string;event:CaseEvent};if(p.source!==this.id&&p.event?.id)this.emitter.emit('event',p.event);}catch(e){this.warn(e);}});}if(brokers.length){this.producer=new Kafka({clientId:'case-api',brokers}).producer();await this.producer.connect();}}
 private topic='case-events-v2';
 async publish(e:CaseEvent){this.emitter.emit('event',e);const results=await Promise.allSettled([this.pub?.publish(channel,JSON.stringify({source:this.id,event:e})),this.producer?.send({topic:this.topic,messages:[{key:e.case.id,value:JSON.stringify(e),headers:{correlationId:e.correlationId}}]})]);for(const r of results)if(r.status==='rejected')this.warn(r.reason);}
 subscribe(id?:string):AsyncIterableIterator<{caseUpdated:CaseEvent}>{
  type Item={caseUpdated:CaseEvent};const queue:Item[]=[];let waiter:((r:IteratorResult<Item>)=>void)|undefined;let closed=false;
  const listener=(event:CaseEvent)=>{if(closed||(id&&event.case.id!==id))return;const item={caseUpdated:event};if(waiter){const resolve=waiter;waiter=undefined;resolve({value:item,done:false});}else if(queue.length<100)queue.push(item);else finish();};
  const finish=()=>{closed=true;queue.length=0;this.emitter.off('event',listener);this.emitter.off('shutdown',finish);waiter?.({value:undefined,done:true});waiter=undefined;};
  this.emitter.on('event',listener);this.emitter.on('shutdown',finish);
  return {[Symbol.asyncIterator](){return this;},next(){if(closed)return Promise.resolve({value:undefined,done:true});const item=queue.shift();if(item)return Promise.resolve({value:item,done:false});return new Promise(resolve=>{waiter=resolve;});},return(){finish();return Promise.resolve({value:undefined,done:true});}};
 }
 async close(){this.emitter.emit('shutdown');await Promise.allSettled([this.pub?.quit(),this.sub?.quit(),this.producer?.disconnect()]);}
}
