# Sea level at dusk: the match row sits on the surface of the sea. Marbles above hang in
# the air, marbles below are under water, and each column is a rope looped over a pulley.
from mathutils import Matrix
GAME = screen == 'game'
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'   # keeps the glass colours rich
SEA = BY + CELL * (MAIN + .5) if GAME else 436              # waterline, in screen pixels
SUN = (195, SEA - 40, 62) if GAME else (112, SEA - 34, 50)

# ── Painted backdrop: dusk sky above, green water below (one texel per output pixel) ──
hh, ww = H * 2, W * 2
Y, X = np.mgrid[0:hh, 0:ww] / 2.0
up = np.clip((SEA - Y) / SEA, 0, 1); down = np.clip((Y - SEA) / (H - SEA), 0, 1)
sky_ = shades(1 - up, [(0, (.010, .030, .045)), (.35, (.030, .050, .060)), (.58, (.13, .055, .045)), (.78, (.40, .10, .035)), (.93, (.72, .24, .05)), (1, (.85, .36, .09))])
streak = fbm(hh, ww, 3, 5, 21); band_ = np.stack([np.interp(np.linspace(0, 1, ww), np.linspace(0, 1, 5), r) for r in np.random.default_rng(4).random((hh // 8 + 2, 5))])
band_ = np.repeat(band_, 8, 0)[:hh]; k_ = np.ones(26) / 26
band_ = np.apply_along_axis(lambda v: np.convolve(v, k_, 'same'), 0, band_)
cloud = np.clip((band_ * .75 + streak * .45 - .56) * 5, 0, 1) * np.clip(up * 7, 0, 1) * np.clip(1.35 - up, 0, 1)
d = np.hypot(X - SUN[0], Y - SUN[1])
sky_ += np.exp(-(d / 150) ** 2)[..., None] * np.array([.42, .13, .015])
disc = np.clip((SUN[2] - d) * 1.2, 0, 1)[..., None]
sky_ = sky_ * (1 - disc) + disc * np.array([1.1, .62, .20]) * (.85 + .25 * np.clip((SUN[1] - Y) / SUN[2], -1, 1))[..., None]
edge = np.clip(cloud * (1 - cloud) * 4, 0, 1)
sky_ = sky_ * (1 - cloud * .72)[..., None] + (edge * np.clip(1.1 - up * 1.3, 0, 1))[..., None] * np.array([.42, .13, .035]) * .45

# the sea between the horizon and the lens, with a path of sunlight
far = np.clip((Y - (SEA - 24)) / 24, 0, 1); surf = (Y > SEA - 24)[..., None]
chop = np.sin(Y * 1.5 / (1.05 - .55 * far) + 6 * fbm(hh, ww, 14, 3, 9)) * .5 + .5
seaface = shades(far, [(0, (.22, .085, .04)), (1, (.020, .085, .085))]) * (.65 + .6 * chop)[..., None]
glint = (chop > .62) * np.exp(-((X - SUN[0]) / (34 + 60 * far)) ** 2)
seaface += glint[..., None] * np.array([1.0, .46, .12])
sky_ = np.where(surf, seaface, sky_) * .78

deep = shades(down, [(0, (.075, .30, .25)), (.10, (.028, .19, .175)), (.35, (.008, .085, .092)), (.7, (.002, .032, .042)), (1, (.001, .012, .018))])
ang = np.arctan2(X - SUN[0], Y - SEA + 210)
fan = np.interp(ang, np.linspace(-1.3, 1.3, 170), np.convolve(np.random.default_rng(12).random(170) ** 3, np.ones(3) / 3, 'same'))
deep += (fan * np.clip(1 - down * 1.25, 0, 1) ** 1.7)[..., None] * np.array([.34, .30, .13]) * .85
deep += np.exp(-((X - SUN[0]) / 120) ** 2 - ((Y - SEA) / 46) ** 2)[..., None] * np.array([.42, .20, .05])
view = np.where((Y > SEA)[..., None], deep, sky_)
line = np.exp(-((Y - SEA - 1.4 * np.sin(X * .045) - .8 * np.sin(X * .13 + 1)) / 1.5) ** 2)
view = view + line[..., None] * np.array([.85, .62, .36]) * .8
view = np.clip(view, 0, None) ** 1.28 * 1.45                # deeper shadows, warmer light
BACK = -560; f_ = (DIST - BACK * S) / DIST
sheet(W / 2 - W / 2 * f_, H / 2 - H / 2 * f_, W * f_, H * f_, BACK, textured('view', picture('view', view), glow=1.0, colour=False, rough=1, Specular_IOR_Level=0.0))
bpy.data.materials['view'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)

# ── Materials ────────────────────────────────────────────────────────────────
wood = grainy(material('wood', rough=.5), (.05, .018, .007), (.27, .11, .04), 2, (.2, 3, 1), .5)
hemp = grainy(material('rope', rough=.9), (.24, .14, .06), (.60, .42, .21), 9, (1, 1, 1), .5)
cork = grainy(material('cork', rough=.85), (.22, .09, .035), (.52, .27, .12), 7, (1, 1, 1), .6)
stone = grainy(material('stone', rough=.9), (.07, .08, .075), (.26, .26, .23), 4, (1, 1, 1), .8)
iron = material('iron', (.16, .11, .075), .4, 1.0)
cream = material('cream', (1, .90, .70), .5, glow=(1, .82, .56), strength=.55)
sil = material('sil', (.004, .012, .014), 1, glow=(.012, .013, .012), strength=.6)
weed = material('weed', (.006, .07, .05), .8)
bedmat = grainy(material('bed', rough=1), (.012, .045, .045), (.055, .10, .08), 2.5, (1, 1, 1), .6)

# ── Glass marbles: coloured glass with a solid shape inside, as in the first round ──
KINDS = dict(r=((.90, .025, .015), (1, .90, .78), 'eye'), b=((.012, .34, .97), (.78, .96, 1), 'ring'), g=((.045, .74, .09), (.93, 1, .58), 'trefoil'),
             a=((1, .87, .03), (.15, .02, 0), 'dots'), p=((.52, .045, .90), (1, .84, 1), 'star'), t=((.78, .96, .93), (0, .20, .23), 'bands'))
pol = lambda a, r, z=0: (r * math.cos(a), r * math.sin(a), z)


def raw_tube(points, width, closed=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY' if closed else 'NURBS')
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = closed
    if not closed: s.use_endpoint_u = True; s.order_u = 4
    c.bevel_depth = width; c.bevel_resolution = 5; c.use_fill_caps = True
    return c


def solids(kind):
    if kind == 'eye':
        n, v = 24, []
        for i in range(n + 1):
            t = i / n * 2 - 1; w = .27 * (1 - t * t) ** .8
            v += [(w * math.cos(k * math.pi / 4), .60 * t, .5 * w * math.sin(k * math.pi / 4)) for k in range(8)]
        f = [(i * 8 + k, i * 8 + (k + 1) % 8, i * 8 + 8 + (k + 1) % 8, i * 8 + 8 + k) for i in range(n) for k in range(8)]
        me = bpy.data.meshes.new('e'); me.from_pydata(v, [], f); me.shade_smooth(); me.transform(Matrix.Rotation(-.45, 4, 'Z')); return [me]
    if kind == 'star':
        v = [(0, 0, .24), (0, 0, -.24)] + [pol(math.pi / 2 + i * math.pi / 4, .60 if i % 2 == 0 else .19) for i in range(8)]
        f = [(0, 2 + i, 2 + (i + 1) % 8) for i in range(8)] + [(1, 2 + (i + 1) % 8, 2 + i) for i in range(8)]
        me = bpy.data.meshes.new('s'); me.from_pydata(v, [], f); return [me]
    if kind == 'ring': return [raw_tube([pol(i / 48 * math.tau, .40) for i in range(48)], .095, True), ('ball', 0, 0, .13)]
    if kind == 'trefoil': return [raw_tube([pol(a, .04), pol(a + .25, .25, .08), pol(a + .1, .42, .04), pol(a - .15, .56, -.05)], .15) for a in (math.pi / 2 + i * math.tau / 3 for i in range(3))]
    if kind == 'dots': return [('ball', 0, 0, .12)] + [('ball', *pol(.3 + i * math.tau / 5, .40)[:2], .115) for i in range(5)]
    return [raw_tube([(-w, y - .1, 0), (-w / 2, y - .05, .05), (w / 2, y + .05, .05), (w, y + .1, 0)], .075) for y, w in ((.33, .36), (0, .50), (-.33, .36))]


ballmesh = {}
def unit_ball(seg):
    if seg not in ballmesh:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=seg, ring_count=seg // 2); bpy.ops.object.shade_smooth()
        o = bpy.context.object; ballmesh[seg] = o.data; bpy.data.objects.remove(o)
    return ballmesh[seg].copy()


# A soft light behind each marble that only its own glass can see.
lit = material('lit', (0, 0, 0), 1, glow=(1, 1, 1), strength=1.0, Specular_IOR_Level=0.0)
n_, l_ = lit.node_tree.nodes, lit.node_tree.links
gc, gm, gg, gr = (n_.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexGradient', 'ValToRGB'))
gg.gradient_type = 'SPHERICAL'; gm.inputs['Location'].default_value = (-.30, .34, 0); gm.inputs['Scale'].default_value = (.72,) * 3
gr.color_ramp.elements[0].color = (.12, .11, .10, 1); gr.color_ramp.elements[1].color = (2.7, 2.6, 2.4, 1)
l_.new(gc.outputs['Object'], gm.inputs[0]); l_.new(gm.outputs[0], gg.inputs[0]); l_.new(gg.outputs[1], gr.inputs[0]); l_.new(gr.outputs[0], n_['Principled BSDF'].inputs['Emission Color'])
disk = bpy.data.meshes.new('disk'); disk.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)]); disk.materials.append(lit)

PARTS = {}
for key, (body, inner, kind) in KINDS.items():
    g = material('glass' + key, (1, 1, 1), 0, IOR=1.45, Transmission_Weight=1.0)
    va = g.node_tree.nodes.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (*body, 1); va.inputs['Density'].default_value = 2.6 / (31.5 * S)   # per marble radius
    g.node_tree.links.new(va.outputs[0], g.node_tree.nodes['Material Output'].inputs['Volume'])
    im = material('in' + key, inner, .45, glow=inner, strength=.05 if kind == 'dots' else 1.35)
    shell = unit_ball(96); shell.materials.append(g); items = [(shell, (0, 0, 0), 1)]
    for s in solids(kind):
        if isinstance(s, tuple): b = unit_ball(24); b.materials.append(im); items.append((b, (s[1], s[2], 0), s[3]))
        else: s.materials.append(im); items.append((s, (0, 0, 0), 1))
    PARTS[key] = items


def glass_marble(k, x, y, z=0, r=31.5):
    at = P(x, y, z)
    for data, off, size in PARTS[k]:
        o = link(bpy.data.objects.new('m', data)); o.location = at + Vector(off) * r * S; o.scale = (r * S * size,) * 3
    o = link(bpy.data.objects.new('lit', disk)); o.location = at + Vector((0, 0, -r * S * 1.02)); o.scale = (r * S * 1.5,) * 3
    o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_shadow = False


def fish(x, y, s, z=-330, flip=1):
    b = [P(x + flip * s * t, y - s * .30 * math.sin(math.pi * t) ** .8, z) for t in np.linspace(0, 1, 14)]
    b += [P(x + flip * s * t, y + s * .26 * math.sin(math.pi * t) ** .8, z) for t in np.linspace(1, 0, 14)]
    mesh('f', b, [tuple(range(len(b)))], weed, False)
    mesh('f', [P(x + flip * s * .06, y, z), P(x - flip * s * .28, y - s * .24, z), P(x - flip * s * .18, y, z), P(x - flip * s * .28, y + s * .24, z)], [(0, 1, 2, 3)], weed, False)


def bubbles(n, x0, y0, spread, rise):
    clear = material('air', (1, 1, 1), 0, IOR=1.2, Transmission_Weight=1.0)
    for _ in range(n):
        t = rng.random(); sphere(x0 + rng.normal(0, spread) * (.4 + t), y0 - rise * t, rng.uniform(-80, -40), rng.uniform(1.5, 4.5), clear, 20)


def buoy(x, y, z=0, r=13):
    bpy.ops.mesh.primitive_cylinder_add(radius=r * S, depth=r * 1.7 * S, location=P(x, y, z), rotation=(0, math.pi / 2, 0), vertices=48)
    o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = 4 * S; b.segments = 4; bpy.ops.object.shade_smooth(); o.data.materials.append(cork)


def dhow(x, y, s, z=-520):
    q = lambda a, b: P(195 + (x + a * s - 195) * 1.28, 422 + (y + b * s - 422) * 1.28, z)
    keel = [(-62, -13), (-40, -8), (0, -5), (34, -9), (60, -22), (66, -21), (52, 0), (38, 6), (-44, 6), (-56, 0)]
    mesh('hull', [q(*p) for p in keel], [tuple(range(len(keel)))], sil, False)
    tube([q(2, -4), q(8, -92)], 2.0 * s, sil); tube([q(-52, -34), q(60, -122)], 1.5 * s, sil)
    top = [(-52 + 112 * t, -34 - 88 * t) for t in np.linspace(0, 1, 12)]
    foot = [(60 - 10 * t - 14 * math.sin(math.pi * t), -122 + 104 * t) for t in np.linspace(0, 1, 10)][1:]
    mesh('sail', [q(*p) for p in top + foot], [tuple(range(len(top + foot)))], material('sail2', (.02, .01, .006), 1, glow=(.20, .062, .022), strength=.8), False)


# seabed
seg, v, f = 60, [], []
for j in range(12):
    for i in range(seg + 1):
        x = -160 + i / seg * (W + 320)
        v.append(P(x, H - 26 + 11 * math.sin(x * .017 + j * .6) + 6 * math.sin(x * .05 + j) + j * 9, -300 + j * 34))
for j in range(11):
    for i in range(seg): a = j * (seg + 1) + i; f.append((a, a + seg + 1, a + seg + 2, a + 1))
mesh('bed', v, f, bedmat)
for x0 in (-8, 6, 384, 397):
    hgt = rng.uniform(90, 190); tube([P(x0 + 12 * math.sin(t * 5 + x0) * t, H + 10 - hgt * t, -120) for t in np.linspace(0, 1, 26)], 3.6, weed)

# foam where the surface meets the row
foam = material('foam', (.95, .86, .72), .6, glow=(1, .80, .58), strength=.55)
for _ in range(110 if GAME else 80):
    x = rng.uniform(-4, W + 4); sphere(x, SEA + 1.4 * math.sin(x * .045) + rng.normal(0, 1.3), rng.uniform(-60, -42), rng.uniform(.8, 2.6), foam, 12)

def ripple(x, r=34.5):
    """Ring of disturbed water round a marble floating on the surface."""
    for rad, thick in ((r, 1.5), (r + 4.5, .7)):
        o = ring(x, SEA + 1, 0, rad, thick, foam); o.rotation_euler = (math.radians(-77), 0, 0)


if GAME:
    # sail with the score on it, laced to a yard that carries the pulleys
    nx_, ny_ = 60, 24; v, f = [], []
    for j in range(ny_ + 1):
        for i in range(nx_ + 1):
            x, y = -30 + i / nx_ * (W + 60), -50 + j / ny_ * 158
            v.append(P(x, y + 5 * math.sin(i / nx_ * math.pi * 6) * (j / ny_) ** 3 * -.7, -46 + 26 * math.sin(math.pi * i / nx_) * math.sin(math.pi * min(j / ny_ * .9 + .1, 1)) + 3.2 * math.sin(i * .62)))
    for j in range(ny_):
        for i in range(nx_): a = j * (nx_ + 1) + i; f.append((a, a + nx_ + 1, a + nx_ + 2, a + 1))
    cloth = grainy(material('cloth', rough=.95), (.36, .19, .095), (.46, .27, .145), 60, (1, 1, 1), .35)
    mesh('sail', v, f, cloth)
    for x in range(-5, W + 40, 80):                      # sail panels, stitched
        i_ = lambda x, y: P(x, y, -44 + 26 * math.sin(math.pi * (x + 30) / (W + 60)) * math.sin(math.pi * min((y + 50) / 158 * .9 + .1, 1)) + 3.2 * math.sin((x + 30) / (W + 60) * nx_ * .62))
        tube([i_(x, y) for y in range(-40, 106, 6)], 1.0, material('seam', (.13, .06, .03), .9))
    text('2,480', 136, 76, 22, 54, 'Rakkas-Regular.ttf', cream, 1); text('0:42', 262, 76, 22, 54, 'Rakkas-Regular.ttf', cream, 1)
    tube([P(-30, 114, -4), P(W + 30, 114, -4)], 8.5, wood)
    for x in range(6, W, 27): ring(x, 109, -4, 9.5, 1.5, hemp).rotation_euler = (0, math.pi / 2, .25)
    for c in range(COLS):
        x = BX + CELL * (c + .5)
        block(x - 11, 116, 22, 26, 8, 20, wood, 8); ring(x, 114, 6, 9, 2.4, iron).rotation_euler = (0, math.pi / 2, 0)
        rope([P(x, 118, 21), P(x, 134, 18), P(x, 148, -44), P(x, 800, -44)], 4.2, hemp)      # front of the loop
        rope([P(x + 8, 126, -50), P(x + 8, 800, -54)], 2.8, hemp)                        # the way back up
        o = sphere(x, 812, -4, 15, stone); o.scale = (1.1, .85, .9); ring(x, 803, -2, 6, 2, iron)
    for x in (2, 388): buoy(x, SEA, 10, 15)
    for k, x, y, r, c in cells:
        glass_marble(k, x, y)
        if r == MAIN: ripple(x)
    bubbles(7, 88, 770, 4, 220); bubbles(7, 302, 700, 4, 170)
else:
    dhow(284, SEA - 24, 1.18)
    text('Marble', 195, 150, 10, 100, 'Rakkas-Regular.ttf', cream, 4); text('Mayhem', 195, 234, 10, 100, 'Rakkas-Regular.ttf', cream, 4)
    rope([P(-20, SEA, -44), P(W + 20, SEA, -44)], 3.6, hemp)
    for i, k in enumerate('rabgp'): glass_marble(k, 57 + i * 69, SEA, 0, 31); ripple(57 + i * 69, 34)
    for x in (6, 384): buoy(x, SEA, 4, 14)
    for y in (482, 602):
        for x in (60, 330): rope([P(x, SEA + 4 if y < 500 else 570, -46 if y < 500 else -14), P(x, y + 14, 2)], 3.8, hemp)
        block(24, y, 342, 98, 0, 20, wood, 7)
    glass_marble('b', 76, 531, 48, 31); glass_marble('g', 76, 651, 48, 31)
    fish(300, 742, 30, flip=-1); fish(330, 762, 20, flip=-1); bubbles(14, 366, 700, 5, 230)

sky((.30, .16, .09), .42)
lamp('AREA', (-5.5, 8, 9), 430, (1, .84, .66), 2.6)
lamp('AREA', (6.5, 3, 5), 150, (1, .50, .22), 3.5)
lamp('AREA', (0, -9, 8), 90, (.40, .80, .75), 6)
