"""把 GPT 画的波波岛压成 App 用的小图，放进 site/art。重画了、换了图，再跑一次。
美术包有两包，都在 kiwari-ai-com 仓库的分支上，各检出到一个目录：
  v2（art-bobo-island-v2）：地图、室内、人物、小图。这个脚本原来就是照它写的。
  v3（art-bobo-island-v3）：这里只接它的 essentials（小图 24 张 → i-*）和 places（场合背景 12 张 → p-*），再拿图鉴的一栋房子和雾拼一张 i-atlas。表情、街坊人像、图鉴地图不在这里出。
用法：python3 tools/make-art.py [v2 目录] [--v3 v3 目录] [--only 名字…] [--skip-v2] [--out 目录]
  只接 v3 的图，旧图一个字节都不动（平常用这一条）：
    python3 tools/make-art.py --v3 ../bobo3 --skip-v2                      v3 的 37 张全出
    python3 tools/make-art.py --v3 ../bobo3 --skip-v2 --only i-trash 'p-*'  只出点到的；名字不带 .webp，可以用 *
  整套重出：python3 tools/make-art.py ../bobo --v3 ../bobo3，后面接着跑 art-stand-ins.py、make-faces.py。
    两百多张旧图会全部重新压一遍，Pillow 换了版本字节就不一样：跑完看 git status --short ../art，没打算动的 git checkout 回去。
  --out：先出到别的目录看一眼，不碰 site/art。
名字：town 街区地图；p-* 一个地方的画；f-* 头像；i-* 小图；s-* 有人物的画。旧图不改名、不删。
哪件事用哪张小图在 src/world/things.ts，哪段对话配哪张画在 src/world/art.ts：这里只出图。"""
import fnmatch, glob, os, sys
from PIL import Image

A = sys.argv[1:]
def opt(flag, many=False):
    """--v3 目录 这样带一个值的；many：--only 后面一直到下一个 -- 开头的都算"""
    if flag not in A: return [] if many else None
    i = A.index(flag); j = next((k for k in range(i + 1, len(A)) if A[k].startswith('--')), len(A)) if many else i + 2
    v = A[i + 1:j]; del A[i:j]; return v if many else (v[0] if v else None)
V3, ONLY, TO = opt('--v3'), opt('--only', True), opt('--out')
SKIP2 = '--skip-v2' in A
if SKIP2: A.remove('--skip-v2')
SRC = A[0] if A else '../bobo'
OUT = TO or os.path.join(os.path.dirname(__file__), '..', 'site', 'art')
src = lambda p: Image.open(os.path.join(SRC, p))
want = lambda name: not ONLY or any(fnmatch.fnmatch(name.rsplit('.', 1)[0], p) for p in ONLY)
def save(im, name, **k):
    if not want(name): return
    p = os.path.join(OUT, name); im.save(p, **k); print(name, im.size, os.path.getsize(p) // 1024, 'KB')
def icon(f, name=None, fill=1):
    """一张透明底的图 → i-名字.webp：裁到内容，补成方的，缩到 264×264。手机上 48 是 144 个像素，练完那张 148 是 444 个：132 的会糊。
    f 是文件，名字就是文件名；给了 name，f 是一张拼好的图。
    fill：内容的长边占格子的几成，剩下的四周留空。美术包的小图不用给：它们外面本来带着一圈看不见的淡影，裁到那圈影子，看得见的部分自己就只占八成多"""
    im = (f if name else Image.open(f)).convert('RGBA'); box = im.getbbox(); im = im.crop(box); n = round(max(im.size) / fill)
    sq = Image.new('RGBA', (n, n)); sq.paste(im, ((n - im.width) // 2, (n - im.height) // 2))
    save(sq.resize((264, 264), Image.LANCZOS), 'i-' + (name or os.path.basename(f)[:-4]) + '.webp', quality=84, method=6)

# ---------- v3 包：小图和场合背景。放在最前面：手上没有 v2 包，也能只接新图 ----------
# 小图：essentials 里有什么出什么，名字就是文件名。跟 art-stand-ins.py 画的替身同名的（speaker、calendar、clock、phone-call、clipboard、bulb、warning），正式的盖上去，那边不再画
NEW = sorted(glob.glob(os.path.join(V3, 'assets', 'essentials', '*.png'))) if V3 else []
for f in NEW: icon(f)
# 「我的」页「图鉴」那一行的小图 i-atlas：一栋小房子，右下角盖着一朵雾（图鉴里没来过的地方盖的就是这一朵）。素材是图鉴那一批：assets/landmarks 的房子、assets/atlas/fog
# 房子用黄墙橙棚的那一栋（agency）：这一行只有 42 个点，暖色的房子跟冷色的雾分得最开。家（home）、车站（station）屋顶发灰发蓝，缩小了跟雾糊成一团；单独一栋房子看不出是图鉴，还跟 i-house、i-key 上的小房子撞
# 雾自己没有描边，放在米色的卡片上只剩白白一团：照房子的边（深棕，8 个像素宽）描一圈再盖上去。雾缩到 370 宽，左边离房子左边 270，上边在房子底边往上 252：房子露出大半
# 四周留边（fill=.8）：这张是自己拼的，没有美术包小图外面那圈淡影，裁到内容就顶满格子，放进「我的」页比别的行大一圈、贴着左边。
# 量过那一页别的行（spring、tickets、parcel、key，只算看得见的、透明度过半的）：宽占格子 77%–87%，高 71%–74%。这张宽比高多一成，长边占八成：宽 80%、高 72%
if V3 and want('i-atlas.webp'):
    from PIL import ImageFilter
    def cut(p):
        """图鉴的图块：透明度收干净（房子身上是 252、253，外面还飘着一圈 1、2，同 make-atlas.py 的 tidy），裁到内容"""
        im = Image.open(os.path.join(V3, 'assets', p + '.png')).convert('RGBA'); im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 248 else 0 if v <= 4 else v)); return im.crop(im.getbbox())
    house, fog = cut('landmarks/agency'), cut('atlas/fog'); FW, FX, UP, RIM = 370, 270, 252, 8
    fog = fog.resize((FW, round(fog.height * FW / fog.width)), Image.LANCZOS)
    pad = Image.new('RGBA', (fog.width + 2 * RIM, fog.height + 2 * RIM)); pad.paste(fog, (RIM, RIM))
    edge = Image.new('RGBA', pad.size, (56, 34, 32, 255)); edge.putalpha(pad.getchannel('A').point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MaxFilter(2 * RIM + 1))); edge.alpha_composite(pad)
    im = Image.new('RGBA', (house.width + 300, house.height + 300)); im.alpha_composite(house); im.alpha_composite(edge, (FX - RIM, house.height - UP - RIM))
    icon(im, 'atlas', fill=.8)
# 场合背景：不是 places 目录里有什么就出什么，一张一张写在这里，名字要跟 src/world/art.ts 对得上。没有人，也没有玩偶。
# 跟下面 ROOM 一样大（615×406）：原图 1200×800，上下各裁 4 行再缩。邮局、银行、药店原来是 art-stand-ins.py 拿别的画改的替身，同名盖上去
ROOM3 = {'post': 'places/post', 'bank': 'places/bank', 'pharmacy': 'places/pharmacy', 'supermarket': 'places/supermarket', 'selfcheckout': 'places/selfcheckout', 'platform': 'places/platform', 'taxi': 'places/taxi', 'cafe': 'places/cafe', 'exam-room': 'places/exam-room', 'front-door': 'places/front-door', 'phonebooth': 'places/phonebooth', 'switchboard': 'places/switchboard'}
for name, p in ROOM3.items() if V3 else ():
    im = Image.open(os.path.join(V3, 'assets', p + '.png')).convert('RGB'); h = round(im.width * 406 / 615); top = (im.height - h) // 2
    save(im.crop((0, top, im.width, top + h)).resize((615, 406), Image.LANCZOS), f'p-{name}.webp', quality=74, method=6)
if SKIP2 or (V3 and not A and not os.path.isdir(os.path.join(SRC, 'originals'))): sys.exit()   # 说了不出 v2 的；或者只给了 v3、默认的 ../bobo 又不在

# ---------- v2 包 ----------
town = src('originals/tokyo.png').convert('RGB')
# 新一点的浏览器用 avif：一样大小，格子清楚得多。旧的退到 webp
save(town, 'town.avif', quality=54, speed=1)
save(town.resize((840, 1260), Image.LANCZOS), 'town.webp', quality=66, method=6)

# 地图上有的地方，画就从地图里裁：点进去看见的还是刚才那栋房子。左、上、宽（原图像素），高是宽的 0.62
CUT = {'store': (36, 612, 500), 'diner-out': (590, 670, 430), 'station': (440, 312, 460), 'home': (14, 1122, 460), 'temple': (30, 176, 440), 'street': (236, 372, 470)}
for name, (x, y, w) in CUT.items():
    save(town.crop((x, y, x + w, y + round(w * .62))), f'p-{name}.webp', quality=78, method=6)
ROOM = {'call': 'extras/call', 'clinic': 'everyday/clinic', 'diner': 'everyday/diner', 'entry': 'everyday/entry', 'window': 'everyday/office', 'train': 'everyday/train', 'work': 'everyday/work', 'hair': 'extras/hair', 'izakaya': 'extras/izakaya', 'meeting': 'extras/meeting', 'police': 'extras/police', 'rent': 'extras/rent'}
for name, p in ROOM.items():
    save(src(f'assets/{p}.png').convert('RGB'), f'p-{name}.webp', quality=74, method=6)
# 总机还没有自己的画，先用办公室里靠左那张桌子
save(src('assets/everyday/work.png').convert('RGB').crop((0, 150, 300, 336)), 'p-desk.webp', quality=78, method=6)

# 头像：只要头，缩到 96×96。中心 x、y 和边长，按整张图宽 240 算；底色在 App 里画，这里透明
HEAD = {
    'huahua': ('core/huahua', 126, 74, 146), 'ting': ('pair/ting', 126, 87, 116), 'wen': ('pair/wen', 127, 92, 132), 'qiang': ('core/qiang', 113, 72, 146), 'caretaker': ('core/caretaker', 100, 66, 134),
    'bear': ('neighbors/bear', 122, 68, 138), 'calico': ('neighbors/calico', 112, 82, 152), 'cat': ('neighbors/cat', 128, 84, 146), 'colleague': ('neighbors/colleague', 124, 68, 134), 'driver': ('neighbors/driver', 126, 94, 142),
    'friend': ('neighbors/friend', 114, 72, 146), 'grandma': ('neighbors/grandma', 110, 72, 142), 'grocer': ('neighbors/grocer', 138, 74, 142), 'otter': ('neighbors/otter', 105, 86, 138), 'puppy': ('neighbors/puppy', 124, 94, 156),
    'sparrow': ('neighbors/sparrow', 118, 88, 138), 'station': ('neighbors/station', 124, 96, 142), 'tanuki': ('neighbors/tanuki', 104, 76, 150),
    'rabbit': ('neighbors/rabbit', 122, 90, 148),
}
# 这里只出上面这十九张平常的脸，都是 f-*。出事、报警的段落用的那几张（you、police-f、police-m、名字-calm）不在这里：在 make-faces.py，名字以 src/world/faces.ts 的 CALM 为准，也是 f-*（f-名字-calm），仓库里没有 a-* 这种图
for name, (p, x, y, s) in HEAD.items():
    im = src(f'assets/{p}.png').convert('RGBA'); k = im.width / 240
    box = Image.new('RGBA', (round(s * k),) * 2)
    box.paste(im, (-round((x - s / 2) * k), -round((y - s / 2) * k)))
    save(box.resize((96, 96), Image.LANCZOS), f'f-{name}.webp', quality=88, method=6)

# 兔子医生（戴眼镜、有胡子的那位）：只在「看病」那张画里有，从那里裁头，后面的紫墙、窗框、药架抠掉
im = src('assets/locals/clinic.png').convert('RGBA'); px = im.load(); seen, todo = set(), [(300, 20), (445, 20), (520, 30), (300, 260)]
while todo:
    x, y = todo.pop(); r, g, b, a = px[x, y]
    if (x, y) in seen or not (290 <= x < 536 and 2 <= y < 246) or not (abs(r - 203) < 26 and abs(g - 188) < 26 and abs(b - 232) < 22): continue
    seen.add((x, y)); todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
doctor, todo = set(), [(400, 200)]   # 只留跟他的脸连着的
while todo:
    x, y = todo.pop()
    if (x, y) in doctor or (x, y) in seen or not (293 <= x < 533 and 4 <= y < 244): continue
    doctor.add((x, y)); todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
box = Image.new('RGBA', (240, 240)); [box.putpixel((x - 293, y - 4), px[x, y]) for x, y in doctor]
save(box.resize((96, 96), Image.LANCZOS), 'f-doctor.webp', quality=88, method=6)

# 像素小图：i-*。按钮、底下三个标签、每件事用的。街坊只要这几位：别的只用头像，消防员不用（出事、报警的不放玩偶）。v3 包里有同名的，用 v3 的
NEIGHBORS = ('bear', 'colleague', 'driver', 'friend', 'otter', 'sparrow', 'station', 'tanuki')
for d in ('core', 'essentials', 'pair', 'reactions', 'local', 'neighbors'):
    for f in sorted(glob.glob(os.path.join(SRC, 'assets', d, '*.png'))):
        if d == 'neighbors' and os.path.basename(f)[:-4] not in NEIGHBORS: continue
        if os.path.basename(f) in {os.path.basename(x) for x in NEW}: continue
        icon(f)
# 樱花枝里单独一朵：名牌上「这里有会了的问」用。从花心往外找粉的黄的，碰到深色描边为止，再把描边带上
from PIL import ImageFilter
im = src('assets/local/spring.png').convert('RGBA'); px = im.load(); seen, todo = set(), [(157, 100)]
while todo:
    x, y = todo.pop(); r, g, b, a = px[x, y]
    if (x, y) in seen or a < 200 or r < 190: continue
    seen.add((x, y)); todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
mask = Image.new('L', im.size); [mask.putpixel(p, 255) for p in seen]; mask = mask.filter(ImageFilter.MaxFilter(11))
one = Image.new('RGBA', im.size); one.paste(im, (0, 0), mask); one = one.crop(one.getbbox()); n = max(one.size)
sq = Image.new('RGBA', (n, n)); sq.paste(one, ((n - one.width) // 2, (n - one.height) // 2))
save(sq.resize((96, 96), Image.LANCZOS), 'i-flower.webp', quality=88, method=6)
# 有人物的几张画：s-*。便利店结账、手帐、复习用
for d in ('first', 'second', 'streets', 'locals', 'bakery', 'postcards'):
    for f in sorted(glob.glob(os.path.join(SRC, 'assets', d, '*.png'))):
        im = Image.open(f).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
        save(im, f's-{d}-' + os.path.basename(f)[:-4] + '.webp', quality=74, method=6)

# 街上的一排房子：strip。只有房子，不放人和玩偶：诊所、报警的练完了也用它。练完、还没搜的时候垫在页面最下面；左右接得上，宽的屏幕上一直排过去。地面一格 4 像素
W, H, PX = 1120, 204, 4
strip = Image.new('RGBA', (W, H)); ground = H - 7 * PX
def put(p, x, h, sink=0):
    im = src(f'assets/{p}.png').convert('RGBA'); im = im.crop(im.getbbox()); im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    strip.alpha_composite(im, (x, ground - h + sink)); return x + im.width
put('core/diner', 20, 126, 4); put('core/house', 186, 124, 5); put('local/tower', 352, 176, 4); put('core/store', 524, 122, 5); put('core/train', 694, 112, 4); put('core/diner', 812, 126, 4); put('core/house', 974, 124, 5)
from PIL import ImageDraw
D = ImageDraw.Draw(strip)
for y, c in enumerate(['#402b22', '#a9cf6a', '#8dbb55', '#6f9f45', '#e6cfa0', '#dcc08b', '#dcc08b']):
    D.rectangle((0, ground + y * PX, W, ground + (y + 1) * PX - 1), fill=c)
for i in range(0, W, 28):   # 草尖、石子
    D.rectangle((i + 8, ground + PX, i + 8 + PX - 1, ground + 2 * PX - 1), fill='#c9e38c'); D.rectangle((i, ground + 3 * PX, i + 2 * PX - 1, ground + 4 * PX - 1), fill='#5c8a3c'); D.rectangle((i + 16, ground + 5 * PX, i + 16 + 2 * PX - 1, ground + 6 * PX - 1), fill='#c8a670')
save(strip, 'strip.webp', quality=88, method=6)
