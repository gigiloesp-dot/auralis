// Exercise the public pause hub; toolbar controls stay hidden in the game HUD.
const panelSelectors={equipment:'#equipment-panel',inventory:'#inventory-panel',skills:'#skills-panel',character:'#character-panel',backups:'.save-panel'};
async function openPausePanel(page,action){
 if(!(await page.locator('#menu[data-page="pause"]').isVisible()))await page.locator('#pause-btn').click();
 if(action==='backups'){await page.locator('[data-pause-action="settings"]').click();await page.locator('[data-settings-action="backups"]').click();}
 else await page.locator('[data-pause-action="'+action+'"]').click();
 await page.locator(panelSelectors[action]).waitFor({state:'visible'});
}
async function resumeGame(page){
 const hub=page.locator('#menu[data-page="pause"]');
 if(await hub.isVisible())await hub.getByRole('button',{name:/^(Resume|Продолжить|Continuar)$/,exact:true}).click();
 await page.waitForFunction(()=>Auralis.game.scene.isActive('world')&&!Auralis.game.scene.isPaused('world'));
}
async function closeToGame(page){
 const skillDescription=page.locator('.skill-popup-close');if(await skillDescription.isVisible())await skillDescription.click();
 const nestedItem=page.locator('#inventory-panel .item-detail,#equipment-panel .item-detail,#equipment-panel .equipment-choice-popup');if(await nestedItem.count())await page.keyboard.press('Escape');
 await page.keyboard.press('Escape');
 await resumeGame(page);
}
async function openMap(page){
 await page.locator('#minimap').click();
 await page.locator('.world-map').waitFor({state:'visible'});
}
// Node-local allocation and the explicit footer save are separate from slot
// assignment. Closing a description never spends points or opens another UI.
async function selectSkillIcon(page,id){
 const description=page.locator('.skill-popup-close');if(await description.isVisible())await description.click();
 await page.locator('[data-skill-id="'+id+'"]').click();
}
async function learnAndSaveSelectedSkill(page){
 const icon=page.locator('.skill-select[aria-pressed="true"]');
 const id=await icon.getAttribute('data-skill-id');if(!id)throw Error('Select a skill icon first');
 const close=page.locator('.skill-popup-close');if(await close.isVisible())await close.click();
 await page.locator('[data-skill-node="'+id+'"] .skill-node-plus').click();
 await page.locator('.skill-save').click();
 await page.locator('[data-skill-id="'+id+'"]').click();
}
module.exports={openPausePanel,resumeGame,closeToGame,openMap,learnAndSaveSelectedSkill,selectSkillIcon};
