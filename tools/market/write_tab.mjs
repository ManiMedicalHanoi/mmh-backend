/* 31/12/2026: ghi 1 tab của file Thị trường thầu, tự thử lại khi Google Sheets chập chờn ("Service Spreadsheets failed…", quá giờ).
   Máy chủ (botMarket op=write) xoá tab ở phần 0 rồi NỐI TIẾP từng phần ⇒ ghi lại riêng 1 phần có thể trùng dòng ⇒ lỗi thì ghi lại CẢ TAB từ phần 0.
   Ghi xong số dòng nhiều hơn dữ liệu (1 phần bị gửi 2 lần do mất phản hồi) ⇒ cũng ghi lại. Hết lượt thử vẫn lỗi ⇒ báo lỗi như cũ. */
export async function writeTab(post, tab, t, o, { sleep, log, tries = 4, CH = 3000 }) {
  let err = '';
  for (let k = 0; k < tries; k++) {
    if (k) { log('ghi', tab, 'lỗi:', err, '⇒ ghi lại lần', k + 1); await sleep(20000 * k); }
    let part = 0, r = null; err = '';
    for (let i = 0; i === 0 || i < t.rows.length; i += CH) {
      const last = i + CH >= t.rows.length;
      try { r = await post(Object.assign({ action: 'botMarket', op: 'write', tab, head: t.head, rows: t.rows.slice(i, i + CH), part: part++, last: last ? 1 : 0 }, last ? o : {})); }
      catch (e) { r = { ok: false, error: e.message }; }
      if (!r || !r.ok) { err = (r && r.error) || 'máy chủ không trả lời'; break; }
    }
    if (!err && r.rows > t.rows.length) err = 'thừa dòng (' + r.rows + ' / ' + t.rows.length + ')';
    if (!err) return r;
  }
  throw new Error('Ghi ' + tab + ' lỗi: ' + err);
}
