"""Build the archer's approved tier profile sheet from the four Auralis boards.

Uses only the new Auralis figures and bows (never the Karos reference icons
at the bottoms of the boards). The runtime projects these narrow item crops
onto the separate registered animation masks, so wardrobe slots stay mixable.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

P=argparse.ArgumentParser()
P.add_argument('boards',nargs=4,type=Path)
P.add_argument('--output',type=Path,default=Path('assets/equipment/archer-tiers/profile.webp'))
a=P.parse_args()
boards=[Image.open(p).convert('RGB') for p in a.boards]
W,H=84,104
sheet=Image.new('RGBA',(W*6,H*11))
bow_anchors=[]
# Boards all share the same camera and nearly identical landmark placements.
# xx are the panel centers for body and bow. y coordinates are per plate as
# higher shoulders / boots and longer spike ends need distinct local masks.
def bit(board,rect,poly=None,subtract=None):
 l,t,r,b=rect
 v=np.array(board.crop(rect)).astype(np.float32)
 delta=np.linalg.norm(v-np.array([27.5,41,50]),axis=2)
 # JPEG boards have a flat blue-graphite backing, which is not equipment.
 alpha=np.clip((delta-9)/22,0,1)
 if poly:
  m=Image.new('L',(r-l,b-t))
  ImageDraw.Draw(m).polygon([(x-l,y-t)for x,y in poly],fill=255)
  alpha*=np.asarray(m.filter(ImageFilter.GaussianBlur(.85)))/255
 if subtract:
  m=Image.new('L',(r-l,b-t))
  d=ImageDraw.Draw(m)
  for q in subtract:d.polygon([(x-l,y-t)for x,y in q],fill=255)
  alpha*=1-np.asarray(m.filter(ImageFilter.GaussianBlur(.7)))/255
 rgba=np.uint8(np.dstack((v,alpha*255)))
 rgba[rgba[:,:,3]==0]=0
 return Image.fromarray(rgba,'RGBA')

def icon(im, col, row):
 bb=im.getbbox()
 if not bb:raise ValueError((col,row,'empty item'))
 im=im.crop(bb)
 im.thumbnail((W-6,H-6),Image.Resampling.LANCZOS)
 x,y=(W-im.width)//2,(H-im.height)//2
 sheet.alpha_composite(im,(col*W+x,row*H+y))
 if col==5:
  z=np.asarray(im)
  mask=z[:,:,3]>115
  xx,yy=np.meshgrid(np.arange(im.width),np.arange(im.height))
  def point(t):
   inds=mask& (np.abs(yy-t)==np.min(np.abs(yy[mask]-t)))
   return [round(float(np.median(xx[inds]))+x,2),round(float(np.median(yy[inds]))+y,2)]
  bow_anchors.append([point(im.height*.5),point(1),point(im.height-2)])

def load(i,b,col):
 cx=[260,720,1180][col]
 # Keep the collar/pauldrons, breastplate and leather seams from the approved
 # pictures. The silhouette is carved away from hair and exposed arms.
 def part(coords,rect,subtract=()):
  def xy(q):return [(cx+x,y) for x,y in q]
  return bit(b,(cx+rect[0],rect[1],cx+rect[2],rect[3]),xy(coords),[xy(q)for q in subtract])
 # Each pattern preserves its own armored shoulder extent, not only its color.
 points=[(-56,378),(-34,357),(-12,355),(11,361),(27,369),(50,372),(43,390),(45,408),(33,423),(28,455),(34,472),(41,492),(18,508),(4,493),(-18,505),(-35,487),(-31,467),(-33,435),(-41,416),(-46,403)]
 if i>=6:points[:3]=[(-67,365),(-49,367),(-26,355)]
 if i==1:points[-3:]=[(-34,415),(-40,404),(-40,388)]
 if i==2:points[5:7]=[(55,377),(48,397)]
 if i==8:points[5:7]=[(46,377),(51,388)]
 if i>=9:points[:3]=[(-66,371),(-48,371),(-15,355)]
 chest=part(points,(-70,352,58,514),subtract=[[(-27,353),(1,355),(8,362),(0,366),(-13,364)]])
 pants=part([(-47,481),(-35,473),(-10,473),(4,486),(18,475),(34,476),(42,511),(36,549),(28,580),(9,588),(2,567),(-9,582),(-40,591),(-52,574),(-46,542)],
 (-56,473,46,591))
 boots=part([(-52,550),(-31,557),(-17,568),(-21,592),(-23,619),(-20,646),(-14,657),(-28,669),(-51,663),(-58,649),(-53,610),(-53,583),
 (1,554),(23,550),(32,567),(29,594),(31,627),(50,642),(58,653),(51,661),(26,664),(9,658),(4,639),(5,607),(0,585)],
 (-60,544,60,670))
 # Keep full two bracers separately; the right hand is not part of the item.
 left=part([(-57,437),(-42,438),(-31,450),(-32,473),(-31,488),(-38,500),(-45,494),(-56,490),(-59,476),(-59,457)],(-62,432,-29,501)).crop((1,2,31,65))
 right=part([(32,428),(48,434),(53,448),(57,465),(62,485),(60,498),(52,498),(44,484),(42,475),(34,452)],(29,425,66,501)).crop((0,2,35,73))
 ga=Image.new('RGBA',(69,76));ga.alpha_composite(left,(0,1));ga.alpha_composite(right,(34,0))
 bx=[260,720,1180][col]
 top,bottom=(774,952) if i<9 else (789,1018)
 # Each weapon's central x changes with the profile. Column 2 bows bow to
 # either side; keep the fine string for the static UI portrait.
 bow=bit(b,(bx-74,top,bx+72,bottom))
 cut=bow.copy()
 z=np.asarray(cut).copy()
 # The string is a faint straight single pixel; remove it from world art.
 # The registered draw animation supplies its own nock/string instead.
 sa=z[:,:,3].astype(float)
 light=z[:,:,:3].max(axis=2)
 yy,xx=np.mgrid[:z.shape[0],:z.shape[1]]
 bright=(sa>150)&(light>105)
 tx=np.median(xx[bright&(yy<8)]) if np.any(bright&(yy<8)) else np.median(xx[bright])
 bx=np.median(xx[bright&(yy>z.shape[0]-14)]) if np.any(bright&(yy>z.shape[0]-14)) else tx
 straight=np.abs(xx-(tx+(bx-tx)*(yy/(z.shape[0]-1))))<1.6
 interior=(yy>14)&(yy<z.shape[0]-14)
 z[:,:,3]=np.uint8(sa*np.clip((light-66)/27,0,1)*np.where(straight&interior,0,1))
 z[z[:,:,3]==0]=0
 cut=Image.fromarray(z,'RGBA')
 for column,im in enumerate([chest,pants,boots,ga,bow,cut]):icon(im,column,i-1)

for tier in range(1,12):
 page,col=divmod(tier,3)
 load(tier,boards[page],col)
a.output.parent.mkdir(exist_ok=True,parents=True)
sheet.save(a.output,'WEBP',quality=92,method=6)
print(bow_anchors)
