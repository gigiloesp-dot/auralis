"""Pack exact transparent wardrobe drawings at native sprite-atlas resolution."""
import base64,json,re,struct,sys
from pathlib import Path
from PIL import Image,ImageChops
SOURCE=Path(sys.argv[1])
ROOT=Path(__file__).resolve().parents[2]
CUFFS='--cuffs-only' in sys.argv
args=[a for a in sys.argv[2:] if a!='--cuffs-only']
OUT=Path(args[0]) if args else ROOT
DIR=OUT/'assets/equipment/warrior-linen/gait'
DIR.mkdir(parents=True,exist_ok=True)
JS=OUT/'js/characters'
JS.mkdir(parents=True,exist_ok=True)
SIZE=1536;PAGE=0
sheet=Image.new('RGBA',(SIZE,SIZE))
x=y=row=0;cells=[]
def flush():
 global PAGE,sheet,x,y,row
 if y+row==0:return
 sheet.crop((0,0,SIZE,y+row)).save(DIR/f'page-{PAGE}.webp',quality=78,alpha_quality=100,method=6,exact=False)
 PAGE+=1;sheet=Image.new('RGBA',(SIZE,SIZE));x=y=row=0
def add(im):
 global x,y,row
 box=im.getbbox() or (0,0,1,1)
 a,b,c,d=box
 w,h=c-a,d-b
 if x+w+2>SIZE:x=0;y+=row;row=0
 if y+h+2>SIZE:flush()
 sheet.paste(im.crop(box),(x+1,y+1))
 cells.append(struct.pack('<7H',PAGE,x+1,y+1,w,h,a,b))
 x+=w+2;row=max(row,h+2)
# Sort by height and visual size to minimize transparent gutters. Record the
# frame-lookup array in stable logical pose/slot order instead of image order.
poses=[]
parts={}
data=JS/'warriorLinenGaitData.js'
if CUFFS:
 text=data.read_text()
 old=base64.b64decode(json.loads(re.search(r'warriorLinenGaitData=(".*");',text)[1]))
 assert len(old)==4096*14
 preserved={struct.unpack_from('<H',old,i*14)[0] for i in range(4096) if i%4!=3}
 # reuse the previous cuff-only pages if this is a later regeneration
 PAGE=max(preserved)+1
 parts.update({i:old[i*14:(i+1)*14] for i in range(4096)})
i=0
for armed,samples in [('armed',24),('plain',40)]:
 for d in range(8):
  for n in range(samples*2):
   f=d*145+97+n if armed=='armed' else 16+d*80+n
   for slot in ('pants','boots','chest','gloves'):
    if not CUFFS or slot=='gloves':
     im=Image.open(SOURCE/f'{armed}-{f}-{slot}.png').convert('RGBA')
     assert im.size==(100,112)
     box=im.getbbox()
     poses.append((i,im,0 if not box else box[3]-box[1]))
    i+=1
for i,im,_ in sorted(poses,key=lambda p:-p[2]):
 add(im)
 parts[i]=cells[-1]
flush()
if CUFFS:
 for image in DIR.glob('page-*.webp'):
  if int(image.stem.split('-')[-1])>=PAGE:image.unlink()
encoded=base64.b64encode(b''.join(parts[i] for i in range(4096))).decode()
data.write_text(f'// Generated with pack_linen_gait.py.\nexport const WARRIOR_LINEN_GAIT_PAGES={PAGE};\nexport const warriorLinenGaitData={json.dumps(encoded)};\n')
print(f'{len(poses)} transparent gait frames updated / {PAGE} pages / {sum(p.stat().st_size for p in DIR.glob("*.webp"))+len(encoded):,} bytes')
