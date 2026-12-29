# Sea level on a bright morning. The match row floats on a simulated sea surface.
# A fifth argument picks the marble family. Abstract, wrapped round the ball: stone | bold | silk.
# Older ones, set inside clear glass: cats | sea | line.
from mathutils import Matrix
GAME = screen == 'game'; STYLE = rest[1] if len(rest) > 1 else 'silk'
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
SEA = BY + CELL * (MAIN + .5) if GAME else 436
EYE = 6 if GAME else 34                                     # camera height above mid-screen; sets the horizon
HORIZON = H / 2 - EYE
cam.location.y = EYE * S; cam.data.shift_y = -EYE / H       # moves the eye but keeps z=0 matched to the screen
EYEPOS = Vector((0, EYE * S, DIST))


def Q(x, y, z):
    """Point at depth z that shows up at screen position x, y."""
    return EYEPOS + (P(x, y) - EYEPOS) * ((DIST - z * S) / DIST)


def backdrop(x, y, w, h, z, im, name):
    m = textured(name, im, glow=1.0, colour=False, rough=1, Specular_IOR_Level=0.0)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    o = mesh(name, [Q(x, y + h, z), Q(x + w, y + h, z), Q(x + w, y, z), Q(x, y, z)], [(0, 1, 2, 3)], m, False)
    uv = o.data.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    return o


def caustics(x, y, t=3.1):
    """The bright web that sunlight draws through moving water."""
    px, py = np.mod(x * math.tau, math.tau) - 250, np.mod(y * math.tau, math.tau) - 250
    ix, iy, c = px.copy(), py.copy(), np.ones_like(px)
    for n in range(5):
        k = t * (1 - 3.5 / (n + 1))
        ix, iy = px + np.cos(k - ix) + np.sin(k + iy), py + np.sin(k - iy) + np.cos(k + ix)
        c += 1 / np.hypot(px / (np.sin(ix + k) / .005), py / (np.cos(iy + k) / .005))
    return np.clip(np.abs(1.17 - (c / 5) ** 1.4) ** 8, 0, 1)


# ── Sky (drawn far away; the sea reflects it) ────────────────────────────────
sw, sh, mx = 1100, 1000, 180                                # texels; covers mx px beyond each side
Y, X = np.mgrid[0:sh, 0:sw].astype(float); X = X / sw * (W + 2 * mx) - mx; Y = Y / sh * (HORIZON + 60) - 40
t = np.clip(Y / HORIZON, 0, 1)
air = shades(t, [(0, (.075, .36, .62)), (.4, (.20, .55, .74)), (.72, (.52, .78, .82)), (.92, (.95, .83, .62)), (1, (1.0, .80, .55))])
SUN = (70, HORIZON - 62) if GAME else (74, HORIZON - 66)
d = np.hypot(X - SUN[0], Y - SUN[1])
air += np.exp(-(d / 120) ** 2)[..., None] * np.array([.42, .28, .08]) + np.clip((25 - d) * .7, 0, 1)[..., None] * np.array([1, .9, .6])
puff = np.random.default_rng(31)
banks = [(330, HORIZON - 92, 74), (40, HORIZON - 168, 62), (236, HORIZON - 26, 70), (-70, HORIZON - 40, 80), (450, HORIZON - 190, 80), (200, HORIZON - 232, 46)]
if not GAME: banks = [(352, HORIZON - 150, 56), (20, HORIZON - 172, 44), (400, HORIZON - 34, 60), (-60, HORIZON - 26, 70)]
rough_ = fbm(sh, sw, 10, 5, 5) - .5
for cx, cy, size in banks:
    body = np.zeros_like(X); shade = np.zeros_like(X)
    for _ in range(26):
        u = puff.normal(0, .55); r = size * puff.uniform(.16, .36) * (1 - .45 * min(abs(u), 1.6)); bx, by = cx + u * size, cy - puff.uniform(0, .42) * size * math.exp(-u * u)
        q = 1 - np.hypot(X - bx, (Y - by) * 1.12) / r + rough_ * .55
        body = np.maximum(body, np.clip(q * 2.6, 0, 1)); shade = np.maximum(shade, np.clip(q, 0, 1) * np.clip(.62 - (Y - by) / r * .5 - (X - bx) / r * .22, 0, 1.2))
    body *= np.clip((cy + size * .16 - Y) / (size * .16), 0, 1)
    tint = np.array([.70, .80, .86]) * (1 - np.clip(shade * 1.5, 0, 1))[..., None] + np.array([1.0, .985, .94]) * np.clip(shade * 1.5, 0, 1)[..., None]
    air = air * (1 - body * .93)[..., None] + tint * (body * .93)[..., None]
backdrop(-mx, -40, W + 2 * mx, HORIZON + 60, -5200, picture('sky', air), 'sky')

# ── Under water: haze, soft rays, drifting specks and light under the surface ──
ww, hh = W * 2, int((H - SEA + 30) * 2)
Y, X = np.mgrid[0:hh, 0:ww].astype(float); X /= 2; Y = Y / 2 + SEA - 8; dn = np.clip((Y - SEA) / (H - SEA), 0, 1)
deep = shades(dn, [(0, (.30, .80, .70)), (.10, (.10, .58, .56)), (.35, (.022, .36, .41)), (.7, (.006, .19, .27)), (1, (.006, .15, .21))])
ang = np.arctan2(X - SUN[0] - 20, Y - SEA + 260); r1 = np.random.default_rng(3)
def shafts(n, power): return np.interp(ang, np.linspace(-1.4, 1.4, n), np.convolve(r1.random(n) ** power, [.25, .5, .25], 'same'))
rays_ = (.65 * shafts(70, 2.2) + .45 * shafts(210, 2.5)) * (.65 + .7 * fbm(hh, ww, 4, 3, 8)) * np.clip(1 - dn * 1.08, 0, 1) ** 1.5
deep += rays_[..., None] * np.array([.50, .60, .44]) * 1.0
near = np.exp(-dn * 11); web = caustics(X / 210, (Y - SEA) / 46 + .1 * fbm(hh, ww, 5, 3, 6))
deep += (web * near)[..., None] * np.array([.85, .85, .60]) * 1.25
for _ in range(150):                                        # specks caught in the light
    sx, sy, sr = r1.uniform(0, W), r1.uniform(SEA + 8, H), r1.uniform(.4, 1.3)
    x0, x1, y0, y1 = int(max(sx * 2 - 8, 0)), int(sx * 2 + 8), int(max((sy - SEA + 8) * 2 - 8, 0)), int((sy - SEA + 8) * 2 + 8)
    g = np.exp(-(((X[y0:y1, x0:x1] - sx) ** 2 + (Y[y0:y1, x0:x1] - sy) ** 2) / sr ** 2)); deep[y0:y1, x0:x1] += g[..., None] * .26
reef = np.clip((Y - (H - 128 + 60 * (fbm(1, ww, 7, 4, 77)[0][None] - .5) * 2)) / 26, 0, 1) * np.clip((H - Y) / 60 + .3, 0, 1)
deep = deep * (1 - .45 * reef)[..., None] + np.array([.012, .22, .25]) * (.45 * reef)[..., None]
backdrop(0, SEA - 8, W, hh / 2, -620, picture('deep', deep), 'deep')

# ── The surface itself: a wave simulation, open to the horizon ───────────────
bpy.ops.mesh.primitive_plane_add(size=1); sea = bpy.context.object
oc = sea.modifiers.new('o', 'OCEAN'); oc.geometry_mode = 'GENERATE'; oc.repeat_x, oc.repeat_y = 7, 7
oc.resolution = oc.viewport_resolution = 13; oc.spatial_size = 16; oc.size = .75
oc.wave_scale = .17; oc.wave_scale_min = .01; oc.choppiness = 1.15; oc.wind_velocity = 5; oc.wave_alignment = .15; oc.random_seed = 4; oc.time = 2.3
water = material('sea', (.004, .20, .22), .045, IOR=1.333, glow=(.010, .30, .30), strength=.42)
sea.data.materials.append(water); sea.rotation_euler = (-math.pi / 2, 0, 0)
bpy.context.view_layer.update()
ev = sea.evaluated_get(bpy.context.evaluated_depsgraph_get()); box = [sea.matrix_world @ Vector(b) for b in ev.bound_box]
sea.location += Vector((-(min(b.x for b in box) + max(b.x for b in box)) / 2, P(0, SEA).y, -max(b.z for b in box) - .02))
bpy.ops.object.select_all(action='DESELECT'); sea.select_set(True); bpy.context.view_layer.objects.active = sea
sea.visible_transmission = sea.visible_glossy = False                            # or it shows up as a dark patch inside the glass
bpy.ops.object.modifier_apply(modifier='o'); bpy.ops.object.shade_smooth()

# clear lip of water against the glass of the lens
lens = material('lens', (.80, 1, .96), 0, IOR=1.33, Transmission_Weight=1.0, glow=(.55, .85, .78), strength=.10)
tube([P(x, SEA + 1.5 + 1.3 * math.sin(x * .05) + .8 * math.sin(x * .13 + 1), -2) for x in range(-12, W + 14, 3)], 2.6, lens)

# ── Seabed in true perspective, with the light web moving over the sand ──────
FLOOR = P(0, H - 14).y; n1, n2 = 400, 500; v_, u_ = np.mgrid[0:1:n2 * 1j, 0:1:n1 * 1j]    # v=0 is far
ripple_ = .5 + .5 * np.sin(v_ * 150 + 7 * fbm(n2, n1, 4, 3, 2)); grain_ = fbm(n2, n1, 60, 3, 1)
sandc = shades(np.clip(.25 + .5 * ripple_ + .4 * (grain_ - .5), 0, 1), [(0, (.36, .33, .21)), (1, (.72, .62, .40))])
sandc += (caustics(u_ * 3.2, v_ * 4.5, 5.2) * (.25 + .75 * v_))[..., None] * np.array([.85, .85, .58])
fog = np.clip(1.02 - v_ * .80, 0, 1)[..., None]; sandc = sandc * (1 - fog) * np.array([.62, 1, .92]) + fog * np.array([.008, .20, .27])
bed = textured('sand', picture('sand', sandc), glow=.80, rough=1, Specular_IOR_Level=0.0)
v, f, nn = [], [], 70
for j in range(nn + 1):
    for i in range(nn + 1):
        zz = -600 + 760 * j / nn; xx = (i / nn - .5) * 760
        v.append(((xx) * S, FLOOR + (6 * math.sin(xx * .021 + zz * .009) + 4 * math.sin(xx * .05 - zz * .02)) * S, zz * S))
for j in range(nn):
    for i in range(nn): a = j * (nn + 1) + i; f.append((a, a + nn + 1, a + nn + 2, a + 1))
o = mesh('bed', v, f, bed); uv = o.data.uv_layers.new()
for lp in o.data.loops: uv.data[lp.index].uv = ((lp.vertex_index % (nn + 1)) / nn, 1 - (lp.vertex_index // (nn + 1)) / nn)

# ── Materials and small life ─────────────────────────────────────────────────
wood = grainy(material('wood', rough=.5), (.20, .085, .032), (.52, .28, .12), 2, (.2, 3, 1), .45)
hemp = grainy(material('rope', rough=.9), (.42, .29, .15), (.80, .62, .38), 9, (1, 1, 1), .5)
stone = grainy(material('stone', rough=.9), (.20, .22, .20), (.50, .50, .44), 4, (1, 1, 1), .8)
iron = material('iron', (.50, .34, .17), .32, 1.0)
navy = material('navy', (.001, .028, .045), 1, Specular_IOR_Level=0.0); coralred = material('coralred', (.85, .05, .015), .55, glow=(.9, .05, .01), strength=.22)
white = material('white', (.95, .93, .86), .5, glow=(1, .97, .9), strength=.12)
foam = material('foam', (1, 1, 1), .5, glow=(1, 1, 1), strength=.35)
kelp = material('kelp', (.03, .30, .12), .6, glow=(.02, .22, .10), strength=.25); pink = material('pink', (.85, .20, .20), .6, glow=(.8, .16, .16), strength=.30)
orange = material('orange', (1, .33, .02), .5, glow=(1, .3, .02), strength=.45)


def fish(x, y, s, z=-200, flip=1, mat=orange):
    o = sphere(0, 0, 0, s * .5, mat, 24); o.location = Q(x, y, z); o.scale = (1.0, .48, .3)
    e = Q(x - flip * s * .42, y, z); k = s * S * 1.4
    mesh('tail', [e + Vector((flip * .12 * k, 0, 0)), e + Vector((-flip * .24 * k, .24 * k, 0)), e + Vector((-flip * .12 * k, 0, 0)), e + Vector((-flip * .24 * k, -.24 * k, 0))], [(0, 1, 2, 3)], mat, False)
    sphere(0, 0, 0, s * .06, navy, 12).location = Q(x + flip * s * .30, y - s * .06, z) + Vector((0, 0, s * .16 * S))


def branch(p, d, length, r, depth):
    q = p + d * length; tube([p, p.lerp(q, .5) + Vector((rng.normal(0, .02), 0, 0)), q], r, pink, kind='NURBS')
    if depth:
        for a in (-.55, .45): branch(q, Matrix.Rotation(a + rng.normal(0, .15), 3, 'Z') @ d, length * .72, r * .72, depth - 1)


for x0, n in ((14, 3), (378, 3)): branch(P(x0, H - 6, -60), Vector((rng.normal(0, .1), 1, 0)), 26 * S, 5, n)
for x0 in (-4, 32, 352, 394):
    hgt = rng.uniform(70, 150); tube([P(x0 + 9 * math.sin(k * 5 + x0) * k, H + 4 - hgt * k, -110) for k in np.linspace(0, 1, 26)], 3.0, kelp)


def bubbles(n, x0, y0, spread, rise):
    airm = material('air', (1, 1, 1), 0, IOR=1.15, Transmission_Weight=1.0, glow=(.7, 1, .95), strength=.05)
    for _ in range(n): k = rng.random(); sphere(x0 + rng.normal(0, spread) * (.4 + k), y0 - rise * k, rng.uniform(-80, -40), rng.uniform(1.4, 4.2), airm, 20)


def buoy(x, y, z=0, r=14):
    for dx, m in ((-9, coralred), (0, white), (9, coralred)):
        bpy.ops.mesh.primitive_cylinder_add(radius=r * (1 if dx == 0 else .9) * S, depth=9.2 * S, location=P(x + dx, y, z), rotation=(0, math.pi / 2, 0), vertices=48)
        o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = 2.4 * S; b.segments = 3; bpy.ops.object.shade_smooth(); o.data.materials.append(m)


# ── Marbles ──────────────────────────────────────────────────────────────────
GLASSC = dict(r=(.93, .03, .02), b=(.015, .30, .97), g=(.04, .70, .10), a=(1, .80, .02), p=(.55, .05, .90), t=(.74, .96, .93))
CREAM, DARK = (1, .95, .84), (.24, .05, .0)
INK = dict(r=(1, .97, .90), b=(.86, .97, 1), g=(.95, 1, .62), a=((.62, .15, .0) if STYLE == 'sea' else DARK), p=(1, .86, 1), t=(0, .22, .27))
pol = lambda a, r, z=0: Vector((r * math.cos(a), r * math.sin(a), z))


def solid_mat(name, colour, strength=1.25):
    """Glows with its own shading, because lamps barely reach the inside of glass."""
    m = material(name, colour, .5, glow=colour, strength=strength); n, l = m.node_tree.nodes, m.node_tree.links
    g, dt, mr = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeVectorMath'), n.new('ShaderNodeMapRange')
    dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = (-.50, .62, .60)
    mr.inputs['From Min'].default_value = -.35; mr.inputs['To Min'].default_value = .16 * strength; mr.inputs['To Max'].default_value = 1.25 * strength
    l.new(g.outputs['Normal'], dt.inputs[0]); l.new(dt.outputs['Value'], mr.inputs[0]); l.new(mr.outputs[0], n['Principled BSDF'].inputs['Emission Strength'])
    return m


def curve(points, width, closed=False, taper=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY' if closed else 'NURBS'); s.points.add(len(points) - 1)
    for i, (p, q) in enumerate(zip(s.points, points)): p.co = (*q, 1); p.radius = taper[i] if taper else 1
    s.use_cyclic_u = closed
    if not closed: s.use_endpoint_u = True; s.order_u = min(4, len(points)); s.resolution_u = 8
    c.bevel_depth = width; c.bevel_resolution = 5; c.use_fill_caps = True; return c


unit = {}
def ball(seg=32):
    if seg not in unit:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=seg, ring_count=seg // 2); bpy.ops.object.shade_smooth()
        o = bpy.context.object; unit[seg] = o.data; bpy.data.objects.remove(o)
    return unit[seg].copy()


def blob(x, y, z, sx, sy=None, sz=None, turn=0):
    me = ball(); me.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Diagonal((sx, sy or sx, sz or sx, 1))); return me


def vane(blades, twist, width, length=.74, tilt=.5, thick=.035, phase=0.0):
    """Twisted ribbon running pole to pole, like the core of a real cat's-eye."""
    out_ = []
    for b in range(blades):
        v, f, n = [], [], 40
        for i in range(n + 1):
            t = i / n * 2 - 1; w = width * max(1 - t * t, 0) ** .6; a = phase + b * math.tau / blades + twist * t; d = Vector((math.cos(a), 0, math.sin(a))); e = Vector((-math.sin(a), 0, math.cos(a))) * thick
            lo = -w if blades == 1 else 0
            v += [d * lo + e + Vector((0, t * length, 0)), d * w + e + Vector((0, t * length, 0)), d * w - e + Vector((0, t * length, 0)), d * lo - e + Vector((0, t * length, 0))]
        for i in range(n):
            for k in range(4): f.append((i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k))
        me = bpy.data.meshes.new('v'); me.from_pydata(v, [], f); me.shade_smooth(); me.transform(Matrix.Rotation(-tilt, 4, 'Z')); out_.append(me)
    return out_


def family(k):
    """List of (mesh or curve, second colour?) for one marble, in units of its radius."""
    one = lambda items: [(i, False) for i in items]
    if STYLE == 'cats':
        if k == 'r': return one(vane(1, 1.7, .52, tilt=.6))
        if k == 'b': return one([curve([Vector((.36 * math.cos(t * 7 + s), t * .62, .36 * math.sin(t * 7 + s))) for t in np.linspace(-1, 1, 40)], .075) for s in (0, math.pi)])
        if k == 'g': return one([curve([pol(a + 1.5 * r, .62 * r, .1 - .2 * r) for r in np.linspace(.03, 1, 12)], .13, taper=list(np.linspace(.8, 1.1, 8)) + [1.0, .8, .5, .2]) for a in (i * math.tau / 3 for i in range(3))])
        if k == 'a': return one([curve([Vector((w * math.cos(a) * math.sqrt(max(1 - t * t, 0)), t * .62, w * math.sin(a) * .8)) for t in np.linspace(-1, 1, 20)], .042) for a, w in ((i * math.pi / 5 + .3, .58) for i in range(6))])
        if k == 'p': return one([curve([pol(t * 13, .06 + .54 * t, .12 - .2 * t) for t in np.linspace(0, 1, 60)], .068)])
        return one([curve([Vector((x, y + .10 * math.sin(x * 6 + y * 3), .1)) for x in np.linspace(-w, w, 16)], .07) for y, w in ((.34, .40), (.0, .58), (-.34, .40))])
    if STYLE == 'line':
        z = .12; L = .034
        if k == 'r': return one([curve([pol(a, .10, z), pol(a - .30, .34, z), pol(a, .62, z), pol(a + .30, .34, z), pol(a, .10, z)], L) for a in (i * math.tau / 8 for i in range(8))])
        if k == 'b': return one([curve([pol(t, r * (1 + .10 * math.sin(n * t)), z) for t in np.linspace(0, math.tau, 90, False)], L, True) for r, n in ((.18, 6), (.37, 9), (.57, 12))])
        if k == 'g': return one([curve([Vector((-.05, -.60, z)), Vector((.03, 0, z)), Vector((-.02, .60, z))], L * 1.2)] + [curve([Vector((0, y, z)), Vector((s * .26, y + .08, z)), Vector((s * (.47 - abs(y) * .30), y + .26, z))], L) for y in (-.44, -.24, -.04, .16, .32) for s in (-1, 1)])
        if k == 'a': return one([curve([Vector((x, y, z)) for x, y in seg], L) for seg in [[(q - h, -q - h) if False else ((q + h * sgn) * .7071, (q * -sgn + h) * .7071) for h in (-math.sqrt(.40 - q * q), 0, math.sqrt(.40 - q * q))] for q in (-.40, -.135, .135, .40) for sgn in (-1, 1)]])
        if k == 'p': return one([curve([pol(math.pi / 4 + off + i * math.pi / 2, .60, z) for i in range(4)], L * 1.2, True) for off in (0, math.pi / 4)] + [curve([pol(t, .24, z) for t in np.linspace(0, math.tau, 40, False)], L * 1.1, True)])
        return one([curve([Vector((-w + i * 2 * w / 6, y + (.075 if i % 2 else -.075), z)) for i in range(7) for _ in (0, 1)], L * 1.15) for y, w in ((.40, .36), (.135, .56), (-.135, .56), (-.40, .36))])
    # 'sea': one small sculpted sea creature in each marble
    if k == 'r':                                            # crab
        it = [blob(0, -.05, 0, .33, .235, .2)] + [blob(s * .47, .30, .02, .155, .12, .1, s * .7) for s in (-1, 1)]
        it += [curve([Vector((s * .25, .05, 0)), Vector((s * .46, .06, 0)), Vector((s * .48, .24, 0))], .055) for s in (-1, 1)]
        it += [curve([Vector((s * .24, -.08 - j * .07, 0)), Vector((s * .46, -.10 - j * .10, .02)), Vector((s * (.56 - j * .06), -.28 - j * .11, -.05))], .038) for s in (-1, 1) for j in range(3)]
        return one(it) + [(blob(s * .11, .16, .13, .055), True) for s in (-1, 1)]
    if k == 'b':                                            # fish
        me = bpy.data.meshes.new('tail'); q = [(-.26, 0), (-.60, .30), (-.50, 0), (-.60, -.30)]; me.from_pydata([(x, y, z) for z in (.05, -.05) for x, y in q], [], [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, (i + 4), (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)])
        return one([blob(.10, 0, 0, .43, .27, .18), me, curve([Vector((-.10, .22, 0)), Vector((.05, .43, 0)), Vector((.26, .22, 0))], .06)]) + [(blob(.33, .07, .13, .055), True), (curve([Vector((.14, .19, .15)), Vector((.07, 0, .21)), Vector((.14, -.19, .15))], .028), True)]
    if k == 'g':                                            # turtle
        it = [blob(0, 0, .02, .33, .39, .22), blob(0, .51, 0, .125, .15, .1)] + [blob(s * .41, .25, -.02, .235, .095, .06, s * -.65) for s in (-1, 1)] + [blob(s * .31, -.37, -.02, .15, .08, .06, s * .8) for s in (-1, 1)]
        return one(it) + [(curve([pol(i * math.tau / 6 + math.pi / 6, .17, .25) for i in range(6)], .028, True), True)] + [(curve([pol(a, .17, .25), pol(a, .30, .15)], .026), True) for a in (i * math.tau / 6 + math.pi / 6 for i in range(6))]
    if k == 'a':                                            # scallop shell
        fan = [math.pi / 2 + (i - 3) * .27 for i in range(7)]; base = Vector((0, -.40, 0))
        return one([curve([base + pol(a, .10), base + pol(a, .5, .10), base + pol(a, .90 - .10 * abs(a - math.pi / 2), .02)], .125, taper=[.45, .95, 1.0]) for a in fan] + [blob(0, -.40, 0, .27, .10, .10)])
    if k == 'p':                                            # starfish
        ar = [math.pi / 2 + i * math.tau / 5 for i in range(5)]
        return one([curve([pol(a, 0, .04), pol(a + .04, .3, .04), pol(a, .64, -.03)], .175, taper=[1.0, .82, .30]) for a in ar]) + [(blob(*pol(a, r, .17 - r * .16), .036), True) for a in ar for r in (.16, .30, .43)]
    dome = blob(0, .16, 0, .42, .34, .3)                    # jellyfish
    return one([dome] + [curve([Vector((x + .07 * math.sin(t * 6 + x * 9), .02 - t * .62 * (1 - abs(x) * .5), 0)) for t in np.linspace(0, 1, 12)], .048) for x in (-.30, -.10, .10, .30)]) + [(blob(s * .13, .14, .29, .05), True) for s in (-1, 1)]


lit = material('lit', (0, 0, 0), 1, glow=(1, 1, 1), strength=1.0, Specular_IOR_Level=0.0); n_, l_ = lit.node_tree.nodes, lit.node_tree.links
gc, gm, gg, gr = (n_.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexGradient', 'ValToRGB'))
gg.gradient_type = 'SPHERICAL'; gm.inputs['Location'].default_value = (-.30, .34, 0); gm.inputs['Scale'].default_value = (.72,) * 3
gr.color_ramp.elements[0].color = (.16, .16, .16, 1); gr.color_ramp.elements[1].color = (3.6, 3.5, 3.3, 1)
l_.new(gc.outputs['Object'], gm.inputs[0]); l_.new(gm.outputs[0], gg.inputs[0]); l_.new(gg.outputs[1], gr.inputs[0]); l_.new(gr.outputs[0], n_['Principled BSDF'].inputs['Emission Color'])
disk = bpy.data.meshes.new('disk'); disk.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)]); disk.materials.append(lit)
PARTS = {}
SKINS = STYLE in ('stone', 'bold', 'silk')


def skin(k, p):
    """Colour of every point p on a unit ball (z faces the player). Patterns live in 3D, so they bend with the ball."""
    x, y, z = p.T; mix = lambda a, b, t: np.array(a) * (1 - t)[:, None] + np.array(b) * t[:, None]
    edge = lambda v, w=.05: np.clip(v / w + .5, 0, 1); soft = lambda v: .5 + .5 * np.sin(v)
    def turn(a, b):                                         # tip the ball: a about the view axis, b towards the player
        X, Y = x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a)
        return X, Y * math.cos(b) - z * math.sin(b), Y * math.sin(b) + z * math.cos(b)
    def warp(f, seed):                                      # smooth wobble without a noise library
        q = np.random.default_rng(seed); o = 0
        for i in range(6): d = q.normal(size=3); d /= np.linalg.norm(d); o = o + np.sin(p @ d * f * (1 + i * .45) + q.uniform(0, 6)) / (1 + i * .5)
        return o / 2.6
    if STYLE == 'stone':
        w = warp(3, 11 + ord(k)); fine = warp(11, 3 + ord(k))
        if k == 'r': t = soft(6.5 * (y + .55 * x) + 2.6 * w); c = mix((.50, .004, .006), (.98, .05, .02), t); return c + (np.exp(-((t - .93) / .07) ** 2) * .8)[:, None] * (np.array([1, .72, .50]) - c)
        if k == 'b': t = soft(10 * y + 2.0 * w); c = mix((.004, .045, .42), (.02, .30, .95), t); return c + (np.exp(-((t - .97) / .06) ** 2) * .85)[:, None] * (np.array([.80, .93, 1]) - c)
        if k == 'g': d = np.sqrt((x + .28) ** 2 + (y - .22) ** 2 + (z - .9) ** 2); t = soft(17 * d + 1.0 * w); return mix((.0, .16, .055), (.16, .82, .26), t ** 1.4)
        if k == 'a': t = soft(12 * (x + .22 * y) + 1.5 * w); return mix(mix((.72, .20, .0), (1, .66, .02), np.clip(t * 1.6, 0, 1)), (1, .93, .45), np.clip(t * 2.2 - 1.3, 0, 1))
        q = np.random.default_rng(8 if k == 'p' else 5); pts = q.normal(size=(34 if k == 'p' else 60, 3)); pts /= np.linalg.norm(pts, axis=1)[:, None]
        dd = np.sort(np.linalg.norm(p[:, None] - pts[None], axis=2), axis=1); near = np.argmin(np.linalg.norm(p[:, None] - pts[None], axis=2), axis=1)
        if k == 'p': c = mix((.20, .012, .50), (.58, .13, .95), q.random(len(pts))[near]); return c + (1 - edge(dd[:, 1] - dd[:, 0] - .05, .05))[:, None] * (np.array([.93, .74, 1]) - c)
        return mix((.55, .92, .88), (.0, .30, .34), edge(.155 + .03 * fine - dd[:, 0], .03))
    if STYLE == 'bold':
        A, B = dict(r=((.86, .012, .015), (1, .90, .78)), b=((.008, .14, .80), (.72, .93, 1)), g=((.012, .42, .09), (.80, 1, .42)), a=((1, .66, .008), (.55, .12, .0)), p=((.32, .02, .72), (1, .74, .98)), t=((.62, .95, .90), (.0, .22, .28)))[k]
        X, Y, Z = turn(.45, .5); lon = np.arctan2(X, Z)
        if k == 'r': v = .20 - np.abs(Y - .42 * np.sin(2 * lon + .4))
        if k == 'b': X, Y, Z = turn(.42, .35); v = np.cos(9.2 * Y) - .25
        if k == 'g':
            i = np.arange(26) + .5; ph = np.arccos(1 - 2 * i / 26); th = i * math.pi * (1 + 5 ** .5); pts = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
            v = .215 - np.min(np.linalg.norm(p[:, None] - pts[None], axis=2), axis=1)
        if k == 'a': X, Y, Z = turn(.35, .55); v = np.sin(np.arctan2(X, Z) * 5) * np.sin(np.arcsin(np.clip(Y, -1, 1)) * 5) * 1.2
        if k == 'p': X, Y, Z = turn(.3, 1.05); v = np.sin(np.arctan2(X, Z) * 5 + 2.2 * np.arccos(np.clip(np.abs(Y), 0, 1))) * np.sqrt(np.clip(1 - Y * Y, 0, 1))
        if k == 't': X, Y, Z = turn(0, 0); v = np.sin(9 * (Y - .55 * np.abs(X))) - .1
        return mix(A, B, edge(v, .045 if k in 'rg' else .16))
    lo, md, hi = dict(r=((.50, .0, .03), (.95, .015, .015), (1, .55, .24)), b=((.01, .03, .50), (.01, .25, .98), (.35, .92, 1)), g=((.0, .22, .12), (.04, .66, .10), (.78, 1, .22)), a=((.98, .34, .0), (1, .72, .01), (1, .98, .55)), p=((.16, .01, .50), (.48, .06, .92), (1, .52, .86)), t=((.0, .42, .46), (.42, .90, .84), (1, 1, .94)))[k]
    if k == 'r': t = 5.2 * (.8 * y + .6 * x + .22 * np.sin(2.6 * (x - y)))
    if k == 'b': t = 9 * (y + .13 * np.sin(4.2 * x + .6))
    if k == 'g': t = 9.5 * np.sqrt((x - .34) ** 2 + (y + .34) ** 2)
    if k == 'a': t = 8 * np.arctan2(y + .62, x) + 1.2
    if k == 'p': d = np.hypot(x, y); t = 2 * np.arctan2(y, x) + 7.5 * d
    if k == 't': t = 5.5 * np.minimum(np.hypot(x + .36, y - .30), np.minimum(np.hypot(x - .40, y - .12), np.hypot(x + .02, y + .48))) * 2 + 1.5
    u = t / math.tau % 1; f = np.where(u < .86, u / .86, (1 - u) / .14)   # folds: a slow fade, then a crisp edge
    return np.where((f < .5)[:, None], mix(lo, md, np.clip(f * 2, 0, 1)), mix(md, hi, np.clip(f * 2 - 1, 0, 1)))


for k in 'rbgapt' if SKINS else '':
    m = material('skin' + k, (1, 1, 1), .5, Coat_Weight=.75, Coat_Roughness=.012, Specular_IOR_Level=0.0); n, l = m.node_tree.nodes, m.node_tree.links; bs = n['Principled BSDF']
    at = n.new('ShaderNodeVertexColor'); at.layer_name = 'c'; l.new(at.outputs[0], bs.inputs['Base Color']); l.new(at.outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = .34
    me = ball(256); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    c = np.ones((len(co), 4)); c[:, :3] = np.clip(np.concatenate([skin(k, part) for part in np.array_split(co, 8)]), 0, 1)
    me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel()); me.materials.clear(); me.materials.append(m); PARTS[k] = [me]
for k in '' if SKINS else 'rbgapt':
    g = material('glass' + k, (1, 1, 1), 0, IOR=1.45, Transmission_Weight=1.0); va = g.node_tree.nodes.new('ShaderNodeVolumeAbsorption')
    va.inputs['Color'].default_value = (*GLASSC[k], 1); va.inputs['Density'].default_value = 2.5 / (31.5 * S)
    g.node_tree.links.new(va.outputs[0], g.node_tree.nodes['Material Output'].inputs['Volume'])
    dark_ink = k in 'at'; ma = solid_mat('a' + k, INK[k], .75 if dark_ink else 1.7); mb = solid_mat('b' + k, tuple(c * .30 for c in GLASSC[k]) if not dark_ink else (1, 1, .9), .8)
    shell = ball(96); shell.materials.append(g); PARTS[k] = [shell]
    for part, second in family(k): part.materials.append(mb if second else ma); PARTS[k].append(part)


def glass_marble(k, x, y, z=0, r=31.5):
    for data in PARTS[k]:
        o = link(bpy.data.objects.new('m', data)); o.location = P(x, y, z); o.scale = (r * S,) * 3
    if SKINS: return
    o = link(bpy.data.objects.new('lit', disk)); o.location = P(x, y, z - r * 1.02); o.scale = (r * S * 1.5,) * 3
    o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_shadow = False


def ripple(x, r=34):
    for rad, thick in ((r, 1.5), (r + 4.5, .9)):             # uneven line of foam that swells and thins out
        p0 = rng.uniform(0, 6, 3); th = np.linspace(0, math.tau, 72, False)
        wide = [max(.10, .55 + .45 * math.sin(2 * a + p0[0]) + .35 * math.sin(5 * a + p0[1])) for a in th]
        rr = [rad + 1.1 * math.sin(3 * a + p0[2]) + .7 * math.sin(7 * a + p0[1]) for a in th]
        c = curve([P(x + q * math.cos(a), SEA + 1 + q * .20 * math.sin(a), q * .97 * math.sin(a)) for a, q in zip(th, rr)], thick * S, True, wide)
        c.materials.append(foam); link(bpy.data.objects.new('foam', c))
    for _ in range(22):                                     # broken foam, not a perfect hoop
        a = rng.uniform(0, math.tau); q = r + rng.normal(2, 2); sphere(x + q * math.cos(a), SEA + 1 + q * .2 * math.sin(a), 0, rng.uniform(.5, 1.5), foam, 10).location.z = q * math.sin(a) * S


def dhow(x, s, z=-1500):
    y = HORIZON + (SEA - HORIZON) * DIST / (DIST - z * S) + 1; q = lambda a, b, dz=0: Q(x + a * s, y + b * s, z + dz)
    keel = [(-62, -13), (-40, -8), (0, -5), (34, -9), (60, -22), (66, -21), (52, 0), (38, 6), (-44, 6), (-56, 0)]
    hull_ = material('hull', (.26, .10, .035), .6, glow=(.30, .12, .04), strength=.35); mesh('hull', [q(*p) for p in keel], [tuple(range(len(keel)))], hull_, False)
    trim = [(-60, -13), (-40, -8), (0, -5), (34, -9), (62, -21)]; tube([q(a, b + 2, 4) for a, b in trim], 1.5 * s, white)
    tube([q(2, -4), q(8, -92)], 2.6 * s, hull_); tube([q(-52, -34), q(60, -122)], 2.0 * s, hull_)
    top = [(-52 + 112 * k, -34 - 88 * k) for k in np.linspace(0, 1, 12)]; foot = [(60 - 10 * k - 14 * math.sin(math.pi * k), -122 + 104 * k) for k in np.linspace(0, 1, 10)][1:]
    mesh('sail', [q(*p, 3) for p in top + foot], [tuple(range(len(top + foot)))], material('sail2', (.95, .90, .78), .9, glow=(1, .93, .78), strength=.62), False)


if GAME:
    nx_, ny_ = 60, 24; v, f = [], []
    depth_ = lambda x, y: -46 + 26 * math.sin(math.pi * (x + 30) / (W + 60)) * math.sin(math.pi * min((y + 50) / 158 * .9 + .1, 1)) + 3.2 * math.sin((x + 30) / (W + 60) * nx_ * .62)
    for j in range(ny_ + 1):
        for i in range(nx_ + 1): x, y = -30 + i / nx_ * (W + 60), -50 + j / ny_ * 158; v.append(P(x, y, depth_(x, y)))
    for j in range(ny_):
        for i in range(nx_): a = j * (nx_ + 1) + i; f.append((a, a + nx_ + 1, a + nx_ + 2, a + 1))
    mesh('sail', v, f, grainy(material('cloth', rough=.95), (.88, .80, .63), (.98, .92, .77), 60, (1, 1, 1), .3))
    seam = material('seam', (.55, .43, .27), .9)
    for x in range(-5, W + 40, 80): tube([P(x, y, depth_(x, y) + 1.5) for y in range(-40, 106, 6)], .8, seam)
    for body, x in (('2,480', 136), ('0:42', 262)): text(body, x, 76, -13, 54, 'Rakkas-Regular.ttf', navy, 1).visible_shadow = False
    tube([P(-30, 114, -4), P(W + 30, 114, -4)], 8.5, wood)
    for x in range(6, W, 27): ring(x, 109, -4, 9.5, 1.5, hemp).rotation_euler = (0, math.pi / 2, .25)
    for c in range(COLS):
        x = BX + CELL * (c + .5)
        block(x - 11, 116, 22, 26, 8, 20, wood, 8); ring(x, 114, 6, 9, 2.4, iron).rotation_euler = (0, math.pi / 2, 0)
        rope([P(x, 118, 21), P(x, 134, 18), P(x, 148, -44), P(x, 800, -44)], 4.0, hemp); rope([P(x + 8, 126, -50), P(x + 8, 800, -54)], 2.7, hemp)
        o = sphere(x, 811, -10, 14, stone); o.scale = (1.1, .85, .9)
    for x in (3, 387): buoy(x, SEA, 10, 15)
    for k, x, y, r, c in cells:
        glass_marble(k, x, y)
        if r == MAIN: ripple(x)
    bubbles(8, 88, 770, 4, 220); bubbles(8, 302, 720, 4, 190); fish(372, 690, 17, -70, -1); fish(18, 590, 15, -70, 1)
else:
    dhow(284, 1.0)
    for mat, z, off in ((white, 4, 3.0), (coralred, 12, 0)):
        for body, y in (('Marble', 146), ('Mayhem', 230)): text(body, 195, y, z, 102, 'Rakkas-Regular.ttf', mat, 3).data.offset = off * S
    rope([P(-20, SEA, -44), P(W + 20, SEA, -44)], 3.4, hemp)
    for i, k in enumerate('rabgpt'): glass_marble(k, 40 + i * 62, SEA, 0, 28.5); ripple(40 + i * 62, 30)
    for y in (482, 602):
        for x in (60, 330): rope([P(x, SEA + 4 if y < 500 else 570, -46 if y < 500 else -14), P(x, y + 14, 2)], 3.8, hemp)
        block(24, y, 342, 98, 0, 20, wood, 7)
    glass_marble('b', 76, 531, 48, 31); glass_marble('g', 76, 651, 48, 31)
    fish(268, 774, 22, -120, -1); fish(300, 764, 15, -120, -1); fish(84, 778, 17, -120, 1); bubbles(14, 372, 720, 4, 240)

sky((.72, .86, .95), .50)
lamp('AREA', (-5.5, 8, 9), 560, (1, .95, .85), 2.6)
lamp('AREA', (6.5, 4, 6), 130, (.85, .95, 1), 4)
lamp('AREA', (0, -9, 8), 110, (.60, 1, .92), 6)
