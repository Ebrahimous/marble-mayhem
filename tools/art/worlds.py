# Mockup rounds 2 to 4: full 3D scenes, rendered at 390x844 (2x).
#   blender -b -P tools/art/worlds.py -- <dive|works|sadu|dusk|morning> <game|menu> <output.webp> [samples]
# Distances are screen pixels: P(x, y, z) puts a point where it lands on the phone screen.
import bpy, math, sys, os
import numpy as np
from mathutils import Vector

world_name, screen, out = sys.argv[sys.argv.index('--') + 1:][:3]
rest = sys.argv[sys.argv.index('--') + 4:]
W, H, CELL, BX, BY, COLS, ROWS, MAIN = 390, 844, 71, 17.5, 150, 5, 9, 4
S = 1 / CELL
BOARD = ['bagrp', 'grbga', 'pabpg', 'agpbr', 'rrbap', 'bprgb', 'gapra', 'pbgag', 'argpb']
P = lambda x, y, z=0: Vector(((x - W / 2) * S, (H / 2 - y) * S, z * S))
rng = np.random.default_rng(5)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        for d in prefs.devices: d.use = True
        scene.cycles.device = 'GPU'; break
    except Exception: pass
scene.cycles.samples = int(rest[0]) if rest else 128
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 14; scene.cycles.transmission_bounces = 14; scene.cycles.transparent_max_bounces = 16
scene.render.resolution_x, scene.render.resolution_y = W * 2, H * 2
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 88

# Perspective camera whose z=0 plane matches the screen exactly.
DIST = 26
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = 2 * math.atan(H * S / 2 / DIST)
cam.location = (0, 0, DIST); scene.collection.objects.link(cam); scene.camera = cam


# ── Small helpers ────────────────────────────────────────────────────────────
def link(o):
    scene.collection.objects.link(o); return o


def material(name, colour=(.8, .8, .8), rough=.5, metal=0.0, glow=None, strength=1.0, **more):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow: b.inputs['Emission Color'].default_value = (*glow, 1); b.inputs['Emission Strength'].default_value = strength
    for k, v in more.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m


def picture(name, rgb, alpha=None):
    """numpy image (row 0 = top) to a Blender image."""
    h, w = rgb.shape[:2]
    a = np.ones((h, w, 4), np.float32); a[..., :3] = np.clip(rgb, 0, 1)
    if alpha is not None: a[..., 3] = alpha
    im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Linear Rec.709'
    im.pixels.foreach_set(a[::-1].ravel()); im.pack(); return im


def textured(name, im, coord='UV', interp='Linear', glow=0.0, rough=.6, colour=True, scale=None, bump=None, **more):
    m = material(name, rough=rough, **more); n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new('ShaderNodeTexImage'); t.image = im; t.interpolation = interp; t.extension = 'EXTEND'
    c = n.new('ShaderNodeTexCoord'); src = c.outputs[coord]
    if scale:
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
        mp.inputs['Location'].default_value = (.5, .5, 0); l.new(src, mp.inputs[0]); src = mp.outputs[0]
    l.new(src, t.inputs[0]); b = n['Principled BSDF']
    if colour: l.new(t.outputs[0], b.inputs['Base Color'])
    if glow: l.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    if bump:
        t2 = n.new('ShaderNodeTexImage'); t2.image = bump; l.new(src, t2.inputs[0])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .7; bp.inputs['Distance'].default_value = .05
        l.new(t2.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m


def grainy(m, dark, light, scale, stretch, bump=.3):
    """Wood or stone streaks on an existing material."""
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    c, mp, t, r, bp = (n.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'ValToRGB', 'Bump'))
    mp.inputs['Scale'].default_value = stretch
    t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8; t.inputs['Distortion'].default_value = 1
    r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7
    r.color_ramp.elements[0].color = (*dark, 1); r.color_ramp.elements[1].color = (*light, 1)
    bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .03
    l.new(c.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs['Vector'])
    l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    l.new(t.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m


def mesh(name, v, f, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f)
    if smooth: me.shade_smooth()
    if mat: me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def sheet(x, y, w, h, z, mat):
    o = mesh('sheet', [P(x, y + h, z), P(x + w, y + h, z), P(x + w, y, z), P(x, y, z)], [(0, 1, 2, 3)], mat, False)
    uv = o.data.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    return o


def block(x, y, w, h, z, depth, mat, bevel=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x + w / 2, y + h / 2, z))
    o = bpy.context.object; o.scale = (w * S, h * S, depth * S); bpy.ops.object.transform_apply(location=False, rotation=False)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel * S; b.segments = 4
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o


def tube(points, r, mat, closed=False, kind='POLY'):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; s = c.splines.new(kind)
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = closed
    if kind == 'NURBS': s.use_endpoint_u = True; s.order_u = 4; s.resolution_u = 12
    c.bevel_depth = r * S; c.bevel_resolution = 6; c.use_fill_caps = True; c.materials.append(mat)
    return link(bpy.data.objects.new('t', c))


def rope(points, r, mat, turns=.16):
    """Three twisted strands along a line of points."""
    pts = [Vector(p) for p in points]; dense = []
    for a, b in zip(pts, pts[1:]):
        n = max(2, int((b - a).length / S / 2.2)); dense += [a.lerp(b, i / n) for i in range(n)]
    dense.append(pts[-1])
    for k in range(3):
        line = []
        for i, p in enumerate(dense):
            d = (dense[min(i + 1, len(dense) - 1)] - dense[max(i - 1, 0)]).normalized()
            u = d.cross(Vector((0, 0, 1))); u = u.normalized() if u.length > .01 else Vector((1, 0, 0)); v = d.cross(u)
            a = i * turns * 2.2 + k * math.tau / 3
            line.append(p + (u * math.cos(a) + v * math.sin(a)) * r * .52 * S)
        tube(line, r * .58, mat)


def sphere(x, y, z, r, mat, seg=64):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * S, location=P(x, y, z), segments=seg, ring_count=seg // 2)
    bpy.ops.object.shade_smooth(); o = bpy.context.object; o.data.materials.append(mat); return o


def ring(x, y, z, r, thick, mat, face=True):
    bpy.ops.mesh.primitive_torus_add(major_radius=r * S, minor_radius=thick * S, location=P(x, y, z), major_segments=72, minor_segments=16,
                                     rotation=(0, 0, 0) if face else (math.pi / 2, 0, 0))
    bpy.ops.object.shade_smooth(); o = bpy.context.object; o.data.materials.append(mat); return o


def lamp(kind, loc, power, colour, size=1.0, at=(0, 0, 0)):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = colour
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    o = link(bpy.data.objects.new('l', l)); o.location = loc
    o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o


def sky(colour, strength):
    w = bpy.data.worlds.new('w'); scene.world = w
    try: w.use_nodes = True
    except Exception: pass
    b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*colour, 1); b.inputs[1].default_value = strength


def fbm(h, w, base, octaves=5, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); amp = 1
    yy, xx = np.mgrid[0:h, 0:w]
    for k in range(octaves):
        n = base * 2 ** k; g = r.random((n + 2, n + 2))
        y = yy / h * n; x = xx / w * n; yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        o += amp * ((g[yi, xi] * (1 - fx) + g[yi, xi + 1] * fx) * (1 - fy) + (g[yi + 1, xi] * (1 - fx) + g[yi + 1, xi + 1] * fx) * fy)
        amp *= .5
    return (o - o.min()) / (o.max() - o.min())


def shades(t, stops):
    return np.stack([np.interp(t, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)], -1)


# ── Marbles: a painted swirl inside clear glass ──────────────────────────────
def paint(kind):
    N = 512; v, u = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]
    w1, w2 = fbm(N, N, 3, 4, 11) - .5, fbm(N, N, 3, 4, 12) - .5
    x, y = u + .20 * w1, v + .20 * w2
    r, a = np.hypot(x, y), np.arctan2(y, x); fine = fbm(N, N, 9, 4, 3)
    wave = lambda t: .5 + .5 * np.sin(t)
    if kind == 'r':     # two-armed whirl
        t = wave(2 * a + 6.5 * r + 1.2 * w1); c = [(0, (.16, 0, .004)), (.45, (.75, .008, .008)), (.74, (1, .06, .015)), (.87, (1, .42, .08)), (.95, (1, .88, .62)), (1, (1, .95, .8))]
    elif kind == 'b':   # rings
        t = wave(13 * r + 1.0 * w2 - .6); c = [(0, (0, .02, .20)), (.45, (0, .11, .72)), (.72, (.01, .32, 1)), (.88, (.25, .75, 1)), (1, (.9, 1, 1))]
    elif kind == 'g':   # three leaves
        t = wave(3 * a + 1.6 * r + 1.0 * w1) * np.clip(r * 3, 0, 1) ** .5; c = [(0, (0, .06, .015)), (.45, (0, .33, .03)), (.72, (.05, .72, .05)), (.87, (.55, 1, .10)), (1, (.95, 1, .65))]
    elif kind == 'a':   # leopard spots
        pts = [(0, 0)] + [(.52 * math.cos(k * math.tau / 6 + .3), .52 * math.sin(k * math.tau / 6 + .3)) for k in range(6)]
        d = np.min([np.hypot(x - px, y - py) for px, py in pts], 0); t = np.clip((d - .10) / .24, 0, 1)
        c = [(0, (.16, .02, 0)), (.18, (.30, .05, 0)), (.34, (.80, .17, 0)), (.6, (.95, .34, 0)), (1, (1, .50, .0))]
    elif kind == 'p':   # burst
        t = np.clip(1.15 - r * (1.0 + 1.5 * np.abs(np.sin(2.5 * a + .6))), 0, 1); c = [(0, (.05, .002, .14)), (.25, (.22, .01, .50)), (.5, (.48, .03, .85)), (.72, (.86, .20, 1)), (.9, (1, .75, 1)), (1, (1, .95, 1))]
    else:               # bands
        t = wave(9 * (y * .95 + x * .3) + 1.2 * w1); c = [(0, (.0, .16, .17)), (.28, (.0, .45, .45)), (.45, (.55, .95, .90)), (1, (.98, 1, .97))]
    rgb = shades(np.clip(t + .16 * (fine - .5), 0, 1), c)
    lift = np.clip(.62 + .55 * (u + v) * .7 + .25 * fine, .28, 1.5)     # light gathers opposite the lamp
    return np.clip(rgb * lift[..., None], 0, 1)


INNER = {k: textured('in' + k, picture('m' + k, paint(k)), 'Object', scale=71 / 2 / 25 * 1.0, glow=.72 if k == 'a' else .95, rough=.35) for k in 'rbgapt'}
GLASS = material('glass', (1, 1, 1), 0.0, IOR=1.46, Transmission_Weight=1.0)
LIGHT = dict(r=(1, .05, .02), b=(.02, .25, 1), g=(.05, .9, .08), a=(1, .5, .02), p=(.5, .05, 1), t=(.5, 1, .92))


def marble(k, x, y, z=0, r=31.5, turn=0.0):
    sphere(x, y, z, r, GLASS, 96)
    o = sphere(x, y, z, r * .80, INNER[k]); o.rotation_euler.z = turn
    o.data.transform(__import__('mathutils').Matrix.Scale(31.5 / r, 4)); o.scale = (r / 31.5,) * 3


cells = [(k, BX + CELL * (c + .5), BY + CELL * (r + .5), r, c) for r, row in enumerate(BOARD) for c, k in enumerate(row)]


def text(body, x, y, z, size, font, mat, deep=2, align='CENTER'):
    c = bpy.data.curves.new('x', 'FONT'); c.body = body; c.size = size * S; c.align_x = align
    c.font = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../docs/mockups/fonts', font))
    c.extrude = deep * S; c.bevel_depth = .7 * S; c.bevel_resolution = 3; c.materials.append(mat)
    o = link(bpy.data.objects.new('x', c)); o.location = P(x, y, z); return o


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'world_{world_name}.py'), encoding='utf-8').read())
scene.render.filepath = os.path.abspath(out)
bpy.ops.render.render(write_still=True)
