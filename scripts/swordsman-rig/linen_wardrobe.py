"""Small reusable material sprites for the selected linen A outfit."""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
import json
from pathlib import Path
C=2
F=Image.Resampling.LANCZOS
P=Path(__file__).resolve().parents[2]/'assets/equipment/warrior-linen'
P.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(954)
frames={}
def shade(size,poly,colors,marks,style='fabric'):
 w,h=size;x,y=np.meshgrid(np.linspace(0,1,w*C),np.linspace(0,1,h*C))
 pot=np.clip(.87+.22*np.cos((x-.29)*3.9)-.18*y+.028*np.cos((x*5+y*1.6)*8)+rng.normal(0,.026 if style=='fabric' else .016,x.shape),.25,1.25)
 array=np.uint8(np.clip(pot[:,:,None]*np.array(colors)[None,None,:],0,255))
 im=Image.fromarray(array).convert('RGBA')
 mask=Image.new('L',im.size); d=ImageDraw.Draw(mask)
 pos=lambda p:[(round(a*C),round(b*C)) for a,b in p]
 d.polygon(pos(poly),fill=255)
 im.putalpha(mask)
 d=ImageDraw.Draw(im)
 d.line(pos(poly+[poly[0]]),fill=tuple(int(c*.52) for c in colors)+(255,),width=C,joint='curve')
 for p,k,thickness in marks:
  d.line(pos(p), fill=tuple(min(255,round(c*k)) for c in colors)+(240,),width=max(1,int(C*thickness)),joint='curve')
 im.putalpha(mask)
 return im
linen=(203,171,126);umber=(101,73,53);leather=(118,82,52)
def shirt(back=False,side=False):
 p=[(7,15),(12,9),(24,5),(30,12),(37,14),(43,12),(48,5),(61,9),(65,16),(62,37),(58,48),(61,65),(65,79),(53,83),(41,82),(35,75),(32,81),(18,83),(7,79),(10,67),(13,49),(9,35)]
 if side:p=[(11,14),(19,7),(27,6),(34,11),(39,10),(47,5),(53,9),(60,14),(58,25),(54,38),(53,49),(55,68),(59,79),(47,82),(29,83),(15,80),(14,76),(16,63),(15,45),(12,31)]
 marks=[([(12,17),(17,26),(16,36)],.82,1.1), ([(61,18),(55,29),(56,36)],.76,1),
 ([(13,62),(19,67),(17,78)],.78,.9), ([(58,59),(53,67),(55,77)],.86,1),
 ([(14,79),(28,80),(35,77),(43,79),(56,80),(62,78)],1.08,1.2),
 ([(15,48),(25,45),(33,46)],.83,1.2), ([(59,45),(49,47),(42,45)],.79,1)]
 if not back and not side:marks.extend([([(31,12),(35,16),(36,24),(39,24),(43,13)],.61,1.35), ([(33,15),(34,23)],1.12,1), ([(22,35),(28,38),(41,39)],.86,1)])
 if back:marks.append(([(28,13),(36,17),(47,14)],1.12,1))
 im=shade((72,87),p,linen,marks);d=ImageDraw.Draw(im)
 path=[(13,49),(27,51),(42,51),(58,49),(58,54),(42,57),(27,57),(12,54)]
 d.polygon([(x*C,y*C)for x,y in path],fill='#573b29')
 d.line([(x*C,y*C) for x,y in path[:4]],fill='#9a6d48',width=2)
 if not back:
  x=37 if not side else 45
  d.rounded_rectangle(((x-4)*C,50*C,(x+4)*C,56*C),radius=2*C,outline='#b39a69',width=2)
  d.line((x*C,53*C,(x+5)*C,53*C),fill='#b39a69',width=1)
 return im
frames['tunic']=shirt();frames['tunic-back']=shirt(True);frames['tunic-side']=shirt(False,True)
frames['sleeve']=shade((29,27),[(9,1),(20,1),(25,5),(27,11),(26,19),(24,23),(17,25),(8,24),(4,21),(3,12),(5,5)],linen,[([(5,20),(9,22),(17,23),(25,20)],.88,.8), ([(6,19),(11,20),(18,21),(24,19)],1.03,.8), ([(6,7),(9,11),(10,17)],.93,.7)])
frames['waist']=shade((63,35),[(8,3),(29,2),(53,3),(59,8),(58,25),(51,31),(33,30),(31,25),(26,31),(10,29),(4,21),(5,9)],umber,[([(9,7),(31,9),(54,7)],.73,2), ([(27,8),(29,19),(31,24)],.68,1.1)])
frames['thigh']=shade((36,52),[(7,2),(28,2),(33,8),(31,24),(29,45),(25,49),(8,49),(5,42),(4,24),(3,10)],umber,[([(9,6),(7,17),(9,39),(11,45)],1.09,1.1), ([(26,27),(19,33),(15,34)],.74,1), ([(8,40),(17,43),(26,41)],.76,1.4)])
frames['shin']=shade((30,47),[(5,3),(25,3),(27,12),(25,26),(24,40),(21,44),(7,44),(6,37),(6,28),(3,11)],umber,[([(8,8),(10,24),(10,35)],1.1,1.1), ([(7,34),(15,38),(24,34)],.71,1.2), ([(9,40),(20,41)],1.10,1.2)])
frames['boot-shaft']=shade((27,31),[(6,3),(22,3),(23,7),(21,14),(23,23),(20,28),(7,28),(5,20),(6,13),(4,6)],leather,[([(5,6),(15,7),(22,6)],.62,1.2), ([(8,11),(9,20)],1.1,1.2), ([(7,19),(14,22),(22,20)],.65,1.2)],'leather')
frames['boot-foot']=shade((29,35),[(8,3),(21,3),(23,11),(23,16),(27,23),(27,28),(23,31),(6,31),(3,28),(3,23),(7,15)],leather,[([(4,28),(9,29),(23,29),(26,27)],.55,2), ([(5,27),(11,28),(23,27)],1.05,1), ([(8,19),(13,17),(22,19)],.78,1.1), ([(9,21),(16,20),(24,22)],1.12,1.2)],'leather')
# The starter gloves are optional small cloth wraps, not armor plates.
frames['wrap']=shade((24,23),[(8,3),(18,3),(21,6),(21,15),(18,20),(5,20),(3,17),(4,12),(2,9),(4,6)],(114,77,49),[([(5,8),(10,7),(17,7),(20,9)],1.14,1), ([(4,16),(18,16)],.73,1), ([(6,18),(18,18)],1.08,1)])
atlas=Image.new('RGBA',(640,390));coords={};x=y=row=0
for n,im in frames.items():
 w,h=im.size
 if x+w+2>=atlas.width:x=0;y+=row;row=0
 atlas.paste(im,(x+1,y+1));coords[n]={'frame':{'x':x+1,'y':y+1,'w':w,'h':h},'rotated':False,'trimmed':False,'sourceSize':{'w':w,'h':h},'spriteSourceSize':{'x':0,'y':0,'w':w,'h':h}}
 x+=w+2;row=max(row,h+2)
atlas=atlas.crop((0,0,640,y+row))
atlas.save(P/'linen-a.webp',quality=91,alpha_quality=100,method=6)
(P/'linen-a.json').write_text(json.dumps({'frames':coords,'meta':{'size':{'w':atlas.width,'h':atlas.height},'scale':'1'}},separators=(',',':'))+'\n')
