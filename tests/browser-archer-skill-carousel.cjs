const classId=process.env.AURALIS_SKILL_CLASS||'archer';
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');

async function swipe(cdp,fromX,fromY,toX,toY){
 const point=(x,y)=>[{x,y,radiusX:4,radiusY:4}];
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(fromX,fromY)});
 for(let i=1;i<=12;i++){
  const t=i/12;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(fromX+(toX-fromX)*t,fromY+(toY-fromY)*t)});
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [lang, width,height] of [['ru',824,284],['en',700,320],['es',915,412]]){
   const c=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},screen:{width,height},reducedMotion:'reduce'});
   try{
    await c.addInitScript(lang=>localStorage.setItem('auralis_language',lang),lang);
    const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.env.AURALIS_URL||host.url);
    await p.locator('[data-menu-action=continue]').tap();
    await p.getByRole('button',{name:/Создать персонажа|Create character|Crear personaje/}).first().tap();
    await p.locator('.class-card:has(.hero-'+classId+')').tap();
    await p.locator('input').fill('SwipeQA');
    await p.getByRole('button',{name:/Начать приключение|Begin adventure|Comenzar aventura/}).tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    await p.evaluate(()=>Object.assign(Auralis.game.scene.getScene('world').hero,{level:56,skillPoints:9}));
    await openPausePanel(p,'skills');
    const rail=p.locator('.skill-carousel');
    assert.equal(await rail.locator('.skill-select').count(),15);
    const box=await rail.boundingBox();
    assert.ok(box.height>100&&box.y+box.height<height);
    const sizes=await rail.evaluate(r=>({vw:r.clientWidth,sw:r.scrollWidth,sh:r.scrollHeight,h:r.clientHeight}));
    assert.ok(sizes.sw>sizes.vw);
    assert.ok(sizes.sh<=sizes.h+2,JSON.stringify(sizes));
    const cdp=await c.newCDPSession(p);
    const layout=await rail.evaluate(r=>[...r.querySelectorAll('.skill-node')].map(e=>{
     const b=e.getBoundingClientRect(),icon=e.querySelector('.skill-icon').getBoundingClientRect();
     return {x:b.x,y:b.y,bottom:b.bottom,icon:icon.width,level:Number(e.querySelector('.skill-node-level').textContent.match(/\d+/)[0])};
    }));
    assert.equal(new Set(layout.map(p=>p.y)).size,2,'two rows');
    assert.ok(layout[0].x===layout[1].x&&layout[2].x>layout[0].x&&layout[2].y===layout[0].y,'unlock order runs down each column');
    assert.ok(layout.every((v,i)=>v.icon===26&&v.bottom<=box.y+box.height&&(!i||v.level>=layout[i-1].level)));
    assert.equal(await p.locator('.skill-carousel-navigation,.skill-carousel-range,.skill-draft-footer').count(),0);
    assert.ok((await p.locator('#skills-tab-active').boundingBox()).width<130);
    assert.ok((await p.locator('.skill-heading').boundingBox()).height<=40);
    assert.equal(await rail.evaluate(r=>getComputedStyle(r).scrollbarWidth),'none');
    const mid=(layout[0].bottom+layout[1].y)/2;
    const points=()=>p.locator('.skill-heading span').innerText();
    const before=await points();
    await swipe(cdp,width-63,mid,78,mid);
    await p.waitForFunction(()=>document.querySelector('.skill-carousel').scrollLeft>140);
    await p.waitForTimeout(420);
    assert.equal(await p.locator('.skill-popup').count(),0,'swipe must not tap a skill');
    assert.equal(await points(),before,'swipe must not spend any point');
    assert.equal(await rail.evaluate(r=>r.scrollTop),0);
    const left=await rail.evaluate(r=>r.scrollLeft);
    await swipe(cdp,140,box.y+14,142,box.y+box.height-12);
    await p.waitForTimeout(170);
    assert.equal(await rail.evaluate(r=>r.scrollTop),0,'skill list has no vertical scroll');
    assert.ok(Math.abs((await rail.evaluate(r=>r.scrollLeft))-left)<35);
    const last=p.locator('[data-skill-id='+classId+'_14]');
    for(let i=0;i<5;i++){
     if(await rail.evaluate(r=>r.scrollLeft>=r.scrollWidth-r.clientWidth-2))break;
     await swipe(cdp,width-63,mid,78,mid);
     await p.waitForTimeout(300);
    }
    assert.ok(await rail.evaluate(r=>r.scrollLeft>=r.scrollWidth-r.clientWidth-2),'touch reaches last column');
    const end=await rail.evaluate(r=>r.scrollLeft);
    await last.tap();
    await p.locator('.skill-popup-close').tap();
    assert.ok(Math.abs((await rail.evaluate(r=>r.scrollLeft))-end)<2,'details must not reset lane');
    await p.locator('#skills-tab-passive').tap();
    assert.equal(await rail.locator('.skill-select').count(),6);
    assert.equal(await rail.evaluate(r=>r.scrollLeft),0,'passive tab opens at its own position');
    assert.equal(await rail.evaluate(r=>new Set([...r.querySelectorAll('.skill-node')].map(n=>n.offsetTop)).size),2);
    assert.equal(await rail.evaluate(r=>r.scrollWidth),await rail.evaluate(r=>r.clientWidth),'all six passives fit without swiping');
    await p.locator('#skills-tab-active').tap();
    assert.ok(Math.abs((await rail.evaluate(r=>r.scrollLeft))-end)<2,'active lane has independent scroll');
    await rail.focus();await rail.press('Home');
    assert.equal(await rail.evaluate(r=>r.scrollLeft),0);
    await rail.press('End');
    assert.equal(await rail.evaluate(r=>r.scrollLeft),end);
    await rail.press('Home');
    await rail.locator('.skill-node-plus:not(:disabled)').first().tap();
    assert.equal(await p.locator('.skill-compact-toolbar .skill-save').isEnabled(),true);
    await p.locator('.skill-compact-toolbar .skill-save').tap();
    assert.equal(await p.locator('.skill-compact-toolbar .skill-save').isDisabled(),true);
    assert.deepEqual(errors,[]);
    if(process.env.AURALIS_SKILL_QA&&lang==='ru'){
     await rail.press('Home');
     await p.screenshot({path:process.env.AURALIS_SKILL_QA});
    }
    console.log('PASS horizontal '+classId+' skill swipes, navigation, dialogs and tab positions '+lang+' '+width+'×'+height);
   }finally{await c.close();}
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
