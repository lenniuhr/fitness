// The body in exercise pictures: one picture of the whole body per view, and
// on top one layer per highlighted muscle. Because the layers are combined
// here, any mix of main and secondary muscles gets its picture without a new
// render.
//
// The pictures are rendered from the Z-Anatomy model by tools/icons and are
// licensed CC BY-SA 4.0; see src/assets/figure/README.md.

import data from '../assets/figure/figure.json';
import type { MuscleId } from '../core/types';

export type View = 'front' | 'back';
/** x, y, width, height in pixels of the body picture. */
export type Box = [number, number, number, number];

interface LayerBoxes {
  box: Box;
  /** The part on the left of the picture. */
  side: Box;
}

const MUSCLE_DATA = data.muscles as unknown as Record<MuscleId, { view: View; layers: Partial<Record<View, LayerBoxes>> }>;
const FILES = import.meta.glob<string>('../assets/figure/*.png', { eager: true, import: 'default' });
const file = (name: string) => FILES[`../assets/figure/${name}.png`];

export const FIGURE_WIDTH = data.width;
export const FIGURE_HEIGHT = data.height;

/** How strongly a secondary muscle is coloured. */
const SECONDARY = 0.55;
/** Arms and shoulders are far apart, so their pictures show one side, larger. */
const ONE_SIDE: ReadonlySet<MuscleId> = new Set(['biceps', 'triceps', 'forearms', 'shoulders', 'sideDelts', 'rearDelts']);
/** A crop is at least this wide, so a small muscle still shows enough body to place it. */
const MIN_CROP = 150;
/** Room around the muscles, as a factor of their size. */
const PAD = 1.3;
/** Secondary muscles may widen the crop by this factor at most; the main muscle must stay large. */
const GROW = 1.5;

export interface FigureLayer {
  muscle: MuscleId;
  url: string;
  box: Box;
  opacity: number;
}

export interface Figure {
  view: View;
  /** The picture of the whole body in this view. */
  body: string;
  /** The muscles to colour, in drawing order. */
  layers: FigureLayer[];
  /** A square around the highlighted muscles. */
  crop: Box;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function union(boxes: Box[]): Box {
  const x0 = Math.min(...boxes.map((b) => b[0]));
  const y0 = Math.min(...boxes.map((b) => b[1]));
  const x1 = Math.max(...boxes.map((b) => b[0] + b[2]));
  const y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

function cropAround(main: Box, all: Box[]): Box {
  const around = union(all);
  const alone = Math.max(MIN_CROP, PAD * Math.max(main[2], main[3]));
  const size = Math.round(Math.min(Math.max(alone, PAD * Math.max(around[2], around[3])), GROW * alone));
  // Centred on all muscles, but never so far that the main muscle leaves the crop.
  let x = clamp(around[0] + around[2] / 2, main[0] + main[2] - size / 2, main[0] + size / 2) - size / 2;
  let y = clamp(around[1] + around[3] / 2, main[1] + main[3] - size / 2, main[1] + size / 2) - size / 2;
  // Stay on the picture where the crop fits on it.
  if (size <= FIGURE_WIDTH) x = clamp(x, 0, FIGURE_WIDTH - size);
  if (size <= FIGURE_HEIGHT) y = clamp(y, 0, FIGURE_HEIGHT - size);
  return [Math.round(x), Math.round(y), size, size];
}

/**
 * The picture for an exercise: the view that shows its main muscle, with the
 * main muscle in full colour and the secondary muscles fainter. A secondary
 * muscle that this view cannot show is left out.
 */
export function figureFor(primary: MuscleId, secondary: MuscleId[]): Figure {
  const view = MUSCLE_DATA[primary].view;
  const oneSide = ONE_SIDE.has(primary);
  const layers: FigureLayer[] = [];
  const boxes: Box[] = [];
  for (const muscle of [...new Set(secondary.filter((m) => m !== primary)), primary]) {
    const layer = MUSCLE_DATA[muscle].layers[view];
    if (!layer) continue;
    layers.push({ muscle, url: file(`${view}-${muscle}`), box: layer.box, opacity: muscle === primary ? 1 : SECONDARY });
    boxes.push(oneSide ? layer.side : layer.box);
  }
  return { view, body: file(view), layers, crop: cropAround(boxes[boxes.length - 1], boxes) };
}
