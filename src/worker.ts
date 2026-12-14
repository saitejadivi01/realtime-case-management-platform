import {Kafka} from 'kafkajs';
import pg from 'pg';
import {z} from 'zod';
import {config} from './config.js';
if(!config.brokers.length||config.DATA_STORE!=='postgres')throw new Error('Audit worker requires Kafka and PostgreSQL');
const pool=new pg.Pool({connectionString:config.DATABASE_URL});const consumer=new Kafka({clientId:'case-receipts',brokers:config.brokers}).consumer({groupId:'case-receipts-v2'});
const event=z.object({id:z.string().uuid(),case:z.object({id:z.string().uuid(),version:z.number().int().positive()})});
await consumer.connect();await consumer.subscribe({topic:config.KAFKA_TOPIC,fromBeginning:true});await consumer.run({eachMessage:async({message})=>{if(!message.value)return;const e=event.parse(JSON.parse(message.value.toString()));await pool.query('INSERT INTO case_event_receipts_v2(event_id,case_id,version) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[e.id,e.case.id,e.case.version]);}});
let stopping=false;async function stop(){if(stopping)return;stopping=true;await consumer.disconnect();await pool.end();}process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop());
