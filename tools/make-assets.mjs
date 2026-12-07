// Generates the app icon, splash, notification icon, favicons and the website Open Graph image.
// Run from the repo root:  node tools/make-assets.mjs   (needs: npm i -D sharp  inside app/)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'app', 'package.json'));
const sharp = require('sharp');

const STEEL = '#1f3a45';
const STEEL_DARK = '#0b1317';
const ORANGE = '#d9480f';
const INK = '#eef3f2';

// "TJ" drawn as blocky condensed shapes inside a 100x100 box.
const TJ = (fill) => `
  <path fill="${fill}" d="M8 18h40v15H35.5v51h-15V33H8z"/>
  <path fill="${fill}" d="M54 18h38v15h-6v39q0 12-12 12H62q-10 0-10-10V59h15v10h4V33H54z"/>`;

// Orange badge with TJ, size s, top-left (x,y), corner radius r.
const badge = (x, y, s, r = s * 0.06, letters = '#ffffff') => `
  <g transform="translate(${x} ${y})">
    <rect width="${s}" height="${s}" rx="${r}" fill="${ORANGE}"/>
    <g transform="translate(${s * 0.14} ${s * 0.14}) scale(${(s * 0.72) / 100})">${TJ(letters)}</g>
  </g>`;

// The word INDUSTRIES as simple strokes so no font is needed.
const LETTERS = {
  I: 'M0 0h4v20H0z',
  N: 'M0 0h4l7 12V0h4v20h-4L4 8v12H0z',
  D: 'M0 0h8q7 0 7 7v6q0 7-7 7H0zM4 4v12h4q3 0 3-3V7q0-3-3-3z',
  U: 'M0 0h4v14q0 2 2 2h3q2 0 2-2V0h4v15q0 5-5 5H5q-5 0-5-5z',
  S: 'M15 0v4H5q-1 0-1 1v2q0 1 1 1h6q4 0 4 4v4q0 4-4 4H0v-4h10q1 0 1-1v-3q0-1-1-1H4q-4 0-4-4V4q0-4 4-4z',
  T: 'M0 0h15v4H9.5v16h-4V4H0z',
  R: 'M0 0h10q5 0 5 5v3q0 4-4 5l4 7h-4.5l-3.6-6.5H4V20H0zM4 4v6h6q1 0 1-1V5q0-1-1-1z',
  E: 'M0 0h14v4H4v4h8v4H4v4h10v4H0z',
};
const WIDTH = { I: 4, N: 15, D: 15, U: 15, S: 15, T: 15, R: 15, E: 14 };
function word(text, x, y, h, fill) {
  const k = h / 20;
  let cx = 0;
  let out = '';
  for (const ch of text) {
    out += `<path fill="${fill}" transform="translate(${x + cx * k} ${y}) scale(${k})" d="${LETTERS[ch]}"/>`;
    cx += WIDTH[ch] + 5;
  }
  return { svg: out, width: (cx - 5) * k };
}

const svg = (w, h, body, bg) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${body}</svg>`);

async function png(file, w, h, body, bg) {
  mkdirSync(dirname(file), { recursive: true });
  await sharp(svg(w, h, body, bg)).png().toFile(file);
  console.log('wrote', file.replace(root, '.'));
}

const A = (f) => join(root, 'app', 'assets', f);
const W = (f) => join(root, 'website', f);

// App icon: steel background, orange badge, hazard stripe at the bottom.
const stripe = (w, y, h) => `<g><rect x="0" y="${y}" width="${w}" height="${h}" fill="${ORANGE}"/>${Array.from({ length: Math.ceil(w / (h * 1.6)) + 2 })
  .map((_, i) => `<path fill="${STEEL}" d="M${i * h * 1.6 - h} ${y + h}l${h} -${h}h${h * 0.8}l-${h} ${h}z"/>`)
  .join('')}</g>`;

await png(A('icon.png'), 1024, 1024, badge(212, 170, 600, 40) + stripe(1024, 900, 124), STEEL);
await png(A('android-icon-background.png'), 1024, 1024, '', STEEL);
await png(A('android-icon-foreground.png'), 1024, 1024, badge(287, 287, 450, 30));
await png(A('android-icon-monochrome.png'), 1024, 1024, `<g transform="translate(342 342) scale(3.4)">${TJ('#ffffff')}</g>`);
await png(A('notification-icon.png'), 96, 96, `<g transform="translate(8 8) scale(0.8)">${TJ('#ffffff')}</g>`);
await png(A('favicon.png'), 48, 48, badge(0, 0, 48, 4));
{
  const w = word('INDUSTRIES', 0, 0, 40, INK);
  const total = 400;
  const wx = (total - w.width) / 2;
  await png(A('splash-icon.png'), total, 400, badge(100, 30, 200, 12) + word('INDUSTRIES', wx, 290, 40, INK).svg);
}

// Website
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="${ORANGE}"/><g transform="translate(14 14) scale(.72)">${TJ('#ffffff')}</g></svg>`;
mkdirSync(W('assets'), { recursive: true });
(await import('node:fs')).writeFileSync(W('assets/favicon.svg'), faviconSvg);
console.log('wrote ./website/assets/favicon.svg');
await png(W('assets/favicon-32.png'), 32, 32, badge(0, 0, 32, 3));
await png(W('assets/apple-touch-icon.png'), 180, 180, badge(30, 30, 120, 8), STEEL);
await png(W('assets/icon-192.png'), 192, 192, badge(32, 32, 128, 8), STEEL);
await png(W('assets/icon-512.png'), 512, 512, badge(86, 86, 340, 20), STEEL);
{
  const t = word('INDUSTRIES', 0, 0, 86, INK);
  const body =
    badge(90, 150, 240, 14) +
    word('INDUSTRIES', 370, 228, 86, INK).svg +
    `<rect x="370" y="340" width="${t.width}" height="8" fill="${ORANGE}"/>` +
    stripe(1200, 560, 70);
  await png(W('assets/og-image.png'), 1200, 630, body, STEEL);
}
