/**
 * MMH SOCIAL PULSE — BẢN TIN PHÂN TÍCH (Claude) · v0.6 · 06/12/2026
 * Người dùng: "chỉ cần con bot để summarize và tổng hợp dữ liệu, cho người dùng app xem nhanh các insight đằng sau các con số".
 *
 * spDigest {tk, from, to, page, label, data, force} (POST): app gửi BẢNG SỐ GỌN đang hiện trên màn hình (bài, quảng cáo, tin nhắn đã ẩn tên — tóm tắt
 * do Claude viết trước đó, không có nội dung tin gốc) ⇒ Claude Haiku 5.5 viết: 1 câu tóm tắt + 4–7 nhận định có số dẫn chứng + 2–4 việc nên làm.
 * Đệm 2 giờ theo khoảng + trang (CacheService + tab DIGESTS); "Viết lại" (force) ≤ 1 lần / 2 phút / người. Chi phí tính chung SP_AI_USE / SP_AI_CAP.
 */
const SPDG = { MODEL: 'claude-haiku-5-5', TTL: 7200, MAX_IN: 40000 };

const SPDG_SYS = [
  'Bạn là chuyên viên phân tích marketing của MANI Medical Hanoi (MMH), nhà phân phối dụng cụ nha khoa, nhãn khoa, ngoại khoa hãng MANI (Nhật Bản) tại Việt Nam.',
  'Người đọc là nhân sự MMH (marketing, sales, quản lý), không chuyên số liệu. Bạn nhận BẢNG SỐ của trang Facebook MANI Dental / MANI Ophthalmic trong một khoảng thời gian,',
  'có so với kỳ trước, mức thường của chính trang (bài điển hình 12 tháng), danh sách bài, chiến dịch quảng cáo và tóm tắt tin nhắn khách hàng.',
  'Nhiệm vụ: chỉ ra Ý NGHĨA đằng sau các con số: điều gì tốt lên / kém đi, vì sao (bài nào, định dạng nào, chủ đề nào, chiến dịch nào kéo số lên hay xuống), khách đang quan tâm gì.',
  'Quy tắc:',
  '- CHỈ dùng số có trong dữ liệu. Không bịa số, không suy ra nguyên nhân không có căn cứ trong dữ liệu. Khi chỉ là khả năng, viết "có thể".',
  '- Mỗi nhận định phải có ít nhất 1 con số dẫn chứng (viết số kiểu Việt Nam: 1.234; 5,6%; 2,1 triệu đ).',
  '- Nhắc bài đăng bằng vài chữ đầu nội dung trong ngoặc kép kèm ngày (dd/mm). Nhắc sản phẩm đúng tên trong dữ liệu.',
  '- Người trả lời tin nhắn khách gọi là "nhân viên" (vd. "nhân viên trả lời 76% khách trong 15 phút"), KHÔNG gọi là "trang" hay "fanpage". "Trang" chỉ dùng khi nói về trang Facebook (người theo dõi, bài đăng).',
  '- Không dùng từ "trung vị" (người đọc không quen); nói "bài điển hình" hoặc "mức thường của trang".',
  '- Câu ngắn, tiếng Việt tự nhiên, không thuật ngữ khó (nếu dùng MIR, CTR thì giải thích 1 vế). Không emoji, không dấu gạch ngang dài.',
  '- Dữ liệu ít (vd. dưới 3 bài) thì nói rõ là ít dữ liệu, không kết luận mạnh.',
  '- Việc nên làm: cụ thể, làm được trong 1–2 tuần, gắn với số liệu (vd. "Đăng thêm video hướng dẫn JIZAI: video có lượt xem gấp 2 lần ảnh").',
  'Trả về: headline (1 câu ≤ 30 từ, ý quan trọng nhất), points (4 đến 7 ý; kind = tot | xau | chu_y; area = bai | quang_cao | tin_nhan | trang),',
  'mỗi ý có title (≤ 10 từ) và text (1–2 câu), actions (2 đến 4 việc nên làm). Nếu có phần tin nhắn trong dữ liệu, có ít nhất 1 ý area = tin_nhan.'
].join('\n');

function spDgSchema_() {
  return { type: 'object', additionalProperties: false, required: ['headline', 'points', 'actions'], properties: {
    headline: { type: 'string' },
    points: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['kind', 'area', 'title', 'text'], properties: {
      kind: { type: 'string', enum: ['tot', 'xau', 'chu_y'] }, area: { type: 'string', enum: ['bai', 'quang_cao', 'tin_nhan', 'trang'] },
      title: { type: 'string' }, text: { type: 'string' } } } },
    actions: { type: 'array', items: { type: 'string' } } } };
}

/** Kết quả Claude ⇒ bản tin gửi app (dùng chung API và bot). */
function spDgOut_(o, m) {
  const clean = function (s) { return spS_(s).replace(/[–—]/g, ',').slice(0, 600); };
  const K = { tot: 1, xau: 1, chu_y: 1 }, A = { bai: 1, quang_cao: 1, tin_nhan: 1, trang: 1 };
  return { ok: true, from: m.from, to: m.to, page: m.page, subj: m.subj || '', at: spNow_(), by: m.by || '', snap: m.snap || null,
    headline: clean(o.headline), points: (o.points || []).slice(0, 8).map(function (x) { return { kind: K[x.kind] ? x.kind : 'chu_y', area: A[x.area] ? x.area : 'bai', title: clean(x.title), text: clean(x.text) }; }),
    actions: (o.actions || []).slice(0, 5).map(clean) };
}

function spDigest_(me, p) {
  const re = /^\d{4}-\d\d-\d\d$/;
  const from = spS_(p.from), to = spS_(p.to), page = spS_(p.page) || 'all', label = spS_(p.label).slice(0, 60);
  if (!re.test(from) || !re.test(to)) return { ok: false, error: 'Khoảng thời gian không hợp lệ' };
  let data = typeof p.data === 'string' ? p.data : JSON.stringify(p.data || {});
  if (!data || data.length < 20) return { ok: false, error: 'Chưa có số liệu để phân tích' };
  if (data.length > SPDG.MAX_IN) data = data.slice(0, SPDG.MAX_IN);
  const subj = spS_(p.subj).slice(0, 80);       // v0.8: phân tích riêng 1 nhóm sản phẩm / chủ đề / góc nội dung ⇒ ý tưởng bài
  const key = 'spdg3_' + from + '_' + to + '_' + page + (subj ? '_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, subj)).slice(0, 10) : '');
  const c = CacheService.getScriptCache(), force = spS_(p.force) === '1';
  if (!force) { try { const hit = c.get(key); if (hit) return JSON.parse(hit); } catch (e) {} }
  else {
    const rk = 'spdgf_' + (me.local || '');
    if (c.get(rk)) { try { const hit = c.get(key); if (hit) { const o = JSON.parse(hit); o.note = 'Vừa viết lại, chờ 2 phút để viết lần nữa.'; return o; } } catch (e) {} }
    c.put(rk, '1', 120);
  }
  // v1.6: số bài + lượt người xem lúc viết ⇒ app báo khi số đã đổi (dgStale)
  const sl = (spJson_(data, {}) || {}).so_lieu_chinh || {}, first = function (v) { return Array.isArray(v) ? Number(v[0]) || 0 : 0; };
  const snap = { bai: first(sl.bai_dang), xem: first(sl.luot_nguoi_xem_bai || sl.nguoi_xem_bai) };
  const content = 'Khoảng thời gian: ' + label + ' (' + from + ' đến ' + to + '). Trang: ' + (page === 'all' ? 'cả 2 trang' : (SP.PAGES[page] || page)) + '.\n' +
    (subj ? 'PHÂN TÍCH RIÊNG: ' + subj + '. Dữ liệu là các bài thuộc nhóm này, so với mọi bài của trang.\n' : '') + 'Dữ liệu (JSON):\n' + data;
  if (spBotOn_()) return spBotDigest_(me, { key: key, from: from, to: to, page: page, label: label, subj: subj, force: force, content: content, snap: snap });   // v1.6: bot gói đăng ký
  const P = spProps_(), apiKey = spS_(P.getProperty('SP_CLAUDE_KEY'));
  if (!apiKey) return { ok: false, code: 'NOAI', error: 'Máy chủ chưa có khoá Claude.' };
  if (!spAiOn_()) return { ok: false, code: 'AI_OFF', error: 'Phân tích bằng Claude đang tắt. Bật ở nút AI trên thanh trên cùng.' };   // v1.4
  if (spAiUse_().usd >= spAiCap_()) return { ok: false, code: 'CAP', error: 'Đã dùng hết hạn mức phân tích tháng này (' + spAiCap_() + ' USD).' };
  const body = {
    model: SPDG.MODEL, max_tokens: 6000, system: SPDG_SYS,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: spDgSchema_() } },
    messages: [{ role: 'user', content: 'Khoảng thời gian: ' + label + ' (' + from + ' đến ' + to + '). Trang: ' + (page === 'all' ? 'cả 2 trang' : (SP.PAGES[page] || page)) + '.\n' +
      (subj ? 'PHÂN TÍCH RIÊNG: ' + subj + '. Dữ liệu là các bài thuộc nhóm này, so với mọi bài của trang. points: đánh giá hiệu quả của nhóm (định dạng, góc nội dung, thời điểm đăng, độ dài, quảng cáo, khách nhắn hỏi gì).\n' +
        'actions: 3 đến 4 Ý TƯỞNG BÀI MỚI cụ thể cho nhóm này, mỗi ý 1 câu theo mẫu "<Chủ đề bài cụ thể> · <định dạng> · <góc nội dung> · <thời điểm đăng>", dựa trên số liệu (định dạng / góc / giờ hiệu quả nhất, câu hỏi khách hay nhắn, góc còn thiếu). Không bịa thông số sản phẩm.\n' : '') +
      'Dữ liệu (JSON):\n' + data }]
  };
  let res, j;
  try {
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2026-10-21' }, payload: JSON.stringify(body) });
    j = spJson_(res.getContentText(), null);
  } catch (e) { return { ok: false, error: 'Không gọi được Claude: ' + spRedact_(spMsg_(e)) }; }
  if (!j || j.type === 'error' || j.error) return { ok: false, error: 'Claude báo lỗi: ' + spRedact_((j && j.error && j.error.message) || ('HTTP ' + res.getResponseCode())) };
  const u = spAiUse_(), ti = Number(j.usage && j.usage.input_tokens) || 0, to2 = Number(j.usage && j.usage.output_tokens) || 0;
  u.in += ti; u.out += to2; u.n++; u.usd = Math.round((u.in * SPMS.PRICE_IN + u.out * SPMS.PRICE_OUT) / 1e6 * 1000) / 1000;
  P.setProperty('SP_AI_USE', JSON.stringify(u));
  if (j.stop_reason === 'refusal' || j.stop_reason === 'max_tokens') return { ok: false, error: 'Chưa viết được bản tin, thử lại sau.' };
  const o = spJson_((j.content || []).filter(function (x) { return x.type === 'text'; }).map(function (x) { return x.text; }).join(''), null);
  if (!o || !o.headline) return { ok: false, error: 'Không đọc được bản tin' };
  const out = spDgOut_(o, { from: from, to: to, page: page, subj: subj, by: me.pic || '', snap: snap });
  try { c.put(key, JSON.stringify(out), SPDG.TTL); } catch (e) {}
  try { spUpsert_('DIGESTS', [[Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key + out.at)).slice(0, 12), 'Bản tin phân tích',
    (subj ? subj + ' · ' : '') + label + ' · ' + from + ' đến ' + to + ' · ' + (page === 'all' ? 'cả 2 trang' : (SP.PAGES[page] || page)), JSON.stringify(out).slice(0, 45000), '', out.at]]); } catch (e) {}
  return out;
}
