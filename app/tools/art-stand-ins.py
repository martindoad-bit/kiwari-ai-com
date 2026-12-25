"""替身：docs/画图清单.md 里还没画的几张，先从现有的画里裁、改，或者照着像素格子画一个。做进 site/art。
正式图到了的不再画：美术包里有同名的（v2、v3 两包的 assets/essentials、neighbors 小图，everyday、extras、places 场合），或者写在下面 FORMAL 里的，都跳过，不会把正式的盖回去。
v3 包（art-bobo-island-v3）到了以后，这里只剩五张从地方的画里裁的小画片（koban、desk、office、hair、till）还会出；七张像素小图、邮局银行药店三张都已经是正式的，画法留着备查。
用法跟 make-art.py 一样，在它后面、make-faces.py 前面跑：
python3 tools/art-stand-ins.py [v2 目录] [--v3 v3 目录] [--only 名字…] [--out 目录]      --only：只出点到的（i-koban），别的一个字节都不动"""
import colorsys, fnmatch, math, os, sys
from PIL import Image, ImageDraw, ImageFilter

A = sys.argv[1:]
def opt(flag, many=False):
    if flag not in A: return [] if many else None
    i = A.index(flag); j = next((k for k in range(i + 1, len(A)) if A[k].startswith('--')), len(A)) if many else i + 2
    v = A[i + 1:j]; del A[i:j]; return v if many else (v[0] if v else None)
V3, ONLY, TO = opt('--v3'), opt('--only', True), opt('--out')
SRC = A[0] if A else '../bobo'
OUT = TO or os.path.join(os.path.dirname(__file__), '..', 'site', 'art')
src = lambda p: Image.open(os.path.join(SRC, 'assets', p + '.png'))
# 正式图已经交了、已经在 site/art 里的（v3 包）。写死在这里：哪天忘了带 --v3，也不会拿替身把正式的盖掉
FORMAL = set('speaker clipboard phone-call bulb warning calendar clock post bank pharmacy'.split())
has = lambda name, dirs: name in FORMAL or any(os.path.exists(os.path.join(pack, 'assets', d, name + '.png')) for pack in (SRC, V3) if pack for d in dirs)
drawn = lambda name: has(name, ('essentials', 'neighbors'))
def save(im, name, q=86):
    if ONLY and not any(fnmatch.fnmatch(name, x) for x in ONLY): return
    p = os.path.join(OUT, name + '.webp'); im.save(p, quality=q, method=6); print(name, im.size, os.path.getsize(p) // 1024, 'KB')

# ---------- 小画片 i-*：没有合适的东西能画的几件事，用那个地方的一角，圆角、深棕边。左、上、边长（原图像素） ----------
PLACE = {'koban': ('extras/police', 236, 84, 130), 'desk': ('everyday/clinic', 372, 110, 150), 'office': ('everyday/work', 20, 150, 170), 'hair': ('extras/hair', 330, 110, 180), 'till': ('first/tokyo', 478, 196, 120)}
for name, (p, x, y, s) in PLACE.items():
    if drawn(name): continue
    im = Image.new('RGBA', (264, 264)); D = ImageDraw.Draw(im); D.rounded_rectangle((10, 10, 253, 253), 46, fill=(64, 43, 34, 255)); hole = Image.new('L', (224, 224)); ImageDraw.Draw(hole).rounded_rectangle((0, 0, 223, 223), 38, fill=255)
    im.paste(src(p).convert('RGB').crop((x, y, x + s, y + s)).resize((224, 224), Image.LANCZOS), (20, 20), hole); save(im, 'i-' + name, 84)

# ---------- 三个地方 p-*（v3 包里已经有正式的，这一段现在不出图）：邮局、银行、药店还没有自己的画，拿办事窗口、诊所前台改：换椅子和柜台的颜色，搬一只邮筒、一台取款机来，玻璃后面换成药架。没有人，也没有玩偶 ----------
def tint(im, box, pick, to):
    """框里颜色在 pick(h,s,v) 里的，换成 to(h,s,v)"""
    px=im.load()
    for y in range(box[1],box[3]):
        for x in range(box[0],box[2]):
            c=colorsys.rgb_to_hsv(*(v/255 for v in px[x,y][:3]))
            if pick(*c): px[x,y]=tuple(round(max(0,min(1,v))*255) for v in colorsys.hsv_to_rgb(*to(*c)))
seat=lambda h,s,v: .115<h<.45 and s>.12
wood=lambda h,s,v: .03<h<.13 and s>.22 and v>.45
def put(im, sp, x, y, w, shadow=True):
    sp=sp.crop(sp.getbbox()); sp=sp.resize((w,round(sp.height*w/sp.width)),Image.LANCZOS)
    if shadow:
        s=Image.new('RGBA',im.size); ImageDraw.Draw(s).ellipse((x+4,y+sp.height-9,x+w+10,y+sp.height+8),fill=(60,50,90,90)); im.paste(Image.alpha_composite(im.convert('RGBA'),s).convert('RGB'))
    im.paste(sp,(x,y),sp)
def postbox():
    """街上那只邮筒的箱子，后面的花和树不要；脚是补的"""
    box=src('streets/tokyo').convert('RGBA').crop((27,239,107,317)); px=box.load(); w,h=box.size
    for y in range(h):
        for x in range(w):
            c=px[x,y]; hh,ss,vv=colorsys.rgb_to_hsv(*(v/255 for v in c[:3]))
            if (x<5 or x>w-6 or y<7) and (.1<hh<.9 and vv>.24): px[x,y]=(0,0,0,0)
    im=Image.new('RGBA',(w,h+38)); d=ImageDraw.Draw(im); I=(40,24,30,255)
    d.rectangle((29,h-4,53,h+34),fill=I); d.rectangle((32,h-4,50,h+31),fill=(196,62,58,255)); d.rectangle((32,h-4,36,h+31),fill=(226,96,84,255)); d.rectangle((46,h-4,50,h+31),fill=(150,44,48,255)); d.rectangle((32,h-1,50,h+2),fill=(120,34,42,255))
    d.rectangle((20,h+27,62,h+37),fill=I); d.rectangle((23,h+30,59,h+34),fill=(120,118,140,255)); im.alpha_composite(box); return im
def post():
    im=src('everyday/office').convert('RGB').transpose(Image.FLIP_LEFT_RIGHT); tint(im,(0,186,146,406),seat,lambda h,s,v:(.99,min(1,s*.9+.06),v))
    put(im,src('essentials/parcel').convert('RGBA'),512,206,86,False)
    put(im,postbox(),196,186,118); return im
def atm():
    a=Image.new('RGBA',(34,50));d=ImageDraw.Draw(a);I=(38,34,52,255)
    d.rounded_rectangle((0,0,33,49),2,fill=I);d.rectangle((1,1,32,8),fill=(44,120,150,255));d.rectangle((1,1,32,2),fill=(92,172,196,255));d.rectangle((1,9,32,48),fill=(214,216,226,255));d.rectangle((29,9,32,48),fill=(170,172,190,255))
    d.rectangle((5,11,26,24),fill=I);d.rectangle((6,12,25,23),fill=(126,196,222,255));d.polygon([(6,12),(16,12),(9,23),(6,23)],fill=(176,224,240,255))
    d.rectangle((1,27,32,28),fill=I);d.rectangle((3,29,30,34),fill=(238,238,244,255));d.rectangle((5,30,14,33),fill=(110,114,134,255));d.rectangle((18,31,27,32),fill=I)
    for i in range(3): d.point((6+i*3,31),fill=(230,230,240,255));d.point((6+i*3,33),fill=(230,230,240,255))
    d.rectangle((1,35,32,36),fill=I);d.rectangle((9,40,24,41),fill=(150,152,172,255));return a.resize((34*3,50*3),0)
def bank():
    im=src('everyday/office').convert('RGB').transpose(Image.FLIP_LEFT_RIGHT); tint(im,(0,186,146,406),seat,lambda h,s,v:(.6,min(1,s*.8),v*.86)); tint(im,(0,160,615,406),wood,lambda h,s,v:(.45,s*.42,v*.86))
    put(im,atm(),196,176,104); put(im,src('essentials/purse').convert('RGBA'),520,214,78,False); return im
def pharmacy():
    im=src('everyday/clinic').convert('RGB'); A=src('first/tokyo').convert('RGB'); a=A.crop((494,17,615,205))
    shelf=Image.new('RGB',(300,190))
    for i,x in enumerate((0,121,242)):
        t=a.copy()
        if i%2: tint(t,(0,0,*t.size),lambda h,s,v:s>.25,lambda h,s,v:((h+.42)%1,s*.9,v))
        shelf.paste(t,(x,0))
    for y in range(66,232):
        for x in range(322,607):
            if 421<=x<=428: continue
            top=66+max(0,(428-x))**1.35*.055+ (6 if x<428 else 0)
            if y<top+4: continue
            if x<421 and y>158: continue          # 花
            if 426<=x<=484 and y>=186: continue    # 电脑
            if 575<=x<=606 and y>=178: continue    # 消毒液
            if 480<x<576 and y>221: continue
            r=shelf.getpixel((x-322,min(187,y-60))); g=(214,236,236); im.putpixel((x,y),tuple(round(r[i]*.86+g[i]*.14) for i in range(3)))
    canopy=lambda h,s,v:(.96,s*.8,min(1,v*1.38)); tint(im,(286,0,421,96),lambda h,s,v:.2<h<.49 and s>.1,canopy); tint(im,(286,0,615,294),lambda h,s,v:.27<h<.49 and s>.18 and v<.8,canopy); tint(im,(0,232,150,406),seat,lambda h,s,v:(.96,s*.62,v))
    put(im,src('essentials/medicine').convert('RGBA'),506,204,54,False); return im
for name, f in {'post': post, 'bank': bank, 'pharmacy': pharmacy}.items():
    if has(name, ('everyday', 'extras', 'places')): continue
    save(f(), 'p-' + name, 76)

# ---------- 小图 i-*（v3 包里已经有正式的，这一段现在不出图）：66 格的像素画，深棕描边 ----------
N, INK = 66, (64, 43, 34, 255)
RED, RED2, RED3, GREEN, GREEN2, GREEN3, WHITE, SHADE, STEEL, STEEL2 = (214, 70, 62, 255), (240, 128, 112, 255), (168, 44, 42, 255), (70, 150, 92, 255), (134, 198, 128, 255), (43, 107, 68, 255), (255, 248, 232, 255), (228, 214, 186, 255), (176, 184, 190, 255), (120, 130, 140, 255)
def phone_call(im, d):   # 老式座机：听筒横在上面，身子上一个圆拨盘
    d.polygon([(19, 27), (47, 27), (51, 33), (58, 52), (58, 58), (8, 58), (8, 52), (15, 33)], fill=GREEN); d.polygon([(47, 27), (51, 33), (58, 52), (58, 58), (52, 58), (52, 52), (45, 33), (43, 27)], fill=GREEN3); d.rectangle((9, 55, 57, 58), fill=GREEN3); d.line((19, 28, 14, 38), fill=GREEN2, width=2); d.line((13, 41, 10, 50), fill=GREEN2, width=2)
    for x in (21, 40): d.rectangle((x - 1, 20, x + 5, 30), fill=INK); d.rectangle((x, 22, x + 4, 29), fill=GREEN); d.rectangle((x, 22, x + 1, 29), fill=GREEN2)
    d.ellipse((20, 31, 46, 55), fill=INK); d.ellipse((22, 33, 44, 53), fill=WHITE); d.arc((22, 33, 44, 53), 0, 100, fill=SHADE, width=2)
    for a in range(0, 360, 45): x, y = 33 + 7.6 * math.cos(math.radians(a)), 43 + 6.8 * math.sin(math.radians(a)); d.rectangle((x - 1, y - 1, x + .4, y + .4), fill=INK)
    d.ellipse((30, 40, 36, 46), fill=RED); d.point((31, 41), fill=RED2)
    # 听筒
    h = Image.new('RGBA', (N, N)); e = ImageDraw.Draw(h); e.rounded_rectangle((6, 8, 60, 19), 5, fill=GREEN); e.rounded_rectangle((3, 9, 18, 26), 4, fill=GREEN); e.rounded_rectangle((48, 9, 63, 26), 4, fill=GREEN); e.rectangle((19, 17, 47, 19), fill=GREEN3); e.rectangle((4, 23, 17, 26), fill=GREEN3); e.rectangle((49, 23, 62, 26), fill=GREEN3); e.rectangle((60, 13, 62, 25), fill=GREEN3); e.rectangle((10, 10, 54, 11), fill=GREEN2); e.rectangle((5, 12, 6, 20), fill=GREEN2); e.rectangle((12, 12, 18, 12), fill=(206, 240, 190, 255))
    edge = Image.new('RGBA', (N, N)); edge.paste(Image.new('RGBA', (N, N), INK), (0, 0), h.getchannel('A').filter(ImageFilter.MaxFilter(3))); edge.alpha_composite(h); im.alpha_composite(edge)
def bulb(im, d):
    d.ellipse((14, 5, 52, 43), fill=(240, 170, 52, 255)); d.polygon([(20, 36), (46, 36), (41, 47), (25, 47)], fill=(255, 214, 84, 255)); d.ellipse((14, 5, 48, 40), fill=(255, 214, 84, 255)); d.ellipse((20, 11, 30, 21), fill=(255, 243, 184, 255)); d.rectangle((19, 20, 22, 25), fill=(255, 243, 184, 255))
    d.line((27, 46, 29, 30, 33, 35, 37, 30, 39, 46), fill=(240, 170, 52, 255), width=2); d.rectangle((25, 48, 41, 57), fill=STEEL); d.rectangle((25, 51, 41, 52), fill=STEEL2); d.rectangle((25, 55, 41, 56), fill=STEEL2); d.rectangle((29, 58, 37, 60), fill=STEEL2); d.rectangle((26, 48, 28, 57), fill=(214, 220, 224, 255))
def warning(im, d):
    d.rectangle((14, 55, 52, 59), fill=STEEL2); d.rectangle((14, 55, 52, 56), fill=STEEL); d.polygon([(33, 6), (60, 54), (6, 54)], fill=RED); d.polygon([(33, 6), (60, 54), (55, 54), (31, 11)], fill=RED3); d.line((32, 9, 10, 49), fill=RED2, width=2)
    d.polygon([(33, 20), (48, 47), (18, 47)], fill=INK); d.polygon([(33, 23), (45, 45), (21, 45)], fill=WHITE); d.polygon([(33, 23), (45, 45), (40, 45)], fill=SHADE)
def calendar(im, d):
    d.rounded_rectangle((9, 12, 57, 58), 4, fill=WHITE); d.rounded_rectangle((9, 12, 57, 25), 4, fill=RED); d.rectangle((9, 20, 57, 25), fill=RED); d.rectangle((9, 24, 57, 25), fill=RED3); d.rectangle((12, 14, 54, 15), fill=RED2); d.rectangle((54, 26, 57, 56), fill=SHADE); d.rectangle((11, 55, 56, 58), fill=SHADE)
    for x in (19, 45): d.rectangle((x - 1, 5, x + 4, 17), fill=INK); d.rectangle((x, 6, x + 3, 17), fill=STEEL)
    for r in range(3):
        for c in range(4): d.rectangle((15 + c * 10, 30 + r * 8, 20 + c * 10, 34 + r * 8), fill=(206, 186, 146, 255))
    d.ellipse((32, 34, 44, 46), outline=RED, width=2)
def clock(im, d):
    for x in (10, 40): d.ellipse((x, 4, x + 16, 20), fill=(240, 190, 70, 255)); d.ellipse((x + 3, 6, x + 8, 11), fill=(255, 232, 150, 255))
    d.line((16, 60, 22, 52), fill=GREEN3, width=5); d.line((50, 60, 44, 52), fill=GREEN3, width=5); d.ellipse((10, 12, 56, 58), fill=INK); d.ellipse((11, 13, 55, 57), fill=GREEN); d.arc((12, 14, 54, 56), 130, 260, fill=GREEN2, width=3); d.arc((12, 14, 54, 56), -40, 90, fill=GREEN3, width=3)
    d.ellipse((16, 18, 50, 52), fill=INK); d.ellipse((17, 19, 49, 51), fill=SHADE); d.ellipse((17, 19, 47, 49), fill=WHITE)
    for a in range(0, 360, 90): x, y = 33 + 13 * math.cos(math.radians(a)), 35 + 13 * math.sin(math.radians(a)); d.rectangle((x - 1, y - 1, x, y), fill=(160, 130, 100, 255))
    d.line((33, 35, 33, 25), fill=INK, width=3); d.line((33, 35, 41, 39), fill=RED, width=3); d.rectangle((32, 34, 34, 36), fill=INK)
def clipboard(im, d):
    d.rounded_rectangle((11, 9, 55, 60), 4, fill=(176, 116, 66, 255)); d.rectangle((12, 11, 14, 57), fill=(208, 150, 94, 255)); d.rectangle((52, 13, 55, 58), fill=(140, 88, 48, 255)); d.rectangle((17, 15, 49, 55), fill=WHITE); d.rectangle((46, 15, 49, 55), fill=SHADE); d.rectangle((17, 53, 49, 55), fill=SHADE)
    d.rectangle((22, 6, 44, 16), fill=INK); d.rectangle((24, 8, 42, 14), fill=STEEL); d.rectangle((24, 13, 42, 14), fill=STEEL2); d.ellipse((29, 3, 37, 11), fill=INK); d.ellipse((31, 5, 35, 9), fill=STEEL)
    for i, w in enumerate((22, 16, 20, 12)): d.rectangle((26, 22 + i * 8, 26 + w - 4, 24 + i * 8), fill=(196, 170, 130, 255)); d.rectangle((20, 21 + i * 8, 23, 24 + i * 8), fill=GREEN if i < 2 else RED2)
def speaker(im, d):
    d.ellipse((5, 14, 47, 56), fill=(214, 190, 146, 255)); d.ellipse((5, 14, 45, 53), fill=WHITE); d.ellipse((12, 21, 40, 49), fill=INK); d.ellipse((14, 23, 38, 47), fill=(92, 104, 112, 255))
    for y in range(27, 45, 4):
        for x in range(18, 36, 4):
            if (x - 26) ** 2 + (y - 35) ** 2 < 90: d.rectangle((x, y, x + 1, y + 1), fill=(52, 58, 64, 255))
    d.ellipse((20, 26, 26, 31), fill=(140, 154, 162, 255)); d.arc((2, 5, 60, 63), -62, -8, fill=(240, 180, 60, 255), width=4); d.arc((10, 11, 53, 55), -56, -14, fill=(240, 180, 60, 255), width=4)
for name, f in {'speaker': speaker, 'clipboard': clipboard, 'phone-call': phone_call, 'bulb': bulb, 'warning': warning, 'calendar': calendar, 'clock': clock}.items():
    if drawn(name): continue
    im = Image.new('RGBA', (N, N)); f(im, ImageDraw.Draw(im)); edge = Image.new('RGBA', (N, N)); edge.paste(Image.new('RGBA', (N, N), INK), (0, 0), im.getchannel('A').point(lambda v: 255 if v else 0).filter(ImageFilter.MaxFilter(5))); edge.alpha_composite(im)
    save(edge.resize((264, 264), Image.NEAREST), 'i-' + name, 84)
