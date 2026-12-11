import {readFileSync,writeFileSync,existsSync,realpathSync} from 'node:fs';
import {basename,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=realpathSync(process.argv[2]);
assert.match(basename(root),/^LAN57-compact-preflight-[0-9-]+$/);
const expected={"game/js/onlineAlpha.js":"1c78f7ab3f25ff3ed9ec4f9f8e146e6a72c508e4fffef74df11ac907ab9cc44a","server/start.mjs":"75aefd0f5ca86951131be82402db6ba81225f35b6f7249f743a4ed3de478cc4b","server/fieldCombat.mjs":"931476da9e10627d47e5d01992dc19e7b6ac4c348b795f4e9dc562b7061d0fce","server/sharedMonsters.mjs":"2ffd0f1adf7167287775251a8817e8fa1635710f9a06d9bd8ad256849ac177dc"};
const sha=b=>createHash('sha256').update(b).digest('hex');
const contents={};
for(const [file,hash] of Object.entries(expected)){
 const b=readFileSync(join(root,file));assert.equal(sha(b),hash,'Unexpected baseline: '+file);
 contents[file]=b.toString('utf8');
}
const add={"game/js/fieldTupleWire.js":"// v1: each frame is independent. Effect-bearing rows remain full objects.\nexport function unpackFieldTuples(rows){\n if(!Array.isArray(rows))return null;\n const result=[];\n for(const row of rows){\n  if(!Array.isArray(row)){\n   if(typeof row?.id!=='string')return null;\n   result.push(row);continue;\n  }\n  const [id,x,y,hp,maxHp,life,respawnAt,returning]=row;\n  if(row.length!==8||typeof id!=='string'||!Number.isFinite(x)||!Number.isFinite(y)||\n   !Number.isFinite(hp)||!Number.isFinite(maxHp)||!Number.isSafeInteger(life)||!Number.isFinite(respawnAt)||typeof returning!=='boolean')return null;\n  result.push({id,x,y,hp,maxHp,life,respawnAt,returning,melee:null});\n }\n return result;\n}\n"};
for(const f of Object.keys(add))assert.ok(!existsSync(join(root,f)));
function once(s,a,b){
 const pos=s.indexOf(a);assert.ok(pos>=0&&s.indexOf(a,pos+1)<0,'Ambiguous or missing code anchor: '+a);
 return s.slice(0,pos)+b+s.slice(pos+a.length);
}
for(const [f,s] of Object.entries(contents)){
 const nl=s.includes('\r\n')?'\r\n':'\n';
 let t=s.replaceAll('\r\n','\n');
 if(f==='game/js/onlineAlpha.js'){
  t="import {unpackFieldTuples} from './fieldTupleWire.js';\n"+t;
  t=once(t,"{slot:v.slot,motionWire:1,feedbackAck","{slot:v.slot,motionWire:1,fieldTupleWire:1,feedbackAck");
  t=once(t,"  pollSucceeded=true;","  if(data.fieldTupleVersion!==undefined){\n   const field=data.fieldTupleVersion===1?unpackFieldTuples(data.field):null;\n   if(!field)throw new Error('Unsupported or invalid monster snapshot');\n   data.field=field;\n  }\n  pollSucceeded=true;");
 }else if(f==='server/start.mjs'){
  t=once(t,'    const fieldSnapshot=field&&pose?field.view','    const fieldTuples=process.env.AURALIS_FIELD_TUPLE_WIRE!==\'0\'&&cmd.fieldTupleWire===1&&!!presence.self&&!!pose&&!pose.privateArea&&!watched;\n    const fieldSnapshot=field&&pose?field.view');
  t=once(t,'},enableSkills,a,slot):null;','},enableSkills,a,slot,fieldTuples):null;');
  t=once(t,'field:fieldSnapshot,...fieldState','...(fieldTuples?{fieldTupleVersion:1}:{}),field:fieldSnapshot,...fieldState');
 }else if(f==='server/fieldCombat.mjs'){
  t=once(t,'view(hero,pose,participants,onHit,useClassMitigation=false,account=null,slot=null){','view(hero,pose,participants,onHit,useClassMitigation=false,account=null,slot=null,tuple=false){');
  t=once(t,'return monsters.view(area,pose);','return monsters.view(area,pose,tuple);');
 }else{
  const a=' const serialize=(m,t=now())=>(';
  assert.equal(t.split(a).length,2);
  const old=t.split(a)[1].split('\n')[0];assert.ok(old.endsWith(');'));
  const b=" const serialize=(m,t=now(),tuple=false)=>{\n  if(tuple&&!(m.melee&&t-m.melee.at<850)&&!(m.hp&&(m.abilityVisuals||m.windup||m.bossProjectiles?.length))){\n   return [m.post.id,m.x,m.y,m.hp,m.maxHp,m.life,m.respawnAt,m.returning===true];\n  }\n  return ("+old+"\n };";
  t=once(t,a+old,b);
  t=once(t,'view(content,{x,y,radius=950}){','view(content,{x,y,radius=950},tuple=false){');
  t=once(t,'result.push(serialize(refresh(m,t)));','result.push(serialize(refresh(m,t),undefined,tuple));');
 }
 contents[f]=t.replaceAll('\n',nl);
}
for(const [f,s] of Object.entries({...contents,...add})){
 writeFileSync(join(root,f),s,{flag:f in add?'wx':'w'});
 console.log(f+' '+sha(s));
}
