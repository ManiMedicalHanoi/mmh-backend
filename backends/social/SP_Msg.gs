/**
 * MMH SOCIAL PULSE — TIN NHẮN MESSENGER (chỉ đọc) · v0.5 · 06/12/2026 (người dùng yêu cầu: đọc, tóm tắt, phân tích tin nhắn trang)
 *
 * Quyền Meta: pages_messaging (đã cấp 06/12/2026, app ở chế độ phát triển — người có vai trò trong app đọc được, không cần xét duyệt).
 * Meta chỉ cho đọc ~20 tin gần nhất / cuộc trò chuyện ⇒ máy chủ đọc mỗi 15 phút và GIỮ LẠI nội dung để tổng hợp về sau.
 *
 * v0.7 · 06/12/2026 (người dùng yêu cầu: hiện TÊN khách, thống kê khách quan tâm gì, đến từ bài / quảng cáo nào):
 *   - Cột "Tên khách" (tên Facebook) — CHỈ trả cho người có quyền (spMsgCan_); Claude vẫn chỉ nhận nội dung đã ẩn tên / SĐT.
 *   - Nguồn cuộc trò chuyện (Meta): dòng hệ thống "… replied to an ad." ⇒ ad|ngày · nhãn source:pages:private_reply ⇒ cmt (từ bình luận)
 *     · khách bấm "Bắt đầu" ⇒ trang. Quảng cáo nào: Claude chọn trong các chiến dịch có kết quả tin nhắn hôm đó (tab ADS) theo nội dung;
 *     chiến dịch ⇒ bài đăng qua cột "QC · chiến dịch" của POSTS.
 *   - Claude thêm: khía cạnh khách quan tâm (giá, công dụng, tính năng / công nghệ, cách dùng, màu / quy cách, mua / giao hàng, đào tạo,
 *     so sánh, khiếu nại), chi tiết nhu cầu, từ khoá khách nhắc, loại khách. Phân tích lại mọi cuộc trò chuyện 1 lần (AI_VER 2).
 *
 * Bảo vệ thông tin khách (quy tắc gốc v0.5 — v0.7 bỏ phần "không lưu tên" theo yêu cầu người dùng):
 *   - Sheet KHÔNG lưu ảnh đại diện, mã Facebook, SĐT, email của khách; "Mã khách" = băm để đếm khách quay lại.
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
  AI_MAX: 64,              // ≤ 64 cuộc trò chuyện / lượt (lượt 15 phút: 16)
  AI_VER: '3',             // v0.7.1: tóm tắt gọi người trả lời là "nhân viên" (không "trang")
  //                         AI_VER đổi ⇒ phân tích lại mọi cuộc trò chuyện (v0.7: khía cạnh, chi tiết, từ khoá, loại khách, nguồn)
  READ_VER: '2',           // đổi ⇒ đọc lại toàn bộ cuộc trò chuyện 90 ngày 1 lần (v0.7: lấy tên khách + nhãn nguồn cho dòng cũ)
  AI_CAP: 5,               // USD / tháng
  PRICE_IN: 0.10, PRICE_OUT: 0.50,   // USD / triệu token (Haiku 5.5, lời nhắc ≤ 100K)
  TOPICS: { gia: 'Hỏi giá', mua: 'Muốn mua / đặt hàng', sp: 'Hỏi sản phẩm / cách dùng', ev: 'Sự kiện · đào tạo', npp: 'Tìm nơi mua / đại lý',
    kn: 'Khiếu nại · lỗi sản phẩm', hop: 'Hợp tác · tuyển dụng', spam: 'Rác · quảng cáo', khac: 'Khác' },
  PRODS: { 'NK-TRAM-TAY': 'Trâm nội nha cầm tay', 'NK-TRAM-MAY': 'Trâm máy JIZAI và dụng cụ máy nội nha', 'NK-TRAM-BIT': 'Dụng cụ trám bít ống tủy',
    'NK-MUI-KHOAN': 'Mũi khoan nha khoa (DIA-BURS, Carbide, IPR)', 'NK-CHI': 'Chỉ khâu nha khoa', 'NK-COMPOSITE': 'Composite ManiFill (MMG)',
    'NK-KEO-DAN': 'Keo dán ManiBond (MMG)', 'NK-TAY-TRANG': 'Tẩy trắng răng ManiShine (MMG)', 'MK-DAO': 'Dao phẫu thuật nhãn khoa', 'MK-CHI': 'Chỉ khâu nhãn khoa',
    'MK-TROCAR': 'Trocar cắt dịch kính', 'MK-KEP': 'Kìm vi phẫu nhãn khoa', 'MK-MOC-BE': 'Móc mở vùng bè', 'NG-MANIPLER': 'Kìm đính da Manipler', 'NG-KIM': 'Kim khâu Eyeless và kim thép' },
  ASPECTS: { gia: 'Giá, khuyến mãi', congdung: 'Công dụng, chỉ định', tinhnang: 'Tính năng, công nghệ', cachdung: 'Cách dùng, kỹ thuật',
    quycach: 'Màu, cỡ, quy cách', muahang: 'Mua, giao hàng', daotao: 'Đào tạo, hội thảo', sosanh: 'So sánh hãng khác', khieunai: 'Lỗi, đổi trả' },
  KH: { bs: 'Bác sĩ', pk: 'Phòng khám, bệnh viện', dl: 'Đại lý, cửa hàng', sv: 'Sinh viên', bn: 'Người bệnh', khac: 'Chưa rõ' },
  SRC: { ad: 'Quảng cáo', ad2: 'Có thể từ quảng cáo', cmt: 'Bình luận bài đăng', trang: 'Nút nhắn tin trên trang', tu: 'Khách tự nhắn', '': 'Chưa rõ' }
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
  const sinceKey = 'SP_MSG_SINCE_' + id, verKey = 'SP_MSG_READV_' + id, full = spS_(P.getProperty(verKey)) !== SPMS.READ_VER;
  const since = (!full && spS_(P.getProperty(sinceKey))) || new Date(Date.now() - SPMS.FIRST_DAYS * 86400000).toISOString();
  const F = 'id,updated_time,participants{id,name},messages.limit(' + SPMS.KEEP_MSG + '){id,message,created_time,from,sticker,tags,attachments{mime_type}}';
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
  if (full && Date.now() <= deadline - 8000) P.setProperty(verKey, SPMS.READ_VER);
  return { rows: { MSGS: up.add + up.upd } };
}

/** 1 cuộc trò chuyện ⇒ 1 dòng MSGS (đã ẩn tên / SĐT), gộp với tin cũ đã lưu (Meta chỉ trả ~20 tin gần nhất). */
function spMsgRow_(c, pageId, pageName, oldRow) {
  const list = ((c.messages && c.messages.data) || []).slice().reverse();     // cũ ⇒ mới
  let names = [], psid = '', cmt = false;
  ((c.participants && c.participants.data) || []).forEach(function (u) { if (u.id && u.id !== pageId) { psid = psid || u.id; if (u.name && names.indexOf(u.name) < 0) names.push(u.name); } });
  list.forEach(function (m) {
    const f = m.from || {}; if (f.id && f.id !== pageId) { psid = psid || f.id; if (f.name && names.indexOf(f.name) < 0) names.push(f.name); }
    ((m.tags && m.tags.data) || []).forEach(function (t) { if (/private_reply/.test(spS_(t.name))) cmt = true; });
  });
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
  const src = spMsgSrc_(all, cmt) || (oldRow ? spS_(oldRow[24]) : '');
  return [c.id, pageId, pageName, "'" + all[0][1], "'" + last[1], all.length, nk, np, firstRe, cnt ? Math.round(sum / cnt) : '', last[0] === 'k' ? 'x' : '',
    psid ? spMsgCode_(psid) : (oldRow ? spS_(oldRow[11]) : ''), "'" + js, sig, spNow_()]
    .concat(spU_(8), [names[0] || (oldRow ? spS_(oldRow[23]) : ''), src]);
  // cột 16–23 (AI) và 26+ (AI v0.7) giữ nguyên nhờ opt.keep
}

/** Nguồn theo tín hiệu Meta: ad|yyyy-MM-dd (dòng "… replied to an ad.") · cmt (trả lời riêng từ bình luận) · trang (nút "Bắt đầu"). */
function spMsgSrc_(all, cmt) {
  for (let i = 0; i < all.length; i++) {
    const t = spS_(all[i][2]);
    if (/replied to (an|your) ad|đã trả lời (một )?quảng cáo|trả lời quảng cáo/i.test(t)) return 'ad|' + spS_(all[i][1]).slice(0, 10);
  }
  if (cmt || all.some(function (m) { return /replied to your (comment|post)|trả lời bình luận|bình luận của bạn/i.test(spS_(m[2])); })) return 'cmt';
  const k = all.filter(function (m) { return m[0] === 'k'; })[0];
  if (k && /^(bắt đầu|get started)$/i.test(spS_(k[2]))) return 'trang';
  return '';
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
  'Khách nhắn thường là bác sĩ, nha sĩ, phòng khám, đại lý. Dòng "K:" là khách, "NV:" là nhân viên MMH trả lời (kể cả tin trả lời tự động). Tên và số điện thoại đã được ẩn ([khách], [SĐT]).',
  'Với mỗi cuộc trò chuyện, trả về:',
  '- topic: một chủ đề chính trong ' + Object.keys(SPMS.TOPICS).map(function (k) { return k + ' = ' + SPMS.TOPICS[k]; }).join('; ') + '.',
  '- products: mã nhóm sản phẩm MMH khách hỏi tới (có thể rỗng): ' + Object.keys(SPMS.PRODS).map(function (k) { return k + ' = ' + SPMS.PRODS[k]; }).join('; ') + '.',
  '  Chỉ chọn nhóm khi khách hoặc nhân viên nhắc rõ sản phẩm đó. Không đoán.',
  '- need: mức nhu cầu mua của khách: cao (muốn mua / hỏi giá cụ thể / hỏi nơi mua), vua (quan tâm, tìm hiểu), thap (không có ý mua).',
  '- summary: 1 câu tiếng Việt ngắn (≤ 25 từ), nói khách cần gì và nhân viên đã trả lời chưa. Người trả lời luôn gọi là "nhân viên" (vd. "nhân viên đã gửi báo giá"), KHÔNG gọi là "trang" hay "fanpage". Không ghi tên, số điện thoại. Không dùng dấu gạch ngang dài.',
  '- call: true nếu nên chuyển cho Sales liên hệ lại (khách muốn mua, hỏi giá, hỏi đại lý, khiếu nại chưa xử lý xong).',
  '- aspects: các khía cạnh khách quan tâm (có thể nhiều): ' + Object.keys(SPMS.ASPECTS).map(function (k) { return k + ' = ' + SPMS.ASPECTS[k]; }).join('; ') + '.',
  '  tinhnang = hỏi công nghệ, vật liệu, thông số, độ bền, độ bóng, độ cứng; congdung = dùng cho ca nào, trường hợp nào; cachdung = thao tác, quy trình, kỹ thuật dùng.',
  '- detail: khách cần CHÍNH XÁC điều gì, ≤ 18 từ, cụ thể (vd. "giá combo 2 tuýp Nano kèm quà", "màu A2 có sẵn không", "đăng ký hội thảo ghép xương 15/12"). Không ghi tên, SĐT.',
  '- kw: tối đa 5 từ khoá ngắn khách thật sự nhắc (tên sản phẩm, màu, cỡ, kỹ thuật, tên sự kiện). Viết đúng chữ khách dùng nhưng chuẩn chính tả. Không ghi tên người.',
  '- kh: loại khách: bs = bác sĩ / nha sĩ cá nhân, pk = phòng khám / bệnh viện, dl = đại lý / cửa hàng, sv = sinh viên, bn = người bệnh / người dân, khac = chưa rõ.',
  '- src: nguồn khách: ad = Meta ghi khách đến từ quảng cáo (dòng "Nguồn Meta: quảng cáo"); cmt = từ bình luận bài đăng; trang = bấm nút nhắn tin trên trang (tin đầu "Bắt đầu");',
  '  ad2 = không có dòng Nguồn Meta nhưng mở đầu bằng lời chào tự động có nội dung chương trình / sản phẩm và khách chọn câu hỏi soạn sẵn (dấu hiệu quảng cáo tin nhắn);',
  '  tu = khách tự nhắn câu hỏi riêng; "" = không xác định được (vd. đoạn đầu cuộc trò chuyện đã bị cắt).',
  '- camp: nếu src là ad hoặc ad2 và có danh sách "Quảng cáo đang chạy", chọn đúng TÊN chiến dịch khớp nội dung cuộc trò chuyện (sản phẩm, chương trình, sự kiện). Không chắc thì để "".'
].join('\n');

function spMsgSchema_() {
  return { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['id', 'topic', 'products', 'need', 'summary', 'call', 'aspects', 'detail', 'kw', 'kh', 'src', 'camp'],
    properties: { id: { type: 'string' }, topic: { type: 'string', enum: Object.keys(SPMS.TOPICS) },
      products: { type: 'array', items: { type: 'string', enum: Object.keys(SPMS.PRODS) } },
      need: { type: 'string', enum: ['cao', 'vua', 'thap'] }, summary: { type: 'string' }, call: { type: 'boolean' },
      aspects: { type: 'array', items: { type: 'string', enum: Object.keys(SPMS.ASPECTS) } }, detail: { type: 'string' },
      kw: { type: 'array', items: { type: 'string' } }, kh: { type: 'string', enum: Object.keys(SPMS.KH) },
      src: { type: 'string', enum: ['ad', 'ad2', 'cmt', 'trang', 'tu', ''] }, camp: { type: 'string' } } } } } };
}

/** Gọi Claude cho 1 lô cuộc trò chuyện [{id, text}] ⇒ { items } | { error }. */
function spClaude_(batch) {
  const key = spS_(spProps_().getProperty('SP_CLAUDE_KEY'));
  if (!spAiOn_()) return { error: 'Phân tích bằng Claude đang tắt (trần chi phí).' };     // v1.4: công tắc
  if (!key) return { error: 'Chưa có khoá Claude (SP_CLAUDE_KEY).' };
  const body = {
    model: SPMS.AI_MODEL, max_tokens: 8000, system: SPMS_SYS,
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

/** Chiến dịch quảng cáo theo ngày (tab ADS: có chi phí hoặc kết quả) + bài đăng của chiến dịch (POSTS ▸ QC · chiến dịch). */
function spMsgAdIndex_() {
  const day = {}, post = {};
  spRead_('ADS').forEach(function (r) {
    const d = spDay_(r[1]), nm = spS_(r[4]);
    if (!d || !nm || !(Number(r[5]) > 0 || Number(r[13]) > 0)) return;
    const x = day[d] || (day[d] = {}); x[nm] = (x[nm] || 0) + (/messaging/.test(spS_(r[14])) ? Number(r[13]) || 0 : 0);
  });
  spRead_('POSTS').forEach(function (r) {
    spS_(r[24]).split(' · ').forEach(function (nm) { nm = spS_(nm); if (nm && !post[nm]) post[nm] = spS_(r[5]).replace(/\s+/g, ' ').slice(0, 110); });
  });
  return { day: day, post: post };
}

/** Dòng gợi ý gửi Claude: nguồn Meta + chiến dịch chạy hôm đó (± 1 ngày), ưu tiên chiến dịch có kết quả tin nhắn. */
function spMsgHint_(src, firstDay, AD) {
  let h = '';
  if (/^ad/.test(src)) h += 'Nguồn Meta: quảng cáo (khách bấm vào quảng cáo).\n';
  else if (src === 'cmt') h += 'Nguồn Meta: trả lời riêng một bình luận trên bài đăng.\n';
  else if (src === 'trang') h += 'Nguồn Meta: khách bấm nút nhắn tin trên trang.\n';
  if (!AD || !(/^ad/.test(src) || !src)) return h;
  const d0 = /^ad\|/.test(src) ? src.slice(3) : firstDay, seen = {}, L = [];
  [0, -1, 1].forEach(function (k) {
    const x = AD.day[spDayAdd_(d0, k)] || {};
    Object.keys(x).sort(function (a, b) { return x[b] - x[a]; }).forEach(function (nm) { if (!seen[nm]) { seen[nm] = 1; L.push([nm, x[nm]]); } });
  });
  if (L.length) h += 'Quảng cáo đang chạy quanh ngày ' + d0 + ': ' + L.slice(0, 8).map(function (x) { return '"' + x[0] + '"' + (x[1] ? ' (' + x[1] + ' cuộc trò chuyện)' : '') + (AD.post[x[0]] ? ' — bài: ' + AD.post[x[0]] : ''); }).join('; ') + '\n';
  return h;
}

/** task = { t: 'msgAi', max? } — phân tích cuộc trò chuyện có nội dung mới. */
/** Dòng ghi MSGS từ kết quả Claude cho 1 cuộc trò chuyện (dùng chung API và bot). */
function spMsgAiRow_(id, h, x) {
  const cl = function (v, n) { return spS_(v).replace(/[–—]/g, ',').slice(0, n); };
  return [spS_(id)].concat(spU_(14), [x.topic, (x.products || []).join(','), x.need, cl(x.summary, 300), x.call ? 'x' : '', spS_(h) + '|' + SPMS.AI_VER, spNow_(), 0],
    spU_(2), [x.src || '', cl(x.camp, 200), (x.aspects || []).join(','), cl(x.detail, 200), (x.kw || []).slice(0, 5).map(function (k) { return cl(k, 40).replace(/\|/g, '/'); }).join(' | '), x.kh || '']);
}
function spTaskMsgAi_(task, deadline) {
  const bot = spBotOn_();   // v1.6: bot gói đăng ký ⇒ chỉ đưa việc vào hàng chờ AI_JOBS
  if (!bot && !spS_(spProps_().getProperty('SP_CLAUDE_KEY'))) return {};
  if (!bot && spAiUse_().usd >= spAiCap_()) return { error: 'Đã chạm trần chi phí Claude tháng này (' + spAiCap_() + ' USD)' };
  const R = spRead_('MSGS'), todo = [], pend = bot ? spBotPending_('msg') : {};
  let queued = 0;
  R.forEach(function (r) { if (spS_(r[0]) && !pend[spS_(r[0])] && Number(r[6]) > 0 && spS_(r[20]) !== spS_(r[13]) + '|' + SPMS.AI_VER && Number(r[22] || 0) < 3) todo.push(r); });
  todo.sort(function (a, b) { return spDT_(b[4]) < spDT_(a[4]) ? -1 : 1; });   // mới trước
  const pick = todo.slice(0, Math.min(SPMS.AI_MAX, Number(task.max) || SPMS.AI_MAX)), out = [];
  const AD = pick.some(function (r) { return /^ad/.test(spS_(r[24])) || !spS_(r[24]); }) ? spMsgAdIndex_() : null;
  let errs = [];
  for (let i = 0; i < pick.length; i += SPMS.AI_BATCH) {
    if (Date.now() > deadline - 20000) break;
    const part = pick.slice(i, i + SPMS.AI_BATCH);
    const batch = part.map(function (r) {
      const ms = (spJson_(spS_(r[12]), []) || []).slice(-30), src = spS_(r[24]);
      return { id: spS_(r[0]), text: spMsgHint_(src, spDT_(r[3]).slice(0, 10), AD) + ms.map(function (m) { return (m[0] === 'p' ? 'NV: ' : 'K: ') + m[2]; }).join('\n').slice(-4000) };
    });
    if (bot) { spJobAdd_('msg', '', { part: part.map(function (r) { return { id: spS_(r[0]), h: spS_(r[13]) }; }) }, SPMS_SYS, spMsgSchema_(),
      batch.map(function (b) { return '### id: ' + b.id + '\n' + b.text; }).join('\n\n'), 'tự động'); queued += part.length; continue; }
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
      out.push(spMsgAiRow_(r[0], r[13], x));
    });
  }
  const up = spUpsert_('MSGS', out, { keep: true, only: true });
  return { rows: { 'MSGS (AI)': up.upd }, queued: queued, error: errs.length ? errs.join(' | ') : '' };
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
  const key = 'spmsg4_' + (can ? 1 : 0) + '_' + from + '_' + to + '_' + spS_(spProps_().getProperty('SP_BOOT_GEN')).slice(-7);
  try { const hit = spBigGet_(key); if (hit) return JSON.parse(hit); } catch (e) {}
  const list = [], CP = {}, PO = {};
  spRead_('POSTS').forEach(function (r) {          // chiến dịch ⇒ bài mới nhất của chiến dịch
    const d = spDT_(r[3]);
    spS_(r[24]).split(' · ').forEach(function (nm) { nm = spS_(nm); if (nm && (!CP[nm] || CP[nm].d < d)) CP[nm] = { id: spS_(r[0]), d: d }; });
  });
  const CS = {};                                    // chi phí + kết quả tin nhắn Meta đếm theo chiến dịch trong khoảng
  spRead_('ADS').forEach(function (r) {
    const d = spDay_(r[1]), nm = spS_(r[4]);
    if (!nm || d < from || d > to) return;
    const x = CS[nm] || (CS[nm] = { sp: 0, n: 0 }); x.sp += Number(r[5]) || 0; if (/messaging/.test(spS_(r[14]))) x.n += Number(r[13]) || 0;
  });
  spRead_('MSGS').forEach(function (r) {
    const ta = spDT_(r[3]), tb = spDT_(r[4]), a = ta.slice(0, 10), b = tb.slice(0, 10);
    if (!spS_(r[0]) || b < from || a > to) return;
    const ms = spJson_(spS_(r[12]), []) || [];
    const inR = ms.filter(function (m) { const d = m[1].slice(0, 10); return d >= from && d <= to; });
    const o = { id: spS_(r[0]), pg: spS_(r[1]), a: ta, b: tb, n: Number(r[5]) || 0, nk: Number(r[6]) || 0, np: Number(r[7]) || 0,
      fr: spNum_(r[8]), av: spNum_(r[9]), un: spS_(r[10]) === 'x', cu: spS_(r[11]),
      ink: inR.filter(function (m) { return m[0] === 'k'; }).length, inp: inR.filter(function (m) { return m[0] === 'p'; }).length,
      kt: inR.filter(function (m) { return m[0] === 'k'; }).map(function (m) { return m[1]; }),
      ai: spS_(r[15]) ? { t: spS_(r[15]), p: spS_(r[16]) ? spS_(r[16]).split(',') : [], need: spS_(r[17]), s: spS_(r[18]), call: spS_(r[19]) === 'x',
        v2: /\|/.test(spS_(r[20])), asp: spS_(r[27]) ? spS_(r[27]).split(',') : [], dt: spS_(r[28]), kw: spS_(r[29]) ? spS_(r[29]).split(' | ') : [], kh: spS_(r[30]) } : null };
    if (!o.ai) { const rl = spMsgRule_(ms, spS_(r[1])); o.rl = { t: rl.t, p: rl.p, asp: rl.asp, need: rl.need }; }   // v1.4: phân loại theo quy tắc khi chưa có phân tích Claude
    const ms0 = spS_(r[24]), sa = spS_(r[25]), camp = spS_(r[26]);
    o.src = { k: /^ad/.test(ms0) ? 'ad' : ms0 || (sa === 'ad' ? 'ad2' : sa), d: /^ad\|/.test(ms0) ? ms0.slice(3) : '', c: camp };
    if (camp && CP[camp]) { o.src.po = CP[camp].id; PO[CP[camp].id] = 1; }
    // v0.9: không trả cả nội dung (661 KB / 90 ngày) — chỉ tin cuối để xem nhanh; mở 1 cuộc trò chuyện ⇒ spMsgTx
    if (can) { const lm = ms[ms.length - 1]; if (lm) o.last = [lm[0], lm[1], spS_(lm[2]).slice(0, 160)]; o.nm = spS_(r[23]); }
    list.push(o);
  });
  const posts = {};
  if (Object.keys(PO).length) spRead_('POSTS').forEach(function (r) {
    const id = spS_(r[0]); if (!PO[id]) return;
    const md = spJson_(spS_(r[18]), {}) || {};
    posts[id] = { d: spDT_(r[3]), m: spS_(r[5]).replace(/\s+/g, ' ').slice(0, 140), u: spS_(r[6]), p: md.p || '', re: spNum_(r[7]), sp: spNum_(r[19]) };
  });
  list.sort(function (x, y) { return x.b < y.b ? 1 : -1; });
  const P = spProps_();
  const out = { ok: true, v: 2, from: from, to: to, can: can, list: list, topics: SPMS.TOPICS, aspects: SPMS.ASPECTS, kh: SPMS.KH, srcs: SPMS.SRC, camps: CS, posts: posts, ai: { use: spAiUse_(), cap: spAiCap_(), on: !!P.getProperty('SP_CLAUDE_KEY') && spAiOn_() } };
  try { spBigPut_(key, JSON.stringify(out), 3600); } catch (e) {}
  return out;
}

/** v0.9: nội dung đã ẩn tên / SĐT của 1 cuộc trò chuyện (≤ 40 tin) — chỉ người có quyền, đọc từ Sheet (không gọi Meta). */
function spMsgTx_(me, p) {
  if (!spMsgCan_(me)) return { ok: false, code: 'PERM', error: 'Chỉ Admin, Giám đốc, HOD và nhóm Marketing xem được nội dung tin nhắn.' };
  const id = spS_(p.id);
  if (!/^t_[\w-]+$/.test(id)) return { ok: false, error: 'Mã cuộc trò chuyện không hợp lệ' };
  let tx = null, nm = '';
  spRead_('MSGS').forEach(function (r) { if (spS_(r[0]) === id) { tx = (spJson_(spS_(r[12]), []) || []).slice(-40).map(function (m) { return [m[0], m[1], m[2]]; }); nm = spS_(r[23]); } });
  if (!tx) return { ok: false, error: 'Không có cuộc trò chuyện này' };
  return { ok: true, id: id, tx: tx, nm: nm };
}

/** Chẩn đoán (key / Admin): spMsgs như app thấy (from / to, mặc định 90 ngày) — chỉ số đếm, không nội dung. */
function spMsgCount_(p) {
  const R = spRead_('MSGS'), today = spToday_();
  const r = spMsgs_({ admin: true }, { from: spS_(p.from) || spDayAdd_(today, -89), to: spS_(p.to) || today });
  const by = {};
  r.list.forEach(function (c) { const x = by[c.pg] || (by[c.pg] = { conv: 0, khach: 0, ai: 0, ai2: 0, ten: 0, call: 0, wait: 0, src: {} }); x.conv++; if (c.ink) x.khach++; if (c.ai) x.ai++; if (c.ai && c.ai.v2) x.ai2++; if (c.nm) x.ten++;
    if (c.ai && c.ai.call) x.call++; if (c.un) x.wait++; const k = (c.src && c.src.k) || '-'; x.src[k] = (x.src[k] || 0) + 1; });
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
