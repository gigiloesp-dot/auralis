"""Pack approved numbered Assassin cards into two grip-registered blades and four garments per row."""
from pathlib import Path
import runpy
import sys
import numpy as np
from scipy.ndimage import label,find_objects
from PIL import Image

HERE=Path(__file__).resolve()
cut=runpy.run_path(str(HERE.parents[1]/'mage-rig/pack-tier-art.py'))['cut']
SOURCE=Path(sys.argv[1])
CELL=112
# Two blade bounds, grip center, tip; then the four costume icon dividers.
BOARDS=[
 ('01-04',(675,876),(892,1037),[
  (116,193,274,[(153,829,154,683),(232,829,233,683)],[20,114,195,275,350]),
  (452,545,636,[(503,833,510,683),(590,833,583,683)],[379,473,554,633,709]),
  (828,904,981,[(865,833,865,683),(947,833,946,683)],[738,833,913,991,1072]),
  (1180,1268,1354,[(1221,833,1230,683),(1315,833,1307,683)],[1099,1194,1275,1354,1431]),
 ]),
 ('05-08',(657,863),(888,1043),[
  (101,194,281,[(145,814,153,659),(238,814,232,660)],[21,113,196,275,350]),
  (468,545,627,[(503,815,502,660),(591,815,591,660)],[380,474,554,634,710]),
  (818,908,993,[(862,813,862,660),(954,813,953,660)],[738,833,915,994,1073]),
  (1185,1266,1347,[(1219,814,1222,660),(1313,814,1311,660)],[1099,1194,1274,1354,1432]),
 ]),
 ('09-11',(598,798),(808,983),[
  (193,265,341,[(228,752,237,604),(306,752,299,604)],[29,176,280,392,500]),
  (688,766,838,[(722,752,733,601),(812,752,801,600)],[531,678,784,893,1005]),
  (1191,1277,1355,[(1229,747,1228,602),(1313,747,1313,602)],[1034,1181,1287,1397,1509]),
 ]),
]
def garment(art,box):
 part,_=cut(art,box,1,staff=True)
 alpha=np.asarray(part.getchannel('A')).copy()
 ids,_=label(alpha>8)
 counts=np.bincount(ids.ravel());counts[0]=0
 width=part.width;height=part.height
 for i,b in enumerate(find_objects(ids),1):
  if not b:continue
  top,side=b
  w=side.stop-side.start;h=top.stop-top.start
  corners=side.start<width*.15 or side.stop>width*.85 or top.start<height*.07 or top.stop>height*.93
  if min(w,h)<7 or corners and (counts[i]<counts.max()*.22 or min(w,h)<13 and max(w,h)>min(w,h)*4):
   a=alpha[b];a[ids[b]==i]=0
 # A rare generated divider can touch a soft shadow. Remove only thin
 # columns in the crop gutter, never across the center of the garment.
 for column in list(range(9))+list(range(width-9,width)):
  if (alpha[:,column]>8).sum()>height*.39:
   alpha[:,column]=0
 part.putalpha(Image.fromarray(alpha))
 part=part.crop(part.getbbox())
 part.thumbnail((106,106),Image.Resampling.LANCZOS)
 out=Image.new('RGBA',(CELL,CELL));out.alpha_composite(part,((CELL-part.width)//2,(CELL-part.height)//2))
 return out

def dagger(art,box,marks):
 src,offset=cut(art,box,1,staff=True)
 a=np.array(marks[:2])-offset;b=np.array(marks[2:])-offset
 u=(b-a)/77;v=np.array([-u[1],u[0]]);p=a-24*u-56*v
 return src.transform((CELL,CELL),Image.Transform.AFFINE,(u[0],v[0],p[0],u[1],v[1],p[1]),Image.Resampling.BICUBIC)

def main():
 target=Image.new('RGBA',(CELL*6,CELL*11));row=0
 for suffix,ys,yg,panels in BOARDS:
  art=Image.open(SOURCE/f'Auralis-assassin-{suffix}.png').convert('RGB')
  for l,m,r,marks,grid in panels:
   y=row*CELL
   for i,(a,b) in enumerate([(l,m),(m,r)]):
    target.alpha_composite(dagger(art,(a,ys[0],b,ys[1]),marks[i]),(i*CELL,y))
   for j,(a,b) in enumerate(zip(grid,grid[1:]),2):
    target.alpha_composite(garment(art,(a+3,yg[0],b-3,yg[1])),(CELL*j,y))
   row+=1
 if row!=11:raise ValueError('All eleven cards required')
 out=HERE.parents[2]/'assets/equipment/assassin-tiers/parts.webp'
 out.parent.mkdir(parents=True,exist_ok=True)
 target.save(out,quality=87,alpha_quality=100,method=6)
 print(out,out.stat().st_size)
if __name__=='__main__':main()
