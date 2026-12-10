import json,re,os
H={x['title']:x['url'] for x in json.load(open('research/dental/docs/drive_hits.json'))}
def u(t):
    if t in H: return H[t]
    raise SystemExit('thiếu '+t)
R=[l for l in json.load(open('research/dental/out/lines_endo.json')) if l['brand']=='MANI']
WIKI='https://manimedicalhanoi.github.io/mmh-library/mui-khoan-kim-cuong/'
CAT=('Brochure / catalogue','Catalogue MANI (tiếng Việt)',u('Catalogue General Mani - Tiếng Việt.pdf'))
rules=[
 (r'ipr', [('IFU','IFU IPR-01EF',u('IPR IFU (1).pdf')),CAT]),
 (r'carbide|1559', [('IFU','Carbide Burs – IFU',u('MMH_CarbideBurs_IFU.pdf')),('Brochure / catalogue','Carbide Burs – Brochure',u('MMH_CarbideBurs_Brochure.pdf'))]),
 (r'surgical|phẫu thuật', [('IFU','Surgical Burs – IFU',u('MMH_SurgicalBurs_IFU.pdf')),('Brochure / catalogue','Surgical Burs – Brochure',u('MMH_SurgicalBurs_Brochure.pdf'))]),
 (r'stainless|nạo ngà', [('IFU','MI Stainless Burs – IFU',u('MMH_MIStainlessBurs_IFU.pdf')),CAT]),
 (r'kim cương|dia|mũi khoan sr|mũi mài|mũi khoan mani|martin|endo z|cr inlay|cerec|veneer|mp\b', [('IFU','DIA-BURS – IFU',u('Mũi khoan răng Mani _ Dia Burs _ IFU.pdf')),CAT,('Tài liệu kỹ thuật','MMH Wiki – Mũi khoan kim cương DIA-BURS',WIKI)]),
 (r'gai|barbed', [('Brochure / catalogue','Barbed Broaches – Brochure',u('MMH_BarbedBroaches_Brochure.pdf')),('Brochure / catalogue','Barbed / Square Broaches – Catalog (bản dịch MMH)',u('20261022_Barbed-Broaches-Square-Broaches-Catalog_dịch_MMH.pdf'))]),
 (r'rt files|nong dẻo', [('IFU','RT Files – IFU',u('MMH_RTFile_IFU.pdf')),('Brochure / catalogue','RT Files – Brochure',u('MMH_RTFile_Brochure.pdf'))]),
 (r'd-finder', [('IFU','D-Finders – IFU',u('MMH_Dfinder_IFU.pdf')),('Brochure / catalogue','D-Finders – Brochure',u('MMH_DFinder_Brochure.pdf'))]),
 (r'glider finder|glide', [('IFU','Glide Finders – IFU',u('MMH_GlideFinder_IFU.pdf')),('Brochure / catalogue','Glide Finders – Brochure',u('MMH_GlideFinders_Brochure.pdf'))]),
 (r'jizai', [('Brochure / catalogue','Catalog JIZAI 2025 (VN)',u('202504_VN_Catalog JIZAI 2025.pdf')),('Brochure / catalogue','JIZAI catalog (EN)',u('jizai catalog eng ver.pdf')),('Tài liệu kỹ thuật','JIZAI – khả năng định hình ống tủy',u('Khả năng định hình ống tủy Jizai _ Trunatomy.pdf'))]),
 (r'h file|h-file', [('IFU','H-Files – IFU',u('MMH_Hfile_IFU.pdf')),('Brochure / catalogue','H-Files – Catalog (bản dịch MMH)',u('20261022_H-Files-Catalog_dịch_MMH.pdf'))]),
 (r'k file|k-file', [('IFU','K-Files – IFU',u('MMH_KFiles_IFU.pdf')),('Brochure / catalogue','K-Files – Catalog (bản dịch MMH)',u('20261022_K-Files-Catalog_dịch_MMH.pdf'))]),
 (r'reamer|gates|peeso|siêu âm|ultrasonic|u files', [CAT]),
]
os.makedirs('research/dental/docs_endo',exist_ok=True)
P='research/dental/docs_endo/manual.json'; M=json.load(open(P)) if os.path.exists(P) else {}
miss=[]
for l in R:
    nm=l['name'].lower()
    if re.search(r'^trâm tay reamer|reamer mani - thép', nm): docs=[('IFU','Reamers – IFU',u('MMH_Reamer_IFU.pdf')),('Brochure / catalogue','Reamers – Catalog (bản dịch MMH)',u('20261022_Reamers_Catalog_dịch_MMH.pdf'))]
    else:
        docs=next((d for p,d in rules if re.search(p,nm)),None)
    if not docs: miss.append(l['name']); continue
    M[f"MANI|{l['model']}"]=[{'k':k,'t':t,'u':x,'src':'MMH Wiki' if x.startswith('https://manimed') else 'Drive MMH'} for k,t,x in docs]
json.dump(M,open(P,'w'),ensure_ascii=False,indent=0); print(len(M),'chưa gán:',miss)
