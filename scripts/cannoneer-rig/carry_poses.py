from pathlib import Path
import math
from PIL import Image
import numpy as np
from scipy.ndimage import binary_fill_holes,label,binary_dilation,binary_opening,binary_closing,distance_transform_edt
P=Path(__file__).resolve().parent
from dwarf_rig import RIGS,J,v
FACE=('s','se','e','ne','n','nw','w','sw')
REFERENCE=Image.open(P/'dwarf-carry-approved.png').convert('RGB')
ART=Image.open(P/'dwarf-carry-cannon-b.png').convert('RGB').resize(REFERENCE.size,Image.Resampling.LANCZOS)
SOURCE=Image.open(P/'dwarf-approved.png').convert('RGB')
Y=np.arange(256)[:,None]
def mask(a,steel=False):
 data=np.array(a,dtype=float);r,g,b=np.moveaxis(data,-1,0)
 dif=np.sqrt((r-40)**2+(g-54)**2+(b-50)**2)
 warm=r-g
 fg=(warm>2.5)|((r-b)>6)
 if steel:fg|=dif>23
 ids,_=label(fg);sizes=np.bincount(ids.ravel());sizes[0]=0
 main=np.isin(ids,np.flatnonzero(sizes>sizes.max()*.045));core=binary_fill_holes(main)
 soft=np.clip((warm-1)/7,0,1)
 if steel:soft=np.maximum(soft,np.clip((dif-20)/16,0,1))
 alpha=np.maximum(soft,core*.96)*binary_dilation(core,iterations=1)
 alpha[alpha<.19]=0
 dst=a.convert('RGBA');dst.putalpha(Image.fromarray(np.uint8(alpha*255)))
 return dst
def registration(d):
 i=FACE.index(d);j=i%4;k=i//4
 def cut(img,steel=False):return mask(img.crop((j*img.width//4,k*img.height//2,(j+1)*img.width//4,(k+1)*img.height//2)),steel)
 old=cut(SOURCE);new=cut(ART,True)
 x,y,x2,y2=old.getbbox();scale=155/(y2-y);w=round((x2-x)*scale)
 x0=96-w//2+int(d=='e')-x*scale;y0=91-y*scale
 return new,scale,round(x0),round(y0)
def origin(d):
 new,scale,x0,y0=registration(d)
 layer=new.resize((round(new.width*scale),round(new.height*scale)),Image.Resampling.LANCZOS)
 out=Image.new('RGBA',(192,256));out.alpha_composite(layer,(round(x0),round(y0)))
 return out
ARMS={d:origin(d)for d in FACE}
def carry(d,fast,p):
 rig=RIGS[d]
 original=rig.body
 try:
  rig.body=original.copy();origAlpha=np.asarray(original.getchannel('A'),float);rig.body.putalpha(Image.fromarray(np.uint8(origAlpha*np.clip((Y-166)/20,0,1))))
  blank=tuple(Image.new('RGBA',rig.size)for _ in range(2))
  saved=[x.draw for x in rig.arms]
  for a in rig.arms:a.draw=lambda *args:blank[0]
  legs,stats=rig.frame(p,fast,True)
 finally:
  rig.body=original
  for a,f in zip(rig.arms,saved):a.draw=f
 # Draw the entire painted arms, chest, and prop as one connected element.
 # No independent wrist rotation or mirrored grip. Blend at the dark waistband.
 upper=ARMS[d].copy();a=np.asarray(upper.getchannel('A'),float)
 waist=J[d][0][1]
 # Use the full shorts and let their lower edge overlap the leg layers.
 # Otherwise fast side strides expose the missing original waistband.
 fade=1-np.clip((Y-(waist+9))/12,0,1)
 upper.putalpha(Image.fromarray(np.uint8(a*fade)))
 newpelvis=(v(stats['legs'][0]['hip'])+v(stats['legs'][1]['hip']))*.5
 neutral=(v(rig.legs[0].j[0])+v(rig.legs[1].j[0])+sum(rig.legOffsets))*.5
 pos=rig.pelvis+newpelvis-neutral
 lean=rig.dx*((rig.leanRun if fast else rig.leanWalk)+(.008 if fast else .006)*math.sin(2*math.pi*p))
 c,s=math.cos(lean),math.sin(lean);fx,fy=pos;px,py=rig.pelvis
 top=upper.transform((192,256),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
 # Preserve overlap under the opaque upper body without exposed old arm pixels.
 legs.alpha_composite(top)
 raw=np.array(legs);a=raw[:,:,3]
 core=a>88
 sturdy=binary_opening(core,iterations=2)
 ids,_=label(sturdy);cnt=np.bincount(ids.ravel());cnt[0]=0
 if cnt.max()>0:
  stable=binary_dilation(ids==cnt.argmax(),iterations=2)&core
  joined=binary_closing(stable,iterations=3)|stable
  holes=joined&~stable
  if holes.any():
   _,ix=distance_transform_edt(~stable,return_indices=True)
   raw[holes]=raw[ix[0][holes],ix[1][holes]];raw[holes,3]=230
  raw[:,:,3]=np.where(joined,a if not holes.any() else raw[:,:,3],0)
  legs=Image.fromarray(raw)
 return legs,stats,pos,lean
