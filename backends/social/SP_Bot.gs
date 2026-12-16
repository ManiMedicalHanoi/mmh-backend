/**
 * MMH SOCIAL PULSE — CLAUDE QUA BOT GITHUB, CHẠY BẰNG GÓI ĐĂNG KÝ CLAUDE (KHÔNG TỐN PHÍ API) · v1.6 · 16/12/2026
 *
 * Người dùng (16/12/2026): "Tôi không muốn mất phí. Đặt GitHub Agent dùng Sonnet trên tài khoản gói đăng ký để làm các bản tóm tắt."
 * Trước đây máy chủ gọi thẳng api.anthropic.com (Claude Haiku, tính tiền theo token, đã TẮT từ 08/12/2026 — SP_AiSwitch.gs).
 * Nay máy chủ KHÔNG gọi Claude nữa: mọi việc cần Claude được ghi vào HÀNG CHỜ (tab AI_JOBS của Sheet "MMH Social Pulse");
 * workflow GitHub "Social Pulse — Claude (gói đăng ký)" (mmh-backend ▸ .github/workflows/social-ai.yml, 15 phút / lần 7h–22h)
 * chạy Claude Code (Sonnet) bằng CLAUDE_CODE_OAUTH_TOKEN của gói đăng ký, đọc việc (spBotJobs) ⇒ viết ⇒ trả kết quả (spBotDone).
 *
 * Loại việc: digest (bản tin phân tích) · subj (bản tin + ý tưởng bài cho 1 nhóm sản phẩm / chủ đề / góc) · ask (Hỏi Claude) ·
 *            label (gắn nhãn bài: chủ đề, góc nội dung, sản phẩm, tóm tắt) · msg (phân tích cuộc trò chuyện Messenger đã ẩn tên / SĐT).
 * Lời dặn (instruction) của digest / subj / ask nằm ở mmh-backend ▸ tools/social/ai/*.md (sửa ở đó, không cần deploy máy chủ);
 * label / msg dùng lời dặn có sẵn của máy chủ (spLabSys_ / SPMS_SYS, vì danh sách mã sản phẩm / chủ đề nằm ở đây) và gửi kèm việc.
 *
 * Bật: có Script Property SP_BOT_KEY (Admin lấy trong app ▸ menu tài khoản ▸ "Khoá bot Claude", dán vào secret SP_BOT_KEY của kho mmh-backend)
 *      và SP_AI_MODE khác 'api'. SP_AI_MODE = 'api' ⇒ quay về cách cũ (gọi API, cần SP_AI_ON + SP_CLAUDE_KEY).
 * Quyền riêng tư: chỉ gửi bot những gì trước đây gửi API (bảng số, nội dung bài, tin nhắn ĐÃ ẨN tên / SĐT). Kho mmh-backend công khai ⇒
 *      bot KHÔNG in nội dung ra log, không lưu artifact; chỉ in mã việc + số ký tự.
 *
 * Action:
 *   spBotJobs {key, n}            — bot lấy tối đa n việc (mặc định 12), đánh dấu đang chạy
 *   spBotDone {key, results}      — (POST) bot trả kết quả [{id, out | err}] ⇒ ghi vào chỗ của từng loại việc
 *   spBotKey  {tk Admin, renew}   — Admin xem / đổi khoá bot (để dán vào secret GitHub)
 *   spAskGet  {tk, id}            — app hỏi lại câu hỏi đang chờ bot trả lời
 */
const SPBOT = { TAB: 'AI_JOBS', LIGHT: 11, STALE_H: 8, MAX_ROWS: 600, RUN_MIN: 40, TRIES: 3 };
// cột AI_JOBS (khai báo ở SP.TABS ▸ AI_JOBS): 0 Mã · 1 Loại · 2 Trạng thái · 3 Tạo lúc · 4 Bắt đầu lúc · 5 Xong lúc · 6 Số lần · 7 Người hỏi · 8 Khoá · 9 Meta · 10 Lỗi
//                                              11 Kết quả · 12 Lời dặn · 13 Lược đồ · 14 Đầu vào (cột lớn để cuối ⇒ đọc nhẹ 11 cột đầu)

function spBotKeyVal_() { return spS_(spProps_().getProperty('SP_BOT_KEY')); }
function spBotOn_() { return !!spBotKeyVal_() && spS_(spProps_().getProperty('SP_AI_MODE')) !== 'api'; }
function spBotOk_(k) {
  const s = spBotKeyVal_(); k = spS_(k);
  if (s.length < 24 || k.length !== s.length) return false;
  let d = 0; for (let i = 0; i < s.length; i++) d |= s.charCodeAt(i) ^ k.charCodeAt(i);
  return d === 0;
}
/** 'yyyy-MM-dd HH:mm[:ss]' (giờ VN) ⇒ ms; không đọc được ⇒ 0 */
function spBotTs_(s) { s = spS_(s); if (!/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(s)) return 0; const t = new Date(s.slice(0, 16).replace(' ', 'T') + ':00+07:00').getTime(); return isFinite(t) ? t : 0; }
function spBotStat_() { return spJson_(spProps_().getProperty('SP_BOT_STAT'), null) || { wait: 0, seen: '', done: '', n: 0 }; }
function spBotStatSet_(f) { try { const o = spBotStat_(); f(o); spProps_().setProperty('SP_BOT_STAT', JSON.stringify(o)); } catch (e) {} }

// ---------------------------------------------------------------- bảng việc
function spJobSh_() { return spSheet_(SPBOT.TAB); }
/** Đọc nhẹ (11 cột đầu) ⇒ [{row, id, kind, st, at, start, done, tries, who, key, meta, err}] */
function spJobLight_() {
  const sh = spJobSh_(), n = sh.getLastRow() - 1;
  if (n <= 0) return [];
  return sh.getRange(2, 1, n, SPBOT.LIGHT).getValues().map(function (r, i) {
    return { row: i + 2, id: spS_(r[0]), kind: spS_(r[1]), st: spS_(r[2]), at: spDT_(r[3]), start: spDT_(r[4]), done: spDT_(r[5]), tries: Number(r[6]) || 0,
      who: spS_(r[7]), key: spS_(r[8]), meta: spS_(r[9]), err: spS_(r[10]) };
  }).filter(function (j) { return j.id; });
}
function spJobAdd_(kind, key, meta, sys, schema, input, who) {
  const id = 'J' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  spJobSh_().appendRow([id, kind, 'new', spNow_(), '', '', 0, spS_(who).slice(0, 60), key || '', JSON.stringify(meta || {}).slice(0, 45000), '', '',
    spS_(sys).slice(0, 45000), JSON.stringify(schema || {}).slice(0, 45000), spS_(input).slice(0, 48000)]);
  spBotStatSet_(function (o) { o.wait = (o.wait || 0) + 1; });
  return id;
}
function spJobSet_(row, st, start, done, tries, err, out) {
  const sh = spJobSh_();
  sh.getRange(row, 3, 1, 1).setValue(st);
  if (start !== undefined) sh.getRange(row, 5, 1, 1).setValue(start);
  if (done !== undefined) sh.getRange(row, 6, 1, 1).setValue(done);
  if (tries !== undefined) sh.getRange(row, 7, 1, 1).setValue(tries);
  if (err !== undefined) sh.getRange(row, 11, 1, 1).setValue(spS_(err).slice(0, 500));
  if (out !== undefined) sh.getRange(row, 12, 1, 1).setValue(spS_(out).slice(0, 48000));
}
function spJobOut_(row) { return spJson_(spS_(spJobSh_().getRange(row, 12, 1, 1).getValue()), null); }
/** Việc mới nhất theo khoá (digest / ask). */
function spJobByKey_(L, key) { let j = null; L.forEach(function (x) { if (x.key === key && (!j || x.at >= j.at)) j = x; }); return j; }
function spJobLive_(j) { return j && (j.st === 'new' || j.st === 'run'); }
/** Mã bài / cuộc trò chuyện đang nằm trong việc chưa xong (không gửi lại). */
function spBotPending_(kind) {
  const o = {};
  try { spJobLight_().forEach(function (j) { if (j.kind !== kind || !spJobLive_(j)) return; ((spJson_(j.meta, {}) || {}).part || []).forEach(function (x) { o[x.id] = 1; }); }); } catch (e) {}
  return o;
}
/** Dọn: giữ ≤ MAX_ROWS dòng; xoá dòng cũ nhất đã xong / lỗi (dòng nằm theo thứ tự thêm). */
function spJobPrune_(L) {
  if (L.length <= SPBOT.MAX_ROWS) return;
  let k = 0; const lim = L.length - Math.round(SPBOT.MAX_ROWS * 0.8);
  while (k < lim && k < L.length && !spJobLive_(L[k])) k++;
  if (k > 0) try { spJobSh_().deleteRows(2, k); } catch (e) {}
}

// ---------------------------------------------------------------- bot
function spBotJobs_(p) {
  if (!spBotOk_(p.key)) return { ok: false, code: 'AUTH', error: 'Sai khoá bot.' };
  const L = spJobLight_(), now = Date.now(), n = Math.max(1, Math.min(30, Number(p.n) || 12));
  if (spTrue_(p.peek)) {   // workflow hỏi trước: có việc không (không có ⇒ khỏi cài Claude Code, không tốn lượt dùng)
    const w = L.filter(function (j) { return j.st === 'new' || (j.st === 'run' && j.tries < SPBOT.TRIES && now - spBotTs_(j.start) > SPBOT.RUN_MIN * 60000); }).length;
    spBotStatSet_(function (o) { o.seen = spNow_(); o.wait = L.filter(spJobLive_).length; });
    return { ok: true, wait: w };
  }
  spJobPrune_(L);
  const L2 = L.length > SPBOT.MAX_ROWS ? spJobLight_() : L;
  const pick = L2.filter(function (j) {
    if (j.st === 'new') return true;
    if (j.st !== 'run') return false;
    const t = spBotTs_(j.start);
    return j.tries < SPBOT.TRIES && (!t || now - t > SPBOT.RUN_MIN * 60000);       // bot trước bị ngắt giữa chừng ⇒ chạy lại
  }).sort(function (a, b) { return a.kind === 'ask' && b.kind !== 'ask' ? -1 : b.kind === 'ask' && a.kind !== 'ask' ? 1 : a.at < b.at ? -1 : 1; })   // câu hỏi của người dùng trước
    .slice(0, n);
  const sh = spJobSh_(), out = [];
  pick.forEach(function (j) {
    const r = sh.getRange(j.row, 1, 1, 15).getValues()[0];
    spJobSet_(j.row, 'run', spNow_(), undefined, j.tries + 1);
    out.push({ id: j.id, kind: j.kind, sys: spS_(r[12]), schema: spJson_(spS_(r[13]), {}), input: spS_(r[14]) });
  });
  const wait = L2.filter(spJobLive_).length;
  spBotStatSet_(function (o) { o.seen = spNow_(); o.wait = wait; });
  return { ok: true, jobs: out, wait: wait };
}

function spBotDone_(p) {
  if (!spBotOk_(p.key)) return { ok: false, code: 'AUTH', error: 'Sai khoá bot.' };
  const res = Array.isArray(p.results) ? p.results : spJson_(spS_(p.results), []) || [];
  const L = spJobLight_(), by = {}; L.forEach(function (j) { by[j.id] = j; });
  let changed = false, ok = 0, bad = 0;
  res.forEach(function (x) {
    const j = by[spS_(x && x.id)]; if (!j) return;
    if (x.retry) {   // bot hết lượt dùng của gói / dừng giữa chừng ⇒ trả việc về hàng chờ, không tính lần thử
      spJobSet_(j.row, 'new', '', undefined, Math.max(0, j.tries - 1), 'Chờ lượt sau: ' + spRedact_(spS_(x.err)).slice(0, 200));
      return;
    }
    if (x.err || !x.out) {
      bad++;
      spJobSet_(j.row, j.tries >= SPBOT.TRIES ? 'err' : 'new', undefined, spNow_(), undefined, spRedact_(spS_(x.err) || 'Không có kết quả'));
      return;
    }
    let o = x.out; if (typeof o === 'string') o = spJson_(o, null);
    try {
      const r = spBotApply_(j, o || {});
      if (r && r.changed) changed = true;
      spJobSet_(j.row, 'done', undefined, spNow_(), undefined, '', JSON.stringify(r && r.store !== undefined ? r.store : o));
      ok++;
    } catch (e) { bad++; spJobSet_(j.row, j.tries >= SPBOT.TRIES ? 'err' : 'new', undefined, spNow_(), undefined, spRedact_(spMsg_(e))); }
  });
  if (changed) spAfterChange_('bot');
  spBotStatSet_(function (o) { o.done = spNow_(); o.n = (o.n || 0) + ok; o.wait = Math.max(0, (o.wait || 0) - ok); });
  if (ok || bad) spLog_('bot', ok + ' việc xong' + (bad ? ', ' + bad + ' lỗi' : ''), '');
  return { ok: true, done: ok, bad: bad };
}

/** Ghi kết quả của 1 việc vào đúng chỗ ⇒ { changed, store }. */
function spBotApply_(j, o) {
  const m = spJson_(j.meta, {}) || {};
  if (j.kind === 'digest' || j.kind === 'subj') {
    if (!o.headline) throw new Error('Thiếu headline');
    const out = spDgOut_(o, { from: m.from, to: m.to, page: m.page, subj: m.subj || '', by: j.who, snap: m.snap });
    out.via = 'bot';
    try { CacheService.getScriptCache().put(j.key, JSON.stringify(out), SPDG.TTL); } catch (e) {}
    try { spUpsert_('DIGESTS', [[spHash_(j.key + out.at), 'Bản tin phân tích', (m.subj ? m.subj + ' · ' : '') + spS_(m.label) + ' · ' + m.from + ' đến ' + m.to + ' · ' + (m.page === 'all' ? 'cả 2 trang' : (SP.PAGES[m.page] || m.page)) + ' · bot', JSON.stringify(out).slice(0, 45000), '', out.at]]); } catch (e) {}
    return { store: out };
  }
  if (j.kind === 'ask') {
    const out = { ok: true, q: m.q, at: spNow_(), answer: spClean_(o.answer, 900), points: (o.points || []).slice(0, 5).map(function (x) { return spClean_(x, 400); }),
      next: (o.next || []).slice(0, 3).map(function (x) { return spClean_(x, 160); }), via: 'bot' };
    if (!out.answer) throw new Error('Thiếu câu trả lời');
    try { CacheService.getScriptCache().put(j.key, JSON.stringify(out), SPAQ.TTL); } catch (e) {}
    try { spUpsert_('DIGESTS', [[spHash_(j.key + out.at), 'Hỏi đáp', spS_(j.who) + ' · ' + spS_(m.label) + ' · ' + m.from + ' đến ' + m.to + ' · bot', JSON.stringify({ q: m.q, a: out.answer, p: out.points }).slice(0, 45000), '', out.at]]); } catch (e) {}
    return { store: out };
  }
  if (j.kind === 'label') {
    const by = {}; (o.items || []).forEach(function (y) { by[spS_(y.id)] = y; });
    const rows = []; (m.part || []).forEach(function (x) { const y = by[x.id]; if (y) rows.push(spLabRow_(x, y, 0, 0)); });
    const up = spUpsert_('AI_LABELS', rows, { keep: true });
    return { changed: up.chg > 0, store: { n: rows.length } };
  }
  if (j.kind === 'msg') {
    const by = {}; (o.items || []).forEach(function (y) { by[spS_(y.id)] = y; });
    const rows = []; (m.part || []).forEach(function (x) { const y = by[x.id]; if (y) rows.push(spMsgAiRow_(x.id, x.h, y)); });
    const up = spUpsert_('MSGS', rows, { keep: true, only: true });
    return { changed: up.chg > 0, store: { n: rows.length } };
  }
  throw new Error('Loại việc lạ: ' + j.kind);
}

// ---------------------------------------------------------------- app: bản tin, hỏi đáp
var SPBOT_QMSG = 'Claude đang viết (bot chạy bằng gói đăng ký Claude, không tốn phí API). Thường xong trong 15 đến 30 phút trong giờ làm việc; app tự hiện khi có.';
/** a = { key, from, to, page, label, subj, force, content, snap } ⇒ bản tin đã có / QUEUED. */
function spBotDigest_(me, a) {
  const L = spJobLight_(), j = spJobByKey_(L, a.key);
  const meta = { from: a.from, to: a.to, page: a.page, label: a.label, subj: a.subj, snap: a.snap };
  const add = function () { return spJobAdd_(a.subj ? 'subj' : 'digest', a.key, meta, '', spDgSchema_(), a.content, me && (me.pic || me.local) || ''); };
  const live = L.filter(function (x) { return x.key === a.key && spJobLive_(x); })[0];
  if (j && j.st === 'done') {
    const o = spJobOut_(j.row);
    if (o && o.headline) {
      const age = Date.now() - (spBotTs_(j.done) || 0);
      if (!live && (a.force || age > SPBOT.STALE_H * 3600000)) { add(); o.note = a.force ? 'Đã gửi yêu cầu viết lại. Bản mới có trong khoảng 15 đến 30 phút.' : ''; o.refreshing = true; }
      else if (live) o.refreshing = true;
      try { CacheService.getScriptCache().put(a.key, JSON.stringify(o), a.force ? 120 : 1800); } catch (e) {}
      return o;
    }
  }
  const id = live ? live.id : add();
  return { ok: false, code: 'QUEUED', id: id, error: SPBOT_QMSG };
}
/** a = { key, q, from, to, page, label, content } */
function spBotAsk_(me, a) {
  const L = spJobLight_(), j = spJobByKey_(L, a.key);
  if (j && j.st === 'done') { const o = spJobOut_(j.row); if (o && o.answer) return o; }
  if (j && spJobLive_(j)) return { ok: false, code: 'QUEUED', id: j.id, error: SPBOT_QMSG };
  const id = spJobAdd_('ask', a.key, { q: a.q, from: a.from, to: a.to, page: a.page, label: a.label }, '', spAskSchema_(), a.content, me && (me.pic || me.local) || '');
  return { ok: false, code: 'QUEUED', id: id, error: SPBOT_QMSG };
}
function spAskGet_(me, p) {
  const id = spS_(p.id); if (!/^J[0-9a-z]{6,16}$/.test(id)) return { ok: false, error: 'Mã câu hỏi không hợp lệ' };
  const j = spJobLight_().filter(function (x) { return x.id === id; })[0];
  if (!j) return { ok: false, code: 'GONE', error: 'Không còn câu hỏi này, hỏi lại giúp.' };
  if (j.st === 'done') { const o = spJobOut_(j.row); if (o && o.answer) return o; }
  if (j.st === 'err') return { ok: false, code: 'ERR', error: 'Claude chưa trả lời được câu này, hỏi lại giúp.' };
  return { ok: false, code: 'QUEUED', id: id, error: SPBOT_QMSG };
}

// ---------------------------------------------------------------- Admin: khoá bot
function spBotKey_(me, p) {
  if (!me || !me.admin) return { ok: false, code: 'ADMIN', error: 'Chỉ Admin xem được khoá bot.' };
  const P = spProps_();
  let k = spBotKeyVal_();
  if (!k || spTrue_(p.renew)) {
    k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    P.setProperty('SP_BOT_KEY', k);
    spLog_('spBotKey', 'Tạo khoá bot mới', me.pic || me.local || '');
  }
  return { ok: true, key: k, bot: spBotState_() };
}
function spBotState_() {
  const s = spBotStat_();
  return { on: spBotOn_(), seen: s.seen || '', done: s.done || '', wait: s.wait || 0, n: s.n || 0, model: 'Sonnet (gói đăng ký, qua GitHub)' };
}
