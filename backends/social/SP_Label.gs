/**
 * MMH SOCIAL PULSE — CLAUDE GẮN NHÃN TỪNG BÀI ĐĂNG · v0.9 · 06/12/2026 (người dùng duyệt rà soát: "Làm hết đi")
 *
 * Trước v0.9 app đoán chủ đề / góc nội dung / sản phẩm của bài bằng TỪ KHOÁ (hay sai: "chúc mừng" + tên sản phẩm, bài không nhắc tên sản phẩm…).
 * Nay Claude Haiku 5.5 đọc nội dung từng bài (≤ 1.500 ký tự) ⇒ tab AI_LABELS (1 dòng / bài, cột "Nguồn bài" = POSTS):
 *   Loại = chủ đề sp | ev | kh · Sản phẩm = mã nhóm SP MMH (cùng bảng SPMS.PRODS) · Góc nội dung = km, ev, dk, ca, hd, cn, kh, th (cùng app ANG)
 *   · Tóm tắt (≤ 20 từ) · Lần chạy = phiên bản | dấu nội dung ⇒ bài sửa chữ thì gắn lại. "Sửa tay" = x ⇒ không bao giờ ghi đè.
 * Chạy trong lượt giờ / ngày (≤ 60 bài) + lượt 15 phút (≤ 15 bài mới). Chi phí tính chung SP_AI_USE / SP_AI_CAP (≈ 0,0001 USD / bài).
 * spBoot ▸ lab = { id: [chủ đề, góc (,), sản phẩm (,), tóm tắt] } cho bài đang gửi app.
 * spDiag op=postai: chạy ngay ≤ 200 bài.
 */
const SPL = { VER: '1', MAX: 60, BATCH: 15, DAYS: 760, TEXT: 1500,
  ANG: { km: 'Khuyến mãi, ưu đãi, quà tặng', ev: 'Sự kiện, hội thảo, đào tạo, livestream', dk: 'Kêu gọi đăng ký, nhắn tin, liên hệ', ca: 'Ca lâm sàng, trước và sau',
    hd: 'Hướng dẫn, cách dùng, mẹo', cn: 'Tính năng, công nghệ, thông số', kh: 'Cảm nhận, đánh giá của bác sĩ', th: 'Thương hiệu, chúc mừng, tuyển dụng' },
  G: { sp: 'Sản phẩm (giới thiệu, khuyến mãi, hướng dẫn dùng sản phẩm)', ev: 'Sự kiện, hội thảo, đào tạo', kh: 'Khác (chúc mừng, thương hiệu, kiến thức chung, tuyển dụng)' } };

/** Lời dặn dựng lúc chạy (SPMS ở file khác — không đọc lúc nạp file). */
function spLabSys_() { return [
  'Bạn gắn nhãn bài đăng Facebook của trang MANI Dental và MANI Ophthalmic (MANI Medical Hanoi, nhà phân phối dụng cụ nha khoa, nhãn khoa, ngoại khoa hãng MANI Nhật Bản).',
  'Với mỗi bài (### id), trả về:',
  '- g: chủ đề chính: ' + Object.keys(SPL.G).map(function (k) { return k + ' = ' + SPL.G[k]; }).join('; ') + '. Bài sự kiện giới thiệu sản phẩm vẫn là ev.',
  '- ang: các góc nội dung có trong bài (có thể nhiều, có thể rỗng): ' + Object.keys(SPL.ANG).map(function (k) { return k + ' = ' + SPL.ANG[k]; }).join('; ') + '.',
  '- prods: mã nhóm sản phẩm MMH bài nói tới (rỗng nếu không nói sản phẩm cụ thể): ' + Object.keys(SPMS.PRODS).map(function (k) { return k + ' = ' + SPMS.PRODS[k]; }).join('; ') + '.',
  '  Chỉ chọn khi bài nhắc rõ sản phẩm / dòng sản phẩm đó (tên thương mại JIZAI, DIA-BURS, ManiFill, Mani Bond, Manipler, Eyeless… hoặc tên loại sản phẩm). Không đoán.',
  '- s: tóm tắt bài ≤ 20 từ tiếng Việt, nói bài về cái gì (không chép nguyên câu đầu). Không emoji, không dấu gạch ngang dài.'
].join('\n'); }

function spLabSchema_() {
  return { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['id', 'g', 'ang', 'prods', 's'],
    properties: { id: { type: 'string' }, g: { type: 'string', enum: Object.keys(SPL.G) },
      ang: { type: 'array', items: { type: 'string', enum: Object.keys(SPL.ANG) } },
      prods: { type: 'array', items: { type: 'string', enum: Object.keys(SPMS.PRODS) } }, s: { type: 'string' } } } } } };
}

/** Gọi Claude chung (v0.9): structured output ⇒ { o, tin, tout } | { error }. Cộng chi phí vào SP_AI_USE, kiểm trần SP_AI_CAP. */
function spClaudeCall_(sys, schema, content, maxTok, effort) {
  const P = spProps_(), key = spS_(P.getProperty('SP_CLAUDE_KEY'));
  if (!spAiOn_()) return { error: 'Phân tích bằng Claude đang tắt.', code: 'AI_OFF' };   // v1.4: công tắc
  if (!key) return { error: 'Chưa có khoá Claude (SP_CLAUDE_KEY).', code: 'NOAI' };
  if (spAiUse_().usd >= spAiCap_()) return { error: 'Đã chạm trần chi phí Claude tháng này (' + spAiCap_() + ' USD)', code: 'CAP' };
  const body = { model: SPMS.AI_MODEL, max_tokens: maxTok || 4000, system: sys,
    output_config: { effort: effort || 'low', format: { type: 'json_schema', schema: schema } },
    messages: [{ role: 'user', content: content }] };
  let res, j;
  try {
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21' }, payload: JSON.stringify(body) });
    j = spJson_(res.getContentText(), null);
  } catch (e) { return { error: 'Không gọi được Claude: ' + spRedact_(spMsg_(e)) }; }
  if (!j || j.type === 'error' || j.error) return { error: 'Claude báo lỗi: ' + spRedact_((j && j.error && j.error.message) || ('HTTP ' + res.getResponseCode())) };
  const u = spAiUse_(), ti = Number(j.usage && j.usage.input_tokens) || 0, to = Number(j.usage && j.usage.output_tokens) || 0;
  u.in += ti; u.out += to; u.n++; u.usd = Math.round((u.in * SPMS.PRICE_IN + u.out * SPMS.PRICE_OUT) / 1e6 * 1000) / 1000;
  P.setProperty('SP_AI_USE', JSON.stringify(u));
  if (j.stop_reason === 'refusal') return { error: 'Claude từ chối yêu cầu này' };
  if (j.stop_reason === 'max_tokens') return { error: 'Câu trả lời bị cắt (max_tokens)' };
  const o = spJson_((j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join(''), null);
  if (!o) return { error: 'Không đọc được kết quả Claude' };
  return { o: o, tin: ti, tout: to };
}

function spHash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, spS_(s))).slice(0, 12); }
function spClean_(s, n) { return spS_(s).replace(/[–—]/g, ',').slice(0, n || 300); }

/** task = { t: 'postAi', max? } — gắn nhãn bài mới / bài đổi nội dung (mới trước). */
function spLabRow_(x, y, tin, tout) {
  return [x.id, 'POSTS', y.g, (y.prods || []).join(','), (y.ang || []).join(','), x.pg, '', spClean_(y.s, 240), '', '', '', '', '', x.run, tin || 0, tout || 0, x.tries, '', spNow_()];
}
function spTaskPostAi_(task, deadline) {
  const bot = spBotOn_();   // v1.6: bot gói đăng ký ⇒ chỉ đưa việc vào hàng chờ AI_JOBS
  if (!bot && !spS_(spProps_().getProperty('SP_CLAUDE_KEY'))) return {};
  const pend = bot ? spBotPending_('label') : {};
  const lim = spDayAdd_(spToday_(), -SPL.DAYS), L = {}, todo = [], out = [];
  spRead_('AI_LABELS').forEach(function (r) { if (spS_(r[1]) === 'POSTS') L[spS_(r[0])] = r; });
  spRead_('POSTS').forEach(function (r) {
    const id = spS_(r[0]), d = spDT_(r[3]); if (!id || d.slice(0, 10) < lim) return;
    const m = spS_(r[5]), run = SPL.VER + '|' + spHash_(m), old = L[id];
    if (old && (spS_(old[11]) === 'x' || spS_(old[13]) === run || Number(old[16] || 0) >= 3)) return;
    if (pend[id]) return;
    if (!m) { out.push([id, 'POSTS', 'kh', '', '', spS_(r[1]), '', '', '', '', '', '', '', run, 0, 0, 0, '', spNow_()]); return; }   // bài chỉ có ảnh ⇒ không cần Claude
    todo.push({ id: id, d: d, pg: spS_(r[1]), m: m, run: run, tries: old ? Number(old[16] || 0) : 0 });
  });
  todo.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
  const pick = todo.slice(0, Number(task.max) || SPL.MAX), errs = [];
  let queued = 0;
  for (let i = 0; i < pick.length; i += SPL.BATCH) {
    if (Date.now() > deadline - 20000) break;
    const part = pick.slice(i, i + SPL.BATCH);
    const content = part.map(function (x) { return '### id: ' + x.id + ' · trang ' + (SP.PAGES[x.pg] || x.pg) + ' · ' + x.d.slice(0, 10) + '\n' + x.m.slice(0, SPL.TEXT); }).join('\n\n');
    if (bot) { spJobAdd_('label', '', { part: part.map(function (x) { return { id: x.id, pg: x.pg, run: x.run, tries: x.tries }; }) }, spLabSys_(), spLabSchema_(), content, 'tự động'); queued += part.length; continue; }
    const res = spClaudeCall_(spLabSys_(), spLabSchema_(), content, 6000, 'low');
    if (res.error) {
      errs.push(res.error);
      part.forEach(function (x) { out.push([x.id, 'POSTS'].concat(spU_(11), [undefined, undefined, undefined, x.tries + 1, spClean_(res.error, 200), spNow_()])); });
      if (res.code || /401|403/.test(res.error)) break;
      continue;
    }
    const by = {}; (res.o.items || []).forEach(function (x) { by[spS_(x.id)] = x; });
    part.forEach(function (x) {
      const y = by[x.id]; if (!y) return;
      out.push(spLabRow_(x, y, Math.round(res.tin / part.length), Math.round(res.tout / part.length)));
    });
  }
  const up = spUpsert_('AI_LABELS', out, { keep: true });
  return { rows: { 'AI_LABELS': up.add + up.upd }, queued: queued, error: errs.join(' | ') };
}

/** Nhãn của các bài app cần (ids = { id: 1 }) ⇒ { id: [chủ đề, góc, sản phẩm, tóm tắt] }. */
function spLabMap_(ids) {
  const o = {};
  try {
    spRead_('AI_LABELS').forEach(function (r) {
      const id = spS_(r[0]);
      if (spS_(r[1]) !== 'POSTS' || !ids[id] || !spS_(r[2])) return;
      o[id] = [spS_(r[2]), spS_(r[4]), spS_(r[3]), spS_(r[7]).slice(0, 160)];
    });
  } catch (e) {}
  return o;
}
