// A separate, pinned approval layer: never rewrite earlier release baselines.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const baseline='2a881090e1bb65f02d4020b2f34596b3059dd3fc';
const sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(readFileSync('docs/art/WARRIOR_REFERENCE_PRESERVED.json'));
const protectedItems=JSON.parse(readFileSync('docs/qa/task9/protected-items-and-art.json'));
const approvedPaths=new Set(['css/pause.css','css/skills.css','js/quests/quests.js','js/skills/skillSlots.js','js/ui/InventoryPanel.js','js/ui/LootPanel.js','js/ui/MapPanel.js','js/ui/Menu.js','js/ui/NpcPanel.js','js/ui/PauseInterface.js','js/ui/SkillsPanel.js','js/ui/pauseText.js','js/ui/skillDescriptions.js']);
const files={};
for(const path of [...new Set([...Object.keys(manifest.hashes),...Object.keys(protectedItems)])].sort()){
 const before=execFileSync('git',['show',baseline+':'+path],{maxBuffer:16*1024*1024});const current=readFileSync(path);
 if(sha(before)!==sha(current)){if(!approvedPaths.has(path))throw Error('Unapproved protected source change: '+path);files[path]={before:sha(before),after:sha(current),beforeSourceBase64:before.toString('base64')};}
}
const result={baseline,scope:['AUR-184','AUR-191','AUR-185','AUR-187','AUR-188','AUR-189','AUR-119','AUR-123','AUR-136','AUR-200','AUR-199','AUR-139','AUR-140','AUR-145','AUR-197','AUR-195'],files};
const out='docs/qa/interface-package/approved-source-deltas.json';writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(out,sha(readFileSync(out)),Object.keys(files));
