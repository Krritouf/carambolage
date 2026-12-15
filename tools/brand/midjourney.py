"""Cuts the Midjourney pictures (../assets/midjourney, full size, flat background) into the game's: assets/art/*.webp.
Run from carambolage/: python tools/brand/midjourney.py (needs Pillow and numpy). Sizes in world units are KINDS' in src/main.ts."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = Path('../assets/midjourney'), Path('assets/art')
PX, PAD = 4, 6  # pixels a world unit; room round the body, SPRITE_PAD in main.ts
VEHICLES = {'car': (42, 21), 'taxi': (43, 21), 'bus': (112, 30), 'tanker': (96, 28), 'fire': (104, 30)}
ITEMS = ['tank', 'ac', 'solar', 'garden', 'skylight', 'chimney']  # the sheet, left to right, top to bottom


def cut_out(name):
    """The picture without its flat magenta or green background: the edge's share of it is taken out of its colours."""
    rgb = np.asarray(Image.open(SRC / name).convert('RGB')).astype(float)
    key = np.median(np.concatenate([rgb[:8].reshape(-1, 3), rgb[-8:].reshape(-1, 3)]), axis=0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    spill, full = (g - np.maximum(r, b), key[1] - max(key[0], key[2])) if key[1] > key[0] else (np.minimum(r, b) - g, min(key[0], key[2]) - key[1])
    share = np.clip(spill / full, 0, 1)
    near = Image.fromarray(((share > 0.85) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(11))
    share = np.where(np.asarray(near) > 0, np.where(share > 0.85, 1, share), 0)  # only beside the background: pink flowers stay
    a = 1 - share
    col = np.where(a[..., None] > 0.02, (rgb - share[..., None] * key) / np.maximum(a[..., None], 0.02), 0)
    return Image.fromarray(np.dstack([np.clip(col, 0, 255), a * 255]).astype('uint8'), 'RGBA')


def save(im, name):
    im.save(OUT / f'{name}.webp', quality=88, alpha_quality=95, method=6)


def vehicle(name, length, width):
    im = cut_out(name + '.png')
    solid = np.asarray(im)[..., 3] > 128
    cols = np.where(solid.sum(0) > solid.shape[0] * 0.1)[0]
    x0, x1 = cols[0], cols[-1] + 1
    # the body's sides without the mirrors: the middle value of each column's first and last pixel
    mid = [np.where(solid[:, x])[0] for x in range(x0 + (x1 - x0) // 10, x1 - (x1 - x0) // 10)]
    y0, y1 = np.median([m[0] for m in mid]), np.median([m[-1] + 1 for m in mid])
    kx, ky = (x1 - x0) / length, (y1 - y0) / width
    print(f'{name}: body {x1 - x0} x {y1 - y0:.0f}, stretched x{kx / ky:.2f} across')
    box = (x0 - PAD * kx, y0 - PAD * ky, x1 + PAD * kx, y1 + PAD * ky)
    big = Image.new('RGBA', (im.width * 2, im.height * 2)); big.paste(im, (im.width // 2, im.height // 2))
    box = tuple(v + (im.width // 2 if i % 2 == 0 else im.height // 2) for i, v in enumerate(box))
    out = big.crop(tuple(round(v) for v in box)).resize(((length + 2 * PAD) * PX, (width + 2 * PAD) * PX), Image.LANCZOS)
    save(out, name)
    return out


def paint_of(car):
    """The car's white paint alone (the grey pixels: not the glass, not the lamps), for the game to tint."""
    p = np.asarray(car).astype(float); hi, lo = p[..., :3].max(-1), p[..., :3].min(-1)
    sat = (hi - lo) / np.maximum(hi, 1)
    p[..., 3] *= np.clip((0.3 - sat) / 0.12, 0, 1)
    return Image.fromarray(p.astype('uint8'), 'RGBA')


def items():
    sheet = cut_out('roof-items.png'); w, h = sheet.width // 3, sheet.height // 2
    for i, name in enumerate(ITEMS):
        cell = sheet.crop((i % 3 * w, i // 3 * h, (i % 3 + 1) * w, (i // 3 + 1) * h))
        cell = cell.crop(cell.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
        cell.thumbnail((180, 180), Image.LANCZOS)
        out = Image.new('RGBA', (cell.width + 16, cell.height + 16)); shade = Image.new('RGBA', out.size, (18, 11, 42, 0))
        soft = Image.new('L', out.size); soft.paste(cell.getchannel('A').point(lambda v: v * 0.45), (10, 10))
        shade.putalpha(soft.filter(ImageFilter.GaussianBlur(3)))  # its shadow, down and right like the game's
        out.alpha_composite(shade); out.alpha_composite(cell, (2, 2)); save(out, 'roof-' + name)


def textures():
    im = Image.open(SRC / 'asphalte.png').convert('RGB').resize((512, 512), Image.LANCZOS); save(im, 'asphalt')
    # the roof's grain and seams alone, as darker and lighter over nothing: laid over a roof of any colour
    v = np.asarray(Image.open(SRC / 'roof.png').convert('L').resize((256, 256), Image.LANCZOS)).astype(float)
    d = v / v.mean() - 1
    save(Image.fromarray(np.dstack([np.repeat(((d > 0) * 255.)[..., None], 3, -1), np.clip(np.abs(d) * 1.3, 0, 0.8) * 255]).astype('uint8'), 'RGBA'), 'roof')
    for name in ('asphalte.png', 'roof.png'):
        q = np.asarray(Image.open(SRC / name).convert('L')).astype(float)
        print(name, 'step at the seam', abs(q[:, 0] - q[:, -1]).mean().round(1), abs(q[0] - q[-1]).mean().round(1), 'inside', abs(np.diff(q)).mean().round(1))


OUT.mkdir(exist_ok=True)
cut = {k: vehicle(k, *size) for k, size in VEHICLES.items()}
save(paint_of(cut['car']), 'car-paint')
items(); textures()
