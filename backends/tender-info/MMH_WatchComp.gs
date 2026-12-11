/* ════════════════════════════════════════════════════════════════════
   MMH_WatchComp.gs v1.1 (12/12/2026, tìm bằng TextFinder ⇒ nhanh; người dùng: nghiên cứu đối thủ tự động phải kỹ như phiên làm tay; thêm nghiên cứu NHÀ THẦU)
   Lệnh botComp — dữ liệu thầu cho phiên nghiên cứu Market Competition (Routine, gọi thẳng, không qua GitHub Actions).
   Khoá = khoá bot HOẶC 8 ký tự cuối Script ID tender-info (như botTau). Nguồn = 2 file tổng do bot tải từ muasamcong (dữ liệu công khai):
   "Hàng hóa trúng thầu" (hh) + "Nhà thầu tham dự" (nt). CHỈ ĐỌC, trừ op=stat (tự đặt tải phần hồ sơ còn thiếu, như botTau).
   · op=status                         — số dòng 2 file tổng, lần gộp cuối
   · op=brand  {q, item, off, n}       — dòng hàng hóa có HÃNG / NHÃN HIỆU chứa q (nhiều cách viết cách nhau "|", khớp nguyên từ, không dấu);
                                         item = lọc thêm theo tên hàng (vd. "dao|knife"). Trả đủ cột (ký mã hiệu, model, xuất xứ, số lưu hành, cấu hình, giá)
   · op=vendor {q, off, n}             — NHÀ THẦU: tóm tắt (số phần tham dự, trúng, trượt, giá trị trúng, lý do trượt, theo năm) + từng phần đã dự (nt)
                                         + hàng hóa đã trúng (hh, kèm nhóm sản phẩm MMH)
   · op=lots   {nos}                   — mọi nhà thầu tham dự + hàng hóa trúng của các số TBMT (≤ 40) ⇒ biết ai thắng ai, giá, lý do loại
   · op=files  {nos}                   — hồ sơ đã tải của các gói (HSMT, biên bản mở thầu, báo cáo đánh giá, QĐ…): id file + link; file cần Agent chưa tải
   · op=text {id} · op=blob {id}       — chữ / nguyên file của 1 tài liệu (như botTT57)
   · op=stat   {nos}                   — tiến độ thật từng gói + tự đặt tải phần thiếu (wtauStat_)
   ════════════════════════════════════════════════════════════════════ */
const WTCP = { VER: '1.1', PAGE: 400, GAP: 12, CFG: 1500 };

function wtcpAlts_(q) { return wtS_(q).split('|').map(wtmK_).filter(function (x) { return x.length >= 2; }); }
function wtcpHas_(alts, s) { const k = ' ' + wtmK_(s) + ' '; for (let i = 0; i < alts.length; i++) if (k.indexOf(' ' + alts[i] + ' ') >= 0) return true; return false; }
function wtcpCol_(S, names) { for (let i = 0; i < names.length; i++) { const j = S.head.indexOf(names[i]); if (j >= 0) return j; } return -1; }
/** đọc 1 cột (từ dòng 2) ⇒ mảng giá trị */
function wtcpColVals_(S, j) { return j < 0 || S.last < 2 ? [] : S.sh.getRange(2, j + 1, S.last - 1, 1).getValues().map(function (r) { return r[0]; }); }
/** đọc các dòng (số dòng sheet) theo cụm liền nhau ⇒ [{row, v:[…]}] */
function wtcpRows_(S, rows) {
  const out = []; if (!rows.length) return out;
  rows = rows.slice().sort(function (a, b) { return a - b; });
  let a = rows[0], b = rows[0]; const want = {}; rows.forEach(function (r) { want[r] = 1; });
  const flush = function () { const V = S.sh.getRange(a, 1, b - a + 1, S.lc).getValues(); for (let i = 0; i < V.length; i++) if (want[a + i]) out.push({ row: a + i, v: V[i] }); };
  for (let i = 1; i < rows.length; i++) { if (rows[i] - b <= WTCP.GAP) b = rows[i]; else { flush(); a = b = rows[i]; } }
  flush(); return out;
}
/** v1.1 — tìm dòng bằng TextFinder trên 1 cột (chạy phía Google, không tải cả cột): chứa chuỗi, không phân biệt hoa thường, CÓ phân biệt dấu ⇒ q viết đúng dấu như trên muasamcong */
function wtcpFind_(S, j, texts) {
  const seen = {}, out = [];
  if (j < 0 || S.last < 2) return out;
  const rg = S.sh.getRange(2, j + 1, S.last - 1, 1);
  texts.forEach(function (t) { if (!t || t.length < 2) return; rg.createTextFinder(t).matchCase(false).findAll().forEach(function (c) { const r = c.getRow(); if (!seen[r]) { seen[r] = 1; out.push(r); } }); });
  return out.sort(function (a, b) { return a - b; });
}
function wtcpTexts_(q) { return wtS_(q).split('|').map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 2; }); }
function wtcpPick_(S, names) { const ix = names.map(function (n) { return S.head.indexOf(n); }); return function (v) { return ix.map(function (j) { if (j < 0) return ''; const x = wt57Cell_(v[j]); return typeof x === 'string' && x.length > WTCP.CFG ? x.slice(0, WTCP.CFG) : x; }); }; }
function wtcpIsWin_(kq, wp) { const k = wtmK_(kq); return (/trung/.test(k) && !/khong|truot|loai|huy/.test(k)) || (+wtmNum_(wp) || 0) > 0; }
function wtcpWhy_(s) { const k = wtmK_(s); if (!k) return 'Không ghi lý do'; if (/gia|xep hang|thap hon|cao hon/.test(k)) return 'Giá'; if (/ky thuat|cau hinh|thong so|chat luong|mau/.test(k)) return 'Kỹ thuật'; if (/nang luc|kinh nghiem|doanh thu|hop dong tuong tu/.test(k)) return 'Năng lực, kinh nghiệm'; if (/hop le|bao dam du thau|ho so|tu cach/.test(k)) return 'Hồ sơ, bảo đảm dự thầu'; return 'Khác'; }
function wtcpYear_(bare) { const m = /^IB(\d{2})/.exec(wtS_(bare)); return m ? '20' + m[1] : ''; }

const WTCP_HH = ['Số TBMT', 'Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Tên gói thầu', 'Mã phần/lô', 'Tên phần/lô', 'Nhà thầu trúng thầu', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất',
  'Chủng loại (Models)', 'Xuất xứ', 'Số lưu hành hoặc số giấy phép nhập khẩu', 'Đơn vị tính', 'Khối lượng', 'Đơn giá trúng thầu', 'Thành tiền (đã bao gồm thuế, phí, lệ phí)', 'Cấu hình, tính năng kỹ thuật cơ bản'];
const WTCP_NT = ['Số TBMT', 'Khu vực', 'Tỉnh thành', 'Chủ đầu tư', 'Tên gói thầu', 'Mã phần (lô)', 'Tên phần (lô)', 'Mã số thuế', 'Tên nhà thầu', 'Giá dự thầu', 'Kết quả',
  'Giá dự thầu sau hiệu chỉnh sai lệch thừa (nếu có), giảm giá (nếu có)', 'Điểm kỹ thuật (nếu có)', 'Giá trúng thầu (VND)', 'Lý do không đáp ứng', 'Thời gian thực hiện hợp đồng'];

function wtcpAction_(p) {
  const op = wtS_(p.op) || 'status';
  if (op === 'text' || op === 'blob') return wt57Action_({ op: op, id: p.id, max: p.max, maxMb: p.maxMb });
  if (op === 'stat') return wtauStat_(p);
  const H = wtgOpen_('hh'), N = wtgOpen_('nt');
  if (op === 'status') return { ok: true, v: WTCP.VER, hh: H ? H.last - 1 : 0, nt: N ? N.last - 1 : 0, hhCols: H ? H.head : [], ntCols: N ? N.head : [], merged: PropertiesService.getScriptProperties().getProperty('WT_MG_LAST') || '' };
  const off = Math.max(0, parseInt(p.off, 10) || 0), n = Math.min(WTCP.PAGE, Math.max(1, parseInt(p.n, 10) || WTCP.PAGE));

  if (op === 'brand') {
    const qs = wtcpTexts_(p.q), its = wtcpTexts_(p.item); if (!qs.length) return { ok: false, error: 'Thiếu q (tên hãng, nhiều cách viết cách nhau |).' };
    if (!H || H.last < 2) return { ok: true, total: 0, rows: [] };
    let hit = wtcpFind_(H, wtcpCol_(H, ['Hãng sản xuất']), qs).concat(wtcpFind_(H, wtcpCol_(H, ['Nhãn hiệu']), qs));
    hit = hit.filter(function (r, k, a) { return a.indexOf(r) === k; }).sort(function (a, b) { return a - b; });
    if (its.length) { const ok = {}; wtcpFind_(H, wtcpCol_(H, ['Danh mục hàng hóa']), its).forEach(function (r) { ok[r] = 1; }); hit = hit.filter(function (r) { return ok[r]; }); }
    const pick = wtcpPick_(H, WTCP_HH), part = wtcpRows_(H, hit.slice(off, off + n)).map(function (r) { return pick(r.v); });
    return { ok: true, v: WTCP.VER, q: qs, total: hit.length, off: off, n: part.length, next: off + part.length < hit.length ? off + part.length : 0, cols: WTCP_HH, rows: part,
      note: 'Khớp CHỨA chuỗi (có phân biệt dấu) ở cột hãng / nhãn hiệu; tự bỏ dòng khớp nhầm (vd. "mani" trong "Romania"). Dữ liệu = hàng hóa trúng thầu bot đã tải (chủ yếu từ 2025). Lịch sử 2023 → 10/2026: kho Tender-Result ▸ raw/KQTT.' };
  }

  if (op === 'vendor') {
    const qs = wtcpTexts_(p.q); if (!qs.length) return { ok: false, error: 'Thiếu q (tên nhà thầu viết đúng dấu, nhiều cách viết cách nhau |).' };
    const out = { ok: true, v: WTCP.VER, q: qs, sum: { lots: 0, pkgs: 0, win: 0, lose: 0, unknown: 0, winVnd: 0, bidVnd: 0, why: {}, year: {}, names: {}, mst: {} }, bid: { cols: WTCP_NT, rows: [] }, won: { cols: WTCP_HH.concat(['Nhóm sản phẩm MMH']), rows: [] } };
    const MAXSUM = 6000;   // số dòng tối đa đọc để tóm tắt (nhà thầu rất lớn ⇒ sum.partial)
    if (N && N.last >= 2) {
      const hit = wtcpFind_(N, wtcpCol_(N, ['Tên nhà thầu']), qs), S = out.sum, pk = {};
      const jx = { no: wtcpCol_(N, ['Số TBMT']), key: wtcpCol_(N, ['Khoá']), kq: wtcpCol_(N, ['Kết quả']), wp: wtcpCol_(N, ['Giá trúng thầu (VND)']), bid: wtcpCol_(N, ['Giá dự thầu']), why: wtcpCol_(N, ['Lý do không đáp ứng']), mst: wtcpCol_(N, ['Mã số thuế']), name: wtcpCol_(N, ['Tên nhà thầu']) };
      const g = function (v, k) { return k < 0 ? '' : v[k]; }, pick = wtcpPick_(N, WTCP_NT), all = wtcpRows_(N, hit.slice(0, MAXSUM));
      if (hit.length > MAXSUM) S.partial = 'Tóm tắt tính trên ' + MAXSUM + ' / ' + hit.length + ' phần đầu tiên.';
      all.forEach(function (r) {
        const v = r.v, bare = wtmBare_(g(v, jx.key >= 0 ? jx.key : jx.no)), kq = wtS_(g(v, jx.kq)), win = wtcpIsWin_(kq, g(v, jx.wp)), y = wtcpYear_(bare) || '?';
        S.lots++; pk[bare] = 1; const Y = S.year[y] || (S.year[y] = { lots: 0, win: 0, lose: 0, winVnd: 0 }); Y.lots++;
        S.bidVnd += +wtmNum_(g(v, jx.bid)) || 0;
        const nm = wtS_(g(v, jx.name)); S.names[nm] = (S.names[nm] || 0) + 1; const ms = wtS_(g(v, jx.mst)); if (ms) S.mst[ms] = (S.mst[ms] || 0) + 1;
        if (win) { S.win++; Y.win++; const w = +wtmNum_(g(v, jx.wp)) || 0; S.winVnd += w; Y.winVnd += w; }
        else if (!kq && !wtS_(g(v, jx.why))) S.unknown++;
        else { S.lose++; Y.lose++; const w = wtcpWhy_(wtS_(g(v, jx.why)) || kq); S.why[w] = (S.why[w] || 0) + 1; }
      });
      S.pkgs = Object.keys(pk).length;
      out.bid.total = hit.length; out.bid.rows = all.slice(off, off + n).map(function (r) { return pick(r.v); });
      out.bid.next = off + out.bid.rows.length < Math.min(hit.length, MAXSUM) ? off + out.bid.rows.length : 0;
    }
    if (H && H.last >= 2) {
      const hit = wtcpFind_(H, wtcpCol_(H, ['Nhà thầu trúng thầu']), qs);
      const pick = wtcpPick_(H, WTCP_HH), ji = H.head.indexOf('Danh mục hàng hóa'), jc = H.head.indexOf('Cấu hình, tính năng kỹ thuật cơ bản');
      out.won.total = hit.length;
      out.won.rows = wtcpRows_(H, hit.slice(off, off + n)).map(function (r) {
        let gr = ''; try { gr = wtqClassify_(wtS_(r.v[ji]), wtS_(r.v[jc]).slice(0, 600)).join(', '); } catch (e) {}
        return pick(r.v).concat([gr]);
      });
      out.won.next = off + out.won.rows.length < hit.length ? off + out.won.rows.length : 0;
    }
    out.note = 'q khớp CHỨA chuỗi, có phân biệt dấu (viết tên đúng dấu như trên muasamcong, vd. "Hùng Vĩ|HUNG VI"). sum tính trên các phần nhà thầu đã dự trong dữ liệu bot đã tải (không phải toàn bộ lịch sử muasamcong). bid / won phân trang theo off, n.';
    return out;
  }

  if (op === 'lots' || op === 'files') {
    const raw = Array.isArray(p.nos) ? p.nos : wtS_(p.nos).split(/[,;\s]+/);
    const nos = raw.map(wtmBare_).filter(function (b, i, a) { return /^IB\d{8,12}$/.test(b) && a.indexOf(b) === i; }).slice(0, 40);
    if (!nos.length) return { ok: false, error: 'Thiếu nos (số TBMT, cách dấu phẩy, ≤ 40).' };
    const set = {}; nos.forEach(function (b) { set[b] = 1; });
    if (op === 'files') {
      const out = {};
      wtHits_(wtBook_()).forEach(function (h) {
        const b = wtmBare_(h.no); if (!set[b]) return; const I = h.info || {}, o = out[b] || (out[b] = { inv: h.investor, name: h.name, url: I.url || '', files: [], agent: [] });
        (h.files || []).filter(Boolean).forEach(function (f) { o.files.push({ id: f.id || '', kind: f.kind || '', name: f.name || '', sec: f.sec || '', url: f.url || '' }); });
        (I.agentFiles || []).filter(function (a) { return a && typeof a === 'object' && !a.done; }).forEach(function (a) { o.agent.push({ name: a.name, type: a.type || '', tab: a.tab || '' }); });
      });
      return { ok: true, v: WTCP.VER, nos: nos, pkgs: out, note: 'agent = tài liệu chủ đầu tư đính kèm chưa tải được (cần máy có VNeGP Agent). Đọc chữ: op=text&id= (nhanh) hoặc op=blob&id= (nguyên file, tự pdftotext / OCR).' };
    }
    const scan = function (S, cols) {
      if (!S || S.last < 2) return { cols: cols, rows: [] };
      const jk = wtcpCol_(S, ['Khoá']), jn = wtcpCol_(S, ['Số TBMT']), kv = wtcpColVals_(S, jk >= 0 ? jk : jn), hit = [];
      for (let i = 0; i < kv.length; i++) if (set[wtmBare_(kv[i])]) hit.push(i + 2);
      const pick = wtcpPick_(S, cols); return { cols: cols, total: hit.length, rows: wtcpRows_(S, hit.slice(0, 1500)).map(function (r) { return pick(r.v); }) };
    };
    return { ok: true, v: WTCP.VER, nos: nos, bid: scan(N, WTCP_NT), won: scan(H, WTCP_HH) };
  }
  return { ok: false, error: 'op = status | brand | vendor | lots | files | text | blob | stat' };
}
