import {text} from './i18n/messages.js';
import {PauseInterface} from './ui/PauseInterface.js';
import { Menu } from './ui/Menu.js';
import { Save } from './systems/save.js';
import { GAME_CONFIG } from './config/gameConfig.js';
import { WorldScene } from './world/WorldScene.js';
import {afterLoadingPaint,beginWorldLoading,hideWorldLoading,loadingRegion,worldLoadingActive} from './ui/WorldLoading.js';
import {renderMetrics} from './config/renderQuality.js';
const fail=(message)=>{hideWorldLoading();const e=document.getElementById('error');e.hidden=false;e.textContent=text('startupError',localStorage.getItem('auralis_language')||'ru')+message;};
window.addEventListener('error',e=>fail(e.message));
window.addEventListener('unhandledrejection',e=>fail(String(e.reason)));
const rotateHint=document.getElementById('rotate-hint');
const syncOrientation=()=>{const portrait=window.innerHeight>window.innerWidth;rotateHint.hidden=!portrait;document.getElementById('actions').style.pointerEvents=portrait?'none':'';document.getElementById('joy').style.pointerEvents=portrait?'none':'';};
window.addEventListener('resize',syncOrientation);window.addEventListener('orientationchange',syncOrientation);syncOrientation();
if(!window.Phaser){fail(text('engineMissing',localStorage.getItem('auralis_language')||'ru'));}
else {
  const screenMetrics=()=>renderMetrics(document.documentElement.clientWidth||window.innerWidth,document.documentElement.clientHeight||window.innerHeight,window.devicePixelRatio,navigator.deviceMemory);
  const initial=screenMetrics();
  const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',backgroundColor:'#25452c',scale:{mode:Phaser.Scale.NONE,width:initial.backingWidth,height:initial.backingHeight},render:{pixelArt:false,antialias:GAME_CONFIG.performance.renderAntialias},scene:[]});
  game.renderMetrics=initial;
  // CSS size remains the viewport. Phaser derives its input conversion
  // from that CSS rectangle and the actual canvas backing dimensions.
  const fit=()=>{
    if(!game.isBooted||!game.scale)return;
    const next=screenMetrics(),before=game.renderMetrics;
    if(next.width<=0||next.height<=0)return;
    game.renderMetrics=next;
    if(next.backingWidth!==before.backingWidth||next.backingHeight!==before.backingHeight)game.scale.resize(next.backingWidth,next.backingHeight);
    else if(next.width!==before.width||next.height!==before.height){game.scale.refresh();game.scene.getScene('world')?.resizeViewport(next.backingWidth,next.backingHeight);}
    else game.scale.updateBounds();
  };
  game.events.once(Phaser.Core.Events.READY,()=>{fit();});
  window.addEventListener('resize',()=>requestAnimationFrame(fit));
  document.addEventListener('fullscreenchange',()=>requestAnimationFrame(()=>{syncOrientation();fit();}));
  window.addEventListener('orientationchange',()=>{requestAnimationFrame(fit);setTimeout(fit,250);setTimeout(fit,700);});
  game.scene.add('world',WorldScene,false);
  let pauseInterface;
  const menu=new Menu(async()=>{
    const ticket=beginWorldLoading(loadingRegion(Save.load(Save.activeSlot)),menu.lang);
    await afterLoadingPaint();
    if(!worldLoadingActive(ticket))return;
    if(game.scene.isActive('world')||game.scene.isPaused('world'))game.scene.stop('world');
    game.scene.start('world',{worldLoadTicket:ticket});
  },exit=>exit?pauseInterface.exit():pauseInterface.resume(),language=>game.scene.getScene('world')?.setLanguage?.(language));
  pauseInterface=new PauseInterface(game,menu);
  document.getElementById('pause-btn').addEventListener('click',()=>{if(!worldLoadingActive())pauseInterface.pause();});
  window.Auralis={game,Save,GAME_CONFIG,menu,pauseInterface};
}
