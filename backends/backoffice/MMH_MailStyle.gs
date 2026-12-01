/* ═══ MMH_MailStyle.gs v1.0 (01/12/2026) — KIỂU EMAIL CHUẨN cho email tự động ═══
   GIỐNG HỆT ở marketing / backoffice / management / training (sửa 1 nơi ⇒ chép sang nơi kia).
   Mẫu người dùng chọn: email "Q1 FY68 WG Summary" (docs/mail-style/wg-summary-sample.html):
   thư thường kiểu Outlook — Aptos 11pt chữ đen (dự phòng Arial — không dùng Calibri: máy không có Calibri thay bằng Carlito, mất dấu chữ Ệ in hoa), khung 700 px, mục lớn ĐÁNH SỐ CHỮ HOA in đậm,
   bảng viền xám #BFBFBF với dòng tiêu đề nền #E7E6E6 chữ HOA 9pt, cột nhãn in đậm, gạch đầu dòng VUÔNG,
   tiêu đề phụ có màu (xanh #1E6B3A = điểm tốt, cam #B54708 = cần chú ý), không nút màu, không nền đậm.
   Dùng: mstDoc_([mstP_('Dear A,'), mstP_('…'), mstH_('1. TIÊU ĐỀ'), mstTable_(…), mstUl_([…]), mstSign_()]) */
var MST = {
  F:'font-family:Aptos,Arial,sans-serif;',
  W:700,
  LINE:'#BFBFBF', HEAD:'#E7E6E6', GOOD:'#1E6B3A', WARN:'#B54708', BAD:'#A8433F', LINK:'#0563C1'
};
function mstE_(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
/* khung ngoài: mỗi khối là 1 dòng <tr> */
function mstDoc_(blocks, title){
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' + (title ? '<title>' + mstE_(title) + '</title>' : '') + '</head><body style="margin:20px;background:#fff;">'
    + '<table cellpadding="0" cellspacing="0" border="0" width="' + MST.W + '" style="width:' + MST.W + 'px;border-collapse:collapse;">'
    + blocks.filter(Boolean).join('') + '</table></body></html>';
}
/* đoạn văn (html đã an toàn) */
function mstP_(html){ return '<tr><td style="' + MST.F + 'font-size:11pt;color:#000;padding:0 0 8px 0;line-height:1.35;">' + html + '</td></tr>'; }
/* mục lớn: "1. TIÊU ĐỀ" */
function mstH_(text){ return '<tr><td style="' + MST.F + 'font-size:11pt;font-weight:bold;color:#000;padding:20px 0 8px 0;">' + mstE_(text) + '</td></tr>'; }
/* tiêu đề phụ có màu: tone = 'good' | 'warn' | 'bad' | '' */
function mstSub_(text, tone){
  var c = tone === 'good' ? MST.GOOD : tone === 'warn' ? MST.WARN : tone === 'bad' ? MST.BAD : '#000';
  return '<tr><td style="' + MST.F + 'font-size:11pt;color:#000;padding:8px 0 4px 0;line-height:1.35;"><b style="color:' + c + ';">' + mstE_(text) + '</b></td></tr>';
}
/* danh sách gạch vuông; item = html hoặc { t:html, sub:[html…] } (cấp 2 = tròn) */
function mstUlRaw_(items, inner){
  var pad = inner ? 16 : 22;
  return '<ul type="square" style="margin:0;padding-left:' + pad + 'px;list-style-type:square;">' + items.filter(Boolean).map(function(it){
    var t = typeof it === 'object' ? it.t : it, sub = typeof it === 'object' && it.sub && it.sub.length
      ? '<ul type="circle" style="margin:4px 0 0 0;padding-left:22px;list-style-type:circle;">' + it.sub.map(function(s){ return '<li style="margin:0 0 3px 0;">' + s + '</li>'; }).join('') + '</ul>' : '';
    return '<li style="margin:0 0 ' + (inner ? 3 : 4) + 'px 0;">' + t + sub + '</li>';
  }).join('') + '</ul>';
}
function mstUl_(items){ return mstP_(mstUlRaw_(items, false)); }
var MST_TD = 'font-size:10.5pt;color:#000;border:1px solid ' + MST.LINE + ';padding:5px 8px;line-height:1.35;';
var MST_TH = 'font-size:9pt;background:' + MST.HEAD + ';color:#000;border:1px solid ' + MST.LINE + ';padding:4px 8px;';
/* bảng nhãn – giá trị (cột trái in đậm 154 px); rows = [[nhãn, html]] */
function mstKv_(rows, labelW){
  var w = labelW || 154;
  return '<tr><td style="padding:0 0 6px 0;"><table cellpadding="0" cellspacing="0" border="0" width="' + MST.W + '" style="border-collapse:collapse;">'
    + rows.filter(Boolean).map(function(r, i){
      return '<tr><td valign="top"' + (i ? '' : ' width="' + w + '"') + ' style="' + MST.F + MST_TD + 'font-weight:bold;">' + mstE_(r[0]) + '</td>'
        + '<td valign="top" style="' + MST.F + MST_TD + '">' + (r[1] == null || r[1] === '' ? '—' : r[1]) + '</td></tr>';
    }).join('') + '</table></td></tr>';
}
/* bảng có tiêu đề: heads = ['CỘT'…] (tự viết HOA), rows = [[html…]]; opt: { w:[px…], bold:true (cột 1 đậm), center:[chỉ số cột] } */
function mstTable_(heads, rows, opt){
  opt = opt || {}; var w = opt.w || [], ctr = opt.center || [];
  var al = function(i){ return ctr.indexOf(i) >= 0 ? 'text-align:center;' : ''; };
  return '<tr><td style="padding:0 0 6px 0;"><table cellpadding="0" cellspacing="0" border="0" width="' + MST.W + '" style="border-collapse:collapse;"><tr>'
    + heads.map(function(h, i){ return '<th align="' + (ctr.indexOf(i) >= 0 ? 'center' : 'left') + '" valign="middle"' + (w[i] ? ' width="' + w[i] + '"' : '') + ' style="' + MST.F + MST_TH + '"><span style="font-size:9pt;font-weight:bold;">' + mstE_(String(h).toUpperCase()) + '</span></th>'; }).join('')
    + '</tr>' + rows.map(function(r, j){
      return '<tr>' + r.map(function(c, i){ return '<td valign="top"' + (!j && w[i] ? ' width="' + w[i] + '"' : '') + ' style="' + MST.F + MST_TD + al(i) + (opt.bold && !i ? 'font-weight:bold;' : '') + '">' + (c == null || c === '' ? '—' : c) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</table></td></tr>';
}
/* khoảng trống giữa 2 bảng liền nhau */
function mstGap_(){ return '<tr><td style="font-size:1px;line-height:10px;">&nbsp;</td></tr>'; }
/* link thường (không nút màu) */
function mstA_(label, url){ return '<a href="' + mstE_(url) + '" style="color:' + MST.LINK + ';text-decoration:underline;">' + mstE_(label) + '</a>'; }
/* chữ màu nhấn trong câu */
function mstC_(html, tone){ return '<b style="color:' + (tone === 'good' ? MST.GOOD : tone === 'warn' ? MST.WARN : MST.BAD) + ';">' + html + '</b>'; }
/* chữ ký + dòng "email tự động" */
function mstSign_(from, note){
  return mstP_('Trân trọng,<br>' + mstE_(from || 'Hệ thống MMH Report Hub') + '.')
    + '<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;line-height:1.35;">' + mstE_(note || 'Email tự động — vui lòng không trả lời trực tiếp email này.') + '</td></tr>';
}
