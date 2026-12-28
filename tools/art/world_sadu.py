# Sadu night: glass on a handwoven carpet by lantern light. Bold red, black and white
# weaving, with coloured light spilling through each marble on to the wool.
Q = 3                                                       # screen pixels per stitch
nx, ny = 150, 300                                           # carpet in stitches, wider than the screen
OX, OY = (W - nx * Q) / 2, (H - ny * Q) / 2
RED, BLACK, WHITE, ORANGE = (.50, .014, .012), (.024, .018, .018), (.80, .70, .54), (.80, .20, .015)
col = np.zeros((ny, nx, 3)); col[:] = BLACK
yy, xx = np.mgrid[0:ny, 0:nx]
stitch = lambda py: int(round((py - OY) / Q))


def band(y0, y1, pattern, p=12):
    a, b = max(stitch(y0), 0), min(stitch(y1), ny); h = b - a
    if h < 1: return
    y, x = yy[a:b] - a, xx[a:b]; t = np.abs((x % p) - p / 2) / (p / 2); v = y / h
    c = np.zeros((h, nx, 3)); c[:] = RED
    if pattern == 'teeth': c[t > v] = WHITE; c[(t > v) & (t > v + .45)] = BLACK
    if pattern == 'flip': c[t > 1 - v] = WHITE; c[(t > 1 - v) & (t > 1.45 - v)] = BLACK
    if pattern == 'diamond':
        d = t + np.abs(v - .5) * 2; c[d < 1.0] = BLACK; c[d < .72] = WHITE; c[d < .42] = RED; c[d < .18] = ORANGE
    if pattern == 'line': c[:] = WHITE
    if pattern == 'orange': c[:] = ORANGE
    if pattern == 'pips': c[:] = BLACK; c[(x % 4 < 2)] = WHITE
    if pattern == 'red': pass
    if pattern == 'black': c[:] = BLACK
    col[a:b] = c


def border(y, up=True):
    rows = [(3, 'line'), (9, 'red'), (18, 'teeth'), (3, 'orange'), (30, 'diamond'), (3, 'orange'), (18, 'flip'), (9, 'red'), (6, 'pips'), (3, 'line')]
    for h, k in rows: band(y, y + h, k, 14 if k == 'diamond' else 10); y += h
    return y


if screen == 'game':
    band(OY, 24, 'red'); band(6, 24, 'teeth', 10); band(24, 27, 'orange'); band(27, 108, 'black'); band(108, 111, 'orange'); band(111, 126, 'diamond', 8); band(126, 129, 'orange'); band(129, 135, 'pips')
    y0 = BY + MAIN * CELL
    for c in range(COLS + 1):                              # quiet red warp lines between columns
        i = int(round((BX + CELL * c - OX) / Q)); col[stitch(144):stitch(794), i:i + 1] = (.20, .008, .008)
    band(y0 - 6, y0 - 3, 'line'); band(y0 - 3, y0 + CELL + 3, 'red'); band(y0 + 1, y0 + 16, 'teeth', 8); band(y0 + CELL - 16, y0 + CELL - 1, 'flip', 8); band(y0 + CELL + 3, y0 + CELL + 6, 'line')
    border(800)
else:
    band(OY, 6, 'red'); band(6, 24, 'teeth', 10); y = border(300)
    band(0, 9, 'line'); band(9, 24, 'diamond', 8); band(24, 27, 'orange')
    for y0 in (470, 588): band(y0 - 6, y0 - 3, 'orange'); band(y0 - 3, y0 + 107, 'red'); band(y0 + 107, y0 + 110, 'orange'); band(y0, y0 + 12, 'teeth', 8); band(y0 + 92, y0 + 104, 'flip', 8)
    border(800)
col *= (.80 + .40 * rng.random((ny, nx, 1))) * (.85 + .3 * fbm(ny, nx, 5, 3, 2))[..., None]   # uneven hand-dyed wool

# every stitch becomes a little V of yarn, drawn 6 texels to a stitch
K = 8; big = np.repeat(np.repeat(col, K, 0), K, 1); v, u = np.mgrid[0:ny * K, 0:nx * K]
fu, fv = (u % K) / K, (v % K) / K; side = np.where((v // K + u // K) % 2 == 0, fu, 1 - fu)
yarn = np.sin(math.pi * fu) ** .5 * (.55 + .45 * np.sin(math.pi * ((fv + side * .8) % 1)))
yarn = yarn * (.85 + .15 * rng.random(yarn.shape)); big = big * (.35 + .75 * yarn)[..., None]

# coloured light through the marbles, falling away from the lantern
Y, X = OY + (v + .5) * Q / K, OX + (u + .5) * Q / K; pools = np.zeros_like(big)
loose = [('r', 66, 372, 34), ('a', 150, 420, 34), ('t', 236, 384, 34), ('p', 326, 424, 34), ('b', 76, 522, 33), ('g', 76, 640, 33)]
spots = [(k, x, y, 31) for k, x, y, r, c in cells] if screen == 'game' else loose
for k, x, y, r in spots:
    dx, dy = X - x - r * .66, Y - y - r * .62; s, t = (dx + dy) * .7071, (dx - dy) * .7071
    g = np.exp(-(s / (r * .48)) ** 2 - (t / (r * .34)) ** 2) + 1.6 * np.exp(-((s + r * .1) / (r * .30)) ** 2 - (t / (r * .15)) ** 2)
    pools += g[..., None] * np.array(LIGHT[k])
glow = pools * (.25 + .75 * yarn)[..., None]

wool = textured('wool', picture('wool', big), rough=.95, bump=picture('yarn', np.repeat(yarn[..., None], 3, 2)))
n, l = wool.node_tree.nodes, wool.node_tree.links
t = n.new('ShaderNodeTexImage'); t.image = picture('pools', glow); c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['UV'], t.inputs[0])
l.new(t.outputs[0], n['Principled BSDF'].inputs['Emission Color']); n['Principled BSDF'].inputs['Emission Strength'].default_value = .30
sheet(OX, OY, nx * Q, ny * Q, -30, wool)

gold = material('gold', (.95, .62, .22), .22, 1.0); cream = material('cream', (1, .90, .70), .5, glow=(1, .85, .6), strength=.5)
if screen == 'game':
    text('2,480', 142, 84, -14, 52, 'Rakkas-Regular.ttf', cream, 1); text('0:42', 264, 84, -14, 52, 'Rakkas-Regular.ttf', cream, 1)
    for k, x, y, r, c in cells: marble(k, x, y, turn=(r * 7 + c * 3) % 5 * .16 - .3)
else:
    text('Marble', 195, 148, 4, 108, 'Rakkas-Regular.ttf', cream, 3); text('Mayhem', 195, 236, 4, 108, 'Rakkas-Regular.ttf', cream, 3)
    for k, x, y, r in loose: marble(k, x, y, 2, r)

# pierced lantern: warm light broken into small stars
sky((.10, .12, .22), .22)
key = lamp('SPOT', (-7, 7.5, 9), 6800, (1, .66, .34), .06); key.data.spot_size = 2.0; key.data.spot_blend = .8
lamp('AREA', (-5, 7, 8), 330, (1, .72, .45), 2.0)
lamp('AREA', (3, -8, 9), 420, (1, .74, .50), 6)
