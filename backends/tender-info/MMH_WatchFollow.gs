/* ════════════════════════════════════════════════════════════════════
   MMH_WatchFollow.gs v1.0 (30/11/2026, người dùng yêu cầu) — "THEO DÕI GÓI NÀY ĐẾN KHI CÓ KẾT QUẢ" cho MỌI gói thầu (không chỉ gói NPP tự nhập file).
   Sales nhận tin gói có sản phẩm liên quan (đọc từ HSMT, MMH_WatchArea.gs) ⇒ Tender Map ▸ "Theo dõi gói này" (tích) ⇒
     · gói lên đầu hàng đợi tải (TBMT · HSMT · biên bản mở thầu; sau mở thầu: kết quả · danh sách nhà thầu · hàng hóa)
     · workflow "Gói thầu NPP — báo cáo mở thầu / kết quả" (tools/npp/npp_report.py) gửi CHỈ NGƯỜI TÍCH (người dùng chốt 30/11/2026), từ mmh.notify:
       lần 1 khi mở thầu = mở đầu "Gói thầu này các NPP / đại lý của MMH không tham dự" hoặc "Gói thầu này <NPP> tham dự n phần, tổng giá …,
       doanh số MMH ước tính trung bình …/tháng (đến hết FY.. …)" + phân tích; lần 2 (cùng luồng thư) khi có kết quả = nhà thầu trúng / trượt + lý do + doanh số.
   Sheet ẩn THEO DÕI · GÓI ĐẾN KẾT QUẢ (1 dòng / gói / người). Trạng thái email: Script Property NPPF_<số>_<phần trước @> (MMH_WatchNpp.gs, op prep / mark có fw).
   Lệnh (phiên email): wFollow {no, on:1|0, name, inv, prov, grp} · wFollows ⇒ gói tôi đang theo dõi + đã gửi tới bước nào.
   Lệnh bot: botNpp op=follows ⇒ mọi gói đang được theo dõi (số, tên, chủ đầu tư, tỉnh, người theo dõi).
   ════════════════════════════════════════════════════════════════════ */
const WTF_F = { VER: '1.0', SH: 'THEO DÕI · GÓI ĐẾN KẾT QUẢ',
  HEAD: ['ID', 'Số TBMT', 'Tên gói', 'Chủ đầu tư', 'Tỉnh', 'Email', 'PIC', 'Sản phẩm liên quan', 'Bật', 'Lúc tích', 'Lúc đổi'], MAX_MINE: 60 };

function wtffSheet_(ss) {
  const sh = wtSheet_(ss || wtBook_(), WTF_F.SH, WTF_F.HEAD);
  try { if (!sh.isSheetHidden()) sh.hideSheet(); } catch (e) {}
  return sh;
}
function wtffRows_(ss) {
  return wtRows_(wtffSheet_(ss), WTF_F.HEAD.length).map(function (r, i) {
    return { row: i + 2, id: wtS_(r[0]), no: wtBare_(r[1]), name: wtS_(r[2]), inv: wtS_(r[3]), prov: wtS_(r[4]), mail: wtS_(r[5]).toLowerCase(), pic: wtS_(r[6]),
      grp: wtS_(r[7]), on: wtTrue_(r[8]), at: wtTs_(r[9]), upd: wtTs_(r[10]) };
  }).filter(function (x) { return x.no; });
}
/** thông tin gói từ dữ liệu Báo Đấu Thầu khi app không gửi kèm */
function wtffInfo_(ss, b) {
  try {
    const r = (wtLoad_(ss).tbmt || []).filter(function (x) { return wtBare_(x.no) === b; })[0];
    if (r) return { name: wtS_(r.name), inv: wtS_(r.inv), prov: wtS_(r.prov) };
  } catch (e) {}
  return {};
}
/** wFollow — tích / bỏ tích "Theo dõi gói này đến khi có kết quả" cho chính người bấm */
function wtffFollow_(me, p) {
  const b = wtBare_(String(p.no || '').toUpperCase()), on = wtS_(p.on) !== '0';
  if (!/^IB\d{8,12}$/.test(b)) return { ok: false, error: 'Chỉ theo dõi được gói đã có số TBMT (IB…).' };
  const ss = wtBook_(), sh = wtffSheet_(ss), now = wtNow_();
  const cur = wtffRows_(ss).filter(function (x) { return x.no === b && (x.mail === me.mail || wtLocal_(x.mail) === me.local); })[0];
  if (!on) { if (cur) sh.getRange(cur.row, 9, 1, 3).setValues([['Không', cur.at, now]]); return { ok: true, no: b, on: false }; }
  let I = { name: wtS_(p.name).slice(0, 300), inv: wtS_(p.inv).slice(0, 200), prov: wtS_(p.prov).slice(0, 80) };
  if (!I.name || !I.inv) { const J = wtffInfo_(ss, b); I = { name: I.name || J.name || '', inv: I.inv || J.inv || '', prov: I.prov || J.prov || '' }; }
  const grp = wtS_(p.grp).slice(0, 200);
  if (cur) sh.getRange(cur.row, 3, 1, 9).setValues([[I.name || cur.name, I.inv || cur.inv, I.prov || cur.prov, cur.mail, cur.pic || me.pic, grp || cur.grp, 'Có', cur.on ? cur.at : now, now]]);
  else sh.appendRow(['F' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), b, I.name, I.inv, I.prov, me.mail, me.pic, grp, 'Có', now, now]);
  // tải ưu tiên TBMT · HSMT · biên bản mở thầu (không chờ lâu — máy chủ bận thì workflow mỗi giờ tự đặt tải)
  let q = null; try { q = nppmQueue_({ no: b, want: 'tbmt,hsmt,mo', hold: 6, pri: -1, waitMs: 4000, by: 'Theo dõi gói · ' + me.pic }); } catch (e) { q = { error: String(e.message || e).slice(0, 120) }; }
  return { ok: true, no: b, on: true, name: I.name, inv: I.inv, queued: q && q.queued ? q.why : '', state: wtffState_(b, me.local) };
}
/** trạng thái email đã gửi của 1 gói cho 1 người */
function wtffState_(b, local) {
  const st = wtJson_(PropertiesService.getScriptProperties().getProperty('NPPF_' + b + '_' + local), {}) || {};
  return { mo: st.mo ? st.mo.at : '', ky: st.ky ? st.ky.at : '', kq: st.kq ? st.kq.at : '', none: st.mo && st.mo.none ? 1 : 0 };
}
/** wFollows — gói tôi đang theo dõi */
function wtffMine_(me) {
  const L = wtffRows_(wtBook_()).filter(function (x) { return x.on && (x.mail === me.mail || wtLocal_(x.mail) === me.local); });
  L.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  return { ok: true, v: WTF_F.VER, items: L.slice(0, WTF_F.MAX_MINE).map(function (x) {
    return { no: x.no, name: x.name, inv: x.inv, prov: x.prov, grp: x.grp, at: x.at, st: wtffState_(x.no, me.local) };
  }) };
}
/** botNpp op=follows — mọi gói đang theo dõi, gom theo số TBMT (chỉ tên + phần trước @, không trả email) */
function wtffAll_() {
  const by = {};
  wtffRows_(wtBook_()).forEach(function (x) {
    if (!x.on) return;
    const o = by[x.no] = by[x.no] || { no: x.no, name: x.name, inv: x.inv, prov: x.prov, grp: x.grp, who: [] };
    if (!o.name) o.name = x.name; if (!o.inv) o.inv = x.inv; if (!o.prov) o.prov = x.prov;
    const loc = wtLocal_(x.mail);
    if (loc && !o.who.some(function (w) { return w.fw === loc; })) o.who.push({ fw: loc, pic: x.pic });
  });
  return { ok: true, v: WTF_F.VER, items: Object.keys(by).map(function (k) { return by[k]; }) };
}
/** người theo dõi (phần trước @) ⇒ dòng đang bật của gói */
function wtffWho_(b, fw) {
  return wtffRows_(wtBook_()).filter(function (x) { return x.on && x.no === b && wtLocal_(x.mail) === wtS_(fw).toLowerCase(); })[0] || null;
}
