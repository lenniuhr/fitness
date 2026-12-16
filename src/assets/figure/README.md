# Body and muscle layers

`front.png` and `back.png` show the whole body. Every other picture is one
muscle in colour, cut to its own box; `figure.json` says where each one sits
on the body and which view shows a muscle best. The colour in the files is always
the same magenta; `src/ui/tint.ts` repaints it in the colour chosen in Settings. `src/ui/figure.ts` combines
them into the picture of an exercise.

Licence and credit are the same as for `../anchors`: CC BY-SA 4.0, adapted
from Z-Anatomy and BodyParts3D. See `../anchors/README.md`.

Do not edit the files by hand. Run `tools/icons/style.py app` to write them again.
