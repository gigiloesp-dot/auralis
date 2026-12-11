"""Frame retargeting on the approved red-bearded cannoneer."""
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
from scipy.ndimage import distance_transform_edt,binary_opening,binary_closing
ART=Image.open(RIGROOT/'dwarf-native.png').convert('RGBA')
J={
 'e':((90,196),(96,139),0,1.0,0.,[((82,199),(81,216),(81,234),(103,242)),((102,199),(102,215),(103,234),(119,241))],[((78,152),(85,176),(96,203)),((99,155),(105,180),(111,203))]),
 'se':((98,193),(99,139),0,.76,.35,[((81,199),(77,215),(77,234),(89,242)),((112,198),(110,214),(118,232),(132,239))],[((61,150),(52,175),(64,200)),((122,152),(135,177),(139,201))]),
 's':((96,194),(96,140),-1,0.,.49,[((77,198),(75,215),(73,234),(70,242)),((114,198),(116,215),(119,234),(123,242))],[((57,151),(48,174),(47,201)),((135,151),(144,174),(145,201))]),
 'sw':((94,193),(95,139),1,-.76,.35,[((77,198),(78,216),(73,232),(64,240)),((111,198),(113,215),(115,234),(106,241))],[((67,150),(55,175),(52,200)),((121,151),(134,174),(131,201))]),
 'w':((100,196),(95,139),1,-1.0,0.,[((88,197),(84,214),(82,233),(72,240)),((109,199),(111,217),(109,234),(90,242))],[((89,154),(84,177),(78,201)),((106,152),(105,177),(94,203))]),
 'nw':((100,194),(95,140),0,-.76,-.35,[((85,199),(86,215),(83,233),(71,241)),((115,199),(117,216),(119,234),(109,242))],[((82,150),(66,176),(56,202)),((132,152),(139,177),(139,201))]),
 'n':((96,194),(96,138),-1,0.,-.49,[((76,200),(76,218),(73,235),(68,242)),((115,200),(116,217),(119,234),(123,242))],[((55,151),(47,177),(46,202)),((137,151),(145,177),(145,202))]),
 'ne':((94,195),(98,139),1,.76,-.35,[((75,199),(73,216),(74,234),(87,241)),((109,199),(110,215),(112,234),(127,242))],[((54,152),(49,176),(54,201)),((109,152),(119,177),(134,202))]),
}
class Dwarf(PoseRig):
 leanRun=.063; leanWalk=.013; stepReach=.54; stepLiftRun=.58; stepLiftWalk=.58
 axialReach=.56;axialLift=.59;axialKnee=.47;axialKneeLift=.49
 armRun=.34; armWalk=.24; farArmFactor=.69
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
   upper=tube(s,e,18.3 if not depthArm else 13.6,12.5 if not depthArm else 9.0,-.62,1.16)
   lower=tube(e,w,12.9 if not depthArm else 10.1,13.7 if not depthArm else 10.0,-.17,1.52)
   saddle=(upper|lower)&skin
   ids,_=label(saddle);hist=np.bincount(ids.ravel());hist[0]=0
   assert hist.max()>30,(d,k)
   m=binary_dilation(ids==hist.argmax(),iterations=1)*(alpha>28)&(yy>=137)
   masks.append(m.astype(float))
  union=np.maximum(*masks)
  if self.profile:
   rs,re,rw=A[1-self.near]
   # Far forearm only peeks out in the neutral artwork. Rebuild those
   # occluded pixels so a second idle wrist is not baked into the shorts.
   union=np.maximum(union,(tube(re,rw,7.5,9.,-.31,1.48)&skin).astype(float))
  al={k:Limb(paint_mask(src,m),A[k],[9],arm=True) for k,m in enumerate(masks) if np.any(m)}
  self.arms=([al[self.near]]*2 if self.profile else [al[0],al[1]])
  self.armOffsets=[v((0,0)),v((self.dx*7,-3))] if self.profile else [v((0,0)),v((0,0))]
  self.legOffsets=[v((0,0)),v((self.dx*7,-3))] if self.profile else [v((0,0)),v((0,0))]
  # Native hips and planted foot contours extend behind the rotating joints.
  # At the seam neighboring masks overlap, instead of exposing a hole.
  if self.profile:
   legs_base=src.copy()
   # The near hand occupies part of the unanimated shorts. Repaint the
   # underlying cloth before separating it, so raising the leg reveals
   # fabric instead of a transparent hand-shaped cutout.
   lay=data.copy()
   top=(yy>=pts[1]-13)&(yy<pts[1]+19)&(abs(xx-(pts[0]-self.dx*1.6))<18)
   occluded=top&(union>.25)
   known=top&(~skin)&(alpha>115)&(union<.22)
   _,kn=distance_transform_edt(~known,return_indices=True)
   lay[occluded]=lay[kn[0][occluded],kn[1][occluded]]
   legs_base=Image.fromarray(lay)
   depth=np.maximum(1-union,occluded)*ease((yy-(pts[1]-7))/7)
   # The two original calves overlap almost perfectly in side views.
   # Retarget a single coherent painted boot/foot silhouette, not the
   # occluded far toes along with it.
   if d=='e':
    edge=np.interp(yy,[193,208,223,231,236,242,248],[108,103,97,96,109,112,110])
    near_only=ease((edge+2-xx)/3)
   else:
    edge=np.interp(yy,[193,208,223,231,236,241,248],[86,92,96,94,83,79,79])
    near_only=ease((xx-(edge-2))/3)
   depth=depth*(1-ease((yy-201)/10)+ease((yy-201)/10)*near_only)
   self.legs=[Limb(paint_mask(legs_base,depth),L[self.near],[7,5])]*2
  else:
   self.legs=[]
   mid=np.interp(yy,[199,215,234,248],[(L[0][j][0]+L[1][j][0])/2 for j in (0,1,2,2)])
   for i,z in enumerate(L):
    m=ease((yy-(pts[1]-9))/7)*(xx<mid if i==0 else xx>=mid)*(1-union)
    self.legs.append(Limb(paint_mask(src,m),z,[10,7]))
  # Keep the head, hair and torso in one paint layer. Retouch only arm
  # occlusion inside the chest, using a local 2-D neighborhood for shading.
  center=[neck[0], neck[0]+self.dx, pts[0],pts[0]]
  widths=(17,22,22,21) if self.profile else (27,29,27,30)
  cx=np.interp(yy,[140,153,176,197],center)
  hw=np.interp(yy,[140,153,176,197],widths)
  outline=(abs(xx-cx)<=hw)&(yy>=140)&(yy<=pts[1]+4)
  cloth=(~skin)&(alpha>34)&(yy<pts[1]+12)&(yy>=138)&(abs(xx-cx)<hw+7)
  hair=(yy<170)&(yy>121)&(abs(xx-neck[0])<27)&(r>88)&(r>g*1.42)&(g>b*1.24)
  keep=((yy<141)&(union<.27))|hair|((cloth|outline)&(union<.3))
  body=data.copy();body[:,:,3]=np.where(keep,alpha,0)
  style=(body[:,:,3]>165)&(yy>=149)&(yy<pts[1]+4)&(abs(xx-cx)<hw)&(~skin)
  _,ix=distance_transform_edt(~style,return_indices=True)
  hole=outline&(body[:,:,3]<125)&((alpha>45)|(abs(xx-cx)<hw-3))&(yy>=149)
  ref=gaussian_filter(body[:,:,:3].astype(float),(.47,.47,0))
  body[hole,:3]=np.uint8(ref[ix[0][hole],ix[1][hole],:])
  body[hole,3]=np.uint8(220+30*ease(hw[hole]-abs(xx[hole]-cx[hole])-1))
  body[:,:,3]=np.uint8(np.array(body[:,:,3],float)*(1-ease((yy-pts[1]-3)/8)))
  self.body=Image.fromarray(body)
  self.body.putalpha(self.body.getchannel('A').filter(ImageFilter.GaussianBlur(.35)))
 def torso(self,center,lean,phase):
  # The beard and hair stay anchored to the head and shoulders.
  c,s=cos(lean),sin(lean);fx,fy=center;px,py=self.pelvis
  return self.body.transform((W,H),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
RIGS={d:Dwarf(i,d) for i,d in enumerate(D)}
def pose(d,p,run,measure=False):
 im,stats=RIGS[d].frame(p,run,True)
 raw=np.array(im)
 a=raw[:,:,3]
 # Remove tiny warp flecks, but keep the fur/beard's attached fringe.
 original=a>52
 sturdy=binary_opening(original,iterations=2)
 ids,_=label(sturdy)
 sizes=np.bincount(ids.ravel());sizes[0]=0
 main=ids==sizes.argmax()
 if np.any(main) and sizes.max()>100:
  kept=binary_dilation(main,iterations=2)&original
  # Restore tiny edge holes and connected shading on the original dabs
  # rather than stretching skin or leaving cut-up fragments around feet.
  smooth=binary_closing(kept,iterations=2)
  stable=kept|smooth
  missing=stable&~kept
  _,src=distance_transform_edt(~kept,return_indices=True)
  raw[missing,:3]=raw[src[0][missing],src[1][missing],:3]
  raw[missing,3]=210
  raw[:,:,3]=np.where(stable,raw[:,:,3],0)
 out=Image.fromarray(raw)
 return (out,stats)if measure else out
