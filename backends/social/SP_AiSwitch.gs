/**
 * MMH SOCIAL PULSE — CÔNG TẮC PHÂN TÍCH BẰNG CLAUDE + PHÂN LOẠI THEO QUY TẮC · v1.4 · 08/12/2026
 *
 * Người dùng yêu cầu (08/12/2026): TẠM TẮT mọi phân tích tự động bằng Claude (tốn API / token) — tin nhắn của khách, gắn nhãn bài,
 * bản tin, hỏi đáp, nhận định trong báo cáo tuần / tháng. App có nút bật / tắt; mặc định TẮT.
 *   - Script Property SP_AI_ON = '1' ⇒ bật. Không có / khác '1' ⇒ tắt: lượt tự động bỏ qua msgAi / postAi, spDigest / spAsk từ chối (code AI_OFF),
 *     báo cáo tuần / tháng gửi bảng số không có phần Claude viết. Kết quả Claude đã có từ trước vẫn giữ và vẫn hiện.
 *   - spAiSet {tk, on} — Admin · Giám đốc · HOD (spAiCan_). Ghi người bật / tắt + giờ (SP_AI_BY), nhật ký LOG.
 *   - spAiState_(me) ⇒ { on, can, use, cap, by, at, key } trả kèm spBoot / spGen / spMsgs.
 *
 * Khi tắt, app vẫn có phân tích THEO QUY TẮC (không tốn token): spMsgRule_ đọc nội dung tin của khách (đã ẩn tên / SĐT) ⇒
 * chủ đề (hỏi giá, muốn mua, nơi mua, sự kiện, khiếu nại…), nhóm sản phẩm MMH (cùng bảng từ khoá với app ▸ PRODS), khía cạnh quan tâm, mức quan tâm.
 */

function spAiOn_() { return spS_(spProps_().getProperty('SP_AI_ON')) === '1'; }
function spAiCan_(me) { return !!(me && (me.admin || /director|hod/i.test(me.level || ''))); }

function spAiState_(me) {
  const P = spProps_(), by = spJson_(P.getProperty('SP_AI_BY'), null) || {};
  let use = { usd: 0, n: 0 };
  try { const u = spAiUse_(); use = { usd: u.usd, n: u.n, m: u.m }; } catch (e) {}
  return { on: spAiOn_() || spBotOn_(), api: spAiOn_(), bot: spBotState_(), can: spAiCan_(me), key: !!P.getProperty('SP_CLAUDE_KEY'), use: use, cap: (function () { try { return spAiCap_(); } catch (e) { return 5; } })(), by: spS_(by.by), at: spS_(by.at) };
}

function spAiSet_(me, p) {
  if (!spAiCan_(me)) return { ok: false, code: 'PERM', error: 'Chỉ Admin, Giám đốc, HOD bật / tắt được phân tích bằng Claude.' };
  const on = spTrue_(p.on), P = spProps_();
  if (on) P.setProperty('SP_AI_ON', '1'); else P.deleteProperty('SP_AI_ON');
  P.setProperty('SP_AI_BY', JSON.stringify({ by: me.pic || me.local, at: spNow_(), on: on }));
  spLog_('spAiSet', on ? 'Bật' : 'Tắt', (me.pic || me.local) + (on ? ' bật' : ' tắt') + ' phân tích bằng Claude');
  return { ok: true, ai: spAiState_(me) };
}

// ---------------------------------------------------------------- phân loại tin nhắn theo quy tắc (không gọi Claude)
const SPR_PRODS = [   // GIỐNG app.js ▸ PRODS (bảng nhóm SP dùng chung của hệ thống thầu) — sửa 1 nơi xem nơi kia
  ['NK-TRAM-TAY', /\b[kh][\s-]?files?\b|trâm tay|trâm gai|\breamers?\b|d[\s-]?finders?|glide finder|flare file|flexile|rt files?|o[\s-]?files?|micro files?|broach/i],
  ['NK-TRAM-MAY', /jizai|trâm máy|endo ?compath|engine reamer|gates|peeso|super files?|u[\s-]?files?|niti/i],
  ['NK-TRAM-BIT', /lentulo|paste carrier|spreader|plugger|trám bít/i],
  ['NK-MUI-KHOAN', /dia[\s-]?burs?|mũi khoan|carbide|1559|ipr[\s-]?01|mài kẽ|surgical burs?|mi burs?|stainless burs?/i],
  ['NK-COMPOSITE', /composite|manifill|flow v\b|hybrid ease|micro hybrid|bulk fill|smart shade/i],
  ['NK-KEO-DAN', /mani ?bond|keo dán|bonding|bond 7/i],
  ['NK-TAY-TRANG', /tẩy trắng|manishine|whitening|bleach|active white|remin care|gingiva guard/i],
  ['MK-DAO', /dao (phẫu thuật |mổ )?nhãn khoa|dao rạch|keratome|\bmvr\b|\bmst\b|\bmsl\b|\bmss\b|\bmsp\b|\bmcu\b|\bmrs\b|\bmgl\b|\bmdp\b|lưỡi liềm|crescent|slit knife|dao golf|dao tạo rãnh|dao mổ mắt/i],
  ['MK-TROCAR', /trocar/i],
  ['MK-KEP', /kìm vi phẫu|micro ?forceps?|bóc màng/i],
  ['MK-MOC-BE', /móc mở vùng bè|trabeculotomy|vùng bè/i],
  ['NG-MANIPLER', /manipler|kìm đính da|ghim (khâu )?da|dập ghim/i],
  ['NG-KIM', /eyeless|kim phẫu thuật|kim khâu|cosmo wire/i]
];
const SPR_CHI = /chỉ (khâu|phẫu thuật|liền kim)|\bsutures?\b|\b(8|9|10)-0\b|nylon|virgin silk|polyester|polypropylene|\bpga\b/i;
const SPR_TOPIC = [   // thứ tự = ưu tiên
  ['kn', /lỗi|hỏng|gãy|đổi trả|bảo hành|khiếu nại|không dùng được|bị gãy|kém chất lượng/i],
  ['npp', /đại lý|nhà phân phối|npp|mua ở đâu|(mua|bán|có|lấy)\b.{0,40}ở đâu|ở đâu (bán|mua|có)|bán ở đâu|chỗ nào bán|địa chỉ|cửa hàng|showroom|ở (hà nội|hcm|sài gòn|đà nẵng)/i],
  ['mua', /\bmua\b|đặt hàng|lấy hàng|chốt đơn|order|ship|giao hàng|thanh toán|chuyển khoản|lấy \d+|cho (em|mình|tôi) (lấy|đặt)/i],
  ['gia', /giá|bao nhiêu|bn tiền|nhiêu tiền|báo giá|chiết khấu|khuyến mãi|ưu đãi|combo|\bk\b ?\?|tiền/i],
  ['ev', /hội thảo|workshop|webinar|sự kiện|đăng ký|khoá học|khóa học|đào tạo|hands[- ]?on|lớp học|chứng nhận|cme/i],
  ['hop', /hợp tác|tuyển dụng|ứng tuyển|cv\b|việc làm|tài trợ|kol|booking|quảng cáo cho/i],
  ['sp', /cách dùng|hướng dẫn|dùng (như thế nào|ra sao)|thông số|kích thước|size|cỡ|màu|loại nào|khác gì|so sánh|có loại|còn hàng|catalog/i]
];
const SPR_ASP = [
  ['gia', /giá|bao nhiêu|báo giá|chiết khấu|khuyến mãi|ưu đãi|combo/i],
  ['muahang', /\bmua\b|đặt hàng|giao hàng|ship|thanh toán|chuyển khoản|còn hàng/i],
  ['cachdung', /cách dùng|hướng dẫn|dùng (như thế nào|ra sao)|kỹ thuật|quy trình|thao tác/i],
  ['quycach', /màu|cỡ|size|kích thước|quy cách|hộp|vỉ|tuýp|\bmm\b|số \d+/i],
  ['tinhnang', /công nghệ|vật liệu|thông số|độ bền|độ bóng|độ cứng|niti|chất liệu/i],
  ['congdung', /dùng cho|chỉ định|trường hợp|ca nào|điều trị/i],
  ['daotao', /hội thảo|workshop|webinar|đào tạo|khoá học|khóa học|đăng ký/i],
  ['sosanh', /so sánh|khác gì|hơn|thay thế|tương đương|dentsply|komet|alcon/i],
  ['khieunai', /lỗi|hỏng|gãy|đổi trả|bảo hành|khiếu nại/i]
];
const SPR_THANKS = /^(\s*(ok|oke|okie|okay|dạ|da|vâng|ừ|uh|ạ|cảm ơn|cám ơn|thanks?|thank you|tks|bắt đầu|get started|\[nhãn dán\]|\[ảnh\]|\[tệp\]|\[không có chữ\])[\s!.,]*)+$/i;

/** ms = [[k|p, 'yyyy-MM-dd HH:mm', nội dung, mã]] ⇒ { t, p:[mã SP], asp:[], need: cao|vua|thap, ph } — chỉ đọc tin của khách. */
function spMsgRule_(ms, pageId) {
  const kt = (ms || []).filter(function (m) { return m[0] === 'k'; }).map(function (m) { return spS_(m[2]); });
  const txt = kt.join('\n'), all = (ms || []).map(function (m) { return spS_(m[2]); }).join('\n');
  const p = [];
  SPR_PRODS.forEach(function (x) { if (x[1].test(all)) p.push(x[0]); });
  if (SPR_CHI.test(all)) p.push(pageId === '713970812079942' && !/nhãn khoa|giác mạc|\bmắt\b/i.test(all) ? 'NK-CHI' : 'MK-CHI');
  let t = '';
  for (let i = 0; i < SPR_TOPIC.length; i++) if (SPR_TOPIC[i][1].test(txt)) { t = SPR_TOPIC[i][0]; break; }
  const real = kt.filter(function (s) { return !SPR_THANKS.test(s); });
  if (!t) t = !real.length ? 'khac' : p.length ? 'sp' : 'khac';
  const asp = [];
  SPR_ASP.forEach(function (x) { if (x[1].test(txt)) asp.push(x[0]); });
  const ph = /\[SĐT\]|\[email\]/.test(txt);
  const need = t === 'mua' || t === 'npp' || (t === 'gia' && (ph || p.length)) ? 'cao' : /^(gia|sp|ev)$/.test(t) || p.length ? 'vua' : 'thap';
  return { t: t, p: p, asp: asp, need: need, ph: ph };
}
