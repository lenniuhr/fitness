# Step 1 of the stretch pictures: one smooth body with joints, made from the skin
# of the Z-Anatomy model (see ../icons/README.md for the model and its licence).
#
#   blender -b --disable-autoexec tools/icons/source/Startup.blend --python tools/stretches/body.py
#
# Output: tools/icons/source/cache/stretch-body.blend, git-ignored like the model.

import math
import os
import re

import bmesh
import bpy
import mathutils
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "icons", "source", "cache", "stretch-body.blend")
V = mathutils.Vector

# In the model the arms hang down and touch the sides. They are lifted before the
# surface is closed, or arm and side would become one and tear along in a pose.
LIFT = math.radians(40)
SHOULDER = (0.168, 0.025, 1.385)
ARM = re.compile(r"of arm|of elbow|of forearm|rachial|ubital|of wrist|Deltoid region|oveola|Palm|hand|bicipital")
# Hair and nails would be loose parts, and the figure is a neutral mannequin.
LEAVE_OUT = re.compile(r"\.[jg]$|[Hh]air|lashes|Nail|onyx|brow|Urogenital")


def neighbours_mean(values, edges, count):
    total = np.zeros_like(values)
    np.add.at(total, edges[:, 0], values[edges[:, 1]])
    np.add.at(total, edges[:, 1], values[edges[:, 0]])
    return total / (count if values.ndim == 1 else count[:, None])


def lifted(point, side, amount=1.0):
    pivot = V((SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]))
    return pivot + mathutils.Matrix.Rotation(-LIFT * side * amount, 3, "Y") @ (V(point) - pivot)


def skin():
    """All skin regions welded into one mesh, with the arms lifted."""
    bm = bmesh.new()
    bm.verts.layers.float.new("arm")
    for o in list(bpy.data.collections["9: Regions of human body"].all_objects):
        if o.type != "MESH" or not len(o.data.polygons) or LEAVE_OUT.search(o.name):
            continue
        piece = bmesh.new()
        piece.from_mesh(o.data)
        piece.transform(o.matrix_world)
        arm = piece.verts.layers.float.new("arm")
        for v in piece.verts:
            v[arm] = 1.0 if ARM.search(o.name) else 0.0
        me = bpy.data.meshes.new("piece")
        piece.to_mesh(me)
        piece.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    arm = bm.verts.layers.float["arm"]
    weight = np.array([v[arm] for v in bm.verts])
    edges = np.array([[e.verts[0].index, e.verts[1].index] for e in bm.edges])
    count = np.bincount(edges.ravel(), minlength=len(weight)).clip(1)
    for _ in range(45):
        weight = 0.5 * weight + 0.5 * neighbours_mean(weight, edges, count)
    for v in bm.verts:
        v.co = lifted(v.co, 1 if v.co.x > 0 else -1, weight[v.index])
    me = bpy.data.meshes.new("Body")
    bm.to_mesh(me)
    bm.free()
    return me


def closed(body):
    """An even, closed surface, without the small shells left inside."""
    m = body.modifiers.new("remesh", "REMESH")
    m.mode, m.voxel_size = "VOXEL", 0.0035
    me = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    body.modifiers.clear()
    body.data = me
    bm = bmesh.new()
    bm.from_mesh(me)
    seen, islands = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        seen.add(v)
        todo, island = [v], []
        while todo:
            at = todo.pop()
            island.append(at)
            for e in at.link_edges:
                other = e.other_vert(at)
                if other not in seen:
                    seen.add(other)
                    todo.append(other)
        islands.append(island)
    islands.sort(key=len)
    bmesh.ops.delete(bm, geom=[v for island in islands[:-1] for v in island], context="VERTS")
    bm.to_mesh(me)
    bm.free()


def ramp(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def soften(me):
    """Calm skin all over, and more where detail distracts from the pose."""
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    edges = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", edges)
    edges = edges.reshape(-1, 2)
    count = np.bincount(edges.ravel(), minlength=n).clip(1)
    x, y, z = co.T.copy()
    hands = ramp(abs(x), 0.46, 0.50)
    face = ramp(z, 1.47, 1.51) * ramp(-y, 0.0, 0.04)
    groin = ramp(0.1 - abs(x), 0, 0.04) * ramp(z, 0.70, 0.76) * ramp(-z, -0.95, -0.90)
    trunk = ramp(0.19 - abs(x), 0, 0.04) * ramp(z, 0.76, 0.84) * ramp(-z, -1.42, -1.36)
    for weight, rounds in ((1 - 0.8 * hands, 8), (face, 90), (groin, 140), (trunk, 30)):
        for _ in range(rounds):
            co += (neighbours_mean(co, edges, count) - co) * 0.6 * weight[:, None]
    me.vertices.foreach_set("co", co.astype(np.float32).ravel())
    me.update()
    # Where each point was while standing, so the shorts stay in place in every pose.
    me.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", co.astype(np.float32).ravel())


# Joints in metres, taken from the bones of the model: start, end, parent.
JOINTS = {
    "pelvis": ((0, 0.035, 0.87), (0, 0.035, 0.985), None),
    "lumbar": ((0, 0.035, 0.985), (0, 0.035, 1.13), "pelvis"),
    "thorax": ((0, 0.035, 1.13), (0, 0.04, 1.28), "lumbar"),
    "chest": ((0, 0.04, 1.28), (0, 0.03, 1.43), "thorax"),
    "neck": ((0, 0.03, 1.43), (0, 0.012, 1.54), "chest"),
    "head": ((0, 0.012, 1.54), (0, 0, 1.70), "neck"),
}
# The left side; the right side is its mirror image.
LIMBS = {
    "clav": ((0.02, 0.02, 1.405), (0.16, 0.025, 1.39), "chest"),
    "upper": (SHOULDER, (0.224, 0.038, 1.10), "clav"),
    "fore": ((0.224, 0.038, 1.10), (0.262, -0.012, 0.858), "upper"),
    "hand": ((0.262, -0.012, 0.858), (0.283, -0.055, 0.70), "fore"),
    "thigh": ((0.083, 0.012, 0.865), (0.078, 0.035, 0.44), "pelvis"),
    "shin": ((0.078, 0.035, 0.44), (0.075, 0.035, 0.07), "thigh"),
    "foot": ((0.075, 0.035, 0.07), (0.10, -0.06, 0.02), "shin"),
    "toe": ((0.10, -0.06, 0.02), (0.112, -0.125, 0.012), "foot"),
}


def skeleton():
    joints = dict(JOINTS)
    for suffix, side in ((".l", 1), (".r", -1)):
        for name, (start, end, parent) in LIMBS.items():
            start, end = ((p[0] * side, p[1], p[2]) for p in (start, end))
            if name in ("upper", "fore", "hand"):
                start, end = lifted(start, side), lifted(end, side)
            joints[name + suffix] = (start, end, parent if parent in JOINTS else parent + suffix)
    data = bpy.data.armatures.new("Joints")
    o = bpy.data.objects.new("Joints", data)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (start, end, parent) in joints.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = start, end
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return o


def connect(body, joints):
    """Blender decides how much each joint moves each point."""
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    joints.select_set(True)
    bpy.context.view_layer.objects.active = joints

    def scale(factor):
        for o in (body, joints):
            o.scale = (factor,) * 3
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    # On a mesh this fine it finds no solution at life size.
    scale(10)
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    body.parent = None
    scale(0.1)
    loose = sum(1 for v in body.data.vertices if not v.groups)
    if loose:
        raise RuntimeError(f"{loose} points follow no joint")
    # The thighs stop pulling at the waist, so a bent hip keeps its shape.
    index = {g.name: g.index for g in body.vertex_groups}
    thighs = (index["thigh.l"], index["thigh.r"])
    for v in body.data.vertices:
        keep = 1 - min(1, max(0, (v.co.z - 0.86) / 0.10))
        moved = 0
        for g in v.groups:
            if keep < 1 and g.group in thighs:
                moved += g.weight * (1 - keep)
                g.weight *= keep
        if moved:
            body.vertex_groups["pelvis"].add([v.index], moved, "ADD")


def main():
    body = bpy.data.objects.new("Body", skin())
    scene = bpy.data.scenes.new("stretches")
    scene.collection.objects.link(body)
    bpy.context.window.scene = scene
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    closed(body)
    soften(body.data)
    for s in list(bpy.data.scenes):
        if s != scene:
            bpy.data.scenes.remove(s)
    for o in list(bpy.data.objects):
        if o != body:
            bpy.data.objects.remove(o)
    for _ in range(3):
        bpy.ops.outliner.orphans_purge(do_recursive=True)
    connect(body, skeleton())
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT))
    print(f"STRETCHES body: {len(body.data.vertices)} points")


main()
