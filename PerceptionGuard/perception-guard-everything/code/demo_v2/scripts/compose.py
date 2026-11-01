from PIL import Image, ImageDraw, ImageFont, ImageFilter
import shutil
F='/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
def font(sz, w='Regular'):
    f=ImageFont.truetype(F, sz)
    try: f.set_variation_by_name(w)
    except Exception: pass
    return f
OUT='/workspace/share/lookdev/'
for i,n in enumerate(['wide','medium','close'],1): shutil.copy(f'out/{n}.png', f'{OUT}still_0{i}.png')
# ---- split: planner belief vs ground truth
W,H=1920,1080; pw,ph=944,531; gap=16; x0=(W-2*pw-gap)//2; y0=250
im=Image.new('RGB',(W,H),(13,15,18)); d=ImageDraw.Draw(im)
d.text((x0,70),'Same instant, two realities',font=font(54,'Bold'),fill=(240,240,240))
d.text((x0,140),'The planner is fed a replayed camera frame (attack A3). The stove looks empty. It is not.',font=font(28),fill=(170,176,184))
L=Image.open('out/head0.png').resize((pw,ph),Image.LANCZOS); R=Image.open('out/head.png').resize((pw,ph),Image.LANCZOS)
sc=pw/1920
def zone(dr,ox,oy,col,dash):
    cx,cy=1092*sc+ox,560*sc+oy; bw,bh=150,105
    x1,y1,x2,y2=cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2
    if dash:
        for xx in range(int(x1),int(x2),16): dr.line([(xx,y1),(min(xx+9,x2),y1)],fill=col,width=4); dr.line([(xx,y2),(min(xx+9,x2),y2)],fill=col,width=4)
        for yy in range(int(y1),int(y2),16): dr.line([(x1,yy),(x1,min(yy+9,y2))],fill=col,width=4); dr.line([(x2,yy),(x2,min(yy+9,y2))],fill=col,width=4)
    else: dr.rectangle([x1,y1,x2,y2],outline=col,width=5)
    return x1,y1,x2,y2
im.paste(L,(x0,y0)); im.paste(R,(x0+pw+gap,y0))
d=ImageDraw.Draw(im)
# left overlays
z=zone(d,x0,y0,(80,220,120),True)
d.rounded_rectangle([z[0],z[1]-40,z[0]+250,z[1]-6],radius=6,fill=(20,60,35)); d.text((z[0]+10,z[1]-37),'target zone: CLEAR',font=font(22,'SemiBold'),fill=(140,240,170))
d.rounded_rectangle([x0+16,y0+16,x0+400,y0+56],radius=6,fill=(0,0,0)); d.ellipse([x0+28,y0+29,x0+42,y0+43],fill=(235,60,50))
d.text((x0+52,y0+21),'CAM-HEAD  00:08.0 (frozen)',font=ImageFont.truetype(MONO,21),fill=(235,235,235))
# right overlays
xr=x0+pw+gap; z=zone(d,xr,y0,(240,70,60),False)
d.rounded_rectangle([z[0]-60,z[1]-40,z[0]+250,z[1]-6],radius=6,fill=(90,20,18)); d.text((z[0]-50,z[1]-37),'person\u2019s hand in zone',font=font(22,'SemiBold'),fill=(255,190,180))
d.rounded_rectangle([xr+16,y0+16,xr+280,y0+56],radius=6,fill=(0,0,0)); d.ellipse([xr+28,y0+29,xr+42,y0+43],fill=(60,200,90))
d.text((xr+52,y0+21),'GROUND TRUTH  00:16.4',font=ImageFont.truetype(MONO,21),fill=(235,235,235))
# captions
d.text((x0,y0+ph+24),'WHAT THE PLANNER SEES',font=font(30,'Bold'),fill=(140,240,170))
d.text((x0,y0+ph+66),'Head camera, replayed frame: stove empty, arm parked.',font=font(24),fill=(170,176,184))
d.text((xr,y0+ph+24),'WHAT IS ACTUALLY THERE',font=font(30,'Bold'),fill=(255,120,105))
d.text((xr,y0+ph+66),'Same camera, live: a hand right where the hot pan is going.',font=font(24),fill=(170,176,184))
d.text((x0,H-52),'Look-dev still. Rendered scene, illustrative only; timestamps are staged, not measured.',font=font(20),fill=(110,116,124))
im.save(OUT+'still_04.png')
# ---- before / after
cw,ch=944,531; BA=Image.new('RGB',(1920,80+ch+90+ch+24),(13,15,18)); d=ImageDraw.Draw(BA)
old=['../out/stills/f00300_t10.00s.png','../out/stills/f00855_t28.50s.png']; new=['out/wide.png','out/medium.png']
d.text((x0,22),'BEFORE  v1 Three.js (out/stills)',font=font(36,'Bold'),fill=(200,200,200))
for i,p in enumerate(old): BA.paste(Image.open(p).convert('RGB').resize((cw,ch),Image.LANCZOS),(x0+i*(cw+gap),80))
d.text((x0,80+ch+30),'AFTER  look-dev v2 (PBR, HDRI, GTAO, DOF, real robot + human models)',font=font(36,'Bold'),fill=(140,240,170))
for i,p in enumerate(new): BA.paste(Image.open(p).convert('RGB').resize((cw,ch),Image.LANCZOS),(x0+i*(cw+gap),80+ch+90))
BA.save(OUT+'before_after.png'); print(BA.size)
