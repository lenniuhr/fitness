# Muscle icons

The muscle pictures in the rank emblems are rendered from the Z-Anatomy model.
The work has two steps, so a change of style needs no new render.

1. `render.py` runs in Blender. It reshapes the model into a bodybuilder build
   with head, hands and feet from its skin, and captures, per pixel, which muscle is there and how its surface faces.
2. `style.py` draws the pictures from that capture with numpy: tones, lines,
   highlights and crops.

## The model

The model is not in this repository; it is too large. Download `Z-Anatomy.zip`
from https://github.com/Z-Anatomy/Models-of-human-anatomy and extract only
`Startup.blend` into `tools/icons/source/`. The icons here were made from the
repository at commit `9a4ec0a5c449c1594404eb8cf37634cb29e43379`.

Open the file with `--disable-autoexec`, as below, so scripts stored in it do
not run.

## Commands

Blender 5.2 with its bundled Python is enough. From the repository root:

```sh
# 1. Capture (about 40 s). Writes tools/icons/source/cache/.
blender -b --disable-autoexec tools/icons/source/Startup.blend --python tools/icons/render.py

# 2a. The pictures for the app. Writes src/assets/anchors/ (rank emblems)
#     and src/assets/figure/ (body and muscle layers for exercise pictures).
<blender>/5.2/python/bin/python tools/icons/style.py app

# 2b. Previews of all style variants. Writes tools/icons/out/.
<blender>/5.2/python/bin/python tools/icons/style.py
node tools/icons/feedback-page.mjs
```

`PHYSIQUE` in `render.py` sets how strong the build is. `STYLES` in `style.py`
holds the style variants; the app uses variant H. `ATTACHMENTS` there sets, per
muscle, where and how far a highlight turns pale towards its attachment.

## Licence of the pictures

Z-Anatomy is CC BY-SA 4.0 and builds on BodyParts3D (The Database Center for
Life Science, CC BY 4.0). Pictures rendered from it are adapted material, so
they are CC BY-SA 4.0 too and need the credit shown in the app's Settings. See
`src/assets/anchors/README.md`.
