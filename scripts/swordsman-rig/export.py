"""Pack approved Swordsman posing into the shared game's visual registries."""
import os,sys,struct,base64,json
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
P=Path(__file__).resolve().parent
R=P.parents[1]
OUT=R/'assets/actors/heroes/base'
DIR=OUT/'swordsman'
os.chdir(P)
sys.path.insert(0,str(P.parent/'assassin-rig'))
from swordsman_rig import *
from PIL import ImageDraw
from scipy.ndimage import gaussian_filter
D0=RIGS
N=40
FIELDS=('head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle')
FLOOR=[248,247,247,247,248,247,246,247]
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
NEAR=dict(e=0,w=0,se=0,sw=1,s=-1,n=-1,ne=1,nw=0)
START=Path(sys.argv[1]) if len(sys.argv)>1 else None
class Atlas:
 def __init__(self):self.pages=[];self.reset()
 def reset(self):
  self.c=Image.new('RGBA',(1536,1536));self.x=self.y=self.row=0;self.frames=[]
 def add(self,name,im):
  rect=im.getbbox() or (0,0,1,1);a=im.crop(rect);w,h=a.size
  if self.x+w+2>1536:self.x=0;self.y+=self.row;self.row=0
  if self.y+h+2>1536:self.flush()
  x,y=self.x+1,self.y+1;self.c.paste(a,(x,y))
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=im.width,h=im.height),spriteSourceSize=dict(x=rect[0],y=rect[1],w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
  self.x+=w+2;self.row=max(self.row,h+2)
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp'
  h=self.y+self.row;self.c.crop((0,0,1536,h)).save(DIR/name,quality=80,alpha_quality=78,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',size=dict(w=1536,h=h),scale=1,frames=self.frames));self.reset()
 def close(self):
  self.flush();(DIR/'atlas.json').write_text(json.dumps({'textures':self.pages},separators=(',',':'))+'\n')
def neutral(d):
 rig=D0[d];pel,neck,near,fx,dep,legs,arms=J[d]
 return dict(legs=[dict(zip(('hip','knee','ankle','toe'),[v(x) for x in z])) for z in legs],
 arms=[dict(zip(('shoulder','elbow','hand'),[v(x) for x in z])) for z in arms])
def sockets(d,p,static=False):
 rig=D0[d];right=(0 if d=='e' else 1) if rig.profile and not static else RIGHT[d]
 if d=='w' and static:right=0 # right hand is the far side in this view
 arm=p['arms'];leg=p['legs'];hip=(v(leg[0]['hip'])+v(leg[1]['hip']))*.5
 ns=v(rig.neck)+(hip-v(rig.pelvis))*v((.9,.75))
 if static:ns=v(rig.neck);hip=v(rig.pelvis)
 return dict(zip(FIELDS,[ns+v((0,-28)),ns,hip]+[v(arm[i][k]) for k in ('shoulder','elbow','hand') for i in (right,1-right)]+[v(leg[i][k]) for k in ('hip','knee','toe','ankle') for i in (right,1-right)]))
def action(d):
 rig=D0[d];side=rig.dx;near=NEAR[d];right=(0 if d=='e' else 1) if rig.profile else RIGHT[d]
 im=Image.new('RGBA',(W,H));hip=v(rig.pelvis)+v((side*6,2));theta=side*.09
 def turn(P):return hip+rotate(P-rig.pelvis,theta)
 arms=[];arm_art=[];legs=[];leg_art=[]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;off=rig.armOffsets[i]
  angle=(-side*1.03 if i==right else side*.46)
  upper=turn(s)+off
  elbow=upper+rotate(e-s,angle)
  hand=elbow+rotate(f-e,angle-side*.32 if i==right else angle-side*.62)
  painting=seg.draw([upper,elbow,hand])
  if rig.profile and i==1:painting=dim(painting,.85)
  arm_art.append(painting);arms.append(dict(shoulder=upper,elbow=elbow,hand=hand))
 for i,seg in enumerate(rig.legs):
  h,k,ankle,toe=seg.j;off=rig.legOffsets[i]
  joints=[h+off+v((side*4,2)),k+off+v((side*(7 if i==right else -5),0)),ankle+off+v((side*(9 if i==right else -6),0)),toe+off+v((side*(9 if i==right else -6),0))]
  tile=seg.draw(joints)
  if rig.profile and i==1:tile=dim(tile,.88)
  leg_art.append(tile);legs.append(dict(zip(('hip','knee','ankle','toe'),joints)))
 if near!=-1:im.alpha_composite(arm_art[1-near])
 elif d=='n':
  for a in arm_art:im.alpha_composite(a)
 for a in leg_art[::-1]:im.alpha_composite(a)
 im.alpha_composite(rig.torso(hip,theta,0))
 if near!=-1:im.alpha_composite(arm_art[near])
 elif d=='s':
  for a in arm_art:im.alpha_composite(a)
 return im,dict(arms=arms,legs=legs)
def arm_mask(body,p,side):
 sh,el,fi=[p[side+k] for k in ('Shoulder','Elbow','Hand')]
 a=Image.new('L',body.size);t=ImageDraw.Draw(a);q=sh*.38+el*.62
 t.line([tuple(q),tuple(el),tuple(fi)],fill=255,width=16,joint='curve')
 for x,y in (q,el,fi):t.ellipse((x-7,y-7,x+7,y+7),fill=255)
 r=body.copy();r.putalpha(ImageChops.multiply(r.getchannel('A'),a.filter(ImageFilter.GaussianBlur(.6))))
 return r
def generate(task):
 role,d,fast,k=task
 if role=='i':
  q=D.index(d);im=ATLAS.crop((q*192,0,(q+1)*192,256));p=neutral(d)
 elif role=='a':im,p=action(d)
 else:im,p=pose(d,k/N,fast,True)
 b=sockets(d,p,role=='i')
 canvas=Image.new('RGBA',(192,262));canvas.alpha_composite(im.crop((0,0,192,262)))
 masks=[arm_mask(canvas,b,s) for s in ('right','left')]
 def small(img):return img.resize((96,131),Image.Resampling.LANCZOS).tobytes()
 vals=np.array([b[k] for k in FIELDS])-[96,FLOOR[D.index(d)]]
 return small(canvas),[small(x) for x in masks],np.int16(vals.ravel()*4).astype('<i2').tobytes()
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 tasks=[(b,d,False,0) for b in ('i','a') for d in D]+[('g',d,r,k) for d in D for r in(False,True) for k in range(N)]
 a=Atlas();dat=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,masks,b) in enumerate(pool.map(generate,tasks,chunksize=4)):
   from_bytes=lambda x:Image.frombytes('RGBA',(96,131),x)
   a.add(str(i),from_bytes(plain))
   for side,payload in zip(('right','left'),masks):
    a.add(side+'/'+str(i),from_bytes(payload))
   dat+=b
   if i%100==0:print(i,flush=True)
 a.close()
 (R/'js/characters/animations/swordsmanFrames.js').write_text('export const swordsmanData='+json.dumps(base64.b64encode(dat).decode())+';\n')
 native=Image.new('RGBA',(1536,1024));info={}
 for j,bank in enumerate(('idle','run-a','run-b','attack')):
  for i,d in enumerate(D):
   if j==0:tile=ATLAS.crop((i*192,0,(i+1)*192,256))
   elif j==3:tile,_=action(d)
   else:tile,_=pose(d,(j-1)*.5,j==2,True)
   x,y=i*192,j*256;native.paste(tile.crop((0,0,192,256)),(x,y))
   info[bank+'/'+d]={'frame':{'x':x,'y':y,'w':192,'h':256}}
 native.save(OUT/'warrior-registered.png',optimize=True)
 (OUT/'warrior-registered.json').write_text(json.dumps({'frames':info},separators=(',',':'))+'\n')
 portrait=ATLAS.crop((2*192+62,45,2*192+135,118)).resize((128,128),Image.Resampling.LANCZOS)
 portrait.save(R/'assets/portraits/warrior-registered.webp',quality=90)
 print(len(tasks),'registered body poses',len(a.pages),'pages')
if __name__=='__main__':main()
