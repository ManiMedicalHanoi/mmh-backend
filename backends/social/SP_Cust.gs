/**
 * MMH SOCIAL PULSE — KHÁCH HÀNG & LỊCH SỬ CHĂM SÓC · v1.0 · 06/12/2026
 * Người dùng yêu cầu: "khách nhắn tin có được lưu lại thông tin để chăm sóc cho lần tới không; tra cứu lịch sử chăm sóc,
 *   hồ sơ khách hàng, các đợt tương tác; làm rõ thế nào là khách quan tâm nhiều / ít về một sản phẩm".
 *
 * Nơi lưu (Google Sheet "MMH Social Pulse", chủ mmh.product, không chia sẻ ra ngoài):
 *   - tab MSGS: mỗi cuộc trò chuyện 1 dòng — tên khách, nội dung (đã ẩn SĐT / email), phân tích Claude. Máy chủ giữ cả tin đã trôi khỏi Meta.
 *   - tab CARE (mới): mỗi lần nhân viên chăm sóc 1 dòng, GHI NỐI TIẾP (không sửa dòng cũ; xoá = đánh dấu "Đã xoá").
 * Khách = "Mã khách" (băm mã Facebook, cột L của MSGS) ⇒ 1 khách nhắn nhiều trang / nhiều lần vẫn là 1 hồ sơ.
 * Đợt tương tác = các ngày khách nhắn tin, cách nhau ≤ SPC.GAP_DAYS ngày tính chung 1 đợt.
 * Mức quan tâm (Cao / Trung bình / Thấp) tính trên app từ các tín hiệu dưới đây — luật ghi ở CLAUDE.md của app (`interest()`), hiển thị kèm từng lý do.
 *
 * Quyền: danh sách khách (không tên, không nội dung) cho mọi nhân sự đăng nhập; tên, nội dung, lịch sử chăm sóc, ghi chăm sóc:
 *   Admin · Giám đốc · HOD · nhóm Marketing (spMsgCan_).
 *
 * Action: spCust {tk} · spCustGet {tk, cu} · spCareAdd {tk, cu, conv, kind, text, st, next, contact, rid} (POST) · spCareDel {tk, id}
 */
const SPC = {
  GAP_DAYS: 2,
  STATUS: ['Mới', 'Đang tư vấn', 'Đã gửi báo giá', 'Hẹn gặp / dùng thử', 'Đã mua', 'Đã chuyển Sales / NPP', 'Không có nhu cầu'],
  KIND: ['Nhắn tin', 'Gọi điện', 'Gửi báo giá', 'Gặp trực tiếp', 'Chuyển Sales / NPP', 'Ghi chú'],
  TEXT_MAX: 2000
};

function spCareGen_() { return spS_(spProps_().getProperty('SP_CARE_GEN')) || '0'; }
function spCareBump_() { spProps_().setProperty('SP_CARE_GEN', String((Number(spCareGen_()) || 0) + 1)); }

/** Đợt tương tác từ danh sách tin [k|p, 'yyyy-MM-dd HH:mm', nội dung] (đã sắp cũ ⇒ mới). */
function spRounds_(ms) {
  const out = [];
  let cur = null;
  ms.forEach(function (m) {
    const d = spS_(m[1]).slice(0, 10);
    if (!d) return;
    if (!cur || (m[0] === 'k' && spDayDiff_(cur.b, d) > SPC.GAP_DAYS)) {
      if (m[0] !== 'k' && !cur) return;                 // tin trả lời tự động trước khi khách nhắn ⇒ bỏ
      cur = { a: d, b: d, nk: 0, np: 0 }; out.push(cur);
    }
    if (m[0] === 'k') { if (d > cur.b) cur.b = d; cur.nk++; } else cur.np++;
  });
  return out;
}
function spDayDiff_(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5); }

/** Đọc CARE ⇒ { mã khách: [dòng còn hiệu lực, cũ ⇒ mới] } */
function spCareMap_() {
  const by = {};
  spRead_('CARE').forEach(function (r) {
    const cu = spS_(r[1]);
    if (!spS_(r[0]) || !cu || spS_(r[11]) === 'x') return;
    (by[cu] || (by[cu] = [])).push({ id: spS_(r[0]), conv: spS_(r[2]), pg: spS_(r[3]), at: spDT_(r[4]), by: spS_(r[5]), kind: spS_(r[6]),
      text: spS_(r[7]), st: spS_(r[8]), next: spDay_(r[9]), contact: spS_(r[10]) });
  });
  Object.keys(by).forEach(function (k) { by[k].sort(function (a, b) { return a.at < b.at ? -1 : 1; }); });
  return by;
}

/** spCust {tk} — mọi khách đã nhắn tin (mọi thời gian), gộp theo Mã khách, kèm tín hiệu để tính mức quan tâm + tình trạng chăm sóc. */
function spCust_(me, p) {
  const can = spMsgCan_(me);
  const key = 'spcu2_' + (can ? 1 : 0) + '_' + spS_(spProps_().getProperty('SP_BOOT_GEN')).slice(-7) + '_' + spCareGen_().slice(-7);
  if (!spTrue_(p && p.fresh)) { try { const hit = spBigGet_(key); if (hit) return JSON.parse(hit); } catch (e) {} }
  const care = can ? spCareMap_() : {};
  const by = {}, order = [];
  spRead_('MSGS').forEach(function (r) {
    const id = spS_(r[0]); if (!id) return;
    const cu = spS_(r[11]) || ('c_' + id);
    const ms = spJson_(spS_(r[12]), []) || [];
    let x = by[cu];
    if (!x) { x = by[cu] = { cu: cu, pg: [], ids: [], a: '', b: '', nk: 0, np: 0, ph: false, mails: false, un: false, rd: [], ai: null, src: null, nm: '' }; order.push(cu); }
    const a = spDT_(r[3]), b = spDT_(r[4]);
    if (x.pg.indexOf(spS_(r[1])) < 0) x.pg.push(spS_(r[1]));
    x.ids.push(id);
    if (!x.a || a < x.a) x.a = a;
    const latest = !x.b || b > x.b;
    if (latest) x.b = b;
    x.nk += Number(r[6]) || 0; x.np += Number(r[7]) || 0;
    ms.forEach(function (m) { if (m[0] === 'k') { if (/\[SĐT\]/.test(m[2])) x.ph = true; if (/\[email\]/.test(m[2])) x.mails = true; } });
    x.rd = x.rd.concat(spRounds_(ms));
    if (latest) x.un = spS_(r[10]) === 'x';
    if (can && spS_(r[23]) && (latest || !x.nm)) x.nm = spS_(r[23]);
    const ms0 = spS_(r[24]), sa = spS_(r[25]);
    const src = { k: /^ad/.test(ms0) ? 'ad' : ms0 || (sa === 'ad' ? 'ad2' : sa), c: spS_(r[26]) };
    if (!x.src || a <= x.a) x.src = src;                 // nguồn = cuộc trò chuyện đầu tiên
    if (!spS_(r[15])) {                                  // v1.4: chưa có phân tích Claude ⇒ phân loại theo quy tắc (gộp nhiều cuộc trò chuyện)
      const rl = spMsgRule_(ms, spS_(r[1])), o0 = x.rl;
      if (!o0) x.rl = rl;
      else { o0.p = o0.p.concat(rl.p.filter(function (v) { return o0.p.indexOf(v) < 0; })); o0.asp = o0.asp.concat(rl.asp.filter(function (v) { return o0.asp.indexOf(v) < 0; }));
        if (rl.need === 'cao' || (rl.need === 'vua' && o0.need === 'thap')) o0.need = rl.need; if (b >= x.b && rl.t !== 'khac') o0.t = rl.t; }
    }
    if (spS_(r[15])) {
      const ai = { t: spS_(r[15]), p: spS_(r[16]) ? spS_(r[16]).split(',') : [], need: spS_(r[17]), s: spS_(r[18]), call: spS_(r[19]) === 'x',
        asp: spS_(r[27]) ? spS_(r[27]).split(',') : [], dt: spS_(r[28]), kw: spS_(r[29]) ? spS_(r[29]).split(' | ') : [], kh: spS_(r[30]), at: b };
      if (!x.ai) x.ai = ai;
      else {                                             // gộp nhiều cuộc trò chuyện: sản phẩm / khía cạnh / từ khoá cộng lại, phần chữ lấy cuộc mới nhất
        const u = function (a1, a2) { a2.forEach(function (v) { if (a1.indexOf(v) < 0) a1.push(v); }); return a1; };
        const old = x.ai, nw = ai.at > old.at ? ai : old;
        x.ai = { t: nw.t, p: u(old.p.slice(), ai.p), need: [old.need, ai.need].indexOf('cao') >= 0 ? 'cao' : [old.need, ai.need].indexOf('vua') >= 0 ? 'vua' : nw.need,
          s: nw.s, call: old.call || ai.call, asp: u(old.asp.slice(), ai.asp), dt: nw.dt, kw: u(old.kw.slice(), ai.kw).slice(0, 8), kh: nw.kh !== 'khac' ? nw.kh : old.kh, at: nw.at };
      }
    }
  });
  const list = order.map(function (cu) {
    const x = by[cu];
    x.rd.sort(function (a, b) { return a.a < b.a ? -1 : 1; });
    const rd = [];                                        // gộp đợt của nhiều cuộc trò chuyện
    x.rd.forEach(function (o) { const l = rd[rd.length - 1]; if (l && spDayDiff_(l.b, o.a) <= SPC.GAP_DAYS) { if (o.b > l.b) l.b = o.b; l.nk += o.nk; l.np += o.np; } else rd.push({ a: o.a, b: o.b, nk: o.nk, np: o.np }); });
    const o = { cu: cu, pg: x.pg, ids: x.ids, a: x.a, b: x.b, nk: x.nk, np: x.np, ph: x.ph, ml: x.mails, un: x.un, rn: rd.length,
      rd: rd.map(function (z) { return [z.a, z.b, z.nk]; }), src: x.src, ai: x.ai ? { t: x.ai.t, p: x.ai.p, need: x.ai.need, s: x.ai.s, call: x.ai.call, asp: x.ai.asp, dt: x.ai.dt, kw: x.ai.kw, kh: x.ai.kh }
        : x.rl ? { t: x.rl.t, p: x.rl.p, need: x.rl.need, s: '', call: x.rl.need === 'cao', asp: x.rl.asp, dt: '', kw: [], kh: 'khac', rule: 1 } : null };
    if (can) {
      o.nm = x.nm;
      const c = care[cu] || [];
      o.cn = c.length;
      if (c.length) {
        const l = c[c.length - 1], st = c.filter(function (z) { return z.st; }).pop(), nx = c.filter(function (z) { return z.next; }).pop();
        o.cl = { at: l.at, by: l.by, kind: l.kind, text: l.text.slice(0, 160) };
        o.st = st ? st.st : '';
        o.next = nx ? nx.next : '';
        o.ct = c.filter(function (z) { return z.contact; }).length > 0;
      }
    }
    return o;
  });
  list.sort(function (a, b) { return a.b < b.b ? 1 : -1; });
  const out = { ok: true, v: 1, can: can, list: list, status: SPC.STATUS, kinds: SPC.KIND, gap: SPC.GAP_DAYS, at: spNow_() };
  try { spBigPut_(key, JSON.stringify(out), 3600); } catch (e) {}
  return out;
}

/** spCustGet {tk, cu} — hồ sơ 1 khách: mọi cuộc trò chuyện (đã ẩn SĐT / email), đợt tương tác, lịch sử chăm sóc. Chỉ người có quyền. */
function spCustGet_(me, p) {
  if (!spMsgCan_(me)) return { ok: false, code: 'PERM', error: 'Chỉ Admin, Giám đốc, HOD và nhóm Marketing xem được hồ sơ khách hàng.' };
  const cu = spS_(p.cu);
  if (!/^[\w.-]{3,80}$/.test(cu)) return { ok: false, error: 'Mã khách không hợp lệ' };
  const convs = [];
  let nm = '';
  spRead_('MSGS').forEach(function (r) {
    const id = spS_(r[0]); if (!id) return;
    if ((spS_(r[11]) || ('c_' + id)) !== cu) return;
    const ms = (spJson_(spS_(r[12]), []) || []).map(function (m) { return [m[0], m[1], m[2]]; });
    if (spS_(r[23])) nm = spS_(r[23]);
    convs.push({ id: id, pg: spS_(r[1]), a: spDT_(r[3]), b: spDT_(r[4]), tx: ms, rd: spRounds_(ms).map(function (z) { return [z.a, z.b, z.nk]; }),
      ai: spS_(r[15]) ? { t: spS_(r[15]), p: spS_(r[16]) ? spS_(r[16]).split(',') : [], need: spS_(r[17]), s: spS_(r[18]), call: spS_(r[19]) === 'x',
        asp: spS_(r[27]) ? spS_(r[27]).split(',') : [], dt: spS_(r[28]), kw: spS_(r[29]) ? spS_(r[29]).split(' | ') : [], kh: spS_(r[30]) } : null });
  });
  if (!convs.length) return { ok: false, error: 'Không có khách này' };
  convs.sort(function (a, b) { return a.a < b.a ? -1 : 1; });
  return { ok: true, cu: cu, nm: nm, convs: convs, care: spCareMap_()[cu] || [], status: SPC.STATUS, kinds: SPC.KIND };
}

/** spCareAdd (POST) — ghi 1 lần chăm sóc. Chống gửi trùng theo rid. */
function spCareAdd_(me, p) {
  if (!spMsgCan_(me)) return { ok: false, code: 'PERM', error: 'Chỉ Admin, Giám đốc, HOD và nhóm Marketing ghi được lịch sử chăm sóc.' };
  const cu = spS_(p.cu), kind = spS_(p.kind), st = spS_(p.st), next = spS_(p.next), rid = spS_(p.rid).slice(0, 60);
  const text = spS_(p.text).replace(/[–—]/g, ',').slice(0, SPC.TEXT_MAX), contact = spS_(p.contact).slice(0, 200);
  if (!/^[\w.-]{3,80}$/.test(cu)) return { ok: false, error: 'Mã khách không hợp lệ' };
  if (SPC.KIND.indexOf(kind) < 0) return { ok: false, error: 'Hình thức chăm sóc không hợp lệ' };
  if (st && SPC.STATUS.indexOf(st) < 0) return { ok: false, error: 'Tình trạng không hợp lệ' };
  if (next && !/^\d{4}-\d\d-\d\d$/.test(next)) return { ok: false, error: 'Ngày hẹn không hợp lệ' };
  if (!text && !st && !next && !contact) return { ok: false, error: 'Nhập nội dung chăm sóc' };
  let conv = spS_(p.conv), pg = '';
  let found = false;
  spRead_('MSGS').forEach(function (r) { const id = spS_(r[0]); if (id && (spS_(r[11]) || ('c_' + id)) === cu) { found = true; if (!conv || conv === id) { conv = id; pg = spS_(r[1]); } } });
  if (!found) return { ok: false, error: 'Không có khách này' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận, thử lại sau ít giây.' };
  try {
    if (rid) { const dup = spRead_('CARE').filter(function (r) { return spS_(r[12]) === rid; })[0]; if (dup) return { ok: true, dup: true, id: spS_(dup[0]) }; }
    const id = 'C' + Utilities.formatDate(new Date(), SP.TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 900 + 100);
    const at = spNow_().slice(0, 16);
    spUpsert_('CARE', [[id, cu, conv, pg, "'" + at, me.pic || me.local, kind, text, st, next ? "'" + next : '', contact, '', rid, spNow_()]]);
    spCareBump_();
    return { ok: true, item: { id: id, conv: conv, pg: pg, at: at, by: me.pic || me.local, kind: kind, text: text, st: st, next: next, contact: contact } };
  } finally { lock.releaseLock(); }
}

/** spCareDel {tk, id} — người ghi hoặc Admin đánh dấu xoá (dòng vẫn giữ trong Sheet). */
function spCareDel_(me, p) {
  if (!spMsgCan_(me)) return { ok: false, code: 'PERM', error: 'Không có quyền.' };
  const id = spS_(p.id);
  const r = spRead_('CARE').filter(function (x) { return spS_(x[0]) === id; })[0];
  if (!r) return { ok: true, gone: true };
  if (!me.admin && spS_(r[5]) !== (me.pic || me.local)) return { ok: false, code: 'PERM', error: 'Chỉ người ghi hoặc Admin xoá được.' };
  spUpsert_('CARE', [[id].concat(spU_(10), ['x'], spU_(1), [spNow_()])], { keep: true, only: true });
  spCareBump_();
  return { ok: true };
}
