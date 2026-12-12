import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {once} from 'node:events';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const root=resolve('..');
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(path==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>Auralis NPC QA</title>');}
  const name=resolve(root,'.'+path);if(!name.startsWith(root+sep)||!name.endsWith('.js'))throw Error('outside test modules');
  res.setHeader('Content-Type','text/javascript');res.end(await readFile(name));
 }catch{res.statusCode=404;res.end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:740,height:360}});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.addStyleTag({path:'game/css/guild-warehouse.css'});
 const metrics=await page.evaluate(async()=>{
  const {GuildWarehouse}=await import('/final-rebuild/game/js/ui/GuildWarehouse.js');
  const inventory=Array.from({length:20},(_,i)=>({id:i%2?'wolfFang':'rustySword',rarity:'common',quantity:i%2?1000:1}));
  const calls=[];
  const data={ok:true,warehouse:'guild',items:Array(40).fill(null),pages:1,unlocked:1,vaultRevision:1,gold:1000,canDeposit:true,canWithdraw:true};
  const scene={language:'ru',hero:{inventory},closePanels(){},controls:{reset(){}}};
  const wh=new GuildWarehouse(scene,async args=>{calls.push(args);return data;});
  wh.show('fixture');await wh.open('guild');
  window.qa={wh,calls};
  const grid=wh.root.querySelector('.gw-bag-grid');
  const cells=[...grid.querySelectorAll('.gw-cell')].map(e=>e.getBoundingClientRect());
  return {count:cells.length,cols:getComputedStyle(grid).gridTemplateColumns.split(' ').length,avgWidth:cells.reduce((n,r)=>n+r.width,0)/cells.length,
   overlap:cells[0].right>cells[1].left,badge:grid.querySelector('.gw-qty').textContent};
 });
 assert.equal(metrics.count,20);assert.equal(metrics.cols,4);assert.equal(metrics.overlap,false);assert.ok(metrics.avgWidth>=32);assert.equal(metrics.badge,'1000');
 const i=page.locator('.gw-gold-amount input');await i.fill('250');
 const submit=page.locator('.gw-gold button').last();assert.equal(await submit.isEnabled(),true);await submit.click();
 assert.ok(await page.evaluate(()=>qa.calls.some(c=>c.action==='withdrawGold'&&c.amount===250)));
 console.log(metrics);
}finally{await browser?.close();server.close();}
