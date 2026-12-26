"""Kho ảnh bệnh viện công lập — bước 1: gom ảnh ứng viên cho từng cơ sở (26/12/2026).
Nguồn công khai, không dùng công cụ tìm ảnh (Bing, Google, DuckDuckGo chặn máy tự động):
· trang danh bạ / bài hướng dẫn khám của các trang y tế, lấy địa chỉ từ sitemap họ công bố (YouMed, Long Châu, Docosan, Alobacsi, BookingCare, Medpro, BCare, IVIE…), khớp theo tên cơ sở trong đường dẫn;
· bài báo trên Báo Mới có đúng tên cơ sở trong tiêu đề;
· Toplist: bài xếp hạng bệnh viện từng tỉnh, tên cơ sở nằm trong tên tệp ảnh.
Danh sách cơ sở = danh mục csyt của Tender Map, own = cl (công lập). Ra research/bvanh/ungvien.json: {mã: {n, al, p, o, t, lv, c: [{u, t, ti, pg, s}]}} cho chon.py.
Chạy: python3 tools/bvanh/ungvien.py [từ] [đến] [số phút]   (cơ sở đã có trong file thì bỏ qua)"""
import sys, re, json, time, html, gzip, os, urllib.request, urllib.parse, unicodedata, threading, concurrent.futures as cf
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36', 'Accept-Language': 'vi,en;q=0.8'}
def g(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=16); b=r.read()
        if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
        return u,r.status,b.decode('utf8','ignore'),r.url
    except Exception as e: return u,str(e)[:60],'',''
def fold(s):
    s=unicodedata.normalize('NFD',str(s or '')); s=''.join(c for c in s if not unicodedata.combining(c)).replace('đ','d').replace('Đ','D').lower(); return re.sub('[^a-z0-9]+',' ',s).strip()
CK=['mat','rang ham mat','san nhi','nhi','phu san','san','ung buou','phoi','lao','tam than','y hoc co truyen','yhct','phuc hoi chuc nang','dieu duong','da lieu','noi tiet','tai mui hong','tim','chan thuong chinh hinh','nhiet doi','lao khoa','truyen mau','quan y','quan dan y','da khoa']
loc=lambda t:re.findall(r'<loc>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</loc>',t)
root={'longchau':['https://nhathuoclongchau.com.vn/sitemap.xml'],'ttthuoc':['https://trungtamthuoc.com/sitemap_news.xml','https://trungtamthuoc.com/sitemap_news2.xml'],'youmed':['https://youmed.vn/tin-tuc/sitemap_index.xml'],'ivie':['https://ivie.vn/sitemap.xml','https://ivie.vn/robots.txt'],'alo':['https://alobacsi.com/sitemap-hospital.xml'],'doco':['https://www.docosan.com/clinic.xml'],'booking':['https://bookingcare.vn/sitemaps/clinic.xml','https://bookingcare.vn/sitemaps/cam-nang.xml'],'medpro':['https://medpro.vn/sitemap/hospital-sitemap.xml','https://medpro.vn/sitemap/post-medical-sitemap.xml','https://medpro.vn/sitemap/post-service-sitemap.xml'],'medlatec':['https://medlatec.vn/sitemap-tin-tuc.xml'],'vinmec':['https://www.vinmec.com/sitemap.xml'],'bcare':['https://bcare.vn/sitemap.xml'],'hongngoc':['https://hongngochospital.vn/sitemap.xml'],'hellodoctors':['https://hellodoctors.vn/sitemap.xml'],'tamanh':['https://tamanhhospital.vn/sitemap_index.xml'],'bacsivietnam':['https://bacsivietnam.vn/sitemap.xml'],'toplist':['https://toplist.vn/sitemap.xml'],'docosanblog':['https://www.docosan.com/blog/sitemap_index.xml']}
def run(k):
    A=set()
    for u in root[k]:
        _,s,t,_f=g(u); L=loc(t); sub=[x for x in L if x.endswith('.xml') or '.xml' in x]; A|={x for x in L if '.xml' not in x}
        if s!=200: print(k,s,u)
        for x in sub[:70]:
            if re.search('image|author|category|tag|drug|thuoc|doctor|video|my-pham|cham-soc',re.sub('^https?://[^/]+','',x)): continue
            A|={y for y in loc(g(x)[2]) if '.xml' not in y}
    return k,sorted(A)

def danh_muc():
    s = g('https://manimedicalhanoi.github.io/Tender-Result/map/csyt.js')[2]; d, _ = json.JSONDecoder().raw_decode(s[s.index('window.CSYT=') + 12:])
    return [r for r in (dict(zip(d['cols'], x)) for x in d['rows']) if r['own'] == 'cl']
def so_do():
    R = {}
    with cf.ThreadPoolExecutor(12) as ex:
        for k, A in ex.map(run, root): R[k] = [x for x in A if re.search('benh-vien|trung-tam-y-te|ttyt|/bv-', x)]; print(k, len(R[k]))
    return R
if __name__ == '__main__': L = danh_muc(); S = so_do()
else: L = []; S = {}
nf=lambda s:unicodedata.normalize('NFC',html.unescape(str(s or ''))).lower()
PH=['benh vien','trung tam y te','da khoa','khu vuc','thanh pho','thi xa','huyen','tinh','tp','bvdk','ttyt','bv','cong lap']
def core(n):
    f=' '+fold(n).replace('tphcm','ho chi minh').replace('tp hcm','ho chi minh')+' '
    f=f.replace(' ha tinh ',' hatinh ')
    for p in PH: f=f.replace(' '+p+' ',' ')
    f=f.replace(' hatinh ',' ha tinh ')
    f=re.sub(r' quan (?=\d|[a-z])',' ',f) if 'quan y' not in f and 'quan dan y' not in f and 'quan doi' not in f else f
    return re.sub(' +',' ',f).strip()
def ck(f):
    f=' '+f+' '; return next((c for c in CK[:-1] if ' '+c+' ' in f),'')
def names(r): return [r['n']]+[a.strip() for a in re.split('[;|]',r.get('alias') or '') if len(a)>8]
P=[]
for k,a in S.items():
    for u in a:
        if '/en/' not in u: P.append((k,u,' '+fold(re.sub(r'-+\d{3,}$|-p\d+$' if k not in('youmed','ivie','medpro') else r'-p\d+$|-\d{5,}$','',re.sub(r'\.html?$','',u.rstrip('/').split('/')[-1]))).replace('tphcm','ho chi minh')+' '))
prov={fold(r['p']) for r in L}|{fold(r['o']) for r in L if r['o']}
def dirs(r):
    o={}
    for n in names(r):
        c=core(n); 
        if len(c)<2 or c in CK: continue
        for k,u,sl in P:
            m=re.search('(benh vien|trung tam y te|ttyt|bv)( [a-z0-9]+){0,6} '+re.escape(c)+' ',sl)
            if not m: continue
            mid=m[0][:-len(c)-1]; 
            if ck(sl)!=ck(fold(n)): continue
            x=re.sub('benh vien|trung tam y te|ttyt|bv|da khoa|khu vuc|thanh pho|thi xa|huyen|tinh|tp|quan|quoc te','',mid).strip()
            if x and x not in c: continue
            aft=sl[m.end():].split()[:3]; s=3-(0 if not x else 1)-(1.0 if len(c.split())==1 and aft and ' '.join(aft[:2]) not in prov else 0)+(1 if k in('youmed','ivie','longchau') else .5 if k in('doco','alo','bcare') else 0)
            o[u]=max(o.get(u,-9),s)
    return sorted(o.items(),key=lambda x:-x[1])[:5]
# khớp lại theo lõi tên hai phía (bỏ "tp", "tỉnh", "hữu nghị", "trung ương"…) cho cơ sở mà cách khớp trên không ra bài
EX={'huu','nghi','quoc','gia','trung','uong','ho','chi','minh','hcm','tphcm','viet','nam','so','1','khu','chuyen','khoa','le','truong','tw','co','ha','noi'}
IDX=[]
def chi_muc():
    for k,u,sl in P:
        m=list(re.finditer('benh vien|trung tam y te|ttyt| bv ',sl))
        if not m or re.search('goi kham|lich nghi|bac si gioi|tuyen dung|chi phi|vinmec|tam anh|review tien si|thong tin bac si',sl): continue
        IDX.append((k,u,core(sl[m[-1].start():]).split(),ck(sl),'trung tam y te' in sl or 'ttyt' in sl))
def d2(r):
    if not IDX: chi_muc()
    o={}
    for n in names(r):
        c=core(n).split(); k0=ck(fold(n)); tt='trung tam y te' in fold(n)
        if len(c)<2: continue
        cs=[x for x in c if x not in('huu','nghi')] or c
        for k,u,w,kk,t2 in IDX:
            if kk!=k0 or t2!=tt: continue
            h=w[:len(c)+4]; ex=[x for x in h[:max([h.index(x) for x in cs if x in h],default=0)+1] if x not in cs]
            if all(x in h for x in cs) and all(x in EX for x in ex): o[u]=2.5+(1 if k in('youmed','longchau','ttthuoc') else .4)
    return sorted(o.items(),key=lambda x:-x[1])[:4]
# Toplist: bài "bệnh viện tốt nhất tỉnh …", tên cơ sở nằm trong tên tệp ảnh; các bài nối nhau nên đi theo link
TL=[]
def toplist(phut=6):
    H='https://toplist.vn'; seen=set(); Q=['/top-list/benh-vien-kham-va-dieu-tri-chat-luong-nhat-tai-tinh-son-la-51152.htm']; t0=time.time(); M={}
    ok=re.compile(r'^/top-list/(?!.*(nha-khoa|tham-my|thu-y|tay|thai-san|sinh-con|nam-khoa))[a-z0-9-]*benh-vien[a-z0-9-]*\.htm$')
    xa=re.compile('tot nhat|kinh nghiem|kham |bac si|chi phi|lich |giay to|vi sao|quoc te|tu nhan|dich vu|khoa .* benh vien|goi ')
    with cf.ThreadPoolExecutor(5) as ex:
        while Q and time.time()-t0<phut*60:
            B,Q=Q[:15],Q[15:]; seen|=set(B)
            for u,(_,s,t,_f) in zip(B,ex.map(lambda x:g(H+x),B)):
                ti=(re.findall(r'<title[^>]*>(.*?)</title>',t,re.S) or [''])[0].strip()
                for f,sl in re.findall(r'(/images/800px/([a-z0-9-]+)-\d+\.(?:jpg|png|jpeg|webp))',t): M.setdefault(H+f,(sl.replace('-',' '),H+u,ti))
                for v in set(re.findall(r'href="(?:https://toplist\.vn)?(/top-list/[^"]+)"',t)):
                    if ok.match(v) and v not in seen and v not in Q: Q.append(v)
    for u,(sl,pg,ti) in M.items():
        if re.match(r'(benh vien|trung tam y te|bv|ttyt|vien) ',sl) and not xa.search(sl): TL.append((u,pg,ti,sl,core(sl).split(),ck(sl),sl.startswith(('trung tam y te','ttyt')),' '+fold(ti)+' '+fold(pg.split('/')[-1])+' '))
    print('toplist',len(seen),'trang',len(TL),'ảnh có tên')
def anh_ten(r):
    pv=set((fold(r['p'])+' '+fold(r['o'] or '')).split()); o={}; EY=EX-{'co','le'}|pv
    for n in names(r):
        c=set(core(n).split()); k0=ck(fold(n)); tt='trung tam y te' in fold(n)
        for u,pg,ti,sl,w,kk,t2,T in TL:
            w=set(w)
            if not c or not w or kk!=k0 or t2!=tt or not(w==c or (c<=w and w-c<=EY) or (w<=c and len(w)>1 and c-w<=EY)): continue
            if any(x and (' '+fold(x)+' ' in T or fold(x) in sl) for x in (r['p'],r['o'])): o[u]=dict(u=u,t=u,ti=sl+' · '+ti[:90],pg=pg,s=7 if w==c else 6)
    return sorted(o.values(),key=lambda x:-x['s'])[:4]
SKIP=re.compile(r'logo|icon|avatar|banner|zalo|phone|app-?store|google-?play|favicon|sprite|docosan-dat-lich|/doctor/.*bs|default|placeholder|qr|author|BG_[0-9a-f]|Bg_Header|\.svg|\.gif|pixel|facebook|loading',re.I)
def trang(u,r):
    s,t=g(u)[1:3]
    if not t: return []
    ti=html.unescape((re.findall(r'<title[^>]*>(.*?)</title>',t,re.S) or [''])[0]).strip()[:150]; o=[]
    og=re.findall(r'<meta[^>]+(?:property|name)="og:image"[^>]+content="([^"]+)"|<meta[^>]+content="([^"]+)"[^>]+(?:property|name)="og:image"',t)
    for a,b in og[:1]: o.append((a or b,ti,2))
    cs=[nf(re.sub(r'(?i)bệnh viện|trung tâm y tế|đa khoa|khu vực|huyện|thành phố|tỉnh','',n)).strip() for n in names(r)]
    for m in re.finditer(r'<img\b[^>]*>',t):
        q=m[0]; src=re.search(r'(?:data-lazy-src|data-original|data-src|src)="(https?:[^"]+)"',q); al=re.search(r'\b(?:alt|title)="([^"]*)"',q); al=html.unescape(al[1]) if al else ''
        if not src: continue
        ss=re.search(r'srcset="([^"]+)"',q); w=re.search(r'\bwidth="(\d+)"',q)
        if w and int(w[1])<240: continue
        near=nf(al); hit=any(c and c in near for c in cs) or bool(re.search('cổng|tòa nhà|toà nhà|khuôn viên|toàn cảnh|cơ sở',near)); o.append((src[1],(al or '')[:110]+' · '+ti,3 if hit else 1))
    seen=set(); z=[]
    for a,b,c in sorted(o,key=lambda x:-x[2]):
        a=html.unescape(a); 
        if a in seen or SKIP.search(a): continue
        seen.add(a); z.append(dict(u=re.sub(r'-\d{3}x\d{3}(?=\.\w+$)','',a),t=a,ti=b,pg=u,s=c))
    return z[:5]
XD=re.compile('nâng cấp|xây|khánh thành|cơ sở|đầu tư|khởi công|công trình|đi vào hoạt động|xuống cấp|sáp nhập|đổi tên|thành lập|hoạt động|quá tải|dự án|tòa nhà'); XB=re.compile('cứu|phẫu thuật|bệnh nhân|tử vong|ngộ độc|bác sĩ|sản phụ|ca mổ|điều dưỡng|bé |nam |nữ |trao tặng|hiến máu|khởi tố|bắt')
def bao(r):
    if core(r['n']) in CK or len(core(r['n']))<2: return []
    q=r['n'].replace('Tp HCM','TP.HCM'); t=g('https://baomoi.com/tim-kiem/'+urllib.parse.quote(nf(q).replace('/',' '))+'.epi')[2]; m=re.search(r'__NEXT_DATA__[^>]*>(.*?)</script>',t,re.S)
    if not m: return []
    out=[]
    def w(x):
        if isinstance(x,dict):
            if x.get('title') and x.get('thumb'): out.append(x)
            for v in x.values(): w(v)
        elif isinstance(x,list):
            for v in x: w(v)
    try: w(json.loads(m[1]))
    except Exception: return []
    cs=[re.sub(r'\s+',' ',re.sub(r'(?i)bệnh viện|trung tâm y tế|đa khoa|khu vực|huyện|thành phố|thị xã|tỉnh|\btp\b\.?','',nf(n))).strip() for n in names(r)]; o={}
    for x in out:
        ti=nf(x['title']); 
        if not any(c and re.search(r'(bệnh viện|trung tâm y tế|ttyt|bvđk|\bbv\b)[^,.:;]{0,34}\b'+re.escape(c)+r'\b',ti) for c in cs): continue
        o[x['thumb']]=dict(u=re.sub(r'/w\d+_r\w+/','/w1000/',x['thumb']),t=re.sub(r'/w\d+_r\w+/','/w700_r1/',x['thumb']),ti=x['title'][:150],pg='https://baomoi.com'+str(x.get('url') or ''),s=2+(1.2 if XD.search(ti) else 0)-(1.6 if XB.search(ti) else 0))
    return sorted(o.values(),key=lambda x:-x['s'])[:5]
def lien(r,t):
    t=' '+fold(t)+' '; return any(len(core(n))>1 and ' '+core(n)+' ' in re.sub(' +',' ',t) for n in names(r))
lock=threading.Lock()
def mot(r):
    c=[]
    try:
        D=dict(dirs(r)); [D.setdefault(u,s) for u,s in d2(r)]
        for u,s in sorted(D.items(),key=lambda x:-x[1])[:5]:
            for x in trang(u,r): x['s']=round(x['s']+s,1); c.append(x)
    except Exception as e: pass
    try: b=bao(r)
    except Exception: b=[]
    for x in b: x['s']=round(x['s']+2,1)
    c+=b+anh_ten(r); seen=set(); c=[x for x in sorted(c,key=lambda x:-x['s']) if x['u'] not in seen and not seen.add(x['u'])]
    return r['id'],dict(n=r['n'],al=r.get('alias') or '',p=r['p'],o=r['o'],t=r['t'],lv=r['lv'],c=c[:10])
if __name__=='__main__':
    A=sys.argv[1:]; a=int(A[0]) if A else 0; b=int(A[1]) if len(A)>1 else 99999; mins=float(A[2]) if len(A)>2 else 40; out='research/bvanh/ungvien.json'
    rk=lambda r:(0 if r['t']=='bv' else 5)+(0 if r['sp'] in('mat','rhm') else 1 if r['lv']=='Trung ương' else 2 if r['lv']=='Tỉnh' else 3)
    L.sort(key=lambda r:(rk(r),r['id']))
    try: R=json.load(open(out))
    except Exception: R={}
    toplist(); T=[r for r in L[a:b] if r['id'] not in R]; t0=time.time(); k=0
    with cf.ThreadPoolExecutor(6) as ex:
        for i,v in ex.map(lambda r: mot(r) if time.time()-t0<mins*60 else (r['id'],None),T):
            if v is None: continue
            R[i]=v; k+=1
            if k%60==0: json.dump(R,open(out,'w'),ensure_ascii=False); print(k,'/',len(T),'có ứng viên',sum(bool(x['c']) for x in R.values()),round(time.time()-t0),'s',flush=True)
    # ảnh xuất hiện ở từ 4 cơ sở trở lên là ảnh quảng cáo / giao diện của trang
    import collections; cnt=collections.Counter(x['u'].split('/')[-1] for v in R.values() for x in v['c'])
    for v in R.values(): v['c']=[x for x in v['c'] if cnt[x['u'].split('/')[-1]]<4]
    json.dump(R,open(out,'w'),ensure_ascii=False); print('XONG',k,'/',len(T),'có ứng viên',sum(bool(x['c']) for x in R.values()),round(time.time()-t0),'s')
