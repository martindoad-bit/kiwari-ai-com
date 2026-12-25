"""人像，做进 site/art/f-名字.webp（96 见方，透明底）。谁用哪张脸写在 src/world/faces.ts。
美术包 v2 里只有七个人，课长、前台、药剂师、警察……都没有：先拿那七个人换头发、帽子、衣服、表情，变出来顶着。
正式的画好了（docs/画图清单.md「人像」），同名放进美术包 assets/neighbors/名字.png，这里就改裁那一张：**美术包里有正式的就用正式的，没有才换色。**
v3 交了头九位：reception-f chief-m clerk-m counter-f clerk-f client-f counter-m client-m station-m。每张裁哪一块写在下面的 REAL。

怎么跑：在 app/ 里，跟在 make-art.py、art-stand-ins.py 后面。要 numpy 和 Pillow。
    python3 tools/make-faces.py [v2 包] [v3 包] [以后再交的包……] [--sheet 总表.png]
美术包都是网站仓库的分支，不合进 main。各检出到**仓库外面**的一个目录（放在仓库里，git add -A 会把整包原稿带进网站），目录写在命令后面：
    git worktree add ~/bobo  origin/art-bobo-island-v2     # v2：七个底子在里面。不写就找 ../bobo
    git worktree add ~/bobo3 origin/art-bobo-island-v3     # v3：正式的九位在里面。不写就找 ../bobo3
    python3 tools/make-faces.py ~/bobo ~/bobo3
正式的图只认 assets/neighbors/名字.png，从后写的包往前找，最后找 v2。--sheet 出一张总表：每张 96 和 42 各一遍。
跑完看 git status --short ../art：同一套 Pillow 跑出来每个字节都一样，没换的图不该出现在里面；出现了就 git checkout 回去。
没带 v3 包：已经换成正式的那几张不动，不会拿换色的盖回去。
出事的段落也在用的脸（src/world/faces.ts 的 CALM）不自动换：见下面「出事的段落」。"""
import os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHEET = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else None
if SHEET in args: args.remove(SHEET)
SRC = args[0] if args else '../bobo'
NEW = args[1:] or ['../bobo3']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
INK, SKIN = (38, 20, 18), (253, 213, 176)

# ---------- 颜色：暗、中、亮三档 ----------
HAIR = {'black': ((40, 36, 48), (66, 60, 76), (112, 106, 128)), 'dark': ((58, 40, 38), (88, 62, 56), (138, 100, 86)), 'brown': ((96, 58, 40), (138, 86, 56), (190, 132, 90)), 'chestnut': ((112, 54, 34), (164, 84, 50), (212, 130, 88)),
        'ash': ((128, 100, 78), (178, 146, 112), (222, 196, 158)), 'grey': ((92, 90, 98), (134, 132, 140), (186, 184, 190)), 'white': ((160, 154, 158), (208, 202, 202), (240, 236, 232)), 'salt': ((66, 62, 70), (104, 100, 108), (164, 160, 166))}
CLOTH = {'navy': ((36, 44, 82), (52, 64, 112), (84, 98, 150)), 'charcoal': ((46, 46, 54), (70, 70, 80), (106, 106, 118)), 'slate': ((74, 92, 112), (108, 130, 152), (152, 174, 192)), 'coat': ((186, 192, 204), (234, 236, 238), (255, 255, 252)), 'cocoa': ((84, 54, 40), (122, 82, 58), (166, 120, 88)),
         'wine': ((104, 30, 44), (150, 46, 60), (194, 84, 92)), 'forest': ((32, 84, 56), (48, 118, 78), (92, 160, 112)), 'teal': ((24, 96, 104), (38, 136, 142), (92, 182, 180)), 'sky': ((112, 158, 196), (158, 200, 230), (206, 230, 246)), 'pink': ((222, 140, 150), (246, 184, 188), (255, 216, 214)),
         'yellow': ((214, 150, 32), (250, 200, 62), (255, 228, 128)), 'orange': ((186, 100, 36), (228, 142, 62), (248, 186, 114)), 'red': ((160, 36, 36), (212, 60, 52), (240, 116, 98)), 'black': ((34, 34, 44), (52, 52, 64), (88, 88, 102)), 'cream': ((214, 194, 156), (246, 232, 204), (255, 248, 232)),
         'violet': ((92, 70, 130), (130, 104, 172), (174, 150, 208)), 'olive': ((94, 98, 58), (134, 138, 84), (178, 182, 126)), 'blue': ((38, 84, 150), (58, 116, 190), (112, 164, 222))}

class Fig:
    """一张底图。坐标都是美术包原图（313 或 314 见方）的像素"""
    def __init__(self, path):
        im = Image.open(os.path.join(SRC, 'assets', path + '.png')).convert('RGBA'); self.a = np.asarray(im).astype(float).copy(); self.h, self.w = self.a.shape[:2]; self.yy, self.xx = np.mgrid[:self.h, :self.w]; self.look()
    def look(self):
        r, g, b = (self.a[..., i] / 255 for i in range(3)); mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b); d = np.where(mx > mn, mx - mn, 1)
        self.H = np.where(mx == mn, 0, np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4))) * 60; self.S = np.where(mx > 0, (mx - mn) / np.where(mx > 0, mx, 1), 0); self.V = mx; self.on = self.a[..., 3] > 40
    def poly(self, *pts):
        m = Image.new('L', (self.w, self.h)); ImageDraw.Draw(m).polygon(pts, fill=255); return np.asarray(m) > 0
    def oval(self, x0, y0, x1, y1): return ((self.xx - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2 + ((self.yy - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 2 <= 1
    def tone(self, m, ramp):
        """这一块换个颜色：按明暗对到新的三档上，描边还是描边"""
        m = m & self.on; v = self.V[m]
        if not v.size: return self
        body = v[v > .24]; lo, mid, hi = np.percentile(body if body.size else v, (12, 55, 97)); stops = [.13, max(.2, lo), max(.24, mid), max(.3, hi)]
        for i in range(3): self.a[..., i][m] = np.interp(v, stops, [INK[i], *(c[i] for c in ramp)])
        return self
    def fill(self, m, by=None):
        """抹掉：从四周把颜色匀过来。by：只从哪一块匀，不写是皮肤"""
        m = m & self.on; ys, xs = np.where(m)
        if not ys.size: return self
        y0, y1, x0, x1 = max(1, ys.min() - 3), ys.max() + 4, max(1, xs.min() - 3), xs.max() + 4; box, bm = self.a[y0:y1, x0:x1, :3], m[y0:y1, x0:x1]
        # 只从旁边的皮肤匀，头发、描边不算，不然会留一片灰
        ok = (self.V > .9) & (self.H > 14) & (self.S < .46) & self.on if by is None else by; w = (~bm & ok[y0:y1, x0:x1]).astype(float)[..., None]; box[bm] = SKIN; keep = w.copy(); w[bm] = .02
        for _ in range(500):
            s = sum(np.roll(box * w, d, ax) for d in (1, -1) for ax in (0, 1)); n = sum(np.roll(w, d, ax) for d in (1, -1) for ax in (0, 1)); near = s / np.maximum(n, 1e-6); box[bm] = near[bm]; w[bm] = np.maximum(.02, np.minimum(1, n / 4))[bm]
        return self
    def flat(self, m, c): self.a[..., :3][m] = c; self.a[..., 3][m] = 255; return self
    def cut(self, m, ink=5):
        """剪掉一块，剪口重新描边"""
        self.a[..., 3][m] = 0; wide = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.MaxFilter(ink * 2 + 1))) > 0; edge = wide & ~m & (self.a[..., 3] > 40); self.a[..., :3][edge] = INK; return self
    def draw(self, f):
        """补几笔，两个像素一格，跟原图一样粗"""
        im = Image.new('RGBA', (self.w // 2 + 1, self.h // 2 + 1)); f(ImageDraw.Draw(im)); im = np.asarray(im.resize((im.width * 2, im.height * 2), Image.NEAREST)).astype(float)[:self.h, :self.w]; m = im[..., 3] > 0; self.a[m] = im[m]; return self
    def eyes(self, *at, r=(7, 9.5)):
        for x, y in at: self.flat(self.oval(x - r[0], y - r[1], x + r[0], y + r[1]), (30, 14, 16))
        return self
    def mouth(self, x, y, kind='smile', tilt=0):
        c = (124, 48, 40)
        if kind == 'smile': return self.draw(lambda d: (d.arc((x / 2 - 7, y / 2 - 6 + tilt, x / 2 + 7, y / 2 + 3 + tilt), 25, 155, fill=c, width=2)))
        return self.draw(lambda d: d.line((x / 2 - 4, y / 2, x / 2 + 4, y / 2 + tilt), fill=c, width=2))
    def glasses(self, l, r, c=(58, 52, 62), w=3, round=False):
        s = 9 if round else 5
        def f(d):
            for x, y in (l, r): d.rounded_rectangle((x / 2 - 10, y / 2 - 9, x / 2 + 10, y / 2 + 9), s, outline=c, width=max(1, w // 2 + 0))
            d.line((l[0] / 2 + 10, l[1] / 2 - 1, r[0] / 2 - 10, r[1] / 2 - 1), fill=c, width=1)
        return self.draw(f)
    def image(self, flip=False):
        im = Image.fromarray(np.clip(self.a, 0, 255).astype('uint8'), 'RGBA'); return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im

# ---------- 七个底子。每个知道自己哪块是头发、哪块是衣服 ----------
class Messy(Fig):
    """colleague：短头发，西装领带"""
    crop = (166, 98, 188); L, R, M = (115, 107), (166, 113), (138, 135)
    def __init__(s, glasses=False):
        super().__init__('neighbors/colleague'); s.cut(s.poly((0, 130), (86, 130), (98, 150), (99, 166), (86, 200), (0, 200)), 4); s.look()
        s.face = s.poly((95, 92), (128, 81), (146, 66), (160, 60), (178, 66), (182, 84), (198, 104), (200, 118), (238, 116), (238, 150), (96, 156), (80, 130), (88, 108)); s.hair = (s.yy < 150) & (s.V < .72) & ~s.face
        s.jacket = (s.yy > 146) & (s.H > 215) & (s.H < 290) & (s.V < .72); s.tie = (s.yy > 152) & (s.H > 195) & (s.H < 232) & (s.S > .45) & (s.V > .5); s.shirt = (s.yy > 152) & (s.S < .2) & (s.V > .74)
        if not glasses:
            m = (s.oval(90, 84, 138, 129) | s.oval(140, 90, 194, 136) | s.poly((128, 96), (150, 98), (150, 114), (128, 112)) | s.poly((184, 104), (199, 104), (199, 122), (184, 122))) & s.face & (s.xx > 95); s.fill(m); s.eyes(s.L, s.R); s.look()
    def wear(s, jacket=None, tie=None, shirt=None):
        for m, c in ((s.jacket, jacket), (s.tie, tie), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        return s
class Long(Fig):
    """friend：长头发，开衫"""
    crop = (152, 97, 192); L, R, M = (97, 103), (147, 113), (118, 131)
    def __init__(s, tail=True, rings=False):
        super().__init__('neighbors/friend'); s.face = s.poly((80, 100), (88, 78), (104, 62), (112, 62), (126, 84), (142, 95), (156, 98), (172, 118), (172, 140), (160, 152), (100, 152), (76, 130)) | s.oval(176, 122, 200, 142)
        gold = (s.H > 36) & (s.H < 66) & (s.S > .3) & (s.V > .3) & (s.yy < 164) & ((s.xx < 88) & (s.yy > 116) | (s.oval(164, 128, 206, 166))); s.hair = (s.yy < 176) & (s.H < 34) & (s.S > .42) & (s.V < .93) & ~s.face & ~((s.yy > 150) & (s.xx > 88) & (s.xx < 200) & (s.H > 26)); s.hair |= (s.yy < 150) & (s.V < .3) & ~s.face; s.hair |= (s.yy < 122) & (s.H < 36) & (s.S > .24) & ~s.face & ~((s.xx > 160) & (s.yy < 90) & (s.S < .52) & (s.V > .5)); s.hair |= s.face & (s.yy < 122) & (s.H < 25) & (s.S > .5) & (s.V > .25)
        s.bow = (s.yy < 90) & (s.xx > 160) & (s.V > .5) & (s.S < .52) & (s.H < 40); s.jacket = (s.yy > 150) & (s.H > 32) & (s.H < 56) & (s.S > .55) & ~gold; s.shirt = (s.yy > 156) & (s.xx > 96) & (s.xx < 134) & ((s.S < .3) | (s.H > 200)) & (s.V > .5); s.strap = (s.yy > 152) & (s.xx > 146) & (s.S < .25) & (s.V > .7)
        if not rings: ring = (s.oval(162, 126, 206, 168) & (s.xx < 204)) & ~s.oval(170, 118, 199, 136); s.a[..., :3][gold | (ring & s.on)] = (112, 52, 36); y, x = np.where(ring & s.on); s.a[y, x] = s.a[y, x + 30]; s.look(); s.hair |= gold | (ring & s.on)
        if not tail: s.cut(s.poly((158, 0), (163, 26), (186, 36), (206, 53), (220, 78), (230, 102), (244, 118), (264, 126), (314, 126), (314, 0)), 5); s.bow[:] = False; s.look()
    def wear(s, jacket=None, shirt='coat', bow=None):
        jacket and s.tone(s.jacket | s.strap, CLOTH[jacket]); shirt and s.tone(s.shirt, CLOTH[shirt]); bow and s.tone(s.bow, CLOTH[bow]); return s
class Scarf(Fig):
    """grocer：头巾，围裙"""
    crop = (176, 104, 190); L, R, M = (121, 113), (173, 121), (145, 137)
    def __init__(s):
        super().__init__('neighbors/grocer'); s.cut(s.poly((0, 96), (80, 96), (95, 108), (97, 140), (112, 162), (124, 172), (122, 230), (0, 230)), 4); s.look()
        s.face = s.poly((104, 104), (128, 92), (140, 74), (156, 70), (168, 76), (170, 92), (196, 108), (200, 124), (222, 126), (224, 146), (200, 152), (180, 162), (120, 160), (100, 140)); s.cloth = (s.yy < 118) & (s.V > .55) & (s.S < .32) & ~s.face; s.hair = (s.yy < 178) & (s.V < .66) & (s.H < 60) & ~s.face & ~s.cloth & ~((s.yy > 158) & (s.xx < 196))
        s.apron = (s.yy > 158) & (s.H > 80) & (s.H < 170) & (s.S > .3); s.shirt = (s.yy > 160) & (s.H > 28) & (s.H < 56) & (s.S > .12) & (s.S < .55) & (s.V > .6)
        s.fill((s.oval(106, 98, 138, 124) | s.oval(158, 106, 190, 134) | s.oval(128, 126, 162, 148)) & s.face); s.eyes(s.L, s.R); s.look()
    def wear(s, cloth=None, apron=None, shirt=None):
        for m, c in ((s.cloth, cloth), (s.apron, apron), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        return s
class Capped(Fig):
    """station：制帽，齐肩短发，马甲"""
    crop = (156, 128, 196); L, R, M = (113, 155), (162, 161), (136, 178); base = 'neighbors/station'
    def __init__(s):
        super().__init__(s.base); s.cut(s.poly((0, 186), (86, 186), (92, 206), (96, 240), (0, 240)), 4); s.look(); s.brim = s.poly((60, 0), (314, 0), (314, 60), (246, 120), (226, 138), (206, 126), (180, 122), (150, 117), (120, 113), (98, 112), (84, 114), (60, 100)); s.face = s.poly((100, 124), (118, 116), (134, 134), (166, 144), (184, 160), (186, 172), (212, 160), (214, 190), (184, 196), (166, 202), (116, 202), (94, 176)); s.sort()
    def sort(s): s.cap = s.brim & (s.H > 150) & (s.H < 215) & (s.S > .2); s.hair = (s.yy > 108) & (s.yy < 206) & (s.H < 36) & (s.V < .72) & (s.S > .25) & ~s.face & ~s.brim; s.jacket = (s.yy > 196) & (s.H > 140) & (s.H < 215) & (s.S > .2); s.bow = (s.yy > 196) & (s.H > 320) & (s.S > .2); s.shirt = (s.yy > 200) & (s.S < .2) & (s.V > .7)
    def wear(s, cap=None, jacket=None, bow=None, shirt=None):
        for m, c in ((s.cap, cap), (s.jacket, jacket), (s.bow, bow), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        return s
class Elder(Fig):
    """driver：制帽，鬓角，胡子，西装"""
    crop = (164, 126, 200); L, R, M = (112, 147), (170, 151), (138, 174)
    def __init__(s, cap=True, beard=False):
        super().__init__('neighbors/driver'); s.cut(s.poly((0, 172), (84, 172), (94, 194), (100, 206), (92, 240), (0, 240)), 4); s.look(); s.brim = s.poly((60, 0), (314, 0), (314, 100), (238, 126), (226, 122), (200, 124), (160, 118), (120, 115), (96, 118), (70, 104)); s.gold = s.brim & (s.H > 30) & (s.H < 60) & (s.S > .5)
        s.face = s.poly((90, 118), (198, 122), (200, 160), (226, 158), (228, 186), (196, 194), (180, 204), (110, 204), (74, 176), (76, 150)); s.tash = s.poly((94, 182), (96, 168), (106, 158), (120, 151), (138, 151), (154, 151), (170, 161), (180, 180), (172, 188), (146, 184), (134, 178), (118, 184), (98, 186))
        s.cap = s.brim & (s.H > 200) & (s.H < 290) & (s.V < .75) & (s.V > .12); s.hair = (s.yy > 108) & (s.yy < 172) & (s.S < .3) & (s.V > .16) & ~s.face & ~s.brim; s.jacket = (s.yy > 192) & (s.H > 205) & (s.H < 290) & (s.V < .72); s.tie = (s.yy > 200) & ((s.H < 14) | (s.H > 345)) & (s.S > .5); s.shirt = (s.yy > 200) & (s.S < .2) & (s.V > .74); s.brow = (s.yy > 117) & (s.yy < 138) & s.face & (s.S < .3) & (s.V < .8)
        s.fill((s.oval(96, 136, 126, 158) | s.oval(156, 140, 186, 164)) & s.face); s.eyes(s.L, s.R)
        s.look()
        if not beard: s.fill((s.tash | s.oval(120, 170, 158, 200)) & s.face)
        s.look(); s.beard = beard
        if not cap: s.dome()
    def badge(s, src='neighbors/station'):
        """车形的帽徽换成圆的"""
        m = s.poly((124, 50), (180, 50), (182, 90), (124, 90)) & s.brim & ~(s.gold & (s.yy > 86)); s.fill(m, s.cap); s.cap |= m; o = np.asarray(Image.open(os.path.join(SRC, 'assets', src + '.png')).convert('RGBA').crop((137, 48, 187, 94))).astype(float); g = (o[..., 0] > o[..., 2] + 40) & (o[..., 0] > o[..., 1]); g = np.asarray(Image.fromarray((g * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0; g[42:] = False; o[g & ~(o[..., 0] > o[..., 2] + 20)] = (*INK, 255); s.mark = o[g], g; s.look(); return s
    def wear(s, cap=None, jacket=None, tie=None, shirt=None):
        for m, c in ((s.cap, cap), (s.jacket, jacket), (s.tie, tie), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        if hasattr(s, 'mark'): px, m = s.mark; y, x = np.where(m); s.a[y + 46, x + 127] = px
        return s
    def dome(s):
        """摘帽子：头顶光着"""
        s.a[..., 3][s.brim] = 0; low = s.yy < 128; side = (s.S < .3) & (s.V > .3) & (s.yy > 112) & ((s.xx < 98) | (s.xx > 200)) & ~s.brim; s.flat(s.oval(78, 60, 226, 214) & low & ~side, INK); s.top = s.oval(84, 66, 220, 208) & low & ~side; s.flat(s.top, SKIN); s.cap = s.cap & False; s.look()
    def bald(s):
        s.flat(s.oval(108, 80, 142, 92) & s.top, (255, 234, 210)); s.flat(s.top & ~s.oval(70, 62, 212, 220), (244, 190, 152)); s.draw(lambda d: [d.line(q, fill=(208, 202, 202), width=2) for q in (((54, 63), (59, 61), (65, 62)), ((80, 62), (87, 62), (92, 65)))]); s.look(); return s
class Bun(Fig):
    """grandma：盘起来的头发，丝巾，外套"""
    crop = (140, 104, 194); L, R, M = (97, 123), (150, 127), (122, 146)
    def __init__(s, bun=True, rings=True):
        super().__init__('neighbors/grandma'); s.cut(s.poly((204, 66), (212, 60), (228, 54), (314, 40), (314, 130), (234, 128), (230, 104), (216, 82)) | s.poly((0, 176), (62, 176), (74, 190), (70, 230), (0, 230)), 4); s.look()
        s.face = s.poly((78, 100), (98, 92), (112, 74), (130, 68), (152, 72), (162, 96), (178, 118), (184, 134), (202, 132), (204, 148), (186, 152), (170, 164), (140, 172), (100, 168), (80, 152), (74, 124)); s.hair = (s.yy < 160) & (s.S < .3) & (s.V > .16) & ~s.face | (s.face & (s.S < .27) & (s.V < .93) & (s.V > .2) & (s.yy < 114))
        gold = (s.yy > 134) & (s.yy < 170) & (s.H > 36) & (s.H < 60) & (s.S > .5) & ((s.xx < 82) | (s.xx > 176)); s.scarf = (s.yy > 160) & (s.xx > 96) & (s.xx < 190) & (s.yy < 206) & (s.H > 250) & (s.H < 320); s.dots = (s.yy > 173) & (s.yy < 206) & (s.xx > 96) & (s.xx < 190) & (s.H > 20) & (s.H < 60) & (s.S > .1) & (s.S < .7) & (s.V > .7); s.jacket = (s.yy > 160) & (s.H > 270) & (s.H < 340) & (s.S > .3)
        s.scarf &= ~s.poly((178, 168), (240, 200), (240, 240), (170, 240)) ; s.jacket &= ~s.scarf
        s.fill((s.oval(82, 108, 112, 136) | s.oval(134, 112, 166, 140) | s.oval(106, 134, 138, 154) | s.oval(108, 80, 146, 104) | s.poly((84, 134), (108, 130), (108, 160), (84, 164)) | s.poly((134, 134), (142, 130), (160, 160), (146, 164))) & s.face & (s.V > 0)); s.eyes(s.L, s.R)
        if not rings: s.a[..., :3][gold] = INK
        s.look()
        if not bun: s.cut(s.poly((144, 0), (147, 38), (160, 41), (177, 47), (194, 58), (207, 73), (314, 80), (314, 0)), 5); s.look()
    def wear(s, scarf=None, jacket=None, dots=None):
        scarf and s.tone(s.scarf | s.dots, CLOTH[scarf]) if dots is None else (s.tone(s.scarf, CLOTH[scarf]), s.tone(s.dots, CLOTH[dots])); jacket and s.tone(s.jacket, CLOTH[jacket]); return s
class Sleek(Bun):
    """奶奶那头顺头发，去掉发髻和耳环，接上司机的西装：梳得整齐的男的"""
    crop = (140, 100, 188); M = (124, 146)
    def __init__(s):
        super().__init__(bun=False); s.a[..., :3][s.on & (s.xx < 84) & (s.yy > 134) & (s.H > 36) & (s.H < 62) & (s.S > .45)] = INK; s.cut(s.poly((205, 176), (184, 176), (187, 158), (196, 153), (205, 148), (206, 136), (213, 131), (221, 122), (227, 108), (250, 100), (250, 176)) | s.poly((50, 164), (50, 124), (62, 128), (71, 137), (74, 164)), 5); s.look()
        neck = s.poly((0, 158), (72, 152), (84, 160), (104, 172), (124, 177), (146, 176), (170, 169), (190, 158), (314, 158), (314, 314), (0, 314)); s.a[..., 3][neck] = 0
        b = Elder(); dy, dx = -33, -16; body = np.roll(b.a, (dy, dx), (0, 1)); under = (s.a[..., 3] < 40) & (s.yy > 163); s.a[under] = body[under]; s.a[..., :3][s.on & ~under & (s.yy > 150) & (s.H > 270) & (s.S > .15)] = INK
        for k in ('jacket', 'tie', 'shirt'): setattr(s, k, np.roll(getattr(b, k), (dy, dx), (0, 1)) & under)
        s.look(); s.hair &= s.on & ~under
    def wear(s, jacket=None, tie=None, shirt=None):
        for m, c in ((s.jacket, jacket), (s.tie, tie), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        return s
class Swept(Scarf):
    """grocer 的头巾染成头发：往后梳，后面扎一个小髻"""
    def __init__(s):   # 圆点抹平，画上一缕一缕的
        super().__init__(); m = s.cloth & (s.V > .6); r = np.hypot(s.xx // 2 * 2 - 146, (s.yy // 2 * 2 - 134) * 1.12); v = 206 + 22 * np.sin(r / 3.1) + 12 * np.sin(r / 1.3 + s.xx / 23); s.a[..., :3][m] = v[m][:, None]; s.look()
    def tint(s, c): d, m, l = HAIR[c]; s.tone(s.hair, HAIR[c]); s.tone(s.cloth, (d, m, tuple((a + b) // 2 for a, b in zip(m, l)))); return s
class Boy(Fig):
    """qiang：报童帽，背带围裙"""
    crop = (150, 108, 206); L, R, M = (107, 123), (154, 125), (131, 145)
    def __init__(s, shut=False):
        super().__init__('core/qiang'); s.cut(s.poly((0, 148), (88, 148), (92, 170), (86, 190), (92, 230), (0, 230)), 4); s.look(); s.brim = s.poly((40, 0), (314, 0), (314, 108), (238, 116), (222, 104), (196, 96), (172, 86), (150, 78), (128, 74), (106, 76), (86, 84), (66, 96), (40, 96)); s.face = s.poly((90, 104), (108, 96), (122, 112), (148, 112), (158, 98), (178, 108), (180, 138), (212, 130), (214, 152), (190, 160), (160, 168), (110, 164), (90, 146))
        s.cap = s.brim & (s.H < 50) & (s.V > .16); s.hair = (s.yy < 142) & (s.H < 50) & (s.V < .72) & ~s.face & ~s.brim & (s.S > .2); s.apron = (s.yy > 158) & (s.H < 40) & (s.S > .3) & (s.V < .55) & (s.V > .16) & ~((s.xx > 124) & (s.xx < 160) & (s.yy < 176)); s.shirt = (s.yy > 160) & (s.S < .22) & (s.V > .62)
        if shut: s.fill(s.oval(114, 132, 148, 160) & s.face); s.look()
    def wear(s, cap=None, apron=None, shirt=None):
        for m, c in ((s.cap, cap), (s.apron, apron), (s.shirt, shirt)): c and s.tone(m, CLOTH[c])
        return s
def hair(f, c): return f.tone(f.hair, HAIR[c])

# ---------- 变出来的人。名字就是文件名 f-名字.webp ----------
def chief_m(): f = hair(Messy(), 'salt').wear('charcoal', 'wine'); return f, 1
def director():
    f = Elder(cap=False, beard=True).bald(); f.tone(f.hair, HAIR['white']); return f.wear(jacket='cocoa', tie='yellow'), 0
def staff_m(): return hair(Messy(), 'chestnut').wear('slate', 'orange'), 0
def client_m(): return hair(Sleek(), 'black').wear('slate', 'forest').mouth(124, 148), 0
def chief_f(): f = hair(Bun(rings=False), 'salt').wear('coat', 'wine').mouth(122, 148); return f.glasses(f.L, f.R), 0
def staff_f(): return hair(Long(), 'dark').wear('charcoal', bow='coat'), 0
def client_f(): f = hair(Long(tail=False), 'black').wear('navy'); f.fill(f.oval(100, 118, 134, 144) & f.face); return f.mouth(118, 130), 1
def reception_f(): return hair(Bun(), 'dark').wear('yellow', 'navy').mouth(122, 148), 0
def reception_m(): return hair(Sleek(), 'dark').wear('wine', 'black').mouth(124, 148), 1
def counter_f(): return Swept().tint('chestnut').wear(None, 'navy', 'sky').mouth(145, 138), 0
def counter_m(): f = hair(Messy(True), 'grey').wear('sky', 'navy'); f.fill(f.oval(122, 124, 156, 148) & f.face); return f.mouth(139, 136), 1
def pharmacist_f(): f = hair(Long(), 'black').wear('coat', 'sky', 'sky'); return f.glasses(f.L, f.R, (110, 72, 60)), 0
def pharmacist_m(): return hair(Messy(True), 'black').wear('coat', 'forest'), 0
def nurse(): return hair(Scarf(), 'chestnut').wear('pink', 'pink', 'coat').mouth(145, 138), 0
def police_f(): f = hair(Capped(), 'black').wear('navy', 'navy', 'navy', 'sky'); f.fill(f.oval(116, 164, 158, 192) & f.face); return f.mouth(136, 180, 'flat', 1), 0
def police_m(): f = Elder().badge(); hair(f, 'black'); f.tone(f.brow, HAIR['black']); return f.wear('navy', 'navy', 'black', 'sky').mouth(136, 182, 'flat', 1), 0
def guard_m(): f = Elder().badge(); hair(f, 'grey'); return f.wear('slate', 'slate', 'navy').mouth(138, 176), 1
def guard_f(): return hair(Capped(), 'dark').wear('slate', 'slate', 'navy', 'sky'), 1
def caretaker_f(): return hair(Scarf(), 'grey').wear('coat', 'olive', 'cream').mouth(145, 138), 0
def neighbor_m(): return hair(Sleek(), 'brown').wear('olive', 'cream').mouth(124, 148), 0
def neighbor_f(): f = hair(Long(tail=False), 'chestnut').wear('teal'); f.fill(f.oval(100, 118, 134, 144) & f.face); return f.mouth(118, 130), 0
def student_m(): f = hair(Messy(), 'black'); return f.wear('black', 'black', 'black'), 0
def student_f(): return hair(Long(), 'black').wear('blue', bow='red'), 1
def child(): return hair(Boy(True), 'dark').wear('yellow', 'red').mouth(131, 144), 1
def teacher_f(): f = hair(Bun(), 'brown').wear('cream', 'forest').mouth(122, 148); return f.glasses(f.L, f.R, (110, 60, 44)), 1
def teacher_m(): f = hair(Messy(True), 'brown').wear('cocoa', 'forest', 'cream'); return f, 1
def clerk_m(): return hair(Boy(True), 'black').wear('forest', 'forest').mouth(131, 144), 0
def clerk_f(): return hair(Scarf(), 'dark').wear('teal', 'teal', 'coat').mouth(145, 138), 1
def stylist_m(): return hair(Messy(), 'ash').wear('black', 'black', 'black'), 1
def stylist_f(): return hair(Long(), 'ash').wear('black', 'coat', 'black'), 0
def you(): f = hair(Messy(), 'dark').wear('orange', 'cream', 'cream'); f.fill(f.oval(120, 122, 158, 148) & f.face); return f.mouth(138, 132), 1
def driver_calm():   # 出了事的司机：还是那一位，不笑了
    f = Elder(beard=True); f.fill(f.poly((118, 180), (134, 177), (146, 183), (162, 184), (156, 200), (124, 200)) & f.face); return f.mouth(138, 188, 'flat'), 0
def station_m():
    f = Elder().badge(); hair(f, 'salt'); f.tone(f.cap, ((22, 78, 72), (38, 118, 100), (88, 168, 140))).tone(f.jacket, ((22, 78, 72), (38, 118, 100), (88, 168, 140))); return f.wear(tie='wine').mouth(138, 176), 0

FACES = {n.replace('_', '-'): f for n, f in list(globals().items()) if callable(f) and getattr(f, '__module__', None) == '__main__' and n.islower() and n != 'hair'}
# ---------- 出事的段落：正式的不自动换上 ----------
# 美术包的 ART.md 交代了「日常角色嘴角偏柔和，紧急场景不要自动替换」。出事的段落用哪些脸，以 src/world/faces.ts 的 CALM 为准，这里直接读它。
# 一、v3 那九位里有七位出事时也在（站务员、店员、窗口、客户）。平常的换成正式的；出事的不跟着换，另用 f-名字-calm：
#    沉着的那一版还没画，没画以前就是原来顶着的那一张，一个像素不变。
# 二、写在 CALM 里的名字（名字-calm、neighbor-m、you、police-f……），包里来了正式的也不换，留着原来那张，跑完报出来。
#    人看过了、嘴是合着不笑的：把名字加进 SEEN 再跑。带笑的：照上面七位的办法，faces.ts 里出事的改用 名字-calm，平常的照换。
for n in 'station-m clerk-m clerk-f counter-m counter-f client-m client-f'.split(): FACES[n + '-calm'] = FACES[n]
CALM = re.search(r"export const CALM = new Set\('([^']+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'world', 'faces.ts'), encoding='utf8').read())
assert CALM, '在 src/world/faces.ts 里没找到 CALM：出事的段落用哪些脸读不到，先别出图'
CALM, SEEN = set(CALM.group(1).split()), set()

# ---------- 正式的：640 见方的全身像，只裁头和领口。中心 x、y 和边长，按整张图宽 640 算 ----------
# 头发、帽子、发髻、头巾的结都不切，两边各留十来个像素，领口留一截：App 里四角是圆的（Face.css），最小 42 像素。
# 以后新交的、没写在这里的，用 ANY：照画图清单「头占图高的一半，头顶离上边 4%」画的都合适。换了要缩到 42 亲眼看一遍（--sheet）
REAL = {'reception-f': (324, 192, 364), 'chief-m': (320, 190, 356), 'clerk-m': (320, 194, 368), 'counter-f': (320, 196, 376), 'clerk-f': (320, 196, 378), 'client-f': (320, 196, 376), 'counter-m': (320, 190, 356), 'client-m': (320, 190, 356), 'station-m': (320, 194, 368)}
ANY = (320, 592 / 3, 1136 / 3)
def formal(name):
    """正式的那一张在哪个包里。没有是 None"""
    for d in (*NEW[::-1], SRC):
        p = os.path.join(d, 'assets', 'neighbors', name + '.png')
        if os.path.exists(p): return p

made, real, kept, held = [], [], [], []
for name, f in FACES.items():
    p = os.path.join(OUT, f'f-{name}.webp'); src = formal(name)
    hold = bool(src) and name in CALM and name not in SEEN
    if hold: held.append(name)
    if src and not hold: im = Image.open(src).convert('RGBA'); k = im.width / 640; x, y, s = (v * k for v in REAL.get(name, ANY)); real.append(name)
    elif (hold or name in REAL) and os.path.exists(p): hold or kept.append(name); made.append((name, Image.open(p).convert('RGBA'))); continue   # 出事时也用的先不换；正式的已经在 art 里、这回没带那一包的也不动
    else: fig, flip = f(); im = fig.image(flip); x, y, s = fig.crop; x = im.width - x if flip else x
    box = Image.new('RGBA', (round(s),) * 2); box.paste(im, (-round(x - s / 2), -round(y - s / 2))); im = box.resize((96, 96), Image.LANCZOS); im.save(p, quality=90, method=6); made.append((name, im))
print(len(made), '张脸：', ' '.join(n for n, _ in made))
print('其中正式的', len(real), '张：', ' '.join(real) or '没有', '　别的是换色顶着的')
if kept: print(f'!! 这回带的包（{" ".join(NEW)}）里没有这 {len(kept)} 张。它们已经是正式的，没动：', ' '.join(kept))
if held: print(f'!! 这 {len(held)} 张来了正式的，可是出事的段落也在用（faces.ts 的 CALM），没有自动换上，还是原来那张：', ' '.join(held), '　怎么办看文件里「出事的段落」那一段')
if SHEET:
    from PIL import ImageFont
    n = 11; W = Image.new('RGB', (n * 112 + 8, -(-len(made) // n) * 168 + 8), (243, 235, 217)); D = ImageDraw.Draw(W)
    for i, (name, im) in enumerate(made):
        x, y = i % n * 112 + 8, i // n * 168 + 8; W.paste(im, (x, y), im); s = im.resize((42, 42), Image.LANCZOS); W.paste(s, (x, y + 112), s); D.text((x, y + 98), name, fill=(60, 30, 20))
    W.save(SHEET)
