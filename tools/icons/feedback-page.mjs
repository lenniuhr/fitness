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

const ROUND = 13;
const VARIANTS = [['H', 'The whole figure', 'Emblems and exercise icons with the new attachments.']];
// Every muscle of the app, with the place where its attachment shows.
const MUSCLES = [
  ['chest', 'Chest', 'At the breastbone'],
  ['shoulders', 'Front shoulder', 'At the upper arm'],
  ['sideDelts', 'Side shoulder', 'At the upper arm'],
  ['rearDelts', 'Rear shoulder', 'At the upper arm'],
  ['biceps', 'Biceps', 'At the shoulder and the elbow'],
  ['triceps', 'Triceps', 'At the shoulder and the elbow'],
  ['forearms', 'Forearms', 'Towards the wrist'],
  ['abs', 'Abs', 'Between the blocks and at the bottom'],
  ['quads', 'Quads', 'At the hip and above the knee'],
  ['hamstrings', 'Hamstrings', 'Under the glutes and at the knee'],
  ['glutes', 'Glutes', 'At the sacrum'],
  ['calves', 'Calves', 'At the knee and the Achilles tendon'],
  ['lats', 'Lats', 'Along the lower back and at the armpit'],
  ['upperBack', 'Upper back', 'Along the spine'],
  ['lowerBack', 'Lower back', 'At the top and at the sacrum'],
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

const LARGE = ['front', 'front-lit', 'back', 'back-lit'];
const compare = ([key, name, , label = key]) => `
<section class="large" id="large-${key}">
  <header><span class="key">${label}</span><h2>${name}</h2></header>
  <div class="four">${LARGE.map((n) => `<img src="${img(key, `large-${n}`)}" alt="${name}, ${n.replace('-lit', ' with muscles highlighted')}" width="390" height="810">`).join('')}</div>
</section>`;

const section = ([key, name, about, label = key]) => `
<section id="variant-${key.toLowerCase()}">
  <header><span class="key">${label}</span><h2>${name}</h2><p>${about}</p></header>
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
<meta name="claude:search" content="The figure for the muscle icons of a gym tracker, drawn from a 3D anatomy model. Every muscle is shown highlighted with its attachment in a paler pink, then the whole figure large from front and back, as eight anchor emblems at two sizes and as three exercise icons. Comment on the muscles whose pale part should change.">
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
.muscles{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:24px 16px;margin-top:30px}
.muscles img{width:100%;background:var(--surface);border-radius:12px;margin-bottom:8px}
.muscles b{display:block;color:var(--ink);font-weight:600;font-size:17px}
.sub{margin-top:48px}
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
.large{display:block;padding-bottom:10px}
.large header{margin-bottom:14px}
.four{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.four img{display:block;width:100%;height:auto}
.credit{margin-top:36px;font-size:14px}
.credit a{color:inherit}
@media(max-width:760px){section{grid-template-columns:minmax(0,1fr)}.bodies{justify-content:center}.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body><main>
<h1>Muscle icon styles, round ${ROUND}</h1>
<p>New in this round: the lats are less pale, and the pale strips that ran up into the quads and other muscles are gone. Nothing is in the app yet.</p>
<ol class="ask">
  <li>Are all muscles right now?</li>
  <li>Feet from the back: level or tipped? Both are below the muscles.</li>
</ol>
<div class="muscles">${MUSCLES.map(([id, label, where]) => `<figure><img src="${img('H', `muscle-${id}`)}" alt="${label} highlighted" width="320" height="320"><figcaption><b>${label}</b>${where}</figcaption></figure>`).join('')}</div>
<h2 class="sub">Feet from the back</h2>
<div class="muscles">
  <figure><img src="${img('feet', 'level')}" alt="Level feet from the back" width="400" height="400"><figcaption><b>Level, recommended</b>The heel and the whole Achilles tendon are visible</figcaption></figure>
  <figure><img src="${img('feet', 'tipped')}" alt="Tipped feet from the back" width="400" height="400"><figcaption><b>Tipped, as from the front</b>Same leg length as in front, but no clear heel</figcaption></figure>
</div>
${VARIANTS.map(compare).join('\n')}
<h2 class="sub">As icons</h2>
${VARIANTS.map(section).join('\n')}
<p class="credit">Figure drawn from the <a href="https://www.z-anatomy.com/">Z-Anatomy</a> model, CC BY-SA 4.0, which builds on BodyParts3D, © The Database Center for Life Science, CC BY 4.0. These pictures are shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
</main></body></html>
`;

mkdirSync(join(OUT, 'page'), { recursive: true });
writeFileSync(join(OUT, 'page', 'index.html'), html);
console.log(`page written: ${(html.length / 1024).toFixed(0)} KB`);
