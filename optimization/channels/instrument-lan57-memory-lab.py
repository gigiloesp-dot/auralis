#!/usr/bin/env python3
"""LAB ONLY. Mutates a disposable sanitized replay, never a production copy."""
from pathlib import Path
import sys
if sys.argv[1:] != ["--confirm-disposable-synthetic-replay"]:
    raise SystemExit("Pass --confirm-disposable-synthetic-replay inside a disposable synthetic replay")
if not Path("LAN57-SOURCE-MANIFEST.json").is_file() or not Path("server/channel-lab.test.mjs").is_file():
    raise SystemExit("The exact source manifest and the isolated channel fixture are required")
def edit(path, old, new):
 p=Path(path)
 text=p.read_bytes()
 old,new=old.encode(),new.encode()
 assert text.count(old)==1,(path,old)
 p.write_bytes(text.replace(old,new))
f='server/channel-lab.test.mjs'
edit(f,"spawn(process.execPath,[fileURLToPath(new URL('./start.mjs',import.meta.url))]","spawn(process.execPath,['--expose-gc',fileURLToPath(new URL('./start.mjs',import.meta.url))]")
p=Path(f)
p.write_bytes(p.read_bytes()+"\ntest('bounded channel memory lifecycle with synthetic authenticated cohorts',{timeout:140000},async t=>{\n const fixtureState={},where={region:'forest',...capitalTown('forest').spawn,level:15};\n const ids=Array.from({length:12},(_,i)=>'CyclePlayer'+String(i).padStart(2,'0'));\n const url=await boot(t,12,[null,...ids.map(()=>where)],{fixtureState,actors:['MemoryOperator',...ids],portableLedger:true,preparedHomes:true,adminHost:'channels-fixture.ts.net'});\n const headers=name=>({'x-forwarded-host':'channels-fixture.ts.net','x-forwarded-proto':'https','tailscale-user-login':name+'@example.com'});\n const admin=await authenticate(url,'MemoryOperator',where,headers('MemoryOperator')),secret=randomBytes(20);\n await writeFile(join(fixtureState.data,'.admin-mfa-v1.json'),JSON.stringify({secret:secret.toString('hex'),last:-1,codes:[]}),{mode:0o600});\n assert.equal((await admin.api('admin/mode',{active:true,mfaCode:hotp(secret,Math.floor(Date.now()/30000))})).active,true);\n async function sample(kind){\n  const r=await admin.api('admin/channels');\n  assert.equal(r.status,200);\n  const workers=r.channels.slice(0,3).map(x=>x.simulation);\n  assert.ok(workers.every(w=>w?.labHeap));\n  const packet={kind,online:r.online,coordinator:r.coordinator,workers:workers.map(w=>({active:w.active,bound:w.labBound,receipts:w.labReceipts,arrivals:w.labArrivals,heap:w.labHeap}))};\n  t.diagnostic(JSON.stringify(packet));\n  return packet;\n }\n const drained=async kind=>{\n  const out=await sample(kind);\n  assert.equal(out.online,0);\n  assert.deepEqual(out.workers.map(w=>[w.active,w.bound,w.receipts,w.arrivals]),Array(3).fill([0,0,0,0]));\n };\n await drained('cold-idle');\n for(let wave=0;wave<4;wave++){\n  const clients=[];\n  for(let i=0;i<ids.length;i+=4)clients.push(...await Promise.all(ids.slice(i,i+4).map(n=>authenticate(url,n,where,headers(n)))));\n  for(let i=0;i<clients.length;i+=4)await Promise.all(clients.slice(i,i+4).map(async (c,j)=>{\n   assert.ok((await c.choose('CH-'+((i+j+wave)%3+1))).ok);\n   assert.ok((await c.presence()).self);\n  }));\n  const withActors=await sample('active-'+wave);\n  assert.deepEqual(withActors.workers.map(w=>[w.active,w.bound]),[[4,4],[4,4],[4,4]]);\n  if(wave===3){\n   // Simulate tabs disappearing. 60s expiry plus one bounded reap pass per channel.\n   await delay(70000);\n   await drained('after-silent-timeout');\n  }else{\n   const goodbye=await Promise.all(clients.map(c=>c.api('logout',{})));\n   assert.ok(goodbye.every(x=>x.ok),JSON.stringify(goodbye));\n   await drained('after-logout-'+wave);\n  }\n }\n});\n".encode())
edit('server/channelBridge/bridge/coordinator.mjs','execArgv:channelMemoryArgs(memoryPreset)','execArgv:[...channelMemoryArgs(memoryPreset),\'--expose-gc\']')
edit('server/channelBridge/bridge/world-child.mjs',"case 'stat':return {ok:true,active:","case 'stat':{global.gc();return {labHeap:process.memoryUsage(),ok:true,active:")
edit('server/channelBridge/bridge/world-child.mjs','maxTickGapMs:clockDiagnostic.maxGap};','maxTickGapMs:clockDiagnostic.maxGap};}')
edit('server/start.mjs',' const stats=processBridge?new Map',' global.gc();\r\n const stats=processBridge?new Map')
edit('server/start.mjs','{coordinator:{rss:process.memoryUsage.rss(),cpuUs:','{coordinator:{labHeap:process.memoryUsage(),rss:process.memoryUsage.rss(),cpuUs:')
edit('server/start.mjs','{active:w.active,rss:w.rss,cpuUs:','{active:w.active,labHeap:w.labHeap,labBound:w.bound,labReceipts:w.receipts,labArrivals:w.arrivals,rss:w.rss,cpuUs:')
