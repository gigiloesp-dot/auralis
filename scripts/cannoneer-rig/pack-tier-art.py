from PIL import Image,ImageDraw
from scipy.ndimage import binary_fill_holes,label,binary_closing,binary_propagation,binary_dilation,find_objects
import numpy as np
import sys
from pathlib import Path
src=Path(sys.argv[1]) # directory containing Auralis-cannoneer-{01-04,05-08,09-11}.png
out=Path(__file__).resolve().parents[2]/'assets/equipment/cannoneer-tiers'
out.mkdir(parents=True,exist_ok=True)
cell=88
sheet=Image.new('RGBA',(cell*5,cell*11))
boards=[
 ('01-04',[8,204,402,599,798],(379,478),(488,566),[16,61,110,152,195]),
 ('05-08',[8,204,400,598,797],(376,470),(482,551),[13,62,107,151,195]),
 ('09-11',[4,272,539,797],(374,480),(492,562),[14,78,137,195,254])]
row=0
for name,xs,gunys,clothesys,examples in boards:
 img=Image.open(src/f'Auralis-cannoneer-{name}.png').convert('RGB')
 sc=img.width/800
 def part(box):
  s=img.crop(tuple(round(a*sc) for a in box));arr=np.asarray(s).astype(float);r,g,b=np.moveaxis(arr,-1,0)
  # Dark paper is neutral warm, evenly low value. Keep the connected painted
  # object, including its dark seams; ignore disconnected engraving shadows.
  bg=np.median(np.concatenate([arr[:3].reshape(-1,3),arr[-3:].reshape(-1,3),arr[:,:2].reshape(-1,3),arr[:,-2:].reshape(-1,3)]),axis=0)
  val=np.max(arr-bg,axis=2)
  ids,_=label(val>17);counts=np.bincount(ids.ravel());counts[0]=0
  solid=np.isin(ids,np.flatnonzero(counts>=max(18,counts.max()*.08)))
  solid=binary_propagation(solid,mask=(val>4)&binary_dilation(solid,iterations=6))
  solid=binary_fill_holes(binary_closing(solid,iterations=3)|solid)
  ids,_=label(solid);keep=[i for i,area in enumerate(find_objects(ids),1) if area and area[1].stop-area[1].start>=7 and area[0].stop-area[0].start>=5 and np.count_nonzero(ids[area]==i)>75];solid=np.isin(ids,keep)
  alpha=(np.where(solid,np.clip((val+2)/8,0,1),0)*255).astype('uint8')
  s.putalpha(Image.fromarray(alpha))
  return s.crop(s.getbbox())
 for left,right in zip(xs,xs[1:]):
  strips=[part((left+6,gunys[0],right-6,gunys[1]))]
  offsets=[left+(x-examples[0]+(examples[0]-xs[0]))*(right-left)/(xs[1]-xs[0]) for x in examples]
  strips.extend(part((a+4,clothesys[0]+2,b-4,clothesys[1]-1)) for a,b in zip(offsets,offsets[1:]))
  for col,s in enumerate(strips):
   s.thumbnail((cell-4,cell-4),Image.Resampling.LANCZOS)
   sheet.alpha_composite(s,(col*cell+(cell-s.width)//2,row*cell+(cell-s.height)//2))
  row+=1
sheet.save(out/'parts.webp',quality=84,alpha_quality=100,method=6)
