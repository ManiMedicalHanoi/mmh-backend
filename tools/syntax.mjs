#!/usr/bin/env node
/* Kiểm cú pháp mọi file .gs/.js trong backends/ (biên dịch, không chạy) + appsscript.json hợp lệ. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

let n = 0, bad = 0;
(function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    try {
      if (/\.(gs|js)$/.test(e.name)) { new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f }); n++; }
      else if (e.name === 'appsscript.json') { JSON.parse(fs.readFileSync(f, 'utf8')); n++; }
    } catch (err) {
      bad++;
      console.log(`❌ ${f}: ${err.message}`);
      if (err.stack) console.log(err.stack.split('\n').slice(0, 3).join('\n'));
    }
  }
})('backends');
/* 05/12/2026: Apps Script ghép mọi file .gs của 1 dự án vào CHUNG phạm vi ⇒ const / let / class trùng tên ở 2 file chỉ lộ khi Deploy
   ("Identifier 'X' has already been declared"). Biên dịch ghép theo từng backend để bắt trước khi push. */
for (const k of fs.existsSync('backends') ? fs.readdirSync('backends') : []) {
  const dir = path.join('backends', k); if (!fs.statSync(dir).isDirectory()) continue;
  const fs2 = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) w(f); else if (/\.gs$/.test(e.name)) fs2.push(f); } })(dir);
  if (fs2.length < 2) continue;
  try { new vm.Script(fs2.map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), { filename: dir }); }
  catch (err) {
    const m = /Identifier '([^']+)' has already been declared/.exec(err.message);
    const where = m ? fs2.filter((f) => new RegExp('^\\s*(const|let|var|class|function)\\s+' + m[1].replace(/[$]/g, '\\$') + '\\b', 'm').test(fs.readFileSync(f, 'utf8'))) : [];
    bad++; console.log(`❌ ${dir} (ghép các file .gs): ${err.message}${where.length ? ' — khai báo ở: ' + where.join(', ') : ''}`);
  }
}
console.log(`${n} file đã kiểm, ${bad} lỗi.`);
process.exitCode = bad ? 1 : 0;
