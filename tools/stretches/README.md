# Stretch pictures

One body, bent into a pose per stretch. The body is the skin of the Z-Anatomy
model, made into one smooth surface with joints. `../icons/README.md` says where
to get the model; its licence (CC BY-SA 4.0) also covers these pictures.

```sh
# 1. The body with its joints (about a minute). Only needed when body.py changes.
blender -b --disable-autoexec tools/icons/source/Startup.blend --python tools/stretches/body.py

# 2. The pictures, all or only the named ones. Writes src/assets/stretches/.
blender -b --disable-autoexec tools/icons/source/cache/stretch-body.blend --python tools/stretches/render.py -- downward-dog
```

A new stretch needs a pose in `poses.py`, its picture, and a line with the same
id in `src/core/stretching.ts`.
