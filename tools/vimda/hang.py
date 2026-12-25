"""Chuẩn hoá tên hãng (chủ sở hữu trên hồ sơ) + nước. Hãng đã có trong Google Sheet ⇒ dùng đúng cách viết đang có (hàm khop)."""
import re
from phan_nhom import nz, hang2
BO=r'\b(co|ltd|limited|inc|incorporated|gmbh|ag|sas|sa|s a|s r l|srl|spa|s p a|llc|corp|corporation|company|kg|bv|b v|ab|oy|pvt|private|pty|plc|lp|jsc|cong ty|tnhh|co phan|mtv|mot thanh vien|tic|san|ve|sti|a s|as|aps|kk|k k|holding|holdings|international|mfg|group|sp|z o o|zo o|zoo|usa|us|deutschland|schweiz|cedex|the|and|und|of)\b'
def key(s):
    t=re.sub(r'[^a-z0-9]+',' ',nz(s)); t=re.sub(BO,' ',t); return re.sub(r'\s+',' ',t).strip()
def cat(s): return re.sub(r'\s+',' ',re.split(r'\s*[ĐDđd]ịa chỉ',str(s))[0]).strip(' .;:,')
RUT=[(r'^bausch (&|and)? ?lomb|bausch lomb|bausch health','Bausch & Lomb'),(r'^johnson.*(vision|surgical)|^abbott medical optics|^amo ','Johnson & Johnson Vision'),(r'^alcon','Alcon'),(r'^carl zeiss','Carl Zeiss'),(r'^humanoptics','HumanOptics'),(r'^oertli','Oertli'),(r'^oculus','Oculus'),(r'^keeler','Keeler'),(r'^topcon','Topcon'),(r'^nidek','Nidek'),(r'^takagi','Takagi'),(r'^inami','Inami'),(r'^tomey','Tomey'),(r'^canon','Canon'),(r'^kowa','Kowa'),(r'^luneau','Luneau (Visionix)'),(r'^horiba','Horiba'),(r'^ivoclar','Ivoclar'),(r'^nobel biocare','Nobel Biocare'),(r'^gc\b','GC'),(r'^dentsply|^maillefer','Dentsply Sirona'),(r'^sirona','Dentsply Sirona'),(r'^guilin woodpecker','Woodpecker'),(r'^kavo','KaVo'),(r'^coltene','Coltene'),(r'^3m','3M'),(r'^kerr','Kerr'),(r'^zepf','Zepf'),(r'^nopa','NOPA'),(r'^geuder','Geuder'),(r'^dorc|dutch ophthalmic','DORC'),(r'^medicel','Medicel'),(r'^mani\b','MANI'),(r'^osstem','Osstem'),(r'^straumann','Straumann'),(r'^allergan','Allergan'),(r'^aurolab','Aurolab'),(r'^physiol','PhysIOL'),(r'^hoya','Hoya'),(r'^rayner','Rayner'),(r'^lenstec','Lenstec'),(r'^leica','Leica'),(r'^volk','Volk'),(r'^ultradent','Ultradent'),(r'^nichia|^ormco','Ormco'),(r'^dio\b','DIO'),(r'^megagen','MegaGen'),(r'^dentium','Dentium')]
def rut(s):
    k=key(s)
    for r,n in RUT:
        if re.search(r,k) or re.search(r,nz(s)): return n
    t=cat(s); t=re.sub(r'(?i)^công ty( tnhh| cổ phần| cp)?( mtv| một thành viên)?\s*','',t)
    t=re.sub(r"(?i)[\s,\.]*\b(co\s*\.?\s*,?\s*ltd|company limited|co\.|ltd|limited|inc|incorporated|gmbh(\s*&\s*co\.?\s*kg)?|a\.?g|s\.?a\.?s|s\.?r\.?l|s\.?p\.?a|llc|corp|corporation|pvt|private|pty|b\.v|ab|oy|sp\. z o\.? ?o|a\.ş|san\. ve tic.*|manufacturing|mfg)\b\.?",'',t).strip(' .,;&-')
    return t.title() if t.isupper() and len(t)>4 else t
NC=[('Mỹ',r'united states|u\.?s\.?a\b|\bus\b|hoa ky|california|florida|new york|\bny \d|\bfl \d|\bca \d|\bma \d|\boh \d|\bil \d|\btx \d|\bwa \d|\bnj \d|\bmn \d|\bpa \d|\bct \d|\bmo \d|\bco \d{5}|\bin \d{5}|utah|washington|illinois|connecticut|minnesota|ohio|texas|massachusetts|rochester|michigan|wisconsin|nevada'),('Đức',r'germany|\bduc\b|deutschland|\bd-\d{5}|berlin|munchen|tuttlingen|hamburg|erlangen|dachau|heidelberg|jena|biberach|muhlheim|stuttgart|pforzheim|bremen|nurnberg|konstanz|langen|freiburg'),('Trung Quốc',r'china|trung quoc|shandong|guangdong|jiangsu|guilin|ningbo|shanghai|zhejiang|shenzhen|beijing|suzhou|chongqing|hunan|hubei|henan|hebei|tianjin|foshan|guangzhou|sichuan|anhui'),('Nhật Bản',r'japan|nhat ban|tokyo|osaka|nagoya|nagano|kyoto|yokohama|saitama|aichi|chiba'),('Hàn Quốc',r'korea|han quoc|seoul|chungcheong|gyeonggi|busan|daejeon|incheon|daegu|gwangju|seongnam|suwon|anyang'),('Ấn Độ',r'\bindia\b|\ban do\b|maharashtra|mumbai|gujarat|new delhi|chennai|madurai|tamil nadu|haryana|kolkata|bangalore|bengaluru|ambala|solan'),('Pháp',r'france|\bphap\b|cedex|saint egreve|lyon|\bparis\b'),('Ý',r'\bitaly|italia|\bmilano|\bfirenze|bologna|padova|\b(rn|bo|mi|pd|vi|vr|ge|fi)\)'),('Thụy Sĩ',r'switzerland|thuy si|swiss|heerbrugg|altstatten|berneck|widnau|zurich|\bch-\d'),('Liechtenstein',r'liechtenstein|schaan'),('Thụy Điển',r'sweden|thuy dien'),('Anh',r'united kingdom|\buk\b|england|vuong quoc anh'),('Úc',r'australia'),('Israel','israel'),('Ba Lan','poland|ba lan'),('Tây Ban Nha','spain|tay ban nha'),('Phần Lan','finland'),('Việt Nam',r'viet ?nam|da nang|ha noi|ho chi minh|hung yen|binh duong|hai duong'),('Đài Loan',r'taiwan|dai loan'),('Singapore','singapore'),('Đan Mạch','denmark'),('Thổ Nhĩ Kỳ',r'turk|tho nhi ky|istanbul|ankara|izmir'),('Hà Lan',r'netherlands|ha lan|holland'),('Bỉ',r'belgium|\bbi\b'),('Áo',r'austria'),('Pakistan','pakistan|sialkot'),('Canada','canada|british columbia|ontario|quebec'),('Brazil','brazil|brasil'),('Hy Lạp','greece'),('Cộng hòa Séc','czech'),('Hungary','hungary'),('Malaysia','malaysia'),('Thái Lan','thailand'),('Nga',r'russia'),('Mexico','mexico'),('Ireland','ireland'),('Bồ Đào Nha','portugal'),('Croatia','croatia'),('Estonia','estonia'),('Slovenia','slovenia'),('Slovakia','slovakia'),('Lithuania','lithuania'),('Hồng Kông','hong kong'),('Argentina','argentina'),('Na Uy','norway'),('Bulgaria','bulgaria'),('Romania','romania'),('Ukraine','ukraine'),('New Zealand','new zealand')]
def nuoc(*s):
    for x in s:
        t=nz(x)[-60:]; b=[(m.end(),n) for n,r in NC for m in re.finditer(r,t)]
        if b: return max(b)[1]
    for x in s:
        t=nz(x); b=[(m.end(),n) for n,r in NC for m in re.finditer(r,t)]
        if b: return max(b)[1]
    return None
TP=[('Hàn Quốc','gangwon|gyeongsang|jeolla'),('Ý','genova|\\broma\\b|forli|maniago|reggio emilia|torino|napoli|vicenza|verona|savona|modena|rimini|bergamo|bassano'),('Mỹ','savannah|indiana|bellevue|woodinville|foothill ranch|lansdale|thorndale|pennsylvania|georgia|colorado|arizona|tennessee|wilmington|\\bga \\d{5}|\\baz \\d{5}|\\bnc \\d{5}|\\bva \\d{5}|, (ca|wa|ma|ny|nj|tx|fl|il|oh|mn|mi|wi|ut|nv),? \\d{5}'),('Úc','bayswater|thornbury|sydney|\\bnsw\\b|victoria,? 3|\\bvic \\d'),('Thụy Sĩ','basel|altenrhein|geneve|biel|bern\\b'),('Thổ Nhĩ Kỳ','tekirdag|konya|samsun|bursa'),('Thụy Điển','goteborg|gothenburg|stockholm|malmo'),('Áo','koblach|maeder|burmoos|wien|salzburg'),('Ba Lan','stalowa|warszawa|krakow|lodz'),('Pháp',"pont-de-l.arche|merignac|ploermel|besancon|montpellier|clermont|marseille|toulouse"),('Brazil','rio de janeiro|sao paulo|curitiba|ribeirao'),('Hồng Kông','north point|hongkong|kowloon'),('Anh','berkshire|hertford|scotland|wales|sussex|kent\\b|essex|london'),('Tây Ban Nha','madrid|barcelona|valencia|alava|vitoria'),('Đức','wetzlar|nurmberg|nuernberg|barleben|fulda|senden|remchingen|kahla|spenge|bargteheide|\\bulm\\b|eggenstein|koln|dusseldorf|essen|hannover|bonn|leipzig|dresden|muenchen|emmendingen|goettingen|gottingen|herzogenrath'),('Indonesia','sukoharjo|indonesia|jakarta'),('Đài Loan','taipei|taoyuan|taichung|tainan'),('Slovenia','ljubljana'),('Đan Mạch','gorlose|kobenhavn|copenhagen'),('Nhật Bản','fukushima|hyogo|shiga|gifu|tochigi|niigata'),('Hy Lạp','axioupoli|athens'),('Israel','caesarea|tel aviv|haifa|yokneam')]
_n0=nuoc
def nuoc(*s):
    r=_n0(*s)
    if r: return r
    for x in s:
        t=nz(x)
        for n,p in TP:
            if re.search(p,t): return n
    return None


def khop(o, co):
    """o = chi_tiet(); co = {khoá: [tên hãng, nước]} các hãng đang có trong Sheet ⇒ (hãng, nước)"""
    t = hang2(rut(o['csh'])); n = nuoc(o['dccsh'], o['csh'], o['dcsx']); c = co.get(key(t) or nz(t))
    return (c[0], n or c[1]) if c else (t, n)


def bang(ds):
    """[[tên hãng, nước, số hồ sơ]] ⇒ bảng tra cho khop (cách viết nhiều hồ sơ nhất thắng)"""
    B = {}
    for t, n, k in sorted(ds, key=lambda x: -x[2]): B.setdefault(key(t) or nz(t), [t, n])
    return B
