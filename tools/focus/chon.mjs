import fs from 'fs'; import vm from 'vm';
const G={}; vm.createContext(G); vm.runInContext(fs.readFileSync('/home/user/mmh-backend/backends/training/MMH_NameMatch.gs','utf8'),G);
const src=fs.readFileSync('/home/user/mmh-backend/backends/training/RH_KeyAcc.gs','utf8'); const FAC=eval('({'+/FAC: \{([\s\S]*?)\}/.exec(src)[1]+'})');
const D=JSON.parse(fs.readFileSync('kho.json')),O=JSON.parse(fs.readFileSync('crm.json'));
const n=x=>+x||0, day=x=>{x=String(x||'');return /^\d{4}-\d\d-\d\d/.test(x)?x.slice(0,10):''};
const F={}; for(const d of D){ if(!d['PIC phụ trách'])continue; const sp=d['Chuyên khoa']==='Nha khoa'?'dent':'surg', id=String(d['Khoá dòng']).replace(/\|[^|]*$/,''), k=sp+'#'+id;
  const f=F[k]||(F[k]={id,sp,name:d['Bệnh viện'],prov:d['Tỉnh thành'],pic:d['PIC phụ trách'],type:d['Loại chủ đầu tư'],R:[]}); const left=d['Còn (tháng)']===null||d['Còn (tháng)']===''||d['Còn (tháng)']==='None'?null:+d['Còn (tháng)'];
  const c=d['Mã nhóm'], win=n(d['Cơ hội / năm theo giá MMH (USD)']), keep=n(d['Doanh số MMH đang có (USD / năm)']);
  const open='MKB'.includes(c), near=left!==null&&left>-12&&left<=6; const old=c==='E'&&left!==null&&left<=-12;
  f.R.push({g:d['Nhóm sản phẩm'],c,left,win,keep,open,near,old,due:open||near,need:n(d['Nhu cầu ước tính / năm (cái · sợi)']),hold:d['Hãng đang giữ (gói gần nhất)'],winr:d['Nhà thầu trúng (gói gần nhất)'],end:day(d['Hiệu lực đến (sớm nhất)']),tb:d['Số TBMT gần nhất'],why:d['Lý do ưu tiên'],act:d['Hành động đề xuất'],pr:+String(d['Mức độ ưu tiên'])[0],fu:/^Chưa có/.test(d['Sales đã cập nhật (bước · ngày · người)']||'Chưa có')?'':d['Sales đã cập nhật (bước · ngày · người)'],mo:d['Đang mời thầu'],pend:d['NPP đang dự (TBMT)']});}
const all=Object.values(F);
const prov=s=>G.wnProv_(String(s||'').replace('Ha Noi','Hà Nội').replace('Hanoi','Hà Nội').replace('Ho Chi Minh','Hồ Chí Minh'));
const crmCode={}; for(const r of O.mb.slice(1)) for(const c of String(r[5]||'').split(/[,;\s]+/)) if(c) crmCode[c]=r[0];
const V={},SA={}, vs={};
for(const [sp,cs,wk] of [['surg','cs','ws'],['dent','cd','wd']]){
  const L=all.filter(f=>f.sp===sp), IX=G.wnIndex_(L.map(f=>[f.name,1,0,0,0,f.prov])), byN={}; L.forEach(f=>(byN[f.name]=byN[f.name]||[]).push(f)); const byId={}; L.forEach(f=>byId[f.id]=f);
  const fin=(name,pv,type,code)=>{let k=FAC[code]||crmCode[code]||''; if(k&&byId[k])return byId[k]; if(type&&!/Hospital|Univ|BQP/i.test(type))return null; const m=G.wnMatch_(IX,{name:String(name),alt:[],prov:prov(pv)||pv,type}); if(m.st!=='auto')return null; const P=prov(pv)||prov(name); return (byN[m.inv]||[]).find(f=>!P||prov(f.prov)===P)||(byN[m.inv]||[])[0];};
  const HO=O[cs][2].findIndex(x=>/^customer code/i.test(x||'')), acc={}; for(const r of O[cs].slice(3)){const [code,name,type,,pv]=r.slice(HO); if(!name)continue; const f=fin(name,pv,type,code); acc[String(name).trim().toLowerCase()]={type,f}; if(f)f.crm=1;}
  for(const d of O[wk]){ const nm=String(d['Check account name']||'').split('/')[0].trim().toLowerCase(),a=acc[nm]; const p=d['Sales PIC'],done=d['Task Status']==='Completed',vi=d['Type action']==='Visiting'; const s=vs[p]=vs[p]||{v:0,bv:0,fk:0}; if(done&&vi){s.v++; if(a&&/Hospital|BQP/i.test(a.type||''))s.bv++; if(a&&a.f)s.fk++;}
    if(a&&a.f)(a.f.V=a.f.V||[]).push({d:day(d['Start date']),p,done,vi,ty:d['Type action'],res:d['Task Result'],next:d['Next Action'],plan:d['Plan']}); }
  /* gói Sales theo dõi */
  const last={}; const rows=sp==='surg'?O.fu.map(d=>({id:d['Mã theo dõi'],at:d['Thời gian cập nhật'],pic:d['PIC'],h:d['Cơ sở y tế'],pv:d['Tỉnh / thành'],st:d['Giai đoạn'],note:d['Tình hình (ghi chú)'],due:d['Ngày dự kiến'],it:d['Sản phẩm · SL ước tính'],kind:d['Loại sản phẩm']})):O.opp.filter(d=>!d['Đã xoá']).map(d=>({id:d['ID'],at:d['Cập nhật lúc'],pic:d['PIC'],h:d['Khách hàng'],pv:d['Tỉnh'],st:d['Giai đoạn'],note:d['Tình hình'],due:d['Mốc tiếp theo'],it:d['Sản phẩm'],kind:''}));
  for(const r of rows){const o=last[r.id]=last[r.id]||{L:[]}; o.L.push(r);} let un=0; for(const o of Object.values(last)){const r=o.L[o.L.length-1],f=fin(r.h,r.pv,'Hospital',''); const me=[...o.L].reverse().find(x=>x.pic!=='Hệ thống'); if(!f){un++;continue;} (f.C=f.C||[]).push({...r,me:me?{at:String(me.at).slice(0,10),pic:me.pic,st:me.st,note:me.note}:null});} console.log(sp,'gói theo dõi',Object.keys(last).length,'không nối được',un);
}
console.log(JSON.stringify(vs));
const out={};
for(const p of ['Viet Ha','Khang','Viet','Vinh','Phuong']){const L=all.filter(f=>f.pic===p); for(const f of L){const sum=(a,k)=>a.reduce((s,r)=>s+r[k],0); f.due=f.R.filter(r=>r.due); f.win=sum(f.due,'win'); f.keep=sum(f.due,'keep'); f.val=f.win+f.keep; f.all=sum(f.R,'win')+sum(f.R,'keep'); f.pr=Math.min(...f.R.map(r=>r.pr)); f.old=f.R.every(r=>r.old);}
  L.sort((a,b)=>b.val-a.val); const T=L.reduce((s,f)=>s+f.val,0),t=L.slice(0,20),vis=f=>(f.V||[]).some(v=>v.done&&v.vi),any=f=>(f.V||[]).some(v=>v.done),p1=L.filter(f=>f.pr===1);
  console.log(p,'| BV',L.length,'Rất cao',p1.length,'(đã gặp',p1.filter(vis).length,', có Sales ghi bước',p1.filter(f=>(f.C||[]).some(c=>c.me)).length+')','chỉ cũ >12 tháng',L.filter(f=>f.old).length,'| đến kỳ',L.filter(f=>f.val>0).length,'giá trị',Math.round(T),'| 20 BV chiếm',Math.round(100*t.reduce((s,f)=>s+f.val,0)/T)+'%','đã gặp',t.filter(vis).length,'liên hệ bất kỳ',t.filter(any).length,'ghi bước',t.filter(f=>(f.C||[]).some(c=>c.me)).length,'có trong CRM',t.filter(f=>f.crm).length,'chưa gì',t.filter(f=>!any(f)&&!(f.C||[]).some(c=>c.me)).length,'BV#20 =',Math.round(t[19].val));
  out[p]=t;}
fs.writeFileSync('chon.json',JSON.stringify(out)); fs.writeFileSync('tatca.json',JSON.stringify(all.map(f=>({id:f.id,name:f.name,prov:f.prov,pic:f.pic,val:f.val,all:f.all,pr:f.pr}))));
