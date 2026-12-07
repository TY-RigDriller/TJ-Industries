// Runs backend/Code.gs in Node with in-memory fakes of the Google services it uses.
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function createBackend() {
  const sent = { mail: [], fetch: [], trashed: [], files: {} };
  const sheets = {};

  function makeSheet(name) {
    const rows = [];
    const sh = {
      name,
      rows,
      getLastRow: () => rows.length,
      getMaxRows: () => 1000,
      setFrozenRows() {},
      appendRow: (r) => { rows.push(r.slice()); },
      deleteRow: (n) => { rows.splice(n - 1, 1); },
      getDataRange: () => sh.getRange(1, 1, rows.length, Math.max(1, ...rows.map((r) => r.length))),
      getRange(r, c, nr = 1, nc = 1) {
        const range = {
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
          setValues(v) {
            v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); });
            return range;
          },
          setValue(x) { rows[r - 1] = rows[r - 1] || []; rows[r - 1][c - 1] = x; return range; },
          clearContent() { for (let i = 0; i < nr; i++) if (rows[r - 1 + i]) for (let j = 0; j < nc; j++) rows[r - 1 + i][c - 1 + j] = ''; return range; },
          setNumberFormat: () => range, setFontWeight: () => range, setBackground: () => range, setFontColor: () => range,
        };
        return range;
      },
    };
    return sh;
  }
  const ss = {
    getId: () => 'sheet-id',
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = makeSheet(n)),
    getSheets: () => Object.values(sheets),
    deleteSheet: (s) => { delete sheets[s.name]; },
  };
  const props = {};
  const cache = {};
  const files = sent.files;
  const folder = {
    getId: () => 'folder-id',
    getUrl: () => 'https://drive.google.com/folder-id',
    createFile(blob) {
      const id = 'f' + Object.keys(files).length + 'x' + Math.random().toString(36).slice(2, 6);
      files[id] = { blob, sharing: null };
      return { getId: () => id, setSharing: (a, p) => { files[id].sharing = [a, p]; } };
    },
  };

  const ctx = {
    console,
    JSON, Math, Date, Object, String, Number, Array, Error, RegExp, isNaN, parseInt,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: () => randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(createHash('sha256').update(s, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      base64Decode: (s) => Array.from(Buffer.from(s, 'base64')),
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
      formatDate: (d) => d.toISOString(),
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
      getFolderById: () => folder,
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: () => folder,
      getFileById: (id) => ({ setTrashed: () => { sent.trashed.push(id); } }),
    },
    MailApp: { sendEmail: (o) => sent.mail.push(o), getRemainingDailyQuota: () => 100 },
    UrlFetchApp: {
      fetch(url, opts = {}) {
        sent.fetch.push({ url, opts });
        const msgs = opts.payload ? JSON.parse(opts.payload) : [];
        return { getContentText: () => JSON.stringify({ data: msgs.map((m) => (m.to.includes('DEAD') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: 'x' })) }) };
      },
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ content: s, setMimeType() { return this; } }) },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(root, 'backend', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  ctx.setup();

  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).content);
  const get = (params) => JSON.parse(ctx.doGet({ parameter: params }).content);
  return { post, get, sheets, sent, cache, ctx };
}
