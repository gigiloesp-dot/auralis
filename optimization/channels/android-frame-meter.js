/* LAN57 QA only. No network calls, cookies, or storage. */
(() => {
  const MS = 45000, CAPACITY = 20000, qaAssetMode = document.currentScript?.dataset.qaAssets,
    qaMode = document.currentScript?.dataset.qaMode, qaAssetSha = document.currentScript?.dataset.qaAssetSha;
  const labels = ['Вход / простой', 'Подземелье / движение', 'Подземелье / бой', 'Открытая карта / движение'];
  const sample = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
  const sum = xs => xs.reduce((a,b) => a+b, 0);
  const fps = xs => 1000*xs.length/sum(xs);
  const round = x => Math.round(x*100)/100;
  const stats = xs => {
    if (!xs.length) return null;
    const a=xs.sort((x,y)=>x-y), tail=p=>a.slice(-Math.ceil(p*a.length));
    return {intervals:a.length, avgFps:round(fps(a)), low1Fps:round(fps(tail(.01))), low01Fps:round(fps(tail(.001))),
      p50Ms:round(sample(a,.50)),p95Ms:round(sample(a,.95)),p99Ms:round(sample(a,.99)),
      over33Ms:a.filter(x=>x>=33.3).length,over50Ms:a.filter(x=>x>=50).length};
  };
  const button = (label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;};
  const drawer = document.createElement('details'), title = document.createElement('summary');
  title.textContent='QA';drawer.append(title);drawer.id='auralis-perf-qa';
  drawer.style.cssText='position:fixed;left:8px;top:8px;z-index:2147483647;max-width:min(23rem,85vw);background:#222;color:#fff;border-radius:8px;padding:6px 9px;font:14px system-ui;pointer-events:auto;';
  const caption=document.createElement('div'), scenario=document.createElement('select'), summary=document.createElement('div');
  caption.textContent='Android · 45 сек. · без отправки данных';
  for(const name of labels){const opt=document.createElement('option');opt.textContent=name;scenario.append(opt);}
  let active=null,result;
  const download=button('Скачать JSON',()=>{
    if(!result)return;
    const u=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=u;
    a.download='auralis-android-qa-'+result.utc.replace(/[:.]/g,'-')+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
  }); download.disabled=true;
  const start=button('Запись 45 сек.',()=>{
    if(active)return;
    const app=window.Auralis, game=app?.game;
    const scene=game?.scene?.getScene('world'),canvas=game?.canvas;
    if(!scene?.sys?.isActive()||!scene.hero||!canvas||document.hidden){summary.textContent='Сначала войди в игровой мир.';return;}
    const lab = globalThis.__AURALIS_DUNGEON_WALL_CULL_LAB;
    const gl=game.renderer?.gl,ext=gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererHint=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;
    const graphicsPath=!gl?'canvas':(/swiftshader|llvmpipe|softpipe|software/i.test(rendererHint??'')?'software-indicated':'not-determined');

    const a={start:performance.now(), timestamp:Date.now(), samples:new Float64Array(CAPACITY), paints:new Float64Array(CAPACITY), ni:0,np:0,
      lastRaf:null,lastPaint:null,canvas,game,scene,phase:scenario.value,variant:qaMode+(lab?.enabled?'+wall-cull-qa':''),
      dimensions:[canvas.width,canvas.height],cssViewport:[innerWidth,innerHeight], dpr:devicePixelRatio,
      renderer:gl?'webgl':'canvas',graphicsPath, cap:game.config?.fps?.limit??null};
    active=a;drawer.hidden=true;drawer.open=false;result=null;download.disabled=true;
    const normal=(now)=>!document.hidden&&scene.sys.isActive()&&a.canvas.width===a.dimensions[0]&&a.canvas.height===a.dimensions[1]&&
      innerWidth===a.cssViewport[0]&&innerHeight===a.cssViewport[1]&&now-a.start<MS+1000;
    const conclude=(valid,reason)=>{
      if(active!==a)return;
      active=null;clearTimeout(a.timer);cancelAnimationFrame(a.raf);
      game.events.off(Phaser.Core.Events.POST_RENDER,paint);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('resize',resize);
      canvas.removeEventListener('webglcontextlost',context);
      const now=performance.now(), validTiming=valid&&normal(now)&&a.ni>30&&a.np>15&&now-a.start>=MS-100;
      result={schema:'auralis-android-frame-qa/1',utc:new Date(a.timestamp).toISOString(),durationMs:round(now-a.start),
        valid:validTiming,invalidReason:validTiming?null:reason??'frame-count-or-time',scenario:a.phase,variant:a.variant,
        assetSet:qaAssetMode,assetSha256:qaAssetSha,viewport:a.cssViewport,canvas:a.dimensions,devicePixelRatio:a.dpr,renderer:a.renderer,graphicsPath:a.graphicsPath,configuredFpsLimit:a.cap,
        raf:stats(Array.from(a.samples.subarray(0,a.ni))),phaserPostRender:stats(Array.from(a.paints.subarray(0,a.np)))};
      drawer.hidden=false;drawer.open=true;download.disabled=false;
      window.__AURALIS_ANDROID_QA_LAST=result;
      summary.textContent=validTiming?'Готово: '+result.phaserPostRender.avgFps+' FPS, p99 '+result.phaserPostRender.p99Ms+' мс':
        'Проба не засчитана: '+result.invalidReason;
    };
    const visibility=()=>{if(document.hidden)conclude(false,'окно скрыто');};
    const resize=()=>conclude(false,'размер экрана изменился');
    const context=()=>conclude(false,'потерян контекст WebGL');
    function paint(){
      const now=performance.now();if(active!==a||now-a.start>MS)return;
      if(a.lastPaint!==null&&now>a.lastPaint&&a.np<CAPACITY)a.paints[a.np++]=now-a.lastPaint;
      a.lastPaint=now;
    }
    function raf(ts){
      if(active!==a)return;
      const now=performance.now();
      if(!normal(now)){conclude(false,'сцена или экран изменились');return;}
      if(now-a.start>=MS){conclude(true);return;}
      if(a.lastRaf!==null&&ts>a.lastRaf&&a.ni<CAPACITY)a.samples[a.ni++]=ts-a.lastRaf;
      a.lastRaf=ts;a.raf=requestAnimationFrame(raf);
    }
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('resize',resize);
    canvas.addEventListener('webglcontextlost',context);
    game.events.on(Phaser.Core.Events.POST_RENDER,paint);
    a.raf=requestAnimationFrame(raf);
    a.timer=setTimeout(()=>conclude(false,'потеря или остановка кадров'),MS+1000);
  });
  drawer.append(caption,scenario,start,download,summary);
  document.body.append(drawer);
})();
