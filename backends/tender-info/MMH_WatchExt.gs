/* ════════════════════════════════════════════════════════════════════
   MMH_WatchExt.gs v1.0 (19/11/2026, người dùng: bộ cài máy Agent (.bat + Python) bị Kaspersky chặn là mã độc, cài phức tạp)
   TIỆN ÍCH CHROME / EDGE "MMH Tải hồ sơ thầu" (Tender-Result/theo-doi/tien-ich/) thay máy tải Python + bot cần token GitHub:
   - Không cài chương trình, không khoá bot: tiện ích lấy PHIÊN EMAIL (mmh_tk) khi người dùng mở app Theo dõi gói thầu.
   - Mỗi phút hỏi botHello ⇒ có gói Chờ tải ⇒ mở muasamcong trong 1 cửa sổ thu nhỏ của chính trình duyệt, làm đúng như bot GitHub
     (botNext ⇒ botFile ⇒ botDone); VNeGP Client Agent đang chạy ⇒ tải luôn file "cần Agent" (trang muasamcong gọi Agent như người bấm),
     và tải nốt file "cần Agent" của gói cũ (botAgentList ⇒ botAgentPut).
   Lệnh được dùng bằng phiên email: WTX.ACTIONS (không có botRequeue / botMerge / botNames…). Tên trong nhật ký: "Tiện ích · <PIC>".
   Trạng thái từng máy: Script Property WT_EXT = { "<tên>": {at, agent, v, job} } ⇒ wBoot.ext.
   ════════════════════════════════════════════════════════════════════ */
const WTX = { ACTIONS: ['botHello', 'botNext', 'botFile', 'botDone', 'botAgentList', 'botAgentPut', 'botKqtt'], KEEP_MIN: 60 * 24 * 14 };

function wtxName_(me, p) {
  const dev = wtS_(p.dev).replace(/[^\w .\-À-ỹ]/g, '').slice(0, 24);
  return ('Tiện ích · ' + (me.pic || me.local) + (dev ? ' (' + dev + ')' : '')).slice(0, 60);
}

/** nhịp tim của tiện ích (mỗi 1–2 phút): ghi trạng thái máy + trả số việc đang chờ */
function wtxHello_(p) {
  const P = PropertiesService.getScriptProperties(), name = wtS_(p.bot), now = wtNow_();
  let all = {};
  try { all = JSON.parse(P.getProperty('WT_EXT') || '{}') || {}; } catch (e) { all = {}; }
  Object.keys(all).forEach(function (k) { if (wtaAge_(all[k].at) > WTX.KEEP_MIN) delete all[k]; });
  all[name] = { at: now, agent: wtTrue_(p.agent) ? 1 : 0, v: wtS_(p.v).slice(0, 10), job: wtS_(p.job).slice(0, 80) };
  P.setProperty('WT_EXT', JSON.stringify(all));
  if (wtTrue_(p.agent)) wtaSeen_({ worker: name, agent: 1 });   // app cũ đọc boot.agw
  const c = CacheService.getScriptCache();
  let q = null;
  try { q = JSON.parse(c.get('wtx_q') || 'null'); } catch (e) {}
  if (!q) {
    // 20/12/2026: số gói chờ đếm từ chỉ mục hàng chờ (MMH_WatchQueue.gs); số file "cần Agent" phải đọc cả sheet ⇒ đệm riêng 5 phút
    // (trước: mỗi 30 giây đọc cả 17.000 dòng khi có 1 máy bật tiện ích)
    const off = PropertiesService.getScriptProperties().getProperty('WT_QI_OFF') === '1';
    let ag = parseInt(c.get('wtx_ag'), 10), H = null;
    if (isNaN(ag) || off) {
      H = wtHits_(wtBook_()); ag = 0;
      H.forEach(function (h) { ((h.info || {}).agentFiles || []).forEach(function (a) { if (wtaLeft_(a)) ag++; }); });
      ag += lrAgentN_();   // tệp yêu cầu làm rõ HSMT
      try { c.put('wtx_ag', String(ag), 300); } catch (e) {}
    }
    q = { n: H ? wtBotEligible_(H).length : wtqiFor_(null, false, '').e.filter(function (e) { return wtqiElig_(e, false, Date.now()); }).length, ag: ag };
    try { c.put('wtx_q', JSON.stringify(q), 30); } catch (e) {}
  }
  return { ok: true, v: WT.VER, n: q.n, ag: q.ag, me: (p._ext || {}).pic || '' };
}

/** cho app: các máy đang bật tiện ích (≤ 3 phút) */
function wtxStatus_() {
  let all = {};
  try { all = JSON.parse(PropertiesService.getScriptProperties().getProperty('WT_EXT') || '{}') || {}; } catch (e) {}
  return Object.keys(all).map(function (k) { const x = all[k]; return { name: k, at: x.at, min: Math.round(wtaAge_(x.at)), agent: !!x.agent, v: x.v || '', job: x.job || '' }; })
    .sort(function (a, b) { return a.min - b.min; });
}


/* 02/12/2026 — botExtDiag (CHỈ khoá bot, CHỈ ĐỌC): tiện ích có đang chạy, file "cần Agent" đã tải / còn lỗi gì.
   workflow "Theo dõi gói thầu — tải hàng loạt" mode ext (ô re = "hours=24"). Không trả tên khách / số điện thoại. */
function wtxDiag_(p) {
  const hrs = Math.max(1, +p.hours || 24), ss = wtBook_(), H = wtHits_(ss);
  const st = { pending: 0, done: 0, doneRecent: 0, netErr: 0, fileErr: 0, outOfTries: 0, noFid: 0, skipKq: 0, byKind: {} }, errs = {}, recent = [], fails = [];
  H.forEach(function (h) {
    ((h.info || {}).agentFiles || []).forEach(function (a) {
      if (!a || typeof a !== 'object') return;
      const age = wtaAge_(a.at) / 60;
      if (a.done) { st.done++; if (age <= hrs) { st.doneRecent++; if (recent.length < 40) recent.push({ no: h.no, name: a.name, at: a.at || '' }); } return; }
      if (!a.fileId) { st.noFid++; return; }
      if (!wtaNeed_(a)) { st.skipKq++; return; }   // QĐ / báo cáo của kết quả: không tải (13/12/2026)
      if (wtaLeft_(a)) { st.pending++; const kk = h.type + '·' + (a.tab || '?'); st.byKind[kk] = (st.byKind[kk] || 0) + 1; } else st.outOfTries++;
      if (a.lastErr) {
        const net = WTA_NET_RE.test(a.lastErr); if (net) st.netErr++; else st.fileErr++;
        const k = String(a.lastErr).replace(/\d+/g, '#').slice(0, 90); errs[k] = (errs[k] || 0) + 1;
        if (age <= hrs && fails.length < 30) fails.push({ no: h.no, name: a.name, at: a.at || '', tries: +a.tries || 0, net: +a.net || 0, err: String(a.lastErr).slice(0, 120) });
      }
    });
  });
  const log = [];
  try {
    const sh = wtSheet_(ss, WT.SH_L, WT.HL), last = sh.getLastRow(), n = Math.min(600, Math.max(0, last - 1));
    if (n) sh.getRange(last - n + 1, 1, n, 6).getValues().forEach(function (r) {
      const t = wtTs_(r[0]);
      if (/Tiện ích|Máy tải Agent/i.test(wtS_(r[1])) && wtaAge_(t) / 60 <= hrs) log.push([t, wtS_(r[1]), wtS_(r[3]), wtS_(r[4]), wtS_(r[5]).slice(0, 140)]);
    });
  } catch (e) { log.push(['', 'lỗi đọc nhật ký', '', '', String(e.message || e)]); }
  return { ok: true, hours: hrs, ext: wtxStatus_(), agw: wtaStatus_(), files: st, errTypes: errs, doneRecent: recent, failRecent: fails, log: log.slice(-60) };
}
