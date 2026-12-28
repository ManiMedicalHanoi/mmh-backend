/* ════════════════════════════════════════════════════════════════════
   MMH_WatchAbsent.gs v1.0 (23/12/2026, người dùng: "gói mở thầu mà nhà phân phối không tham dự, nếu không bấm theo dõi thì không có email")
   GÓI ĐÃ MỞ THẦU, CÓ SẢN PHẨM NHÓM MMH, MÀ NHÀ PHÂN PHỐI CỦA MMH KHÔNG CÓ TÊN ⇒ email ngay cho Sales phụ trách (không cần bấm Theo dõi).
   Nguồn (chỉ đọc): tin mời thầu 90 ngày (wtrData_) · danh mục hàng hóa đầy đủ đọc từ hồ sơ (MMH_WatchItems.gs) + dòng Claude đã xác nhận (wteHitsBy_)
   · bảng nhà thầu của biên bản mở thầu (wtmtBidders_) · Thông tin thầu MANI ② · file thầu NPP (GitHub gửi `pend`).
   botAbsent {key, op}:
     op=list {days = 10, pend: [số TBMT NPP đang dự]} ⇒ {pkgs: [{no, b, name, inv, prov, price, close, lines: [{grp, code, spec, item, lot, q, u}], lots: {mã phần: {nm, n, all: [[tên, giá, trúng]]}},
        npp: [NPP ở Thông tin thầu ②], pics: {surg: [PIC], dent: [PIC]}, mails: {PIC: email}, cc: [email CC], src: {page, hsmt, mo}}], wait: gói chưa có biên bản}   — bỏ gói đã xét
     op=mark {rows: [[số TBMT, chuyên khoa, PIC, kết quả xét, chủ đầu tư, tỉnh, đóng thầu]]} ⇒ ghi sheet ẩn THEO DÕI · GÓI NPP KHÔNG DỰ (mỗi gói × chuyên khoa 1 lần)
     op=on | off = bật / tắt gửi thật (Script Property WTAB_ON) · op=reset {no} ⇒ xoá dấu đã xét của 1 gói (gửi lại) · op=stat ⇒ số đếm
   Phần nào có hàng MMH, NPP có dự phần đó không: máy GitHub xét (tools/notify/tender_absent.py) rồi gửi từ mmh.notify. Máy chủ KHÔNG gửi email.
   ════════════════════════════════════════════════════════════════════ */
const WTAB = { VER: '1.1', CC: ['Tuyen'], SH: 'THEO DÕI · GÓI NPP KHÔNG DỰ', HEAD: ['Khoá', 'Số TBMT', 'Chuyên khoa', 'PIC', 'Kết quả xét', 'Lúc', 'Chủ đầu tư', 'Tỉnh', 'Đóng thầu'], MAX: 120 };

/** mặt hàng nhóm SP MMH trong danh mục hàng hóa đầy đủ: {số gói: [{grp, code, item, lot, q, u, url}]} */
function wtabItems_() {
  const A = wtiAll_(200), G = wtqGroups_(), out = {};
  Object.keys(A).forEach(function (b) {
    A[b].forEach(function (d) {
      (d.r || []).forEach(function (x) {   // [tên, hãng, ĐVT, SL, đơn giá, thành tiền, mã nhóm, phần]
        const code = wtS_(x[6]); if (!code || !G[code] || !wtqFocus_(code)) return;
        if (wtqStrict_(code, x[0], { buyer: '' })) return;
        const L = out[b] = out[b] || [], it = wtS_(x[0]); if (L.length >= 60 || L.some(function (y) { return y.item === it && y.lot === wtS_(x[7]); })) return;
        L.push({ grp: G[code].name, code: code, item: it, lot: wtS_(x[7]), q: +x[3] || 0, u: wtS_(x[2]), pu: +x[4] || 0, pt: +x[5] || 0, k: d.k, url: wtS_(d.u) });
      });
    });
  });
  return out;
}
function wtabSpec_(code) { return /^NK-/.test(code) ? 'dent' : 'surg'; }

function wtabAction_(p) {
  const op = wtS_(p.op) || 'list';
  if (op === 'mails') { const m = nppmMails_([wtS_(p.pic)])[0] || ''; return { ok: true, mails: m ? nppmBoth_([mmhAddr_(m)]) : [] }; }
  const P = PropertiesService.getScriptProperties();
  if (op === 'on' || op === 'off') { P.setProperty('WTAB_ON', op === 'on' ? '1' : '0'); return { ok: true, on: op === 'on' }; }   // công tắc gửi thật
  const ss = wtBook_(), sh = wtSheet_(ss, WTAB.SH, WTAB.HEAD);
  try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {}
  if (op === 'mark') {
    const R = typeof p.rows === 'string' ? wtJson_(p.rows, []) : (p.rows || []), now = wtNow_();
    const add = R.map(function (r) { const b = wtBare_(r[0]); return b ? [b + '|' + wtS_(r[1]), b, wtS_(r[1]), wtS_(r[2]), wtS_(r[3]).slice(0, 200), "'" + now, wtS_(r[4]).slice(0, 200), wtS_(r[5]), wtS_(r[6]) ? "'" + wtS_(r[6]) : ''] : null; }).filter(Boolean);
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, WTAB.HEAD.length).setValues(add);
    return { ok: true, n: add.length };
  }
  const old = wtRows_(sh, WTAB.HEAD.length);
  if (op === 'reset') { const b = wtBare_(p.no); let n = 0; for (let i = old.length - 1; i >= 0; i--) if (wtS_(old[i][1]) === b) { sh.deleteRow(i + 2); n++; } return { ok: true, n: n }; }
  if (op === 'stat') { const c = {}; old.forEach(function (r) { const k = wtS_(r[4]).split(' · ')[0]; c[k] = (c[k] || 0) + 1; }); return { ok: true, n: old.length, by: c }; }
  if (op !== 'list') return { ok: false, error: 'op = list | mark | reset | stat' };

  const T0 = Date.now(), seen = {}; old.forEach(function (r) { seen[wtS_(r[0])] = 1; });
  const PEND = {}; (typeof p.pend === 'string' ? wtJson_(p.pend, []) : (p.pend || [])).forEach(function (n) { const b = wtBare_(n); if (b) PEND[b] = 1; });
  const IA = wtabItems_(); let DOC = {}; try { DOC = wteHitsBy_(); } catch (e) {}
  const G = wtqGroups_(), days = Math.max(1, Math.min(60, +p.days || 10)), now = Date.now(), today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), pick = {}, only = wtBare_(p.no);
  wtrData_().tbmt.forEach(function (r) {
    const b = wtBare_(r.no); if (!/^(IB|DC)/.test(b) || (only && b !== only)) return;
    const t = wtauMs_(r.open), day = wtDateOf_(r.open);   // không ghi giờ ⇒ 23:59; gói trong ngày vẫn xét, có bảng nhà thầu mới báo
    if (!t || day > today || t < now - days * 864e5) return;
    const lines = (IA[b] || []).slice();
    (DOC[b] || []).forEach(function (d) { (d.hits || []).forEach(function (h) {
      const code = typeof h.high === 'string' ? h.high : ''; if (!G[code] || !wtqFocus_(code)) return;
      const it = wtS_(h.item || h.snip).slice(0, 100); if (lines.length >= 30 || lines.some(function (y) { return y.code === code; })) return;
      const q = wtqyOf_(h); lines.push({ grp: G[code].name, code: code, item: it, lot: wtS_(h.h).slice(0, 80), q: q.qty || 0, u: q.unit || '', url: wtS_(d.url) }); }); });
    lines.forEach(function (l) { l.spec = wtabSpec_(l.code); });
    const L = lines.filter(function (l) { return !seen[b + '|' + l.spec]; });
    if (!L.length) return;
    if (!pick[b] || pick[b].t < t) pick[b] = { no: wtS_(r.no), b: b, name: wtS_(r.name).slice(0, 300), inv: wtS_(r.inv), invKey: wtS_(r.invKey), prov: wtS_(r.prov), price: +r.price || 0, close: day, t: t, lines: L, pend: PEND[b] ? 1 : 0 };
  });
  const bs = Object.keys(pick), B = wtmtBidders_(bs, 1), out = []; let wait = 0;
  const NB = {}; try { const base = wtmtBase_(), ci = {}; WTMT.COLS.N.forEach(function (c, i) { ci[c] = i; }); base.N.forEach(function (r) { (NB[r[ci.b]] = NB[r[ci.b]] || []).push(wtS_(r[ci.npp])); }); } catch (e) {}
  const HH = wtHits_(ss), src = wteSrcMap_(HH), mails = {}; let PM = null, noProv = 0; try { PM = wtrPlaceMap_(HH); } catch (e) { Logger.log('wtrPlaceMap_: ' + e.message); }
  bs.forEach(function (b) {
    const x = pick[b], bd = B[b]; if (!bd || !bd.lots || !Object.keys(bd.lots).length) { wait++; return; }   // chưa có biên bản ⇒ chờ lượt sau
    if (out.length >= WTAB.MAX) return;
    x.lots = {}; Object.keys(bd.lots).forEach(function (k) { const l = bd.lots[k]; x.lots[k] = { nm: l.nm, n: l.n, all: l.all || [] }; });
    x.npp = (NB[b] || []).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    const pr = wtrProvX_({ no: x.no, prov: x.prov, inv: x.inv, name: x.name, invKey: x.invKey }, PM); x.prov = pr[0] || x.prov; delete x.invKey;
    x.pics = {};   // PIC theo địa bàn; không tra được tỉnh ⇒ gửi mọi Sales của chuyên khoa (ghi rõ), KHÔNG đoán
    ['surg', 'dent'].forEach(function (s) {
      const G0 = x.lines.filter(function (l) { return l.spec === s; }); if (!G0.length) return;
      const allGhim = G0.every(function (l) { return /NG-MANIPLER/.test(l.code); });
      const pic = pr[0] ? wtbkPic_(s === 'dent' ? 'Nha khoa' : 'Nhãn khoa', pr[0], x.inv + '\n' + x.name, allGhim ? 'NG-MANIPLER' : '') : '';
      x.pics[s] = pic ? wtrToOf_(pic, pr[0], x.inv, x.name) : WTR.PEOPLE.filter(function (p) { return p.line === s; }).map(function (p) { return p.pic; });
      if (!pic) { x.noProv = 1; noProv++; }
      x.pics[s].forEach(function (q) { if (!(q in mails)) { let m = ''; try { m = nppmMails_([q])[0] || ''; if (m) m = mmhAddr_(m); } catch (e) {} mails[q] = m; } });
    });
    const s = src[b] || {}, mo = (s.files || []).filter(function (f) { return /tham dự|mở thầu/i.test(JSON.stringify(f)); })[0];
    x.src = { page: s.page || '', hsmt: s.hsmt || '', mo: mo ? wtS_(mo.u) : '' }; delete x.t; out.push(x);
  });
  let cc = []; try { cc = nppmMails_(WTAB.CC).map(function (m) { return mmhAddr_(m); }); } catch (e) { Logger.log('cc: ' + e.message); }   // 23/12/2026 (người dùng): CC chị Tuyên
  return { ok: true, v: WTAB.VER, cc: cc, on: P.getProperty('WTAB_ON') === '1', days: days, pkgs: out, wait: wait, noProv: noProv, mails: mails, ms: Date.now() - T0 };
}
