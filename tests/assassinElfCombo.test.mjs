import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AttackCycle,attackIntervalMs} from '../js/combat/attackTiming.js';
import {BASIC_ATTACK_REPERTOIRE,basicAttackMotion} from '../js/combat/attackChoreography.js';
import {assassinComboPose,paintAssassinComboTrail,ASSASSIN_ELF_COMBO_KEY} from '../js/characters/animations/assassinElfCombo.js';

const directions=['e','se','s','sw','w','nw','n','ne'];
const moves=['dagger-right','dagger-left','dagger-cross'];
const impacts=[.63,.65,.70];
const motion=(i,t)=>basicAttackMotion('assassin',i,t,impacts[i]);
for(const dir of directions)test(dir+' attack frames plant both feet and return to exactly the same stance',()=>{
 let neutral;
 for(let i=0;i<3;i++){
  const first=assassinComboPose(dir,motion(i,0)),last=assassinComboPose(dir,motion(i,1));
  assert.equal(first.key,ASSASSIN_ELF_COMBO_KEY);
  assert.deepEqual(first.anchors,last.anchors);
  assert.deepEqual(first.daggerAngles,last.daggerAngles);
  if(neutral)assert.deepEqual(first.anchors,neutral);else neutral=first.anchors;
  for(let n=0;n<=100;n++){
   const now=assassinComboPose(dir,motion(i,n/100));
   assert.deepEqual(now.anchors.rightFoot,first.anchors.rightFoot);
   assert.deepEqual(now.anchors.leftFoot,first.anchors.leftFoot);
   assert.ok(now.frame>=0&&now.frame<504&&now.daggerAngles.every(a=>Math.abs(a)<=Math.PI+.001));
  }
  const impact=assassinComboPose(dir,motion(i,impacts[i])),dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  assert.ok(dist(impact.anchors.chest,first.anchors.chest)>1,'visible reach and return');
  for(const name of (i===2?['rightHand','leftHand']:[i?'leftHand':'rightHand']))
   assert.ok(dist(impact.anchors[name],first.anchors[name])>10,dir+' '+i+' '+name);
 }
});
test('equally spaced attacks repeat right → left → both, one damage contact apiece',()=>{
 const h={classId:'assassin',level:1,stats:{agility:5}},cycle=new AttackCycle();
 const interval=attackIntervalMs(h);
 assert.equal(interval,1025);assert.deepEqual(BASIC_ATTACK_REPERTOIRE.assassin.map(m=>m.id),moves);
 const order=[];
 for(let i=0;i<10;i++){
  const now=i*interval;
  assert.equal(cycle.start(now,h),true);
  assert.equal(cycle.start(now+interval-1,h),false);
  let count=0;
  for(let j=0;j<interval;j++)if(cycle.state(now+j).impact)count++;
  assert.equal(count,1);
  order.push(basicAttackMotion('assassin',cycle.state(now+interval-1).index,1).move.id);
 }
 assert.deepEqual(order,Array.from({length:10},(_,i)=>moves[i%3]));
 assert.equal(assassinComboPose('x',motion(0,0)),null);
});
test('one trail on either single hit, two simultaneous traces on the paired hit',()=>{
 for(let i=0;i<3;i++){
  const m=motion(i,impacts[i]),p=assassinComboPose('e',m);
  let strokes=0;const g={strokePath(){strokes++;return g;}};
  for(const fn of ['lineStyle','beginPath','moveTo','lineTo'])g[fn]=()=>g;
  paintAssassinComboTrail(g,p,m,1,16);assert.equal(strokes,i===2?12:6);
 }
});
