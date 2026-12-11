"""Non-game pose preview. Animate the selected archer artwork with the
approved Assassin foot phases and timing, retaining her own measured joints."""
from PIL import Image,ImageDraw,ImageFilter,ImageChops
from scipy.ndimage import map_coordinates, gaussian_filter, label, binary_dilation
from scipy.interpolate import LinearNDInterpolator
from math import *
import numpy as np
from elf_side_rig import profile, foot as assassin_foot
from elf_axial_rig import skeleton as assassin_skeleton
W,H=224,262
D=('e','se','s','sw','w','nw','n','ne')
ATLAS=Image.open('Auralis-mechnik-sprite-8x.png').convert('RGBA')
# Anatomy in the approved native 192 × 256 sheet. Panes are in screen order;
# near marks the arm occluding the torso in the three-quarter/profile poses.
DATA={
'e': ((105,164),(111,105),0,1.0,0.0,
      [((101,165),(96,195),(86,231),(103,239)),((113,166),(108,195),(104,226),(131,234))],
      [((101,112),(96,144),(99,171)),((119,111),(122,142),(131,164))]),
'se':((107,164),(105,104),0,.76,.35,
       [((100,165),(94,196),(83,231),(97,239)),((119,164),(120,193),(118,226),(137,233))],
       [((93,112),(87,140),(82,171)),((122,113),(127,142),(137,165))]),
's': ((99,163),(99,104),-1,0.,.49,
       [((89,166),(86,193),(83,230),(84,239)),((110,166),(111,193),(115,230),(117,239))],
       [((80,111),(76,138),(68,169)),((118,111),(122,139),(129,169))]),
'sw':((91,163),(92,103),1,-.76,.35,
       [((83,165),(84,193),(84,226),(69,234)),((103,164),(103,195),(111,232),(105,240))],
       [((74,113),(70,140),(63,165)),((106,111),(111,141),(114,171))]),
'w': ((98,164),(91,104),1,-1.0,0.,
      [((89,164),(96,194),(106,228),(93,236)),((104,165),(99,194),(100,231),(79,240))],
      [((86,112),(83,142),(77,166)),((99,112),(94,144),(81,167))]),
'nw':((98,165),(101,105),0,-.76,-.35,
      [((90,166),(86,195),(85,230),(71,237)),((110,166),(112,194),(117,228),(108,235))],
      [((86,113),(81,140),(68,169)),((112,112),(115,141),(120,164))]),
'n': ((95,164),(95,104),-1,0.,-.49,
      [((84,166),(81,195),(77,230),(74,237)),((107,166),(107,194),(110,229),(114,237))],
      [((80,112),(74,140),(64,168)),((112,112),(117,140),(127,169))]),
'ne':((91,164),(91,106),1,.76,-.35,
      [((80,166),(75,195),(73,225),(81,233)),((101,165),(100,194),(99,230),(114,239))],
      [((75,113),(70,140),(66,163)),((103,113),(108,142),(119,169))]),
}
def v(x):return np.array(x,float)
def ease(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def rotate(X,a):c,s=cos(a),sin(a);return np.asarray(X)@np.array([[c,s],[-s,c]])
def ang(p):return atan2(p[1],p[0])
def norm(p):return float(np.linalg.norm(p))
def clip_mask(m):return Image.fromarray(np.uint8(np.clip(m,0,1)*255+.5)).filter(ImageFilter.GaussianBlur(.42))
def localmask(size,poly):
 out=Image.new('L',size);ImageDraw.Draw(out).polygon(poly,fill=255);return np.array(out)/255
def paint_mask(src,a):
 r=src.copy();r.putalpha(ImageChops.multiply(r.getchannel('A'),clip_mask(a)));return r
def imp_base(im):
 a=np.array(im,dtype=np.float32)/255
 a[:,:,:3]*=a[:,:,3:]
 return a
def dim(im,m):
 if m==1:return im
 a=np.array(im).copy();a[:,:,:3]=np.uint8(a[:,:,:3]*m);return Image.fromarray(a)
class Limb:
 def __init__(self,img,j,blend,arm=False):
  self.j=[v(x) for x in j];self.tex=imp_base(img);self.arm=arm
  b=img.getbbox();assert b
  xx,yy=np.meshgrid(np.arange(b[0]-3,b[2]+4,2.),np.arange(b[1]-3,b[3]+4,2.))
  self.rest=np.column_stack([xx.ravel(),yy.ravel()])
  self.axes=[(b-a)/norm(b-a) for a,b in zip(self.j,self.j[1:])]
  weights=[]
  for k in range(1,len(self.j)-1):
   along=(self.rest-self.j[k])@self.axes[k-1]
   weights.append(ease((along+blend[k-1])/(2*blend[k-1])))
  self.ws=[1-weights[0],weights[0]] if len(weights)==1 else [1-weights[0],weights[0]*(1-weights[1]),weights[0]*weights[1]]
  self.sourceBottom=b[3]
 def draw(self,j,out=None):
  result=np.zeros_like(self.rest)
  for k,(a,b,axis,weight) in enumerate(zip(j,j[1:],self.axes,self.ws)):
   n=b-a
   s=norm(n)/norm(self.j[k+1]-self.j[k])
   d=(self.rest-self.j[k])
   # Perspective is only allowed to change length along a bone's axis.
   # The transverse component (width of arm, shin, hand) is unchanged.
   d=d+np.outer(d@axis,axis)*(s-1)
   if self.arm:
    pt=j[1]
    d=(self.rest-self.j[1]);d=d+np.outer(d@axis,axis)*(s-1)
   else:pt=a
   move=rotate(d,ang(n)-ang(axis))+pt
   result+=move*weight[:,None]
  lo=np.maximum([0,0],np.floor(result.min(axis=0)).astype(int)-1)
  hi=np.minimum([W,H],np.ceil(result.max(axis=0)).astype(int)+2)
  xx0,yy0=lo;xx1,yy1=hi
  if xx1<=xx0 or yy1<=yy0:return Image.new('RGBA',(W,H))
  y,x=np.mgrid[yy0:yy1,xx0:xx1]
  pull=LinearNDInterpolator(result,self.rest,fill_value=-100)(np.stack([x,y],axis=-1))
  c=np.stack([map_coordinates(self.tex[:,:,i],(pull[:,:,1],pull[:,:,0]),order=1,mode='constant',cval=0,prefilter=False) for i in range(4)],axis=2)
  c[:,:,:3]/=np.maximum(.001,c[:,:,3:])
  data=np.uint8(np.clip(c*255,0,255))
  ids,nn=label(data[:,:,3]>54)
  if nn>1:
   count=np.bincount(ids.ravel());count[0]=0
   data[~binary_dilation(ids==count.argmax(),iterations=2)]=0
  out=Image.new('RGBA',(W,H));out.paste(Image.fromarray(data),tuple(lo));return out
# Hand paint crops per silhouette where the arm borders bare torso or braid.
ARMPOLY={
 'e': [[(90,107),(105,105),(110,112),(111,124),(106,136),(104,146),(104,154),(103,161),(110,169),(107,178),(96,180),(91,172),(92,157),(89,150),(87,140),(87,127),(89,114)],None],
 'se':[[(86,108),(99,107),(103,115),(99,123),(96,133),(93,144),(88,154),(88,163),(91,169),(87,177),(77,175),(73,167),(77,154),(77,145),(80,134),(81,121)],[(118,113),(128,114),(129,130),(131,140),(136,150),(140,159),(142,168),(138,173),(130,171),(130,163),(126,156),(121,148),(118,140),(117,128)]],
 's':[[(74,106),(85,106),(87,110),(84,120),(83,133),(79,144),(74,154),(72,162),(73,170),(70,175),(63,174),(61,168),(63,157),(64,147),(69,135),(70,124),(71,114)],[(111,106),(124,106),(128,111),(130,128),(131,139),(135,148),(137,160),(138,171),(133,175),(126,174),(125,168),(127,163),(123,151),(119,143),(116,133),(115,120),(112,114)]],
 'sw':[[(74,112),(82,111),(84,122),(82,135),(78,143),(74,151),(71,159),(70,168),(65,173),(58,171),(58,165),(61,157),(64,150),(65,142),(69,132),(72,118)],[(99,107),(109,104),(117,110),(120,124),(122,140),(122,151),(122,162),(126,173),(120,180),(112,178),(110,170),(111,163),(108,152),(105,142),(104,130),(101,120)]],
 'w':[None,[(91,107),(103,106),(108,114),(108,130),(105,141),(101,151),(94,159),(89,166),(89,171),(83,177),(73,175),(73,167),(79,158),(84,151),(89,139),(89,126),(90,115)]],
 'nw':[[(81,108),(92,107),(97,112),(98,120),(92,134),(91,142),(85,154),(79,165),(76,173),(69,178),(60,177),(59,171),(63,165),(67,157),(73,149),(75,142),(77,128),(78,116)],[(109,108),(120,110),(122,119),(123,136),(127,148),(128,156),(129,168),(124,174),(116,173),(114,167),(116,158),(114,149),(112,141),(108,131),(109,121)]],
 'n':[[(73,108),(85,106),(89,111),(86,121),(84,135),(80,145),(75,155),(71,164),(71,170),(68,176),(62,174),(58,170),(60,162),(63,155),(64,148),(68,138),(69,126),(70,116)],[(106,106),(117,107),(122,112),(123,127),(128,140),(132,150),(135,160),(136,170),(132,175),(124,175),(123,170),(124,163),(121,154),(116,146),(112,136),(110,124),(108,118)]],
 'ne':[[(70,109),(78,108),(81,114),(79,124),(74,134),(75,146),(72,155),(72,165),(70,173),(64,173),(63,167),(64,158),(64,148),(63,139),(66,127),(67,117)],[(96,108),(105,106),(110,112),(112,125),(111,138),(113,148),(119,159),(124,166),(125,173),(120,177),(113,176),(111,169),(107,161),(104,153),(101,145),(98,133),(96,123)]],
}
class PoseRig:
 def __init__(self,i,d):
  self.d=d;pts,neck,self.near,self.dx,self.depth,L,A=DATA[d];self.pelvis=v(pts);self.neck=v(neck)
  src=ATLAS.crop((i*192,0,(i+1)*192,256));src2=np.array(src);self.size=src.size
  yy,xx=np.mgrid[:256,:192];profile=abs(self.dx)>.9
  # Only skin belongs to the limb. Keep torso cloth and braid out of
  # its cutout, otherwise a swinging wrist drags fragments of the shirt.
  rr,gg,bb,aa=np.moveaxis(src2,-1,0).astype(float)
  skin=(rr>118)&(rr-bb>29)&(gg>bb+9)&(gg>rr*.51)&(aa>55)
  masksArm=[]
  origArm=[]
  for poly in ARMPOLY[d]:
   raw=localmask(src.size,poly) if poly else np.zeros((256,192))
   origArm.append(raw)
   cls=raw*skin
   if cls.any():
    lab,n=label(cls>0)
    vals=np.bincount(lab.ravel());vals[0]=0
    core=lab==vals.argmax()
    cls=binary_dilation(core,iterations=1)*(raw>0)
   masksArm.append(cls.astype(float))
  armsU=np.maximum.reduce(masksArm)
  legs=[]
  for k,g in enumerate(L):
   # The inverse warp preserves ankle thickness; determine the true visual
   # support edge from actual native pixels in the recorded foot region.
   hip,knee,ankle,toe=g
   if profile:
    if k==self.near:
     if d=='e':poly=[(85,160),(112,160),(116,168),(110,183),(107,194),(102,204),(100,225),(103,232),(121,238),(119,245),(80,245),(78,235),(80,219),(78,209),(80,199),(83,186),(86,174)]
     else:poly=[(82,160),(103,161),(106,171),(104,186),(101,198),(104,214),(103,229),(104,242),(64,244),(64,235),(78,229),(90,224),(87,208),(83,196),(79,182),(80,172)]
     mask=localmask(src.size,poly)
    else:mask=np.zeros((256,192))
   else:
    # Legs cross at the groin but are separate opaque islands at calf/sole.
    # Split the upper fabric locally following the measured knee roots.
    other=L[1-k];middle=np.interp(yy,[165,193,229,248],[(g[q][0]+other[q][0])/2 for q in (0,1,2,2)])
    mask=((yy>=hip[1]-8)&(xx<middle if k==0 else xx>=middle)).astype(float)*(1-armsU)
   mask*=1-armsU
   col,n=label((mask>0)&(aa>=95))
   if col.max():
    vals=np.bincount(col.ravel());vals[0]=0;mask=mask*binary_dilation(col==vals.argmax(),iterations=2)
   limb=paint_mask(src,mask)
   if mask.max()>0:legs.append((k,Limb(limb,g,[9,7])))
  self.arms=[]
  armMap={}
  for k,m in enumerate(masksArm):
   if m.max()>0:armMap[k]=Limb(paint_mask(src,m),A[k],[9],arm=True)
  gaze=1 if self.dx>0 else -1
  if profile:
   k=self.near;lk=legs[0][1]
   self.legs=[lk,lk];self.arms=[armMap[k],armMap[k]]
   self.legOffsets=[v((0,0)),v((6*gaze,-5))]
   self.armOffsets=[v((0,0)),v((14*gaze,-5))]
   excl=localmask(src.size,[(0,172),(192,172),(192,256),(0,256)])
  else:
   self.legs=[r for _,r in legs];self.arms=[armMap[k] for k in range(2)]
   self.legOffsets=[v((0,0)),v((0,0))];self.armOffsets=[v((0,0)),v((0,0))]
   excl=(yy>=174).astype(float)
  body_alpha=(1-excl)*(1-armsU)
  halfWidth=20 if profile else 25
  body_alpha*=((yy<118)|(abs(xx-pts[0])<halfWidth)|((rr<120)&(rr>1.3*gg)&(gg>1.16*bb)&(yy<162)))
  body=paint_mask(src,body_alpha)
  # Fill a small overlap behind the shoulders so a swinging arm cannot cut
  # an artificial hole through the vest silhouette.
  data=np.array(body);orig=np.array(src)
  for y in range(107,174):
   center=np.interp(y,[107,147,174],[neck[0],pts[0],pts[0]])
   half=10 if profile else 15 if abs(self.dx)>.1 else 17
   valid=np.where((data[y,:,3]>180)&(abs(np.arange(192)-center)<half))[0]
   if not len(valid):continue
   for x in range(max(0,int(center-half)),min(192,int(center+half))):
    if data[y,x,3]>90 or orig[y,x,3]<110:continue
    nearest=valid[np.argmin(abs(valid-x))]
    if abs(nearest-x)>9:continue
    data[y,x]=data[y,nearest];data[y,x,3]=int(orig[y,x,3]*.96)
  self.body=Image.fromarray(data)
  self.profile=profile
 def torso(self,center,lean,phase):
  c,s=cos(lean),sin(lean);fx,fy=center;px,py=self.pelvis
  p=self.body.transform((W,H),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
  # Small anchored sway in the dark hair only, below the base of the neck.
  if self.d!='s':
   rgba=np.array(p)
   yy,xx=np.mgrid[:H,:W]
   r,g,b,a=np.moveaxis(rgba,-1,0).astype(float)
   hair=((r>g*1.35)&(g>b*1.24)&(g<107)&(a>10)&(yy>109)&(yy<162))
   xhint=(95 if self.d=='n' else 111 if self.d in ('nw','w') else 83 if self.d in ('ne','e') else 78 if self.d=='se' else 110)
   hair&=abs(xx-xhint)<12
   shift=sin(2*pi*phase-.7)*1.3*ease((yy-109)/37)
   for ch in range(4):
    wave=map_coordinates(rgba[:,:,ch],(yy,xx-shift),order=1,mode='nearest',prefilter=False)
    rgba[:,:,ch]=np.where(hair,wave,rgba[:,:,ch])
   p=Image.fromarray(rgba)
  return p
 def frame(self,p,run,measure=False):
  profile=self.profile
  baseAnchors=[z.j for z in self.legs]
  height=1.30*cos(4*pi*p+.5) if run else .54*cos(4*pi*p+.5)
  sway=(.85 if run else .55)*sin(2*pi*p)
  loc=self.pelvis+v((sway*(1-abs(self.dx)),height))
  forward=self.dx if abs(self.dx)>.1 else 0
  lean=forward*((getattr(self,'leanRun',.102) if run else getattr(self,'leanWalk',.020))+(.008 if run else .006)*sin(2*pi*p))
  footSign=1 if self.dx>0 else -1
  offsets=[(p+i*.5)%1 for i in range(2)]
  (skeleton, h0)=assassin_skeleton(p,run)
  # Retain exact planted-hit phase and run-versus-walk cadence from the model.
  # Each woman's limb has its own measured lengths; trajectories are retargeted.
  T,st,travel,_,_=profile_fn(run)
  targets=[]
  for i,q in enumerate(offsets):
   hip,knee,ankle,toe=baseAnchors[i]
   if profile:
    ua,ar,contact,planted=assassin_foot(q,run)
    z=(contact[0]-111.)*getattr(self,'stepReach',.89);lift=(238-contact[1])*(getattr(self,'stepLiftRun',.91) if run else getattr(self,'stepLiftWalk',.91))
    footTilt=ar*footSign
    pivot=ankle-toe
    # Roll about the same heel → toe contact without changing foot length.
    heel=ankle+v((-4*footSign,self.legs[i].sourceBottom-ankle[1]-1))
    toeP=toe+v((1.6*footSign,2.5))
    phaseRoll=ease((q/st-.55)/.43) if planted else 0.62
    contactPivot=heel*(1-phaseRoll)+toeP*phaseRoll
    target=contactPivot+v((footSign*z,-lift))+rotate(ankle-contactPivot,footTilt)
    target=target+self.legOffsets[i]
   else:
    skHip,skK,skA,planted=skeleton[i]
    z=skA[0]*getattr(self,'axialReach',.91);lift=(skA[1]-12.8)*getattr(self,'axialLift',.89)
    target=ankle+v((self.dx*z,self.depth*z-lift*.90))
    footTilt=self.dx*(.055 if run else .032)*sin(2*pi*q)
   targets.append((target,footTilt,z,lift,planted))
  if profile:
   # Lower the pelvis only if required by fixed-length inverse kinematics.
   # The ankle follows the ground path and cannot pull the shin longer.
   for i,(target,_,_,_,_) in enumerate(targets):
    h,k,a,t=baseAnchors[i];L=norm(k-h)+norm(a-k)-1.0
    hx=h[0]+self.legOffsets[i][0]+loc[0]-self.pelvis[0]
    hy=h[1]+self.legOffsets[i][1]
    req=target[1]-sqrt(max(1,L*L-(target[0]-hx)**2))-hy
    loc[1]=max(loc[1],self.pelvis[1]+req)
  def body(point):return loc+rotate(point-self.pelvis,lean)
  legdraw=[];metrics=[]
  for i,(C,roll,z,lift,planted) in enumerate(targets):
   hip,knee,ankle,toe=baseAnchors[i]
   A=hip+self.legOffsets[i]+(loc-self.pelvis)
   U,V=norm(knee-hip),norm(ankle-knee)
   if profile:
    dv=C-A;length=norm(dv);assert length<U+V
    u=dv/length;v0=(U*U-V*V+length*length)/(2*length)
    sag=sqrt(max(0,U*U-v0*v0))
    K=A+u*v0+v((u[1],-u[0]))*footSign*sag
    assert abs(norm(K-A)-U)<1e-6 and abs(norm(C-K)-V)<1e-6
   else:
    skH,skK,skA,_=skeleton[i]
    kside=skK[0]*getattr(self,'axialKnee',.80);klev=(skK[1]-(12.8+30))*getattr(self,'axialKneeLift',.72)
    K=knee+v((self.dx*kside,self.depth*kside-klev*.76+height*.4))
    # Fore-and-aft travel foreshortens the projected shin, but does not scale
    # its actual physical width. Use the same sagittal skeleton as Assassin.
    if K[1]>C[1]-8:K[1]=C[1]-8
   toeP=C+rotate(toe-ankle,roll)
   layer=self.legs[i].draw([A,K,C,toeP])
   depth=C[1]+(2 if i==self.near else 0)
   if profile and i==1:layer=dim(layer,.88);depth-=12
   legdraw.append((depth,layer));metrics.append({'hip':A.tolist(),'knee':K.tolist(),'ankle':C.tolist(),'toe':toeP.tolist(),'planted':planted})
  arma=[];hands=[]
  for i,seg in enumerate(self.arms):
   S0,E0,F0=seg.j;off=self.armOffsets[i]
   ph=2*pi*(p+.5*i)
   wave=cos(ph-.48)
   if profile:
    S=body(S0)+off
    swing=footSign*wave*((getattr(self,'armRun',.51) if run else getattr(self,'armWalk',.31))*(1 if i==0 else getattr(self,'farArmFactor',1)))+lean
    flex=-footSign*(.64 if run else .39)
    E=S+rotate(E0-S0,swing)
    F=E+rotate(F0-E0,swing+flex)
    assert abs(norm(E-S)-norm(E0-S0))<1e-6 and abs(norm(F-E)-norm(F0-E0))<1e-6
   else:
    S=body(S0)
    swing=self.dx*wave*(.36 if run else .23)+lean
    flex=-self.dx*(.29 if run else .15)
    shortening=(.11 if run else .065)*max(0,self.depth*wave*2)
    if abs(self.dx)<.1:
     depthStep=self.depth*wave*2
     side=1 if S0[0]>self.neck[0] else -1
     bend=side*((.085 if run else .03)*depthStep)
     E=S+rotate(E0-S0,bend)*(1-.12*max(0,depthStep))+v((0,-2.1*depthStep if run else -depthStep))
     F=E+rotate(F0-E0,bend*.7)*(1-(.24 if run else .13)*max(0,depthStep))+v((0,-2.75*max(0,-depthStep) if run else -1.5*max(0,-depthStep)))
    else:
     E=S+rotate(E0-S0,swing)*(1-shortening)
     F=E+rotate(F0-E0,swing+flex)*(1-2*shortening)
   im=seg.draw([S,E,F]);hands.append({'shoulder':S.tolist(),'elbow':E.tolist(),'hand':F.tolist()})
   if profile and i==1:im=dim(im,.84)
   arma.append(im)
  out=Image.new('RGBA',(W,H))
  if profile:near=0
  else:near=self.near
  if near!=-1:out.alpha_composite(arma[1-near])
  elif self.d=='n':
   for a in arma:out.alpha_composite(a)
  for _,l in sorted(legdraw,key=lambda i:i[0]):out.alpha_composite(l)
  out.alpha_composite(self.torso(loc,lean,p))
  if near!=-1:out.alpha_composite(arma[near])
  elif self.d=='s':
   for a in arma:out.alpha_composite(a)
  return (out,{'legs':metrics,'arms':hands}) if measure else out
profile_fn=profile
def frame(d,p,run,measure=False):return RIGS[d].frame(p,run,measure)
