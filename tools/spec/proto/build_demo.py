# Ghép dữ liệu nền + bộ tiêu chí + kết quả nghiên cứu hãng ⇒ demo/data.json + demo/demo.html
import json,re,glob,collections,unicodedata,os
def fold(s):
    s=unicodedata.normalize('NFD',str(s or '')); s=''.join(c for c in s if unicodedata.category(c)!='Mn').replace('đ','d').replace('Đ','D').lower()
    return re.sub(r'\s+',' ',s)
B=json.load(open('base.json')); CR=json.load(open('criteria.json'))
EX={'MK-DAO':[
 {"id":"K16","key":"hard_fiber","name":"Thép cứng bó sợi","mani":"Thép không gỉ bó sợi cứng austenite độc quyền MANI (catalogue)","ask":"Lưỡi dao bằng thép cứng bó sợi không gỉ","extra":1},
 {"id":"K17","key":"edge_tech","name":"Cạnh cắt mài ngang (Crosslapped Edge)","mani":"Cạnh cắt mài ngang — hướng mài vuông góc với cạnh lưỡi dao (catalogue)","ask":"Lưỡi dao mài theo công nghệ cạnh mài ngang (Crosslapped Edge)","extra":1},
 {"id":"K18","key":"safety_guard","name":"Nắp / vỏ bảo vệ lưỡi dao","mani":"Có dòng dao an toàn (safety type) có nắp chắn bảo vệ lưỡi; cán polycarbonate, lưỡi không phủ silicone (IFU)","ask":"Có nắp bảo vệ trượt trên thân dao","extra":1},
 {"id":"K19","key":"sterilization","name":"Phương pháp tiệt trùng","mani":"Ethylene oxide, SAL 10⁻⁶ (technical sheet)","ask":"Tiệt trùng bằng khí ethylene oxide (EO)","extra":1},
 {"id":"K20","key":"bevel2","name":"Hai mặt vát","mani":"Mặt vát MANI: vát hai mặt không đối xứng (tài liệu đào tạo); IFU / catalogue không ghi \"hai mặt vát\" cho dao rạch MSL","ask":"Lưỡi dao hai mặt vát","extra":1}],
 'MK-CHI':[
 {"id":"S13","key":"laser","name":"Lỗ đuôi kim tạo bằng laser","mani":"Tất cả kim liền chỉ MANI có lỗ đột chỉ bằng laser (catalogue)","ask":"Đuôi kim được tạo lỗ bằng công nghệ laser","extra":1},
 {"id":"S14","key":"edge_tech","name":"Cạnh cắt mài ngang","mani":"Cạnh cắt mài ngang — hướng mài vuông góc với lưỡi cắt của kim (catalogue)","ask":"Kim có cạnh cắt mài ngang","extra":1},
 {"id":"S15","key":"hard_fiber","name":"Kim thép cứng bó sợi","mani":"Thép không gỉ bó sợi cứng nguyên bản của MANI (catalogue)","ask":"Kim làm bằng thép cứng bó sợi không gỉ","extra":1},
 {"id":"S16","key":"sterilization","name":"Phương pháp tiệt trùng","mani":"Tiệt trùng EOG (IFU)","ask":"Tiệt trùng bằng khí ethylene oxide (EO)","extra":1}]}
for g in EX: CR['groups'][g]['criteria']+=EX[g]
SIG=[ # g, tên, crit, phân biệt?, regex (chữ không dấu)
 ('MK-DAO','Thép không gỉ','',0,r'thep khong gi|thep khong ri|stainless|inox'),('MK-DAO','Thép cứng bó sợi','K16',1,r'bo soi'),('MK-DAO','Cạnh mài ngang','K17',1,r'mai ngang|cross ?lapped'),
 ('MK-DAO','Phủ silicone','K02',1,r'silicon'),('MK-DAO','Chống chói','K03',1,r'chong choi|chong loa|chong phan quang|non.?glare|anti.?glare|chong (bi )?choi'),('MK-DAO','Độ phản xạ ≤ 6,5 %','K04',1,r'6[.,]5 ?%'),
 ('MK-DAO','Hai mặt vát','K20',1,r'2 mat vat|hai mat vat|double bevel|vat 2 mat|vat hai mat|vat kep'),('MK-DAO','Độ dày lưỡi 0,14–0,15 mm','K05',1,r'0[.,]1[45] ?mm|day:? ?0[.,]1'),('MK-DAO','Vạch đánh dấu','K09',1,r'vach|chi bao do sau'),
 ('MK-DAO','Tay cầm PBT','K11',1,r'\bpbt\b|polybutylen'),('MK-DAO','Nắp / vỏ bảo vệ','K18',1,r'nap (bao ve|day|chan|an toan)|vo (nhua )?bao ve|safety|nap .{0,20}truot'),('MK-DAO','Túi Tyvek','K12',1,r'tyvek'),
 ('MK-DAO','Tiệt trùng EO','K19',1,r'\beo\b|ethylen'),('MK-DAO','ISO 13485','X02',1,r'iso ?13485'),('MK-DAO','CE','X03',1,r'\bce\b|\bec\b'),('MK-DAO','FDA','X04',1,r'fda'),('MK-DAO','Xuất xứ G7','G7',1,r'\bg ?-?7\b'),
 ('MK-CHI','Nylon 66','S01',1,r'(nylon|polyamide?|polyamid) ?6[.,]?6(?!\d)'),('MK-CHI','Kim hình thang (spatula)','',0,r'hinh thang|spatul|trape'),('MK-CHI','Đường kính kim 0,14 mm','S08',1,r'0[.,]14 ?mm|140 ?(µm|micron)'),
 ('MK-CHI','Kim thép 300 / 302','S10',1,r'thep (khong gi )?(series )?30[0-9]|sus ?30|aisi ?30|\b302\b'),('MK-CHI','Kim thép cứng bó sợi','S15',1,r'bo soi'),('MK-CHI','Kim phủ silicone','',0,r'silicon'),
 ('MK-CHI','Lỗ kim tạo bằng laser','S13',1,r'laser'),('MK-CHI','Cạnh mài ngang','S14',1,r'mai ngang|cross ?lapped'),('MK-CHI','Tiệt trùng EO','S16',1,r'\beo\b|ethylen'),
 ('MK-CHI','ISO 13485','X02',1,r'iso ?13485'),('MK-CHI','CE','X03',1,r'\bce\b|\bec\b'),('MK-CHI','FDA','X04',1,r'fda'),('MK-CHI','Xuất xứ G7','G7',1,r'\bg ?-?7\b')]
SIGR=[re.compile(x[4]) for x in SIG]
def sigs(g,cfg):
    t=fold(cfg); t=re.sub(r'(nylon|polyamide?|polyamid) ?6 ?[/,;] ?6[.,]?6','polyamide_mo',t)
    return [i for i,x in enumerate(SIG) if x[0]==g and SIGR[i].search(t)]
G=[{'id':'MK-DAO','name':'Dao phẫu thuật nhãn khoa','unit':'cái'},{'id':'MK-CHI','name':'Chỉ khâu nhãn khoa','unit':'sợi'}]; GI={'MK-DAO':0,'MK-CHI':1}
class Dict:
    def __init__(s): s.m={}; s.a=[]
    def id(s,v):
        if v not in s.m: s.m[v]=len(s.a); s.a.append(v)
        return s.m[v]
T,BR,WN,PK,HS=Dict(),Dict(),Dict(),Dict(),Dict(); hosps=[]
def hid(h):
    if h not in HS.m:
        HS.id(h); H=B['hosps'][h]; hosps.append([H[0],H[1],H[2],H[3],H[4]])
    return HS.m[h]
items=[]; cfgs={}; lotinfo=collections.defaultdict(lambda:{'d':0,'h':0,'wb':set(),'g':0})
for x in B['items']:
    gi=GI[x['g']]; t=T.id(x['t']); b=BR.id(x['b']); h=hid(x['h']); lk=(x['k']+'|'+x['lot']) if x['lot'] and (x['k']+'|'+x['lot']) in B['lots'] else ''
    items.append([x['d'],gi,t,b,x['q'],x['p'],x['v'],h,WN.id(x['w']),PK.id(x['k']),lk,0,' · '.join(x['codes'][:3]),x['npp']])
    if lk: o=lotinfo[lk]; o['d']=max(o['d'],x['d']); o['h']=h; o['wb'].add(x['b']); o['g']=gi
    if len(x['cfg'])>40 and not re.search(r'^(chi tiet|theo|nhu) ',fold(x['cfg'])[:12]):
        k=f'{h}|{gi}|{t}'
        if k not in cfgs or cfgs[k]['d']<x['d']: cfgs[k]={'d':x['d'],'k':x['k'],'b':x['b'],'txt':x['cfg'][:560],'sg':sigs(x['g'],x['cfg'])}
# phân khúc giá theo loại
seg={}
byT=collections.defaultdict(list)
for r in items:
    if r[5]>0: byT[r[2]].append(r)
def wq(a,f):
    a=sorted(a,key=lambda r:r[5]); tot=sum(max(1,r[4]) for r in a); c=0
    for r in a:
        c+=max(1,r[4])
        if c>=tot*f: return r[5]
    return a[-1][5]
for t,a in byT.items():
    if len(a)<5: continue
    m=[r for r in a if BR.a[r[3]]=='MANI']
    seg[t]=[wq(a,1/3),wq(a,2/3),wq(m,.5) if len(m)>=2 else 0,len(a)]
# phần (lô)
def bn(s):
    s=re.sub(r'[^a-z0-9 ]+',' ',fold(s)); s=re.sub(r'\b(cong ty|tnhh|co phan|cp|mtv|mot thanh vien|trach nhiem huu han|thuong mai|dich vu|va|xuat nhap khau|lien danh|nha thau)\b',' ',s); return re.sub(r'\s+',' ',s).strip()
WB={}
for k,v in B['wb'].items(): WB[k]=v
RT=[('K09',r'vach|danh dau chieu sau'),('K05',r'do day|luoi dao mong|0[.,]1\d ?mm'),('K20',r'2 mat vat|hai mat vat'),('K17',r'mai ngang'),('S14',r'mai ngang'),('X04',r'\bfda\b'),('X03',r'\bce\b'),('X02',r'\biso\b'),('X01',r'xuat xu|xxhh'),
 ('S07',r'chieu dai kim'),('S09',r'vong tron|do cong'),('S08',r'duong kinh kim'),('K03',r'chong choi|chong loa'),('HS',r'lam ro|khong tra loi|hop phap hoa|thu xac nhan|cam ket|tai lieu chung minh|qua han')]
RT=[(a,re.compile(b)) for a,b in RT]
def rtags(why,gid):
    t=fold(why); out=[]
    for c,p in RT:
        if c[0] in 'KS' and c!='HS' and ((c[0]=='K')!=(gid=='MK-DAO')): continue
        if p.search(t) and c not in out: out.append(c)
    return out
lots={}
for k,L in B['lots'].items():
    if k not in lotinfo: continue
    inf=lotinfo[k]; gid=G[inf['g']]['id']; n=max((x['ln'] for x in B['items'] if x['k']==L['k'] and x['lot']==L['lot']),default=1)
    bids=[]
    for x in L['bids']:
        c=x['cat']
        if c=='khac' and re.search(r'hang \d|thap nhat',fold(x['why'])): c='gia'
        w=WB.get(bn(x['n'])+'|'+gid) or {}; tot=sum(w.values()); br=sorted(([b,n2,round(n2/tot,2)] for b,n2 in w.items() if b!='Chưa rõ hãng'),key=lambda z:-z[1])[:3] if tot else []
        o={'n':x['n'],'p':x['p'],'win':x['win'],'why':x['why'][:520],'cat':c,'rank':x.get('rank'),'br':br}
        if c=='ky_thuat': o['rc']=rtags(x['why'],gid)
        if 'pct' in x: o['pct']=x['pct']
        bids.append(o)
    lots[k]={'k':L['k'],'ln':L['ln'][:120],'inv':L['inv'],'nb':L['nb'],'g':inf['g'],'d':inf['d'],'h':inf['h'],'n':n,'wb':sorted(inf['wb']),'bids':bids}
# ── kho thông số từ kết quả nghiên cứu ──
CC={'us':('Mỹ','US',1),'united states':('Mỹ','US',1),'usa':('Mỹ','US',1),'hoa ky':('Mỹ','US',1),'my':('Mỹ','US',1),'japan':('Nhật Bản','JP',1),'nhat ban':('Nhật Bản','JP',1),'jp':('Nhật Bản','JP',1),'uk':('Anh','GB',1),'united kingdom':('Anh','GB',1),'gb':('Anh','GB',1),'anh':('Anh','GB',1),
 'germany':('Đức','DE',1),'de':('Đức','DE',1),'duc':('Đức','DE',1),'france':('Pháp','FR',1),'fr':('Pháp','FR',1),'phap':('Pháp','FR',1),'italy':('Ý','IT',1),'it':('Ý','IT',1),'y':('Ý','IT',1),'canada':('Canada','CA',1),'ca':('Canada','CA',1),
 'india':('Ấn Độ','IN',0),'in':('Ấn Độ','IN',0),'an do':('Ấn Độ','IN',0),'china':('Trung Quốc','CN',0),'cn':('Trung Quốc','CN',0),'trung quoc':('Trung Quốc','CN',0),'mexico':('Mexico','MX',0),'mx':('Mexico','MX',0),'belgium':('Bỉ','BE',0),'be':('Bỉ','BE',0),'bi':('Bỉ','BE',0),
 'vietnam':('Việt Nam','VN',0),'viet nam':('Việt Nam','VN',0),'vn':('Việt Nam','VN',0),'turkey':('Thổ Nhĩ Kỳ','TR',0),'turkiye':('Thổ Nhĩ Kỳ','TR',0),'tr':('Thổ Nhĩ Kỳ','TR',0),'tho nhi ky':('Thổ Nhĩ Kỳ','TR',0),'korea':('Hàn Quốc','KR',0),'south korea':('Hàn Quốc','KR',0),'kr':('Hàn Quốc','KR',0),'han quoc':('Hàn Quốc','KR',0),
 'switzerland':('Thụy Sĩ','CH',0),'ch':('Thụy Sĩ','CH',0),'thuy si':('Thụy Sĩ','CH',0),'spain':('Tây Ban Nha','ES',0),'tay ban nha':('Tây Ban Nha','ES',0),'uc':('Úc','AU',0),'hy lap':('Hy Lạp','GR',0),'thuy sy':('Thụy Sĩ','CH',0),'es':('Tây Ban Nha','ES',0),'malaysia':('Malaysia','MY',0),'australia':('Úc','AU',0),'au':('Úc','AU',0),'peru':('Peru','PE',0),'pe':('Peru','PE',0),'greece':('Hy Lạp','GR',0),'gr':('Hy Lạp','GR',0),
 'pakistan':('Pakistan','PK',0),'pk':('Pakistan','PK',0),'russia':('Nga','RU',0),'ru':('Nga','RU',0),'luxembourg':('Luxembourg','LU',0),'brazil':('Brazil','BR',0),'dominican republic':('CH Dominica','DO',0),'ireland':('Ireland','IE',0),'puerto rico':('Puerto Rico (Mỹ)','US',1)}
def country(s):
    t=fold(s).strip(' .'); t=re.sub(r'\(.*?\)','',t).strip()
    if t in CC: return CC[t]
    for k in ('tay ban nha','uc','duc','phap','my','bi','anh','y'):
        if re.match(k+r'\b',t): return CC[k]
    for k in sorted(CC,key=len,reverse=True):
        if len(k)>3 and k in t: return CC[k]
    return None
NUM=lambda s:[float(x.replace(',','.')) for x in re.findall(r'\d+(?:[.,]\d+)?',s)]
def years(v):
    t=fold(v); m=re.search(r'(\d+(?:[.,]\d+)?) ?(nam|year|yr)',t)
    if m: return float(m.group(1).replace(',','.'))
    m=re.search(r'(\d+) ?(thang|month)',t)
    return float(m.group(1))/12 if m else None
NO=re.compile(r'khong cong bo|not (stated|published|specified|disclosed)|chua tim thay|unknown|khong neu|khong ghi|value not')
def rule(cid,v):
    t=fold(v)
    if not t or NO.search(t) and (len(t)<90 or NO.search(t[:45])): return 'u'
    if cid=='K01': return 'y' if re.search(r'austenit|sus ?30|\b30[0-9]\b|300 series',t) else 'n' if re.search(r'400 series|\b4[0-4]0\b|martensit|carbon|13 ?cr|diamond|kim cuong|sapphire',t) else 'p'
    if cid in('K02',): return 'y' if 'silicon' in t else 'n' if re.search(r'uncoated|khong phu',t) else 'p'
    if cid=='K03': return 'y'
    if cid=='K04': return 'y' if re.search(r'6[.,]5',t) else 'p'
    if cid=='K05':
        n=[x for x in NUM(t) if 0.05<=x<=0.6]; return 'u' if not n else 'y' if min(n)<=0.2 else 'n'
    if cid in('K06','K08','K09','S02','S03','S04','S07'): return 'y'
    if cid=='K07': return 'y' if re.search(r'±|\+/-|dung sai|tolerance',v) else 'p'
    if cid=='K10': return 'y' if re.search(r'bevel.?up|single bevel|1 mat vat|mot mat vat|vat len',t) else 'p'
    if cid=='K20': return 'y' if re.search(r'double|dual|2 mat|hai mat|bi.?bevel|vat kep',t) else 'p'
    if cid=='K11': return 'y' if re.search(r'pbt|polybutylen',t) else 'n' if re.search(r'polycarbonat|polysulf|abs|polypropyl|nylon|acetal|pom|aluminium|titan|steel|thep',t) else 'p'
    if cid=='K12': return 'y' if 'tyvek' in t else 'n' if re.search(r'blister|paper|giay|foil|nhom|pouch|tray|khay',t) else 'p'
    if cid=='K14': 
        n=NUM(t); return 'y' if 6 in n else 'n' if n else 'p'
    if cid in('K15','S12'):
        y=years(v); return 'u' if y is None else 'y' if y>=5 else 'n'
    if cid in('K17','S14'): return 'y' if re.search(r'cross.?lap|mai ngang',t) else 'u'
    if cid=='K18': return 'n' if re.search(r'^(no|khong)\b',t) else 'y'
    if cid in('K19','S16'): return 'y' if re.search(r'\beo\b|eto|ethylen',t) else 'n' if re.search(r'gamma|radiation|buc xa|tia|e-?beam',t) else 'p'
    if cid=='S01':
        if re.search(r'polypropylen|polyester|silk|lua\b',t) and not re.search(r'nylon|polyamid',t): return 'n'
        if re.search(r'\b6(\.0)? ?(or|and|hoac|hay|va|-|–|,) ?(nylon |polyamide? )?6[.,/ ]?6',t) or re.search(r'\b6 ?/ ?6[.,]?6\b',t) or (re.search(r'6[.,]6|\b66\b',t) and re.search(r'(nylon|polyamide?) ?6\b(?! ?[.,/]? ?6)',t)): return 'p'
        if re.search(r'6[.,] ?6|\b66\b|\b6 ?/ ?6\b',t): return 'y'
        if re.search(r'(nylon|polyamide?) ?6\b',t): return 'n'
        return 'p'
    if cid=='S05': return 'y' if re.search(r'double|2 kim|hai|two|x ?2|×2',t) else 'p'
    if cid=='S06': return 'y' if re.search(r'spatul|trape|hinh thang',t) else 'p'
    if cid=='S08': return 'y' if re.search(r'0[.,]14|140 ?(µm|um|micron)',t) else 'p'
    if cid=='S09': return 'y' if '3/8' in t else 'p'
    if cid=='S10': return 'y' if re.search(r'silicon',t) and re.search(r'stainless|thep|30\d|455|420',t) else 'p'
    if cid=='S11':
        n=NUM(t); return 'y' if 12 in n else 'n' if n else 'p'
    if cid=='S13': return 'y' if 'laser' in t else 'u'
    return 'p'
KEYMAP={'MK-DAO':{'blade_material':['K01'],'blade_coating':['K02'],'anti_glare':['K03'],'reflectance':['K04'],'blade_thickness':['K05'],'blade_angle':['K06'],'widths':['K07'],'width_tolerance':['K07'],'tip_to_bend':['K08'],'depth_marks':['K09'],'bevel':['K10','K20'],
  'handle_material':['K11'],'packaging':['K12'],'pcs_per_box':['K14'],'shelf_life':['K15'],'edge_tech':['K17'],'safety_guard':['K18'],'sterilization':['K19']},
 'MK-CHI':{'thread_material':['S01'],'structure_color':['S02'],'usp_sizes':['S03'],'thread_length':['S04'],'armed':['S05'],'needle_type':['S06'],'needle_length':['S07'],'needle_diameter':['S08'],'needle_curvature':['S09'],'needle_material':['S10'],'needle_coating':['S10'],
  'pcs_per_box':['S11'],'shelf_life':['S12'],'sterilization':['S16'],'edge_tech':['S14']}}
KN={c['key']:c['name'] for g in CR['groups'].values() for c in g['criteria']}
ORD={'y':3,'n':2,'p':1,'u':0}
store={}; OVR=json.load(open('overrides.json')) if os.path.exists('overrides.json') else {}
for f in sorted(glob.glob('out_*.json')):
    if 'MANI' in f: continue
    try: data=json.load(open(f))
    except Exception as e: print('LỖI',f,e); continue
    for e in data:
        b=e['brand']; g=e.get('group','')
        if g not in GI: continue
        S=store.setdefault(b,{'c':{},'g':{},'docs':[],'gaps':[],'researched':True})
        co=e.get('company') or {}; mf=[s for s in co.get('sites',[]) if 'manuf' in fold(s.get('role',''))] or co.get('sites',[])
        cs=[country(s.get('country','')) for s in mf]; cs=[c for c in cs if c] or [country(co.get('hq_country',''))]
        cs=[c for c in cs if c]
        if cs and 'country' not in S:
            names=list(dict.fromkeys(c[0] for c in cs)); S['country']=' · '.join(names); S['cc']=cs[0][1]; S['g7']=1 if all(c[2] for c in cs) else 0; S['vn']=1 if any(c[1]=='VN' for c in cs) else 0
        S.setdefault('legal',co.get('legal','')); S.setdefault('site',co.get('website','')); S.setdefault('sites','; '.join(filter(None,[', '.join(filter(None,[s.get('city',''),s.get('country','')]))+(' ('+s.get('role','')+')' if s.get('role') else '') for s in co.get('sites',[])]))[:300])
        if co.get('oem_note'): S['oem']=co['oem_note'][:400]
        for c in e.get('certs',[]):
            k={'ISO13485':'X02','CE':'X03','FDA':'X04','MHLW':'X05'}.get(c.get('k'))
            if not k: continue
            s={'yes':'y','no':'n'}.get(c.get('status'),'u'); cur=S['c'].get(k)
            if not cur or ORD[s]>ORD[cur['s']]: S['c'][k]={'s':s,'v':(c.get('detail') or '')[:400] or ('Có' if s=='y' else 'Không tìm thấy' if s=='n' else 'Hãng không công bố'),'src':c.get('src','')}
        F={}; lines=[]
        NY=re.compile(r'nylon|polyamid|ポリアミド'); isny=lambda s:bool(NY.search(fold(str(s.get('v',''))+' '+str(s.get('vi') or ''))))
        tm=lambda l:[s for s in l.get('specs',[]) if s.get('k')=='thread_material']
        hasny=g=='MK-CHI' and any(isny(s) for l in e.get('lines',[]) for s in tm(l))
        for l in e.get('lines',[]):
            sp=[]; skipl=hasny and tm(l) and not any(isny(s) for s in tm(l))   # dòng sản phẩm không phải nylon: chỉ hiển thị, không dùng để đánh giá
            for s in l.get('specs',[]):
                v=str(s.get('v','')); kk=s.get('k','')
                sp.append({'k':kk,'kn':KN.get(kk,kk.replace('other_','').replace('_',' ')),'v':v[:400],'vi':(s.get('vi') or '')[:200],'src':s.get('src','')})
                if skipl or (hasny and kk=='thread_material' and not isny(s)): continue
                for cid in KEYMAP[g].get(kk,[]):
                    st=rule(cid,v+' '+(s.get('vi') or ''))
                    if st=='u': continue
                    cur=F.get(cid)
                    if not cur or ORD[st]>ORD[cur['s']] or (st=='n' and cur['s']=='p'): F[cid]={'s':st,'v':v[:400],'vi':(s.get('vi') or '')[:200],'src':s.get('src','')}
            lines.append({'line':l.get('line',''),'specs':sp,'codes':[{'code':c.get('code',''),'desc':(c.get('desc') or '')[:140]} for c in l.get('codes',[])][:20]})
        # suy ra: K13 theo FDA · K16 / S15 thép bó sợi (độc quyền MANI)
        if g=='MK-DAO':
            fd=S['c'].get('X04')
            if fd: F['K13']={'s':fd['s'],'v':fd['v'],'src':fd.get('src','')}
            if F.get('K01',{}).get('s')=='n': F['K16']={'s':'n','v':F['K01']['v'],'src':F['K01'].get('src','')}
        for cid,o in (OVR.get(b+'|'+g) or {}).items(): F[cid]={**F.get(cid,{}),**o}
        S['g'][g]={'f':F,'lines':lines,'notes':(e.get('notes') or '')[:700]}
        S['docs']+= [d for d in e.get('docs',[]) if d.get('url')][:8]; S['gaps']+=[x for x in e.get('gaps',[])][:6]
for b,o in OVR.items():
    if '|' not in b and b in store: store[b].update(o)
# MANI
LIB='MMH Library: hồ sơ sản phẩm dao / chỉ khâu nhãn khoa MANI (IFU, catalogue, technical sheet)'
M={'c':{'X02':{'s':'p','v':'Ghi trong file cấu hình cũ (ISO 13485); chưa có chứng chỉ trong MMH Library','src':LIB},'X03':{'s':'p','v':'Technical sheet dao ghi phân loại EU MDD Class IIa (Rule 6); chưa có chứng chỉ CE trong MMH Library','src':LIB},
  'X04':{'s':'y','v':'Dao: FDA Class I (KNIFE, OPHTHALMIC, HNN) theo technical sheet. Chỉ khâu: file cấu hình ghi ISO 13485, FDA — riêng mã 1417, 1470 (polypropylene) chỉ ghi ISO 13485','src':LIB},'X05':{'s':'p','v':'MANI, Inc. là hãng Nhật Bản; số đăng ký lưu hành tại Nhật chưa có trong MMH Library (đang tra)','src':LIB}},
 'g':{'MK-DAO':{'f':{},'lines':[]},'MK-CHI':{'f':{},'lines':[]}},'country':'Việt Nam · Nhật Bản','cc':'VN','g7':1,'vn':1,'legal':'MANI, Inc. (Nhật Bản) · Mani Hanoi Co., Ltd (Việt Nam)','site':'https://www.mani.co.jp','sites':'Phổ Yên, Thái Nguyên, Việt Nam · Tochigi, Nhật Bản','researched':True,'docs':[],'gaps':[]}
for g in GI:
    for c in CR['groups'][g]['criteria']: M['g'][g]['f'][c['id']]={'s':'y','v':c['mani'],'src':LIB}
M['g']['MK-DAO']['f']['K20']={'s':'p','v':EX['MK-DAO'][4]['mani'],'src':LIB}
if os.path.exists('mani_store.json'):
    mo=json.load(open('mani_store.json'))
    for k,v in mo.get('c',{}).items(): M['c'][k]=v
    for k in ('sites','docs','gaps'):
        if mo.get(k): M[k]=mo[k]
store['MANI']=M
crit={'MK-DAO':CR['groups']['MK-DAO']['criteria'],'MK-CHI':CR['groups']['MK-CHI']['criteria'],'common':CR['common'],'src':CR['src_mani']}
DEMO={'built':'2026-12-12','from':min(r[0] for r in items),'to':max(r[0] for r in items),'G':G,'types':T.a,'brands':BR.a,'wins':WN.a,'pkgs':PK.a,'provs':B['provs'],'hosps':hosps,'items':items,'cfgs':cfgs,'lots':lots,'seg':{str(k):v for k,v in seg.items()},
 'crit':crit,'sig':[{'g':x[0],'name':x[1],'crit':x[2],'disc':x[3]} for x in SIG],'store':store}
os.makedirs('demo',exist_ok=True); js=json.dumps(DEMO,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
open('demo/data.json','w').write(js); open('demo/demo.html','w').write(open('demo/tpl.html').read().replace('/*DATA*/null',js))
print('dòng',len(items),'· chủ đầu tư',len(hosps),'· phần',len(lots),'· cấu hình',len(cfgs),'· hãng có nghiên cứu',len(store),'· kích thước',round(len(js)/1024),'KB')
for b,S in store.items():
    for g,o in S['g'].items(): print(' ',b,g,S.get('country'),'|',' '.join(f"{k}:{v['s']}" for k,v in sorted(o['f'].items())),'|',' '.join(f"{k}:{v['s']}" for k,v in sorted(S['c'].items())))
