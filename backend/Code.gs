/**
 * TJ Industries — shared backend for the mobile app and the website.
 *
 * Google Sheets (data) + Google Drive (project photos) + this Apps Script (API).
 * Deploy: Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
 *
 * First time: choose the function "setup" in the toolbar and press Run.
 * It creates every sheet with its columns, the Drive folder and the default settings
 * (owner password 1066). See backend/SHEETS.md for the column layout.
 *
 * Public actions (GET or POST):  getSite, getProjects, getServices, submitEnquiry
 * Owner actions (POST only, need "pin", checked here on the server):
 *   login, getEnquiries, markRead, deleteEnquiry, addEnquiry,
 *   getCustomers, addCustomer, removeCustomer, markReminded, saveTemplate,
 *   uploadPhoto, deletePhotos, addProject, updateProject, deleteProject,
 *   saveServices, saveContent, getOwnerSettings, changePin, registerDevice
 */

var DEFAULT_OWNER_EMAIL = 'tjindustries_1993@yahoo.com';
var DEFAULT_PIN = '1066';
var FOLDER_NAME = 'TJ Industries Projects';
var MAX_PHOTO_BYTES = 3 * 1024 * 1024;

var SHEETS = {
  Enquiries: ['id', 'createdAt', 'name', 'phone', 'email', 'message', 'optin', 'read', 'source', 'type'],
  Customers: ['phone', 'name', 'email', 'source', 'createdAt', 'lastReminded'],
  Projects: ['id', 'title', 'description', 'photoIds', 'beforeAfter', 'createdAt', 'updatedAt'],
  Services: ['order', 'title', 'description'],
  Settings: ['key', 'value'],
  Devices: ['token', 'platform', 'deviceName', 'enabled', 'createdAt', 'lastSeen']
};

// Columns that must stay plain text (phone numbers, ids, tokens).
var TEXT_COLUMNS = {
  Enquiries: ['id', 'phone'],
  Customers: ['phone'],
  Projects: ['id', 'photoIds'],
  Settings: ['key', 'value'],
  Devices: ['token']
};

var DEFAULT_SETTINGS = {
  tagline: 'Reliable work, delivered on time.',
  sub: 'Tell us what you need. We reply with a quote and a schedule.',
  phone: '+91 94434 23792',
  whatsapp: '919443423792',
  email: DEFAULT_OWNER_EMAIL,
  ownerEmail: DEFAULT_OWNER_EMAIL,
  address: 'Your address, your city',
  mapsQuery: 'TJ Industries',
  about: 'TJ Industries has delivered dependable industrial and maintenance work since 1993. We quote clearly, keep to the schedule and finish every job properly.',
  reminderTemplate: 'Hello {name}, this is your monthly update from TJ Industries. We are available for new work and maintenance. Reply to this message to book or get a quote.',
  features: JSON.stringify({ about: true, reviews: true, beforeAfter: true, quote: true, map: true, arabic: true, profilePdf: false, faq: true, privacy: true }),
  faq: JSON.stringify([
    { q: 'How soon do you reply?', a: 'We usually reply the same working day with a quote and a schedule.' },
    { q: 'Do you visit the site before quoting?', a: 'Yes, for larger jobs we visit first so the quote is accurate.' },
    { q: 'How do I stop the monthly update?', a: 'Reply STOP to any message, or tell us by phone or email, and we remove your number.' }
  ]),
  reviews: JSON.stringify([]),
  playUrl: '',
  appStoreUrl: '',
  apkUrl: '',
  profilePdfUrl: ''
};

// Settings never sent to the public.
var PRIVATE_SETTINGS = ['pinHash', 'pinSalt', 'ownerEmail', 'reminderTemplate'];
var JSON_SETTINGS = ['features', 'faq', 'reviews'];

/* ============================== HTTP ============================== */

function doGet(e) {
  return handle_((e && e.parameter) || {}, false);
}

function doPost(e) {
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (x) {
    return out_({ ok: false, error: 'bad_request', message: 'The request was not valid JSON.' });
  }
  return handle_(body, true);
}

function handle_(p, isPost) {
  try {
    var action = String(p.action || '');
    if (PUBLIC_ACTIONS.hasOwnProperty(action)) {
      return out_(merge_({ ok: true }, PUBLIC_ACTIONS[action](p)));
    }
    if (OWNER_ACTIONS.hasOwnProperty(action)) {
      if (!isPost) throw fail_('post_required', 'Owner actions must be sent with POST.');
      checkPin_(p.pin);
      return out_(merge_({ ok: true }, OWNER_ACTIONS[action](p)));
    }
    throw fail_('unknown_action', 'Unknown action: ' + action);
  } catch (err) {
    var res = { ok: false, error: err.code || 'server_error', message: String(err.message || err) };
    if (err.retryAfter) res.retryAfter = err.retryAfter;
    if (!err.code) console.error(err && err.stack ? err.stack : err);
    return out_(res);
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message, extra) {
  var e = new Error(message || code);
  e.code = code;
  if (extra) for (var k in extra) e[k] = extra[k];
  return e;
}

function merge_(a, b) {
  var o = {};
  for (var k in a) o[k] = a[k];
  for (var j in (b || {})) o[j] = b[j];
  return o;
}

/* ============================== ACTIONS ============================== */

var PUBLIC_ACTIONS = {
  getSite: function () {
    var cache = CacheService.getScriptCache();
    var hit = cache.get('site');
    if (hit) return JSON.parse(hit);
    var site = { settings: publicSettings_(), services: listServices_(), projects: listProjects_() };
    try { cache.put('site', JSON.stringify(site), 300); } catch (x) { /* too big for cache, fine */ }
    return site;
  },
  getProjects: function () { return { projects: listProjects_() }; },
  getServices: function () { return { services: listServices_() }; },
  submitEnquiry: function (p) { return submitEnquiry_(p, 'website', true); }
};

var OWNER_ACTIONS = {
  login: function () {
    return { unread: unreadCount_() };
  },

  getEnquiries: function () {
    var list = rows_('Enquiries').map(function (r) {
      return {
        id: String(r.id), createdAt: ms_(r.createdAt), name: String(r.name), phone: digits_(r.phone),
        email: String(r.email || ''), message: String(r.message || ''), optin: bool_(r.optin),
        read: bool_(r.read), source: String(r.source || ''), type: String(r.type || 'enquiry')
      };
    });
    list.sort(function (a, b) { return b.createdAt - a.createdAt; });
    return { enquiries: list, unread: list.filter(function (e) { return !e.read; }).length };
  },

  markRead: function (p) {
    withLock_(function () {
      var r = findRow_('Enquiries', 'id', String(p.id));
      if (!r) throw fail_('not_found', 'That enquiry no longer exists.');
      setCell_('Enquiries', r._row, 'read', p.read === false ? false : true);
    });
    return { unread: unreadCount_() };
  },

  deleteEnquiry: function (p) {
    withLock_(function () {
      var r = findRow_('Enquiries', 'id', String(p.id));
      if (r) sheet_('Enquiries').deleteRow(r._row);
    });
    return { unread: unreadCount_() };
  },

  addEnquiry: function (p) {
    return submitEnquiry_(p, 'manual', false);
  },

  getCustomers: function () {
    var list = rows_('Customers').map(function (r) {
      return {
        phone: digits_(r.phone), name: String(r.name || ''), email: String(r.email || ''),
        source: String(r.source || 'manual'), createdAt: ms_(r.createdAt), lastReminded: ms_(r.lastReminded)
      };
    });
    list.sort(function (a, b) { return b.createdAt - a.createdAt; });
    return { customers: list, template: getSettings_().reminderTemplate };
  },

  addCustomer: function (p) {
    var phone = digits_(p.phone);
    if (phone.length < 7 || phone.length > 15) throw fail_('invalid', 'Enter the number with the country code.');
    var email = clean_(p.email, 120);
    if (email && !isEmail_(email)) throw fail_('invalid', 'The email address does not look right.');
    withLock_(function () { upsertCustomer_(clean_(p.name, 80), phone, email, 'manual'); });
    return {};
  },

  removeCustomer: function (p) {
    withLock_(function () {
      var r = findRow_('Customers', 'phone', digits_(p.phone));
      if (r) sheet_('Customers').deleteRow(r._row);
    });
    return {};
  },

  markReminded: function (p) {
    var phones = (p.phones || []).map(digits_);
    var now = new Date();
    withLock_(function () {
      var sh = sheet_('Customers');
      var col = SHEETS.Customers.indexOf('lastReminded') + 1;
      rows_('Customers').forEach(function (r) {
        if (phones.indexOf(digits_(r.phone)) >= 0) sh.getRange(r._row, col).setValue(now);
      });
    });
    return { at: now.getTime() };
  },

  saveTemplate: function (p) {
    var t = clean_(p.template, 1000);
    if (!t) throw fail_('invalid', 'The reminder message cannot be empty.');
    setSetting_('reminderTemplate', t);
    return {};
  },

  uploadPhoto: function (p) {
    var mime = String(p.mimeType || 'image/jpeg').toLowerCase();
    if (!/^image\/(jpeg|jpg|png|webp|gif)$/.test(mime)) throw fail_('unsupported_type', 'This photo format is not supported. Please use JPG or PNG photos.');
    var data = String(p.data || '').replace(/^data:[^,]+,/, '');
    var bytes;
    try { bytes = Utilities.base64Decode(data); } catch (x) { throw fail_('bad_request', 'The photo data was damaged. Please try again.'); }
    if (!bytes.length) throw fail_('bad_request', 'The photo was empty.');
    if (bytes.length > MAX_PHOTO_BYTES) throw fail_('too_large', 'Each photo must be 3 MB or smaller.');
    var name = clean_(p.name, 120) || ('photo-' + Date.now() + '.jpg');
    var file = folder_().createFile(Utilities.newBlob(bytes, mime, name));
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { photo: photo_(file.getId()) };
  },

  deletePhotos: function (p) {
    (p.ids || []).forEach(trashPhoto_);
    return {};
  },

  addProject: function (p) {
    var title = clean_(p.title, 100);
    if (!title) throw fail_('invalid', 'Enter the project name.');
    var ids = (p.photoIds || []).map(String).filter(Boolean);
    if (!ids.length) throw fail_('invalid', 'Add at least one photo.');
    var id = newId_();
    var now = new Date();
    withLock_(function () {
      appendRow_('Projects', {
        id: id, title: title, description: clean_(p.description, 500), photoIds: ids.join(','),
        beforeAfter: !!p.beforeAfter && ids.length >= 2, createdAt: now, updatedAt: now
      });
    });
    clearSiteCache_();
    return { id: id };
  },

  updateProject: function (p) {
    var title = clean_(p.title, 100);
    if (!title) throw fail_('invalid', 'Enter the project name.');
    var removed = [];
    withLock_(function () {
      var r = findRow_('Projects', 'id', String(p.id));
      if (!r) throw fail_('not_found', 'That project no longer exists.');
      var oldIds = String(r.photoIds || '').split(',').filter(Boolean);
      var ids = p.photoIds ? p.photoIds.map(String).filter(Boolean) : oldIds;
      if (!ids.length) throw fail_('invalid', 'A project needs at least one photo.');
      removed = oldIds.filter(function (x) { return ids.indexOf(x) < 0; });
      setCell_('Projects', r._row, 'title', title);
      setCell_('Projects', r._row, 'description', clean_(p.description, 500));
      setCell_('Projects', r._row, 'photoIds', ids.join(','));
      setCell_('Projects', r._row, 'beforeAfter', !!p.beforeAfter && ids.length >= 2);
      setCell_('Projects', r._row, 'updatedAt', new Date());
    });
    removed.forEach(trashPhoto_);
    clearSiteCache_();
    return {};
  },

  deleteProject: function (p) {
    // A second password check, typed again by the owner just before deleting.
    checkPin_(p.confirmPin);
    var ids = [];
    withLock_(function () {
      var r = findRow_('Projects', 'id', String(p.id));
      if (!r) return;
      ids = String(r.photoIds || '').split(',').filter(Boolean);
      sheet_('Projects').deleteRow(r._row);
    });
    ids.forEach(trashPhoto_);
    clearSiteCache_();
    return {};
  },

  saveServices: function (p) {
    var list = (p.services || []).map(function (s) {
      return { title: clean_(s.title, 80), description: clean_(s.description, 400) };
    }).filter(function (s) { return s.title; });
    withLock_(function () {
      var sh = sheet_('Services');
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, SHEETS.Services.length).clearContent();
      if (list.length) {
        sh.getRange(2, 1, list.length, 3).setValues(list.map(function (s, i) { return [i + 1, s.title, s.description]; }));
      }
    });
    clearSiteCache_();
    return { services: listServices_() };
  },

  saveContent: function (p) {
    var text = { tagline: 120, sub: 200, about: 2000, address: 300, mapsQuery: 200, phone: 30, whatsapp: 20, email: 120, ownerEmail: 120, playUrl: 500, appStoreUrl: 500, apkUrl: 500, profilePdfUrl: 500 };
    Object.keys(text).forEach(function (k) {
      if (p[k] === undefined) return;
      var v = clean_(p[k], text[k]);
      if (k === 'whatsapp') v = digits_(v);
      if ((k === 'email' || k === 'ownerEmail') && v && !isEmail_(v)) throw fail_('invalid', 'The email address does not look right.');
      if (/Url$/.test(k) && v && !/^https:\/\//i.test(v)) throw fail_('invalid', 'Links must start with https://');
      setSetting_(k, v);
    });
    if (p.features !== undefined) setSetting_('features', JSON.stringify(p.features || {}));
    if (p.faq !== undefined) {
      setSetting_('faq', JSON.stringify((p.faq || []).map(function (f) {
        return { q: clean_(f.q, 200), a: clean_(f.a, 1000) };
      }).filter(function (f) { return f.q; })));
    }
    if (p.reviews !== undefined) {
      setSetting_('reviews', JSON.stringify((p.reviews || []).map(function (r) {
        return { name: clean_(r.name, 80), text: clean_(r.text, 600), rating: Math.max(1, Math.min(5, Number(r.rating) || 5)) };
      }).filter(function (r) { return r.text; })));
    }
    clearSiteCache_();
    return { settings: ownerSettings_() };
  },

  getOwnerSettings: function () {
    return { settings: ownerSettings_() };
  },

  changePin: function (p) {
    var n = String(p.newPin || '');
    if (n.length < 4 || n.length > 64) throw fail_('invalid', 'The new password must be 4 to 64 characters.');
    var salt = Utilities.getUuid();
    setSetting_('pinSalt', salt);
    setSetting_('pinHash', hash_(salt, n));
    return {};
  },

  registerDevice: function (p) {
    var token = String(p.token || '');
    if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) throw fail_('invalid', 'That is not an Expo push token.');
    var enabled = p.enabled === false ? false : true;
    withLock_(function () {
      var r = findRow_('Devices', 'token', token);
      if (r) {
        setCell_('Devices', r._row, 'enabled', enabled);
        setCell_('Devices', r._row, 'lastSeen', new Date());
        if (p.deviceName) setCell_('Devices', r._row, 'deviceName', clean_(p.deviceName, 80));
      } else {
        appendRow_('Devices', {
          token: token, platform: clean_(p.platform, 20), deviceName: clean_(p.deviceName, 80),
          enabled: enabled, createdAt: new Date(), lastSeen: new Date()
        });
      }
    });
    return { enabled: enabled };
  }
};

/* ============================== ENQUIRIES ============================== */

function submitEnquiry_(p, source, notify) {
  if (p.website) return { id: 'ok' }; // honeypot field filled in = spam bot

  var name = clean_(p.name, 80);
  var phone = digits_(p.phone);
  var email = clean_(p.email, 120);
  var message = clean_(p.message, 2000);
  var optin = p.optin === true || p.optin === 'true' || p.optin === 'on';
  var type = p.type === 'quote' ? 'quote' : 'enquiry';

  if (!name) throw fail_('invalid', 'Please enter your name.');
  if (phone.length < 7 || phone.length > 15) throw fail_('invalid', 'Enter your number with the country code.');
  if (email && !isEmail_(email)) throw fail_('invalid', 'The email address does not look right.');
  if (!message) throw fail_('invalid', 'Please tell us what you need.');

  // The app and website retry from an offline queue; clientId stops duplicates.
  var cache = CacheService.getScriptCache();
  var cid = p.clientId ? 'cid_' + String(p.clientId).slice(0, 60) : '';
  if (cid) {
    var seen = cache.get(cid);
    if (seen) return { id: seen, duplicate: true };
  }

  var id = newId_();
  var enq = { id: id, createdAt: new Date(), name: name, phone: phone, email: email, message: message, optin: optin, read: false, source: source, type: type };

  withLock_(function () {
    appendRow_('Enquiries', enq);
    if (optin) upsertCustomer_(name, phone, email, 'enquiry');
  });
  if (cid) cache.put(cid, id, 21600);

  if (notify) {
    var unread = unreadCount_();
    try { sendPush_(enq, unread); } catch (x) { console.error('Push failed: ' + x); }
    try { sendEnquiryEmail_(enq); } catch (x) { console.error('Email failed: ' + x); }
  }
  return { id: id };
}

function upsertCustomer_(name, phone, email, source) {
  var r = findRow_('Customers', 'phone', phone);
  if (r) {
    if (name) setCell_('Customers', r._row, 'name', name);
    if (email) setCell_('Customers', r._row, 'email', email);
    return;
  }
  appendRow_('Customers', { phone: phone, name: name, email: email, source: source, createdAt: new Date(), lastReminded: '' });
}

function unreadCount_() {
  return rows_('Enquiries').filter(function (r) { return !bool_(r.read); }).length;
}

function firstLine_(s) {
  var line = String(s || '').split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || '';
  return line.length > 140 ? line.slice(0, 137) + '…' : line;
}

function sendPush_(enq, unread) {
  var tokens = rows_('Devices').filter(function (d) {
    return bool_(d.enabled, true) && /^Expo(nent)?PushToken\[/.test(String(d.token));
  }).map(function (d) { return String(d.token); });
  if (!tokens.length) return;

  for (var i = 0; i < tokens.length; i += 100) {
    var chunk = tokens.slice(i, i + 100);
    var messages = chunk.map(function (t) {
      return {
        to: t,
        title: (enq.type === 'quote' ? 'New quote request from ' : 'New enquiry from ') + enq.name,
        body: firstLine_(enq.message),
        data: { type: 'enquiry', id: enq.id },
        sound: 'default',
        badge: unread,
        channelId: 'enquiries',
        priority: 'high'
      };
    });
    var res = UrlFetchApp.fetch('https://exp.host/--/api/v2/push/send', {
      method: 'post',
      contentType: 'application/json',
      headers: { Accept: 'application/json' },
      payload: JSON.stringify(messages),
      muteHttpExceptions: true
    });
    var json = {};
    try { json = JSON.parse(res.getContentText()); } catch (x) { /* ignore */ }
    (json.data || []).forEach(function (ticket, j) {
      if (ticket && ticket.status === 'error' && ticket.details && ticket.details.error === 'DeviceNotRegistered') {
        withLock_(function () {
          var r = findRow_('Devices', 'token', chunk[j]);
          if (r) setCell_('Devices', r._row, 'enabled', false);
        });
      }
    });
  }
}

function sendEnquiryEmail_(enq) {
  var s = getSettings_();
  var to = s.ownerEmail || DEFAULT_OWNER_EMAIL;
  var kind = enq.type === 'quote' ? 'quote request' : 'enquiry';
  var when = Utilities.formatDate(enq.createdAt, Session.getScriptTimeZone(), 'dd MMM yyyy, HH:mm');
  var lines = [
    'New ' + kind + ' from the TJ Industries website / app',
    '',
    'Name: ' + enq.name,
    'Phone / WhatsApp: +' + enq.phone,
    'Email: ' + (enq.email || '(not given)'),
    'Date / time: ' + when,
    'Monthly updates: ' + (enq.optin ? 'Yes' : 'No'),
    '',
    'Message:',
    enq.message,
    '',
    'Reply on WhatsApp: https://wa.me/' + enq.phone,
    'Call: tel:+' + enq.phone
  ];
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;color:#16252c">' +
    '<div style="background:#1f3a45;color:#eef3f2;padding:14px 18px;font-size:20px;font-weight:bold">' +
    '<span style="background:#d9480f;color:#fff;padding:2px 8px;border-radius:3px">TJ</span> Industries — new ' + esc(kind) + '</div>' +
    '<div style="border-top:4px dashed #d9480f;padding:16px 18px;background:#fff">' +
    '<p><b>Name:</b> ' + esc(enq.name) + '<br><b>Phone / WhatsApp:</b> +' + esc(enq.phone) +
    '<br><b>Email:</b> ' + esc(enq.email || '(not given)') + '<br><b>Date / time:</b> ' + esc(when) +
    '<br><b>Monthly updates:</b> ' + (enq.optin ? 'Yes' : 'No') + '</p>' +
    '<p style="white-space:pre-wrap;border-left:4px solid #d9480f;padding-left:12px">' + esc(enq.message) + '</p>' +
    '<p><a href="https://wa.me/' + enq.phone + '" style="background:#d9480f;color:#fff;padding:8px 14px;text-decoration:none;border-radius:4px">Reply on WhatsApp</a> ' +
    '&nbsp;<a href="tel:+' + enq.phone + '">Call +' + esc(enq.phone) + '</a></p></div></div>';

  var opts = { to: to, subject: 'New ' + kind + ' from ' + enq.name, body: lines.join('\n'), htmlBody: html, name: 'TJ Industries' };
  if (enq.email) opts.replyTo = enq.email;
  MailApp.sendEmail(opts);
}

/* ============================== PROJECTS / SERVICES ============================== */

function photo_(id) {
  return {
    id: id,
    url: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600',
    thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w600'
  };
}

function listProjects_() {
  var list = rows_('Projects').map(function (r) {
    var ids = String(r.photoIds || '').split(',').filter(Boolean);
    return {
      id: String(r.id), title: String(r.title || ''), description: String(r.description || ''),
      photos: ids.map(photo_), beforeAfter: bool_(r.beforeAfter) && ids.length >= 2,
      createdAt: ms_(r.createdAt), updatedAt: ms_(r.updatedAt)
    };
  }).filter(function (p) { return p.title && p.photos.length; });
  list.sort(function (a, b) { return b.createdAt - a.createdAt; });
  return list;
}

function listServices_() {
  var list = rows_('Services').filter(function (r) { return String(r.title || '').trim(); });
  list.sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); });
  return list.map(function (r) { return { title: String(r.title), description: String(r.description || '') }; });
}

function trashPhoto_(id) {
  try { DriveApp.getFileById(String(id)).setTrashed(true); } catch (x) { /* already gone */ }
}

function folder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (x) { /* recreate below */ }
  }
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

/* ============================== SETTINGS & PIN ============================== */

function getSettings_() {
  var s = {};
  for (var k in DEFAULT_SETTINGS) s[k] = DEFAULT_SETTINGS[k];
  rows_('Settings').forEach(function (r) { if (r.key) s[String(r.key)] = String(r.value); });
  return s;
}

function parseSettings_(s) {
  var o = {};
  for (var k in s) {
    if (JSON_SETTINGS.indexOf(k) >= 0) {
      try { o[k] = JSON.parse(s[k] || 'null'); } catch (x) { o[k] = null; }
    } else {
      o[k] = s[k];
    }
  }
  return o;
}

function publicSettings_() {
  var s = getSettings_();
  PRIVATE_SETTINGS.forEach(function (k) { delete s[k]; });
  return parseSettings_(s);
}

function ownerSettings_() {
  var s = getSettings_();
  delete s.pinHash;
  delete s.pinSalt;
  return parseSettings_(s);
}

function setSetting_(key, value) {
  withLock_(function () {
    var r = findRow_('Settings', 'key', key);
    if (r) setCell_('Settings', r._row, 'value', String(value));
    else appendRow_('Settings', { key: key, value: String(value) });
  });
}

function hash_(salt, pin) {
  var v = salt + ':' + pin;
  for (var i = 0; i < 100; i++) {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, v, Utilities.Charset.UTF_8);
    v = bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  }
  return v;
}

function verifyPin_(pin) {
  if (!pin) return false;
  var s = getSettings_();
  if (!s.pinHash || !s.pinSalt) return String(pin) === DEFAULT_PIN;
  return hash_(s.pinSalt, String(pin)) === s.pinHash;
}

/**
 * Wrong passwords are counted on the server. After every 5 wrong tries the
 * owner panel is locked: 60 seconds, then 2, 4, 8 … minutes (max 1 hour).
 */
function checkPin_(pin) {
  var cache = CacheService.getScriptCache();
  var until = Number(cache.get('lockUntil') || 0);
  if (Date.now() < until) {
    var secs = Math.ceil((until - Date.now()) / 1000);
    throw fail_('locked', 'Too many wrong tries. Try again in ' + secs + ' seconds.', { retryAfter: secs });
  }
  if (verifyPin_(pin)) {
    cache.remove('fails');
    return;
  }
  var fails = Number(cache.get('fails') || 0) + 1;
  cache.put('fails', String(fails), 21600);
  if (fails % 5 === 0) {
    var lock = Math.min(3600, 60 * Math.pow(2, fails / 5 - 1));
    cache.put('lockUntil', String(Date.now() + lock * 1000), lock + 5);
    throw fail_('locked', 'Too many wrong tries. Try again in ' + lock + ' seconds.', { retryAfter: lock });
  }
  throw fail_('wrong_pin', 'Wrong password. Try again.');
}

function clearSiteCache_() {
  CacheService.getScriptCache().remove('site');
}

/* ============================== SHEET HELPERS ============================== */

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw fail_('not_set_up', 'Run the setup function once from the Apps Script editor.');
  return active;
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw fail_('not_set_up', 'The sheet "' + name + '" is missing. Run the setup function again.');
  return sh;
}

function rows_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var head = SHEETS[name];
  var values = sh.getRange(2, 1, last - 1, head.length).getValues();
  return values.map(function (row, i) {
    var o = { _row: i + 2 };
    head.forEach(function (h, j) { o[h] = row[j]; });
    return o;
  });
}

function findRow_(name, col, value) {
  var v = String(value);
  var list = rows_(name);
  for (var i = 0; i < list.length; i++) {
    var cell = col === 'phone' ? digits_(list[i][col]) : String(list[i][col]);
    if (cell === v) return list[i];
  }
  return null;
}

function appendRow_(name, obj) {
  sheet_(name).appendRow(SHEETS[name].map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function setCell_(name, row, col, value) {
  sheet_(name).getRange(row, SHEETS[name].indexOf(col) + 1).setValue(value);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ============================== SMALL HELPERS ============================== */

function digits_(s) { return String(s === undefined || s === null ? '' : s).replace(/\D/g, '').replace(/^00/, ''); }
function clean_(s, max) { return String(s === undefined || s === null ? '' : s).trim().slice(0, max); }
function isEmail_(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function bool_(v, dflt) {
  if (v === '' || v === undefined || v === null) return !!dflt;
  return v === true || String(v).toUpperCase() === 'TRUE';
}
function ms_(v) {
  if (!v) return 0;
  if (Object.prototype.toString.call(v) === '[object Date]') return v.getTime();
  var t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
}

/* ============================== ONE-TIME SETUP ============================== */

/**
 * Run this once from the Apps Script editor (choose "setup", press Run, allow access).
 * Safe to run again: it only adds what is missing and never deletes data.
 */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open this script from the Google Sheet (Extensions > Apps Script) and run setup again.');
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());

  Object.keys(SHEETS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var head = SHEETS[name];
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#1f3a45').setFontColor('#eef3f2');
    sh.setFrozenRows(1);
    (TEXT_COLUMNS[name] || []).forEach(function (col) {
      sh.getRange(1, head.indexOf(col) + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    });
  });
  var blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);

  // Default settings (only those not set yet).
  var have = {};
  rows_('Settings').forEach(function (r) { have[String(r.key)] = true; });
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (!have[k]) appendRow_('Settings', { key: k, value: DEFAULT_SETTINGS[k] });
  });
  if (!have.pinHash) {
    var salt = Utilities.getUuid();
    appendRow_('Settings', { key: 'pinSalt', value: salt });
    appendRow_('Settings', { key: 'pinHash', value: hash_(salt, DEFAULT_PIN) });
  }

  // Default services.
  if (!rows_('Services').length) {
    sheet_('Services').getRange(2, 1, 3, 3).setValues([
      [1, 'Fabrication and welding', 'Steel structures, frames, gates and custom fabrication to your drawings.'],
      [2, 'Installation and erection', 'Site installation of machinery, sheds and structures, done safely and on schedule.'],
      [3, 'Maintenance and repair', 'Planned maintenance and fast breakdown repair to keep your work running.']
    ]);
  }

  var f = folder_();
  clearSiteCache_();

  // Touch the services that need permission so the owner approves them all now.
  MailApp.getRemainingDailyQuota();
  UrlFetchApp.fetch('https://exp.host', { muteHttpExceptions: true });

  Logger.log('Setup complete. Photos folder: ' + f.getUrl());
  Logger.log('Now deploy: Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.');
}

/** Optional: send yourself a test email and push notification. */
function testNotifications() {
  var enq = { id: 'test', createdAt: new Date(), name: 'Test customer', phone: '919443423792', email: '', message: 'This is a test enquiry from the setup.\nYou can ignore it.', optin: false, read: false, source: 'test', type: 'enquiry' };
  sendEnquiryEmail_(enq);
  sendPush_(enq, unreadCount_());
  Logger.log('Test email and push sent.');
}
