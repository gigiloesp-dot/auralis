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
ART=Image.open(RIGROOT/'mage-native.png').convert('RGBA')
J={
 'e':((96,145),(100,80),0,1.0,0.,[((94,149),(93,184),(89,232),(110,243)),((102,149),(101,184),(97,229),(114,239))],[((92,96),(92,122),(102,154)),((102,96),(103,124),(109,152))]),
 'se':((99,145),(100,82),0,.76,.35,[((87,149),(82,184),(81,231),(88,242)),((111,150),(102,184),(98,229),(112,238))],[((84,94),(76,123),(72,154)),((110,94),(116,122),(122,154))]),
 's':((96,145),(96,80),-1,0.,.49,[((86,149),(88,184),(86,231),(85,243)),((106,149),(103,184),(106,231),(109,243))],[((77,95),(74,122),(67,154)),((116,95),(118,122),(125,154))]),
 'sw':((99,146),(98,82),1,-.76,.35,[((88,149),(90,185),(95,230),(84,239)),((110,150),(110,184),(112,231),(102,243))],[((83,94),(77,123),(71,153)),((116,95),(120,123),(122,155))]),
 'w':((97,145),(92,80),1,-1.0,0.,[((91,149),(89,184),(93,232),(79,241)),((102,149),(100,184),(102,231),(82,243))],[((89,96),(88,122),(84,152)),((96,96),(96,123),(91,155))]),
 'nw':((99,145),(92,82),0,-.76,-.35,[((87,149),(90,185),(91,231),(79,243)),((107,150),(107,185),(112,232),(99,242))],[((79,95),(76,123),(70,153)),((110,95),(113,122),(114,151))]),
 'n':((96,145),(97,82),-1,0.,-.49,[((85,150),(86,185),(86,232),(84,243)),((107,150),(106,185),(106,232),(108,243))],[((78,95),(74,123),(66,153)),((116,95),(119,123),(126,153))]),
 'ne':((95,145),(98,82),1,.76,-.35,[((83,150),(82,184),(83,231),(97,239)),((100,150),(98,184),(100,232),(117,243))],[((80,95),(79,122),(76,151)),((109,95),(110,124),(119,154))]),
}
sideLeg={
 'e':[(83,140),(109,138),(109,160),(105,175),(101,188),(98,205),(98,222),(100,232),(113,238),(116,245),(80,246),(78,239),(82,226),(81,209),(79,198),(80,185),(82,168)],
 'w':[(79,141),(114,141),(113,161),(110,179),(111,197),(110,218),(110,241),(106,247),(71,247),(70,241),(79,238),(89,231),(91,214),(90,201),(88,188),(83,170),(78,156)],
}
class Mage(PoseRig):
 leanRun=.065; leanWalk=.012; stepReach=.83; stepLiftRun=.75; stepLiftWalk=.82
 armRun=.42; armWalk=.27; farArmFactor=.76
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
   upper=tube(s,e,10.2 if not depthArm else 8.0,7.3 if not depthArm else 6.2,-.32,1.16)
   lower=tube(e,w,7.7 if not depthArm else 7.0,9.1 if not depthArm else 8.3,-.17,1.52)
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
  # Native hips and planted foot contours extend behind the rotating joints.
  # At the seam neighboring masks overlap, instead of exposing a hole.
  if self.profile:
   legs_base=src.copy()
   # The near hand occupies part of the unanimated shorts. Repaint the
   # underlying cloth before separating it, so raising the leg reveals
   # fabric instead of a transparent hand-shaped cutout.
   lay=data.copy()
   top=(yy>=pts[1]-13)&(yy<pts[1]+19)&(abs(xx-(pts[0]-self.dx*1.6))<12)
   occluded=top&(union>.25)
   known=top&(~skin)&(alpha>115)&(union<.22)
   _,kn=distance_transform_edt(~known,return_indices=True)
   lay[occluded]=lay[kn[0][occluded],kn[1][occluded]]
   legs_base=Image.fromarray(lay)
   depth=np.maximum(1-union,occluded)*ease((yy-(pts[1]-13))/9)
   self.legs=[Limb(paint_mask(legs_base,depth),L[self.near],[10,7])]*2
  else:
   self.legs=[]
   mid=np.interp(yy,[151,185,228,251],[(L[0][j][0]+L[1][j][0])/2 for j in (0,1,2,2)])
   for i,z in enumerate(L):
    m=ease((yy-(pts[1]-14))/9)*(xx<mid if i==0 else xx>=mid)*(1-union)
    self.legs.append(Limb(paint_mask(src,m),z,[10,7]))
  # Keep the head, hair and torso in one paint layer. Retouch only arm
  # occlusion inside the chest, using a local 2-D neighborhood for shading.
  center=[neck[0], neck[0]+self.dx, pts[0],pts[0]]
  widths=(11,13,12,16) if self.profile else (19,17,14,18)
  cx=np.interp(yy,[88,101,130,148],center)
  hw=np.interp(yy,[88,101,130,148],widths)
  outline=(abs(xx-cx)<=hw)&(yy>=88)&(yy<=pts[1]+4)
  cloth=(~skin)&(alpha>34)&(yy<pts[1]+12)&(yy>=87)&(abs(xx-cx)<hw+7)
  hair=(yy<127)&(yy>84)&(abs(xx-neck[0])<27)&(r>77)&(r-g<42)&(g-b<17)&(~skin)
  keep=((yy<94)&(union<.35))|((cloth|hair|outline)&(union<.3))
  body=data.copy();body[:,:,3]=np.where(keep,alpha,0)
  style=(body[:,:,3]>165)&(yy>=92)&(yy<pts[1]+4)&(abs(xx-cx)<hw)&(~skin)
  _,ix=distance_transform_edt(~style,return_indices=True)
  hole=outline&(body[:,:,3]<125)&((alpha>45)|(abs(xx-cx)<hw-3))&(yy>=95)
  ref=gaussian_filter(body[:,:,:3].astype(float),(.47,.47,0))
  body[hole,:3]=np.uint8(ref[ix[0][hole],ix[1][hole],:])
  body[hole,3]=np.uint8(220+30*ease(hw[hole]-abs(xx[hole]-cx[hole])-1))
  body[:,:,3]=np.uint8(np.array(body[:,:,3],float)*(1-ease((yy-pts[1]-3)/8)))
  self.body=Image.fromarray(body)
  self.body.putalpha(self.body.getchannel('A').filter(ImageFilter.GaussianBlur(.35)))
 def torso(self,center,lean,phase):
  # The flowing silver hair stays anchored to the head and shoulders.
  c,s=cos(lean),sin(lean);fx,fy=center;px,py=self.pelvis
  return self.body.transform((W,H),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
RIGS={d:Mage(i,d) for i,d in enumerate(D)}
def pose(d,p,run,measure=False):return RIGS[d].frame(p,run,measure)
