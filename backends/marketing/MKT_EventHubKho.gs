/*************************************************************************************************
 * MMH — MKT_EventHubKho.gs   (Event Hub v2.7 · 25/12/2026) — KHO ẢNH cho màn 3D của app Sự kiện MKT v7.0 (người dùng yêu cầu)
 * ─────────────────────────────────────────────────────────────────────────────────────────────
 *  ① KHO_ANH (tab của file Event Hub): mọi standee thật của MMH đang có trên Drive gom về một chỗ, đặt tên gọn (Jizai, Composite, Bond, Bleaching, Mani…), cùng với
 *     quà tặng, catalogue / flyer, đồ trưng bày. Hệ thống tự quét các thư mục EHK.DIRS (6 giờ / lần + nút "Tìm mẫu mới" trong app); một thiết kế có nhiều tệp
 *     (ảnh, PDF, file gốc) ⇒ 1 dòng, lấy tệp dễ xem nhất. Sửa tên / nhóm / ẩn trên app hoặc ngay trong tab ⇒ cột hand = x ⇒ lần quét sau không ghi đè.
 *  ② EV_ANH (tab ẩn): ảnh thiết kế trong thư mục "Event Access" của từng sự kiện sắp diễn ra (backdrop, LED, standee, poster, bảng lobby, flyer, thẻ đeo) ⇒ 3D hiện đúng ảnh thật.
 *  ③ ehAnh {ids, w}: ảnh thu nhỏ dạng base64 cho người đã đăng nhập (ảnh Drive chỉ mở được khi trình duyệt đăng nhập đúng tài khoản Google; iPhone, máy khác không thấy).
 *     CHỈ trả ảnh có trong kho, trong EV_ANH, tab FILES hoặc APPROVALS — không phải cửa đọc Drive tuỳ ý.
 *  ④ ehGuests {eventId}: danh sách khách của 1 sự kiện khi bấm vào khu ghế: họ tên · nơi công tác · nghề · nguồn · tình trạng. KHÔNG trả số điện thoại, email, CCCD, ngày sinh.
 *     Người xem: quản lý, đội sự kiện, người có việc trong sự kiện, nhân sự Marketing / Sales / Product. Nguồn: file đăng ký riêng (regUrl) ⇒ file Data đăng ký tổng ⇒ CUSTOMER LIST.
 *  ehSave: kho.save {id, name, grp, kind, state} · kho.add {kind, name, grp, url | fileId} · kho.scan. Không thêm dịch vụ Google, không thêm quyền mới.
 *  Kho CÔNG KHAI ⇒ không ghi tên khách, mã tệp vào đây; chẩn đoán (ehKho&key=…&op=status|scan) chỉ trả số đếm.
 *************************************************************************************************/
var EHK = {
  EVERY: 21600, EV_EVERY: 1800, BUDGET: 60000,
  LON: 45e6, KHUC: 5e6, NHO: 'Ảnh xem trước',   /* v2.7.1 — tệp in khổ lớn: cỡ tệp tối đa nhận thu nhỏ, cỡ 1 khúc, thư mục cất bản nhỏ */
  TAB: 'KHO_ANH', EV: 'EV_ANH',
  KIND: { sd: 'Standee', po: 'Poster', bd: 'Backdrop', led: 'Màn hình', tl: 'Tài liệu', qua: 'Quà tặng', tb: 'Trưng bày' },
  GRP: ['Nha khoa', 'Nhãn khoa', 'Thương hiệu', 'Sự kiện', 'Khác'],
  /* thư mục quét: [loại, thư mục, quét sâu mấy cấp] */
  DIRS: [['sd', '1GNFUgICh-Pi4i7dfycoM0-qwkxKb86kk', 2], ['qua', '1SV3Ip9gfhBcY1r8DoC7q-VmP986mdtmx', 1], ['tl', '1EFCNMc8_5TMO-CSm0xygD4glw5WR8jXp', 2], ['tb', '1Rv1l8PdPnooFgfPNH69KO3CWtPN5NQmG', 1]]
};
EH.COLS.KHO_ANH = ['id', 'kind', 'name', 'grp', 'fileId', 'url', 'file', 'state', 'hand', 'note', 'mtime', 'ratio', 'by', 'at'];
EH.COLS.EV_ANH = ['eventId', 'dirId', 'readAt', 'json'];

/* ══════════ tên gọn ══════════ [mẫu trên tên đã bỏ dấu, tên gọn, nhóm]. Dòng trên thắng. */
var EHK_SP = [
  [/\bipr\b/, 'IPR', 0], [/1559/, '1559L', 0], [/apsorps|apsoprs/, 'APSOPRS', 3], [/jizai/, 'Jizai', 0], [/bleach|tay trang|whitening|manishine/, 'Bleaching', 0],
  [/composite bond|bond bleaching/, 'MMG', 0], [/\bbond\b/, 'Bond', 0], [/bulk/, 'Composite Bulk', 0], [/\beg\b/, 'Composite EG', 0], [/smart shade/, 'Composite Smart Shade', 0], [/micro ?hybrid/, 'Composite Micro Hybrid', 0],
  [/hybrid ease/, 'Composite Hybrid Ease', 0], [/flow ?v?\b/, 'Composite Flow', 0], [/\bnano\b/, 'Composite Nano', 0], [/gingiva/, 'Composite Gingiva', 0], [/composite|\bcomp\b/, 'Composite', 0],
  [/manipler|manipiler|skin stapler/, 'Manipler', 1], [/trabeculotomy|\bhook\b|m[oa]c mo/, 'Móc mở vùng bè', 1], [/forcep|kim (vi )?phau( thuat)?/, 'Kìm vi phẫu', 1], [/trocar/, 'Trocar', 1], [/\blri\b/, 'Dao LRI', 1],
  [/suture needle|eyeless/, 'Kim khâu', 1], [/op?h?thalmic suture|chi( khau)? nhan khoa|kim chi|suture application/, 'Chỉ nhãn khoa', 1], [/op?h?thalmic knife|dao( mo)? nhan khoa|\bknife\b|\bvos\b/, 'Dao nhãn khoa', 1],
  [/dental suture|chi nha khoa|\bnylon\b|\bchi \d\d\b/, 'Chỉ nha khoa', 0], [/\bmzb/, 'MZB', 0], [/carbide/, 'Mũi khoan Carbide', 0], [/dia ?burs?/, 'Dia-Burs', 0], [/surgical burs/, 'Surgical Burs', 0],
  [/\bglide\b|d finder/, 'Glide Finder', 0], [/barbed|broach/, 'Trâm gai', 0], [/reamers/, 'Reamers', 0], [/\bh files?/, 'H-Files', 0], [/\bk files?/, 'K-Files', 0], [/\brt files?/, 'RT-Files', 0], [/dental instrument/, 'Dụng cụ nha khoa', 0]
];
var EHK_EV = /\bdr\b|\bdrs?[. ]|\bbcv\b|bao cao vien|su ?kien|\bskien\b|\bseminar\b|\bevent\b|hoi (thao|nghi)|\bws\b|videc|haidec|nikkori|tuyen sinh|noi nha|journey|chan doan|\bsup ?mi\b/;
/* quà, đồ trưng bày: tên tiếng Anh trên tệp ⇒ tên đang dùng trong checklist */
var EHK_DO = [[/raincoat|ao mua/, 'Áo mưa'], [/umbrella|\bo mani\b/, 'Ô gấp'], [/tote|tui coi|tui vai/, 'Túi cói'], [/non ?woven/, 'Túi vải không dệt'], [/paper bag|tui giay/, 'Túi giấy'], [/backpack|ba lo/, 'Ba lô'], [/thermos cup/, 'Cốc giữ nhiệt'], [/thermos|binh/, 'Bình giữ nhiệt'],
  [/handheld fan|quat/, 'Quạt cầm tay'], [/land?yard|day deo/, 'Dây đeo thẻ'], [/so tay|notebook/, 'Sổ tay'], [/hands on box/, 'Hộp thực hành'], [/knife (display )?stand/, 'Kệ dao nhãn khoa'], [/suture (display )?stand/, 'Kệ chỉ khâu'], [/suture display/, 'Hộp đèn chỉ khâu'], [/knife suture stands?/, 'Kệ dao và chỉ khâu'], [/^stage\b/, 'Bục trưng bày']];
/* bỏ phần kỹ thuật khỏi tên tệp: ngày, mã ngôn ngữ, cỡ in, hậu tố công ty, số bản */
function ehkSach_(name){
  var s = String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/^(copy of|bản sao của)\s+/i, '');
  var d = /(?:^|[^\d])(20\d\d)(0[1-9]|1[0-2])(\d\d)?(?!\d)/.exec(s), so = /[-_ ]0?(\d{1,2})(?:-0?\d{1,2})*\s*$/.exec(s), nt = ehNorm_(s);
  var k = s.replace(/_/g, ' ').replace(/\b20\d{6,7}\b|\b20\d{4}\b/g, ' ').replace(/\b(vn|en|eng|vi)\b/gi, ' ').replace(/\b\d+([.,]\d+)?\s*(m|cm)?\s*[x×.]\s*\d+([.,]\d+)?\s*(m|cm)?\d*\b/gi, ' ').replace(/\b(mmh|standee|standees|edit|design|final|resize|new gen|dọc|ngang|a4|a5|flyer|catalogue|catalouge|catalog|brochure|bronchue|poster|posm|dịch|sửa|mockup|option)\b/gi, ' ')
    .replace(/(^|[\s-])0?\d{1,2}(-0?\d{1,2})*\s*$/, ' ').replace(/[()\-–+_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { ym: d && d[1] ? d[1] + d[2] : '', so: so ? +so[1] : 0, nt: nt, chu: k };
}
function ehkHang_(f){ return /^image\/(png|jpe?g|webp)$/.test(f.mime) ? (f.tn === 0 ? 1.5 : 3) : f.mime === 'application/pdf' ? 2 : /postscript|illustrator/.test(f.mime) || /\.ai$/i.test(f.name) ? 1 : /photoshop/.test(f.mime) || /\.psd$/i.test(f.name) ? 0 : -1; }
/* tệp ⇒ { kind, name, grp, ym, so } hoặc null */
function ehkTen_(name, kind){
  var c = ehkSach_(name), t = ' ' + c.nt.replace(/\b20\d{4,7}\b/g, ' ').replace(/\s+/g, ' ') + ' ', i, ten = '', g = 4;
  if ((kind === 'tl' && /poster|sale off|thailand|wallet/.test(t)) || (kind === 'sd' && /\bpost\b|\bstory\b/.test(t) && !/standee/.test(t))) return null;
  if (/hashtag|hastag/.test(t)) kind = 'tb';
  if (kind === 'qua' || kind === 'tb') for (i = 0; i < EHK_DO.length && !ten; i++) if (EHK_DO[i][0].test(t.trim())){ ten = EHK_DO[i][1]; g = 2; if (/thermos/.test(t)) ten += /navy/.test(t) ? ' xanh' : /black|70th/.test(t) ? ' 70 năm' : ''; if (kind === 'tb' && /^(Túi|Áo mưa|Ô$|Bình|Ba lô|Dây)/.test(ten)) kind = 'qua'; }
  var skien = kind === 'sd' && EHK_EV.test(t);
  if (!ten) for (i = 0; i < EHK_SP.length && !ten; i++) if (EHK_SP[i][0].test(t)){ ten = EHK_SP[i][1]; g = EHK_SP[i][2]; }
  if (ten === 'Chỉ nha khoa'){ var so = (t.match(/\b(0[89]|1\d|2[0-9]|3[0-2])\b/g) || []).filter(function(x, j, L){ return L.indexOf(x) === j; }); if (so.length > 1 || /\bchi (nha khoa )?\d\d/.test(t)) ten += ' ' + so.slice(0, 3).join(', '); }
  if (kind === 'tb' && /hashtag|hastag/.test(t)) ten = 'Hashtag ' + (ten || 'Mani');
  else if (kind === 'tb' && ten && /posm/.test(t)) ten = 'POSM ' + ten;
  if (!ten && kind === 'sd' && !skien && /\bmani\b/.test(t)){ ten = 'Mani'; g = 2; }
  if (!ten && kind === 'tl' && /\bmani (product|dental)|product catalogue/.test(t)){ ten = 'Sản phẩm MANI'; g = 0; }
  if (skien){
    var e = c.chu.replace(/\bskien\b/gi, 'sự kiện').replace(/\bbcv\b/gi, 'báo cáo viên').replace(/\bdr\b\.?\s*/gi, 'Dr ').replace(/\s+/g, ' ').trim(); if (/^apsoprs/i.test(ten)) e = 'APSOPRS';
    e = e.replace(/(^|\s)\d{1,4}( \d{1,2})?(?=\s|$)/g, ' ').replace(/\bqr\b|\bfanpage( mani)?\b/gi, ' ').replace(/\bjizai journey\b/gi, 'Jizai Journey').replace(/\bjizai\b/gi, 'Jizai').replace(/\s+/g, ' ').trim();
    e = e.replace(/(^|\s)(dr )(\S)/gi, function(m, a, b, x){ return a + 'Dr ' + x.toUpperCase(); }).replace(/^(Dr .+?)[ ,+]+$/, '$1'); if (e.length > 48) e = e.slice(0, 48).replace(/\s+\S*$/, ''); if (e.length < 3) return null; ten = e.charAt(0).toUpperCase() + e.slice(1); g = 3;
  } else if (!ten){ if (kind === 'tl' || kind === 'tb') return null; ten = c.chu; if (ten.length < 3) return null; ten = ten.charAt(0).toUpperCase() + ten.slice(1); }
  if (ten === 'APSOPRS') g = 3;
  if (kind === 'tl') ten = (/flyer|leaflet|to roi/.test(t) ? 'Flyer ' : /bro(n)?chue|brochure/.test(t) ? 'Brochure ' : 'Catalogue ') + (/^Sản phẩm/.test(ten) ? 's' + ten.slice(1) : ten);
  return { kind: kind, name: ten.slice(0, 60), grp: EHK.GRP[g], ym: c.ym, so: c.so };
}
/* tệp ⇒ mẫu. Cùng tên + cùng tháng + cùng số tấm = 1 thiết kế (ảnh > PDF > file gốc). Cùng tên khác tháng ⇒ bản mới giữ tên gọn, bản cũ ghi thêm tháng, tối đa 3 bản. */
function ehkGom_(files){
  var B = {}, out = [];
  files.forEach(function(f){
    var h = ehkHang_(f); if (h < 0 || f.size > 2e8) return; var x = ehkTen_(f.name, f.kind); if (!x) return; var ym = x.ym || String(f.mtime || '').slice(0, 7).replace('-', '');
    var k = x.kind + '|' + ehNorm_(x.name), b = B[k] = B[k] || { x: x, ky: {} }, y = b.ky[ym] = b.ky[ym] || {}, so = x.kind === 'tl' ? 0 : x.so; (y[so] = y[so] || []).push({ f: f, h: h, so: x.so });
  });
  Object.keys(B).forEach(function(k){
    var b = B[k], ky = Object.keys(b.ky).sort().reverse().slice(0, b.x.kind === 'sd' ? 3 : 1);
    ky.forEach(function(ym, i){
      var y = b.ky[ym], S = Object.keys(y).map(Number).sort(function(a, c){ return a - c; }), top = Math.max.apply(null, S.map(function(s){ return Math.max.apply(null, y[s].map(function(q){ return q.h; })); }));
      S = S.filter(function(s){ return y[s].some(function(q){ return q.h === top; }); }).slice(0, 6);   /* ảnh từng tấm có đủ ⇒ không lấy thêm bản PDF gộp */
      S.forEach(function(s, j){
        var q = y[s].slice().sort(function(a, c){ return c.h - a.h || (b.x.kind === 'tl' ? a.so - c.so : 0) || (a.f.mtime < c.f.mtime ? 1 : a.f.mtime > c.f.mtime ? -1 : 0); })[0], ten = b.x.name + (i ? ' (' + ym.slice(4) + '/' + ym.slice(0, 4) + ')' : '') + (S.length > 1 ? ' · tấm ' + (j + 1) : '');
        out.push({ id: b.x.kind + ehHash_(k + '|' + ym + '|' + (S.length > 1 ? s : '')).slice(0, 7), kind: b.x.kind, name: ten, grp: b.x.grp, fileId: q.f.id, url: q.f.url, file: q.f.name, mtime: String(q.f.mtime || '').slice(0, 10), ratio: q.f.w && q.f.h ? Math.round(q.f.w / q.f.h * 100) / 100 : '' });
      });
    });
  });
  return out;
}

/* ══════════ đọc Drive ══════════ */
function ehkApi_(urls){
  var H = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }; if (!urls.length) return [];
  return UrlFetchApp.fetchAll(urls.map(function(u){ return { url: u, headers: H, muteHttpExceptions: true }; }));
}
function ehkRow_(f){ var m = f.imageMediaMetadata || {}, q = +m.rotation % 2; return { id: f.id, name: f.name, mime: f.mimeType || '', mtime: String(f.modifiedTime || '').slice(0, 10), size: +f.size || 0, tn: f.hasThumbnail === false ? 0 : 1, url: 'https://drive.google.com/file/d/' + f.id + '/view', w: +(q ? m.height : m.width) || 0, h: +(q ? m.width : m.height) || 0 }; }
/* các thư mục ⇒ { mã thư mục: [tệp + thư mục con] }. Drive API (1 lệnh / thư mục, song song); không dùng được ⇒ DriveApp */
function ehkLs_(ids){
  var out = {}, F = 'files(id,name,mimeType,modifiedTime,size,hasThumbnail,imageMediaMetadata(width,height,rotation))', R = [];
  try { R = ehkApi_(ids.map(function(id){ return 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("'" + id + "' in parents and trashed=false") + '&pageSize=300&orderBy=' + encodeURIComponent('modifiedTime desc') + '&fields=' + encodeURIComponent(F) + '&supportsAllDrives=true&includeItemsFromAllDrives=true'; })); } catch(e){ R = []; }
  ids.forEach(function(id, i){
    var r = R[i]; if (r && r.getResponseCode() === 200){ out[id] = (JSON.parse(r.getContentText()).files || []).map(ehkRow_); return; }
    var L = []; try { var d = DriveApp.getFolderById(id), it = d.getFiles(), n = 0, su = d.getFolders(); while (it.hasNext() && n++ < 200){ var f = it.next(); L.push({ id: f.getId(), name: f.getName(), mime: f.getMimeType(), mtime: ehIso_(f.getLastUpdated()), size: f.getSize(), url: f.getUrl(), w: 0, h: 0 }); }
      while (su.hasNext()){ var s = su.next(); L.push({ id: s.getId(), name: s.getName(), mime: 'application/vnd.google-apps.folder' }); } } catch(e){ L = null; }
    out[id] = L;
  });
  return out;
}
var ehkDir_ = function(f){ return f.mime === 'application/vnd.google-apps.folder'; };
function ehkQuet_(T0){   /* mọi tệp của các thư mục kho */
  var files = [], lop = EHK.DIRS.map(function(d){ return { kind: d[0], id: d[1], sau: d[2] }; }), loi = 0;
  while (lop.length && Date.now() - T0 < EHK.BUDGET){
    var dot = lop.splice(0, 20), L = ehkLs_(dot.map(function(d){ return d.id; }));
    dot.forEach(function(d){ var x = L[d.id]; if (!x){ loi++; return; } x.forEach(function(f){ if (ehkDir_(f)){ if (d.sau > 0) lop.push({ kind: d.kind, id: f.id, sau: d.sau - 1 }); } else { f.kind = d.kind; files.push(f); } }); });
  }
  return { files: files, loi: loi + lop.length };
}

/* ══════════ ảnh thiết kế của từng sự kiện ══════════ */
var EHK_ART = [['bd', /back ?drop|phong nen|phong chinh/, 'Backdrop'], ['led', /\bled\b|man hinh|\bscreen\b/, 'Màn hình LED'], ['sd', /standee|roll ?up/, 'Standee'], ['po', /lobby|signage/, 'Bảng tại sảnh'], ['the', /name ?tag|the deo|badge|bang ten|\bcard\b/, 'Thẻ đeo'], ['qr', /\bqr\b|survey|khao sat/, 'QR khảo sát'],
  ['tl', /voucher|promotion|ctkm|uu dai/, 'Flyer ưu đãi'], ['tl', /flyer|leaflet|to roi|brochure|catalog/, 'Flyer'], ['tb', /hashtag|hastag|posm|chung nhan|certificate/, 'Đồ sự kiện'], ['po', /poster|key ?visual|\bkv\b/, 'Poster'], ['po', /post.*(tuyen sinh|\ba[34]\b)|tuyen sinh.*\ba[34]\b/, 'Poster tuyển sinh']];
function ehkArt_(files){
  var by = {}, out = [];
  files.forEach(function(f){
    var h = ehkHang_(f); if (h < 1) return; var t = ehNorm_(f.name), a = null; for (var i = 0; i < EHK_ART.length && !a; i++) if (EHK_ART[i][1].test(t)) a = EHK_ART[i]; if (!a) return;
    var c = ehkSach_(f.name), k = a[0] + '|' + a[2] + '|' + ehNorm_(c.chu).replace(/\b(1 ?1|sua|fix|v ?\d)\b/g, '').trim() + '|' + c.so, m = /(\d+(?:[.,]\d+)?)\s*m?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m(?![a-z])/i.exec(f.name), n = function(x){ return +String(x).replace(',', '.'); };
    var o = { kind: a[0], name: a[2], f: f, h: h, cm: m && n(m[1]) <= 20 && n(m[2]) <= 20 ? [n(m[1]), n(m[2])] : null }; if (!by[k] || o.h > by[k].h || (o.h === by[k].h && f.mtime > by[k].f.mtime)) by[k] = o;
  });
  Object.keys(by).forEach(function(k){ out.push(by[k]); }); out.sort(function(a, b){ return a.f.mtime < b.f.mtime ? 1 : a.f.mtime > b.f.mtime ? -1 : 0; });
  var dem = {}; return out.filter(function(o){ dem[o.kind] = (dem[o.kind] || 0) + 1; return dem[o.kind] <= 6; }).slice(0, 26).map(function(o){
    /* cỡ đặt in ghi trên tên tệp: "5mx2.9m", "2.9mx5m" ⇒ [rộng, cao] theo chiều của ảnh */
    var cm = o.cm; if (cm && o.f.w && o.f.h && (cm[0] > cm[1]) !== (o.f.w > o.f.h)) cm = [cm[1], cm[0]]; else if (cm && !(o.f.w && o.f.h) && (o.kind === 'bd' || o.kind === 'led') && cm[0] < cm[1]) cm = [cm[1], cm[0]];
    return [o.kind, o.name, o.f.id, o.f.mtime, o.f.w && o.f.h ? Math.round(o.f.w / o.f.h * 100) / 100 : 0, cm || 0, o.f.name.slice(0, 90)]; });
}
function ehkSuKien_(ss, T0, force){
  var today = ehIso_(new Date()), row = {}, n = 0, kho = [], E = ehRead_(ss, 'EVENTS').filter(function(e){ var s = ehS_(e.start), en = ehS_(e.end) || s; return s && ehDays_(today, s) <= 120 && ehDays_(en, today) <= 10 && ehS_(e.state) !== 'Huỷ' && !ehS_(e.mergedTo) && !ehS_(e.sample); });
  ehRead_(ss, EHK.EV).forEach(function(r){ row[ehS_(r.eventId)] = { eventId: ehS_(r.eventId), dirId: ehS_(r.dirId), readAt: ehS_(r.readAt), json: ehS_(r.json) }; });
  var han = Utilities.formatDate(new Date(Date.now() - EHK.EV_EVERY * 1000), 'Asia/Ho_Chi_Minh', "yyyy-MM-dd'T'HH:mm:ss"), giu = {}; E.forEach(function(e){ giu[ehS_(e.id)] = 1; });
  E = E.filter(function(e){ var r = row[ehS_(e.id)]; return force || !r || r.readAt < han; }).sort(function(a, b){ var x = (row[ehS_(a.id)] || {}).readAt || '', y = (row[ehS_(b.id)] || {}).readAt || ''; return x < y ? -1 : x > y ? 1 : ehS_(a.start) < ehS_(b.start) ? -1 : 1; });
  var ghi = {}; E.forEach(function(e){
    if (Date.now() - T0 > EHK.BUDGET) return; var id = ehS_(e.id), dir = null; try { dir = ehEvDirOf_(e); } catch(x){} var r = { eventId: id, dirId: dir ? dir.getId() : '', readAt: ehNow_(), json: '[]' };
    if (dir && dir.getId() !== EH.ROOT){
      var L0 = ehkLs_([r.dirId])[r.dirId]; if (!L0){ return; } var con = L0.filter(ehkDir_), acc = con.filter(function(d){ return /event ?ac+es+|an pham|thiet ke|design/.test(ehNorm_(d.name)); })[0], F = L0.filter(function(f){ return !ehkDir_(f); });
      if (acc){ var L1 = ehkLs_([acc.id])[acc.id] || [], c2 = L1.filter(ehkDir_).filter(function(d){ return !/raw|goc|link|font/.test(ehNorm_(d.name)); }).slice(0, 6); F = F.concat(L1.filter(function(f){ return !ehkDir_(f); })); if (c2.length){ var L2 = ehkLs_(c2.map(function(d){ return d.id; })); c2.forEach(function(d){ (L2[d.id] || []).forEach(function(f){ if (!ehkDir_(f)){ f.name2 = d.name; F.push(f); } }); }); } }
      F.forEach(function(f){ if (f.name2 && !EHK_ART.some(function(a){ return a[1].test(ehNorm_(f.name)); }) && EHK_ART.some(function(a){ return a[1].test(ehNorm_(f.name2)); })) f.name = f.name2 + ' ' + f.name; });
      r.json = JSON.stringify(ehkArt_(F));
      /* standee sản phẩm nằm trong thư mục sự kiện (vd. kìm vi phẫu, móc mở vùng bè) ⇒ cũng thuộc kho */
      F.forEach(function(f){ var t = ehNorm_(f.name); if (/standee/.test(t) && !EHK_EV.test(' ' + t + ' ') && EHK_SP.some(function(s){ return s[0].test(t); })){ f.kind = 'sd'; kho.push(f); } });
    }
    ghi[id] = r; n++;
  });
  return { ghi: ghi, giu: giu, n: n, kho: kho };
}

/* ══════════ gộp vào tab, đệm ══════════ */
function ehkGop_(ss, moi, me){   /* dòng cũ giữ nguyên id; dòng sửa tay không bị ghi đè tên / nhóm / trạng thái; tệp mất ⇒ giữ dòng (standee đã in vẫn còn) */
  var L = ehRead_(ss, EHK.TAB).map(ehClean2_), by = {}, tep = {}, n = 0, doi = 0, now = ehNow_(); L.forEach(function(r){ by[ehS_(r.id)] = r; tep[ehS_(r.fileId)] = r; });
  moi.forEach(function(x){
    var r = by[x.id] || tep[x.fileId]; if (!r){ x.state = ''; x.hand = ''; x.by = me || 'Hệ thống'; x.at = now; L.push(x); by[x.id] = tep[x.fileId] = x; n++; return; }
    var tay = ehS_(r.hand) === 'x'; ['fileId', 'url', 'file', 'mtime', 'ratio', 'name', 'grp', 'kind'].forEach(function(k){ if (tay && /^(name|grp|kind)$/.test(k)) return; if (tay && ehS_(r.by) !== 'Hệ thống' && /^(fileId|url|file)$/.test(k)) return; if (ehS_(r[k]) !== ehS_(x[k])){ r[k] = x[k]; doi++; } });
  });
  if (n || doi) ehRewrite_(ss, EHK.TAB, EH.COLS.KHO_ANH, L);
  return { moi: n, doi: doi, tong: L.length };
}
function ehkTabs_(ss){ [[EHK.TAB, 0], [EHK.EV, 1]].forEach(function(t){ var sh = ss.getSheetByName(t[0]), c = EH.COLS[t[0]]; if (sh && ehS_(sh.getRange(1, 1, 1, 1).getValues()[0][0]) === c[0]) return; /* lượt trước bị ngắt giữa chừng ⇒ tab còn thiếu dòng tiêu đề, ghi bù */ sh = sh || ss.insertSheet(t[0]); sh.getRange(1, 1, 1, c.length).setValues([c]).setFontWeight('bold').setBackground('#003047').setFontColor('#FFFFFF'); sh.setFrozenRows(1); if (t[1]) sh.hideSheet(); }); }
/* quét: đọc Drive NGOÀI khoá, chỉ giữ khoá lúc ghi */
function ehkTick_(opt){
  opt = opt || {}; var c = CacheService.getScriptCache(), T0 = Date.now(), rep = { ok: true, tep: 0, moi: 0, doi: 0, tong: 0, suKien: 0, loi: 0 };
  if (!opt.force && c.get('ehk_tick')) return null; if (c.get('ehk_run')) return { ok: false, busy: true, error: 'Đang tìm mẫu, thử lại sau ít phút.' }; c.put('ehk_run', '1', 200);
  try {
    var ss = ehBook_(), P = PropertiesService.getScriptProperties(), last = +P.getProperty('EHK_AT') || 0, full = opt.force || Date.now() - last > EHK.EVERY * 1000, ev = ehkSuKien_(ss, T0, opt.force), files = ev.kho;
    if (full){ var q = ehkQuet_(T0); files = q.files.concat(files); rep.loi = q.loi; } rep.tep = files.length;
    var gom = full || files.length ? ehkGom_(files) : [], lock = LockService.getScriptLock(); if (!opt.locked && !lock.tryLock(20000)) return { ok: false, busy: true, error: 'Hệ thống đang bận, thử lại sau vài giây.' };
    try {
      ehkTabs_(ss); if (gom.length){ var g = ehkGop_(ss, gom, opt.by); rep.moi = g.moi; rep.doi = g.doi; rep.tong = g.tong; }
      var rows = [], co = {}; ehRead_(ss, EHK.EV).forEach(function(r){ var id = ehS_(r.eventId); if (!ev.giu[id]) return; co[id] = 1; rows.push(ev.ghi[id] || ehClean2_(r)); }); Object.keys(ev.ghi).forEach(function(id){ if (!co[id]) rows.push(ev.ghi[id]); }); if (ev.n) ehRewrite_(ss, EHK.EV, EH.COLS.EV_ANH, rows);
    } finally { if (!opt.locked) try { lock.releaseLock(); } catch(e){} }
    rep.suKien = ev.n; if (full && !rep.loi) P.setProperty('EHK_AT', String(Date.now())); c.put('ehk_tick', '1', Math.min(1500, EHK.EV_EVERY)); c.remove('eh_kho'); rep.giay = Math.round((Date.now() - T0) / 1000); P.setProperty('EHK_LAST', JSON.stringify({ at: ehNow_(), rep: rep }));
    return rep;
  } finally { c.remove('ehk_run'); }
}
/* dữ liệu cho app: kho = [[id, loại, tên, nhóm, mã tệp, tỷ lệ, ẩn, ghi chú]] · ea = { mã sự kiện: [[loại, tên, mã tệp, ngày, tỷ lệ, [rộng, cao] | 0, tên tệp]] } */
function ehkGet_(ss){
  var hit = ehBigGet_('eh_kho'); if (hit) return hit; ss = ss || ehBook_(); var o = { kho: [], ea: {} };
  try { o.kho = ehRead_(ss, EHK.TAB).filter(function(r){ return ehS_(r.id) && ehS_(r.name); }).map(function(r){ return [ehS_(r.id), ehS_(r.kind), ehS_(r.name), ehS_(r.grp) || 'Khác', ehS_(r.fileId), +r.ratio || 0, ehS_(r.state) === 'Ẩn' ? 1 : 0, ehS_(r.note)]; }); } catch(e){}
  try { ehRead_(ss, EHK.EV).forEach(function(r){ try { var L = JSON.parse(r.json); if (L.length) o.ea[ehS_(r.eventId)] = L; } catch(e){} }); } catch(e){}
  ehBigPut_('eh_kho', o, 1500); return o;
}

/* ══════════ ehSave ══════════ */
function ehkTeam_(me, ss){ return !!(me.manager || ehRead_(ss, 'TEAM').some(function(r){ return ehS_(r.people).split(/[,/]/).map(function(x){ return x.trim(); }).indexOf(me.pic) >= 0; }) || /marketing|product/i.test((ehUsers_()[me.pic] || {}).dept || '')); }
function ehSaveKho_(ss, me, op, d, now){
  if (!/^kho\./.test(op)) return null; if (!ehkTeam_(me, ss)) return { ok:false, code:'PERM', error:'Chỉ nhóm Marketing, Product và quản lý được sửa kho mẫu.' }; ehkTabs_(ss);
  if (op === 'kho.scan'){ var q = ehkTick_({ force: 1, locked: 1, by: 'Hệ thống' }); return q && q.ok ? { ok:true, rep: q, kho: ehkGet_(ss).kho, ea: ehkGet_(ss).ea } : (q || { ok:false, error:'Không tìm được mẫu.' }); }
  var L = ehRead_(ss, EHK.TAB), row = null, name = ehS_(d.name).replace(/\s+/g, ' ').slice(0, 60);
  if (op === 'kho.save'){
    row = L.filter(function(r){ return ehS_(r.id) === ehS_(d.id); })[0]; if (!row) return { ok:false, error:'Không thấy mẫu này trong kho.' };
    if ('name' in d){ if (name.length < 2) return { ok:false, error:'Tên mẫu cần ít nhất 2 ký tự.' }; row.name = name; } if ('grp' in d && EHK.GRP.indexOf(ehS_(d.grp)) >= 0) row.grp = ehS_(d.grp); if ('kind' in d && EHK.KIND[ehS_(d.kind)]) row.kind = ehS_(d.kind); if ('state' in d) row.state = ehS_(d.state) === 'Ẩn' ? 'Ẩn' : ''; if ('note' in d) row.note = ehS_(d.note).slice(0, 200);
    row.hand = 'x'; row.at = now; ehPut_(ss, EHK.TAB, EH.COLS.KHO_ANH, row);
  } else if (op === 'kho.add'){
    var id = (/[-\w]{25,}/.exec(ehS_(d.fileId) || ehS_(d.url)) || [])[0], kind = EHK.KIND[ehS_(d.kind)] ? ehS_(d.kind) : 'sd'; if (!id) return { ok:false, error:'Dán link tệp trên Google Drive.' }; var f; try { f = DriveApp.getFileById(id); } catch(e){ return { ok:false, error:'Không mở được tệp. Kiểm tra quyền chia sẻ của tệp.' }; }
    var fn = f.getName(), mm = f.getMimeType(); if (ehkHang_({ mime: mm, name: fn }) < 0) return { ok:false, error:'Tệp phải là ảnh hoặc PDF.' }; row = L.filter(function(r){ return ehS_(r.fileId) === id && ehS_(r.kind) === kind; })[0]; var moi = !row, tu = ehkTen_(fn, kind) || {};
    row = row || { id: kind + ehHash_(kind + id).slice(0, 7), kind: kind, fileId: id }; row.url = f.getUrl(); row.file = fn; row.name = name.length > 1 ? name : row.name || tu.name || fn.slice(0, 60); row.grp = EHK.GRP.indexOf(ehS_(d.grp)) >= 0 ? ehS_(d.grp) : row.grp || tu.grp || 'Khác'; row.state = ''; row.hand = 'x'; row.mtime = ehIso_(f.getLastUpdated()); row.by = me.pic; row.at = now;
    if (moi) ehAppend_(ss, EHK.TAB, EH.COLS.KHO_ANH, [row]); else ehPut_(ss, EHK.TAB, EH.COLS.KHO_ANH, row);
  } else return { ok:false, error:'Không rõ lệnh ' + op };
  SpreadsheetApp.flush(); CacheService.getScriptCache().remove('eh_kho'); return { ok:true, id: ehS_(row.id), kho: ehkGet_(ss).kho };
}

/* ══════════ ③ ảnh thu nhỏ ══════════ */
function ehkDuoc_(ss){   /* tập mã tệp app được phép xin ảnh */
  var c = {}, K = ehkGet_(ss && ss()), b = ehBigGet_('eh_boot'); K.kho.forEach(function(r){ c[r[4]] = 1; }); Object.keys(K.ea).forEach(function(e){ K.ea[e].forEach(function(x){ c[x[2]] = 1; }); });
  ((b && b.files) || ehRead_(ss(), 'FILES')).forEach(function(f){ if (ehS_(f.driveId)) c[ehS_(f.driveId)] = 1; }); ((b && b.apv) || []).forEach(function(a){ (a.files || []).forEach(function(f){ var m = /[-\w]{25,}/.exec(ehS_(f.id) || ehS_(f.url)); if (m) c[m[0]] = 1; }); }); return c;
}
function ehAnh_(p){
  var who = tfWho_(p); if (who.err) return { ok:false, code:'AUTH', error: who.err };
  var w = Math.max(200, Math.min(1000, +p.w || 520)), ids = String(p.ids || '').split(',').map(function(x){ return x.trim(); }).filter(function(x, i, L){ return /^[-\w]{20,80}$/.test(x) && L.indexOf(x) === i; }).slice(0, 8), out = {}, c = CacheService.getScriptCache(), book = null, ss = function(){ return book || (book = ehBook_()); };
  var lon = {}, K = function(i){ return 'ehi_' + w + i; }; if (!ids.length) return { ok:true, anh: out };
  var hit = c.getAll(ids.map(K)), can = []; ids.forEach(function(i){ var h = hit[K(i)]; if (!h) return can.push(i); if (h.charAt(0) === '-'){ out[i] = ''; if (h.length > 1) lon[i] = +h.slice(1); } else out[i] = h; });
  if (can.length){
    var ok = ehkDuoc_(ss); can = can.filter(function(i){ if (ok[i]) return true; out[i] = ''; return false; });
    var M = ehkMeta_(can), P = PropertiesService.getScriptProperties(), nho = {}, L = [];
    can.forEach(function(i){ var j = M[i]; if (j.thumbnailLink) return L.push([i, j.thumbnailLink]); var v = String(P.getProperty('EHT_' + i) || '').split('|'); if (v[1] && v[0] === String(j.size)) nho[i] = v[1]; else if (j.mimeType === 'image/png' && +j.size && +j.size <= EHK.LON) lon[i] = +j.size; });
    var N = Object.keys(nho), M2 = N.length ? ehkMeta_(N.map(function(i){ return nho[i]; })) : {}; N.forEach(function(i){ var j = M2[nho[i]]; if (j && j.thumbnailLink) L.push([i, j.thumbnailLink]); });
    var R = ehkApi_(L.map(function(x){ return x[1].replace(/=s\d+(-[a-z0-9-]+)?$/, '') + '=s' + w + '-rj'; })), anh = {}; L.forEach(function(x, k){ var r = R[k]; if (r && r.getResponseCode() === 200) anh[x[0]] = r.getBlob(); });
    can.forEach(function(i){
      var b = anh[i]; if (!b && !lon[i]){ try { b = nho[i] ? DriveApp.getFileById(nho[i]).getBlob() : DriveApp.getFileById(i).getThumbnail(); } catch(e){ b = null; } } var s = ''; if (b){ var by = b.getBytes(); if (by.length > 300 && by.length < 900000) s = 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(by); }
      out[i] = s; try { if (s.length < 99000) c.put(K(i), s || '-' + (lon[i] || ''), s ? 21600 : 900); } catch(e){}
    });
  }
  return { ok:true, anh: out, w: w, lon: lon };
}
function ehkMeta_(ids){ var M = ehkApi_(ids.map(function(i){ return 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(i) + '?fields=thumbnailLink,mimeType,size&supportsAllDrives=true'; })), o = {}; ids.forEach(function(i, k){ o[i] = {}; try { if (M[k].getResponseCode() === 200) o[i] = JSON.parse(M[k].getContentText()) || {}; } catch(e){} }); return o; }
/* v2.7.1 — tệp in khổ lớn (backdrop 5 m có thể 500 triệu điểm ảnh): Google Drive không tạo ảnh xem trước. App trên máy tính đầu tiên cần ảnh xin tệp gốc theo từng khúc (ehAnhGoc), tự thu nhỏ rồi gửi lại
   bản nhỏ (ehAnhThu) ⇒ cất ở thư mục "Ảnh xem trước" trong Event Hub · Tệp tải lên, nhớ ở Script Property EHT_<mã tệp> = cỡ tệp|mã bản nhỏ ⇒ từ đó mọi máy xem ngay. Tệp gốc không bị đụng tới. */
function ehkMotTep_(p){ var who = tfWho_(p); if (who.err) return { ok:false, code:'AUTH', error: who.err }; var i = ehS_(p.id); if (!/^[-\w]{20,80}$/.test(i) || !ehkDuoc_(ehBook_)[i]) return { ok:false, code:'PERM', error:'Tệp này không có trong kho mẫu hoặc trong sự kiện.' }; var m = ehkMeta_([i])[i]; return m.mimeType === 'image/png' && +m.size && +m.size <= EHK.LON && !m.thumbnailLink ? { ok:true, id: i, size: +m.size, pic: who.pic || '' } : { ok:false, code:'KHONG', error:'Tệp này không cần thu nhỏ.' }; }
function ehAnhGoc_(p){
  var t = ehkMotTep_(p); if (!t.ok) return t; var off = Math.max(0, +p.off || 0), N = EHK.KHUC, cuoi = Math.min(t.size, off + N) - 1; if (off >= t.size) return { ok:false, error:'Quá cuối tệp.' };
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + t.id + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + off + '-' + cuoi }, muteHttpExceptions: true }), c = r.getResponseCode();
  if (c !== 206 && c !== 200) return { ok:false, error:'Google Drive chưa trả tệp (mã ' + c + ').' }; var b = r.getContent(); if (c === 200 && b.length > cuoi - off + 1) b = b.slice(off, cuoi + 1);
  return { ok:true, size: t.size, off: off, khuc: N, b64: Utilities.base64Encode(b) };
}
function ehAnhThu_(p){
  var t = ehkMotTep_(p); if (!t.ok) return t; var P = PropertiesService.getScriptProperties(), k = 'EHT_' + t.id, cu = String(P.getProperty(k) || '').split('|'); if (cu[0] === String(t.size) && cu[1]) return { ok:true, co: 1 };
  var s = String(p.b64 || ''); if (+p.size !== t.size || !/^\/9j\//.test(s) || s.length < 1500 || s.length > 1200000) return { ok:false, error:'Ảnh thu nhỏ không hợp lệ.' };
  var goc = ehFilesRoot_(), it = goc.getFoldersByName(EHK.NHO), f = it.hasNext() ? it.next() : goc.createFolder(EHK.NHO), a = f.createFile(Utilities.newBlob(Utilities.base64Decode(s), 'image/jpeg', t.id + '.jpg'));
  P.setProperty(k, t.size + '|' + a.getId()); try { CacheService.getScriptCache().removeAll([400, 520, 800, 1000].map(function(w){ return 'ehi_' + w + t.id; })); } catch(e){} return { ok:true };
}

/* ══════════ ④ danh sách khách ══════════ */
var EHK_G = { name: /^(ho ten|ho va ten|ho va ten day du|full name|name|ten bac si|ten khach|ten)\b/, work: /don vi cong tac|noi cong tac|co quan cong tac|phong kham|benh vien|workplace|don vi$/, job: /dang la\b|nghe nghiep|chuc danh|chuc vu|tittle|^title|speciality|chuyen khoa/, src: /biet den su kien|^nguon\b|nha phan phoi|\bnpp\b|gioi thieu|don vi moi/, st: /^tien trinh|xac nhan tham du|^xac nhan$|check ?in|^tham du$|trang thai/, form: /hinh thuc tham gia/, time: /^(timestamp|dau thoi gian|thoi gian dang ky)/, phone: /^(so dien thoai|sdt|dien thoai|phone|tel|mobile|zalo)/, event: /^event name$/ };
var EHK_CAM = /email|cccd|can cuoc|cmnd|ngay sinh|noi sinh|nhan cme|hoa don|vat|thanh toan|chuyen khoan|quyen rieng tu/;
function ehkCot_(h){ var c = {}; h.forEach(function(x, j){ var k = ehNorm_(x); if (!k) return; if (!('ck' in c) && ehtLaCk_(k)) c.ck = j; var cam = EHK_CAM.test(k); for (var t in EHK_G) if (!(t in c) && EHK_G[t].test(k) && (!cam || (t === 'work' && /^(dia chi )?don vi cong tac|^dia chi don vi/.test(k)))) c[t] = j; }); return c; }
function ehkTT_(v){ var s = ehNorm_(v); return !s ? '' : /cancel|\bhuy\b|khong tham/.test(s) ? 'huy' : /^da (goi|lien he|nhan tin|gui)\b/.test(s) ? 'cho' : /^(done|hoan thanh|hoan tat|xong|da|ok|co|yes|x|1|true|paid|ky tay|online|zoom|xac nhan|tham du)\b/.test(s) ? 'ok' : 'cho'; }
function ehkNguoi_(V, c, loc, P){   /* các dòng ⇒ khách, bỏ trùng theo SĐT (chỉ so ở máy chủ) */
  var seen = {}, out = [], g = function(r, k, n){ return k in c ? String(r[c[k]] == null ? '' : r[c[k]]).replace(/\s+/g, ' ').trim().slice(0, n) : ''; };
  V.forEach(function(r){
    if (loc && !loc(r)) return; var ten = g(r, 'name', 60); if (!ten || /^(form|auto|text|select|date)\b/i.test(ten)) return; var ph = g(r, 'phone', 30).replace(/\D/g, ''), k = ph.length >= 9 ? ph.slice(-9) : ehNorm_(ten), t = 'time' in c ? r[c.time] : '';
    var x = [ten === ten.toUpperCase() || ten === ten.toLowerCase() ? ten.toLowerCase().replace(/(^|\s)(\S)/g, function(m, a, b){ return a + b.toUpperCase(); }) : ten, g(r, 'work', 90), g(r, 'job', 40), g(r, 'src', 45), ehkTT_(g(r, 'st', 40)), g(r, 'form', 30), t instanceof Date ? ehIso_(t) : '', ehtMoi_(g(r, 'src', 50), P), 'ck' in c ? (ehtCoCk_(r[c.ck]) ? 1 : 2) : 0]; if (!x[4] && 'st' in c) x[4] = 'cho';   /* v2.8: [7] người mời m|n|k|u · [8] chuyển khoản: 0 không có cột, 1 đã gửi ảnh, 2 chưa */
    if (seen[k]){ var o = seen[k]; x.forEach(function(v, i){ if (i === 7){ if (o[7] === 'u') o[7] = v; } else if (i === 8){ if (v === 1) o[8] = 1; } else if (i === 4){ if (v && (!o[4] || 'st' in c && ehkTT_(g(r, 'st', 40)))) o[4] = v; } else if (v && !o[i]) o[i] = v; }); return; } seen[k] = x; out.push(x);
  }); return out;
}
function ehkDoc_(sh, dong){ var lr = sh.getLastRow(), lc = Math.min(45, sh.getLastColumn()); if (lr < 2 || lc < 2) return null; var top = sh.getRange(1, 1, Math.min(dong || 10, lr), lc).getValues(), hr = -1, c = {}, n = 0; top.forEach(function(r, i){ var k = ehkCot_(r), m = Object.keys(k).length; if (('name' in k) && m > n){ n = m; hr = i; c = k; } }); if (hr < 0) return null; return { V: lr > hr + 1 ? sh.getRange(hr + 2, 1, lr - hr - 1, lc).getValues() : [], c: c, n: n }; }
function ehGuests_(p){
  var ss = ehBook_(), me = ehMe_(p, ss); if (me.err) return { ok:false, code:'AUTH', error: me.err }; var id = ehS_(p.eventId), ev = ehRead_(ss, 'EVENTS').filter(function(e){ return ehS_(e.id) === id; })[0]; if (!ev) return { ok:false, error:'Không thấy sự kiện.' };
  var doi = EH.ROLES.map(function(r){ return ehS_(ev[r]); }); if (!me.manager && doi.indexOf(me.pic) < 0 && !/marketing|sales|product/i.test((ehUsers_()[me.pic] || {}).dept || '') && !ehRead_(ss, 'TASKS').some(function(t){ return ehS_(t.eventId) === id && ehMine_(t, me.pic); })) return { ok:false, code:'PERM', error:'Danh sách khách chỉ dành cho đội sự kiện, nhóm Marketing, Sales, Product và quản lý.' };
  if (ehS_(ev.sample)) return { ok:true, src:'Dữ liệu mẫu', rows: [] }; var ck = 'ehg_' + id, hit = ehBigGet_(ck); if (hit && String(p.fresh || '') !== '1') return hit;
  var PT = ehRead_(ss, 'PARTNERS').filter(function(q){ return ehS_(q.eventId) === id && ehS_(q.active) !== 'Không'; }), out = { ok:true, src:'', url:'', rows: [], at: ehNow_() }, m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(ehS_(ev.regUrl));
  if (m){ try { var b = SpreadsheetApp.openById(m[1]), top = null; b.getSheets().slice(0, 8).forEach(function(sh){ var x = ehkDoc_(sh); if (x && (!top || x.n > top.n || (x.n === top.n && x.V.length > top.V.length))) top = x; }); if (top){ out.rows = ehkNguoi_(top.V, top.c, null, PT); out.tt = 'st' in top.c ? 1 : 0; out.src = 'Tệp đăng ký của sự kiện'; out.url = ehS_(ev.regUrl); } } catch(e){ out.issue = 'Chưa mở được tệp đăng ký của sự kiện.'; } }
  if (!out.rows.length){ try { var K = ehRegMasterFor_(ev, ehRegMaster_(false)); if (K){ var bk = SpreadsheetApp.openById(EH_REG_MASTER), nk = ehNorm_(K.name), V = []; K.tabs.forEach(function(t){ var sh = bk.getSheetByName(t), x = sh && ehkDoc_(sh, 1); if (x && 'event' in x.c) { V = V.concat(ehkNguoi_(x.V, x.c, function(r){ return ehNorm_(r[x.c.event]) === nk; }, PT)); if ('st' in x.c) out.tt = 1; } }); out.rows = V; out.src = 'Data đăng ký sự kiện'; out.url = bk.getUrl(); } } catch(e){ out.issue = 'Chưa mở được file Data đăng ký tổng.'; } }
  if (!out.rows.length){ try { var L = (ehLinkGet_(ss)[id] || {}).cust; if (L && +L.reg){ var so = SpreadsheetApp.openById(EVS_OFF_ID), y = ehkDoc_(so.getSheetByName('CUSTOMER LIST'), 8), on = evsNorm_(ehS_(ev.offlineName) || ehS_(ev.name)); if (y && 'event' in y.c){ out.rows = ehkNguoi_(y.V, y.c, function(r){ return ehlSame_(evsNorm_(r[y.c.event]), on); }, PT); out.tt = 'st' in y.c ? 1 : 0; out.src = 'CUSTOMER LIST'; out.url = ehS_(L.url) || so.getUrl(); } } } catch(e){} }
  out.rows = out.rows.slice(0, 800); if (!out.rows.length && !out.issue) out.issue = ehS_(ev.regUrl) ? 'Tệp đăng ký chưa có khách.' : 'Sự kiện chưa có danh sách đăng ký.';
  ehBigPut_(ck, out, 300); return out;
}
/* chẩn đoán: chỉ số đếm (nhật ký workflow công khai) */
function ehKhoApi_(p){
  var ss = ehBook_(), me = String(p.key || '') === ehKey_() ? { manager: true } : ehMe_(p, ss); if (me.err) return { ok:false, code:'AUTH', error: me.err }; if (!me.manager) return { ok:false, code:'PERM', error:'Chỉ quản lý.' };
  var rep = null; if (String(p.op || '') === 'scan') rep = ehkTick_({ force: 1 }); var K = ehkGet_(ss), dem = {}, nhom = {}, e = 0; K.kho.forEach(function(r){ dem[r[1]] = (dem[r[1]] || 0) + 1; if (r[1] === 'sd') nhom[r[3]] = (nhom[r[3]] || 0) + 1; }); Object.keys(K.ea).forEach(function(k){ e += K.ea[k].length; });
  var last = {}; try { last = JSON.parse(PropertiesService.getScriptProperties().getProperty('EHK_LAST') || '{}'); } catch(x){}
  var thu = null; if (String(p.op || '') === 'anh'){ var ID = {}; K.kho.forEach(function(r){ ID[r[4]] = 1; }); Object.keys(K.ea).forEach(function(k){ K.ea[k].forEach(function(x){ ID[x[2]] = 1; }); }); ID = Object.keys(ID).filter(Boolean).slice(0, 260); var MT = ehkMeta_(ID), PR = PropertiesService.getScriptProperties().getProperties(); thu = { tep: ID.length, co: 0, thieu: {}, lon: 0, daThu: 0, khongDoc: 0 }; var mau = '';
    ID.forEach(function(i){ var j = MT[i]; if (!j.mimeType) return thu.khongDoc++; if (j.thumbnailLink){ thu.co++; mau = mau || j.thumbnailLink; return; } thu.thieu[j.mimeType] = (thu.thieu[j.mimeType] || 0) + 1; if (PR['EHT_' + i]) thu.daThu++; else if (j.mimeType === 'image/png' && +j.size <= EHK.LON) thu.lon++; }); if (mau){ var r2 = ehkApi_([mau.replace(/=s\d+(-[a-z0-9-]+)?$/, '') + '=s520-rj'])[0]; thu.anh = r2.getResponseCode(); thu.kb = Math.round(r2.getBlob().getBytes().length / 1024); }
    var big = ID.filter(function(i){ return MT[i].mimeType === 'image/png' && !MT[i].thumbnailLink; })[0]; if (big){ var g = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + big + '?alt=media&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=0-999' }, muteHttpExceptions: true }); thu.khuc = [g.getResponseCode(), g.getContent().length]; } }
  return { ok:true, ver: EH.VER, kho: K.kho.length, loai: dem, standee: nhom, an: K.kho.filter(function(r){ return r[6]; }).length, suKien: Object.keys(K.ea).length, anhSuKien: e, last: last, rep: rep, thu: thu };
}
