'use strict';
// Synthetic fixture only, never a deployment relay. No public bind, no
// target selection over HTTP, no identity trust or authentication changes.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {join,basename}=require('node:path');
const root=fs.realpathSync(process.cwd());
const port=Number(process.argv[2]),n=Number(process.argv[3]);
assert.equal(process.env.AURALIS_HTTP_RELAY_TEST,'1');
assert.match(root,/^\/tmp\/auralis-http-load-[A-Za-z0-9]+$/);
assert.equal(basename(root).startsWith('auralis-http-load-'),true);
assert.equal(process.argv.length,4);
assert.ok(Number.isInteger(port)&&port>1024&&port<65536);
assert.ok(Number.isInteger(n)&&n>=2&&n<=100);
const pool=new http.Agent({keepAlive:true,maxSockets:128,maxFreeSockets:128});
const downstream=new Set(['host','accept','content-type','content-length','cookie','origin']);
const hop=new Set(['connection','keep-alive','transfer-encoding','te','upgrade','proxy-authenticate','proxy-authorization','proxy-connection','trailer']);
const server=http.createServer((req,res)=>{
 const arrived=Date.now();
 if(!req.url?.startsWith('/api/')||req.url.startsWith('//')||!['GET','POST','PUT','DELETE','HEAD'].includes(req.method)||
  !/^127\.0\.0\.1:[0-9]+$/.test(req.headers.host??'')){res.writeHead(400).end();return;}
 const headers=Object.fromEntries(Object.entries(req.headers).filter(([k])=>downstream.has(k)));
 const q=http.request({hostname:'127.0.0.1',port,path:req.url,method:req.method,headers,agent:pool},up=>{
  const copy=Object.fromEntries(Object.entries(up.headers).filter(([k])=>!hop.has(k)));
  copy['x-auralis-relay-arrive-ms']=arrived;
  copy['x-auralis-relay-backend-reused']=q.reusedSocket?'1':'0';
  res.writeHead(up.statusCode,copy);
  up.on('error',()=>res.destroy());up.pipe(res);
 });
 q.setTimeout(5000,()=>q.destroy(Error('fixture upstream timeout')));
 q.on('error',()=>{if(res.headersSent)res.destroy();else res.writeHead(502).end();});
 req.on('aborted',()=>q.destroy());res.on('close',()=>{if(!res.writableEnded)q.destroy();});
 req.pipe(q);
});
function warm(){
 return new Promise((resolve,reject)=>{
  const q=http.get({hostname:'127.0.0.1',port,path:'/api/session',agent:pool},r=>{
   r.resume();r.on('error',reject);r.on('end',()=>r.statusCode===401?resolve():reject(Error('Expected anonymous health response')));
  });
  q.setTimeout(5000,()=>q.destroy(Error('fixture prepare timeout')));q.on('error',reject);
 });
}
let prepared=false;
setInterval(async()=>{
 if(prepared||!fs.existsSync(join(root,'lab-relay-prepare')))return;
 prepared=true;
 try{
  await Promise.all(Array.from({length:n},warm));
  await new Promise(resolve=>setImmediate(resolve));
  const free=Object.values(pool.freeSockets).reduce((s,a)=>s+a.length,0);
  assert.ok(free>=n);
  fs.writeFileSync(join(root,'lab-relay-ready'),JSON.stringify({free,requested:n}),{flag:'wx',mode:0o600});
 }catch{fs.writeFileSync(join(root,'lab-relay-failed'),'Preparation failed\n',{flag:'wx',mode:0o600});}
},20).unref();
server.listen(0,'127.0.0.1',()=>console.log('LAB_RELAY_LISTEN '+server.address().port));
