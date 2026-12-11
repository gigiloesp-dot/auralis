"""Rebase only the older test journal slices to LAN57. Exact context only."""
import re
import sys
from pathlib import Path
existing, copied = map(Path, sys.argv[1:3])
base = (existing / 'composed-base-accountstore.patch').read_text()
mixed = (existing / 'composed-accountstore.patch').read_text()
base = base.replace('  const readScope=createAccountReadScope();\n', '').replace('   withReadScope:fn=>readScope.run(fn),\n', '')
mixed = mixed.replace(" import {createAccountReadScope} from './accountReadScope.mjs';\n", '').replace('  const readScope=createAccountReadScope();\n', '')
loot = (existing / 'composed-public-loot.patch').read_text()
def change(name, patches):
    p = copied / name
    s = p.read_text()
    for patch in patches:
        for index, h in enumerate(re.split(r'^@@ .*? @@[^\n]*\n',patch,flags=re.M)[1:]):
            old = ''.join(l[1:] for l in h.splitlines(keepends=True) if l.startswith((' ','-')))
            new = ''.join(l[1:] for l in h.splitlines(keepends=True) if l.startswith((' ','+')))
            if not old or s.count(old) != 1:
                raise RuntimeError(f'{name}: hunk {index} did not match exactly once')
            s = s.replace(old,new,1)
    p.write_text(s)
for pattern, replacement in (('writeAccount(record,true)','atomicWrite(file(record.canonical),record,true)'),('writeAccount(r,true)','atomicWrite(file(r.canonical),r,true)')):
    base = base.replace(pattern,replacement)
    mixed = mixed.replace(pattern,replacement)
change('accounts.mjs',[base,mixed])
change('sharedFieldLoot.mjs',[loot])
