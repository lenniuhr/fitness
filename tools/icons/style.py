# Step 2 of the muscle icon pipeline: draw icons from the capture of render.py.
#
#   "<Blender>/5.2/python/bin/python.exe" tools/icons/style.py
#
# Runs on Blender's bundled Python (it has numpy) and does not start Blender.
# Everything about the look lives here: which muscles form a group, the light,
# the tone bands, the lines, the colours and the crops. The capture holds per
# pixel which object is there, its normal, its depth and whether it is tendon.
#
# While the look is still being chosen this writes one folder per style
# variant to tools/icons/out/ (git-ignored), for the feedback page.

import json
import os
import struct
import sys
import zlib

import numpy as np

from groups import GROUPS, group_of

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "source", "cache")
OUT = os.path.join(HERE, "out")

EMPTY, OTHER = 0, 1
GROUP_IDS = {name: i + 2 for i, name in enumerate(GROUPS)}


def hex_rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255


# Where the abs end: height in metres on the midline, and how much higher per
# metre to the side.
ABS_END = (0.955, 0.5)

# The lower back kite, in metres: height of its top, of its widest point and of
# its bottom, and half its width.
LOWER_BACK = (1.22, 1.06, 0.90, 0.06)


def load(view):
    """The capture of one view, with each pixel's object mapped to its muscle group."""
    with open(os.path.join(CACHE, "objects.json"), encoding="utf-8") as f:
        capture = json.load(f)
    objects = capture["objects"]
    lut = np.zeros(max(o["index"] for o in objects) + 1, dtype=np.uint8)
    arm_lut = np.zeros(lut.shape, dtype=bool)
    for o in objects:
        # Bones only fill the gaps between muscles (skull, hands, knees), so they count as body.
        group = group_of(o["name"]) if o["system"] == "muscle" else None
        lut[o["index"]] = GROUP_IDS[group] if group else OTHER
        arm_lut[o["index"]] = o["arm"]
    z = np.load(os.path.join(CACHE, f"{view}.npz"))
    index = z["index"]
    group, tendon = lut[index], z["tendon"].copy()
    # Height above the floor and distance from the middle of the body, in metres.
    h, w = index.shape
    px_per_m = h / 1.8
    z_m = 0.855 + (h / 2 - np.arange(h)[:, None]) / px_per_m
    x_m = np.abs(np.arange(w)[None, :] - w / 2) / px_per_m
    if view == "front":
        # The muscle runs on to the pubic bone. What reads as abs ends higher, in a V.
        low, slope = ABS_END
        group[(group == GROUP_IDS["abs"]) & (z_m < low + slope * x_m)] = OTHER
    if view == "back":
        # In the model the lats run as one sheet down to the pelvis and cover the
        # muscles along the spine. A muscle chart shows those as a kite between
        # the lats, so that part of the sheet counts as lower back.
        top, widest, bottom, half = LOWER_BACK
        up = np.clip((top - z_m) / (top - widest), 0, 1)
        down = np.clip((z_m - bottom) / (widest - bottom), 0, 1)
        reach = half * np.where(z_m >= widest, np.sin(np.pi / 2 * up), np.sin(np.pi / 2 * down)) ** 0.8
        kite = (x_m < reach) & (z_m < top) & (z_m > bottom)
        group[kite & np.isin(group, [GROUP_IDS["lats"], OTHER]) & (index > 0)] = GROUP_IDS["lowerBack"]
    # The lower back is a tendon sheet in the model. It must still take a highlight.
    tendon[group == GROUP_IDS["lowerBack"]] = False
    # The quads end in a band that runs under the kneecap down to the shin. The
    # kneecap hides its middle, so the lower piece would be a loose spot of
    # colour below the knee. It counts as body instead.
    kneecap = np.isin(index, [o["index"] for o in objects if o["name"].startswith("Patella")])
    if kneecap.any():
        rows = np.nonzero(kneecap.any(axis=1))[0]
        below = np.arange(index.shape[0])[:, None] > (rows[0] + rows[-1]) / 2
        group[(group == GROUP_IDS["quads"]) & tendon & below] = OTHER
    # The forearm muscles run on as long tendons into the fingers. A highlight
    # stops at the wrist, so the hand never takes the colour of the forearm.
    wrist_row = index.shape[0] / 2 - (capture["wristZM"] - 0.855) * index.shape[0] / 1.8
    plain = (group == GROUP_IDS["forearms"]) & (np.arange(index.shape[0])[:, None] > wrist_row)
    normal = z["normal"].astype(np.float32) / 127
    # Blender's shader camera space looks along +z. Flip it so +z faces the viewer.
    normal[..., 2] *= -1
    return {"index": index, "group": group, "normal": normal, "covered": z["covered"], "tendon": tendon, "arm": arm_lut[index], "plain": plain}


def without_arms(win):
    """The same window with arms and hands removed, for icons about the legs."""
    keep = ~win["arm"]
    out = dict(win)
    out["covered"] = win["covered"] & keep
    out["group"] = np.where(keep, win["group"], EMPTY)
    out["index"] = np.where(keep, win["index"], 0)
    return out


def edges(a):
    """True on both sides of every place where two neighbouring pixels differ."""
    e = np.zeros(a.shape, dtype=bool)
    d = a[:, 1:] != a[:, :-1]
    e[:, 1:] |= d
    e[:, :-1] |= d
    d = a[1:, :] != a[:-1, :]
    e[1:, :] |= d
    e[:-1, :] |= d
    return e


def dilate(m, radius):
    """Grows a mask by about `radius` pixels, alternating + and square steps for a round result."""
    for i in range(int(round(radius))):
        n = m.copy()
        n[1:] |= m[:-1]
        n[:-1] |= m[1:]
        n[:, 1:] |= m[:, :-1]
        n[:, :-1] |= m[:, 1:]
        if i % 2:
            n[1:, 1:] |= m[:-1, :-1]
            n[:-1, :-1] |= m[1:, 1:]
            n[1:, :-1] |= m[:-1, 1:]
            n[:-1, 1:] |= m[1:, :-1]
        m = n
    return m


def box_sum(a, r, axis):
    """Sum over a window of 2r + 1 pixels along one axis."""
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    return np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(c, np.arange(n), axis=axis)


def smooth(lit, covered, radius):
    """
    Blurs the light over about `radius` capture pixels, inside the figure only.
    The scanned surface is bumpy; without this the tone bands break into specks.
    """
    w = covered.astype(np.float64)
    v = lit * w
    for _ in range(2):
        v = box_sum(box_sum(v, radius, 0), radius, 1)
        w = box_sum(box_sum(w, radius, 0), radius, 1)
        v, w = v / (2 * radius + 1) ** 2, w / (2 * radius + 1) ** 2
    return np.where(covered, v / np.maximum(w, 1e-6), 0).astype(np.float32)


def tendon_share(tendon, index, radius):
    """
    How much of each pixel is tendon, from 0 to 1, with a soft ramp of `radius`
    pixels on both sides of the line where a muscle turns into its tendon. The
    ramp only spreads inside the same object, so a tendon never tints the
    muscle next to it.
    """
    same_x = index[:, 1:] == index[:, :-1]
    same_y = index[1:, :] == index[:-1, :]
    same_d1 = index[1:, 1:] == index[:-1, :-1]
    same_d2 = index[1:, :-1] == index[:-1, 1:]
    reached = np.zeros(tendon.shape, dtype=bool)
    d = (tendon[:, 1:] != tendon[:, :-1]) & same_x
    reached[:, 1:] |= d
    reached[:, :-1] |= d
    d = (tendon[1:, :] != tendon[:-1, :]) & same_y
    reached[1:, :] |= d
    reached[:-1, :] |= d
    dist = np.full(tendon.shape, np.inf, dtype=np.float32)
    dist[reached] = 0.5
    for step in range(1, int(radius) + 1):
        grown = reached.copy()
        grown[:, 1:] |= reached[:, :-1] & same_x
        grown[:, :-1] |= reached[:, 1:] & same_x
        grown[1:, :] |= reached[:-1, :] & same_y
        grown[:-1, :] |= reached[1:, :] & same_y
        if step % 2 == 0:
            grown[1:, 1:] |= reached[:-1, :-1] & same_d1
            grown[:-1, :-1] |= reached[1:, 1:] & same_d1
            grown[1:, :-1] |= reached[:-1, 1:] & same_d2
            grown[:-1, 1:] |= reached[1:, :-1] & same_d2
        dist[grown & ~reached] = step + 0.5
        reached = grown
    t = np.clip(np.where(tendon, 0.5 + dist / (2 * radius), 0.5 - dist / (2 * radius)), 0, 1)
    t = np.where(np.isinf(dist), tendon.astype(np.float32), t)
    return t * t * (3 - 2 * t)


def box_down(a, f):
    """Scales down by a whole factor, averaging each f × f block (this is the anti-aliasing)."""
    h, w = a.shape[0] // f, a.shape[1] // f
    a = a[: h * f, : w * f]
    return a.reshape(h, f, w, f, *a.shape[2:]).mean(axis=(1, 3))


def crop(cap, cx, cy, width_px, out_w, out_h):
    """A window of the capture centred on (cx, cy), sized to scale down by a whole factor."""
    f = max(1, round(width_px / out_w))
    hw, hh = out_w * f // 2, out_h * f // 2
    h, w = cap["index"].shape
    x0, y0 = int(cx) - hw, int(cy) - hh
    window = {}
    for key, a in cap.items():
        padded = np.zeros((2 * hh, 2 * hw) + a.shape[2:], dtype=a.dtype)
        sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(w, x0 + 2 * hw), min(h, y0 + 2 * hh)
        if sx1 > sx0 and sy1 > sy0:
            padded[sy0 - y0 : sy1 - y0, sx0 - x0 : sx1 - x0] = a[sy0:sy1, sx0:sx1]
        window[key] = padded
    return window, f


def draw(win, f, style, primary=(), secondary=(), line_scale=1.0):
    """Paints one icon at capture size and scales it down. Returns premultiplied RGBA floats."""
    group, covered, tendon = win["group"], win["covered"], win["tendon"]
    # Lines follow every muscle; colour only goes where a highlight is allowed.
    paint = np.where(win["plain"], OTHER, group)
    light = np.array(style["light"], dtype=np.float32)
    light /= np.linalg.norm(light)
    lit = np.clip((win["normal"] * light).sum(axis=-1), 0, 1)
    if style["smooth"]:
        lit = smooth(lit, covered, style["smooth"])
    band = np.digitize(lit, style["thresholds"])

    def ramp(colours):
        return np.stack([hex_rgb(c) for c in colours])

    body, accent = ramp(style["body"]), ramp(style["accent"])
    rgb = body[band]
    hard_tendon = bool(style["tendon"]) and not style["tendonBlend"]
    if hard_tendon:
        rgb[tendon] = ramp(style["tendon"])[band][tendon]
    # With hard-edged tendons, a highlight colours only the muscle belly.
    belly = ~tendon if hard_tendon else np.ones(group.shape, dtype=bool)
    for name in secondary:
        m = (paint == GROUP_IDS[name]) & belly
        rgb[m] = body[band][m] * 0.45 + accent[band][m] * 0.55
    for name in primary:
        m = (paint == GROUP_IDS[name]) & belly
        rgb[m] = accent[band][m]
    if style["tendon"] and style["tendonBlend"]:
        # Soft tendons: the muscle colour, highlight included, fades into the tendon colour.
        share = tendon_share(tendon, win["index"], style["tendonBlend"])[..., None]
        tendon_rgb = ramp(style["tendon"])[band]
        if style["tendonAccent"]:
            # A highlighted muscle keeps its colour into the tendon, in a paler tone,
            # so the whole muscle reads as selected.
            pale = ramp(style["tendonAccent"])[band]
            for name in secondary:
                m = paint == GROUP_IDS[name]
                tendon_rgb[m] = tendon_rgb[m] * 0.45 + pale[m] * 0.55
            for name in primary:
                m = paint == GROUP_IDS[name]
                tendon_rgb[m] = pale[m]
        rgb = rgb * (1 - share) + tendon_rgb * share
    alpha = covered.astype(np.float32)

    line = np.zeros(group.shape, dtype=bool)
    px = f * line_scale  # one output pixel, in capture pixels
    if style["objectLine"]:
        line |= dilate(edges(win["index"]) & covered, style["objectLine"] * px / 2)
    if style["groupLine"]:
        line |= dilate(edges(group) & covered, style["groupLine"] * px / 2)
    if style["outline"]:
        line |= dilate(edges(covered), style["outline"] * px / 2)
    rgb[line] = hex_rgb(style["line"])
    alpha[line] = 1

    return box_down(np.dstack([rgb * alpha[..., None], alpha]), f)


def write_png(path, rgba_premultiplied):
    a = rgba_premultiplied[..., 3:4]
    rgb = np.where(a > 0, rgba_premultiplied[..., :3] / np.maximum(a, 1e-6), 0)
    img = (np.clip(np.dstack([rgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8)
    h, w = img.shape[:2]
    raw = b"".join(b"\x00" + img[y].tobytes() for y in range(h))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)))
        fh.write(chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def focus(cap, names, one_side=False, pad=1.35, min_m=0.34):
    """Centre and width, in capture pixels, of a square window around some muscle groups."""
    m = np.isin(cap["group"], [GROUP_IDS[n] for n in names])
    h, w = m.shape
    if one_side:
        # Arms are far apart: show the one on the left of the picture, larger.
        m[:, w // 2 :] = False
    ys, xs = np.nonzero(m)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    px_per_m = h / 1.8
    size = max((x1 - x0) * pad, (y1 - y0) * pad, min_m * px_per_m)
    return (x0 + x1) / 2, (y0 + y1) / 2, size


BASE = {
    "light": (-0.5, 0.6, 0.62),
    "thresholds": [0.45, 0.8],
    "smooth": 16,
    "body": ["#2a2b32", "#3a3c45", "#4c4e59"],
    "accent": ["#b3175c", "#ff2e88", "#ff7db5"],
    "tendon": None,
    "line": "#0b0b0f",
    "outline": 1.3,
    "groupLine": 1.0,
    "objectLine": 0.0,
    # Width in capture pixels of the fade from muscle to tendon; 0 gives a hard edge.
    "tendonBlend": 0,
    # Tendon tones of a highlighted muscle; None keeps every tendon grey.
    "tendonAccent": None,
}

# The variants on the feedback page.
STYLES = {
    "A": dict(BASE, thresholds=[], body=["#3a3c45"], accent=["#ff2e88"]),
    "B": dict(BASE, thresholds=[0.62], body=["#30323a", "#444650"], accent=["#c81c6a", "#ff4797"]),
    "C": dict(BASE, objectLine=0.55),
    "D": dict(BASE, thresholds=[0.62], body=["#30323a", "#444650"], accent=["#c81c6a", "#ff4797"], tendon=["#55565e", "#6d6e77"]),
    "E": dict(BASE, thresholds=[0.62], body=["#30323a", "#444650"], accent=["#c81c6a", "#ff4797"], tendon=["#55565e", "#6d6e77"], tendonBlend=40),
    "G": dict(
        BASE,
        thresholds=[0.62],
        body=["#30323a", "#444650"],
        accent=["#c81c6a", "#ff4797"],
        tendon=["#55565e", "#6d6e77"],
        tendonBlend=40,
        tendonAccent=["#c95a8c", "#ee82b2"],
    ),
    # C with the lightest tone kept to the spots that face the light most directly.
    "F": dict(BASE, objectLine=0.55, thresholds=[0.45, 0.9]),
}

# The eight anchors: view, highlighted groups, half-lit groups, one arm only, arms hidden.
ANCHORS = {
    "chest": ("front", ["chest"], [], False, False),
    "lats": ("back", ["lats"], [], False, False),
    "upperBack": ("back", ["upperBack"], [], False, False),
    "shoulders": ("front", ["shoulders", "sideDelts"], [], True, False),
    "quads": ("front", ["quads"], [], False, True),
    "hamstrings": ("back", ["hamstrings"], ["glutes"], False, True),
    "biceps": ("front", ["biceps"], [], True, False),
    "triceps": ("back", ["triceps"], [], True, False),
}

# A wider window than usual, in metres. One shoulder alone is hard to place; with
# some chest and upper arm around it, it reads as a shoulder.
ANCHOR_MIN_M = {"shoulders": 0.42}

# Exercise icon examples: view, primary, secondaries.
EXERCISES = {
    "bench": ("front", ["chest"], ["shoulders", "sideDelts", "triceps"]),
    "pullup": ("back", ["lats"], ["biceps", "upperBack"]),
    "squat": ("front", ["quads"], ["glutes", "hamstrings"]),
}


# The app draws its rank emblems with variant G. Until an anchor reaches its
# first level the muscle is grey, so every anchor also has a grey picture.
APP_STYLE = "G"
APP_ICONS = os.path.join(HERE, "..", "..", "src", "assets", "anchors")
APP_IDLE = {"accent": ["#74767f", "#9799a1"], "tendonAccent": ["#8a8c94", "#aaacb3"]}
# The emblem shows the picture at 30 px in a 64 px emblem; 120 px keeps it sharp on phones.
APP_PX = 120


def export_app(caps):
    os.makedirs(APP_ICONS, exist_ok=True)
    lit = STYLES[APP_STYLE]
    for name, (view, primary, secondary, one_side, no_arms) in ANCHORS.items():
        cx, cy, size = focus(caps[view], primary + secondary, one_side, min_m=ANCHOR_MIN_M.get(name, 0.34))
        win, f = crop(caps[view], cx, cy, size, APP_PX, APP_PX)
        win = without_arms(win) if no_arms else win
        for suffix, style in (("", lit), ("-idle", dict(lit, **APP_IDLE))):
            write_png(os.path.join(APP_ICONS, f"{name}{suffix}.png"), draw(win, f, style, primary, secondary, line_scale=2.0))
    print("APP icons written")


# ---------- the figure for exercise pictures ----------
#
# An exercise can highlight any mix of muscles, so its picture is put together
# in the app: one picture of the whole body per view, and on top one layer per
# highlighted muscle. A layer holds only the pixels that change when its muscle
# is lit, so the dark lines of the body stay as they are.
FIGURE = os.path.join(HERE, "..", "..", "src", "assets", "figure")
# One picture pixel covers this many capture pixels.
FIGURE_SCALE = 5
# The view an exercise picture shows when this muscle is its main muscle.
HOME_VIEW = {
    "chest": "front", "shoulders": "front", "sideDelts": "front", "biceps": "front", "forearms": "front",
    "abs": "front", "quads": "front",
    "upperBack": "back", "lats": "back", "lowerBack": "back", "triceps": "back", "glutes": "back",
    "hamstrings": "back", "calves": "back",
}  # fmt: skip
# A muscle gets a layer in its other view too if at least this share of it shows there.
SHOWS_FROM = 0.10


def box_of(mask):
    ys, xs = np.nonzero(mask)
    return [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]


def export_figure(caps):
    style = STYLES[APP_STYLE]
    f = FIGURE_SCALE
    # One frame for both views: the body with a small margin, centred.
    half_w = half_h = 0
    for cap in caps.values():
        h, w = cap["index"].shape
        ys, xs = np.nonzero(cap["covered"])
        half_w = max(half_w, w / 2 - xs.min(), xs.max() - w / 2)
        half_h = max(half_h, h / 2 - ys.min(), ys.max() - h / 2)
    out_w, out_h = 2 * int(np.ceil(half_w / f + 4)), 2 * int(np.ceil(half_h / f + 4))
    area = {view: {name: int((cap["group"] == i).sum()) for name, i in GROUP_IDS.items()} for view, cap in caps.items()}
    muscles = {name: {"view": HOME_VIEW[name], "layers": {}} for name in GROUPS}
    for view, cap in caps.items():
        h, w = cap["index"].shape
        win, _ = crop(cap, w / 2, h / 2, out_w * f, out_w, out_h)
        base = draw(win, f, style, line_scale=1.5)
        write_png(os.path.join(FIGURE, f"{view}.png"), base)
        for name in GROUPS:
            if area[view][name] < SHOWS_FROM * max(a[name] for a in area.values()):
                continue
            lit = draw(win, f, style, [name], [], line_scale=1.5)
            changed = np.abs(lit - base).max(axis=-1) > 1 / 255
            x, y, bw, bh = box_of(changed)
            layer = np.where(changed[..., None], lit, 0)[y : y + bh, x : x + bw]
            write_png(os.path.join(FIGURE, f"{view}-{name}.png"), layer)
            left = changed.copy()
            left[:, out_w // 2 :] = False
            # "side" is the part on the left of the picture, for muscles shown one arm at a time.
            muscles[name]["layers"][view] = {"box": [x, y, bw, bh], "side": box_of(left) if left.any() else [x, y, bw, bh]}
    with open(os.path.join(FIGURE, "figure.json"), "w", encoding="utf-8") as fh:
        json.dump({"width": out_w, "height": out_h, "muscles": muscles}, fh, indent=1)
        fh.write("\n")
    print("FIGURE written:", out_w, "x", out_h)


def main():
    caps = {view: load(view) for view in ("front", "back")}
    if sys.argv[1:] == ["app"]:
        export_app(caps)
        export_figure(caps)
        return
    only = sys.argv[1:] or list(STYLES)
    for key, style in STYLES.items():
        if key not in only:
            continue
        folder = os.path.join(OUT, key)
        for view, cap in caps.items():
            h, w = cap["index"].shape
            win, f = crop(cap, w / 2, h / 2, 2100, 300, 600)
            write_png(os.path.join(folder, f"body-{view}.png"), draw(win, f, style))
        for name, (view, primary, secondary, one_side, no_arms) in ANCHORS.items():
            cx, cy, size = focus(caps[view], primary + secondary, one_side, min_m=ANCHOR_MIN_M.get(name, 0.34))
            # Large: shown at 60 px inside a 128 px emblem. Small: at 30 px inside a 64 px emblem,
            # with lines twice as heavy so they survive the smaller size.
            win, f = crop(caps[view], cx, cy, size, 180, 180)
            win = without_arms(win) if no_arms else win
            write_png(os.path.join(folder, f"{name}-large.png"), draw(win, f, style, primary, secondary, line_scale=1.5))
            win, f = crop(caps[view], cx, cy, size, 90, 90)
            win = without_arms(win) if no_arms else win
            write_png(os.path.join(folder, f"{name}-small.png"), draw(win, f, style, primary, secondary, line_scale=1.5))
        for name, (view, primary, secondary) in EXERCISES.items():
            cx, cy, size = focus(caps[view], primary + secondary, pad=1.15)
            win, f = crop(caps[view], cx, cy, size, 132, 132)
            write_png(os.path.join(folder, f"ex-{name}.png"), draw(win, f, style, primary, secondary, line_scale=1.5))
        print("STYLE", key, "written")


if __name__ == "__main__":
    main()
