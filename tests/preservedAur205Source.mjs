import {readBeforeQuality32} from './preservedQuality32Source.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync('docs/qa/aur205/approved-source-deltas.json');
assert.equal(sha(bytes),'82e55bad04c5c67cddf144e9b4d0f903fbcddf78417a90769e8b6b66157fcfab');
const approved=JSON.parse(bytes);assert.equal(approved.baseline,'69fc0848e6ca7971cc42e59e1c28e49237a22242');
export function readBeforeAur205(path,encoding){
 const current=readBeforeQuality32(path),entry=approved.files[path];if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact approved AUR205 implementation');
 if(entry.beforeSourceBase64===null)return encoding?current.toString(encoding):current;
 const before=Buffer.from(entry.beforeSourceBase64,'base64');assert.equal(sha(before),entry.before,path+' exact pre-AUR205 source');return encoding?before.toString(encoding):before;
}
