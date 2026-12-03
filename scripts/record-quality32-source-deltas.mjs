// Preserve previous approval ledgers; add the authorized published-v32 integration layer.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline='28dc8028c10a326173b75198d4ffa1aa17d5ce66';
const paths=["scripts/generate-task10-layout.mjs", "scripts/author-access-trails.mjs","js/world/worldExpansion.js","js/combat/geometry.js", "js/monsters/MonsterSystem.js", "js/quests/npcQuestIndicator.js", "js/ui/LootPanel.js", "js/ui/MapPanel.js", "js/ui/Minimap.js", "js/world/ChunkWorld.js", "js/world/WorldRuntime.js", "js/world/aur203AuthoringGeometry.js", "js/world/aur203Layout.js", "js/world/buildingFootprints.js", "js/world/chunkGeometry.js", "js/world/recoverPosition.js", "js/world/regionalBridges.js", "js/world/surface.js", "js/world/aur205TrailData.js"];
const sha=b=>createHash('sha256').update(b).digest('hex'),files={};
for(const path of paths){const current=readFileSync(path);let before=null;try{before=execFileSync('git',['show',baseline+':'+path],{maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
 if(!before||sha(current)!==sha(before))files[path]={before:before?sha(before):null,after:sha(current),beforeSourceBase64:before?before.toString('base64'):null};}
const out='docs/qa/quality32/approved-source-deltas.json';mkdirSync('docs/qa/quality32',{recursive:true});writeFileSync(out,JSON.stringify({baseline,publishedSource:'910feea5133f5b33a03ecbd07fe9d1f7db4c0e8f',sitesSource:'4c0de3c4156740f45968858db5ce0fc3f74ec8bf',originalDiffReceived:false,scope:['owner-authorized published v32 runtime integration','AUR205 access alignment to actual foundations and bridge water'],files},null,2)+'\n');console.log(sha(readFileSync(out)));
