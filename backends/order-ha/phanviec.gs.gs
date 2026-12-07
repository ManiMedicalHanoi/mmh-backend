/******************************************************************
 * PHÂN VIỆC TỰ ĐỘNG – Order Processing Tracking (Dam Ha, Hau)
 * Menu: 🗂️ Phân việc → ▶️ Nhập giờ làm & phân việc
 *
 * Quy tắc:
 *  1. Ghi giờ làm từng người vào sheet "2. Working time".
 *  2. Giờ đã bận = tổng Time Plan các dòng đã có PIC + Working date
 *     = ngày phân việc (gồm Check-Pack đã phân cặp tự động).
 *  3. Việc làm dở (Status < 100%) → tạo dòng mới sang ngày phân việc,
 *     giữ PIC cũ, Time Plan = phần còn lại. PIC cũ nghỉ → chia cho người khác.
 *  4. Việc Status trống (Nhặt đơn / Dán tem) → chia THEO ĐƠN: ưu tiên đơn
 *     làm trọn được trong ngày; đơn đang dở / đơn quá lớn được tách.
 *     Trong đơn, việc chia cho người còn nhiều giờ trống nhất,
 *     ưu tiên đơn có hạn giao sớm.
 *  5. Kiểm đơn (PIC tự động): ghi Working date cùng ngày làm xong Nhặt/Dán tem;
 *     kiểm cặp → mỗi người bị trừ đủ số giờ của dòng kiểm.
 *  6. Việc dài hơn giờ trống → TÁCH DÒNG: hôm nay làm phần vừa giờ (giờ + SL
 *     theo tỉ lệ), dòng còn lại (tô cam, chưa ngày) để lần phân việc sau.
 *  7. NHẶT TRƯỚC – DÁN TEM SAU: dán tem của 1 thùng chỉ được phân khi việc
 *     nhặt thùng đó đã xong hoặc được phân TRỌN trong cùng ngày.
 *  8. Không ai còn giờ → để trống, báo lại cuối cùng.
 ******************************************************************/

const PV = {
  SHEET_TASK: '3. Detail Action by PIC',
  SHEET_TIME: '2. Working time',
  STAFF: ['Hậu', 'Phượng', 'Thảo', 'Đàm Hà', 'Parttime'],

  // Cột sheet 3 (A=1)
  C: { DEADLINE: 2, ORDER: 3, CARTON: 4, TYPE: 5, STAGE: 6, PLAN: 7, QTY: 8,
       DATE: 9, PIC: 10, ACTUAL: 16, STATUS: 18 },
  INPUT_COLS: [2, 3, 4, 5, 6, 7, 9, 10, 16, 18],   // cột nhập tay (Text/Choose)

  // Cột sheet 2
  T: { DATE: 5, NAME: 6, PLAN: 7 },

  // Công đoạn mặc định mỗi người được nhận: 1 = Nhặt đơn, 2 = Dán tem
  // (chỉnh trực tiếp trên form, script tự nhớ lựa chọn lần trước)
  DEFAULT_ROLES: {
    'Hậu': [1, 2], 'Phượng': [1, 2], 'Thảo': [1, 2], 'Đàm Hà': [1, 2], 'Parttime': [1, 2]
  },
  PROP_KEY: 'PV_ROLES',

  MIN_SLOT: 0.5,            // giờ trống tối thiểu để nhận thêm 1 việc
  COLOR_CARRY: '#FFF2CC',   // vàng: dòng chuyển tiếp từ hôm trước
  COLOR_NEW: '#E2EFDA',     // xanh: việc mới được phân
  COLOR_SPLIT: '#FCE5CD',   // cam: phần việc tách ra, để ngày sau
  SHEET_ID: '17n7azm6uxKuYIjkAJrZkCFXu4XWH_BTvyEMrVnsBjvI'
};

/* ----------------------------------------------------------------
 * MENU: hàm onOpen() duy nhất nằm ở file "Kho tự động" (file 1) và đã
 * gọi pvMenu_(); ở cuối. KHÔNG tạo thêm onOpen() trong file này.
 * ---------------------------------------------------------------- */

/** Giữ lại để trigger cũ (nếu từng cài) không báo lỗi – không làm gì */
function pvMoFile() {}

/** Kiểm tra nhanh: chạy hàm này rồi xem Nhật ký thực thi */
function pvKiemTra() {
  const ss = SpreadsheetApp.getActive();
  Logger.log('Gắn với trang tính: ' + (ss ? 'CÓ – ' + ss.getName() : 'KHÔNG'));
  [PV.SHEET_TASK, PV.SHEET_TIME].forEach(n =>
    Logger.log('Sheet "' + n + '": ' + (ss && ss.getSheetByName(n) ? 'có' : 'KHÔNG TÌM THẤY')));
}

function pvMenu_() {
  SpreadsheetApp.getUi()
    .createMenu('🗂️ Phân việc')
    .addItem('▶️ Nhập giờ làm & phân việc', 'pvMoForm')
    .addSeparator()
    .addItem('✂️ Tách dòng theo %', 'pvTachTatCaDangDo')
    .addToUi();
}

function pvMoForm() {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = Utilities.formatDate(pvNgayTiepTheo_(), tz, 'yyyy-MM-dd');
  const html = HtmlService.createHtmlOutput(pvFormHtml_(iso)).setWidth(460).setHeight(520);
  SpreadsheetApp.getUi().showModalDialog(html, '🗂️ Phân việc');
}

/* ---------------- FORM ---------------- */
function pvFormHtml_(iso) {
  const inputs = PV.STAFF.map((n, i) =>
    `<label>${n}</label><input type="number" step="0.25" min="0" id="h${i}" placeholder="0">
     <input type="checkbox" id="r1_${i}"><input type="checkbox" id="r2_${i}">`).join('');
  return `
<style>
 body{font-family:Arial,sans-serif;font-size:13px;margin:14px;color:#222}
 .g{display:grid;grid-template-columns:110px 1fr 70px 70px;gap:8px 10px;align-items:center}
 .g .h{font-size:12px;color:#555;text-align:center}
 input{padding:6px;border:1px solid #ccc;border-radius:4px;width:100%;box-sizing:border-box}
 input[type=checkbox]{width:18px;height:18px;justify-self:center}
 button{margin-top:16px;width:100%;padding:9px;background:#1a73e8;color:#fff;border:0;border-radius:4px;font-size:14px;cursor:pointer}
 button:disabled{background:#9aa}
 .n{color:#666;font-size:12px;margin-top:10px}
 table{border-collapse:collapse;width:100%;margin-top:8px}
 th,td{border:1px solid #ddd;padding:4px 6px;text-align:right;font-size:12px}
 th{background:#f3f3f3} td:first-child,th:first-child{text-align:left}
 .neg{color:#c00;font-weight:bold}
</style>
<div id="f">
 <div class="g">
  <label><b>Ngày làm việc</b></label><input type="date" id="d" value="${iso}"><span></span><span></span>
  <span class="h"><b>PIC</b></span><span class="h"><b>Giờ làm</b></span><span class="h"><b>Nhặt đơn</b></span><span class="h"><b>Dán tem</b></span>
  ${inputs}
 </div>
 <div class="n">Nhập số giờ làm trong ngày (để trống/0 = nghỉ). Tích công đoạn mỗi người được nhận; lựa chọn được nhớ cho lần sau.</div>
 <button id="b" onclick="go()">🚀 Phân việc</button>
 <div id="m" class="n"></div>
</div>
<script>
 const N = ${JSON.stringify(PV.STAFF)};
 const el = id => document.getElementById(id);
 function load(){
   google.script.run.withSuccessHandler(o => {
     N.forEach((n,i) => {
       el('h'+i).value = (o.hours[n] === undefined ? '' : o.hours[n]);
       const r = o.roles[n] || [];
       el('r1_'+i).checked = r.indexOf(1) > -1;
       el('r2_'+i).checked = r.indexOf(2) > -1;
     });
   }).pvLayGio(el('d').value);
 }
 el('d').onchange = load; load();
 function go(){
   const h = {}, roles = {};
   N.forEach((n,i) => {
     h[n] = Number(el('h'+i).value || 0);
     roles[n] = [];
     if (el('r1_'+i).checked) roles[n].push(1);
     if (el('r2_'+i).checked) roles[n].push(2);
   });
   el('b').disabled = true; el('m').textContent = 'Đang phân việc...';
   google.script.run
     .withSuccessHandler(html => { document.body.innerHTML = html; })
     .withFailureHandler(e => { el('b').disabled = false; el('m').textContent = 'Lỗi: ' + e.message; })
     .pvPhanViec({ date: el('d').value, hours: h, roles: roles });
 }
</script>`;
}

/** Lấy giờ đã nhập (nếu có) của ngày đang chọn để điền sẵn vào form */
function pvLayGio(iso) {
  const day = pvParseIso_(iso);
  const t = pvDocWorkingTime_(pvSheet_(PV.SHEET_TIME));
  const hours = {};
  t.rows.forEach(r => { if (r.day === day && r.name) hours[r.name] = r.hours; });
  return { hours, roles: pvDocRoles_() };
}

/** Công đoạn được phép của từng người (lưu trong file, mặc định theo PV.DEFAULT_ROLES) */
function pvDocRoles_() {
  const roles = JSON.parse(JSON.stringify(PV.DEFAULT_ROLES));
  const saved = PropertiesService.getDocumentProperties().getProperty(PV.PROP_KEY);
  if (saved) {
    try { Object.assign(roles, JSON.parse(saved)); } catch (e) {}
  }
  PV.STAFF.forEach(n => { if (!roles[n]) roles[n] = [1, 2]; });
  return roles;
}

function pvLuuRoles_(roles) {
  const clean = {};
  PV.STAFF.forEach(n => {
    clean[n] = ((roles && roles[n]) || []).map(Number).filter(x => x === 1 || x === 2);
  });
  PropertiesService.getDocumentProperties().setProperty(PV.PROP_KEY, JSON.stringify(clean));
  return clean;
}

/* ---------------- CHẠY CHÍNH ---------------- */
function pvPhanViec(p) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const day = pvParseIso_(p.date);
    const hours = {};
    PV.STAFF.forEach(n => hours[n] = Math.max(0, Number(p.hours[n]) || 0));
    const roles = p.roles ? pvLuuRoles_(p.roles) : pvDocRoles_();
    // Tạm bỏ điều kiện lọc (dòng bị lọc ẩn không cho chèn/ghi), chạy xong khôi phục
    const moLai = [pvTatLoc_(pvSheet_(PV.SHEET_TIME)), pvTatLoc_(pvSheet_(PV.SHEET_TASK))];
    try {
      pvSuaTachDo();   // dọn dòng tách dở nếu lần chạy trước bị lỗi giữa chừng
      pvGhiGio_(day, hours);
      const res = pvChiaViec_(day, hours, roles);
      SpreadsheetApp.flush();
      return pvKetQuaHtml_(day, hours, res);
    } finally {
      moLai.forEach(fn => fn());
    }
  } finally {
    lock.releaseLock();
  }
}

/** Bỏ tạm mọi điều kiện lọc của sheet; trả về hàm khôi phục đúng như cũ */
function pvTatLoc_(sh) {
  const f = sh.getFilter();
  if (!f) return () => {};
  const rg = f.getRange(), c0 = rg.getColumn(), saved = [];
  for (let c = c0; c < c0 + rg.getNumColumns(); c++) {
    const cr = f.getColumnFilterCriteria(c);
    if (cr) { saved.push([c, cr.copy().build()]); f.removeColumnFilterCriteria(c); }
  }
  SpreadsheetApp.flush();
  return () => {
    const f2 = sh.getFilter();
    if (!f2) return;
    saved.forEach(x => { try { f2.setColumnFilterCriteria(x[0], x[1]); } catch (e) {} });
  };
}

/* ---------- Bước 1: ghi giờ làm vào "2. Working time" ---------- */
function pvGhiGio_(day, hours) {
  const sh = pvSheet_(PV.SHEET_TIME);
  const t = pvDocWorkingTime_(sh);
  const found = {};
  t.rows.forEach(r => { if (r.day === day && r.name && !found[r.name]) found[r.name] = r; });

  let last = t.last;
  PV.STAFF.forEach(n => {
    const h = hours[n];
    if (found[n]) { pvSetHours_(sh.getRange(found[n].row, PV.T.PLAN), h, found[n].isTime); return; }
    if (!h) return;
    last++;
    if (last > sh.getMaxRows()) sh.insertRowAfter(sh.getMaxRows());
    pvCopyFormulas_(sh, last - 1, last, [PV.T.DATE, PV.T.NAME, PV.T.PLAN]);
    sh.getRange(last, PV.T.DATE, 1, 2).setValues([[new Date(day), n]]);
    sh.getRange(last, PV.T.PLAN).setValue(h);
  });
}

function pvDocWorkingTime_(sh) {
  const head = pvTimHeader_(sh, PV.T.NAME, 'name pic');
  const start = head + 1;
  const n = Math.max(sh.getLastRow() - start + 1, 0);
  const res = { start, last: head, rows: [] };
  if (!n) return res;
  const v = sh.getRange(start, 1, n, PV.T.PLAN).getValues();
  const d = sh.getRange(start, 1, n, PV.T.PLAN).getDisplayValues();
  v.forEach((r, i) => {
    const dateRaw = r[PV.T.DATE - 1], nameRaw = r[PV.T.NAME - 1];
    if (String(dateRaw).trim() || String(nameRaw).trim()) res.last = start + i;
    const txt = d[i][PV.T.PLAN - 1];
    res.rows.push({ row: start + i, day: pvDay_(dateRaw), name: pvName_(nameRaw),
                    hours: pvHours_(txt), isTime: txt.indexOf(':') > -1 });
  });
  return res;
}

/* ---------- Bước 2: chia việc trên "3. Detail Action by PIC" ---------- */
function pvChiaViec_(day, hours, roles) {
  const can = (n, stage) => hours[n] > 0 && (roles[n] || []).indexOf(stage) > -1;
  const C = PV.C;
  const sh = pvSheet_(PV.SHEET_TASK);
  const start = pvTimHeader_(sh, C.ORDER, 'order number') + 1;
  const last = pvLastRow_(sh, C.ORDER, start);
  const res = { base: {}, carryH: {}, newH: {}, checkH: {}, carry: [], move: [], check: [], split: [], left: [] };
  PV.STAFF.forEach(n => { res.base[n] = 0; res.carryH[n] = 0; res.newH[n] = 0; res.checkH[n] = 0; });
  if (last < start) return res;

  const nr = last - start + 1;
  const val = sh.getRange(start, 1, nr, C.STATUS).getValues();
  const dis = sh.getRange(start, 1, nr, C.STATUS).getDisplayValues();

  const rows = [];
  val.forEach((r, i) => {
    const order = String(r[C.ORDER - 1]).trim();
    if (!order) return;
    rows.push({
      row: start + i, order,
      carton: String(r[C.CARTON - 1]).trim(),
      stage: pvStage_(r[C.STAGE - 1]),
      day: pvDay_(r[C.DATE - 1]),
      pics: pvPics_(r[C.PIC - 1]),
      planTxt: dis[i][C.PLAN - 1],
      plan: pvHours_(dis[i][C.PLAN - 1]),
      deadline: pvSortTime_(r[C.DEADLINE - 1]),
      deadlineTxt: dis[i][C.DEADLINE - 1],
      pct: pvPct_(r[C.STATUS - 1]),
      actual: String(dis[i][C.ACTUAL - 1]).trim(),
      qty: Number(r[C.QTY - 1]) || 0
    });
  });

  // Giờ đã bận trong ngày (gồm Check-Pack phân cặp tự động)
  const load = {};
  PV.STAFF.forEach(n => load[n] = 0);
  rows.forEach(x => { if (x.day === day) x.pics.forEach(p => load[p] += x.plan); });
  PV.STAFF.forEach(n => res.base[n] = load[n]);

  // Dòng mới nhất của mỗi công việc (Đơn | Thùng | Công đoạn 1/2)
  const latest = {}, started = {};
  rows.forEach(x => {
    if (x.stage !== 1 && x.stage !== 2) return;
    const k = x.order + '|' + x.carton + '|' + x.stage;
    const d = x.day == null ? -1 : x.day;
    if (!latest[k] || d >= latest[k].d) latest[k] = { d, x };
    if (typeof x.pct === 'number' && x.pct > 0) started[k] = true;
  });

  // Dòng Kiểm đơn (PIC tự động) chưa có ngày, chưa xong
  const checkByOrder = {};
  rows.forEach(x => {
    if (x.stage !== 3 || x.day != null || !x.pics.length) return;
    if (typeof x.pct === 'number' && (isNaN(x.pct) || x.pct >= 1)) return;
    (checkByOrder[x.order] = checkByOrder[x.order] || []).push(x);
  });
  const futureOrders = {};   // đơn còn Nhặt/Dán tem đã hẹn sang ngày sau

  const carry = [], pool = [], inPool = {};
  const addPool = t => { if (!inPool[t.src.row]) { inPool[t.src.row] = 1; pool.push(t); } };
  Object.keys(latest).forEach(k => {
    const x = latest[k].x;
    if (x.day != null && x.day > day) futureOrders[x.order] = true;
    if (x.day != null && x.day >= day) return;                 // đã có kế hoạch ngày này/sau
    if (typeof x.pct === 'number' && !isNaN(x.pct)) {
      if (x.pct >= 1 || x.day == null) return;                  // xong rồi
      const rem = pvRound_(x.plan * (1 - x.pct));
      if (rem > 0) carry.push({ src: x, time: rem, qty: Math.round(x.qty * (1 - x.pct)),
                                pic: x.pics[0] || null, inPlace: false });
    } else if (x.pct === null && !x.actual) {                   // Status trống
      addPool({ src: x, time: x.plan, qty: x.qty, pref: started[k] ? (x.pics[0] || null) : null, inPlace: true });
    }
  });
  // Phần còn lại của việc đã tách hôm trước (chưa có ngày, Status trống)
  rows.forEach(x => {
    if ((x.stage === 1 || x.stage === 2) && x.day == null && x.pct === null && !x.actual) {
      const k = x.order + '|' + x.carton + '|' + x.stage;
      const lp = latest[k] && latest[k].x.pics[0];
      addPool({ src: x, time: x.plan, qty: x.qty, pref: started[k] ? (x.pics[0] || lp || null) : null, inPlace: true });
    }
  });

  // NHẶT TRƯỚC – DÁN TEM SAU: đếm việc nhặt còn mở của từng thùng (Đơn|Thùng)
  const pk = x => x.order + '|' + x.carton;
  const openPick = {};
  pool.concat(carry).forEach(t => { if (t.src.stage === 1) openPick[pk(t.src)] = (openPick[pk(t.src)] || 0) + 1; });
  Object.keys(latest).forEach(k => {
    const x = latest[k].x;
    if (x.stage === 1 && x.day != null && x.day > day) openPick[pk(x)] = (openPick[pk(x)] || 0) + 1;
  });
  // Dán tem đang làm dở thì cho làm tiếp; dán tem mới phải chờ nhặt xong
  const canStamp = (t, op) => t.src.stage !== 2 || !!t.pref || !t.inPlace || !((op || openPick)[pk(t.src)] > 0);

  const asg = [];   // { t, who, h }  h = số giờ làm hôm nay
  const free = n => hours[n] - load[n];
  const ghiNhan = (t, who, h) => {
    load[who] += h;
    if (t.inPlace) res.newH[who] += h; else res.carryH[who] += h;
    if (t.src.stage === 1 && h >= t.time - 1e-9) openPick[pk(t.src)]--;   // nhặt trọn → mở khóa dán tem
    asg.push({ t, who, h });
  };

  // Ưu tiên PIC đang làm dở; không đủ giờ thì tách phần vừa với PIC đó
  carry.forEach(c => {
    if (c.pic && can(c.pic, c.src.stage) && free(c.pic) >= Math.min(c.time, PV.MIN_SLOT)) {
      ghiNhan(c, c.pic, Math.min(c.time, Math.max(free(c.pic), 0)));
    } else {
      addPool({ src: c.src, time: c.time, qty: c.qty, pref: null, inPlace: false });
    }
  });

  // Kiểm đơn: mỗi người trong cặp kiểm bị trừ đủ số giờ của dòng kiểm
  const ganKiem = order => (checkByOrder[order] || []).forEach(x => {
    x.pics.forEach(p => { load[p] += x.plan; res.checkH[p] += x.plan; });
    res.check.push(x);
  });

  const dayCap = PV.STAFF.reduce((s, n) => s + hours[n], 0);
  const carryOrders = {};
  asg.forEach(a => carryOrders[a.t.src.order] = true);

  // Đơn đã xong Nhặt/Dán tem (hoặc chuyển tiếp hôm nay) → kiểm luôn trong ngày
  const poolOrders = {};
  pool.forEach(t => poolOrders[t.src.order] = true);
  Object.keys(checkByOrder).forEach(o => {
    if (!poolOrders[o] && !futureOrders[o]) ganKiem(o);
  });

  const orders = {};
  pool.forEach(t => {
    const key = t.src.order;
    const o = orders[key] || (orders[key] = { name: key, tasks: [], deadline: Number.MAX_SAFE_INTEGER, total: 0, hot: 0 });
    o.tasks.push(t);
    o.total += t.time;
    o.deadline = Math.min(o.deadline, t.src.deadline);
    if (t.pref || !t.inPlace || carryOrders[key]) o.hot = 1;
  });
  // Thứ tự: đơn đang làm dở → hạn giao sớm → đơn lớn
  const list = Object.keys(orders).map(k => orders[k])
    .sort((a, b) => (b.hot - a.hot) || (a.deadline - b.deadline) || (b.total - a.total));

  // Thử xếp TRỌN một đơn (mỗi việc phải vừa giờ trống, tính cả giờ kiểm của đơn)
  const thuTron = o => {
    const tmp = Object.assign({}, load), plan = [], op = Object.assign({}, openPick);
    const f = n => hours[n] - tmp[n];
    (checkByOrder[o.name] || []).forEach(x => x.pics.forEach(p => tmp[p] += x.plan));
    if (PV.STAFF.some(n => hours[n] > 0 && f(n) < -1e-9)) return null;
    // Nhặt xếp trước, dán tem xếp sau
    const sorted = o.tasks.slice().sort((a, b) => (a.src.stage - b.src.stage) || (b.time - a.time));
    for (let i = 0; i < sorted.length; i++) {
      const t = sorted[i], st = t.src.stage;
      if (!canStamp(t, op)) return null;
      const ok = n => can(n, st) && f(n) >= t.time - 1e-9;
      let who = (t.pref && ok(t.pref)) ? t.pref : null;
      if (!who) who = PV.STAFF.filter(ok).sort((a, b) => f(b) - f(a))[0] || null;
      if (!who) return null;
      tmp[who] += t.time;
      if (st === 1) op[pk(t.src)]--;
      plan.push({ t, who });
    }
    return plan;
  };

  // Tách việc: làm phần vừa giờ trống hôm nay, phần còn lại để ngày sau
  const tachDon = o => {
    let xong = true;
    o.tasks.slice().sort((a, b) => (a.src.stage - b.src.stage) || (b.time - a.time)).forEach(t => {
      const st = t.src.stage;
      if (!canStamp(t)) { xong = false; t.reason = 'Chờ nhặt hàng xong'; res.left.push(t); return; }
      const ok = n => can(n, st) && free(n) >= Math.min(t.time, PV.MIN_SLOT) - 1e-9;
      let who = (t.pref && ok(t.pref)) ? t.pref : null;
      if (!who) who = PV.STAFF.filter(ok).sort((a, b) => free(b) - free(a))[0] || null;
      if (!who) { xong = false; t.reason = 'Hết giờ'; res.left.push(t); return; }
      const h = pvRound_(Math.min(t.time, free(who)));
      if (h < t.time - 1e-9) xong = false;
      ghiNhan(t, who, h);
    });
    if (xong) ganKiem(o.name);
  };

  const deferred = [];
  list.forEach(o => {
    if (o.tasks.some(t => !PV.STAFF.some(n => can(n, t.src.stage)))) {
      o.tasks.forEach(t => { t.reason = 'Không ai được giao công đoạn này'; res.left.push(t); });
      return;
    }
    const plan = thuTron(o);
    if (plan) { plan.forEach(p => ghiNhan(p.t, p.who, p.t.time)); ganKiem(o.name); return; }
    if (o.hot || o.total > dayCap) tachDon(o);   // đơn dở / đơn quá lớn: tách ngay
    else deferred.push(o);                        // chờ: đơn khác trọn vẹn được ưu tiên
  });
  // Giờ trống còn lại → tách các đơn đang chờ theo thứ tự ưu tiên
  deferred.forEach(o => {
    const coGio = PV.STAFF.some(n => hours[n] > 0 && free(n) >= PV.MIN_SLOT - 1e-9);
    if (coGio) tachDon(o);
    else o.tasks.forEach(t => { t.reason = 'Không đủ giờ làm trọn đơn'; res.left.push(t); });
  });

  /* ---------- GHI XUỐNG SHEET ---------- */
  const qtyPart = (t, h) => t.qty ? Math.round(t.qty * h / (t.time || 1)) : '';

  // 1. Ngày cho dòng Kiểm đơn (chỉ cột Working date, giữ công thức PIC)
  res.check.forEach(x => {
    const rg = sh.getRange(x.row, C.DATE);
    rg.setValue(new Date(day));
    rg.setBackground(PV.COLOR_NEW);
  });

  // 2. Việc mới sửa tại chỗ; dòng nào bị tách thì ghi lại giờ + số lượng hôm nay
  const ops = [];   // chèn dòng, làm sau từ dưới lên
  asg.forEach(a => {
    const t = a.t, split = a.h < t.time - 1e-9;
    const remH = pvRound_(t.time - a.h), qToday = qtyPart(t, a.h);
    const qRem = t.qty ? t.qty - qToday : '';
    if (t.inPlace) {
      const rg = sh.getRange(t.src.row, C.DATE, 1, 2);
      rg.setValues([[new Date(day), a.who]]);
      rg.setBackground(PV.COLOR_NEW);
      res.move.push(t);
      if (split) {
        pvSetHours_(sh.getRange(t.src.row, C.PLAN), a.h, t.src.planTxt.indexOf(':') > -1);
        if (t.qty) sh.getRange(t.src.row, C.QTY).setValue(qToday);
        ops.push({ row: t.src.row, seq: 1, t, rows: [{ h: remH, q: qRem, date: '', pic: '', color: PV.COLOR_SPLIT }] });
        res.split.push({ t, h: a.h, rem: remH });
      }
    } else {
      res.carry.push(t);
      const add = [{ h: a.h, q: split ? qToday : t.qty, date: new Date(day), pic: a.who, color: PV.COLOR_CARRY }];
      if (split) {
        add.push({ h: remH, q: qRem, date: '', pic: '', color: PV.COLOR_SPLIT });
        res.split.push({ t, h: a.h, rem: remH });
      }
      ops.push({ row: t.src.row, seq: 0, t, rows: add });
    }
  });

  // 3. Chèn dòng (chuyển tiếp / phần còn lại) ngay dưới dòng gốc, từ dưới lên
  const lc = sh.getLastColumn();
  ops.sort((a, b) => (b.row - a.row) || (b.seq - a.seq)).forEach(op => {
    const r = op.row, src = sh.getRange(r, 1, 1, lc), v = src.getValues()[0];
    let at = r;
    op.rows.forEach(nr => {
      sh.insertRowAfter(at);
      const dst = sh.getRange(at + 1, 1, 1, lc);
      src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      pvCopyFormulas_(sh, r, at + 1, []);
      PV.INPUT_COLS.forEach(c => sh.getRange(at + 1, c).setValue(v[c - 1]));
      pvSetHours_(sh.getRange(at + 1, C.PLAN), nr.h, op.t.src.planTxt.indexOf(':') > -1);
      if (nr.q !== '') sh.getRange(at + 1, C.QTY).setValue(nr.q);
      sh.getRange(at + 1, C.DATE, 1, 2).setValues([[nr.date, nr.pic]]);
      sh.getRange(at + 1, C.ACTUAL).clearContent();
      sh.getRange(at + 1, C.STATUS).clearContent();
      sh.getRange(at + 1, 2, 1, C.STATUS - 1).setBackground(nr.color);
      at++;
    });
  });

  return res;
}

/* ---------- Kết quả ---------- */
function pvKetQuaHtml_(day, hours, res) {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const f = x => (Math.round(x * 100) / 100).toString();
  let h = `<style>body{font-family:Arial,sans-serif;font-size:13px;margin:14px}
    table{border-collapse:collapse;width:100%;margin:8px 0}
    th,td{border:1px solid #ddd;padding:4px 6px;text-align:right;font-size:12px}
    th{background:#f3f3f3} td:first-child,th:first-child{text-align:left}
    .neg{color:#c00;font-weight:bold}.n{color:#666;font-size:12px}</style>
    <b>✅ Đã phân việc ngày ${Utilities.formatDate(new Date(day), tz, 'dd/MM/yyyy')}</b>
    <table><tr><th>PIC</th><th>Giờ làm</th><th>Đã có</th><th>Chuyển tiếp</th><th>Mới phân</th><th>Kiểm đơn</th><th>Còn trống</th></tr>`;
  PV.STAFF.forEach(n => {
    const free = hours[n] - res.base[n] - res.carryH[n] - res.newH[n] - res.checkH[n];
    h += `<tr><td>${n}</td><td>${f(hours[n])}</td><td>${f(res.base[n])}</td><td>${f(res.carryH[n])}</td>
          <td>${f(res.newH[n])}</td><td>${f(res.checkH[n])}</td><td class="${free < 0 ? 'neg' : ''}">${f(free)}</td></tr>`;
  });
  h += `</table><div class="n">🟨 ${res.carry.length} dòng chuyển tiếp · 🟩 ${res.move.length} việc mới phân · ${res.check.length} dòng kiểm đơn được ghi ngày</div>`;
  if (res.split.length) {
    h += `<p><b>✂️ ${res.split.length} việc được tách:</b></p><table>
          <tr><th>Đơn</th><th>Thùng</th><th>Công đoạn</th><th>Hôm nay</th><th>Ngày sau</th></tr>`;
    res.split.forEach(x => {
      h += `<tr><td>${x.t.src.order}</td><td>${x.t.src.carton}</td><td>${x.t.src.stage === 1 ? 'Nhặt đơn' : 'Dán tem'}</td>
            <td>${f(x.h)}</td><td>${f(x.rem)}</td></tr>`;
    });
    h += '</table>';
  }
  if (res.left.length) {
    h += `<p><b>⚠️ ${res.left.length} việc chưa phân:</b></p><table>
          <tr><th>Đơn</th><th>Thùng</th><th>Công đoạn</th><th>Giờ</th><th>Hạn giao</th><th>Lý do</th></tr>`;
    res.left.forEach(t => {
      h += `<tr><td>${t.src.order}</td><td>${t.src.carton}</td><td>${t.src.stage === 1 ? 'Nhặt đơn' : 'Dán tem'}</td>
            <td>${f(t.time)}</td><td>${t.src.deadlineTxt}</td><td>${t.reason}</td></tr>`;
    });
    h += '</table>';
  }
  h += `<button onclick="google.script.host.close()" style="width:100%;padding:8px;margin-top:8px">Đóng</button>`;
  return h;
}

/* ---------------- HÀM PHỤ ---------------- */
function pvSheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Không tìm thấy sheet "' + name + '"');
  return sh;
}

function pvTimHeader_(sh, col, text) {
  const v = sh.getRange(1, col, Math.min(20, sh.getMaxRows()), 1).getValues();
  for (let i = 0; i < v.length; i++) {
    if (String(v[i][0]).replace(/\s+/g, ' ').trim().toLowerCase() === text) return i + 1;
  }
  throw new Error('Không tìm thấy tiêu đề "' + text + '" ở sheet ' + sh.getName());
}

function pvLastRow_(sh, col, start) {
  const n = sh.getLastRow() - start + 1;
  if (n <= 0) return start - 1;
  const v = sh.getRange(start, col, n, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]).trim()) return start + i;
  return start - 1;
}

/** Chép công thức (dạng R1C1) từ dòng src sang dst, bỏ qua các cột trong skip */
function pvCopyFormulas_(sh, src, dst, skip) {
  if (src < 1) return;
  const lc = sh.getLastColumn();
  const f = sh.getRange(src, 1, 1, lc).getFormulasR1C1()[0];
  const cur = sh.getRange(dst, 1, 1, lc).getFormulas()[0];
  f.forEach((x, i) => {
    if (x && !cur[i] && skip.indexOf(i + 1) < 0) sh.getRange(dst, i + 1).setFormulaR1C1(x);
  });
}

function pvSetHours_(rg, h, isTime) { rg.setValue(isTime ? h / 24 : h); }

function pvNorm_(s) { return String(s || '').normalize('NFC').trim().toLowerCase(); }

function pvName_(v) {
  const s = pvNorm_(v);
  if (!s) return null;
  return PV.STAFF.find(n => pvNorm_(n) === s) || null;
}

function pvPics_(v) {
  const out = [];
  String(v || '').split(/[,;&+\/\n]/).forEach(p => {
    const n = pvName_(p);
    if (n && out.indexOf(n) < 0) out.push(n);
  });
  return out;
}

function pvStage_(v) {
  const m = String(v || '').trim().match(/^(\d)/);
  return m ? Number(m[1]) : 0;
}

/** Giờ từ chuỗi hiển thị: "1.5", "1,5" hoặc "1:30" */
function pvHours_(txt) {
  const s = String(txt || '').trim();
  if (!s) return 0;
  if (s.indexOf(':') > -1) {
    const p = s.split(':').map(Number);
    return (p[0] || 0) + (p[1] || 0) / 60 + (p[2] || 0) / 3600;
  }
  return parseFloat(s.replace(/\s/g, '').replace(',', '.')) || 0;
}

/** Status: null = trống; số 0–1 = %; NaN = chữ khác (bỏ qua) */
function pvPct_(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v > 1 ? v / 100 : v;
  const s = String(v).trim();
  if (!s) return null;
  const n = parseFloat(s.replace('%', '').replace(',', '.'));
  if (isNaN(n)) return NaN;
  return (s.indexOf('%') > -1 || n > 1) ? n / 100 : n;
}

/** Quy về mốc 0h của ngày (ms) */
function pvDay_(v) {
  if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate()).getTime();
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})/);
  if (!m) return null;
  let a = +m[1], b = +m[2], c = +m[3];
  if (a > 31) return new Date(a, b - 1, c).getTime();   // yyyy-mm-dd
  if (c < 100) c += 2000;
  return new Date(c, b - 1, a).getTime();                // dd/mm/yyyy
}

function pvSortTime_(v) {
  if (v instanceof Date && !isNaN(v)) return v.getTime();
  const d = pvDay_(v);
  return d == null ? Number.MAX_SAFE_INTEGER : d;
}

function pvParseIso_(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]).getTime();
}

function pvNgayTiepTheo_() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);   // bỏ Chủ nhật
  return d;
}

function pvRound_(x) { return Math.round(x * 100) / 100; }

/** Sửa dòng bị tách dở do lần chạy lỗi: dòng xanh đã giảm giờ/SL nhưng chưa có dòng phần còn lại.
 *  Khôi phục SL (công thức) + giờ gốc, bỏ ngày/PIC để lần phân việc sau chia lại. */
function pvSuaTachDo() {
  const C = PV.C, sh = pvSheet_(PV.SHEET_TASK);
  const moLai = pvTatLoc_(sh);
  try {
    const start = pvTimHeader_(sh, C.ORDER, 'order number') + 1;
    const last = pvLastRow_(sh, C.ORDER, start), n = last - start + 1;
    const v = sh.getRange(start, 1, n, C.STATUS).getValues();
    const fH = sh.getRange(start, C.QTY, n, 1).getFormulasR1C1();
    const bg = sh.getRange(start, C.DATE, n, 1).getBackgrounds();
    const key = r => [r[C.ORDER - 1], r[C.CARTON - 1], r[C.STAGE - 1]].join('|');
    const blankSib = {};
    v.forEach(r => { if (r[C.DATE - 1] === '' && r[C.ORDER - 1] !== '') blankSib[key(r)] = 1; });
    const mau = fH.map(x => x[0]).find(x => x) || '';
    let sua = 0;
    v.forEach((r, i) => {
      const st = pvStage_(r[C.STAGE - 1]);
      if (st !== 1 && st !== 2) return;
      if (fH[i][0] || bg[i][0].toLowerCase() !== PV.COLOR_NEW.toLowerCase()) return;
      if (blankSib[key(r)] || r[C.STATUS - 1] !== '' || !mau) return;
      const row = start + i, qNow = Number(r[C.QTY - 1]) || 0, gNow = Number(r[C.PLAN - 1]) || 0;
      sh.getRange(row, C.QTY).setFormulaR1C1(mau);
      SpreadsheetApp.flush();
      const qFull = Number(sh.getRange(row, C.QTY).getValue()) || 0;
      if (qNow && qFull) sh.getRange(row, C.PLAN).setValue(Math.round(gNow * qFull / qNow * 1000) / 1000);
      sh.getRange(row, C.DATE, 1, 2).setValues([['', '']]);
      sh.getRange(row, C.DATE, 1, 2).setBackground(null);
      Logger.log('Đã sửa dòng ' + row + ': ' + r[C.ORDER - 1] + ' thùng ' + r[C.CARTON - 1] + ' – ' + r[C.STAGE - 1]);
      sua++;
    });
    Logger.log(sua ? '✅ Đã sửa ' + sua + ' dòng. Chạy lại menu Phân việc.' : '✅ Không có dòng nào bị tách dở.');
  } finally { moLai(); }
}


/* ----------------------------------------------------------------
 * ✂️ TÁCH DÒNG THEO %  (menu 🗂️ Phân việc → ✂️ Tách dòng theo %)
 * Chọn 1 hoặc nhiều dòng ở sheet "3. Detail Action by PIC" có Status
 * đang dở (vd 40%) rồi bấm menu:
 *  - Dòng gốc: Time Plan & QTY giữ phần ĐÃ LÀM, Status = 100%.
 *  - Dòng mới chèn ngay dưới: Time Plan & QTY = phần CÒN LẠI,
 *    giữ PIC, Status trống, Working date TRỐNG (tự chọn ngày), tô cam.
 * ---------------------------------------------------------------- */
function pvTachDongTheoPct() {
  const ui = SpreadsheetApp.getUi();
  const C = PV.C;
  const sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== PV.SHEET_TASK) {
    ui.alert('Hãy mở sheet "' + PV.SHEET_TASK + '" và chọn dòng cần tách.');
    return;
  }
  const start = pvTimHeader_(sh, C.ORDER, 'order number') + 1;

  // Gom các dòng đang chọn (có thể chọn nhiều vùng)
  const list = sh.getActiveRangeList();
  const rowSet = {};
  (list ? list.getRanges() : [sh.getActiveRange()]).forEach(rg => {
    for (let r = rg.getRow(); r < rg.getRow() + rg.getNumRows(); r++) if (r >= start) rowSet[r] = true;
  });
  const rows = Object.keys(rowSet).map(Number).sort((a, b) => b - a);   // từ dưới lên
  if (!rows.length) { ui.alert('Chưa chọn dòng dữ liệu nào.'); return; }
  if (rows.length > 50) { ui.alert('Chọn tối đa 50 dòng mỗi lần.'); return; }

  const lc = sh.getLastColumn();
  const plan = [], skip = [];
  rows.forEach(r => {
    const v = sh.getRange(r, 1, 1, C.STATUS).getValues()[0];
    const d = sh.getRange(r, 1, 1, C.STATUS).getDisplayValues()[0];
    const order = String(v[C.ORDER - 1]).trim();
    const p = pvPct_(v[C.STATUS - 1]);
    const label = 'Dòng ' + r + (order ? ' (' + order + ')' : '');
    if (!order) { skip.push(label + ': trống'); return; }
    if (p === null || isNaN(p) || p <= 0 || p >= 1) { skip.push(label + ': Status phải từ 1% đến 99% (đang là "' + d[C.STATUS - 1] + '")'); return; }
    const planTxt = d[C.PLAN - 1];
    const h = pvHours_(planTxt);
    const qty = Number(v[C.QTY - 1]) || 0;
    plan.push({ r, p, h, isTime: planTxt.indexOf(':') > -1, qty, label });
  });

  if (!plan.length) { ui.alert('Không tách được dòng nào:\n\n' + skip.join('\n')); return; }

  const msg = plan.map(x => x.label + ': ' + Math.round(x.p * 100) + '% đã làm → còn ' +
    pvRound_(x.h * (1 - x.p)) + ' giờ').join('\n');
  if (ui.alert('Tách ' + plan.length + ' dòng?', msg + (skip.length ? '\n\nBỏ qua:\n' + skip.join('\n') : ''),
      ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;

  const restore = pvTatLoc_(sh);
  try {
    plan.forEach(x => {   // đã sắp từ dưới lên nên chèn dòng không làm lệch dòng khác
      const src = sh.getRange(x.r, 1, 1, lc), v = src.getValues()[0];
      const hDone = pvRound_(x.h * x.p), hLeft = pvRound_(x.h - hDone);
      const qDone = x.qty ? Math.round(x.qty * x.p) : '';
      const qLeft = x.qty ? x.qty - qDone : '';

      // Dòng mới (phần còn lại) ngay dưới dòng gốc
      sh.insertRowAfter(x.r);
      const n = x.r + 1;
      const dst = sh.getRange(n, 1, 1, lc);
      src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      pvCopyFormulas_(sh, x.r, n, []);
      PV.INPUT_COLS.forEach(c => sh.getRange(n, c).setValue(v[c - 1]));
      pvSetHours_(sh.getRange(n, C.PLAN), hLeft, x.isTime);
      if (qLeft !== '') sh.getRange(n, C.QTY).setValue(qLeft);
      sh.getRange(n, C.DATE).clearContent();          // Working date: tự chọn
      sh.getRange(n, C.ACTUAL).clearContent();
      sh.getRange(n, C.STATUS).clearContent();
      sh.getRange(n, 2, 1, C.STATUS - 1).setBackground(PV.COLOR_SPLIT);

      // Dòng gốc giữ phần đã làm
      pvSetHours_(sh.getRange(x.r, C.PLAN), hDone, x.isTime);
      if (qDone !== '') sh.getRange(x.r, C.QTY).setValue(qDone);
      sh.getRange(x.r, C.STATUS).setValue(1);
    });
  } finally {
    restore();
  }
  SpreadsheetApp.getActive().toast('Đã tách ' + plan.length + ' dòng. Dòng tô cam là phần còn lại – hãy chọn Working date.', '✂️ Tách dòng theo %', 6);
}
