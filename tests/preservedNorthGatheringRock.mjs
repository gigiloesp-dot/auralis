// Preserve the exact source50 four-boulder contract before the one approved
// gathering repair. Current behavior is checked separately against live code.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const fixture=JSON.parse(readFileSync('tests/fixtures/north-gathering-rock-before.json'));
assert.equal(fixture.baseline,'7619de5b45bbfe37b9d0b69bc4e87f9988a6da63');
assert.equal(fixture.path,'js/world/chunkGeometry.js');
assert.equal(fixture.sha256,'46553bd31d71454f4fe87e0ad0ff849a0ee62ff4796e1ea50809deeb16315947');
const source=Buffer.from(fixture.sourceBase64,'base64');
assert.equal(createHash('sha256').update(source).digest('hex'),fixture.sha256);
let runtime;
export function beforeGatheringRockRepair(){
 if(!runtime)runtime=(async()=>{
  const root=mkdtempSync(join(tmpdir(),'auralis-reported-rock-contract-'));
  cpSync('js',join(root,'js'),{recursive:true});writeFileSync(join(root,'package.json'),'{"type":"module"}');writeFileSync(join(root,fixture.path),source);
  process.once('exit',()=>rmSync(root,{recursive:true,force:true}));
  const world=await import(pathToFileURL(join(root,'js/world/regionContent.js')).href),geometry=await import(pathToFileURL(join(root,fixture.path)).href);
  return {world,geometry};
 })();
 return runtime;
}
