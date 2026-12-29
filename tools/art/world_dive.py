# Pearl dive: marbles are threaded on five diving ropes hanging from a dhow.
# Swiping a column pulls its rope; the match row is an oar lashed across them.
N, M = 520, 1120
yy, xx = np.mgrid[0:1:M * 1j, 0:1:N * 1j]
water = shades(yy, [(0, (.30, .74, .62)), (.13, (.045, .36, .34)), (.35, (.006, .13, .15)), (.65, (.001, .042, .056)), (1, (.001, .022, .032))])
ang = np.arctan2(xx - .22, yy + .28)                       # sun shafts fan out from the upper left
shaft = np.interp(ang, np.linspace(-1.2, 1.2, 200), np.convolve(np.random.default_rng(8).random(200) ** 3, np.ones(4) / 4, 'same'))
water = water + (shaft * np.clip(1.05 - yy * 1.15, 0, 1) ** 1.6)[..., None] * np.array([.42, .62, .46]) * .75
sheet(-190, -230, W + 380, H + 460, -560, textured('water', picture('water', water), glow=1.0, colour=False, rough=1, Specular_IOR_Level=0.0))
w_ = bpy.data.materials['water'].node_tree.nodes['Principled BSDF']; w_.inputs['Base Color'].default_value = (0, 0, 0, 1)   # lit only by its own picture

wood = grainy(material('hull', rough=.55), (.045, .016, .006), (.25, .10, .035), 2.2, (.25, 2.2, 1), .5)
hemp = grainy(material('rope', rough=.9), (.30, .19, .08), (.66, .48, .24), 9, (1, 1, 1), .5)
dark = material('far', (.004, .05, .06), 1, glow=(.004, .06, .07), strength=.9)
sandy = grainy(material('sand', rough=1), (.03, .10, .10), (.13, .24, .19), 2.5, (1, 1, 1), .6)


def fish(x, y, s, z=-330, flip=1):
    body = [P(x + flip * s * t, y - s * .30 * math.sin(math.pi * t) ** .8, z) for t in np.linspace(0, 1, 14)]
    body += [P(x + flip * s * t, y + s * .26 * math.sin(math.pi * t) ** .8, z) for t in np.linspace(1, 0, 14)]
    mesh('f', body, [tuple(range(len(body)))], dark, False)
    mesh('f', [P(x + flip * s * .06, y, z), P(x - flip * s * .28, y - s * .24, z), P(x - flip * s * .18, y, z), P(x - flip * s * .28, y + s * .24, z)], [(0, 1, 2, 3)], dark, False)


def bubbles(n, x0, y0, spread, rise):
    for _ in range(n):
        t = rng.random(); sphere(x0 + rng.normal(0, spread) * (.4 + t), y0 - rise * t, rng.uniform(10, 60), rng.uniform(1.6, 5.5), GLASS, 24)


def hull(top, belly, z=-30, sag=1.0):
    """The side of the boat: overlapping planks that curve up at both ends."""
    for k in range(5):
        v, f = [], []; n = 40
        for i in range(n + 1):
            t = i / n * 2 - 1; x = W / 2 + t * 260; drop = (belly - top) * (1 - .55 * sag * t * t)
            y0, y1 = top + drop * k / 5, top + drop * (k + 1.12) / 5
            zz = z + 46 * math.cos(t * 1.1) * math.cos(k * .28)
            v += [P(x, y0, zz + 5), P(x, y1, zz - 6 + (4 - k) * 1.0), P(x, y1 + 1, zz - 16)]
        for i in range(n):
            for j in range(2): f.append((i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3))
        mesh('plank', v, f, wood)


for i, (x, y, s, fl) in enumerate([(296, 408, 54, -1), (262, 440, 34, -1), (150, 400, 30, -1)]): fish(x, y, s, flip=fl)

# seabed: soft dunes, oysters and weed
seg = 60; v, f = [], []
for j in range(12):
    for i in range(seg + 1):
        x = -120 + i / seg * (W + 240); lift = 13 * math.sin(x * .017 + j * .6) + 7 * math.sin(x * .05 + j)
        v.append(P(x, (H - 34 if screen == 'game' else H - 92) + lift + j * 9 - 6 * (j == 0), -260 + j * 34))
for j in range(11):
    for i in range(seg): a = j * (seg + 1) + i; f.append((a, a + seg + 1, a + seg + 2, a + 1))
mesh('bed', v, f, sandy)
weed = material('weed', (.01, .16, .10), .7)
for x0 in (-6, 8, 372, 388, 398):
    hgt = rng.uniform(110, 230)
    tube([P(x0 + 13 * math.sin(t * 5 + x0) * t, H + 10 - hgt * t, -110) for t in np.linspace(0, 1, 26)], 4.2, weed)
shell = material('shell', (.55, .50, .42), .35, Coat_Weight=.6)

if screen == 'game':
    hull(-40, 122)
    text('2,480', 142, 72, 48, 50, 'Rakkas-Regular.ttf', material('white', (1, .93, .76), .5, glow=(1, .9, .7), strength=.45))
    text('0:42', 262, 72, 48, 50, 'Rakkas-Regular.ttf', bpy.data.materials['white'])
    for c in range(COLS):
        x = BX + CELL * (c + .5)
        rope([P(x, 121, 22), P(x, 134, 10), P(x, BY + CELL * ROWS + 8, 0), P(x + 3, H + 30, -30)], 4.6, hemp)
        ring(x, 122, 20, 9, 3.2, material('iron', (.20, .13, .07), .4, 1.0))
    y = BY + CELL * (MAIN + .5)
    oar = grainy(material('oar', rough=.45), (.20, .085, .025), (.56, .30, .11), 2, (.2, 3, 1), .35)
    block(-40, y - 34, W + 80, 68, -48, 20, oar, 9)
    for x in (7, 383):
        for k in range(5): rope([P(x - 9 + k * 4.4, y - 40, -30), P(x - 9 + k * 4.4, y - 20, -22), P(x - 9 + k * 4.4, y + 20, -22), P(x - 9 + k * 4.4, y + 40, -30)], 2.4, hemp)
    for k, x, y, r, c in cells: marble(k, x, y, turn=(r * 7 + c * 3) % 5 * .16 - .3)
    bubbles(16, 40, 250, 12, 170); bubbles(10, 350, 760, 9, 160)
else:
    hull(-70, 96)
    letters = material('white', (1, .93, .76), .5, glow=(1, .9, .7), strength=.6)
    text('Marble', 195, 236, 20, 92, 'Rakkas-Regular.ttf', letters, 6); text('Mayhem', 195, 314, 20, 92, 'Rakkas-Regular.ttf', letters, 6)
    for x, y1, k, r in ((36, 420, 'r', 33), (354, 440, 'a', 33)):
        rope([P(x, 40, -10), P(x, H, -30)], 5, hemp); marble(k, x, y1, 0, r)
        marble('p' if k == 'r' else 't', x, y1 - 70, 0, r)
    plank_mat = grainy(material('sign', rough=.5), (.14, .055, .018), (.44, .22, .08), 2, (.2, 3, 1), .4)
    for y, k in ((490, 'b'), (610, 'g')):
        for x in (70, 320): rope([P(x, 330 if y < 500 else 560, -6), P(x, y + 14, 2)], 4, hemp)
        block(24, y, 342, 98, 0, 20, plank_mat, 7); marble(k, 76, y + 49, 24, 33)
    bubbles(22, 318, 470, 16, 260); bubbles(12, 60, 800, 10, 90)
    for x, y, r in ((150, 800, 20), (196, 812, 26), (246, 802, 18)):
        o = sphere(x, y, -20, r, shell); o.scale = (1.25, .5, .8)

sky((.10, .36, .36), .30)
lamp('AREA', (-5, 11, 9), 1250, (.80, 1, .90), 3.2, (0, 0, 0))
lamp('AREA', (6, -8, 6), 130, (.15, .65, .70), 6)
lamp('AREA', (1, 9, 5), 330, (1, .90, .70), 2.5, (0, 5, 0))
