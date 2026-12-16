import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CameraPinch,baseWorldZoom,MAX_CAMERA_SCALE,MIN_CAMERA_SCALE} from '../js/input/CameraPinch.js';

function setup(){
 const zooms=[],eventRoot=new EventTarget(),canvas={ownerDocument:new EventTarget()},hud={};
 let enabled=true;
 const pinch=new CameraPinch(canvas,{setZoom:z=>zooms.push(z)},{eventRoot,enabled:()=>enabled});
 pinch.resize(844,390);
 const finger=(n,x,target=canvas,y=100)=>({identifier:n,clientX:x,clientY:y,target});
 const fire=(type,...touches)=>{const event=new Event(type,{cancelable:true});Object.defineProperty(event,'touches',{value:touches});eventRoot.dispatchEvent(event);return event;};
 return {pinch,zooms,eventRoot,finger,fire,disable:()=>{enabled=false;}};
}
test('world zoom preserves normal per-device framing, clamps two-finger motion, and survives resize',()=>{
 const {pinch,zooms,finger,fire}=setup();
 assert.equal(zooms.at(-1),baseWorldZoom(844,390));
 assert.equal(baseWorldZoom(320,280),.7);
 assert.equal(baseWorldZoom(1920,1080),1.3);
 fire('touchstart',finger(1,270),finger(2,450));
 assert.ok(pinch.active);
 const translate=fire('touchmove',finger(1,290),finger(2,470));
 assert.ok(translate.defaultPrevented);
 assert.equal(zooms.length,1);
 fire('touchmove',finger(1,40),finger(2,800));
 assert.equal(pinch.scale,MAX_CAMERA_SCALE);
 fire('touchmove',finger(1,330),finger(2,390));
 assert.equal(pinch.scale,MIN_CAMERA_SCALE);
 fire('touchend',finger(2,390));
 assert.equal(pinch.active,false);
 pinch.resize(640,320);
 assert.equal(zooms.at(-1),baseWorldZoom(640,320)*MIN_CAMERA_SCALE);
});
test('HUD touches, disabled views, a third finger, cancellation and destroy never hijack controls',()=>{
 const {pinch,finger,fire,disable,zooms}=setup(),a=finger(1,250),b=finger(2,450),hud=finger(3,570,{hud:true});
 fire('touchstart',a,hud);
 assert.equal(pinch.active,false);
 assert.equal(fire('touchmove',b,hud).defaultPrevented,false);
 fire('touchstart',a,b);
 fire('touchstart',a,b,hud);
 assert.equal(pinch.active,false);
 assert.equal(fire('touchmove',a,b).defaultPrevented,false);
 fire('touchstart',a,b);
 fire('touchcancel');
 assert.equal(pinch.active,false);
 fire('touchstart',a,b);
 fire('blur');
 assert.equal(pinch.active,false);
 fire('touchstart',a,b);
 disable();
 assert.equal(fire('touchmove',a,b).defaultPrevented,false);
 assert.equal(pinch.active,false);
 pinch.destroy();
 assert.equal(zooms.length,1);
});
