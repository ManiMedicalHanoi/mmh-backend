/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_FolderMk.gs — v1.0 (03/12/2026) · TẠO THƯ MỤC TÀI LIỆU cho buổi đào tạo đã có trên sheet Training Report
   (người dùng không tạo được từ menu Sheet). Dùng đúng hubRhFolder (tên, thư mục mẹ, chia sẻ, ghi link ô Training Folder).
   Workflow "Kiểm tra" ▸ ping = training?action=rhFolderMk&key=<8 ký tự cuối Script ID>&full=1
     · op=find (mặc định, chỉ đọc): d=<yyyy-mm-dd,…> và / hoặc sid=<S…,…> và / hoặc t=<chữ trong chủ đề> ⇒ danh sách buổi khớp
     · op=run : tạo thư mục cho các buổi khớp mà CHƯA có link (đã có ⇒ bỏ qua), tối đa 10 buổi / lượt
   ════════════════════════════════════════════════════════════════════════════════════════ */
function apiRhFolderMk(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op) || 'find';
  var ds = hubList(p.d), sids = hubList(p.sid), t = hubKeyV(p.t || '');
  if (!ds.length && !sids.length && !t) return {ok: false, error: 'Cần d / sid / t'};
  hubCacheClear('sessions');
  var hit = hubReadSessions().filter(function(s){
    if (sids.length && sids.indexOf(s.sid) < 0) return false;
    if (ds.length && ds.indexOf(s.date) < 0) return false;
    if (t && hubKeyV(s.topic).indexOf(t) < 0) return false;
    return true;
  });
  var view = function(s, x){ return {row: s.row, sid: s.sid, date: s.date, type: s.type, cat: s.category, topic: s.topic,
    trainer: s.trainer, audience: s.audience, status: s.status, folder: s.folderUrl || '', res: x || ''}; };
  if (op !== 'run') return {ok: true, op: 'find', n: hit.length, items: hit.map(function(s){ return view(s); })};
  if (hit.length > 10) return {ok: false, error: 'Khớp ' + hit.length + ' buổi — thu hẹp điều kiện (tối đa 10).'};
  var out = hit.map(function(s){
    if (s.folderUrl) return view(s, 'đã có');
    try {
      var f = hubRhFolder(s);
      hubLog('INFO', 'rhFolderMk', s.sid + ' row ' + s.row, (f.folder && f.folder.url) || '');
      return view(f.s, (f.written ? 'đã tạo' : 'đã tạo, chưa ghi được link') + (f.warn ? ' · ' + f.warn : ''));
    } catch (e) { return view(s, 'lỗi: ' + e.message); }
  });
  return {ok: true, op: 'run', n: out.length, items: out};
}
