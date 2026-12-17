# Step 3 of the stretch pictures: bends the body into the poses and renders them.
#
#   blender -b --disable-autoexec tools/icons/source/cache/stretch-body.blend --python tools/stretches/render.py
#
# Names after "--" render only those poses. Output: src/assets/stretches/.

import math
import os
import sys

import bpy
import mathutils
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "assets", "stretches")
sys.path.insert(0, HERE)
from poses import POSES  # noqa: E402

V, M = mathutils.Vector, mathutils.Matrix
SIZE = 900
SKIN, SHORTS, GROUND = (0.115, 0.56, 0.25), (0.012, 0.10, 0.055), (0.05, 0.075, 0.10, 1)
# The two-part limbs: the part that is aimed, and the one that follows.
LOWER = {"upper": "fore", "thigh": "shin"}

body, joints = bpy.data.objects["Body"], bpy.data.objects["Joints"]
bones = joints.data.bones
scene = bpy.context.scene


def in_order():
    """Parents first, and the legs before the arms, which may reach for a foot."""
    found = []

    def walk(bone):
        found.append(bone)
        for child in bone.children:
            walk(child)

    walk(bones["pelvis"])
    return sorted(found, key=lambda b: 0 if b.name == "pelvis" else 1 if b.name.split(".")[0] in ("thigh", "shin", "foot", "toe") else 2)


def world(direction, side):
    """From (outwards, forwards, up) to Blender's axes, where forwards is -y."""
    return V((direction[0] * side, -direction[1], direction[2]))


def reach(start, goal, pole, first, second):
    """The directions of both parts of a limb that has to end at a point."""
    way = goal - start
    length = min(way.length, (first + second) * 0.998)
    way.normalize()
    bend = (pole - way * pole.dot(way)).normalized()
    cos = (first * first + length * length - second * second) / (2 * first * length)
    middle = start + way * first * cos + bend * first * math.sqrt(max(0, 1 - cos * cos))
    return middle - start, start + way * length - middle


def bend(pose):
    turned, ends, follow = {}, {}, {}
    pelvis = bones["pelvis"]
    for bone in in_order():
        name, _, suffix = bone.name.partition(".")
        side = -1 if suffix == "r" else 1
        suffix = "." + suffix if suffix else ""

        def given(prefix=""):
            return pose.get(prefix + bone.name, pose.get(prefix + name))

        parent = turned[bone.parent.name] if bone.parent else M.Identity(3)
        if not bone.parent:
            start = bone.head_local.copy()
        elif name == "thigh":
            # The hips hang on the start of the pelvis, not on its end.
            start = pelvis.head_local + turned["pelvis"] @ (bone.head_local - pelvis.head_local)
        else:
            start = ends[bone.parent.name] + parent @ (bone.head_local - bone.parent.tail_local)

        direction = follow.get(bone.name)
        target = given("ik_")
        if target:
            origin, offset, pole = target
            lower = bones[LOWER[name] + suffix]
            goal = ends[origin if origin in ends else origin + suffix] + world(offset, side)
            direction, follow[lower.name] = reach(start, goal, world(pole, side), bone.length, lower.length)
        elif direction is None and given():
            direction = world(given(), side)

        now = parent
        if direction is not None:
            direction = direction.normalized()
            now = (parent @ (bone.tail_local - bone.head_local)).rotation_difference(direction).to_matrix() @ parent
            now = M.Rotation(math.radians((given("twist_") or 0) * side), 3, direction) @ now
        turned[bone.name] = now
        ends[bone.name] = start + now @ (bone.tail_local - bone.head_local)
        joints.pose.bones[bone.name].matrix = M.Translation(start) @ (now @ bone.matrix_local.to_3x3()).to_4x4()
        bpy.context.view_layer.update()


def dress():
    """Skin and shorts as one colour per point, by its place while standing."""
    me = body.data
    n = len(me.vertices)
    rest = np.empty(n * 3, np.float32)
    me.attributes["rest"].data.foreach_get("vector", rest)
    x, _, z = rest.reshape(-1, 3).T

    def above(value, edge):
        return 1 / (1 + np.exp(-(value - edge) / 0.0012))

    shorts = (above(z, 0.60) * above(-z, -0.985) * (abs(x) < 0.25))[:, None]
    colour = np.array(SKIN) * (1 - shorts) + np.array(SHORTS) * shorts
    me.color_attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[colour, np.ones(n)].astype(np.float32).ravel())
    m = bpy.data.materials.new("figure")
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.6
    tone = m.node_tree.nodes.new("ShaderNodeVertexColor")
    tone.layer_name = "tone"
    m.node_tree.links.new(tone.outputs[0], shader.inputs["Base Color"])
    me.materials.clear()
    me.materials.append(m)
    me.shade_smooth()


def slab(low, high):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = "prop"
    o.location = (V(low) + V(high)) / 2
    o.scale = V(high) - V(low)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    edge = o.modifiers.new("edge", "BEVEL")
    edge.width, edge.segments = 0.012, 4
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = GROUND
    shader.inputs["Roughness"].default_value = 0.9
    o.data.materials.append(m)


def studio():
    r = scene.render
    r.engine = "BLENDER_EEVEE"
    r.resolution_x = r.resolution_y = SIZE
    r.film_transparent = True
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    data = bpy.data.cameras.new("camera")
    data.type = "ORTHO"
    camera = bpy.data.objects.new("camera", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"]
    sky.inputs[0].default_value = (0.75, 0.9, 1, 1)
    sky.inputs[1].default_value = 0.55
    # The lights hang on the camera, so every pose is lit the same way.
    for energy, rotation, softness in ((3.0, (-0.75, -0.55, 0), 0.5), (1.4, (0.5, 2.6, 0), 0.3)):
        light = bpy.data.lights.new("light", "SUN")
        light.energy, light.angle = energy, softness
        o = bpy.data.objects.new("light", light)
        scene.collection.objects.link(o)
        o.parent, o.rotation_euler = camera, rotation
    return camera


def save_cropped(path, target):
    """Cuts off the empty edge, so every picture fills the place it gets in the app."""
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    os.remove(path)
    px = px.reshape(h, w, 4)
    rows, cols = np.nonzero(px[..., 3].max(1) > 0.02)[0], np.nonzero(px[..., 3].max(0) > 0.02)[0]
    px = px[rows[0] : rows[-1] + 1, cols[0] : cols[-1] + 1]
    out = bpy.data.images.new("out", px.shape[1], px.shape[0], alpha=True)
    out.pixels.foreach_set(px.ravel())
    out.filepath_raw, out.file_format = target, "WEBP"
    out.save(quality=86)
    return px.shape[1], px.shape[0]


def main():
    only = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    body.modifiers[0].use_deform_preserve_volume = True
    smooth = body.modifiers.new("smooth", "CORRECTIVE_SMOOTH")
    smooth.iterations, smooth.smooth_type = 12, "LENGTH_WEIGHTED"
    dress()
    camera = studio()
    os.makedirs(OUT, exist_ok=True)
    for name in only or POSES:
        pose = POSES[name]
        bend(pose)
        me = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        low, high = co.reshape(-1, 3).min(0), co.reshape(-1, 3).max(0)
        for o in [o for o in bpy.data.objects if o.name.startswith("prop")]:
            bpy.data.objects.remove(o)
        floor, front, back = low[2], low[1], high[1]
        half = max(0.42, abs(low[0]) + 0.08, abs(high[0]) + 0.08)
        if pose.get("wall"):
            slab((-0.42, front - 0.05, floor - 0.02), (0.42, front - 0.002, floor + 1.75))
            front, high[2] = front - 0.05, max(high[2], floor + 1.75)
        slab((-half, front - 0.04, floor - 0.025), (half, back + 0.10, floor + 0.002))
        around, up = math.radians(pose["view"]), math.radians(pose.get("tilt", 6))
        towards = V((math.sin(around) * math.cos(up), -math.cos(around) * math.cos(up), math.sin(up)))
        camera.location = V((0, (front + back) / 2, (floor + high[2]) / 2)) + towards * 8
        camera.rotation_euler = (-towards).to_track_quat("-Z", "Y").to_euler()
        camera.data.ortho_scale = max(back - front, high[2] - floor, 2 * half if half > 0.42 else 0) * 1.35
        scene.render.filepath = os.path.join(OUT, name + ".png")
        bpy.ops.render.render(write_still=True)
        size = save_cropped(scene.render.filepath, os.path.join(OUT, name + ".webp"))
        print(f"STRETCHES {name}: {size[0]} x {size[1]}")


main()
