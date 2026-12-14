import 'dotenv/config';
import {z} from 'zod';
const env=z.object({PORT:z.coerce.number().int().min(1).max(65535).default(4000),HOST:z.string().default('127.0.0.1'),DATA_STORE:z.enum(['memory','postgres']).default('memory'),DEMO_MODE:z.enum(['true','false']).default('false'),DEMO_PASSWORD:z.string().optional(),JWT_SECRET:z.string().min(32),DATABASE_URL:z.string().default('postgresql://app:app@127.0.0.1:5432/cases'),REDIS_URL:z.string().optional(),KAFKA_BROKERS:z.string().optional(),KAFKA_TOPIC:z.string().default('case-events-v2')}).parse(process.env);
export const config={...env,demo:env.DEMO_MODE==='true',brokers:env.KAFKA_BROKERS?.split(',').map(x=>x.trim()).filter(Boolean)??[]};
if(config.demo&&!config.DEMO_PASSWORD)throw new Error('DEMO_PASSWORD is required in demo mode');
