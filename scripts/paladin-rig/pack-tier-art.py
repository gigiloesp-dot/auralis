"""Pack approved Paladin boards (01-04, 05-08, 09-11) without repainting.

Usage: python scripts/paladin-rig/pack-tier-art.py PATH_TO_APPROVED_BOARDS
112px cells: sword (grip at 24,56), shield, chest, trousers, gloves, boots.
"""
from pathlib import Path
import runpy
import sys

import numpy as np
from scipy.ndimage import label,find_objects
from PIL import Image

SOURCE=Path(sys.argv[1])
HERE=Path(__file__).resolve()
# Reuse the approved-card background extraction and Alpha handling.
cut=runpy.run_path(str(HERE.parents[1]/'mage-rig/pack-tier-art.py'))['cut']
CELL=112
BOARDS=[
 ('01-04',(655,836),(844,980),[
  (19,226,378,[22,123,207,291,376],(180,699),(55,819)),
  (400,590,756,[406,508,589,674,757],(562,698),(435,820)),
  (782,993,1141,[783,883,968,1052,1139],(941,698),(817,822)),
  (1159,1358,1515,[1163,1270,1350,1437,1516],(1328,699),(1197,819)),
 ]),
 ('05-08',(704,891),(900,1041),[
  (18,198,350,[20,114,195,274,350],(160,750),(47,878)),
  (376,549,708,[384,474,553,633,710],(519,746),(403,878)),
  (740,911,1074,[740,835,917,995,1068],(872,754),(761,878)),
  (1100,1263,1428,[1101,1195,1275,1356,1431],(1230,750),(1121,878)),
 ]),
 ('09-11',(632,819),(826,981),[
  (25,291,505,[22,177,279,394,502],(244,677),(92,809)),
  (535,793,1015,[531,688,790,894,1012],(729,677),(590,808)),
  (1040,1287,1508,[1041,1185,1291,1394,1513],(1240,676),(1103,808)),
 ]),
]
def centered(art,box):
 part,_=cut(art,box,1,staff=True)
 # Discard thin divider remnants from the concept sheet, keeping both
 # connected components if a pair of garments is drawn separately.
 alpha=np.asarray(part.getchannel('A')).copy()
 ids,_=label(alpha>8)
 for i,b in enumerate(find_objects(ids),1):
  if not b:continue
  h,w=(a.stop-a.start for a in b)
  if min(w,h)<7 or (w<=12 and h>=w*5) or (h<=12 and w>=h*5):
   a=alpha[b];a[ids[b]==i]=0
 part.putalpha(Image.fromarray(alpha))
 part=part.crop(part.getbbox())
 part.thumbnail((106,106),Image.Resampling.LANCZOS)
 out=Image.new('RGBA',(CELL,CELL));out.alpha_composite(part,((CELL-part.width)//2,(CELL-part.height)//2))
 return out

def sword(art,box,grip,tip):
 part,offset=cut(art,box,1,staff=True)
 a=np.array(grip)-offset;b=np.array(tip)-offset
 u=(b-a)/77;v=np.array([-u[1],u[0]]);p=a-24*u-56*v
 return part.transform((CELL,CELL),Image.Transform.AFFINE,(u[0],v[0],p[0],u[1],v[1],p[1]),Image.Resampling.BICUBIC)

def main():
 target=Image.new('RGBA',(6*CELL,11*CELL))
 row=0
 for suffix,ys,yg,panels in BOARDS:
  art=Image.open(SOURCE/f'Auralis-paladin-{suffix}.png').convert('RGB')
  for l,m,r,grid,g,t in panels:
   y=row*CELL
   target.alpha_composite(sword(art,(l,ys[0],m,ys[1]),g,t),(0,y))
   target.alpha_composite(centered(art,(m,ys[0],r,ys[1])),(CELL,y))
   for j,(a,b) in enumerate(zip(grid,grid[1:]),2):
    target.alpha_composite(centered(art,(a+3,yg[0],b-3,yg[1])),(j*CELL,y))
   row+=1
 out=HERE.parents[2]/'assets/equipment/paladin-tiers/parts.webp'
 out.parent.mkdir(parents=True,exist_ok=True)
 target.save(out,quality=87,alpha_quality=100,method=6)
 print(out,out.stat().st_size)
if __name__=='__main__':main()
