#!/usr/bin/env bash
set -euo pipefail
image="avilog-staging-smoke:${GITHUB_SHA:-local}"
guest="avilog-stage-guest-${GITHUB_RUN_ID:-local}"
qa="avilog-stage-account-${GITHUB_RUN_ID:-local}"
trap 'docker rm -f "$guest" "$qa" >/dev/null 2>&1 || true' EXIT
docker build -t "$image" .
live=(-e PORT=3000 -e ATPL_ACCOUNTS_ENABLED=true -e ATPL_APP_ORIGIN=https://avilog.up.railway.app
 -e FIREBASE_PROJECT_ID=avilog-live-test -e FIREBASE_API_KEY=live-key-sentinel -e FIREBASE_APP_ID=live-app-sentinel
 -e AVILOG_ADMIN_ENABLED=true -e AVILOG_ADMIN_EMAILS=owner@example.test -e MET_OFFICE_PASSWORD=live-secret-sentinel)
docker run -d --name "$guest" "${live[@]}" "$image" >/dev/null
docker run -d --name "$qa" "${live[@]}" -e AVILOG_QA_ENABLE=true -e AVILOG_QA_ORIGIN=https://staging.example.test -e AVILOG_QA_FIREBASE_PROJECT_ID=avilog-qa-example -e AVILOG_QA_FIREBASE_API_KEY=qa-key -e AVILOG_QA_FIREBASE_APP_ID=qa-app "$image" >/dev/null
for name in "$guest" "$qa"; do
  ready=false
  for attempt in {1..20}; do
    if docker exec "$name" node -e 'fetch("http://127.0.0.1:3000/api/health").then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))' >/dev/null 2>&1; then ready=true; break; fi
    sleep 1
  done
  if [ "$ready" != true ]; then docker logs "$name"; exit 1; fi
done
docker exec -i "$guest" node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import fs from 'node:fs';
const uid=fs.readFileSync('/proc/1/status','utf8').match(/^Uid:\s+(.+)$/m)[1].trim().split(/\s+/).map(Number);
assert(uid.every(id=>id===1000),'Application must run as node');
const base='http://127.0.0.1:3000';
assert.deepEqual(await (await fetch(base+'/atpl/firebase-config.json')).json(),{enabled:false});
assert.equal((await fetch(base+'/__/auth/handler')).status,503);
assert.equal((await fetch(base+'/api/admin/overview')).status,503);
console.log('Guest container: inherited live auth and admin flags blocked');
JS
docker exec -i "$qa" node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
const config=await (await fetch(base+'/atpl/firebase-config.json')).json();
assert.equal(config.projectId,'avilog-qa-example');
assert.equal(config.apiKey,'qa-key');
assert.equal(config.appId,'qa-app');
assert.equal(config.appOrigin,'https://staging.example.test');
assert.equal(config.storageBucket,'avilog-qa-example.firebasestorage.app');
assert.equal(config.workspaceSyncEnabled,true);
assert.equal(config.evidenceSyncEnabled,true);
assert.equal((await fetch(base+'/api/admin/overview')).status,503);
console.log('QA container: only synthetic QA config published, admin disabled');
JS
if docker run --rm "${live[@]}" -e AVILOG_QA_ENABLE=true -e AVILOG_QA_ORIGIN=https://avilog.up.railway.app -e AVILOG_QA_FIREBASE_PROJECT_ID=avilog-qa-example -e AVILOG_QA_FIREBASE_API_KEY=qa-key -e AVILOG_QA_FIREBASE_APP_ID=qa-app "$image"; then
  echo "Invalid production origin was accepted" >&2
  exit 1
fi
echo "Staging startup rejected live origin"
