# The marble works: a clockwork cabinet at night. Columns are glass tubes, the match
# row is a brass carriage, the clock is a real dial and the score is a mechanical counter.
brass = material('brass', (.86, .54, .19), .24, 1.0); old = material('old', (.42, .22, .08), .38, 1.0)
copper = material('copper', (.80, .30, .14), .28, 1.0); steel = material('steel', (.45, .43, .40), .3, 1.0)
back = grainy(material('back', rough=.42, Coat_Weight=.35), (.010, .022, .018), (.030, .062, .048), 2, (2.5, .25, 1), .2)
ivory = material('ivory', (.86, .76, .56), .5, glow=(1, .75, .42), strength=.35); ink = material('ink', (.02, .012, .008), .6)
hot = material('bulb', (1, .7, .35), .5, glow=(1, .50, .16), strength=9)
clear = material('tube', (1, 1, 1), 0, IOR=1.04, Transmission_Weight=1.0)
sheet(-160, -160, W + 320, H + 320, -120, back)


def gear(x, y, z, r, teeth, mat, thick=9, spokes=5, turn=0.0):
    out_, n = [], teeth * 8
    for i in range(n):
        ph = (i % 8) / 8; k = 1.0 if ph < .40 else .90 if ph < .5 or ph > .9 else .82
        a = i / n * math.tau + turn; out_.append((r * k * math.cos(a), r * k * math.sin(a)))
    c = bpy.data.curves.new('g', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    def loop(pts):
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, pts): p.co = (q[0] * S, q[1] * S, 0, 1)
    loop(out_); loop([(r * .14 * math.cos(a), r * .14 * math.sin(a)) for a in np.linspace(0, math.tau, 24, False)])
    for i in range(spokes):
        a0, a1 = (i + .14) / spokes * math.tau + turn, (i + .86) / spokes * math.tau + turn
        loop([(r * .68 * math.cos(a), r * .68 * math.sin(a)) for a in np.linspace(a0, a1, 14)] + [(r * .28 * math.cos(a), r * .28 * math.sin(a)) for a in np.linspace(a1 - .12, a0 + .12, 8)])
    c.extrude = thick / 2 * S; c.bevel_depth = 1.1 * S; c.materials.append(mat)
    o = link(bpy.data.objects.new('g', c)); o.location = P(x, y, z)
    sphere(x, y, z + thick / 2, r * .13, brass, 24)


def screw(x, y, z, r=4):
    o = sphere(x, y, z, r, brass, 20); o.scale.z = .5
    s = block(x - r * .8, y - .6, r * 1.6, 1.2, z + r * .5, 1, ink, .1); s.rotation_euler.z = rng.uniform(0, 3)


def dial(x, y, r, frac, z=20):
    bpy.ops.mesh.primitive_cylinder_add(radius=r * S, depth=6 * S, location=P(x, y, z), vertices=72); bpy.context.object.data.materials.append(ivory)
    ring(x, y, z + 4, r, 4.4, brass)
    for i in range(60):
        a = math.pi / 2 - i / 60 * math.tau; L = 7 if i % 5 == 0 else 3
        tube([P(x + (r - 7) * math.cos(a), y - (r - 7) * math.sin(a), z + 4), P(x + (r - 7 - L) * math.cos(a), y - (r - 7 - L) * math.sin(a), z + 4)], .9 if i % 5 == 0 else .45, ink)
    a = math.pi / 2 - frac * math.tau; red = material('red', (.7, .03, .01), .4)
    tube([P(x - 9 * math.cos(a), y + 9 * math.sin(a), z + 8), P(x + (r - 12) * math.cos(a), y - (r - 12) * math.sin(a), z + 8)], 1.7, red); sphere(x, y, z + 8, 4.5, brass, 24)


def counter(body, x, y, size, z=20):
    n = len(body); w = size * .78
    block(x - n * w / 2 - 8, y - size * .72, n * w + 16, size * 1.44, z - 8, 14, brass, 5)
    for i, ch in enumerate(body):
        cx = x + (i - (n - 1) / 2) * w
        bpy.ops.mesh.primitive_cylinder_add(radius=size * .75 * S, depth=(w - 3) * S, location=P(cx, y, z - size * .45), rotation=(0, math.pi / 2, 0), vertices=64)
        bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(ink)
        text(ch, cx, y + size * .34, z + size * .31, size, 'BarlowSemiCondensed-Bold.ttf', ivory, .4)


def bulb(x, y, z=-40):
    sphere(x, y, z, 7, hot, 24); lamp('POINT', P(x, y, z + 26), 26, (1, .56, .24), .15)


if screen == 'game':
    gear(28, 118, -70, 74, 22, old); gear(368, 100, -78, 92, 26, old, turn=.1); gear(196, 128, -84, 58, 18, copper); gear(20, 806, -76, 88, 24, old); gear(214, 822, -70, 70, 20, copper, turn=.1); gear(372, 800, -76, 80, 22, old)
    counter('02480', 128, 62, 34); dial(270, 62, 45, 42 / 60)
    text('42', 270, 88, 26, 24, 'BarlowSemiCondensed-Bold.ttf', ink, .4)
    for x in (30, 356):                                               # back and pause buttons
        bpy.ops.mesh.primitive_cylinder_add(radius=20 * S, depth=14 * S, location=P(x, 62, 10), vertices=64)
        bpy.context.object.data.materials.append(brass); ring(x, 62, 16, 20, 3, old)
    for y in (134, 806):                                              # manifolds that hold the tubes
        block(6, y - 9, 378, 18, 0, 46, brass, 6)
        for x in (16, 374): screw(x, y, 24)
    for c in range(COLS):
        x = BX + CELL * (c + .5)
        bpy.ops.mesh.primitive_cylinder_add(radius=34.6 * S, depth=(ROWS * CELL + 14) * S, location=P(x, BY + ROWS * CELL / 2, 0), rotation=(math.pi / 2, 0, 0), vertices=96, end_fill_type='NOTHING')
        bpy.ops.object.shade_smooth(); o = bpy.context.object; o.data.materials.append(clear)
        m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = 1.3 * S
        for y in (146, 794): ring(x, y, 0, 34, 3.2, copper, False)
        bulb(x + 35.5 if c < 4 else x - 35.5, 300, -70); bulb(x + 35.5 if c < 4 else x - 35.5, 640, -70)
    y0 = BY + MAIN * CELL
    for y in (y0 - 1, y0 + CELL + 1):
        block(-10, y - 5, W + 20, 10, 30, 22, brass, 4)
        for c in range(COLS + 1): screw(min(max(BX + CELL * c, 9), 381), y, 42, 3)
    block(-20, y0, W + 40, CELL, -58, 8, brass, 2)
    for x in (-8, 398): gear(x, y0 + CELL / 2, 20, 26, 14, copper, 10, 4)
    for k, x, y, r, c in cells: marble(k, x, y, turn=(r * 7 + c * 3) % 5 * .16 - .3)
else:
    gear(330, 60, -60, 130, 32, old); gear(74, 30, -74, 96, 26, copper, turn=.08); gear(20, 420, -70, 104, 28, old); gear(372, 400, -76, 92, 24, copper); gear(196, 790, -70, 120, 30, old, turn=.1)
    enamel = material('enamel', (.30, .022, .012), .22, Coat_Weight=1.0)
    block(24, 112, 342, 188, 0, 18, brass, 14); block(33, 121, 324, 170, 6, 18, enamel, 10)
    text('Marble', 195, 200, 18, 78, 'YoungSerif-Regular.ttf', ivory, 4); text('Mayhem', 195, 270, 18, 78, 'YoungSerif-Regular.ttf', ivory, 4)
    for i in range(9): bulb(48 + i * 36.75, 106, 16)
    # glass pipe feeding marbles across the page
    path = [(-30, 352), (90, 366), (200, 396), (300, 410), (430, 400)]
    for i, k in enumerate('raptr'): x = 44 + i * 76; marble(k, x, 366 + 34 * math.sin((x - 44) / 304 * 1.6), 0, 31)
    for y, k in ((470, 'b'), (590, 'g')):
        block(24, y, 342, 104, 0, 18, brass, 14); block(31, y + 7, 328, 90, 6, 16, material('plate', (.018, .05, .040), .25, Coat_Weight=1), 9)
        ring(80, y + 52, 16, 36, 4, brass); marble(k, 80, y + 52, 22, 33)
        for x, yy_ in ((40, y + 16), (350, y + 16), (40, y + 88), (350, y + 88)): screw(x, yy_, 16, 3.2)
    curve = lambda x, up: P(x, 366 + 34 * math.sin((x - 44) / 304 * 1.6) + up, 0)
    for up, z in ((-37, 0), (37, 0)): tube([curve(x, up) + Vector((0, 0, z * S)) for x in range(-20, 420, 10)], 4.2, brass)
    v, f = [], []                                         # copper channel behind the marbles
    for i, x in enumerate(range(-20, 420, 10)):
        v += [curve(x, 36 * math.cos(a)) + Vector((0, 0, -36 * S * math.sin(a))) for a in np.linspace(0, math.pi, 12)]
    for i in range(43): f += [(i * 12 + j, i * 12 + j + 1, i * 12 + j + 13, i * 12 + j + 12) for j in range(11)]
    mesh('channel', v, f, copper)
    glint = lamp('POINT', P(195, 420, 150), 30, (1, .6, .3), .1); glint.visible_camera = False

sky((.10, .13, .16), .35)
lamp('AREA', (-6, 8, 9), 900, (1, .70, .42), 2.4)
lamp('AREA', (7, 2, 7), 170, (.45, .62, .80), 5)
