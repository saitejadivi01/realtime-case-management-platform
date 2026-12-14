import pg from 'pg';
import type { CaseEvent,CaseRecord,Status } from './domain.js';
import type { Repository } from './repository.js';
export class PostgresRepository implements Repository {
 private pool:pg.Pool;
 constructor(url:string){this.pool=new pg.Pool({connectionString:url,max:10,connectionTimeoutMillis:5000});}
 async ready(){await this.pool.query('SELECT 1 FROM case_records_v2 LIMIT 1');}
 async get(id:string){const r=await this.pool.query<{record:CaseRecord}>('SELECT record FROM case_records_v2 WHERE id=$1',[id]);return r.rows[0]?.record??null;}
 async list(status?:Status,limit=100){const r=await this.pool.query<{record:CaseRecord}>('SELECT record FROM case_records_v2 WHERE ($1::text IS NULL OR status=$1) ORDER BY updated_at DESC,id LIMIT $2',[status??null,limit]);return r.rows.map(x=>x.record);}
 async save(event:CaseEvent,expectedVersion:number){const c=await this.pool.connect();const r=event.case;try{await c.query('BEGIN');const values=[r.id,r.status,r.version,r.updatedAt,JSON.stringify(r)];const result=expectedVersion===0?await c.query('INSERT INTO case_records_v2(id,status,version,updated_at,record) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING',values):await c.query('UPDATE case_records_v2 SET status=$2,version=$3,updated_at=$4,record=$5::jsonb WHERE id=$1 AND version=$6',[...values,expectedVersion]);if(result.rowCount!==1){await c.query('ROLLBACK');return false;}await c.query('INSERT INTO case_history_v2(id,case_id,version,event) VALUES($1,$2,$3,$4::jsonb)',[event.id,r.id,r.version,JSON.stringify(event)]);await c.query('COMMIT');return true;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
 async history(id:string){const r=await this.pool.query<{event:CaseEvent}>('SELECT event FROM case_history_v2 WHERE case_id=$1 ORDER BY version DESC',[id]);return r.rows.map(x=>x.event);}
 async close(){await this.pool.end();}
}
