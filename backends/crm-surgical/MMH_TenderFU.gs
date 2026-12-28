/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH · FOLLOW UP TENDER — theo dõi gói thầu / gói mua sắm (dao, chỉ khâu nhãn khoa, ghim da Manipler, Hook, Micro Forceps) theo địa bàn (web Tender Map, 04/11/2026)
   Chỉ có ở backend CRM Surgical VN. Sheet ẨN "FOLLOW UP TENDER" trong file CRM này (code tự tạo + tự ẩn).

   GHI NỐI TIẾP, KHÔNG BAO GIỜ SỬA / XOÁ DÒNG CŨ: mỗi lần PIC cập nhật 1 gói = 1 dòng mới (cùng "Mã theo dõi", "Lần" + 1)
   ⇒ giữ đủ lịch sử từng bước: Giới thiệu → Lên danh mục → Chốt cấu hình → Ra báo giá → Ra HSMT → Đang chấm thầu
   → Đã trúng / Đã trượt (hoặc Huỷ / dừng). Trạng thái hiện tại = dòng mới nhất của mã đó.

   v1.1 (04/11/2026): bỏ bắt đăng nhập (người cập nhật = tên gõ trên app).
   v1.2 (04/11/2026, người dùng yêu cầu): CHỈ tài khoản email công ty **@manimedicalhanoi.com / @mani.inc** mới XEM và GHI được (fuList / fuSave cần phiên `tk`
   hợp lệ — tfWho_ ở MMH_TripFlow.gs, ký bằng RH_Secret của Training Master, tài khoản đang hoạt động trong RH_Users). Người cập nhật = tên + email trong phiên
   (không còn ô gõ tên). Không phiên / sai miền ⇒ { ok:false, code:'AUTH' }. Không dùng dịch vụ Google mới ⇒ không phải cấp quyền lại.

     GET/POST action=fuMeta                    → { ok, v, stages }
     GET/POST action=fuList  tk                → { ok, v, me, people, stages, cols, rows:[[…]] }  (mọi dòng, cũ → mới)
     POST     action=fuSave  tk rid case? fid hosp prov addr pkg tbmt ptype items[] value stage due note ll
                                               → { ok, rec:[…], cols }
     GET      action=fuCrm   tk hosp prov olds → { ok, acc, alt, visits, cbc, orders }   (v1.3: địa bàn khớp tên + tỉnh trong CRM Surgical)
     GET      action=fuRemind op=dry|run [mail=0] key=<8 ký tự cuối ID Sheet> (hoặc phiên Admin) → kế hoạch / chạy nhắc việc

   v1.3 (04/11/2026, người dùng duyệt đề xuất review Tender Map):
   · NHẮC VIỆC — trigger hằng ngày fuDaily (~08:00, tự cài khi có người mở Theo dõi thầu: fuTick_): gói đang theo dõi (giai đoạn 1–6)
     có mốc dự kiến trong 3 ngày tới / đã quá mốc mà chưa cập nhật ⇒ 1 dòng sheet RH_Notify (Training Master) cho PIC — hiện ở nút "Nhắc tôi" của
     Report Hub / CRM, bấm mở Tender Map đúng cơ sở; gói ≥ 30 ngày chưa cập nhật ⇒ nhắc PIC + trưởng nhóm (ORDER_APPROVERS.surgical), nhắc lại mỗi tuần.
     Đã nhắc ghi ở Script Property FU_REMIND_LOG (không nhắc trùng). Thứ Hai: tổng hợp tuần (v1.13: RH_Notify, gửi trong email sáng mmh.notify) cho từng PIC có gói đang theo dõi + trưởng nhóm.
   v1.3.1 (05/11/2026): sửa v1.2 từ chối nhầm MỌI phiên (phiên chỉ có phần trước @ ⇒ không khớp mẫu miền) ⇒ đăng nhập xong vẫn quay lại ô nhập email.
   v1.4 (05/11/2026): bản đồ hoạt động Sales — fuVisits / fuVisitLog / fuLocSave ở MMH_VisitMap.gs; fuCrm nhận fid (cơ sở đã gắn mã KH trên Tender Map), trả 30 lượt gần nhất kèm bước tiếp theo.
   v1.5 (05/11/2026, người dùng yêu cầu): cơ sở TƯ NHÂN theo dõi mua sắm theo giai đoạn riêng 11 Giới thiệu · 12 Demo · 13 Đề xuất từ chuyên môn · 14 Ký hợp đồng ·
     15 Sử dụng hàng (· 18 Không thành công · 19 Dừng) — cùng sheet FOLLOW UP TENDER, chỉ khác số giai đoạn; nhắc việc / email coi 11–14 là đang theo dõi.
   v1.6 (05/11/2026, người dùng yêu cầu): ĐỊA BÀN PHỤ TRÁCH — Viet Ha = miền Bắc → hết Đà Nẵng, Khang = Quảng Ngãi → miền Nam (FU.TERR, theo tỉnh của cơ sở,
     tên tỉnh mới hoặc cũ). Nhắc việc RH_Notify + email thứ Hai gửi PIC phụ trách địa bàn (fuOwner_), không còn gửi người cập nhật cuối.
     Giai đoạn 14 (tư nhân) = "Ký hợp đồng mua sắm" (cơ sở tư nhân mua theo hợp đồng mua sắm, không qua thầu).
   v1.7 (05/11/2026, người dùng chốt): chia theo TỈNH CŨ — Viet Ha = miền Bắc → hết Đà Nẵng CŨ, Khang = từ Quảng Nam CŨ trở vào (tỉnh Đà Nẵng mới gồm cả 2).
     Cột mới cuối sheet "PIC phụ trách địa bàn" (`own`, app gửi theo tỉnh cũ của cơ sở); dòng cũ / thiếu ⇒ fuTerrOf_ đoán: Đà Nẵng mới + địa chỉ có huyện / thị Quảng Nam cũ
     hoặc toạ độ phía nam vĩ độ FU.QNAM_LAT ⇒ Khang.
   v1.8 (05/11/2026, người dùng yêu cầu): Sales Surgical phụ trách thêm GHIM DA (Manipler), HOOK (Trabeculotomy Hook), MICRO FORCEPS ⇒ loại sản phẩm từng dòng
     `kind` nhận dao · chi · ghim · hook · forcep (FU.KINDS; giá trị lạ ⇒ dao như cũ), cột "Loại sản phẩm" (ptype) tối đa 120 ký tự; email tuần ghi "gói thầu / mua sắm".
   v1.9 (09/11/2026, người dùng yêu cầu — "Follow up by Account"): giai đoạn bán hàng theo file kế hoạch FY68 của NPP:
     1 Chưa tiếp cận · 2 Đã giới thiệu tới chuyên môn · 3 Đang xây cấu hình · 4 Đã gửi báo giá · 5 Đang dự thầu · 7 Đã trúng thầu · 8 Trượt thầu
     · 9 Tạm dừng theo dõi · 10 Không tham dự (số 6 bỏ trống; dòng cũ đọc lại theo tên giai đoạn cũ ⇒ số mới, FU_LEGACY). Sheet đổi tên
     "Follow up by Account · Nhật ký" (vẫn ghi nối tiếp); 2 cột mới "Bắt đầu dự kiến (tháng)" + "Hiệu lực (tháng)" để tính doanh số;
     lưu gói ⇒ cập nhật ngay sheet "Follow up by Account" (MMH_FcAccount.gs ▸ faCaseUpsert_). Action fuFc* = Follow up by Account.
   v1.11 (14/11/2026, người dùng yêu cầu): Khang phụ trách thêm **Manipler (ghim da) khu vực Đà Nẵng cũ** — dao / chỉ khâu Đà Nẵng cũ vẫn Viet Ha.
     Gói ở Đà Nẵng cũ mà MỌI mã là ghim da (`items[].kind = ghim`) ⇒ PIC phụ trách địa bàn = Khang (`fuXtra_`, cả dòng cũ đã ghi Viet Ha) ⇒ nhắc việc / email thứ Hai tới Khang.
     Tender Map v25 + CRM v36.7 cùng luật.
   v1.10 (11/11/2026, người dùng: chống lưu trùng): fuSave gói MỚI ở cơ sở đã có gói cùng số TBMT / gói đang theo dõi cùng loại sản phẩm ⇒ { code:'DUP', case }
     (fuDupOf_); app hỏi "Gộp vào gói có sẵn" (gửi lại với case) hoặc "Vẫn tạo gói mới" (force=1).
   v1.12 (29/11/2026): máy chủ này KHÔNG có quyền tạo lịch ⇒ fuDaily / faSyncTrig chưa từng chạy (Follow up by Account đứng từ 11/11). Training Hub (RH_FuKick.gs,
     trigger hwWarm) gọi fuFcSync mỗi giờ 07–22h + fuRemind op=daily 1 lần / ngày ~08:00; fuDaily chống chạy 2 lần / ngày (Script Property FU_DAY).
   v1.13 (29/11/2026, người dùng: email thầu chỉ gửi từ mmh.notify): tổng hợp thứ Hai KHÔNG email từ máy chủ — ghi RH_Notify (kind week) ⇒
     email sáng "Cập nhật thầu" (Training Hub RH_NotifyMail.gs + workflow tender-digest.yml, hộp thư mmh.notify) và nút "Nhắc tôi".
   · fuCrm — chi tiết cơ sở trên Tender Map hiện dữ liệu CRM Surgical: mã / PIC địa bàn, lượt gặp 12 tháng, người liên hệ (CBC, không SĐT), đơn hàng 12 tháng.
     Cần phiên email công ty như fuList.
   v1.16 (28/12/2026, người dùng: Sales nhận email KHLCNT / mời thầu thì cập nhật được Có thể tham dự · Không tham dự + nguyên nhân ngắn, link mở Tender Map trong Tender Result):
     fuSave nhận join = yes | no · why (nguyên nhân) · jno (số KHLCNT / TBMT được đánh giá) · jk (nhóm sản phẩm: dao,chi,ghim,hook,forcep) — KHÔNG cần mã sản phẩm, chép lại mọi thông tin
     cũ của gói (fuJoinRow_); no ⇒ bước 10 (được cả khi gói đang ở bước 5), yes ⇒ giữ bước 1–5. 4 cột mới ở cuối sheet. MMH_FcAccount.gs đưa trạng thái vào dòng ② ③ của bệnh viện (faJoinApply_)
     ⇒ Không tham dự được trừ khỏi doanh số dự kiến.
   ════════════════════════════════════════════════════════════════════════════════════════ */
var FU = {
  VER: '1.16',
  KINDS: ['dao', 'chi', 'ghim', 'hook', 'forcep'],      /* v1.8 — loại sản phẩm của 1 dòng: dao · chỉ khâu · ghim da · Hook · Micro Forceps */
  MAP_URL: 'https://manimedicalhanoi.github.io/Tender-Result/map/',
  SOON_DAYS: 3, STALE_DAYS: 30, TRIG_V: 'fu1',
  DOMAINS: /@(manimedicalhanoi\.com|mani\.inc)$/i,
  TAB: 'Follow up by Account · Nhật ký', OLD_TAB: 'FOLLOW UP TENDER',
  HDR: ['Thời gian cập nhật', 'Mã theo dõi', 'Lần', 'PIC', 'Email', 'Mã cơ sở', 'Cơ sở y tế', 'Tỉnh / thành', 'Địa chỉ',
        'Tên gói thầu', 'Số TBMT', 'Loại sản phẩm', 'Sản phẩm · SL ước tính', 'Tổng SL', 'Giá trị ước tính (VND)',
        'Bước', 'Giai đoạn', 'Ngày dự kiến', 'Tình hình (ghi chú)', 'Sản phẩm (JSON)', 'Mã yêu cầu', 'Nguồn', 'Toạ độ', 'PIC phụ trách địa bàn',
        'Bắt đầu dự kiến (tháng)', 'Hiệu lực (tháng)', 'Tham dự', 'Nguyên nhân', 'Số gói đánh giá', 'Nhóm sản phẩm đánh giá'],
  COLS: ['at', 'id', 'rev', 'pic', 'mail', 'fid', 'hosp', 'prov', 'addr', 'pkg', 'tbmt', 'ptype', 'itemsTxt', 'qty', 'value',
         'stage', 'stageName', 'due', 'note', 'items', 'rid', 'src', 'll', 'own', 'fcStart', 'fcDur', 'join', 'why', 'jno', 'jk'],
  JOIN: { yes:'Có thể tham dự', no:'Không tham dự' },
  STAGES: ['', 'Chưa tiếp cận', 'Đã giới thiệu tới chuyên môn', 'Đang xây cấu hình', 'Đã gửi báo giá', 'Đang dự thầu', 'Duy trì sau trúng thầu',
           'Đã trúng thầu', 'Trượt thầu', 'Tạm dừng theo dõi', 'Không tham dự',
           /* v1.5 — cơ sở TƯ NHÂN (mua sắm, không qua thầu): 11–15 đang tiến hành → thành công, 18 không thành công, 19 dừng */
           'Giới thiệu', 'Demo', 'Đề xuất từ chuyên môn', 'Ký hợp đồng mua sắm', 'Sử dụng hàng', '', '', 'Không thành công', 'Dừng theo dõi'],
  MAX_ITEMS: 40,
  /* v1.6 — địa bàn phụ trách theo tỉnh (34 tỉnh mới + tên cũ); tỉnh không thuộc danh sách Viet Ha ⇒ Khang */
  TERR_N: 'Viet Ha', TERR_S: 'Khang',
  /* 25/12/2026 — người đi cùng địa bàn (chưa chia lại): nhận cùng thông báo; cột PIC phụ trách địa bàn vẫn ghi người đứng tên. GIỐNG tender-info WTR.MATE */
  MATE: { 'Viet Ha': ['Thang'] },
  TERR_N_PROV: ['Hà Nội', 'Bắc Ninh', 'Bắc Giang', 'Quảng Ninh', 'Hải Phòng', 'Hải Dương', 'Hưng Yên', 'Thái Bình', 'Ninh Bình', 'Nam Định', 'Hà Nam',
    'Cao Bằng', 'Tuyên Quang', 'Hà Giang', 'Lào Cai', 'Yên Bái', 'Thái Nguyên', 'Bắc Kạn', 'Lạng Sơn', 'Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình', 'Hoà Bình',
    'Điện Biên', 'Lai Châu', 'Sơn La', 'Thanh Hóa', 'Thanh Hoá', 'Nghệ An', 'Hà Tĩnh', 'Quảng Trị', 'Quảng Bình', 'Huế', 'Thừa Thiên Huế', 'Đà Nẵng'],
  /* v1.7 — tỉnh Đà Nẵng mới = Đà Nẵng cũ (Viet Ha) + Quảng Nam cũ (Khang): nhận Quảng Nam cũ qua tên huyện / thị trong địa chỉ hoặc toạ độ */
  QNAM_RE: /\b(quang nam|tam ky|hoi an|dien ban|duy xuyen|que son|thang binh|nui thanh|phu ninh|dai loc|nong son|hiep duc|tien phuoc|tra my|phuoc son|nam giang|dong giang|tay giang|chu lai)\b/,
  QNAM_LAT: 15.955
};
/* PIC phụ trách địa bàn ('' nếu không rõ tỉnh). addr / ll chỉ dùng để tách tỉnh Đà Nẵng mới (Đà Nẵng cũ ⇄ Quảng Nam cũ) */
function fuTerrOf_(prov, addr, ll){
  var k = fuPk_(prov); if(!k) return '';
  if(k === 'quangnam') return FU.TERR_S;
  if(k === 'danang'){
    var a = ' ' + String(addr || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ') + ' ';
    if(FU.QNAM_RE.test(a)) return FU.TERR_S;
    var m = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(String(ll || ''));
    if(m && +m[1] > 8 && +m[1] < FU.QNAM_LAT) return FU.TERR_S;
    return FU.TERR_N;
  }
  if(!FU._tn){ FU._tn = {}; FU.TERR_N_PROV.forEach(function(x){ FU._tn[fuPk_(x)] = 1; }); }
  return FU._tn[k] ? FU.TERR_N : FU.TERR_S;
}
function fuMates_(pic){ return pic ? [pic].concat((FU.MATE || {})[pic] || []) : []; }
/* nhân bản thông báo {to,…} cho người đi cùng địa bàn (bỏ trùng) */
function fuMateX_(L, key){
  var seen = {}, out = [];
  (L || []).forEach(function(x){ fuMates_(x.to).forEach(function(p){ var k = p + '|' + (key ? key(x) : JSON.stringify([x.title, x.text, x.line, x.url])); if(seen[k]) return; seen[k] = 1;
    var o = {}; for(var i in x) o[i] = x[i]; o.to = p; out.push(o); }); });
  return out;
}
/* người nhận nhắc việc của 1 gói = PIC phụ trách địa bàn (app ghi sẵn ở cột "PIC phụ trách địa bàn"); không có ⇒ đoán theo tỉnh; không rõ tỉnh ⇒ người cập nhật cuối */
/* v1.11 — phụ trách thêm theo loại sản phẩm: Khang = ghim da (Manipler) ở Đà Nẵng cũ. kinds = mảng loại SP của gói. Trả PIC hoặc '' */
FU.XTRA = [{ pic:'Khang', prov:'danang', terr:'Viet Ha', kind:'ghim' }];
function fuKindsOf_(c){
  var it = c && c.itemsJson; try{ if(typeof it === 'string') it = JSON.parse(it || '[]'); }catch(e){ it = []; }
  it = (Array.isArray(it) ? it : []).map(function(x){ return (x && x.kind) || 'dao'; });
  return it.length || !(c && c.jk) ? it : fuJk_(c.jk);                       /* v1.16: gói chỉ có đánh giá tham dự (chưa nhập mã) ⇒ nhóm sản phẩm của gói thầu */
}
/* v1.16 (28/12/2026, người dùng: Sales nhận email KHLCNT / mời thầu ⇒ chọn Có thể tham dự · Không tham dự + nguyên nhân ngắn, không cần mã sản phẩm)
   join chỉ có nghĩa khi khớp bước: bước 10 = Không tham dự · bước 1–5 = Có thể tham dự · bước khác ⇒ trống (đã có kết quả) */
function fuJk_(v){ return tfS_(v).toLowerCase().split(/[^a-z]+/).filter(function(k, i, a){ return FU.KINDS.indexOf(k) >= 0 && a.indexOf(k) === i; }); }
function fuJoin_(stage, join, why){
  if(stage === 10) return [FU.JOIN.no, join === FU.JOIN.yes ? '' : tfS_(why)];
  if(stage >= 1 && stage <= 5 && join === FU.JOIN.yes) return [join, tfS_(why)];
  return ['', ''];
}
function fuXtra_(prov, addr, ll, kinds){
  if(!kinds || !kinds.length) return '';
  var k = fuPk_(prov), t = fuTerrOf_(prov, addr, ll);
  for(var i = 0; i < FU.XTRA.length; i++){ var x = FU.XTRA[i];
    if(k === x.prov && t === x.terr && kinds.every(function(y){ return y === x.kind; })) return x.pic; }
  return '';
}
function fuOwner_(c){ return fuXtra_(c.prov, c.addr, c.ll, fuKindsOf_(c)) || (c.own && (c.own === FU.TERR_N || c.own === FU.TERR_S) ? c.own : '') || fuTerrOf_(c.prov, c.addr, c.ll) || c.pic; }

function fuRoute_(action, p){
  try{
    if(action === 'fuMeta') return { ok:true, v:FU.VER, stages:FU.STAGES };
    if(action === 'fuList') return fuList_(p);
    if(action === 'fuSave'){ var sv = fuSave_(p); if(sv && sv.ok && !sv.dup && sv.rec && typeof faCaseUpsert_ === 'function'){ try{ faCaseUpsert_(sv.rec[1]); }catch(e){ sv.faErr = String(e && e.message || e); } } return sv; }
    if(action === 'fuFcList') return faList_(p);                  /* MMH_FcAccount.gs — Follow up by Account (dự báo doanh số theo mã) */
    if(action === 'fuFcSave') return faSave_(p);
    if(action === 'fuFcDel') return faDel_(p);
    if(action === 'fuFcSync') return faSyncApi_(p);
    if(action === 'fuFcDiag') return faDiag_(p);
    if(action === 'fuMkPut') return faMkPut_(p);                    /* MMH_FcMuasam.gs — hợp đồng MANI trúng trên muasamcong (bộ dựng kho gửi) */
    if(action === 'fuRevSum') return faRevSum_(p);                  /* MMH_FcRevSum.gs — 4 tầng doanh số cho email / Tender Map (chỉ đọc) */
    if(action === 'fuNews') return fuNews_(p);                    /* MMH_FcNews.gs — gói thầu mới / có kết quả (mục Mới cập nhật) */
    if(action === 'fuRecent') return fuRecent_(p);               /* MMH_FcRecent.gs — cập nhật gần đây (chỉ đọc, khoá file / Admin) */
    if(action === 'fuCrm') return fuCrm_(p);
    if(action === 'fuRemind') return fuRemindApi_(p);
    if(action === 'fuVisits') return fuVisits_(p);                /* MMH_VisitMap.gs — bản đồ hoạt động Sales */
    if(action === 'fuVisitLog') return fuVisitLog_(p);
    if(action === 'fuLocSave') return fuLocSave_(p);
    if(action === 'fuAccDiag') return fuAccDiag_(p);
    if(action === 'fuDupDiag') return fuDupDiag_(p);            /* MMH_VisitDup.gs — báo cáo đi địa bàn lặp / trùng (chỉ đọc, khoá file) */
    if(action === 'fuHospPrice') return hpApi_(p);               /* MMH_HospPrices.gs — giá NPP bán cho bệnh viện (tối đa · tối thiểu công / tư) */
    return { ok:false, error:'Unknown action: ' + action };
  }catch(e){ return { ok:false, error:String(e && e.message || e) }; }
}

/* danh tính: CHỈ phiên email công ty hợp lệ (v1.2). Lỗi ⇒ { err } */
function fuMail_(tk){   /* email trong phiên (phần dữ liệu của tk; chữ ký đã được tfWho_ kiểm) — Training Hub ghi phần trước @ (vd. "mmh.product") */
  try{ var d = tfS_(tk), dot = d.indexOf('.'); return tfS_(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(d.substring(0, dot))).getDataAsString()).e).toLowerCase(); }catch(e){ return ''; }
}
function fuMe_(p){
  var AUTH = 'Theo dõi thầu chỉ dành cho tài khoản email công ty (@manimedicalhanoi.com hoặc @mani.inc) — đăng nhập để xem.';
  if(!tfS_(p && p.tk)) return { err:AUTH };
  var me = null; try{ me = tfWho_(p); }catch(e){ me = { err:String(e && e.message || e) }; }
  if(!me || me.err || !me.pic) return { err:(me && me.err) || AUTH };
  /* v1.3.1 — phiên của Training Hub chỉ ghi PHẦN TRƯỚC @ (rhaToken_: e = u.local) và chỉ cấp cho email công ty (rhAuthStart / rhAuthVerify kiểm HUB.DOMAINS)
     ⇒ chỉ từ chối khi phiên có ghi đủ email mà khác miền công ty (v1.2 từ chối nhầm mọi phiên vì "mmh.product" không có @…) */
  var mail = fuMail_(p.tk);
  if(mail.indexOf('@') >= 0 && !FU.DOMAINS.test(mail)) return { err:AUTH };
  return { pic:me.pic, local:me.local || '', level:me.level || '', admin:!!me.admin, tk:true, mail:mail };
}
/* tên nhân sự đang hoạt động (RH_Users của Training Master) — chỉ tên, không email; đệm 1 giờ */
function fuPeople_(){
  var c = CacheService.getScriptCache(), hit = null;
  try{ hit = c.get('fu_people'); if(hit) return JSON.parse(hit); }catch(e){}
  var out = [];
  try{
    var us = SpreadsheetApp.openById(TF.MASTER_ID).getSheetByName('RH_Users');
    if(us && us.getLastRow() > 1){
      us.getRange(2, 1, us.getLastRow() - 1, 5).getValues().forEach(function(r){
        var n = tfS_(r[1]), active = r[4] === '' || r[4] === true || /^(true|1|x|yes)$/i.test(tfS_(r[4]));
        if(n && active && !/^TEST/i.test(n) && out.indexOf(n) < 0) out.push(n);
      });
    }
    out.sort(function(a, b){ return a.localeCompare(b); });
    c.put('fu_people', JSON.stringify(out), 3600);
  }catch(e){}
  return out;
}

/* v1.9 — dòng cũ: số giai đoạn theo tên giai đoạn cũ ⇒ số mới */
var FU_LEGACY = { 'Giới thiệu sản phẩm':2, 'Lên danh mục':3, 'Chốt cấu hình':3, 'Ra báo giá':4, 'Ra HSMT':5, 'Đang chấm thầu':5, 'Đã trượt thầu':8, 'Huỷ / dừng theo dõi':9 };
function fuSheet_(){
  var book = ss(), sh = book.getSheetByName(FU.TAB);
  if(!sh){ var old = book.getSheetByName(FU.OLD_TAB); if(old){ old.setName(FU.TAB); sh = old; } }
  if(!sh){
    sh = book.insertSheet(FU.TAB);
    sh.getRange(1, 1, 1, FU.HDR.length).setValues([FU.HDR]).setFontWeight('bold').setBackground('#CFE2F3');
    sh.setFrozenRows(1);
  } else {
    if(sh.getMaxColumns() < FU.HDR.length) sh.insertColumnsAfter(sh.getMaxColumns(), FU.HDR.length - sh.getMaxColumns());   /* v1.16: 30 cột, tab cũ chỉ có 26 */
    var h = sh.getRange(1, 1, 1, FU.HDR.length).getValues()[0];
    if(h.some(function(x, i){ return tfS_(x) !== FU.HDR[i]; })) sh.getRange(1, 1, 1, FU.HDR.length).setValues([FU.HDR]).setFontWeight('bold');
  }
  try{ if(!sh.isSheetHidden()) sh.hideSheet(); }catch(e){}
  return sh;
}

function fuRowOut_(r){
  r = r.map(function(v){ return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v; });
  var at = r[0] instanceof Date && !isNaN(r[0]) ? Utilities.formatDate(r[0], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss') : tfS_(r[0]);
  var due = r[17] instanceof Date && !isNaN(r[17]) ? Utilities.formatDate(r[17], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : tfS_(r[17]);
  var nm = tfS_(r[16]), stg = +r[15] || 0;
  if(FU_LEGACY[nm]){ stg = FU_LEGACY[nm]; nm = FU.STAGES[stg]; }
  var fs = r[24] instanceof Date && !isNaN(r[24]) ? Utilities.formatDate(r[24], 'Asia/Ho_Chi_Minh', 'yyyy-MM') : tfS_(r[24]);
  return [at, tfS_(r[1]), +r[2] || 1, tfS_(r[3]), tfS_(r[4]), tfS_(r[5]), tfS_(r[6]), tfS_(r[7]), tfS_(r[8]), tfS_(r[9]), tfS_(r[10]),
          tfS_(r[11]), tfS_(r[12]), +r[13] || 0, +r[14] || 0, stg, nm, due, tfS_(r[18]), tfS_(r[19]), tfS_(r[20]),
          tfS_(r[21]), tfS_(r[22]), tfS_(r[23]), fs, +r[25] || 0].concat(fuJoin_(stg, tfS_(r[26]), r[27]), [tfS_(r[28]), tfS_(r[29])]);
}

function fuList_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', v:FU.VER, error:me.err, stages:FU.STAGES };
  fuTick_(); if(typeof faTick_ === 'function') faTick_();   /* trigger đồng bộ Follow up by Account mỗi giờ (tự tạo lại nếu mất) */
  var sh = fuSheet_(), last = sh.getLastRow(), rows = [];
  if(last >= 2){
    sh.getRange(2, 1, last - 1, FU.HDR.length).getValues().forEach(function(r){ if(tfS_(r[1])) rows.push(fuRowOut_(r)); });
  }
  return { ok:true, v:FU.VER, me:{ pic:me.pic, local:me.local, level:me.level, admin:!!me.admin, tk:me.tk }, people:fuPeople_(), stages:FU.STAGES, cols:FU.COLS, rows:rows };
}

/* chuỗi bắt đầu bằng = + - @ ⇒ thêm ' để Sheet không hiểu thành công thức */
function fuTxt_(v, max){ var s = tfS_(v).replace(/\r\n?/g, '\n'); if(max && s.length > max) s = s.slice(0, max); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function fuNum_(v){ var n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; }

/* v1.8 — loại sản phẩm 1 dòng: dao · chi · ghim · hook · forcep (giá trị lạ / trống ⇒ dao như bản cũ) */
function fuKind_(k){
  k = tfS_(k).toLowerCase();
  if(FU.KINDS.indexOf(k) >= 0) return k;
  return /^chi/.test(k) ? 'chi' : 'dao';
}
var FU_AUTO_ST = [5, 7, 8];   // v1.14: giai đoạn chỉ hệ thống ghi (MMH_TenderAuto.gs)
function fuSave_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var hosp = tfS_(p.hosp), stage = parseInt(p.stage, 10) || 0, jn = FU.JOIN[tfS_(p.join)] ? tfS_(p.join) : '';
  if(!hosp) return { ok:false, error:'Chưa chọn cơ sở y tế.' };
  if(jn === 'no' && !tfS_(p.why) && !tfS_(p.note)) return { ok:false, error:'Chọn nguyên nhân không tham dự.' };
  if(jn) stage = jn === 'no' ? 10 : (stage >= 1 && stage <= 5 ? stage : 1);
  if(!(stage >= 1 && stage < FU.STAGES.length && FU.STAGES[stage])) return { ok:false, error:'Chưa chọn giai đoạn của gói thầu.' };
  var items = p.items;
  if(typeof items === 'string'){ try{ items = JSON.parse(items); }catch(e){ items = []; } }
  items = (Array.isArray(items) ? items : []).slice(0, FU.MAX_ITEMS).map(function(it){
    return { code:tfS_(it && it.code).slice(0, 40), qty:fuNum_(it && it.qty), kind:fuKind_(it && it.kind), name:tfS_(it && it.name).slice(0, 80) };
  }).filter(function(it){ return it.code; });
  var due = tfIso_(p.due);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = fuSheet_(), last = sh.getLastRow(), id = tfS_(p['case']), rev = 1, prevSt = 0, pv = null;
    var rid = tfS_(p.rid).slice(0, 80);
    if(last >= 2){
      var V = sh.getRange(2, 1, last - 1, FU.HDR.length).getValues();
      if(jn && !id) id = fuSameNo_(V, p);                                      /* v1.16: gói này đã có đánh giá / đang theo dõi ⇒ ghi tiếp vào đúng gói đó */
      for(var i = 0; i < V.length; i++){
        if(rid && tfS_(V[i][20]) === rid) return { ok:true, dup:true, rec:fuRowOut_(V[i]), cols:FU.COLS };   /* gửi lại cùng mã yêu cầu */
        if(id && tfS_(V[i][1]) === id && (+V[i][2] || 1) + 1 > rev){ rev = (+V[i][2] || 1) + 1; prevSt = +V[i][15] || 0; pv = V[i]; }
      }
      if(id && rev === 1) return { ok:false, error:'Không tìm thấy gói đang theo dõi ' + id + '.' };
      /* v1.10 (11/11/2026, người dùng: chống lưu trùng dữ liệu) — gói MỚI ở cơ sở đã có gói cùng số TBMT, hoặc gói đang theo dõi cùng loại sản phẩm
         ⇒ DUP (app hỏi: gộp vào gói có sẵn / vẫn tạo gói mới — force=1). App đã báo ngay khi chọn cơ sở; đây là lưới chặn khi 2 người nhập cùng lúc. */
      if(jn === 'yes' && !(parseInt(p.stage, 10) > 0) && prevSt >= 1 && prevSt <= 5) stage = prevSt;
      if(!id && !jn && String(p.force || '') !== '1'){ var dp = fuDupOf_(V, p, hosp, items); if(dp) return dp; }
    } else if(id) return { ok:false, error:'Không tìm thấy gói đang theo dõi ' + id + '.' };
    /* v1.14 (01/12/2026, người dùng: "bỏ phần Sales tự nhập tiến độ từ giao hồ sơ / mở thầu / kết quả — hệ thống tự đọc và cập nhật"):
       Đang dự thầu (5) · Đã trúng (7) · Trượt (8) CHỈ do Theo dõi thầu tự cập nhật (MMH_TenderAuto.gs). Sales giữ nguyên giai đoạn đó khi cập nhật ghi chú được. */
    if(FU_AUTO_ST.indexOf(stage) >= 0 && stage !== prevSt && !(stage === 5 && /^IB\d{8,}/i.test(tfS_(p.tbmt).replace(/\s+/g, ''))))   // đã có số TBMT ⇒ Đang dự thầu được
      return { ok:false, code:'AUTO_STAGE', error:'Giai đoạn "' + FU.STAGES[stage] + '" do hệ thống tự cập nhật khi có thông báo mời thầu / mở thầu / kết quả. Nhập số TBMT (nếu có) để hệ thống khớp nhanh hơn.' };
    /* v1.15 (05/12/2026, người dùng: bước "Duy trì" sau kết quả — Sales ghi phản hồi sử dụng, nhu cầu thêm): bước 6 chỉ khi gói KHÔNG còn ở giai đoạn thầu 1–5
       (đã trúng / đang cung cấp / gói mới ghi thẳng bước duy trì) — gói đang dự thầu chờ kết quả do hệ thống chuyển 7 / 8 trước. */
    if(stage === 6 && prevSt >= 1 && prevSt <= 5)
      return { ok:false, code:'KEEP_STAGE', error:'Bước "Duy trì" mở sau khi gói có kết quả trúng thầu. Gói này đang ở bước "' + FU.STAGES[prevSt] + '".' };
    if(!id) id = 'FU' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMdd') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var jo = fuJoin_(stage, jn ? FU.JOIN[jn] : tfS_(pv && pv[26]), jn ? p.why : pv && pv[27]);
    var jx = [fuTxt_(jo[0], 40), fuTxt_(jo[1], 200), fuTxt_(tfS_(jn && p.jno) || tfS_(pv && pv[28]), 40), fuJk_(jn && p.jk ? p.jk : pv && pv[29]).join(',')];
    if(jn){
      if(prevSt >= 6 && prevSt <= 8) return { ok:false, code:'HAS_RESULT', error:'Gói này đã có kết quả ("' + FU.STAGES[prevSt] + '"), không cập nhật tham dự được nữa.' };
      return fuJoinRow_(sh, me, p, pv, { id:id, rev:rev, stage:stage, rid:rid, hosp:hosp, jx:jx });
    }
    var qty = items.reduce(function(a, it){ return a + it.qty; }, 0);
    var txt = items.map(function(it){ return it.code + ' × ' + (it.qty || '?'); }).join('; ');
    var row = [new Date(), id, rev, fuTxt_(me.pic, 60), me.local, fuTxt_(p.fid, 40), fuTxt_(hosp, 200), fuTxt_(p.prov, 60), fuTxt_(p.addr, 300),
      fuTxt_(p.pkg, 300), fuTxt_(p.tbmt, 60), fuTxt_(p.ptype, 120), fuTxt_(txt, 2000), qty, fuNum_(p.value), stage, FU.STAGES[stage],
      due, fuTxt_(p.note, 3000), JSON.stringify(items), rid, fuTxt_(p.src || 'Tender Map', 40), fuTxt_(p.ll, 40),
      fuTxt_(fuXtra_(p.prov, p.addr, p.ll, items.map(function(it){ return it.kind || 'dao'; })) || ((p.own === FU.TERR_N || p.own === FU.TERR_S) ? p.own : fuTerrOf_(p.prov, p.addr, p.ll)), 40),
      (/^\d{4}-\d{2}/.test(tfS_(p.start)) ? tfS_(p.start).slice(0, 7) : ''), Math.max(0, Math.min(60, parseInt(p.dur, 10) || 0))].concat(jx);
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    return { ok:true, rec:fuRowOut_(row), cols:FU.COLS };
  } finally { lock.releaseLock(); }
}
/* v1.16 — 1 lần cập nhật tham dự: chép lần trước của gói (sản phẩm, mốc, giá trị, ghi chú giữ nguyên), chỉ đổi bước + tham dự + nguyên nhân; ghi chú mới đứng trước ghi chú cũ */
function fuJoinRow_(sh, me, p, pv, o){
  pv = pv ? fuRowOut_(pv) : null;                                             /* ngày ⇒ chữ yyyy-MM-dd / yyyy-MM (không ghi lại đối tượng Date) */
  var keep = function(i, v){ var x = pv ? tfS_(pv[i]) : ''; return x ? fuTxt_(x) : (v == null ? '' : v); };
  var ib = /^IB\d{8,}/i.exec(tfS_(p.tbmt).replace(/\s+/g, '')), kd = fuJk_(o.jx[3]), nt = tfS_(p.note).slice(0, 1000), old = tfS_(pv && pv[18]);
  var own = fuXtra_(p.prov, p.addr, p.ll, kd) || ((p.own === FU.TERR_N || p.own === FU.TERR_S) ? p.own : fuTerrOf_(p.prov, p.addr, p.ll));
  var id = o.id || 'FU' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMdd') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  var row = [new Date(), id, o.rev, fuTxt_(me.pic, 60), me.local, keep(5, fuTxt_(p.fid, 40)), keep(6, fuTxt_(o.hosp, 200)), keep(7, fuTxt_(p.prov, 60)), keep(8, fuTxt_(p.addr, 300)),
    fuTxt_(tfS_(p.pkg) || tfS_(pv && pv[9]), 300), ib ? ib[0].toUpperCase() : keep(10), keep(11, fuTxt_(p.ptype, 120)), keep(12), pv ? +pv[13] || 0 : 0, pv ? +pv[14] || 0 : 0, o.stage, FU.STAGES[o.stage],
    keep(17, tfIso_(p.due)), fuTxt_([nt, old].filter(function(x, i, a){ return x && a.indexOf(x) === i; }).join(' | '), 3000), tfS_(pv && pv[19]) || '[]', o.rid, fuTxt_(p.src || 'Tender Map', 40), keep(22, fuTxt_(p.ll, 40)),
    keep(23, fuTxt_(own, 40)), keep(24), pv ? +pv[25] || 0 : 0].concat(o.jx);
  sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  return { ok:true, rec:fuRowOut_(row), cols:FU.COLS };
}
/* gói theo dõi có cùng số (TBMT hoặc số KHLCNT đã đánh giá) ⇒ mã theo dõi; cùng số mà khác cơ sở ⇒ không nhận */
function fuSameNo_(V, p){
  var no = tfS_(p.jno || p.tbmt).replace(/\s+/g, '').toUpperCase().replace(/-\d{1,2}$/, ''), last = {}, hit = '', hk = fuNk_(p.hosp);
  if(!/^[A-Z]{2}\d{8,}$/.test(no)) return '';
  V.forEach(function(r){ var c = tfS_(r[1]); if(c && (!last[c] || (+r[2] || 1) >= (+last[c][2] || 1))) last[c] = r; });
  Object.keys(last).forEach(function(c){ var r = last[c], n = function(v){ return tfS_(v).replace(/\s+/g, '').toUpperCase().replace(/-\d{1,2}$/, ''); };
    if(!/^TEST/i.test(tfS_(r[3])) && (n(r[10]) === no || n(r[28]) === no) && ((tfS_(p.fid) && tfS_(r[5]) === tfS_(p.fid)) || fuNk_(r[6]) === hk)) hit = c; });
  return hit;
}

/* gói có sẵn trùng với gói mới: cùng cơ sở (mã danh mục fid, hoặc tên chuẩn hoá + tỉnh) và (cùng số TBMT, hoặc đang theo dõi cùng loại sản phẩm) */
function fuDupOf_(V, p, hosp, items){
  var last = {}, fid = tfS_(p.fid), hk = fuNk_(hosp), pk = fuPk_(p.prov), tb = tfS_(p.tbmt).replace(/\s+/g, '').toUpperCase(), kinds = {};
  items.forEach(function(it){ kinds[it.kind || 'dao'] = 1; }); if(!Object.keys(kinds).length) kinds.dao = 1;
  V.forEach(function(r){ var cid = tfS_(r[1]); if(!cid) return; if(!last[cid] || (+r[2] || 1) >= (+last[cid][2] || 1)) last[cid] = r; });
  var hit = null;
  Object.keys(last).forEach(function(cid){
    if(hit) return; var r = last[cid];
    if(/^TEST/i.test(tfS_(r[3]))) return;
    var same = (fid && tfS_(r[5]) === fid) || (fuNk_(r[6]) === hk && (!pk || fuPk_(r[7]) === pk)); if(!same) return;
    var rtb = tfS_(r[10]).replace(/\s+/g, '').toUpperCase(), rk = {};
    try{ (JSON.parse(tfS_(r[19]) || '[]') || []).forEach(function(it){ rk[(it && it.kind) || 'dao'] = 1; }); }catch(e){}
    if(!Object.keys(rk).length) fuJk_(r[29]).forEach(function(k){ rk[k] = 1; });
    if(!Object.keys(rk).length) rk.dao = 1;
    var ov = Object.keys(kinds).some(function(k){ return rk[k]; });
    if((tb && rtb === tb) || (ov && fuOpen_(+r[15] || 0))) hit = r;
  });
  if(!hit) return null;
  var at = hit[0] instanceof Date ? Utilities.formatDate(hit[0], 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy') : tfS_(hit[0]).slice(0, 10);
  return { ok:false, code:'DUP', 'case':tfS_(hit[1]), stageName:tfS_(hit[16]), pkg:tfS_(hit[9]), pic:tfS_(hit[3]),
    error:'Cơ sở này đã có gói đang theo dõi: ' + (tfS_(hit[9]) || tfS_(hit[1])) + ' · ' + tfS_(hit[16]) + ' (cập nhật ' + at + ' bởi ' + tfS_(hit[3]) + '). Gộp cập nhật vào gói đó, hoặc chọn "Vẫn tạo gói mới".' };
}

/* ═════════════ v1.3 — NHẮC VIỆC (RH_Notify + email thứ Hai) ═════════════ */
/* giai đoạn đang theo dõi: thầu công lập 1–6, mua sắm tư nhân 11–14 */
function fuOpen_(st){ return (st >= 1 && st <= 6) || (st >= 11 && st <= 14); }
function fuToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function fuAddDays_(iso, n){ var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function fuDays_(a, b){ var x = new Date(String(a).slice(0, 10) + 'T00:00:00'), y = new Date(String(b).slice(0, 10) + 'T00:00:00'); return (isNaN(x) || isNaN(y)) ? 0 : Math.round((y - x) / 864e5); }
function fuD2_(iso){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
function fuH_(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
/* gói = các dòng cùng Mã theo dõi; trạng thái = dòng mới nhất (Lần lớn nhất) */
function fuCases_(){
  var sh = fuSheet_(), last = sh.getLastRow(); if(last < 2) return [];
  var by = {}, order = [];
  sh.getRange(2, 1, last - 1, FU.HDR.length).getValues().forEach(function(r){
    var o = fuRowOut_(r), id = o[1]; if(!id) return;
    var c = by[id]; if(!c){ c = by[id] = { first:o, last:o, raw:tfS_(r[16]), jraw:tfS_(r[26]) }; order.push(id); }
    if((+o[2] || 1) >= (+c.last[2] || 1)){ c.last = o; c.raw = tfS_(r[16]); c.jraw = tfS_(r[26]); }
  });
  return order.map(function(id){ var L = by[id].last;
    return { id:id, at:L[0], first:by[id].first[0], pic:L[3], fid:L[5], hosp:L[6], prov:L[7], addr:L[8], pkg:L[9], tbmt:L[10], stage:+L[15] || 0, stageName:L[16], due:L[17], note:L[18], items:L[12], itemsJson:L[19], ll:L[22], own:L[23],
      start:L[24] || '', dur:+L[25] || 0, stageNameRaw:by[id].raw, join:L[26] || '', why:L[27] || '', jno:L[28] || '', jk:L[29] || '', jraw:by[id].jraw }; });
}
function fuLink_(c){ return FU.MAP_URL + '?v=fu#' + encodeURIComponent(c.prov) + '/' + encodeURIComponent(c.hosp); }
function fuMgrs_(){ try{ return (typeof ORDER_APPROVERS !== 'undefined' && ORDER_APPROVERS.surgical) ? ORDER_APPROVERS.surgical.slice() : []; }catch(e){ return []; } }
function fuLogGet_(){ try{ return JSON.parse(PropertiesService.getScriptProperties().getProperty('FU_REMIND_LOG') || '{}') || {}; }catch(e){ return {}; } }
function fuLogPut_(log){
  var t = fuToday_(), keys = Object.keys(log).filter(function(k){ return fuDays_(log[k], t) <= 60; }).sort(function(a, b){ return log[b] < log[a] ? -1 : 1; }).slice(0, 220), o = {};
  keys.forEach(function(k){ o[k] = log[k]; });
  try{ PropertiesService.getScriptProperties().setProperty('FU_REMIND_LOG', JSON.stringify(o)); }catch(e){}
}
/* kế hoạch nhắc của hôm nay: [{key, to, c, title, text}] — chưa nhắc (theo FU_REMIND_LOG) */
function fuPlan_(today){
  var t = today || fuToday_(), soon = fuAddDays_(t, FU.SOON_DAYS), log = fuLogGet_(), out = [], mg = fuMgrs_();
  fuCases_().forEach(function(c){
    if(!fuOpen_(c.stage) || /^TEST/i.test(c.pic)) return;
    var at = String(c.at).slice(0, 10), age = fuDays_(at, t), what = c.stageName + ' · ' + (c.pkg || c.id), own = fuOwner_(c);
    if(c.due && c.due <= soon && c.due >= at){                                     /* mốc sắp tới / đã qua mà chưa cập nhật sau mốc */
      var k = c.id + '|due|' + c.due;
      if(!log[k]) out.push({ key:k, to:own, c:c, title:(c.due < t ? 'Quá mốc dự kiến ' : 'Sắp tới mốc ') + fuD2_(c.due) + ' · ' + c.hosp,
        text:what + (c.note ? ' — ' + c.note.slice(0, 220) : '') + '\nCập nhật giai đoạn trên Tender Map ▸ Theo dõi thầu.' });
    }
    if(age >= FU.STALE_DAYS){                                                       /* lâu chưa cập nhật: nhắc lại mỗi 7 ngày */
      var k2 = c.id + '|stale|' + Math.floor(age / 7);
      if(!log[k2]){
        out.push({ key:k2, to:own, c:c, title:age + ' ngày chưa cập nhật gói theo dõi · ' + c.hosp, text:what + '\nLần cập nhật cuối ' + fuD2_(at) + ' — ghi tình hình mới hoặc chuyển "Huỷ / dừng theo dõi".' });
        mg.forEach(function(m){ if(String(m).toLowerCase() !== String(own).toLowerCase()) out.push({ key:k2 + '|' + m, to:m, c:c, title:'Gói theo dõi ' + age + ' ngày chưa cập nhật · ' + c.hosp, text:'PIC ' + own + ' · ' + what + ' · cập nhật cuối ' + fuD2_(at) }); });
      }
    }
  });
  return out;
}
/* ghi thông báo vào RH_Notify (Training Master) — cùng cột với app Sự kiện MKT; App = "Theo dõi thầu" (nút "Nhắc tôi" hiện thẳng tên này) */
function fuNotify_(plan){
  if(!plan.length) return 0;
  plan = fuMateX_(plan);
  var HDR = ['Id', 'At', 'To', 'App', 'Kind', 'Title', 'Text', 'Url', 'By', 'EventId', 'TaskId', 'SeenAt'], now = new Date();
  var rows = plan.map(function(x){ return ['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), now, x.to, 'Theo dõi thầu', 'remind', x.title.slice(0, 300), String(x.text || '').slice(0, 900), fuLink_(x.c), 'Tender Map', '', x.c.id, '']; });
  var book = SpreadsheetApp.openById(TF.MASTER_ID), sh = book.getSheetByName('RH_Notify');
  if(!sh){ sh = book.insertSheet('RH_Notify'); sh.getRange(1, 1, 1, HDR.length).setValues([HDR]).setFontWeight('bold'); sh.setFrozenRows(1); }
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, HDR.length).setValues(rows);
  return rows.length;
}
/* email PIC theo tên (RH_Users: A email, B tên, E đang hoạt động) */
function fuMailOf_(){
  var m = {};
  try{
    var us = SpreadsheetApp.openById(TF.MASTER_ID).getSheetByName('RH_Users');
    us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 5).getValues().forEach(function(r){
      var n = tfS_(r[1]), em = tfS_(r[0]).toLowerCase(), act = r[4] === '' || r[4] === true || /^(true|1|x|yes)$/i.test(tfS_(r[4]));
      if(!n || !em || !act || /^TEST/i.test(n)) return; if(em.indexOf('@') < 0) em += '@manimedicalhanoi.com'; m[n.toLowerCase()] = em;
    });
  }catch(e){}
  return m;
}
/* thứ Hai: tổng hợp tuần các gói đang theo dõi ⇒ RH_Notify (kind week) cho từng PIC phụ trách địa bàn + trưởng nhóm.
   v1.13 (29/11/2026, người dùng: email thầu chỉ gửi từ mmh.notify): KHÔNG email từ máy chủ nữa — nội dung vào email sáng "Cập nhật thầu"
   (Training Hub RH_NotifyMail.gs ⇒ workflow tender-digest.yml gửi bằng mmh.notify) và nút "Nhắc tôi". */
function fuWeekly_(dry){
  var t = fuToday_(), open = fuCases_().filter(function(c){ return fuOpen_(c.stage) && !/^TEST/i.test(c.pic); });
  if(!open.length) return { sent:0, pics:0 };
  var by = {}, rows = [], now = new Date(), url = FU.MAP_URL + '?v=fu';
  open.forEach(function(c){ var o = fuOwner_(c); (by[o] = by[o] || []).push(c); });          /* v1.6: theo PIC phụ trách địa bàn */
  var sortL = function(L){ return L.sort(function(a, b){ return String(a.due || '9999').localeCompare(String(b.due || '9999')) || a.stage - b.stage; }); };
  var isStale = function(c){ return fuDays_(String(c.at).slice(0, 10), t) >= FU.STALE_DAYS; };
  var line = function(c){ var at = String(c.at).slice(0, 10), age = fuDays_(at, t);
    return '• ' + c.hosp + ' · ' + c.stageName + (c.due ? ' · mốc ' + fuD2_(c.due) : '') + ' · cập nhật ' + fuD2_(at) + (age >= FU.STALE_DAYS ? ' (' + age + ' ngày)' : ''); };
  var row = function(to0, title, text){ fuMates_(to0).forEach(function(to){ rows.push(['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), now, to, 'Theo dõi thầu', 'week', title.slice(0, 300), text.slice(0, 900), url, 'Tender Map', '', '', '']); }); };
  Object.keys(by).forEach(function(pic){
    var L = sortL(by[pic]), st = L.filter(isStale).length;
    row(pic, 'Tuần ' + fuD2_(t) + ': ' + L.length + ' gói đang theo dõi' + (st ? ' · ' + st + ' gói ≥ ' + FU.STALE_DAYS + ' ngày chưa cập nhật' : ''),
      L.slice(0, 14).map(line).join('\n') + (L.length > 14 ? '\n… và ' + (L.length - 14) + ' gói khác' : ''));
  });
  var mg = fuMgrs_().filter(function(m){ return !by[m]; });
  if(mg.length){
    var st = open.filter(isStale).length;
    var txt = Object.keys(by).sort().map(function(pic){ var L = by[pic], s2 = L.filter(isStale).length; return '• ' + pic + ': ' + L.length + ' gói' + (s2 ? ' · ' + s2 + ' gói ≥ ' + FU.STALE_DAYS + ' ngày chưa cập nhật' : ''); }).join('\n');
    mg.forEach(function(m){ row(m, 'Tổng hợp theo dõi thầu tuần ' + fuD2_(t) + ': ' + open.length + ' gói · ' + st + ' gói ≥ ' + FU.STALE_DAYS + ' ngày chưa cập nhật', txt); });
  }
  if(!dry && rows.length){
    var sh = SpreadsheetApp.openById(TF.MASTER_ID).getSheetByName('RH_Notify');
    if(sh) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 12).setValues(rows);
  }
  return { sent:rows.length, pics:Object.keys(by).length, via:'RH_Notify' };
}
/* trigger hằng ngày (~07:00, Training Hub RH_FuKick.gs): nhắc vào RH_Notify; thứ Hai thêm tổng hợp tuần (RH_Notify) */
function fuDaily(){
  var lock = LockService.getScriptLock(); if(!lock.tryLock(20000)) return { busy:true };
  try{
    var t = fuToday_(); if(new Date(t + 'T00:00:00').getDay() === 0) return { skip:'Chủ nhật' };          /* Chủ nhật nghỉ */
    var P0 = PropertiesService.getScriptProperties(); if(P0.getProperty('FU_DAY') === t) return { skip:'đã chạy hôm nay' };   /* v1.12: trigger + Training Hub không chạy trùng */
    P0.setProperty('FU_DAY', t);
    var plan = fuPlan_(t), log = fuLogGet_(), n = 0;
    try{ n = fuNotify_(plan); plan.forEach(function(x){ log[x.key] = t; }); fuLogPut_(log); }catch(e){ Logger.log('fuDaily notify: ' + e.message); }
    var dg = null; try{ if(typeof faNewsDigest_ === 'function') dg = faNewsDigest_(); }catch(e){ Logger.log('fuDaily news: ' + e.message); }   /* MMH_FcNews.gs — tóm tắt gói mới theo địa bàn */
    var w = null;
    if(new Date(t + 'T00:00:00').getDay() === 1 && PropertiesService.getScriptProperties().getProperty('FU_WEEK') !== t){
      w = fuWeekly_(false); PropertiesService.getScriptProperties().setProperty('FU_WEEK', t);
    }
    var res = { at:new Date().toISOString(), notify:n, weekly:w, news:dg };
    PropertiesService.getScriptProperties().setProperty('FU_LAST', JSON.stringify(res));
    return res;
  } finally { lock.releaseLock(); }
}
/* tự cài trigger fuDaily (1 lần / phiên bản TRIG_V) — gọi khi có người mở Theo dõi thầu */
function fuTick_(){
  try{
    var P = PropertiesService.getScriptProperties(); if(P.getProperty('FU_TRIG') === FU.TRIG_V) return;
    ScriptApp.getProjectTriggers().forEach(function(tr){ if(tr.getHandlerFunction() === 'fuDaily') ScriptApp.deleteTrigger(tr); });
    ScriptApp.newTrigger('fuDaily').timeBased().everyDays(1).atHour(8).inTimezone('Asia/Ho_Chi_Minh').create();
    P.setProperty('FU_TRIG', FU.TRIG_V);
  }catch(e){ Logger.log('fuTick_: ' + e.message); }
}
/* thử / chạy tay: action=fuRemind op=dry|run|week [mail=0] key=<8 ký tự cuối ID Sheet> hoặc phiên Admin */
function fuRemindApi_(p){
  var okKey = tfS_(p.key) && tfS_(p.key) === String(ssReal_().getId()).slice(-8);
  if(!okKey){ var me = fuMe_(p); if(me.err || !me.admin) return { ok:false, code:'AUTH', error:'Cần khoá file hoặc phiên Admin.' }; }
  var op = tfS_(p.op) || 'dry', plan = fuPlan_(tfIso_(p.today) || '');
  var info = { trigger:PropertiesService.getScriptProperties().getProperty('FU_TRIG') || '', last:PropertiesService.getScriptProperties().getProperty('FU_LAST') || '', cases:fuCases_().length };
  if(op === 'dry') return { ok:true, v:FU.VER, op:op, info:info, plan:plan.map(function(x){ return { to:x.to, title:x.title }; }), weekly:fuWeekly_(true) };
  if(op === 'tick'){ PropertiesService.getScriptProperties().deleteProperty('FU_TRIG'); fuTick_(); return { ok:true, trigger:PropertiesService.getScriptProperties().getProperty('FU_TRIG') }; }
  if(op === 'week') return { ok:true, weekly:fuWeekly_(tfS_(p.mail) === '0') };
  /* v1.12 (29/11/2026) — máy chủ này không có quyền tạo lịch ⇒ Training Hub (RH_FuKick.gs, trigger hwWarm) gọi op=daily 1 lần / ngày ~08:00 thay cho trigger fuDaily */
  if(op === 'daily'){ var r0 = fuDaily(); return { ok:true, op:op, daily:r0 || null, last:PropertiesService.getScriptProperties().getProperty('FU_LAST') || '' }; }
  var n = fuNotify_(plan), log = fuLogGet_(), t = fuToday_(); plan.forEach(function(x){ log[x.key] = t; }); fuLogPut_(log);
  return { ok:true, op:op, notified:n };
}

/* ═════════════ v1.3 — fuCrm: dữ liệu CRM Surgical của 1 cơ sở (Tender Map ▸ chi tiết cơ sở) ═════════════ */
function fuNk_(s){
  var k = ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ') + ' ';
  for(var i = 0; i < 2; i++) k = k.replace(/ bvdk /g, ' benh vien da khoa ').replace(/ bv /g, ' benh vien ').replace(/ ttyt /g, ' trung tam y te ').replace(/ dk /g, ' da khoa ')
    .replace(/ tw /g, ' trung uong ').replace(/ tp /g, ' thanh pho ').replace(/ hcm /g, ' ho chi minh ').replace(/ (tinh|thanh pho) /g, ' ');
  return k.replace(/\s+/g, '');
}
function fuPk_(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '').replace(/^(thanhpho|tp|tinh)/, '').replace(/^(hcm|tphcm|saigon)$/, 'hochiminh'); }
function fuCrm_(p){
  var me = fuMe_(p);
  if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var hosp = tfS_(p.hosp), key = fuNk_(hosp); if(key.length < 6) return { ok:false, error:'Thiếu tên cơ sở.' };
  var provs = [tfS_(p.prov)].concat(tfS_(p.olds).split('|')).map(fuPk_).filter(Boolean);
  var ck = 'fucrm|' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key + '|' + provs.join(','))).slice(0, 22), C = CacheService.getScriptCache();
  try{ var hit = C.get(ck); if(hit) return JSON.parse(hit); }catch(e){}
  var okProv = function(pv){ var k = fuPk_(pv); return !k || provs.indexOf(k) >= 0; };
  var cand = customerIndex().map(function(c){ var k = fuNk_(c.name), sc = 0;
      if(k === key) sc = 3; else if(k.length >= 10 && key.length >= 10 && (k.indexOf(key) >= 0 || key.indexOf(k) >= 0) && Math.min(k.length, key.length) / Math.max(k.length, key.length) >= 0.75) sc = 2;
      return { c:c, sc:sc + (fuPk_(c.province) && provs.indexOf(fuPk_(c.province)) >= 0 ? 0.5 : 0) }; })
    .filter(function(x){ return x.sc >= 2 && okProv(x.c.province); }).sort(function(a, b){ return b.sc - a.sc; });
  /* v1.4 — mã KH đã được gắn với cơ sở này trên Tender Map (sheet TENDER MAP · VỊ TRÍ ĐỊA BÀN) ⇒ ưu tiên tuyệt đối */
  var fid = tfS_(p.fid);
  if(fid && typeof vmLocs_ === 'function'){
    var L = vmLocs_(), linked = Object.keys(L).filter(function(c){ return L[c][2] === fid; });
    if(linked.length){ var ci = customerIndex(); cand = linked.map(function(c){ return { c:ci.filter(function(x){ return x.code === c; })[0], sc:9 }; }).filter(function(x){ return x.c; }).concat(cand.filter(function(x){ return linked.indexOf(x.c.code) < 0; })); }
  }
  var out = { ok:true, v:FU.VER, acc:null, alt:0 };
  if(cand.length){
    var acc = cand[0].c, ak = fuNk_(acc.name), since = Utilities.formatDate(new Date(Date.now() - 365 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    out.acc = { code:acc.code, name:acc.name, type:acc.type, province:acc.province, area:acc.area, pic:acc.pic }; out.alt = cand.length - 1;
    var vis = readTab('weekly').filter(function(r){ var a = parseCheckName(S(r.account)); return fuNk_(a.name || r.account) === ak && okProv(a.province || r.province); })
      .map(function(r){ return { d:d2s(r.start), pic:S(r.pic), act:S(r.typeAction), st:S(r.status), res:S(r.result).slice(0, 600), fb:S(r.feedback).slice(0, 200), next:S(r.nextAction).slice(0, 200) }; })
      .filter(function(v){ return v.d && v.d <= fuToday_(); }).sort(function(a, b){ return a.d < b.d ? 1 : -1; });
    var v12 = vis.filter(function(v){ return v.d >= since; }), done = v12.filter(function(v){ return /^complete/i.test(v.st); }).length;
    out.visits = { n12:v12.length, done12:done, total:vis.length, last:vis.slice(0, 30) };
    out.cbc = readTab('cbc').filter(function(r){ return S(r.code) === acc.code; }).slice(0, 15)
      .map(function(r){ return { name:S(r.contact), title:S(r.jobTitle), spec:S(r.specialize), role:S(r.role), inf:S(r.influence) }; }).filter(function(x){ return x.name; });
    var ords = readTab('order').filter(function(r){ return (S(r.code) === acc.code || fuNk_(r.name) === ak) && d2s(r.day) >= since; }), nos = {}, amt = 0, pr = {}, lastD = '';
    ords.forEach(function(r){ nos[S(r.orderNo) || (d2s(r.day) + '|' + S(r.pic))] = 1; amt += num(r.amount); var k = S(r.ptype) || S(r.detail).slice(0, 40) || '—'; pr[k] = (pr[k] || 0) + num(r.qty); if(d2s(r.day) > lastD) lastD = d2s(r.day); });
    out.orders = { n:Object.keys(nos).length, amount:Math.round(amt), last:lastD, prods:Object.keys(pr).map(function(k){ return [k, pr[k]]; }).sort(function(a, b){ return b[1] - a[1]; }).slice(0, 8) };
  }
  try{ C.put(ck, JSON.stringify(out), 600); }catch(e){}
  return out;
}

