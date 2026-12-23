// MMH Hospital Intel — Claude Haiku 5.5 dựng HỒ SƠ bệnh viện từ trang giới thiệu / cơ cấu / từng khoa / dịch vụ (08/12/2026).
// Chạy sau crawl.mjs. Mỗi bệnh viện chỉ gọi lại khi chữ các trang hồ sơ đổi (dấu D.profAi.h). Kết quả: research/hosp/db/<id>.json ▸ profAi.
// Chỉ dựa trên chữ website đăng — không bịa tên người, kỹ thuật, máy. Trần HOSP_PROF_MAX bệnh viện / lượt (mặc định 30).
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import Anthropic from '@anthropic-ai/sdk';
import { PROC, MMH } from './taxonomy.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), DB = path.join(ROOT, 'research/hosp/db');
const MAX = +(process.env.HOSP_PROF_MAX || 30), VER = 2;   // 2 (09/12/2026): tong_quan không viết câu nói về dữ liệu ⇒ dựng lại hồ sơ cũ
if (!process.env.ANTHROPIC_API_KEY) { console.log('Không có ANTHROPIC_API_KEY — bỏ qua hồ sơ.'); process.exit(0); }
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY.trim() });

const SYS = `Bạn là chuyên viên phân tích khách hàng của MANI Medical Hanoi (MMH) — phân phối dụng cụ, vật tư nhãn khoa, nha khoa, ngoại khoa (MANI Nhật, MMG Đức).
Sản phẩm MMH: ${Object.values(MMH).join('; ')}.
Bạn nhận chữ các trang website của 1 bệnh viện / phòng khám (trang giới thiệu, ban lãnh đạo, cơ cấu tổ chức, từng khoa / phòng / trung tâm, dịch vụ, công nghệ) và dựng HỒ SƠ có cấu trúc cho đội Sales.
Nhóm thủ thuật (proc): ${Object.entries(PROC).map(([k, v]) => k + ' = ' + v.vi).join('; ')}.
Quy tắc:
- CHỈ dùng thông tin có trong chữ được cung cấp. Không bịa tên người, chức vụ, kỹ thuật, máy móc, con số. Không có thì để trống / mảng rỗng.
- Tên người giữ học hàm học vị đúng như trang ghi (hv tách riêng, vd. "PGS.TS.BS"). Chức vụ ghi đúng (Giám đốc, Phó Giám đốc, Trưởng khoa, Phó Trưởng khoa, Điều dưỡng trưởng, Trưởng phòng…).
- "lanh_dao" = Ban giám đốc / Ban lãnh đạo / Hội đồng quản trị của bệnh viện (người đứng đầu trước, cấp phó sau). "phu_trach" = lĩnh vực phụ trách nếu trang có ghi.
- "khoi" = cơ cấu tổ chức chia khối: dùng đúng tên khối trang ghi; nếu trang không chia khối thì tự xếp vào "Khối lâm sàng", "Khối cận lâm sàng", "Phòng chức năng", "Trung tâm · đơn vị", "Khác".
  Mỗi đơn vị: ten (đúng tên), loai (lam_sang | can_lam_sang | chuc_nang | trung_tam | khac), url (đúng url trang của đơn vị nếu có trong dữ liệu, không thì ""), lanh_dao (trưởng / phó / điều dưỡng trưởng của đơn vị),
  chuc_nang (2–6 gạch đầu dòng ngắn: chức năng, nhiệm vụ, chuyên môn chính), ky_thuat (thủ thuật / phẫu thuật / kỹ thuật đơn vị làm được — tên ngắn, đúng thuật ngữ trang ghi, ≤ 20), thiet_bi (máy, hệ thống nêu tên, ≤ 10), proc (mã nhóm thủ thuật liên quan).
  Liệt kê MỌI đơn vị có trong danh sách / menu, kể cả đơn vị chưa có trang chi tiết (khi đó các mảng để rỗng).
- "chuyen_khoa" = các chuyên khoa / thế mạnh chuyên môn nổi bật của bệnh viện (ngắn).
- "dich_vu" = dịch vụ khám chữa bệnh trang giới thiệu (dịch vụ theo yêu cầu, gói khám, phẫu thuật…) — mo_ta 1 câu. "cong_nghe" = máy móc, hệ thống, công nghệ, kỹ thuật mới được giới thiệu (loai: may | ky_thuat | he_thong).
- "tong_quan" = 3–5 câu tiếng Việt viết như lời giới thiệu bệnh viện trên báo: lịch sử thành lập, hạng / tuyến, quy mô, thế mạnh. TUYỆT ĐỐI KHÔNG viết câu nói về dữ liệu / trang web / việc thiếu thông tin (không "Dữ liệu cung cấp…", "chưa có thông tin…", "website có…", "các thông tin khác chưa có"). Chỉ có ít thông tin thì viết 1–2 câu ngắn; không có gì thì để "". "quy_mo" = các con số quy mô có trong trang (giường bệnh, nhân lực, lượt khám, phẫu thuật / năm…).`;

const S = { type: 'string' }, AS = { type: 'array', items: S };
const PER = { type: 'object', additionalProperties: false, required: ['ten', 'hv', 'chuc_vu'], properties: { ten: S, hv: S, chuc_vu: S } };
const SCHEMA = { type: 'object', additionalProperties: false, required: ['tong_quan', 'nam_thanh_lap', 'hang', 'quy_mo', 'chuyen_khoa', 'lanh_dao', 'khoi', 'dich_vu', 'cong_nghe'], properties: {
  tong_quan: S, nam_thanh_lap: S, hang: S, quy_mo: AS, chuyen_khoa: AS,
  lanh_dao: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'hv', 'chuc_vu', 'phu_trach'], properties: { ten: S, hv: S, chuc_vu: S, phu_trach: S } } },
  khoi: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'don_vi'], properties: { ten: S, don_vi: { type: 'array', items: { type: 'object', additionalProperties: false,
    required: ['ten', 'loai', 'url', 'lanh_dao', 'chuc_nang', 'ky_thuat', 'thiet_bi', 'proc'], properties: { ten: S, loai: { type: 'string', enum: ['lam_sang', 'can_lam_sang', 'chuc_nang', 'trung_tam', 'khac'] }, url: S,
      lanh_dao: { type: 'array', items: PER }, chuc_nang: AS, ky_thuat: AS, thiet_bi: AS, proc: { type: 'array', items: { type: 'string', enum: Object.keys(PROC) } } } } } } } },
  dich_vu: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'mo_ta', 'url'], properties: { ten: S, mo_ta: S, url: S } } },
  cong_nghe: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['ten', 'loai', 'mo_ta', 'url'], properties: { ten: S, loai: { type: 'string', enum: ['may', 'ky_thuat', 'he_thong'] }, mo_ta: S, url: S } } }
} };

const cut = (s, n) => String(s || '').slice(0, n);
let calls = 0, inTok = 0, outTok = 0, done = 0;
for (const f of fs.readdirSync(DB).filter(f => f.endsWith('.json'))) {
  if (done >= MAX) break;
  const p = path.join(DB, f), D = JSON.parse(fs.readFileSync(p)), P = D.prof || {}, pages = Object.entries(D.pages || {});
  if (!D.ok || !pages.length) continue;
  const org = pages.filter(([, x]) => x.k === 'org').slice(0, 6), unit = pages.filter(([, x]) => x.k === 'unit').slice(0, 60), svc = pages.filter(([, x]) => x.k === 'svc').slice(0, 12);
  const ppl = x => (x.ppl || []).slice(0, 25).map(q => '· ' + q.t + (q.ctx && q.ctx !== q.t ? ' ⟨' + cut(q.ctx, 140) + '⟩' : '')).join('\n');
  let user = `# ${D.n} (${D.p || ''})\nWebsite: ${D.site}\nMô tả trang chủ: ${cut(P.desc, 400)}\n\n## Danh sách khoa / phòng / trung tâm (menu + trang cơ cấu)\n` +
    (P.units || P.depts || []).map(x => '- ' + x.t + ' — ' + x.h).join('\n');
  user += '\n\n## Trang giới thiệu / lãnh đạo / cơ cấu\n' + org.map(([u, x]) => `### ${x.t} (${u})\n${cut(x.txt, 5000)}\n${ppl(x)}`).join('\n\n');
  user += '\n\n## Trang từng đơn vị\n' + unit.map(([u, x]) => `### ${x.t} (${u})\n${cut(x.txt, 1800)}\n${ppl(x)}`).join('\n\n');
  if (svc.length) user += '\n\n## Trang dịch vụ / công nghệ\n' + svc.map(([u, x]) => `### ${x.t} (${u})\n${cut(x.txt, 1600)}`).join('\n\n');
  user = cut(user, 160000);
  const h = crypto.createHash('md5').update(VER + user).digest('hex').slice(0, 12);
  if (D.profAi && D.profAi.h === h) continue;
  try {
    const st = client.messages.stream({ model: 'claude-haiku-5-5', max_tokens: 32000, system: [{ type: 'text', text: SYS, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } }, messages: [{ role: 'user', content: user }] });
    const r = await st.finalMessage(); calls++;
    inTok += r.usage.input_tokens + (r.usage.cache_read_input_tokens || 0) + (r.usage.cache_creation_input_tokens || 0); outTok += r.usage.output_tokens;
    if (r.stop_reason !== 'end_turn') { console.log(D.n, '· dừng:', r.stop_reason); continue; }
    const j = JSON.parse(r.content.filter(c => c.type === 'text').map(c => c.text).join(''));
    D.profAi = Object.assign(j, { h, at: new Date().toISOString().slice(0, 10), n: { org: org.length, unit: unit.length, svc: svc.length } });
    fs.writeFileSync(p, JSON.stringify(D)); done++;
    console.log(D.n, '· lãnh đạo', j.lanh_dao.length, '· đơn vị', j.khoi.reduce((s, k) => s + k.don_vi.length, 0), '· dịch vụ', j.dich_vu.length, '· công nghệ', j.cong_nghe.length);
  } catch (e) { console.log('Lỗi hồ sơ', D.n, String(e.message || e).slice(0, 200)); if (/credit|billing|quota/i.test(String(e.message))) break; }
}
const usd = inTok / 1e6 * 0.10 + outTok / 1e6 * 0.50;
console.log(`Hồ sơ: ${done} bệnh viện · ${calls} lần gọi · ${inTok} token đọc · ${outTok} token viết · ≈ ${usd.toFixed(3)} USD`);
