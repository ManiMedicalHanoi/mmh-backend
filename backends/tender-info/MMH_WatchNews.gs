/* MMH_WatchNews.gs — 14/12/2026 (người dùng yêu cầu): thông tin mới cho dòng chữ chạy + trang Thông báo của app Tender Result.
   Lệnh: wNews {tk, days} (phiên email công ty, CHỈ ĐỌC) ⇒ nhật ký "KQTT theo từ khoá" (tab Nhật ký tải của file Danh mục & nhật ký):
     runs  = mỗi ngày tải 1 dòng [ngày, số từ khoá, từ ngày nhỏ nhất, đến ngày lớn nhất, dòng mới, [mã nhóm]]
     items = từng lượt [thời gian, từ khoá, từ ngày, đến ngày, dòng mới, [mã nhóm]] (≤ 400, mới trước, bỏ lượt lỗi)
     last  = tóm tắt lượt tải cuối (KQ_LAST) · oldest = từ khoá đang bật có dữ liệu cũ nhất tới ngày nào.
   KQTT mới / gói mới / nghiên cứu đối thủ: app tự lấy từ gói dữ liệu (hsData kind=kq) và mcList — không cần ở đây. Đệm 10 phút. */
const WTNW = { VER: 1, DAYS: 45, MAX: 400, LOOK: 1500 };

function wtnwAction_(p) {
  const days = Math.max(1, Math.min(365, parseInt(p.days, 10) || WTNW.DAYS));
  const c = CacheService.getScriptCache(), ck = 'wtnw_' + WTNW.VER + '_' + days;
  if (!wtTrue_(p.fresh)) { const s = c.get(ck); if (s) { try { const o = JSON.parse(s); o.cached = true; return o; } catch (e) {} } }
  const out = { ok: true, v: WTNW.VER, days: days, runs: [], items: [], last: null, oldest: '', at: wtNow_() };
  let ctrl;
  try { ctrl = kqCtrl_(); } catch (e) { out.error = 'Chưa có file KQTT theo từ khoá'; return out; }
  const K = kqKws_(ctrl), G = {};
  K.forEach(function (k) { G[k.kw] = k.g; });
  out.oldest = K.filter(function (k) { return k.on && k.to; }).map(function (k) { return k.to; }).sort()[0] || '';
  try { out.last = JSON.parse(kqP_().getProperty('KQ_LAST') || 'null'); if (out.last) delete out.last.by; } catch (e) {}
  const sh = kqSh_(ctrl, 'Nhật ký tải'), n = sh.getLastRow() - 1;
  if (n > 0) {
    const m = Math.min(n, WTNW.LOOK), V = sh.getRange(sh.getLastRow() - m + 1, 1, m, 9).getDisplayValues();
    const lim = Utilities.formatDate(new Date(Date.now() - days * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), R = {};
    for (let i = V.length - 1; i >= 0; i--) {
      const r = V[i], at = wtS_(r[0]), kw = wtS_(r[1]);
      if (!at || !kw || /^lỗi/i.test(wtS_(r[8])) || at.slice(0, 10) < lim) continue;
      const add = parseInt(String(r[5]).replace(/\D/g, ''), 10) || 0, g = G[kw] || [], from = kqIso_(r[2]), to = kqIso_(r[3]);
      if (out.items.length < WTNW.MAX) out.items.push([at, kw, from, to, add, g]);
      const d = at.slice(0, 10), o = R[d] || (R[d] = { d: d, kws: {}, from: '', to: '', add: 0, g: {} });
      o.kws[kw] = 1; o.add += add; g.forEach(function (x) { o.g[x] = 1; });
      if (from && (!o.from || from < o.from)) o.from = from;
      if (to && to > o.to) o.to = to;
    }
    out.runs = Object.keys(R).sort().reverse().map(function (d) { const o = R[d]; return [d, Object.keys(o.kws).length, o.from, o.to, o.add, Object.keys(o.g)]; });
  }
  try { const s = JSON.stringify(out); if (s.length < 95000) c.put(ck, s, 600); } catch (e) {}
  return out;
}
