import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync('docs/qa/quality32/approved-source-deltas.json');
assert.equal(sha(bytes),'eb6b32b5a8ab8e0e2e4b7309efe0b17f36dcd01df703be64dbdfece16264c156');
const approved=JSON.parse(bytes);assert.equal(approved.baseline,'28dc8028c10a326173b75198d4ffa1aa17d5ce66');
export function readBeforeQuality32(path,encoding){
 const current=readFileSync(path),entry=approved.files[path];if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact authorized v32 integration');
 if(entry.beforeSourceBase64===null)return encoding?current.toString(encoding):current;
 const before=Buffer.from(entry.beforeSourceBase64,'base64');assert.equal(sha(before),entry.before,path+' exact pre-quality AUR205 source');return encoding?before.toString(encoding):before;
}
