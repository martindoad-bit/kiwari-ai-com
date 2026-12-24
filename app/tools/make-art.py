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
ROOM = {'clinic': 'everyday/clinic', 'diner': 'everyday/diner', 'entry': 'everyday/entry', 'window': 'everyday/office', 'train': 'everyday/train', 'work': 'everyday/work', 'hair': 'extras/hair', 'izakaya': 'extras/izakaya', 'meeting': 'extras/meeting', 'police': 'extras/police', 'rent': 'extras/rent'}
for name, p in ROOM.items():
    save(src(f'assets/{p}.png').convert('RGB'), f'p-{name}.webp', quality=74, method=6)

# 头像：只要头，缩到 96×96。中心 x、y 和边长，按整张图宽 240 算；底色在 App 里画，这里透明
HEAD = {
    'huahua': ('core/huahua', 126, 74, 146), 'ting': ('pair/ting', 126, 87, 116), 'wen': ('pair/wen', 127, 92, 132), 'qiang': ('core/qiang', 113, 72, 146), 'caretaker': ('core/caretaker', 100, 66, 134),
    'bear': ('neighbors/bear', 122, 68, 138), 'calico': ('neighbors/calico', 112, 82, 152), 'cat': ('neighbors/cat', 128, 84, 146), 'colleague': ('neighbors/colleague', 124, 68, 134), 'driver': ('neighbors/driver', 126, 94, 142),
    'friend': ('neighbors/friend', 114, 72, 146), 'grandma': ('neighbors/grandma', 110, 72, 142), 'grocer': ('neighbors/grocer', 138, 74, 142), 'otter': ('neighbors/otter', 105, 86, 138), 'puppy': ('neighbors/puppy', 124, 94, 156),
    'sparrow': ('neighbors/sparrow', 118, 88, 138), 'station': ('neighbors/station', 124, 96, 142), 'tanuki': ('neighbors/tanuki', 104, 76, 150),
}
for name, (p, x, y, s) in HEAD.items():
    im = src(f'assets/{p}.png').convert('RGBA'); k = im.width / 240
    box = Image.new('RGBA', (round(s * k),) * 2)
    box.paste(im, (-round((x - s / 2) * k), -round((y - s / 2) * k)))
    save(box.resize((96, 96), Image.LANCZOS), f'f-{name}.webp', quality=88, method=6)
