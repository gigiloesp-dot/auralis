"""Frame retargeting on the approved paladin concept, without touching game files."""
import os,sys
from pathlib import Path
RIGROOT=Path(__file__).resolve().parent
sys.path.extend([str(RIGROOT.parent/'swordsman-rig'),str(RIGROOT.parent/'assassin-rig')])
cwd=Path.cwd()
try:
 os.chdir(RIGROOT.parent/'swordsman-rig')
 from joint_renderer import *
finally:
 os.chdir(cwd)
from scipy.ndimage import distance_transform_edt
ART=Image.open(RIGROOT/'Auralis-paladin-base-8x-192x256.png').convert('RGBA')
# Screen-left then screen-right joints except for the duplicated profile limb.
J={
'e':((95,146),(97,77),0,1.0,0.,
     [((91,150),(86,185),(83,229),(105,242)),((102,149),(102,185),(96,221),(109,234))],
     [((91,94),(88,120),(96,153)),((107,94),(102,124),(111,153))]),
'se':((99,146),(95,79),0,.76,.35,
     [((86,150),(82,184),(74,229),(83,242)),((112,150),(106,181),(109,224),(124,237))],
     [((76,94),(68,120),(66,153)),((109,93),(119,121),(127,154))]),
's':((96,146),(96,78),-1,0.,.49,
     [((83,152),(80,185),(75,229),(74,242)),((110,152),(111,185),(117,228),(121,242))],
     [((75,93),(68,120),(59,155)),((116,93),(125,120),(132,155))]),
'sw':((97,147),(96,79),1,-.76,.35,
     [((84,151),(85,184),(86,226),(69,238)),((109,152),(110,185),(120,230),(109,242))],
     [((82,93),(75,120),(66,154)),((116,93),(124,121),(127,155))]),
'w':((96,146),(96,78),1,-1.0,0.,
     [((84,150),(93,184),(94,225),(79,236)),((102,151),(105,185),(105,230),(84,242))],
     [((83,94),(82,119),(79,150)),((99,94),(101,121),(93,153))]),
'nw':((97,148),(98,80),0,-.76,-.35,
     [((86,152),(87,187),(88,231),(70,240)),((111,152),(115,185),(119,227),(110,237))],
     [((84,95),(77,123),(65,154)),((116,94),(122,120),(126,152))]),
'n':((96,148),(97,80),-1,0.,-.49,
     [((82,152),(80,188),(76,232),(72,241)),((109,152),(111,188),(116,230),(119,241))],
     [((74,96),(68,123),(60,157)),((117,96),(124,124),(131,158))]),
'ne':((95,148),(96,80),1,.76,-.35,
     [((83,152),(76,187),(73,229),(82,237)),((106,152),(106,187),(106,231),(122,242))],
     [((75,94),(69,120),(65,153)),((107,94),(117,121),(126,154))]),
}
sideLeg={
 'e':[(72,141),(106,138),(109,157),(104,175),(98,188),(95,209),(95,223),(98,231),(108,237),(113,244),(74,247),(71,237),(75,225),(75,209),(72,199),(73,187),(77,167)],
 'w':[(85,141),(117,141),(117,160),(114,178),(114,190),(117,202),(117,222),(115,237),(114,247),(81,247),(78,242),(86,237),(94,230),(94,218),(95,204),(92,192),(92,176),(85,161)],
}
class Paladin(PoseRig):
 def __init__(self,index,d):
  self.d=d;pts,neck,self.near,self.dx,self.depth,L,A=J[d]
  self.pelvis=v(pts);self.neck=v(neck);self.profile=abs(self.dx)>.9
  src=ART.crop((index*192,0,(index+1)*192,256));data=np.array(src);self.size=src.size
  yy,xx=np.mgrid[:256,:192]
  r,g,b,alpha=np.moveaxis(data,-1,0).astype(float)
  skin=(alpha>24)&(r>g+15)&(g>b+6)&(r>b+25)
  coords=np.stack([xx,yy],axis=-1)
  def tube(a,b,w0,w1,begin=-.09,end=1.1):
   u=v(b)-v(a);t=((coords-v(a))@u)/(u@u)
   delta=coords-v(a)-np.clip(t,0,1)[:,:,None]*u
   wid=w0+(w1-w0)*np.clip(t,0,1)
   return ((delta**2).sum(axis=-1)<wid**2)&(t>begin)&(t<end)
  masks=[]
  for k,(s,e,w) in enumerate(A):
   if self.profile and k!=self.near:masks.append(np.zeros_like(xx,dtype=float));continue
   depthArm=(not self.profile and k!=self.near and self.near>=0)
   upper=tube(s,e,11.4 if not depthArm else 8.6,8.0 if not depthArm else 6.7,-.32,1.16)
   lower=tube(e,w,8.9 if not depthArm else 7.6,10.6 if not depthArm else 9.5,-.17,1.52)
   saddle=(upper|lower)&skin
   ids,_=label(saddle);hist=np.bincount(ids.ravel());hist[0]=0
   assert hist.max()>30,(d,k)
   m=binary_dilation(ids==hist.argmax(),iterations=1)*(alpha>3)
   masks.append(m.astype(float))
  union=np.maximum(*masks)
  if self.profile:
   rs,re,rw=A[1-self.near]
   # Far forearm only peeks out in the neutral artwork. Rebuild those
   # occluded pixels so a second idle wrist is not baked into the shorts.
   union=np.maximum(union,(tube(re,rw,7.5,9.,-.31,1.48)&skin).astype(float))
  al={k:Limb(paint_mask(src,m),A[k],[9],arm=True) for k,m in enumerate(masks) if np.any(m)}
  self.arms=([al[self.near]]*2 if self.profile else [al[0],al[1]])
  self.armOffsets=[v((0,0)),v((self.dx*9,-4))] if self.profile else [v((0,0)),v((0,0))]
  self.legOffsets=[v((0,0)),v((self.dx*8,-5))] if self.profile else [v((0,0)),v((0,0))]
  if self.profile:
   depth=localmask(src.size,sideLeg[d])*(1-union)*ease((yy-(pts[1]-1))/7)
   self.legs=[Limb(paint_mask(src,depth),L[self.near],[10,7])]*2
  else:
   self.legs=[]
   mid=np.interp(yy,[151,185,228,251],[(L[0][j][0]+L[1][j][0])/2 for j in (0,1,2,2)])
   for i,z in enumerate(L):
    m=ease((yy-(pts[1]-8))/10)*(xx<mid if i==0 else xx>=mid)*(1-union)
    self.legs.append(Limb(paint_mask(src,m),z,[10,7]))
  # Retain exact original face and hair. Close only the adjacent shoulder
  # and upper shorts patch that was hidden by the neutral static arm.
  centers=(neck[0],neck[0]+(2*self.dx),pts[0],pts[0])
  widths=(17,19,15,14) if self.profile else (28,24,20,23)
  cx=np.interp(yy,[85,109,130,157],centers)
  hw=np.interp(yy,[85,109,130,157],widths)
  outline=(abs(xx-cx)<=hw)&(yy>=88)&(yy<=pts[1]+8)
  keep=((yy<88)|(outline&(union<.5)))&(alpha>15)
  body=data.copy();body[:,:,3]=np.where(keep,alpha,0)
  for y in range(88,pts[1]+9):
   center=cx[y,0];half=hw[y,0]
   valid=np.flatnonzero((body[y,:,3]>165)&(abs(np.arange(192)-center)<=half))
   if not len(valid):continue
   for x in np.flatnonzero((abs(np.arange(192)-center)<=half-1)&(body[y,:,3]<120)):
    q=valid[np.argmin(abs(valid-x))]
    if alpha[y,x]<28 and abs(q-x)>=6:continue
    body[y,x]=body[y,q];body[y,x,3]=int(min(240,alpha[y,x]) if alpha[y,x]>42 else 180)
  if self.profile:
   for y in range(132,pts[1]+9):
    bx=np.arange(192)
    fabric=(body[y,:,3]>135)&(body[y,:,0]-body[y,:,2]<20)&(abs(bx-cx[y,0])<=hw[y,0])
    if not fabric.any():continue
    for x in np.flatnonzero((body[y,:,3]>20)&(body[y,:,0].astype(int)-body[y,:,2]>21)&(abs(bx-cx[y,0])<=hw[y,0])):
     q=np.flatnonzero(fabric);q=q[abs(q-x).argmin()]
     body[y,x,:3]=body[y,q,:3]
  self.body=Image.fromarray(body)
  self.body.putalpha(self.body.getchannel('A').filter(ImageFilter.GaussianBlur(.35)))
 def torso(self,center,lean,phase):
  # Compact bun follows the head, not an unrelated flexing braid.
  c,s=cos(lean),sin(lean);fx,fy=center;px,py=self.pelvis
  return self.body.transform((W,H),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
RIGS={d:Paladin(i,d) for i,d in enumerate(D)}
def pose(d,p,run,measure=False):return RIGS[d].frame(p,run,measure)
