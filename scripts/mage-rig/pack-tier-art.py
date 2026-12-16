"""Pack exact approved numbered cards into one transparent runtime sheet.

Usage: python scripts/mage-rig/pack-tier-art.py DIRECTORY_WITH_APPROVED_BOARDS
Five columns: shaft registered to world grip/ember, chest, pants, gloves, boots.
The staff artwork is rotated into a common horizontal pose, not redrawn.
"""
import math
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import binary_closing,binary_dilation,binary_fill_holes,binary_propagation,find_objects,label

SOURCE=Path(sys.argv[1])
OUT=Path(__file__).resolve().parents[2]/'assets/equipment/mage-tiers/parts.webp'
SIZE=112
BOARDS=[
 ('01-04',[8,204,402,601,796],(407,488),(505,573),
  [((18,477),(177,420)),((212,481),(383,425)),((413,479),(576,417)),((610,484),(772,421))]),
 ('05-08',[8,204,401,600,796],(421,481),(494,567),
  [((15,474),(171,434)),((213,475),(373,441)),((410,473),(567,435)),((610,477),(768,446))]),
 ('09-11',[6,272,541,795],(350,414),(429,503),
  [((25,407),(225,369)),((289,404),(494,372)),((556,407),(753,370))]),
]
# The approved cards have individually framed icons; use their measured
# dividers instead of assuming perfectly equal columns.
ICON_GRID=[
 [13,63,107,151,195],[210,263,306,350,394],[409,460,504,548,592],[605,658,703,747,791],
 [12,60,106,152,196],[208,257,303,350,394],[409,459,504,548,592],[607,657,700,745,792],
 [11,78,139,197,264],[276,343,404,462,529],[542,610,670,727,793],
]
def cut(art,box,scale,staff=False):
 x,y,w,h=(round(v*scale) for v in box)
 img=art.crop((x,y,w,h))
 px=np.asarray(img).astype(float)
 # Compared to the dark paper in this card, not to an arbitrary black
 # threshold. Hysteresis preserves dark leather, stitching and staffs.
 border=np.concatenate([px[:2].reshape(-1,3),px[-2:].reshape(-1,3),px[:,:2].reshape(-1,3),px[:,-2:].reshape(-1,3)])
 bg=np.median(border[np.argsort(border.sum(axis=1))[:max(5,int(len(border)*.7))]],axis=0)
 delta=np.linalg.norm(px-bg,axis=2)
 ids,_=label(delta>22);counts=np.bincount(ids.ravel());counts[0]=0
 if not counts.max():raise ValueError(f'Empty art {box}')
 height,width=px.shape[:2]
 chosen=[]
 for i,a in enumerate(find_objects(ids),1):
  if not a:continue
  start,stop=a[1].start,a[1].stop;cw=stop-start;ch=a[0].stop-a[0].start
  if counts[i]<max(14,counts.max()*.06):continue
  if not staff and ((start<width*.13 or stop>width*.87) and cw<width*.21 and ch>height*.55):continue
  if staff and (cw<width*.06 and ch>height*.75):continue
  if not staff and (stop<=width*.15 or start>=width*.85):continue
  chosen.append(i)
 core=np.isin(ids,chosen)
 core=binary_propagation(core,mask=(delta>8)&binary_dilation(core,iterations=5))
 core=binary_fill_holes(binary_closing(core,iterations=2)|core)
 ids,_=label(core)
 keep=[i for i,a in enumerate(find_objects(ids),1) if a and a[1].stop-a[1].start>=5 and a[0].stop-a[0].start>=4 and np.count_nonzero(ids[a]==i)>=35]
 alpha=np.where(np.isin(ids,keep),np.clip((delta-4)/13,0,1),0)
 img.putalpha(Image.fromarray((alpha*255).astype('uint8')))
 return img,(x,y)
def fit_staff(src,offset,start,head,scale):
 a=np.array(start)*scale-offset;b=np.array(head)*scale-offset
 shadow=b-a;length=np.linalg.norm(shadow);u=shadow/length;k=length/(95-13)
 U=u*k;V=np.array([-u[1],u[0]])*k
 dx,dy=a-U*13-V*56
 return src.transform((SIZE,SIZE),Image.Transform.AFFINE,(U[0],V[0],dx,U[1],V[1],dy),Image.Resampling.BICUBIC)
def main():
 target=Image.new('RGBA',(SIZE*5,SIZE*11));row=0
 for name,panels,weapon_y,clothes_y,sockets in BOARDS:
  art=Image.open(SOURCE/f'Auralis-mage-{name}.png').convert('RGB');scale=art.width/800
  for i,(left,right) in enumerate(zip(panels,panels[1:])):
   src,offset=cut(art,(left+7,weapon_y[0],right-8,weapon_y[1]),scale,staff=True)
   staff=fit_staff(src,np.asarray(offset),*sockets[i],scale)
   target.alpha_composite(staff,(0,row*SIZE))
   for j in range(4):
    a,b=ICON_GRID[row][j:j+2]
    src,_=cut(art,(a+3,clothes_y[0],b-3,clothes_y[1]),scale)
    src=src.crop(src.getbbox())
    src.thumbnail((SIZE-6,SIZE-6),Image.Resampling.LANCZOS)
    target.alpha_composite(src,((j+1)*SIZE+(SIZE-src.width)//2,row*SIZE+(SIZE-src.height)//2))
   row+=1
 if row!=11:raise ValueError('All eleven approved sheets required')
 OUT.parent.mkdir(parents=True,exist_ok=True)
 target.save(OUT,quality=85,alpha_quality=100,method=6)
 print(OUT,OUT.stat().st_size)
if __name__=='__main__':main()
