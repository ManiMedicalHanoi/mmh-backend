/* ════════════════════════════════════════════════════════════════════
   ⭐ 17/10/2026 · MMH_MailFallback.gs — GỬI EMAIL QUA GMAIL API KHI HẾT HẠN MỨC APPS SCRIPT
   Chỉ đặt ở backend ĐÃ có quyền gọi UrlFetch + Gmail (marketing / management / training) — KHÔNG thêm quyền mới.
   mmhMail_ / mmhGmail_ (MMH_MailDomain.gs) gọi mmhMailApi_(o) khi MailApp báo hết hạn mức ngày
   ("Service invoked too many times for one day: email") hoặc hạn mức còn lại < số người nhận.
   o = { to, cc, bcc, replyTo, subject, body, htmlBody, name, from, attachments:[Blob|File], inlineImages:{cid:Blob} }
   ════════════════════════════════════════════════════════════════════ */
function mmhMailApi_(o) {
  o = o || {};
  var me = ''; try { me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  var from = o.from || me;
  var raw = mmhMime_(o, from);
  /* ưu tiên dịch vụ nâng cao Gmail (appsscript.json ▸ enabledAdvancedServices) — tự bật Gmail API cho dự án Cloud ẩn của script */
  if (typeof Gmail !== 'undefined' && Gmail.Users && Gmail.Users.Messages) {
    try { Gmail.Users.Messages.send({ raw: Utilities.base64EncodeWebSafe(raw) }, 'me'); try { console.log('mmhMailApi_: gửi qua Gmail (dịch vụ nâng cao) · ' + (o.subject || '')); } catch (e) {} return; }
    catch (eg) { try { console.warn('mmhMailApi_ Gmail service: ' + eg.message); } catch (e) {} }
  }
  var res = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ raw: Utilities.base64EncodeWebSafe(raw) })
  });
  var code = res.getResponseCode();
  if (code >= 200 && code < 300) { try { console.log('mmhMailApi_: gửi qua Gmail API · ' + (o.subject || '')); } catch (e) {} return; }
  try { console.warn('mmhMailApi_ ' + code + ': ' + res.getContentText().slice(0, 300)); } catch (e) {}
  throw new Error('Hệ thống đã gửi hết số email Google cho phép trong 24 giờ qua — email này chưa được gửi. Hạn mức tự phục hồi dần trong vòng 24 giờ; vui lòng thử lại sau hoặc báo Admin.');
}
function mmhB64_(bytesOrStr) {
  var b = typeof bytesOrStr === 'string' ? Utilities.newBlob(bytesOrStr).getBytes() : bytesOrStr;
  return Utilities.base64Encode(b).replace(/(.{76})/g, '$1\r\n');
}
function mmhHdr_(s) {   /* tiêu đề / tên có dấu ⇒ RFC 2047 */
  s = String(s == null ? '' : s);
  return /^[\x20-\x7E]*$/.test(s) ? s : '=?UTF-8?B?' + Utilities.base64Encode(Utilities.newBlob(s).getBytes()) + '?=';
}
function mmhBlob_(x) { return (x && typeof x.getBytes === 'function') ? x : (x && typeof x.getBlob === 'function' ? x.getBlob() : null); }
function mmhMime_(o, from) {
  var nl = '\r\n', id = Utilities.getUuid().replace(/-/g, '');
  var H = [];
  H.push('MIME-Version: 1.0');
  H.push('From: ' + (o.name ? mmhHdr_(o.name) + ' <' + from + '>' : from));
  H.push('To: ' + String(o.to || ''));
  if (o.cc) H.push('Cc: ' + String(o.cc));
  if (o.bcc) H.push('Bcc: ' + String(o.bcc));
  if (o.replyTo) H.push('Reply-To: ' + String(o.replyTo));
  H.push('Subject: ' + mmhHdr_(o.subject || ''));
  var text = String(o.body || '');
  var alt = 'alt' + id, rel = 'rel' + id, mix = 'mix' + id;
  var altPart = 'Content-Type: multipart/alternative; boundary="' + alt + '"' + nl + nl +
    '--' + alt + nl + 'Content-Type: text/plain; charset=UTF-8' + nl + 'Content-Transfer-Encoding: base64' + nl + nl + mmhB64_(text || ' ') + nl +
    (o.htmlBody ? '--' + alt + nl + 'Content-Type: text/html; charset=UTF-8' + nl + 'Content-Transfer-Encoding: base64' + nl + nl + mmhB64_(String(o.htmlBody)) + nl : '') +
    '--' + alt + '--' + nl;
  var body = altPart;
  var inl = o.inlineImages || {}, cids = Object.keys(inl);
  if (cids.length) {
    body = 'Content-Type: multipart/related; boundary="' + rel + '"' + nl + nl + '--' + rel + nl + altPart;
    cids.forEach(function (cid) {
      var b = mmhBlob_(inl[cid]); if (!b) return;
      body += '--' + rel + nl + 'Content-Type: ' + (b.getContentType() || 'image/png') + nl + 'Content-Transfer-Encoding: base64' + nl +
        'Content-ID: <' + cid + '>' + nl + 'Content-Disposition: inline; filename="' + cid + '"' + nl + nl + mmhB64_(b.getBytes()) + nl;
    });
    body += '--' + rel + '--' + nl;
  }
  var att = (o.attachments || []).map(mmhBlob_).filter(Boolean);
  if (att.length) {
    var m = 'Content-Type: multipart/mixed; boundary="' + mix + '"' + nl + nl + '--' + mix + nl + body;
    att.forEach(function (b) {
      var nm = b.getName() || 'file';
      m += '--' + mix + nl + 'Content-Type: ' + (b.getContentType() || 'application/octet-stream') + '; name="' + mmhHdr_(nm) + '"' + nl +
        'Content-Transfer-Encoding: base64' + nl + 'Content-Disposition: attachment; filename="' + mmhHdr_(nm) + '"; filename*=UTF-8\'\'' + encodeURIComponent(nm) + nl + nl +
        mmhB64_(b.getBytes()) + nl;
    });
    m += '--' + mix + '--' + nl;
    body = m;
  }
  return H.join(nl) + nl + body;
}
/* chẩn đoán: hạn mức email còn lại của tài khoản chạy script */
function mmhMailInfo_(probe) {
  var left = -1, me = '', api = ''; try { left = MailApp.getRemainingDailyQuota(); } catch (e) {} try { me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  if (probe && typeof Gmail !== 'undefined') { try { var pr = Gmail.Users.getProfile('me'); api = 'svc OK ' + (pr && pr.messagesTotal != null ? 'messages ' + pr.messagesTotal : ''); } catch (e) { api = 'svc ERR ' + String(e.message).slice(0, 140); } }
  else if (probe) { try { var r = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    api = r.getResponseCode() + ' ' + r.getContentText().replace(/\s+/g, ' ').slice(0, 120).replace(/"emailAddress":\s*"[^"]*"/, '"emailAddress":"…"'); } catch (e) { api = 'ERR ' + e.message; } }
  return { mailLeft: left, mailApi: true, apiProbe: api, sender: me ? me.replace(/^(.).*(@.*)$/, '$1…$2') : '' };
}
/* đếm email đã gửi từ tài khoản chạy script (hộp Đã gửi — gồm MailApp, Gmail API và thư gửi tay) trong `days` ngày gần nhất:
   theo ngày (giờ VN) · số thư · số người nhận (To + Cc + Bcc) · nhóm theo tiêu đề. Chỉ đọc, không trả địa chỉ email / nội dung. */
function mmhMailCount_(days) {
  days = Math.max(1, Math.min(7, +days || 2));
  if (typeof Gmail === 'undefined') return { err: 'Chưa bật dịch vụ nâng cao Gmail' };
  var t0 = Date.now(), ids = [], tok = null, cap = 1500;
  do {
    var r = Gmail.Users.Messages.list('me', { q: 'in:sent newer_than:' + days + 'd', maxResults: 500, pageToken: tok });
    (r.messages || []).forEach(function (m) { ids.push(m.id); }); tok = r.nextPageToken;
  } while (tok && ids.length < cap && Date.now() - t0 < 60000);
  var cnt = function (v) { return String(v || '').split(',').filter(function (s) { return /@/.test(s); }).length; };
  var grp = function (s) {
    s = String(s || '').replace(/^\s*(re|fw|fwd)\s*:\s*/i, '');
    var b = s.match(/^\s*(\[[^\]]{1,40}\])(\s*\[[^\]]{1,20}\])?/); if (b) return b[0].trim();
    var p = s.match(/^\s*\(([^)]{1,40})\)/); if (p) return '(' + p[1] + ')';
    return s.split(/\s+/).slice(0, 3).join(' ').slice(0, 40) || '(không tiêu đề)';
  };
  var day = {}, g = {}, last24 = { msg: 0, rcpt: 0 }, now = Date.now(), done = 0;
  for (var i = 0; i < ids.length && Date.now() - t0 < 240000; i++) {
    try {
      var m = Gmail.Users.Messages.get('me', ids[i], { format: 'metadata', metadataHeaders: ['To', 'Cc', 'Bcc', 'Subject'] });
      var h = {}; (m.payload && m.payload.headers || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
      var n = cnt(h.to) + cnt(h.cc) + cnt(h.bcc), at = +m.internalDate;
      var d = Utilities.formatDate(new Date(at), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), k = grp(h.subject);
      day[d] = day[d] || { msg: 0, rcpt: 0 }; day[d].msg++; day[d].rcpt += n;
      if (now - at < 864e5) { last24.msg++; last24.rcpt += n; g[k] = g[k] || { msg: 0, rcpt: 0 }; g[k].msg++; g[k].rcpt += n; }
      done++;
    } catch (e) {}
  }
  var top = Object.keys(g).map(function (k) { return [k, g[k].msg, g[k].rcpt]; }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, 40);
  var left = -1; try { left = MailApp.getRemainingDailyQuota(); } catch (e) {}
  return { days: days, found: ids.length, read: done, more: !!tok, last24h: last24, byDay: day, groups24h: top, mailLeft: left, ms: Date.now() - t0 };
}
