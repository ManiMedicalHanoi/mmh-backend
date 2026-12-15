/* ════════════════════════════════════════════════════════════════════
   MMH_WatchPend.gs v1.0 (30/11/2026, người dùng: bấm "Theo dõi" / chọn tên chủ đầu tư trên Tender Map hay báo "Máy chủ đang bận")
   Nguyên nhân: 2 thao tác này ghi Sheet dưới khoá chung (ScriptLock) mà bot tải hồ sơ / lượt quét / gộp file tổng giữ nhiều giây – vài phút.
   Nay: lấy được khoá trong 8 giây ⇒ ghi ngay như cũ; không được ⇒ XẾP HÀNG (Script Property WTPQ|<loại>|<mã>, mỗi mã 1 ô — bấm lại thì ghi đè)
   và trả kết quả ngay (pending:true). Hàng chờ được ghi vào Sheet ở lần kế tiếp có khoá: đầu wtTick / wtmTick / wtbkTick và mọi lượt wWatch / wName lấy được khoá.
   Trong lúc chờ, wFac / wAcct đọc hàng chờ để app thấy đúng trạng thái vừa bấm (wtpOf_).
   ════════════════════════════════════════════════════════════════════ */
const WTP_Q = { PRE: 'WTPQ|', WAIT_MS: 8000, MAX_AGE_H: 72 };

function wtpKey_(kind, id) { return WTP_Q.PRE + kind + '|' + String(id).slice(0, 200); }
/** xếp 1 thao tác vào hàng chờ */
function wtpPut_(kind, id, me, p) {
  PropertiesService.getScriptProperties().setProperty(wtpKey_(kind, id),
    JSON.stringify({ me: { mail: me.mail, local: me.local, pic: me.pic, boss: !!me.boss }, p: p, at: wtNow_() }));
}
/** thao tác đang chờ của 1 mã (hoặc null) */
function wtpOf_(kind, id) {
  try { const v = PropertiesService.getScriptProperties().getProperty(wtpKey_(kind, id)); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
/** mọi thao tác đang chờ (kind tuỳ chọn) ⇒ [{key, kind, id, me, p, at}] */
function wtpAll_(kind) {
  const all = PropertiesService.getScriptProperties().getProperties(), out = [];
  Object.keys(all).forEach(function (k) {
    if (k.indexOf(WTP_Q.PRE) !== 0) return;
    const parts = k.slice(WTP_Q.PRE.length).split('|'), kd = parts.shift();
    if (kind && kd !== kind) return;
    let v = null; try { v = JSON.parse(all[k]); } catch (e) {}
    if (v) out.push({ key: k, kind: kd, id: parts.join('|'), me: v.me, p: v.p, at: v.at });
  });
  return out.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
}
/** ghi hàng chờ vào Sheet — NGƯỜI GỌI ĐANG GIỮ ScriptLock */
function wtpApplyLocked_() {
  const L = wtpAll_(), P = PropertiesService.getScriptProperties(), res = { n: 0, err: 0 };
  if (!L.length) return res;
  const old = Date.now() - WTP_Q.MAX_AGE_H * 3600e3;
  L.forEach(function (x) {
    try {
      if (x.kind === 'watch') { wtfWatchDo_(x.me, x.p); res.nm = (res.nm || 0) + 1; }
      else if (x.kind === 'name') { wnSetDo_(x.me, x.p); res.nm = (res.nm || 0) + 1; }
      else if (x.kind === 'dur') res.dur = wtduAddLocked_((x.p || {}).nos || []);   // MMH_WatchDur.gs v1.3: số TBMT chờ đọc thời hạn hợp đồng
      res.n++;
      P.deleteProperty(x.key);
    } catch (e) {
      res.err++; Logger.log('wtpApplyLocked_ ' + x.key + ': ' + e.message);
      if (new Date(String(x.at).replace(' ', 'T') + '+07:00').getTime() < old) P.deleteProperty(x.key);   // lỗi mãi quá 3 ngày ⇒ bỏ
    }
  });
  if (res.n) { if (res.nm) { try { wnCache_(wnRead_()); } catch (e) {} } P.setProperty('WTPQ_LAST', JSON.stringify({ at: wtNow_(), n: res.n, err: res.err })); }
  return res;
}
/** trigger / lượt bất kỳ: thử khoá ngắn rồi ghi hàng chờ */
function wtpTry_(ms) {
  if (!wtpAll_().length) return null;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(ms || 3000)) return { busy: true };
  try { return wtpApplyLocked_(); } finally { lock.releaseLock(); }
}
