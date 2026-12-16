/**
 * MMH SOCIAL PULSE — HỎI CLAUDE VỀ SỐ LIỆU ĐANG XEM · v0.9 · 06/12/2026 (người dùng duyệt rà soát: "Làm hết đi")
 *
 * spAsk {tk, q, from, to, page, label, data} (POST): app gửi câu hỏi (≤ 300 ký tự) + bảng số gọn đang hiện (cùng dạng spDigest: KPI, bài, quảng cáo,
 * tin nhắn = số đếm + tóm tắt đã ẩn tên — KHÔNG có tên khách) ⇒ Claude Haiku 5.5 trả lời ngắn, chỉ dựa trên số liệu đó.
 * Giới hạn: 30 câu / người / ngày; câu giống nhau cùng khoảng + thế hệ dữ liệu ⇒ trả bản đệm 2 giờ. Chi phí chung SP_AI_USE / SP_AI_CAP.
 * Lưu câu hỏi + trả lời vào tab DIGESTS (Loại "Hỏi đáp") để xem lại câu nhân sự hay hỏi.
 */
const SPAQ = { MAX_DAY: 30, TTL: 7200, MAX_IN: 45000, Q_MAX: 300 };

const SPAQ_SYS = [
  'Bạn là trợ lý phân tích số liệu mạng xã hội của MANI Medical Hanoi (MMH), nhà phân phối dụng cụ nha khoa, nhãn khoa, ngoại khoa hãng MANI (Nhật Bản).',
  'Nhân sự MMH hỏi về trang Facebook MANI Dental / MANI Ophthalmic. Bạn nhận BẢNG SỐ đang hiện trên app (khoảng thời gian, so với kỳ trước, mức thường 12 tháng,',
  'bài đăng, quảng cáo, tin nhắn khách đã tóm tắt) và một câu hỏi.',
  'Quy tắc:',
  '- Trả lời ĐÚNG câu hỏi, CHỈ dựa trên số liệu được gửi. Không bịa số, không đoán. Thiếu dữ liệu thì nói rõ thiếu gì và nên xem màn hình / khoảng thời gian nào trên app.',
  '- answer: 1 đến 4 câu, có con số dẫn chứng (kiểu Việt Nam: 1.234; 5,6%; 2,1 triệu đ). Nhắc bài bằng vài chữ đầu trong ngoặc kép kèm ngày dd/mm.',
  '- points: 0 đến 5 ý chi tiết bổ sung (mỗi ý 1 câu). next: 0 đến 3 câu hỏi tiếp theo nên hỏi (ngắn).',
  '- Người trả lời tin nhắn khách gọi là "nhân viên", không gọi "trang". Không emoji, không dấu gạch ngang dài. Không nhắc tên khách hàng. Không dùng từ "trung vị"; nói "bài điển hình" hoặc "mức thường của trang".',
  '- Câu hỏi không liên quan đến số liệu mạng xã hội, marketing của MMH ⇒ trả lời lịch sự rằng bạn chỉ trả lời về số liệu trên app.'
].join('\n');

function spAskSchema_() {
  return { type: 'object', additionalProperties: false, required: ['answer', 'points', 'next'], properties: {
    answer: { type: 'string' }, points: { type: 'array', items: { type: 'string' } }, next: { type: 'array', items: { type: 'string' } } } };
}

function spAsk_(me, p) {
  const re = /^\d{4}-\d\d-\d\d$/;
  const q = spS_(p.q).replace(/\s+/g, ' ').slice(0, SPAQ.Q_MAX), from = spS_(p.from), to = spS_(p.to), page = spS_(p.page) || 'all', label = spS_(p.label).slice(0, 60);
  if (q.length < 4) return { ok: false, error: 'Nhập câu hỏi (ít nhất vài chữ).' };
  if (!re.test(from) || !re.test(to)) return { ok: false, error: 'Khoảng thời gian không hợp lệ' };
  let data = typeof p.data === 'string' ? p.data : JSON.stringify(p.data || {});
  if (!data || data.length < 20) return { ok: false, error: 'Chưa có số liệu để trả lời' };
  if (data.length > SPAQ.MAX_IN) data = data.slice(0, SPAQ.MAX_IN);
  const gen = spS_(spProps_().getProperty('SP_BOOT_GEN')).slice(-7);
  const key = 'spaq_' + spHash_(q.toLowerCase() + '|' + from + '|' + to + '|' + page + '|' + gen + '|' + spHash_(data));
  const c = CacheService.getScriptCache();
  try { const hit = c.get(key); if (hit) { const o = JSON.parse(hit); o.cached = true; return o; } } catch (e) {}
  if (!spAiOn_() && !spBotOn_()) return { ok: false, code: 'AI_OFF', error: 'Phân tích bằng Claude đang tắt.' };   // v1.4
  const dk = 'spaqn_' + (me.local || '') + '_' + spToday_(), used = Number(c.get(dk)) || 0;
  if (used >= SPAQ.MAX_DAY) return { ok: false, code: 'LIMIT', error: 'Bạn đã hỏi ' + SPAQ.MAX_DAY + ' câu hôm nay. Mai hỏi tiếp nhé.' };
  if (spBotOn_()) {   // v1.6: bot gói đăng ký ⇒ hàng chờ, app hỏi lại bằng spAskGet
    const r = spBotAsk_(me, { key: key, q: q, from: from, to: to, page: page, label: label,
      content: 'Khoảng thời gian: ' + label + ' (' + from + ' đến ' + to + '). Trang: ' + (page === 'all' ? 'cả 2 trang' : (SP.PAGES[page] || page)) + '.\nCâu hỏi: ' + q + '\nDữ liệu (JSON):\n' + data });
    if (r.code === 'QUEUED') try { c.put(dk, String(used + 1), 86400); } catch (e) {}
    return r;
  }
  const res = spClaudeCall_(SPAQ_SYS, spAskSchema_(), 'Khoảng thời gian: ' + label + ' (' + from + ' đến ' + to + '). Trang: ' + (page === 'all' ? 'cả 2 trang' : (SP.PAGES[page] || page)) + '.\n' +
    'Câu hỏi: ' + q + '\nDữ liệu (JSON):\n' + data, 3000, 'medium');
  if (res.error) return { ok: false, code: res.code || '', error: res.code === 'NOAI' ? 'Máy chủ chưa có khoá Claude.' : res.code === 'CAP' ? 'Đã dùng hết hạn mức phân tích tháng này.' : 'Chưa trả lời được, thử lại sau. (' + res.error + ')' };
  try { c.put(dk, String(used + 1), 86400); } catch (e) {}
  const o = res.o || {};
  const out = { ok: true, q: q, at: spNow_(), answer: spClean_(o.answer, 900), points: (o.points || []).slice(0, 5).map(function (x) { return spClean_(x, 400); }),
    next: (o.next || []).slice(0, 3).map(function (x) { return spClean_(x, 160); }), left: SPAQ.MAX_DAY - used - 1 };
  if (!out.answer) return { ok: false, error: 'Chưa trả lời được, thử lại sau.' };
  try { c.put(key, JSON.stringify(out), SPAQ.TTL); } catch (e) {}
  try { spUpsert_('DIGESTS', [[spHash_(key + out.at), 'Hỏi đáp', (me.pic || me.local || '') + ' · ' + label + ' · ' + from + ' đến ' + to, JSON.stringify({ q: q, a: out.answer, p: out.points }).slice(0, 45000), '', out.at]]); } catch (e) {}
  return out;
}
