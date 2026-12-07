// node --test tests/   — checks the Apps Script backend logic with fake Google services.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackend } from './gas-harness.mjs';

const PIN = '1066';

test('setup creates every sheet with its headers and default settings', () => {
  const b = createBackend();
  assert.deepEqual(Object.keys(b.sheets).sort(), ['Customers', 'Devices', 'Enquiries', 'Projects', 'Services', 'Settings']);
  assert.deepEqual(b.sheets.Enquiries.rows[0], ['id', 'createdAt', 'name', 'phone', 'email', 'message', 'optin', 'read', 'source', 'type']);
  const keys = b.sheets.Settings.rows.slice(1).map((r) => r[0]);
  assert.ok(keys.includes('pinHash') && keys.includes('pinSalt') && keys.includes('reminderTemplate'));
  assert.ok(!b.sheets.Settings.rows.some((r) => r[1] === PIN), 'password must not be stored in plain text');
});

test('public site data never exposes the password hash or owner email', () => {
  const b = createBackend();
  const r = b.get({ action: 'getSite' });
  assert.equal(r.ok, true);
  assert.equal(r.settings.pinHash, undefined);
  assert.equal(r.settings.pinSalt, undefined);
  assert.equal(r.settings.ownerEmail, undefined);
  assert.equal(r.services.length, 3);
  assert.equal(r.settings.features.quote, true);
});

test('owner actions need the right pin, checked on the server', () => {
  const b = createBackend();
  assert.equal(b.post({ action: 'getEnquiries' }).error, 'wrong_pin');
  assert.equal(b.post({ action: 'getEnquiries', pin: '9999' }).error, 'wrong_pin');
  assert.equal(b.post({ action: 'getEnquiries', pin: PIN }).ok, true);
  assert.equal(b.get({ action: 'getEnquiries', pin: PIN }).error, 'post_required');
});

test('5 wrong passwords lock the panel for 60 seconds', () => {
  const b = createBackend();
  for (let i = 0; i < 4; i++) assert.equal(b.post({ action: 'login', pin: 'x' }).error, 'wrong_pin');
  const fifth = b.post({ action: 'login', pin: 'x' });
  assert.equal(fifth.error, 'locked');
  assert.equal(fifth.retryAfter, 60);
  assert.equal(b.post({ action: 'login', pin: PIN }).error, 'locked', 'even the right pin waits while locked');
});

test('new enquiry: saved, customer added once, push + email sent', () => {
  const b = createBackend();
  b.post({ action: 'registerDevice', pin: PIN, token: 'ExponentPushToken[abc]', platform: 'android', deviceName: 'Pixel' });
  const base = { action: 'submitEnquiry', name: 'Ravi', phone: '+91 98765 43210', email: 'ravi@example.com', message: 'Need a gate\nSecond line', optin: true };
  const r = b.post({ ...base, clientId: 'c1' });
  assert.equal(r.ok, true);
  b.post({ ...base, clientId: 'c2', name: 'Ravi K' });

  const enq = b.post({ action: 'getEnquiries', pin: PIN });
  assert.equal(enq.enquiries.length, 2);
  assert.equal(enq.unread, 2);
  assert.equal(enq.enquiries[0].phone, '919876543210');

  const cus = b.post({ action: 'getCustomers', pin: PIN }).customers;
  assert.equal(cus.length, 1, 'no duplicate customers by phone');
  assert.equal(cus[0].name, 'Ravi K');
  assert.equal(cus[0].source, 'enquiry');
  assert.equal(cus[0].lastReminded, 0);

  const push = b.sent.fetch.filter((f) => f.url.includes('exp.host/--/api/v2/push/send'));
  assert.equal(push.length, 2);
  const msg = JSON.parse(push[0].opts.payload)[0];
  assert.equal(msg.to, 'ExponentPushToken[abc]');
  assert.equal(msg.title, 'New enquiry from Ravi');
  assert.equal(msg.body, 'Need a gate');
  assert.deepEqual({ type: msg.data.type, id: msg.data.id }, { type: 'enquiry', id: r.id });
  assert.equal(msg.channelId, 'enquiries');

  assert.equal(b.sent.mail.length, 2);
  assert.equal(b.sent.mail[0].to, 'tjindustries_1993@yahoo.com');
  assert.match(b.sent.mail[0].body, /\+919876543210/);
  assert.equal(b.sent.mail[0].replyTo, 'ravi@example.com');
});

test('offline-queue retries with the same clientId are not saved twice', () => {
  const b = createBackend();
  const e = { action: 'submitEnquiry', name: 'A', phone: '919000000001', message: 'hi', optin: false, clientId: 'same' };
  b.post(e);
  assert.equal(b.post(e).duplicate, true);
  assert.equal(b.post({ action: 'getEnquiries', pin: PIN }).enquiries.length, 1);
  assert.equal(b.post({ action: 'getCustomers', pin: PIN }).customers.length, 0, 'no opt-in, no customer');
});

test('invalid enquiries are rejected with a clear message; honeypot is ignored', () => {
  const b = createBackend();
  assert.equal(b.post({ action: 'submitEnquiry', name: '', phone: '919000000001', message: 'x' }).error, 'invalid');
  assert.equal(b.post({ action: 'submitEnquiry', name: 'A', phone: '123', message: 'x' }).error, 'invalid');
  assert.equal(b.post({ action: 'submitEnquiry', name: 'A', phone: '919000000001', message: 'x', email: 'bad' }).error, 'invalid');
  assert.equal(b.post({ action: 'submitEnquiry', name: 'Bot', phone: '919000000001', message: 'spam', website: 'http://spam' }).ok, true);
  assert.equal(b.post({ action: 'getEnquiries', pin: PIN }).enquiries.length, 0);
});

test('dead push tokens are switched off', () => {
  const b = createBackend();
  b.post({ action: 'registerDevice', pin: PIN, token: 'ExponentPushToken[DEAD]', platform: 'ios' });
  b.post({ action: 'submitEnquiry', name: 'A', phone: '919000000001', message: 'x' });
  assert.equal(b.sheets.Devices.rows[1][3], false);
});

test('mark read, delete, reminders, template', () => {
  const b = createBackend();
  const { id } = b.post({ action: 'submitEnquiry', name: 'A', phone: '919000000001', message: 'x', optin: true });
  assert.equal(b.post({ action: 'markRead', pin: PIN, id }).unread, 0);
  b.post({ action: 'addCustomer', pin: PIN, name: 'Hand', phone: '+44 7700 900123', email: '' });
  const before = b.post({ action: 'getCustomers', pin: PIN }).customers;
  assert.equal(before.find((c) => c.phone === '447700900123').source, 'manual');
  b.post({ action: 'markReminded', pin: PIN, phones: ['447700900123'] });
  const after = b.post({ action: 'getCustomers', pin: PIN }).customers;
  assert.ok(after.find((c) => c.phone === '447700900123').lastReminded > 0);
  assert.equal(after.find((c) => c.phone === '919000000001').lastReminded, 0);
  b.post({ action: 'saveTemplate', pin: PIN, template: 'Hi {name}!' });
  assert.equal(b.post({ action: 'getCustomers', pin: PIN }).template, 'Hi {name}!');
  b.post({ action: 'removeCustomer', pin: PIN, phone: '447700900123' });
  assert.equal(b.post({ action: 'getCustomers', pin: PIN }).customers.length, 1);
  b.post({ action: 'deleteEnquiry', pin: PIN, id });
  assert.equal(b.post({ action: 'getEnquiries', pin: PIN }).enquiries.length, 0);
});

test('photo upload, project add, public listing, delete with re-entered password', () => {
  const b = createBackend();
  const data = Buffer.from('fake-jpeg').toString('base64');
  const p1 = b.post({ action: 'uploadPhoto', pin: PIN, name: 'a.jpg', mimeType: 'image/jpeg', data }).photo;
  const p2 = b.post({ action: 'uploadPhoto', pin: PIN, name: 'b.jpg', mimeType: 'image/jpeg', data }).photo;
  assert.deepEqual(b.sent.files[p1.id].sharing, ['ANYONE_WITH_LINK', 'VIEW']);
  assert.equal(b.post({ action: 'uploadPhoto', pin: PIN, name: 'c.gifx', mimeType: 'application/pdf', data }).error, 'unsupported_type');
  const big = Buffer.alloc(3 * 1024 * 1024 + 1).toString('base64');
  assert.equal(b.post({ action: 'uploadPhoto', pin: PIN, name: 'big.jpg', mimeType: 'image/jpeg', data: big }).error, 'too_large');

  const { id } = b.post({ action: 'addProject', pin: PIN, title: 'Gate', description: 'Steel gate', photoIds: [p1.id, p2.id], beforeAfter: true });
  const site = b.get({ action: 'getSite' });
  assert.equal(site.projects.length, 1, 'site cache was cleared after adding');
  assert.equal(site.projects[0].photos.length, 2);
  assert.equal(site.projects[0].beforeAfter, true);
  assert.match(site.projects[0].photos[0].url, /drive\.google\.com\/thumbnail\?id=/);

  b.post({ action: 'updateProject', pin: PIN, id, title: 'Gate 2', description: '', photoIds: [p2.id], beforeAfter: true });
  assert.deepEqual(b.sent.trashed, [p1.id], 'removed photo is trashed');
  assert.equal(b.get({ action: 'getProjects' }).projects[0].beforeAfter, false, 'one photo cannot be before/after');

  assert.equal(b.post({ action: 'deleteProject', pin: PIN, id, confirmPin: 'nope' }).error, 'wrong_pin');
  assert.equal(b.post({ action: 'deleteProject', pin: PIN, id, confirmPin: PIN }).ok, true);
  assert.equal(b.get({ action: 'getProjects' }).projects.length, 0);
  assert.ok(b.sent.trashed.includes(p2.id));
});

test('services, content, features and password change', () => {
  const b = createBackend();
  b.post({ action: 'saveServices', pin: PIN, services: [{ title: 'Welding', description: 'MIG/TIG' }, { title: '', description: 'dropped' }] });
  assert.deepEqual(b.get({ action: 'getServices' }).services, [{ title: 'Welding', description: 'MIG/TIG' }]);
  const r = b.post({ action: 'saveContent', pin: PIN, tagline: 'New tag', features: { quote: false }, faq: [{ q: 'Q?', a: 'A.' }], reviews: [{ name: 'X', text: 'Good', rating: 9 }] });
  assert.equal(r.settings.tagline, 'New tag');
  assert.equal(r.settings.reviews[0].rating, 5);
  assert.equal(b.post({ action: 'saveContent', pin: PIN, apkUrl: 'http://insecure' }).error, 'invalid');
  const site = b.get({ action: 'getSite' });
  assert.equal(site.settings.tagline, 'New tag');
  assert.equal(site.settings.features.quote, false);

  assert.equal(b.post({ action: 'changePin', pin: PIN, newPin: 'TJ-2027!' }).ok, true);
  assert.equal(b.post({ action: 'login', pin: PIN }).error, 'wrong_pin');
  assert.equal(b.post({ action: 'login', pin: 'TJ-2027!' }).ok, true);
});
