"""Rebuild the approved Archer and refit the independent level-one garments."""
import os,sys,json,math,base64,re
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OUT=ROOT/'assets/actors/heroes/base'
DIR=OUT/'archer-new'
DIR.mkdir(exist_ok=True,parents=True)
os.chdir(HERE)
sys.path.insert(0,str(HERE.parent/'assassin-rig'))
from archer_gait_a import *
G=20
W2,H2=96,128
FLOOR=240
LANCZOS=Image.Resampling.LANCZOS
# The new body uses identical display scale and ground-relative dimensions.
# All action data imported below is presentation only, not impact/damage.
def anchors(file):
 txt=(ROOT/'js/characters/animations'/file).read_text()
 return np.asarray(json.loads(txt.split('=')[-1].strip().rstrip(';'))).reshape(-1,7,2)
SK=anchors('archerSkillPoseData.js')
CO=anchors('archerComboAtlasData.js')
BANK=dict(e=0,w=0,n=1,s=2,ne=3,nw=3,se=4,sw=4)
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
FR={'e':(1,0),'se':(.75,.49),'s':(0,1),'sw':(-.75,.49),'w':(-1,0),'nw':(-.75,-.49),'n':(0,-1),'ne':(.75,-.49)}
def joint(A,C,U,V,preferred):
 d=C-A;n=max(1e-6,norm(d));u=d/n
 n=min(n,U+V-.15);C=A+n*u
 k=(U*U-V*V+n*n)/(2*n)
 v0=v((-u[1],u[0]))
 sign=1 if (preferred-A)@v0>=0 else -1
 return A+u*k+sign*v0*sqrt(max(0,U*U-k*k)),C
def combat(d,role,index,k):
 rig=RIGS[d];f=v(FR[d]);side=f[0];right=RIGHT[d]
 near=0 if rig.profile else rig.near
 if rig.profile:right=0 if d=='e' else 1
 hold=1-right # keep the original shot grip and drawing hand
 bank=BANK[d];flip=-1 if d.endswith('w') else 1
 if role=='skill':
  pts=SK[(bank*15+index)*6+k];ref=SK[(bank*15+index)*6+5]
  offset=(pts-ref)*v((flip,1));strength=0 if k==5 else 1
  util=index in (1,3,8,11)
  loc=rig.pelvis+np.clip(offset[2]*.74,(-14,-10),(14,12))
  lean=side*np.clip(offset[1,0]*flip/160,-.13,.16)
 elif role=='combo':
  p=k/15;power=sin(pi*p)**1.15
  pts=CO[bank*32+index*16+k];ref=CO[bank*32+index*16]
  offset=(pts-ref)*v((flip,1));strength=min(1,p*9,(1-p)*9)
  loc=rig.pelvis+np.clip(offset[2]*.78,(-23,-10),(23,11));util=False
  lean=side*((.07 if index==0 else -.10)*power)
 else:
  p=k/15;strength=min(1,p*9,(1-p)*9);offset=np.zeros((7,2));loc=rig.pelvis+v((side*3*strength,1.3*strength));lean=side*.035*strength;util=False
 def trans(P):return loc+rotate(P-rig.pelvis,lean)
 image=Image.new('RGBA',(W,H));legs=[];legims=[];armims=[];arms=[]
 for i,seg in enumerate(rig.legs):
  h0,k0,a0,t0=seg.j;off=rig.legOffsets[i]
  A=h0+off+(loc-rig.pelvis);C=a0+off;roll=0
  guide=k0+off
  if role=='combo':
   if index==0:
    alpha=sin(pi*k/15)**1.18
    rear=1 if rig.profile else (1 if f[0]>=0 else 0)
    if i==rear:C=C-f*19*alpha+v((0,-4*alpha*cos(2*pi*k/15)**2))
   elif i==(0 if rig.profile or f[0]>=0 else 1):
    alpha=sin(pi*k/15)**1.35
    C=C-f*14*alpha+v((0,-26*alpha))
    guide=guide+f*16*alpha
    # Keep the ankle neutral through the tuck, no forced plantar twist.
  elif role=='skill' and k!=5:
   dd=offset[(i if d in ('s','se','e','sw','w') else 1-i)+5]
   C=C+np.clip(dd*.58,(-14,-15),(14,4))
  U,V=norm(k0-h0),norm(a0-k0)
  if rig.profile:
   K,C=joint(A,C,U,V,guide)
  else:
   # Front and rear views show foreshortening, not outward/inward bowing
   # of both knees. Keep each knee on its own side of the projected thigh.
   u=np.clip((U/(U+V)),.37,.60)
   bend=(k0-(h0+(a0-h0)*u))
   K=A+(C-A)*u+bend
   if role=='combo' and index==1:
    K+=f*(7*sin(pi*k/15)**1.35) if i==(0 if f[0]>=0 else 1) else 0

  T=C+rotate(t0-a0,roll)
  im=seg.draw([A,K,C,T])
  if rig.profile and i==1:im=dim(im,.88)
  legims.append((C[1]-(9 if rig.profile and i==1 else 0),im))
  legs.append(dict(hip=A,knee=K,ankle=C,toe=T))
 for i,seg in enumerate(rig.arms):
  s0,e0,h0=seg.j;off=rig.armOffsets[i]
  S=trans(s0)+off;rest=h0+off+loc-rig.pelvis
  forward=f*v((1,.47))
  if util:
   shift=(offset[3] if i!=hold else offset[4]).copy()
   if i==hold:dst=rest+np.clip(shift*.48,(-14,-25),(14,16))
   else:
    dst=rest+np.clip(shift*1.03,(-42,-62),(42,17))
    if k<5:
     accent=sin(pi*(k+1)/6)
     if index==3:dst+=v((4*np.sign(S[0]-rig.neck[0]),-26))*accent
     if index==8:dst+=(forward*19+v((0,-8)))*accent
     if index==11:dst+=(forward*23+v((0,-14)))*accent
  elif i==hold:
   offset_aim=(v((np.sign(S[0]-rig.neck[0])*10,-1)) if abs(side)<.1 else v((0,0)))
   dst=rest*(1-strength)+(S+forward*48+v((0,10))+offset_aim)*strength
   if role=='skill':dst+=np.clip(offset[4]*.50,(-13,-31),(13,19))
  else:
   if role=='skill':pull=float([.48,0,.42,0,.5,.65,.36,.4,0,.42,.35,0,.67,.28,.25][index])
   else:pull=.80*sin(pi*min(1,k/18)) if k<=10 else .10
   center=trans(rig.neck)
   dst=rest*(1-strength)+(center+forward*(19-24*pull)+v((0,23)))*strength
   if role=='skill':dst+=np.clip(offset[3]*.49,(-16,-31),(16,19))
  U,V=norm(e0-s0),norm(h0-e0)
  E,F=joint(S,dst,U,V,e0+off+v((-side*18,16)))
  im=seg.draw([S,E,F]);armims.append(dim(im,.85) if rig.profile and i==1 else im)
  arms.append(dict(shoulder=S,elbow=E,hand=F))
 if near!=-1:image.alpha_composite(armims[1-near])
 elif d=='n':
  for a in armims:image.alpha_composite(a)
 for _,im in sorted(legims,key=lambda a:a[0]):image.alpha_composite(im)
 image.alpha_composite(rig.torso(loc,lean,k/(16 if role!='skill' else 6)))
 if near!=-1:image.alpha_composite(armims[near])
 elif d=='s':
  for a in armims:image.alpha_composite(a)
 return image,dict(legs=legs,arms=arms,neck=trans(rig.neck),hips=loc,right=right)
def static(d):
 i=D.index(d);rig=RIGS[d]
 im=ATLAS.crop((i*192,0,(i+1)*192,256))
 arms=[dict(zip(('shoulder','elbow','hand'),[z+rig.armOffsets[j] for z in seg.j])) for j,seg in enumerate(rig.arms)]
 legs=[dict(zip(('hip','knee','ankle','toe'),[z+rig.legOffsets[j] for z in seg.j])) for j,seg in enumerate(rig.legs)]
 return im,dict(legs=legs,arms=arms,neck=rig.neck,hips=rig.pelvis,right=(0 if d=='e' else 1) if rig.profile else RIGHT[d])
def dress(im,p,d):
 arr=np.asarray(im).astype(float);r,g,b,a=np.moveaxis(arr,-1,0);Y,X=np.mgrid[:im.height,:im.width].astype(float)
 neck,hips=v(p['neck'])*.5,v(p['hips'])*.5
 gray=(r+g+b)/3;skin=(r-b>22)&(g-b>8)&(r>103)
 hair=(r>g*1.29)&(g>b*1.17)&(g<103)
 n=lambda s:np.clip(s,0,1)
 t=n((Y-neck[1])/max(1,hips[1]-neck[1]))
 axis=neck[0]+(hips[0]-neck[0])*t
 radius=np.interp(t,[0,.15,.46,.74,1],[8,14,13,9.5,12])*(.79 if d in ('w','e') else 1)
 def seg(A,B):
  dx,dy=B-A;u=n(((X-A[0])*dx+(Y-A[1])*dy)/max(.01,dx*dx+dy*dy))
  return (X-A[0]-u*dx)**2+(Y-A[1]-u*dy)**2,u
 arm=np.zeros_like(Y,bool);cuff=np.zeros_like(Y,bool)
 for poly in p['arms']:
  s,e,f=(v(poly[q])*.5 for q in ('shoulder','elbow','hand'))
  arm|=((seg(s,e)[0]<6)&(seg(s,e)[1]>.5))|(seg(e,f)[0]<10)
  D0,u=seg(e,f);cuff|=(D0<7)&(u>.49)&(u<.86)&skin&~hair
 torso=(Y>=neck[1]+2)&(Y<hips[1]+4)&(abs(X-axis)<radius)&~(arm&skin)&~hair
 vest=torso&(abs(X-axis)<radius*.78)&(t>.18)
 if d in ('e','se','s','sw','w'):vest&=~((abs(X-axis)<2.1)&(t<.37))
 pants=np.zeros_like(Y,bool);boots=np.zeros_like(Y,bool);line=np.zeros_like(Y,bool)
 legdata=[]
 for poly in p['legs']:
  h,k,c,f=(v(poly[q])*.5 for q in ('hip','knee','ankle','toe'))
  d0,u0=seg(h,k);d1,u1=seg(k,c);d2,u2=seg(c,f)
  legdata.append((np.minimum(np.minimum(d0,d1),d2),(d2<=d1)|(u1>.63),(u1>.60)&(u1<.73)))
 for i,(dist,lower,seam) in enumerate(legdata):
  zone=(dist<=legdata[1-i][0]+.001)&(Y>hips[1]-1)&~(arm&skin)&~hair
  pants|=zone&~lower;boots|=zone&lower;line|=zone&seam
 color=lambda rgb,m=.5:np.clip(np.asarray(rgb)+np.clip(gray-136,-54,63)[:,:,None]*m,0,255)
 shirt=np.where(vest[:,:,None],color([107,75,47],.53),color([214,185,143],.69))
 belt=torso&(abs(Y-(hips[1]+.5))<1)
 shirt[belt]=color([99,65,41],.48)[belt]
 if d not in ('n','nw','ne'):shirt[belt&(abs(X-axis)<1.2)]=[177,135,76]
 boot=color([119,73,43],.64);boot[line]=np.minimum(255,boot[line]+[19,13,9])
 pairs=((shirt,torso),(color([106,101,72],.50),pants&~torso),(boot,boots&~torso),(color([106,67,41],.50),cuff))
 result=[]
 for rgb,mask in pairs:
  out=np.uint8(np.dstack((rgb,np.where(mask,a,0))));out[out[:,:,3]<30]=0
  result.append(Image.fromarray(out))
 return result
def pose(t):
 role,d,i,k=t
 if role=='g':
  im,p=frame(d,k/G,bool(i),True);rig=RIGS[d]
  p.update(neck=rig.neck,hips=np.mean([v(a['hip']) for a in p['legs']],axis=0),right=(0 if d=='e' else 1) if rig.profile else RIGHT[d])
 elif role=='b':im,p=static(d)
 else:im,p=combat(d,role,i,k)
 native=im.crop((0,0,192,256));sm=native.resize((W2,H2),LANCZOS)
 # Capture exact measured painted grip and boot contacts.
 r=p['right'];h=v(p['hips']);n=v(p['neck']);mark=[n,(h+n)/2,h,p['arms'][r]['hand'],p['arms'][1-r]['hand'],p['legs'][r]['toe'],p['legs'][1-r]['toe']]
 offsets=np.asarray(mark)-[96,FLOOR]
 packed=np.int16(np.round(offsets.flatten()*4)).astype('<i2').tobytes()
 layers=dress(sm,p,d)
 return sm.tobytes(),[a.tobytes() for a in layers],packed
class Atlas:
 def __init__(self):self.pages=[];self.images=[];self.reset()
 def reset(self):
  self.size=1536;self.sheet=Image.new('RGBA',(self.size,self.size));self.x=self.y=self.row=0;self.frames=[]
 def add(self,name,im):
  rr=im.getbbox() or (0,0,1,1);a=im.crop(rr);w,h=a.size
  if self.x+w+2>self.size:self.x=0;self.y+=self.row;self.row=0
  if self.y+h+2>self.size:self.flush()
  x,y=self.x+1,self.y+1;self.sheet.paste(a,(x,y))
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=im.width,h=im.height),spriteSourceSize=dict(x=rr[0],y=rr[1],w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
  self.x+=w+2;self.row=max(self.row,h+2)
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp'
  height=self.y+self.row
  canvas=self.sheet.crop((0,0,self.size,height))
  canvas.save(DIR/name,quality=81,alpha_quality=75,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',size=dict(w=self.size,h=height),scale=1,frames=self.frames))
  self.reset()
 def close(self):
  self.flush()
  (DIR/'atlas.json').write_text(json.dumps({'textures':self.pages},separators=(',',':'))+'\n')
def main():
 tasks=[('b',d,0,0) for d in D]+[('g',d,i,k) for d in D for i in range(2) for k in range(G)]
 tasks+= [('normal',d,0,k) for d in D for k in range(16)]
 tasks+= [('combo',d,i,k) for d in D for i in range(2) for k in range(16)]
 tasks+= [('skill',d,i,k) for d in D for i in range(15) for k in range(6)]
 atlas=Atlas();static_sockets={};all_sockets=bytearray();gallery=[]
 with ProcessPoolExecutor(max_workers=7) as pool:
  for f,(b,l,socket) in enumerate(pool.map(pose,tasks,chunksize=4)):
   role,d,i,k=tasks[f];body=Image.frombytes('RGBA',(W2,H2),b)
   assert body.getbbox()
   name=str(f);atlas.add(name,body);all_sockets+=socket
   for slot,payload in zip(('chest','pants','boots','gloves'),l):
    layer=Image.frombytes('RGBA',(W2,H2),payload);atlas.add(slot+'/'+name,layer)
   if (role=='g' and i==1 and k==5) or (role=='combo' and d in ('e','n','se','w') and k==10) or (role=='skill' and d in ('e','s') and k==2) or role=='b':
    sample=body.copy()
    for payload in l:sample.alpha_composite(Image.frombytes('RGBA',(W2,H2),payload))
    gallery.append((tasks[f],sample))
   if f%100==0:print(f,flush=True)
 atlas.close()
 grid=Image.new('RGB',(960,math.ceil(len(gallery)/10)*145),'#2d362e');ink=ImageDraw.Draw(grid)
 for n0,(label,im) in enumerate(gallery):
  x=n0%10*96;y=n0//10*145
  grid.paste(im,(x,y),im);ink.text((x+10,y+125),'/'.join(map(str,label[:3])),fill='#ecd6b6')
 grid.save('/tmp/auralis-archer-replace-qa.jpg',quality=92)
 (ROOT/'js/characters/animations/archerRefreshData.js').write_text('export const archerRefreshSockets='+json.dumps(base64.b64encode(all_sockets).decode())+';\n')
 # The native atlas is used in Character, equipment preview and as fallback.
 native=Image.new('RGBA',(1536,1024));info={}
 for j,bank in enumerate(('idle','run-a','run-b','attack')):
  for i,d in enumerate(D):
   if j==0:tile,_=static(d)
   elif j==3:tile,_=combat(d,'normal',0,8)
   else:tile,_=frame(d,(j-1)*.5,False,True)
   x,y=i*192,j*256;native.paste(tile.crop((0,0,192,256)),(x,y))
   info[bank+'/'+d]={'frame':{'x':x,'y':y,'w':192,'h':256}}
 native.save(OUT/'archer.png',optimize=True)
 (OUT/'archer.json').write_text(json.dumps({'frames':info},separators=(',',':'))+'\n')
 portrait=ATLAS.crop((2*192+57,49,2*192+142,135)).resize((128,128),LANCZOS)
 (ROOT/'assets/portraits').mkdir(parents=True,exist_ok=True)
 portrait.save(ROOT/'assets/portraits/archer-new.webp',quality=90)
 print(len(tasks),'registered body poses',len(atlas.pages),'pages',flush=True)
if __name__=='__main__':main()
