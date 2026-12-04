// A new approval layer, separate from every earlier frozen contract and ledger.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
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
// Successive owner-approved changes must not rewrite the frozen Release50
// evidence. Reconstruct only the exact old bytes for the changed files,
// verifying both sides against immutable source digests.
const approvedBytes=readFileSync('tests/fixtures/post-release50-approved-deltas.json');
assert.equal(sha(approvedBytes),'6f4b242d199d6939cbf17970dd335c5613b9f82d2662ed66f0a58aae96435586');
const approved=JSON.parse(approvedBytes);
assert.equal(approved.ledgerAnchor,ledger.current);
assert.equal(approved.historical,'e899cafa75ab24d07ff3334499f7499c979ff4af');
for(const [path,change] of Object.entries(approved.files)){
 assert.ok(ledger.files[path],path+' is covered by the frozen ledger');
 assert.equal(sha(gunzipSync(Buffer.from(change.priorGzip,'base64'))),ledger.files[path].after,path+' exact frozen release50 input');
}
export function readBeforeRelease50(path,encoding){
 let current=readFileSync(path);
 const entry=ledger.files[path],change=approved.files[path];
 if(!entry)return encoding?current.toString(encoding):current;
 if(change&&sha(current)!==entry.after){
  assert.equal(sha(current),change.after,path+' exact authorized post-release50 source');
  current=gunzipSync(Buffer.from(change.priorGzip,'base64'));
 }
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
