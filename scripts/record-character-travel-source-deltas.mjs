// A separate, pinned approval layer: never rewrite earlier release baselines.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline='848178353c7a910a8419a598ee538c1e944ca606';
const sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(readFileSync('docs/art/WARRIOR_REFERENCE_PRESERVED.json'));
const protectedItems=JSON.parse(readFileSync('docs/qa/task9/protected-items-and-art.json'));
const approvedPaths=new Set(["js/quests/quests.js", "js/quests/npcQuestIndicator.js", "js/quests/questTargets.js", "index.html", "css/npc.css", "css/pause.css", "css/skills.css", "js/quests/questNavigation.js", "js/ui/CharacterPanel.js", "js/ui/InventoryPanel.js", "js/ui/Minimap.js", "js/ui/NpcPanel.js", "js/ui/PauseInterface.js", "js/ui/SavePanel.js", "js/ui/SkillsPanel.js", "js/ui/mapLegend.js", "js/ui/npcText.js", "js/ui/pauseText.js", "js/world/ChunkWorld.js", "js/world/WorldRuntime.js", "js/world/WorldScene.js", "js/world/mapPresentation.js", "js/world/npcTravel.js"]);
const files={};
for(const path of [...new Set([...Object.keys(manifest.hashes),...Object.keys(protectedItems)])].sort()){
 const before=execFileSync('git',['show',baseline+':'+path],{maxBuffer:16*1024*1024});const current=readFileSync(path);
 if(sha(before)!==sha(current)){if(!approvedPaths.has(path))throw Error('Unapproved protected source change: '+path);files[path]={before:sha(before),after:sha(current),beforeSourceBase64:before.toString('base64')};}
}
const result={baseline,scope:['AUR-184','AUR-185','AUR-186','AUR-191','AUR-208','AUR-152','AUR-153','AUR-154','AUR-155','AUR-156','AUR-158','AUR-159','AUR-201'],files};
const out='docs/qa/character-travel/approved-source-deltas.json';writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(out,sha(readFileSync(out)),Object.keys(files));
