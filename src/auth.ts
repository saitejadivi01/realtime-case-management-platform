import { timingSafeEqual } from 'node:crypto';
import { SignJWT,jwtVerify } from 'jose';
import { z } from 'zod';
import { AppError,ROLES,type Actor,type Role } from './domain.js';
export function passwordMatches(input:string,expected:string){const a=Buffer.from(input),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);}
export class Auth {
 private key:Uint8Array;
 constructor(secret:string){this.key=new TextEncoder().encode(secret);}
 async issue(role:Role){return new SignJWT({role}).setProtectedHeader({alg:'HS256',typ:'JWT'}).setIssuer('case-platform').setAudience('case-api').setSubject(`demo-${role.toLowerCase()}`).setIssuedAt().setExpirationTime('1h').sign(this.key);}
 async verify(header:unknown):Promise<Actor>{if(typeof header!=='string'||!header.startsWith('Bearer '))throw new AppError('UNAUTHENTICATED','Sign in to continue.');try{const {payload}=await jwtVerify(header.slice(7),this.key,{algorithms:['HS256'],issuer:'case-platform',audience:'case-api',requiredClaims:['sub','exp']});return {userId:z.string().min(1).parse(payload.sub),role:z.enum(ROLES).parse(payload.role)};}catch{throw new AppError('UNAUTHENTICATED','Session expired or invalid. Sign in again.');}}
}
