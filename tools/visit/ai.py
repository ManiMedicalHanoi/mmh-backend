#!/usr/bin/env python3
"""Claude viết bản nhận định đi địa bàn cho 1 PIC từ bộ dữ kiện (facts.py) — 11/12/2026.
Đầu ra JSON (structured output): lead · headline · stats · sections — bot.py dựng email + ghi nhật ký cho trang KPI của CRM.
Khoá: ANTHROPIC_API_KEY (GitHub secret). Model: VB_MODEL (tên dòng ⇒ bản mới nhất; mặc định dòng opus, 23/12/2026).
"""
import json, os, sys, time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import claude_api as CA   # noqa: E402

MODEL = os.environ.get('VB_MODEL') or 'opus'
SAFE = 'claude-opus-5-5'                             # không hỏi được danh sách model ⇒ dùng bản này
EFFORT = os.environ.get('VB_EFFORT') or 'high'       # báo cáo tuần / tháng / họp: suy nghĩ kỹ hơn (23/12/2026)

BLOCK = {'type': 'object', 'additionalProperties': False,
         'required': ['type', 'text', 'tone', 'items', 'head', 'rows'],
         'properties': {
             'type': {'type': 'string', 'enum': ['p', 'ul', 'sub', 'table']},
             'text': {'type': 'string'},
             'tone': {'type': 'string', 'enum': ['ok', 'warn', 'bad', 'info']},
             'items': {'type': 'array', 'items': {'type': 'string'}},
             'head': {'type': 'array', 'items': {'type': 'string'}},
             'rows': {'type': 'array', 'items': {'type': 'array', 'items': {'type': 'string'}}}}}
SCHEMA = {'type': 'object', 'additionalProperties': False,
          'required': ['lead', 'headline', 'stats', 'sections'],
          'properties': {
              'lead': {'type': 'string'},
              'headline': {'type': 'string'},
              'stats': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['label', 'value', 'note'],
                                                   'properties': {'label': {'type': 'string'}, 'value': {'type': 'string'}, 'note': {'type': 'string'}}}},
              'sections': {'type': 'array', 'items': {'type': 'object', 'additionalProperties': False, 'required': ['title', 'blocks'],
                                                      'properties': {'title': {'type': 'string'}, 'blocks': {'type': 'array', 'items': BLOCK}}}}}}

SYSTEM = """Bạn là trợ lý phân tích bán hàng của MANI Medical Hanoi (MMH) — nhà phân phối dụng cụ nha khoa (MANI, MMG) và dụng cụ nhãn khoa / ngoại khoa (dao phẫu thuật nhãn khoa, chỉ khâu nhãn khoa, Kìm đính da Manipler / ghim da, kìm vi phẫu, móc mở vùng bè) tại Việt Nam, bán qua nhà phân phối (NPP) và đại lý.
Nhiệm vụ: đọc bộ dữ kiện đi địa bàn của MỘT nhân viên Sales (PIC) trong một kỳ (tuần / tháng / quý) từ hệ thống MMH CRM và viết bản tổng hợp cho quản lý (Team leader, Trưởng phòng, Giám đốc).

DỮ KIỆN (JSON, mọi số đã tính sẵn):
- visits / visitsDone / visitDays / accounts: lượt gặp trực tiếp (Visiting, Co-visiting), lượt hoàn thành, số ngày đi, số khách. tasks + byAction: mọi việc kể cả gọi điện / tin nhắn.
- byProv, byType, byProduct, byProcess, byFeedback, byNext, byChannel: phân bố lượt hoàn thành (công lập / tư nhân hoặc phòng khám / đại lý / trường).
- list: từng lượt (ngày, giờ ảnh "at", khách, loại, tỉnh, sản phẩm, kết quả res {met = người gặp, act, sit, fb, next}, mk = thông tin thầu của bệnh viện trong kho Thị trường thầu: nhóm SP, mức ưu tiên, nhu cầu/năm, hiệu lực HĐ, hãng đang giữ).
- notDone: lượt chưa hoàn thành. newAccounts: khách lần đầu gặp. shortGaps: 2 lượt liên tiếp ở 2 khách khác nhau cách nhau < 20 phút (theo giờ ảnh; giờ ảnh có thể ghi bù). noPhoto: lượt hoàn thành không ảnh.
- priorityNotMet(N): bệnh viện ưu tiên Rất cao / Cao trong địa bàn PIC mà kỳ này chưa gặp.
- present: buổi giới thiệu sản phẩm. orders: đơn hàng hỗ trợ NPP (VND). tenderMap: cập nhật trên Tender Map (Surgical).
- rev (USD, Surgical): won = chắc chắn, bid = đang dự thầu, exp = kỳ vọng Sales nhập, no = HĐ hết hạn trong FY chưa cập nhật. followUp: doanh số ước tính FY theo bệnh viện. opp (Dental): cơ hội thầu / mua sắm.
- newAccount: case Mở mới / SKU mới trong kỳ (usd = giá trị đơn đầu); newAccountFy: lũy kế case đã duyệt từ đầu FY.
- leave: các ngày PIC nghỉ phép trong kỳ (nếu có) ⇒ không nhận xét những ngày đó thiếu hoạt động; nêu ngắn gọn khi giải thích số lượt ít.
- plan (chỉ kỳ "họp"): KẾ HOẠCH TUẦN TỚI đã nhập trên CRM — n (số việc), visits (lượt gặp trực tiếp), list (ngày, khách, tỉnh, việc, sản phẩm, mục đích "plan", mk thông tin thầu), present (buổi giới thiệu sản phẩm đã lên lịch), trips (công tác), priorityPlanned (bệnh viện ưu tiên thầu có trong kế hoạch).
- ky_truoc (có thể không có): cùng PIC trong KỲ LIỀN TRƯỚC (from → to) — visitsDone / visits / accounts / visitDays / tasks, byProduct, byProv, newAccounts (khách lần đầu gặp), noPhoto, newAccount (số case Mở mới), con_mo = việc của kỳ trước ĐẾN NAY vẫn chưa hoàn thành (n = tổng số).

QUY TẮC VIẾT:
1. Tiếng Việt, trang trọng, câu ngắn, đi thẳng vào ý. Không xưng "em", "anh/chị". Gọi nhân viên bằng tên như trong CRM (vd. "Khang", "Viet Ha"). Không đoán giới tính.
2. CHỈ dùng số liệu và sự kiện có trong dữ kiện. Không bịa tên khách, số lượng, doanh số, ngày. Thiếu dữ liệu thì nói rõ "CRM chưa có dữ liệu …". Làm tròn hợp lý, ghi đơn vị (lượt, khách, ngày, USD, tr đ).
3. Không dùng emoji, không dấu gạch ngang dài trang trí. In đậm bằng **…**, tối đa 3–4 chỗ trong lead, ít chỗ trong phần còn lại. Màu chữ: [[ok|…]] tốt, [[warn|…]] cần chú ý, [[bad|…]] xấu — dùng rất ít.
4. Tên sản phẩm chuẩn: dao phẫu thuật nhãn khoa (dao phaco, dao mổ mộng…), chỉ khâu nhãn khoa, Kìm đính da Manipler (ghim da), kìm vi phẫu, móc mở vùng bè, trâm, mũi khoan, composite, keo dán (bond), tẩy trắng. Giữ nguyên mã sản phẩm như dữ kiện.
5. "lead": 2–4 câu: kỳ + PIC, số lượt / khách / ngày, trọng tâm hoạt động, 1 điểm mạnh và 1 điểm cần cải thiện. Không bắt đầu bằng "Hệ thống CRM gửi…" (bot tự thêm câu mở đầu email).
6. "headline": 1 câu ≤ 20 chữ, ý chính nhất (dùng trong bảng tổng quan của nhóm).
7. "stats": 3–5 ô số nổi bật (label ngắn, value là số, note ≤ 8 chữ). Có ky_truoc ⇒ note ghi mức so với kỳ trước (vd. "kỳ trước 12").
8. "sections" theo thứ tự (bỏ mục không có dữ liệu):
   - "So với kỳ trước" (chỉ khi có ky_truoc): 2–4 gạch đầu dòng — chỉ nêu thay đổi ĐÁNG KỂ (lượt gặp, khách, sản phẩm / địa bàn chuyển hướng) kèm hai con số; việc kỳ trước còn mở (con_mo) cần chốt. Số ngày làm việc hai kỳ có thể khác nhau, không kết luận tốt / xấu chỉ vì chênh vài lượt; không suy đoán nguyên nhân khi CRM không ghi.
   - "Địa bàn và sản phẩm tập trung": bảng hoặc gạch đầu dòng theo sản phẩm / tỉnh / loại khách, kèm kết quả nổi bật.
   - "Hiệu quả gặp khách": block sub "Tích cực" (tone ok) + ul; block sub "Phản hồi cần xử lý" (tone warn) + ul — phản hồi tiêu cực lặp lại, rào cản (giá, thầu, thói quen dùng hãng khác), câu hỏi của bác sĩ.
   - "Doanh số ước tính": Surgical dùng rev + followUp + newAccount; Dental dùng orders + opp + newAccount. Bảng ngắn, ghi rõ USD hay VND.
   - "Khách hàng ưu tiên theo thầu": bệnh viện ưu tiên đã gặp / chưa gặp (priorityNotMet, mk), gói lớn nhất chưa gặp.
   - "Lượt gặp cần xem lại": chỉ khi có shortGaps; viết trung tính ("giờ ảnh có thể ghi bù"), không kết luận gian lận.
   - "Việc quản lý nên làm" (LUÔN là mục CUỐI, đúng tên này): 2–5 việc cụ thể cho tuần / tháng tới. Mục này chỉ quản lý đọc.
9. Kỳ tuần: ngắn (lead + 3–4 mục, mỗi mục ≤ 4 dòng). Kỳ tháng / quý: đầy đủ hơn, so sánh xu hướng giữa các tháng nếu có.
10. Không có lượt nào trong kỳ: lead nói rõ, 1 mục "Việc quản lý nên làm".
11. Kỳ "họp" = bản chuẩn bị cho buổi HỌP NHÓM sáng thứ Sáu (kết quả từ thứ Bảy tuần trước đến hôm nay + kế hoạch tuần tới). Viết ngắn như kỳ tuần, thêm:
   - 1 ô stats "Kế hoạch tuần tới" (value = plan.visits lượt gặp, note = số tỉnh / công tác).
   - Mục "Kế hoạch tuần tới" ĐẶT NGAY TRƯỚC "Việc quản lý nên làm": bảng Ngày · Khách hàng · Tỉnh · Việc · Mục đích (≤ 8 dòng, gộp ngày nhiều lượt cùng tỉnh nếu cần), rồi 1–3 gạch đầu dòng nhận xét: kế hoạch có đi bệnh viện ưu tiên thầu không (priorityPlanned, so với priorityNotMet), có nối tiếp các việc dở của tuần này không (notDone, phản hồi cần xử lý), mục đích từng lượt đã rõ chưa. Buổi giới thiệu sản phẩm / công tác đã lên lịch thì nêu.
   - plan.n = 0 ⇒ mục này ghi rõ "[[bad|CRM chưa có kế hoạch tuần tới]]" và đưa việc nhập kế hoạch vào "Việc quản lý nên làm".
   - plan.leave = các ngày PIC NGHỈ PHÉP trong tuần tới: ghi rõ ngày nghỉ (vd. "Nghỉ phép 29/12 đến 31/12"); nghỉ cả tuần thì KHÔNG coi là thiếu kế hoạch.
   - "Việc quản lý nên làm" viết thành các điểm cần CHỐT TRONG BUỔI HỌP (câu hỏi cho Sales, quyết định cần đưa ra).

BLOCK (mọi trường bắt buộc; trường không dùng để rỗng):
- {"type":"p","text":"đoạn văn"} · {"type":"ul","items":["dòng 1","dòng 2"]} · {"type":"sub","text":"Tích cực","tone":"ok"}
- {"type":"table","head":["Cột 1","Cột 2"],"rows":[["…","…"]]} — tối đa 5 cột, 8 dòng; ô ngắn.
Trường tone của block không phải sub: "info"."""



# 24/12/2026 — người dùng chốt QUY CHUẨN BIÊN TẬP (quy_chuan_email.md) cho email báo cáo ngày VÀ câu chữ bản tổng hợp tuần / tháng / quý / họp.
def _std_parts():
    import os as _os, re as _re
    t = open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'quy_chuan_email.md'), encoding='utf-8').read()
    keep = [b for b in _re.split(r'\n(?=## )', t) if _re.match(r'## (I|IV|V)\. ', b)]
    return '\n\n'.join(keep)


SYSTEM += """

QUY CHUẨN CÂU CHỮ (người dùng chốt 24/12/2026 — khi khác quy tắc trên thì theo quy chuẩn này; giữ nguyên cấu trúc lead / headline / stats / sections ở trên):
- Viết dưới góc nhìn quản lý: chọn lọc, không kể lại hết; thứ tự Kết quả → Cơ hội → Vấn đề → Hành động → Tiến độ.
- Mỗi gạch đầu dòng tối đa 1 câu. Không dùng màu chữ [[…]]; in đậm **…** tối đa 3 chỗ cho cả bản của 1 PIC.
- Cơ hội viết "Tên khách hàng: tình trạng / nhu cầu → kết quả hoặc cơ hội tiếp theo"; việc cần làm viết "Khách hàng / vấn đề: hành động (người thực hiện)".

""" + _std_parts()

def _client():
    import anthropic
    return CA.client()


def cost(model, u): return round(CA.usd(model, u), 4)


def write(meta, facts, client=None, system=None, schema=None, effort=None, model=None, prompt=None):
    """meta = {kind, label, team, pic}; facts = dữ kiện 1 PIC ⇒ (dict nhận định, usd, lỗi).
    23/12/2026: system / schema / effort / model / prompt tuỳ chọn — báo cáo hoạt động ngày (daily.py) dùng lời dặn + khung riêng."""
    import anthropic
    client = client or _client()
    model = CA.pick(client, model or MODEL) or SAFE
    if prompt is None:
        prompt = (f"Kỳ: {meta['label']} ({meta['kind']}). Nhóm: {meta['teamName']}. PIC: {meta['pic']}.\n"
                  f"Từ {meta['from']} đến {meta['to']}.\n\nDỮ KIỆN:\n" + json.dumps(facts, ensure_ascii=False))
    kw = dict(model=model, max_tokens=32000,
              system=[{'type': 'text', 'text': system or SYSTEM, 'cache_control': {'type': 'ephemeral'}}],
              output_config={'effort': effort or EFFORT, 'format': {'type': 'json_schema', 'schema': schema or SCHEMA}},
              messages=[{'role': 'user', 'content': prompt}])
    fb = 'haiku' not in model
    for i in range(3):
        try:
            if fb:
                with client.beta.messages.stream(betas=['server-side-fallback-2026-07-01'], fallbacks='default', **kw) as st:
                    m = st.get_final_message()
            else:
                with client.messages.stream(**kw) as st:
                    m = st.get_final_message()
        except anthropic.RateLimitError:
            time.sleep(30 * (i + 1)); continue
        except anthropic.APIStatusError as e:
            if e.status_code in (401, 403): return None, 0, f'khoá API không dùng được ({e.status_code})'
            if e.status_code == 400 and fb: fb = False; continue      # nền tảng không nhận fallbacks ⇒ gửi lại không kèm
            return None, 0, f'API {e.status_code}: ' + str(getattr(e, 'message', '') or e)[:240]   # câu lỗi của API (không có dữ liệu nội bộ)
        except anthropic.APIConnectionError:
            time.sleep(15 * (i + 1)); continue
        except TypeError:
            if fb: fb = False; continue                                # SDK cũ chưa có tham số fallbacks
            raise
        usd = cost(m.model or model, m.usage)
        if m.stop_reason == 'refusal': return None, usd, 'Claude từ chối trả lời'
        if m.stop_reason == 'schema_enforcement_failed' and i < 2: continue   # trả lời sai khung ⇒ hỏi lại
        if m.stop_reason == 'max_tokens': return None, usd, 'trả lời bị cắt (max_tokens)'
        txt = next((b.text for b in m.content if b.type == 'text'), '')
        try:
            return json.loads(txt), usd, ''
        except Exception as e:
            return None, usd, 'JSON lỗi: ' + str(e)[:80]
    return None, 0, 'không gọi được Claude'


def to_render(a):
    """JSON Claude ⇒ dạng của render.py (sections[{title, blocks:[{sub,tone}|{p}|{ul}|{table}]}])"""
    secs = []
    for s in a.get('sections') or []:
        bl = []
        for b in s.get('blocks') or []:
            t = b.get('type')
            if t == 'p' and b.get('text'): bl.append({'p': b['text']})
            elif t == 'ul' and b.get('items'): bl.append({'ul': b['items']})
            elif t == 'sub' and b.get('text'): bl.append({'sub': b['text'], 'tone': b.get('tone') or 'info'})
            elif t == 'table' and b.get('rows'): bl.append({'table': {'head': b.get('head') or [], 'rows': b['rows']}})
        if bl: secs.append({'title': s.get('title') or '', 'blocks': bl})
    return {'lead': a.get('lead', ''), 'headline': a.get('headline', ''),
            'stats': [[x.get('label', ''), x.get('value', ''), x.get('note', '')] for x in a.get('stats') or []], 'sections': secs}
