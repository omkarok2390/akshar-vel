# python3 tools/android_icons.py — app icons + splash screens for the Android build (Modi "अ" on paper)
import os, glob
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.join(os.path.dirname(__file__), '..')
RES = os.path.join(ROOT, 'native/android/app/src/main/res')
FONT = os.path.join(ROOT, 'fonts/NotoSansModi-Regular.ttf')
BG, INK = (246, 239, 227, 255), (194, 65, 12, 255)
def letter(img, box_frac):
    d = ImageDraw.Draw(img); W, H = img.size; s = int(min(W, H) * box_frac)
    f = ImageFont.truetype(FONT, s); ch = chr(0x11600)
    l, t, r, b = d.textbbox((0, 0), ch, font=f)
    d.text(((W - (r - l)) / 2 - l, (H - (b - t)) / 2 - t), ch, font=f, fill=INK)
def save(path, img): img.save(path); print('wrote', os.path.relpath(path, RES))
for dens, n in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    d = os.path.join(RES, f'mipmap-{dens}')
    sq = Image.new('RGBA', (n, n), BG); letter(sq, 0.62); save(os.path.join(d, 'ic_launcher.png'), sq)
    rd = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ImageDraw.Draw(rd).ellipse([0, 0, n - 1, n - 1], fill=BG); letter(rd, 0.55); save(os.path.join(d, 'ic_launcher_round.png'), rd)
    fg = Image.new('RGBA', (n * 9 // 4, n * 9 // 4), (0, 0, 0, 0)); letter(fg, 0.42); save(os.path.join(d, 'ic_launcher_foreground.png'), fg)
open(os.path.join(RES, 'values/ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F6EFE3</color>\n</resources>\n')
for p in glob.glob(os.path.join(RES, 'drawable*/splash.png')):
    w, h = Image.open(p).size; sp = Image.new('RGBA', (w, h), BG); letter(sp, 0.28); save(p, sp)
