#!/usr/bin/env node
/* MMH Social Pulse — test máy chủ (bộ test v0.1 đã khoá 03/12/2026, mục 2 · S-xx) trên dữ liệu giả:
   Google Sheet / Script Properties / Cache / Lock / Trigger giả + phản hồi Meta giả. Không gọi Meta / Google thật.
   Chạy: node tools/social/test.mjs */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '../../backends/social');
const SRC = fs.readdirSync(DIR).filter((f) => f.endsWith('.gs')).sort().map((f) => fs.readFileSync(path.join(DIR, f), 'utf8')).join('\n;\n');
const SECRET = 'S'.repeat(40);
const META_TOKEN = 'EAAtestUSERtoken1234567890abcdefXYZ';
const PAGE_TOK = { '713970812079942': 'EAApageDENTAL1234567890abcdefgh', '102687952050022': 'EAApageOPHTH1234567890abcdefghi' };

let pass = 0, fail = 0;
function check(id, ok, info) { if (ok) { pass++; console.log('✅ ' + id); } else { fail++; console.log('❌ ' + id + (info ? ' — ' + String(info).slice(0, 600) : '')); } }

/* ---------------- Google giả ---------------- */
function makeSheet(name) {
  const sh = {
    name, data: [], hidden: false,
    getName: () => name,
    getLastRow() { for (let i = sh.data.length - 1; i >= 0; i--) if ((sh.data[i] || []).some((v) => v !== '' && v !== undefined && v !== null)) return i + 1; return 0; },
    getRange(r, c, nr = 1, nc = 1) {
      const rg = {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
        getValue() { return rg.getValues()[0][0]; },
        setValue(x) { return rg.setValues([[x]]); },
        setValues(v) {
          if (v.length !== nr || v.some((row) => row.length !== nc)) throw new Error(`setValues sai kích thước ${v.length}x${v[0] && v[0].length} ≠ ${nr}x${nc}`);
          for (let i = 0; i < nr; i++) { sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; for (let j = 0; j < nc; j++) { let x = v[i][j]; if (typeof x === 'string' && x.startsWith("'")) x = x.slice(1); sh.data[r - 1 + i][c - 1 + j] = x; } }
          return rg;
        },
        setFontWeight: () => rg, setBackground: () => rg, setWrap: () => rg, setNote: () => rg
      };
      return rg;
    },
    appendRow(row) { sh.data[sh.getLastRow()] = row.slice(); },
    deleteRows(a, n) { sh.data.splice(a - 1, n); },
    clearContents() { sh.data = []; },
    setFrozenRows() {}, hideSheet() { sh.hidden = true; }, setColumnWidth() {}
  };
  return sh;
}
function makeBook(id, name) {
  const sheets = [makeSheet('Sheet1')];
  const b = {
    id, name, sheets,
    getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id + '/edit',
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    insertSheet(n) { const s = makeSheet(n); sheets.push(s); return s; },
    getSheets: () => sheets.slice(),
    deleteSheet(s) { sheets.splice(sheets.indexOf(s), 1); },
    setSpreadsheetTimeZone() {}
  };
  return b;
}

function b64url(buf) { return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'); }
function tokenFor(local, opts = {}) {
  const data = b64url(Buffer.from(JSON.stringify({ e: local, x: opts.exp || Date.now() + 86400000, s: 1 }))).replace(/=+$/, '');
  const sig = b64url(crypto.createHmac('sha256', SECRET).update(data).digest()).replace(/=+$/, '');
  return data + '.' + (opts.badSig ? sig.slice(0, -2) + 'xx' : sig);
}

function fmtDate(d, tz, pat) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).forEach((x) => { p[x.type] = x.value; });
  return pat.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second).replace(/^H$/, String(Number(p.hour))).replace(/^m$/, String(Number(p.minute)));
}

function makeEnv(meta) {
  const props = new Map(), cache = new Map(), triggers = [], fetched = [];
  const books = new Map();
  const master = makeBook('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ', 'Training Master');
  master.insertSheet('RH_Secret').getRange(2, 1).setValues([[SECRET]]);
  const us = master.insertSheet('RH_Users');
  us.data[0] = ['Email'];
  us.data[1] = ['mmh.product@manimedicalhanoi.com', 'Giang', 'admin', true, true, 1, '', '', '', '', 'Marketing', 'Admin'];
  us.data[2] = ['thuong@manimedicalhanoi.com', 'Thuong', 'staff', false, true, 1, '', '', '', '', 'Marketing', 'Leader'];
  books.set(master.id, master);
  let clock = Date.now();
  class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  let n = 0;
  const ctx = {
    console, JSON, Math, Object, Array, String, Number, RegExp, Error, isFinite, parseInt, encodeURIComponent, decodeURIComponent,
    Date: FDate,
    SpreadsheetApp: {
      openById(id) { if (!books.has(id)) throw new Error('not found ' + id); return books.get(id); },
      create(name) { const b = makeBook('BOOK' + (++n), name); books.set(b.id, b); return b; }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('Script Property quá 9 KB: ' + k); props.set(k, String(v)); }, deleteProperty: (k) => props.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) || null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ScriptApp: {
      getScriptId: () => '1Qu8a4I8J-TWwAKlpF-WHthoY58THT3ZfmmFD94C-WYiKWxgo0mVuHn0Z',
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
      newTrigger(fn) { const b = { timeBased: () => b, atHour: () => b, nearMinute: () => b, everyDays: () => b, everyHours: () => b, everyMinutes: () => b, inTimezone: () => b, after: () => b, create() { const t = { getHandlerFunction: () => fn }; triggers.push(t); return t; } }; return b; }
    },
    ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json', JAVASCRIPT: 'js' } },
    Logger: { log() {} },
    UrlFetchApp: {
      fetch(url, opt) {
        clock += 2000; fetched.push(url);
        const u = new URL(url); const q = Object.fromEntries(u.searchParams.entries());
        if (u.host === 'api.anthropic.com') { const r = meta('#claude', JSON.parse(opt.payload), opt.headers); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(r) }; }
        const pathName = u.pathname.replace(/^\/v[\d.]+\//, '');
        const r = meta(pathName, q);
        return { getResponseCode: () => (r && r.error ? 400 : 200), getContentText: () => JSON.stringify(r) };
      }
    },
    Utilities: {
      formatDate: fmtDate,
      sleep() {},
      getUuid: () => crypto.randomUUID(),
      newBlob: (bytes, type, name) => { const b = Buffer.from(bytes), o = { getDataAsString: () => b.toString('utf8'), getBytes: () => Array.from(b), getContentType: () => type, getName: () => name,
        getAs: () => ctx.Utilities.newBlob('%PDF giả', 'application/pdf', name), setName: (n) => { name = n; return o; } }; return o; },
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64DecodeWebSafe: (s) => Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
      base64EncodeWebSafe: (b) => b64url(Buffer.isBuffer(b) ? b : Buffer.from(Array.isArray(b) ? b : String(b))),
      computeHmacSha256Signature: (data, key) => crypto.createHmac('sha256', key).update(data).digest(),
      computeDigest: (alg, s) => crypto.createHash('sha256').update(s).digest(),
      DigestAlgorithm: { SHA_256: 'sha256' }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'social.gs' });
  const call = (p) => ctx.spRoute_(p.action, p);
  return { ctx, props, cache, triggers, fetched, books, call, book: () => books.get(props.get('SP_BOOK')), tick: (ms) => { clock += ms; }, setClock: (iso) => { clock = Date.parse(iso); } };
}

/* ---------------- Meta giả ---------------- */
const H_VOLD = (Date.now() - Date.parse('2024-06-01T00:00:00Z')) / 3600e3;   // số giờ tính tới 01/06/2024 (luôn cũ hơn mốc tải lại lịch sử 01/09/2024)
function day(off) { const d = new Date(Date.now() + 7 * 3600e3); d.setUTCDate(d.getUTCDate() + off); return d.toISOString().slice(0, 10); }   // ngày theo giờ VN (máy chủ tính "hôm nay" theo giờ VN)
function makeMeta(state) {
  return function (p, q) {
    state.calls = (state.calls || 0) + 1;
    if (state.fail && state.fail(p, q)) return { error: { code: 2, message: 'Service temporarily unavailable access_token=' + (q.access_token || ''), is_transient: false } };
    let m;
    if (p === '#claude' && /chuyên viên phân tích/.test(q.system)) { state.dg = (state.dg || 0) + 1; state.dgIn = q;
      return { type: 'message', stop_reason: 'end_turn', usage: { input_tokens: 5000, output_tokens: 800 }, content: [{ type: 'text', text: JSON.stringify({ headline: 'Người xem bài tăng 20% nhờ video workshop JIZAI — cần giữ nhịp.', points: [{ kind: 'tot', area: 'bai', title: 'Video kéo người xem', text: 'Video có 4.120 người xem / bài.' }], actions: ['Đăng thêm video hướng dẫn.'] }) }] }; }
    if (p === '#claude' && /gắn nhãn bài đăng/.test(q.system)) { state.lab = (state.lab || 0) + 1; state.labIn = q; const ids = [...q.messages[0].content.matchAll(/### id: (\S+)/g)].map((x) => x[1]);
      return { type: 'message', stop_reason: 'end_turn', usage: { input_tokens: 3000, output_tokens: 400 }, content: [{ type: 'text', text: JSON.stringify({ items: ids.map((id) => ({ id, g: 'sp', ang: ['hd', 'cn'], prods: ['NK-TRAM-MAY'], s: 'Hướng dẫn dùng trâm JIZAI — mẹo cho nha sĩ' })) }) }] }; }
    if (p === '#claude' && /trợ lý phân tích số liệu mạng xã hội/.test(q.system)) { state.ask = (state.ask || 0) + 1; state.askIn = q;
      return { type: 'message', stop_reason: 'end_turn', usage: { input_tokens: 4000, output_tokens: 300 }, content: [{ type: 'text', text: JSON.stringify({ answer: 'Bài "Workshop JIZAI" 14/11 nhiều người xem nhất — 4.820 người.', points: ['Video hút gấp 2 lần ảnh.'], next: ['Bài nào ít người xem nhất?'] }) }] }; }
    if (p === '#claude') { state.claude = (state.claude || []).concat([q]); const ids = [...q.messages[0].content.matchAll(/### id: (\S+)/g)].map((x) => x[1]);
      return { type: 'message', stop_reason: 'end_turn', usage: { input_tokens: 1200, output_tokens: 300 }, content: [{ type: 'text', text: JSON.stringify({ items: ids.map((id) => ({ id, topic: 'gia', products: ['NK-TRAM-MAY'], need: 'cao', summary: 'Khách hỏi giá trâm JIZAI — trang đã trả lời.', call: true,
        aspects: ['gia', 'tinhnang'], detail: 'giá trâm JIZAI bộ 3 cây', kw: ['JIZAI', 'bộ 3 cây'], kh: 'bs', src: /Nguồn Meta: quảng cáo/.test(q.messages[0].content.split('### id: ' + id)[1].split('### id:')[0]) ? 'ad' : 'tu',
        camp: /Nguồn Meta: quảng cáo/.test(q.messages[0].content.split('### id: ' + id)[1].split('### id:')[0]) ? 'QC JIZAI tin nhắn' : '' })) }) }] }; }
    if ((m = /^(\d+)\/conversations$/.exec(p))) return { data: (state.convs || []).filter((c) => c.page === m[1]).map((c) => c.obj) };
    if ((m = /^(t_\w+)$/.exec(p))) { const c = (state.convs || []).find((x) => x.obj.id === m[1]); return { id: m[1], participants: { data: [{ id: 'PSID1', name: 'Nguyễn Thị Lan' }, { id: c.page, name: 'MANI Dental' }] }, messages: c.obj.messages }; }
    if (p === 'me/accounts') return { data: [{ id: '713970812079942', name: 'MANI Dental', access_token: PAGE_TOK['713970812079942'] }, { id: '102687952050022', name: 'MANI Ophthalmic', access_token: PAGE_TOK['102687952050022'] }, { id: '999', name: 'Gà Ú', access_token: 'EAAother1234567890abcdefghijklmn' }] };
    if ((m = /^(\d+)\/insights$/.exec(p))) {
      const metrics = q.metric.split(',');
      if (metrics.includes('page_impressions')) return { error: { code: 100, message: '(#100) The value must be a valid insights metric' } };
      const days = [];
      for (let d = q.since; d < q.until; d = day(Math.round((new Date(d + 'T12:00:00Z') - new Date(day(0) + 'T12:00:00Z')) / 86400000) + 1)) days.push(d);
      return { data: metrics.map((name) => ({ name, values: days.map((d) => ({ value: (state.base || 10) + name.length, end_time: (() => { const x = new Date(d + 'T08:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().replace('.000Z', '+0000'); })() })) })) };
    }
    if ((m = /^(\d+)$/.exec(p))) return { id: m[1], name: m[1] === '713970812079942' ? 'MANI Dental' : 'MANI Ophthalmic', followers_count: 5000 };
    if ((m = /^(\d+)\/posts$/.exec(p))) return { data: (state.posts || []).filter((x) => x.page === m[1]).map((x) => x.obj) };
    if ((m = /^(\d+_\d+)\/insights$/.exec(p))) {
      const metrics = q.metric.split(',');
      if (metrics.includes('post_impressions') || metrics.includes('post_impressions_unique')) return { error: { code: 100, message: '(#100) invalid metric' } };
      if (state.uniqErr && metrics.includes('post_total_media_view_unique')) return { error: { code: 1, message: 'Please reduce the amount of data' } };
      // như Meta thật (v27, 22/12/2026): số người xem của bài về 2 dòng — lifetime rồi day
      return { data: metrics.flatMap((name) => name === 'post_total_media_view_unique'
        ? [{ name, period: 'lifetime', values: [{ value: state.postReach || 60 }] }, { name, period: 'day', values: [{ value: 0 }, { value: 0 }] }]
        : [{ name, period: 'lifetime', values: [{ value: state.postView || 100 }] }]) };
    }
    if (p === '' && q.ids) { const o = {}; q.ids.split(',').forEach((id) => { const x = (state.posts || []).find((y) => y.obj.id === id); if (x) o[id] = { id, full_picture: 'https://scontent/new_' + id + '.jpg', attachments: x.obj.attachments }; }); return o; }
    if ((m = /^(\d+_\d+)\/comments$/.exec(p))) { state.commentQ = q; return { data: state.comments || [] }; }
    if ((m = /^act_(\d+)\/ads$/.exec(p))) return { data: (state.adMap || []).filter((a) => a.acct === m[1]).map((a) => ({ id: a.ad, campaign: { name: 'CD ' + a.ad }, creative: { effective_object_story_id: a.post } })) };
    if ((m = /^act_(\d+)\/insights$/.exec(p)) && q.level === 'ad') return { data: (state.adMap || []).filter((a) => a.acct === m[1]).map((a) => ({ ad_id: a.ad, campaign_name: 'CD ' + a.ad, spend: '50000', reach: '700', impressions: '900', clicks: '12', actions: [{ action_type: 'link_click', value: '12' }] })) };
    if ((m = /^act_(\d+)\/insights$/.exec(p))) {
      const rows = (state.ads || []).filter((a) => a.acct === m[1]);
      if (q.breakdowns === 'region') return { data: rows.map((a) => ({ ...a.obj, region: 'Hanoi' })) };
      if (q.breakdowns) return { data: rows.map((a) => ({ ...a.obj, age: '25-34', gender: 'female' })) };
      return { data: rows.map((a) => a.obj) };
    }
    return { error: { code: 803, message: 'unknown path ' + p } };
  };
}

const ADMIN_TK = tokenFor('mmh.product'), STAFF_TK = tokenFor('thuong');
const KEY = '0mVuHn0Z';

function setup(state) {
  const env = makeEnv(makeMeta(state));
  env.props.set('SP_META_USER_TOKEN', META_TOKEN);
  return env;
}
function rows(env, tab) { const sh = env.book().getSheetByName(tab); return sh.data.slice(1).filter((r) => r && r.some((v) => v !== '' && v !== undefined)); }

/* ---------------- S-01: tạo Sheet + 10 tab ---------------- */
{
  const env = setup({});
  env.ctx.spCapQuyen();
  const b = env.book();
  const want = Object.keys(env.ctx.SP ? env.ctx.SP.TABS : vm.runInContext('SP.TABS', env.ctx));
  const tabs = vm.runInContext('SP.TABS', env.ctx);
  const okTabs = Object.keys(tabs).every((n) => { const sh = b.getSheetByName(n); return sh && tabs[n].every((h, i) => sh.data[0][i] === h); });
  check('S-01 lần đầu tự tạo Sheet + 13 tab đúng tên cột (v0.5 thêm MSGS, v1.0 thêm CARE, v1.6 thêm AI_JOBS)', okTabs && Object.keys(tabs).length === 13 && !b.getSheetByName('Sheet1') && want.length === 13,
    b.sheets.map((s) => s.name).join(','));
  check('S-01b cài lịch spDaily + spHourly (+ spQuick từ v0.4: người dùng yêu cầu cập nhật gần thời gian thực 06/12/2026)', env.triggers.map((t) => t.getHandlerFunction()).sort().join(',') === 'spDaily,spHourly,spQuick');
}

/* ---------------- S-02: phiên đăng nhập ---------------- */
{
  const env = setup({});
  env.ctx.spCapQuyen();
  const r1 = env.call({ action: 'spBoot' });
  const r2 = env.call({ action: 'spBoot', tk: tokenFor('mmh.product', { badSig: true }) });
  const r3 = env.call({ action: 'spBoot', tk: tokenFor('mmh.product', { exp: Date.now() - 1000 }) });
  const r4 = env.call({ action: 'spBoot', tk: tokenFor('khachla') });
  const r5 = env.call({ action: 'spDiag', key: 'sai12345' });
  const okRefuse = [r1, r2, r3, r4, r5].every((r) => r.ok === false && (r.code === 'AUTH' || r.code === 'ADMIN') && !r.page && !r.posts);
  const r6 = env.call({ action: 'spBoot', tk: STAFF_TK });
  check('S-02 không phiên / phiên giả / hết hạn / người lạ ⇒ lỗi đăng nhập, không có dữ liệu', okRefuse, JSON.stringify([r1, r2, r3, r4, r5]));
  check('S-02b phiên email hợp lệ ⇒ có dữ liệu', r6.ok === true && Array.isArray(r6.page), JSON.stringify(r6));
}

/* ---------------- S-03: chỉ Admin ---------------- */
{
  const env = setup({});
  env.ctx.spCapQuyen();
  const a = env.call({ action: 'spSetup', tk: STAFF_TK, ads: '1' });
  const b = env.call({ action: 'spDiag', tk: STAFF_TK });
  const c = env.call({ action: 'spRun', tk: STAFF_TK });
  const d = env.call({ action: 'spSetup', tk: ADMIN_TK, ads: '815578757969266' });
  const e = env.call({ action: 'spDiag', key: KEY });
  check('S-03 người không phải Admin gọi spSetup / spDiag / spRun ⇒ bị từ chối', [a, b, c].every((r) => r.ok === false && r.code === 'ADMIN') && !env.props.has('SP_ADS') === false && env.props.get('SP_ADS') === '815578757969266',
    JSON.stringify([a, b, c, env.props.get('SP_ADS')]));
  check('S-03b Admin (phiên) đổi cài đặt được; khoá Script ID chạy chẩn đoán được', d.ok && e.ok, JSON.stringify([d, e]));
}

/* ---------------- S-04: khoá không bao giờ lộ ---------------- */
{
  const state = { fail: (p) => /^act_/.test(p) };   // Meta trả lỗi có chứa access_token trong câu báo
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('daily', {});
  const d1 = env.call({ action: 'spDiag', key: KEY, op: 'me' });
  const d2 = env.call({ action: 'spSetup', tk: ADMIN_TK, metaToken: META_TOKEN, claudeKey: 'sk-ant-api03-SECRETclaudeKEY1234567890' });
  const d3 = env.call({ action: 'spRun', key: KEY, op: 'pages' });
  const logs = JSON.stringify(env.book().getSheetByName('LOG').data);
  const outs = JSON.stringify([d1, d2, d3]) + logs + JSON.stringify(env.props.get('SP_LAST'));
  const secrets = [META_TOKEN, 'sk-ant-api03-SECRETclaudeKEY1234567890', ...Object.values(PAGE_TOK)];
  check('S-04 khoá Meta / khoá trang / khoá Claude không có trong phản hồi, LOG', secrets.every((s) => !outs.includes(s)) && /access_token=\*\*\*/.test(logs),
    secrets.filter((s) => outs.includes(s)).join(','));
}

/* ---------------- S-05 + S-06: chỉ số trang ---------------- */
{
  const state = { base: 10 };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('daily', {});
  const n1 = rows(env, 'PAGE_DAILY').length;
  const v1 = rows(env, 'PAGE_DAILY')[0][5];
  state.base = 50;
  env.props.delete('SP_FIRST_DONE');                 // chạy lại cùng ngày, cùng khoảng
  env.ctx.spRun_('daily', {});
  const R = rows(env, 'PAGE_DAILY');
  const keys = R.map((r) => r[0]);
  check('S-05 lấy chỉ số trang 2 lần cùng ngày ⇒ không trùng dòng, số mới ghi đè', n1 > 0 && R.length === n1 && new Set(keys).size === keys.length && R[0][5] !== v1 && R[0][5] === 50 + 'page_daily_follows_unique'.length,
    `n1=${n1} n2=${R.length} v1=${v1} v2=${R[0][5]}`);
  const bad = JSON.parse(env.props.get('SP_BAD_METRICS') || '{}');
  check('S-06a tên chỉ số sai ⇒ nhớ chỉ số đó, các chỉ số khác vẫn lấy', bad.page_impressions && R[0][7] !== '' && R[0][8] !== '', JSON.stringify(bad) + ' ' + JSON.stringify(R[0]));
  // Meta lỗi ⇒ LOG, giữ dữ liệu cũ, lượt sau thử lại
  state.fail = (p) => /insights$/.test(p) || /^\d+$/.test(p);
  const before = JSON.stringify(rows(env, 'PAGE_DAILY'));
  const r = env.ctx.spRun_('daily', {});
  const after = JSON.stringify(rows(env, 'PAGE_DAILY'));
  const log = env.book().getSheetByName('LOG').data.map((x) => x.join(' ')).join('\n');
  check('S-06b Meta trả lỗi ⇒ ghi LOG, không xoá dữ liệu cũ', before === after && /LỖI/.test(log) && r.ok === false, log.slice(-400));
  state.fail = null;
  const r2 = env.ctx.spRun_('daily', {});
  check('S-06c lượt sau thử lại được', r2.summary.left === 0 && rows(env, 'PAGE_DAILY').length === n1, JSON.stringify(r2.summary));
}

/* ---------------- S-07 + S-08: bài đăng, bình luận ---------------- */
{
  const now = Date.now();
  const post = (id, page, co, re) => ({ page, obj: { id, created_time: new Date(now - 3600000 * 5).toISOString(), message: 'Bài ' + id, permalink_url: 'https://fb.com/' + id,
    reactions: { summary: { total_count: re } }, comments: { summary: { total_count: co } }, shares: { count: 1 }, attachments: { data: [{ media_type: 'photo' }] } } });
  const PG = '713970812079942';
  const state = { posts: [post(PG + '_1', PG, 3, 10)],
    comments: [
      { created_time: new Date(now - 30 * 3600000).toISOString(), from: { id: '111', name: 'Nguyễn Văn A' }, comments: { data: [] } },
      { created_time: new Date(now - 2 * 3600000).toISOString(), from: { id: '112', name: 'Trần B' } },
      { created_time: new Date(now - 10 * 3600000).toISOString(), comments: { data: [{ created_time: new Date(now - 8 * 3600000).toISOString(), from: { id: PG } }] } },
      { created_time: new Date(now - 1 * 3600000).toISOString(), from: { id: PG } }
    ] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('hourly', {});
  const p1 = rows(env, 'POSTS');
  state.posts = [post(PG + '_1', PG, 3, 25), post(PG + '_2', PG, 0, 4)];
  env.ctx.spRun_('hourly', {});
  const p2 = rows(env, 'POSTS');
  const old = p2.find((r) => r[0] === PG + '_1');
  check('S-07 bài mới thêm dòng, bài cũ cập nhật số', p1.length === 1 && p2.length === 2 && old[9] === 25 && old[7] === 60 && old[8] === 100, JSON.stringify(p2));
  {
    const bt = env.call({ action: 'spBoot', tk: ADMIN_TK, from: day(-27), to: day(0), fresh: 1 }), bp = (bt.posts || []).find((x) => x.id === PG + '_1'), bb = (bt.base || []).find((x) => x[0] === PG + '_1');
    check('S-07b spBoot: người tiếp cận riêng (rc, base[16]), lượt xem giữ nguyên nghĩa (v, im, base[4])', bp && bp.rc === 60 && bp.v === 100 && bp.im === 100 && bb && bb[4] === 100 && bb[16] === 60, JSON.stringify([bp, bb]).slice(0, 500));
    state.uniqErr = 1; state.postView = 130; env.ctx.spRun_('hourly', {});
    const e1 = rows(env, 'POSTS').find((r) => r[0] === PG + '_1');
    check('S-07c Meta lỗi mã 1 ở số người ⇒ vẫn lấy lượt xem mới, giữ số người cũ', e1[7] === 60 && e1[8] === 130, JSON.stringify(e1));
    state.uniqErr = 0; state.fail = (p) => /_\d+\/insights$/.test(p); env.ctx.spRun_('hourly', {}); state.fail = null;
    const e2 = rows(env, 'POSTS').find((r) => r[0] === PG + '_1');
    check('S-07d Meta lỗi cả lệnh ⇒ giữ mọi số cũ', e2[7] === 60 && e2[8] === 130 && /130/.test(e2[15]), JSON.stringify(e2));
  }
  const cs = rows(env, 'COMMENTS_STATS');
  const all = JSON.stringify(env.book().sheets.map((s) => s.data));
  check('S-08a đếm đúng: 3 bình luận khách, 2 chưa trả lời, 1 chưa trả lời > 24 giờ, trả lời TB 2 giờ', cs.length === 1 && cs[0][2] === 3 && cs[0][3] === 2 && cs[0][4] === 1 && cs[0][5] === 2, JSON.stringify(cs));
  check('S-08b không lưu tên / ảnh người bình luận, không xin trường name', !/Nguyễn Văn A|Trần B/.test(all) && !/name|picture/.test(state.commentQ.fields), state.commentQ.fields);
}

/* ---------------- S-09: cảnh báo tần suất ---------------- */
{
  const ad = (cid, f) => ({ acct: '815578757969266', obj: { date_start: day(-1), date_stop: day(-1), campaign_id: cid, campaign_name: 'CD ' + cid, spend: '100000', reach: '1000', impressions: String(Math.round(1000 * f)), frequency: String(f), clicks: '20', cpm: '50', ctr: '1.2', account_currency: 'VND', actions: [{ action_type: 'link_click', value: '20' }], cost_per_action_type: [{ action_type: 'link_click', value: '5000' }] } });
  const state = { ads: [ad('c1', 3.4), ad('c2', 2.9)] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('daily', {});
  const A = rows(env, 'ADS');
  const c1 = A.find((r) => r[3] === 'c1'), c2 = A.find((r) => r[3] === 'c2');
  check('S-09 tần suất 3,4 có cảnh báo; 2,9 không', c1 && c2 && /Tần suất > 3/.test(c1[16]) && c2[16] === '' && c1[13] === 20 && c1[14] === 'link_click', JSON.stringify(A));
  const B = rows(env, 'ADS_BREAKDOWN');
  check('S-09b quảng cáo theo tuổi · giới và theo tỉnh', B.some((r) => r[5] === 'Tuổi · Giới' && r[6] === '25-34 · female') && B.some((r) => r[5] === 'Tỉnh' && r[6] === 'Hanoi'), JSON.stringify(B.slice(0, 3)));
}

/* ---------------- S-19: lượt chạy dài ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const posts = [];
  for (let i = 0; i < 200; i++) posts.push({ page: PG, obj: { id: PG + '_' + i, created_time: new Date(now - i * 3600000).toISOString(), message: 'Bài dài ' + 'x'.repeat(2000) + i, permalink_url: 'u', comments: { summary: { total_count: 0 } } } });
  const state = { posts };
  const env = setup(state);
  env.ctx.spCapQuyen();
  const r1 = env.ctx.spRun_('daily', {});
  const n1 = rows(env, 'POSTS').length;
  const contTrig = env.triggers.some((t) => t.getHandlerFunction() === 'spContinue');
  let guard = 0, r;
  do { r = env.ctx.spRun_('continue', {}); guard++; } while (r.summary && r.summary.left && guard < 10);
  const n2 = rows(env, 'POSTS').length;
  const keys = rows(env, 'POSTS').map((x) => x[0]);
  check('S-19 tự dừng ở 4,5 phút, hẹn chạy tiếp; lượt sau làm tiếp đúng chỗ, không trùng', r1.summary.left > 0 && r1.summary.sec <= 280 && contTrig && n1 > 0 && n1 < 200 && n2 === 200 && new Set(keys).size === 200 && r.summary.left === 0 && !env.triggers.some((t) => t.getHandlerFunction() === 'spContinue'),
    `left=${r1.summary.left} sec=${r1.summary.sec} n1=${n1} n2=${n2} trig=${contTrig} rounds=${guard}`);
}

/* ---------------- S-20: ảnh / video + quảng cáo theo từng bài + spBoot (v0.2) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const mk = (i, att, msg) => ({ page: PG, obj: { id: PG + '_' + i, created_time: new Date(now - i * 3600000).toISOString(), message: msg, permalink_url: 'https://fb.com/' + i,
    full_picture: 'https://scontent/p' + i + '.jpg', attachments: { data: [att] }, comments: { summary: { total_count: 0 } } } });
  const state = { posts: [
      mk(1, { media_type: 'video', target: { id: 'V1' } }, 'Workshop hands-on JIZAI tại Hà Nội'),
      mk(2, { media_type: 'album', subattachments: { data: [{ media: { image: { src: 'a.jpg' } } }, { media: { image: { src: 'b.jpg' } } }] } }, 'Mũi khoan DIA-BURS'),
      mk(3, { media_type: 'photo' }, 'Chúc mừng năm mới')],
    adMap: [{ acct: '815578757969266', ad: 'A1', post: PG + '_1' }, { acct: '1434513577751743', ad: 'A2', post: PG + '_1' }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('daily', {});
  const P = rows(env, 'POSTS'), p1 = P.find((r) => r[0] === PG + '_1'), p3 = P.find((r) => r[0] === PG + '_3');
  const md1 = JSON.parse(p1[18]), md2 = JSON.parse(P.find((r) => r[0] === PG + '_2')[18]);
  check('S-20a ảnh / video / album của bài', md1.t === 'video' && md1.v === 'V1' && md1.p && md2.t === 'album' && md2.im.length === 2, p1[18] + ' ' + JSON.stringify(md2));
  check('S-20b quảng cáo theo từng bài cộng 2 tài khoản; bài không quảng cáo để trống', p1[14] === 'Có' && p1[19] === 100000 && p1[20] === 1400 && p1[22] === 24 && p3[19] === '', JSON.stringify(p1.slice(14, 26)));
  env.ctx.spRun_('hourly', {});                                       // lượt giờ ghi lại bài: không được xoá cột QC
  const q1 = rows(env, 'POSTS').find((r) => r[0] === PG + '_1');
  check('S-20c lượt lấy bài sau không xoá số quảng cáo', q1[19] === 100000 && q1[14] === 'Có', JSON.stringify(q1.slice(14, 26)));
  const b = env.call({ action: 'spBoot', tk: STAFF_TK, fresh: '1' });
  const bp = b.posts.find((x) => x.id === PG + '_1');
  check('S-20d spBoot: nhóm bài, ảnh, quảng cáo, khoá không lộ', b.ok && bp.g === 'ev' && bp.md.v === 'V1' && bp.ad.sp === 100000 && b.posts.find((x) => x.id === PG + '_2').g === 'sp' && !JSON.stringify(b).includes('EAA'), JSON.stringify(bp));
}

/* ---------------- S-21: xem theo khoảng thời gian (v0.3) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const mk = (i, daysAgo, msg) => ({ page: PG, obj: { id: PG + '_' + i, created_time: new Date(now - daysAgo * 86400000).toISOString(), message: msg, permalink_url: 'https://fb.com/' + i,
    full_picture: 'https://scontent/p' + i + '.jpg', attachments: { data: [{ media_type: 'photo' }] }, comments: { summary: { total_count: 0 } } } });
  const state = { posts: [mk(1, 2, 'Bài mới'), mk(2, 200, 'Bài cũ hội thảo'), mk(3, 400, 'Bài rất cũ')],
    ads: [{ acct: '815578757969266', obj: { date_start: day(-300), campaign_id: 'C9', campaign_name: 'Cũ', spend: '10000', reach: '100', impressions: '200', clicks: '3' } }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('daily', {});
  const before = rows(env, 'PAGE_DAILY').length;
  const r = env.call({ action: 'spRun', key: KEY, op: 'backfill', from: day(-500) });
  let guard = 0; while (env.ctx.spQGet_() && guard++ < 30) env.ctx.spRun_('continue', {});
  const pd = rows(env, 'PAGE_DAILY'), minDay = pd.map((x) => String(x[1])).sort()[0];
  check('S-21a lấy bù: chỉ số trang lùi tới mốc, mốc lưu SP_FROM', r.ok && r.tasks > 0 && pd.length > before + 300 && minDay <= day(-499) && env.props.get('SP_FROM') === day(-500), JSON.stringify(r).slice(0, 300) + ' min=' + minDay + ' n=' + pd.length);
  check('S-21b lấy bù: bài cũ + quảng cáo cũ vào Sheet', rows(env, 'POSTS').length === 3 && rows(env, 'ADS').some((x) => x[3] === 'C9'), rows(env, 'POSTS').length);
  const b = env.call({ action: 'spBoot', tk: STAFF_TK, from: day(-250), to: day(-150) });
  check('S-21c spBoot theo khoảng: chỉ bài trong khoảng, số liệu trang đủ mọi ngày, min', b.ok && b.posts.length === 1 && b.posts[0].id === PG + '_2' && b.page.length === pd.length && b.min === minDay && b.from === day(-250), JSON.stringify({ n: b.posts.length, from: b.from, min: b.min }));
  const b2 = env.call({ action: 'spBoot', tk: STAFF_TK });
  check('S-21d spBoot mặc định 90 ngày', b2.posts.length === 1 && b2.posts[0].id === PG + '_1');
  const md = env.call({ action: 'spMedia', tk: STAFF_TK, ids: PG + '_3,' + PG + '_2,abc' });
  check('S-21e spMedia: ảnh mới cho bài cũ, bỏ id lạ, khoá không lộ', md.ok && md.md[PG + '_3'] && /new_/.test(md.md[PG + '_3'].p) && !md.md.abc && !JSON.stringify(md).includes('EAA'), JSON.stringify(md));
  const bad = env.call({ action: 'spRun', tk: STAFF_TK, op: 'backfill' });
  check('S-21f lấy bù chỉ Admin / khoá', !bad.ok && bad.code === 'ADMIN', JSON.stringify(bad));
}

/* ---------------- S-22: gần thời gian thực + nền so sánh (v0.4) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const mk = (i, hAgo, msg) => ({ page: PG, obj: { id: PG + '_' + i, created_time: new Date(now - hAgo * 3600000).toISOString(), message: msg, permalink_url: 'https://fb.com/' + i,
    full_picture: 'https://scontent/p' + i + '.jpg', attachments: { data: [{ media_type: 'photo' }] }, comments: { summary: { total_count: 0 } } } });
  const state = { posts: [mk(1, 30, 'Bài cũ trâm JIZAI')], ads: [{ acct: '815578757969266', obj: { date_start: day(0), campaign_id: 'C1', campaign_name: 'Hôm nay', spend: '5000', reach: '50', impressions: '80', clicks: '2' } }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  check('S-22a có lịch spQuick 15 phút', env.triggers.some((t) => t.getHandlerFunction() === 'spQuick'));
  env.ctx.spRun_('daily', {});
  const g0 = env.call({ action: 'spGen', tk: STAFF_TK });
  state.posts.push(mk(2, 0.2, 'Bài vừa đăng hội thảo nội nha'));
  env.tick(1000);
  const f = env.call({ action: 'spFresh', tk: STAFF_TK });
  const g1 = env.call({ action: 'spGen', tk: STAFF_TK });
  check('S-22b Lấy bài mới ngay: bài vừa đăng vào Sheet, thế hệ dữ liệu đổi', f.ok && rows(env, 'POSTS').some((r) => r[0] === PG + '_2') && g1.gen && g1.gen !== g0.gen, JSON.stringify(f).slice(0, 300));
  const f2 = env.call({ action: 'spFresh', tk: STAFF_TK });
  check('S-22c bấm lại trong 60 giây ⇒ không gọi Meta lần nữa', f2.ok && f2.recent, JSON.stringify(f2));
  const b = env.call({ action: 'spBoot', tk: STAFF_TK });
  check('S-22d spBoot có bài mới, base 365 ngày, sync, gen', b.posts.some((x) => x.id === PG + '_2') && b.base.length === 2 && b.base[0].length === 17 && b.sync && b.gen === g1.gen, JSON.stringify({ n: b.base.length, sync: b.sync }));
  check('S-22e quảng cáo hôm nay được lấy (số tạm)', rows(env, 'ADS').some((r) => r[3] === 'C1'));
  const bad = env.call({ action: 'spFresh' });
  check('S-22f không đăng nhập ⇒ từ chối', !bad.ok && bad.code === 'AUTH', JSON.stringify(bad));
}

/* ---------------- S-23: quảng cáo cả khoảng (MIR đúng) ---------------- */
{
  const state = { ads: [{ acct: '815578757969266', obj: { campaign_id: 'C1', campaign_name: '1.12.2026 - Product - JIZAI', spend: '300000', reach: '1000', impressions: '2500', frequency: '2.5', clicks: '40', actions: [{ action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '25' }] } }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  const r = env.call({ action: 'spAdSum', tk: STAFF_TK, from: day(-27), to: day(0) });
  const c1 = r.camps && r.camps.find((x) => x.id === 'C1');
  check('S-23a spAdSum: chiến dịch cả khoảng, có kết quả + tiếp cận để tính MIR, khoá không lộ', r.ok && c1 && c1.n === 25 && c1.re === 1000 && !JSON.stringify(r).includes('EAA'), JSON.stringify(r).slice(0, 300));
  const bad = env.call({ action: 'spAdSum', from: day(-3) });
  check('S-23b không đăng nhập ⇒ từ chối', !bad.ok && bad.code === 'AUTH');
}

/* ---------------- S-24: tin nhắn Messenger (v0.5) ---------------- */
{
  const PG = '713970812079942';
  const t = (h) => new Date(Date.now() - h * 3600000).toISOString().replace('.000Z', '+0000');
  const conv = (id, h, msgs) => ({ page: PG, obj: { id, updated_time: t(h), messages: { data: msgs.slice().reverse() } } });
  const state = { convs: [
    conv('t_1', 1, [
      { id: 'm1', message: 'Chào shop, em là Nguyễn Thị Lan, cho hỏi giá trâm JIZAI ạ. SĐT 0912 345 678, mail lan.bs@gmail.com', created_time: t(5), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } },
      { id: 'm2', message: 'Dạ chào chị Thị Lan, MMH gửi chị báo giá ạ', created_time: t(4), from: { id: PG, name: 'MANI Dental' } },
      { id: 'm3', message: 'Cảm ơn', created_time: t(1), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } }]),
    conv('t_2', 2, [{ id: 'm4', message: '', sticker: 'x', created_time: t(2), from: { id: 'PSID2', name: 'Trần B' } }]),
    conv('t_3', 3, [
      { id: 'm5', message: 'Lê Văn Cường replied to an ad.', created_time: t(6), from: { id: PG, name: 'MANI Dental' }, tags: { data: [{ name: 'inbox' }] } },
      { id: 'm6', message: 'Cho em xin giá JIZAI', created_time: t(5.9), from: { id: 'PSID3', name: 'Lê Văn Cường' } }]),
    conv('t_4', 4, [{ id: 'm7', message: 'Sản phẩm này dùng thế nào ạ', created_time: t(4), from: { id: 'PSID4', name: 'Phạm D' }, tags: { data: [{ name: 'source:pages:private_reply' }] } }])
  ] };
  state.convs.forEach((c) => { const u = c.obj.messages.data.find((m) => m.from.id !== PG); if (u) c.obj.participants = { data: [{ id: u.from.id, name: u.from.name }, { id: PG, name: 'MANI Dental' }] }; });
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  /* lượt giờ của thứ Hai từ 08:00 / ngày 01 còn gửi báo cáo tuần, tháng (có gọi Claude) ⇒ đánh dấu đã gửi để phần này chỉ đếm lượt gọi cho tin nhắn */
  { const m1 = new Date(Date.now() + 7 * 3600e3); m1.setUTCDate(0); env.props.set('SP_WEEK_SENT', day(0)); env.props.set('SP_MONTH_SENT', m1.toISOString().slice(0, 7)); }
  env.ctx.spRun_('hourly', {});
  const R = rows(env, 'MSGS'), r1 = R.find((r) => r[0] === 't_1');
  const sheetAll = JSON.stringify(env.book().sheets.map((s) => s.data));
  check('S-24a đọc tin nhắn vào MSGS: số tin, tin khách / trang, phản hồi (phút), chờ trả lời', r1 && r1[5] === 3 && r1[6] === 2 && r1[7] === 1 && r1[8] === 60 && r1[10] === 'x' && R.length === 4, JSON.stringify(r1));
  const sheetNoName = JSON.stringify(env.book().sheets.map((s) => s.name === 'MSGS' ? s.data.map((r) => r.filter((_, j) => j !== 23)) : s.data));
  check('S-24b Sheet: tên khách CHỈ ở cột Tên khách; nội dung không có tên, SĐT, email, mã Facebook', r1[23] === 'Nguyễn Thị Lan' && !/Nguyễn Thị Lan|Thị Lan|0912|lan\.bs|PSID1|Trần B|Văn Cường/.test(sheetNoName) && /\[khách\]/.test(r1[12]) && /\[SĐT\]/.test(r1[12]) && /\[email\]/.test(r1[12]) && /^K/.test(r1[11]), r1 && r1[12]);
  const r3 = R.find((r) => r[0] === 't_3'), r4 = R.find((r) => r[0] === 't_4');
  check('S-24j nguồn Meta: "replied to an ad" ⇒ ad|ngày, private_reply ⇒ cmt; Claude chọn chiến dịch, khía cạnh, chi tiết, từ khoá, loại khách', /^ad\|\d{4}-/.test(r3[24]) && r4[24] === 'cmt' && r3[25] === 'ad' && r3[26] === 'QC JIZAI tin nhắn' && r1[27] === 'gia,tinhnang' && r1[28] === 'giá trâm JIZAI bộ 3 cây' && r1[29] === 'JIZAI | bộ 3 cây' && r1[30] === 'bs', JSON.stringify([r3 && r3.slice(23), r1 && r1.slice(23)]));
  const sentAi = JSON.stringify(state.claude || []);
  check('S-24c Claude phân tích; nội dung gửi Claude đã ẩn tên / SĐT; dùng Haiku 5.5', r1[15] === 'gia' && r1[16] === 'NK-TRAM-MAY' && r1[19] === 'x' && r1[20] === r1[13] + '|3' && !/Nguyễn|0912|PSID/.test(sentAi) && /claude-haiku-5-5/.test(sentAi) && /NV: Dạ/.test(sentAi) && /gọi là \\"nhân viên\\"/.test(sentAi), sentAi.slice(0, 300));
  const nAi = (state.claude || []).length;
  env.ctx.spRun_('hourly', {});
  check('S-24d nội dung không đổi ⇒ không gọi Claude lại', (state.claude || []).length === nAi && JSON.parse(env.props.get('SP_AI_USE')).n === nAi);
  const a = env.call({ action: 'spMsgs', tk: ADMIN_TK }), s = env.call({ action: 'spMsgs', tk: tokenFor('khach2') });
  env.ctx.vmUsersAdd && 0;
  const us = env.books.get('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ').getSheetByName('RH_Users');
  us.data[3] = ['ketoan@manimedicalhanoi.com', 'Hoa', 'staff', false, true, 1, '', '', '', '', 'Back office', 'Accountant'];
  const k = env.call({ action: 'spMsgs', tk: tokenFor('ketoan') });
  check('S-24e spMsgs: Admin / Marketing có tin cuối + tên khách (v0.9: không trả cả nội dung); người khác chỉ số liệu + tóm tắt, không tên', a.ok && a.can && !a.list[0].tx && a.list[0].last && a.list.some((c) => c.nm === 'Nguyễn Thị Lan') && k.ok && !k.can && !k.list[0].last && !k.list.some((c) => c.nm) && !/Nguyễn|Cường/.test(JSON.stringify(k)) && k.list[0].ai.s && !s.ok, JSON.stringify([k.list && k.list[0], s]).slice(0, 400));
  const x1 = env.call({ action: 'spMsgTx', tk: ADMIN_TK, id: 't_1' }), x2 = env.call({ action: 'spMsgTx', tk: tokenFor('ketoan'), id: 't_1' });
  check('S-24l spMsgTx: người có quyền đọc nội dung đã ẩn 1 cuộc trò chuyện (không gọi Meta); người khác bị từ chối', x1.ok && x1.tx.length === 3 && /\[SĐT\]/.test(JSON.stringify(x1.tx)) && !/0912/.test(JSON.stringify(x1)) && !x2.ok && x2.code === 'PERM', JSON.stringify([x1, x2]).slice(0, 300));
  const c3 = a.list.find((c) => c.id === 't_3'), c4 = a.list.find((c) => c.id === 't_4'), c1 = a.list.find((c) => c.id === 't_1');
  check('S-24k spMsgs trả nguồn + khía cạnh + từ khoá', c3.src.k === 'ad' && c3.src.c === 'QC JIZAI tin nhắn' && c4.src.k === 'cmt' && c1.src.k === 'tu' && c1.ai.asp.join() === 'gia,tinhnang' && c1.ai.kw.length === 2 && c1.ai.kh === 'bs' && a.aspects.gia && a.kh.bs, JSON.stringify([c3.src, c4.src, c1.ai]));
  const o1 = env.call({ action: 'spMsgOpen', tk: ADMIN_TK, id: 't_1' }), o2 = env.call({ action: 'spMsgOpen', tk: tokenFor('ketoan'), id: 't_1' });
  const after = JSON.stringify(env.book().sheets.map((x) => x.data));
  check('S-24f spMsgOpen: người có quyền thấy tên + nội dung gốc (đọc thẳng Meta, không lưu); người khác bị từ chối', o1.ok && o1.who[0] === 'Nguyễn Thị Lan' && /0912/.test(JSON.stringify(o1.tx)) && !o2.ok && o2.code === 'PERM' && !/0912/.test(after), JSON.stringify([o1, o2]).slice(0, 300));
  const outAll = JSON.stringify([a, k, env.props.get('SP_LAST')]) + JSON.stringify(env.book().getSheetByName('LOG').data);
  check('S-24g khoá Claude / Meta không lộ', !/SECRETclaude|EAApage|EAAtest/.test(outAll));
  const d = env.call({ action: 'spDiag', key: KEY, op: 'msg' });
  check('S-24h chẩn đoán đếm cuộc trò chuyện, không có tên', d.ok && d.msg[PG].read === 4 && !/Nguyễn|Trần/.test(JSON.stringify(d)), JSON.stringify(d.msg));
  // S-24i (v0.6.1): Sheet thật tự đổi ô "yyyy-MM-dd HH:mm" thành Date ⇒ spMsgs vẫn phải trả đủ cuộc trò chuyện
  const VD = vm.runInContext('Date', env.ctx), ms = env.book().getSheetByName('MSGS');
  ms.data.slice(1).forEach((row) => { if (row && row[0]) { row[3] = new VD(String(row[3]).replace(' ', 'T') + ':00+07:00'); row[4] = new VD(String(row[4]).replace(' ', 'T') + ':00+07:00'); } });
  env.props.set('SP_BOOT_GEN', 'gen-date-test');
  const ad = env.call({ action: 'spMsgs', tk: ADMIN_TK }), dc = env.call({ action: 'spDiag', key: KEY, op: 'msgs' });
  check('S-24i ô Tin đầu / Tin cuối bị Sheet đổi sang ngày ⇒ spMsgs vẫn đủ, a / b là chữ yyyy-MM-dd HH:mm', ad.ok && ad.list.length === a.list.length && a.list.length > 0 && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(ad.list[0].b) && dc.msgs.dateCells > 0 && dc.msgs.list === a.list.length,
    JSON.stringify([a.list.length, ad.list && ad.list.length, ad.list && ad.list[0] && ad.list[0].b, dc.msgs]));
}

/* ---------------- S-25: bản tin phân tích (v0.6) ---------------- */
{
  const state = {};
  const env = setup(state);
  env.ctx.spCapQuyen();
  const data = JSON.stringify({ kpi: { posts: [10, 8], reach: [25000, 20000] }, top: [{ m: 'Workshop JIZAI', v: 4820 }] });
  const n0 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data });
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  const a = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), label: '28 ngày qua', data });
  const b = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data });
  check('S-25a chưa có khoá Claude ⇒ báo rõ; có khoá ⇒ tóm tắt + nhận định + việc nên làm, bỏ dấu gạch dài', !n0.ok && n0.code === 'NOAI' && a.ok && a.headline && !/[\u2013\u2014]/.test(a.headline) && a.points.length === 1 && a.actions.length === 1, JSON.stringify([n0, a]).slice(0, 300));
  check('S-25b lần 2 cùng khoảng ⇒ lấy bản đệm, không gọi Claude lại', b.ok && state.dg === 1);
  const f1 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data, force: '1' });
  const f2 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data, force: '1' });
  check('S-25c Viết lại: gọi Claude mới, bấm tiếp trong 2 phút ⇒ không gọi thêm', f1.ok && f2.ok && state.dg === 2 && state.dgIn.model === 'claude-haiku-5-5' && rows(env, 'DIGESTS').length >= 1, JSON.stringify([f1.ok, f2.ok, state.dg, state.dgIn.model, rows(env, 'DIGESTS').length]));
  const x = env.call({ action: 'spDigest', from: day(-27), to: day(0), data });
  const s1 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data, subj: 'Sản phẩm: JIZAI' });
  const s2 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data, subj: 'Sản phẩm: JIZAI' });
  const msg = state.dgIn && state.dgIn.messages && state.dgIn.messages[0].content || '';
  check('S-25e phân tích riêng 1 nhóm: đệm riêng (gọi Claude 1 lần), lời dặn có PHÂN TÍCH RIÊNG + ý tưởng bài', s1.ok && s2.ok && s1.subj === 'Sản phẩm: JIZAI' && state.dg === 3 && /PHÂN TÍCH RIÊNG: Sản phẩm: JIZAI/.test(msg) && /Ý TƯỞNG BÀI MỚI/.test(msg), JSON.stringify([s1.ok, s2.ok, state.dg, msg.slice(0, 120)]));
  check('S-25d không đăng nhập ⇒ từ chối; khoá không lộ', !x.ok && x.code === 'AUTH' && !/SECRETclaude/.test(JSON.stringify([a, f1, rows(env, 'DIGESTS'), rows(env, 'LOG')])));
}

/* ---------------- S-26: bù khoảng trống số liệu trang (v0.8.1) ---------------- */
{
  const state = {};
  const env = setup(state);
  env.ctx.spCapQuyen();
  const pages = Object.keys(env.ctx.spCfg_().pages), oph = pages[1], dent = pages[0];
  env.ctx.spSheet_('PAGE_DAILY');
  const sh = env.book().getSheetByName('PAGE_DAILY');
  sh.appendRow([dent + '|' + day(-1), day(-1), dent, 'D', 10, 1, 0, 5, 4, 3, '', '', '']);
  sh.appendRow([oph + '|' + day(-90), day(-90), oph, 'O', 10, 1, 0, 5, 4, 3, '', '', '']);
  const t1 = JSON.parse(JSON.stringify(env.ctx.spBuildTasks_('hourly'))).filter((t) => t.t === 'page');
  const bo = (t1.find((t) => t.id === oph) || {}).back, bd = (t1.find((t) => t.id === dent) || {}).back;
  check('S-26a lượt giờ có lấy chỉ số trang; trang trống 90 ngày ⇒ lấy bù 91 ngày, trang đủ ⇒ 2 ngày', t1.length === pages.length && bo === 91 && bd === 2, JSON.stringify(t1));
  env.ctx.spSyncOk_('page|' + oph);
  const t2 = JSON.parse(JSON.stringify(env.ctx.spBuildTasks_('hourly'))).filter((t) => t.t === 'page' && t.id === oph)[0];
  check('S-26b đã lấy thành công hôm nay ⇒ lượt sau chỉ lấy 2 ngày', t2 && t2.back === 2, JSON.stringify(t2));
}


/* ---------------- S-27: thế hệ dữ liệu chỉ đổi khi số liệu đổi + dựng sẵn đệm (v0.9) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const state = { posts: [{ page: PG, obj: { id: PG + '_1', created_time: new Date(now - 5 * 3600000).toISOString(), message: 'Hướng dẫn trâm JIZAI', permalink_url: 'u', comments: { summary: { total_count: 0 } } } }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('hourly', {});
  const g1 = env.props.get('SP_BOOT_GEN'); env.tick(5000);
  const r2 = env.ctx.spRun_('hourly', {});
  const g2 = env.props.get('SP_BOOT_GEN');
  check('S-27a lượt lấy số liệu KHÔNG có gì đổi ⇒ giữ thế hệ dữ liệu (app không tải lại thừa)', g1 && g2 === g1 && r2.summary.chg === 0, JSON.stringify([g1, g2, r2.summary.chg]));
  state.postView = 555; env.tick(5000);
  const r3 = env.ctx.spRun_('hourly', {}), g3 = env.props.get('SP_BOOT_GEN');
  check('S-27b số người xem đổi ⇒ đổi thế hệ', g3 !== g2 && r3.summary.chg > 0, JSON.stringify([g3, r3.summary.chg]));
  const t = env.ctx.spToday_(), k = 'spboot_v5_' + env.ctx.spDayAdd_(t, -89) + '_' + t + '_' + g3;
  check('S-27c đổi xong dựng sẵn bản đệm mở app 90 ngày', env.cache.has(k), [...env.cache.keys()].filter((x) => /spboot/.test(x)).join(','));
  const b = env.call({ action: 'spBoot', tk: STAFF_TK, from: env.ctx.spDayAdd_(t, -89), to: t }), ba = env.call({ action: 'spBoot', tk: ADMIN_TK, from: env.ctx.spDayAdd_(t, -89), to: t });
  check('S-27d mở app lấy bản đệm; cờ Admin riêng từng người (không dính bản đệm chung)', b.cached && b.admin === false && ba.cached && ba.admin === true, JSON.stringify([b.cached, b.admin, ba.admin]));
}

/* ---------------- S-28: Claude gắn nhãn bài (v0.9) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const mk = (i, msg) => ({ page: PG, obj: { id: PG + '_' + i, created_time: new Date(now - (i + 1) * 3600000).toISOString(), message: msg, permalink_url: 'u', comments: { summary: { total_count: 0 } } } });
  const state = { posts: [mk(1, 'Mẹo dùng trâm JIZAI cho ống tủy cong'), mk(2, 'Workshop nội nha 15/12'), mk(3, '')] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.ctx.spRun_('hourly', {});
  check('S-28a chưa có khoá Claude ⇒ không gắn nhãn, không lỗi', !state.lab && rows(env, 'AI_LABELS').length === 0);
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  env.ctx.spRun_('hourly', {});
  const L = rows(env, 'AI_LABELS'), l1 = L.find((r) => r[0] === PG + '_1'), l3 = L.find((r) => r[0] === PG + '_3');
  check('S-28b Claude gắn nhãn bài có chữ (1 lô), bài chỉ ảnh ⇒ "Khác" không gọi Claude; Haiku 5.5', state.lab === 1 && l1 && l1[2] === 'sp' && l1[3] === 'NK-TRAM-MAY' && l1[4] === 'hd,cn' && !/[–—]/.test(l1[7]) && l3 && l3[2] === 'kh' && state.labIn.model === 'claude-haiku-5-5' && !/0912|EAA/.test(JSON.stringify(state.labIn)), JSON.stringify(L));
  env.ctx.spRun_('hourly', {});
  check('S-28c nội dung không đổi ⇒ không gắn lại', state.lab === 1);
  state.posts[0].obj.message = 'Mẹo dùng trâm JIZAI (sửa)'; env.ctx.spRun_('hourly', {});
  check('S-28d bài sửa chữ ⇒ gắn lại', state.lab === 2);
  const sh = env.book().getSheetByName('AI_LABELS'), ri = sh.data.findIndex((r) => r && r[0] === PG + '_2'); sh.data[ri][2] = 'ev'; sh.data[ri][11] = 'x';
  state.posts[1].obj.message = 'Workshop nội nha 20/12'; env.ctx.spRun_('hourly', {});
  check('S-28e "Sửa tay" = x ⇒ không bao giờ ghi đè', sh.data[ri][2] === 'ev', JSON.stringify(sh.data[ri]));
  const b = env.call({ action: 'spBoot', tk: STAFF_TK });
  check('S-28f spBoot có lab cho bài', b.lab && b.lab[PG + '_1'] && b.lab[PG + '_1'][0] === 'sp' && b.lab[PG + '_1'][2] === 'NK-TRAM-MAY', JSON.stringify(b.lab));
}

/* ---------------- S-29: hỏi Claude (v0.9) ---------------- */
{
  const state = {};
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  const data = JSON.stringify({ kpi: { posts: [10, 8] }, top: [{ m: 'Workshop JIZAI', v: 4820 }] });
  const a = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Bài nào nhiều người xem nhất?', from: day(-27), to: day(0), label: '28 ngày qua', data });
  const b = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Bài nào nhiều người xem nhất?', from: day(-27), to: day(0), data });
  check('S-29a hỏi ⇒ trả lời + ý + câu hỏi gợi ý; câu giống ⇒ bản đệm', a.ok && /4\.820/.test(a.answer) && !/[–—]/.test(a.answer) && a.points.length === 1 && a.next.length === 1 && b.ok && b.cached && state.ask === 1 && /Câu hỏi: Bài nào/.test(state.askIn.messages[0].content), JSON.stringify([a, b]).slice(0, 300));
  const e1 = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'a', from: day(-27), to: day(0), data }), e2 = env.call({ action: 'spAsk', q: 'Bài nào tốt?', from: day(-27), to: day(0), data });
  for (let i = 0; i < 30; i++) env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Câu hỏi số ' + i, from: day(-27), to: day(0), data });
  const lim = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Câu hỏi thêm nữa', from: day(-27), to: day(0), data });
  check('S-29b câu quá ngắn / chưa đăng nhập ⇒ từ chối; quá 30 câu / ngày ⇒ báo LIMIT; lưu DIGESTS "Hỏi đáp"', !e1.ok && !e2.ok && e2.code === 'AUTH' && !lim.ok && lim.code === 'LIMIT' && rows(env, 'DIGESTS').some((r) => r[1] === 'Hỏi đáp'), JSON.stringify([e1, lim]));
}

/* ---------------- S-30: cảnh báo (v0.9) ---------------- */
{
  const PG = '713970812079942', now = Date.now();
  const t = (h) => new Date(now - h * 3600000).toISOString().replace('.000Z', '+0000');
  const posts = [];
  for (let i = 0; i < 8; i++) posts.push({ page: PG, obj: { id: PG + '_o' + i, created_time: new Date(now - (10 + i * 5) * 86400000).toISOString(), message: 'Bài cũ ' + i, permalink_url: 'u', comments: { summary: { total_count: 0 } } } });
  posts.push({ page: PG, obj: { id: PG + '_hot', created_time: new Date(now - 26 * 3600000).toISOString(), message: 'Video mẹo JIZAI lan toả', permalink_url: 'u', comments: { summary: { total_count: 0 } } } });
  const state = { posts, postView: 100, ads: [{ acct: '815578757969266', obj: { date_start: day(0), date_stop: day(0), campaign_id: 'CF', campaign_name: 'QC tần suất cao', spend: '90000', reach: '300', impressions: '1200', frequency: '4', clicks: '5' } }],
    convs: [{ page: PG, obj: { id: 't_9', updated_time: t(3), participants: { data: [{ id: 'PS9', name: 'Lý K' }, { id: PG, name: 'MANI Dental' }] }, messages: { data: [{ id: 'q1', message: 'Cho mình đặt 2 hộp JIZAI, giá bao nhiêu?', created_time: t(3), from: { id: 'PS9', name: 'Lý K' } }] } } }] };
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  env.ctx.spRun_('daily', {});
  const sh = env.book().getSheetByName('POSTS'), hi = sh.data.findIndex((r) => r && r[0] === PG + '_hot'); sh.data[hi][7] = 900; sh.data[hi][19] = '';
  sh.data.forEach((r, i) => { if (i && r && r[0] && r[0] !== PG + '_hot') r[7] = 100; });
  const a = env.ctx.spAlertScan_({});
  const kinds = a.list.map((x) => x.kind).sort().join(',');
  const N = env.books.get('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ').getSheetByName('RH_Notify');
  const nrows = N ? N.data.slice(1).filter((r) => r && r[0]) : [];
  check('S-30a 3 loại cảnh báo: khách nhu cầu cao chờ > 2 giờ, bài gấp 3 mức thường chưa QC, chiến dịch tần suất > 3 (lượt sáng đã báo 2, lượt này thêm bài mới)', kinds === 'ad,msg,post' && a.fresh === 1, JSON.stringify(a.list).slice(0, 500));
  check('S-30b RH_Notify App social cho Marketing + Admin (Giang, Thuong), link mở đúng chỗ, không tên khách', nrows.length === 6 && nrows.every((r) => r[3] === 'social') && nrows.some((r) => r[2] === 'Giang') && nrows.some((r) => r[2] === 'Thuong') && nrows.some((r) => /#m=t_9/.test(r[7])) && !/Lý K/.test(JSON.stringify(nrows)), JSON.stringify(nrows).slice(0, 400));
  env.ctx.spAlertScan_({});
  const n2 = N.data.slice(1).filter((r) => r && r[0]).length;
  const g = env.call({ action: 'spGen', tk: STAFF_TK });
  const ms = env.book().getSheetByName('MSGS'), mi = ms.data.findIndex((r) => r && r[0] === 't_9'); const js = JSON.parse(ms.data[mi][12]); js.push(['k', js[js.length - 1][1], 'Dạ cảm ơn ạ']); ms.data[mi][12] = JSON.stringify(js);
  check('S-30d tin cuối của khách chỉ là "cảm ơn" ⇒ không báo chờ trả lời', !env.ctx.spAlertScan_({ dry: true }).list.some((x) => x.kind === 'msg'));
  check('S-30c quét lại ⇒ không báo trùng; spGen trả cảnh báo cho app', n2 === 6 && g.al && g.al.length === 3, JSON.stringify([n2, g.al && g.al.length]));
}

/* ---------------- S-31: bản tin tuần (v0.9) ---------------- */
{
  const state = {};
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  const dry = env.call({ action: 'spDiag', key: KEY, op: 'week' });
  check('S-31a dựng báo cáo tuần (không gửi): tiêu đề, nhận định Claude, To Marketing VN · CC Nguyen Ha / Tuyen / Giang (v1.3)', dry.ok && dry.rpt.ok && /Báo cáo tuần/.test(dry.rpt.subject) && dry.rpt.dg.headline && dry.rpt.to.to.indexOf('Thuong') >= 0 && dry.rpt.to.cc.indexOf('Giang') >= 0 && (dry.rpt.to.cc.indexOf('Nguyen Ha') >= 0 || dry.rpt.to.miss.indexOf('Nguyen Ha') >= 0), JSON.stringify(dry.rpt).slice(0, 300));
  const hh = env.call({ action: 'spDiag', key: KEY, op: 'week', html: '1' }).rpt.html;
  check('S-31d cột lượt xem TB / bài đăng tuần này · 12 tháng (không còn "bài điển hình")', /LƯỢT XEM TB \/ BÀI ĐĂNG TUẦN NÀY/.test(hh) && /LƯỢT XEM TB \/ BÀI ĐĂNG 12 THÁNG/.test(hh) && !/ĐIỂN HÌNH/.test(hh), hh.length);
  const s1 = env.call({ action: 'spDiag', key: KEY, op: 'weeksend', to: 'Giang' });
  const R = env.books.get('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ').getSheetByName('_MAIL_RELAY');
  const rr = R ? R.data.slice(1).filter((r) => r && r[0]) : [];
  check('S-31b gửi thử 1 người: email vào hàng chờ mmh.notify (@mani.inc), không gửi MailApp; RH_Notify kind week', s1.rpt.ok && rr.length === 1 && /mmh\.product@mani\.inc/.test(rr[0][8]) && !/thuong/.test(rr[0][8]) && rr[0][2] === 'social-week', JSON.stringify(rr.map((r) => r.slice(0, 10))));
  /* lịch tự gửi: đặt giờ cố định (giờ VN) để kết quả không phụ thuộc ngày chạy bài kiểm tra */
  const sent = []; env.ctx.spWeeklySend_ = (o) => { sent.push(o.kind); return { ok: true, sent: 1, subject: 'x' }; };
  ['SP_WEEK_SENT', 'SP_MONTH_SENT', 'SP_RPT_ONCE'].forEach((k) => env.props.delete(k));
  const at = (iso) => { env.setClock(iso + ':00+07:00'); sent.length = 0; env.ctx.spWeeklyTick_(); return sent.join(); };
  const got = ['2026-12-29T10:00', '2027-01-04T07:59', '2027-01-04T08:00', '2027-01-04T11:00', '2027-01-08T09:00', '2027-01-11T08:00',
    '2027-01-01T08:29', '2027-01-01T08:30', '2027-01-01T12:00', '2027-02-01T09:00'].map(at);
  check('S-31c tự gửi: tuần chỉ thứ Hai từ 08:00, tháng chỉ ngày 01 từ 08:30, mỗi kỳ 1 lần', got.join('|') === '||week|||week||month||week,month', JSON.stringify(got));
}

/* ---------------- S-32: khách hàng + lịch sử chăm sóc (v1.0) ---------------- */
{
  const PG = '713970812079942';
  const t = (h) => new Date(Date.now() - h * 3600000).toISOString().replace('.000Z', '+0000');
  const conv = (id, h, msgs) => ({ page: PG, obj: { id, updated_time: t(h), messages: { data: msgs.slice().reverse() } } });
  const state = { convs: [
    conv('t_1', 1, [
      { id: 'm0', message: 'Cho em hỏi composite ạ', created_time: t(240), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } },
      { id: 'm1', message: 'Chào shop, em là Nguyễn Thị Lan, cho hỏi giá trâm JIZAI ạ. SĐT 0912 345 678', created_time: t(5), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } },
      { id: 'm2', message: 'Dạ MMH gửi chị báo giá ạ', created_time: t(4), from: { id: PG, name: 'MANI Dental' } }]),
    conv('t_4', 4, [{ id: 'm7', message: 'Sản phẩm này dùng thế nào ạ', created_time: t(4), from: { id: 'PSID4', name: 'Phạm D' } }])
  ] };
  state.convs.forEach((c) => { const u = c.obj.messages.data.find((m) => m.from.id !== PG); if (u) c.obj.participants = { data: [{ id: u.from.id, name: u.from.name }, { id: PG, name: 'MANI Dental' }] }; });
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890'); env.props.set('SP_AI_ON', '1');
  env.ctx.spRun_('hourly', {});
  const us = env.books.get('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ').getSheetByName('RH_Users');
  us.data[3] = ['ketoan@manimedicalhanoi.com', 'Hoa', 'staff', false, true, 1, '', '', '', '', 'Back office', 'Accountant'];
  const a = env.call({ action: 'spCust', tk: ADMIN_TK }), k = env.call({ action: 'spCust', tk: tokenFor('ketoan') });
  const lan = a.list && a.list.find((c) => c.nm === 'Nguyễn Thị Lan');
  check('S-32a spCust: gộp theo khách, 2 đợt tương tác (cách 10 ngày), có SĐT để lại, phân tích Claude; người không có quyền không có tên', a.ok && a.list.length === 2 && lan && lan.rn === 2 && lan.ph === true && lan.ai && lan.ai.p.length > 0 && k.ok && !k.can && !JSON.stringify(k).includes('Nguyễn') && k.list.length === 2, JSON.stringify(lan).slice(0, 300));
  const c1 = env.call({ action: 'spCareAdd', tk: STAFF_TK, cu: lan.cu, kind: 'Gọi điện', text: 'Đã gọi, khách hẹn tuần sau', st: 'Đang tư vấn', next: '2026-12-20', contact: '0912 345 678', rid: 'r1' });
  const c2 = env.call({ action: 'spCareAdd', tk: STAFF_TK, cu: lan.cu, kind: 'Gọi điện', text: 'Đã gọi, khách hẹn tuần sau', rid: 'r1' });
  const cx = env.call({ action: 'spCareAdd', tk: tokenFor('ketoan'), cu: lan.cu, kind: 'Ghi chú', text: 'x' });
  const bad = env.call({ action: 'spCareAdd', tk: STAFF_TK, cu: lan.cu, kind: 'Bay', text: 'x' });
  check('S-32b ghi chăm sóc: lưu tab CARE, gửi trùng rid không ghi 2 lần; người không có quyền / hình thức sai bị từ chối', c1.ok && c1.item.st === 'Đang tư vấn' && c2.ok && c2.dup && rows(env, 'CARE').length === 1 && !cx.ok && cx.code === 'PERM' && !bad.ok, JSON.stringify([c1, c2, cx, bad]).slice(0, 300));
  const a2 = env.call({ action: 'spCust', tk: ADMIN_TK }), lan2 = a2.list.find((c) => c.cu === lan.cu);
  check('S-32c danh sách cập nhật ngay: số lần chăm sóc, tình trạng, hẹn lần sau', lan2.cn === 1 && lan2.st === 'Đang tư vấn' && lan2.next === '2026-12-20' && lan2.cl.kind === 'Gọi điện' && lan2.ct === true, JSON.stringify(lan2).slice(0, 300));
  const g = env.call({ action: 'spCustGet', tk: ADMIN_TK, cu: lan.cu }), gk = env.call({ action: 'spCustGet', tk: tokenFor('ketoan'), cu: lan.cu });
  check('S-32d hồ sơ khách: cuộc trò chuyện (đã ẩn SĐT), đợt tương tác, lịch sử chăm sóc; người khác bị từ chối', g.ok && g.nm === 'Nguyễn Thị Lan' && g.convs.length === 1 && g.convs[0].rd.length === 2 && g.care.length === 1 && !/0912 345/.test(JSON.stringify(g.convs)) && !gk.ok, JSON.stringify(g).slice(0, 300));
  const d1 = env.call({ action: 'spCareDel', tk: tokenFor('ketoan'), id: c1.item.id }), d2 = env.call({ action: 'spCareDel', tk: STAFF_TK, id: c1.item.id });
  const a3 = env.call({ action: 'spCust', tk: ADMIN_TK }), lan3 = a3.list.find((c) => c.cu === lan.cu);
  check('S-32e xoá: chỉ người ghi / Admin; dòng vẫn còn trong Sheet (đánh dấu Đã xoá), danh sách không còn tính', !d1.ok && d2.ok && rows(env, 'CARE').length === 1 && rows(env, 'CARE')[0][11] === 'x' && !lan3.cn, JSON.stringify([d1, d2, lan3]).slice(0, 300));
}

/* ---------------- S-33 (v1.4): công tắc Claude mặc định TẮT · phân loại theo quy tắc · tải lại lịch sử tin nhắn · br theo loại chiến dịch ---------------- */
{
  const PG = '713970812079942';
  const t = (h) => new Date(Date.now() - h * 3600000).toISOString().replace('.000Z', '+0000');
  const conv = (id, h, msgs) => ({ page: PG, obj: { id, updated_time: t(h), messages: { data: msgs.slice().reverse() } } });
  const state = { convs: [
    conv('t_1', 1, [{ id: 'm1', message: 'Cho em hỏi giá trâm JIZAI ạ, sđt 0912 345 678', created_time: t(2), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } }]),
    conv('t_old', 24 * 400, [{ id: 'm2', message: 'Mua composite ở đâu ạ', created_time: t(24 * 400), from: { id: 'PSID2', name: 'Trần B' } }]),
    conv('t_vold', H_VOLD, [{ id: 'm3', message: 'Cũ quá', created_time: t(H_VOLD), from: { id: 'PSID3', name: 'Lê C' } }])
  ], ads: [{ acct: '815578757969266', obj: { date_start: day(-1), date_stop: day(-1), campaign_id: 'e1', campaign_name: '1.12.2026 - Event - Hội thảo JIZAI', spend: '100000', reach: '1000', impressions: '1500', frequency: '1.5', clicks: '20', account_currency: 'VND', actions: [{ action_type: 'link_click', value: '20' }] } }] };
  state.convs.forEach((c) => { const u = c.obj.messages.data.find((m) => m.from.id !== PG); c.obj.participants = { data: [{ id: u.from.id, name: u.from.name }, { id: PG, name: 'MANI Dental' }] }; });
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890');
  env.ctx.spRun_('daily', {});
  let guard = 0; while (env.ctx.spQGet_() && guard++ < 10) env.ctx.spRun_('continue', {});
  const R = rows(env, 'MSGS'), ids = R.map((r) => r[0]).sort().join(',');
  check('S-33a mặc định TẮT Claude: lượt sáng không gọi Claude (không tin nhắn, không gắn nhãn bài)', !(state.claude || []).length && !state.lab, JSON.stringify([(state.claude || []).length, state.lab]));
  check('S-33b tải lại lịch sử: cuộc trò chuyện 400 ngày trước có trong MSGS, cũ hơn 01/09/2024 thì không; đánh dấu đã xong', ids === 't_1,t_old' && JSON.parse(env.props.get('SP_MSG_BACK_' + PG)).from === '2024-09-01', ids + ' ' + env.props.get('SP_MSG_BACK_' + PG));
  const m = env.call({ action: 'spMsgs', tk: ADMIN_TK, from: day(-500), to: day(0) }), c1 = m.list.find((c) => c.id === 't_1'), c2 = m.list.find((c) => c.id === 't_old');
  check('S-33c chưa có phân tích Claude ⇒ phân loại theo quy tắc (rl): hỏi giá JIZAI, tìm nơi mua composite', !c1.ai && c1.rl.t === 'gia' && c1.rl.p.join() === 'NK-TRAM-MAY' && c1.rl.need === 'cao' && c2.rl.t === 'npp' && c2.rl.p.join() === 'NK-COMPOSITE', JSON.stringify([c1.rl, c2.rl]));
  const cu = env.call({ action: 'spCust', tk: ADMIN_TK }), lan = cu.list.find((c) => c.nm === 'Nguyễn Thị Lan');
  check('S-33d spCust: khách chưa có phân tích Claude dùng phân loại theo quy tắc (rule = 1)', lan && lan.ai && lan.ai.rule === 1 && lan.ai.t === 'gia' && lan.ph === true, JSON.stringify(lan && lan.ai));
  const dg = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), data: JSON.stringify({ so_lieu_chinh: { bai_dang: [3, 2] } }) });
  const ak = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Bài nào tốt nhất?', from: day(-27), to: day(0), data: JSON.stringify({ so_lieu_chinh: { bai_dang: [3, 2] } }) });
  check('S-33e tắt ⇒ spDigest / spAsk từ chối (AI_OFF), không gọi Claude', !dg.ok && dg.code === 'AI_OFF' && !ak.ok && ak.code === 'AI_OFF' && !state.dg && !state.ask, JSON.stringify([dg, ak]));
  const b0 = env.call({ action: 'spBoot', tk: STAFF_TK }), s1 = env.call({ action: 'spAiSet', tk: STAFF_TK, on: '1' }), s2 = env.call({ action: 'spAiSet', tk: ADMIN_TK, on: '1' });
  const b1 = env.call({ action: 'spGen', tk: ADMIN_TK });
  check('S-33f công tắc: nhân viên không bật được, Admin bật được; spBoot / spGen trả trạng thái', b0.ai && b0.ai.on === false && b0.ai.can === false && !s1.ok && s1.code === 'PERM' && s2.ok && s2.ai.on && b1.ai.on && b1.ai.by === 'Giang' && env.props.get('SP_AI_ON') === '1', JSON.stringify([b0.ai, s1, s2.ai]));
  env.ctx.spRun_('hourly', {});
  check('S-33g bật ⇒ lượt giờ gọi Claude phân tích tin nhắn', (state.claude || []).length > 0);
  env.call({ action: 'spAiSet', tk: ADMIN_TK, on: '0' });
  check('S-33h tắt lại ⇒ SP_AI_ON xoá', !env.props.has('SP_AI_ON'));
  const br = (b0.br || []).find((x) => x[8] === 'Event');
  check('S-33i spBoot br có loại chiến dịch (Event / Product / Khác)', !!br && br.length === 9, JSON.stringify((b0.br || []).slice(0, 2)));
  const au = env.call({ action: 'spDiag', key: KEY, op: 'audit', ym: day(0).slice(0, 7) });
  check('S-33j spDiag op=audit: cộng số liệu tháng, đếm cuộc trò chuyện theo tháng, trạng thái tải lịch sử', au.ok && au.audit.pages[PG] && au.audit.msgs_by_month_start && au.audit.msgBack[PG].done, JSON.stringify(au.audit).slice(0, 300));
}

/* ---------------- S-34 (v1.6): Claude qua bot GitHub (gói đăng ký) — máy chủ KHÔNG gọi API, việc vào hàng chờ AI_JOBS ---------------- */
{
  const PG = '713970812079942';
  const t = (h) => new Date(Date.now() - h * 3600000).toISOString().replace('.000Z', '+0000');
  const conv = (id, h, msgs) => ({ page: PG, obj: { id, updated_time: t(h), messages: { data: msgs.slice().reverse() } } });
  const state = { convs: [
    conv('t_1', 1, [{ id: 'm1', message: 'Cho em hỏi giá trâm JIZAI ạ, sđt 0912 345 678', created_time: t(2), from: { id: 'PSID1', name: 'Nguyễn Thị Lan' } }]),
    conv('t_old', 24 * 400, [{ id: 'm2', message: 'Mua composite ở đâu ạ', created_time: t(24 * 400), from: { id: 'PSID2', name: 'Trần B' } }]),
    conv('t_vold', H_VOLD, [{ id: 'm3', message: 'Cũ quá', created_time: t(H_VOLD), from: { id: 'PSID3', name: 'Lê C' } }])
  ], ads: [{ acct: '815578757969266', obj: { date_start: day(-1), date_stop: day(-1), campaign_id: 'e1', campaign_name: '1.12.2026 - Event - Hội thảo JIZAI', spend: '100000', reach: '1000', impressions: '1500', frequency: '1.5', clicks: '20', account_currency: 'VND', actions: [{ action_type: 'link_click', value: '20' }] } }] };
  state.convs.forEach((c) => { const u = c.obj.messages.data.find((m) => m.from.id !== PG); c.obj.participants = { data: [{ id: u.from.id, name: u.from.name }, { id: PG, name: 'MANI Dental' }] }; });
  const env = setup(state);
  env.ctx.spCapQuyen();
  env.props.set('SP_CLAUDE_KEY', 'sk-ant-api03-SECRETclaudeKEY1234567890');
  const BOTK = 'B'.repeat(44);
  env.props.set('SP_BOT_KEY', BOTK);
  env.ctx.spRun_('daily', {});
  env.ctx.spRun_('hourly', {});
  const jobs0 = env.call({ action: 'spBotJobs', key: 'sai' });
  check('S-34a bot sai khoá ⇒ từ chối', !jobs0.ok && jobs0.code === 'AUTH');
  const data = JSON.stringify({ so_lieu_chinh: { bai_dang: [3, 2], luot_nguoi_xem_bai: [1200, 900] } });
  const dg = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), label: '28 ngày qua', data });
  const dg2 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), label: '28 ngày qua', data });
  const ak = env.call({ action: 'spAsk', tk: STAFF_TK, q: 'Bài nào tốt nhất?', from: day(-27), to: day(0), label: '28 ngày qua', data });
  check('S-34b bot bật ⇒ spDigest / spAsk vào hàng chờ (QUEUED), không gọi API Claude, không nhân đôi việc', dg.code === 'QUEUED' && dg2.code === 'QUEUED' && dg2.id === dg.id && ak.code === 'QUEUED' && !state.dg && !state.ask && !(state.claude || []).length,
    JSON.stringify([dg, ak, (state.claude || []).length]));
  const J = env.call({ action: 'spBotJobs', key: BOTK, n: 20 });
  const kinds = J.jobs.map((j) => j.kind).sort().join(',');
  check('S-34c bot lấy việc: câu hỏi trước, có bản tin + phân tích tin nhắn (đã ẩn tên / SĐT) + lược đồ', J.ok && J.jobs[0].kind === 'ask' && /digest/.test(kinds) && /msg/.test(kinds) && J.jobs.every((j) => j.schema && j.input) &&
    !J.jobs.some((j) => /Nguyễn Thị Lan|0912 345 678/.test(j.input)), kinds);
  const J2 = env.call({ action: 'spBotJobs', key: BOTK, n: 20 });
  check('S-34d việc đang chạy không giao lại', J2.ok && J2.jobs.length === 0, JSON.stringify(J2.jobs.map((j) => j.kind)));
  const res = J.jobs.map((j) => j.kind === 'digest' ? { id: j.id, out: { headline: 'Người xem tăng 33%', points: [{ kind: 'tot', area: 'bai', title: 'Tăng', text: 'Tăng 33%.' }], actions: ['Đăng thêm video'] } }
    : j.kind === 'ask' ? { id: j.id, out: { answer: 'Bài A tốt nhất (1.200 người xem).', points: [], next: [] } }
    : j.kind === 'msg' ? { id: j.id, out: { items: [{ id: 't_1', topic: 'gia', products: ['NK-TRAM-MAY'], need: 'cao', summary: 'Khách hỏi giá JIZAI', call: true, aspects: ['gia'], detail: 'giá trâm JIZAI', kw: ['JIZAI'], kh: 'bs', src: 'tu', camp: '' }] } }
    : { id: j.id, err: 'thử lỗi' });
  const dn = env.call({ action: 'spBotDone', key: BOTK, results: res });
  const dg3 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-27), to: day(0), label: '28 ngày qua', data });
  const ag = env.call({ action: 'spAskGet', tk: STAFF_TK, id: ak.id });
  const ms = env.call({ action: 'spMsgs', tk: ADMIN_TK, from: day(-27), to: day(0) }), c1 = (ms.list || []).find((c) => c.id === 't_1');
  check('S-34e bot trả kết quả ⇒ bản tin (kèm snap số lúc viết), câu trả lời, phân tích tin nhắn hiện trong app', dn.ok && dn.done >= 3 && dg3.ok && dg3.headline === 'Người xem tăng 33%' && dg3.via === 'bot' && dg3.snap && dg3.snap.bai === 3 && dg3.snap.xem === 1200 &&
    ag.ok && /Bài A/.test(ag.answer) && c1 && c1.ai && c1.ai.t === 'gia' && c1.ai.call, JSON.stringify([dn, dg3.headline, ag, c1 && c1.ai]).slice(0, 600));
  const g = env.call({ action: 'spGen', tk: ADMIN_TK });
  const k1 = env.call({ action: 'spBotKey', tk: STAFF_TK }), k2 = env.call({ action: 'spBotKey', tk: ADMIN_TK });
  check('S-34f trạng thái bot trong spGen; chỉ Admin xem khoá bot', g.ai && g.ai.on && g.ai.bot && g.ai.bot.on && g.ai.bot.seen && !k1.ok && k2.ok && k2.key === BOTK, JSON.stringify([g.ai, k1]));
  env.props.set('SP_AI_MODE', 'api');
  const dg4 = env.call({ action: 'spDigest', tk: STAFF_TK, from: day(-6), to: day(0), label: '7 ngày', data });
  check('S-34g SP_AI_MODE = api ⇒ quay về cách cũ (công tắc tắt ⇒ AI_OFF)', dg4.code === 'AI_OFF', JSON.stringify(dg4));
}

/* ---------------- S-35 (v1.8): báo cáo so cùng độ tuổi bài · đếm tin theo ngày của tin · phân loại đủ · file HTML đính kèm ---------------- */
{
  const PG = '713970812079942', OP = '102687952050022';
  const env = setup({}); env.ctx.spCapQuyen();
  env.setClock('2026-12-28T08:40:00+07:00');
  const V = (x) => vm.runInContext(x, env.ctx), up = (tab, rows) => { env.ctx.__r = rows; V(`spUpsert_('${tab}', JSON.parse(JSON.stringify(__r)))`); };
  const post = (id, pg, d, v, e, m) => { const r = Array(20).fill(''); r[0] = id; r[1] = pg; r[3] = d + ' 09:00'; r[5] = m || 'Bài ' + id; r[8] = v; r[9] = e; r[18] = '{"t":"photo"}'; return r; };
  up('POSTS', [post('n1', PG, '2026-12-22', 1000, 10, '🎬 HỘI THẢO <b>JIZAI</b> ' + 'chữ dài '.repeat(30)), post('n2', OP, '2026-12-24', 200, 4), post('p1', PG, '2026-12-16', 60000, 150)]
    .concat([...Array(8)].map((_, i) => post('o' + i, PG, '2026-11-0' + (i + 1), 500 + i * 100, 5))));
  // chỉ số trang: kỳ này thiếu Chủ nhật 27/12; kỳ trước Chủ nhật 20/12 vọt lên
  const pd = []; for (let i = 14; i <= 26; i++) { const d = '2026-12-' + i; pd.push([PG + '|' + d, d, PG, 'MANI Dental', 10000, i === 20 ? 90 : 2, 0, 0, i === 20 ? 9000 : 100, 1]); } up('PAGE_DAILY', pd);
  const msg = (id, ms, o = {}) => { const r = Array(31).fill(''), k = ms.filter((m) => m[0] === 'k'); r[0] = id; r[1] = PG; r[3] = ms[0][1]; r[4] = ms[ms.length - 1][1]; r[5] = ms.length; r[6] = k.length; r[8] = 0; r[10] = ms[ms.length - 1][0] === 'k' ? 'x' : ''; r[11] = 'K' + id; r[12] = JSON.stringify(ms); r[15] = o.tp || ''; r[27] = o.asp || ''; return r; };
  up('MSGS', [
    msg('ghost', [['k', '2026-12-01 09:00', 'Giá trâm?'], ['p', '2026-12-01 09:00', 'Dạ'], ['k', '2026-12-23 10:00', 'Mình hỏi tiếp'], ['p', '2026-12-23 10:40', 'Dạ']], { tp: 'gia' }),
    msg('buy', [['k', '2026-12-22 09:00', 'Em muốn mua 2 hộp JIZAI, giao hàng về Hà Nội'], ['p', '2026-12-22 09:05', 'Dạ']]),
    msg('old', [['k', '2026-12-15 09:00', 'Bên mình có hội thảo không'], ['p', '2026-12-15 09:10', 'Dạ có']], { tp: 'ev', asp: 'daotao' }),
    msg('wait', [['k', '2026-12-27 20:00', 'Cho mình đặt hàng composite']]),
    msg('ponly', [['k', '2026-11-20 09:00', 'Chào'], ['p', '2026-12-24 09:00', 'Tin gửi hàng loạt']], { tp: 'khac' })]);
  const build = () => V(`(function () { const R = spRptRange_('week'), d = spRptData_(R); return JSON.parse(JSON.stringify({ R: R, d: d, h: spRptHist_(R, d) })); })()`);
  const a = build(), M = a.d.tin_nhan, B = a.d.bai;
  check('S-35a tin nhắn đếm theo ngày khách nhắn: khách im lặng tuần trước không bị tính vào tuần trước; tin gửi 1 chiều của nhân viên không tính', M.cuoc.join() === '3,1' && M.tin_khach.join() === '3,1' && M.khach_moi.join() === '2,1', JSON.stringify([M.cuoc, M.tin_khach, M.khach_moi]));
  check('S-35b cuộc chưa có nhãn Claude vẫn được phân loại (ý định mua, chờ trả lời)', M.quan_tam_mua[0] === 2 && M.dang_cho_tra_loi === 1 && M.cho_quan_tam_mua === 1 && M.chu_de['Muốn mua / đặt hàng'] === 2, JSON.stringify(M));
  check('S-35c thời gian trả lời tính trong kỳ (40 và 5 phút), không lấy câu trả lời đầu tiên từ tháng trước', M.tra_loi_15p.join() === '50,100' && M.phan_hoi_dau_phut[0] === 23, JSON.stringify([M.tra_loi_15p, M.phan_hoi_dau_phut]));
  check('S-35d chưa có bản chụp kỳ trước ⇒ lượt xem kỳ trước trống, không so với số đã tích luỹ thêm', B.luot_xem[0] === 1200 && B.luot_xem[1] === null && B.theo_trang[PG].luot_xem[1] === null && B.theo_trang[OP].luot_xem[1] === 0, JSON.stringify(B.luot_xem));
  check('S-35e Meta chưa trả Chủ nhật ⇒ so cùng 6 ngày ở cả 2 kỳ', a.d.trang_thieu === 1 && a.d.trang_den === '2026-12-26' && a.d.trang[PG].nguoi_xem_tb_ngay.join() === '100,100' && a.d.trang[PG].theo_doi_moi.join() === '12,12', JSON.stringify(a.d.trang[PG]));
  check('S-35f bài dưới 14 ngày không xếp loại', !Object.keys(B.danh_gia).length && !B.it_thu_hut, JSON.stringify(B.danh_gia));
  up('DIGESTS', [['SNAP|week|2026-12-14', 'Số đã gửi (để so kỳ sau)', '2026-12-14 đến 2026-12-20', JSON.stringify({ v: 2400, e: 30, pg: { [PG]: [2400, 30], [OP]: [0, 0] } }), '', '2026-12-21 08:45:00']]);
  const b = build();
  check('S-35g có bản chụp ⇒ so với số đã gửi (1.200 / 2.400); biểu đồ 4 kỳ, kỳ chưa có bản chụp để trống', b.d.bai.luot_xem.join() === '1200,2400' && b.h.length === 4 && b.h.map((x) => x.nhan).join() === '30/11,07/12,14/12,21/12' && b.h[0].luot_xem === null && b.h[2].luot_xem === 2400 && b.h[3].khach_moi === 2, JSON.stringify(b.h));
  const w = V(`spWeeklySend_({ kind: 'week', dry: true })`);
  check('S-35h email: tóm tắt + cần xử lý lên đầu, giảm 50% (không phải 98%), không cột Đánh giá, không nói Claude khi không có', /1\. TÓM TẮT[\s\S]*Cần xử lý[\s\S]*2\. TỔNG QUAN/.test(w.html) && /giảm 50% so với tuần trước/.test(w.html) && /đến 26\/12/.test(w.html) && !/ĐÁNH GIÁ/.test(w.html) && !/Claude/.test(w.html) && !/undefined|NaN|null/.test(w.html), w.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 900));
  check('S-35i file HTML: có biểu đồ, không script, không tải gì từ mạng, chữ trong bài được thoát', /<svg/.test(w.viz) && !/<script|src="http|url\(/i.test(w.viz) && !/<b>JIZAI/.test(w.viz) && !/undefined|NaN|>null/.test(w.viz) && !w.aiErr, w.aiErr);
  const relay = () => { const R = env.books.get('1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ').getSheetByName('_MAIL_RELAY'); return R ? R.data.slice(1).filter((r) => r && r[0]).map((r) => JSON.parse(r.slice(10).map((x) => String(x || '').slice(1)).join(''))) : []; };
  const snaps = () => rows(env, 'DIGESTS').filter((r) => /^SNAP/.test(r[0])).map((r) => r[0]);
  const t1 = env.call({ action: 'spDiag', key: KEY, op: 'weeksend', to: 'Giang' }), m1 = relay()[0];
  check('S-35j email có 2 file đính kèm HTML + PDF; gửi thử không ghi bản chụp', t1.rpt.ok && m1.att.map((x) => x.type).join() === 'text/html,application/pdf' && /_GUI_THU\.html$/.test(m1.att[0].name) && /_GUI_THU\.pdf$/.test(m1.att[1].name) && /^\[Gửi thử\]/.test(m1.subject) && Buffer.from(m1.att[0].b64, 'base64').toString('utf8') === w.viz && snaps().length === 1, JSON.stringify([t1.rpt, m1 && m1.att.map((x) => x.name), snaps()]).slice(0, 500));
  V(`spWeeklySend_({ kind: 'week' })`);
  const s1 = rows(env, 'DIGESTS').find((r) => r[0] === 'SNAP|week|2026-12-21');
  up('POSTS', [post('n1', PG, '2026-12-22', 9999, 10)]); V(`spWeeklySend_({ kind: 'week' })`);
  const s2 = rows(env, 'DIGESTS').find((r) => r[0] === 'SNAP|week|2026-12-21');
  check('S-35k gửi thật ⇒ ghi bản chụp 1 lần, gửi lại không ghi đè', s1 && JSON.parse(s1[3]).v === 1200 && JSON.parse(s2[3]).v === 1200, JSON.stringify([s1, s2]));
  const pw = V(`(function (h) { return [h, spRptPdfHtml_(h)]; })(spWeeklySend_({ kind: 'week', dry: true }).html)`), cnt = (s, x) => s.split(x).length - 1;
  check('S-35m bản PDF: mọi bảng hẹp hơn khung 700 px (không mất viền phải), email giữ nguyên', cnt(pw[0], 'width="700"') > 3 && cnt(pw[1], 'width="700"') === 1 && cnt(pw[1], 'width="694"') === cnt(pw[0], 'width="700"') - 1, cnt(pw[1], 'width="700"'));
  const mo = V(`spWeeklySend_({ kind: 'month', dry: true })`);
  check('S-35l báo cáo tháng dựng được cả email và file HTML', mo.ok && !mo.aiErr && /Báo cáo tháng 11\/2026/.test(mo.viz) && mo.hist.map((x) => x.nhan).join() === '08/2026,09/2026,10/2026,11/2026' && !/undefined|NaN/.test(mo.viz + mo.html), mo.aiErr + JSON.stringify(mo.hist));
}

console.log(`\n${pass} đạt, ${fail} chưa đạt.`);
process.exitCode = fail ? 1 : 0;
