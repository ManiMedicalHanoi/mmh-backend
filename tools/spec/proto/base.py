# Dựng dữ liệu nền cho demo: dòng trúng thầu dao + chỉ nhãn khoa 2024–2026 (đã chuẩn hoá hãng, giá / cái · sợi), phần (lô) + nhà thầu dự / trượt + lý do.
import json,re,glob,collections,unicodedata,os,sys
sys.path.insert(0,'.')
def fold(s):
    s=unicodedata.normalize('NFD',str(s or '')); s=''.join(c for c in s if unicodedata.category(c)!='Mn').replace('đ','d').replace('Đ','D').lower()
    return re.sub(r'\s+',' ',re.sub(r'[^a-z0-9&/\-°+ ]+',' ',s)).strip()
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'brands.py')).read().split("AL=[(n,re.compile(p)) for n,p in AL]")[0].split("R=json.load(open('won.json'))")[1])   # bảng AL
AL=[(n,re.compile(p)) for n,p in AL]
def alias(*texts):
    for t in texts:
        t=fold(t)
        if not t: continue
        for n,p in AL:
            if n=='CPT' and not re.search(r'\bcpt\b|chi phau thuat viet nam',t) and not re.fullmatch(r'[a-z0-9 ]{6,20}',t): continue
            if p.search(t): return n
    return ''
NOISE_B={'Oertli','Vedkang','Wuhan BMS','AKTIVE','Yueh Sheng','Aero Medikal','Hilbro','Prime Tech Surgico','Speedway Surgical','Nopa','PMS Precision Medical','Aurora','Skinmedience','Teknimed','Moria','Arthrex','Simaeco','Covidien'}
NOISE_N=re.compile(r'kep |panh |forcep|kim mang kim|kep mang|kim kep|lam day|nang co|khau gan|sieu ben|troca|polyp|dao dot|dao noi|vit cot song')
D=json.load(open(os.environ.get('SPEC_KQTT') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../research/kqtt/data.json'))); ci={c:i for i,c in enumerate(D['cols'])}; gi={g['id']:i for i,g in enumerate(D['groups'])}
W=json.load(open('won2.json')); CS=collections.defaultdict(list)
for r in W: CS[r['tbmt'].split('-')[0].strip().upper()+'|'+fold(r['name'])[:60]].append(r)
L=json.load(open('lots_all.json')); bc,wc=L['bc'],L['wc']; bid,won=L['bid'],L['won']
seen={(r[0],r[5],r[8]) for r in bid}
for f in glob.glob('lots1/IB*.json'):
    d=json.load(open(f))
    for r in d['bid']['rows']:
        k=(r[0],r[5],r[8])
        if k not in seen: seen.add(k); bid.append(r)
    for r in d['won'].get('rows',[]): won.append(r)
bI={c:i for i,c in enumerate(bc)}; wI={c:i for i,c in enumerate(wc)}
WL=collections.defaultdict(list); wseen=set()
for r in won:
    k=(r[wI['Số TBMT']],r[wI['Mã phần/lô']],r[wI['Danh mục hàng hóa']],r[wI['Đơn giá trúng thầu']],r[wI['Khối lượng']])
    if k in wseen: continue
    wseen.add(k); WL[str(r[wI['Số TBMT']]).upper()+'|'+fold(r[wI['Danh mục hàng hóa']])[:60]].append(r)
lotN=collections.Counter((str(r[wI['Số TBMT']]).upper(),r[wI['Mã phần/lô']]) for r in won)   # số dòng hàng / phần (có thể đếm trùng nhẹ)
items=[]; hosps=D['hosps']; provs=D['provs']
for r in D['rows']:
    g=D['groups'][r[ci['g']]]['id']
    if g not in('MK-DAO','MK-CHI') or r[ci['d']]<20240101: continue
    name=D['names'][r[ci['nm']]]; tb=D['pkgs'][r[ci['k']]].upper(); key=tb+'|'+fold(name)[:60]
    if NOISE_N.search(fold(name)) or not tb.startswith('IB'): continue
    c=CS[key].pop(0) if CS.get(key) else None
    w=None
    if WL.get(key):
        cand=WL[key]; w=cand.pop(0) if len(cand)>0 else None
    b0=D['brands'][r[ci['b']]]
    b='MANI' if r[ci['mani']] else (alias(c['maker'],c['label'],c['origin'],c['code'],c['model']) if c else '') or (alias(w[wI['Hãng sản xuất']],w[wI['Nhãn hiệu']],w[wI['Xuất xứ']],w[wI['Ký mã hiệu']]) if w else '') or alias(b0) or ('' if b0=='Chưa rõ hãng' else b0)
    if b in NOISE_B: continue
    codes=(c or {}).get('codes') or []
    if not codes and w and w[wI['Ký mã hiệu']]: codes=[str(w[wI['Ký mã hiệu']]).strip().upper()[:40]]
    cfg=(c or {}).get('cfg') or (w[wI['Cấu hình, tính năng kỹ thuật cơ bản']] if w else '') or ''
    origin=(c or {}).get('origin') or (w[wI['Xuất xứ']] if w else '') or ''
    lot=w[wI['Mã phần/lô']] if w else ''
    items.append({'d':r[ci['d']],'g':g,'t':D['types'][r[ci['t']]],'b':b or 'Chưa rõ hãng','q':r[ci['q']],'p':r[ci['p']],'v':r[ci['v']],'h':r[ci['h']],'w':D['wins'][r[ci['w']]],'k':tb,'nm':name,
        'codes':codes[:4],'cfg':re.sub(r'\s+',' ',str(cfg))[:900],'org':re.sub(r'\s+',' ',str(origin))[:60],'lot':lot,'ln':lotN.get((tb,lot),0) if lot else 0,'npp':r[ci['npp']],'dur':r[ci['dur']]})
print('dòng',len(items),'có mã',sum(1 for x in items if x['codes']),'có cấu hình',sum(1 for x in items if len(x['cfg'])>40),'có phần (lô)',sum(1 for x in items if x['lot']))
c=collections.Counter((x['g'],x['b']) for x in items); print(len(c)); print([ (k,v) for k,v in c.most_common(200) if k[1] in('Chưa rõ hãng',) or v<2][:60])
# nhà thầu ⇒ hãng thường chào (theo dòng trúng, cả 2 nhóm riêng)
def bn(s): 
    s=fold(s); s=re.sub(r'\b(cong ty|tnhh|co phan|cp|mtv|mot thanh vien|trach nhiem huu han|thuong mai|dich vu|va|xuat nhap khau|lien danh|nha thau)\b',' ',s); return re.sub(r'\s+',' ',s).strip()
WB=collections.defaultdict(collections.Counter)
for x in items: WB[(bn(x['w']),x['g'])][x['b']]+=1
def cat(w):
    w=fold(w)
    if not w: return 'khac'
    if re.search(r'hop le|bao lanh|bao dam du thau|nang luc|kinh nghiem|tu cach|khong nop|rut ho so',w): return 'ho_so'
    if re.search(r'vuot gia|cao hon gia goi|cao hon gia ke hoach|vuot du toan',w): return 'gia_vuot'
    if re.search(r'xep hang|xep thu|gia du thau cao|ve gia|thu nhat|hang 1\b|hang nhat|cao hon gia trung|gia cao|khong danh gia|tai chinh|gia thap nhat|gia danh gia',w): return 'gia'
    if re.search(r'ky thuat|ki thuat|tckt|yckt|tskt|thong so|khong dap ung|khong dat|xuat xu|hsmt|cau hinh|hang mau|tai lieu chung minh|catalog',w): return 'ky_thuat'
    if re.search(r'bao cao danh gia|dinh kem',w): return 'bao_cao'
    return 'khac'
lots={}
need={(x['k'],x['lot']) for x in items if x['lot']}
for r in bid:
    k=(str(r[bI['Số TBMT']]).upper(),r[bI['Mã phần (lô)']])
    if k not in need: continue
    o=lots.setdefault(k[0]+'|'+k[1],{'k':k[0],'lot':k[1],'ln':r[bI['Tên phần (lô)']],'inv':r[bI['Chủ đầu tư']],'pv':r[bI['Tỉnh thành']],'bids':[]})
    res=str(r[bI['Kết quả']]); win=res.startswith('Trúng') and 'dự bị' not in res
    adj=r[bI['Giá dự thầu sau hiệu chỉnh sai lệch thừa (nếu có), giảm giá (nếu có)']]; price=adj if isinstance(adj,(int,float)) and adj else r[bI['Giá dự thầu']]
    why=re.sub(r'\s+',' ',str(r[bI['Lý do không đáp ứng']] or ''))[:700]
    o['bids'].append({'n':str(r[bI['Tên nhà thầu']])[:110],'p':price if isinstance(price,(int,float)) else 0,'win':1 if win else 0,'res':res,'why':why,'cat':'' if win else cat(why),'score':str(r[bI['Điểm kỹ thuật (nếu có)']] or '')[:20]})
for o in lots.values():
    ws=[b for b in o['bids'] if b['win']]; o['nb']=len(o['bids']); o['wp']=min([b['p'] for b in ws if b['p']],default=0)
    for b in o['bids']:
        if not b['win'] and o['wp'] and b['p']: b['pct']=round((b['p']/o['wp']-1)*100,1)
        b['rank']=1+sum(1 for z in o['bids'] if z['p'] and b['p'] and z['p']<b['p'])
print('phần có nhà thầu dự',len(lots),'lượt dự',sum(o['nb'] for o in lots.values()))
cc=collections.Counter(b['cat'] for o in lots.values() for b in o['bids'] if not b['win']); print(cc)
kk=collections.Counter(b['why'][:70] for o in lots.values() for b in o['bids'] if b['cat']=='khac'); print(kk.most_common(15))
json.dump({'items':items,'lots':lots,'hosps':hosps,'provs':provs,'wb':{k[0]+'|'+k[1]:dict(v) for k,v in WB.items()}},open('base.json','w'),ensure_ascii=False)
