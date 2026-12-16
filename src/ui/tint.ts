// The muscle pictures in the colour chosen in Settings. The files are painted in
// magenta. WHY repaint them here: one set of files per colour would multiply
// what the app has to store offline, and a CSS filter cannot hit a given colour.

import { signal } from '@preact/signals';

/** The colour the files are painted in (tools/icons/style.py). */
const PAINTED = '#ff2e88';

type Hsv = [hue: number, saturation: number, value: number];

function toHsv(r: number, g: number, b: number): Hsv {
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  const h = d === 0 ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h, v ? d / v : 0, v / 255];
}

/** One channel of a colour; `n` is 5 for red, 3 for green, 1 for blue. */
function channel([h, s, v]: Hsv, n: number): number {
  const k = (n + h) % 6;
  return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
}

const hexToHsv = (hex: string) => toHsv(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));

/**
 * Repaints RGBA pixels: whatever is magenta takes the new colour and keeps its
 * own light and shade; the grey body and the dark lines stay as they are.
 */
export function repaint(pixels: Uint8ClampedArray, colour: string): Uint8ClampedArray<ArrayBuffer> {
  const from = hexToHsv(PAINTED);
  const to = hexToHsv(colour);
  const out = new Uint8ClampedArray(pixels);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const [h, s, v] = toHsv(out[i], out[i + 1], out[i + 2]);
    // The greys of the body are faintly blue, so they differ in hue and strength.
    if (s < 0.22 || h < 4.6) continue;
    const hsv: Hsv = [to[0], Math.min(1, (s * to[1]) / from[1]), Math.min(1, (v * to[2]) / from[2])];
    out[i] = channel(hsv, 5);
    out[i + 1] = channel(hsv, 3);
    out[i + 2] = channel(hsv, 1);
  }
  return out;
}

/** Only the pictures with a coloured muscle: not the plain bodies, not the grey anchors. */
const FILES = Object.entries({
  ...import.meta.glob<string>('../assets/figure/*-*.png', { eager: true, import: 'default' }),
  ...import.meta.glob<string>('../assets/anchors/*.png', { eager: true, import: 'default' }),
}).flatMap(([path, url]) => (path.endsWith('-idle.png') ? [] : [url]));

const tinted = signal<ReadonlyMap<string, string>>(new Map());

/** The picture in the chosen colour. */
export const inAccent = (url: string) => tinted.value.get(url) ?? url;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d', { willReadFrequently: true })! };
}

/** The painted pixels of every picture, read once. */
let originals: Promise<[url: string, pixels: ImageData][]> | undefined;

function readOriginals() {
  originals ??= Promise.all(
    FILES.map(async (url): Promise<[string, ImageData]> => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const { context } = canvasOf(image.naturalWidth, image.naturalHeight);
      context.drawImage(image, 0, 0);
      return [url, context.getImageData(0, 0, image.naturalWidth, image.naturalHeight)];
    }),
  );
  // A failed read may work the next time.
  originals.catch(() => (originals = undefined));
  return originals;
}

let latest = '';

export async function tintPictures(colour: string): Promise<void> {
  latest = colour;
  const files = colour === PAINTED ? [] : await readOriginals();
  // Another colour was tapped meanwhile.
  if (latest !== colour) return;
  tinted.value = new Map(
    files.map(([url, { data, width, height }]) => {
      const { canvas, context } = canvasOf(width, height);
      context.putImageData(new ImageData(repaint(data, colour), width, height), 0, 0);
      return [url, canvas.toDataURL()];
    }),
  );
}
