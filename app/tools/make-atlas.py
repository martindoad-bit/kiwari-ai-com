"""图鉴的地图：把 GPT 画的三片街区、每一处的房子、雾，和练习时间盖出来的两条新街（art-bobo-island-v4）压成手机用的图，放进 site/art/m-名字.webp。重画了、换了图，再跑一次。
用法：python3 tools/make-atlas.py [v4 美术包的目录] [--look 拼图放哪个目录]
压哪些，照 districts.json 和 assets.json 的原图清单：正式街区（concept 是 false）是 AREAS，两条新街（concept 是 true）是 TOWNS。摆在哪、哪张是哪个地方，写在 src/world/atlas.ts：美术包改了位置、加了地方，那边要跟着改。
原稿和 PNG 不进仓库。加 --look 会把三片街区（全雾、半开、全开）和两条新街（空着、一半、盖满）按实装的位置拼出来，压完亲眼看一遍。"""
import io, json, os, sys
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith('--')]
LOOK = sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
if LOOK in args: args.remove(LOOK)
SRC = args[0] if args else '../bobo4'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
# 底图：手机最宽 430 个点，两倍屏 800 多个像素。原图 1024 × 1536，比例不变
LAND = (800, 1200)
# 图块：占底图宽的 28%，手机上 120 个点上下，两倍屏 240 个像素、三倍屏 360。出 320：正好是原图 640 的一半，格子不糊，三倍屏也不用放大多少
TILE = 320
# 每张最多这么大（字节）。超了就把质量往下调，调到放得下
LAND_MAX, TILE_MAX = 200_000, 30_000

def read(file):
    with open(os.path.join(SRC, file), encoding='utf8') as f: return json.load(f)

# 正式街区不借用试览的模拟等级。雪灯坂、藤见温泉不对应课程，房子只有一个样子，第六格是空的（null）。
assets = {a['id']: a['png'] for a in read('assets.json')}
every = read('districts.json')
districts, towns = [a for a in every if not a['concept']], [a for a in every if a['concept']]
if [a['map'] for a in districts] != ['riverside', 'harbor', 'business']: raise ValueError('正式街区有变，请先核对 src/world/atlas.ts')
if [a['map'] for a in towns] != ['snow', 'fuji']: raise ValueError('新街有变，请先核对 src/world/atlas.ts 的 TOWNS')
lands = [a['map'] for a in every]
fog = 'fog'
shop = districts[0]['slots'][0]
if shop['id'] != 'store' or len(shop['stages']) != 3: raise ValueError('请核对便利店的位置和三档外观')
stars = shop['stages']
tiles = [fog, *stars]
for a in districts:
    tiles.extend(s['id'] for s in a['slots'] if s and s['id'] != 'store')
if len(tiles) != 21 or len(set(tiles)) != len(tiles): raise ValueError('请核对 18 个地方的图')
houses = [s['id'] for a in towns for s in a['slots'] if s]
if len(houses) != 10 or set(houses) & set(tiles) or any(a['slots'][5] for a in towns): raise ValueError('请核对两条新街的十栋')
tiles.extend(houses)
src = lambda id: Image.open(os.path.join(SRC, assets[id]))
name = lambda id: 'm-' + id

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

for id in lands:
    im = src(id).convert('RGB'); assert im.width * 3 == im.height * 2, f'{id} 不是 2:3'
    save(im.resize(LAND, Image.LANCZOS), name(id), LAND_MAX, 60)
for id in tiles:
    im = tidy(src(id))
    if id == fog:
        # 横向雾团等比缩放，居中放在图块里，保留图鉴约定的正方形接口。
        assert im.width == 2 * im.height, '雾的原图不是 2:1'
        tile = Image.new('RGBA', (TILE, TILE))
        tile.paste(im.resize((TILE, TILE // 2), Image.LANCZOS), (0, TILE // 4))
    else:
        assert im.width == im.height, f'{id} 不是正方的'
        if id in houses:
            # 这十栋画得低：脚在 613，老街的在 572 上下。往上挪 40，踩在地砖里，门牌也不压着脚，摆放的数就跟老街用同一套
            assert im.getbbox()[1] >= 40, f'{id} 上面不够挪'
            up = Image.new('RGBA', im.size); up.paste(im, (0, -40)); im = up
        tile = im.resize((TILE, TILE), Image.LANCZOS)
    save(tidy(tile), name(id), TILE_MAX, 86)

if LOOK:
    # 用压好的图拼，看到的就是手机上的。雾：没来过的那一处，照房子的位置盖一团
    os.makedirs(LOOK, exist_ok=True)
    out = lambda id: Image.open(os.path.join(OUT, name(id) + '.webp'))
    def area(a, seen, star):
        im = out(a['map']).convert('RGBA'); W, H = im.size
        cols = [27, 74] if a['map'] == 'harbor' else [25, 72.5]
        for i, s in enumerate(a['slots']):
            if not s: continue
            shop = s['id'] == 'store'
            id = (stars[star - 1] if shop else s['id']) if i in seen else fog
            width = W * (29 if shop else 28) / 100
            w = round(width * (1.45 if id == fog else 1))
            x, y = W * cols[i % 2] / 100, H * [42.5, 64, 85.5][i // 2] / 100 - width / 2
            t = out(id).convert('RGBA').resize((w, w), Image.LANCZOS)
            im.alpha_composite(t, (round(x - w / 2), round(y - w / 2)))
        return im.convert('RGB')
    def town(a, built):
        # 没盖的不放东西，就是底图上画的空地
        im = out(a['map']).convert('RGBA'); W, H = im.size
        for i, s in enumerate(a['slots'][:built]):
            if not s: continue
            w = round(W * 28 / 100); x, y = W * [25, 72.5][i % 2] / 100, H * [42.5, 64, 85.5][i // 2] / 100
            im.alpha_composite(out(s['id']).convert('RGBA').resize((w, w), Image.LANCZOS), (round(x - w / 2), round(y - w)))
        return im.convert('RGB')
    def sheet(file, row):
        gap = 16; im = Image.new('RGB', (sum(x.width for x in row) + gap * (len(row) - 1), row[0].height), 'white')
        for i, x in enumerate(row): im.paste(x, (i * (x.width + gap), 0))
        im.save(os.path.join(LOOK, file + '.jpg'), quality=92); print(os.path.join(LOOK, file + '.jpg'), im.size)
    for file, seen, star in (('拼-全雾', (), 1), ('拼-半开', (0, 2, 5), 1), ('拼-全开', range(6), 3)):
        sheet(file, [area(a, seen, star) for a in districts])
    for file, built in (('新街-空着', 0), ('新街-一半', 3), ('新街-盖满', 6)): sheet(file, [town(a, built) for a in towns])
