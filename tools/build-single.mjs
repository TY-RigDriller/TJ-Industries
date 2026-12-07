// Builds website/share/tj-industries.html: the whole website in ONE file (styles, settings and
// script inlined). Send this file to customers on WhatsApp; it talks to the same Apps Script backend.
// Run from anywhere:  node tools/build-single.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..', 'website');
const read = (f) => readFileSync(join(web, f), 'utf8');

const config = read('config.js');
if (!/BACKEND_URL:\s*"https:\/\//.test(config)) {
  console.warn('Warning: BACKEND_URL in website/config.js is empty. The shared file will not reach the backend until you set it and build again.');
}

const favicon = 'data:image/svg+xml,' + encodeURIComponent(read('assets/favicon.svg'));
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');

let html = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read('styles.css') + '\n</style>')
  .replace('<script src="config.js"></script>', () => '<script>\n' + safe(config) + '\n</script>')
  .replace('<script src="app.js"></script>', () => '<script>\n' + safe(read('app.js')) + '\n</script>')
  .replace(/<link rel="icon" href="assets\/favicon\.svg"[^>]*>/, `<link rel="icon" href="${favicon}" type="image/svg+xml">`)
  .replace(/<link rel="icon" href="assets\/favicon-32\.png"[^>]*>\n?/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '')
  .replace(/<link rel="manifest"[^>]*>\n?/, '');

// Links to other pages must be absolute when the file is opened from a phone's Downloads folder.
const site = (config.match(/SITE_URL:\s*"([^"]+)"/) || [])[1] || 'https://tjindustries.in';
html = html.replace(/href="privacy\.html"/g, `href="${site}/privacy.html"`);

mkdirSync(join(web, 'share'), { recursive: true });
writeFileSync(join(web, 'share', 'tj-industries.html'), html);
console.log('Built website/share/tj-industries.html (' + Math.round(html.length / 1024) + ' KB)');
