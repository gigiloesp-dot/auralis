// AUR-205 approval is a new layer; all earlier release ledgers stay immutable.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline="69fc0848e6ca7971cc42e59e1c28e49237a22242";
const paths=["js/npc/task10NpcData.js", "js/ui/QuestTracker.js", "css/quest-tracker.css","js/ui/MapPanel.js", "js/ui/Minimap.js","js/npc/npcData.js", "js/npc/npcNames.js", "js/npc/settlementTeleporters.js", "js/quests/questNavigation.js", "js/quests/questReturnNpc.js", "js/ui/NpcPanel.js", "js/world/ChunkWorld.js", "js/world/chunkGeometry.js", "js/world/regionContent.js", "js/world/mapPresentation.js", "js/world/render/RoadSurface.js", "js/world/roadTopology.js", "js/world/aur205TrailData.js"];
const sha=b=>createHash('sha256').update(b).digest('hex'),files={};
for(const path of paths){const current=readFileSync(path);let before=null;try{before=execFileSync('git',['show',baseline+':'+path],{maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
 if(!before||sha(current)!==sha(before))files[path]={before:before?sha(before):null,after:sha(current),beforeSourceBase64:before?before.toString('base64'):null};}
const out='docs/qa/aur205/approved-source-deltas.json';writeFileSync(out,JSON.stringify({baseline,scope:['AUR-205','settlement-teleport-services','preserved AUR-144 commit ecf1b5fc064315693b5daf838b327cbd66d4fdc8'],files},null,2)+'\n');console.log(sha(readFileSync(out)));
