/**
 * MMH SOCIAL PULSE — TIN NHẮN MESSENGER (chỉ đọc) · v0.5 · 06/12/2026 (người dùng yêu cầu: đọc, tóm tắt, phân tích tin nhắn trang)
 *
 * Quyền Meta: pages_messaging (đã cấp 06/12/2026, app ở chế độ phát triển — người có vai trò trong app đọc được, không cần xét duyệt).
 * Meta chỉ cho đọc ~20 tin gần nhất / cuộc trò chuyện ⇒ máy chủ đọc mỗi 15 phút và GIỮ LẠI nội dung để tổng hợp về sau.
 *
 * Bảo vệ thông tin khách (quy tắc người dùng chốt từ đầu cho người bình luận):
 *   - Sheet KHÔNG lưu tên, ảnh đại diện, mã Facebook của khách: chỉ "Mã khách" = băm (không đảo ngược được) để đếm khách quay lại.
 *   - Nội dung lưu đã ẩn: số điện thoại ⇒ [SĐT], email ⇒ [email], dãy số dài ⇒ [số], tên khách ⇒ [khách].
 *   - Claude chỉ nhận nội dung đã ẩn. Tên + nội dung gốc chỉ đọc trực tiếp từ Meta khi người có quyền mở 1 cuộc trò chuyện (spMsgOpen), không lưu.
 *   - Người được xem nội dung + tên: Admin · Giám đốc · HOD · nhóm Marketing (spMsgCan_, đề xuất — chờ người dùng chốt). Người khác: số liệu + tóm tắt.
 *
 * Phân tích (Claude Haiku 5.5, khoá SP_CLAUDE_KEY): mỗi cuộc trò chuyện ⇒ chủ đề · nhóm sản phẩm MMH · mức nhu cầu mua · tóm tắt 1 câu · cần gọi lại.
 *   Chỉ chạy lại khi nội dung đổi (dấu MD5). Trần chi phí SP_AI_CAP (USD / tháng, mặc định 5), đếm SP_AI_USE.
 */

const SPMS = {
  FIRST_DAYS: 90,          // lần đầu đọc 90 ngày
  MAX_CONV: 300,           // ≤ 300 cuộc trò chuyện / trang / lượt
  KEEP_MSG: 40,            // giữ ≤ 40 tin gần nhất / cuộc trò chuyện
  TEXT_MAX: 600,           // ≤ 600 ký tự / tin
  AI_MODEL: 'claude-haiku-5-5',
  AI_BATCH: 8,
  AI_MAX: 40,              // ≤ 40 cuộc trò chuyện / lượt
  AI_CAP: 5,               // USD / tháng
  PRICE_IN: 0.10, PRICE_OUT: 0.50,   // USD / triệu token (Haiku 5.5, lời nhắc ≤ 100K)
  TOPICS: { gia: 'Hỏi giá', mua: 'Muốn mua / đặt hàng', sp: 'Hỏi sản phẩm / cách dùng', ev: 'Sự kiện · đào tạo', npp: 'Tìm nơi mua / đại lý',
    kn: 'Khiếu nại · lỗi sản phẩm', hop: 'Hợp tác · tuyển dụng', spam: 'Rác · quảng cáo', khac: 'Khác' },
  PRODS: { 'NK-TRAM-TAY': 'Trâm nội nha cầm tay', 'NK-TRAM-MAY': 'Trâm máy JIZAI và dụng cụ máy nội nha', 'NK-TRAM-BIT': 'Dụng cụ trám bít ống tủy',
    'NK-MUI-KHOAN': 'Mũi khoan nha khoa (DIA-BURS, Carbide, IPR)', 'NK-CHI': 'Chỉ khâu nha khoa', 'NK-COMPOSITE': 'Composite ManiFill (MMG)',
    'NK-KEO-DAN': 'Keo dán ManiBond (MMG)', 'NK-TAY-TRANG': 'Tẩy trắng răng ManiShine (MMG)', 'MK-DAO': 'Dao phẫu thuật nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa',
    'MK-TROCAR': 'Trocar cắt dịch kính', 'MK-KEP': 'Kìm vi phẫu nhãn khoa', 'MK-MOC-BE': 'Móc mở vùng bè', 'NG-MANIPLER': 'Kìm đính da Manipler', 'NG-KIM': 'Kim khâu Eyeless và kim thép' }
};

// ---------------------------------------------------------------- ẩn thông tin cá nhân
function spMsgHide_(text, names) {
  let s = spS_(text);
  (names || []).forEach(function (n) {
    n = spS_(n);
    if (n.length < 2) return;
    s = s.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[khách]');
  });
  return s
    .replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(\+?84|0)[\s.\-]?\d(?:[\s.\-]?\d){7,9}/g, '[SĐT]')
    .replace(/\d(?:[\s.\-]?\d){8,}/g, '[số]');
}

/** Tên cần ẩn: họ tên đầy đủ + 2 chữ cuối (cách gọi thường gặp), không lấy chữ ≤ 2 ký tự. */
function spMsgNames_(full) {
  const n = spS_(full), w = n.split(/\s+/).filter(Boolean), out = [];
  if (n) out.push(n);
  if (w.length >= 3) out.push(w.slice(-2).join(' '));
  return out;
}

function spMsgCode_(psid) {
  const salt = spS_(spProps_().getProperty('SP_MSG_SALT')) || (function () { const x = Utilities.getUuid(); spProps_().setProperty('SP_MSG_SALT', x); return x; })();
  return 'K' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + psid)).replace(/[^A-Za-z0-9]/g, '').slice(0, 9);
}

function spMsgTime_(iso) { const d = new Date(iso); return isNaN(d) ? '' : Utilities.formatDate(d, SP.TZ, 'yyyy-MM-dd HH:mm'); }

// ---------------------------------------------------------------- đọc Meta ⇒ tab MSGS
/** task = { t: 'msgs', id: <trang> } — đọc cuộc trò chuyện có tin mới từ mốc SP_MSG_SINCE_<trang>. */
function spTaskMsgs_(task, deadline) {
  const id = task.id, P = spProps_(), tok = spPageToken_(id), cfg = spCfg_();
  const sinceKey = 'SP_MSG_SINCE_' + id;
  const since = spS_(P.getProperty(sinceKey)) || new Date(Date.now() - SPMS.FIRST_DAYS * 86400000).toISOString();
  const F = 'id,updated_time,messages.limit(' + SPMS.KEEP_MSG + '){id,message,created_time,from,sticker,attachments{mime_type}}';
  let r = spGraph_(id + '/conversations', { fields: F, limit: 25 }, tok), seen = 0, newest = '', stop = false;
  const old = {};
  spRead_('MSGS').forEach(function (x) { old[spS_(x[0])] = x; });
  const out = [];
  for (let guard = 0; guard < 40 && !stop; guard++) {
    if (r.error) return { error: 'Tin nhắn ' + (cfg.pages[id] || id) + ': ' + r.error.message + (r.error.code === 10 || r.error.code === 200 || r.error.code === 230 ? ' (khoá chưa có quyền pages_messaging cho trang này)' : '') };
    (r.data || []).forEach(function (c) {
      if (stop) return;
      if (!newest || c.updated_time > newest) newest = c.updated_time;
      if (c.updated_time < since) { stop = true; return; }
      if (++seen > SPMS.MAX_CONV) { stop = true; return; }
      const row = spMsgRow_(c, id, cfg.pages[id] || '', old[c.id]);
      if (row) out.push(row);
    });
    if (stop || !r.paging || !r.paging.next || Date.now() > deadline - 8000) break;
    r = spGraph_(r.paging.next, null, null);
  }
  const up = spUpsert_('MSGS', out, { keep: true });
  if (newest) P.setProperty(sinceKey, new Date(new Date(newest).getTime() - 120000).toISOString());   // lùi 2 phút cho chắc
  return { rows: { MSGS: up.add + up.upd } };
}

/** 1 cuộc trò chuyện ⇒ 1 dòng MSGS (đã ẩn tên / SĐT), gộp với tin cũ đã lưu (Meta chỉ trả ~20 tin gần nhất). */
function spMsgRow_(c, pageId, pageName, oldRow) {
  const list = ((c.messages && c.messages.data) || []).slice().reverse();     // cũ ⇒ mới
  let names = [], psid = '';
  list.forEach(function (m) { const f = m.from || {}; if (f.id && f.id !== pageId) { psid = psid || f.id; if (f.name && names.indexOf(f.name) < 0) names.push(f.name); } });
  let hide = [];
  names.forEach(function (n) { hide = hide.concat(spMsgNames_(n)); });
  const fresh = list.map(function (m) {
    const own = m.from && m.from.id === pageId;
    let t = spS_(m.message);
    if (!t) t = m.sticker ? '[nhãn dán]' : (m.attachments && m.attachments.data && m.attachments.data.length ? '[' + (/image/.test(m.attachments.data[0].mime_type || '') ? 'ảnh' : 'tệp') + ']' : '[không có chữ]');
    return [own ? 'p' : 'k', spMsgTime_(m.created_time), spMsgHide_(t, hide).slice(0, SPMS.TEXT_MAX), spS_(m.id).slice(-12)];
  });
  // gộp tin cũ đã lưu (giữ tin đã trôi khỏi 20 tin gần nhất), không trùng theo mã tin
  const prev = oldRow ? (spJson_(spS_(oldRow[12]), []) || []) : [];
  const have = {};
  fresh.forEach(function (m) { if (m[3]) have[m[3]] = 1; });
  let all = prev.filter(function (m) { return !m[3] || !have[m[3]]; }).concat(fresh);
  all.sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; });
  if (all.length > SPMS.KEEP_MSG * 3) all = all.slice(-SPMS.KEEP_MSG * 3);
  if (!all.length) return null;
  let js = JSON.stringify(all);
  while (js.length > 40000 && all.length > 5) { all = all.slice(5); js = JSON.stringify(all); }
  // số liệu: tin khách / tin trang, thời gian phản hồi (phút), còn chờ trả lời
  let nk = 0, np = 0, firstRe = '', sum = 0, cnt = 0, waitFrom = '';
  all.forEach(function (m) {
    if (m[0] === 'k') { nk++; if (!waitFrom) waitFrom = m[1]; }
    else { np++; if (waitFrom) { const mins = (new Date(m[1].replace(' ', 'T') + ':00+07:00') - new Date(waitFrom.replace(' ', 'T') + ':00+07:00')) / 60000; if (mins >= 0) { if (firstRe === '') firstRe = Math.round(mins); sum += mins; cnt++; } waitFrom = ''; } }
  });
  const last = all[all.length - 1];
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, js)).slice(0, 16);
  return [c.id, pageId, pageName, "'" + all[0][1], "'" + last[1], all.length, nk, np, firstRe, cnt ? Math.round(sum / cnt) : '', last[0] === 'k' ? 'x' : '',
    psid ? spMsgCode_(psid) : (oldRow ? spS_(oldRow[11]) : ''), "'" + js, sig, spNow_()];
  // cột 16+ (AI) giữ nguyên nhờ opt.keep
}

// ---------------------------------------------------------------- Claude phân tích
function spAiUse_() {
  const m = Utilities.formatDate(new Date(), SP.TZ, 'yyyy-MM');
  const u = spJson_(spProps_().getProperty('SP_AI_USE'), null);
  return u && u.m === m ? u : { m: m, in: 0, out: 0, usd: 0, n: 0 };
}
function spAiCap_() { const v = Number(spProps_().getProperty('SP_AI_CAP')); return v > 0 ? v : SPMS.AI_CAP; }

const SPMS_SYS = [
  'Bạn phân tích tin nhắn Messenger gửi tới trang Facebook của MANI Medical Hanoi (MMH), nhà phân phối dụng cụ nha khoa, nhãn khoa, ngoại khoa của hãng MANI (Nhật Bản) tại Việt Nam.',
  'Khách nhắn thường là bác sĩ, nha sĩ, phòng khám, đại lý. Dòng "K:" là khách, "MMH:" là trang trả lời. Tên và số điện thoại đã được ẩn ([khách], [SĐT]).',
  'Với mỗi cuộc trò chuyện, trả về:',
  '- topic: một chủ đề chính trong ' + Object.keys(SPMS.TOPICS).map(function (k) { return k + ' = ' + SPMS.TOPICS[k]; }).join('; ') + '.',
  '- products: mã nhóm sản phẩm MMH khách hỏi tới (có thể rỗng): ' + Object.keys(SPMS.PRODS).map(function (k) { return k + ' = ' + SPMS.PRODS[k]; }).join('; ') + '.',
  '  Chỉ chọn nhóm khi khách hoặc trang nhắc rõ sản phẩm đó. Không đoán.',
  '- need: mức nhu cầu mua của khách: cao (muốn mua / hỏi giá cụ thể / hỏi nơi mua), vua (quan tâm, tìm hiểu), thap (không có ý mua).',
  '- summary: 1 câu tiếng Việt ngắn (≤ 25 từ), nói khách cần gì và trang đã trả lời chưa. Không ghi tên, số điện thoại. Không dùng dấu gạch ngang dài.',
  '- call: true nếu nên chuyển cho Sales liên hệ lại (khách muốn mua, hỏi giá, hỏi đại lý, khiếu nại chưa xử lý xong).'
].join('\n');

function spMsgSchema_() {
  return { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['id', 'topic', 'products', 'need', 'summary', 'call'],
    properties: { id: { type: 'string' }, topic: { type: 'string', enum: Object.keys(SPMS.TOPICS) },
      products: { type: 'array', items: { type: 'string', enum: Object.keys(SPMS.PRODS) } },
      need: { type: 'string', enum: ['cao', 'vua', 'thap'] }, summary: { type: 'string' }, call: { type: 'boolean' } } } } } };
}

/** Gọi Claude cho 1 lô cuộc trò chuyện [{id, text}] ⇒ { items } | { error }. */
function spClaude_(batch) {
  const key = spS_(spProps_().getProperty('SP_CLAUDE_KEY'));
  if (!key) return { error: 'Chưa có khoá Claude (SP_CLAUDE_KEY).' };
  const body = {
    model: SPMS.AI_MODEL, max_tokens: 4000, system: SPMS_SYS,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: spMsgSchema_() } },
    messages: [{ role: 'user', content: batch.map(function (b) { return '### id: ' + b.id + '\n' + b.text; }).join('\n\n') }]
  };
  let res, j;
  try {
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21' }, payload: JSON.stringify(body) });
    j = spJson_(res.getContentText(), null);
  } catch (e) { return { error: 'Không gọi được Claude: ' + spRedact_(spMsg_(e)) }; }
  if (!j || j.type === 'error' || j.error) return { error: 'Claude báo lỗi: ' + spRedact_((j && j.error && j.error.message) || ('HTTP ' + res.getResponseCode())) };
  const u = spAiUse_(), ti = Number(j.usage && j.usage.input_tokens) || 0, to = Number(j.usage && j.usage.output_tokens) || 0;
  u.in += ti; u.out += to; u.n++; u.usd = Math.round((u.in * SPMS.PRICE_IN + u.out * SPMS.PRICE_OUT) / 1e6 * 1000) / 1000;
  spProps_().setProperty('SP_AI_USE', JSON.stringify(u));
  if (j.stop_reason === 'refusal') return { error: 'Claude từ chối lô này' };
  if (j.stop_reason === 'max_tokens') return { error: 'Câu trả lời bị cắt (max_tokens)' };
  const txt = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
  const o = spJson_(txt, null);
  if (!o || !Array.isArray(o.items)) return { error: 'Không đọc được kết quả Claude' };
  return { items: o.items };
}

/** task = { t: 'msgAi' } — phân tích cuộc trò chuyện có nội dung mới. */
function spTaskMsgAi_(task, deadline) {
  if (!spS_(spProps_().getProperty('SP_CLAUDE_KEY'))) return {};
  if (spAiUse_().usd >= spAiCap_()) return { error: 'Đã chạm trần chi phí Claude tháng này (' + spAiCap_() + ' USD)' };
  const R = spRead_('MSGS'), todo = [];
  R.forEach(function (r) { if (spS_(r[0]) && Number(r[6]) > 0 && spS_(r[20]) !== spS_(r[13]) && Number(r[22] || 0) < 3) todo.push(r); });
  todo.sort(function (a, b) { return spDT_(b[4]) < spDT_(a[4]) ? -1 : 1; });   // mới trước
  const pick = todo.slice(0, SPMS.AI_MAX), out = [];
  let errs = [];
  for (let i = 0; i < pick.length; i += SPMS.AI_BATCH) {
    if (Date.now() > deadline - 20000) break;
    const part = pick.slice(i, i + SPMS.AI_BATCH);
    const batch = part.map(function (r) {
      const ms = (spJson_(spS_(r[12]), []) || []).slice(-30);
      return { id: spS_(r[0]), text: ms.map(function (m) { return (m[0] === 'p' ? 'MMH: ' : 'K: ') + m[2]; }).join('\n').slice(-4000) };
    });
    const res = spClaude_(batch);
    if (res.error) {
      errs.push(res.error);
      part.forEach(function (r) { out.push([spS_(r[0])].concat(spU_(21), [Number(r[22] || 0) + 1])); });
      if (/trần|khoá|401|403/.test(res.error)) break;
      continue;
    }
    const by = {};
    res.items.forEach(function (x) { by[spS_(x.id)] = x; });
    part.forEach(function (r) {
      const x = by[spS_(r[0])];
      if (!x) return;
      out.push([spS_(r[0])].concat(spU_(14), [x.topic, (x.products || []).join(','), x.need, spS_(x.summary).replace(/[–—]/g, ',').slice(0, 300), x.call ? 'x' : '', spS_(r[13]), spNow_(), 0]));
    });
  }
  const up = spUpsert_('MSGS', out, { keep: true, only: true });
  return { rows: { 'MSGS (AI)': up.upd }, error: errs.length ? errs.join(' | ') : '' };
}

// ---------------------------------------------------------------- cho app
/** Người được xem nội dung + tên khách (đề xuất, chờ người dùng chốt): Admin · Giám đốc · HOD · nhóm Marketing. */
function spMsgCan_(me) {
  return !!(me && (me.admin || /director|hod/i.test(me.level) || /marketing/i.test(me.dept || '')));
}

/** spMsgs {tk, from, to} — cuộc trò chuyện có tin trong khoảng. Người không có quyền: không có nội dung tin. */
function spMsgs_(me, p) {
  const re = /^\d{4}-\d\d-\d\d$/, today = spToday_();
  const from = re.test(spS_(p.from)) ? spS_(p.from) : spDayAdd_(today, -27), to = re.test(spS_(p.to)) ? spS_(p.to) : today;
  const can = spMsgCan_(me);
  const key = 'spmsg2_' + (can ? 1 : 0) + '_' + from + '_' + to + '_' + spS_(spProps_().getProperty('SP_BOOT_GEN')).slice(-7);
  try { const hit = spBigGet_(key); if (hit) return JSON.parse(hit); } catch (e) {}
  const list = [];
  spRead_('MSGS').forEach(function (r) {
    const ta = spDT_(r[3]), tb = spDT_(r[4]), a = ta.slice(0, 10), b = tb.slice(0, 10);
    if (!spS_(r[0]) || b < from || a > to) return;
    const ms = spJson_(spS_(r[12]), []) || [];
    const inR = ms.filter(function (m) { const d = m[1].slice(0, 10); return d >= from && d <= to; });
    const o = { id: spS_(r[0]), pg: spS_(r[1]), a: ta, b: tb, n: Number(r[5]) || 0, nk: Number(r[6]) || 0, np: Number(r[7]) || 0,
      fr: spNum_(r[8]), av: spNum_(r[9]), un: spS_(r[10]) === 'x', cu: spS_(r[11]),
      ink: inR.filter(function (m) { return m[0] === 'k'; }).length, inp: inR.filter(function (m) { return m[0] === 'p'; }).length,
      kt: inR.filter(function (m) { return m[0] === 'k'; }).map(function (m) { return m[1]; }),
      ai: spS_(r[15]) ? { t: spS_(r[15]), p: spS_(r[16]) ? spS_(r[16]).split(',') : [], need: spS_(r[17]), s: spS_(r[18]), call: spS_(r[19]) === 'x' } : null };
    if (can) o.tx = ms.slice(-40).map(function (m) { return [m[0], m[1], m[2]]; });
    list.push(o);
  });
  list.sort(function (x, y) { return x.b < y.b ? 1 : -1; });
  const P = spProps_();
  const out = { ok: true, from: from, to: to, can: can, list: list, topics: SPMS.TOPICS, ai: { use: spAiUse_(), cap: spAiCap_(), on: !!P.getProperty('SP_CLAUDE_KEY') } };
  try { spBigPut_(key, JSON.stringify(out), 600); } catch (e) {}
  return out;
}

/** Chẩn đoán (key / Admin): spMsgs như app thấy (from / to, mặc định 90 ngày) — chỉ số đếm, không nội dung. */
function spMsgCount_(p) {
  const R = spRead_('MSGS'), today = spToday_();
  const r = spMsgs_({ admin: true }, { from: spS_(p.from) || spDayAdd_(today, -89), to: spS_(p.to) || today });
  const by = {};
  r.list.forEach(function (c) { const x = by[c.pg] || (by[c.pg] = { conv: 0, khach: 0, ai: 0, call: 0, wait: 0 }); x.conv++; if (c.ink) x.khach++; if (c.ai) x.ai++; if (c.ai && c.ai.call) x.call++; if (c.un) x.wait++; });
  return { rows: R.length, dateCells: R.filter(function (x) { return x[3] instanceof Date || x[4] instanceof Date; }).length, from: r.from, to: r.to, list: r.list.length, byPage: by, ai: r.ai };
}

/** spMsgOpen {tk, id} — đọc thẳng từ Meta 1 cuộc trò chuyện (tên khách + nội dung gốc), KHÔNG lưu. Chỉ người có quyền. */
function spMsgOpen_(me, p) {
  if (!spMsgCan_(me)) return { ok: false, code: 'PERM', error: 'Chỉ Admin, Giám đốc, HOD và nhóm Marketing xem được tên khách và nội dung gốc.' };
  const id = spS_(p.id);
  if (!/^t_[\w-]+$/.test(id)) return { ok: false, error: 'Mã cuộc trò chuyện không hợp lệ' };
  let pg = '';
  spRead_('MSGS').forEach(function (r) { if (spS_(r[0]) === id) pg = spS_(r[1]); });
  if (!pg) return { ok: false, error: 'Không có cuộc trò chuyện này' };
  const x = spGraph_(id, { fields: 'participants,messages.limit(40){message,created_time,from}' }, spPageToken_(pg));
  if (x.error) return { ok: false, error: 'Meta: ' + x.error.message };
  const who = ((x.participants && x.participants.data) || []).filter(function (u) { return u.id !== pg; }).map(function (u) { return u.name || ''; });
  const ms = ((x.messages && x.messages.data) || []).slice().reverse().map(function (m) { return [m.from && m.from.id === pg ? 'p' : 'k', spMsgTime_(m.created_time), spS_(m.message)]; });
  spLog_('spMsgOpen', 'OK', (me.pic || me.local) + ' mở 1 cuộc trò chuyện');   // không ghi tên khách
  return { ok: true, id: id, pg: pg, who: who, tx: ms, inbox: 'https://business.facebook.com/latest/inbox/all?asset_id=' + pg };
}

/** Chẩn đoán (key / Admin): đếm cuộc trò chuyện mỗi trang đọc được — không trả tên, không trả nội dung. */
function spMsgProbe_() {
  const cfg = spCfg_(), out = {};
  Object.keys(cfg.pages).forEach(function (id) {
    let tok;
    try { tok = spPageToken_(id); } catch (e) { out[id] = { error: spMsg_(e) }; return; }
    const r = spGraph_(id + '/conversations', { fields: 'id,updated_time,message_count,unread_count', limit: 25 }, tok);
    if (r.error) { out[id] = { error: r.error.message, code: r.error.code }; return; }
    const d = r.data || [];
    out[id] = { name: cfg.pages[id], read: d.length, newest: d[0] ? d[0].updated_time : '', unread: d.reduce(function (s, c) { return s + (Number(c.unread_count) || 0); }, 0),
      more: !!(r.paging && r.paging.next) };
  });
  return out;
}
