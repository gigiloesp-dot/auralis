import {readBeforeAur205} from './preservedAur205Source.mjs';
// The approved new package adds a layer; historical ledgers stay immutable.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync('docs/qa/character-travel/approved-source-deltas.json');
assert.equal(sha(bytes),'8029f07b82c6eced71d5b430dc9395e7b3c7edea16080a6dd961b049da5a1371');
const approved=JSON.parse(bytes);
assert.equal(approved.baseline,'848178353c7a910a8419a598ee538c1e944ca606');
export function readBeforeCharacterTravel(path,encoding){
 const current=readBeforeAur205(path),entry=approved.files[path];
 if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact approved character/travel source');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact rollback source');
 return encoding?before.toString(encoding):before;
}
