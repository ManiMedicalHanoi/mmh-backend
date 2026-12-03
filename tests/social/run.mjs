#!/usr/bin/env node
/* MMH Social Pulse — bộ test máy chủ đã khoá (docs/social-pulse/…Test_v0.1.md ▸ mục 2).
   Chạy: node tests/social/run.mjs
   Nạp mọi file .gs của backends/social vào vm, giả lập Google Apps Script (Sheet, Properties, Cache, UrlFetch…) + Meta Graph API.
   Không gọi Meta / Claude thật. S-10…S-17 (Claude, bản tin) thuộc mốc M2 — chưa có code ⇒ in "CHƯA LÀM". */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../backends/social');
const SECRET = 'x'.repeat(40);
const META_TOKEN = 'EAAsecretTOKEN1234567890abcdefXYZ';
const CLAUDE_KEY = 'sk-ant-api03-SECRETKEY-zzz';
const DAY0 = Date.parse('2026-12-03T01:00:00Z');   // 08:00 giờ VN

/* ───────── Sheet giả ───────── */
function mkSheet(name) {
  const sh = { name, data: [], frozen: 0,
    getName: () => name,
    getLastRow: () => { let n = sh.data.length; while (n && sh.data[n - 1].every(v => v === '' || v === null || v === undefined)) n--; return n; },
    getLastColumn: () => sh.data.reduce((m, r) => { let n = r.length; while (n && (r[n - 1] === '' || r[n - 1] === undefined)) n--; return Math.max(m, n); }, 0),
    getRange: (r, c, nr = 1, nc = 1) => rng(sh, r, c, nr, nc),
    appendRow: row => { sh.data[sh.getLastRow()] = row.map(clean); return sh; },
    setFrozenRows: n => { sh.frozen = n; }, deleteRows: (r, n) => { sh.data.splice(r - 1, n); },
    hideSheet: () => {} };
  return sh;
}
function clean(v) { return typeof v === 'string' && v[0] === "'" ? v.slice(1) : v; }
function rng(sh, r, c, nr, nc) {
  const o = {
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const row = sh.data[r - 1 + i] || []; const v = row[c - 1 + j]; return v === undefined ? '' : v; })),
    getValue: () => o.getValues()[0][0],
    setValues: V => { if (V.length !== nr || V.some(x => x.length !== nc)) throw new Error(`setValues kích thước sai ${V.length}x${V[0] && V[0].length} ≠ ${nr}x${nc}`);
      V.forEach((row, i) => { const R = sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; row.forEach((v, j) => { R[c - 1 + j] = clean(v); }); }); return o; },
    clearContent: () => { for (let i = 0; i < nr; i++) { const R = sh.data[r - 1 + i]; if (R) for (let j = 0; j < nc; j++) R[c - 1 + j] = ''; } return o; },
    setFontWeight: () => o, setBackground: () => o, setNote: () => o, setWrap: () => o };
  return o;
}
function mkBook(id, name) {
  const b = { id, name, sheets: [mkSheet('Trang tính1')], tz: '',
    getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id, setSpreadsheetTimeZone: t => { b.tz = t; },
    getSheetByName: n => b.sheets.find(s => s.name === n) || null, getSheets: () => b.sheets.slice(),
    insertSheet: n => { const s = mkSheet(n); b.sheets.push(s); return s; },
    deleteSheet: s => { b.sheets = b.sheets.filter(x => x !== s); } };
  return b;
}

/* ───────── Meta giả ───────── */
function mkMeta() {
  const M = { calls: [], fetchMs: 300, pageMetrics: new Set(['page_follows', 'page_daily_follows_unique', 'page_daily_unfollows_unique', 'page_media_view', 'page_total_media_view_unique', 'page_post_engagements']),
    postMetrics: new Set(['post_media_view', 'post_total_media_view_unique', 'post_clicks', 'post_video_views']),
    fail: [], val: 100,
    pages: { '111': { name: 'MANI Dental', followers: 5000, posts: [] }, '222': { name: 'MANI Ophthalmic', followers: 3000, posts: [] } },
    comments: {}, campaigns: [
      { id: 'C1', name: 'DIA-BURS lead', objective: 'OUTCOME_LEADS', freq7: 3.4 },
      { id: 'C2', name: 'JIZAI tin nhắn', objective: 'OUTCOME_ENGAGEMENT', freq7: 2.9 }],
    adPosts: ['111_1'] };
  for (let i = 1; i <= 5; i++) M.pages['111'].posts.push({ id: '111_' + i, created_time: new Date(DAY0 - i * 864e5).toISOString(), message: 'Bài Dental ' + i, permalink_url: 'https://www.facebook.com/111/posts/' + i, attachments: { data: [{ media_type: i % 2 ? 'photo' : 'video' }] }, reactions: { summary: { total_count: 10 * i } }, comments: { summary: { total_count: i === 1 ? 4 : 0 } }, shares: { count: i } });
  for (let i = 1; i <= 3; i++) M.pages['222'].posts.push({ id: '222_' + i, created_time: new Date(DAY0 - i * 2 * 864e5).toISOString(), message: 'Bài Ophthalmic ' + i, permalink_url: 'https://www.facebook.com/222/posts/' + i, attachments: { data: [{ media_type: 'photo' }] }, reactions: { summary: { total_count: 5 } }, comments: { summary: { total_count: 0 } } });
  M.comments['111_1'] = [
    { created_time: new Date(DAY0 - 5 * 3600e3).toISOString(), from: { id: '9001', name: 'Nguyễn Văn Bình' }, comments: { data: [{ created_time: new Date(DAY0 - 5 * 3600e3 + 30 * 60e3).toISOString(), from: { id: '111', name: 'MANI Dental' } }] } },
    { created_time: new Date(DAY0 - 30 * 3600e3).toISOString(), from: { id: '9002', name: 'Trần Thị Cúc' } },
    { created_time: new Date(DAY0 - 2 * 3600e3).toISOString(), from: { id: '9003', name: 'Lê Hoà' } },
    { created_time: new Date(DAY0 - 1 * 3600e3).toISOString(), from: { id: '111', name: 'MANI Dental' } }];
  return M;
}
function metaErr(code, msg) { return { code: 400, body: { error: { message: msg, code } } }; }
function metaRoute(M, url, tok, now) {
  const u = new URL(url), seg = u.pathname.split('/').filter(Boolean).slice(1), p = seg.join('/'), q = Object.fromEntries(u.searchParams);
  for (const f of M.fail) if (f.re.test(p + '?' + u.search)) {
    if (f.kind === 'timeout') throw new Error('Exception: Timeout khi gọi ' + url + ' Authorization: Bearer ' + tok);
    return metaErr(f.code || 1, 'Lỗi giả lập ' + f.kind + ' token=' + tok);
  }
  if (tok !== META_TOKEN && !/^PAGETOK_/.test(tok)) return metaErr(190, 'Invalid OAuth access token');
  if (p === 'me') return { code: 200, body: { id: 'SU1', name: 'System User' } };
  if (p === 'me/accounts') return { code: 200, body: { data: Object.entries(M.pages).map(([id, x]) => ({ id, name: x.name, category: 'Medical', access_token: 'PAGETOK_' + id })) } };
  if (p === 'me/adaccounts') return { code: 200, body: { data: [{ id: 'act_555', name: 'MMH Ads', currency: 'VND', account_status: 1 }] } };
  if (/^\d+$/.test(p)) {
    if (q.fields === 'access_token') return { code: 200, body: { id: p, access_token: 'PAGETOK_' + p } };
    return { code: 200, body: { id: p, followers_count: M.pages[p].followers } };
  }
  let m;
  if ((m = p.match(/^(\d+)\/insights$/))) {
    if (!M.pageMetrics.has(q.metric)) return metaErr(100, '(#100) The value must be a valid insights metric');
    const vals = []; for (let d = q.since; d < q.until; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) vals.push({ value: q.metric === 'page_follows' ? M.pages[m[1]].followers : M.val, end_time: new Date(Date.parse(d) + 864e5 + 8 * 3600e3).toISOString().replace('.000Z', '+0000') });
    return { code: 200, body: { data: [{ name: q.metric, period: 'day', values: vals }] } };
  }
  if ((m = p.match(/^(\d+)\/posts$/))) {
    const all = M.pages[m[1]].posts, off = Number(q.after || 0), lim = Math.min(3, Number(q.limit || 50)), page = all.slice(off, off + lim);
    const body = { data: page };
    if (off + lim < all.length) body.paging = { next: `https://graph.facebook.com/v23.0/${m[1]}/posts?limit=${lim}&after=${off + lim}` };
    return { code: 200, body };
  }
  if ((m = p.match(/^(\d+_\d+)\/insights$/))) {
    const ms = q.metric.split(',');
    if (ms.some(x => !M.postMetrics.has(x))) return metaErr(100, '(#100) invalid metric');
    return { code: 200, body: { data: ms.map(x => ({ name: x, values: [{ value: x === 'post_clicks' ? 7 : 50 }] })) } };
  }
  if ((m = p.match(/^(\d+_\d+)\/comments$/))) return { code: 200, body: { data: M.comments[m[1]] || [] } };
  if ((m = p.match(/^(act_\d+)\/insights$/))) {
    const base = c => ({ campaign_id: c.id, campaign_name: c.name, objective: c.objective, spend: '250000', reach: '1000', impressions: '3000', clicks: '40', account_currency: 'VND',
      actions: [{ action_type: 'lead', value: '12' }, { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '9' }, { action_type: 'post_engagement', value: '300' }] });
    if (q.breakdowns) return { code: 200, body: { data: M.campaigns.flatMap(c => (q.breakdowns === 'age' ? ['25-34', '35-44'] : q.breakdowns === 'gender' ? ['male', 'female'] : ['Hanoi', 'Ho Chi Minh City']).map(v => ({ ...base(c), [q.breakdowns]: v, frequency: '1.5' }))) } };
    if (q.date_preset === 'last_7d') return { code: 200, body: { data: M.campaigns.map(c => ({ ...base(c), frequency: String(c.freq7), date_start: '2026-11-26', date_stop: '2026-12-02' })) } };
    const tr = JSON.parse(q.time_range), out = [];
    for (let d = tr.since; d <= tr.until; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) M.campaigns.forEach(c => out.push({ ...base(c), frequency: '1.2', date_start: d, date_stop: d }));
    return { code: 200, body: { data: out } };
  }
  if ((m = p.match(/^(act_\d+)\/ads$/))) return { code: 200, body: { data: M.adPosts.map((id, i) => ({ id: 'AD' + i, creative: { effective_object_story_id: id } })) } };
  return metaErr(803, 'Không có đường dẫn giả lập: ' + p);
}

/* ───────── môi trường Apps Script giả ───────── */
function mkEnv() {
  const E = { clock: DAY0, props: {}, cache: {}, books: {}, triggers: [], fetched: [], meta: mkMeta(), mails: [], files: {} };
  const master = mkBook('MASTER', 'Training Master');
  master.sheets = [mkSheet('RH_Secret'), mkSheet('RH_Users')];
  master.sheets[0].data = [['Secret'], [SECRET]];
  master.sheets[1].data = [['Email', 'PIC', 'Level', 'Admin', 'Active', 'Session', '', '', '', '', 'Dept', 'Title'],
    ['mmh.product@manimedicalhanoi.com', 'Giang', 'admin', 'x', 'x', 1, '', '', '', '', 'Product', 'Product'],
    ['tuyen@manimedicalhanoi.com', 'Tuyen', 'hod', '', 'x', 1, '', '', '', '', 'Sales & Marketing', 'HOD'],
    ['thuong@manimedicalhanoi.com', 'Thuong', 'staff', '', 'x', 2, '', '', '', '', 'Marketing', 'Leader'],
    ['khoa@manimedicalhanoi.com', 'Khoa', 'staff', '', 'Không', 1, '', '', '', '', 'Sales', '']];
  E.books['1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ'] = master;
  const bytes = s => Array.from(Buffer.from(s, 'utf8')).map(b => b > 127 ? b - 256 : b);
  const buf = x => typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x.map(b => b & 255));
  const fmt = (d, tz, f) => { const x = new Date(d.getTime() + 7 * 3600e3), p = n => String(n).padStart(2, '0');
    return f.replace('yyyy', x.getUTCFullYear()).replace('MM', p(x.getUTCMonth() + 1)).replace('dd', p(x.getUTCDate())).replace('HH', p(x.getUTCHours())).replace('mm', p(x.getUTCMinutes())).replace(/^H$/, String(x.getUTCHours())); };
  const blob = (b, type, name) => ({ getDataAsString: () => buf(b).toString('utf8'), getBytes: () => Array.from(buf(b)), getName: () => name, getContentType: () => type });
  const resp = r => ({ getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) });
  const doFetch = (url, opts) => {
    E.clock += E.meta.fetchMs;
    const tok = ((opts && opts.headers && opts.headers.Authorization) || '').replace(/^Bearer /, '');
    E.fetched.push(url);
    if (!/graph\.facebook\.com/.test(url)) return resp({ code: 200, body: {} });
    return resp(metaRoute(E.meta, url, tok, E.clock));
  };
  let bookN = 0;
  const trig = h => ({ getHandlerFunction: () => h });
  const builder = h => { const b = { timeBased: () => b, everyHours: () => b, atHour: () => b, nearMinute: () => b, everyDays: () => b, inTimezone: () => b, after: () => b, create: () => { E.triggers.push(trig(h)); return b; } }; return b; };
  const ctx = {
    console, JSON, Math, Object, Array, String, Number, Boolean, RegExp, Error, isFinite, encodeURIComponent, decodeURIComponent, parseInt,
    Logger: { log: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in E.props ? E.props[k] : null), setProperty: (k, v) => { E.props[k] = String(v); }, deleteProperty: k => { delete E.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => E.cache[k] ?? null, put: (k, v) => { E.cache[k] = String(v); }, remove: k => { delete E.cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    SpreadsheetApp: { openById: id => { if (!E.books[id]) throw new Error('Không mở được ' + id); return E.books[id]; },
      create: n => { const id = 'BOOK' + (++bookN); return (E.books[id] = mkBook(id, n)); } },
    Utilities: {
      formatDate: fmt, getUuid: () => crypto.randomUUID(),
      base64EncodeWebSafe: x => buf(x).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: s => Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
      base64Decode: s => Array.from(Buffer.from(s, 'base64')),
      newBlob: (b, type, name) => blob(b, type, name),
      computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac('sha256', k).update(v).digest()).map(b => b > 127 ? b - 256 : b),
      computeDigest: (a, v) => Array.from(crypto.createHash(a === 'MD5' ? 'md5' : 'sha256').update(v).digest()).map(b => b > 127 ? b - 256 : b),
      DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5' } },
    UrlFetchApp: { fetch: (u, o) => doFetch(u, o), fetchAll: reqs => reqs.map(r => doFetch(r.url, r)) },
    ScriptApp: { getScriptId: () => '1Qu8a4I8J-TWwAKlpF-WHthoY58THT3ZfmmFD94C-WYiKWxgo0mVuHn0Z', getProjectTriggers: () => E.triggers.slice(),
      deleteTrigger: t => { E.triggers = E.triggers.filter(x => x !== t); }, newTrigger: h => builder(h) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json', JAVASCRIPT: 'js' } },
    DriveApp: { createFolder: n => ({ getId: () => 'DIR1', createFile: b => { const id = 'F' + Object.keys(E.files).length; E.files[id] = b; return { getId: () => id }; } }),
      getFolderById: id => ({ getId: () => id, createFile: b => { const fid = 'F' + Object.keys(E.files).length; E.files[fid] = b; return { getId: () => fid }; } }) },
    MailApp: { sendEmail: o => { E.mails.push(o); }, getRemainingDailyQuota: () => 100 },
    Session: { getActiveUser: () => ({ getEmail: () => '' }) }
  };
  vm.createContext(ctx);
  vm.runInContext('Date.now = function(){ return __clock(); };', Object.assign(ctx, { __clock: () => E.clock }));
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.gs')).sort()) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
  E.ctx = ctx;
  E.call = (action, p = {}) => { const out = ctx.spRoute_(action, p); ctx.SP_SS = null; return JSON.parse(JSON.stringify(out)); };
  E.tk = (email, o = {}) => { const data = Buffer.from(JSON.stringify({ e: email, x: E.clock + (o.ttl ?? 30 * 864e5), s: o.s ?? 1 })).toString('base64url');
    const sig = o.badSig ? 'A'.repeat(43) : crypto.createHmac('sha256', SECRET).update(data).digest('base64url'); return data + '.' + sig; };
  E.book = () => E.books[E.props.SP_BOOK];
  E.tab = n => { const sh = E.book().getSheetByName(n); const [h, ...rows] = sh.data.slice(0, sh.getLastRow()); return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))); };
  E.setup = () => { E.props.SP_META_TOKEN = META_TOKEN; E.props.SP_CLAUDE_KEY = CLAUDE_KEY; E.props.SP_PAGES = JSON.stringify([{ id: '111', name: 'MANI Dental', key: 'dental' }, { id: '222', name: 'MANI Ophthalmic', key: 'ophth' }]); E.props.SP_ACTS = JSON.stringify(['act_555']); };
  return E;
}

/* ───────── test ───────── */
const res = [];
function test(id, name, fn) {
  try { const note = fn(); res.push([id, 'ĐẠT', name, note || '']); }
  catch (e) { res.push([id, 'LỖI', name, e.message]); }
}
function ok(c, m) { if (!c) throw new Error(m); }
const ADM = 'mmh.product@manimedicalhanoi.com';

test('S-01', 'Lần chạy đầu tự tạo Sheet + 10 tab đúng tên cột', () => {
  const E = mkEnv();
  const r = E.call('spDiag', { tk: E.tk(ADM) });
  ok(r.ok, JSON.stringify(r));
  const b = E.book(), SPT = E.ctx.SPT;
  ok(Object.keys(SPT).length === 10, 'không đủ 10 tab trong cấu hình');
  for (const t of Object.keys(SPT)) { const sh = b.getSheetByName(t); ok(sh, 'thiếu tab ' + t); ok(JSON.stringify(sh.data[0]) === JSON.stringify(SPT[t]), 'sai cột ' + t); }
  ok(!b.getSheetByName('Trang tính1'), 'còn tab trống mặc định');
  return b.sheets.map(s => s.name).join(', ');
});

test('S-02', 'Không phiên / phiên giả / hết hạn / bị khoá ⇒ mọi lệnh lỗi đăng nhập, không trả dữ liệu', () => {
  const E = mkEnv(); E.setup();
  const bad = { 'không phiên': undefined, 'phiên giả': 'abcdefghijklmn.xyz', 'sai chữ ký': E.tk(ADM, { badSig: true }), 'hết hạn': E.tk(ADM, { ttl: -1000 }),
    'tài khoản khoá': E.tk('khoa@manimedicalhanoi.com'), 'đăng xuất từ xa': E.tk('thuong@manimedicalhanoi.com', { s: 1 }), 'email ngoài công ty': E.tk('a@gmail.com') };
  const acts = ['spBoot', 'spPosts', 'spMarket', 'spSave', 'spWatch', 'spSetup', 'spDiag'];
  let n = 0;
  for (const [lb, tk] of Object.entries(bad)) for (const a of acts) {
    const r = E.call(a, { tk, link: 'https://facebook.com/x/posts/1', name: 'X', key: 'sai' });
    ok(r.ok === false && r.code === 'AUTH', `${a} · ${lb}: ${JSON.stringify(r)}`);
    ok(Object.keys(r).sort().join() === 'code,error,ok', `${a} · ${lb} trả thêm dữ liệu`);
    n++;
  }
  ok(E.call('ping').ok, 'ping phải chạy');
  return n + ' lượt gọi';
});

test('S-03', 'Người không phải Admin gọi spSetup, spWatch ⇒ bị từ chối', () => {
  const E = mkEnv(); E.setup();
  const tk = E.tk('tuyen@manimedicalhanoi.com');
  for (const [a, p] of [['spSetup', { op: 'status' }], ['spSetup', { op: 'save', meta: 'EAAnew' }], ['spSetup', { op: 'run', job: 'daily' }], ['spWatch', { name: 'Đối thủ A' }], ['spWatch', { op: 'off', id: 'W1' }]]) {
    const r = E.call(a, { tk, ...p }); ok(r.code === 'DENY', `${a} ${p.op || ''}: ${JSON.stringify(r)}`);
  }
  ok(E.props.SP_META_TOKEN === META_TOKEN, 'khoá Meta bị đổi');
  const k = E.call('spSetup', { key: '0mVuHn0Z', op: 'save', meta: 'EAAnew' });
  ok(k.code === 'DENY', 'lệnh bằng khoá không được lưu khoá bí mật');
  ok(E.call('spWatch', { tk: E.tk(ADM), name: 'Đối thủ A', type: 'Đối thủ' }).ok, 'Admin phải thêm được');
});

test('S-04', 'Khoá Meta / Claude không bao giờ xuất hiện trong phản hồi, LOG, email', () => {
  const E = mkEnv(); E.setup();
  E.meta.fail = [{ re: /^222\/insights/, kind: 'error' }, { re: /^act_555\/ads/, kind: 'timeout' }];
  const tk = E.tk(ADM), outs = [];
  outs.push(E.call('spSetup', { tk, op: 'run', job: 'daily' }), E.call('spSetup', { tk, op: 'run', job: 'hourly' }));
  outs.push(E.call('spSetup', { tk, op: 'status' }), E.call('spDiag', { tk }), E.call('spBoot', { tk }), E.call('spSetup', { tk, op: 'discover' }));
  outs.push(E.call('spSetup', { tk, op: 'save', meta: 'EAAbadTOKEN99999999999999' }));
  const blob = JSON.stringify(outs) + JSON.stringify(E.book().sheets.map(s => s.data)) + JSON.stringify(E.mails);
  for (const s of [META_TOKEN, CLAUDE_KEY, 'PAGETOK_', 'EAAbadTOKEN']) ok(!blob.includes(s), 'lộ ' + s.slice(0, 8) + '…');
  ok(!E.fetched.some(u => u.includes(META_TOKEN) || /access_token=/.test(u)), 'khoá nằm trên URL');
  const log = E.tab('LOG');
  ok(log.some(r => /lỗi|thiếu/.test(r['Kết quả'])), 'LOG không ghi lỗi giả lập');
  ok(outs[2].meta.set === true && !('value' in outs[2].meta), 'trạng thái khoá phải chỉ là có / không');
  return log.length + ' dòng LOG đã soát';
});

test('S-05', 'Lấy chỉ số trang 2 lần cùng ngày ⇒ không trùng dòng, số mới ghi đè', () => {
  const E = mkEnv(); E.setup(); const tk = E.tk(ADM);
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  const n1 = E.tab('PAGE_DAILY').length;
  E.meta.val = 777; E.clock += 3600e3;
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  const rows = E.tab('PAGE_DAILY'), keys = new Set(rows.map(r => r['Khoá']));
  ok(rows.length === n1 && keys.size === rows.length, `trùng dòng ${n1} → ${rows.length}`);
  ok(rows.every(r => Number(r['Lượt xem']) === 777), 'số mới không ghi đè');
  ok(rows.every(r => r['Phiên bản API'] === 'v23.0'), 'thiếu phiên bản API');
  return rows.length + ' dòng (2 trang × 4 ngày)';
});

test('S-06', 'Meta lỗi / hết giờ / sai tên chỉ số ⇒ ghi LOG, giữ dữ liệu cũ, lượt sau thử lại', () => {
  const E = mkEnv(); E.setup(); const tk = E.tk(ADM);
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  const before = E.tab('PAGE_DAILY'), ads0 = E.tab('ADS').length, bd0 = E.tab('ADS_BREAKDOWN').length;
  E.meta.pageMetrics.delete('page_media_view');                       // sai tên chỉ số
  E.meta.fail = [{ re: /^222\//, kind: 'error' }, { re: /^act_555\/insights/, kind: 'timeout' }];
  E.meta.val = 5; E.clock += 3600e3;
  const r = E.call('spSetup', { tk, op: 'run', job: 'daily' });
  ok(r.ok, 'lượt chạy phải không vỡ: ' + JSON.stringify(r));
  const after = E.tab('PAGE_DAILY');
  ok(after.length === before.length, 'mất / thêm dòng');
  const d111 = after.filter(r => r['Trang ID'] === '111'), d222 = after.filter(r => r['Trang ID'] === '222');
  ok(d111.every(r => Number(r['Lượt xem']) === 100 && Number(r['Người xem']) === 5), 'chỉ số sai tên phải giữ số cũ, chỉ số khác cập nhật');
  ok(d222.every(r => Number(r['Lượt xem']) === 100), 'trang lỗi phải giữ số cũ');
  ok(E.tab('ADS').length === ads0 && E.tab('ADS_BREAKDOWN').length === bd0, 'dữ liệu quảng cáo cũ bị xoá');
  const log = E.tab('LOG').map(r => r['Việc'] + ' ' + r['Kết quả'] + ' ' + r['Chi tiết']).join('\n');
  ok(/page_media_view/.test(log) && /Timeout|Không gọi được Meta/.test(log), 'LOG thiếu lỗi');
  E.meta.pageMetrics.add('page_media_view'); E.meta.fail = []; E.clock += 3600e3;
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  ok(E.tab('PAGE_DAILY').every(r => Number(r['Lượt xem']) === 5), 'lượt sau không lấy lại được');
});

test('S-07', 'Bài mới thêm dòng, bài cũ cập nhật số', () => {
  const E = mkEnv(); E.setup(); const tk = E.tk(ADM);
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  E.call('spSetup', { tk, op: 'run', job: 'hourly' });
  const p1 = E.tab('POSTS'); ok(p1.length === 8, 'phải có 8 bài, có ' + p1.length);
  ok(p1.find(r => r['Khoá'] === '111_1')['Có quảng cáo'] === 'Có', 'bài chạy quảng cáo chưa đánh dấu');
  ok(Number(p1.find(r => r['Khoá'] === '111_2')['Lượt xem']) === 50, 'thiếu chỉ số bài');
  const first = p1.find(r => r['Khoá'] === '111_3')['Lần đầu thấy'];
  E.meta.pages['111'].posts.unshift({ id: '111_9', created_time: new Date(E.clock).toISOString(), message: 'Bài mới', attachments: { data: [{ media_type: 'video' }] }, permalink_url: 'https://www.facebook.com/reel/9', reactions: { summary: { total_count: 3 } }, comments: { summary: { total_count: 0 } } });
  E.meta.pages['111'].posts.find(p => p.id === '111_3').reactions.summary.total_count = 999;
  E.clock += 3600e3;
  E.call('spSetup', { tk, op: 'run', job: 'hourly' });
  const p2 = E.tab('POSTS');
  ok(p2.length === 9, 'phải thêm đúng 1 dòng, có ' + p2.length);
  ok(Number(p2.find(r => r['Khoá'] === '111_3')['Cảm xúc']) === 999, 'bài cũ chưa cập nhật số');
  ok(p2.find(r => r['Khoá'] === '111_3')['Lần đầu thấy'] === first, 'Lần đầu thấy bị đổi');
  ok(p2.find(r => r['Khoá'] === '111_9')['Loại'] === 'Reel', 'loại bài Reel');
});

test('S-08', 'Bình luận: không lưu tên / ảnh; đếm đúng chưa trả lời > 24 giờ', () => {
  const E = mkEnv(); E.setup(); const tk = E.tk(ADM);
  E.call('spSetup', { tk, op: 'run', job: 'hourly' });
  const cs = E.tab('COMMENTS_STATS'); ok(cs.length === 1, 'phải có 1 bài có bình luận');
  const r = cs[0];
  ok(r['Tổng bình luận'] === 3 && r['Chưa trả lời'] === 2 && r['Chưa trả lời > 24 giờ'] === 1 && r['Thời gian trả lời TB (phút)'] === 30, JSON.stringify(r));
  const all = JSON.stringify(E.book().sheets.map(s => s.data)) + JSON.stringify(E.call('spBoot', { tk }));
  for (const n of ['Nguyễn Văn Bình', 'Trần Thị Cúc', 'Lê Hoà', '9001', '9002']) ok(!all.includes(n), 'lưu thông tin người bình luận: ' + n);
  ok(!E.ctx.SPT.COMMENTS_STATS.some(h => /tên|ảnh|người bình luận/i.test(h)), 'có cột tên / ảnh');
  ok(E.fetched.filter(u => /comments\?/.test(u)).every(u => /from%7Bid%7D|from\{id\}/.test(u) && !/name/.test(decodeURIComponent(u).replace(/campaign_name/g, ''))), 'xin cả tên người bình luận');
});

test('S-09', 'Quảng cáo tần suất 3,4 có cảnh báo; 2,9 không', () => {
  const E = mkEnv(); E.setup(); const tk = E.tk(ADM);
  E.call('spSetup', { tk, op: 'run', job: 'daily' });
  const w = E.tab('ADS').filter(r => r['Kỳ'] === '7 ngày');
  ok(w.length === 2, 'thiếu dòng 7 ngày');
  ok(/Tần suất cao/.test(w.find(r => r['Chiến dịch ID'] === 'C1')['Cảnh báo']), '3,4 phải cảnh báo');
  ok(w.find(r => r['Chiến dịch ID'] === 'C2')['Cảnh báo'] === '', '2,9 không được cảnh báo');
  const d = E.tab('ADS').filter(r => r['Kỳ'] === 'Ngày');
  ok(d.length === 8 && d.find(r => r['Chiến dịch ID'] === 'C1')['Kết quả'] === 12 && d.find(r => r['Chiến dịch ID'] === 'C1')['Loại kết quả'] === 'Đăng ký', 'chiến dịch theo ngày / kết quả');
  ok(d.find(r => r['Chiến dịch ID'] === 'C2')['Loại kết quả'] === 'Tin nhắn', 'loại kết quả tin nhắn');
  ok(E.tab('ADS_BREAKDOWN').length === 12, 'breakdown tuổi · giới · tỉnh');
});

for (const s of ['S-10', 'S-11', 'S-12', 'S-13', 'S-14', 'S-15', 'S-16', 'S-17']) res.push([s, 'CHƯA LÀM', 'Claude / bản tin — mốc M2', '']);

test('S-18', 'Lưu cùng 1 link 2 lần ⇒ 1 dòng, cập nhật số; trùng rid không thêm dòng', () => {
  const E = mkEnv(); E.setup();
  const a = E.tk('thuong@manimedicalhanoi.com', { s: 2 }), b = E.tk('tuyen@manimedicalhanoi.com');
  const r1 = E.call('spSave', { tk: a, rid: 'r1', link: 'https://m.facebook.com/doithu/posts/123?mibextid=abc&__tn__=x', page: 'Đối thủ A', text: '=Khuyến mãi 20% DIA-BURS', reactions: 10 });
  ok(r1.ok && r1.added && r1.status === 'Đang chờ Claude', JSON.stringify(r1));
  const r2 = E.call('spSave', { tk: a, rid: 'r1', link: 'https://m.facebook.com/doithu/posts/123', reactions: 99 });
  ok(r2.dup === true, 'trùng rid phải trả kết quả cũ');
  const r3 = E.call('spSave', { tk: b, rid: 'r2', link: 'https://www.facebook.com/doithu/posts/123/', reactions: 25, comments: 4 });
  ok(r3.ok && !r3.added, 'cùng link phải cập nhật: ' + JSON.stringify(r3));
  const m = E.tab('MARKET_POSTS'); ok(m.length === 1, 'phải 1 dòng, có ' + m.length);
  ok(m[0]['Cảm xúc'] === 25 && m[0]['Bình luận'] === 4 && m[0]['Người lưu'] === 'Thuong', 'số / người lưu: ' + JSON.stringify(m[0]));
  ok(m[0]['Chữ'] === '=Khuyến mãi 20% DIA-BURS', 'chữ bắt đầu bằng = phải giữ nguyên (không thành công thức)');
  const sh = E.book().getSheetByName('MARKET_POSTS'); ok(String(sh.data[1][5]).startsWith('=') && !String(sh.data[1][5]).startsWith("'"), 'giả lập ô');
  ok(E.call('spSave', { tk: a, link: 'facebook.com/abc' }).code === 'LINK', 'link sai phải báo');
  const ad = E.call('spSave', { tk: a, link: 'https://www.facebook.com/ads/library/?id=998877&active_status=all', isAd: 1, adStart: '2026-11-20' });
  ok(ad.ok && ad.key === 'facebook.com/ads/library?id=998877', 'khoá link Thư viện quảng cáo: ' + ad.key);
});

test('S-19', 'Lượt chạy dài tự dừng ở 4,5 phút, lượt sau làm tiếp đúng chỗ', () => {
  const E = mkEnv(); E.setup(); E.meta.fetchMs = 20000;            // mỗi lần gọi Meta 20 giây
  const t0 = E.clock;
  const r1 = E.ctx.spRun_('daily'), d1 = E.clock - t0;
  ok(r1.paused === true, 'phải tạm dừng: ' + JSON.stringify(r1));
  ok(d1 <= 270000, 'chạy quá 4,5 phút: ' + d1 / 1000 + ' giây');
  ok(E.triggers.some(t => t.getHandlerFunction() === 'spResume'), 'chưa hẹn lượt sau');
  const cur = JSON.parse(E.props.SP_CUR); ok(cur.i === r1.i && cur.i < cur.tasks.length, 'chưa lưu chỗ dừng');
  const callsBefore = E.fetched.length;
  let guard = 0, r = r1;
  while (r.paused && guard++ < 10) { E.clock += 60000; E.ctx.spResume(); r = { paused: !!E.props.SP_CUR }; }
  ok(!E.props.SP_CUR, 'chưa làm xong sau ' + guard + ' lượt');
  const adCalls = E.fetched.filter(u => /act_555\/(ads|insights)/.test(u));
  ok(adCalls.length === 6, 'việc quảng cáo phải chạy đúng 1 lần mỗi việc, có ' + adCalls.length);
  ok(E.tab('PAGE_DAILY').length === 8 && E.tab('ADS_BREAKDOWN').length === 12, 'thiếu dữ liệu sau khi làm tiếp');
  ok(E.tab('LOG').some(r => r['Kết quả'] === 'tạm dừng') && E.tab('LOG').some(r => /^xong/.test(r['Kết quả'])), 'LOG tạm dừng / xong');
  return `lượt 1: ${Math.round(d1 / 1000)} giây, ${r1.i}/${r1.total} việc · làm tiếp ${guard} lượt · ${E.fetched.length - callsBefore} lần gọi sau`;
});

/* ───────── kết quả ───────── */
let bad = 0;
for (const [id, st, name, note] of res) { if (st === 'LỖI') bad++; console.log(`${st === 'ĐẠT' ? '✅' : st === 'LỖI' ? '❌' : '⏳'} ${id} ${st} — ${name}${note ? ' · ' + note : ''}`); }
console.log(`\n${res.filter(r => r[1] === 'ĐẠT').length} đạt · ${bad} lỗi · ${res.filter(r => r[1] === 'CHƯA LÀM').length} chưa làm (M2)`);
process.exitCode = bad ? 1 : 0;
