"""Bake the paladin's 15 active-skill gestures in all eight approved facings.

Pose tracks are presentation only. The shared body uses the approved gait rig
and weapon sockets; this exporter draws neither weapon art nor hit effects.
"""
import base64
import concurrent.futures
import hashlib
import json
import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image
from paladin_rig import D, RIGS, H, W, v, rotate, norm, dim

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'assets/actors/heroes/base/paladin-skills'
DATA = ROOT / 'js/characters/animations/paladinSkillFrames.js'
SAMPLES = 10
GROUP = 3
FLOOR = 246
ORIGIN = 96
FIELDS = ('head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle')
RIGHT = {'e':0,'se':0,'s':0,'sw':0,'w':1,'nw':1,'n':1,'ne':1}
# root (forward, side, down); right and left wrist (forward, outward, down);
# right and left fore-aft foot adjustments, sword vector (forward,outward,down),
# body pitch, shield clocking in degrees. Time ranges from 0 to 1.
def k(t, root=(0,0,0), r=(0,0,0), l=(0,0,0), feet=(0,0),
      blade=(0,.06,1), lean=0, shield=0):
    return t, np.array((*root,*r,*l,*feet,*blade,lean,shield),dtype=float)

TRACKS = (
    # Holy Strike: high right-side load, then a firm downward cleave.
    (k(0), k(.22,(-5,0,3),(-7,12,-73),(7,-4,-18),blade=(-.15,.22,-1),lean=-6),
     k(.44,(9,0,9),(22,-12,-12),(6,9,-7),(12,-4),(.6,-.33,1),12),
     k(.65,(5,0,5),(13,-8,3),(4,6,-6),(8,-4),(.65,-.3,1),6), k(1)),
    # Faith Guard: square brace and hold the shield high by the chin.
    (k(0), k(.28,(2,-4,9),(-7,12,-6),(19,-12,-52),(3,-7),shield=-10),
     k(.72,(2,-4,12),(-7,12,-5),(17,-11,-55),(4,-7),shield=-13),k(1)),
    # Heal: palm returns to the sternum; gently opens upward at the release.
    (k(0), k(.24,(0,0,2),(11,-35,-42),(-4,7,0),blade=(-.2,-.12,1),lean=-2),
     k(.55,(-2,0,-1),(15,-24,-61),(-4,7,2),blade=(.12,-.18,.92),lean=-3),
     k(.77,(0,0,1),(15,-20,-44),(-2,5,0),lean=-1),k(1)),
    # Guardian Aura: opens a wide stance and holds both arms out low.
    (k(0), k(.23,(0,0,6),(-3,12,-20),(5,12,-20),(4,-4)),
     k(.49,(0,0,8),(5,43,-31),(7,45,-29),(7,-7),(.1,1,.6),-1,19),
     k(.72,(0,0,6),(4,30,-25),(6,35,-23),(6,-6),(.07,.88,.7),0,13),k(1)),
    # Judgment: rise, salute skyward on a straight arm; no cleave.
    (k(0), k(.18,(0,0,2),(-2,15,-42),(10,-11,-17),blade=(.1,.38,-1)),
     k(.48,(-2,0,-4),(-5,13,-104),(12,-14,-22),blade=(-.1,.07,-1),lean=-5),
     k(.68,(-2,0,-2),(-4,12,-91),(12,-12,-21),blade=(-.08,.12,-1),lean=-4),k(1)),
    # Shield Ram: coil behind shield, then push downcourt without translation.
    (k(0),k(.19,(-9,-5,9),(-10,14,7),(-8,-9,-18),(-2,-9),(-.5,.4,.85),-9,-14),
     k(.40,(15,-5,17),(-22,20,7),(48,-10,-34),(3,-9),(-.8,.4,.65),18,-23),
     k(.61,(9,-4,12),(-16,17,5),(33,-6,-29),(3,-8),(-.65,.3,.75),13,-13),k(1)),
    # Solar Arc: horizontally load right, turn past center, follow through left.
    (k(0),k(.18,(-6,4,6),(-13,31,-31),(8,1,-17),(4,-7),(-.6,.9,-.08),-5),
     k(.36,(4,2,7),(35,20,-28),(13,6,-19),(9,-5),(.88,.7,0),6),
     k(.56,(10,-6,9),(22,-40,-25),(7,13,-6),(9,-5),(.38,-1,.04),11),
     k(.76,(4,-3,6),(11,-27,-20),(4,9,-5),(6,-3),(.25,-.9,.09),5),k(1)),
    # Cleansing Light: she flicks her palm outward with the shield drawn away.
    (k(0),k(.23,(-2,0,3),(1,-14,-39),(-8,14,3),blade=(0,.16,1),lean=-1),
     k(.48,(6,0,2),(48,26,-48),(-12,19,3),(5,-4),(.42,.85,-.06),9),
     k(.69,(3,0,2),(31,20,-39),(-7,12,2),(4,-2),(.35,.76,.14),4),k(1)),
    # Seal of Resolve: glance down while the low shield taps the stone.
    (k(0),k(.20,(-3,0,3),(-5,14,-10),(8,-3,-37),blade=(-.25,.25,1),shield=-20),
     k(.46,(7,-5,23),(-3,17,-11),(17,-9,15),(10,-11),(-.25,.31,.92),15,21),
     k(.68,(4,-5,20),(-3,16,-7),(15,-8,12),(9,-10),(-.25,.25,1),12,18),k(1)),
    # Radiant Lance: chamber at her side and show a straight extended sword.
    (k(0),k(.24,(-9,0,6),(-23,19,-34),(8,10,-16),(1,-11),(-.6,.8,-.12),-8),
     k(.46,(13,0,13),(56,0,-36),(-5,22,3),(23,-11),(1,0,0),15),
     k(.65,(7,0,10),(33,0,-29),(0,17,-5),(16,-9),(.96,0,.06),8),k(1)),
    # Oath of Retribution: sword locks diagonally across the shield.
    (k(0),k(.24,(0,0,5),(8,7,-46),(11,6,-40),(2,-5),(.2,.3,-1),0,-5),
     k(.50,(-1,-3,9),(18,-33,-34),(19,-13,-39),(3,-7),(.12,-1,-.8),3,-27),
     k(.72,(-2,-3,8),(15,-29,-31),(17,-12,-37),(3,-6),(.16,-.95,-.73),2,-23),k(1)),
    # Sanctuary: lift, plant sword point down, settle with a bowed head.
    (k(0),k(.17,(-2,0,1),(8,11,-52),(-3,8,-16),blade=(0,.25,-1),lean=-3),
     k(.48,(7,0,19),(21,-15,4),(1,26,-17),(11,-6),(.05,-.10,1),14),
     k(.73,(7,0,18),(20,-14,3),(1,25,-17),(10,-6),(.05,-.10,1),13),k(1)),
    # Dawn Bell: bring shield up and tap its presented edge with the grip.
    (k(0),k(.24,(-2,0,4),(1,24,-28),(8,18,-57),blade=(0,.42,-.75),shield=-27),
     k(.44,(4,0,5),(10,-32,-49),(16,-12,-50),(4,-4),(.2,-.60,-.81),4,8),
     k(.66,(-1,0,3),(4,9,-37),(10,9,-54),(2,-3),(.14,.37,-.73),-3,-15),k(1)),
    # Beacon: open palm rises far from her torso while her shield rests.
    (k(0),k(.23,(1,0,1),(2,33,-43),(-9,6,6),blade=(.07,.6,1),lean=1),
     k(.49,(-4,2,-4),(-4,40,-93),(-10,7,7),blade=(.1,.7,.5),lean=-5),
     k(.73,(-3,2,-2),(-3,35,-83),(-8,6,6),blade=(.1,.64,.65),lean=-3),k(1)),
    # Dawn Verdict: two short crossed sweeps, then the distinctive high finisher.
    (k(0), k(.10,(-4,3,4),(-10,25,-47),(9,-5,-30),blade=(-.52,.9,-.35)),
     k(.28,(9,-5,8),(23,-32,-21),(5,16,-14),(9,-6),(.63,-1,.25),8),
     k(.42,(-2,-4,5),(-8,-27,-52),(17,5,-21),(7,-8),(-.38,-.95,-.4),-5),
     k(.55,(8,4,9),(25,32,-21),(13,-2,-17),(10,-4),(.73,1,.24),8),
     k(.66,(-5,0,3),(-7,15,-87),(16,-10,-37),(8,-7),(.01,.17,-1),-8),
     k(.79,(12,0,16),(30,-10,-10),(15,-5,-9),(13,-9),(.49,-.19,1),16),
     k(.91,(5,0,6),(13,-3,-4),(6,-3,-4),(8,-5),(.38,-.13,1),6), k(1)),
)

def interpolate(track,t):
    for (a,x),(b,y) in zip(track,track[1:]):
        if t <= b:
            u=(t-a)/(b-a)
            u=u*u*(3-2*u)
            return x+(y-x)*u
    return track[-1][1]


def solve(start, segment, target, bend=None):
    """Fixed-length chain, with the bend on the original anatomical side."""
    a,b,c=segment.j[:3]
    l1,l2=norm(b-a),norm(c-b)
    ray=target-start
    dist=norm(ray)
    if dist<.1: ray=c-a; dist=norm(ray)
    axis=ray/dist
    ortho=v((-axis[1],axis[0]))
    sign=np.sign((b-a)@v((-(c-a)[1],(c-a)[0]))) or 1
    if bend is not None:
        sign=bend
    dist=np.clip(dist,abs(l1-l2)+.18,l1+l2-.08)
    base=(l1*l1+dist*dist-l2*l2)/(2*dist)
    joint=start+axis*base+ortho*(sign*math.sqrt(max(0,l1*l1-base*base)))
    return joint,start+axis*dist


def generate(task):
    direction,i,j=task
    rig=RIGS[direction]
    near=0 if rig.profile else rig.near
    right=RIGHT[direction]
    rp,rs,rv,ap,as_,av,bp,bs,bv,fr,fl,ex,ey,ez,pitch,shield=interpolate(TRACKS[i],j/(SAMPLES-1))
    sideSign=1 if right else -1
    side=v((sideSign*(1-.45*abs(rig.dx)),0))
    forward=v((rig.dx,rig.depth*.76))
    def rel(f,s,z):
        return forward*f+side*s+v((0,z))
    hip=rig.pelvis+rel(rp,rs,rv*.76 if rv>0 else rv)
    lean=math.radians(pitch)*(rig.dx if abs(rig.dx)>.1 else -sideSign*.32)
    def turn(pt):
        return hip+rotate(pt-rig.pelvis,lean)
    hands=[]; armArt=[]
    for index,seg in enumerate(rig.arms):
        root,elbow,wrist=seg.j
        off=rig.armOffsets[index]
        s=turn(root)+off
        target=turn(wrist)+off+(rel(ap,as_,av) if index==right else rel(bp,-bs,bv))
        # The grip follows the rendered wrist and not an independent sprite.
        e,w=solve(s,seg,target)
        layer=seg.draw([s,e,w])
        if rig.profile and index==1:
            layer=dim(layer,.85)
        hands.append((s,e,w)); armArt.append(layer)
    legs=[]; legArt=[]
    for index,seg in enumerate(rig.legs):
        h0,k0,a0,t0=seg.j
        off=rig.legOffsets[index]
        h=turn(h0)+off
        a=a0+off+rel(fr if index==right else fl,0,0)
        frontal=abs(rig.dx)<.12
        if frontal: a+=v(((index*2-1)*min(4,max(0,rv*.2)),0))
        # When planted the ankle endpoint remains at its target if reachable;
        # the toe offset stays unchanged to avoid folded or growing feet.
        if rig.profile:
            k_,a=solve(h,seg,a,-1 if rig.dx>0 else 1)
        else:
            # Front/back and diagonal views foreshorten a crouch into camera
            # depth, rather than dislocating knees outward in the screen plane.
            # Blend planted ankle/hip offsets and keep knee travel restrained.
            kneeDepth=rv*.15
            visibleBend=v((rig.dx*min(8,max(0,rv*.45)),kneeDepth))
            k_=k0+off+(h-h0-off)*.53+(a-a0-off)*.47+visibleBend
        t=a+(t0-a0)
        layer=seg.draw([h,k_,a,t])
        if rig.profile and index==1:
            layer=dim(layer,.89)
        legArt.append(layer); legs.append((h,k_,t,a))
    im=Image.new('RGBA',(W,H))
    if near!=-1:
        im.alpha_composite(armArt[1-near])
    elif direction=='n':
        for layer in armArt: im.alpha_composite(layer)
    for index in sorted(range(2),key=lambda q:legs[q][2][1]):
        im.alpha_composite(legArt[index])
    im.alpha_composite(rig.torso(hip,lean,0))
    if near!=-1:
        im.alpha_composite(armArt[near])
    elif direction=='s':
        for layer in armArt: im.alpha_composite(layer)
    if j in (0,SAMPLES-1):
        # Match the locomotion set's actual approved undistorted idle frame.
        from export_gait import neutral
        frame,sockets=neutral(direction)
        im=Image.new('RGBA',(192,262))
        im.alpha_composite(frame)
    else:
        allJoints=[turn(rig.neck+v((0,-28))),turn(rig.neck),hip]
        for group in (hands,legs):
            allJoints.extend(group[q][a] for a in range(len(group[0])) for q in (right,1-right))
        sockets=np.asarray(allJoints)-v((ORIGIN,FLOOR))
    # Unit vector angles are world/screen axes, not facing-local axes.
    sword=rel(ex,ey,ez)
    bladeAngle=math.atan2(sword[1],sword[0])
    payload=np.asarray(np.round(sockets*4),dtype='<i2').tobytes()
    payload+=struct.pack('<hh',round(bladeAngle*8192),round(math.radians(shield)*8192))
    cell=im.crop((0,0,192,262)).resize((96,131),Image.Resampling.LANCZOS)
    return cell.tobytes(),payload


def main():
    ASSETS.mkdir(parents=True,exist_ok=True)
    data=bytearray()
    tasks=[(d,i,j) for i in range(len(TRACKS)) for d in D for j in range(SAMPLES)]
    atlasSize=1536
    atlas=Image.new('RGBA',(atlasSize,atlasSize))
    row=x=y=0
    frames={}
    packed={}
    group=0
    with concurrent.futures.ProcessPoolExecutor(max_workers=8) as pool:
        for i,(plain,record) in enumerate(pool.map(generate,tasks,chunksize=4)):
            data+=record
            image=Image.frombytes('RGBA',(96,131),plain)
            identity=hashlib.sha256(plain).digest()
            if identity not in packed:
                a,b,c,d=image.getbbox()
                w,h=c-a,d-b
                if x+w+2>atlasSize:
                    x=0;y+=row;row=0
                assert y+h+2<=atlasSize,(group,i,x,y,w,h)
                atlas.paste(image.crop((a,b,c,d)),(x+1,y+1))
                packed[identity]={'frame':dict(x=x+1,y=y+1,w=w,h=h),'rotated':False,'trimmed':True,
                    'spriteSourceSize':dict(x=a,y=b,w=w,h=h),'sourceSize':dict(w=96,h=131)}
                x+=w+2;row=max(row,h+2)
            frames[str(i)]=packed[identity]
            if (i+1)%(GROUP*len(D)*SAMPLES)==0:
                atlas.crop((0,0,atlasSize,y+row)).save(ASSETS/f'skills-{group}.webp',quality=72,alpha_quality=100,method=4)
                (ASSETS/f'skills-{group}.json').write_text(json.dumps({'frames':frames},separators=(',',':'))+'\n')
                print(f'Saved bank {group}: {len(frames)} poses',flush=True)
                group+=1
                atlas=Image.new('RGBA',(atlasSize,atlasSize))
                row=x=y=0
                frames={}
                packed={}
    DATA.write_text('export const paladinSkillFrames='+json.dumps(base64.b64encode(data).decode())+';\n')


if __name__=='__main__':
    main()
