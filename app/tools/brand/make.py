"""主屏幕图标、分享图：照这个文件夹里的 icon.html、share.html 截出来，写进 site/。左上角的 mark.svg 是手写的，不从这里出。
用法：python3 tools/brand/make.py [art-bobo-island-v2 分支检出来的目录]（要 pillow、playwright、chrome）"""
import os, sys, tempfile, shutil
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', '..', 'site')
SRC = sys.argv[1] if len(sys.argv) > 1 else '../bobo'
D = tempfile.mkdtemp()
for f in ('icon.html', 'share.html'): shutil.copy(os.path.join(HERE, f), D)
rice = Image.open(f'{SRC}/assets/core/onigiri.png').convert('RGBA')
rice.crop(rice.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox()).save(f'{D}/onigiri.png')
Image.open(f'{SRC}/originals/tokyo.png').convert('RGB').save(f'{D}/town.png')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
    for n, w, h in (('icon', 512, 512), ('share', 1200, 630)):
        pg = b.new_page(viewport={'width': w, 'height': h}); pg.goto(f'file://{D}/{n}.html'); pg.wait_for_timeout(300); pg.screenshot(path=f'{D}/{n}.png')
    b.close()
icon = Image.open(f'{D}/icon.png').convert('RGB')
# site/ 里是指向仓库的链接，写到真文件上
save = lambda im, n, **k: im.save(os.path.realpath(os.path.join(SITE, n)), optimize=True, **k)
save(icon.quantize(128, dither=0), 'pwa-512.png'); save(icon.resize((192, 192), Image.LANCZOS), 'pwa-192.png'); save(icon.resize((180, 180), Image.LANCZOS), 'apple-touch-icon.png')
save(Image.open(f'{D}/share.png').convert('RGB'), 'art/share.jpg', quality=84, progressive=True)
