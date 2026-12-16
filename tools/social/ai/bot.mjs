#!/usr/bin/env node
/* MMH Social Pulse — bot Claude chạy bằng GÓI ĐĂNG KÝ Claude (Claude Code CLI + CLAUDE_CODE_OAUTH_TOKEN), KHÔNG gọi API trả phí.
   Người dùng yêu cầu 16/12/2026. Workflow: .github/workflows/social-ai.yml (15 phút / lần, 7h–22h giờ VN).

   Vòng chạy: hỏi máy chủ Social (spBotJobs) ⇒ mỗi việc chạy `claude -p --model sonnet --json-schema …` (không công cụ, không MCP, không lưu phiên)
   ⇒ trả kết quả (spBotDone). Lời dặn: chung.md + <loại việc>.md trong thư mục này (digest · subj · ask); label / msg dùng lời dặn máy chủ gửi kèm.

   ⚠ Kho mmh-backend CÔNG KHAI: log Actions ai cũng đọc được ⇒ KHÔNG in nội dung việc / kết quả / lỗi dài; chỉ in mã việc, loại, số ký tự, thời gian.

   Môi trường: SP_BOT_KEY (bắt buộc) · CLAUDE_CODE_OAUTH_TOKEN (Claude Code tự đọc) · SP_URL (mặc định backends.json ▸ social.url)
               SP_MODEL (mặc định sonnet) · SP_MAX_MIN (phút chạy tối đa, mặc định 35) · SP_PEEK=1 (chỉ hỏi số việc, ghi has_jobs vào GITHUB_OUTPUT)
               CLAUDE_BIN (đường dẫn claude, dùng khi thử) */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.join(DIR, '../../..');
const KEY = process.env.SP_BOT_KEY || '';
const MODEL = process.env.SP_MODEL || 'sonnet';
const BIN = process.env.CLAUDE_BIN || 'claude';
const MAX_MS = (Number(process.env.SP_MAX_MIN) || 35) * 60000;
const T0 = Date.now();
let URL0 = process.env.SP_URL || '';
if (!URL0) { try { const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8')); URL0 = ((B.backends || B).social || {}).url || ''; } catch (e) {} }

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const out = (k, v) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

async function api(action, body) {
  for (let i = 1; i <= 4; i++) {
    try {
      const r = await fetch(URL0, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action, key: KEY }, body || {})),
        redirect: 'follow', signal: AbortSignal.timeout(300000) });
      const t = await r.text();
      try { return JSON.parse(t); } catch (e) { throw new Error('Máy chủ trả về không phải JSON (HTTP ' + r.status + ')'); }
    } catch (e) {
      if (i === 4) throw e;
      log('gọi', action, 'lỗi, thử lại', i, '·', String(e.message || e).slice(0, 80));
      await new Promise((ok) => setTimeout(ok, i * 4000));
    }
  }
}

const PROMPT = {};
function sysFor(job) {
  const read = (f) => { try { return fs.readFileSync(path.join(DIR, f), 'utf8'); } catch (e) { return ''; } };
  if (job.sys) return job.sys + '\n\nTrả về DUY NHẤT một đối tượng JSON đúng lược đồ được giao. Không emoji, không dấu gạch ngang dài.';
  const k = job.kind;
  if (!PROMPT[k]) PROMPT[k] = read('chung.md') + '\n\n' + (read(k + '.md') || read('digest.md'));
  return PROMPT[k];
}

/** Lấy JSON từ kết quả của `claude -p --output-format json` (structured_output nếu có, không thì bóc từ chữ). */
function pickJson(stdout) {
  let o; try { o = JSON.parse(stdout); } catch (e) { return { err: 'Không đọc được đầu ra của Claude Code' }; }
  if (o.is_error || o.subtype && o.subtype !== 'success') {
    const msg = String(o.result || o.subtype || 'lỗi');
    return { err: msg.slice(0, 160), limit: /limit|usage|quota|rate|429|overloaded|529/i.test(msg) };
  }
  if (o.structured_output && typeof o.structured_output === 'object') return { val: o.structured_output };
  let t = String(o.result || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return { err: 'Claude không trả JSON' };
  try { return { val: JSON.parse(t.slice(a, b + 1)) }; } catch (e) { return { err: 'JSON của Claude bị lỗi' }; }
}

function check(kind, v) {
  if (!v || typeof v !== 'object') return 'Kết quả rỗng';
  if (kind === 'digest' || kind === 'subj') return typeof v.headline === 'string' && Array.isArray(v.points) && Array.isArray(v.actions) ? '' : 'Thiếu headline / points / actions';
  if (kind === 'ask') return typeof v.answer === 'string' && v.answer ? '' : 'Thiếu answer';
  if (kind === 'label' || kind === 'msg') return Array.isArray(v.items) ? '' : 'Thiếu items';
  return '';
}

function runClaude(job) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spai-'));
  const sf = path.join(tmp, 'sys.md');
  fs.writeFileSync(sf, sysFor(job), { mode: 0o600 });
  const args = ['-p', '--model', MODEL, '--output-format', 'json', '--system-prompt-file', sf, '--tools', '', '--strict-mcp-config', '--no-session-persistence'];
  if (job.schema && Object.keys(job.schema).length) args.push('--json-schema', JSON.stringify(job.schema));
  const t = Date.now();
  const r = spawnSync(BIN, args, { input: job.input, encoding: 'utf8', timeout: 8 * 60000, maxBuffer: 32 * 1024 * 1024, env: process.env });
  fs.rmSync(tmp, { recursive: true, force: true });
  const ms = Date.now() - t;
  if (r.error) return { err: 'Không chạy được Claude Code: ' + String(r.error.code || r.error.message).slice(0, 60), ms, limit: r.error.code === 'ETIMEDOUT' ? false : false };
  if (r.status !== 0 && !r.stdout) {
    const first = String(r.stderr || '').split('\n').find((x) => x.trim()) || '';
    return { err: ('Claude Code thoát mã ' + r.status + ': ' + first).slice(0, 160), ms, limit: /limit|usage|quota|rate|429|overloaded/i.test(r.stderr || '') };
  }
  const p = pickJson(r.stdout);
  if (p.err) return { err: p.err, ms, limit: p.limit };
  const bad = check(job.kind, p.val);
  return bad ? { err: bad, ms } : { val: p.val, ms };
}

(async () => {
  if (!KEY) { log('Chưa có secret SP_BOT_KEY ⇒ bỏ qua. Admin lấy khoá trong app Social Pulse ▸ menu tài khoản ▸ Khoá bot Claude.'); out('has_jobs', 'false'); return; }
  if (!URL0) { log('Không tìm thấy địa chỉ máy chủ Social (SP_URL / backends.json).'); process.exitCode = 1; return; }
  if (process.env.SP_PEEK === '1') {
    const r = await api('spBotJobs', { peek: 1 });
    if (!r || !r.ok) { log('Máy chủ từ chối:', (r && r.code) || '?'); out('has_jobs', 'false'); process.exitCode = r && r.code === 'AUTH' ? 1 : 0; return; }
    log('Việc đang chờ:', r.wait); out('has_jobs', r.wait > 0 ? 'true' : 'false'); return;
  }
  if (!process.env.CLAUDE_CODE_OAUTH_TOKEN && !process.env.CLAUDE_BIN) { log('Chưa có secret CLAUDE_CODE_OAUTH_TOKEN (chạy `claude setup-token` trên máy có gói đăng ký) ⇒ bỏ qua.'); return; }
  let done = 0, fail = 0, stop = false;
  while (!stop && Date.now() - T0 < MAX_MS) {
    const r = await api('spBotJobs', { n: 6 });
    if (!r || !r.ok) { log('Máy chủ từ chối:', (r && r.code) || '?'); process.exitCode = 1; break; }
    if (!r.jobs.length) { log('Hết việc.'); break; }
    for (let i = 0; i < r.jobs.length; i++) {
      const job = r.jobs[i];
      if (stop || Date.now() - T0 > MAX_MS) {   // hết giờ / hết lượt ⇒ trả việc về hàng chờ
        await api('spBotDone', { results: [{ id: job.id, retry: true, err: stop ? 'Hết lượt dùng gói, chờ lượt sau' : 'Hết giờ chạy' }] });
        continue;
      }
      const res = runClaude(job);
      if (res.limit) {
        stop = true; log(job.id, job.kind, '· chạm giới hạn lượt dùng của gói ⇒ dừng, trả việc về hàng chờ');
        await api('spBotDone', { results: [{ id: job.id, retry: true, err: res.err }] });
        continue;
      }
      const d = await api('spBotDone', { results: [res.val ? { id: job.id, out: res.val } : { id: job.id, err: res.err }] });
      if (res.val) done++; else fail++;
      log(job.id, job.kind, '·', job.input.length, 'ký tự ·', Math.round(res.ms / 1000) + ' giây ·', res.val ? 'xong' : 'lỗi: ' + res.err.slice(0, 60), d && d.ok ? '' : '· ghi kết quả lỗi');
    }
  }
  log(`Tổng: ${done} việc xong, ${fail} lỗi, ${Math.round((Date.now() - T0) / 1000)} giây.`);
})().catch((e) => { log('Lỗi:', String(e.message || e).slice(0, 160)); process.exitCode = 1; });
