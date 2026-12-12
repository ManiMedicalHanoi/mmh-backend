import json,re,collections,unicodedata
R=json.load(open('won.json'))
def fold(s):
    s=unicodedata.normalize('NFD',str(s or '')); s=''.join(c for c in s if unicodedata.category(c)!='Mn').replace('đ','d').replace('Đ','D').lower()
    return re.sub(r'\s+',' ',re.sub(r'[^a-z0-9&/\-°+ ]+',' ',s)).strip()
AL=[('MANI',r'\bmani\b|\bms[tl]\d|\bmcu\d'),('Surgistar',r'surgistar'),('Kai',r'\bkai\b'),('Oasis Medical',r'oasis'),('Iscon Surgicals',r'iscon'),('Aurolab',r'aurolab|auroslim|aurosleek'),
('Rumex',r'rumex'),('Feather',r'feather'),('Ophtechnics',r'ophte?chnics|ophthalmic technology|eyeline'),('Heil Pharma',r'\bheil\b'),('Shah Eye Care',r'shah eye'),('Madhu Instruments',r'madhu|mipl'),
('Devine Meditech',r'devine'),('Trillium Medivision',r'tril+i[lu]+m'),('Microtrack Surgicals',r'microtrack'),('2nd Sight Medical',r'2nd sight'),('Surgi Edge',r'surgi ?edge'),('Alcon',r'alcon'),
('Yilmaz Medikal',r'yilmaz'),('IKIT',r'\bikit\b'),('Beijing Bohaikangyuan',r'bohaikangyuan'),('Oertli',r'oertli'),('Vedkang',r'vedkang'),('Sharpoint (Surgical Specialties / Corza)',r'surgical specialties|sharpoint|corza'),
('Surgicon',r'surgicon|surgi lab'),('Sidapharm',r'sidapharm'),('GeeEdge',r'geeedge'),('TECFEN',r'tecfen'),('Wuhan BMS',r'wuhan bms'),('AKTIVE',r'aktive'),('Yueh Sheng',r'yueh sheng'),('Aero Medikal',r'aero medikal'),
('Huaian Helen',r'huaian helen'),('Amar Instruments',r'amar instr'),('Beaver-Visitec (BVI)',r'beaver|visitec|\bbvi\b'),('Diamatrix',r'diamatrix'),('Mecun',r'mecun'),
('CPT',r'\bcpt\b|chi phau thuat viet nam|\b(tm|m|s|gtr|n|p|pp)\d\d[a-z]{1,4}\d\d'),('SMI',r'\bsmi\b|daclon|surgicryl|polytresse|\bami ag'),('Ethicon (J&J)',r'ethicon|johnson|ethilon|vicryl|prolene|mersilene'),
('Orion Sutures',r'orion s?t?utu?res?|orlon'),('B. Braun (Aesculap)',r'b[ ./]*braun|aesculap|dafilon|safil|premilene'),('Huaian Angel',r'huaian angel'),('Shandong Haidike',r'haidike'),('SM Eng',r'\bsm eng'),
('Huaiyin Medical',r'huaiyin'),('Kollsut',r'kollsut'),('Bear Medic',r'bear medic'),('Meril',r'meril'),('Peters Surgical',r'peters'),('Dynek',r'dynek'),('Medico (Huaian)',r'medico \(?huaian'),('Dogsan',r'dogsan'),
('Unisur',r'unisur'),('LinxObere',r'linxobere'),('Unilene',r'unilene'),('Hilbro',r'hilbro'),('USM Healthcare',r'\busm\b'),('Skinmedience',r'skinmedience'),('Kono Seisakusho (Crownjun)',r'kono|crownjun'),
('Teknimed',r'teknimed'),('LuxSutures',r'luxsutures'),('Demetech',r'demetech'),('Futura Surgicare',r'futura'),('Mebiphar',r'duoc pham va sinh hoc y te|mebiphar'),('Healthium (Sutures India)',r'sutures \(?india\)? private|healthium'),
('Lotus Surgicals',r'lotus'),('GMD Group',r'\bgmd\b'),('Prime Tech Surgico',r'prime tech'),('Speedway Surgical',r'speedway'),('Nopa',r'\bnopa\b'),('PMS Precision Medical',r'\bpms\b'),('Aurora',r'^aurora'),
('Moria',r'moria'),('Covidien',r'covidien'),('Arthrex',r'arthrex'),('Armephaco',r'armephaco'),('Simaeco',r'simaeco')]
AL=[(n,re.compile(p)) for n,p in AL]
def brand(r):
    for f in ('maker','label','origin','code','model','name'):
        t=fold(r.get(f))
        if not t: continue
        for n,p in AL:
            if n in('CPT',) and f in('name',): 
                if re.search(r'\bcpt\b',t): return n
                continue
            if p.search(t): return n
    return ''
CODE=re.compile(r'(?:ky ma hieu|ma hieu|ma ky hieu|code|model|ma hang)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9 ./°\-;,]{2,80})',re.I)
def codes(r):
    out=[]
    for f in('code','model'):
        v=(r.get(f) or '').strip()
        if v and len(v)<90 and not re.search(r'theo|chi tiet|khong|tuong duong',fold(v)): out.append(v)
    if not out:
        m=re.search(r'(?:K[ýy] m[ãa] hi[ệe]u|M[ãa] hi[ệe]u|M[ãa] k[ỹy] hi[ệe]u|Code|Model|M[ãa] h[àa]ng)\s*[:\-]?\s*([^\n]{3,80}?)(?:\s+H[ãa]ng|\s+Xu[ấa]t|\s+N[ưu][ớo]c|\s+-\s|$)',r.get('origin') or '')
        if m: out.append(m.group(1).strip(' ;,'))
    res=[]
    for v in out:
        for p in re.split(r'[;,/]| và |\n',v):
            p=p.strip(' .:')
            if 2<len(p)<40 and re.search(r'\d',p) and len(p.split())<=3: res.append(p.upper())
    return sorted(set(res))
B=collections.defaultdict(lambda:{'n':0,'qty':0,'years':set(),'codes':collections.Counter(),'origin':collections.Counter(),'reg':collections.Counter(),'winners':collections.Counter(),'names':collections.Counter(),'makers':collections.Counter(),'rows':[]})
unk=[]
for i,r in enumerate(R):
    b=brand(r) or (r['brand'] if r['brand'] and not r['brand'].startswith('(') and r['bs']=='suy từ nhà thầu' else '')
    r['b2']=b or '?'; r['codes']=codes(r)
    if not b: unk.append(r)
    o=B[(r['g'],r['b2'])]; o['n']+=1; o['qty']+=r['qty']; o['years'].add(r['d'][:4]); o['rows'].append(i)
    for c in r['codes']: o['codes'][c]+=1
    o['origin'][re.sub(r'\s+',' ',r['origin'])[:40]]+=1
    if r['reg']: o['reg'][r['reg'][:40]]+=1
    o['winners'][r['winner'][:70]]+=1; o['names'][r['name'][:70]]+=1; o['makers'][r['maker'][:60]]+=1
json.dump(R,open('won2.json','w'),ensure_ascii=False)
out={}
for (g,b),o in sorted(B.items(),key=lambda x:(x[0][0],-x[1]['n'])):
    out[g+'|'+b]={'g':g,'brand':b,'n':o['n'],'qty':round(o['qty']),'years':sorted(o['years']),'codes':o['codes'].most_common(60),'origin':o['origin'].most_common(6),'reg':o['reg'].most_common(8),'winners':o['winners'].most_common(12),'names':o['names'].most_common(15),'makers':o['makers'].most_common(5)}
    print(g,'|',b,'|',o['n'],'dòng |',round(o['qty']),'|',','.join(sorted(o['years'])),'| mã:',len(o['codes']),'|',[k for k,_ in o['origin'].most_common(2)])
json.dump(out,open('brands.json','w'),ensure_ascii=False,indent=1)
print('chưa rõ',len(unk)); 
for r in unk[:40]: print('  ',r['g'],r['d'],'|',r['name'][:50],'|',r['maker'][:30],'|',r['origin'][:40],'|',r['code'][:25],'|',r['winner'][:40])
