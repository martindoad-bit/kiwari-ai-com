"""把 GPT 画的波波岛（art-bobo-island-v2 分支）压成 App 用的小图，放进 site/art。重画了、换了图，再跑一次。
用法：python3 tools/make-art.py [art-bobo-island-v2 分支检出来的目录]
名字：town 街区地图；p-* 一个地方的画；f-* 头像。旧图不动。"""
import os, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else '../bobo'
OUT = os.path.join(os.path.dirname(__file__), '..', 'site', 'art')
src = lambda p: Image.open(os.path.join(SRC, p))
def save(im, name, **k):
    p = os.path.join(OUT, name); im.save(p, **k); print(name, im.size, os.path.getsize(p) // 1024, 'KB')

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
CALM = ('you', 'police-f', 'police-m', 'driver-calm')   # 真出事的用这几张（画图清单.md），出 a-*，不跟平常的脸混
for name, (p, x, y, s) in HEAD.items():
    im = src(f'assets/{p}.png').convert('RGBA'); k = im.width / 240
    box = Image.new('RGBA', (round(s * k),) * 2)
    box.paste(im, (-round((x - s / 2) * k), -round((y - s / 2) * k)))
    save(box.resize((96, 96), Image.LANCZOS), f"{'a' if name in CALM else 'f'}-{name}.webp", quality=88, method=6)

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

# 像素小图：i-*。按钮、底下三个标签、每件事用的。街坊只要这几位：别的只用头像，消防员不用（出事、报警的不放玩偶）
import glob
NEIGHBORS = ('bear', 'colleague', 'driver', 'friend', 'otter', 'sparrow', 'station', 'tanuki')
for d in ('core', 'essentials', 'pair', 'reactions', 'local', 'neighbors'):
    for f in sorted(glob.glob(os.path.join(SRC, 'assets', d, '*.png'))):
        if d == 'neighbors' and os.path.basename(f)[:-4] not in NEIGHBORS: continue
        im = Image.open(f).convert('RGBA'); box = im.getbbox(); im = im.crop(box); n = max(im.size)
        sq = Image.new('RGBA', (n, n)); sq.paste(im, ((n - im.width) // 2, (n - im.height) // 2))
        sq.resize((264, 264), Image.LANCZOS).save(os.path.join(OUT, 'i-' + os.path.basename(f)[:-4] + '.webp'), quality=84, method=6)   # 手机上 48 是 144 个像素，练完那张 148 是 444 个：132 的会糊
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
sq.resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'i-flower.webp'), quality=88, method=6)
# 有人物的几张画：s-*。便利店结账、手帐、复习用
for d in ('first', 'second', 'streets', 'locals', 'bakery', 'postcards'):
    for f in sorted(glob.glob(os.path.join(SRC, 'assets', d, '*.png'))):
        im = Image.open(f).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
        im.save(os.path.join(OUT, f's-{d}-' + os.path.basename(f)[:-4] + '.webp'), quality=74, method=6)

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
