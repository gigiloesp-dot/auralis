from PIL import Image,ImageDraw,ImageFilter,ImageChops,ImageEnhance,ImageOps
from math import *
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import map_coordinates, label,binary_dilation
import numpy as np
from pathlib import Path
import json
W,H=224,262
FLOOR=238.0
HEAD=(100,87)
PIVOT=(99.,166.)
HIP=np.array((94.,166.));KNEE=np.array((93.,190.));ANKLE=np.array((85.,220.))
TOE=np.array((105.,231.));HEEL=np.array((79.,234.));SOLE=np.array((91.,236.5));TOEPAD=np.array((104.,235.))
SH=np.array((85.,119.));EL=np.array((79.,146.));HAND=np.array((91.,168.))
SRC=Image.open(Path(__file__).with_name('Auralis-elf-assassin-sprite-8x.png')).convert('RGBA').crop((0,0,192,256))
def v(x):return np.array(x,float)
def unit(a):return a/np.linalg.norm(a)
def rotate(X,t):
 c,s=cos(t),sin(t)
 return np.asarray(X)@np.array([[c,s],[-s,c]])
def wrap(x):return (x+pi)%(2*pi)-pi
def ease(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def angle(a):return atan2(a[1],a[0])
def shade(a,f):
 b=ImageEnhance.Brightness(a).enhance(f);b.putalpha(a.getchannel('A'));return b
def cut(img,points,blur=.55):
 m=Image.new('L',img.size);ImageDraw.Draw(m).polygon([tuple(x) for x in points],fill=255)
 r=img.copy();r.putalpha(ImageChops.multiply(img.getchannel('A'),m.filter(ImageFilter.GaussianBlur(blur))))
 return r
# Leg is one single silhouette: the mask excludes the original far foot
# which overlaps the upper rim of the near foot in the concept.
leg=cut(SRC,[(83,159),(99,160),(108,170),(103,183),(98,194),(95,207),
 (92,217),(92,223),(98,226),(111,229),(112,237),(104,240),
 (72,240),(68,232),(72,222),(73,215),(74,203),(75,196),(79,187),(84,180),(82,171)])
_ly,_lx=np.where(np.asarray(leg.getchannel('A'))>140)
FOOT_EDGE=np.stack([_lx[_ly>=223],_ly[_ly>=223]],axis=1)
arm=cut(SRC,[(81,105),(92,107),(96,115),(94,127),(89,134),(87,143),(87,151),
 (92,157),(98,164),(100,174),(93,180),(79,178),(76,173),(74,165),
 (73,155),(70,146),(68,139),(72,130),(73,118)])
# In the side pose the moving arm obscures the back edge of the body.
# Keep the head/hair exactly; fill only the hidden flank under the shoulder
# with the clothing/skin beside it, to avoid a static duplicate elbow.
core=cut(SRC,[(61,44),(140,44),(140,102),(115,108),(117,119),(120,125),
 (114,137),(115,146),(116,155),(117,162),(115,174),(106,173),(96,171),
 (86,170),(82,163),(82,153),(83,142),(81,131),(77,121),(75,107),(71,100),(59,95)])
a=np.asarray(core).copy()
o=np.asarray(SRC)
for yy in range(120,174):
 xa=82 if yy<157 else 83
 xb=96 if yy>=157 else 93
 for xx in range(xa,xb):
  w=min(1.,(xx-xa+1)*.39,(xb-xx)*.40,(yy-119)*.14)
  sourceX=min(113,99+(xx-xa)//2)
  near=o[yy,sourceX].astype(float)
  if near[3]>200 and a[yy,xx,3]>12:
   a[yy,xx,:3]=np.uint8(a[yy,xx,:3]*(1-w)+near[:3]*w*.93)
core=Image.fromarray(a)
class Limb:
 def __init__(self,img,joints,bounds,split,feather,far=1):
  self.joints=[v(x) for x in joints];self.count=len(self.joints)-1
  xyxy=bounds
  X,Y=np.meshgrid(np.arange(xyxy[0],xyxy[2]+2,2.),np.arange(xyxy[1],xyxy[3]+2,2.))
  self.rest=np.column_stack([X.ravel(),Y.ravel()])
  self.infl=np.zeros((len(self.rest),self.count))
  s1=ease((self.rest[:,1]-split[0]+feather[0])/(2*feather[0]))
  self.infl[:,0]=1-s1
  if self.count==2:self.infl[:,1]=s1
  else:
   s2=ease((self.rest[:,1]-split[1]+feather[1])/(2*feather[1]))
   self.infl[:,1]=s1*(1-s2);self.infl[:,2]=s2
  rgba=np.asarray(img,np.float32)/255
  rgba[:,:,:3]*=rgba[:,:,3:]*far
  self.tex=rgba
  self.bone_angles=[angle(b-a) for a,b in zip(self.joints,self.joints[1:])]
 def paint(self,new,foot_angle=None,elbow_volume=False):
  moved=np.zeros_like(self.rest)
  if elbow_volume:
   # The two rotation transforms share the same elbow pivot. Blend
   # their angles, not the rotated pixel coordinates: weighted raster
   # positions would shrink the biceps/forearm at every elbow bend.
   theta0=wrap(angle(new[1]-new[0])-self.bone_angles[0])
   theta1=wrap(angle(new[2]-new[1])-self.bone_angles[1])
   theta=theta0+self.infl[:,1]*wrap(theta1-theta0)
   v0=self.rest-self.joints[1];r0,r1=np.cos(theta),np.sin(theta)
   moved=np.column_stack([v0[:,0]*r0-v0[:,1]*r1,v0[:,0]*r1+v0[:,1]*r0])+new[1]
   if np.max(np.abs(np.linalg.norm(moved-new[1],axis=1)-np.linalg.norm(v0,axis=1)))>1e-8:raise ValueError('elbow volume changed')
  else:
   for i,start in enumerate(new[:-1]):
    th=foot_angle if i==2 and foot_angle is not None else wrap(angle(new[i+1]-start)-self.bone_angles[i])
    moved+=(rotate(self.rest-self.joints[i],th)+start)*self.infl[:,i,None]
  lo=np.maximum([0,0],np.floor(moved.min(axis=0)).astype(int)-2)
  hi=np.minimum([W,H],np.ceil(moved.max(axis=0)).astype(int)+3)
  Y,X=np.mgrid[lo[1]:hi[1],lo[0]:hi[0]]
  pull=LinearNDInterpolator(moved,self.rest,fill_value=-100)(np.stack([X,Y],axis=-1))
  col=np.stack([map_coordinates(self.tex[:,:,i],(pull[:,:,1],pull[:,:,0]),order=1,mode='constant',cval=0,prefilter=False) for i in range(4)],axis=2)
  col[:,:,:3]/=np.maximum(.001,col[:,:,3:])
  out=Image.new('RGBA',(W,H));out.paste(Image.fromarray(np.uint8(np.clip(col*255,0,255))),tuple(lo));return out

legs=[Limb(leg,[HIP,KNEE,ANKLE,TOE],(62,153,119,244),[190,220],[8,6],f) for f in (1,.81)]
arms=[Limb(arm,[SH,EL,HAND],(63,101,104,185),[146],[9],f) for f in (1,.75)]
UP,LOW=[np.linalg.norm(b-a) for a,b in zip([HIP,KNEE],[KNEE,ANKLE])]
UA,LA=np.linalg.norm(EL-SH),np.linalg.norm(HAND-EL)
def profile(fast):
 return (.472875,.54,72.,22.,14.) if fast else (.759,.63,52.,11.,6.)
def foot(p,fast):
 T,st,travel,lift,roll=profile(fast)
 reach=travel*st/2
 if p<st:
  u=p/st
  x=reach*(1-2*u)
  ar=radians(-5*(1-ease(u/.19)) + roll*ease((u-.66)/.34))
  # stationary support x; roll around a smooth heel -> mid-foot -> toe pivot
  pivot=HEEL+(SOLE-HEEL)*ease(u/.29)+(TOEPAD-SOLE)*ease((u-.58)/.42)
  fy=FLOOR
 else:
  u=(p-st)/(1-st)
  m=-travel*(1-st)
  x=reach*(-1+2*ease(u))+m*u*(1-u)*(1-2*u)
  ar=radians(roll*(1-u)-5*u+6*sin(2*pi*u))
  pivot=TOEPAD+(HEEL-TOEPAD)*ease(u)
  fy=FLOOR-lift*sin(pi*u)**1.5
 contact=v((111+x,fy))
 correction=max(rotate(FOOT_EDGE-pivot,ar)[:,1])
 result=contact+rotate(ANKLE-pivot,ar)-v((0.,correction))
 return result,ar,contact,p<st
def knee(hip,ank):
 delta=ank-hip; dist=np.linalg.norm(delta); u=delta/dist
 x=(UP*UP-LOW*LOW+dist*dist)/(2*dist);h=sqrt(max(0,UP*UP-x*x))
 return hip+x*u+h*v((u[1],-u[0]))
def rigid(image,pivot,target,r):
 c,s=cos(r),sin(r);x,y=target;a,b=pivot
 return image.transform((W,H),Image.Transform.AFFINE,(c,s,a-c*x-s*y,-s,c,b+s*x-c*y),Image.Resampling.BICUBIC)
def frame(p,fast,flip=False,measure=False):
 lt=[foot((p+i*.5)%1,fast) for i in range(2)]
 # Far leg changes only depth; both sides share identical length and tempo.
 depth=[(0.,0.),(2.2,-2.8)]
 hy=(168. if fast else 165.)+(1.6 if fast else .65)*cos(4*pi*p+.9)
 hx=110
 bound=UP+LOW-.9
 for i,(A,_,_,_) in enumerate(lt):
  A=A+depth[i];distx=A[0]-(hx+depth[i][0])
  hy=max(hy, A[1]-depth[i][1]-sqrt(max(1.,bound*bound-distx*distx)))
 tilt=(.113 if fast else .022)+(.011 if fast else .009)*sin(2*pi*p)
 target=v((hx+4.4,hy))
 def bp(j):return target+rotate(v(j)-PIVOT,tilt)
 layer=Image.new('RGBA',(W,H));limbs=[];metrics=[]
 for i,(A,ar,C,planted) in enumerate(lt):
  D=v(depth[i]);H0=v((hx,hy))+D;A=A+D;K=knee(H0,A)
  metrics.append((H0.tolist(),K.tolist(),A.tolist(),(C+D).tolist(),planted))
  limbs.append(legs[i].paint([H0,K,A,A+rotate(TOE-ANKLE,ar)],ar))
 armout=[]
 for i in range(2):
  ph=2*pi*(p+.5*i)
  shift=v((1.5,-1.7)) if i else v((0,0))
  S=bp(SH)+shift
  swing=-(.55 if fast else .31)*cos(ph-.45)
  E=S+v((UA*sin(swing),UA*cos(swing)))
  bend=swing+(.91 if fast else .53)
  H1=E+v((LA*sin(bend),LA*cos(bend)))
  assert abs(np.linalg.norm(E-S)-UA)<1e-8 and abs(np.linalg.norm(H1-E)-LA)<1e-8
  armout.append(arms[i].paint([S,E,H1],elbow_volume=True))
 for p0 in (limbs[1],armout[1],limbs[0],rigid(core,PIVOT,target,tilt),armout[0]):layer.alpha_composite(p0)
 if flip:layer=ImageOps.mirror(layer)
 return (layer,metrics) if measure else layer
