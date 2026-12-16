import {readBeforeRelease50} from './preservedRelease50Source.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync('docs/qa/aur205/approved-source-deltas.json');
assert.equal(sha(bytes),'82e55bad04c5c67cddf144e9b4d0f903fbcddf78417a90769e8b6b66157fcfab');
const approved=JSON.parse(bytes);assert.equal(approved.baseline,'69fc0848e6ca7971cc42e59e1c28e49237a22242');
// Read the exact pre-bridge file before applying the older AUR-205 ledger.
const bridgeBytes=readFileSync('docs/qa/aur193/reference-bridges-source.json');
assert.equal(sha(bridgeBytes),'8057a04004e712b0b656f3f38ef5ed4b34b55803e8abb89089e21440c0dc7718');
const bridges=JSON.parse(bridgeBytes);
assert.equal(bridges.baseline,'28dc8028c10a326173b75198d4ffa1aa17d5ce66');
const terrainBytes=readFileSync('docs/qa/aur210/terrain-art-source.json');
assert.equal(sha(terrainBytes),'21162b332fd5cc03416bb15aad828d97a9477212237b8c72151e6b89ab9e94a9');
const terrain=JSON.parse(terrainBytes);
assert.equal(terrain.baseline,'6f31b34e0abcef61381d4898ca45784cb9796e67');
const restorationBytes=readFileSync('docs/qa/aur210/restore-v32-source.json');
assert.equal(sha(restorationBytes),'2c6140b473a21a98312d36fbd891f03d70bea23b2a33baa40013d6bfda8afdb9');
const restoration=JSON.parse(restorationBytes);
assert.equal(restoration.baseline,'53ac3d9353746ea008411e8b229eb1a15f701386');
const updateBytes=readFileSync('docs/qa/v34/approved-source-deltas.json');
assert.equal(sha(updateBytes),'7a53df66ba802fcb0a4432153ce4d5651363a85e4220282af3eab47a2ba81444');
const update=JSON.parse(updateBytes);
assert.equal(update.baseline,'3272ace9a94fce23acff19502739a8f11b5cf95e');
const encounterBytes=readFileSync('docs/qa/aur211/approved-source-deltas.json');
assert.equal(sha(encounterBytes),'824e88a2735943bc8b0a184d77538816d691ced535692180dfe59cfe9e1c32fe');
const encounter=JSON.parse(encounterBytes);
assert.equal(encounter.baseline,'774e32abb7024b65896feda29151446316723619');
export function readBeforeAur211(path){
 let current=readBeforeRelease50(path);const entry=encounter.files[path];if(!entry)return current;
 if(path==='js/monsters/monsters.js'&&sha(current)==='34665a464875591a4357ff1f0dbb52090854c89a782cd8c10589fcd1a4459c95'){
  // Reconstruct the frozen pre-nerf bytes for the historical AUR-211 audit.
  current=Buffer.from(current.toString().replace('export const encounterAttackFactor = boss => boss?3:1;','export const encounterAttackFactor = boss => boss?6:1;'));
 }
 assert.equal(sha(current),entry.after,path+' exact authorized AUR211 balance source');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact v36 source');
 return before;
}
function readBeforeV34(path){
 const current=readBeforeAur211(path),entry=update.files[path];if(!entry)return current;
 assert.equal(sha(current),entry.after,path+' exact authorized v34 source');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact v33 source');
 return before;
}
function readBeforeV32Restoration(path){
 const current=readBeforeV34(path),entry=restoration.files[path];if(!entry)return current;
 assert.equal(sha(current),entry.after,path+' exact shared-branch v32 restoration');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact pre-restoration source');return before;
}
function readBeforeTerrain(path){
 const current=readBeforeV32Restoration(path),entry=terrain.files[path];if(!entry)return current;
 assert.equal(sha(current),entry.after,path+' exact AUR210 terrain delta');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact pre-AUR210 source');return before;
}
function readBeforeBridges(path){
 const current=readBeforeTerrain(path),entry=bridges.files[path];if(!entry)return current;
 assert.equal(sha(current),entry.after,path+' exact AUR193 bridge delta');
 const before=Buffer.from(entry.beforeSourceBase64,'base64');
 assert.equal(sha(before),entry.before,path+' exact pre-AUR193 source');return before;
}
export function readBeforeAur205(path,encoding){
 const current=readBeforeBridges(path),entry=approved.files[path];if(!entry)return encoding?current.toString(encoding):current;
 assert.equal(sha(current),entry.after,path+' exact approved AUR205 implementation');
 if(entry.beforeSourceBase64===null)return encoding?current.toString(encoding):current;
 const before=Buffer.from(entry.beforeSourceBase64,'base64');assert.equal(sha(before),entry.before,path+' exact pre-AUR205 source');return encoding?before.toString(encoding):before;
}
