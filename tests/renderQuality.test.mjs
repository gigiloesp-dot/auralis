import test from 'node:test';
import assert from 'node:assert/strict';
import {renderMetrics} from '../js/config/renderQuality.js';
import {baseWorldZoom,CameraPinch} from '../js/input/CameraPinch.js';

test('high-density landscape displays get additional real framebuffer pixels within a fixed mobile budget',()=>{
 const hd=renderMetrics(844,390,2.75,8);
 assert.deepEqual(hd,{width:844,height:390,backingWidth:1688,backingHeight:780,scaleX:2,scaleY:2});
 assert.equal(renderMetrics(844,390,1,8).backingWidth,844);
 assert.ok(renderMetrics(844,390,3,2).scaleX<=1.5);
 const large=renderMetrics(1920,1080,3,8);
 assert.ok(large.backingHeight*large.backingWidth<=2_400_000);
});
test('backing density augments camera raster resolution without changing framing or pinch scale',()=>{
 let actual;const pinch={reset(){},scale:1.27,camera:{setZoom(v){actual=v;}}};
 CameraPinch.prototype.resize.call(pinch,844,390,2);
 assert.equal(actual/2,baseWorldZoom(844,390)*1.27);
});
