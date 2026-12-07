// End-to-end: the real website (single-file build) running in jsdom against the real Code.gs.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createBackend } from './gas-harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [join(root, 'tools', 'build-single.mjs')], { stdio: 'ignore' });
const HTML = readFileSync(join(root, 'website', 'share', 'tj-industries.html'), 'utf8').replace(
  'BACKEND_URL: ""',
  'BACKEND_URL: "https://script.google.com/macros/s/TEST/exec"',
);

const opened = [];
afterEach(() => { while (opened.length) opened.pop().close(); });

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

function open(backend, { online = true } = {}) {
  const state = { online, calls: [] };
  const dom = new JSDOM(HTML, {
    url: 'https://tjindustries.in/',
    runScripts: 'dangerously',
    virtualConsole: new VirtualConsole().on('jsdomError', (e) => console.error('PAGE ERROR:', e.message, e.detail?.stack || '')),
    pretendToBeVisual: true,
    beforeParse(w) {
      w.scrollTo = () => {};
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      w.HTMLDialogElement.prototype.close = function () { this.open = false; };
      Object.defineProperty(w.navigator, 'onLine', { get: () => state.online });
      w.fetch = async (url, opts) => {
        if (!state.online) throw new TypeError('Failed to fetch');
        const body = JSON.parse(opts.body);
        state.calls.push(body.action);
        const res = backend.post(body);
        return { json: async () => JSON.parse(JSON.stringify(res)) };
      };
    },
  });
  opened.push(dom.window);
  return { dom, w: dom.window, d: dom.window.document, state };
}

async function login(d, w, pw) {
  for (let i = 0; i < 5; i++) d.querySelector('#logo').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  await wait();
  assert.equal(d.querySelector('#dlg').open, true, 'password dialog opens after 5 taps on the logo');
  d.querySelector('#dpw').value = pw;
  d.querySelector('#dlgForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(60);
}

test('website loads content from the backend and sends an enquiry', async () => {
  const b = createBackend();
  const { w, d } = open(b);
  await wait(60);
  assert.equal(d.querySelectorAll('#svc > div').length, 3, 'services from the Services sheet');
  assert.equal(d.querySelector('#tag').textContent, 'Reliable work, delivered on time.');

  w.location.hash = '#enquiry';
  await wait();
  const f = d.querySelector('#enquiry');
  f.elements.name.value = 'Ravi';
  f.elements.phone.value = '98765 43210';
  f.elements.email.value = 'ravi@example.com';
  f.elements.message.value = 'Need a steel gate';
  f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(60);

  assert.match(d.querySelector('#fmsg').textContent, /Thank you, Ravi\. We received your enquiry/);
  assert.match(d.querySelector('#after').textContent, /Also send on WhatsApp/);
  const enq = b.post({ action: 'getEnquiries', pin: '1066' }).enquiries;
  assert.equal(enq.length, 1);
  assert.equal(enq[0].phone, '919876543210', 'default +91 country code applied');
  assert.equal(b.sent.mail.length, 1, 'owner email sent');
  assert.equal(b.post({ action: 'getCustomers', pin: '1066' }).customers.length, 1, 'opt-in ticked by default');
});

test('offline enquiry is queued, offers WhatsApp/email, and is sent when back online', async () => {
  const b = createBackend();
  const { w, d, state } = open(b, { online: false });
  await wait(40);
  w.location.hash = '#enquiry';
  const f = d.querySelector('#enquiry');
  f.elements.name.value = 'Offline Olga';
  f.elements.phone.value = '+44 7700 900123';
  f.elements.message.value = 'Quote please';
  f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  assert.match(d.querySelector('#fmsg').textContent, /No internet right now/);
  const wa = d.querySelector('#after a').getAttribute('href');
  assert.match(decodeURIComponent(wa), /New enquiry from Offline Olga \(\+447700900123\): Quote please \| Monthly updates: Yes/);
  assert.equal(JSON.parse(w.localStorage.getItem('tj.queue')).length, 1);

  state.online = true;
  w.dispatchEvent(new w.Event('online'));
  await wait(80);
  assert.equal(b.post({ action: 'getEnquiries', pin: '1066' }).enquiries[0].name, 'Offline Olga');
  assert.equal(JSON.parse(w.localStorage.getItem('tj.queue')).length, 0);
});

test('hidden owner panel: wrong password, then enquiries, paste box and customers', async () => {
  const b = createBackend();
  b.post({ action: 'submitEnquiry', name: 'Ravi', phone: '919876543210', message: 'Gate', optin: true });
  const { w, d } = open(b);
  await wait(40);
  assert.equal(d.querySelector('#ownLink').hidden, true, 'no visible owner link for visitors');

  await login(d, w, '0000');
  assert.equal(d.querySelector('#de').textContent, 'Wrong password. Try again.');
  d.querySelector('#dpw').value = '1066';
  d.querySelector('#dlgForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(80);

  assert.equal(w.location.hash, '#owner');
  assert.equal(d.querySelector('[data-view=owner]').hidden, false);
  const row = d.querySelector('#enqList .item');
  assert.match(row.textContent, /Ravi/);
  assert.ok(row.classList.contains('new'), 'unread row has the orange border');
  assert.equal(d.querySelector('#ec').textContent, '1');

  // Mark as read
  [...row.querySelectorAll('button')].find((x) => x.textContent === 'Mark as read').click();
  await wait(40);
  assert.equal(b.post({ action: 'getEnquiries', pin: '1066' }).unread, 0);

  // Paste box fills the fields
  const paste = d.querySelector('#paste');
  paste.value = 'New enquiry from Meena (+91 90000 11111) meena@mail.com: Roof repair | Monthly updates: No';
  paste.dispatchEvent(new w.Event('input', { bubbles: true }));
  const ef = d.querySelector('#enqForm');
  assert.equal(ef.elements.name.value, 'Meena');
  assert.equal(ef.elements.phone.value, '+919000011111');
  assert.equal(ef.elements.email.value, 'meena@mail.com');
  assert.equal(ef.elements.message.value, 'Roof repair');
  assert.equal(ef.elements.optin.checked, false);
  ef.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await wait(60);
  assert.equal(b.post({ action: 'getEnquiries', pin: '1066' }).enquiries.length, 2);

  // Customers & reminders
  assert.match(d.querySelector('#due').textContent, /1 of 1 customers are due/);
  const crow = d.querySelector('#conList .item');
  assert.match(crow.textContent, /never reminded/);
  assert.match(crow.textContent, /Due/);
  const link = crow.querySelector('a');
  assert.match(decodeURIComponent(link.href), /wa\.me\/919876543210\?text=Hello Ravi, this is your monthly update/);
  link.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  await wait(40);
  assert.ok(b.post({ action: 'getCustomers', pin: '1066' }).customers[0].lastReminded > 0);
  assert.match(d.querySelector('#due').textContent, /0 of 1 customers are due/);
});

test('5 wrong owner passwords lock the login', async () => {
  const b = createBackend();
  const { w, d } = open(b);
  await wait(40);
  await login(d, w, 'bad');
  for (let i = 0; i < 4; i++) {
    d.querySelector('#dpw').value = 'bad';
    d.querySelector('#dlgForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await wait(30);
  }
  assert.match(d.querySelector('#de').textContent, /Too many wrong tries\. Try again in 60 seconds/);
});

test('Arabic switch sets right-to-left layout', async () => {
  const b = createBackend();
  const { d } = open(b);
  await wait(40);
  d.querySelector('#langBtn').click();
  assert.equal(d.documentElement.dir, 'rtl');
  assert.equal(d.querySelector('nav a[data-v=home]').textContent, 'الرئيسية');
});
