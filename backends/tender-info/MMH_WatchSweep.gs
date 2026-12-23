/**
 * MMH_WatchSweep.gs — LUỒNG B: QUÉT GÓI THẦU THEO CHỦ ĐẦU TƯ (không phụ thuộc bản tin Báo Đấu thầu). 18/12/2026.
 *
 * Bot GitHub (tools/msc/sweep.mjs, workflow "Theo dõi gói thầu — quét chủ đầu tư") mỗi ngày tra cứu muasamcong theo từng chủ đầu tư
 * đang theo dõi (THEO DÕI · DANH SÁCH, đang theo dõi, không phải dòng "cả tỉnh") ⇒ gửi kế hoạch LCNT / TBMT / kết quả tìm được ⇒ máy chủ
 * ghi các SỐ CHƯA CÓ vào 3 tab dữ liệu (cùng cột như bản tin email; Nguồn data = "Bot quét muasamcong") ⇒ lượt quét 30 phút (wtScan_)
 * đưa vào GÓI TÌM THẤY / hàng tải như luồng A. Số đã có (so số gói bỏ phần "-00") ⇒ bỏ qua, không ghi trùng.
 *
 *   botSweepList {key, n, only, peek} ⇒ {invs:[{k, name, code, since, sinceKh}], left}
 *       chủ đầu tư đến lượt = chưa quét hoặc quét lần cuối > WSW.EVERY_H giờ; xếp chưa quét trước, lâu nhất trước.
 *       since = lần quét cuối − WSW.BACK_DAYS (kết quả của TBMT cũ đăng muộn), lần đầu = hôm nay − WSW.FIRST_DAYS.
 *       peek = 1 ⇒ không giữ chỗ (chạy thử).
 *   botSweepPut  {key, k, name, code, items:[…], dry} ⇒ {added:{khmt,tbmt,kqdt}, skip}
 *       items: {t:'tb'|'kq'|'kh', no, ver, name, …} (xem tbItem / khItem trong sweep.mjs). dry = 1 ⇒ chỉ đếm, không ghi.
 *   botSweepStat {key} ⇒ bảng THEO DÕI · QUÉT MUASAMCONG (chỉ đọc).
 *
 * Ghi: tìm dòng tiêu đề theo tên cột (như wtLoad_), dòng mới ghi từ cột B tới cột cuối của tiêu đề, cột không biết để trống
 * (giống Mã.gs ▸ processFilesForSheet_; cột Năm / Tháng / Tỉnh / Khu vực là công thức mảng ở dòng tiêu đề). Ngày: theo kiểu ô ngày đã có trong cột
 * (ô Date ⇒ ghi chữ yyyy-mm-dd; ô chữ ⇒ ghi chữ cùng mẫu, có dấu ' để Sheet không tự đảo ngày ↔ tháng). Số gói: theo mẫu số đã có trong cột
 * (có / không đuôi "-00"). Tên chủ đầu tư ghi ĐÚNG tên trong danh sách theo dõi ⇒ wtScan_ khớp invKey. Chỉ gói hàng hóa (investField HH).
 * Cột "Thời gian cập nhật" = giờ đăng tin thật (KQ: giờ đăng kết quả) ⇒ gói cũ bot ghi bù KHÔNG thành "tin mới" ở wtScan_.
 */
const WSW = {
  SH: 'THEO DÕI · QUÉT MUASAMCONG',
  HEAD: ['Khoá chủ đầu tư', 'Chủ đầu tư', 'Mã định danh (muasamcong)', 'Lần quét cuối', 'Giữ chỗ đến', 'Lượt tìm', 'Dòng đọc được',
    'Thêm KHLCNT', 'Thêm TBMT', 'Thêm KQ', 'Tổng đã thêm', 'Ghi chú'],
  SRC: 'Bot quét muasamcong',
  EVERY_H: 5, FIRST_DAYS: 150, BACK_DAYS: 120, KH_BACK_DAYS: 10, LEASE_MIN: 30, MAX_N: 40,
  FORM: { DTRR: 'Đấu thầu rộng rãi', DTHC: 'Đấu thầu hạn chế', CHCT: 'Chào hàng cạnh tranh', CHCTRG: 'Chào hàng cạnh tranh rút gọn',
    CGTT: 'Chào giá trực tuyến', CGTTRG: 'Chào giá trực tuyến rút gọn', CGTTTT: 'Chào giá trực tuyến theo quy trình thông thường',
    CDT: 'Chỉ định thầu', CDTRG: 'Chỉ định thầu rút gọn', MSTT: 'Mua sắm trực tiếp', TTH: 'Tự thực hiện', DPCT: 'Đàm phán giá' },
  MODE: { '1_MTHS': 'Một giai đoạn một túi hồ sơ', '1_HTHS': 'Một giai đoạn hai túi hồ sơ', '2_MTHS': 'Hai giai đoạn một túi hồ sơ', '2_HTHS': 'Hai giai đoạn hai túi hồ sơ' }
};

function wswAction_(a, p) {
  if (a === 'botSweepList') return wswList_(p);
  if (a === 'botSweepPut') return wswPut_(p);
  if (a === 'botSweepStat') { const sh = wtSheet_(wtBook_(), WSW.SH, WSW.HEAD); return { ok: true, head: WSW.HEAD, rows: wtRows_(sh, WSW.HEAD.length).map(function (r) { return r.map(wtTs_); }) }; }
  return { ok: false, error: 'Không có lệnh ' + a };
}

function wswDay_(t) { return Utilities.formatDate(new Date(t), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function wswAge_(s) { s = wtS_(s); return s ? (Date.now() - new Date(s.replace(' ', 'T') + '+07:00').getTime()) / 36e5 : 1e9; }

/** Danh sách chủ đầu tư cần quét (gộp theo invKey) + trạng thái quét */
function wswInvs_(ss) {
  const by = {};
  wtWatches_(ss).forEach(function (w) {
    if (!w.active || !w.investor || /^tinh:/.test(w.invKey)) return;
    const k = w.invKey || wtNorm_(w.investor);
    if (!by[k]) by[k] = { k: k, name: w.investor };
  });
  const sh = wtSheet_(ss, WSW.SH, WSW.HEAD), R = wtRows_(sh, WSW.HEAD.length), st = {};
  R.forEach(function (r, i) { st[wtS_(r[0])] = { row: i + 2, code: wtS_(r[2]), last: wtTs_(r[3]), lease: wtTs_(r[4]) }; });
  return { sh: sh, list: Object.keys(by).map(function (k) { return Object.assign(by[k], st[k] || { row: 0, code: '', last: '', lease: '' }); }) };
}

function wswList_(p) {
  // 23/12/2026: 4 máy quét cùng lúc ⇒ chia chủ đầu tư theo phần (shard / of), chủ đầu tư nào luôn thuộc 1 phần ⇒ không trùng
  const of = Math.max(1, +p.of || 1), shard = (+p.shard || 0) % of, hs = function (k) { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return h % of; };
  const ss = wtBook_(), only = wtNorm_(p.only), n = Math.min(+p.n || 15, WSW.MAX_N);
  // Không dùng khoá chung (bot tải hồ sơ, wtTick hay giữ lâu): sheet trạng thái chỉ luồng B ghi,
  // workflow tender-sweep chạy 1 lượt / lúc (concurrency) ⇒ không tranh ghi.
  {
    const X = wswInvs_(ss);
    const due = X.list.filter(function (x) {
      if (only && x.k.indexOf(only) < 0) return false;
      if (of > 1 && hs(x.k) !== shard) return false;
      if (x.lease && wswAge_(x.lease) < 0) return false;   // đang có lượt khác giữ chỗ
      return !x.last || wswAge_(x.last) >= WSW.EVERY_H;
    }).sort(function (a, b) { return (a.last ? 1 : 0) - (b.last ? 1 : 0) || (a.last < b.last ? -1 : a.last > b.last ? 1 : 0); });
    const pick = due.slice(0, n), now = Date.now();
    if (!wtTrue_(p.peek) && pick.length) {
      const until = Utilities.formatDate(new Date(now + WSW.LEASE_MIN * 6e4), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
      const add = [];
      pick.forEach(function (x) {
        if (x.row) X.sh.getRange(x.row, 5).setValue("'" + until);
        else add.push([x.k, x.name, '', '', "'" + until, 0, 0, 0, 0, 0, 0, '']);
      });
      if (add.length) {   // nhiều máy cùng thêm dòng ⇒ giữ khoá lúc ghi cuối sheet
        const lk = LockService.getScriptLock(); if (!lk.tryLock(25000)) return { ok: false, busy: true };
        try { X.sh.getRange(X.sh.getLastRow() + 1, 1, add.length, WSW.HEAD.length).setValues(add); SpreadsheetApp.flush(); } finally { lk.releaseLock(); }
      }
    }
    return { ok: true, left: due.length - pick.length, invs: pick.map(function (x) {
      const last = x.last ? new Date(x.last.replace(' ', 'T') + '+07:00').getTime() : 0;
      return { k: x.k, name: x.name, code: x.code,
        since: wswDay_(last ? last - WSW.BACK_DAYS * 864e5 : now - WSW.FIRST_DAYS * 864e5),
        sinceKh: wswDay_(last ? last - WSW.KH_BACK_DAYS * 864e5 : now - WSW.FIRST_DAYS * 864e5) };
    }) };
  }
}

/* ── đọc cấu trúc 1 tab: dòng tiêu đề, chỉ số cột, mẫu số gói, kiểu ô ngày, tập số đã có ── */
function wswTab_(ss, type) {
  const C = WT_COLS[type], gid = { kqdt: KQDT_GID, tbmt: TBMT_GID, khmt: KHMT_GID }[type], sh = _getSheetByGid(ss, gid);
  if (!sh) return null;
  const lastCol = sh.getLastColumn(), top = sh.getRange(1, 1, Math.min(10, sh.getMaxRows()), lastCol).getDisplayValues();
  let hr = -1, hdr = [];
  for (let i = 0; i < top.length; i++) {
    const r = top[i].map(function (c) { return wtS_(c).toUpperCase().replace(/\s+/g, ' '); });
    if (C.anchor.every(function (h) { return r.some(function (c) { return c.indexOf(h) >= 0; }); })) { hr = i + 1; hdr = r; break; }
  }
  if (hr < 0) return null;
  let endCol = hdr.length; while (endCol > 1 && !hdr[endCol - 1]) endCol--;
  const T = { sh: sh, type: type, hr: hr, hdr: hdr, endCol: endCol, col: function (keys) { return wtCol_(hdr, keys); }, has: {}, ver: true, dateMode: {} };
  const last = sh.getLastRow();
  const noI = T.col(C.no), nameI = T.col(C.name);
  if (last > hr) {
    const n = last - hr;
    const nos = noI >= 0 ? sh.getRange(hr + 1, noI + 1, n, 1).getDisplayValues() : null;
    const names = (type === 'tbmt' && nameI >= 0) ? sh.getRange(hr + 1, nameI + 1, n, 1).getDisplayValues() : null;
    let withVer = 0, cnt = 0;
    for (let i = 0; i < n; i++) {
      let no = nos ? wtNo_(nos[i][0]) : '';
      if (!no && names) no = wtNo_(_extractTBMTNo(names[i][0])) || wswNoIn_(names[i][0]);
      if (!no) continue;
      T.has[wtBare_(no)] = 1;
      if (i >= n - 300) { cnt++; if (/-\d+$/.test(no)) withVer++; }
    }
    T.ver = cnt ? withVer * 2 >= cnt : true;
  }
  return T;
}
/** kiểu ô ngày của 1 cột: xem ô có dữ liệu gần cuối ⇒ 'date' | 'text:<mẫu>' */
function wswDateMode_(T, i) {
  if (T.dateMode[i]) return T.dateMode[i];
  const sh = T.sh, last = sh.getLastRow(); let mode = 'iso';
  if (last > T.hr) {
    const n = Math.min(40, last - T.hr), r0 = last - n + 1;
    const v = sh.getRange(r0, i + 1, n, 1).getValues(), d = sh.getRange(r0, i + 1, n, 1).getDisplayValues();
    for (let j = n - 1; j >= 0; j--) {
      if (v[j][0] === '' || v[j][0] === null) continue;
      if (v[j][0] instanceof Date) { mode = 'date'; break; }
      const s = wtS_(d[j][0]);
      if (/^\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}/.test(s)) { mode = 'dmyhm'; break; }
      if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(s)) { mode = 'dmy'; break; }
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) { mode = 'iso'; break; }
    }
  }
  return (T.dateMode[i] = mode);
}
/** chuỗi thời gian muasamcong "2026-12-15T10:53:11.251" ⇒ giá trị ghi ô theo kiểu cột */
function wswDateVal_(T, i, s, withTime) {
  s = wtS_(s); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return '';
  const hm = m[4] ? m[4] + ':' + m[5] : '';
  const mode = wswDateMode_(T, i);
  if (mode === 'date') return m[1] + '-' + m[2] + '-' + m[3] + (withTime && hm && hm !== '23:59' && hm !== '00:00' ? ' ' + hm : '');
  if (mode === 'dmyhm' || (mode === 'dmy' && withTime && hm)) return "'" + m[3] + '/' + m[2] + '/' + m[1] + (hm && hm !== '23:59' ? ' ' + hm : '');
  if (mode === 'dmy') return "'" + m[3] + '/' + m[2] + '/' + m[1];
  return "'" + m[1] + '-' + m[2] + '-' + m[3] + (withTime && hm ? ' ' + hm : '');
}

/** "Thời gian cập nhật" của dòng = GIỜ ĐĂNG TIN THẬT trên muasamcong (không phải giờ bot ghi) ⇒ wtScan_ không coi gói cũ là tin mới
    (người theo dõi không nhận thông báo / không tự tải lại hàng loạt gói cũ khi bot quét lần đầu). */
function wswTs_(s) { const m = wtS_(s).match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}:\d{2}))?/); return m ? m[1] + ' ' + (m[2] || '00:00:00') : ''; }

/** số gói trong tên dòng TBMT "… (Số thông báo: IB2600637219 - 00)" — mọi đầu mã (IB, DC, …) */
function wswNoIn_(s) { const m = wtS_(s).toUpperCase().match(/\b([A-Z]{2}\d{8,12})(?:\s*-\s*(\d{1,4}))?\s*\)?\s*$/) || wtS_(s).toUpperCase().match(/SỐ THÔNG BÁO\s*[:：]?\s*([A-Z]{2}\d{8,12})(?:\s*-\s*(\d{1,4}))?/); return m ? m[1] + (m[2] ? '-' + m[2] : '') : ''; }
function wswNum_(v) { return v === '' || v == null || isNaN(+v) ? '' : +v; }

function wswPut_(p) {
  const items = Array.isArray(p.items) ? p.items : wtJson_(p.items, []), name = wtS_(p.name), k = wtS_(p.k) || wtNorm_(name), dry = wtTrue_(p.dry);
  if (!name) return { ok: false, error: 'Thiếu tên chủ đầu tư.' };
  const ss = wtBook_();
  const tabs = { khmt: wswTab_(ss, 'khmt'), tbmt: wswTab_(ss, 'tbmt'), kqdt: wswTab_(ss, 'kqdt') };
  const now = wtNow_(), rows = { khmt: [], tbmt: [], kqdt: [] }, seen = { khmt: {}, tbmt: {}, kqdt: {} };
  let skip = 0;
  const noStr = function (T, no, ver) { no = wtNo_(no); return T.ver ? no + '-' + (wtS_(ver) || '00') : no; };
  const put = function (type, x, fill) {
    const T = tabs[type]; if (!T) return;
    const bare = wtBare_(x.no); if (!bare) return;
    if (T.has[bare] || seen[type][bare]) { skip++; return; }
    seen[type][bare] = 1;
    const list = fill(T);
    list.forEach(function (vals) {
      const row = new Array(T.endCol - 1).fill('');
      Object.keys(vals).forEach(function (h) {
        const i = T.col([h]); if (i < 1 || i >= T.endCol) return;
        row[i - 1] = vals[h];
      });
      rows[type].push(row);
    });
  };
  const set = function (T, keys, v, out) { const i = T.col(keys); if (i >= 1) out[T.hdr[i]] = v; };
  items.forEach(function (x) {
    if (!x || !x.no) return;
    if (x.t === 'kh') {
      const UPD = wswTs_(x.pub) || now;
      put('khmt', x, function (T) {
        return (x.pk && x.pk.length ? x.pk : [{ name: x.name, price: '' }]).map(function (pk) {
          const o = {};
          set(T, ['GÓI TIN'], 'Kế hoạch LCNT', o); set(T, WT_COLS.khmt.no, noStr(T, x.no, x.ver), o); set(T, WT_COLS.khmt.proj, x.proj || x.name, o);
          set(T, WT_COLS.khmt.inv, name, o); set(T, ['TỔNG MỨC ĐẦU TƯ'], wswNum_(x.total), o);
          set(T, ['NỘI DUNG PHÊ DUYỆT'], x.name, o); set(T, WT_COLS.khmt.name, pk.name, o); set(T, ['GIÁ GÓI THẦU'], wswNum_(pk.price), o);
          set(T, ['NGUỒN DATA', 'NGUỒN DỮ LIỆU'], WSW.SRC, o); set(T, ['THỜI GIAN CẬP NHẬT', 'THỜI GIAN CẬP NHẤT', 'NGÀY CẬP NHẬT'], UPD, o);
          return o;
        });
      });
      return;
    }
    // chỉ gói HÀNG HÓA (HH) — bỏ xây lắp, tư vấn, phi tư vấn (in ấn, vệ sinh…) để 3 tab không lẫn gói không liên quan
    if (x.field && !/\bHH\b/.test(x.field)) { skip++; return; }
    // TBMT (mọi tin TBMT, kể cả đã có kết quả)
    put('tbmt', x, function (T) {
      const UPD = wswTs_(x.pub) || now;
      const o = {};
      set(T, ['GÓI TIN'], 'Thông báo mời thầu', o); set(T, WT_COLS.tbmt.inv, name, o);
      set(T, WT_COLS.tbmt.name, x.name + ' (Số thông báo: ' + wtNo_(x.no) + ' - ' + (wtS_(x.ver) || '00') + ')', o);
      if (T.col(WT_COLS.tbmt.no) >= 1) set(T, WT_COLS.tbmt.no, noStr(T, x.no, x.ver), o);
      set(T, ['GIÁ GÓI THẦU'], wswNum_(x.price), o);
      set(T, ['PHƯƠNG THỨC LỰA CHỌN'], WSW.MODE[x.mode] || x.mode || '', o); set(T, WT_COLS.tbmt.form, WSW.FORM[x.form] || x.form || '', o);
      [['THỜI GIAN PHÁT HÀNH HSMT', x.pub], ['THỜI GIAN ĐÓNG THẦU', x.close], ['THỜI GIAN MỞ THẦU', x.open]].forEach(function (d) {
        const i = T.col([d[0]]); if (i >= 1 && d[1]) o[T.hdr[i]] = wswDateVal_(T, i, d[1], true);
      });
      set(T, ['NGUỒN DATA', 'NGUỒN DỮ LIỆU'], WSW.SRC, o); set(T, ['THỜI GIAN CẬP NHẬT', 'THỜI GIAN CẬP NHẤT', 'NGÀY CẬP NHẬT'], UPD, o);
      return [o];
    });
    // Kết quả: chỉ khi đã có nhà thầu trúng
    if (x.t === 'kq' && wtS_(x.winner)) {
      put('kqdt', x, function (T) {
        const UPD = wswTs_(x.pubKq || x.dec) || now;
        const o = {};
        set(T, ['GÓI TIN'], 'Kết quả lựa chọn nhà thầu', o); set(T, WT_COLS.kqdt.inv, name, o); set(T, WT_COLS.kqdt.name, x.name, o);
        set(T, WT_COLS.kqdt.no, noStr(T, x.no, x.ver), o); set(T, WT_COLS.kqdt.form, WSW.FORM[x.form] || x.form || '', o);
        set(T, ['GIÁ GÓI THẦU'], wswNum_(x.price), o); set(T, WT_COLS.kqdt.win, wswNum_(x.win), o);
        set(T, WT_COLS.kqdt.winner, x.winner, o);
        const di = T.col(WT_COLS.kqdt.date); if (di >= 1) o[T.hdr[di]] = wswDateVal_(T, di, x.dec || x.pubKq, false);
        set(T, ['NGUỒN DATA', 'NGUỒN DỮ LIỆU'], WSW.SRC, o); set(T, ['THỜI GIAN CẬP NHẬT', 'THỜI GIAN CẬP NHẤT', 'NGÀY CẬP NHẬT'], UPD, o);
        return [o];
      });
    }
  });
  const added = { khmt: rows.khmt.length, tbmt: Object.keys(seen.tbmt).length, kqdt: rows.kqdt.length };
  added.khmtPlans = Object.keys(seen.khmt).length;
  if (dry) return { ok: true, dry: true, added: added, skip: skip, fmt: { khmt: tabs.khmt && tabs.khmt.ver, tbmt: tabs.tbmt && tabs.tbmt.ver, kqdt: tabs.kqdt && tabs.kqdt.ver } };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return { ok: false, busy: true, error: 'Máy chủ bận, gửi lại sau.' };
  try {
    const AUTO = { khmt: 'KHLCNT', tbmt: 'TBMT', kqdt: 'KQTT' };
    ['khmt', 'tbmt', 'kqdt'].forEach(function (type) {
      const T = tabs[type], R = rows[type]; if (!T || !R.length) return;
      // đọc lại số đã có (bản tin email có thể vừa ghi trong lúc tính) ⇒ bỏ dòng trùng
      const T2 = wswTab_(ss, type), noI = T.col(WT_COLS[type].no), nmI = T.col(WT_COLS[type].name);
      const keep = R.filter(function (row) {
        let no = noI >= 1 ? wtNo_(row[noI - 1]) : '';
        if (!no && nmI >= 1) no = wtNo_(_extractTBMTNo(row[nmI - 1])) || wswNoIn_(row[nmI - 1]);
        return !T2.has[wtBare_(no)];
      });
      if (!keep.length) return;
      const r0 = Math.max(T.sh.getLastRow() + 1, T.hr + 1);
      T.sh.getRange(r0, 2, keep.length, T.endCol - 1).setValues(keep);
      try { autoFillMMHLocation_(T.sh, AUTO[type], r0, keep.length); } catch (e) {}
    });
    // bảng trạng thái quét
    const X = wswInvs_(ss), cur = X.list.filter(function (x) { return x.k === k; })[0];
    const sum = function (r, i, v) { return (+wtS_(r[i]) || 0) + v; };
    if (cur && cur.row) {
      const r = X.sh.getRange(cur.row, 1, 1, WSW.HEAD.length).getValues()[0];
      X.sh.getRange(cur.row, 2, 1, WSW.HEAD.length - 1).setValues([[name, wtS_(p.code) || wtS_(r[2]), "'" + now, '', +p.pages || 0, +p.seen || 0,
        sum(r, 7, added.khmtPlans), sum(r, 8, added.tbmt), sum(r, 9, added.kqdt), sum(r, 10, added.khmtPlans + added.tbmt + added.kqdt),
        (+p.err ? 'lỗi tìm kiếm ' + p.err + ' lần' : '') + (+p.cut ? ' · hết giờ giữa chừng' : '')]]);
    } else {
      X.sh.appendRow([k, name, wtS_(p.code), "'" + now, '', +p.pages || 0, +p.seen || 0, added.khmtPlans, added.tbmt, added.kqdt, added.khmtPlans + added.tbmt + added.kqdt, '']);
    }
    PropertiesService.getScriptProperties().setProperty('WSW_LAST', now + ' · ' + name + ' · +' + (added.khmtPlans + added.tbmt + added.kqdt));
  } finally { lock.releaseLock(); }
  // có gói mới ⇒ lượt quét 30 phút kế tiếp tự đưa vào GÓI TÌM THẤY (không gọi wtScan_ ở đây để lệnh trả nhanh)
  return { ok: true, added: added, skip: skip };
}
