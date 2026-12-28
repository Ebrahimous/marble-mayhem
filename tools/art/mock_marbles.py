# Renders the six mockup marbles (glass, with a different shape inside each).
#   blender -b -P tools/art/mock_marbles.py -- <tray|teela|tin> <output folder>
# To recolour a marble, edit MARBLES below and run it again.
import bpy, math, sys, os
from mathutils import Vector

light_set, out = sys.argv[sys.argv.index('--') + 1:][:2]
SIZE = 240  # pixels: a 71px cell on a 3x phone screen is 213

# name: (glass colour, shape colour, shape)
MARBLES = {
    'red':    ((0.88, 0.02, 0.015), (1.0, 0.95, 0.88), 'eye'),
    'blue':   ((0.01, 0.38, 0.96), (0.80, 0.97, 1.0), 'ring'),
    'green':  ((0.05, 0.72, 0.10), (0.92, 1.0, 0.60), 'trefoil'),
    'amber':  ((1.0, 0.82, 0.03), (0.20, 0.03, 0.0), 'dots'),
    'purple': ((0.58, 0.05, 0.88), (1.0, 0.88, 1.0), 'star'),
    'teal':   ((0.80, 0.95, 0.93), (0.0, 0.20, 0.23), 'bands'),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for d in prefs.devices: d.use = True
        scene.cycles.device = 'GPU'
        break
    except Exception:
        pass
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.cycles.transmission_bounces = 12
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 88

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.04
cam.location = (0, 0, 10)
scene.collection.objects.link(cam); scene.camera = cam

world = bpy.data.worlds.new('w'); scene.world = world
try: world.use_nodes = True
except Exception: pass
SKY = {'tray': (0.50, 0.40, 0.32), 'teela': (0.55, 0.62, 0.72), 'tin': (0.6, 0.6, 0.6)}[light_set]
world.node_tree.nodes['Background'].inputs[0].default_value = (*SKY, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.16


def area(loc, size, power, colour, size_y=None):
    l = bpy.data.lights.new('a', 'AREA')
    l.energy = power; l.color = colour; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new('a', l); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)


if light_set == 'tray':      # one warm window, low on the left
    area((-4.0, 3.0, 5.6), 2.6, 520, (1, 0.90, 0.76), 3.4)
    area((4, -3, 3), 3, 60, (0.75, 0.85, 1))
elif light_set == 'teela':   # hard afternoon sun
    area((-4.0, 3.6, 6.5), 1.7, 640, (1, 0.94, 0.84))
    area((3, -4, 4), 4, 90, (1, 0.85, 0.65))
else:                        # shop window: two strips
    area((-3.6, 2.2, 5.6), 1.1, 330, (1, 1, 1), 4.2)
    area((-2.2, 3.4, 6.0), 0.4, 120, (1, 1, 1), 4.2)
    area((4, -3, 3), 3, 80, (1, 1, 1))


def shader(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    return m, m.node_tree.nodes, m.node_tree.links


def flat_mat(name, colour, glow):
    m, n, _ = shader(name)
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = 0.5
    b.inputs['Emission Color'].default_value = (*colour, 1)
    b.inputs['Emission Strength'].default_value = glow
    return m


# A pale floor that only the glass can see, so the marbles look lit from within.
bpy.ops.mesh.primitive_plane_add(size=14)
floor = bpy.context.object
fm = flat_mat('floor', (0.95, 0.92, 0.86), 0.0)
floor.data.materials.append(fm)
fn, fl = fm.node_tree.nodes, fm.node_tree.links      # brighter on the side away from the lamp
co, mp, gr, rp = (fn.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexGradient', 'ValToRGB'))
gr.gradient_type = 'SPHERICAL'
mp.inputs['Location'].default_value = (-0.32, 0.36, 0)
mp.inputs['Scale'].default_value = (0.75, 0.75, 0.75)
rp.color_ramp.elements[0].color = (0.10, 0.10, 0.10, 1); rp.color_ramp.elements[1].color = (2.6, 2.6, 2.6, 1)
fl.new(co.outputs['Object'], mp.inputs[0]); fl.new(mp.outputs[0], gr.inputs[0]); fl.new(gr.outputs[1], rp.inputs[0])
fl.new(rp.outputs[0], fn['Principled BSDF'].inputs['Emission Color'])
fn['Principled BSDF'].inputs['Emission Strength'].default_value = 1.0
fn['Principled BSDF'].inputs['Base Color'].default_value = (.2, .2, .2, 1)
floor.visible_camera = False


def tube(points, width, height=None, closed=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'
    s = c.splines.new('NURBS' if not closed else 'POLY')
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = closed
    if not closed: s.use_endpoint_u = True; s.order_u = 4
    c.bevel_depth = width; c.bevel_resolution = 6; c.use_fill_caps = True
    o = bpy.data.objects.new('t', c); scene.collection.objects.link(o)
    o.scale.z = height or 0.6; o.location.z = 1
    return o


def ball(x, y, r, z=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, 1 + z), segments=32, ring_count=16)
    bpy.ops.object.shade_smooth()
    return bpy.context.object


def shape(kind):
    pol = lambda a, r, z=0: (r * math.cos(a), r * math.sin(a), z)
    if kind == 'eye':                                   # the classic cat's-eye: one pointed blade
        n, rows = 24, []
        for i in range(n + 1):
            t = i / n * 2 - 1; w = .27 * (1 - t * t) ** .8
            rows += [(w * math.cos(k * math.pi / 4), .60 * t, .5 * w * math.sin(k * math.pi / 4)) for k in range(8)]
        f = [(i * 8 + k, i * 8 + (k + 1) % 8, i * 8 + 8 + (k + 1) % 8, i * 8 + 8 + k) for i in range(n) for k in range(8)]
        me = bpy.data.meshes.new('e'); me.from_pydata(rows, [], f); me.shade_smooth()
        o = bpy.data.objects.new('e', me); scene.collection.objects.link(o)
        o.location.z = 1; o.rotation_euler.z = -.45
        return [o]
    if kind == 'ring':
        return [tube([pol(i / 48 * math.tau, .40) for i in range(48)], .095, closed=True), ball(0, 0, .13)]
    if kind == 'trefoil':
        return [tube([pol(a, .04), pol(a + .25, .25, .08), pol(a + .1, .42, .04), pol(a - .15, .56, -.05)], .15)
                for a in (math.pi / 2 + i * math.tau / 3 for i in range(3))]
    if kind == 'dots':
        return [ball(0, 0, .12)] + [ball(*pol(.3 + i * math.tau / 5, .40)[:2], .115) for i in range(5)]
    if kind == 'star':
        me = bpy.data.meshes.new('s'); v = [(0, 0, .22), (0, 0, -.22)]
        v += [pol(math.pi / 2 + i * math.pi / 4, .60 if i % 2 == 0 else .19) for i in range(8)]
        f = [(0, 2 + i, 2 + (i + 1) % 8) for i in range(8)] + [(1, 2 + (i + 1) % 8, 2 + i) for i in range(8)]
        me.from_pydata(v, [], f); o = bpy.data.objects.new('s', me)
        scene.collection.objects.link(o); o.location.z = 1
        return [o]
    if kind == 'bands':
        return [tube([(-w, y - .1, 0), (-w / 2, y - .05, .05), (w / 2, y + .05, .05), (w, y + .1, 0)], .075)
                for y, w in ((.33, .36), (0, .50), (-.33, .36))]


def glass(colour):
    m, n, l = shader('glass')
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    b.inputs['Roughness'].default_value = 0.0
    b.inputs['IOR'].default_value = 1.45
    b.inputs['Transmission Weight'].default_value = 1.0
    v = n.new('ShaderNodeVolumeAbsorption')
    v.inputs['Color'].default_value = (*colour, 1)
    v.inputs['Density'].default_value = 2.6
    l.new(v.outputs[0], n['Material Output'].inputs['Volume'])
    return m


for name, (body, inner, kind) in MARBLES.items():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, 0, 1), segments=128, ring_count=64)
    bpy.ops.object.shade_smooth()
    s = bpy.context.object; s.data.materials.append(glass(body))
    parts = shape(kind)
    mat = flat_mat('inner', inner, 0.0 if kind == 'dots' else 1.5)
    for p in parts: p.data.materials.append(mat)
    scene.render.filepath = os.path.abspath(os.path.join(out, f'{light_set}-{name}.webp'))
    bpy.ops.render.render(write_still=True)
    for p in parts + [s]: bpy.data.objects.remove(p)
