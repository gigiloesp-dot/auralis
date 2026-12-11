from elf_side_rig import rotate,Limb
from scipy.ndimage import label,binary_dilation
from elf_axial_rig import (ATLAS,SIN,COS,FEMUR,TIBIA,SOLE,FLOOR,ORIGIN,
 SoftAxis,skeleton,profile,Image,ImageDraw,rigid,cut,v,np,W,H)
from math import *
# All four painted three-quarter views from the selected sheet, each with its
# own near/far artwork. No profile image is rotated to fake a diagonal.
CFG={
 'se':(1,1,1,97,234,0,[(59,49),(137,49),(134,103),(126,114),(121,128),(118,141),(121,151),(126,167),(123,175),(108,176),(99,171),(92,175),(76,174),(74,165),(79,155),(82,140),(82,131),(70,122),(64,113),(63,105)],
 [((85,166),(84,190),(80,219),[(77,159),(97,158),(100,168),(97,186),(93,195),(90,207),(87,220),(91,234),(84,240),(68,239),(65,231),(70,217),(70,204),(73,190),(74,177)]),
  ((111,167),(115,190),(117,217),[(103,158),(124,159),(126,172),(124,184),(124,198),(124,214),(135,221),(145,227),(145,235),(119,237),(107,229),(105,216),(105,204),(106,190),(102,177)])],
 [((78,120),(66,141),(65,161),(65,171),[(71,109),(85,112),(91,120),(82,132),(76,141),(73,153),(73,168),(69,176),(56,175),(50,169),(52,154),(55,141),(60,130),(65,121)]),
  ((121,121),(127,142),(136,161),(137,170),[(116,110),(128,111),(134,121),(135,133),(138,144),(143,156),(148,165),(142,176),(133,175),(125,169),(126,157),(121,145),(118,133)])]),
 'sw':(3,-1,1,92,235,1,[(55,48),(132,50),(125,105),(126,115),(111,126),(110,140),(111,151),(115,169),(115,177),(106,179),(95,173),(86,179),(71,178),(69,171),(73,155),(76,143),(74,133),(71,122),(63,119),(63,107)],
 [((80,168),(77,192),(77,219),[(70,159),(92,159),(97,175),(94,189),(89,196),(88,210),(85,217),(85,232),(71,235),(51,234),(48,228),(57,223),(67,214),(66,195),(66,179)]),
  ((106,170),(110,193),(114,222),[(96,159),(117,159),(120,173),(120,187),(127,200),(125,215),(127,231),(123,240),(106,240),(101,235),(103,219),(98,206),(98,196),(95,181)])],
 [((73,120),(63,142),(58,162),(57,172),[(68,111),(79,111),(83,121),(77,132),(70,145),(67,159),(64,170),(59,176),(50,174),(44,168),(48,155),(53,141),(59,130),(60,120)]),
  ((114,121),(129,143),(130,166),(131,178),[(107,111),(121,110),(129,119),(134,132),(140,145),(140,157),(142,172),(141,179),(130,183),(121,181),(119,169),(121,156),(115,144),(110,132)])]),
 'ne':(7,1,-1,95,234,1,[(55,48),(131,47),(131,103),(114,119),(106,130),(104,142),(107,151),(112,165),(116,173),(106,176),(96,170),(81,176),(69,171),(68,165),(76,149),(78,136),(73,126),(59,118),(60,106)],
 [((80,167),(73,192),(67,219),[(67,159),(89,159),(96,172),(89,185),(86,195),(79,208),(76,215),(83,224),(87,232),(82,238),(58,239),(54,230),(56,217),(56,201),(61,188),(71,173)]),
  ((104,168),(106,194),(105,221),[(95,158),(114,159),(118,172),(118,189),(115,205),(114,217),(126,223),(138,229),(138,237),(108,239),(96,237),(94,226),(96,215),(94,201),(97,190),(92,174)])],
 [((67,120),(61,141),(58,160),(57,169),[(60,112),(74,110),(78,119),(73,130),(67,140),(66,155),(66,165),(60,174),(49,172),(45,164),(48,152),(48,143),(52,132),(57,121)]),
  ((105,118),(110,139),(119,159),(126,171),[(97,109),(111,110),(117,118),(118,132),(122,143),(125,154),(131,163),(137,173),(132,181),(120,180),(114,173),(112,164),(108,153),(102,142),(99,130)])]),
 'nw':(5,-1,-1,94,232,0,[(56,48),(129,48),(131,108),(124,117),(117,127),(107,139),(108,150),(113,167),(114,175),(105,176),(94,171),(85,177),(72,176),(69,169),(73,150),(75,138),(72,129),(68,120),(59,115),(59,102)],
 [((78,169),(77,193),(77,221),[(70,160),(90,158),(97,174),(93,184),(90,193),(89,207),(88,219),(89,232),(83,238),(53,239),(50,233),(55,227),(65,217),(64,205),(65,192),(68,181)]),
  ((107,167),(110,193),(112,219),[(98,159),(118,160),(123,172),(122,182),(129,195),(129,206),(124,218),(127,230),(123,238),(112,239),(95,235),(94,226),(100,216),(98,205),(98,192),(94,178)])],
 [((77,119),(64,142),(56,162),(53,175),[(70,110),(84,109),(90,119),(85,132),(77,143),(69,155),(66,169),(61,179),(50,181),(42,175),(44,167),(49,153),(53,140),(62,128)]),
  ((119,118),(129,142),(127,161),(126,170),[(112,109),(126,111),(133,120),(136,133),(139,143),(139,155),(140,168),(132,177),(119,175),(114,167),(118,157),(117,146),(114,135),(109,125)])])
}
def heading(d):
 a=CFG[d]
 return a[1]*.769,a[2]*SIN*.769
def island(img):
 al=np.asarray(img.getchannel('A')); lab,n=label(al>80); ct=np.bincount(lab.ravel());ct[0]=0
 if len(ct)<2:return img
 img.putalpha(Image.fromarray(np.where(binary_dilation(lab==ct.argmax(),iterations=2),al,0).astype(np.uint8)))
 return img
class Diag:
 def __init__(self,d):
  self.dir=d;idx,_,_,center,floor,near,poly,legs,arms=CFG[d]
  self.src=ATLAS.crop((idx*192,0,(idx+1)*192,256));self.body=island(cut(self.src,poly,.65))
  self.legs=[]
  for a,b,c,m in legs:
   part=island(cut(self.src,m,.6))
   toeY=max(c[1]+4,part.getbbox()[3]-4)
   toeX=c[0]+CFG[d][1]*5
   self.legs.append(SoftAxis(part,a[0],[a,b,c,(toeX,toeY)],True))

  self.arms=[]
  for j,(a,b,c,e,m) in enumerate(arms):
   art=island(cut(self.src,m,.68))
   x0,y0,x1,y1=art.getbbox()
   mesh=Limb(art,[a,b,e],(x0-4,y0-4,x1+4,y1+4),[b[1]],[9],1 if j==near else .86)
   self.arms.append(mesh)

rigs={d:Diag(d) for d in CFG}
def frame(direction,phase,fast,measure=False):
 R=rigs[direction];idx,sign,vsign,center,floor,near,*_=CFG[direction]
 dx,dy=heading(direction)
 sk,hipheight=skeleton(phase,fast)
 grounddelta=FLOOR-floor
 sway=.85*sin(2*pi*phase)
 trans=ORIGIN-center+sway*.5
 hbase=SOLE+FEMUR+TIBIA-3.1
 hipdy=(hbase-hipheight)*COS
 lean=sign*(.09 if fast else .018)
 bdy=rigid(R.body,(center,162),v((ORIGIN+sway,162+hipdy+grounddelta)),lean)
 leg_layers=[];telemetry=[]
 for i,((A,B,C,plant),seg) in enumerate(zip(sk,R.legs)):
  h,k,a,toe=seg.joints
  depth=(-.6 if i==near else -5.2)
  along=C[0];lift=C[1]-SOLE
  ax=a[0]+(h[0]-a[0])*.25 + (ORIGIN-center)+dx*along
  hip=(h[0]+trans,h[1]+grounddelta+hipdy)
  floor_y=FLOOR+depth+dy*along-lift*COS
  ay=floor_y-(seg.base-a[1])
  # Vertical interval clipping is perspective projection only; physical
  # knee and ankle lengths were solved in the same sagittal space as N/S.
  ky=k[1]+grounddelta+dy*B[0]-(B[1]-(hbase-FEMUR))*COS+depth*.45
  ky=max(hip[1]+13,min(ay-13,ky))
  kx=(hip[0]+ax)*.5+(B[0]-along*.5)*dx*.68
  kx=min(max(hip[0],ax)+11,max(min(hip[0],ax)-8,kx))
  new=[hip,(kx,ky),(ax,ay),(ax+sign*(4.8 if i==near else 5.4),ay+toe[1]-a[1])]
  tint=np.clip((1 if i==near else .86)+vsign*along*.0017,.80,1)
  # Maintain local skin caliber at projected bends, independently of torso.
  calf=1+min(.19,abs(kx-ax)*.005)
  leg_layers.append((floor_y,seg.paint(new,calf,tint)))
  telemetry.append({'hip':A.tolist(),'knee':B.tolist(),'ankle':C.tolist(),'planted':plant,'sole':(float(ax),float(floor_y)),'foot_rest_x':float(ax-dx*along),'depth':depth})
 arma=[]
 for i,seg in enumerate(R.arms):
  sh,el,fist=seg.joints
  wave=-cos(2*pi*(phase+i*.5-.07))
  p0=v((ORIGIN+sway,162+hipdy+grounddelta))+rotate(sh-v((center,162)),lean)
  # Rotate the actual painted arm around a common elbow joint. A stable
  # projected bend avoids the alternating long-thin vs short-wide shape.
  swing=-sign*wave*(.31 if fast else .19)+lean
  flex=-sign*(.47 if fast else .20)
  p1=p0+rotate(el-sh,swing)
  p2=p1+rotate(fist-el,swing+flex)
  assert abs(np.linalg.norm(p1-p0)-np.linalg.norm(el-sh))<1e-8
  assert abs(np.linalg.norm(p2-p1)-np.linalg.norm(fist-el))<1e-8
  arra=seg.paint([p0,p1,p2],elbow_volume=True)
  arma.append(arra)
 out=Image.new('RGBA',(W,H))
 out.alpha_composite(arma[1-near])
 for _,l in sorted(leg_layers,key=lambda t:t[0]):out.alpha_composite(l)
 out.alpha_composite(bdy)
 out.alpha_composite(arma[near])
 return (out,telemetry) if measure else out
