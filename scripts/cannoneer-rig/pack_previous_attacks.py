"""Preserve original Cannoneer attack frames unchanged while locomotion is replaced."""
from PIL import Image
from pathlib import Path
import json,sys
dest=Path(__file__).resolve().parents[2]/'assets/actors/heroes/base'
base=Path(sys.argv[1])if len(sys.argv)>1 else dest
src=Image.open(base/'cannoneer.png').convert('RGBA')
meta=json.loads((base/'cannoneer.json').read_text())['frames']
atlas=Image.new('RGBA',(192*8,256));data={}
for i,d in enumerate(('e','se','s','sw','w','nw','n','ne')):
 f=meta['attack/'+d]['frame'];x,y,w,h=[f[k]for k in('x','y','w','h')]
 assert (w,h)==(192,256),(d,w,h)
 atlas.alpha_composite(src.crop((x,y,x+w,y+h)),(i*192,0))
 data['attack/'+d]={'frame':{'x':i*192,'y':0,'w':w,'h':h}}
atlas.save(dest/'cannoneer-previous-casts.webp',lossless=True,method=4)
(dest/'cannoneer-previous-casts.json').write_text(json.dumps({'frames':data},separators=(',',':'))+'\n')
