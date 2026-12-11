"""Generate transparent world-sprite and item icon from the painted blade.

Run from scripts/swordsman-rig: python greatsword/export_starter_sword_art.py
"""
from pathlib import Path
import sys
sys.path.extend(str(Path(__file__).resolve().parents[2]/name) for name in ("swordsman-rig","assassin-rig"))
from greatsword_preview import Image, v, render_sword

dst=Path(__file__).resolve().parents[3]/'assets/equipment/warrior-starter'
dst.mkdir(parents=True,exist_ok=True)
sprite=Image.new('RGBA',(168,32))
render_sword(sprite,v((30,16)),v((1,0)))
sprite.save(dst/'sword.png',optimize=True)

display=sprite.rotate(38,expand=True,resample=Image.Resampling.BICUBIC)
display=display.crop(display.getbbox())
display.thumbnail((88,88),Image.Resampling.LANCZOS)
icon=Image.new('RGBA',(96,96))
icon.alpha_composite(display,((96-display.width)//2,(96-display.height)//2))
icon.save(dst/'sword-icon.png',optimize=True)
