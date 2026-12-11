'use strict';
// Load only on an explicitly enabled, ephemeral localhost test process.
const fs=require('node:fs'),path=require('node:path');
const {Session}=require('node:inspector');
if(process.env.AURALIS_CPU_SAMPLE==='1'&&process.env.HOST==='127.0.0.1'&&process.env.PORT==='0'){
 const dir=process.env.AURALIS_CPU_RESULT, roots=process.env.AURALIS_CPU_SOURCE;
 if(!dir||!roots||!/^\/tmp\/auralis-http-load-[a-zA-Z0-9]+$/.test(path.dirname(dir)))throw Error('Profiling path not owned by ephemeral fixture');
 let s=null,busy=false;
 const post=(method,params={})=>new Promise((resolve,reject)=>s.post(method,params,(err,data)=>err?reject(err):resolve(data)));
 function rel(url){
  if(url.startsWith('file://')){try{const p=require('node:url').fileURLToPath(url);const r=path.relative(roots,p);return r.startsWith('..')?'(outside test source)':r;}catch{return '(unknown)';}}
  return url.startsWith('node:')?'node:internal':url?'(external)':'';
 }
 process.on('SIGUSR2',async()=>{
  if(busy)return;busy=true;
  try{
   if(!s){s=new Session();s.connect();await post('Profiler.enable');await post('Profiler.setSamplingInterval',{interval:1000});await post('Profiler.start');}
   else{
    const {profile:p}=await post('Profiler.stop');
    const index=new Map(p.nodes.map(n=>[n.id,n.callFrame])),summary=new Map();let total=0,idle=0,gc=0;
    for(let i=0;i<p.samples.length;i++){
     const f=index.get(p.samples[i]);if(!f)continue;
     const duration=p.timeDeltas[i]||0,name=f.functionName||'(anonymous)',file=rel(f.url);
     total+=duration;
     if(name==='(idle)'){idle+=duration;continue;}
     if(name==='(garbage collector)')gc+=duration;
     const key=JSON.stringify([file,name,f.lineNumber+1]);
     summary.set(key,(summary.get(key)||0)+duration);
    }
    const items=[...summary].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([k,us])=>{
     const [file,name,line]=JSON.parse(k);return {file,name,line,ms:Math.round(us/1000),percentActive:+(100*us/Math.max(1,total-idle)).toFixed(2)};
    });
    fs.writeFileSync(dir,JSON.stringify({samples:p.samples.length,elapsedMs:Math.round(total/1000),idleMs:Math.round(idle/1000),gcMs:Math.round(gc/1000),items}),{mode:0o600,flag:'wx'});
    s.disconnect();s=null;
   }
  }catch(e){console.error('CPU fixture:',e.code||e.message);}
  finally{busy=false;}
 });
}
