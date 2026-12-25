#!/usr/bin/env python3
"""BÁO CÁO HOẠT ĐỘNG NGÀY — 23/12/2026 (người dùng yêu cầu): sáng hôm sau, mỗi nhóm Sales VN 1 email tóm tắt hoạt động trên CRM của ngày làm việc trước.
Workflow "Đi địa bàn — báo cáo hoạt động ngày" (visit-daily.yml): 07:23 giờ VN thứ Hai → thứ Bảy + Training Hub vbkTick_ đánh thức khi lịch GitHub trễ.
  1. Hôm nay không phải ngày làm việc (lịch MMH Việt Nam = RPL_CAL của MMH_ReportLog.gs) ⇒ không gửi.
     Ngày báo cáo = ngày làm việc liền trước → hôm qua (thứ Hai báo cáo thứ Bảy đi làm / thứ Sáu, kèm hoạt động ngày nghỉ nếu có).
  2. tools/visit/export.mjs (CHỈ ĐỌC) + Công việc khác (vbData at=1) + ngày làm việc chưa có task (dayGaps) ⇒ dữ kiện từng PIC (facts.py, rút gọn theo ngày).
  3. Claude viết 1 bản / nhóm (1 lần gọi: tóm tắt nhóm + từng PIC + việc quản lý nên làm hôm nay) ⇒ email từ mmh.notify:
     Ngoại khoa & Nhãn khoa To Giang · Nha khoa To Tuyen (config.json ▸ daily). Không có khoá Claude / lỗi ⇒ vẫn gửi bảng số liệu dựng sẵn.
  4. Ghi nhật ký vbSave Loại kỳ "ngày" (không hiện ở trang KPI mặc định — vbList kind=ngày mới trả).
Chế độ (VB_MODE): auto = theo config.json daily.live · preview (chỉ gửi previewTo, tiêu đề [Xem trước]) · live · dry (không gửi, không ghi).
Ngày đã gửi (live) / đã gửi xem trước (preview) ⇒ bỏ qua; VB_FORCE=1 gửi lại. VB_DAY=yyyy-mm-dd = coi như "hôm nay" là ngày đó.
Kho CÔNG KHAI ⇒ nhật ký chỉ in số đếm theo nhóm, không in tên khách / email / nội dung.
"""
import json, os, re, subprocess, sys, datetime as DT

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path[:0] = [HERE, os.path.join(ROOT, 'tools', 'notify'), os.path.join(ROOT, 'tools', 'npp')]
import facts as F, ai as A, mailkit as K, notify_mail as NM          # noqa: E402
import bot as BOT                                                     # noqa: E402  (post / skey / pic_block / plain)
from render import md                                                 # noqa: E402

CFG = json.load(open(os.path.join(HERE, 'config.json')))
DCFG = CFG.get('daily') or {}
MODE = (os.environ.get('VB_MODE') or 'auto').strip()
FORCE = os.environ.get('VB_FORCE') in ('1', 'true')
OUT = os.path.join(ROOT, 'out'); os.makedirs(OUT, exist_ok=True)
APP = 'https://manimedicalhanoi.github.io/MMH-CRM/'
DUE_FROM = '2026-12-15'                    # GIỐNG MMH_CrmMiss.gs CM.DUE_FROM / app V402 — việc quá hạn tính từ ngày này
DONE = re.compile(r'complet|cancel|stop|h[uủ]y|d[uừ]ng', re.I)
CANCEL = re.compile(r'cancel|h[uủ]y', re.I)
DOW = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a); LOG.append(s); print(s, flush=True)


# ── lịch làm việc MMH (một nguồn: RPL_CAL trong backends/crm-dental/MMH_ReportLog.gs) ──
def cal_load():
    src = open(os.path.join(ROOT, 'backends', 'crm-dental', 'MMH_ReportLog.gs'), encoding='utf-8').read()
    m = re.search(r'var RPL_CAL\s*=\s*(\{.*?\n\});', src, re.S)
    js = re.sub(r'/\*.*?\*/', '', m.group(1), flags=re.S).replace("'", '"')
    js = re.sub(r'([{,]\s*)([A-Za-z0-9_]+)\s*:', r'\1"\2":', js)
    return json.loads(js)['VN']


CAL = cal_load()


def is_work(d):
    y = CAL.get(str(d.year)); md_ = d.strftime('%m-%d'); w = d.weekday()
    if w == 6: return False
    if w == 5: return bool(y and md_ in y['sat'])
    return not (y and md_ in y['off'])


def dlabel(d): return f"{DOW[d.weekday()]} {d.strftime('%d/%m/%Y')}"


def dshort(iso):
    d = DT.date.fromisoformat(iso); return f"{DOW[d.weekday()]} {d.strftime('%d/%m')}"


def period(t):
    """t = hôm nay (ngày gửi). Trả (d0, d1) = ngày làm việc liền trước → hôm qua, hoặc None nếu hôm nay nghỉ."""
    if not is_work(t): return None
    d0 = t - DT.timedelta(days=1)
    for _ in range(14):
        if is_work(d0): break
        d0 -= DT.timedelta(days=1)
    return d0, t - DT.timedelta(days=1)


def iso(v):
    s = str(v or '')[:10]
    return s if re.match(r'^\d{4}-\d{2}-\d{2}$', s) else ''


def cut(s, n): s = re.sub(r'\s+', ' ', str(s or '')).strip(); return s if len(s) <= n else s[:n - 1] + '…'


# ── dữ kiện 1 ngày cho 1 PIC (rút gọn từ facts.build) ──
def day_facts(W, tk, pic, Pf, d0, d1, t, at_rows, gaps, trips, visits_all, vb=None):
    t_iso = str(t)
    # 25/12/2026: nghỉ phép (MMH_Leave.gs) — các ngày làm việc nghỉ trong kỳ báo cáo + hôm nay
    off = []
    for x in F.leave(vb, pic, d0, t_iso):
        a = DT.date.fromisoformat(x['from'])
        while str(a) <= x['to']:
            if is_work(a): off.append(str(a))
            a += DT.timedelta(days=1)
    done = []
    for it in Pf.get('list') or []:
        r = it.get('res') or {}
        done.append({'d': it['d'], 'at': it.get('at') or '', 'acc': it['acc'], 'loai': it.get('type'), 'tinh': it.get('prov'), 'kenh': it.get('chan'),
                     'viec': it['act'], 'tt': it['st'], 'sp': it.get('prod'), 'phan_hoi': it.get('fbk'), 'buoc_tiep': it.get('next'),
                     'ket_qua': {k: cut(r.get(k), 220) for k in ('met', 'act', 'sit', 'fb', 'next', 'free') if r.get(k)},
                     'ly_do_dung': it.get('stop') or '', 'anh': it.get('photo'),
                     'thau': [{k: x.get(k) for k in ('grp', 'prio', 'until', 'brand', 'seg')} for x in (it.get('mk') or [])[:2]]})
    # Công việc khác (ALL TASK) cập nhật / đến hạn trong ngày báo cáo
    mine = [x for x in at_rows if str(x.get('pic') or '').strip().lower() == pic.lower()]
    other = [{'key': cut(x.get('key'), 60), 'viec': cut(x.get('sub'), 120), 'tt': x.get('status'), 'han': iso(x.get('due')), 'xong': iso(x.get('actual')),
              'ket_qua': cut(x.get('result'), 200)} for x in mine
             if any(d0 <= iso(x.get(k)) <= d1 for k in ('start', 'due', 'actual'))]
    # việc quá hạn chưa cập nhật (cùng luật MMH_CrmMiss / nút đỏ trên app)
    od = []
    for r in visits_all:
        if r.get('pic') != pic: continue
        if re.match(r'^tbd\b', str(r.get('accName') or ''), re.I) or DONE.search(str(r.get('status') or '')): continue
        due = iso(r.get('finish')) or iso(r.get('start'))
        if due and DUE_FROM <= due < t_iso: od.append({'han': due, 'acc': r.get('accName'), 'viec': r.get('typeAction'), 'tt': r.get('status')})
    for x in mine:
        due = iso(x.get('due'))
        if due and DUE_FROM <= due < t_iso and not re.search(r'complet|cancel', str(x.get('status') or ''), re.I):
            od.append({'han': due, 'acc': '', 'viec': cut(x.get('sub'), 80), 'tt': x.get('status')})
    od.sort(key=lambda x: x['han'])
    # kế hoạch hôm nay: lượt CRM có hôm nay trong Start → Finish + Công việc khác + công tác + thuyết trình
    today = []
    for r in visits_all:
        if r.get('pic') != pic or CANCEL.search(str(r.get('status') or '')): continue
        s0 = iso(r.get('start')); s1 = iso(r.get('finish')) or s0
        if s0 and s0 <= t_iso <= s1:
            today.append({'acc': r.get('accName'), 'tinh': r.get('accProv') or r.get('province'), 'viec': r.get('typeAction'), 'tt': r.get('status'),
                          'sp': r.get('product'), 'muc_dich': cut(r.get('plan'), 200)})
    oth_today = [{'viec': cut(x.get('sub'), 120), 'key': cut(x.get('key'), 60), 'tt': x.get('status')} for x in mine
                 if t_iso in (iso(x.get('start')), iso(x.get('due'))) and not re.search(r'cancel', str(x.get('status') or ''), re.I)]
    trip_today = [{'tu': x.get('start'), 'den': x.get('planned'), 'viec': cut(x.get('subTask'), 120), 'duyet': x.get('approval')} for x in trips
                  if x.get('pic') == pic and iso(x.get('start')) <= t_iso <= (iso(x.get('planned')) or iso(x.get('start')))]
    pres_today = [x for x in ((Pf.get('plan') or {}).get('present') or []) if iso(x.get('d')) == t_iso]
    g = gaps.get(pic) or {}
    gl = g.get('gaps') if isinstance(g, dict) else None
    return {
        'so_lieu': {'luot_gap_xong': Pf.get('visitsDone', 0), 'luot_gap_lich': Pf.get('visits', 0), 'khach': Pf.get('accounts', 0),
                    'tat_ca_viec': Pf.get('tasks', 0), 'theo_loai': dict(Pf.get('byAction') or {}), 'theo_trang_thai': dict(Pf.get('byStatus') or {})},
        'da_lam': done[:30], 'chua_cap_nhat_trong_ngay': (Pf.get('notDone') or [])[:12],
        'khach_lan_dau': Pf.get('newAccounts') or [], 'gap_cach_ngan': Pf.get('shortGaps') or [], 'khong_anh': Pf.get('noPhoto', 0),
        'cong_viec_khac': other[:15], 'thuyet_trinh': Pf.get('present') or [], 'don_hang': (Pf.get('orders') or [])[:10],
        'mo_moi': Pf.get('newAccount') or [], 'tender_map': [{k: v for k, v in x.items() if k in ('lúc', 'cơ sở', 'giai đoạn', 'ghi chú', 'tỉnh')} for x in (Pf.get('tenderMap') or [])][:8],
        'qua_han': {'n': len(od), 'cu_nhat': od[:6]},
        'ngay_trong': [x for x in (gl or []) if x <= t_iso] if gl is not None else None,
        'nghi_phep': [x for x in off if x <= d1],
        'hom_nay': {'ngay': t_iso, 'nghi_phep': t_iso in off, 'lich': today[:15], 'cong_viec_khac': oth_today[:8], 'cong_tac': trip_today, 'thuyet_trinh': pres_today},
    }


# ── Claude: 1 lần gọi / nhóm ──
# 23/12/2026 (người dùng: "cần tóm tắt, không phải thống kê đếm") — mỗi PIC = đoạn tóm tắt bằng lời + Cần chú ý + Kế hoạch hôm nay; khung phẳng (khung lồng sâu bị API trả 400)
SCHEMA_DAY = {'type': 'object', 'additionalProperties': False, 'required': ['lead', 'manager', 'pics'],
              'properties': {
                  'lead': {'type': 'string'},
                  'manager': {'type': 'array', 'items': {'type': 'string'}},
                  'pics': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False,
                                                      'required': ['pic', 'headline', 'summary', 'attention', 'today'],
                                                      'properties': {'pic': {'type': 'string'}, 'headline': {'type': 'string'}, 'summary': {'type': 'string'},
                                                                     'attention': {'type': 'array', 'items': {'type': 'string'}}, 'today': {'type': 'string'}}}}}}


def sec_render(x):
    """nhận định Claude của 1 PIC ⇒ các mục email / nhật ký"""
    out = []
    if x.get('summary'): out.append({'title': 'Tóm tắt', 'blocks': [{'p': para} for para in re.split(r'\n\s*\n', x['summary']) if para.strip()]})
    if x.get('attention'): out.append({'title': 'Cần chú ý', 'blocks': [{'ul': [i for i in x['attention'] if i]}]})
    if x.get('today'): out.append({'title': 'Kế hoạch hôm nay', 'blocks': [{'p': x['today']}]})
    return out


SYSTEM_DAY = """Bạn là trợ lý theo dõi hoạt động bán hàng của MANI Medical Hanoi (MMH) — nhà phân phối dụng cụ nha khoa (MANI, MMG) và dụng cụ nhãn khoa / ngoại khoa (dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler / ghim da, kìm vi phẫu, móc mở vùng bè) tại Việt Nam, bán qua nhà phân phối (NPP) và đại lý.
Nhiệm vụ: đọc dữ kiện MMH CRM của MỘT NHÓM Sales trong NGÀY LÀM VIỆC vừa qua và viết BẢN TÓM TẮT HOẠT ĐỘNG NGÀY cho Trưởng nhóm / Trưởng phòng đọc trong 2 phút đầu giờ sáng.
Người đọc KHÔNG cần bảng đếm số (số lượt, số khách đã có ở chỗ khác). Họ cần biết: hôm qua mỗi người đã làm được gì ở từng khách, khách phản hồi ra sao, cơ hội / rào cản nào vừa xuất hiện, việc gì phải xử lý ngay, hôm nay ai đi đâu để làm gì.

DỮ KIỆN (JSON) — theo từng PIC:
- da_lam: từng việc trong ngày báo cáo (khách, loại khách, tỉnh, việc, trạng thái, sản phẩm, phản hồi, bước tiếp theo, ket_qua {met = người gặp, act = đã làm, sit = tình hình, fb = phản hồi, next = bước tiếp}, thau = thông tin thầu của bệnh viện: nhóm SP, mức ưu tiên, hiệu lực HĐ, hãng đang giữ). ĐÂY LÀ NGUỒN CHÍNH — đọc kỹ ket_qua.
- so_lieu: số đếm (chỉ dùng để biết ai có / không có hoạt động; không liệt kê lại).
- chua_cap_nhat_trong_ngay: việc trong ngày chưa Completed. gap_cach_ngan: 2 lượt liên tiếp ở 2 khách cách < 20 phút (theo giờ ảnh, có thể ghi bù). khong_anh: lượt hoàn thành không ảnh. khach_lan_dau: khách gặp lần đầu.
- cong_viec_khac (báo cáo, fanpage, tuyển sinh sự kiện, đào tạo…), thuyet_trinh, don_hang (VND), mo_moi (Mở mới / SKU mới), tender_map (Sales cập nhật Theo dõi thầu).
- qua_han: số việc CRM đã quá ngày mà chưa cập nhật (trừ điểm KBI từ 15/12/2026) + vài việc cũ nhất.
- ngay_trong: NGÀY LÀM VIỆC (lịch MMH) từ ngày báo cáo đến hôm nay mà PIC chưa có task nào (null = không đọc được). Còn ngày trống thì không gửi được báo cáo tuần.
- hom_nay: kế hoạch HÔM NAY trên CRM (lịch khách hàng có mục đích "plan", công việc khác, công tác, thuyết trình).

CÁCH VIẾT:
1. Tiếng Việt, trang trọng, văn xuôi mạch lạc, câu ngắn. Không xưng "em", "anh/chị". Gọi nhân viên bằng tên như trong CRM. Không đoán giới tính. Tên khách viết gọn (BV Việt Đức, BVĐK tỉnh Long An).
2. CHỈ dùng sự kiện có trong dữ kiện. Không bịa tên, số lượng, doanh số, ý định của khách. Dữ kiện mơ hồ thì nói đúng mức độ ("CRM chỉ ghi …"). Kết quả để trống ⇒ "chưa ghi kết quả".
3. TÓM TẮT, KHÔNG LIỆT KÊ SỐ: không viết kiểu "2 lượt gặp · 2 khách". Gộp các việc cùng mục tiêu / cùng sản phẩm / cùng tỉnh thành 1 ý; nêu điều đáng chú ý nhất trước (cơ hội thầu, khách đồng ý dùng thử, đề xuất vào thầu, phản hồi tiêu cực, đối thủ đang giữ). Việc thường lệ (báo cáo, trực fanpage) chỉ nhắc 1 cụm nếu cần.
4. Không emoji, không bảng, không dấu gạch ngang dài. In đậm **…** tối đa 2 chỗ mỗi PIC (tên khách / kết quả quan trọng nhất). Màu chữ dùng rất ít: [[ok|…]] tốt, [[warn|…]] cần chú ý, [[bad|…]] xấu.
5. Tên sản phẩm chuẩn: dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler (ghim da), kìm vi phẫu, móc mở vùng bè, trâm, mũi khoan, composite, keo dán (bond), tẩy trắng. Giữ mã sản phẩm như dữ kiện.

ĐẦU RA:
- "lead" (cả nhóm, 2–4 câu văn xuôi): bức tranh chung của ngày — nhóm tập trung vào việc gì, kết quả đáng chú ý nhất, vấn đề cần xử lý nhất. Không mở đầu bằng "Hệ thống CRM gửi…", không liệt kê số đếm.
- "pics": đúng thứ tự PIC trong dữ kiện, mỗi PIC:
  · "headline": ≤ 15 chữ, ý chính nhất của ngày (kết quả hoặc vấn đề, không phải số lượt).
  · "summary": 1–2 đoạn văn (3–6 câu; 2 đoạn cách nhau 1 dòng trống) kể lại ngày làm việc: đi đâu, gặp ai, làm gì, khách phản hồi thế nào, bước tiếp theo đã hẹn. Có thông tin thầu (thau) liên quan thì lồng vào 1 cụm ("bệnh viện ưu tiên cao, hãng X đang giữ HĐ đến …"). Có đơn hàng / Mở mới / thuyết trình / cập nhật Tender Map thì nêu trong đoạn.
    PIC không có hoạt động nào trong ngày báo cáo ⇒ 1 câu "CRM không có task nào ngày …".
  · "attention": 0–4 dòng ngắn, chỉ việc cần hành động: rào cản / phản hồi tiêu cực cần xử lý, câu hỏi của bác sĩ chưa trả lời, việc chưa cập nhật, gặp cách ngắn / không ảnh (viết trung tính, không kết luận gian lận), ngay_trong có ngày ⇒ "[[bad|Chưa có task ngày …]] — cần nhập ngay", qua_han.n > 0 ⇒ "n việc quá hạn chưa cập nhật (cũ nhất: …)". Không có gì ⇒ [].
  · "today": 1–3 câu văn xuôi về kế hoạch hôm nay: đi đâu, gặp khách nào, mục đích (gộp theo tỉnh / mục đích; mục đích trống ⇒ "chưa ghi mục đích"). Công tác / thuyết trình nêu kèm. Không có gì ⇒ "[[bad|CRM chưa có kế hoạch cho hôm nay]]".
- "manager": 1–4 việc Trưởng nhóm nên làm HÔM NAY, cụ thể (hỏi ai về khách nào, hỗ trợ việc gì, quyết định gì, nhắc ai nhập task ngày trống). Không lặp nguyên văn phần trên.
Ngày báo cáo có thể gồm cả ngày nghỉ (khoảng from → to); ghi ngày khi cần phân biệt."""


def fallback(pic, f, dlab):
    """không có nhận định của Claude (chưa có khoá / hết hạn mức API / lỗi) ⇒ bản dựng sẵn đầy đủ từ dữ kiện"""
    secs = []
    kq = lambda x: x.get('ket_qua') or {}
    if f['da_lam']:
        rows = [[x['acc'] + (' (' + x['tinh'] + ')' if x.get('tinh') else ''), x['viec'] + ('' if x['tt'] == 'Completed' else ' · ' + x['tt']),
                 cut(kq(x).get('act') or kq(x).get('free') or kq(x).get('sit') or '', 110), cut(kq(x).get('fb') or x.get('phan_hoi'), 70),
                 cut(kq(x).get('next') or x.get('buoc_tiep'), 60)] for x in f['da_lam'][:10]]
        if len(f['da_lam']) > 10: rows.append([f"và {len(f['da_lam']) - 10} lượt khác", '', '', '', ''])
        secs.append({'title': 'Đã làm', 'blocks': [{'table': {'head': ['Khách hàng', 'Việc', 'Kết quả chính', 'Phản hồi', 'Bước tiếp theo'], 'rows': rows}}]})
    more = [f"Công việc khác: {x['viec']} · {x['tt']}" + (f" · {x['ket_qua']}" if x.get('ket_qua') else '') for x in f['cong_viec_khac'][:6]]
    more += [f"Thuyết trình: {x.get('acc') or ''} · mục tiêu {x.get('target') or '—'} · thực tế {x.get('actual') or '—'}" for x in f['thuyet_trinh'][:3]]
    if f['don_hang']: more.append(f"{len({x.get('no') for x in f['don_hang']})} đơn hàng hỗ trợ NPP ({len(f['don_hang'])} dòng sản phẩm)")
    more += [f"Mở mới / SKU mới: {x.get('acc') or ''} · {x.get('st') or ''}" for x in f['mo_moi'][:3]]
    more += [f"Theo dõi thầu: {x.get('cơ sở') or ''} · {x.get('giai đoạn') or ''}" for x in f['tender_map'][:3]]
    if f['khach_lan_dau']: more.append('Khách gặp lần đầu: ' + ', '.join(f['khach_lan_dau'][:5]))
    if more:
        if secs: secs[-1]['blocks'].append({'ul': more})
        else: secs.append({'title': 'Đã làm', 'blocks': [{'ul': more}]})
    att = []
    if f['ngay_trong']: att.append('[[bad|Chưa có task ngày ' + ', '.join(dshort(x) for x in f['ngay_trong']) + ']]')
    neg = [x for x in f['da_lam'] if re.search(r'kh[oô]ng|ch[eê]|đắt|dat|cao|t[ừu] ch[ốo]i|h[ãa]ng kh[áa]c', str(kq(x).get('fb') or x.get('phan_hoi') or ''), re.I)]
    att += [f"{x['acc']}: {cut(kq(x).get('fb') or x.get('phan_hoi'), 90)}" for x in neg[:3]]
    if f['qua_han']['n']:
        n1 = len(f['chua_cap_nhat_trong_ngay'])
        att.append(f"{f['qua_han']['n']} việc CRM đã quá ngày mà chưa cập nhật" + (f" (trong đó {n1} lượt của ngày báo cáo)" if n1 else ''))
    if f['gap_cach_ngan']: att.append(f"{len(f['gap_cach_ngan'])} lần 2 lượt gặp liên tiếp cách nhau dưới 20 phút (theo giờ ảnh, có thể ghi bù)")
    if f['khong_anh']: att.append(f"{f['khong_anh']} lượt gặp hoàn thành không có ảnh")
    if att: secs.append({'title': 'Cần chú ý', 'blocks': [{'ul': att}]})
    hn = f['hom_nay']; extra = [f"Công tác: {x['viec']}" for x in hn['cong_tac']] + [f"Công việc khác: {x['viec']}" for x in hn['cong_viec_khac'][:5]] + \
        [f"Thuyết trình: {x.get('acc') or ''}" for x in hn['thuyet_trinh']]
    bl = []
    if hn['lich']: bl.append({'table': {'head': ['Khách hàng', 'Tỉnh', 'Việc', 'Mục đích'], 'rows': [[x['acc'], x.get('tinh') or '', x['viec'], cut(x.get('muc_dich'), 90)] for x in hn['lich'][:8]]}})
    if extra: bl.append({'ul': extra})
    if not bl: bl.append({'p': '[[bad|CRM chưa có task nào cho hôm nay]]'})
    secs.append({'title': 'Kế hoạch hôm nay', 'blocks': bl})
    s = f['so_lieu']
    lead = (f"CRM không có task nào của **{pic}** {dlab}." if not s['tat_ca_viec']
            else f"{pic} có **{s['luot_gap_xong']} lượt gặp hoàn thành / {s['khach']} khách** ({s['tat_ca_viec']} việc trên CRM).")
    head = ('Chưa có task' if not s['tat_ca_viec'] else f"{s['luot_gap_xong']} lượt gặp · {s['khach']} khách") + (' · [[bad|ngày trống]]' if f['ngay_trong'] else '')
    return {'headline': head, 'lead': lead, 'sections': secs}


def team_auto(pics, DF, dlab):
    """tóm tắt nhóm + việc quản lý nên làm khi không có Claude"""
    vis = sum(f['so_lieu']['luot_gap_xong'] for f in DF.values()); acc = sum(f['so_lieu']['khach'] for f in DF.values())
    lead = f"Nhóm có **{vis} lượt gặp hoàn thành / {acc} khách** {dlab}."
    man = []
    for p in pics:
        f = DF[p]
        if f['ngay_trong']: man.append(f"Nhắc {p} nhập task cho {', '.join(dshort(x) for x in f['ngay_trong'])} (báo cáo tuần sẽ không gửi được nếu còn ngày trống).")
        elif not (f['hom_nay']['nghi_phep'] or f['hom_nay']['lich'] or f['hom_nay']['cong_viec_khac'] or f['hom_nay']['cong_tac']): man.append(f"Hỏi {p} kế hoạch hôm nay (CRM chưa có task).")
        if f['qua_han']['n'] >= 5: man.append(f"Nhắc {p} cập nhật {f['qua_han']['n']} việc CRM đã quá ngày.")
    return lead, man[:5]


def today_n(hn):
    return len(hn['lich']) + len(hn['cong_viec_khac']) + len(hn['cong_tac']) + len(hn['thuyet_trinh'])


def stats_of(f):
    s = f['so_lieu']; hn = f['hom_nay']
    return [['Lượt gặp', f"{s['luot_gap_xong']}/{s['luot_gap_lich']}", 'hoàn thành / lên lịch'], ['Khách', str(s['khach']), ''],
            ['Việc khác', str(max(0, s['tat_ca_viec'] - s['luot_gap_lich']) + len(f['cong_viec_khac'])), 'gọi, tin nhắn, công việc khác'],
            ['Hôm nay', str(today_n(hn)), 'việc đã lên lịch']]


# ── 24/12/2026: email theo QUY CHUẨN BIÊN TẬP (quy_chuan_email.md, người dùng chốt) ──
STD = open(os.path.join(HERE, 'quy_chuan_email.md'), encoding='utf-8').read()


def tbd(n): return bool(re.match(r'^tbd\b', str(n or ''), re.I))
def done_st(s): return bool(re.match(r'complet', str(s or ''), re.I))
def mine_at(at_rows, pic): return [x for x in at_rows if str(x.get('pic') or '').strip().lower() == pic.lower() and str(x.get('sub') or '').strip()]


def crm_rows(visits_all, pic, a, b):
    """lượt CRM (tab Báo cáo tuần) của PIC có ngày bắt đầu trong [a, b], bỏ account TBD + huỷ"""
    return [r for r in visits_all if r.get('pic') == pic and not tbd(r.get('accName')) and not CANCEL.search(str(r.get('status') or ''))
            and a <= iso(r.get('start')) <= b]


def at_in(at_rows, pic, a, b):
    return [x for x in mine_at(at_rows, pic) if not CANCEL.search(str(x.get('status') or '')) and a <= (iso(x.get('due')) or iso(x.get('start'))) <= b]


def tally(pic, a, b, visits_all, at_rows):
    """(lượt gặp hoàn thành, số khách, việc xong, tổng việc) trong [a, b] — việc = mọi task CRM + Công việc khác"""
    rs = crm_rows(visits_all, pic, a, b); ats = at_in(at_rows, pic, a, b)
    vis = [r.get('account') or r.get('accName') for r in rs if r.get('typeAction') in F.VISIT and done_st(r.get('status'))]
    tasks = len(rs) + len(ats); tdone = sum(done_st(r.get('status')) for r in rs) + sum(done_st(x.get('status')) for x in ats)
    return len(vis), len(set(vis)), tdone, tasks


def day_row(pic, f, D0, D1, visits_all, at_rows):
    rs = crm_rows(visits_all, pic, D0, D1); ats = at_in(at_rows, pic, D0, D1)
    oth = [r for r in rs if r.get('typeAction') not in F.VISIT]
    o_done = sum(done_st(r.get('status')) for r in oth) + sum(done_st(x.get('status')) for x in ats)
    o_tot = len(oth) + len(ats)
    notup = sum(1 for r in rs if not DONE.search(str(r.get('status') or ''))) + sum(1 for x in ats if not done_st(x.get('status')))
    s = f['so_lieu']
    return {'luot': f"{s['luot_gap_xong']}/{s['luot_gap_lich']}" if s['luot_gap_lich'] else ('Nghỉ phép' if f['nghi_phep'] else '0'), 'xong': s['luot_gap_xong'], 'lich': s['luot_gap_lich'],
            'khach': s['khach'], 'moi': len(f['khach_lan_dau']), 'tt': len(f['thuyet_trinh']), 'od': o_done, 'ot': o_tot, 'cu': notup,
            'trong': f['ngay_trong'] or [], 'nghi': f['nghi_phep']}


def today_row(f):
    hn = f['hom_nay']; lich = hn['lich']
    v = [x for x in lich if x.get('viec') in F.VISIT]
    kh = len({x.get('acc') for x in v if not tbd(x.get('acc'))})
    other = len(lich) - len(v) + len(hn['cong_viec_khac'])
    tot = len(lich) + len(hn['cong_viec_khac']) + len(hn['thuyet_trinh'])
    trip = '; '.join(cut(x.get('viec'), 40) for x in hn['cong_tac'] if x.get('viec')) or ('Có' if hn['cong_tac'] else '—')
    if hn['nghi_phep']: trip = 'Nghỉ phép'
    return {'tong': tot, 'gap': len(v), 'khach': kh, 'khac': other, 'cong_tac': trip}


SCHEMA_STD = {'type': 'object', 'additionalProperties': False, 'required': ['warn', 'opps', 'other', 'actions', 'plan', 'progress'],
              'properties': {k: {'type': 'array', 'items': {'type': 'string'}} for k in ('warn', 'opps', 'other', 'actions', 'plan', 'progress')}}

SYSTEM_STD = """Bạn là trợ lý theo dõi hoạt động bán hàng của MANI Medical Hanoi (MMH) — nhà phân phối dụng cụ nha khoa (MANI, MMG) và dụng cụ nhãn khoa / ngoại khoa (dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler / ghim da, kìm vi phẫu, móc mở vùng bè) tại Việt Nam, bán qua nhà phân phối (NPP) và đại lý.
Nhiệm vụ: viết PHẦN CHỮ của email báo cáo hoạt động ngày cho quản lý nhóm Sales, theo đúng QUY CHUẨN dưới đây. Các bảng số (mục 1, 4, 5) hệ thống đã tính sẵn và in vào email — bạn nhận bản sao ở "bang" để viết khớp số, KHÔNG viết lại số đã có trong bảng.

DỮ KIỆN (JSON) theo từng PIC:
- da_lam: từng việc trong ngày báo cáo (khách, loại khách, tỉnh, việc, trạng thái, sản phẩm, phản hồi, bước tiếp theo, ket_qua {met = người gặp, act = đã làm, sit = tình hình, fb = phản hồi, next = bước tiếp}, thau = thông tin thầu của bệnh viện). Nguồn chính — đọc kỹ ket_qua.
- chua_cap_nhat_trong_ngay · gap_cach_ngan (2 lượt liên tiếp ở 2 khách cách < 20 phút theo giờ ảnh — có thể do ghi bù, chỉ "cần xác nhận lại") · khong_anh · khach_lan_dau.
- cong_viec_khac (báo cáo, fanpage, tuyển sinh sự kiện, đào tạo…), thuyet_trinh, don_hang, mo_moi (Mở mới / SKU mới), tender_map.
- qua_han: việc CRM đã quá ngày chưa cập nhật (từ 15/12/2026 mỗi việc trừ 1 điểm KBI).
- ngay_trong: ngày làm việc chưa có task nào (còn ngày trống thì không gửi được báo cáo tuần).
- nghi_phep: các ngày PIC NGHỈ PHÉP trong kỳ báo cáo; hom_nay.nghi_phep = true ⇒ hôm nay nghỉ phép. Ngày nghỉ phép KHÔNG phải thiếu hoạt động / thiếu kế hoạch: không cảnh báo, chỉ nêu "nghỉ phép" khi cần.
- hom_nay: kế hoạch hôm nay trên CRM (lịch khách hàng + mục đích, công việc khác, công tác, thuyết trình).

QUY CHUẨN:
""" + STD + """

ĐẦU RA (mỗi phần tử = 1 câu tiếng Việt, không emoji, không màu; in đậm **…** tối đa 3 chỗ trong CẢ email, chỉ cho điều quan trọng nhất; gọi nhân viên đúng tên CRM, không đoán giới tính, không xưng "em", "anh/chị"):
- "warn": 1–3 câu tình hình hoạt động & cảnh báo (bắt đầu "Cảnh báo lịch gặp: …" / "Tình hình hoạt động: …"). Không có bất thường ⇒ đúng 1 câu "Tình hình hoạt động: Các lượt gặp được ghi nhận đầy đủ, không phát hiện bất thường cần xử lý."
- "opps": 0–4 câu kết quả & cơ hội kinh doanh, dạng "Tên khách hàng (PIC): tình trạng / nhu cầu → kết quả hoặc cơ hội tiếp theo." Ý giá trị nhất trước. Không có ⇒ [].
- "other": 0–2 câu công việc khác đáng theo dõi (bắt đầu "Công việc khác: …"). Không có ⇒ [].
- "actions": 1–5 câu việc cần xử lý, dạng "Khách hàng / vấn đề: hành động cần thực hiện (PIC)." Việc quan trọng trước; có ngày trống ⇒ nêu hệ quả với báo cáo tuần; qua_han.n lớn ⇒ nhắc cập nhật.
- "plan": 0–2 câu dưới bảng kế hoạch hôm nay, dạng "PIC: trọng tâm …". Mục đích trống ⇒ "CRM chưa ghi mục đích …"; PIC không có kế hoạch ⇒ "CRM chưa có kế hoạch …".
- "progress": 0–2 câu xu hướng / tồn tại trong tuần và tháng có ý nghĩa quản lý (không diễn giải lại số). Không có gì đáng nói ⇒ []."""


def std_clean(arr, budget):
    """bỏ màu [[x|…]], giữ tối đa `budget[0]` chỗ in đậm trong cả email"""
    out = []
    for t in arr or []:
        t = re.sub(r'\[\[\w+\|(.+?)\]\]', r'\1', str(t or '')).strip()
        if not t: continue
        def keep(m):
            if budget[0] > 0: budget[0] -= 1; return m.group(0)
            return m.group(1)
        out.append(re.sub(r'\*\*(.+?)\*\*', keep, t))
    return out


def std_fallback(pics, DF):
    warn, act = [], []
    for p in pics:
        f = DF[p]
        if f['gap_cach_ngan']: warn.append(f"Cảnh báo lịch gặp: {p} có {len(f['gap_cach_ngan'])} cặp lượt gặp ở 2 khách khác nhau cách nhau dưới 20 phút; cần xác nhận lại thời gian thực tế.")
        if f['ngay_trong']:
            warn.append(f"Tình hình hoạt động: CRM chưa ghi nhận task nào của {p} ngày {', '.join(dshort(x) for x in f['ngay_trong'])}.")
            act.append(f"{p} cần nhập kế hoạch cho {', '.join(dshort(x) for x in f['ngay_trong'])} để gửi được báo cáo tuần ({p}).")
        if f['qua_han']['n']: act.append(f"{f['qua_han']['n']} việc CRM đã quá ngày chưa cập nhật: cần cập nhật kết quả ({p}).")
    if not warn: warn = ['Tình hình hoạt động: Các lượt gặp được ghi nhận đầy đủ, không phát hiện bất thường cần xử lý.']
    return {'warn': warn, 'opps': [], 'other': [], 'actions': act[:5], 'plan': [], 'progress': []}


def main():
    t = DT.date.fromisoformat(os.environ['VB_DAY']) if os.environ.get('VB_DAY') else BOT.today_vn()
    pr = period(t)
    live = MODE == 'live' or (MODE == 'auto' and DCFG.get('live'))
    send = MODE != 'dry'
    model = os.environ.get('VB_MODEL') or DCFG.get('model') or A.MODEL
    effort = os.environ.get('VB_EFFORT') or DCFG.get('effort') or 'low'
    log('Hôm nay', t, '· chế độ', MODE, '· gửi thật' if live else ('· chỉ gửi bản xem trước' if send else '· không gửi'), '· model', model, effort)
    if not pr:
        log('Hôm nay không phải ngày làm việc (lịch MMH) — không gửi'); open(os.path.join(OUT, 'log.txt'), 'w').write('\n'.join(LOG)); return 0
    d0, d1 = pr; D0, D1 = str(d0), str(d1)
    dlab = ('ngày ' + dlabel(d0)) if d0 == d1 else f"từ {dlabel(d0)} đến {dlabel(d1)}"
    log('Ngày báo cáo:', D0, '→', D1, '· kế hoạch hôm nay', t)
    teams = [x for x in (os.environ.get('VB_TEAMS') or '').split(',') if x] or list(DCFG.get('teams') or {})
    fy0 = DT.date(d0.year if d0.month >= 9 else d0.year - 1, 9, 1)
    m0 = d1.replace(day=1); w0 = d1 - DT.timedelta(days=d1.weekday())
    env = dict(os.environ, VB_FROM=str(fy0), VB_TO=str(t), VB_AT_FROM=min(DUE_FROM, str(m0), str(w0)), VB_AT_TO=str(t), VB_GAPS_FROM=D0, VB_GAPS_TO=str(t))
    if not os.environ.get('VB_SKIP_EXPORT'):
        subprocess.run(['node', os.path.join(HERE, 'export.mjs')], cwd=ROOT, env=env, check=True)
    W = os.path.join(ROOT, 'work')
    client = A._client() if os.environ.get('ANTHROPIC_API_KEY') else None
    if not client: log('::warning::Chưa có ANTHROPIC_API_KEY — email chỉ có bảng số liệu')
    usd_all = 0.0
    for tk in teams:
        T = dict(CFG['teams'][tk]); T.update((DCFG.get('teams') or {}).get(tk) or {})
        crm = T['crm']; pics = T['pics']
        vb = F.load(W, tk + '_vb'); people = vb.get('people') or {}
        if send and not FORCE:
            r = BOT.post(crm, {'action': 'vbSave', 'key': BOT.skey(crm), 'op': 'keys'})
            done = {}
            for ln in r.get('keys') or []:
                k, _, st = ln.partition('\t'); done[k] = st
            pref = ('Đã gửi',) if live else ('Đã gửi', 'Xem trước')
            if pics and all(done.get('|'.join(['ngày', D0, D1, T['team'], pic]), '').startswith(pref) for pic in pics):
                log(f"Bỏ qua nhóm {tk}: ngày này đã gửi"); continue
        fx = json.loads(json.dumps(F.build(W, tk, pics, D0, D1, str(t), str(t)), ensure_ascii=False, default=F.json_default))
        visits_all = (F.load(W, tk + '_visit') or {}).get('rows', [])
        trips = (F.load(W, tk + '_trips') or {}).get('trips') or []
        gaps = F.load(W, tk + '_gaps') or {}
        DF = {pic: day_facts(W, tk, pic, fx['people'].get(pic) or {}, D0, D1, t, vb.get('at') or [], gaps, trips, visits_all, vb) for pic in pics}
        at_rows = vb.get('at') or []
        R1 = {p: day_row(p, DF[p], D0, D1, visits_all, at_rows) for p in pics}
        R4 = {p: today_row(DF[p]) for p in pics}
        R5 = {p: (tally(p, str(w0), D1, visits_all, at_rows), tally(p, str(m0), D1, visits_all, at_rows)) for p in pics}
        bang = {'muc1': R1, 'muc4': R4, 'muc5': {p: {'tuan': dict(zip(('luot', 'khach', 'viec_xong', 'viec_tong'), R5[p][0])),
                                                     'thang': dict(zip(('luot', 'khach', 'viec_xong', 'viec_tong'), R5[p][1]))} for p in pics}}
        ai, usd, err = None, 0.0, ''
        if client:
            prompt = (f"Nhóm: {T['name']} (PIC: {', '.join(pics)}). Ngày báo cáo: {dlab} (from {D0} → to {D1}). Hôm nay: {dlabel(t)}. "
                      f"Tuần tính từ {w0.strftime('%d/%m')}, tháng từ {m0.strftime('%d/%m')}, đến {d1.strftime('%d/%m')}.\n\n"
                      "BANG (đã in trong email):\n" + json.dumps(bang, ensure_ascii=False) + "\n\nDỮ KIỆN THEO PIC:\n" + json.dumps(DF, ensure_ascii=False))
            ai, usd, err = A.write({}, None, client, system=SYSTEM_STD, schema=SCHEMA_STD, effort=effort, model=model, prompt=prompt)
        usd_all += usd
        X = ai or std_fallback(pics, DF)
        bud = [3]
        warn, opps, other, acts, plan, prog = (std_clean(X.get(k), bud) for k in ('warn', 'opps', 'other', 'actions', 'plan', 'progress'))
        dd = d1.strftime('%d/%m') if d0 == d1 else f"{d0.strftime('%d/%m')} – {d1.strftime('%d/%m')}"
        N = lambda v: str(v)
        # mục 1
        has_gap = any(R1[p]['trong'] for p in pics)
        h1 = ['PIC', 'Lượt gặp hoàn thành', 'Khách', 'Khách mới', 'Thuyết trình', 'Việc khác (xong/tổng)', 'Chưa cập nhật'] + (['Ngày chưa có task'] if has_gap else [])
        r1 = []
        for p in pics:
            x = R1[p]
            r1.append([K.esc(p), x['luot'], N(x['khach']), N(x['moi']), N(x['tt']), f"{x['od']}/{x['ot']}" if x['ot'] else '0', N(x['cu'])]
                      + ([K.esc(', '.join(DT.date.fromisoformat(d).strftime('%d/%m') for d in x['trong'])) or '—'] if has_gap else []))
        sx = lambda k: sum(R1[p][k] for p in pics)
        r1.append(['Nhóm', f"{sx('xong')}/{sx('lich')}" if sx('lich') else '0', N(sx('khach')), N(sx('moi')), N(sx('tt')),
                   f"{sx('od')}/{sx('ot')}" if sx('ot') else '0', N(sx('cu'))] + (['—'] if has_gap else []))
        # mục 4
        r4 = [[K.esc(p), N(R4[p]['tong']), N(R4[p]['gap']), N(R4[p]['khach']), N(R4[p]['khac']), K.esc(R4[p]['cong_tac'])] for p in pics]
        s4 = lambda k: sum(R4[p][k] for p in pics)
        r4.append(['Nhóm', N(s4('tong')), N(s4('gap')), N(s4('khach')), N(s4('khac')), '—'])
        # mục 5
        f5 = lambda a: f"{a[0]}/{a[1]}"
        r5 = [[K.esc(p), f5(R5[p][0][:2]), f5(R5[p][0][2:]), f5(R5[p][1][:2]), f5(R5[p][1][2:])] for p in pics]
        tw = [sum(R5[p][0][i] for p in pics) for i in range(4)]; tm = [sum(R5[p][1][i] for p in pics) for i in range(4)]
        r5.append(['Nhóm', f5(tw[:2]), f5(tw[2:]), f5(tm[:2]), f5(tm[2:])])
        subj = f"[MMH CRM] Hoạt động {('ngày ' + d1.strftime('%d/%m/%Y')) if d0 == d1 else (d0.strftime('%d/%m') + ' – ' + d1.strftime('%d/%m/%Y'))} · {T['name']}"
        to_n, cc_n = T.get('to') or '', T.get('cc') or []
        dear = 'chị Tuyên' if to_n == 'Tuyen' else to_n
        body = [K.p(md('Dear ' + dear + ',')),
                K.p(md(f"Dưới đây là kết quả hoạt động ngày {dd} và kế hoạch làm việc hôm nay của nhóm {T['name']}.")),
                K.h(1, f'Kết quả công việc ngày {dd}'), K.table(h1, r1, first_bold=True, hl=None),
                K.h(2, 'Điểm đáng chú ý'), K.ul([md(x) for x in warn + opps + other])]
        body += [K.h(3, 'Việc cần xử lý'), K.ul([md(x) for x in acts]) if acts else K.p('Không có việc tồn đọng cần xử lý.')]
        body += [K.h(4, 'Kế hoạch làm việc hôm nay'), K.table(['PIC', 'Tổng việc', 'Lượt gặp khách', 'Số khách', 'Việc khác', 'Công tác'], r4)]
        if plan: body.append(K.ul([md(x) for x in plan]))
        body += [K.h(5, 'Tiến độ trong tuần và tháng'),
                 K.table(['PIC', 'Gặp khách tuần (lượt/khách)', 'Việc tuần (xong/tổng)', 'Gặp khách tháng (lượt/khách)', 'Việc tháng (xong/tổng)'], r5)]
        if prog: body.append(K.ul([md(x) for x in prog]))
        body.append(K._row(md('Trân trọng,\nMMH CRM'), '14px 0 8px 0'))
        html = K.page(K.doc(body), subj).replace('Calibri', 'Aptos')
        open(os.path.join(OUT, f"{tk}_ngay_{D1}.html"), 'w').write(html)
        tot = sum(f['so_lieu']['luot_gap_xong'] for f in DF.values())
        log(f"Nhóm {tk}: {len(pics)} PIC · {tot} lượt gặp hoàn thành · {sum(1 for f in DF.values() if f['ngay_trong'])} PIC có ngày trống · "
            f"nhận định {'Claude' if ai else 'dựng sẵn'} · {usd:.3f} USD" + (f' · lỗi: {err}' if err else ''))
        lead = ' '.join(BOT.plain(x) for x in warn[:1]); man = acts
        rows = []
        for p in pics:
            x = R1[p]
            secs = [{'title': 'Điểm đáng chú ý', 'blocks': [{'ul': warn + opps + other}]}, {'title': 'Việc cần xử lý', 'blocks': [{'ul': acts}]}]
            if plan: secs.append({'title': 'Kế hoạch hôm nay', 'blocks': [{'ul': plan}]})
            if prog: secs.append({'title': 'Tiến độ tuần và tháng', 'blocks': [{'ul': prog}]})
            rows.append({'pic': p, 'a': {'headline': '', 'lead': '', 'sections': secs,
                                         'stats': [['Lượt gặp', x['luot'], ''], ['Khách', str(x['khach']), ''], ['Việc khác', f"{x['od']}/{x['ot']}", 'xong / tổng'],
                                                   ['Hôm nay', str(R4[p]['tong']), 'việc đã lên lịch']]}})
        status = ''
        if send:
            if not NM.ready(): log('::error::Thiếu NOTIFY_SMTP_PASS — không gửi được'); return 1
            if live: to = [people.get(to_n)]; cc = [people.get(x) for x in cc_n]; s2 = subj
            else:
                pv = os.environ.get('VB_PREVIEW_EMAIL', '').strip()   # gửi bản xem trước tới địa chỉ chỉ định (chỉ miền công ty)
                to = [pv if re.search(r'@(manimedicalhanoi\.com|mani\.inc)$', pv) else people.get(CFG.get('previewTo'))]; cc = []; s2 = '[Xem trước] ' + subj
                note = (f'<div style="font-family:Aptos,Arial,sans-serif;font-size:13px;color:#B54708;border:1px solid #F2C94C;background:#FFF8E5;padding:8px 12px;margin:0 0 12px 0;max-width:700px">'
                        f'Bản xem trước. Bản thật gửi <b>To:</b> {K.esc(to_n)}' + (f' · <b>CC:</b> {K.esc(", ".join(cc_n))}' if cc_n else ' · không CC') + '</div>')
                html = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + note, html, count=1)
            to = [x for x in to if x]; cc = [x for x in cc if x and x not in to]
            if not to: log('::error::Không tìm thấy email người nhận của nhóm', tk); continue
            NM.send(to, cc, s2, html, name='MMH CRM · Hoạt động ngày')
            now = (DT.datetime.now(DT.timezone.utc).replace(tzinfo=None) + DT.timedelta(hours=7)).strftime('%d/%m/%Y %H:%M')
            status = ('Đã gửi email ' if live else 'Xem trước ') + now
            log(f"Đã gửi {'thật' if live else 'xem trước'} nhóm {tk} ({len(to)} To · {len(cc)} CC)")
        if send or os.environ.get('VB_SAVE_DRY'):
            save = []
            for x in rows:
                a = x['a']
                j = {'subject': subj, 'to': to_n, 'cc': ', '.join(cc_n), 'dear': to_n, 'lead': a['lead'], 'headline': a.get('headline', ''), 'stats': a['stats'],
                     'sections': a['sections'], 'teamLead': lead, 'manager': man, 'today': str(t), 'model': model, 'usd': round(usd / max(1, len(rows)), 4)}
                save.append({'Thời điểm tạo': (DT.datetime.now(DT.timezone.utc).replace(tzinfo=None) + DT.timedelta(hours=7)).strftime('%Y-%m-%d %H:%M'), 'Loại kỳ': 'ngày',
                             'Từ': D0, 'Đến': D1, 'Nhóm': T['team'], 'PIC': x['pic'], 'Gửi tới': to_n, 'CC': ', '.join(cc_n), 'Tiêu đề': subj,
                             'Kết luận': BOT.plain(a['lead'] or a.get('headline', '')), 'Doanh số Mở mới FY68 (USD)': '', 'Google Doc': '',
                             'Trạng thái': status or 'Bản nháp (chưa gửi email)', 'Nội dung (JSON)': json.dumps(j, ensure_ascii=False)})
            r = BOT.post(crm, {'action': 'vbSave', 'key': BOT.skey(crm), 'rows': save})
            log('  Ghi nhật ký:', 'ok' if r.get('ok') else r.get('error'))
    log(f'Chi phí Claude ước tính: {usd_all:.3f} USD')
    open(os.path.join(OUT, 'log.txt'), 'w').write('\n'.join(LOG))
    return 0


if __name__ == '__main__':
    sys.exit(main())
