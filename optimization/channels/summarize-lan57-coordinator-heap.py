import json
from pathlib import Path
from collections import Counter
import re
def parse(p):
 d=json.loads(p.read_bytes())
 nf=d['snapshot']['meta']['node_fields']
 ni={k:nf.index(k) for k in ('type','name','self_size')}
 type_names=d['snapshot']['meta']['node_types'][ni['type']]
 flat=d['nodes']; names=d['strings']
 totals=Counter(); counts=Counter(); details=Counter(); dc=Counter()
 whitelisted={'Map','Set','Array','Object','ArrayBuffer','Buffer','Uint8Array','(array elements)','(object properties)','(object elements)','(constant pool)','(source positions)','(compiled code)','(shared function info)','(relocation info)','system / BytecodeArray','system / FeedbackVector','system / WeakFixedArray','system / Map','system / DescriptorArray','system / PropertyArray','system / Context','system / JSArrayBufferData','system / SlicedOneByteString','system / SharedFunctionInfo','system / NameDictionary','system / SwissNameDictionary','system / OrderedHashMap','system / OrderedHashSet'}
 for o in range(0,len(flat),len(nf)):
  t=type_names[flat[o+ni['type']]]
  s=flat[o+ni['self_size']]
  totals[t]+=s; counts[t]+=1
  n=names[flat[o+ni['name']]]
  if t not in ('string','concatenated string','sliced string') and n in whitelisted:
   key=t+' : '+n
   details[key]+=s; dc[key]+=1
 return totals,counts,details,dc
def summarize(first,last):
 a,b=parse(first),parse(last)
 def lines(i):
  return [(t,b[i].get(t,0)-a[i].get(t,0),b[i+1].get(t,0)-a[i+1].get(t,0)) for t in sorted(set(a[i])|set(b[i]),key=lambda k:-abs(b[i].get(k,0)-a[i].get(k,0)))][:20]
 return {'firstNodeBytes':sum(a[0].values()),'lastNodeBytes':sum(b[0].values()),'nodeTypeDelta':lines(0),'namedNodeDelta':lines(2)}
if __name__=='__main__':
 import sys
 print(json.dumps(summarize(Path(sys.argv[1]),Path(sys.argv[2])),indent=2))
