"""Auralis swordsman; painted neutral sprite animated without rescaling its joints."""
from joint_renderer import *
from pathlib import Path
from scipy.ndimage import distance_transform_edt
# screen-side limbs ordered left, right, except the cloned side-view limb
J={
 'e': ((107,171),(103,97),0,1,0,
       [((104,171),(99,203),(96,232),(121,242)),((111,170),(116,201),(109,227),(132,232))],
       [((96,107),(90,137),(96,167)),((104,109),(101,135),(102,162))]),
 'se':((104,169),(107,98),0,.76,.35,
       [((93,173),(80,201),(82,233),(99,242)),((115,171),(116,197),(116,225),(137,233))],
       [((78,110),(67,138),(68,166)),((127,111),(133,135),(142,160))]),
 's': ((100,171),(101,97),-1,0,.49,
       [((88,171),(85,202),(81,232),(78,242)),((114,171),(119,202),(121,232),(131,242))],
       [((76,108),(65,137),(62,164)),((127,108),(137,137),(140,163))]),
 'sw':((101,171),(97,98),1,-.76,.35,
       [((88,171),(86,197),(87,226),(64,233)),((113,173),(123,201),(123,232),(118,242))],
       [((75,111),(69,135),(64,160)),((121,111),(130,137),(133,166))]),
 'w': ((87,173),(92,96),1,-1,0,
       [((82,171),(79,200),(73,225),(63,232)),((90,175),(98,204),(95,234),(77,241))],
       [((88,111),(88,136),(87,164)),((100,108),(104,139),(95,168))]),
 'nw':((102,176),(101,98),0,-.76,-.35,
       [((88,175),(81,208),(83,235),(66,243)),((114,174),(118,204),(124,231),(113,240))],
       [((80,111),(72,142),(54,169)),((127,112),(135,137),(134,159))]),
 'n': ((95,177),(96,98),-1,0,-.49,
       [((79,174),(77,206),(74,235),(68,242)),((110,174),(115,204),(116,235),(125,242))],
       [((70,111),(59,140),(57,163)),((121,111),(127,139),(135,164))]),
 'ne':((93,176),(93,99),1,.76,-.35,
       [((81,174),(76,203),(73,230),(79,237)),((106,175),(108,205),(111,235),(130,243))],
       [((69,111),(63,138),(62,159)),((102,111),(111,138),(126,166))]),
}
ARM={
 'e':[[(90,102),(100,101),(112,110),(109,125),(104,136),(101,150),(105,162),(111,168),(106,176),(93,175),(86,166),(86,153),(83,143),(82,133),(85,119)],None],
 'se':[[(72,103),(84,102),(93,110),(88,122),(82,128),(77,139),(75,152),(79,162),(78,173),(65,177),(59,170),(58,156),(58,141),(63,125),(67,114)],[(116,106),(131,105),(136,115),(136,124),(141,134),(143,145),(149,151),(153,160),(149,169),(137,171),(132,167),(133,157),(128,150),(121,142),(118,132)]],
 's':[[(65,105),(78,102),(87,110),(84,120),(77,130),(75,143),(69,154),(71,164),(69,172),(57,173),(52,164),(54,151),(56,138),(60,123)],[(118,105),(131,105),(139,115),(143,133),(146,144),(148,155),(148,166),(143,173),(134,173),(129,166),(131,154),(125,142),(124,132),(118,119)]],
 'sw':[[(67,108),(80,105),(84,111),(81,126),(76,138),(74,148),(70,153),(72,162),(69,170),(60,172),(55,167),(56,156),(59,145),(60,133),(65,122)],[(113,103),(127,102),(138,114),(142,128),(144,143),(145,157),(146,169),(142,176),(130,177),(124,174),(125,164),(128,154),(125,143),(120,136),(117,127)]],
 'w':[None,[(94,102),(104,101),(113,109),(115,123),(114,139),(107,154),(105,168),(102,178),(91,176),(83,170),(84,161),(92,153),(94,143),(90,132),(90,119)]],
 'nw':[[(72,104),(86,105),(95,113),(93,124),(87,137),(79,151),(72,160),(69,168),(65,178),(55,181),(46,175),(45,164),(52,157),(60,149),(66,134),(69,119)],[(116,105),(129,105),(135,118),(138,129),(145,141),(145,156),(142,165),(134,171),(125,166),(125,157),(128,151),(123,142),(117,132)]],
 'n':[[(63,105),(76,104),(82,110),(81,122),(75,130),(73,140),(67,151),(68,160),(67,169),(61,177),(51,171),(47,166),(48,154),(49,140),(54,123)],[(112,104),(125,104),(134,112),(138,123),(145,136),(145,149),(146,159),(146,169),(139,177),(130,173),(126,166),(127,157),(124,145),(122,134),(116,122)]],
 'ne':[[(64,105),(77,105),(81,112),(79,123),(74,135),(71,147),(72,155),(71,165),(65,171),(58,168),(53,161),(53,151),(54,140),(57,123)],[(96,103),(107,102),(115,110),(118,124),(120,136),(124,146),(128,152),(135,158),(137,166),(133,173),(125,177),(118,172),(116,165),(120,159),(115,151),(108,142),(103,131),(98,121)]],
}
SIDE_LEGS={
 'e':[(88,160),(111,162),(112,180),(111,192),(106,204),(106,222),(108,230),(123,235),(132,239),(131,250),(80,250),(78,241),(80,221),(80,208),(82,191),(83,177)],
 'w':[(87,160),(112,163),(110,178),(109,192),(113,203),(111,219),(106,233),(102,247),(71,250),(65,244),(74,235),(85,230),(87,218),(86,206),(80,196),(77,181)],
}
class Swordsman(PoseRig):
 def __init__(self,i,d):
  self.d=d;pts,neck,self.near,self.dx,self.depth,L,A=J[d]
  self.pelvis=v(pts);self.neck=v(neck);self.profile=abs(self.dx)>.9
  src=ATLAS.crop((i*192,0,(i+1)*192,256));data=np.array(src);self.size=src.size
  yy,xx=np.mgrid[:256,:192]
  r,g,b,a=np.moveaxis(data,-1,0).astype(float)
  skin=(a>35)&(r>g+19)&(g>b+7)
  arm=[]
  for k,poly in enumerate(ARM[d]):
   if not poly:arm.append(np.zeros_like(yy,dtype=float));continue
   raw=localmask(src.size,poly)
   visible=(raw>0)&skin
   ids,n=label(visible)
   vals=np.bincount(ids.ravel());vals[0]=0
   visible=binary_dilation(ids==vals.argmax(),iterations=1)
   arm.append(raw*visible)
  arm_union=np.maximum(*arm)
  arms={k:Limb(paint_mask(src,m),A[k],[10],arm=True) for k,m in enumerate(arm) if np.any(m)}
  self.arms=([arms[self.near]]*2 if self.profile else [arms[0],arms[1]])
  self.legOffsets=[v((0,0)),v((0,0))]
  self.armOffsets=[v((0,0)),v((0,0))]
  if self.profile:
   i=self.near
   l=paint_mask(src,localmask(src.size,SIDE_LEGS[d])*(1-arm_union)*ease((yy-(pts[1]-1))/6))
   self.legs=[Limb(l,L[i],[10,7])]*2
   self.legOffsets=[v((0,0)),v((self.dx*7,-5))]
   self.armOffsets=[v((0,0)),v((self.dx*13,-5))]
  else:
   self.legs=[]
   for i,z in enumerate(L):
    mid=np.interp(yy,[165,195,231,256],[(L[0][j][0]+L[1][j][0])/2 for j in (0,1,2,2)])
    m=ease((yy-(pts[1]-6))/8)*(xx<mid if i==0 else xx>=mid)*(1-arm_union)
    self.legs.append(Limb(paint_mask(src,m),z,[10,7]))
  # Reconstruct the short area hidden by the idle arm before moving it.
  # Fit around the painted ribcage: retain actual skin and cloth highlights
  # and never leave the old arm or hand behind as part of the torso.
  centers={
     'e':(102,105,106,104),'w':(92,88,87,88),
     'se':(103,103,103,104),'sw':(103,104,101,103),
     's':(100,100,100,100),'n':(95,95,95,95),
     'ne':(91,94,93,94),'nw':(103,101,100,100),
  }
  widths=(19,15,13,14) if self.profile else (26,20,19,21)
  cx=np.interp(yy,[108,128,150,178],centers[d])
  hw=np.interp(yy,[108,128,150,178],widths)
  outline=(abs(xx-cx)<=hw)&(yy>=108)&(yy<=pts[1]+4)
  torso_pixels=((yy<108)|(outline&(arm_union<.54)))&(a>15)
  trunk=data.copy()
  trunk[:,:,3]=np.where(torso_pixels,a,0)
  for y in range(108,pts[1]+5):
   valid=np.flatnonzero((trunk[y,:,3]>190)&outline[y])
   if not len(valid):
    continue
   half2=(abs(np.arange(192)-cx[y,0])<=hw[y,0]-1)
   need=np.flatnonzero(half2&(trunk[y,:,3]<155))
   for x in need:
    q=valid[np.argmin(abs(valid-x))]
    trunk[y,x]=trunk[y,q]
    # Extend the existing colors only underneath the original nearby limb.
    trunk[y,x,3]=240 if (a[y,x]>42 or abs(q-x)<5) else 0
  # The occluded patch at the shorts must take the garment color, not
  # an arm/hip color sampled near the moving overlap.
  if self.profile:
   for y in range(149,pts[1]+4):
    row=trunk[y].astype(float)
    waist=(row[:,3]>0)&(abs(np.arange(192)-cx[y,0])<=hw[y,0])&(row[:,0]-row[:,2]>27)
    fabric=(row[:,3]>160)&(row[:,0]-row[:,2]<25)&(row[:,0]>39)
    tone=np.median(row[fabric,:3],axis=0) if np.any(fabric) else np.array([82,74,71])
    trunk[y,waist,:3]=np.uint8(tone)
  rgb=Image.fromarray(trunk)
  rgb.putalpha(rgb.getchannel('A').filter(ImageFilter.GaussianBlur(.38)))
  self.body=rgb
 def torso(self,center,lean,phase):
  c,s=cos(lean),sin(lean);fx,fy=center;px,py=self.pelvis
  return self.body.transform((W,H),Image.Transform.AFFINE,(c,s,px-c*fx-s*fy,-s,c,py+s*fx-c*fy),Image.Resampling.BICUBIC)
RIGS={d:Swordsman(i,d) for i,d in enumerate(D)}
def pose(d,p,run,measure=False):return RIGS[d].frame(p,run,measure)
