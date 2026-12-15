/**
 * MMH Partner Quiz v1.2 (17/11/2026, người dùng yêu cầu): pqBoardAll = bảng xếp hạng chung (Phần 1 · Phần 2 · tổng 2 phần) cho trang
 *   quiz/doi-tac/?v=top (ai có link đều xem, không trả SĐT); tab "TỔNG HỢP" trong Sheet kết quả (pqSummary_: tình hình chung, top 10 từng phần,
 *   xếp hạng chung, theo đại lý / NPP) — ghi lại sau mỗi lượt (≤ 1 lần / 45 giây; lượt bị bỏ qua được ghi bù khi trang xếp hạng hỏi), pqDiag &sum=1 ghi ngay.
 * v1.1 (17/11/2026; v1.1: đạt từ 6/10 câu, câu góp ý sản phẩm KHÔNG tính điểm pqFeedback, top 3 mỗi phần nhận túi cói — người dùng yêu cầu)
 * v1.0 (16/11/2026) — bài kiểm tra kiểu Kahoot cho đối tác (NPP, đại lý) sau 2 bài đào tạo nha khoa.
 * Trang riêng của MMH (không dùng Kahoot vì Kahoot không bắt nhập thông tin + SĐT trước khi làm — người dùng yêu cầu):
 *   GitHub Pages MMH-Survey/training-quiz/doi-tac/?b=<mã bài>   (mã QR ở cuối video trỏ tới đây)
 *   GitHub Pages MMH-Survey/training-quiz/doi-tac/?b=<mã bài>&v=board   (màn xếp hạng chiếu lên TV khi đào tạo trực tiếp)
 * Lệnh công khai (fetch POST text/plain, không cookie, không khoá):
 *   pqMeta   {b}                                        ⇒ {title, sub, n, perQ, pass}
 *   pqStart  {b, info:{name, dealer, phone, agree}}     ⇒ {tk, n, perQ, q} — rút n câu rải đều chương, trộn thứ tự đáp án
 *   pqAnswer {tk, i, pick (0..3, -1 = hết giờ), ms}     ⇒ {right, correct, x, pts, score, next | fin}
 *   pqBoard  {b}                                        ⇒ {players, attempts, today, top[10]} (không trả SĐT)
 *   pqTopic {tk, picks[], other}                        ⇒ {ok} — câu cuối: chủ đề đào tạo tiếp theo (bài có next[]), tab CHỦ ĐỀ ĐÀO TẠO TIẾP THEO
 *   pqEval {tk, scores{tiêu chí: 1–5}, other}           ⇒ {ok} — đánh giá buổi đào tạo chấm điểm 1–5 từng tiêu chí (bài có eval[]), trước câu chủ đề, tab ĐÁNH GIÁ BUỔI ĐÀO TẠO
 *   pqFeedback {tk, text}                               ⇒ {ok} — góp ý tự do về sản phẩm sau khi làm xong (không tính điểm), ghi cột "Góp ý sản phẩm"
 * Lệnh có khoá: pqDiag {key, b} ⇒ số lượt, link Sheet kết quả.
 * Đáp án đúng KHÔNG gửi xuống trước khi trả lời; máy chủ tự đo thời gian từng câu (CacheService, 2 giờ / lượt).
 * Điểm: đúng = 500 + tới 500 theo thời gian còn lại (tối đa 1.000 / câu); sai / hết giờ = 0. Đạt khi đúng ≥ pass.
 * v1.5 (21/11/2026, người dùng yêu cầu): top 5 mỗi bài (đạt từ pass) nhận túi cói — bank prizeN (mặc định 3), trả prizeN ở pqMeta / pqBoard / pqBoardAll, tab TỔNG HỢP đánh dấu theo prizeN.
 * v1.4 (21/11/2026, người dùng yêu cầu): kết quả theo NPP — Sheet kết quả có tab cố định Meci · SPI · Nam Dũng · Việt Thái (PQ_OUT.TABS), cột đầu "Ngày đào tạo".
 *   Bài có out = [{ npp, date, to? }] (MMH_PartnerQuizBank.gs) ⇒ mỗi lượt / góp ý ghi thêm vào tab NPP của buổi tương ứng (pqOutSync_, chép lượt còn thiếu theo Mã lượt).
 *   Tab KET_QUA + TỔNG HỢP giữ nguyên (nguồn xếp hạng). pqDiag &out=1 ⇒ pqOutInit_: tạo đủ tab, xoá tab tạm rỗng, chép lại mọi bài; lỗi ⇒ Script Property PQ_OUT_ERR.
 * Kết quả: Google Sheet "MMH · Bài kiểm tra đối tác · Kết quả" (thư mục SV.FOLDER, tab KET_QUA) + email tóm tắt mỗi lượt
 * về chủ thư mục (= tài khoản chạy máy chủ; đổi bằng Script Property PQ_NOTIFY, "-" = tắt email). Ngân hàng câu hỏi: MMH_PartnerQuizBank.gs.
 */
var PQ = { VER: '1.8', SUM_TAB: 'TỔNG HỢP', BOOK_PROP: 'PQ_BOOK', BOOK: 'MMH · Bài kiểm tra đối tác · Kết quả', TAB: 'KET_QUA', FB: 3500, TTL: 7200,
  PAGE: 'https://manimedicalhanoi.github.io/MMH-Survey/training-quiz/doi-tac/',
  HEAD: ['Thời gian nộp', 'Mã bài', 'Bài', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại', 'Số câu đúng', 'Số câu', 'Điểm', 'Đạt', 'Thời gian làm (giây)', 'Chi tiết', 'Mã lượt', 'Góp ý sản phẩm (không tính điểm)'] };

function pqRoute_(a, p) {
  if (a === 'pqMeta') return pqMeta_(p.b);
  if (a === 'pqStart') return pqStart_(p.b, p.info || {});
  if (a === 'pqAnswer') return pqAnswer_(p.tk, Number(p.i), Number(p.pick), Number(p.ms));
  if (a === 'pqBoard') return pqBoard_(p.b);
  if (a === 'pqBoardAll') return pqBoardAll_();
  if (a === 'pqFeedback') return pqFeedback_(p.tk, p.text);
  if (a === 'pqTopic') return pqTopic_(p.tk, p.picks, p.other);
  if (a === 'pqEval') return pqEval_(p.tk, p.scores, p.other);
  return { ok: false, error: 'ACTION' };
}

function pqQuiz_(b) { return (typeof PQ_BANK !== 'undefined' && PQ_BANK[String(b || '')]) || null; }

function pqMeta_(b) {
  var z = pqQuiz_(b);
  if (!z) return { ok: false, code: 'QUIZ', error: 'Link bài kiểm tra không đúng.' };
  return { ok: true, v: PQ.VER, b: b, title: z.title, sub: z.sub, n: z.n, perQ: z.perQ, pass: z.pass, prize: z.prize || '', prizeN: z.prizeN || 3, bank: z.qs.length,
    next: z.next || [], eval: z.eval || [], once: !!z.once };
}

function pqShuffle_(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

/* rút n câu rải đều theo chương (vòng tròn qua các chương), rồi xếp theo chương cho mạch bài */
function pqDraw_(z) {
  var g = {};
  z.qs.forEach(function (q, i) { (g[q.c] = g[q.c] || []).push(i); });
  var keys = pqShuffle_(Object.keys(g)); keys.forEach(function (k) { pqShuffle_(g[k]); });
  var out = [], n = Math.min(z.n, z.qs.length);
  while (out.length < n) {
    var moved = false;
    for (var k = 0; k < keys.length && out.length < n; k++) { var l = g[keys[k]]; if (l.length) { out.push(l.pop()); moved = true; } }
    if (!moved) break;
  }
  return out.sort(function (x, y) { return (z.qs[x].c - z.qs[y].c) || (x - y); });
}

function pqPhone_(s) {
  var d = String(s || '').replace(/\D/g, '');
  if (/^84\d{9}$/.test(d)) d = '0' + d.slice(2);
  return /^0\d{9}$/.test(d) ? d : '';
}
function pqClean_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 80); }

function pqSessGet_(tk) {
  if (!/^[a-z0-9]{16,40}$/.test(String(tk || ''))) return null;
  var s = CacheService.getScriptCache().get('pq_s_' + tk);
  return s ? JSON.parse(s) : null;
}
function pqSessPut_(s) { CacheService.getScriptCache().put('pq_s_' + s.tk, JSON.stringify(s), PQ.TTL); }

function pqPub_(z, s, i) {
  var q = z.qs[s.ids[i]], perm = s.perm[i];
  return { i: i, q: q.q, o: perm.map(function (k) { return q.o[k]; }) };
}

function pqStart_(b, info) {
  var z = pqQuiz_(b);
  if (!z) return { ok: false, code: 'QUIZ', error: 'Link bài kiểm tra không đúng.' };
  var name = pqClean_(info.name, 60), dealer = pqClean_(info.dealer, 80), phone = pqPhone_(info.phone);
  if (name.length < 2) return { ok: false, code: 'NAME', error: 'Vui lòng nhập họ tên.' };
  if (dealer.length < 2) return { ok: false, code: 'DEALER', error: 'Vui lòng nhập tên đại lý / nhà phân phối.' };
  if (!phone) return { ok: false, code: 'PHONE', error: 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).' };
  if (!info.agree) return { ok: false, code: 'AGREE', error: 'Vui lòng tick đồng ý trước khi làm bài.' };
  // bài có once: mỗi số điện thoại chỉ làm 1 lần (v1.6, 14/12/2026)
  if (z.once && pqRows_(b).some(function (r) { return r.phone === phone; }))
    return { ok: false, code: 'ONCE', error: 'Số điện thoại này đã làm bài. Mỗi số điện thoại chỉ làm bài 1 lần.' };
  var ids = pqDraw_(z);
  var s = { tk: Utilities.getUuid().replace(/-/g, '').slice(0, 24), b: b, name: name, dealer: dealer, phone: phone,
    ids: ids, perm: ids.map(function () { return pqShuffle_([0, 1, 2, 3]); }), i: 0, at: Date.now(), t0: Date.now(),
    score: 0, right: 0, det: [], last: null, fin: null };
  pqSessPut_(s);
  return { ok: true, tk: s.tk, n: ids.length, perQ: z.perQ, pass: z.pass, title: z.title, q: pqPub_(z, s, 0) };
}

function pqAnswer_(tk, i, pick, cms) {
  var s = pqSessGet_(tk);
  if (!s) return { ok: false, code: 'EXPIRED', error: 'Lượt làm bài đã hết hạn. Vui lòng bắt đầu lại.' };
  var z = pqQuiz_(s.b);
  if (s.last && s.last.i === i) return s.last;                       // gửi lại cùng câu (mạng chập chờn) ⇒ trả kết quả cũ
  if (s.fin) return { ok: false, code: 'DONE', fin: s.fin };
  if (i !== s.i) return { ok: false, code: 'ORDER', i: s.i, q: pqPub_(z, s, s.i) };
  var now = Date.now(), limit = z.perQ * 1000, srv = Math.max(0, now - s.at);
  var ms = isFinite(cms) ? Math.min(Math.max(cms, Math.max(0, srv - 6000)), srv) : srv;
  var q = z.qs[s.ids[i]], perm = s.perm[i];
  var late = ms > limit + 1000, picked = (isFinite(pick) && pick >= 0 && pick < 4 && !late) ? perm[pick] : -1;
  var right = picked === q.a;
  var pts = right ? Math.round(1000 * (1 - Math.min(ms, limit) / limit / 2)) : 0;
  s.score += pts; if (right) s.right++;
  s.det.push((i + 1) + ':' + (picked < 0 ? '-' : 'ABCD'.charAt(picked)) + (right ? '✓' : '✗') + Math.round(ms / 100) / 10 + 's');
  var r = { ok: true, i: i, right: right, timeout: picked < 0, pick: isFinite(pick) ? pick : -1, correct: perm.indexOf(q.a), x: q.x,
    pts: pts, score: s.score, nRight: s.right, n: s.ids.length, wait: PQ.FB };
  s.i++;
  if (s.i < s.ids.length) { r.next = pqPub_(z, s, s.i); s.at = now + PQ.FB; }
  else { s.fin = pqFinish_(z, s); r.fin = s.fin; }
  s.last = r;
  pqSessPut_(s);
  return r;
}

/* ---------- Sheet kết quả + xếp hạng ---------- */
function pqBook_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty(PQ.BOOK_PROP), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (x) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(PQ.BOOK);
    var sh = ss.getSheets()[0].setName(PQ.TAB);
    sh.appendRow(PQ.HEAD); sh.setFrozenRows(1); sh.getRange(1, 1, 1, PQ.HEAD.length).setFontWeight('bold');
    P.setProperty(PQ.BOOK_PROP, ss.getId());
    try { DriveApp.getFileById(ss.getId()).moveTo(svFolder_()); } catch (x) {}
  }
  return ss;
}
function pqSheet_() { var ss = pqBook_(); return ss.getSheetByName(PQ.TAB) || ss.getSheets()[0]; }

function pqRows_(b) {
  var c = CacheService.getScriptCache(), k = 'pq_rows_' + b, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  var sh = pqSheet_(), last = sh.getLastRow(), out = [];
  if (last > 1) {
    sh.getRange(2, 1, last - 1, 11).getValues().forEach(function (r) {
      if (String(r[1]) !== b) return;
      out.push({ at: r[0] instanceof Date ? r[0].getTime() : 0, name: String(r[3]), dealer: String(r[4]), phone: String(r[5]).replace(/\D/g, ''),
        right: Number(r[6]) || 0, n: Number(r[7]) || 0, score: Number(r[8]) || 0, sec: Number(r[10]) || 0 });
    });
  }
  try { c.put(k, JSON.stringify(out), 300); } catch (x) {}
  return out;
}

/* lượt điểm cao nhất của mỗi SĐT; hoà điểm ⇒ làm nhanh hơn xếp trên */
function pqBest_(rows) {
  var m = {};
  rows.forEach(function (r) {
    var o = m[r.phone];
    if (!o || r.score > o.score || (r.score === o.score && r.sec < o.sec)) m[r.phone] = r;
  });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return (y.score - x.score) || (x.sec - y.sec) || (x.at - y.at); });
}

function pqTop_(best) { return best.slice(0, 10).map(function (r, i) { return { rank: i + 1, name: r.name, dealer: r.dealer, score: r.score, right: r.right, n: r.n }; }); }

function pqFinish_(z, s) {
  var now = new Date(), sec = Math.round((now.getTime() - s.t0) / 1000), passed = s.right >= z.pass;
  var row = [now, s.b, z.title, s.name, s.dealer, "'" + s.phone, s.right, s.ids.length, s.score, passed ? 'Đạt' : 'Chưa đạt', sec, s.det.join(' · '), s.tk];
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var rows;
  try {
    pqSheet_().appendRow(row);
    CacheService.getScriptCache().removeAll(['pq_rows_' + s.b, 'pq_board_' + s.b, 'pq_all']);
    PropertiesService.getScriptProperties().setProperty('PQ_SUM_DIRTY', String(Date.now()));
    rows = pqRows_(s.b);
  } finally { lock.releaseLock(); }
  var best = pqBest_(rows), rank = 0;
  for (var i = 0; i < best.length; i++) if (best[i].phone === s.phone) { rank = i + 1; break; }
  var mine = rank ? best[rank - 1] : null;
  var fin = { score: s.score, nRight: s.right, n: s.ids.length, pass: z.pass, passed: passed, sec: sec, rank: rank, players: best.length,
    best: mine ? mine.score : s.score, top: pqTop_(best) };
  try { pqMail_(z, s, fin); } catch (x) {}
  try { pqOutSync_(s.b); } catch (x) {}
  try { pqSumMaybe_(); } catch (x) {}
  return fin;
}

function pqNotify_() {
  var P = PropertiesService.getScriptProperties(), m = P.getProperty('PQ_NOTIFY');
  if (m) return m === '-' ? '' : m;
  try { m = svFolder_().getOwner().getEmail(); } catch (x) { m = ''; }
  if (m) P.setProperty('PQ_NOTIFY', m);
  return m;
}

function pqMail_(z, s, fin) {
  var to = pqNotify_(); if (!to) return;
  var url = ''; try { url = pqBook_().getUrl(); } catch (x) {}
  var body = ['Một lượt làm bài kiểm tra đối tác vừa hoàn thành.', '',
    'Bài: ' + z.title,
    'Họ tên: ' + s.name,
    'Đại lý / NPP: ' + s.dealer,
    'Số điện thoại: ' + s.phone,
    'Kết quả: ' + fin.nRight + '/' + fin.n + ' câu đúng · ' + fin.score + ' điểm · ' + (fin.passed ? 'Đạt' : 'Chưa đạt'),
    'Thời gian làm: ' + fin.sec + ' giây',
    'Hạng hiện tại: ' + fin.rank + ' / ' + fin.players + ' người', '',
    'File tổng hợp kết quả: ' + url,
    'Màn xếp hạng: ' + PQ.PAGE + '?b=' + encodeURIComponent(s.b) + '&v=board', '',
    'Email tự động từ hệ thống bài kiểm tra MMH.'].join('\n');
  mmhMail_({ to: to, subject: '[Bài kiểm tra đối tác] ' + s.name + ' · ' + s.dealer + ' · ' + fin.nRight + '/' + fin.n + ' · ' + (fin.passed ? 'Đạt' : 'Chưa đạt'), body: body });
}

function pqBoard_(b) {
  var z = pqQuiz_(b);
  if (!z) return { ok: false, code: 'QUIZ', error: 'Link bài kiểm tra không đúng.' };
  var c = CacheService.getScriptCache(), k = 'pq_board_' + b, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  try { pqSumMaybe_(); } catch (x) {}
  var rows = pqRows_(b), best = pqBest_(rows);
  var d0 = new Date(); d0.setHours(0, 0, 0, 0);
  var o = { ok: true, b: b, title: z.title, sub: z.sub, n: z.n, pass: z.pass, prizeN: z.prizeN || 3, players: best.length, attempts: rows.length,
    today: rows.filter(function (r) { return r.at >= d0.getTime(); }).length,
    passed: best.filter(function (r) { return r.right >= z.pass; }).length, top: pqTop_(best), at: Date.now() };
  try { c.put(k, JSON.stringify(o), 6); } catch (x) {}
  return o;
}

/* góp ý tự do về sản phẩm (không tính điểm) — chỉ sau khi làm xong lượt; gửi lại ⇒ ghi đè */
function pqFeedback_(tk, text) {
  var s = pqSessGet_(tk);
  if (!s || !s.fin) return { ok: false, code: 'EXPIRED', error: 'Lượt làm bài đã hết hạn.' };
  var t = String(text == null ? '' : text).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').trim().slice(0, 1500);
  if (t.length < 2) return { ok: false, code: 'EMPTY', error: 'Vui lòng nhập góp ý.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var row = 0;
  try {
    var sh = pqSheet_(), col = PQ.HEAD.length, last = sh.getLastRow();
    if (!sh.getRange(1, col).getValue()) sh.getRange(1, col).setValue(PQ.HEAD[col - 1]).setFontWeight('bold');
    var from = Math.max(2, last - 1500);
    if (last >= from) {
      var ids = sh.getRange(from, 13, last - from + 1, 1).getValues();
      for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === s.tk) { row = from + i; break; }
    }
    if (row) sh.getRange(row, col).setValue("'" + t);
  } finally { lock.releaseLock(); }
  if (!row) return { ok: false, code: 'ROW', error: 'Chưa tìm thấy kết quả của lượt này.' };
  try { pqOutSync_(s.b); } catch (x) {}
  try {
    var to = pqNotify_(), z = pqQuiz_(s.b);
    if (to) mmhMail_({ to: to, subject: '[Góp ý sản phẩm] ' + s.name + ' · ' + s.dealer, body: ['Góp ý sau bài kiểm tra đối tác (không tính điểm).', '',
      'Bài: ' + (z ? z.title : s.b), 'Họ tên: ' + s.name, 'Đại lý / NPP: ' + s.dealer, 'Số điện thoại: ' + s.phone, '', 'Góp ý:', t, '',
      'Email tự động từ hệ thống bài kiểm tra MMH.'].join('\n') });
  } catch (x) {}
  return { ok: true };
}

/* chủ đề đào tạo tiếp theo (v1.6, 14/12/2026): câu cuối không tính điểm, chọn nhiều + "khác"; tab riêng PQ.TOPIC_TAB, 1 dòng / lượt (gửi lại ⇒ ghi đè) */
PQ.TOPIC_TAB = 'CHỦ ĐỀ ĐÀO TẠO TIẾP THEO';
PQ.TOPIC_HEAD = ['Thời gian', 'Mã bài', 'Bài', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại', 'Chủ đề chọn', 'Sản phẩm khác', 'Mã lượt'];
/* đánh giá buổi đào tạo (v1.7, 15/12/2026): cùng cách ghi, tab riêng PQ.EVAL_TAB */
PQ.EVAL_TAB = 'ĐÁNH GIÁ BUỔI ĐÀO TẠO';
PQ.EVAL_HEAD = ['Thời gian', 'Mã bài', 'Bài', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại', 'Đánh giá chọn', 'Ý kiến khác', 'Mã lượt'];
function pqTopic_(tk, picks, other, kind) {
  var ev = kind === 'eval';
  var s = pqSessGet_(tk);
  if (!s || !s.fin) return { ok: false, code: 'EXPIRED', error: 'Lượt làm bài đã hết hạn.' };
  var z = pqQuiz_(s.b), list = z ? (ev ? z.eval : z.next) : null;
  if (!list || !list.length) return { ok: false, code: 'QUIZ', error: ev ? 'Bài này không có câu đánh giá.' : 'Bài này không có câu hỏi chủ đề.' };
  if (typeof picks === 'string') { try { picks = JSON.parse(picks); } catch (x) { picks = [picks]; } }
  picks = (Array.isArray(picks) ? picks : []).map(String).filter(function (t) { return list.indexOf(t) >= 0; });
  var o = String(other == null ? '' : other).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 300);
  if (!picks.length && o.length < 2) return { ok: false, code: 'EMPTY', error: ev ? 'Vui lòng chọn ít nhất 1 ý.' : 'Vui lòng chọn ít nhất 1 chủ đề.' };
  var tab = ev ? PQ.EVAL_TAB : PQ.TOPIC_TAB, head = ev ? PQ.EVAL_HEAD : PQ.TOPIC_HEAD;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss = pqBook_(), sh = ss.getSheetByName(tab);
    if (!sh) { sh = ss.insertSheet(tab); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
    var row = [new Date(), s.b, z.title, s.name, s.dealer, "'" + s.phone, picks.join(' · '), o ? "'" + o : '', s.tk];
    var last = sh.getLastRow(), at = 0;
    if (last > 1) { var ids = sh.getRange(2, 9, last - 1, 1).getValues(); for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === s.tk) { at = i + 2; break; } }
    if (at) sh.getRange(at, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* đánh giá buổi đào tạo chấm điểm (v1.8, 15/12/2026, người dùng yêu cầu): mỗi tiêu chí 1–5, cột theo tên tiêu chí (tiêu chí mới ⇒ thêm cột cuối),
   1 dòng / lượt (gửi lại ⇒ ghi đè theo Mã lượt). Tab cũ kiểu "Đánh giá chọn" (v1.7) ⇒ đổi tên giữ lại. */
PQ.EVAL_BASE = ['Thời gian', 'Mã bài', 'Bài', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại', 'Mã lượt', 'Điểm trung bình', 'Ý kiến khác'];
function pqEval_(tk, scores, other) {
  var s = pqSessGet_(tk);
  if (!s || !s.fin) return { ok: false, code: 'EXPIRED', error: 'Lượt làm bài đã hết hạn.' };
  var z = pqQuiz_(s.b), list = z && z.eval;
  if (!list || !list.length) return { ok: false, code: 'QUIZ', error: 'Bài này không có câu đánh giá.' };
  if (typeof scores === 'string') { try { scores = JSON.parse(scores); } catch (x) { scores = {}; } }
  scores = scores && typeof scores === 'object' ? scores : {};
  var sc = {}, n = 0, sum = 0;
  list.forEach(function (t) { var v = Math.round(Number(scores[t])); if (v >= 1 && v <= 5) { sc[t] = v; n++; sum += v; } });
  if (n < list.length) return { ok: false, code: 'EMPTY', error: 'Vui lòng chấm điểm đủ ' + list.length + ' tiêu chí.' };
  var o = String(other == null ? '' : other).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 500);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss = pqBook_(), sh = ss.getSheetByName(PQ.EVAL_TAB);
    if (sh && String(sh.getRange(1, 7).getValue()) !== 'Mã lượt') { sh.setName(PQ.EVAL_TAB + ' (cũ)'); sh = null; }
    if (!sh) { sh = ss.insertSheet(PQ.EVAL_TAB); sh.getRange(1, 1, 1, PQ.EVAL_BASE.length).setValues([PQ.EVAL_BASE]); sh.setFrozenRows(1); }
    var lc = Math.max(sh.getLastColumn(), PQ.EVAL_BASE.length), head = sh.getRange(1, 1, 1, lc).getValues()[0].map(String);
    list.forEach(function (t) { if (head.indexOf(t) < 0) { head.push(t); sh.getRange(1, head.length).setValue(t); } });
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setWrap(true);
    var row = head.map(function () { return ''; });
    row[0] = new Date(); row[1] = s.b; row[2] = z.title; row[3] = s.name; row[4] = s.dealer; row[5] = "'" + s.phone; row[6] = s.tk;
    row[7] = Math.round(sum / n * 100) / 100; row[8] = o ? "'" + o : '';
    list.forEach(function (t) { row[head.indexOf(t)] = sc[t]; });
    var last = sh.getLastRow(), at = 0;
    if (last > 1) { var ids = sh.getRange(2, 7, last - 1, 1).getValues(); for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === s.tk) { at = i + 2; break; } }
    if (at) sh.getRange(at, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true, avg: Math.round(sum / n * 100) / 100 };
}

/* ---------- bảng xếp hạng chung (trang ?v=top) ---------- */
function pqAll_() {
  var parts = [], people = {}, order = Object.keys(PQ_BANK);
  order.forEach(function (b, pi) {
    var z = PQ_BANK[b], rows = pqRows_(b), best = pqBest_(rows);
    parts.push({ b: b, title: z.title, sub: z.sub, n: z.n, pass: z.pass, prize: z.prize || '', prizeN: z.prizeN || 3, rows: rows, best: best });
    best.forEach(function (r) {
      var o = people[r.phone] || (people[r.phone] = { phone: r.phone, name: r.name, dealer: r.dealer, at: 0, sc: {}, rt: {}, sec: 0 });
      if (r.at >= o.at) { o.at = r.at; o.name = r.name; o.dealer = r.dealer; }
      o.sc[b] = r.score; o.rt[b] = r.right; o.sec += r.sec;
    });
  });
  var all = Object.keys(people).map(function (k) {
    var o = people[k]; o.total = order.reduce(function (t, b) { return t + (o.sc[b] || 0); }, 0); o.done = Object.keys(o.sc).length; return o;
  }).sort(function (x, y) { return (y.total - x.total) || (y.done - x.done) || (x.sec - y.sec); });
  return { order: order, parts: parts, all: all };
}

function pqBoardAll_() {
  var c = CacheService.getScriptCache(), hit = c.get('pq_all');
  try { pqSumMaybe_(); } catch (x) {}
  if (hit) return JSON.parse(hit);
  var A = pqAll_(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
  var o = { ok: true, v: PQ.VER, at: Date.now(), players: A.all.length,
    parts: A.parts.map(function (p) {
      return { b: p.b, title: p.title, sub: p.sub, n: p.n, pass: p.pass, prize: p.prize, prizeN: p.prizeN, players: p.best.length, attempts: p.rows.length,
        today: p.rows.filter(function (r) { return r.at >= d0.getTime(); }).length,
        passed: p.best.filter(function (r) { return r.right >= p.pass; }).length, top: pqTop_(p.best) };
    }),
    overall: A.all.slice(0, 15).map(function (o, i) {
      return { rank: i + 1, name: o.name, dealer: o.dealer, total: o.total, done: o.done,
        sc: A.order.map(function (b) { return o.sc[b] == null ? null : o.sc[b]; }) };
    }) };
  try { c.put('pq_all', JSON.stringify(o), 8); } catch (x) {}
  return o;
}

/* ---------- tab TỔNG HỢP trong Sheet kết quả ---------- */
function pqSumMaybe_() {
  var P = PropertiesService.getScriptProperties();
  var dirty = Number(P.getProperty('PQ_SUM_DIRTY') || 0), done = Number(P.getProperty('PQ_SUM_AT') || 0);
  if (!dirty || dirty <= done) return false;
  var c = CacheService.getScriptCache();
  if (c.get('pq_sum_busy')) return false;
  c.put('pq_sum_busy', '1', 45);
  pqSummary_();
  return true;
}

function pqPart_(p) { return String(p.sub || p.b).replace(/^Bài kiểm tra · /, ''); }

function pqSummary_() {
  var P = PropertiesService.getScriptProperties(), t0 = Date.now();
  CacheService.getScriptCache().removeAll(Object.keys(PQ_BANK).map(function (b) { return 'pq_rows_' + b; }));
  var A = pqAll_(), W = 8, out = [], bold = [], head = [];
  var row = function (a) { var r = a.slice(0, W); while (r.length < W) r.push(''); out.push(r); return out.length; };
  var tz = Session.getScriptTimeZone();
  bold.push(row(['TỔNG HỢP KẾT QUẢ BÀI KIỂM TRA ĐỐI TÁC']));
  row(['Cập nhật lúc ' + Utilities.formatDate(new Date(), tz, 'HH:mm dd/MM/yyyy') + ' · tự cập nhật sau mỗi lượt làm bài (chậm nhất khoảng 1 phút). Không sửa tay tab này; dữ liệu gốc ở tab ' + PQ.TAB + '.']);
  row([]);
  bold.push(row(['1. TÌNH HÌNH CHUNG']));
  head.push(row(['Bài', 'Số người', 'Số lượt làm', 'Số người đạt', 'Tỷ lệ đạt', 'Điểm TB (lượt cao nhất)', 'Câu đúng TB', 'Đạt từ']));
  A.parts.forEach(function (p) {
    var n = p.best.length, ok = p.best.filter(function (r) { return r.right >= p.pass; }).length;
    var avg = n ? Math.round(p.best.reduce(function (t, r) { return t + r.score; }, 0) / n) : 0;
    var avgR = n ? Math.round(p.best.reduce(function (t, r) { return t + r.right; }, 0) / n * 10) / 10 : 0;
    row([pqPart_(p) + ': ' + p.title, n, p.rows.length, ok, n ? Math.round(ok / n * 100) + '%' : '', avg, avgR + '/' + p.n, p.pass + '/' + p.n]);
  });
  row(['Tham gia ít nhất 1 phần', A.all.length, '', '', '', '', '', '']);
  A.parts.forEach(function (p, pi) {
    row([]);
    bold.push(row([(pi + 2) + '. TOP 10 · ' + pqPart_(p).toUpperCase() + ': ' + p.title.toUpperCase() + (p.prizeN >= 99 ? ' (QUÀ: AI ĐẠT TỪ ' + p.pass + '/' + p.n + ' CÂU)' : ' (QUÀ: TOP ' + p.prizeN + ' ĐẠT TỪ ' + p.pass + '/' + p.n + ' CÂU)')]));
    head.push(row(['Hạng', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại', 'Câu đúng', 'Điểm', 'Thời gian làm (giây)', 'Quà']));
    if (!p.best.length) row(['Chưa có lượt làm bài']);
    p.best.slice(0, 10).forEach(function (r, i) {
      row([i + 1, r.name, r.dealer, "'" + r.phone, r.right + '/' + r.n, r.score, r.sec, i < p.prizeN && r.right >= p.pass ? 'Túi cói MANI' : '']);
    });
  });
  var k = A.parts.length + 2;
  row([]);
  bold.push(row([k + '. XẾP HẠNG CHUNG (TỔNG ĐIỂM CÁC PHẦN, MỖI PHẦN TÍNH LƯỢT CAO NHẤT)']));
  head.push(row(['Hạng', 'Họ tên', 'Đại lý / NPP', 'Số điện thoại'].concat(A.parts.map(function (p) { return 'Điểm ' + pqPart_(p); })).concat(['Tổng điểm'])));
  if (!A.all.length) row(['Chưa có lượt làm bài']);
  A.all.slice(0, 30).forEach(function (o, i) {
    row([i + 1, o.name, o.dealer, "'" + o.phone].concat(A.order.map(function (b) { return o.sc[b] == null ? '' : o.sc[b]; })).concat([o.total]));
  });
  row([]);
  bold.push(row([(k + 1) + '. THEO ĐẠI LÝ / NHÀ PHÂN PHỐI']));
  head.push(row(['Đại lý / NPP', 'Số người', 'Số lượt làm', 'Lượt đạt', 'Tỷ lệ lượt đạt', 'Điểm TB mỗi lượt', '', '']));
  var dl = {};
  A.parts.forEach(function (p) {
    p.rows.forEach(function (r) {
      var key = String(r.dealer).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim() || '-';
      var o = dl[key] || (dl[key] = { name: r.dealer, ph: {}, n: 0, ok: 0, sc: 0 });
      o.ph[r.phone] = 1; o.n++; o.sc += r.score; if (r.right >= p.pass) o.ok++;
    });
  });
  Object.keys(dl).map(function (x) { return dl[x]; }).sort(function (x, y) { return (Object.keys(y.ph).length - Object.keys(x.ph).length) || (y.n - x.n); })
    .forEach(function (o) { row([o.name, Object.keys(o.ph).length, o.n, o.ok, o.n ? Math.round(o.ok / o.n * 100) + '%' : '', o.n ? Math.round(o.sc / o.n) : '']); });
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var ss = pqBook_(), sh = ss.getSheetByName(PQ.SUM_TAB), fresh = !sh;
    if (fresh) sh = ss.insertSheet(PQ.SUM_TAB, 0);
    sh.clear();
    if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
    if (sh.getMaxRows() < out.length + 5) sh.insertRowsAfter(sh.getMaxRows(), out.length + 5 - sh.getMaxRows());
    sh.getRange(1, 1, out.length, W).setValues(out).setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
    sh.getRange(1, 1).setFontSize(14).setFontColor('#22384F');
    sh.getRange(2, 1).setFontColor('#5F7186').setFontStyle('italic');
    sh.getRangeList(bold.map(function (r) { return 'A' + r; })).setFontWeight('bold').setFontColor('#22384F');
    sh.getRangeList(head.map(function (r) { return 'A' + r + ':H' + r; })).setFontWeight('bold').setBackground('#EEF3F8').setFontColor('#22384F');
    if (fresh) {
      [70, 190, 210, 120, 100, 110, 130, 110].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
      sh.setColumnWidth(1, 230); sh.setHiddenGridlines(true);
    }
    P.setProperty('PQ_SUM_AT', String(t0));
  } finally { lock.releaseLock(); }
  return { rows: out.length, ms: Date.now() - t0 };
}

/* ---------- tab theo NPP trong Sheet kết quả (v1.4) ---------- */
var PQ_OUT = { TABS: ['Meci', 'SPI', 'Nam Dũng', 'Việt Thái'], DATE_COL: 'Ngày đào tạo',
  DROP: ['21.11.26_Merci', '21.11.26_Meci'] };   // tab tạm tạo nhầm 21/11/2026 — chỉ xoá khi không có dòng dữ liệu
function pqOutHead_() { return [PQ_OUT.DATE_COL].concat(PQ.HEAD); }
function pqDay_(d) { if (!d) return 0; var a = String(d).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]).getTime(); }
function pqOutTab_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (sh) return sh;
  var H = pqOutHead_();
  sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#EEF3F8').setFontColor('#22384F');
  sh.setFrozenRows(1);
  [100, 140, 90, 230, 170, 170, 110, 80, 60, 70, 70, 90, 260, 140, 260].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  return sh;
}

/* tạo đủ tab NPP, xoá tab tạm rỗng, rồi chép mọi bài có out */
function pqOutInit_() {
  var ss = pqBook_(), made = [], dropped = [];
  PQ_OUT.TABS.forEach(function (t) { if (!ss.getSheetByName(t)) { pqOutTab_(ss, t); made.push(t); } });
  PQ_OUT.DROP.forEach(function (t) {
    var sh = ss.getSheetByName(t);
    if (sh && sh.getLastRow() <= 1 && ss.getSheets().length > 1) { ss.deleteSheet(sh); dropped.push(t); }
  });
  var res = { ok: true, made: made, dropped: dropped, tabs: {}, sync: {} };
  PQ_OUT.TABS.forEach(function (t) { var sh = ss.getSheetByName(t); res.tabs[t] = ss.getUrl() + '#gid=' + sh.getSheetId(); });
  Object.keys(PQ_BANK).forEach(function (b) { if (PQ_BANK[b].out) { try { res.sync[b] = pqOutSync_(b); } catch (x) { res.sync[b] = { ok: false, error: x.message }; } } });
  return res;
}

/* chép lượt làm bài b còn thiếu sang tab NPP của buổi đào tạo tương ứng; góp ý cập nhật cùng dòng */
function pqOutSync_(b) {
  var z = pqQuiz_(b), ses = z && z.out;
  if (!ses || !ses.length) return { ok: false, code: 'NOOUT' };
  ses = ses.map(function (o) { return { npp: o.npp, date: o.date, from: pqDay_(o.from || o.date), to: pqDay_(o.to) }; })
    .sort(function (x, y) { return x.from - y.from; });
  var P = PropertiesService.getScriptProperties(), t0 = Date.now(), W = PQ.HEAD.length;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss;
    try { ss = pqBook_(); } catch (x) {
      P.setProperty('PQ_OUT_ERR', new Date().toISOString() + ' · ' + x.message); return { ok: false, code: 'OPEN', error: x.message };
    }
    var src = pqSheet_(), last = src.getLastRow(), by = {};
    if (last > 1) src.getRange(2, 1, last - 1, W).getValues().forEach(function (r) {
      if (String(r[1]) !== b || !(r[0] instanceof Date)) return;
      var t = r[0].getTime(), hit = null;
      for (var i = 0; i < ses.length; i++) {
        var end = ses[i].to || (ses[i + 1] ? ses[i + 1].from : Infinity);
        if (t >= ses[i].from && t < end) { hit = ses[i]; break; }
      }
      if (!hit) return;
      (by[hit.npp] = by[hit.npp] || []).push({ r: r, d: hit.date });
    });
    var out = { ok: true, tabs: {} };
    Object.keys(by).forEach(function (npp) {
      var sh = pqOutTab_(ss, npp), have = {}, el = sh.getLastRow(), add = [], upd = 0;
      if (el > 1) sh.getRange(2, 14, el - 1, 2).getValues().forEach(function (r, i) { if (r[0]) have[String(r[0])] = { row: i + 2, fb: String(r[1]).replace(/^'/, '') }; });
      by[npp].forEach(function (x) {
        var r = x.r, h = have[String(r[12])], fb = String(r[13] || '');
        if (!h) {
          var a = x.d.split('-'), v = [new Date(+a[0], +a[1] - 1, +a[2])].concat(r.slice());
          v[6] = "'" + String(v[6]).replace(/^'/, ''); v[14] = fb ? "'" + fb : '';
          add.push(v);
        } else if (fb && h.fb !== fb) { sh.getRange(h.row, 15).setValue("'" + fb); upd++; }
      });
      if (add.length) {
        var at = sh.getLastRow() + 1;
        sh.getRange(at, 1, add.length, W + 1).setValues(add);
        sh.getRange(at, 1, add.length, 1).setNumberFormat('dd/MM/yyyy');
        sh.getRange(at, 2, add.length, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
      }
      out.tabs[npp] = { rows: by[npp].length, added: add.length, updated: upd, url: ss.getUrl() + '#gid=' + sh.getSheetId() };
    });
    out.ms = Date.now() - t0;
    P.setProperty('PQ_OUT_LAST', JSON.stringify({ at: new Date().toISOString(), b: b, tabs: Object.keys(out.tabs) }));
    P.deleteProperty('PQ_OUT_ERR');
    return out;
  } finally { lock.releaseLock(); }
}

function pqDiag_(b, sum, doOut) {
  var out = { ok: true, v: PQ.VER, quizzes: Object.keys(PQ_BANK).map(function (k) { return { b: k, title: PQ_BANK[k].title, bank: PQ_BANK[k].qs.length, n: PQ_BANK[k].n }; }) };
  try { var ss = pqBook_(); out.sheet = ss.getUrl(); } catch (x) { out.sheetErr = x.message; }
  if (b) { var rows = pqRows_(b); out.attempts = rows.length; out.players = pqBest_(rows).length; }
  out.notify = pqNotify_() ? 'có' : 'tắt';
  if (sum) { try { out.summary = pqSummary_(); var t = pqBook_().getSheetByName(PQ.SUM_TAB); if (t) out.summaryUrl = out.sheet + '#gid=' + t.getSheetId(); } catch (x) { out.sumErr = x.message; } }
  out.top = PQ.PAGE + '?v=top';
  if (doOut) { try { out.out = pqOutInit_(); } catch (x) { out.out = { ok: false, error: x.message }; } }
  var P = PropertiesService.getScriptProperties();
  out.outErr = P.getProperty('PQ_OUT_ERR') || ''; out.outLast = P.getProperty('PQ_OUT_LAST') || '';
  return out;
}
