// The approved new package adds a layer; historical ledgers stay immutable.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync('docs/qa/character-travel/approved-source-deltas.json');
assert.equal(sha(bytes),'40a17acabf9ab512c7e9ad89f9a479c3a28255ba2e67c1b8187dbabd9a8bef1d');
const approved=JSON.parse(bytes);
assert.equal(approved.baseline,'848178353c7a910a8419a598ee538c1e944ca606');
export function readBeforeCharacterTravel(path,encoding){
 const current=readFileSync(path),entry=approved.files[path];
 if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact approved character/travel source');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact rollback source');
 return encoding?before.toString(encoding):before;
}
