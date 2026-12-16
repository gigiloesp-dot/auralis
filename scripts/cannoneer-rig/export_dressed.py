"""Approval raster for the complete Forge Apprentice outfit in idle and recoil.
All equipment remains independent. This fast path is selected only when all
four starter clothing slots and the starter cannon are worn at once.
"""
from export_carry import *
from PIL import Image
BASE=Path(__file__).resolve().parent
OUT=R/'assets/equipment/cannoneer-starter/painted'
SOURCE_DRESSED=Image.open(BASE/'dwarf-outfit-a-approved.png').convert('RGB').resize(ART.size,Image.Resampling.LANCZOS)
def exact(d):
 i=FACE.index(d);j=i%4;k=i//4
 _,scale,x0,y0=registration(d)
 w,h=SOURCE_DRESSED.size
 img=mask(SOURCE_DRESSED.crop((j*w//4,k*h//2,(j+1)*w//4,(k+1)*h//2)),True)
 pic=img.resize((round(img.width*scale),round(img.height*scale)),Image.Resampling.LANCZOS)
 raw=Image.new('RGBA',(192,256));raw.alpha_composite(pic,(x0,y0))
 return raw
def publish():
 OUT.mkdir(parents=True,exist_ok=True)
 frames=[]
 image=Image.new('RGBA',(1024,1024))
 x=y=row=0
 # Eight idle frames plus eight sampled points across the approved single-shot recoil.
 samples=(0,2,4,7,8,10,12,15)
 N=len(samples)
 for i,d in enumerate(D):
  body=exact(d)
  for n in range(-1,N):
   im=body if n<0 else warp(body,shift(d,samples[n]/(SHOT-1)))
   p=Image.new('RGBA',(192,262));p.alpha_composite(im)
   p=p.resize((80,109),Image.Resampling.LANCZOS)
   x0,y0,x1,y1=p.getbbox();w,h=x1-x0,y1-y0
   if x+w+2>image.width:x=0;y+=row;row=0
   assert y+h+2<=image.height
   image.paste(p.crop((x0,y0,x1,y1)),(x+1,y+1))
   frames.append(dict(filename=d if n<0 else f'{d}-{n}',rotated=False,trimmed=True,sourceSize=dict(w=80,h=109),spriteSourceSize=dict(x=x0,y=y0,w=w,h=h),frame=dict(x=x+1,y=y+1,w=w,h=h)))
   x+=w+2;row=max(row,h+2)
 image=image.crop((0,0,image.width,y+row));image.save(OUT/'dwarf-dressed.webp',quality=57,alpha_quality=82,method=6)
 (OUT/'atlas.json').write_text(json.dumps({'frames':frames},separators=(',',':'))+'\n')
 print(len(frames),'approved painted poses',sum(f.stat().st_size for f in OUT.iterdir()),'bytes')
if __name__=='__main__':publish()
