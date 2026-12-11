import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelRegistry } from './channel-registry.mjs';

const allow = () => true;
function setup(capacity = 2) {
  let ms = 100;
  const r = createChannelRegistry({capacity, now: () => ms, reservationMs: 10, activeMs: 30});
  return {r, go: delta => { ms += delta; }, entry: id => r.status().channels.find(c => c.id === id)};
}

test('explicit positive capacities, default channels and extensibility', () => {
  for (const capacity of [undefined, '20', 0, -1, 0.1, Infinity, {'CH-1': 40}]) assert.throws(() => createChannelRegistry({capacity}));
  const {r} = setup();
  assert.deepEqual(r.status().channels.map(c => [c.id,c.enabled]), [['CH-1',true],['CH-2',true],['CH-3',true],['CH-4',false],['CH-5',false]]);
  const more = createChannelRegistry({ channels: [...r.status().channels, {id:'CH-6',enabled:true,capacity:3}] });
  assert.equal(more.select('account',1,'CH-6').ok,true);
  assert.throws(() => createChannelRegistry({capacity: 1,channels:[{id:'CH-1',enabled:true},{id:'CH-1',enabled:false}]}));
});
test('auth identity uniqueness and strict slot, token and channel matching', () => {
  const {r} = setup();
  assert.equal(r.select(' a ',1,'CH-1').reason,'invalidRequest');
  assert.equal(r.select('a','1','CH-1').reason,'invalidRequest');
  assert.equal(r.select('a',1,'__proto__').reason,'unknownChannel');
  const first = r.select('a',1,'CH-1').binding;
  assert.equal(r.select('a',2,'CH-2').reason,'alreadyBound');
  assert.equal(r.select('a',1,'CH-1').reason,'alreadyBound');
  assert.deepEqual(r.select('a',1,'CH-1',{expectedToken:first.token}).binding,first);
  assert.equal(r.validate('a',null,first.token),null);
  assert.equal(r.validate('a',2,first.token),null);
  assert.equal(r.touch('b',1,first.token),null);
  assert.equal(r.leave('a',1,'stale'),false);
  first.channel = 'CH-5';
  assert.equal(r.lookup('a').channel,'CH-1');
});
test('reservations count against atomic capacity but not online', () => {
  const {r,entry} = setup(1);
  const a = r.select('a',1,'CH-1').binding;
  assert.equal(entry('CH-1').reserved,1);
  assert.equal(r.status().online,0);
  assert.equal(entry('CH-1').full,true);
  assert.equal(r.select('b',1,'CH-1').reason,'full');
  assert.equal(r.touch('a',1,a.token).active,true);
  assert.equal(entry('CH-1').reserved,0);
  assert.equal(entry('CH-1').online,1);
  assert.equal(r.status().online,1);
  assert.equal(r.touch('a',1,a.token).active,true);
  assert.equal(r.status().online,1);
});
test('lease expiration frees capacity, stale retry cannot reacquire, touch extends active TTL', () => {
  const {r,go} = setup(1);
  const a = r.select('a',1,'CH-1').binding;
  go(9);
  assert.ok(r.validate('a',1,a.token));
  go(1);
  assert.equal(r.validate('a',1,a.token),null);
  assert.equal(r.select('a',1,'CH-1',{expectedToken:a.token}).reason,'staleBinding');
  const b = r.select('b',1,'CH-1').binding;
  assert.deepEqual(r.tick(),[a]);
  assert.deepEqual(r.tick(),[]);
  r.touch('b',1,b.token);
  go(29);
  r.touch('b',1,b.token);
  go(29);
  assert.ok(r.validate('b',1,b.token));
  go(1);
  assert.equal(r.tick()[0].token,b.token);
  assert.equal(r.status().online,0);
});
test('destination blocks without dropping current association; accepted switch fences old requests', () => {
  const {r,entry} = setup(1);
  const a = r.select('a',1,'CH-1').binding;
  const b = r.select('b',1,'CH-2').binding;
  r.touch('a',1,a.token);
  const opts = {expectedToken:a.token,beforeSwitch:allow};
  assert.equal(r.select('a',1,'CH-2',opts).reason,'full');
  assert.equal(r.select('a',1,'CH-4',opts).reason,'disabled');
  assert.equal(r.lookup('a').channel,'CH-1');
  assert.equal(r.leave('b',1,b.token),true);
  const switched = r.select('a',2,'CH-2',opts).binding;
  assert.notEqual(switched.token,a.token);
  assert.equal(r.leave('a',1,a.token),false);
  assert.equal(r.touch('a',1,a.token),null);
  assert.equal(r.select('a',1,'CH-1',opts).reason,'staleBinding');
  assert.equal(entry('CH-1').occupancy,0);
  assert.equal(entry('CH-2').occupancy,1);
});
test('guard blocks missing, false, throwing, asynchronous and reentrant mutation', () => {
  const {r} = setup();
  const a = r.select('a',1,'CH-1').binding;
  const expectedToken = a.token;
  for (const beforeSwitch of [undefined, () => false, () => { throw Error('busy'); }, async () => true, async () => { throw Error('reject'); }]) {
    assert.equal(r.select('a',1,'CH-2',{expectedToken,beforeSwitch}).reason,'switchBlocked');
    assert.deepEqual(r.lookup('a'),a);
  }
  assert.ok(r.select('a',1,'CH-2',{expectedToken,beforeSwitch: (old,dest) => {
    assert.equal(old.token,expectedToken);
    assert.deepEqual(dest,{channel:'CH-2',slot:1});
    assert.equal(r.select('b',1,'CH-2').reason,'busy');
    assert.equal(r.setChannel('CH-2',{enabled:false}).reason,'busy');
    assert.equal(r.leave('a',1,expectedToken),false);
    assert.equal(r.touch('a',1,expectedToken),null);
    return true;
  }}).ok);
});
test('admin protections and status thresholds', () => {
  const {r,entry} = setup(10);
  assert.equal(r.setChannel('CH-4',{enabled:true}).ok,true);
  assert.equal(r.setChannel('CH-3',{maintenance:true}).ok,true);
  assert.equal(r.select('a',1,'CH-3').reason,'maintenance');
  for (let i=1;i<=10;i++) {
    const b=r.select('a'+i,1,'CH-1').binding;
    r.touch(b.accountKey,b.slot,b.token);
    if(i===4) assert.equal(entry('CH-1').status,'free');
    if(i===5) assert.equal(entry('CH-1').status,'medium');
    if(i===8) assert.equal(entry('CH-1').status,'high');
  }
  assert.equal(entry('CH-1').status,'full');
  assert.equal(r.setChannel('CH-1',{capacity:9}).reason,'occupied');
  assert.equal(r.setChannel('CH-1',{enabled:false}).reason,'occupied');
  assert.equal(r.setChannel('CH-1',{maintenance:true}).reason,'occupied');
  assert.equal(r.setChannel('CH-1',{capacity:11}).ok,true);
  assert.equal(entry('CH-1').full,false);
});
