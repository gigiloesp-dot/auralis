from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import binary_fill_holes,label,binary_dilation
src=Image.open('dwarf-approved.png').convert('RGB')
order=('s','se','e','ne','n','nw','w','sw'); D=('e','se','s','sw','w','nw','n','ne')
out=Image.new('RGBA',(192*8,256)); dbg=Image.new('RGB',(960,704),'#293432');draw=ImageDraw.Draw(dbg)
manual={'s':0,'se':0,'e':1,'ne':0,'n':0,'nw':0,'w':0,'sw':0}
for i,d in enumerate(order):
 x=i%4*src.width//4;y=i//4*src.height//2
 art=src.crop((x,y,(i%4+1)*src.width//4,(i//4+1)*src.height//2))
 a=np.array(art,dtype=float);r,g,b=np.moveaxis(a,-1,0)
 dif=np.sqrt((r-40)**2+(g-54)**2+(b-50)**2)
 mask=(dif>14)&(np.maximum.reduce([r,g,b])>55)
 ids,c=label(mask);size=np.bincount(ids.ravel());size[0]=0
 main=np.isin(ids,np.flatnonzero(size>size.max()*.035));core=binary_fill_holes(main)
 soft=np.clip((dif-11)/27,0,1)
 alpha=np.multiply(np.maximum(soft,core*.94),binary_dilation(core,iterations=1))
 alpha[alpha<.19]=0
 a0=Image.fromarray(np.uint8(a)).convert('RGBA');a0.putalpha(Image.fromarray(np.uint8(alpha*255)))
 a0=a0.crop(a0.getbbox())
 h=155;w=round(a0.width*h/a0.height)
 a0=a0.resize((w,h),Image.Resampling.LANCZOS)
 x=96-w//2+manual[d];yn=246-h
 out.alpha_composite(a0,(D.index(d)*192+x,yn))
 tile=Image.new('RGB',(192,256),'#283432');tile.paste(a0,(x,yn),a0)
 dd=ImageDraw.Draw(tile)
 for t in range(10,192,10):
  dd.line((t,35,t,246),fill='#819191',width=1)
 for t in range(40,251,10):
  dd.line((38,t,153,t),fill='#819191',width=1);dd.text((17,t-5),str(t),fill='white')
 for t in range(50,151,10):dd.text((t-4,17),str(t),fill='white')
 dd.text((8,9),d,fill='white')
 dbg.paste(tile.resize((240,320),Image.Resampling.NEAREST),(i%4*240,i//4*352))
out.save('dwarf-native.png')
dbg.save('dwarf-joint-grid.png')
