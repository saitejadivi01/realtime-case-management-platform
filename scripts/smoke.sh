#!/usr/bin/env bash
set -euo pipefail
export PORT=4100 HOST=127.0.0.1 DATA_STORE=memory DEMO_MODE=true DEMO_PASSWORD=smoke-only JWT_SECRET=smoke-test-secret-longer-than-thirty-two-characters
unset REDIS_URL KAFKA_BROKERS
node dist/server/index.js > /tmp/caseflow-smoke.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in $(seq 1 30); do if curl -fsS http://127.0.0.1:4100/health >/dev/null 2>&1; then break; fi; sleep 1; done
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4100';
assert.equal((await fetch(base+'/health')).status,200);
const login=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'AGENT',password:'smoke-only'})});assert.equal(login.status,200);const {token}=await login.json();
const r=await fetch(base+'/graphql',{method:'POST',headers:{'Content-Type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({query:'{cases{ id title version }}'})});const data=await r.json();assert.equal(data.errors,undefined);assert(data.data.cases.length>0);
const unauthorized=await fetch(base+'/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'{cases{id}}'})});assert.equal(unauthorized.status,401);
console.log('HTTP authentication and case listing smoke checks passed');
JS
