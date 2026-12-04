// A new approval layer, separate from every earlier frozen contract and ledger.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const bytes=readFileSync('tests/fixtures/release50-source-deltas.json');
assert.equal(sha(bytes),'962d15b5e4eb447da6e734aec4bc415c4d0992ad8470eb3ef9844d6b37d8a911');
const ledger=JSON.parse(bytes);
assert.equal(ledger.baseline,'18185b77a526331f758bd81fdc5166ad7227b1f3');
assert.equal(ledger.current,'7619de5b45bbfe37b9d0b69bc4e87f9988a6da63');
export function readBeforeRelease50(path,encoding){
 const current=readFileSync(path),entry=ledger.files[path];
 if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact authorized release50 source');
 if(entry.beforeSourceBase64===null)return null;
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact release38 source');
 return encoding?before.toString(encoding):before;
}
let historicalRoot;
export function release38RuntimeRoot(){
 if(historicalRoot)return historicalRoot;
 historicalRoot=mkdtempSync(resolve(tmpdir(),'auralis-release38-'));
 cpSync('js',resolve(historicalRoot,'js'),{recursive:true});
 writeFileSync(resolve(historicalRoot,'package.json'),'{"type":"module"}\n');
 for(const path of Object.keys(ledger.files)){
  const before=readBeforeRelease50(path),target=resolve(historicalRoot,path);
  if(before===null)rmSync(target,{force:true});
  else{mkdirSync(dirname(target),{recursive:true});writeFileSync(target,before);}
 }
 process.once('exit',()=>rmSync(historicalRoot,{recursive:true,force:true}));
 return historicalRoot;
}
export async function historicalRelease38Runtime(path='js/world/regionContent.js'){
 return import(pathToFileURL(resolve(release38RuntimeRoot(),path)).href);
}
export const currentMaterialDisplayName=(id,definition,language)=>({
 'es/sandstoneTrilobiteShell':'Caparazón de trilobite de arenisca',
 'ru/aur203Ancient061Material':'Маховое перо из коры'
}[language+'/'+id]??definition.names[language]);
