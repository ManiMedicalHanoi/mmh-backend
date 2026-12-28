import fs from 'fs';
const o=JSON.parse(fs.readFileSync('chon.json')), all=JSON.parse(fs.readFileSync('tatca.json')), T='2026-12-26';
const KEEP={'BV':1,'TTYT':1,'II':1,'III':1,'A':1,'B':1,'BQP':1,'TP':1};
const LOW=new Set(['tỉnh','thành','phố','khu','vực','đa','khoa','trung','ương','tế','y','và','-','thị','xã','huyện','quận','tâm']);
function nm(s){s=String(s||'').replace(/\s+/g,' ').trim(); const w=s.split(' '); const up=w.filter(x=>x===x.toUpperCase()&&/[A-ZĐÀ-Ỹ]{2,}/.test(x)).length;
  if(up>w.length*0.45) s=w.map((x,i)=>KEEP[x]&&i>0?x:x.toLowerCase().split('-').map(z=>z.charAt(0).toUpperCase()+z.slice(1)).join('-')).join(' ');
  return s.replace(/^Bệnh Viện/,'Bệnh viện').replace(/^Trung Tâm Y Tế/i,'Trung tâm Y tế').replace(/^Sở Y Tế/i,'Sở Y tế').replace(/Đa Khoa/g,'Đa khoa').replace(/Khu Vực/g,'khu vực').replace(/Thành Phố Hồ/g,'thành phố Hồ').replace(/ Tỉnh /g,' tỉnh ').replace(/Trung ương Thành phố/,'Trung ương thành phố').replace(/ Thành Phố /g,' thành phố ').replace(/ Trường Đại Học /g,' Trường Đại học ').replace(/Răng Hàm Mặt Thành phố/,'Răng Hàm Mặt thành phố').replace(/, Cục Hậu cần.*$/,'').replace(/Trường Đại Học/,'Trường Đại học').replace(/ Đại Học /g,' Đại học ').replace('Lữ Đoàn','Lữ đoàn').replace('Bệnh viện a ','Bệnh viện A ');}
const GN={'Dao nhãn khoa':'Dao','Chỉ khâu nhãn khoa':'Chỉ khâu','Ghim da (kìm đính da)':'Kìm đính da'}; const g=s=>GN[s]||String(s).replace(/ \(MMG\)| \(kìm đính da\)/g,'').replace('Dụng cụ trám bít ống tủy','Dụng cụ trám bít').replace('Mũi khoan nha khoa','Mũi khoan').replace('Trâm nội nha cầm tay','Trâm tay').replace('Trâm máy nội nha','Trâm máy').replace('Tẩy trắng răng','Tẩy trắng').replace('Keo dán nha khoa','Keo dán').replace('Chỉ khâu nha khoa','Chỉ khâu');
const co=s=>[...new Set(String(s||'').split(/,\s*/).map(x=>x.trim()).filter(x=>x&&!/^(Inc\.?|LLC|Ltd\.?|S\.A\.?|Co\.?|S\.A\.S|AG|Corp\.?|Limited|\?)$/i.test(x)))].map(x=>x.replace(/^Công ty (TNHH|Cổ phần|CP) ?/i,'').replace(/^Cty TNHH /i,'')).slice(0,3).join(', ');
const add=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);while([0,6].includes(x.getUTCDay()))x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10)};
const ST={'Lên danh mục':3,'Ra báo giá':4,'Ra HSMT':5,'Chưa tiếp cận':1,'Đã giới thiệu tới chuyên môn':2,'Đang xây cấu hình':3,'Đã gửi báo giá':4,'Đang dự thầu':5,'Đã trúng thầu':7,'Trượt thầu':8,'Không tham dự':8};
const H=[];
for(const p in o) o[p].forEach((f,i)=>{
  const V=f.val||1, due=f.due.slice().sort((a,b)=>(b.win+b.keep)-(a.win+a.keep)); const share=c=>due.filter(r=>c===r.c).reduce((s,r)=>s+r.win+r.keep,0)/V;
  /* K = kế hoạch / TBMT mới: tin đăng quá 120 ngày thì không còn là gói mới */
  let cu=''; due.forEach(r=>{ if(r.c!=='K')return; const m=/ngày (\d\d)\/(\d\d)\/(\d{4})/.exec(r.why||''); if(m){const D=m[3]+'-'+m[2]+'-'+m[1]; if((Date.parse(T)-Date.parse(D))/864e5>120){ r.c='Kc'; const n=(/(IB|PL)\d{10}/.exec(r.why)||[])[0]; if(n&&!cu)cu=n+' đăng '+m[1]+'/'+m[2]+(m[3]!=='2026'?'/'+m[3]:''); } } });
  let k=due.some(r=>r.c==='M')?'mo':share('B')>=.25?'cho':share('K')>=.25?'mo':f.keep/V>=.5?'giu':'gianh';
  const lefts=due.map(r=>r.left).filter(x=>x!==null&&x!==undefined), end=due.filter(r=>r.end).map(r=>r.end).sort(), endN=end.filter(x=>x>=T)[0]||'', endP=end.filter(x=>x<T).pop()||'';
  const goods=[...new Set(due.slice(0,3).map(r=>g(r.g)))].join(', ').toLowerCase();
  const src=due.filter(r=>['M','K'].includes(r.c)).map(r=>String(r.why||'')), tb=((src.find(x=>/IB\d{10}/.test(x))||'').match(/IB\d{10}/)||[])[0]||'';
  const act={giu:'Gặp khoa và phòng vật tư: giữ mã MANI ('+goods+') trong danh mục gói tới, hỏi ngày trình kế hoạch thầu',
    mo:tb?'Kiểm tra gói '+tb+' có mua '+goods+' không, nhà phân phối đã dự thầu chưa':'Hỏi phòng vật tư danh mục gói sắp mời thầu, xin đưa mã MANI ('+goods+'), xác nhận nhà phân phối dự thầu',
    cho:'Theo kết quả chấm thầu cùng nhà phân phối, chuẩn bị giải trình kỹ thuật ('+goods+')',
    gianh:(cu?'Kiểm tra kết quả gói '+cu+'. ':'')+'Gặp khoa sử dụng và phòng vật tư: giới thiệu '+goods+', xin đưa mã MANI vào danh mục, gửi báo giá'}[k];
  const vs=(f.V||[]).filter(v=>v.d).sort((a,b)=>a.d<b.d?1:-1), done=vs.filter(v=>v.done), plan=vs.filter(v=>!v.done&&v.d>=T);
  const cs=(f.C||[]).filter(c=>c.me).sort((a,b)=>a.me.at<b.me.at?1:-1), c=cs[0];
  const clean=s=>String(s||'').replace(/\(Nhập bù[^)]*\)/g,'').replace(/^\s*\d\.\s*(Actions Taken|Current Situation|Customer Feedback|Opportunities \/ Next Steps):\s*/gm,'').replace(/\n+/g,' · ').trim();
  const log=done.slice(0,6).map(v=>({d:v.d,p:v.p,t:v.ty==='Visiting'?'Gặp khách':'Liên hệ',x:clean(v.res||v.plan).slice(0,260)})).concat(cs.map(c=>({d:c.me.at,p:c.me.pic,t:'Bước: '+c.me.st,x:/^Tự động/.test(c.me.note||'')?'':String(c.me.note||'').slice(0,240)}))).sort((a,b)=>a.d<b.d?1:-1);
  const st=c?(ST[c.st]||ST[c.me.st]||0):0;
  H.push({id:p.replace(/ /g,'')+'-'+(i+1),pic:p,n:nm(f.name),pv:f.prov,sp:f.sp,k,val:Math.round(f.val),win:Math.round(f.win),keep:Math.round(f.keep),endN,endP,act,due0:add(T,k==='mo'?9:k==='giu'?16:k==='cho'?11:16),
    rows:due.map(r=>({g:g(r.g),h:co(r.hold)||'Hồ sơ không ghi hãng',e:r.end,l:r.left,q:Math.round(r.need),v:Math.round(r.win+r.keep),m:r.keep>0?1:0,c:r.c,tb:r.tb||'',why:r.c[0]==='K'||r.c==='M'?String(r.why||'').slice(0,150):''})),
    st,stAt:c?c.me.at:'',log,plan:plan[0]?plan[0].d:'',last:done[0]?done[0].d:'',crm:!!f.crm});});
const S={}; for(const f of all){const s=S[f.pic]=S[f.pic]||{bv:0,p1:0,val:0,due:0}; s.bv++; if(f.pr===1)s.p1++; if(f.val>0){s.due++;s.val+=f.val;}}
fs.writeFileSync('du_lieu.json',JSON.stringify({H,S})); console.log(H.length,JSON.stringify(S)); const C={};H.forEach(h=>{const k=h.pic+' '+h.k;C[k]=(C[k]||0)+1});console.log(C); console.log(H.map(h=>h.n).join(' | '));
