#!/usr/bin/env node
/* Sổ việc Claude — chạy trong GitHub Actions (workflow trên nhánh claude/worklog).
 * node tools/worklog/agg.mjs <thư mục checkout nhánh claude/worklog>
 * Giải mã s/*.enc (secret WL_PRIVATE_KEY) ⇒ thêm tình trạng PR / Deploy từ GitHub ⇒ nhận diện app đang sửa
 * ⇒ POST Training Hub wlPut (RH_Worklog.gs). Không in nội dung ghi chú ra log (kho công khai ⇒ log Actions công khai).
 * Thử cục bộ: WL_DRY=1 WL_PRIVATE_KEY="$(cat .secret/WL_PRIVATE_KEY.pem)" node tools/worklog/agg.mjs <thư mục>
 */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const W = process.argv[2] || '.', KEY = process.env.WL_PRIVATE_KEY || '', GH = process.env.GH_TOKEN || '';
const OWNER = 'ManiMedicalHanoi', KEEP_DAYS = 60;
if (!KEY) { console.log('Chưa có secret WL_PRIVATE_KEY ⇒ chưa giải mã được (xem docs/worklog.md ▸ Cài đặt 1 lần).'); process.exit(0); }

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

const dir = path.join(W, 's'), items = [], cut = Date.now() - KEEP_DAYS * 864e5;
let bad = 0;
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (!f.endsWith('.enc')) continue;
  let s; try { s = dec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { bad++; continue; }
  if (Date.parse(s.updated || 0) < cut) continue;
  for (const r of s.repos || []) Object.assign(r, await codeState(r));
  s.apps = appsOf(s.repos);
  delete s.pushedHash; delete s.cwd;
  items.push(s);
}
items.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
const gen = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
const json = JSON.stringify({ v: 1, gen, at: new Date().toISOString(), items });
console.log(`Sổ việc: ${items.length} phiên, ${bad} file lỗi giải mã, ${Math.round(json.length / 1024)} KB.`);
if (process.env.WL_DRY) { fs.writeFileSync(process.env.WL_DRY_OUT || '/dev/null', json); process.exit(0); }

const TH = JSON.parse(fs.readFileSync(path.join(ROOT, 'backends.json'), 'utf8')).training;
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
