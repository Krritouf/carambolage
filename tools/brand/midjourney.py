"""Cuts the Midjourney pictures (../assets/midjourney, full size, flat background) into the game's: assets/art/*.webp.
Run from carambolage/: python tools/brand/midjourney.py (needs Pillow and numpy). Sizes in world units are KINDS' in src/main.ts."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = Path('../assets/midjourney'), Path('assets/art')
PX, PAD = 4, 6  # pixels a world unit; room round the body, SPRITE_PAD in main.ts
VEHICLES = {'car': (42, 21), 'taxi': (43, 21), 'bus': (112, 30), 'tanker': (96, 28), 'fire': (104, 30),
            'sport': (46, 23), 'van': (54, 26), 'tractor': (50, 30), 'trailer': (112, 30), 'police': (44, 21), 'ambulance': (56, 25), 'truck': (92, 30), 'moto': (30, 12), 'farmtractor': (56, 40), 'convoy': (133, 40)}
SIZES = VEHICLES | {'monster': (60, 40), 'cabin': (44, 30)}  # and the ones a single country has
FILES = {'farmtractor': 'farm-tractor', 'eiffel': 'effeil', 'mecha-body': 'meca-body', 'br-hatch': 'br-batch', 'br-van': 'br-minibus'}  # the pictures named otherwise
PAINT = {'car': 0, 'sport': 0, 'van': 0, 'tractor': 0.5, 'truck': 0.7, 'farmtractor': 0}  # white vehicles the game tints: from what share of the length on (the cab alone)
UK = ['car', 'taxi', 'bus', 'police', 'ambulance', 'truck', 'trailer']  # the United Kingdom's own, uk-*.png, the same sizes
JP = ['car', 'kei', 'taxi', 'police', 'ambulance', 'bus', 'truck', 'moto']  # Japan's own, jp-*.png; the kei truck is one of its cars
US = {'pickup': 'car', 'suv': 'car', 'muscle': 'sport', 'taxi': 'taxi', 'police': 'police', 'ambulance': 'ambulance', 'bus': 'bus', 'truck': 'truck', 'icecream': 'truck', 'monster': 'monster'}  # the United States' own, us-*.png, and whose size each has
BR = {'minibus': 'car', 'van': 'van', 'hatch': 'car', 'taxi': 'taxi', 'police': 'police', 'moto': 'moto', 'bus': 'bus', 'truck': 'truck', 'cabin': 'cabin'}  # Brazil's own, br-*.png; the player's van is its minibus
ITEMS = ['tank', 'ac', 'solar', 'garden', 'skylight', 'chimney']  # the sheets, left to right, top to bottom
GEAR, WINDOWS = ['bullbar', 'armor', 'dynamite', 'rocket'], ['shutters', 'balcony', 'wide', 'flowers']

PROPS = ['points', 'boost', 'mult', 'rocket', 'hay', 'cart', 'barrier', 'ramp']

CRANE = ['cab', 'weights', 'hook', 'base']

DAMAGE = ['hole', None, 'rubble', 'crack']  # None: the broken corner, not used (its outer edges are cut straight)

UPGRADES, GADGETS = ['engine', 'bullbar', 'armor', 'clock', 'shield', 'magnet'], ['dynamite', 'rocket', 'trex', 'farmers']
SHOPS = ['boulangerie', 'boucherie', 'bijouterie', 'banque', 'labo', 'station']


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
    if name.endswith('moto'):  # as drawn: its handlebars and mirrors stand out of its box
        ky = kx; y0, y1 = (y0 + y1 - width * ky) / 2, (y0 + y1 + width * ky) / 2
    print(f'{name}: body {x1 - x0} x {y1 - y0:.0f}, stretched x{kx / ky:.2f} across')
    box = (x0 - PAD * kx, y0 - PAD * ky, x1 + PAD * kx, y1 + PAD * ky)
    big = Image.new('RGBA', (im.width * 2, im.height * 2)); big.paste(im, (im.width // 2, im.height // 2))
    box = tuple(v + (im.width // 2 if i % 2 == 0 else im.height // 2) for i, v in enumerate(box))
    out = big.crop(tuple(round(v) for v in box)).resize(((length + 2 * PAD) * PX, (width + 2 * PAD) * PX), Image.LANCZOS)
    save(out, name)
    return out



def paint_of(car, start):
    """The car's white paint alone (the grey pixels: not the glass, not the lamps), for the game to tint."""
    p = np.asarray(car).astype(float); hi, lo = p[..., :3].max(-1), p[..., :3].min(-1)
    sat = (hi - lo) / np.maximum(hi, 1)
    p[..., 3] *= np.clip((0.3 - sat) / 0.12, 0, 1) * np.clip((hi - 90) / 60, 0, 1)  # nor the tyres
    p[:, :int(p.shape[1] * start), 3] = 0
    return Image.fromarray(p.astype('uint8'), 'RGBA')


def whole(name, size, turn=False, solid=40):  # solid: how opaque an edge must be; 128 where faint specks of the background are left
    im = cut_out(FILES.get(name, name) + '.png'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > solid else 0).getbbox())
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
        if 'window-' in prefix:  # at night: the blue glass turned to lamplight
            p = np.asarray(one).astype(float); lit = np.clip((p[..., 2] - p[..., 0] - 30) / 40, 0, 1) * (p[..., 0] < 75)
            if name == 'shutters': w = lit.shape[1]; lit[:, :int(w * 0.27)] = 0; lit[:, int(w * 0.73):] = 0  # the shutters are blue too
            if name in ('bay', 'awning'): lit[:int(len(lit) * (0.26 if name == 'bay' else 0.46))] = 0  # their blue roofs
            glow = np.array([255, 206, 96]) * (0.8 + 0.2 * np.clip(p[..., 2:3] / 160, 0, 1))
            p[..., :3] = p[..., :3] * (1 - lit[..., None]) + glow * lit[..., None]
            save(Image.fromarray(np.clip(p, 0, 255).astype('uint8'), 'RGBA'), f'{prefix}{name}-lit')


def floats(sheet_name, names, prefix, length=84, width=34):
    """A two by two sheet of parade floats, each at the vehicles' size and margin: what stands out above its platform
    (a star's point, candles) has to fit in the margin, so a tall one is drawn a little narrower."""
    sheet = cut_out(sheet_name); w, h = sheet.width // 2, sheet.height // 2
    for i, name in enumerate(names):
        one = sheet.crop((i % 2 * w, i // 2 * h, (i % 2 + 1) * w, (i // 2 + 1) * h)); solid = np.asarray(one)[..., 3] > 128
        cols, rows = np.where(solid.sum(0) > h * 0.1)[0], np.where(solid.any(1))[0]; x0, x1, y1 = cols[0], cols[-1] + 1, rows[-1] + 1
        top = np.median([np.where(solid[:, x])[0][0] for x in range(x0 + (x1 - x0) // 10, x0 + (x1 - x0) // 5)])  # the platform's edge, behind the figure
        kx, ky = (x1 - x0) / length, max((y1 - top) / width, (y1 - rows[0]) / (width + PAD - 0.5))
        box = [round(v) for v in (x0 - PAD * kx, y1 - (width + PAD) * ky, x1 + PAD * kx, y1 + PAD * ky)]
        save(one.crop(box).resize(((length + 2 * PAD) * PX, (width + 2 * PAD) * PX), Image.LANCZOS), prefix + name)


def train():
    """The wagons of the sheet, without their couplings and shorter, whole ribs, posts or lengths of walkway taken out of their middle
    (as shares of the body's length); and a length of track, upright, that repeats: five sleepers, its end melted into what comes before its start."""
    sheet = cut_out('us-wagons.png'); solid = np.asarray(sheet)[..., 3] > 128
    for (name, left, right, cuts), (top, bottom) in zip((('container', 0.068, 0.934, [(0.342, 0.6585)]), ('hopper', 0.071, 0.928, [(0.19, 0.5087)]),
                                                          ('tank', 0.058, 0.946, [(0.21, 0.305), (0.325, 0.43), (0.565, 0.668)])), runs(solid.any(1), 12), strict=True):
        cols = np.where(solid[top:bottom].any(0))[0]; w = cols[-1] + 1 - cols[0]; body = sheet.crop((cols[0] + round(w * left), top, cols[0] + round(w * right), bottom))
        keep, at = [], 0
        for a, b in cuts + [(1, None)]: keep.append(np.asarray(body)[:, round(at * body.width):round(a * body.width)]); at = b
        out = Image.fromarray(np.concatenate(keep, 1), 'RGBA'); out.thumbnail((400, 400), Image.LANCZOS); save(out, 'us-' + name)
        if name == 'container': save(paint_of(out, 0), 'us-container-paint')
    im = np.asarray(Image.open(SRC / 'us-rails.png').convert('RGB')).astype(float); a, n, f = 249, 1283, 60
    tile = im[:, a:a + n].copy(); k = np.linspace(0, 1, f)[None, :, None]; tile[:, -f:] = tile[:, -f:] * (1 - k) + im[:, a - f:a] * k
    save(Image.fromarray(tile.astype('uint8')).transpose(Image.Transpose.ROTATE_90).resize((270, 390), Image.LANCZOS), 'us-rails')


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
cut |= {'jp-' + k: vehicle('jp-' + k, *VEHICLES['car' if k == 'kei' else k]) for k in JP}
cut |= {'us-' + k: vehicle('us-' + k, *SIZES[like]) for k, like in US.items()}
cut |= {'br-' + k: vehicle('br-' + k, *SIZES[like]) for k, like in BR.items()}
for k, start in {'uk-car': 0, 'uk-truck': 0.74, 'jp-car': 0, 'jp-kei': 0.57, 'jp-truck': 0.74, 'us-pickup': 0, 'us-suv': 0, 'us-muscle': 0, 'us-truck': 0.655, 'br-hatch': 0, 'br-truck': 0.7}.items(): save(paint_of(cut[k], start), k + '-paint')
for k in ('minibus', 'van'):  # the minibus keeps its raised roof white
    p = np.asarray(paint_of(cut['br-' + k], 0)).copy(); l, w = ((v - 2 * PAD * PX) for v in (p.shape[1], p.shape[0])); m = PAD * PX
    roof = Image.new('L', (p.shape[1], p.shape[0])); ImageDraw.Draw(roof).rounded_rectangle((m + l * 0.045, m + w * 0.115, m + l * 0.825, m + w * 0.885), w * 0.2, fill=255)
    p[..., 3][np.asarray(roof) > 0] = 0; save(Image.fromarray(p, 'RGBA'), f'br-{k}-paint')
whole('eiffel', 960); whole('arc-roof', 400); whole('arc-front', 400); whole('arc-ruin', 480); whole('ruin', 640); whole('ruin-2', 640); split('roof-damage.png', DAMAGE, 'damage-', 200); whole('crane-lattice', 420, turn=True); split('crane-parts.png', CRANE, 'crane-', 120)
for name, size in (('bigben', 960), ('nessie', 900), ('nessie-flipper', 128), ('nessie-water', 480), ('pagoda', 960), ('mecha-body', 640), ('liberty', 960), ('twister', 480), ('us-loco', 480), ('br-pylon', 960), ('br-carnaval', 960)): whole(name, size, solid=128)
split('meca-parts.png', ['foot', 'hand', 'arm'], 'mecha-', 220); split('jp-icons.png', ['ramen', 'jouets', None], 'icon-', 128)  # None: the robot's helmet, a lifebelt once small: its whole body instead, looking down
face = Image.open(OUT / 'mecha-body.webp').transpose(Image.Transpose.ROTATE_270); face.thumbnail((128, 128), Image.LANCZOS); save(face, 'icon-mecha')
split('jp-lanterns.png', ['red', 'white'], 'jp-lantern-', 96); split('jp-windows.png', ['slide', 'lattice', 'awning', 'balcony'], 'jp-window-', 96)
split('uk-icons.png', ['pub', 'salon', 'nessie'], 'icon-', 128); split('uk-windows.png', ['sash', 'bay', 'arch', 'flowers'], 'uk-window-', 96)
floats('br-floats.png', ['feathers', 'mask', 'sun', 'pineapple'], 'br-float-'); split('br-carnaval-parts.png', ['feather', 'sun'], 'br-', 320); split('br-icons.png', ['jus', 'tongs', 'carnaval'], 'icon-', 128); split('br-windows.png', ['colonial', 'plants', 'beach', 'stripes'], 'br-window-', 96)
floats('us-floats.png', ['star', 'cake', 'rocket', 'balloon'], 'us-float-'); train(); split('us-icons.png', ['diner', 'donuts', 'twister'], 'icon-', 128); split('us-windows.png', ['escape', 'aircon', 'office', 'stripes'], 'us-window-', 96)
whole('trex', 720); whole('trex-foot', 128)
split('props.png', PROPS, 'prop-', 160); split('flames.png', '1234', 'flame-', 110); split('smoke.png', '1234', 'smoke-', 110); whole('island', 640)
split('upgrade-icons.png', UPGRADES, 'icon-', 128); split('gadget-icons.png', GADGETS, 'icon-', 128); split('shop-icons.png', SHOPS, 'icon-', 128)
split('gear.png', GEAR, 'gear-', 110); split('windows.png', WINDOWS, 'window-', 96)
items(); textures()
