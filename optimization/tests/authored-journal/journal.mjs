import {createHash} from 'node:crypto';
import {openSync,readFileSync,writeSync,fsyncSync,closeSync, ftruncateSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
export const LIMITS=Object.freeze({records:60,bytes:16384,perRecord:384});
const fields=new Set(['basic-assassin','basic-archer','quick','venom','venom-retry']);
export const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function shape(row){
 if(!row||!Number.isSafeInteger(row.seq)||row.seq<1||row.seq>LIMITS.records||typeof row.key!=='string'||
    !/^[a-zA-Z0-9:-]{3,48}$/.test(row.key)||!Array.isArray(row.marks)||row.marks.length>1||
    row.marks.some(m=>!fields.has(m))||Object.keys(row).length!==3)throw Error('invalid client command');
 return {seq:row.seq,key:row.key,marks:[...row.marks]};
}
export function init(dir){
 const file=join(dir,'inputs.log');
 for(const [path,flags] of [[file,'wx'],[dir,'r']]){
  const fd=openSync(path,flags,0o600);try{fsyncSync(fd);}finally{closeSync(fd);}
 }
}
export function journal(dir,{repair=false}={}){
 const file=join(dir,'inputs.log'),buffer=readFileSync(file);
 if(buffer.length>LIMITS.bytes)throw Error('journal byte budget exceeded');
 const last=buffer.lastIndexOf(10)+1;
 const torn=last!==buffer.length;
 if(torn&&!repair)throw Error('incomplete unacknowledged tail');
 const rows=[],index=new Map();let chain='';
 for(const line of buffer.subarray(0,last).toString('utf8').trimEnd().split('\n').filter(Boolean)){
  if(Buffer.byteLength(line)+1>LIMITS.perRecord)throw Error('oversize journal frame');
  const item=JSON.parse(line),row=shape(item.row);
  if(row.seq!==rows.length+1||index.has(row.key)||rows.length>=LIMITS.records)throw Error('noncontiguous or duplicate durable journal');
  chain=digest([chain,row]);assert.equal(item.chain,chain,'input chain mismatch');rows.push(row);index.set(row.key,row);
 }
 if(torn){
  const fd=openSync(file,'r+');try{ftruncateSync(fd,last);fsyncSync(fd);}finally{closeSync(fd);}
 }
 let bytes=last;
 return {rows,index,chain,get(seq){return rows[seq-1];},append(request,cursor){
  const row=shape(request),old=index.get(row.key);
  if(old){if(digest(old)!==digest(row))throw Error('conflicting duplicate key');return {duplicate:true,row:old};}
  if(row.seq!==cursor+1||row.seq!==rows.length+1)throw Error('stale or future sequence');
  const next=digest([chain,row]),frame=Buffer.from(JSON.stringify({row,chain:next})+'\n');
  if(bytes+frame.length>LIMITS.bytes||frame.length>LIMITS.perRecord)throw Error('journal write budget exceeded');
  const fd=openSync(file,'a');
  try{for(let i=0;i<frame.length;){const n=writeSync(fd,frame,i,frame.length-i);if(n<=0)throw Error('append stopped');i+=n;}fsyncSync(fd);}finally{closeSync(fd);}
  bytes+=frame.length;chain=next;rows.push(row);index.set(row.key,row);this.chain=chain;
  return {duplicate:false,row};
 }};
}
