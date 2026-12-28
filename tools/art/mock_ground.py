# Renders the mockup backgrounds (walnut tray or sand) at 390x844, 2x.
#   blender -b -P tools/art/mock_ground.py -- <tray|teela> <game|menu> <title mask.png or -> <output.webp>
# The title mask is white letters on black, 780x1688. It is pressed into the surface.
# Menus use tools/art/mock-title-tray.png or mock-title-teela.png (browser screenshots of the
# title in Young Serif / Rakkas). With "-" the menu has no visible title.
import bpy, math, sys, os
import numpy as np
from mathutils import Vector

world_name, screen, mask_path, out = sys.argv[sys.argv.index('--') + 1:][:4]
W, H, Q = 390, 844, 2                      # screen size and mesh points per pixel
CELL, BX, BY, COLS, ROWS, MAIN = 71, 17.5, 150, 5, 9, 4
PLATES = [(24, 470, 342, 104), (24, 588, 342, 104)]  # mode buttons on the menu: x, y, w, h
tray = world_name == 'tray'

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
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = W * 2, H * 2
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 80

# ── Height map, in screen pixels ─────────────────────────────────────────────
nx, ny = W * Q + 1, H * Q + 1
X, Y = np.meshgrid(np.linspace(0, W, nx), np.linspace(0, H, ny))
Z = np.zeros_like(X); metal = np.zeros_like(X); paint = np.zeros_like(X); damp = np.zeros_like(X)
rng = np.random.default_rng(7)
smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))


def box(x, y, w, h, r):
    """Signed distance to a rounded rectangle (negative inside)."""
    qx = np.abs(X - x - w / 2) - w / 2 + r; qy = np.abs(Y - y - h / 2) - h / 2 + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def plank(p):
    """Old painted door wood. In this world the 'metal' mask means painted wood."""
    global Z, metal
    inside = smooth(-box(*p, 5) / 1.2)
    Z = Z + 7 * inside; metal = np.maximum(metal, inside)
    for k in range(1, 4):
        Z = Z - 2.5 * np.exp(-((Y - p[1] - k * p[3] / 4) / 1.1) ** 2) * inside


if screen == 'game':
    bw, bh = CELL * COLS, CELL * ROWS
    if tray:
        Z -= 9 * smooth(-box(BX - 5, BY - 5, bw + 10, bh + 10, 16) / 5)
        ch = box(BX - 11, BY + MAIN * CELL, bw + 22, CELL, 7)
        metal = smooth(-ch / .8)
        Z = np.where(ch < 0, -9 + 7 * smooth((ch + 6) / 3), Z)
    else:
        d = box(BX - 4, BY - 4, bw + 8, bh + 8, 14)
        Z += 2.4 * np.exp(-((d - 5) / 3.0) ** 2) - 3.0 * np.exp(-(d / 2.2) ** 2)
        ch = box(BX - 1, BY + MAIN * CELL + 1, bw + 2, CELL - 2, 10)
        damp = smooth(-ch / 5)
        paint = np.exp(-(ch / 1.7) ** 2) * (0.55 + 0.45 * rng.random(X.shape))
    for r in range(ROWS):
        for c in range(COLS):
            j = (0, 0) if tray else rng.uniform(-1.2, 1.2, 2)
            d = np.hypot(X - BX - (c + .5) * CELL - j[0], Y - BY - (r + .5) * CELL - j[1])
            rad = 31
            Z -= (11 if tray else 9) * np.sqrt(np.clip(1 - (d / rad) ** 2, 0, 1))
            if not tray: Z += 1.6 * np.exp(-((d - rad - 1) / 2.4) ** 2)
    if not tray:                                        # painted board that carries the score
        HEADER = (12, 14, 366, 88)
        plank(HEADER)
else:
    for p in PLATES:
        if tray:
            d = box(*p, 12)
            Z -= 7 * smooth(-d / 4)
            rim = np.exp(-((d + 1) / 2.2) ** 4); metal = np.maximum(metal, rim); Z += 6 * rim
        else:
            plank(p)
        d = np.hypot(X - p[0] - 52, Y - p[1] - p[3] / 2)  # hollow where the mode's marble sits
        Z -= 10 * np.sqrt(np.clip(1 - (d / 33) ** 2, 0, 1))
    if mask_path != '-':
        img = bpy.data.images.load(os.path.abspath(mask_path))
        iw, ih = img.size
        a = np.array(img.pixels[:], dtype=np.float32).reshape(ih, iw, 4)[::-1, :, 0]
        t = a[np.clip((Y * ih / H).astype(int), 0, ih - 1), np.clip((X * iw / W).astype(int), 0, iw - 1)]
        if tray:
            metal = np.maximum(metal, smooth((t - .4) * 5)); Z += 2.6 * smooth(t)
        else:                                           # finger strokes: groove with a pushed-up lip
            k = np.exp(-np.linspace(-2, 2, 13) ** 2); k /= k.sum()
            blur = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, t)
            blur = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, blur)
            Z -= 8 * blur; Z += 9 * blur * (1 - blur); damp = np.maximum(damp, .8 * blur)

if not tray:                                            # wind ripples and lumps
    bare = 1 - metal
    for _ in range(26):
        a = rng.uniform(0, math.tau); f = rng.uniform(.015, .10)
        Z += bare * .05 / f ** .9 * .18 * np.sin((X * math.cos(a) + Y * math.sin(a)) * f + rng.uniform(0, 6))

S = 1 / CELL
co = np.stack([(X - W / 2) * S, (H / 2 - Y) * S, Z * S], -1).reshape(-1, 3)
idx = np.arange(nx * ny).reshape(ny, nx)
faces = np.stack([idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:], idx[:-1, :-1]], -1).reshape(-1, 4)
me = bpy.data.meshes.new('g')
me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel().astype(np.float32))
me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel().astype(np.int32))
me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, 4, dtype=np.int32))
me.update(calc_edges=True)
for name, v in (('metal', metal), ('paint', paint), ('damp', damp)):
    me.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', v.ravel().astype(np.float32))
me.shade_smooth()
ground = bpy.data.objects.new('g', me); scene.collection.objects.link(ground)

# ── Materials ────────────────────────────────────────────────────────────────
mat = bpy.data.materials.new('m')
try: mat.use_nodes = True
except Exception: pass
me.materials.append(mat)
n, l = mat.node_tree.nodes, mat.node_tree.links
bsdf = n['Principled BSDF']


def node(kind, **inputs):
    x = n.new('ShaderNode' + kind)
    for k, v in inputs.items(): x.inputs[k.replace('_', ' ')].default_value = v
    return x


def attr(name):
    a = n.new('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs['Fac']


def ramp(src, stops):
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    for i, (p, c) in enumerate(stops):
        x = e[i] if i < 2 else e.new(p)
        x.position = p; x.color = (*c, 1)
    l.new(src, r.inputs[0]); return r.outputs[0]


def mix(fac, a, b):
    m = n.new('ShaderNodeMixRGB'); l.new(fac, m.inputs[0])
    for i, v in ((1, a), (2, b)):
        if isinstance(v, tuple): m.inputs[i].default_value = (*v, 1)
        else: l.new(v, m.inputs[i])
    return m.outputs[0]


def noise(scale, stretch=(1, 1, 1), detail=6, distortion=0.0):
    c = n.new('ShaderNodeTexCoord'); m = n.new('ShaderNodeMapping')
    m.inputs['Scale'].default_value = stretch
    t = node('TexNoise', Scale=scale, Detail=detail, Distortion=distortion)
    l.new(c.outputs['Object'], m.inputs[0]); l.new(m.outputs[0], t.inputs['Vector'])
    return t.outputs[0]


bump = node('Bump', Strength=0.25, Distance=0.02)
if tray:
    grain = noise(1.5, (2.6, .22, 1), 9, 1.4)
    wood = ramp(grain, [(.30, (.022, .008, .004)), (.72, (.125, .047, .020)), (.5, (.062, .022, .010))])
    pores = ramp(noise(16, (7, .35, 1), 3), [(.42, (.55, .55, .55)), (.56, (1, 1, 1))])
    m = n.new('ShaderNodeMixRGB'); m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = 1
    l.new(wood, m.inputs[1]); l.new(pores, m.inputs[2])
    brass = ramp(noise(3, (1, 9, 1), 5), [(.3, (.40, .22, .06)), (.7, (.62, .38, .13))])
    l.new(mix(attr('metal'), m.outputs[0], brass), bsdf.inputs['Base Color'])
    l.new(attr('metal'), bsdf.inputs['Metallic'])
    bsdf.inputs['Roughness'].default_value = .40
    l.new(noise(16, (7, .35, 1), 3), bump.inputs['Height'])
else:
    sand = ramp(noise(3, detail=8), [(.3, (.42, .24, .10)), (.7, (.58, .37, .17))])
    grit = ramp(noise(95, detail=2), [(.36, (.55, .5, .45)), (.55, (1, 1, 1))])
    m = n.new('ShaderNodeMixRGB'); m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = .8
    l.new(sand, m.inputs[1]); l.new(grit, m.inputs[2])
    c = mix(attr('damp'), m.outputs[0], (.15, .075, .035))
    c = mix(attr('paint'), c, (.92, .90, .84))
    door = ramp(noise(5, (.25, 5, 1), 8, .6), [(.36, (.10, .055, .03)), (.47, (.035, .15, .16)), (.7, (.05, .21, .215))])
    l.new(mix(attr('metal'), c, door), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .92
    l.new(noise(70, detail=3), bump.inputs['Height'])
    bump.inputs['Strength'].default_value = .5
l.new(bump.outputs[0], bsdf.inputs['Normal'])

# ── Light and camera ─────────────────────────────────────────────────────────
sun = bpy.data.lights.new('s', 'SUN')
sun.energy = 3.6 if tray else 4.6
sun.angle = math.radians(9 if tray else 2.5)
sun.color = (1, .82, .62) if tray else (1, .88, .70)
so = bpy.data.objects.new('s', sun)
so.rotation_euler = Vector((1, -.8, -.95 if tray else -1.05)).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(so)
if tray:                                                # window reflection for the brass
    a = bpy.data.lights.new('a', 'AREA'); a.energy = 420; a.size = 7; a.color = (1, .85, .68)
    ao = bpy.data.objects.new('a', a); ao.location = (-5, 6, 7)
    ao.rotation_euler = (-ao.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(ao)
else:                                                   # roof poles overhead: only their shade is seen
    for y in ((3.3, 4.2, 5.1, 6.0) if screen == 'game' else (3.9, 4.8, 5.7, 6.6)):
        bpy.ops.mesh.primitive_cylinder_add(radius=.2, depth=24, location=(-2, y + 2.2, 3), rotation=(0, math.pi / 2, .16))
        bpy.context.object.visible_camera = False
w = bpy.data.worlds.new('w'); scene.world = w
try: w.use_nodes = True
except Exception: pass
w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .36, .34, 1) if tray else (.50, .58, .72, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .45 if tray else .55

cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * S; cam.location = (0, 0, 20)
scene.collection.objects.link(cam); scene.camera = cam
scene.render.filepath = os.path.abspath(out)
bpy.ops.render.render(write_still=True)
