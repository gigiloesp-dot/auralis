"""Bake the chosen plum Mage cloth, independently per playable equipment slot."""
import base64,json,os,struct
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from mage_rig import *
import joint_renderer as joint
import cast_poses as casts
from export_gait import resting
from skill_tracks import TRACKS
P=Path(__file__).resolve().parent
R=P.parents[1]
OUT=R/'assets/equipment/mage-starter/wardrobe'
DIST=Path(os.environ.get('MAGE_BODY_ASSETS', R/'assets/actors/heroes/base'))
WIDTH,HEIGHT=64,87
PAGE=1536
# order is pants, boots, chest, cuffs; white is cuff, yellow overlaps tunic and trousers
yy,xx=np.mgrid[:256,:192]
XY=np.stack([xx,yy],axis=-1)

def scalar(a,b):
 u=v(b)-v(a)
 return ((XY-v(a))@u)/(u@u)

def limb_im(seg):
 tex=seg.tex.copy();tex[:,:,:3]/=np.maximum(.001,tex[:,:,3:])
 return Image.fromarray(np.uint8(np.clip(tex*255+.49,0,255)))

def color(im,fn):
 a=np.array(im);x=np.zeros_like(a[:,:,:3]);fn(x,a)
 a[:,:,:3]=x
 return Image.fromarray(a)

def arm(im,points):
 s,e,w=points;up=scalar(s,e);lower=scalar(e,w)
 center=np.clip(up,0,1)[:,:,None]*(v(e)-v(s))+v(s)
 sleeve=(up<.93)&(np.linalg.norm(XY-center,axis=2)<19)
 cuff=(lower>.57)&(lower<.95)&~sleeve
 def shade(x,a):
  x[sleeve,0]=255;x[cuff]=255
 return color(im,shade)

def leg(im,points,d):
 h,k,a,t=points;shin=scalar(k,a)
 boot=(shin>.75)|(yy>=a[1])
 hem=(yy<h[1]+13)&(yy>h[1]-10)
 # Short center break on frontal/back faces; profile shows the side vent.
 if d in ('s','n'):hem&=(abs(xx-96)>2+np.clip(yy-h[1],0,18)*.12)
 def shade(x,a):
  x[~boot,1]=255;x[boot,2]=255;x[hem,0]=255
 return color(im,shade)

def torso(im,d,h,n,limbs=None):
 xn,yn=n;xp,yp=h
 src=np.array(im,dtype=float);rr,gg,bb,alpha=np.moveaxis(src,-1,0)
 u=np.clip((yy-yn)/(yp-yn),0,1)
 cx=xn+(xp-xn)*u
 span=np.where(abs(J[d][3])>.9,17,25)
 coll=yn+(5 if d.startswith('n') else np.maximum(2,10-abs(xx-cx)*1.12))
 shirt=(yy>=coll)&(yy<yp+8)&(abs(xx-cx)<span)
 # Preserve the silver fall across the collar/back rather than dyeing the hair.
 hair=(yy<125)&(rr>138)&(rr-gg<30)&(gg-bb<26)
 if d=='s':hair&=abs(xx-cx)>13
 elif not d.startswith('n'):hair&=(xx-cx)*J[d][3]<-4

 shirt&=~hair
 sash=shirt&(yy>=yp-13)&(yy<yp-7)
 knot=shirt&(yy>=yp-7)&(yy<yp+8)&(abs(xx-(xp-2-(yy-(yp-7))*.12))<2.1)&(not d.startswith('n'))
 def shade(x,a):
  x[shirt,0]=255;x[sash|knot,0]=166
 return color(im,shade)

@lru_cache(maxsize=8)
def neutral(d):
 rig=RIGS[d];p,n,near,_,_,legs,arms=J[d]
 src,*_=resting(d)
 base=np.array(src);skin=(base[:,:,0].astype(int)>base[:,:,2].astype(int)+25)&(base[:,:,0].astype(int)>base[:,:,1].astype(int)+15)
 out=Image.new('RGBA',(192,256))
 aa=[]
 if rig.profile:
  for i,skeleton in enumerate(arms):
   if i==near:
    aa.append(arm(limb_im(rig.arms[0]),skeleton))
   else:
    s,e,w=skeleton
    u=v(w)-v(e);q=np.clip(scalar(e,w),0,1)[:,:,None]
    m=(np.linalg.norm(XY-(v(e)+q*u),axis=2)<8)&(yy>e[1]-5)&skin
    aa.append(arm(paint_mask(src,m.astype(float)),skeleton))
 else:
  aa=[arm(limb_im(seg),seg.j)for seg in rig.arms]
 if near>=0:out.alpha_composite(aa[1-near])
 elif d=='n':
  for a in aa:out.alpha_composite(a)
 for seg in rig.legs[::-1]:out.alpha_composite(leg(limb_im(seg),seg.j,d))
 out.alpha_composite(torso(rig.body,d,p,n))
 if near>=0:out.alpha_composite(aa[near])
 elif d=='s':
  for a in aa:out.alpha_composite(a)
 # Cover any extra silhouette of the overlapping neutral foot too.
 arr=np.array(out)
 fill=(yy>min(z[2][1] for z in legs)-9)&(base[:,:,3]>25)&(arr[:,:,3]<base[:,:,3])
 arr[fill,:3]=(0,0,255);arr[fill,3]=base[fill,3]
 return Image.fromarray(arr)

def tag_rigs():
 for d,rig in RIGS.items():
  for seg in {id(s):s for s in rig.arms}.values():seg.tex=imp_base(arm(limb_im(seg),seg.j))
  for seg in {id(s):s for s in rig.legs}.values():seg.tex=imp_base(leg(limb_im(seg),seg.j,d))
  rig.body=torso(rig.body,d,rig.pelvis,rig.neck)
 joint.dim=casts.dim=lambda im,_:im

def frame(z):
 group,d,i,j,idx=z
 if j==-1:im=neutral(d)
 elif group=='g':im=pose(d,j/40,bool(i))
 else:
  track=casts.BASIC[i]if group=='a'else TRACKS[i]
  t=(j/7*.64 if j<=7 else .64+(j-7)/4*.36)if group=='a'else j/9
  if t<=0 or t>=1:im=neutral(d)
  else:im=casts.animated(d,track,t)[0]
 c=Image.new('RGBA',(192,262));c.alpha_composite(im.crop((0,0,192,262)))
 return group,idx,c.resize((WIDTH,HEIGHT),Image.Resampling.LANCZOS).tobytes()

FOLDERS={'g':'mage-gait','a':'mage-combo','s':'mage-skills'}
@lru_cache(maxsize=3)
def atlas(g):
 folder=DIST/FOLDERS[g]
 return {int(f['filename']):(t['image'],f)for t in json.loads((folder/'atlas.json').read_text())['textures']for f in t['frames']}
@lru_cache(maxsize=9)
def image(p):return Image.open(p).convert('RGBA')
def base(g,i):
 name,f=atlas(g)[i];b=f['frame'];x,y,w,h=[b[k]for k in('x','y','w','h')]
 o=f['spriteSourceSize'];size=f['sourceSize']
 im=Image.new('RGBA',(size['w'],size['h']))
 im.paste(image(DIST/FOLDERS[g]/name).crop((x,y,x+w,y+h)),(o['x'],o['y']))
 return im.resize((WIDTH,HEIGHT),Image.Resampling.LANCZOS)

COLORS=np.asarray([[94,79,66],[94,64,47],[121,79,88],[86,65,56]])
def recolor(body,mat):
 b=np.array(body,dtype=float);m=np.array(mat,dtype=float)
 r,g,bl,al=np.moveaxis(m,-1,0)
 cream=np.minimum.reduce([r,g,bl])
 labels=[g-cream,bl-cream,r-cream,cream]
 skin=b[:,:,0]-b[:,:,2]>20
 val=b[:,:,:3]@np.array([.30,.55,.15])
 tone=np.where(skin,np.clip((val-147)*.40,-37,38),np.clip((val-75)*.58,-29,36))
 y,x=np.mgrid[:HEIGHT,:WIDTH]
 # Reflect a subtly woven fabric; preserve shade from the painted anatomy.
 texture=(((x*13+y*17+x*y)*11)%17-8)*.49
 for i,label in enumerate(labels):
  q=label/255
  coverage=np.minimum(b[:,:,3],m[:,:,3])*np.clip((q-.16)/.44,0,1)
  rgb=COLORS[i]+tone[:,:,None]+texture[:,:,None]
  if i==2:
   band=(q>.56)&(q<.74)&(coverage>235)
   rgb[band]=np.array([60,55,52])+tone[band,None]*.60
  yield Image.fromarray(np.uint8(np.clip(np.dstack((rgb,coverage)),0,255)))

class Compact:
 def __init__(self):self.num=0;self.recs=[];self.new()
 def new(self):
  self.im=Image.new('RGBA',(PAGE,PAGE));self.x=self.y=self.max=0
 def add(self,im):
  a,b,c,d=im.getbbox() or (0,0,1,1);w,h=c-a,d-b
  if self.x+w+2>PAGE:self.x=0;self.y+=self.max;self.max=0
  if self.y+h+2>PAGE:self.flush()
  x,y=self.x+1,self.y+1
  self.im.paste(im.crop((a,b,c,d)),(x,y))
  self.recs.append(struct.pack('<7H',self.num,x,y,w,h,a,b))
  self.x+=w+2;self.max=max(self.max,h+2)
 def flush(self):
  if not self.y+self.max:return
  self.im.crop((0,0,PAGE,self.y+self.max)).save(OUT/f'page-{self.num}.webp',quality=61,alpha_quality=75,method=4)
  self.num+=1;self.new()

def main():
 OUT.mkdir(parents=True,exist_ok=True)
 jobs=[('g',d,0,-1,i)for i,d in enumerate(D)]
 jobs += [('g',d,fast,j,8+(i*2+fast)*40+j)for i,d in enumerate(D)for fast in(0,1)for j in range(40)]
 jobs += [('a',d,i,j,(n*3+i)*12+j)for n,d in enumerate(D) for i in range(3)for j in range(12)]
 jobs += [('s',d,i,j,(i*8+n)*10+j)for i in range(15)for n,d in enumerate(D)for j in range(10)]
 for d in D:neutral(d)
 tag_rigs()
 pack=Compact()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for g,i,data in pool.map(frame,jobs,chunksize=8):
   src=base(g,i)
   for art in recolor(src,Image.frombytes('RGBA',(WIDTH,HEIGHT),data)):pack.add(art)
 pack.flush()
 records=base64.b64encode(b''.join(pack.recs)).decode()
 (R/'js/characters/mageWardrobeFrames.js').write_text('export const MAGE_WARDROBE_PAGES='+str(pack.num)+';\nexport const mageWardrobeFrames='+json.dumps(records)+';\n')
 print(len(jobs),'poses',len(pack.recs),'garments',pack.num,'pages')
if __name__=='__main__':main()
