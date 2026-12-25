"""图鉴的地图：把 GPT 画的三片街区、每一处的房子、雾（art-bobo-island-v3）压成手机用的图，放进 site/art/m-名字.webp。重画了、换了图，再跑一次。
用法：python3 tools/make-atlas.py [v3 美术包的目录] [--look 拼图放哪个目录]
压哪些，照美术包的 atlas.json。摆在哪、哪张是哪个地方，写在 src/world/atlas.ts：美术包改了位置、加了地方，那边要跟着改。
原稿和 PNG 不进仓库。加 --look 会把三片街区照 atlas.json 拼出来（全雾、半开、全开），压完亲眼看一遍。"""
import io, json, os, sys
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith('--')]
LOOK = sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
if LOOK in args: args.remove(LOOK)
SRC = args[0] if args else '../bobo3'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
# 底图：手机最宽 430 个点，两倍屏 800 多个像素。原图 1024 × 1536，比例不变
LAND = (800, 1200)
# 图块：占底图宽的 28%，手机上 120 个点上下，两倍屏 240 个像素、三倍屏 360。出 320：正好是原图 640 的一半，格子不糊，三倍屏也不用放大多少
TILE = 320
# 每张最多这么大（字节）。超了就把质量往下调，调到放得下
LAND_MAX, TILE_MAX = 200_000, 30_000

atlas = json.load(open(os.path.join(SRC, 'atlas.json'), encoding='utf8'))
src = lambda id: Image.open(os.path.join(SRC, 'assets', id + '.png'))
name = lambda id: 'm-' + id.split('/')[-1]

def tidy(im):
    """美术包抠出来的图，房子身上的透明度是 252、253（差一点才不透明），外面还飘着一圈 1、2：收干净。不然叠在地图上透一点底色，文件也大三成"""
    im = im.convert('RGBA'); im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 248 else 0 if v <= 4 else v)); return im

def save(im, file, most, start):
    """从 start 的质量往下找，头一个放得下的就用"""
    for q in range(start, 20, -2):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
        if b.tell() <= most: break
    with open(os.path.join(OUT, file + '.webp'), 'wb') as f: f.write(b.getvalue())
    print(f'{file}.webp', im.size, f'质量 {q}', f'{b.tell() / 1000:.1f} KB', '' if b.tell() <= most else '　超了')

lands = [a['background'] for a in atlas['areas']]
tiles = list(dict.fromkeys([s['id'] for a in atlas['areas'] for s in a['spots']] + atlas['levels']))
for id in lands:
    im = src(id).convert('RGB'); assert im.width * 3 == im.height * 2, f'{id} 不是 2:3'
    save(im.resize(LAND, Image.LANCZOS), name(id), LAND_MAX, 60)
for id in tiles:
    im = tidy(src(id)); assert im.width == im.height, f'{id} 不是正方的'
    save(tidy(im.resize((TILE, TILE), Image.LANCZOS)), name(id), TILE_MAX, 86)

if LOOK:
    # 用压好的图拼，看到的就是手机上的。雾：没来过的那一处，照房子的位置盖一团
    os.makedirs(LOOK, exist_ok=True)
    out = lambda id: Image.open(os.path.join(OUT, name(id) + '.webp'))
    fog, *stars = atlas['levels']
    def area(a, seen, star):
        im = out(a['background']).convert('RGBA'); W, H = im.size
        for i, s in enumerate(a['spots']):
            id = (stars[star - 1] if s['id'] in stars else s['id']) if i in seen else fog
            w = round(W * s['width'] / 100); t = out(id).convert('RGBA').resize((w, w), Image.LANCZOS)
            im.alpha_composite(t, (round(W * s['x'] / 100 - w / 2), round(H * s['base'] / 100) - w))
        return im.convert('RGB')
    for file, seen, star in (('拼-全雾', (), 1), ('拼-半开', (0, 2, 5), 1), ('拼-全开', range(6), 3)):
        row = [area(a, seen, star) for a in atlas['areas']]; gap = 16
        sheet = Image.new('RGB', (sum(x.width for x in row) + gap * (len(row) - 1), row[0].height), 'white')
        for i, x in enumerate(row): sheet.paste(x, (i * (x.width + gap), 0))
        sheet.save(os.path.join(LOOK, file + '.jpg'), quality=92); print(os.path.join(LOOK, file + '.jpg'), sheet.size)
