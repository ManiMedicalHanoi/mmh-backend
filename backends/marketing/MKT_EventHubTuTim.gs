/*************************************************************************************************
 * MMH — MKT_EventHubTuTim.gs   (Event Hub v2.9 · 26/12/2026) — TỰ NỐI FILE CÂU TRẢ LỜI CỦA FORM ĐĂNG KÝ
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  Lý do: sự kiện gần nhất đã có hơn 50 khách điền form nhưng app hiện 0, vì chưa ai dán link file câu trả lời vào app.
 *  Cách nối: file Google Sheet tên "… (Responses)" / "… (Câu trả lời)" nằm cùng thư mục với file "MMH - Data đăng ký sự kiện"
 *    ⇒ so tên file với tên sự kiện (tên trên app, tên ở file MKT Offline, báo cáo viên, sản phẩm); thành phố ghi trong [ ] phải đúng thành phố của sự kiện;
 *    file phải được tạo trong vòng 150 ngày trước sự kiện. Mỗi file chỉ nối với 1 sự kiện khớp nhất.
 *  Thứ tự nguồn: link dán tay (EVENTS.regUrl) ⇒ tab trong file Data đăng ký tổng ⇒ file tự tìm ⇒ CUSTOMER LIST.
 *  CHỈ ĐỌC. Chỉ đưa SỐ ĐẾM về app. Không ghi vào EVENTS.regUrl: dán link tay lúc nào thì link tay được dùng ngay.
 *************************************************************************************************/
var EHA = { VER: '2.9', NGAY: 150, DIEM: .6, TU: 4,
  TEN: /\b(responses?|cau tra loi|phan hoi)\b/,
  BO: { dr: 1, bs: 1, ts: 1, ths: 1, va: 1, cua: 1, trong: 1, cho: 1, voi: 1, cac: 1, tai: 1, the: 1, and: 1, of: 1, 'in': 1, hoi: 1, thao: 1, workshop: 1, seminar: 1, webinar: 1, responses: 1, response: 1, cau: 1, tra: 1, loi: 1, phan: 1, dang: 1, ky: 1, form: 1, mani: 1, mmh: 1, owner: 1, su: 1, kien: 1 },
  TP: [[/^(ha noi|hanoi|hn)$/, 'hn'], [/^(tp ?)?(ho chi minh|hcm|hcmc|sai gon|saigon)( city)?$/, 'hcm'], [/^(tp ?)?da ?nang$/, 'dn'], [/^(tp ?)?can ?tho$/, 'ct'], [/^(tp ?)?hai ?phong$/, 'hp'], [/^(tp ?)?hue$/, 'hue'], [/^nghe ?an$|^vinh$/, 'na']] };

function ehaTp_(s){ var k = ehNorm_(s), r = ''; EHA.TP.some(function(x){ if (x[0].test(k)){ r = x[1]; return true; } return false; }); return r; }
function ehaTu_(s){ var o = {}; ehNorm_(s).split(' ').forEach(function(w){ if (w.length > 1 && !/^\d+$/.test(w) && !EHA.BO[w]) o[w] = 1; }); return Object.keys(o); }
/* các file câu trả lời trong thư mục đăng ký: [{ id, ten, tao }] (đệm 15 phút) */
function ehaDs_(force){
  var c = CacheService.getScriptCache(), h = !force && c.get('eha_ds'); if (h){ try { return JSON.parse(h); } catch(e){} }
  var L = [], P = DriveApp.getFileById(EH_REG_MASTER).getParents(); if (!P.hasNext()) return L;
  var F = P.next().getFilesByType('application/vnd.google-apps.spreadsheet'), n = 0;
  while (F.hasNext() && n++ < 200){ var f = F.next(), ten = f.getName(); if (f.getId() !== EH_REG_MASTER && EHA.TEN.test(ehNorm_(ten))) L.push({ id: f.getId(), ten: ten, tao: Utilities.formatDate(f.getDateCreated(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') }); }
  try { c.put('eha_ds', JSON.stringify(L), 900); } catch(e){} return L;
}
/* điểm khớp 1 file với 1 sự kiện: tỉ lệ từ có nghĩa trong tên file tìm thấy ở sự kiện; 0 = không phải */
function ehaDiem_(f, e){
  var s = ehS_(e.start), en = ehS_(e.end || e.start); if (!s || !f.tao) return 0; var truoc = ehDays_(f.tao, s); if (truoc > EHA.NGAY || ehDays_(f.tao, en) < -2) return 0;
  var m = /^\s*\[([^\]]+)\]/.exec(f.ten), tp = m ? ehaTp_(m[1]) : '', te = ehaTp_(e.city); if (tp && te && tp !== te) return 0;
  var T = ehaTu_(String(f.ten).replace(/^\s*\[[^\]]*\]/, '')), A = {}, N = {}; if (T.length < 3) return 0; ehaTu_(e.name).forEach(function(w){ A[w] = N[w] = 1; }); [e.offlineName, e.speakers, e.products].forEach(function(x){ ehaTu_(x).forEach(function(w){ A[w] = 1; }); });
  var n = 0, k = 0; T.forEach(function(w){ if (A[w]) n++; if (N[w]) k++; }); return n >= Math.min(EHA.TU, T.length) && k >= 2 && n / T.length >= EHA.DIEM ? n / T.length + Math.min(n, 20) / 1000 : 0;
}
/* ⇒ { <mã sự kiện>: { id, url, ten } }: mỗi file 1 sự kiện, mỗi sự kiện 1 file */
function ehaKhop_(events, files, today){
  var C = [], E = events.filter(function(e){ var s = ehS_(e.start); return s && !ehS_(e.sample) && !ehS_(e.regUrl) && !ehS_(e.mergedTo) && ehS_(e.state) !== 'Huỷ' && ehDays_(today, s) <= EHA.NGAY && ehDays_(ehS_(e.end || e.start), today) <= 45; });
  var dung = events.map(function(e){ return ehS_(e.regUrl); }).join(' ');   /* file đã được dán tay cho một sự kiện thì không tự nối sang sự kiện khác */
  files.filter(function(f){ return dung.indexOf(f.id) < 0; }).forEach(function(f){ E.forEach(function(e){ var d = ehaDiem_(f, e); if (d) C.push({ f: f, e: e, d: d, k: ehS_(e.planFileId) ? 1 : 0, n: Math.abs(ehDays_(today, ehS_(e.start))) }); }); });
  C.sort(function(a, b){ return b.d - a.d || b.k - a.k || a.n - b.n || (b.f.tao > a.f.tao ? 1 : -1); });
  var O = {}, da = {}; C.forEach(function(x){ var id = ehS_(x.e.id); if (O[id] || da[x.f.id]) return; da[x.f.id] = 1; O[id] = { id: x.f.id, url: 'https://docs.google.com/spreadsheets/d/' + x.f.id + '/edit', ten: x.f.ten }; }); return O;
}
function ehaTim_(events, today, force){ try { return ehaKhop_(events, ehaDs_(force), today); } catch(e){ return {}; } }
/* link file đăng ký đang dùng của 1 sự kiện: dán tay trước, rồi tới file tự tìm */
function ehaUrl_(ss, ev){ var u = ehS_(ev.regUrl); if (u) return u; try { var x = ehgRegGet_(ss)[ehS_(ev.id)] || {}; return x.auto ? ehS_(x.url) : ''; } catch(e){ return ''; } }
