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
def week_pair(d0, d1):
    """tuần này tính đến hết ngày báo cáo (thứ Hai → d1) và đúng khoảng đó của tuần trước"""
    a = d1 - DT.timedelta(days=d1.weekday()); w = DT.timedelta(days=7)
    return (a, d1), (a - w, d1 - w)


def week_sum(P, a, b):
    n = sum(1 for i in range((b - a).days + 1) if is_work(a + DT.timedelta(days=i)))
    return {'tu': str(a), 'den': str(b), 'ngay_lam_viec': n, 'gap_xong': P.get('visitsDone', 0), 'gap_len_lich': P.get('visits', 0), 'khach': P.get('accounts', 0), 'viec': P.get('tasks', 0)}


def day_facts(W, tk, pic, Pf, d0, d1, t, at_rows, gaps, trips, visits_all):
    t_iso = str(t)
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
        'hom_nay': {'ngay': t_iso, 'lich': today[:15], 'cong_viec_khac': oth_today[:8], 'cong_tac': trip_today, 'thuyet_trinh': pres_today},
    }


# ── Claude: 1 lần gọi / nhóm ──
# khung PHẲNG (mỗi mục = tiêu đề + đoạn văn + 1 bảng + gạch đầu dòng) — 23/12/2026: khung lồng blocks trong sections trong pics bị API trả 400
SEC_D = {'type': 'object', 'additionalProperties': False, 'required': ['title', 'text', 'items', 'head', 'rows'],
         'properties': {'title': {'type': 'string'}, 'text': {'type': 'string'}, 'items': {'type': 'array', 'items': {'type': 'string'}},
                        'head': {'type': 'array', 'items': {'type': 'string'}}, 'rows': {'type': 'array', 'items': {'type': 'array', 'items': {'type': 'string'}}}}}
SCHEMA_DAY = {'type': 'object', 'additionalProperties': False, 'required': ['lead', 'manager', 'pics'],
              'properties': {
                  'lead': {'type': 'string'},
                  'manager': {'type': 'array', 'items': {'type': 'string'}},
                  'pics': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['pic', 'headline', 'lead', 'sections'],
                                                      'properties': {'pic': {'type': 'string'}, 'headline': {'type': 'string'}, 'lead': {'type': 'string'},
                                                                     'sections': {'type': 'array', 'items': SEC_D}}}}}}


def sec_render(secs):
    out = []
    for x in secs or []:
        bl = []
        if x.get('text'): bl.append({'p': x['text']})
        if x.get('rows'): bl.append({'table': {'head': x.get('head') or [], 'rows': x['rows']}})
        if x.get('items'): bl.append({'ul': x['items']})
        if bl: out.append({'title': x.get('title') or '', 'blocks': bl})
    return out


SYSTEM_DAY = """Bạn là trợ lý theo dõi hoạt động bán hàng của MANI Medical Hanoi (MMH) — nhà phân phối dụng cụ nha khoa (MANI, MMG) và dụng cụ nhãn khoa / ngoại khoa (dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler / ghim da, kìm vi phẫu, móc mở vùng bè) tại Việt Nam.
Nhiệm vụ: đọc dữ kiện MMH CRM của MỘT NHÓM Sales trong NGÀY LÀM VIỆC vừa qua và viết BÁO CÁO HOẠT ĐỘNG NGÀY gửi Trưởng nhóm / Trưởng phòng đọc nhanh lúc đầu giờ sáng: hôm qua mỗi người làm gì, kết quả ra sao, việc gì cần xử lý ngay, hôm nay ai đi đâu.

DỮ KIỆN (JSON, mọi số đã tính sẵn) — theo từng PIC:
- so_lieu: lượt gặp trực tiếp hoàn thành / đã lên lịch, số khách, mọi việc theo loại (gặp, gọi, tin nhắn…) và trạng thái.
- da_lam: từng lượt trong ngày báo cáo (khách, loại khách, tỉnh, kênh, việc, trạng thái, sản phẩm, phản hồi, bước tiếp theo, ket_qua {met = người gặp, act, sit, fb, next}, ảnh, thau = thông tin thầu của bệnh viện: nhóm SP, mức ưu tiên, hiệu lực HĐ, hãng đang giữ).
- chua_cap_nhat_trong_ngay: lượt trong ngày chưa Completed. gap_cach_ngan: 2 lượt liên tiếp ở 2 khách khác nhau cách < 20 phút (theo giờ ảnh, có thể ghi bù). khong_anh: lượt hoàn thành không ảnh. khach_lan_dau: khách gặp lần đầu.
- cong_viec_khac: Công việc khác (báo cáo, fanpage, tuyển sinh sự kiện, đào tạo…) có ngày trong ngày báo cáo. thuyet_trinh, don_hang (VND), mo_moi (case Mở mới / SKU mới), tender_map (Sales cập nhật Theo dõi thầu).
- qua_han: số việc CRM đã quá ngày mà chưa cập nhật (luật trừ KBI từ 15/12/2026) + vài việc cũ nhất.
- ngay_trong: NGÀY LÀM VIỆC (lịch MMH) từ ngày báo cáo đến hôm nay mà PIC CHƯA CÓ TASK NÀO trên CRM (null = không đọc được). Luật mới: báo cáo tuần bị chặn nếu còn ngày làm việc trống.
- hom_nay: kế hoạch HÔM NAY đã nhập trên CRM (lịch khách hàng, công việc khác, công tác, thuyết trình).
- luy_ke (có thể không có): tuan_nay = thứ Hai → hết ngày báo cáo, tuan_truoc = đúng khoảng đó của tuần trước (ngay_lam_viec, lượt gặp xong / lên lịch, khách, mọi việc).

QUY TẮC VIẾT:
1. Tiếng Việt, trang trọng, câu ngắn, đi thẳng vào ý. Không xưng "em", "anh/chị". Gọi nhân viên bằng tên như trong CRM. Không đoán giới tính.
2. CHỈ dùng số liệu và sự kiện có trong dữ kiện. Không bịa tên khách, số lượng, doanh số. Thiếu thì ghi "CRM chưa ghi …".
3. Không emoji, không dấu gạch ngang dài trang trí. In đậm **…** rất ít (tối đa 2 chỗ mỗi PIC). Màu chữ dùng rất ít: [[ok|…]] tốt, [[warn|…]] cần chú ý, [[bad|…]] xấu.
4. Tên sản phẩm chuẩn: dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler (ghim da), kìm vi phẫu, móc mở vùng bè, trâm, mũi khoan, composite, keo dán (bond), tẩy trắng.
5. "lead" (cả nhóm, 2–3 câu): tổng lượt gặp hoàn thành / số khách của nhóm, 1 điểm nổi bật nhất, 1 vấn đề cần xử lý nhất. Không mở đầu bằng "Hệ thống CRM gửi…".
6. "pics": đúng thứ tự PIC trong dữ kiện, mỗi PIC 1 mục:
   - "headline": ≤ 15 chữ, ý chính nhất của ngày.
   - "lead": 1–2 câu. Có luy_ke và chênh lệch đáng kể ⇒ thêm 1 câu ngắn: tuần này đến nay x lượt gặp, cùng kỳ tuần trước y (nhắc số ngày làm việc nếu khác nhau; không suy đoán nguyên nhân).
   - "sections" theo thứ tự, BỎ mục không có dữ liệu:
     · "Đã làm": bảng Khách hàng · Việc · Kết quả chính · Phản hồi · Bước tiếp theo (≤ 8 dòng, ô ngắn; nhiều hơn thì gộp dòng cuối "và n lượt khác"). Công việc khác / thuyết trình / đơn hàng / Mở mới / Tender Map: ghi ở items (sau bảng).
     · "Cần chú ý": items — phản hồi tiêu cực, rào cản (giá, thầu, đang dùng hãng khác), câu hỏi của bác sĩ cần trả lời; lượt chưa cập nhật; gặp cách ngắn / không ảnh (viết trung tính, không kết luận gian lận);
       ngay_trong có ngày ⇒ "[[bad|Chưa có task ngày …]]" và nhắc nhập ngay; qua_han.n > 0 ⇒ nêu số việc quá hạn chưa cập nhật.
     · "Kế hoạch hôm nay": bảng Khách hàng · Tỉnh · Việc · Mục đích (≤ 8 dòng); công tác / thuyết trình / công việc khác hôm nay ghi ở items. Không có gì ⇒ text "[[bad|CRM chưa có task nào cho hôm nay]]".
   - PIC không có hoạt động nào trong ngày báo cáo: lead nói rõ "CRM không có task nào ngày …", vẫn viết "Cần chú ý" (nếu có) và "Kế hoạch hôm nay".
7. "manager": 1–4 việc quản lý nên làm HÔM NAY, cụ thể (hỏi ai về khách nào, hỗ trợ việc gì, nhắc nhập task cho ngày trống…). Không lặp lại nguyên văn các mục trên.
8. Ngày báo cáo có thể gồm cả ngày nghỉ cuối tuần (khoảng from → to); ghi ngày khi cần phân biệt.

MỖI MỤC trong "sections" = {"title", "text", "items", "head", "rows"} (mọi trường bắt buộc; không dùng thì để "" hoặc []):
- text = 1 đoạn văn ngắn (hiện trước) · head + rows = 1 bảng (tối đa 5 cột, 8 dòng, ô ngắn) · items = gạch đầu dòng (hiện sau bảng)."""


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
        elif not (f['hom_nay']['lich'] or f['hom_nay']['cong_viec_khac'] or f['hom_nay']['cong_tac']): man.append(f"Hỏi {p} kế hoạch hôm nay (CRM chưa có task).")
        if f['qua_han']['n'] >= 5: man.append(f"Nhắc {p} cập nhật {f['qua_han']['n']} việc CRM đã quá ngày.")
    return lead, man[:5]


def today_n(hn):
    return len(hn['lich']) + len(hn['cong_viec_khac']) + len(hn['cong_tac']) + len(hn['thuyet_trinh'])


def stats_of(f):
    s = f['so_lieu']; hn = f['hom_nay']
    return [['Lượt gặp', f"{s['luot_gap_xong']}/{s['luot_gap_lich']}", 'hoàn thành / lên lịch'], ['Khách', str(s['khach']), ''],
            ['Việc khác', str(max(0, s['tat_ca_viec'] - s['luot_gap_lich']) + len(f['cong_viec_khac'])), 'gọi, tin nhắn, công việc khác'],
            ['Hôm nay', str(today_n(hn)), 'việc đã lên lịch']]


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
    env = dict(os.environ, VB_FROM=str(fy0), VB_TO=str(t), VB_AT_FROM=DUE_FROM, VB_AT_TO=str(t), VB_GAPS_FROM=D0, VB_GAPS_TO=str(t))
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
        DF = {pic: day_facts(W, tk, pic, fx['people'].get(pic) or {}, D0, D1, t, vb.get('at') or [], gaps, trips, visits_all) for pic in pics}
        (a0, a1), (b0, b1) = week_pair(d0, d1)
        try:   # so tuần này với cùng khoảng của tuần trước
            fa, fb = (F.build(W, tk, pics, str(x), str(y))['people'] for x, y in ((a0, a1), (b0, b1)))
            if b0 >= fy0:
                for pic in pics: DF[pic]['luy_ke'] = {'tuan_nay': week_sum(fa.get(pic) or {}, a0, a1), 'tuan_truoc': week_sum(fb.get(pic) or {}, b0, b1)}
        except Exception as e: log('  không so được tuần trước:', type(e).__name__)
        ai, usd, err = None, 0.0, ''
        if client and any(f['so_lieu']['tat_ca_viec'] or f['hom_nay']['lich'] or f['cong_viec_khac'] or f['ngay_trong'] for f in DF.values()):
            prompt = (f"Nhóm: {T['name']} (PIC: {', '.join(pics)}). Ngày báo cáo: {dlab} (from {D0} → to {D1}). Hôm nay: {dlabel(t)}.\n\n"
                      "DỮ KIỆN THEO PIC:\n" + json.dumps(DF, ensure_ascii=False))
            ai, usd, err = A.write({}, None, client, system=SYSTEM_DAY, schema=SCHEMA_DAY, effort=effort, model=model, prompt=prompt)
        usd_all += usd
        byp = {}
        for x in (ai or {}).get('pics') or []: byp[str(x.get('pic') or '').strip().lower()] = x
        over, blocks, rows = [], [], []
        for i, pic in enumerate(pics, 2):
            f = DF[pic]; x = byp.get(pic.lower())
            a = ({'headline': x.get('headline', ''), 'lead': x.get('lead', ''), 'sections': sec_render(x.get('sections'))}
                 if x else fallback(pic, f, dlab))
            a['stats'] = stats_of(f)
            s = f['so_lieu']; hn = f['hom_nay']
            over.append([f'<b>{K.esc(pic)}</b>', f"{s['luot_gap_xong']}/{s['luot_gap_lich']}", str(s['khach']), str(f['qua_han']['n']),
                         str(today_n(hn)), md(a.get('headline') or ('[[bad|Chưa có task]]' if not s['tat_ca_viec'] else ''))])
            blocks += BOT.pic_block(i, pic, a)
            rows.append({'pic': pic, 'a': a})
        man = [m for m in ((ai or {}).get('manager') or []) if m]
        lead = (ai or {}).get('lead') or ''
        if not ai: lead, man = team_auto(pics, DF, dlab)
        subj = f"[MMH CRM] Hoạt động {('ngày ' + d1.strftime('%d/%m/%Y')) if d0 == d1 else (d0.strftime('%d/%m') + ' – ' + d1.strftime('%d/%m/%Y'))} · {T['name']}"
        to_n, cc_n = T.get('to') or '', T.get('cc') or []
        body = [K.p(md('Dear ' + to_n + ',')),
                K.p(md(f"Hệ thống CRM gửi tóm tắt hoạt động {dlab} của nhóm **{T['name']}** ({', '.join(pics)}) và kế hoạch hôm nay ({dlabel(t)}) đã nhập trên CRM."))]
        if lead: body.append(K.p(md(lead)))
        body += [K.h(1, 'Tổng quan theo PIC'),
                 K.table(['PIC', 'Lượt gặp', 'Khách', 'Chưa cập nhật', 'Hôm nay', 'Điểm chính'], over, widths=[90, 70, 55, 80, 60, 345])] + blocks
        if man: body += [K.h(len(pics) + 2, 'Việc quản lý nên làm hôm nay'), K.ul([md(m) for m in man])]
        body += [K.p('Xem trên app: ' + K.link(APP, 'MMH CRM')),
                 K._row(md('Trân trọng,\nHệ thống CRM MMH (báo cáo hoạt động ngày, tự động)'), '14px 0 8px 0')]
        html = K.page(K.doc(body), subj).replace('Calibri', 'Aptos')
        open(os.path.join(OUT, f"{tk}_ngay_{D1}.html"), 'w').write(html)
        tot = sum(f['so_lieu']['luot_gap_xong'] for f in DF.values())
        log(f"Nhóm {tk}: {len(pics)} PIC · {tot} lượt gặp hoàn thành · {sum(1 for f in DF.values() if f['ngay_trong'])} PIC có ngày trống · "
            f"nhận định {'Claude' if ai else 'dựng sẵn'} · {usd:.3f} USD" + (f' · lỗi: {err}' if err else ''))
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
                             'Kết luận': BOT.plain(a['lead']), 'Doanh số Mở mới FY68 (USD)': '', 'Google Doc': '',
                             'Trạng thái': status or 'Bản nháp (chưa gửi email)', 'Nội dung (JSON)': json.dumps(j, ensure_ascii=False)})
            r = BOT.post(crm, {'action': 'vbSave', 'key': BOT.skey(crm), 'rows': save})
            log('  Ghi nhật ký:', 'ok' if r.get('ok') else r.get('error'))
    log(f'Chi phí Claude ước tính: {usd_all:.3f} USD')
    open(os.path.join(OUT, 'log.txt'), 'w').write('\n'.join(LOG))
    return 0


if __name__ == '__main__':
    sys.exit(main())
