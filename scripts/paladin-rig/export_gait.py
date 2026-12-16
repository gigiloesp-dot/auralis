'''Pack the approved female Paladin body and 8-direction grounded poses.'''
import base64,json,struct
from concurrent.futures import ProcessPoolExecutor
from paladin_rig import *
P=Path(__file__).resolve().parent
R=P.parents[1]
ASSET=R/'assets/actors/heroes/base'
DIR=ASSET/'paladin-gait'
SIZE=1536
N=40
AUTO=12
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
NEAR=dict(e=0,w=0,se=0,sw=1,s=-1,n=-1,ne=1,nw=0)
ORDER=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle']
def painted_socket(d,arms,legs,neck,hip,neutral=False):
 right=RIGHT[d]
 if neutral and d=='w': right=0
 pack=[neck+v((0,-28)),neck,hip]
 pack.extend(v(arms[i][k]) for k in ('shoulder','elbow','hand') for i in (right,1-right))
 pack.extend(v(legs[i][k]) for k in ('hip','knee','toe','ankle') for i in (right,1-right))
 return (np.asarray(pack)-v((96,246)))
def neutral(d):
 i=D.index(d);hip,neck,_,_,_,legs,arms=J[d]
 return ART.crop((i*192,0,(i+1)*192,256)).convert('RGBA'),painted_socket(d,
  [dict(zip(('shoulder','elbow','hand'),a)) for a in arms],
  [dict(zip(('hip','knee','ankle','toe'),z)) for z in legs],v(neck),v(hip),True)
def attack(d,index,p):
 rig=RIGS[d];dx=rig.dx;near=NEAR[d];right=RIGHT[d]
 wind=float(ease(p/.32));hit=float(ease((p-.32)/.32));recover=float(1-ease((p-.68)/.31))
 reach=hit*recover
 hip=rig.pelvis+v((dx*(2.15 if index==2 else 1.8)*reach,1.3*reach));lean=dx*.045*reach
 move=lambda j:hip+rotate(j-rig.pelvis,lean)
 aa=[];arms=[];legs=[];ll=[]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;off=rig.armOffsets[i]
  S=move(s)+off
  sword=i==right
  frontSign=dx if abs(dx)>.12 else (1 if S[0]<96 else -1)*.52
  # The arm lengths stay attached to the sockets. Only a short angle
  # moves the hands through low-to-high, high-to-low, and inward-to-outward.
  if sword and index<2:
   v0,v1=(.23,1.78) if index==0 else (1.62,.39)
   upper=-frontSign*(v0*wind+(v1-v0)*hit)*recover
   flex=-frontSign*((.18 if index==0 else .35)*wind+(.50 if index==0 else -.17)*hit)*recover
  elif index==2 and not sword:
   pushSign=frontSign if abs(dx)>.12 else -frontSign
   upper=-pushSign*(-.30*wind+1.78*hit)*recover
   flex=pushSign*(.52*wind-.65*hit)*recover
  else:
   upper=-frontSign*.18*wind*recover
   flex=-frontSign*.25*wind*recover
  E=S+rotate(e-s,upper)
  F=E+rotate(f-e,upper+flex)
  im=seg.draw([S,E,F]);aa.append(dim(im,.87) if rig.profile and i else im)
  arms.append(dict(shoulder=S,elbow=E,hand=F))
 for i,seg in enumerate(rig.legs):
  h,k,a,t=seg.j;off=rig.legOffsets[i]
  coords=[h+off+v((dx*1.3,1.3))*reach,k+off+v((dx*(1.9 if i==right else -1.6),0))*reach,a+off,t+off]
  im=seg.draw(coords)
  ll.append(dim(im,.88) if rig.profile and i else im)
  legs.append(dict(zip(('hip','knee','ankle','toe'),coords)))
 im=Image.new('RGBA',(W,H))
 if near!=-1:im.alpha_composite(aa[1-near])
 elif d=='n':
  for a in aa:im.alpha_composite(a)
 for l in ll[::-1]:im.alpha_composite(l)
 im.alpha_composite(rig.torso(hip,lean,0))
 if near!=-1:im.alpha_composite(aa[near])
 elif d=='s':
  for a in aa:im.alpha_composite(a)
 return im,painted_socket(d,arms,legs,move(rig.neck),hip)
def frame(z):
 role,d,k,fast=z
 if role=='idle':return neutral(d)
 if role=='attack':return attack(d,k//AUTO,(k%AUTO)/(AUTO-1))
 im,p=pose(d,k/N,fast,True)
 m=RIGS[d];hip=(v(p['legs'][0]['hip'])+v(p['legs'][1]['hip']))*.5
 h=hip-m.pelvis
 return im,painted_socket(d,p['arms'],p['legs'],m.neck+h*v((.75,.84)),hip)
class Atlas:
 def __init__(self):self.pages=[];self.new()
 def new(self):
  self.image=Image.new('RGBA',(SIZE,SIZE));self.x=self.y=self.row=0;self.frames=[]
 def add(self,name,im):
  a,b,c,d=im.getbbox() or (0,0,1,1);w,h=c-a,d-b
  if self.x+w+2>SIZE:self.x=0;self.y+=self.row;self.row=0
  if self.y+h+2>SIZE:self.flush()
  x,y=self.x+1,self.y+1
  self.image.paste(im.crop((a,b,c,d)),(x,y))
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=im.width,h=im.height),spriteSourceSize=dict(x=a,y=b,w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
  self.x+=w+2;self.row=max(self.row,h+2)
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp';h=self.y+self.row
  self.image.crop((0,0,SIZE,h)).save(DIR/name,quality=79,alpha_quality=100,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',scale=1,size=dict(w=SIZE,h=h),frames=self.frames));self.new()
def render(task):
 im,points=frame(task)
 canvas=Image.new('RGBA',(192,262));canvas.alpha_composite(im.crop((0,0,192,262)))
 return canvas.resize((96,131),Image.Resampling.LANCZOS).tobytes(),np.asarray(np.round(points*4),dtype='<i2').tobytes()
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 native=ART.copy();names={'idle/'+d:{'frame':dict(x=i*192,y=0,w=192,h=256)} for i,d in enumerate(D)}
 native.save(ASSET/'paladin-registered.png',optimize=True)
 (ASSET/'paladin-registered.json').write_text(json.dumps({'frames':names},separators=(',',':'))+'\n')
 portrait=ART.crop((2*192+62,44,2*192+133,115)).resize((128,128),Image.Resampling.LANCZOS)
 portrait.save(R/'assets/portraits/paladin-registered.webp',quality=90)
 tasks=[('idle',d,0,False) for d in D]+[('attack',d,k,False) for d in D for k in range(3*AUTO)]+[('gait',d,k,fast)for d in D for fast in(False,True) for k in range(N)]
 a=Atlas();dat=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,b) in enumerate(pool.map(render,tasks,chunksize=4)):
   a.add(str(i),Image.frombytes('RGBA',(96,131),plain));dat+=b
 a.flush()
 (DIR/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (R/'js/characters/animations/paladinGaitFrames.js').write_text('export const paladinGaitFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(tasks),'registered female Paladin poses',len(a.pages),'pages')
if __name__=='__main__':main()
