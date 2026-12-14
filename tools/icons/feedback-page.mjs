// Builds the feedback page for a round of style variants: one self-contained
// HTML file with every preview from tools/icons/out/<variant>/ embedded.
//
//   node tools/icons/feedback-page.mjs
//
// The page goes to tools/icons/out/page/index.html and is published as a
// private artifact, where the variants are compared and commented on.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');

const ROUND = 8;
const VARIANTS = [
  ['G', 'Two tones, tendons grey or pink', 'New. Like E, but the tendons of a highlighted muscle are pale pink instead of grey, so the whole muscle reads as selected.'],
  ['F', 'Three tones, small highlights', 'Like C, but the lightest tone covers much less: only the spots that face the light most directly.'],
  ['E', 'Two tones, soft tendons', 'Like D, but the muscle colour fades smoothly into the tendon grey, for highlighted and for dark muscles.'],
  ['A', 'Flat', 'One tone. Lines only between muscle groups.'],
  ['B', 'Two tones', 'Light from the upper left, two tones. Lines only between muscle groups.'],
  ['C', 'Three tones, every muscle', 'Three tones and a thin line around every single muscle.'],
  ['D', 'Two tones, tendons', 'Like B, with tendons in light grey. A highlight colours only the muscle belly.'],
];
const ANCHORS = [
  ['chest', 'Chest'],
  ['lats', 'Lats'],
  ['upperBack', 'Upper back'],
  ['shoulders', 'Shoulders'],
  ['quads', 'Quads'],
  ['hamstrings', 'Hamstrings & glutes'],
  ['biceps', 'Biceps'],
  ['triceps', 'Triceps'],
];
const EXERCISES = [
  ['bench', 'Bench press'],
  ['pullup', 'Pull-up'],
  ['squat', 'Squat'],
];

const img = (variant, name) => `data:image/png;base64,${readFileSync(join(OUT, variant, `${name}.png`)).toString('base64')}`;

// The rank frame from the app (Gold), without ornaments: enough to judge the figure inside it.
const hex = (r) =>
  'M' +
  [0, 60, 120, 180, 240, 300]
    .map((a) => `${(r * Math.sin((a * Math.PI) / 180)).toFixed(2)},${(-r * Math.cos((a * Math.PI) / 180)).toFixed(2)}`)
    .join(' L') +
  ' Z';
let uid = 0;
const emblem = (src, size) => {
  const id = `c${uid++}`;
  return `<svg width="${size}" height="${size}" viewBox="-48 -48 96 96" aria-hidden="true">
<path d="${hex(44)}" fill="#8a6516"/><path d="${hex(43)}" transform="translate(0,-1)" fill="#d6a93a"/>
<path d="${hex(38.4)}" fill="#111216"/>
<clipPath id="${id}"><path d="${hex(32)}"/></clipPath>
<image href="${src}" x="-30" y="-30" width="60" height="60" clip-path="url(#${id})"/>
<path d="${hex(35)}" fill="none" stroke="#34363d" stroke-width="3.4" stroke-linejoin="round"/>
<path d="${hex(35)}" fill="none" stroke="#ff2e88" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="126 999"/>
</svg>`;
};

const section = ([key, name, about]) => `
<section id="variant-${key.toLowerCase()}">
  <header><span class="key">${key}</span><h2>${name}</h2><p>${about}</p></header>
  <div class="bodies">
    <figure><img src="${img(key, 'body-front')}" alt="Variant ${key}, whole figure from the front" width="150" height="300"><figcaption>Front</figcaption></figure>
    <figure><img src="${img(key, 'body-back')}" alt="Variant ${key}, whole figure from the back" width="150" height="300"><figcaption>Back</figcaption></figure>
  </div>
  <div class="icons">
    <h3>Anchor emblems at 64 px, the size in the app's list</h3>
    <div class="row">${ANCHORS.map(([id, label]) => `<figure>${emblem(img(key, `${id}-small`), 64)}<figcaption>${label}</figcaption></figure>`).join('')}</div>
    <h3>The same at 128 px</h3>
    <div class="row">${ANCHORS.map(([id, label]) => `<figure>${emblem(img(key, `${id}-large`), 128)}<figcaption>${label}</figcaption></figure>`).join('')}</div>
    <h3>Exercise icons at 44 px: main muscle bright, helpers half lit</h3>
    <div class="row">${EXERCISES.map(([id, label]) => `<figure><img class="ex" src="${img(key, `ex-${id}`)}" alt="" width="44" height="44"><figcaption>${label}</figcaption></figure>`).join('')}</div>
  </div>
</section>`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Muscle icon styles</title>
<meta name="claude:search" content="Style variants for the muscle icons of a gym tracker, drawn from a 3D anatomy model. Each variant shows the whole figure from front and back, the eight anchor emblems at two sizes and three exercise icons, on a dark background with a pink highlight. Compare the variants and comment on the one to continue with.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Condensed:wght@600&display=swap">
<style>
:root{
  /* Layout: one band per variant; the two figures left, the icon rows right; stacks on a phone. */
  color-scheme:dark;
  --bg:#0b0b0f;--surface:#131318;--line:#24242c;--ink:#eeece6;--muted:#9b9ca2;--accent:#ff2e88;
  --display:"Barlow Condensed",Barlow,"Segoe UI",sans-serif;--body:Barlow,"Segoe UI",sans-serif;
}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.45 var(--body)}
main{max-width:1180px;margin:auto;padding:32px 20px 64px}
h1,h2,h3{font-family:var(--display);font-weight:600;line-height:1.05;margin:0;text-wrap:balance}
h1{font-size:40px}h2{font-size:28px}
h3{font:500 14px/1.3 var(--body);color:var(--muted);margin:0 0 10px}
p{margin:6px 0 0;color:var(--muted);max-width:64ch}
.ask{margin:18px 0 0;padding:0 0 0 20px;max-width:64ch}
.ask li{margin:4px 0}
section{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px 48px;padding:30px 0;border-top:1px solid var(--line);margin-top:30px}
section header{grid-column:1/-1;display:grid;grid-template-columns:auto 1fr;gap:0 14px;align-items:baseline}
section header p{grid-column:2}
.key{font:600 28px/1 var(--display);color:var(--accent)}
.bodies{display:flex;gap:8px}
.icons{display:flex;flex-direction:column;gap:6px}
.icons h3:not(:first-child){margin-top:18px}
.row{display:flex;flex-wrap:wrap;gap:10px 14px}
figure{margin:0;text-align:center;font-size:13px;color:var(--muted)}
figure img,figure svg{display:block;margin:0 auto 4px;max-width:100%;height:auto}
.row figure{width:128px}
.row figure:has(svg[width="64"]),.row figure:has(.ex){width:84px}
.ex{background:var(--surface);border-radius:10px}
.credit{margin-top:36px;font-size:14px}
.credit a{color:inherit}
@media(max-width:760px){section{grid-template-columns:minmax(0,1fr)}.bodies{justify-content:center}}
</style></head><body><main>
<h1>Muscle icon styles, round ${ROUND}</h1>
<p>New in this round: the quads no longer leave a loose pink spot below the kneecap. G on top is the chosen style; the others stay for comparison.</p>
<ol class="ask">
  <li>Which variant should I continue with: A to G?</li>
  <li>Lines: only between muscle groups, or around every muscle as in C?</li>
  <li>Is the fade in E the right width, or should it be shorter or longer?</li>
  <li>Are the crops right, or should an emblem show more or less of the body?</li>
</ol>
${VARIANTS.map(section).join('\n')}
<p class="credit">Figure drawn from the <a href="https://www.z-anatomy.com/">Z-Anatomy</a> model, CC BY-SA 4.0, which builds on BodyParts3D, © The Database Center for Life Science, CC BY 4.0. These pictures are shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
</main></body></html>
`;

mkdirSync(join(OUT, 'page'), { recursive: true });
writeFileSync(join(OUT, 'page', 'index.html'), html);
console.log(`page written: ${(html.length / 1024).toFixed(0)} KB`);
