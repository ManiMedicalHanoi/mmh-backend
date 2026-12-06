/**
 * MMH SOCIAL PULSE — BẢN TIN TUẦN (sáng thứ Hai) · v0.9 · 06/12/2026 (người dùng duyệt rà soát: "Làm hết đi")
 *
 * Lượt giờ (spHourly) thứ Hai từ 08:00 ⇒ spWeeklyTick_: tuần trước (thứ Hai → Chủ nhật) so với tuần liền trước ⇒ số liệu gọn tính trên máy chủ
 * (trang, bài, quảng cáo, tin nhắn — tin nhắn chỉ số đếm + tóm tắt Claude đã ẩn tên) ⇒ Claude Haiku 5.5 viết bản tin (cùng lời dặn spDigest)
 * ⇒ email thư thường (MMH_MailStyle.gs) qua HÀNG CHỜ mmh.notify (MMH_MailRelay.gs ⇒ sheet _MAIL_RELAY của Training Master, Training Hub gửi)
 * + 1 dòng RH_Notify / người. Người nhận = spAlertTo_ (Marketing + Admin; Script Property SP_WEEK_TO = tên PIC để đổi). 1 lần / tuần (SP_WEEK_SENT).
 * Thử: spDiag op=week (dựng, KHÔNG gửi) · op=weeksend&to=<PIC> (gửi riêng 1 người, không đánh dấu tuần).
 */
const SPW = { HOUR: 8, APP: 'https://manimedicalhanoi.github.io/MMH-Social-Pulse/' };

function spDow_(day) { return new Date(day + 'T00:00:00Z').getUTCDay(); }     // 1 = thứ Hai
function spDdmm_(d) { return d.slice(8, 10) + '/' + d.slice(5, 7); }

function spWeeklyTick_() {
  const P = spProps_(), today = spToday_(), h = Number(Utilities.formatDate(new Date(), SP.TZ, 'H'));
  if (spDow_(today) !== 1 || h < SPW.HOUR || spS_(P.getProperty('SP_WEEK_SENT')) === today || !spS_(P.getProperty('SP_CLAUDE_KEY'))) return null;
  const r = spWeeklySend_({});
  if (r.ok) P.setProperty('SP_WEEK_SENT', today);
  spLog_('weekly', r.ok ? 'OK' : 'Lỗi', r.ok ? 'Gửi ' + r.sent + ' người' : r.error);
  return r;
}

/** Số liệu tuần [from, to] so với [pf, pt] — gọn, không tên khách. */
function spWeekData_(from, to, pf, pt) {
  const inR = function (d, a, b) { return d >= a && d <= b; }, PAGES = spCfg_().pages, out = { tuan: [from, to], tuan_truoc: [pf, pt], trang: {}, bai: {}, quang_cao: {}, tin_nhan: {} };
  const pg = function (a, b) { const o = {}; Object.keys(PAGES).forEach(function (id) { o[id] = { nguoi_xem: 0, tuong_tac: 0, theo_doi_moi: 0 }; });
    spRead_('PAGE_DAILY').forEach(function (r) { const d = spDay_(r[1]), x = o[spS_(r[2])]; if (!x || !inR(d, a, b)) return; x.nguoi_xem += Number(r[8]) || 0; x.tuong_tac += Number(r[9]) || 0; x.theo_doi_moi += Number(r[5]) || 0; });
    return o; };
  const tp = pg(from, to), pp = pg(pf, pt);
  Object.keys(PAGES).forEach(function (id) { out.trang[PAGES[id] || id] = { nguoi_xem: [tp[id].nguoi_xem, pp[id].nguoi_xem], tuong_tac: [tp[id].tuong_tac, pp[id].tuong_tac], theo_doi_moi: [tp[id].theo_doi_moi, pp[id].theo_doi_moi] }; });
  const lab = {}; spRead_('AI_LABELS').forEach(function (r) { if (spS_(r[1]) === 'POSTS') lab[spS_(r[0])] = r; });
  const PO = spRead_('POSTS'), cur = [], prev = [];
  PO.forEach(function (r) { const d = spDT_(r[3]), o = { id: spS_(r[0]), pg: PAGES[spS_(r[1])] || '', d: d, v: Number(r[7]) || Number(r[8]) || 0, e: (Number(r[9]) || 0) + (Number(r[10]) || 0) + (Number(r[11]) || 0),
    m: spS_(r[5]).replace(/\s+/g, ' ').slice(0, 90), ad: Number(r[19]) || 0, lb: lab[spS_(r[0])] };
    if (inR(d.slice(0, 10), from, to)) cur.push(o); else if (inR(d.slice(0, 10), pf, pt)) prev.push(o); });
  const S = function (a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); };
  out.bai = { so_bai: [cur.length, prev.length], nguoi_xem: [S(cur, function (x) { return x.v; }), S(prev, function (x) { return x.v; })], tuong_tac: [S(cur, function (x) { return x.e; }), S(prev, function (x) { return x.e; })],
    top: cur.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 6).map(function (x) { return { ngay: spDdmm_(x.d), trang: x.pg.replace('MANI ', ''), noi_dung: x.m, nguoi_xem: x.v, ty_le_tuong_tac: x.v ? Math.round(x.e / x.v * 1000) / 10 + '%' : '', quang_cao_d: x.ad || 0,
      chu_de: x.lb ? spS_(x.lb[2]) : '', goc: x.lb ? spS_(x.lb[4]) : '', san_pham: x.lb ? spS_(x.lb[3]) : '' }; }) };
  const camp = {}, A = { sp: [0, 0], n: [0, 0], cl: [0, 0] };
  spRead_('ADS').forEach(function (r) { const d = spDay_(r[1]), k = inR(d, from, to) ? 0 : inR(d, pf, pt) ? 1 : -1; if (k < 0) return;
    A.sp[k] += Number(r[5]) || 0; A.n[k] += Number(r[13]) || 0; A.cl[k] += Number(r[10]) || 0;
    if (!k) { const c = camp[spS_(r[3])] || (camp[spS_(r[3])] = { ten: spS_(r[4]), chi_phi: 0, ket_qua: 0, loai: spS_(r[14]) }); c.chi_phi += Number(r[5]) || 0; c.ket_qua += Number(r[13]) || 0; } });
  out.quang_cao = { chi_phi_d: A.sp, ket_qua: A.n, nhap: A.cl, chien_dich: Object.keys(camp).map(function (k) { return camp[k]; }).sort(function (a, b) { return b.chi_phi - a.chi_phi; }).slice(0, 6) };
  const M = { cuoc: [0, 0], khach_moi: [0, 0], nhu_cau_cao: [0, 0], nen_goi_lai: [0, 0], chua_tra_loi: 0, chu_de: {}, san_pham: {}, vi_du: [] };
  spRead_('MSGS').forEach(function (r) { const a = spDT_(r[3]).slice(0, 10), b = spDT_(r[4]).slice(0, 10);
    [[from, to, 0], [pf, pt, 1]].forEach(function (w) { if (b < w[0] || a > w[1]) return; const k = w[2];
      M.cuoc[k]++; if (inR(a, w[0], w[1])) M.khach_moi[k]++; if (spS_(r[17]) === 'cao') M.nhu_cau_cao[k]++; if (spS_(r[19]) === 'x') M.nen_goi_lai[k]++;
      if (!k) { if (spS_(r[10]) === 'x') M.chua_tra_loi++; const t = SPMS.TOPICS[spS_(r[15])]; if (t) M.chu_de[t] = (M.chu_de[t] || 0) + 1;
        spS_(r[16]).split(',').filter(String).forEach(function (c) { const n = SPMS.PRODS[c] || c; M.san_pham[n] = (M.san_pham[n] || 0) + 1; });
        if (spS_(r[17]) === 'cao' && spS_(r[18]) && M.vi_du.length < 6) M.vi_du.push(spS_(r[18]).slice(0, 160)); } }); });
  out.tin_nhan = M;
  return out;
}

/** opt.to = [{pic,email}] gửi riêng (thử) · opt.dry = chỉ dựng. Trả { ok, sent, subject, html?, dg }. */
function spWeeklySend_(opt) {
  opt = opt || {};
  const today = spToday_(), dow = spDow_(today), mon = spDayAdd_(today, -((dow + 6) % 7) - 7), sun = spDayAdd_(mon, 6);
  const pf = spDayAdd_(mon, -7), pt = spDayAdd_(mon, -1), data = spWeekData_(mon, sun, pf, pt);
  const res = spClaudeCall_(SPDG_SYS, spDgSchema_(), 'BẢN TIN TUẦN gửi nhóm Marketing sáng thứ Hai. Tuần ' + mon + ' đến ' + sun + ', so với tuần ' + pf + ' đến ' + pt +
    '. Mỗi số dạng [tuần này, tuần trước]. Cả 2 trang MANI Dental và MANI Ophthalmic.\nDữ liệu (JSON):\n' + JSON.stringify(data).slice(0, 40000), 6000, 'medium');
  if (res.error) return { ok: false, error: res.error };
  const o = res.o || {}, cl = function (s) { return spClean_(s, 600); };
  const dg = { headline: cl(o.headline), points: (o.points || []).slice(0, 7).map(function (x) { return { kind: x.kind, title: cl(x.title), text: cl(x.text) }; }), actions: (o.actions || []).slice(0, 4).map(cl) };
  const nf = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const ch = function (a) { if (!a[1]) return a[0] ? 'mới' : '—'; const x = Math.round((a[0] - a[1]) * 100 / a[1]); return mstC_((x >= 0 ? '+' : '') + x + '%', x >= 0 ? 'good' : 'warn'); };
  const B = data.bai, Q = data.quang_cao, M = data.tin_nhan;
  const rows = [['Bài đăng', nf(B.so_bai[0]), nf(B.so_bai[1]), ch(B.so_bai)], ['Người xem bài', nf(B.nguoi_xem[0]), nf(B.nguoi_xem[1]), ch(B.nguoi_xem)],
    ['Tương tác bài', nf(B.tuong_tac[0]), nf(B.tuong_tac[1]), ch(B.tuong_tac)], ['Chi phí quảng cáo (đ)', nf(Q.chi_phi_d[0]), nf(Q.chi_phi_d[1]), ch(Q.chi_phi_d)],
    ['Kết quả quảng cáo', nf(Q.ket_qua[0]), nf(Q.ket_qua[1]), ch(Q.ket_qua)], ['Cuộc trò chuyện', nf(M.cuoc[0]), nf(M.cuoc[1]), ch(M.cuoc)],
    ['Khách quan tâm mua hàng', nf(M.nhu_cau_cao[0]), nf(M.nhu_cau_cao[1]), ch(M.nhu_cau_cao)]];
  Object.keys(data.trang).forEach(function (n) { const t = data.trang[n]; rows.push(['Người xem trang · ' + n.replace('MANI ', ''), nf(t.nguoi_xem[0]), nf(t.nguoi_xem[1]), ch(t.nguoi_xem)]); });
  const subject = 'MMH Social Pulse · Bản tin tuần ' + spDdmm_(mon) + ' - ' + spDdmm_(sun) + '/' + sun.slice(0, 4);
  const tone = function (k) { return k === 'tot' ? 'good' : k === 'xau' ? 'bad' : 'warn'; };
  const html = mstDoc_([mstP_('Dear team Marketing,'),
    mstP_('Bản tin tuần ' + spDdmm_(mon) + ' - ' + spDdmm_(sun) + ' của 2 trang MANI Dental và MANI Ophthalmic, so với tuần trước. ' + mstE_(dg.headline)),
    mstH_('1. SỐ LIỆU CHÍNH'), mstTable_(['Chỉ số', 'Tuần này', 'Tuần trước', 'Thay đổi'], rows, { w: [260, 140, 140, 160], bold: true }),
    mstH_('2. NHẬN ĐỊNH'), mstUl_(dg.points.map(function (x) { return mstC_(mstE_(x.title), tone(x.kind)) + ': ' + mstE_(x.text); })),
    dg.actions.length ? mstH_('3. VIỆC NÊN LÀM TUẦN NÀY') : '', dg.actions.length ? mstUl_(dg.actions.map(mstE_)) : '',
    B.top.length ? mstH_((dg.actions.length ? '4' : '3') + '. BÀI NHIỀU NGƯỜI XEM NHẤT') : '',
    B.top.length ? mstTable_(['Ngày', 'Trang', 'Bài', 'Người xem', 'Tương tác'], B.top.map(function (x) { return [x.ngay, x.trang, mstE_(x.noi_dung), nf(x.nguoi_xem), x.ty_le_tuong_tac || '—']; }), { w: [60, 90, 360, 90, 100] }) : '',
    mstP_('Xem đầy đủ, hỏi thêm Claude về số liệu: ' + mstA_('MMH Social Pulse', SPW.APP + '#v=sum')),
    mstSign_('MMH Social Pulse', 'Email tự động mỗi sáng thứ Hai, nhận định do Claude viết từ số liệu Meta. Vui lòng không trả lời trực tiếp email này.')], subject);
  if (opt.dry) return { ok: true, sent: 0, subject: subject, html: html, dg: dg, data: data };
  const to = opt.to || spAlertTo_();
  if (!to.length) return { ok: false, error: 'Không có người nhận' };
  const emails = to.map(function (u) { return u.email; }).filter(String);
  const put = emails.length && mmhRelayPut_({ to: emails.join(','), subject: subject, htmlBody: html, name: 'MMH Social Pulse' }, 'social-week');
  if (!put) return { ok: false, error: 'Chưa xếp được email vào hàng chờ mmh.notify' };
  spNotify_(to, [{ kind: 'week', title: 'Bản tin tuần ' + spDdmm_(mon) + ' - ' + spDdmm_(sun), text: dg.headline, url: SPW.APP + '#v=sum', ref: 'week|' + mon }]);
  try { spUpsert_('DIGESTS', [[spHash_('week' + mon + spNow_()), 'Bản tin tuần', mon + ' đến ' + sun, JSON.stringify(dg).slice(0, 45000), emails.length + ' người', spNow_()]]); } catch (e) {}
  return { ok: true, sent: emails.length, subject: subject, dg: dg };
}
