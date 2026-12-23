#!/usr/bin/env python3
"""Original artwork for OCHAGWU Data Bundle Guard (PIL-drawn, no third-party assets).
Screenshot is a faithful rendered preview using sample bundle data."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GREEN_D=(6,35,29); GREEN=(11,64,52); GREEN_L=(46,230,168); GOLD=(242,183,5)
INK=(244,255,249); MUTED=(185,228,210)

def font(size, bold=True):
    p="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold \
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p,size) if os.path.exists(p) else ImageFont.load_default()

def shield(d, cx, cy, w, fill=GOLD, inner=GREEN):
    h=w*1.18
    d.polygon([(cx-w/2,cy-h/2),(cx+w/2,cy-h/2),(cx+w/2,cy+h*0.08),
               (cx,cy+h/2),(cx-w/2,cy+h*0.08)], fill=fill)
    w2=w*0.78; h2=h*0.8; cy2=cy-h*0.02
    d.polygon([(cx-w2/2,cy2-h2/2),(cx+w2/2,cy2-h2/2),(cx+w2/2,cy2+h2*0.08),
               (cx,cy2+h2/2),(cx-w2/2,cy2+h2*0.08)], fill=inner)
    bw=w*0.11; gap=w*0.05; total=4*bw+3*gap; x=cx-total/2; base=cy+h*0.16
    for i,frac in enumerate([0.35,0.55,0.78,1.0]):
        bh=h*0.42*frac
        d.rounded_rectangle([x+i*(bw+gap),base-bh,x+i*(bw+gap)+bw,base],
                            radius=bw*0.3,fill=GREEN_L if i<3 else GOLD)

def icon(size):
    img=Image.new("RGB",(size,size),GREEN); d=ImageDraw.Draw(img)
    for r in range(size,0,-max(8,size//14)):
        d.ellipse([size/2-r/2,size/2-r/2,size/2+r/2,size/2+r/2],
                  outline=(14,77,63),width=max(2,size//90))
    shield(d,size/2,size/2,size*0.62)
    return img

os.makedirs(f"{ROOT}/store",exist_ok=True)
icon(512).save(f"{ROOT}/store/icon-512.png")
for name,size in [("mdpi",48),("hdpi",72),("xhdpi",96),("xxhdpi",144),("xxxhdpi",192)]:
    p=f"{ROOT}/android/res/mipmap-{name}"; os.makedirs(p,exist_ok=True)
    icon(size).save(f"{p}/ic_launcher.png")
os.makedirs(f"{ROOT}/windows/resources/icons",exist_ok=True)
icon(192).save(f"{ROOT}/windows/resources/icons/appIcon.png")
icon(192).save(f"{ROOT}/windows/resources/icons/trayIcon.png")

img=Image.new("RGB",(1024,500),GREEN_D); d=ImageDraw.Draw(img)
for x in range(0,1024,64): d.line([(x,500),(x+300,0)],fill=(10,58,47),width=18)
shield(d,190,250,250)
d.text((370,120),"OCHAGWU",font=font(72),fill=GOLD)
d.text((370,205),"Data Bundle Guard",font=font(58),fill=INK)
d.text((372,300),"Know your daily data budget.",font=font(34,False),fill=MUTED)
d.text((372,350),"English + Pidgin · Free · Offline · No ads",font=font(30,False),fill=GREEN_L)
img.save(f"{ROOT}/store/feature-graphic.png")

W,H=720,1280
img=Image.new("RGB",(W,H),GREEN_D); d=ImageDraw.Draw(img)
for y in range(H):
    t=y/H; d.line([(0,y),(W,y)],fill=(int(6+8*t),int(35+30*t),int(29+22*t)))
shield(d,72,84,86)
d.text((140,30),"OCHAGWU",font=font(36),fill=INK)
d.text((140,74),"Data Bundle Guard",font=font(36),fill=GOLD)
d.rounded_rectangle([486,122,700,178],radius=30,fill=(0,0,0))
d.rounded_rectangle([494,130,592,170],radius=22,fill=GOLD)
d.text((504,138),"English",font=font(22),fill=(35,26,0))
d.text((608,138),"Pidgin",font=font(22),fill=MUTED)
d.text((36,140),"Know your daily data",font=font(27,False),fill=MUTED)
d.text((36,178),"budget. No surprise.",font=font(27,False),fill=MUTED)
d.rounded_rectangle([30,240,690,640],radius=26,fill=GREEN,outline=(46,230,168),width=2)
cx,cy,r=205,440,140
d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=(30,90,76),width=30)
d.arc([cx-r,cy-r,cx+r,cy+r],start=-90,end=-90+360*0.62,fill=GREEN_L,width=30)
d.text((cx,cy-52),"6.2 GB",font=font(58),fill=INK,anchor="ma")
d.text((cx,cy+22),"Data remaining",font=font(24,False),fill=MUTED,anchor="ma")
d.text((cx,cy+58),"62% left",font=font(26),fill=GOLD,anchor="ma")
d.text((400,300),"MTN · 10 GB",font=font(34),fill=INK)
d.text((400,348),"Expires in 18 days",font=font(26,False),fill=MUTED)
d.rounded_rectangle([400,400,660,540],radius=18,fill=(4,26,21),outline=GOLD,width=2)
d.text((422,416),"TODAY'S BUDGET",font=font(22),fill=GOLD)
d.text((422,448),"353 MB",font=font(48),fill=INK)
d.text((422,508),"212 MB left today",font=font(23,False),fill=MUTED)
d.text((400,562),"On track till expiry.",font=font(24,False),fill=GREEN_L)
stats=[("3.8 GB","Used so far"),("141 MB","Used today"),("341 MB","Planned / day"),
       ("\u20a6117","Cost per day")]
for i,(v,l) in enumerate(stats):
    x=30+i*168
    d.rounded_rectangle([x,668,x+156,772],radius=18,fill=(5,30,25),outline=(30,90,76))
    d.text((x+78,690),v,font=font(30),fill=INK,anchor="ma")
    d.text((x+78,732),l,font=font(19,False),fill=MUTED,anchor="ma")
d.rounded_rectangle([30,800,690,1120],radius=26,fill=GREEN,outline=(30,90,76))
d.text((58,824),"Last 14 days",font=font(32),fill=INK)
vals=[210,340,180,420,260,300,140,380,290,230,460,310,200,141]
base=1060; maxv=500; bw=40
for i,v in enumerate(vals):
    x=58+i*45; bh=int(190*v/maxv)
    col=(255,194,77) if v>341 else GREEN_L
    d.rounded_rectangle([x,base-bh,x+bw-8,base],radius=6,fill=col)
ly=base-int(190*341/maxv)
for x in range(58,670,18): d.line([(x,ly),(x+10,ly)],fill=GOLD,width=3)
d.text((58,1072),"— planned per day",font=font(22,False),fill=GOLD)
d.text((W/2,1160),"Free · Offline · No ads · English + Pidgin",font=font(25),fill=MUTED,anchor="ma")
d.text((W/2,1204),"Built by Isaac Ochagwu Ijachi",font=font(23,False),fill=MUTED,anchor="ma")
img.save(f"{ROOT}/screenshot.png")
img.save(f"{ROOT}/store/phone-1.png")
print("assets done")
