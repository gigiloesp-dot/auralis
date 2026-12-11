import {mkdir,open,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';import assert from 'node:assert/strict';
import {writer,init,recover} from './writer.mjs';
export const SEG_TICKS=20,MAX_SEGMENTS=3;
const segment=(dir,i)=>join(dir,'segment-'+i);
const path=dir=>join(dir,'manifest.json');
const same=(a,b)=>a.owner===b.owner&&a.tick===b.tick&&a.key===b.key&&a.action===b.action;
function base(m){return {tick:m.tick,n:m.n,chain:m.chain};}
async function syncDir(dir){const fd=await open(dir,'r');try{await fd.sync();}finally{await fd.close();}}
async function persist(dir,m,fault=async()=>{}){
 const tmp=join(dir,'manifest.next');await rm(tmp,{force:true});
 await writeFile(tmp,JSON.stringify(m),{flag:'wx',flush:true,mode:0o600});
 await fault('manifest-temp',m.active.id);
 await rename(tmp,path(dir));await syncDir(dir);
 await fault('manifest-durable',m.active.id);
}
export async function initialize(dir){
 await mkdir(segment(dir,0));await init(segment(dir,0));await syncDir(dir);
 await persist(dir,{version:1,sealed:[],active:{id:0,tick:0,n:0,chain:''}});
}
export async function scan(dir){
 const m=JSON.parse(await readFile(path(dir),'utf8'));
 if(m.version!==1||!Array.isArray(m.sealed)||m.sealed.length>=MAX_SEGMENTS||m.active?.id!==m.sealed.length)throw Error('invalid rotation manifest');
 const rows=[],raw=[];let prior={tick:0,n:0,chain:''};
 for(const [index,s] of [...m.sealed,m.active].entries()){
  if(s.id!==index)throw Error('invalid segment id');
  assert.deepEqual(base(s),prior,'segment predecessor mismatch');
  const current=await recover(segment(dir,s.id),{base:prior});
  if(current.rows.length>SEG_TICKS*2||current.groups.length>SEG_TICKS)throw Error('segmented journal bound exceeded');
  rows.push(...current.rows);raw.push(current);
  const end={tick:prior.tick+SEG_TICKS,n:prior.n+current.groups.length,chain:current.chain};
  if(index<m.sealed.length){
   if(current.rows.length!==SEG_TICKS*2||current.groups.length!==SEG_TICKS||s.end!==end.chain||s.groups!==SEG_TICKS||s.bytes!==current.bytes)
    throw Error('sealed segment diverged');
   prior=end;
  }
 }
 return {m,rows,raw,chain:raw.at(-1).chain};
}
export async function openRotation(dir,{fault=async()=>{}}={}){
 let state=await scan(dir),w=await writer(segment(dir,state.m.active.id),{base:base(state.m.active)});
 let switching=false,dead=false;
 const all=new Map(state.rows.map(r=>[r.owner+'\0'+r.key,r]));
 function submit(r){
  if(dead||switching)return Promise.reject(Error('rotation backpressure'));
  const k=r.owner+'\0'+r.key,old=all.get(k);
  if(old){if(!same(old,r))return Promise.reject(Error('conflicting archived duplicate'));return Promise.resolve({row:old,duplicate:true});}
  const head=state.m.active;
  if(r.tick>head.tick+SEG_TICKS)return Promise.reject(Error('rotate before append'));
  return w.submit(r).then(v=>{all.set(k,v.row);return v;});
 }
 return {submit, get rows(){return [...all.values()];},
  async rotate(){
   if(dead||switching)throw Error('rotation busy');
   if(w.state.rows.length!==SEG_TICKS*2||w.state.groups.length!==SEG_TICKS||state.m.active.id+1>=MAX_SEGMENTS)throw Error('invalid rotation boundary');
   switching=true;const old=state.m.active;
   try{
    await w.close();
    const successor={id:old.id+1,tick:old.tick+SEG_TICKS,n:old.n+w.state.groups.length,chain:w.state.chain};
    await fault('old-closed',successor.id);
    const nextDir=segment(dir,successor.id);
    try{await mkdir(nextDir);await init(nextDir);}catch(e){
     if(e.code!=='EEXIST')throw e;
     let orphan;
     try{orphan=await recover(nextDir,{base:base(successor)});}catch(err){
      if(err.code!=='ENOENT')throw err;
      await init(nextDir);orphan=await recover(nextDir,{base:base(successor)});
     }
     if(orphan.rows.length||orphan.bytes)throw Error('unowned successor not empty');
    }
    await syncDir(dir);
    const m={version:1,sealed:[...state.m.sealed,{...old,end:w.state.chain,groups:w.state.groups.length,bytes:w.state.bytes}],active:successor};
    await persist(dir,m,fault);state=await scan(dir);w=await writer(nextDir,{base:base(successor)});
   }catch(e){dead=true;throw e;}finally{switching=false;}
  },
  async close(){if(!dead)await w.close();}
 };
}
