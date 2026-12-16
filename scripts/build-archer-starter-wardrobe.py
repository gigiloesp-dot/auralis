"""Paint fitted starter clothing layers over the actual Archer sprites.

Requires NumPy and Pillow. Pass the directory holding the canonical base actor
and approved movement/attack atlases if they are absent in a sparse checkout.
Output is a Phaser multiatlas. Source art and world coordinates aren't edited.
"""
import json
import re
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[1]
ASSET=ROOT/'assets/actors/heroes/base'
SRC=Path(sys.argv[1]) if len(sys.argv)>1 else ASSET
OUT=ASSET/'archer-wardrobe'
OUT.mkdir(exist_ok=True)
SLOTS=('chest','pants','boots','gloves')
DIRS=['e','se','s','sw','w','nw','n','ne']
SKILL_COLUMNS=23
BASIC_DIRS=['e','n','s','ne','se']
RESAMPLE=Image.Resampling.LANCZOS
def art(name):
    p=ASSET/name
    return Image.open(p if p.exists() else SRC/name).convert('RGBA')
def rows(name,field=None):
    text=(ROOT/f'js/characters/animations/{name}.js').read_text()
    return json.JSONDecoder().raw_decode(text.split(f'{field}=' if field else '=')[-1].strip())[0]
def shade(rgb,light,grain=0):
    return np.clip(np.asarray(rgb)+light[:,:,None]*np.array([.88,.75,.58])+grain,0,255)
def segment(x,y,a,b):
    vx,vy=np.asarray(b)-a
    t=np.clip(((x-a[0])*vx+(y-a[1])*vy)/max(vx*vx+vy*vy,1),0,1)
    return (x-a[0]-t*vx)**2+(y-a[1]-t*vy)**2,t
def layer(rgb,weight,alpha):
    arr=np.uint8(np.dstack((rgb,np.clip(alpha*weight,0,255))))
    arr[arr[:,:,3]<4]=0
    return Image.fromarray(arr,'RGBA')

# For each cell, shirt, trousers, boots and cuffs inherit the exact contours
# and lighting in its current authored pose. The grip and braid stay on top.
def dress(im,p,d,sz):
    im=im.resize(sz,RESAMPLE)
    w,h=sz;y,x=np.mgrid[:h,:w].astype(float)
    arr=np.asarray(im).astype(float);r,g,b,a=np.moveaxis(arr,-1,0)
    neck,chest,hips,rh,lh,rf,lf=p
    gray=(r+g+b)/3
    warm=r-b
    # Red hair is preserved rather than a loose sheet covering the back braid.
    dark_hair=((r-g)>np.maximum(26,(g-b)*1.03))&((g-b)>20)&(g<137)&(r>1.39*g)
    skin=(r-b>25)&(g-b>8)
    slant=hips[0]-neck[0]
    t=np.clip((y-neck[1])/max(hips[1]-neck[1],1),0,1)
    center=neck[0]+slant*t
    dist=np.abs(x-center)
    dy=max(hips[1]-neck[1],h*.17)
    key=(h/128)
    profile=d in ('e','w')
    # Define a slim torso with wide shoulders, tapered waist and a linen hem.
    radius=(np.interp(t,[0,.16,.51,.73,1],[11,19,17,13.2,15]) * (0.91 if profile else 1))*key
    hem=hips[1]+4.2*key+(x-hips[0])*(.08 if d in ('e','se','ne') else -.08)
    top=neck[1]+4*key+np.maximum(0,(7*key-dist))*.64
    torso=(y>=top)&(y<=hem)&(dist<=radius)
    # Muted gray native fabric is part of the torso even when projected
    # to the side. It never includes the face, bare arms, or hair.
    torso|=(warm<32)&(y>neck[1]+7*key)&(y<hips[1]-8*key)&(dist<22*key)
    inches=(y-neck[1])/dy
    upper=(y>=neck[1]+2*key)&(y<=neck[1]+14*key)&(dist<=radius+(4.5 if not profile else 4)*key)
    shoulders=upper&((dist>radius*.70)|(y<neck[1]+7*key))
    braid_axis=(dist<9.5*key) if d=='n' else ((x-center)*(-1 if d in ('e','ne','se') else 1)>3*key)
    protect_braid=dark_hair&braid_axis&(d!='s')
    torso=(torso|shoulders)&~protect_braid
    for hand in (rh,lh):
        # Crossed painted forearms occlude the chest in several active poses.
        side=np.sign(hand[0]-center.mean()) or 1
        shoulder=np.array([neck[0]+side*10*key,neck[1]+10*key])
        d_arm,along=segment(x,y,shoulder,hand)
        torso&=~(skin&(d_arm<(4.25*key)**2)&(along>.49)&(np.hypot(*(hand-shoulder))>10*key))
    vest=torso&(dist<radius*.78)&(inches>.17)&(y<hem-3.4*key)
    opening=dist<max(1.0,key*1.3)+np.maximum(0,.60-inches)*5*key
    if d in ('s','se','sw','e','w'):vest&=~(opening&(inches<.40))
    fabric=np.clip(gray-np.where(skin,161,116),-42,50)*.71
    grain=((x*17+y*23)%11-5)*.49
    leather=shade([107,75,48],fabric*.78,grain[:,:,None])
    linen=shade([216,187,144],(gray-155)*.45,grain[:,:,None])
    top_rgb=np.where(vest[:,:,None],leather,linen)
    seam=vest&(np.abs(dist-radius*.72)<.61*key)
    top_rgb[seam]+=np.array([24,18,11])
    belt=torso&(abs(y-(hips[1]-3.2*key+.10*(x-hips[0])))<1.05*key)
    top_rgb=np.where(belt[:,:,None],shade([96,61,34],fabric*.50),top_rgb)
    if d in ('s','se','sw','e','w'):
        buckle=belt&(abs(x-center-(3.4*key if profile else 0))<1.7*key)
        top_rgb[buckle]=[171,132,72]
        lace=vest&(dist<1.10*key)&(inches>.29)&(inches<.71)&(((y+np.abs(x-center))*1.07)%(3.4*key)<.82*key)
        top_rgb[lace]=[150,112,68]

    # Refit the trousers and boots to whichever of the two foot trajectories
    # owns each pixel, independent of global height of that foot in a stride.
    left_start=(hips[0]-4*key,hips[1]);right_start=(hips[0]+4*key,hips[1])
    if rf[0]<lf[0]:left_foot,right_foot=rf,lf
    else:left_foot,right_foot=lf,rf
    # Toes are the baseline anchor, not ankle center: use the shorter route to
    # the drawn foot, so a tucked leg and a planted leg are fit independently.
    def foot_split(foot,start):
        fx,fy=foot;calf=(fx*.79+start[0]*.21,fy-(fy-start[1])*.46)
        d1,_=segment(x,y,start,calf);d2,_=segment(x,y,calf,foot)
        return np.minimum(d1,d2),fy-max(8*key,(fy-start[1])*.30)
    ld,lband=foot_split(left_foot,left_start)
    rd,rband=foot_split(right_foot,right_start)
    band=np.where(ld<=rd,lband,rband)
    footdist=np.sqrt(np.minimum(ld,rd))
    leg_start=hips[1]+.25*key
    legs=(y>=leg_start)&((footdist<28*key)|(y>hips[1]+13*key))&~(protect_braid&(y<hips[1]+12*key))
    # Keep painted fist pixels out of the trousers even when the arm crosses
    # the hip. The original sprite composited them in front of the thighs.
    right_dist=(x-rh[0])**2+(y-rh[1])**2
    left_dist=(x-lh[0])**2+(y-lh[1])**2
    cl=(np.minimum(right_dist,left_dist)<(6.3*key)**2)&skin&(y<hips[1]+24*key)
    legs&=~cl
    pants=legs&(y<band+0.9*key)
    boots=legs&(y>=band)
    trouser=shade([106,101,72],np.clip(gray-np.where(skin,157,110),-40,46)*.39,grain[:,:,None])
    fold=pants&(((x*.29+y*.86)%11.9)<1.02)&(y>hips[1]+11*key)
    trouser[fold]-=np.array([6,5,4])
    boot_rgb=shade([119,73,43],(gray-142)*.55,grain[:,:,None])
    boot_lip=boots&(y<band+2.6*key)
    boot_rgb[boot_lip]+=np.array([19,13,9])
    shaft_seam=boots&(y>band+2.6*key)&(footdist<2.1*key)
    boot_rgb[shaft_seam]-=np.array([6,5,4])

    # The signed wrist-to-shoulder entry controls the cuff angle, without
    # coloring the painted hand/face or moving the bow socket.
    cuffs=np.zeros((h,w),bool)
    edge=np.zeros((h,w),bool)
    for hand in (rh,lh):
        dx=hand[0]-chest[0];dyh=hand[1]-chest[1]
        norm=max(1,np.hypot(dx,dyh))
        ux,uy=dx/norm,dyh/norm
        q=(x-hand[0])*ux+(y-hand[1])*uy
        perp=np.abs(-(x-hand[0])*uy+(y-hand[1])*ux)
        forearm=(q>-8.6*key)&(q<-1.5*key)&(perp<4.2*key)
        # When close to the face, keep the wrist treatment confined to
        # the small end of the traced forearm, never portrait pixels.
        forearm&=((y>neck[1]+3.4*key)|(np.abs(x-neck[0])>13*key))
        cuff=forearm&skin&~protect_braid
        cuffs|=cuff;edge|=cuff&((q<-6.8*key)|(q>-2.4*key))
    cuff_rgb=shade([106,67,41],(gray-147)*.40,grain[:,:,None])
    cuff_rgb[edge]+=np.array([25,17,10])
    a=np.where(a<57,0,a)
    return [layer(np.clip(rgb,0,255),m,a) for rgb,m in [(top_rgb,torso),(trouser,pants),(boot_rgb,boots),(cuff_rgb,cuffs)]]

def atlas_files():
    native=art('archer.png')
    atlas=(ASSET/'archer.json') if (ASSET/'archer.json').exists() else SRC/'archer.json'
    meta=json.loads(atlas.read_text())['frames']
    hands= (ROOT/'js/characters/neutralHandSockets.js').read_text().split('archer:',1)[1].split('paladin:',1)[0].strip().rstrip(',').strip()
    hands=json.loads(hands.replace(',\n ]','\n ]'))
    # Legacy stills serve idle, first basic shot, hit and death. For the visual
    # position define the joints in the original cell rather than its baseline.
    centers={
      'idle/e':(99,101,104,144),'idle/w':(88,86,87,144),
      'idle/s':(96,96,96,147),'idle/n':(94,94,96,148),
      'idle/se':(96,96,97,145),'idle/sw':(96,96,96,145),
      'idle/ne':(101,101,99,145),'idle/nw':(90,90,94,145),
    }
    for name,obj in meta.items():
        bank,d=name.split('/')
        bi=['idle','run-a','run-b','attack'].index(bank)
        hi=DIRS.index(d)
        f=obj['frame'];x,y,w,h=(f[k] for k in ('x','y','w','h'))
        im=native.crop((x,y,x+w,y+h))
        # Locate actual feet in native legacy shots from the bottom silhouette.
        a=np.array(im)[:,:,3];yy,xx=np.where(a>165);bottom=int(yy.max())
        rowsel=yy>bottom-(20 if bank=='idle' else 28)
        xs,ys=xx[rowsel],yy[rowsel]
        pivot=(np.quantile(xs,.17)+np.quantile(xs,.83))*.5
        feet=[(float(np.median(xs[k])),float(np.quantile(ys[k],.95))) if np.any(k) else (p,bottom) for k,p in [(xs<pivot,pivot-8),(xs>=pivot,pivot+8)]]
        nx,cx,hx,hy=centers.get(name,(98,98,97,144 if bank=='attack' else 138))
        ny=96 if bank=='idle' else 89
        cy=121 if bank=='idle' else 113
        rh,ry,lh,ly=hands[bi][hi]
        p=[(nx,ny),(cx,cy),(hx,hy),(rh,ry),(lh,ly),*feet]
        yield 'base/'+name,im,np.array(p)*.5,d,(w//2,h//2)
    specs=[
     ('side-walk','archer-side-walk-fixed.webp',192,256,rows('archerSideWalkData'),.82,224,lambda i:'e'),
     ('side-run','archer-side-high-knee.webp',192,256,rows('archerHighKneeData'),.82,224,lambda i:'e'),
     ('vertical','archer-vertical-gaits.webp',192,256,rows('archerGaitAtlasData','verticalAnchors'),.82,224,lambda i:'s' if i%16>=8 else 'n'),
     ('diagonal','archer-diagonal-gaits.webp',192,256,rows('archerDiagonalAtlasData'),.82,224,lambda i:'se' if i%16>=8 else 'ne'),
     ('combo','archer-three-shot.webp',132,156,rows('archerComboAtlasData'),4/3,139.5,lambda i:BASIC_DIRS[i//32]),
     ('skill','archer-skill-motions.webp',88,100,rows('archerSkillPoseData'),2,90,lambda i:BASIC_DIRS[i//90]),
    ]
    for token,name,w,h,data,unit,base,direction in specs:
        sheet=art(name);ncols=sheet.width//w
        for i,row in enumerate(data):
            if direction(i) not in DIRS:continue
            sx=(i%ncols)*w;sy=(i//ncols)*h
            p=np.array(row).reshape(-1,2)/unit+[w/2,base]
            fac=.5 if h==256 else 1
            yield f'{token}/{i}',sheet.crop((sx,sy,sx+w,sy+h)),p*fac,direction(i),(int(w*fac),int(h*fac))

WIDTH=1024
HEIGHT=1024
pages=[]
sheet=Image.new('RGBA',(WIDTH,HEIGHT));entries=[];col=y=row_h=0
def done():
    global sheet,entries,col,y,row_h
    if not entries:return
    img=f'layer-{len(pages)}.webp'
    sheet.crop((0,0,WIDTH,y+row_h)).save(OUT/img,format='WEBP',lossless=True,method=5)
    pages.append(dict(image=img,format='RGBA8888',size=dict(w=WIDTH,h=y+row_h),scale=1,frames=entries))
    sheet=Image.new('RGBA',(WIDTH,HEIGHT));entries=[];col=y=row_h=0
def insert(name,im):
    global col,y,row_h
    rr=im.getbbox() or (0,0,1,1)
    trimmed=im.crop(rr);w,h=trimmed.size
    if col+w+2>WIDTH:col=0;y+=row_h;row_h=0
    if y+h+2>HEIGHT:done()
    col+=1
    sheet.paste(trimmed,(col,y+1))
    entries.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=im.width,h=im.height),
        spriteSourceSize=dict(x=rr[0],y=rr[1],w=w,h=h),frame=dict(x=col,y=y+1,w=w,h=h)))
    col+=w+1;row_h=max(row_h,h+2)
samples=['base/idle/s','base/idle/e','base/idle/n','base/idle/se','side-run/2','side-run/22','vertical/23','diagonal/22','combo/20','combo/27','skill/19','skill/69','skill/107','skill/208','skill/381','skill/446']
review=Image.new('RGBA',(720,672),'#c9c1ad')
for name,im,p,d,sz in atlas_files():
    layers=dress(im,p,d,sz)
    for slot,geo in zip(SLOTS,layers):insert(slot+'/'+name,geo)
    if name in samples:
        v=im.resize(sz,RESAMPLE)
        for geo in layers:v.alpha_composite(geo)
        box=v.getbbox();v=v.crop(box);v.thumbnail((171,145),RESAMPLE)
        if v.height<137:v=v.resize((int(v.width*137/v.height),137),RESAMPLE)
        k=samples.index(name);x=(k%4)*180;y0=(k//4)*168
        review.alpha_composite(v,(x+(180-v.width)//2,y0+144-v.height))
        ImageDraw.Draw(review).text((x+10,y0+149),name,fill='#252018')
done()
(OUT/'atlas.json').write_text(json.dumps({'textures':pages},separators=(',',':'))+'\n')
if len(sys.argv)>2:review.convert('RGB').save(sys.argv[2])
print(len(pages),sum(len(p['frames']) for p in pages),'wardrobe frames')
