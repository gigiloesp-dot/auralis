import {openSync,closeSync,writeSync,fsyncSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';

export const stageName='.synthetic-next';
export const anchorName='synthetic-snapshot';
export const MAX_STAGE_BYTES=1024*1024;
const ms=fn=>{const time=performance.now();fn();return performance.now()-time;};

// Laboratory only. Every cooperating writer must hold the same external,
// exclusive lease over this trusted per-lane directory.
export function atomicSyntheticAnchor(dir,body,hook=()=>{}){
 if(!Buffer.isBuffer(body)||body.length>MAX_STAGE_BYTES)throw Error('invalid lab staging body');
 const stage=join(dir,stageName),anchor=join(dir,anchorName);
 let staged=false;
 try{
  // Never infer that an existing slot is safe to remove. A crashed writer's
  // fixed stage stops retries until the trusted anchor+journal are reconciled.
  const fd=openSync(stage,'wx',0o600);staged=true;
  let writeMs,syncMs;
  try{
   writeMs=ms(()=>{
    for(let i=0;i<body.length;){
     const n=writeSync(fd,body,i,body.length-i);
     if(n<=0)throw Error('short write');
     i+=n;
    }
   });
   syncMs=ms(()=>fsyncSync(fd));
  }finally{closeSync(fd);}
  hook('before-replace');
  const renameMs=ms(()=>renameSync(stage,anchor));
  staged=false;
  hook('after-replace');
  const parent=openSync(dir,'r');
  try{return {writeMs,syncMs,renameMs,dirSyncMs:ms(()=>fsyncSync(parent))};}
  finally{closeSync(parent);}
 }finally{
  // Only an ordinary unwind of our own open may remove the stage. SIGKILL
  // deliberately preserves an orphan; neither an EEXIST nor recovery probes
  // may unlink it. Never touch the journal or replace a missing anchor.
  if(staged)unlinkSync(stage);
 }
}
