"""Rebase only the historical guard-test hunk after replaying isolated LAN57 diffs.

Use in a reconstructed synthetic fixture after LAN57-handoff-pvp-reject-lab.patch.
Earlier local HTTP PvP-loss/rejection scenarios are not in those two saved diffs.
The compact independently saved pvp-loss-verify.test.mjs stays untouched.
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(sys.argv[1]).resolve()
guards = Path(sys.argv[2]).read_text()
p = root / "server/channel-lab.test.mjs"
s = p.read_text()
original = s
for a, b in (
    ("pvpSkills=false}={}", "pvpSkills=false,pvpLoss=false,pvpBag=.1,pvpGear=.05}={}"),
    ("inventory:point.inventory??[],stats:", "inventory:point.inventory??[],equipment:point.equipment??{},pkRating:point.pkRating??0,stats:"),
    ("AURALIS_CHANNEL_PVP_SKILL_LAB:pvpSkills?'1':'0',", "AURALIS_CHANNEL_PVP_SKILL_LAB:pvpSkills?'1':'0',AURALIS_CHANNEL_PVP_LOSS_LAB:pvpLoss?'1':'0',AURALIS_PK_BAG_CHANCE:String(pvpBag),AURALIS_PK_GEAR_CHANCE:String(pvpGear),"),
):
    if s.count(a) != 1:
        raise SystemExit("Unexpected test harness predecessor")
    s = s.replace(a, b)
hunk = '@@ -999,3 +999,94 @@'
a = guards.index(hunk)
end = guards.index('\n+', a)
n = len(s.splitlines()) - 2
if n != 914:
    raise SystemExit("Unexpected predecessor test count")
fixed = guards[:a] + f'@@ -{n},3 +{n},94 @@\n' + '\n'.join(' ' + x for x in s.splitlines()[-3:]) + guards[end:]
def replace(value):
    with tempfile.NamedTemporaryFile(mode='w', dir=p.parent, delete=False) as f:
        f.write(value)
        name = f.name
    os.replace(name, p)
replace(s)
try:
    for stage in (['--check'], []):
        subprocess.run(['git', 'apply', *stage, '--ignore-space-change', '-'], cwd=root, input=fixed, text=True, check=True)
except BaseException:
    replace(original)
    raise
