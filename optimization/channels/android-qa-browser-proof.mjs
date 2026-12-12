import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
const cwd=resolve(process.argv[2]??'android-perf-preview/handoff');
const variant=process.argv[3]??'patched';
const child=spawn(process.execPath,['qa/start.mjs',('--variant='+variant),'--smoke'],{cwd,stdio:['ignore','pipe','inherit']});
const exited=once(child,'exit');
let browser;
try{
 const {url,email,password}=await new Promise((ok,fail)=>{
  let seen='';const timer=setTimeout(()=>fail(Error('launcher timeout')),30000);
  child.stdout.on('data',v=>{
   seen+=v;const url=seen.match(/На компьютере: (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
   const creds=seen.match(/Тестовый аккаунт: (\S+) · (\S+)/);
   if(url&&creds){clearTimeout(timer);ok({url,email:creds[1],password:creds[2]});}
  });
  exited.then(e=>{clearTimeout(timer);fail(Error('launcher exit '+e));},fail);
 });
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:740,height:360},hasTouch:true,isMobile:true,acceptDownloads:true});
 const errors=[],offLoopback=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response', r=>{if(r.status()>=400)console.error('http',r.status(),new URL(r.url()).pathname);});
 p.on('console', m=>{if(m.type()==='error')console.error('browser',m.text());});
 p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==url)offLoopback.push(new URL(req.url()).origin);});
 await p.goto(url);
 await p.locator('[name=identifier]').fill(email);await p.locator('[data-entry=login] [name=password]').fill(password);
 await p.locator('[data-entry=login] .entry-primary').click();
 await p.locator('[data-entry=servers] label.entry-server').click({timeout:8000});
 await p.locator('[data-entry=servers] .entry-primary').click();
 await p.getByRole('button',{name:'Выбрать CH-1'}).click({timeout:15000});
 try{
  const c=p.locator('[data-menu-action=continue]'),slot=p.locator('.slot-row .primary').first();
  await c.or(slot).first().waitFor({state:'visible',timeout:8500});
  if(await c.isVisible())await c.click();
  await slot.click({timeout:8000});
 }catch(e){console.error('UI',await p.locator('#menu').innerText(),await p.locator('body').innerText(),errors);throw e;}
 await p.waitForFunction(()=>document.querySelector('#world-loading')?.hidden&&window.Auralis?.game.scene.getScene('world')?.hero,{},{timeout:20000});
 await p.locator('.dungeon-interact:visible').click({timeout:8000});
 await p.locator('.dungeon-panel:visible .dungeon-difficulties button').first().click();
 await p.waitForFunction(()=>document.querySelector('#world-loading')?.hidden&&window.Auralis?.game.scene.getScene('world')?.hero?.dungeonSession,{},{timeout:20000});
 const panel=p.locator('#auralis-perf-qa');
 await panel.locator('summary').click();await panel.getByRole('button',{name:'Запись 45 сек.'}).click();
 await p.waitForFunction(()=>document.querySelector('#auralis-perf-qa').hidden);
 await p.setViewportSize({width:742,height:360});
 await p.waitForFunction(()=>window.__AURALIS_ANDROID_QA_LAST?.valid===false);
 assert.equal(await p.evaluate(()=>window.__AURALIS_ANDROID_QA_LAST.invalidReason),'размер экрана изменился');
 await p.setViewportSize({width:740,height:360});await p.waitForTimeout(1000);
 await panel.getByRole('button',{name:'Запись 45 сек.'}).click();
 await p.waitForFunction(()=>window.__AURALIS_ANDROID_QA_LAST?.valid===true,{},{timeout:50000});
 const d=p.waitForEvent('download');await panel.getByRole('button',{name:'Скачать JSON'}).click();
 const f=await d,r=JSON.parse(await readFile(await f.path(),'utf8'));
 assert.equal(r.variant,variant);assert.equal(r.valid,true);assert.equal(r.renderer,'webgl');
 assert.equal(r.assetSet,'smoke-assets-not-for-qualification');assert.match(r.assetSha256,/^[a-f0-9]{64}$/);
 assert.ok(r.durationMs>=45000&&r.phaserPostRender.intervals>300&&r.raf.p99Ms>0);
 assert.deepEqual(errors,[]);assert.deepEqual(offLoopback,[]);
 console.log(JSON.stringify({loopback:true,dungeon:true,resizeRejected:true,exportValid:true,phaserIntervals:r.phaserPostRender.intervals}));
}finally{await browser?.close();if(child.exitCode===null){child.kill('SIGINT');await exited;}}
