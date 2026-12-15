"""Cuts the Midjourney pictures (../assets/midjourney, full size, flat background) into the game's: assets/art/*.webp.
Run from carambolage/: python tools/brand/midjourney.py (needs Pillow and numpy). Sizes in world units are KINDS' in src/main.ts."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = Path('../assets/midjourney'), Path('assets/art')
PX, PAD = 4, 6  # pixels a world unit; room round the body, SPRITE_PAD in main.ts
VEHICLES = {'car': (42, 21), 'taxi': (43, 21), 'bus': (112, 30), 'tanker': (96, 28), 'fire': (104, 30),
            'sport': (46, 23), 'van': (54, 26), 'tractor': (50, 30), 'trailer': (112, 30), 'police': (44, 21), 'ambulance': (56, 25), 'truck': (92, 30), 'moto': (30, 12), 'farmtractor': (56, 40), 'convoy': (133, 40)}
FILES = {'farmtractor': 'farm-tractor', 'eiffel': 'effeil'}  # the pictures named otherwise
PAINT = {'car': 0, 'sport': 0, 'van': 0, 'tractor': 0.5, 'truck': 0.7, 'farmtractor': 0}  # white vehicles the game tints: from what share of the length on (the cab alone)
UK = ['car', 'taxi', 'bus', 'police', 'ambulance', 'truck']  # the United Kingdom's own, uk-*.png, the same sizes
ITEMS = ['tank', 'ac', 'solar', 'garden', 'skylight', 'chimney']  # the sheets, left to right, top to bottom
GEAR, WINDOWS = ['bullbar', 'armor', 'dynamite', 'rocket'], ['shutters', 'balcony', 'wide', 'flowers']

PROPS = ['points', 'boost', 'mult', 'rocket', 'hay', 'cart', 'barrier', 'ramp']

CRANE = ['cab', 'weights', 'hook', 'base']

DAMAGE = ['hole', None, 'rubble', 'crack']  # None: the broken corner, not used (its outer edges are cut straight)

UPGRADES, GADGETS = ['engine', 'bullbar', 'armor', 'clock', 'shield', 'magnet'], ['dynamite', 'rocket', 'trex', 'farmers']
SHOPS = ['boulangerie', 'boucherie', 'bijouterie', 'banque', 'labo', None]  # None: the fuel pump, for the United States' station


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
    im = cut_out(FILES.get(name, name) + '.png')
    solid = np.asarray(im)[..., 3] > 128
    cols = np.where(solid.sum(0) > solid.shape[0] * 0.1)[0]
    x0, x1 = cols[0], cols[-1] + 1
    # the body's sides without the mirrors: the middle value of each column's first and last pixel
    mid = [np.where(solid[:, x])[0] for x in range(x0 + (x1 - x0) // 10, x1 - (x1 - x0) // 10)]
    y0, y1 = np.median([m[0] for m in mid]), np.median([m[-1] + 1 for m in mid])
    if name == 'farmtractor':  # its wheels stand well out of its body: they make its width
        rows = np.where(solid.any(1))[0]; y0, y1 = rows[0], rows[-1] + 1
    kx, ky = (x1 - x0) / length, (y1 - y0) / width
    if name == 'moto':  # as drawn: its handlebars and mirrors stand out of its box
        ky = kx; y0, y1 = (y0 + y1 - width * ky) / 2, (y0 + y1 + width * ky) / 2
    print(f'{name}: body {x1 - x0} x {y1 - y0:.0f}, stretched x{kx / ky:.2f} across')
    box = (x0 - PAD * kx, y0 - PAD * ky, x1 + PAD * kx, y1 + PAD * ky)
    big = Image.new('RGBA', (im.width * 2, im.height * 2)); big.paste(im, (im.width // 2, im.height // 2))
    box = tuple(v + (im.width // 2 if i % 2 == 0 else im.height // 2) for i, v in enumerate(box))
    out = big.crop(tuple(round(v) for v in box)).resize(((length + 2 * PAD) * PX, (width + 2 * PAD) * PX), Image.LANCZOS)
    save(out, name)
    return out



def uk_trailer(trailer):
    """The trailer's picture with the Union Jack over its roof, under its own ribs and light: until a uk-trailer.png comes."""
    w, h = trailer.size; k = 4; x0, y0, x1, y1 = [v * k for v in (PAD * PX + 8, PAD * PX + 6, w - PAD * PX - 8, h - PAD * PX - 6)]
    flag = Image.new('RGB', (w * k, h * k), (31, 58, 138)); d = ImageDraw.Draw(flag); u = (y1 - y0) / 30; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for color, wide, cross in (((248, 249, 250), 6, 10), ((214, 34, 42), 2, 6)):
        for a, b in (((x0, y0), (x1, y1)), ((x0, y1), (x1, y0))): d.line([a, b], fill=color, width=round(wide * u))
        if color[0] > 240:
            d.rectangle((x0, cy - cross / 2 * u, x1, cy + cross / 2 * u), fill=color); d.rectangle((cx - cross / 2 * u, y0, cx + cross / 2 * u, y1), fill=color)
    for box in ((x0, cy - 3 * u, x1, cy + 3 * u), (cx - 3 * u, y0, cx + 3 * u, y1)): d.rectangle(box, fill=(214, 34, 42))
    flag = np.asarray(flag.resize((w, h), Image.LANCZOS)).astype(float); p = np.asarray(trailer).astype(float)
    grey = p[..., :3].max(-1); light = np.clip(grey / 215, 0.35, 1.12)[..., None]; mask = np.zeros((h, w, 1)); mask[y0 // k:y1 // k, x0 // k:x1 // k] = 1
    p[..., :3] = np.clip(p[..., :3] * (1 - mask) + flag * light * mask, 0, 255)
    return Image.fromarray(p.astype('uint8'), 'RGBA')


def paint_of(car, start):
    """The car's white paint alone (the grey pixels: not the glass, not the lamps), for the game to tint."""
    p = np.asarray(car).astype(float); hi, lo = p[..., :3].max(-1), p[..., :3].min(-1)
    sat = (hi - lo) / np.maximum(hi, 1)
    p[..., 3] *= np.clip((0.3 - sat) / 0.12, 0, 1) * np.clip((hi - 90) / 60, 0, 1)  # nor the tyres
    p[:, :int(p.shape[1] * start), 3] = 0
    return Image.fromarray(p.astype('uint8'), 'RGBA')


def whole(name, size, turn=False):
    im = cut_out(FILES.get(name, name) + '.png'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    if name == 'eiffel':  # the pink left in the gaps of its lattice: iron has no more blue than green, its windows do
        p = np.asarray(im).copy(); iron = p[..., 2] <= p[..., 0]; p[..., 2] = np.where(iron, np.minimum(p[..., 2], p[..., 1]), p[..., 2]); im = Image.fromarray(p, 'RGBA')
    if turn: im = im.transpose(Image.Transpose.ROTATE_90)
    im.thumbnail((size, size), Image.LANCZOS); save(im, name)


def runs(filled, gap):
    """The stretches of filled lines, those less than gap apart taken as one."""
    out = []
    for i in np.where(filled)[0]:
        if out and i - out[-1][1] < gap: out[-1][1] = i + 1
        else: out.append([i, i + 1])
    return [r for r in out if r[1] - r[0] > 30]


def split(sheet_name, names, prefix, size):
    """A sheet's objects, each to its own picture, wherever they stand on it."""
    sheet = cut_out(sheet_name); solid = np.asarray(sheet)[..., 3] > 40; found = []
    for top, bottom in runs(solid.any(1), 12):
        found += [(left, top, right, bottom) for left, right in runs(solid[top:bottom].any(0), 12)]
    assert len(found) == len(names), f'{sheet_name}: {len(found)} objects for {len(names)} names'
    for name, box in zip(names, found):
        if not name: continue
        one = sheet.crop(box); one = one.crop(one.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
        one.thumbnail((size, size), Image.LANCZOS); save(one, prefix + name)
        if prefix == 'window-':  # at night: the blue glass turned to lamplight
            p = np.asarray(one).astype(float); lit = np.clip((p[..., 2] - p[..., 0] - 30) / 40, 0, 1) * (p[..., 0] < 75)
            if name == 'shutters': w = lit.shape[1]; lit[:, :int(w * 0.27)] = 0; lit[:, int(w * 0.73):] = 0  # the shutters are blue too
            glow = np.array([255, 206, 96]) * (0.8 + 0.2 * np.clip(p[..., 2:3] / 160, 0, 1))
            p[..., :3] = p[..., :3] * (1 - lit[..., None]) + glow * lit[..., None]
            save(Image.fromarray(np.clip(p, 0, 255).astype('uint8'), 'RGBA'), f'window-{name}-lit')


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
    # the pavement, brought to the game's beige so that it meets what is drawn round it
    p = np.asarray(Image.open(SRC / 'pavement.png').convert('RGB').resize((256, 256), Image.LANCZOS)).astype(float)
    save(Image.fromarray(np.clip(p * np.array([0xe9, 0xd8, 0xa6]) / p.mean((0, 1)), 0, 255).astype('uint8')), 'pavement')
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
for k, start in PAINT.items(): save(paint_of(cut[k], start), k + '-paint')
cut |= {'uk-' + k: vehicle('uk-' + k, *VEHICLES[k]) for k in UK}
for k, start in {'uk-car': 0, 'uk-truck': 0.74}.items(): save(paint_of(cut[k], start), k + '-paint')
save(uk_trailer(cut['trailer']), 'uk-trailer')
whole('eiffel', 960); whole('arc-roof', 400); whole('arc-front', 400); whole('arc-ruin', 480); whole('ruin', 640); whole('ruin-2', 640); split('roof-damage.png', DAMAGE, 'damage-', 200); whole('crane-lattice', 420, turn=True); split('crane-parts.png', CRANE, 'crane-', 120)
whole('trex', 720); whole('trex-foot', 128)
split('props.png', PROPS, 'prop-', 160); split('flames.png', '1234', 'flame-', 110); split('smoke.png', '1234', 'smoke-', 110); whole('island', 640)
split('upgrade-icons.png', UPGRADES, 'icon-', 128); split('gadget-icons.png', GADGETS, 'icon-', 128); split('shop-icons.png', SHOPS, 'icon-', 128)
split('gear.png', GEAR, 'gear-', 110); split('windows.png', WINDOWS, 'window-', 96)
items(); textures()
