// Lấy ảnh sản phẩm + link trang sản phẩm (dùng cho báo cáo thị trường) — chạy trên GitHub Actions.
// tools/imgfetch/targets.json ⇒ work/img/<hãng>/*, work/img/report.json
import { chromium } from 'playwright';
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const T = JSON.parse(fs.readFileSync('tools/imgfetch/targets.json','utf8'));
const OUT = 'work/img'; fs.mkdirSync(OUT,{recursive:true});
const rep = {pages:{}, pdfs:{}};
const b = await chromium.launch(); const ctx = await b.newContext({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36', viewport:{width:1366,height:900}});
async function grab(p, k, u, depth, kw){
  const r = {u, ok:false};
  try{
    const resp = await p.goto(u,{waitUntil:'domcontentloaded',timeout:45000}); await p.waitForTimeout(3500);
    r.status = resp && resp.status(); r.final = p.url(); r.title = await p.title(); r.ok = true;
    r.og = await p.evaluate(()=>{const m=document.querySelector('meta[property="og:image"]');return m&&m.content});
    r.imgs = await p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth>=220&&i.naturalHeight>=150).map(i=>({s:i.currentSrc||i.src,w:i.naturalWidth,h:i.naturalHeight,a:(i.alt||'').slice(0,80)})).slice(0,25));
    const re = new RegExp(kw||'zzzz','i');
    r.links = await p.evaluate(()=>[...document.querySelectorAll('a[href]')].map(a=>({h:a.href,t:(a.innerText||'').trim().slice(0,80)})));
    r.links = r.links.filter(l=>re.test(l.h+' '+l.t)).slice(0,30);
    const dir = path.join(OUT,k); fs.mkdirSync(dir,{recursive:true});
    await p.screenshot({path:path.join(dir,`shot_${Object.keys(rep.pages[k]||{}).length}_${depth}.jpg`),quality:70,type:'jpeg'});
  }catch(e){ r.err = String(e).slice(0,200); }
  return r;
}
async function dl(url, file){
  try{ const res = await fetch(url,{headers:{'user-agent':'Mozilla/5.0'}}); if(!res.ok) return 'HTTP '+res.status;
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer())); return 'ok'; }catch(e){ return String(e).slice(0,120); }
}
for (const t of T.pages){
  rep.pages[t.k]={}; const p = await ctx.newPage(); const seen=new Set();
  let us = t.u||[];
  if(t.ddg){ try{ await p.goto('https://html.duckduckgo.com/html/?q='+encodeURIComponent(t.ddg),{waitUntil:'domcontentloaded',timeout:40000});
      const hs = await p.evaluate(()=>[...document.querySelectorAll('a.result__a')].map(a=>a.href));
      us = hs.map(h=>{try{const x=new URL(h);return x.searchParams.get('uddg')||h}catch(e){return h}}).filter(h=>!/\.pdf($|\?)/i.test(h)&&!/duckduckgo|youtube|linkedin|facebook/.test(h)).slice(0,6);
      rep.pages[t.k]._ddg = us; }catch(e){ rep.pages[t.k]._ddgerr=String(e).slice(0,150); } }
  if(t.bing){ try{ await p.goto('https://www.bing.com/search?q='+encodeURIComponent(t.bing),{waitUntil:'domcontentloaded',timeout:40000}); await p.waitForTimeout(2000);
      us = (await p.evaluate(()=>[...document.querySelectorAll('li.b_algo h2 a')].map(a=>a.href))).filter(h=>!/\.pdf($|\?)/i.test(h)&&!/bing\.com|youtube|linkedin|facebook/.test(h)).slice(0,6);
      rep.pages[t.k]._ddg = us; }catch(e){ rep.pages[t.k]._ddgerr=String(e).slice(0,150); } }
  if(!us.length){ await p.close(); continue; }
  const q=[...us.map(u=>[u,0])];
  while(q.length && seen.size<9){
    const [u,d]=q.shift(); if(seen.has(u)) continue; seen.add(u);
    const r = await grab(p,t.k,u,d,t.kw); rep.pages[t.k][u]=r;
    if(r.ok && d===0 && !t.nofollow) for(const l of r.links) if(!seen.has(l.h) && /^https?:/.test(l.h) && !/\.pdf($|\?)/i.test(l.h)) q.push([l.h,1]);
    const dir = path.join(OUT,t.k); let n=0;
    for (const s of [r.og, ...(r.imgs||[]).map(i=>i.s)].filter(Boolean).slice(0,8)){
      const ext=(s.split('?')[0].match(/\.(jpe?g|png|webp|gif)$/i)||['','jpg'])[1];
      const f=path.join(dir,`img_${seen.size}_${n++}.${ext}`); r['dl_'+path.basename(f)]= s+' => '+await dl(s,f);
    }
  }
  await p.close();
}
await b.close();
for (const t of T.pdfs){
  const dir = path.join(OUT,'pdf_'+t.k); fs.mkdirSync(dir,{recursive:true}); const f=path.join(dir,'doc.pdf');
  const st = await dl(t.u,f); const r={u:t.u, st, pages:[]}; rep.pdfs[t.k]=r;
  if(st!=='ok') continue;
  try{
    const np = +execSync(`pdfinfo "${f}" | awk '/^Pages/{print $2}'`).toString().trim(); r.np=np; const re=new RegExp(t.kw,'i');
    for(let i=1;i<=np && r.pages.length<6;i++){
      const tx = execSync(`pdftotext -f ${i} -l ${i} -layout "${f}" -`).toString();
      if(re.test(tx)){ r.pages.push(i); execSync(`pdftoppm -f ${i} -l ${i} -r 110 -jpeg "${f}" "${dir}/p${i}"`); fs.writeFileSync(`${dir}/p${i}.txt`, tx); }
    }
  }catch(e){ r.err=String(e).slice(0,200); }
  fs.rmSync(f);
}
fs.writeFileSync(path.join(OUT,'report.json'), JSON.stringify(rep,null,1));
console.log(JSON.stringify(rep,(k,v)=>k==='links'||k==='imgs'?undefined:v,1).slice(0,20000));
