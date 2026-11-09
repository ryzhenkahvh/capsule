from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from pathlib import Path
import math, numpy as np

ROOT=Path('/home/user/capsule/loader')
OUT=Path('/home/user/deliverables')
OUT.mkdir(exist_ok=True)
S=512; SS=2; W=S*SS
FPS=20; DUR=3.8; N=int(FPS*DUR)
CX=W/2; CY=W/2

def ease(t):
    t=max(0,min(1,t)); return t*t*(3-2*t)
def ease_out_back(t):
    t=max(0,min(1,t)); c1=1.70158; c3=c1+1
    return 1+c3*(t-1)**3+c1*(t-1)**2
def clamp(v,a=0,b=1): return max(a,min(b,v))
def seg(t,a,b): return clamp((t-a)/(b-a))

standing=Image.open(ROOT/'mascot-standing.png').convert('RGBA')
curl=Image.open(ROOT/'mascot-curl.png').convert('RGBA')
logo=Image.open(ROOT/'logo-icon.png').convert('RGBA')
# trim
for name in ['standing','curl','logo']:
    im=locals()[name]
    bb=im.getbbox()
    if bb: locals()[name]=im.crop(bb)
standing=standing.crop(standing.getbbox())
curl=curl.crop(curl.getbbox())
logo=logo.crop(logo.getbbox())

def fit(im,h):
    w=int(im.width*h/im.height)
    return im.resize((w,h),Image.Resampling.LANCZOS)

stand=fit(standing,int(300*SS))
cur=fit(curl,int(340*SS))
log=fit(logo,int(285*SS))

def paste(canvas,im,cx,cy,scale=1,rot=0,opacity=1):
    if opacity<=0 or scale<=0: return
    w=int(im.width*scale); h=int(im.height*scale)
    if w<2 or h<2: return
    im=im.resize((w,h),Image.Resampling.LANCZOS)
    if rot: im=im.rotate(rot,Image.Resampling.BICUBIC,expand=True)
    if opacity<1:
        a=im.getchannel('A').point(lambda v:int(v*opacity))
        im.putalpha(a)
    canvas.alpha_composite(im,(int(cx-im.width/2),int(cy-im.height/2)))

def draw_c(canvas,progress,opacity=1,width=34*SS,color=(129,36,71,255),glow=0):
    if progress<=0 or opacity<=0: return
    layer=Image.new('RGBA',(W,W),(0,0,0,0))
    d=ImageDraw.Draw(layer)
    r=int(165*SS)
    bbox=(CX-r,CY-r,CX+r,CY+r)
    start=38; sweep=284*progress; end=start+sweep
    col=(*color[:3],int(255*opacity))
    d.arc(bbox,start=start,end=end,fill=col,width=int(width))
    # rounded caps
    for ang in [start,end]:
        a=math.radians(ang)
        x=CX+r*math.cos(a); y=CY+r*math.sin(a)
        rr=width/2
        d.ellipse((x-rr,y-rr,x+rr,y+rr),fill=col)
    if glow>0:
        gl=layer.filter(ImageFilter.GaussianBlur(10*SS))
        ga=gl.getchannel('A').point(lambda v:int(v*glow))
        gl.putalpha(ga)
        # pink glow
        pink=Image.new('RGBA',(W,W),(240,98,146,0))
        pink.putalpha(ga)
        canvas.alpha_composite(pink)
    canvas.alpha_composite(layer)

def sparkle(canvas,x,y,size,opacity,color=(255,210,225,255)):
    if opacity<=0: return
    l=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(l)
    s=size*SS; o=int(255*opacity)
    d.polygon([(x,y-s),(x+s*0.28,y-s*0.28),(x+s,y),(x+s*0.28,y+s*0.28),(x,y+s),(x-s*0.28,y+s*0.28),(x-s,y),(x-s*0.28,y-s*0.28)],fill=(*color[:3],o))
    canvas.alpha_composite(l)

def shine(im,pos):
    # diagonal light sweep across logo alpha
    arr=np.array(im).astype(np.float32)
    h,w=arr.shape[:2]
    yy,xx=np.mgrid[0:h,0:w]
    diag=(xx+yy)/(w+h)
    band=np.exp(-((diag-pos)/0.09)**2)
    add=band[...,None]*np.array([90,70,80],dtype=np.float32)
    arr[...,:3]=np.clip(arr[...,:3]+add,0,255)
    return Image.fromarray(arr.astype(np.uint8),'RGBA')

frames=[]
for i in range(N):
    t=i/FPS
    canvas=Image.new('RGBA',(W,W),(0,0,0,0))
    # phase timings
    p_in=ease_out_back(seg(t,0.0,0.45))
    p_curl=ease(seg(t,0.45,1.35))
    p_arc=ease(seg(t,0.55,1.95))
    p_to_logo=ease(seg(t,1.95,2.55))
    p_hold=seg(t,2.55,3.25)
    p_out=ease(seg(t,3.25,3.8))

    # standing mascot
    stand_op=(1-p_curl)*(1-p_out)
    if stand_op>0:
        sc=(0.82+0.18*p_in)*(1-0.12*p_curl)
        rot=-10*(1-p_in)-28*p_curl
        paste(canvas,stand,CX,CY+10*SS,sc,rot,stand_op)
    # curled mascot
    curl_op=p_curl*(1-p_to_logo)*(1-p_out)
    if curl_op>0:
        sc=0.86+0.14*p_curl+0.03*math.sin(t*6)*p_curl*(1-p_to_logo)
        rot=18*(1-p_curl)
        paste(canvas,cur,CX,CY,sc,rot,curl_op)
    # C arc / glow
    arc_op=(1-p_to_logo)*(1-p_out)
    if p_arc>0 and arc_op>0:
        draw_c(canvas,p_arc,arc_op*0.95,glow=0.55*p_arc*(1-p_to_logo))
    # logo reveal
    logo_op=p_to_logo*(1-p_out)
    if logo_op>0:
        sc=0.9+0.1*ease_out_back(p_to_logo)+0.015*math.sin(t*5)*p_hold
        l=log
        if 2.45<t<3.15:
            l=shine(log,seg(t,2.45,3.15))
        # glow behind logo
        if p_hold>0 or p_to_logo>0:
            ga=l.getchannel('A').filter(ImageFilter.GaussianBlur(14*SS))
            ga=ga.point(lambda v:int(v*0.5*logo_op*(0.6+0.4*math.sin(t*7))))
            gl=Image.new('RGBA',l.size,(240,98,146,0)); gl.putalpha(ga)
            canvas.alpha_composite(gl,(int(CX-gl.width/2),int(CY-gl.height/2)))
        paste(canvas,l,CX,CY,sc,0,logo_op)
    # sparkles
    sp=ease(seg(t,1.6,2.2))*(1-p_out)
    if sp>0:
        sparkle(canvas,CX+150*SS,CY-140*SS,10,sp*(0.6+0.4*math.sin(t*9)))
        sparkle(canvas,CX-160*SS,CY+120*SS,7,sp*(0.6+0.4*math.cos(t*8)))
        sparkle(canvas,CX+170*SS,CY+90*SS,6,sp*(0.6+0.4*math.sin(t*7+1)))
    # final small hearts pop from logo corners
    if p_to_logo>0.5:
        hp=ease(seg(t,2.3,2.7))*(1-p_out)
        sparkle(canvas,CX-120*SS,CY-150*SS,5,hp*0.8,(255,170,190,255))
    frame=canvas.resize((S,S),Image.Resampling.LANCZOS)
    frames.append(frame)

# save keyframe previews
for idx in [0,10,20,30,40,50,60,70]:
    if idx<N: frames[idx].save(ROOT/f'frame-{idx:02}.png')

# GIF transparent
def to_gif_frame(im):
    alpha=im.getchannel('A')
    rgb=im.convert('RGB')
    p=rgb.quantize(colors=255,method=Image.Quantize.MEDIANCUT)
    mask=alpha.point(lambda v:255 if v<128 else 0)
    p.paste(255,(0,0,S,S),mask)
    return p
pf=[to_gif_frame(f) for f in frames]
pf[0].save(OUT/'CAPSULE-loader.gif',save_all=True,append_images=pf[1:],duration=int(1000/FPS),loop=0,transparency=255,disposal=2,optimize=False)
# cream background version for preview / light UI
cream=[]
for f in frames:
    bg=Image.new('RGBA',(S,S),(250,248,241,255)); bg.alpha_composite(f); cream.append(bg.convert('RGB'))
cream[0].save(OUT/'CAPSULE-loader-cream.gif',save_all=True,append_images=cream[1:],duration=int(1000/FPS),loop=0,optimize=True)
print('frames',N,'gif bytes',(OUT/'CAPSULE-loader.gif').stat().st_size,'cream bytes',(OUT/'CAPSULE-loader-cream.gif').stat().st_size)
