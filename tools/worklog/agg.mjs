#!/usr/bin/env node
/* Sổ việc Claude — chạy trong GitHub Actions (workflow trên nhánh claude/worklog).
 * node tools/worklog/agg.mjs <thư mục checkout nhánh claude/worklog>
 * Giải mã s/*.enc (secret WL_PRIVATE_KEY) ⇒ thêm tình trạng PR / Deploy từ GitHub ⇒ nhận diện app đang sửa
 * ⇒ POST Training Hub wlPut (RH_Worklog.gs). Không in nội dung ghi chú ra log (kho công khai ⇒ log Actions công khai).
* Thử cục bộ (không đụng Training Hub / GitHub): WL_DRY=1 WL_PRIVATE_KEY="$(cat .secret/WL_PRIVATE_KEY.pem)" node tools/worklog/agg.mjs <thư mục>
 */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const W = process.argv[2] || '.', GH = process.env.GH_TOKEN || '';
const OWNER = 'ManiMedicalHanoi', KEEP_DAYS = 60;
const TH = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8')).training;

/* Khoá giải mã: secret WL_PRIVATE_KEY (nếu có) ⇒ không thì Training Hub wlKey (chứng minh bằng GITHUB_TOKEN của lượt chạy này)
   ⇒ chưa có ở đâu ⇒ tạo cặp khoá mới, cất khoá riêng vào Training Hub, ghi pub.pem lên nhánh claude/worklog (hook dùng khoá này để mã hoá). */
async function th(payload) {
  const body = new URLSearchParams({ action: payload.action, payload: JSON.stringify(payload) });
  for (let t = 0; t < 3; t++) {
    try { const r = await fetch(TH.url, { method: 'POST', body, redirect: 'follow', signal: AbortSignal.timeout(90000) }); return await r.json(); }
    catch (e) { console.log('Training Hub lỗi:', e.message); await new Promise(r => setTimeout(r, 5000 * (t + 1))); }
  }
  return null;
}
async function getKey() {
  if (process.env.WL_PRIVATE_KEY) return process.env.WL_PRIVATE_KEY;
  const auth = { tok: GH, run: process.env.GITHUB_RUN_ID, sha: process.env.GITHUB_SHA };
  const g = await th({ action: 'wlKey', op: 'get', ...auth });
  if (!g || !g.ok) { console.log('Không lấy được khoá:', g && g.error); return ''; }
  if (g.pem) return g.pem;
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const p = await th({ action: 'wlKey', op: 'put', pem, ...auth });
  if (!p || !p.ok) { console.log('Không cất được khoá mới:', p && p.error); return ''; }
  console.log('Đã tạo khoá mới và cất vào Training Hub.');
  return pem;
}
function syncPub(pem) {
  const pub = crypto.createPublicKey(pem).export({ type: 'spki', format: 'pem' }), f = path.join(W, 'pub.pem');
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === pub) return;
  fs.writeFileSync(f, pub);
  const g = (...a) => execFileSync('git', a, { cwd: W, stdio: 'inherit' });
  try { g('config', 'user.name', 'github-actions[bot]'); g('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
    g('add', 'pub.pem'); g('commit', '-q', '-m', 'Khoá công khai mới của Sổ việc Claude'); g('push', '-q', 'origin', 'HEAD:claude/worklog'); console.log('Đã ghi pub.pem lên nhánh claude/worklog.'); }
  catch (e) { console.log('Không ghi được pub.pem:', e.message); }
}
const KEY = await getKey();
if (!KEY) process.exit(1);
if (!process.env.WL_DRY) syncPub(KEY);

function dec(txt) {
  const o = JSON.parse(txt);
  const k = crypto.privateDecrypt({ key: KEY, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(o.k, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(o.iv, 'base64'));
  d.setAuthTag(Buffer.from(o.t, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(o.d, 'base64')), d.final()]).toString('utf8'));
}

/* app / hệ thống theo đường dẫn đã sửa (mmh-backend) hoặc theo tên kho */
const BK = [[/^backends\/(marketing|backoffice|management)\b/, 'rh', 'Report Hub'], [/^backends\/crm-/, 'crm', 'CRM'],
  [/^backends\/training\b/, 'th', 'Training Hub'], [/^backends\/kpi\b/, 'kpi', 'KPI'], [/^backends\/(tender-|ipr-|forceps|niti|composite)/, 'td', 'Thầu'],
  [/^tools\/(msc|npp|market|kqtt|notify)\b/, 'td', 'Thầu'], [/^backends\/survey\b|^tools\/survey/, 'sv', 'Khảo sát'], [/^backends\/social\b|^tools\/(social|fb)\b/, 'so', 'Social Pulse'],
  [/^backends\/turnover\b/, 'to', 'Turnover'], [/^backends\/du-tru-npp\b/, 'dt', 'Dự trù NPP'], [/^(apps\/hosp-portal|tools\/hosp|tools\/radar|apps\/market-radar)/, 'bv', 'Bản đồ BV · Radar'],
  [/^ifu\b/, 'ifu', 'HDSD'], [/^backends\/(trip|asset-out|expense)/, 'bo', 'Back office'], [/^tools\/worklog\b|^apps\/claude-log/, 'wl', 'Sổ việc Claude'],
  [/^tools\/visit\b/, 'crm', 'CRM'], [/^backends\//, 'be', 'Backend khác']];
const RP = { 'MMH-Report': ['rh', 'Report Hub'], 'MMH-CRM': ['crm', 'CRM'], 'Training-Hub': ['th', 'Training Hub'], 'Tender-Result': ['td', 'Tender Map'],
  'MMH-Daily': ['pd', 'Podcast'], 'MMH-Survey': ['sv', 'Khảo sát'], 'MMH-Social-Pulse': ['so', 'Social Pulse'], 'MMH-FY67-Turnover': ['to', 'Turnover'],
  'MMH-StockFlow': ['sf', 'StockFlow'], 'territory-data-portal': ['bv', 'Bản đồ BV · Radar'], 'MMH-Event-MKTOnline': ['ev', 'Sự kiện MKT'],
  'MMH-Wikipedia': ['wk', 'Wiki'], 'mmh-library': ['lib', 'MMH Library'] };
function appsOf(repos) {
  const m = new Map();
  for (const r of repos || []) {
    const short = String(r.name || '').split('/').pop();
    if (short === 'mmh-backend') { for (const a of r.areas || []) { const hit = BK.find(x => x[0].test(a)); if (hit) m.set(hit[1], hit[2]); } }
    else if ((r.areas || []).length || r.ahead || r.dirty) { const x = RP[short] || ['repo', short]; m.set(x[0], x[1]); }
  }
  return [...m].map(([k, label]) => ({ k, label })).slice(0, 6);
}

/* PR + Deploy của nhánh (chỉ kho của tổ chức, đọc công khai bằng GITHUB_TOKEN) */
const cache = new Map();
async function gh(p) {
  if (cache.has(p)) return cache.get(p);
  const pr = fetch('https://api.github.com/' + p, { headers: { Authorization: GH ? 'Bearer ' + GH : '', Accept: 'application/vnd.github+json' } })
    .then(r => r.ok ? r.json() : null).catch(() => null);
  cache.set(p, pr); return pr;
}
async function codeState(r) {
  const full = String(r.name || ''); if (!full.startsWith(OWNER + '/') || !r.branch || r.branch === 'main') return {};
  const prs = await gh(`repos/${full}/pulls?head=${OWNER}:${encodeURIComponent(r.branch)}&state=all&per_page=5`);
  const p = Array.isArray(prs) && prs.length ? prs[0] : null;
  const o = {};
  if (p) { o.pr = p.number; o.prUrl = p.html_url; o.pr_st = p.merged_at ? 'merged' : p.state; o.mergedAt = p.merged_at || ''; }
  if (p && p.merged_at && p.merge_commit_sha && full.endsWith('/mmh-backend')) {
    const runs = await gh(`repos/${full}/actions/runs?head_sha=${p.merge_commit_sha}&per_page=20`);
    const d = runs && (runs.workflow_runs || []).find(x => /Deploy backend/.test(x.name));
    if (d) { o.deploy = d.status === 'completed' ? d.conclusion : 'running'; o.deployUrl = d.html_url; }
  }
  return o;
}

const dir = path.join(W, 's'), items = [], lists = [], cut = Date.now() - KEEP_DAYS * 864e5;
let bad = 0;
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (!f.endsWith('.enc')) continue;
  let s; try { s = dec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { bad++; continue; }
  if (s.kind === 'acct') { lists.push(s); continue; }   // danh sách mọi đoạn chat của 1 tài khoản (wl.mjs sync)
  if (Date.parse(s.updated || 0) < cut) continue;
  for (const r of s.repos || []) Object.assign(r, await codeState(r));
  s.apps = appsOf(s.repos);
  delete s.pushedHash; delete s.cwd;
  items.push(s);
}
/* Ghép danh sách đoạn chat của tài khoản: đoạn chat chưa tự ghi sổ ⇒ thêm thẻ; đã có ⇒ bù tài khoản / giao diện / link,
   lấy trạng thái mới hơn (đang chạy · chờ trả lời · vướng) khi danh sách cập nhật sau lần ghi sổ cuối. */
const byKey = Object.fromEntries(items.map(x => [x.key, x]));
for (const L of lists.sort((a, b) => String(a.at).localeCompare(String(b.at)))) for (const x of L.sessions || []) {
  if (Date.parse(x.updated || 0) < cut) continue;
  const it = byKey[x.key];
  if (!it) { items.push(byKey[x.key] = Object.assign({ src: 'list' }, x)); continue; }
  if (it.src === 'list') { Object.assign(it, x); continue; }
  for (const f of ['acct', 'ui', 'url', 'name', 'started']) if (!it[f] || it[f] === 'chưa rõ') it[f] = x[f];
  if (String(x.updated) > String(it.updated)) { it.updated = x.updated; it.live = x.live; if (x.step) it.step = x.step; if (x.status === 'wait' || x.status === 'block') it.status = x.status; }
}
items.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
const gen = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
const json = JSON.stringify({ v: 1, gen, at: new Date().toISOString(), items });
console.log(`Sổ việc: ${items.length} phiên, ${bad} file lỗi giải mã, ${Math.round(json.length / 1024)} KB.`);
if (process.env.WL_DRY) { fs.writeFileSync(process.env.WL_DRY_OUT || '/dev/null', json); process.exit(0); }

const gz = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
const body = new URLSearchParams({ action: 'wlPut', payload: JSON.stringify({ key: TH.scriptId.slice(-8), gen, gz, n: items.length }) });
for (let t = 0; t < 4; t++) {
  try {
    const r = await fetch(TH.url, { method: 'POST', body, redirect: 'follow', signal: AbortSignal.timeout(90000) });
    const j = await r.json(); console.log('wlPut:', JSON.stringify(j).slice(0, 200));
    if (j.ok) process.exit(0);
  } catch (e) { console.log('wlPut lỗi:', e.message); }
  await new Promise(r => setTimeout(r, 6000 * (t + 1)));
}
process.exit(1);
