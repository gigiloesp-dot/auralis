import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
const [browser,origin]=process.argv.slice(2);
const live=process.env.AURALIS_TEST_BROWSER_ENTRY==='1', auth=live?JSON.parse(process.env.AURALIS_TEST_BROWSER_ACCOUNT):null;
assert.match(origin,/^http:\/\/127\.0\.0\.1:[0-9]{2,5}$/);
const profile=mkdtempSync('/tmp/auralis-overlay-chrome-');
const chrome=spawn(resolve(browser),['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-proxy-server','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,origin+(live?'/entry-readiness-fixture.html':'/entry-overlay-check.html')],{env:{...process.env,XDG_CONFIG_HOME:profile,XDG_CACHE_HOME:profile},stdio:'ignore'});
let handle;
try{
 let p,tab;
 for(let i=0;i<80;i++){try{p=Number(readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);}catch{}if(p)break;await wait(100);}
 assert.ok(p>1024);
 for(let i=0;i<80;i++){
  const r=await fetch('http://127.0.0.1:'+p+'/json/list');
  tab=(await r.json()).find(t=>t.type==='page'&&t.url.startsWith(origin));if(tab)break;
  await wait(100);
 }
 assert.ok(tab);
 handle=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{handle.once?handle.once('open',ok):(handle.addEventListener('open',ok,{once:true}),handle.addEventListener('error',fail,{once:true}));});
 const calls=new Map();let seq=0;
 handle.addEventListener('message',e=>{const r=JSON.parse(e.data);if(calls.has(r.id)){const resolve=calls.get(r.id);calls.delete(r.id);resolve(r.result);}});
 const run=expression=>new Promise(resolve=>{calls.set(++seq,resolve);handle.send(JSON.stringify({id:seq,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));});
 let result;
 if(live){
  for(let i=0;i<60;i++){if((await run("typeof window.startEntryFixture"))?.result?.value==='function')break;await wait(100);}
  await run("window.startEntryFixture("+JSON.stringify(auth)+"); 1");
  for(let i=0;i<160;i++){
   result=(await run("window.entryFixtureResult"))?.result?.value;
   if(result)break;await wait(100);
  }
  assert.ok(result?.activation,JSON.stringify(result));
  assert.ok(result.wasInputBlocked&&result.percentOnlyWhileBlocked&&result.previewFrames>=6);
  console.log(JSON.stringify({loopbackBrowser:true,fixtureAssetDecoded:true,percentOnly:true,inputDisabledToConfirmation:true,readonlyAndActiveFrames:result.previewFrames}));
 }else {
 for(let i=0;i<50;i++){
  result=(await run("({mark:document.body?.dataset.check,text:document.querySelector('#fixture')?.innerText.trim(),label:document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')})"))?.result?.value;
  if(result?.mark==='passed')break;
  await wait(100);
 }
 assert.deepEqual(result,{mark:'passed',text:'99%',label:'99'});
 console.log(JSON.stringify({browserDOM:true,barAndPercentOnly:true,never100WithoutConfirmation:true}));
 }
}finally{
 handle?.close();
 chrome.kill();
 await Promise.race([new Promise(ok=>chrome.once('exit',ok)),wait(1000)]);
 if(chrome.exitCode===null)chrome.kill('SIGKILL');
 try{rmSync(profile,{recursive:true,force:true});}catch{}
}
