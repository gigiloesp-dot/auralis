#!/usr/bin/env python3
"""Fail if steady load devolves into idle polling, and distinguish transport from combat proof."""
import json, sys
from pathlib import Path
lines=Path(sys.argv[1]).read_text().splitlines()
by_kind={}
for line in lines:
    if line.startswith('{'):
        row=json.loads(line)
        by_kind[row.get('kind')]=row
s=by_kind['stage']
sk=s['fixtureSummary']['classes']
controls=s['fixtureSummary']['control']
assert set(sk)=={'warrior','archer','mage','paladin','assassin','cannoneer'}
assert s['elapsedMs']>=300000 and s['combatWindowMs']==60000
bad=[]
for minute,window in enumerate(s['combatWindows'][:int(sys.argv[2])],1):
    for cl,item in sk.items():
        row=window.get(cl,{})
        if min(row.get('strikeAccepted',0), row.get('skillAccepted',0), row.get('landed',0))==0:
            bad.append(f'minute {minute}, {cl}: missing accepted technique, basic attack or landed hit')
        limit=(item['players']+1)//2
        if row.get('landingPlayers',0)<limit or row.get('castingPlayers',0)<limit:
            bad.append(f'minute {minute}, {cl}: fewer than half the class landed hits or cast')
for action in ('respawn:accepted','hit-after-respawn','potion-hp:accepted','potion-mp:accepted'):
    if not sum(x.get(action,0) for x in controls.values()):
        bad.append('no verified '+action)
if by_kind['soak-storage-reopened']['matched']!=s['n']:
    bad.append('restored saves do not match')
if any(s['scenarioCoverage'].get(k)!=4 for k in ('travelAccepted','travelArrived','travelReplayed','reconnected','distinctPeerIds')):
    bad.append('travel/reconnect regression')
if s['all']['codes']!={'200':s['all']['requests']}:
    bad.append('non-200 active traffic')
if any(k.startswith('fixture:') for k in s['all']['action']):
    bad.append('fixture concurrency/protocol error')
tail=s['periods'][2]
if tail['skips'] or tail['over250']:
    bad.append('skipped/over-250ms active updates after 10s: '+str([tail['skips'],tail['over250']]))
print('\n'.join(bad) if bad else 'Combat, travel, restart and HTTP steady-state gate passed')
sys.exit(bool(bad))
