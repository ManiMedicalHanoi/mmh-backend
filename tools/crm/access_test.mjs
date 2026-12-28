// Thử MMH_Access.gs (đếm lệnh thiếu đăng nhập, đo thời gian) trên đủ mã 5 máy chủ CRM. Quan trọng nhất: KHÔNG lệnh nào bị chặn / đổi kết quả.
import crypto from 'node:crypto';
import { ctx } from './gas_ctx.mjs';
let bad = 0; const ok = (x, m, d) => { console.log((x ? '  ✓ ' : '  ✗ ') + m + (x || d === undefined ? '' : ' — ' + JSON.stringify(d).slice(0, 300))); if (!x) bad++; };
const b64 = s => Buffer.from(s).toString('base64url');
export function real(c) {        // Cache + Utilities chạy thật như Google (khoá tối đa 100 KB, quá thì báo lỗi)
  const m = new Map(), size = v => Buffer.byteLength(String(v), 'utf8');
  const C = { get: k => m.has(k) ? m.get(k) : null, put: (k, v) => { if (size(v) > 102400) throw new Error('Argument too large: value'); m.set(k, String(v)); }, remove: k => m.delete(k), removeAll: a => a.forEach(k => m.delete(k)),
    getAll: a => Object.fromEntries(a.filter(k => m.has(k)).map(k => [k, m.get(k)])), putAll: o => { for (const k in o) if (size(o[k]) > 102400) throw new Error('Argument too large: value'); for (const k in o) m.set(k, String(o[k])); } };
  c.CacheService = { getScriptCache: () => C };
  c.__m = m; return m;
}
for (const t of ['crm-eyeless', 'crm-surgical', 'crm-dental', 'crm-thai', 'crm-thai-dental']) {
  console.log(t);
  const { c, run } = ctx(t); real(c);
  const blob = b => ({ getDataAsString: () => Buffer.from(b).toString('utf8'), getBytes: () => b });
  Object.assign(c.Utilities, { base64DecodeWebSafe: s => [...Buffer.from(s, 'base64url')], newBlob: b => blob(b) });
  const now = run('Date.now()'), tk = x => b64(JSON.stringify({ e: 'aaaaaaaa', x: now + x, i: now, s: 1 })) + '.chuky';
  const H = /thai/.test(t) ? 'handle_' : 'handle';
  run(`var __n = 0; var __real = ${H}; `);
  const call = (q, post) => { const r = run(`do${post ? 'Post' : 'Get'}`)(post ? { parameter: {}, postData: { contents: JSON.stringify(q) } } : { parameter: q }); return JSON.parse(r.t); };
  const A = { action: 'version' };
  const x1 = call(A), x2 = call({ ...A, tk: tk(1e6) });
  ok(x1.ok && JSON.stringify(x1) === JSON.stringify(x2), 'lệnh không đăng nhập vẫn trả đúng như lệnh có đăng nhập', [x1, x2]);
  call({ ...A, pic: 'Viet' }); call({ ...A, pic: 'Viet', tk: tk(-1e6) }); call({ ...A, svc: tk(1e6) }); call({ ...A, key: 'abc' }); call({ action: 'ping' }); call({ action: 'version', pic: 'Viet' }, 1); call({ action: 'version', tk: tk(1e6) }, 1);
  const key = 'LAP_12345678'.slice(-8), s = call({ action: 'acStat', key }), d = s.days && Object.values(s.days)[0];
  ok(s.ok && d && d.thieu === 4, 'đếm đúng 4 lệnh thiếu đăng nhập (vé bot, khoá file, ping, phiên còn hạn không tính)', s);
  ok(d && d.ai.Viet === 3 && d.lenh['version (het-han)'] === 1, 'tách được phiên hết hạn và tên máy', d);
  ok(d && d.giay.version && d.giay.version.n === 8, 'đo thời gian đủ số lệnh', d && d.giay);
  ok(!call({ action: 'acStat', key: 'saisaisa' }).ok, 'sai khoá thì không trả số');
  run('acAdd_ = function(){ throw new Error("hỏng") }; acLive_ = function(){ throw new Error("hỏng") };');
  ok(call(A).ok, 'phần đếm hỏng thì lệnh vẫn chạy');
}
console.log(bad ? '\nSAI ' + bad : '\nĐẠT'); process.exit(bad ? 1 : 0);
