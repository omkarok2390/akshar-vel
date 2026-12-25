# python3 tools/make_icons.py — draws the app icons (Modi letter "अ" on paper)
from PIL import Image, ImageDraw, ImageFont
FONT = 'fonts/NotoSansModi-Regular.ttf'
def icon(size, pad, path, rounded):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (246, 239, 227, 255)
    if rounded: d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * .22), fill=bg)
    else: d.rectangle([0, 0, size, size], fill=bg)
    f = ImageFont.truetype(FONT, int(size * (1 - 2 * pad) * .9))
    ch = chr(0x11600)
    l, t, r, b = d.textbbox((0, 0), ch, font=f)
    d.text(((size - (r - l)) / 2 - l, (size - (b - t)) / 2 - t), ch, font=f, fill=(194, 65, 12, 255))
    im.save(path)
icon(180, .14, 'icons/icon-180.png', False)
icon(192, .14, 'icons/icon-192.png', True)
icon(512, .14, 'icons/icon-512.png', True)
icon(512, .24, 'icons/icon-maskable-512.png', False)
print('icons ok')
