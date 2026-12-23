// MMH Hospital Intel — Claude Haiku 5.5 đọc bài MỚI đúng 1 lần (08/12/2026). Chạy sau crawl.mjs trên GitHub Actions (secret ANTHROPIC_API_KEY dùng chung hệ thống thầu).
// Chỉ gửi bài chưa có kết quả AI, không phải tin nhiễu, trong 400 ngày gần đây; 10 bài / lần gọi; trần HOSP_AI_MAX bài / lượt (mặc định 260 ≈ 0,1 USD).
// Kết quả ghi thẳng vào research/hosp/db/<id>.json ▸ posts[url].ai — không bao giờ phân tích lại bài đã có.
import fs from 'fs'; import path from 'path'; import Anthropic from '@anthropic-ai/sdk';
import { STREAMS, PROC, MMH } from './taxonomy.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), DB = path.join(ROOT, 'research/hosp/db');
const MAX = +(process.env.HOSP_AI_MAX || 260), BATCH = 10;
if (!process.env.ANTHROPIC_API_KEY) { console.log('Không có ANTHROPIC_API_KEY — bỏ qua bước Claude.'); process.exit(0); }
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY.trim() });
const since = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);

const SYS = `Bạn là chuyên viên phân tích thị trường của MANI Medical Hanoi (MMH) — nhà phân phối dụng cụ, vật tư nha khoa và nhãn khoa / ngoại khoa của MANI (Nhật) và MMG (Đức) tại Việt Nam.
Sản phẩm MMH (mã: tên): ${Object.entries(MMH).map(([k, v]) => k + ': ' + v).join('; ')}.
Bạn đọc tin đăng trên website bệnh viện / cơ quan y tế Việt Nam và phân loại cho đội Sales + Marketing.
Luồng (stream): ${Object.entries(STREAMS).map(([k, v]) => k + ' = ' + v.vi).join('; ')}.
Nhóm thủ thuật (proc): ${Object.entries(PROC).map(([k, v]) => k + ' = ' + v.vi + ' (' + v.sp + ')').join('; ')}.
Chuyên khoa (sp): mat = Nhãn khoa, rhm = Nha khoa, nk = Ngoại khoa.
Quy tắc:
- Chỉ dựa vào nội dung bài, không bịa. Tóm tắt "sum" tiếng Việt 1–2 câu, nêu sự việc + con số / tên kỹ thuật nếu có. Không viết "bài viết nói về".
- "keep" = false nếu là tin nội bộ không liên quan kinh doanh (đoàn thể, chúc mừng, văn nghệ, lịch trực, thư cảm ơn, tuyên truyền chung) hoặc bài tư vấn sức khoẻ phổ thông không có tín hiệu thị trường.
- "sig" (0–3) = mức cơ hội cho MMH: 3 = mua sắm / mời báo giá vật tư liên quan sản phẩm MMH, triển khai kỹ thuật mới dùng sản phẩm MMH, mở khoa / trung tâm mới đúng chuyên khoa; 2 = xu hướng điều trị, đào tạo, hội nghị đúng chuyên khoa, thay đổi lãnh đạo khoa liên quan; 1 = liên quan gián tiếp; 0 = không.
- "why" = 1 câu vì sao có cơ hội (để trống nếu sig = 0).
- stream "cong_nghe" = bệnh viện / phòng khám giới thiệu, quảng bá máy móc, hệ thống, công nghệ, kỹ thuật hay DỊCH VỤ mới triển khai, gói khám, ưu đãi (bệnh viện tư, phòng khám tư thường đăng loại này). "ky_thuat" = ca bệnh, kinh nghiệm, xu hướng điều trị.
- stream "mua_sam" = thông tin đấu thầu & mua sắm: thư mời chào giá / báo giá, kế hoạch lựa chọn nhà thầu, kết quả, thanh lý. Khi đó "han" = hạn nộp hồ sơ / báo giá dạng yyyy-mm-dd (không có thì ""), "hang" = hàng hoá / dịch vụ cần mua, ngắn gọn (≤ 200 ký tự). Bài khác: han = "", hang = "".
- "tech" = máy, hệ thống, công nghệ, kỹ thuật, dịch vụ cụ thể được nêu tên trong bài (vd. "Máy phaco Centurion", "Phẫu thuật SMILE Pro", "Gói khám mắt trẻ em"); loai = may | ky_thuat | dich_vu. Không có thì [].
- v1.1 — HỘI NGHỊ / SỰ KIỆN: nếu bài nói về một hội nghị, đại hội, hội thảo, khoá đào tạo, triển lãm (kể cả sắp diễn ra) thì "ev" = { ten: tên sự kiện ngắn gọn (giữ tên riêng / viết tắt, vd. "VOS 2026", "APAO 2027", "IDS 2027"), tu / den: ngày bắt đầu / kết thúc yyyy-mm-dd (không rõ ngày thì yyyy-mm-01 nếu biết tháng, không biết thì ""), thanh_pho: thành phố tổ chức bằng tiếng Việt thông dụng (Hà Nội, Đà Nẵng, Hải Phòng, TP. Hồ Chí Minh, Singapore, Tokyo, Kyoto, Seoul, Bangkok, Dubai, Cologne, Barcelona…), nuoc: tên nước tiếng Việt (Việt Nam, Singapore, Nhật Bản…), hinh_thuc: "truc_tiep" | "truc_tuyen" | "" }. Không phải sự kiện ⇒ mọi trường "".
- Bài của HỘI Y KHOA hoặc trang hội nghị / triển lãm quốc tế (có thể tiếng Anh, Nhật): "sum" vẫn viết tiếng Việt; "keep" = true cho tin khoa học, hội nghị, hướng dẫn điều trị, xu hướng, chính sách hội viên; "keep" = false cho tin hành chính hội (bầu cử nội bộ, chúc mừng, tưởng niệm).
- "people" = thay đổi nhân sự nêu trong bài (bổ nhiệm, điều động, nghỉ hưu, giải thưởng): tên (giữ học hàm học vị), chức vụ, sự kiện. Không có thì [].`;

const SCHEMA = { type: 'object', additionalProperties: false, required: ['rows'], properties: { rows: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['i', 'keep', 'stream', 'sp', 'proc', 'mmh', 'sum', 'sig', 'why', 'people', 'han', 'hang', 'tech', 'ev'],
  properties: {
    i: { type: 'integer' }, keep: { type: 'boolean' }, stream: { type: 'string', enum: Object.keys(STREAMS) },
    sp: { type: 'array', items: { type: 'string', enum: ['mat', 'rhm', 'nk'] } }, proc: { type: 'array', items: { type: 'string', enum: Object.keys(PROC) } },
    mmh: { type: 'array', items: { type: 'string', enum: Object.keys(MMH) } }, sum: { type: 'string' }, sig: { type: 'integer', enum: [0, 1, 2, 3] }, why: { type: 'string' }, han: { type: 'string' }, hang: { type: 'string' },
    tech: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'loai'], properties: { ten: { type: 'string' }, loai: { type: 'string', enum: ['may', 'ky_thuat', 'dich_vu'] } } } },
    ev: { type: 'object', additionalProperties: false, required: ['ten', 'tu', 'den', 'thanh_pho', 'nuoc', 'hinh_thuc'], properties: { ten: { type: 'string' }, tu: { type: 'string' }, den: { type: 'string' }, thanh_pho: { type: 'string' }, nuoc: { type: 'string' }, hinh_thuc: { type: 'string', enum: ['truc_tiep', 'truc_tuyen', ''] } } },
    people: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'chuc_vu', 'su_kien'], properties: { ten: { type: 'string' }, chuc_vu: { type: 'string' }, su_kien: { type: 'string' } } } }
  } } } } };

const files = fs.readdirSync(DB).filter(f => f.endsWith('.json'));
const todo = [];
for (const f of files) { const D = JSON.parse(fs.readFileSync(path.join(DB, f))); for (const p of Object.values(D.posts || {})) if ((!p.ai || !('tech' in p.ai) || (D.org && !('ev' in p.ai))) && !p.noise && (!p.d || p.d >= since)) todo.push({ f, id: D.id, org: D.org || 0, hn: D.n + (D.org === 1 ? ' (hội y khoa Việt Nam)' : D.org === 2 ? ' (hội / hội nghị / triển lãm quốc tế)' : ''), u: p.u, t: p.t, d: p.d, lead: (p.lead || '').slice(0, 1400) }); }
todo.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
const work = todo.slice(0, MAX); console.log('Bài chờ Claude:', todo.length, '· lượt này:', work.length);
const out = {}; let inTok = 0, outTok = 0, calls = 0;
for (let k = 0; k < work.length; k += BATCH) {
  const part = work.slice(k, k + BATCH);
  const user = part.map((x, i) => `### Bài ${i}\nCơ sở: ${x.hn}\nNgày: ${x.d || 'không rõ'}\nTiêu đề: ${x.t}\nNội dung: ${x.lead}`).join('\n\n');
  try {
    const r = await client.messages.create({ model: 'claude-haiku-5-5', max_tokens: 9000, system: [{ type: 'text', text: SYS, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } }, messages: [{ role: 'user', content: user }] });
    calls++; inTok += r.usage.input_tokens + (r.usage.cache_read_input_tokens || 0) + (r.usage.cache_creation_input_tokens || 0); outTok += r.usage.output_tokens;
    if (r.stop_reason === 'refusal') { console.log('Claude từ chối 1 lô — bỏ qua'); continue; }
    const txt = r.content.filter(c => c.type === 'text').map(c => c.text).join('');
    const rows = JSON.parse(txt).rows || [];
    for (const row of rows) { const x = part[row.i]; if (!x) continue; (out[x.f] = out[x.f] || {})[x.u] = { keep: row.keep, s: row.stream, sp: row.sp, proc: row.proc, mmh: row.mmh, sum: row.sum, sig: row.sig, why: row.why, people: row.people, han: /^\d{4}-\d\d-\d\d$/.test(row.han) ? row.han : '', hang: row.hang, tech: row.tech, ev: row.ev && row.ev.ten ? { n: row.ev.ten, a: /^\d{4}-\d\d-\d\d$/.test(row.ev.tu) ? row.ev.tu : '', b: /^\d{4}-\d\d-\d\d$/.test(row.ev.den) ? row.ev.den : '', c: row.ev.thanh_pho, q: row.ev.nuoc, f: row.ev.hinh_thuc } : null, at: new Date().toISOString().slice(0, 10) }; }
  } catch (e) { console.log('Lỗi lô', k, String(e.message || e).slice(0, 200)); if (/credit|billing|quota|limit/i.test(String(e.message))) break; }
}
for (const [f, m] of Object.entries(out)) { const p = path.join(DB, f), D = JSON.parse(fs.readFileSync(p)); for (const [u, a] of Object.entries(m)) if (D.posts[u]) D.posts[u].ai = a; fs.writeFileSync(p, JSON.stringify(D)); }
const usd = inTok / 1e6 * 0.10 + outTok / 1e6 * 0.50;
console.log(`Claude: ${calls} lần gọi · ${inTok} token đọc · ${outTok} token viết · ≈ ${usd.toFixed(3)} USD`);
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'work/hosp-ai-stat.json'), JSON.stringify({ calls, inTok, outTok, usd, left: todo.length - work.length }));
