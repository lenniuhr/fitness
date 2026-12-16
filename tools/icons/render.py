# Step 1 of the muscle icon pipeline: capture the figure from the Z-Anatomy model.
#
#   blender -b --disable-autoexec tools/icons/source/Startup.blend --python tools/icons/render.py
#
# WHY capture instead of render the final look: the style (tone bands, lines,
# colours, crops) is drawn afterwards in 2D by style.py from what this script
# saves per pixel: which object is there, its surface normal, its depth and
# whether it is tendon rather than muscle belly. So
# a style change never needs Blender again, and one capture serves every icon.
#
# Output: tools/icons/source/cache/{front,back}.npz and objects.json. The cache
# is git-ignored like the model; it is rebuilt by running this script.
#
# The model is Z-Anatomy (CC BY-SA 4.0), which derives from BodyParts3D
# (CC BY 4.0). Pictures made from it are derivative works under CC BY-SA 4.0.

import json
import math
import os
import re

import sys

import bmesh
import bpy
import mathutils
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from groups import group_of  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "source", "cache")

# Pixels of the capture. The figure is 1.71 m tall; the frame is 1.8 m tall.
WIDTH, HEIGHT = 2560, 4096
FRAME_HEIGHT_M = 1.8
CENTRE_Z_M = 0.848

# Coverings that would hide the muscles, and parts too small to matter.
SKIP = re.compile(
    r"fascia|bursa|retinaculum|septum|sheath|aponeurosis|platysma|tarsus|ligament|"
    r"iliopectineal arch|tendinous ring|tendinous arch|trochlea",
    re.I,
)


# The one covering that is kept: it is the visible surface of the lower back.
KEEP = re.compile(r"Posterior layer of thoracolumbar fascia")

TENDON_MATERIALS = {"Tendon", "Fascia", "Ligament"}


def figure_objects():
    """The muscle and bone meshes, each with the collection it came from."""
    found = []
    for system, collection in (("muscle", "4: Muscular system"), ("bone", "1: Skeletal system")):
        for o in bpy.data.collections[collection].all_objects:
            if o.type != "MESH" or len(o.data.polygons) == 0:
                continue
            # ".j" and ".g" objects are the atlas's labels and group handles.
            if re.search(r"\.[jg]$", o.name) or (SKIP.search(o.name) and not KEEP.search(o.name)):
                continue
            found.append((system, o))
    return found


# ---------- head, hands and feet ----------
#
# Without skin the head is a skull with face muscles, and hands and feet are
# bones barely wider than the outline. Those parts come from the model's skin
# instead. Its regions are separate pieces, so each part is welded together.

SKIN_PARTS = {
    "Skin head": r"^(Parietal|Frontal|Temporal|Infra-orbital|Occipital|Orbital|Mastoid|Nasal|Zygomatic|Parotideomasseteric|"
    r"Buccal|Oral|Mental) region|^(Nasolabial|Mentolabial) sulcus|^(Philtrum|Tubercle of upper lip|Angle of mouth|Labial commissure)",
    "Skin ear": r"concha|helix|tragus|tragic|auric|scaph|^Triangular fossa",
    "Skin neck": r"^(Sternocleidomastoid region|Lateral region of neck|Submandibular triangle|Submental triangle|Carotid triangle|Muscular triangle)",
    "Skin hand": r"region of wrist|^Radial foveola|^Palm\.|^Dorsum of hand|surfaces of digits of hand",
    "Skin foot": r"region of ankle|retromalleolar region|malleolus\.|of foot\.|^Metatarsal region|^Heel region|^Hallucial eminence|^Sole",
}
# Skin under the thin ends of the limb muscles, so a limb does not shrink to its
# tendons before the hand or foot begins. Part, pattern, height where it stops and
# how deep its upper edge dives under the muscles, so no step shows there.
UNDERLAY = {
    "Skin forearm": (r"(region|border) of forearm|region of wrist", 0.96, 0.003),
    "Skin leg": (r"region of leg", 0.20, 0.016),
}
PAIRED = {"Skin ear", "Skin hand", "Skin foot"}
# Where skin takes over from the muscles, in metres above the floor.
WRIST_Z, ANKLE_Z, JAW_Z, NECK_Z = 0.838, 0.105, 1.50, 1.40
# The Achilles tendon runs on over the skin, down to the heel.
ON_SKIN = re.compile(r"Calcaneal tendon|trapezius")
# Seen straight from the front a foot is only a wedge. Tipping the toes down by
# this angle shows its top. From the back the foot stays level: tipped, the heel
# turns into a lump and hides the end of the Achilles tendon.
FOOT_TILT = math.radians(15)
ANKLE_AXIS = (0.05, 0.09)  # y and z of the joint the foot tips around
# The head of the slim model without hair looks short on the trained body. It
# grows from the jaw: to the sides and the depth by the first, upwards by the second.
HEAD_SCALE = (1.04, 1.09)
# The fingers point forward, so the straight camera sees them too short. Below
# the knuckles they are stretched back to about their real length. Pinky and ring
# finger curl the most, so they get more: distance from the midline, factor.
KNUCKLE_Z = 0.785
FINGER_STRETCH = [(0.232, 1.46), (0.256, 1.36), (0.28, 1.25)]
# The Achilles tendon is lifted this far, so it lies on the skin down to the heel.
ACHILLES_LIFT_M = 0.014


def skin_part(name, sources, below=None, dive=0):
    """One welded mesh in world space from several pieces of skin."""
    bm = bmesh.new()
    for o in sources:
        piece = bmesh.new()
        piece.from_mesh(o.data)
        piece.transform(o.matrix_world)
        me = bpy.data.meshes.new("piece")
        piece.to_mesh(me)
        piece.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0006)
    # Closes the eyes and other small openings, but not the neck, wrist or ankle.
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=26)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if below is not None:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, below), plane_no=(0, 0, 1), clear_outer=True)
        bm.normal_update()
        bottom = min(v.co.z for v in bm.verts)
        for v, n in [(v, v.normal.copy()) for v in bm.verts]:
            v.co -= n * (0.001 + dive * (v.co.z - bottom) / (below - bottom))
    if name == "Skin head":
        # Closed all around, so it can be rebuilt with an even mesh (see reshape).
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if name.startswith(("Skin head", "Skin ear")):
        wide, tall = HEAD_SCALE
        for v in bm.verts:
            v.co = (v.co.x * wide, v.co.y * wide, JAW_Z + (v.co.z - JAW_Z) * tall)
    if name.startswith("Skin hand"):
        for v in bm.verts:
            if v.co.z < KNUCKLE_Z:
                v.co.z = KNUCKLE_Z - (KNUCKLE_Z - v.co.z) * np.interp(abs(v.co.x), *zip(*FINGER_STRETCH))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return bpy.data.objects.new(name, me)


def skin_objects():
    regions = [
        o
        for o in bpy.data.collections["9: Regions of human body"].all_objects
        if o.type == "MESH" and len(o.data.polygons) and not re.search(r"\.[jg]$|[Hh]air|lashes|Nail|onyx", o.name)
    ]
    parts = []
    for name, pattern in SKIN_PARTS.items():
        found = [o for o in regions if re.search(pattern, o.name, re.I if name == "Skin ear" else 0)]
        for side in (".l", ".r") if name in PAIRED else ("",):
            parts.append(("skin", skin_part(name + side, [o for o in found if o.name.endswith(side)])))
    for name, (pattern, below, dive) in UNDERLAY.items():
        for side in (".l", ".r"):
            found = [o for o in regions if re.search(pattern, o.name) and o.name.endswith(side)]
            parts.append(("skin", skin_part(name + side, found, below, dive)))
    return parts


def make_room_for_skin(objects):
    """Drops what the skin replaces and ends the limb muscles at wrist and ankle."""
    kept = []
    for system, o in objects:
        p = world_points(o)
        low, high = p.min(axis=0), p.max(axis=0)
        centre = (low + high) / 2
        limb_end = WRIST_Z if is_arm(centre) else ANKLE_Z
        if not ON_SKIN.search(o.name):
            if centre[2] > JAW_Z or (centre[2] > NECK_Z and max(abs(low[0]), abs(high[0])) < 0.09):
                continue
            if high[2] < limb_end + 0.03:
                continue
            if low[2] < limb_end:
                if o.data.users > 1:
                    o.data = o.data.copy()
                bm = bmesh.new()
                bm.from_mesh(o.data)
                cut = o.matrix_world.inverted() @ mathutils.Vector((0, 0, limb_end))
                up = (o.matrix_world.to_3x3().transposed() @ mathutils.Vector((0, 0, 1))).normalized()
                geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=cut, plane_no=up, clear_inner=True)
                bm.to_mesh(o.data)
                bm.free()
                if not len(o.data.polygons):
                    continue
        kept.append((system, o))
    return kept


def tip_feet(objects, angle):
    y, z = ANKLE_AXIS
    there, back = mathutils.Matrix.Translation((0, y, z)), mathutils.Matrix.Translation((0, -y, -z))
    for _, o in objects:
        if o.name.startswith("Skin foot"):
            o.matrix_world = there @ mathutils.Matrix.Rotation(angle, 4, "X") @ back


# ---------- the abs ----------
#
# In the model the flat tendons of the side muscles run across the belly and
# hide the abs. A trained body shows them, so the part of those sheets that
# lies in front of the abs is removed.

BELLY_COVER = re.compile(r"(External|Internal) abdominal oblique|Transversus abdominis")
ABS = re.compile(r"Rectus abdominis")


def world_points(o):
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float64)
    o.data.vertices.foreach_get("co", co)
    m = np.array(o.matrix_world, dtype=np.float64)
    return co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def uncover_abs(objects):
    points = np.concatenate([world_points(o) for _, o in objects if ABS.search(o.name)])
    # How far the abs reach to the side at each height, in 1 cm steps.
    z0, z1 = points[:, 2].min(), points[:, 2].max()
    steps = np.clip(((points[:, 2] - z0) / 0.01).astype(int), 0, int((z1 - z0) / 0.01))
    reach = np.zeros(steps.max() + 1)
    np.maximum.at(reach, steps, np.abs(points[:, 0]))
    behind = points[:, 1].max() + 0.02  # the front of the body faces -y
    for _, o in objects:
        if not BELLY_COVER.search(o.name):
            continue
        if o.data.users > 1:
            o.data = o.data.copy()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        world = o.matrix_world
        gone = []
        for face in bm.faces:
            c = world @ face.calc_center_median()
            if not (z0 <= c.z <= z1) or c.y > behind:
                continue
            if abs(c.x) < reach[min(int((c.z - z0) / 0.01), len(reach) - 1)] - 0.004:
                gone.append(face)
        bmesh.ops.delete(bm, geom=gone, context="FACES")
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()


# ---------- physique: from an average body to a bodybuilder ----------
#
# The model is an average man. The icons should show a trained one: wide
# shoulders and lats over a narrow waist, with full arms and legs. Two steps
# do that. First each muscle is pumped: long muscles grow around their own
# axis, most at the belly and not at the ends, and flat muscles grow thicker.
# Then the whole figure is reshaped by height: wider at shoulders and chest,
# narrower at the waist. The arms move outwards with the shoulders.

# 0 leaves the model as it is, 1 is the build described below, more exaggerates.
PHYSIQUE = 1.0

# Per muscle: (how much wider a long muscle gets at its belly, metres a surface moves outwards).
PUMP = {
    "chest": (0.0, 0.014),
    "shoulders": (0.0, 0.016),
    "sideDelts": (0.0, 0.018),
    "rearDelts": (0.0, 0.016),
    "lats": (0.0, 0.012),
    "upperBack": (0.0, 0.010),
    "glutes": (0.0, 0.008),
    "abs": (0.0, 0.006),
    "biceps": (0.80, 0.005),
    "triceps": (0.75, 0.005),
    "forearms": (0.50, 0.0),
    "quads": (0.30, 0.004),
    "hamstrings": (0.25, 0.0),
    "calves": (0.30, 0.0),
}

# Upper arm muscles under the biceps. They are no muscle of the app, but the arm
# only looks full when they grow with it.
ARM_DEPTH = re.compile(r"Brachialis|Coracobrachialis")
ARM_DEPTH_PUMP = (0.60, 0.0)

# Width of the body by height in metres (floor 0, top of head 1.71): 1 keeps it.
WIDTH_BY_HEIGHT = [
    (0.00, 1.00), (0.10, 1.00), (0.34, 1.10), (0.48, 1.00), (0.72, 1.12), (0.88, 1.02),
    (0.97, 0.97), (1.08, 0.88), (1.18, 1.02), (1.28, 1.20), (1.42, 1.24), (1.50, 1.20),
    (1.56, 1.07), (1.62, 1.02), (1.80, 1.02),
]


def width_at(z):
    """The width factor at each height, smoothed so the outline has no kinks."""
    grid = np.linspace(0.0, 1.8, 361)
    curve = np.interp(grid, [k[0] for k in WIDTH_BY_HEIGHT], [k[1] for k in WIDTH_BY_HEIGHT])
    kernel = np.exp(-0.5 * (np.arange(-12, 13) / 5.0) ** 2)
    curve = np.convolve(np.pad(curve, 12, mode="edge"), kernel / kernel.sum(), mode="valid")
    return 1 + (np.interp(z, grid, curve) - 1) * PHYSIQUE


def is_arm(centre):
    """Upper arm, forearm and hand. Shoulders belong to the torso and widen with it."""
    x, z = abs(centre[0]), centre[2]
    return x > 0.21 or (x > 0.165 and 0.95 < z < 1.33)


def reshape(objects):
    # The arms keep their own width and move out as far as the shoulder joint does.
    # A little more than that, so the fuller upper arm stays clear of the lats.
    arm_shift = 0.19 * (float(width_at(np.array([1.38]))[0]) - 1) + 0.012 * PHYSIQUE
    arms = set()
    for system, o in objects:
        if o.data.users > 1:
            # Left and right may share one mesh; each side is reshaped on its own.
            o.data = o.data.copy()
        me = o.data
        n = len(me.vertices)
        co = np.empty(n * 3, dtype=np.float64)
        me.vertices.foreach_get("co", co)
        nrm = np.empty(n * 3, dtype=np.float64)
        me.vertex_normals.foreach_get("vector", nrm)
        m = np.array(o.matrix_world, dtype=np.float64)
        rot, loc = m[:3, :3], m[:3, 3]
        world = co.reshape(n, 3) @ rot.T + loc
        normal = nrm.reshape(n, 3) @ np.linalg.inv(rot)
        normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
        # Where the object sits before any change decides whether it is arm or torso.
        arm = is_arm((world.min(axis=0) + world.max(axis=0)) / 2)
        if arm:
            arms.add(o.name)

        wider, outwards = 0.0, 0.0
        if system == "muscle":
            wider, outwards = PUMP.get(group_of(o.name), ARM_DEPTH_PUMP if ARM_DEPTH.search(o.name) else (0.0, 0.0))
        if wider and n > 3:
            centre = world.mean(axis=0)
            rel = world - centre
            axis = np.linalg.svd(rel, full_matrices=False)[2][0]
            along = rel @ axis
            t = (along - along.min()) / max(along.max() - along.min(), 1e-9)
            belly = np.sin(np.pi * t) ** 0.8
            radial = rel - np.outer(along, axis)
            world += radial * (wider * PHYSIQUE * belly)[:, None]
        if outwards:
            world += normal * outwards * PHYSIQUE

        if "Calcaneal tendon" in o.name:
            world[:, 1] += ACHILLES_LIFT_M
        if arm:
            world[:, 0] += np.sign(world[:, 0].mean()) * arm_shift
        else:
            world[:, 0] *= width_at(world[:, 2])

        local = (world - loc) @ np.linalg.inv(rot).T
        me.vertices.foreach_set("co", local.reshape(-1))
        me.update()
        if system == "muscle":
            # The scans are bumpy, and pumping makes the bumps larger. Smoothing
            # gives the calm, simplified surfaces an icon needs.
            calm = o.modifiers.new("icon-smooth", "SMOOTH")
            calm.factor, calm.iterations = 0.5, 24
        if system == "skin":
            # Enough to wipe eyes, nose and mouth off the head: a face in the size
            # of an icon is only specks.
            if o.name == "Skin head":
                # The scan has tiny triangles at the crown and large ones around them.
                # Smoothed like that, the crown stays up as a spike.
                even = o.modifiers.new("icon-even", "REMESH")
                even.mode, even.voxel_size = "VOXEL", 0.004
            calm = o.modifiers.new("icon-smooth", "SMOOTH")
            calm.factor, calm.iterations = 0.5, 40 if o.name == "Skin head" else 2
            o.modifiers.new("icon-round", "SUBSURF").render_levels = 2
    return arms


def emission_material(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    emit = nt.nodes.new("ShaderNodeEmission")
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(build(nt), emit.inputs["Color"])
    nt.links.new(emit.outputs[0], out.inputs["Surface"])
    return m


def data_colour(nt):
    """R: object index. G: how much the surface faces the camera. B: depth."""
    info = nt.nodes.new("ShaderNodeObjectInfo")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    cam = nt.nodes.new("ShaderNodeCameraData")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    nt.links.new(geo.outputs["Normal"], dot.inputs[0])
    nt.links.new(geo.outputs["Incoming"], dot.inputs[1])
    comb = nt.nodes.new("ShaderNodeCombineColor")
    nt.links.new(info.outputs["Object Index"], comb.inputs[0])
    nt.links.new(dot.outputs["Value"], comb.inputs[1])
    nt.links.new(cam.outputs["View Z Depth"], comb.inputs[2])
    return comb.outputs[0]


def normal_colour(nt):
    """The surface normal as seen from the camera, each axis moved from -1..1 to 0..1."""
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    tr = nt.nodes.new("ShaderNodeVectorTransform")
    tr.vector_type = "NORMAL"
    tr.convert_from = "WORLD"
    tr.convert_to = "CAMERA"
    nt.links.new(geo.outputs["Normal"], tr.inputs[0])
    half = nt.nodes.new("ShaderNodeVectorMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = (0.5, 0.5, 0.5)
    half.inputs[2].default_value = (0.5, 0.5, 0.5)
    nt.links.new(tr.outputs[0], half.inputs[0])
    return half.outputs[0]


def flat(nt, value):
    rgb = nt.nodes.new("ShaderNodeRGB")
    rgb.outputs[0].default_value = (value, value, value, 1)
    return rgb.outputs[0]


def render_floats(scene, path):
    scene.render.filepath = path
    bpy.ops.render.render(scene=scene.name, write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    os.remove(path)
    # Blender stores rows bottom-up.
    return buf.reshape(h, w, 4)[::-1]


def main():
    os.makedirs(CACHE, exist_ok=True)
    scene = bpy.data.scenes.new("icons")
    figure = bpy.data.collections.new("figure")
    scene.collection.children.link(figure)

    objects = figure_objects()
    uncover_abs(objects)
    objects = make_room_for_skin(objects) + skin_objects()
    bpy.context.view_layer.update()
    arms = reshape(objects)
    table = []
    for index, (system, o) in enumerate(objects, start=1):
        figure.objects.link(o)
        # The scanned meshes are faceted. Smooth normals give calm tone bands.
        o.data.shade_smooth()
        o.hide_render = False
        o.pass_index = index
        # "arm" lets style.py leave the arms out of an icon about the legs.
        table.append({"index": index, "name": o.name, "system": system, "arm": o.name in arms})

    cam_data = bpy.data.cameras.new("icon-camera")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = FRAME_HEIGHT_M
    cam = bpy.data.objects.new("icon-camera", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    r = scene.render
    r.engine = "BLENDER_EEVEE"
    r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, HEIGHT, 100
    r.film_transparent = True
    # One unfiltered sample per pixel: an object index must never be blended
    # with its neighbour's. style.py smooths the edges when it scales down.
    r.filter_size = 0.0
    scene.eevee.taa_render_samples = 1
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "32"

    # Tendon pass: the model paints tendons and flat tendon sheets with their own
    # material. White marks them, so style.py can keep them out of a highlight.
    white = emission_material("icon-tendon", lambda nt: flat(nt, 1.0))
    black = emission_material("icon-belly", lambda nt: flat(nt, 0.0))
    for system, o in objects:
        if system == "skin":
            o.data.materials.append(black)
            continue
        for slot in o.material_slots:
            # Left and right often share one mesh, so a slot can come by twice: white stays white.
            is_tendon = slot.material and (slot.material == white or slot.material.name in TENDON_MATERIALS)
            slot.material = white if is_tendon else black

    data_mat = emission_material("icon-data", data_colour)
    normal_mat = emission_material("icon-normal", normal_colour)
    layer = scene.view_layers[0]

    half_pi = 1.5707963
    views = {"front": ((0, -10, CENTRE_Z_M), (half_pi, 0, 0)), "back": ((0, 10, CENTRE_Z_M), (half_pi, 0, 2 * half_pi))}
    for view, (location, rotation) in views.items():
        cam.location, cam.rotation_euler = location, rotation
        tip_feet(objects, FOOT_TILT if view == "front" else 0)
        layer.material_override = data_mat
        data = render_floats(scene, os.path.join(CACHE, f"{view}-data.exr"))
        layer.material_override = normal_mat
        normal = render_floats(scene, os.path.join(CACHE, f"{view}-normal.exr"))
        layer.material_override = None
        tendon = render_floats(scene, os.path.join(CACHE, f"{view}-tendon.exr"))
        np.savez_compressed(
            os.path.join(CACHE, f"{view}.npz"),
            index=np.rint(data[..., 0]).astype(np.uint16),
            facing=data[..., 1].astype(np.float16),
            depth=data[..., 2].astype(np.float32),
            covered=(data[..., 3] > 0.5),
            tendon=(tendon[..., 0] > 0.5),
            normal=np.rint((normal[..., :3] * 2 - 1) * 127).astype(np.int8),
        )
        whole = np.abs(data[..., 0] - np.rint(data[..., 0])) < 1e-3
        print(f"ICONS {view}: {int((data[..., 3] > 0.5).sum())} px covered, {100 * whole.mean():.3f}% clean indices")

    with open(os.path.join(CACHE, "objects.json"), "w", encoding="utf-8") as f:
        json.dump({"width": WIDTH, "height": HEIGHT, "frameHeightM": FRAME_HEIGHT_M, "centreZM": CENTRE_Z_M, "wristZM": WRIST_Z, "objects": table}, f)
    print(f"ICONS done: {len(table)} objects")


main()
