/**************************************************************************************************
 * MMH · BÁO CÁO GÓI THẦU NPP CỦA MANI ĐANG THAM DỰ (28/11/2026, người dùng yêu cầu) — MMH_WatchNpp.gs v1.3
 *
 * ⭐ v1.3 (28/11/2026, người dùng yêu cầu): email thầu CHỈ gửi từ hộp thư mmh.notify@gmail.com (GitHub SMTP: op=prep ⇒ gửi ⇒ op=mark).
 *   op=send (gửi bằng tài khoản chạy máy chủ mmh.product) bị TẮT — chỉ mở lại khi Script Property NPPM_PRODUCT = 1.
 * ⭐ v1.4 (28/11/2026, người dùng yêu cầu): gói NPP đang Pending được ƯU TIÊN tải hồ sơ trước mọi gói khác —
 *   botNpp {key, op:'queue', no, want:'tbmt,hsmt,mo'|'kq,nt,hh', hold:giờ, pri:-1…-9, force} ⇒ dòng GÓI TÌM THẤY của gói: info.pri = -1 (bot lấy trước, wtBotNext_), info.npp = 1,
 *   vào hàng đợi với đúng loại tài liệu còn thiếu; mỗi gói + bộ tài liệu chỉ đặt lại sau `hold` giờ (mặc định 6) ⇒ trả {queued, why}.
 * ⭐ v1.5 (28/11/2026): gói NPP còn có info.agPri ⇒ máy có VNeGP Agent tải file HSMT "cần Agent" của gói NPP trước (wtaList_).
 * ⭐ v1.6 (28/11/2026, người dùng): chưa có HSMT ⇒ thư mở thầu vẫn gửi, chỉ hiện mã NPP chào (mark noKy=1); HSMT về ⇒ stage 'ky' trả lời cùng luồng: mã MANI đáp ứng theo HSMT.
 *   mmh.product nhận ở cả @mani.inc + @manimedicalhanoi.com (nppmBoth_); người khác chỉ @mani.inc.
 *
 * Gói có số TBMT trong file thầu của NPP (Hùng Vĩ · iCare, backend tender-hungvi / tender-icare ▸ winMap) còn "Pending"
 * ⇒ khi hệ thống đã tải biên bản mở thầu + HSMT ⇒ workflow "Gói thầu NPP — báo cáo mở thầu / kết quả" (tools/npp/npp_report.py)
 * phân tích, cắt ảnh bằng chứng, dựng email + PDF ⇒ gọi botNpp op=send ⇒ email gửi từ tài khoản chạy máy chủ:
 *   To = PIC địa bàn (Viet Ha · Thang · Khang theo MMH_Terr.gs, cùng luật Theo dõi thầu) · CC = Tuyen, Nguyen Ha, Giang.
 * Lần 2 (gói có kết quả) ⇒ op=send stage=kq trả lời TIẾP trong cùng luồng thư (GmailApp replyAll trên thư lần 1).
 *
 *   botNpp {key, op:'state'}                               ⇒ {state:{bare:{mo:{at,thread,subject,to}, kq:{at}}}, on}
 *   botNpp {key, op:'who', prov, text}                     ⇒ {to:[pic], cc:[pic], terr}  (không trả email)
 *   botNpp {key, op:'kq', no}                              ⇒ kết quả từng lô từ file tổng "Danh sách nhà thầu" + trường KQLCNT
 *   botNpp {key, op:'send', no, stage:'mo'|'kq', subject, body, html, inl:[{cid,name,mime,b64}], att:[{name,mime,b64}],
 *           prov, text, mode:'preview'|'live'}                ⇒ gửi; preview = chỉ gửi về tài khoản chạy máy chủ, tiêu đề [Xem trước], không ghi trạng thái
 *           testTo = tên PIC (vd. Giang) ⇒ CHỈ gửi người đó, tiêu đề [Thử], trạng thái riêng NPPMT_<số> (thử cả luồng trả lời), không cần NPPM_ON
 *   botNpp {key, op:'on'|'off'}                            ⇒ bật / tắt gửi thật (Script Property NPPM_ON = 1)
 *   botNpp {key, op:'wkstate', wk, test}                    ⇒ {sent, seen}: tuần đã gửi chưa + dấu kết quả các gói lần gửi thật trước (tools/npp/npp_weekly.py)
 *   botNpp {key, op:'send', stage:'wk', wk:'yyyy-mm-dd', …, seen} ⇒ email tổng hợp tuần: To Viet Ha + Khang · CC như trên; live ⇒ lưu `seen`
 *   botNpp {key, op:'prep', …như send, không có nội dung}  ⇒ {to, cc, me, reply:{msgId, subject}} — v1.2: thư gửi bằng mmh.notify (SMTP, GitHub) thay mmh.product
 *   botNpp {key, op:'mark', …, msgId, subject}             ⇒ ghi đã gửi (như send)
 * ⭐ v1.7 (30/11/2026, người dùng yêu cầu): gói Sales tự tích "Theo dõi gói này đến khi có kết quả" (MMH_WatchFollow.gs) dùng cùng bộ máy —
 *   op=follows ⇒ danh sách gói đang theo dõi; prep / mark có `fw` = phần trước @ của người tích ⇒ To CHỈ người đó (không CC), trạng thái riêng NPPF_<số>_<fw>
 *   (thử: NPPFT_…). op=state trả thêm fstate. op=est {rows:[[tên hàng, đơn vị, SL]]} ⇒ doanh số MMH ước tính USD theo giá bán TB MMH → NPP (MMH_WatchPrice.gs).
 * Trạng thái: Script Property NPPM_<số TBMT> (JSON), tuần: NPPM_W<thứ Bảy đầu tuần>, dấu kết quả: NPPMW_SEEN_<n>. Chỉ khoá bot (không cho tiện ích dùng phiên email).
 **************************************************************************************************/
const NPPM = { VER: '1.10', CC: ['Tuyen', 'Nguyen Ha', 'Giang'], MAX_B64: 24 * 1048576
  // v1.8 (03/12/2026, người dùng: "gói có cả dòng sp nha khoa thì vẫn phải gửi tới PIC sales nha khoa"): line = 'dent' ⇒ thư riêng phần nha khoa của gói,
  // To PIC nha khoa theo miền (Viet Bắc · Vinh Trung · Phuong Nam, miền theo WTD_REGION), trạng thái NPPD_<số> (thử: NPPDT_)
  // PIC: wtrDentPic_ (theo miền + ngoại lệ WTR.DENT_X, vd. Thanh Hóa = Viet)
};

function nppmAction_(p) {
  const op = wtS_(p.op) || 'state', P = PropertiesService.getScriptProperties();
  if (op === 'on') { P.setProperty('NPPM_ON', '1'); return { ok: true, on: true }; }
  if (op === 'off') { P.deleteProperty('NPPM_ON'); return { ok: true, on: false }; }
  if (op === 'state') {
    const all = P.getProperties(), st = {};
    const fst = {}, dst = {};
    Object.keys(all).forEach(function (k) {
      if (/^NPPM_IB/.test(k)) st[k.slice(5)] = wtJson_(all[k], {});
      if (/^NPPDT?_IB/.test(k)) { dst[k.replace(/^NPPDT?_/, (/^NPPDT_/.test(k) ? 'T:' : ''))] = wtJson_(all[k], {}); }
      const m = /^NPPF(T?)_(IB\d+)_(.+)$/.exec(k);
      if (m) { const o = fst[(m[1] ? 'T:' : '') + m[2]] = fst[(m[1] ? 'T:' : '') + m[2]] || {}; o[m[3]] = wtJson_(all[k], {}); }
    });
    return { ok: true, v: NPPM.VER, on: all.NPPM_ON === '1', state: st, fstate: fst, dstate: dst };
  }
  if (op === 'who') return Object.assign({ ok: true }, nppmWho_(p));
  if (op === 'quota') { let q = -1; try { q = MailApp.getRemainingDailyQuota(); } catch (e) {} return { ok: true, quota: q }; }
  if (op === 'kq') return nppmKq_(p);
  if (op === 'rel') return nppmRel_(p);     // 21/12/2026: phần (lô) có hàng nhóm SP MMH thật của gói — thư kết quả chỉ báo các phần này
  if (op === 'send') return nppmSend_(p);
  if (op === 'prep') return nppmPrep_(p);
  if (op === 'mark') return nppmMark_(p);
  if (op === 'queue') return nppmQueue_(p);
  if (op === 'follows') return wtffAll_();
  if (op === 'est') return nppmEst_(p);
  if (op === 'board') return nppmBoard_(p);   // 09/12/2026: PDF đánh giá gói thầu NPP (tools/npp/npp_board.py) — chỉ đọc
  if (op === 'wkstate') {
    const wk = wtS_(p.wk); if (!/^\d{4}-\d{2}-\d{2}$/.test(wk)) return { ok: false, error: 'thiếu wk' };
    const st = wtJson_(P.getProperty((wtS_(p.test) ? 'NPPMT_W' : 'NPPM_W') + wk), {}) || {};
    return { ok: true, wk: wk, sent: st.wk || null, seen: nppmSeenGet_(P) };
  }
  if (op === 'sheet') {   // đọc Google Sheet bot đã tải (Nhà thầu tham dự / Danh sách nhà thầu / hàng hóa) — chỉ file thuộc 1 gói trong GÓI TÌM THẤY
    const id = wtS_(p.id); if (!id) return { ok: false, error: 'thiếu id' };
    const own = wtHits_(wtBook_()).some(function (h) { return (h.files || []).some(function (f) { return f && f.id === id; }); });
    if (!own) return { ok: false, error: 'File không thuộc gói nào đã tải.' };
    try {
      const ss = SpreadsheetApp.openById(id);
      return { ok: true, id: id, name: ss.getName(), sheets: ss.getSheets().slice(0, 3).map(function (sh) { return { name: sh.getName(), values: sh.getDataRange().getDisplayValues().slice(0, 6000) }; }) };
    } catch (e) { return { ok: false, error: String(e.message || e) }; }
  }
  if (op === 'reset') { const b = wtBare_(p.no); if (!b) return { ok: false, error: 'thiếu no' }; P.deleteProperty((wtS_(p.line) === 'dent' ? (wtS_(p.testTo) ? 'NPPDT_' : 'NPPD_') : (wtS_(p.testTo) ? 'NPPMT_' : 'NPPM_')) + b); return { ok: true, reset: b }; }
  return { ok: false, error: 'op không hợp lệ' };
}

/** 21/12/2026 (người dùng: "báo cả thủy tinh thể", "chỉ khâu không phải nhãn khoa vẫn báo") — phần (lô) của gói có hàng nhóm SP MMH THẬT:
 *  đọc 2 tab "SP liên quan" của file tổng hàng hóa (đã phân loại chặt: dao / chỉ khâu nhãn khoa theo wtqStrict_, bỏ dòng "Không liên quan",
 *  bỏ nhóm ngoài trọng tâm wtqFocus_: trocar, dao ngoại khoa, kim khâu) ⇒ { bare: { lots:{MÃ PHẦN:{spec, grp:[mã nhóm], items:[…]}}, coded, n } }.
 *  rows = từng dòng hàng trúng [phần, tên phần, tên hàng, ký mã hiệu, nhãn hiệu, hãng, ĐVT, SL, đơn giá, thành tiền, nhà thầu trúng, chuyên khoa, mã nhóm, MANI?, NPP đã đăng ký] (22/12/2026).
 *  Gói chưa có trong file hàng hóa ⇒ không có khoá (GitHub dùng tên phần để đoán). */
function nppmRel_(p) {
  const want = {}; wtS_(p.nos || p.no).split(/[,;\s]+/).forEach(function (x) { const b = wtmBare_(x); if (b) want[b] = 1; });
  if (!Object.keys(want).length) return { ok: false, error: 'thiếu nos' };
  const hh = wtmBook_('hh'), QH = WTQ.HEAD, qi = function (n) { return QH.indexOf(n); };
  const Q = { no: qi('Số TBMT'), lot: qi('Mã phần/lô'), lotN: qi('Tên phần/lô'), item: qi('Danh mục hàng hóa'), code: qi('Ký mã hiệu'), rule: qi('Cùng nhóm SP MMH (khớp quy tắc)'),
    mani: qi('Hãng MANI?'), eval: qi('Đánh giá (bạn điền)'), inv: qi('Chủ đầu tư'), pkg: qi('Tên gói thầu'), kw: qi('Nhóm sản phẩm MMH (theo từ khoá)'),
    win: qi('Nhà thầu trúng thầu'), brand: qi('Nhãn hiệu'), maker: qi('Hãng sản xuất'), unit: qi('Đơn vị tính'), qty: qi('Khối lượng'), price: qi('Đơn giá trúng thầu'), amt: qi('Thành tiền'), key: qi('Khoá dòng') };
  const out = {}, seen = {};
  // 22/12/2026: phụ kiện đi kèm (cọ / tăm / que bôi keo, đai trám, súng bơm…) không phải keo dán / composite MANI (cùng bộ lọc tools/kqtt/build3.mjs ▸ CLEAN.not)
  const ACC = /(^|\s)(cọ|tăm|que|chổi|bông)\s.*(bond|keo|dán|composite)|dụng cụ bôi|cọ trám|đai nhựa|que hàn|súng bơm/iu;   // xét chữ CÓ DẤU: "cọ" ≠ "có"
  ['dent', 'surg'].forEach(function (t) {
    const sh = hh.book.getSheetByName(WTQ.TABS[t]); if (!sh || sh.getLastRow() < 2 || Q.no < 0) return;
    const last = sh.getLastRow(), K = sh.getRange(2, Q.no + 1, last - 1, 1).getValues(), idx = [];
    K.forEach(function (r, i) { if (want[wtmBare_(r[0])]) idx.push(i); });
    const blocks = []; let s0 = -1, e0 = -1;
    idx.forEach(function (i) { if (s0 >= 0 && i - e0 <= 40) e0 = i; else { if (s0 >= 0) blocks.push([s0, e0]); s0 = i; e0 = i; } });
    if (s0 >= 0) blocks.push([s0, e0]);
    blocks.forEach(function (bk) {
      sh.getRange(2 + bk[0], 1, bk[1] - bk[0] + 1, QH.length).getValues().forEach(function (r) {
        const b = wtmBare_(r[Q.no]); if (!want[b]) return;
        const o = out[b] = out[b] || { lots: {}, coded: 0, n: 0 };
        o.n++; if (wtS_(r[Q.lot])) o.coded = 1;
        if (wtS_(r[Q.eval]) === 'Không liên quan') return;
        const name = wtS_(r[Q.item]), rule = wtS_(r[Q.rule]), mk = [r[Q.brand], r[Q.maker]].map(wtS_).filter(String).join(' ');
        // 22/12/2026: hồ sơ ghi hãng ⇒ xét theo hãng (tên hàng "tương đương MANI" của hãng khác không tính); không ghi hãng ⇒ xét tên hàng + ký mã hiệu
        const mani = /(?<![\p{L}\p{N}])(mani|gdf)(?![\p{L}\p{N}])|gesellschaft f.r dentale/iu.test(mk || (name + ' ' + wtS_(r[Q.code])));
        if (/^NK-(KEO|COMPOSITE)/.test(rule) && ACC.test(name.normalize('NFC'))) return;
        if (!rule && !mani) return;
        const kw = Q.kw >= 0 ? wtS_(r[Q.kw]) : '', codes = (rule.match(/(MK|NG|NK)-[A-Z-]+/g) || []), kwc = rule ? [] : (kw.match(/(MK|NG|NK)-[A-Z-]+/g) || []).slice(0, 1);
        if (codes.length && !codes.some(wtqFocus_)) return;                                   // trocar, dao ngoại khoa, kim khâu ⇒ không báo
        const spec = wtbkSpec_(rule) || wtbkSpec_(kwc[0]) || (t === 'dent' ? 'Nha khoa' : (/nhãn|mắt/i.test(wtS_(r[Q.inv]) + ' ' + wtS_(r[Q.pkg])) ? 'Nhãn khoa' : 'Ngoại khoa'));
        const lk = wtS_(r[Q.lot]).toUpperCase() || '*';
        const L = o.lots[lk] = o.lots[lk] || { spec: spec, grp: [], items: [], name: wtS_(r[Q.lotN]).slice(0, 160) };
        codes.forEach(function (c) { if (L.grp.indexOf(c) < 0) L.grp.push(c); });
        if (L.items.length < 4) L.items.push(wtS_(r[Q.item]).slice(0, 90));
        // 22/12/2026 (người dùng: thư kết quả phải ghi rõ mặt hàng trúng, mã, số lượng): từng dòng hàng trúng
        const rk = wtS_(r[Q.key]) || [b, lk, name, r[Q.code], r[Q.qty], r[Q.price]].join('|'); if (seen[rk]) return; seen[rk] = 1;
        const q = wtpNum_(r[Q.qty]), pr = wtpNum_(r[Q.price]), wn = wtS_(r[Q.win]);
        (o.rows = o.rows || []).push([lk === '*' ? '' : lk, wtS_(r[Q.lotN]).slice(0, 120), name.slice(0, 200), wtS_(r[Q.code]).slice(0, 80), wtS_(r[Q.brand]).slice(0, 60), wtS_(r[Q.maker]).slice(0, 80),
          wtS_(r[Q.unit]).slice(0, 20), q, pr, wtpNum_(r[Q.amt]) || Math.round(q * pr), wn.slice(0, 160), spec, codes[0] || '', mani ? 1 : 0, wtrNpp_(wn)]);
      });
    });
  });
  return { ok: true, rel: out };
}

/** dấu kết quả các gói (chuỗi "mã:dấu,…") — chia mảnh ≤ 8.000 ký tự / Script Property */
function nppmSeenGet_(P) {
  let s = '', i = 0, x;
  while ((x = P.getProperty('NPPMW_SEEN_' + i)) !== null && i < 40) { s += x; i++; }
  return i ? s : null;
}
function nppmSeenSet_(P, s) {
  let i = 0;
  for (; i * 8000 < s.length; i++) P.setProperty('NPPMW_SEEN_' + i, s.slice(i * 8000, (i + 1) * 8000));
  if (!s.length) { P.setProperty('NPPMW_SEEN_0', ''); i = 1; }
  for (let j = i; P.getProperty('NPPMW_SEEN_' + j) !== null && j < 40; j++) P.deleteProperty('NPPMW_SEEN_' + j);
}

/** người nhận theo địa bàn (tỉnh bệnh viện) — chỉ trả TÊN, email tra lúc gửi */
function nppmWho_(p) {
  if (wtS_(p.line) === 'dent') {
    let pv = wtdProvince_(wtS_(p.prov)); if (!pv[1]) pv = wtdProvince_(wtS_(p.text));
    return { terr: pv[1], to: [wtrDentPic_(pv[0], pv[1]) || 'Vinh'], cc: NPPM.CC.slice() };
  }
  if (wtS_(p.stage) === 'wk') return { terr: 'NS', to: [MMH_TERR.VH, MMH_TERR.T, MMH_TERR.K],
    cc: NPPM.CC.slice() };
  // địa bàn theo MMH_Terr.gs; không rõ tỉnh ⇒ theo nhà phân phối (force có "khang" = iCare), miền Bắc thì gửi cả Viet Ha + Thang
  const o = { prov: wtS_(p.prov), name: wtS_(p.text) }, to = terrTo_(o), k = /khang/i.test(wtS_(p.force));
  return { terr: terrWho_(o).zone || (k ? 'S' : 'N'), to: to.length ? to : k ? [MMH_TERR.K] : [MMH_TERR.VH, MMH_TERR.T], cc: NPPM.CC.slice() };
}
function nppmMails_(pics) {
  const out = [];
  (pics || []).forEach(function (x) { const m = wtrMailOf_(x); if (m && out.indexOf(m) < 0) out.push(m); });
  return out;
}

/** kết quả lựa chọn nhà thầu của gói: từng lô [[nhà thầu, giá dự thầu, lý do, trúng?]] + trường KQLCNT (ngày phê duyệt, giá trúng, nhà thầu trúng) */
function nppmKq_(p) {
  const b = wtBare_(String(p.no || '').toUpperCase()); if (!b) return { ok: false, error: 'thiếu no' };
  const one = {}; one[b] = 1;
  let L = {}; try { L = wtrLose_(one)[b] || {}; } catch (e) {}
  const ss = wtBook_(), H = wtHits_(ss).filter(function (h) { return wtBare_(h.no) === b; });
  const I = Object.assign.apply(null, [{}].concat(H.map(function (h) { return h.info || {}; })));
  let kqRow = null; try { kqRow = wtLoad_(ss).kqdt.filter(function (r) { return wtBare_(r.no) === b; })[0] || null; } catch (e) {}
  const files = [].concat.apply([], H.map(function (h) { return (h.files || []).filter(Boolean).map(function (f) { return { id: f.id || '', kind: f.kind || '', name: f.name || '', sec: f.sec || '', url: f.url || '', gsheet: !!f.gsheet }; }); }));
  return { ok: true, no: b, lots: L, kqFields: I.kqFields || {}, winner: I.winner || (kqRow || {}).winner || '', win: I.win || (kqRow || {}).win || '',
    kqDate: (kqRow || {}).date || '', hasKq: !!(Object.keys(L).length || Object.keys(I.kqFields || {}).length || kqRow), files: files };
}

/** gửi email báo cáo (lần 1 = thư mới · lần 2 = trả lời trong luồng thư lần 1) */
function nppmSend_(p) {
  if (PropertiesService.getScriptProperties().getProperty('NPPM_PRODUCT') !== '1')
    return { ok: false, code: 'NOTIFY_ONLY', error: 'Email thầu chỉ gửi bằng hộp thư mmh.notify (op=prep / op=mark), không gửi bằng tài khoản máy chủ.' };
  const wk = wtS_(p.stage) === 'wk' ? wtS_(p.wk) : '';
  if (wtS_(p.stage) === 'wk' && !/^\d{4}-\d{2}-\d{2}$/.test(wk)) return { ok: false, error: 'thiếu wk' };
  const b = wk ? 'W' + wk : wtBare_(String(p.no || '').toUpperCase()), stage = wk ? 'wk' : wtS_(p.stage) === 'kq' ? 'kq' : 'mo';
  if (!b) return { ok: false, error: 'thiếu no' };
  const testTo = wtS_(p.testTo);
  const P = PropertiesService.getScriptProperties(), key = (testTo ? 'NPPMT_' : 'NPPM_') + b, st = wtJson_(P.getProperty(key), {}) || {};
  const preview = !testTo && wtS_(p.mode) !== 'live';
  if (!preview && !testTo && P.getProperty('NPPM_ON') !== '1') return { ok: false, code: 'OFF', error: 'Chưa bật gửi thật (botNpp op=on).' };
  if (!preview && st[stage] && !wtTrue_(p.force)) return { ok: true, skip: 'đã gửi lúc ' + st[stage].at };
  if (stage === 'mo' && st.mo && wtTrue_(p.force)) delete st.kq;
  if (!preview && stage === 'kq' && !(st.mo && st.mo.at)) return { ok: false, error: 'Chưa gửi thư mở thầu.' };
  const dec = function (a) { const x = typeof a === 'string' ? wtJson_(a, []) : (a || []); return Array.isArray(x) ? x : []; };
  const inl = {}, att = [];
  let size = 0;
  dec(p.inl).forEach(function (x) { if (!x || !x.b64 || !x.cid) return; size += x.b64.length; inl[x.cid] = Utilities.newBlob(Utilities.base64Decode(x.b64), x.mime || 'image/jpeg', x.name || (x.cid + '.jpg')); });
  dec(p.att).forEach(function (x) { if (!x || !x.b64) return; size += x.b64.length; att.push(Utilities.newBlob(Utilities.base64Decode(x.b64), x.mime || 'application/pdf', x.name || 'bao-cao.pdf')); });
  if (size > NPPM.MAX_B64) return { ok: false, error: 'Ảnh + file đính kèm quá lớn.' };
  const who = nppmWho_(p), me = Session.getEffectiveUser().getEmail();
  let to = preview ? [me] : testTo ? nppmMails_([testTo]) : nppmMails_(who.to), cc = preview || testTo ? [] : nppmMails_(who.cc).filter(function (m) { return to.indexOf(m) < 0; });
  if (!to.length) return { ok: false, error: 'Không tra được email người nhận ' + who.to.join(', ') };
  to = mmhAddr_(to); cc = mmhAddr_(cc);
  const subject = (preview ? '[Xem trước] ' : testTo ? '[Thử] ' : '') + wtS_(p.subject);
  const opt = { htmlBody: wtS_(p.html), inlineImages: inl, attachments: att, name: CFG.EMAIL_FROM_NAME };
  if (cc.length) opt.cc = cc.join(',');
  const body = wtS_(p.body) || 'Vui lòng xem email ở chế độ HTML.';
  let thread = '', replied = false;
  if (stage === 'kq' && st.mo && st.mo.thread && !preview) {
    try {
      const th = GmailApp.getThreadById(st.mo.thread);
      const ms = th ? th.getMessages() : [];
      if (ms.length) {
        const last = ms[ms.length - 1];
        const ro = { htmlBody: opt.htmlBody, inlineImages: inl, attachments: att, name: opt.name };
        if (cc.length) ro.cc = cc.join(',');
        last.replyAll(body, ro); replied = true; thread = st.mo.thread;
      }
    } catch (e) { Logger.log('nppm reply: ' + e.message); }
  }
  if (!replied) {
    const subj = stage === 'kq' && st.mo && st.mo.subject && !preview ? 'RE: ' + st.mo.subject : subject;
    let q0 = -1; try { q0 = MailApp.getRemainingDailyQuota(); } catch (_q) {}
    try { mmhGmail_(Object.assign({ to: to.join(','), subject: subj, body: body }, opt)); }   // GmailApp (để tìm lại luồng thư) qua lớp chung: đổi miền @mani.inc, TEST, hạn mức
    catch (e) { return { ok: false, error: String(e.message || e), quota: q0, htmlKB: Math.round(opt.htmlBody.length / 1024), fileKB: Math.round(size * 0.75 / 1024), images: Object.keys(inl).length }; }
    if (stage === 'mo' || !thread) {
      Utilities.sleep(1500);
      try {
        const q = 'in:sent subject:"' + subj.replace(/"/g, '') + '" newer_than:1d';
        const th = GmailApp.search(q, 0, 1)[0]; if (th) thread = th.getId();
      } catch (e) { Logger.log('nppm thread: ' + e.message); }
    }
  }
  const rec = { at: wtNow_(), thread: thread, subject: (testTo ? '[Thử] ' : '') + wtS_(p.subject), to: testTo || who.to.join(', '), cc: testTo ? '' : who.cc.join(', '), replied: replied };
  if (!preview) { st[stage] = rec; P.setProperty(key, JSON.stringify(st)); }
  if (wk && !preview && !testTo && typeof p.seen === 'string') nppmSeenSet_(P, p.seen);
  return { ok: true, no: b, stage: stage, preview: preview, test: !!testTo, to: preview ? 'tài khoản chạy máy chủ' : testTo || who.to.join(', '), cc: preview || testTo ? '' : who.cc.join(', '), wouldTo: who.to.join(', '), wouldCc: who.cc.join(', '), thread: thread, replied: replied };
}

/* ⭐ v1.2 (28/11/2026, người dùng yêu cầu: gửi từ mmh.notify cho đỡ quá tải mmh.product) — GitHub gửi qua SMTP mmh.notify;
   máy chủ chỉ kiểm điều kiện + tra email người nhận (đã đổi miền @mani.inc) + ghi trạng thái. Lỗi SMTP ⇒ GitHub gửi lại qua op=send (mmh.product). */
function nppmCtx_(p) {
  const wk = wtS_(p.stage) === 'wk' ? wtS_(p.wk) : '';
  if (wtS_(p.stage) === 'wk' && !/^\d{4}-\d{2}-\d{2}$/.test(wk)) return { err: 'thiếu wk' };
  const b = wk ? 'W' + wk : wtBare_(String(p.no || '').toUpperCase()), stage = wk ? 'wk' : wtS_(p.stage) === 'kq' ? 'kq' : wtS_(p.stage) === 'ky' ? 'ky' : 'mo';   // ky = thư bổ sung phân tích HSMT (v1.6)
  if (!b) return { err: 'thiếu no' };
  const testTo = wtS_(p.testTo), P = PropertiesService.getScriptProperties(), fw = wtS_(p.fw).toLowerCase();
  const key = fw ? (testTo ? 'NPPFT_' : 'NPPF_') + b + '_' + fw : wtS_(p.line) === 'dent' ? (testTo ? 'NPPDT_' : 'NPPD_') + b : (testTo ? 'NPPMT_' : 'NPPM_') + b;
  return { b: b, stage: stage, testTo: testTo, fw: fw, P: P, key: key, st: wtJson_(P.getProperty(key), {}) || {}, preview: !testTo && wtS_(p.mode) !== 'live' };
}
function nppmPrep_(p) {
  const c = nppmCtx_(p); if (c.err) return { ok: false, error: c.err };
  if (!c.preview && !c.testTo && c.P.getProperty('NPPM_ON') !== '1') return { ok: false, code: 'OFF', error: 'Chưa bật gửi thật (botNpp op=on).' };
  if (!c.preview && c.st[c.stage] && !wtTrue_(p.force)) return { ok: true, skip: 'đã gửi lúc ' + c.st[c.stage].at };
  // 21/12/2026: thư kết quả phần nha khoa của gói đại lý nha khoa dự (Thông tin thầu MANI ②) — không có thư mở thầu trước (solo = thư mới, không trả lời luồng)
  const solo = c.stage === 'kq' && wtS_(p.line) === 'dent' && wtTrue_(p.solo);
  if (!c.preview && (c.stage === 'kq' || c.stage === 'ky') && !(c.st.mo && c.st.mo.at) && !solo) return { ok: false, error: 'Chưa gửi thư mở thầu.' };
  let who = nppmWho_(p), fwMail = '';
  if (c.fw) {   // v1.7: gói Sales tự theo dõi ⇒ chỉ người tích
    const F = wtffWho_(c.b, c.fw);
    if (!F && !c.preview && !c.testTo) return { ok: true, skip: 'người này đã bỏ theo dõi gói' };
    who = { terr: '', to: [F ? F.pic || c.fw : c.fw], cc: [] }; fwMail = F ? F.mail : '';
  }
  let me = ''; try { me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  let to = c.preview ? [me] : c.testTo ? nppmMails_([c.testTo]) : fwMail ? [fwMail] : nppmMails_(who.to);
  let cc = c.preview || c.testTo ? [] : nppmMails_(who.cc).filter(function (m) { return to.indexOf(m) < 0; });
  to = nppmBoth_(mmhAddr_(to.filter(Boolean))); cc = nppmBoth_(mmhAddr_(cc));
  if (!to.length) return { ok: false, error: 'Không tra được email người nhận ' + who.to.join(', ') };
  const mo = c.st.mo || {}, old = c.stage === 'kq' && !c.preview && wtTrue_(p.force) ? c.st.kq || {} : {};   // 22/12/2026: gửi lại thư kết quả ⇒ trả lời đúng thư đã gửi, cùng tiêu đề luồng
  if (old.msgId) return { ok: true, stage: 'kq', preview: false, test: !!c.testTo, to: to, cc: cc, toNames: c.testTo ? [c.testTo] : who.to, ccNames: c.testTo ? [] : who.cc,
    reply: { msgId: old.msgId, subject: (old.replied && mo.subject) || old.subject || wtS_(p.subject) } };
  return { ok: true, stage: c.stage, preview: c.preview, test: !!c.testTo, to: to, cc: cc, toNames: c.testTo ? [c.testTo] : who.to, ccNames: c.testTo || c.preview ? [] : who.cc,
    reply: (c.stage === 'kq' || c.stage === 'ky') && !c.preview ? { msgId: mo.msgId || '', subject: mo.subject || '' } : null };
}
function nppmMark_(p) {
  const c = nppmCtx_(p); if (c.err) return { ok: false, error: c.err };
  if (c.preview) return { ok: true, preview: true };
  let who = nppmWho_(p);
  if (c.fw) { const F = wtffWho_(c.b, c.fw); who = { to: [F ? F.pic || c.fw : c.fw], cc: [] }; }
  if (c.stage === 'mo' && c.st.mo && wtTrue_(p.force)) { delete c.st.kq; delete c.st.ky; }
  if (c.stage === 'kq' && wtS_(p.none) && !wtS_(p.msgId)) {   // 21/12/2026: kết quả không có phần hàng MMH ⇒ ghi nhận đã xét, KHÔNG gửi thư
    c.st.kq = { at: wtNow_(), none: true, subject: wtS_(p.subject) }; c.P.setProperty(c.key, JSON.stringify(c.st)); return { ok: true, stage: 'kq', rec: c.st.kq };
  }
  c.st[c.stage] = { at: wtNow_(), msgId: wtS_(p.msgId), subject: (c.testTo ? '[Thử] ' : '') + wtS_(p.subject), to: c.testTo || who.to.join(', '), cc: c.testTo ? '' : who.cc.join(', '), via: 'notify', replied: !!wtS_(p.replied), re: c.stage === 'kq' && wtTrue_(p.force) && !!(c.st.kq && c.st.kq.msgId) || undefined, noKy: !!wtS_(p.noKy), none: !!wtS_(p.none),
    lots: c.stage === 'mo' ? ((typeof p.lots === 'string' ? wtJson_(p.lots, []) : p.lots) || []).slice(0, 40) : undefined };
  c.P.setProperty(c.key, JSON.stringify(c.st));
  if (c.stage === 'wk' && !c.testTo && typeof p.seen === 'string') nppmSeenSet_(c.P, p.seen);
  return { ok: true, stage: c.stage, rec: c.st[c.stage] };
}

/* 09/12/2026 (người dùng: "tải tự động KQTT không cần Agent thì sao") — rà 13 giờ bot GitHub: 352 lượt nhưng chỉ 107 gói khác nhau, 245 lượt (70%) là
   CÙNG các gói NPP / theo dõi bị đưa lại đầu hàng mỗi ~1 giờ để tải HSMT (file "cần Agent" — bot GitHub không bao giờ tải được) hoặc biên bản mở thầu
   (chưa tới giờ đóng thầu) ⇒ 0 file, gói kết quả (2 file Excel) phải chờ. Khoá chống lặp cũ ở CacheService theo từng bộ `want` (tbmt,hsmt,mo ≠ hsmt ≠ kq,nt,hh) và hay bị xoá sớm.
   Nay (wtqTrim_): ① bỏ khỏi yêu cầu cho bot GitHub phần chỉ máy Agent tải được (hsmt, qd) — chỉ nâng ưu tiên agPri cho tiện ích;
   ② bỏ 'mo' khi chưa qua giờ đóng thầu; ③ giãn cách BỀN theo cột "Lần thử cuối" của MỌI dòng cùng số gói: đã thử trong `hold` giờ ⇒ không xếp lại. */
const WTQ_AG_ONLY = ['hsmt', 'qd'];
function wtqClose_(I) {
  I = I || {};
  const s = wtS_(I.close || (I.fields || {})['Thời điểm đóng thầu'] || (I.fields || {})['Thời điểm mở thầu']);
  const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/) || s.match(/(\d{4})-(\d{2})-(\d{2})(?:\D+(\d{1,2}):(\d{2}))?/);
  if (!m) return 0;
  const iso = m[1].length === 4 ? m[1] + '-' + m[2] + '-' + m[3] : m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  const t = Date.parse(iso + 'T' + ('0' + (m[4] || '23')).slice(-2) + ':' + (m[5] || '59') + ':00+07:00');
  return isFinite(t) ? t : 0;
}
function wtqTrim_(H, want, hold, force) {
  const now = Date.now(), I = (H.filter(function (x) { return x.type === 'tbmt'; })[0] || H[0] || {}).info || {};
  const cl = wtqClose_(I);
  let w = want.filter(function (x) { return WTQ_AG_ONLY.indexOf(x) < 0; });
  if (cl && now < cl + 2 * 3600e3) w = w.filter(function (x) { return x !== 'mo'; });   // biên bản mở thầu chỉ có sau giờ đóng thầu
  const agOnly = want.length > 0 && !w.length;
  if (!force && w.length) {
    const recent = H.some(function (h) {
      if (h.status === WT.ST.WORK || h.status === WT.ST.WAIT) return false;    // wtReq_ tự xử lý
      const t = Date.parse(String(wtTs_(h.last) || '').replace(' ', 'T') + '+07:00');
      return isFinite(t) && now - t < hold * 3600e3;
    });
    if (recent) return { want: [], why: 'đã thử trong ' + hold + ' giờ qua', agOnly: agOnly };
  }
  return { want: w, why: !w.length ? (agOnly ? 'chỉ còn file cần Agent — để tiện ích tải' : 'chưa tới giờ đóng thầu') : '', agOnly: agOnly };
}

/* ⭐ v1.4 — gói NPP Pending: đưa lên ĐẦU hàng đợi tải (info.pri = -1), chỉ loại tài liệu còn thiếu */
function nppmQueue_(p) {
  const b = wtBare_(String(p.no || '').toUpperCase()); if (!/^IB\d{8,12}$/.test(b)) return { ok: false, error: 'thiếu no (IB…)' };
  const want = wtWant_(p.want), hold = Math.min(48, Math.max(1, Number(p.hold) || 6));
  const pri = Math.max(-9, Math.min(-1, Math.round(Number(p.pri)) || -1));   // -1 mặc định; số nhỏ hơn = tải trước nữa (gói chọn tay)
  const c = CacheService.getScriptCache(), ck = 'nppmQ:' + b + ':' + want.join(',');
  if (c.get(ck) && !wtTrue_(p.force)) return { ok: true, no: b, queued: false, why: 'đã đặt tải lúc ' + c.get(ck) };
  const lock = LockService.getScriptLock(); if (!lock.tryLock(Math.max(1000, Math.min(30000, +p.waitMs || 30000)))) return { ok: false, error: 'busy' };
  let why = '';
  try {
    const ss = wtBook_(), sh = wtSheet_(ss, WT.SH_H, WT.HH);
    const H = wtHits_(ss).filter(function (h) { return wtBare_(h.no) === b; });
    const h = H.filter(function (x) { return x.type === 'tbmt'; })[0] || H[0];
    const me = { mail: '', pic: wtS_(p.by) || 'Gói thầu NPP' };
    if (!h) {
      sh.appendRow(['n:' + b, 'tbmt', b, '(đang tra)', '', b, wtInfoWant_({ quick: 1, by: me.pic, pri: pri, agPri: pri, npp: 1 }, want), '', wtNow_(), '', WT.ST.WAIT, '[]', 0, '', '', '', 'gói thầu NPP']);
      why = 'thêm mới';
    } else {
      const p0 = Math.min(pri, typeof (h.info || {}).pri === 'number' ? h.info.pri : 0);
      h.info = Object.assign({}, h.info || {}, { pri: p0, agPri: Math.min(p0, (h.info || {}).agPri == null ? 99 : +h.info.agPri), npp: 1 });   // agPri: máy có VNeGP Agent (tiện ích) tải file HSMT "cần Agent" của gói NPP trước
      const T = wtqTrim_(H, want, hold, wtTrue_(p.force));
      if (!T.want.length) {   // 09/12/2026: không đưa bot GitHub đi tải lại vô ích — chỉ nâng ưu tiên cho máy Agent
        if (T.agOnly && h.status !== WT.ST.WORK) sh.getRange(h.row, 7).setValue(JSON.stringify(h.info));
        c.put(ck, Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM'), hold * 3600);
        return { ok: true, no: b, queued: false, why: T.why };
      }
      const r = wtReq_(sh, h, me, T.want, true, true);
      why = r.skip === 'work' ? 'đang tải' : r.skip === 'wait' ? 'đã trong hàng đợi (đưa lên đầu)' : 'vào hàng đợi';
      if (r.skip === 'work') return { ok: true, no: b, queued: false, why: why };
    }
    c.put(ck, Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM'), hold * 3600);
    try { c.remove('wt_q'); } catch (e) {}
  } finally { lock.releaseLock(); }
  return { ok: true, no: b, queued: true, why: why, want: want };
}

/* v1.5 (28/11/2026, người dùng yêu cầu): CHỈ mmh.product nhận ở cả 2 hộp thư (@mani.inc + @manimedicalhanoi.com); người khác chỉ @mani.inc */
const NPPM_BOTH = ['mmh.product'];
function nppmBoth_(a) {
  const out = [];
  (a || []).forEach(function (m) {
    m = String(m || '').trim(); if (!m) return;
    if (out.indexOf(m) < 0) out.push(m);
    const loc = m.split('@')[0].toLowerCase();
    if (NPPM_BOTH.indexOf(loc) >= 0) { const g = loc + '@manimedicalhanoi.com'; if (out.indexOf(g) < 0) out.push(g); }
  });
  return out;
}

/* v1.7 — doanh số MMH ước tính (USD) cho dòng hàng hóa: nhóm SP theo quy tắc MMH (wtqClassify_) ⇒ giá bán TB MMH → NPP (MMH_WatchPrice.gs).
   rows = [[tên hàng (+ thông số), đơn vị, SL]] ⇒ [{grp, l2, pcs, usd, how}] — không quy đổi được / không có giá ⇒ usd 0 (không đoán). */
function nppmEst_(p) {
  const rows = typeof p.rows === 'string' ? wtJson_(p.rows, []) : (p.rows || []);
  if (!Array.isArray(rows)) return { ok: false, error: 'rows' };
  const T = wtpTable_(false), G = wtqGroups_();
  return { ok: true, items: rows.slice(0, 200).map(function (r) {
    const text = wtS_(r[0]), codes = wtqClassify_(text.slice(0, 240), text), grp = codes[0] || '';
    const e = grp ? wtpEst_(T, grp, text, '', wtS_(r[1]), r[2], '') : { l2: '', pcs: 0, usd: 0, how: '' };
    return { grp: grp, grpName: grp ? (G[grp] || {}).name || grp : '', l2: e.l2, pcs: e.pcs, usd: e.usd, how: e.how };
  }) };
}


/** 09/12/2026 (người dùng: PDF "đánh giá gói thầu" — mỗi gói NPP / đại lý MMH dự 1 khối, các bước KH · HSMT · mở thầu · kết quả) — CHỈ ĐỌC.
 *  n=1 ⇒ `N` = tab "NPP của MMH dự thầu" của Thông tin thầu MANI (dạng gọn, cột `cols`, mọi chuyên khoa, cả 6 NPP / đại lý)
 *  nos=IB…,IB… ⇒ `docs[số]` = dòng danh mục HSMT / QĐ KHLCNT Claude đã xác nhận (MMH_WatchText.gs), kèm tên file để tải + cắt ảnh. */
function nppmBoard_(p) {
  const out = { ok: true };
  if (wtTrue_(p.n)) {
    try { const base = wtmtBase_(wtTrue_(p.fresh)); out.cols = WTMT.COLS.N; out.N = base.N || []; out.at = base.at || ''; }
    catch (e) { out.nErr = String(e.message || e).slice(0, 200); }
  }
  const want = {}; wtS_(p.nos).split(/[,\s]+/).forEach(function (x) { const b = wtBare_(String(x || '').toUpperCase()); if (b) want[b] = 1; });
  if (Object.keys(want).length) {
    out.docs = {};
    try {
      const D = wteHitsBy_();
      Object.keys(want).forEach(function (b) {
        const L = [];
        (D[b] || []).forEach(function (dc) {
          (dc.hits || []).forEach(function (h) {
            if (L.length >= 24) return;
            L.push({ file: dc.id, kind: dc.kind, name: dc.name, url: dc.url, line: wtS_(h.snip).slice(0, 700), head: wtS_(h.h).slice(0, 160),
              item: wtS_(h.item).slice(0, 90), grp: wtS_(h.grp), high: wtS_(h.high), ev: h.ev || null });
          });
        });
        if (L.length) out.docs[b] = L;
      });
    } catch (e) { out.dErr = String(e.message || e).slice(0, 200); }
  }
  return out;
}
