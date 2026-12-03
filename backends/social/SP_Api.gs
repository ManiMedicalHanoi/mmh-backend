/* MMH Social Pulse — lệnh app gọi: spBoot · spPosts · spMarket · spSave · spWatch · spSetup · spDiag. */
var SP_WATCH_TYPES = ['Đối thủ', 'Bệnh viện', 'KOL', 'Hiệp hội', 'Khác'];
var SP_WATCH_GROUPS = ['Nha khoa', 'Nhãn khoa', 'Chung'];

function spSince_(days) { return spAddDays_(spDay_(), -(days || 120)); }
function spPick_(o, cols) { var r = {}; cols.forEach(function (c) { r[c] = o[c] === undefined ? '' : o[c]; }); return r; }
function spRowsOf_(tab, cols, keep) { return spObjs_(tab).filter(keep || function () { return true; }).map(function (o) { return cols.map(function (c) { var v = o[c]; return v === undefined ? '' : v; }); }); }

/** Dữ liệu mở app (gọn: cột + dòng mảng). */
function spBoot_(p, me) {
  var d = spSince_(Number(p.days) || 120);
  var C = {
    pd: ['Ngày', 'Trang ID', 'Người theo dõi', 'Theo dõi mới', 'Bỏ theo dõi', 'Lượt xem', 'Người xem', 'Tương tác'],
    po: ['Khoá', 'Trang ID', 'Ngày đăng', 'Loại', 'Chữ', 'Link', 'Ảnh', 'Lượt xem', 'Người xem', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Nhấp', 'Xem video', 'Có quảng cáo'],
    cm: ['Khoá', 'Trang ID', 'Tổng bình luận', 'Chưa trả lời', 'Chưa trả lời > 24 giờ', 'Thời gian trả lời TB (phút)'],
    ad: ['Kỳ', 'Ngày', 'Chiến dịch ID', 'Chiến dịch', 'Mục tiêu', 'Chi phí', 'Tiền tệ', 'Tiếp cận', 'Hiển thị', 'Tần suất', 'Nhấp', 'Kết quả', 'Loại kết quả', 'Cảnh báo'],
    ab: ['Chiến dịch ID', 'Chiều', 'Giá trị', 'Chi phí', 'Tiếp cận', 'Hiển thị', 'Nhấp', 'Kết quả'],
    wl: ['Khoá', 'Tên', 'Link', 'Loại', 'Nhóm', 'Ghi chú'],
    mk: ['Khoá', 'Link', 'Trang', 'Trang theo dõi', 'Ngày đăng', 'Chữ', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Là quảng cáo', 'Ngày bắt đầu chạy', 'Người lưu', 'Lưu lúc', 'Trạng thái Claude']
  };
  var cut = function (col) { return function (o) { return spS_(o[col]).slice(0, 10) >= d; }; };
  var out = {
    v: SP.VER, me: { pic: me.pic, admin: !!me.isAdmin },
    pages: spCfg_().pages.map(function (x) { return { id: String(x.id), name: x.name, key: x.key || '' }; }),
    cols: C,
    pd: spRowsOf_('PAGE_DAILY', C.pd, cut('Ngày')),
    po: spRowsOf_('POSTS', C.po, cut('Ngày đăng')).map(function (r) { r[4] = spS_(r[4]).slice(0, 400); return r; }),
    cm: spRowsOf_('COMMENTS_STATS', C.cm),
    ad: spRowsOf_('ADS', C.ad, cut('Ngày')),
    ab: spRowsOf_('ADS_BREAKDOWN', C.ab),
    wl: spRowsOf_('WATCHLIST', C.wl, function (o) { return spS_(o['Đang theo dõi']) !== 'Không'; }),
    mk: spRowsOf_('MARKET_POSTS', C.mk, cut('Lưu lúc')).map(function (r) { r[5] = spS_(r[5]).slice(0, 600); return r; }),
    last: { daily: spJson_('SP_LAST_daily', null), hourly: spJson_('SP_LAST_hourly', null) },
    meta: !!spProp_('SP_META_TOKEN', ''), claude: !!spProp_('SP_CLAUDE_KEY', '')
  };
  return out;
}

function spPosts_(p, me) {
  var pid = spS_(p.page), d = spSince_(Number(p.days) || 90);
  var rows = spObjs_('POSTS').filter(function (o) { return (!pid || spS_(o['Trang ID']) === pid) && spS_(o['Ngày đăng']).slice(0, 10) >= d; });
  return { items: rows.map(function (o) { delete o._row; return o; }) };
}
function spMarket_(p, me) {
  var d = spSince_(Number(p.days) || 90);
  return { items: spObjs_('MARKET_POSTS').filter(function (o) { return spS_(o['Lưu lúc']).slice(0, 10) >= d; }).map(function (o) { delete o._row; return o; }) };
}

/* ───────── F5 · lưu bài thị trường (mọi người đăng nhập; cùng link ⇒ cập nhật, không thêm dòng) ───────── */
function spLinkKey_(url) {
  var s = spS_(url);
  var m = s.match(/^https?:\/\/([^\/?#]+)([^?#]*)(\?[^#]*)?/i);
  if (!m) return '';
  var host = m[1].toLowerCase().replace(/^(www|m|mbasic|web|touch|business|mobile)\./, ''), path = m[2].replace(/\/+$/, '') || '/';
  var keep = /facebook\.com$/.test(host) ? ['story_fbid', 'id', 'fbid', 'v', 'set'] : [];
  var q = (m[3] || '').replace(/^\?/, '').split('&').filter(Boolean).map(function (kv) { var i = kv.indexOf('='); return [kv.slice(0, i < 0 ? kv.length : i).toLowerCase(), i < 0 ? '' : kv.slice(i + 1)]; })
    .filter(function (kv) { return keep.indexOf(kv[0]) >= 0; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).map(function (kv) { return kv[0] + '=' + kv[1]; });
  return (host + path).toLowerCase() + (q.length ? '?' + q.join('&') : '');
}
function spImgDir_() {
  var id = spProp_('SP_IMG_DIR', '');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('MMH Social Pulse · Ảnh bài thị trường');
  spProps_().setProperty('SP_IMG_DIR', f.getId());
  return f;
}
function spSave_(p, me) {
  var link = spS_(p.link), key = spLinkKey_(link);
  if (!key) return { ok: false, code: 'LINK', error: 'Cần link bài (bắt đầu bằng https://).' };
  var text = spS_(p.text).slice(0, 5000);
  var old = spKeys_('MARKET_POSTS')[key];
  var o = { 'Khoá': key, 'Link': link, 'Cập nhật lúc': spStamp_() };
  if (p.page !== undefined) o['Trang'] = spS_(p.page).slice(0, 200);
  if (p.watch !== undefined) o['Trang theo dõi'] = spS_(p.watch).slice(0, 60);
  if (p.at) o['Ngày đăng'] = spS_(p.at).slice(0, 16);
  if (text && (!old || text.length >= spS_(old['Chữ']).length)) o['Chữ'] = text;
  ['reactions:Cảm xúc', 'comments:Bình luận', 'shares:Chia sẻ'].forEach(function (x) { var a = x.split(':'); if (p[a[0]] !== undefined && p[a[0]] !== '') o[a[1]] = spN_(p[a[0]]); });
  if (p.isAd !== undefined) o['Là quảng cáo'] = spTrue_(p.isAd) ? 'Có' : 'Không';
  if (p.adStart) o['Ngày bắt đầu chạy'] = spS_(p.adStart).slice(0, 10);
  if (!old) { o['Nguồn'] = /^(ext|app)$/.test(spS_(p.src)) ? spS_(p.src) : 'app'; o['Người lưu'] = me.pic; o['Lưu lúc'] = spStamp_(); o['Trạng thái Claude'] = 'Đang chờ Claude'; }
  else if (o['Chữ'] && o['Chữ'] !== spS_(old['Chữ'])) o['Trạng thái Claude'] = 'Đang chờ Claude';
  if (p.img && String(p.img).length < 4.2e6) {
    try {
      var b64 = String(p.img).replace(/^data:[^,]+,/, '');
      var name = 'bai_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key)).slice(0, 12) + '.jpg';
      var f = spImgDir_().createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', name));
      o['Ảnh'] = f.getId();
    } catch (e) { spLog_('lưu ảnh bài', 'lỗi', e && e.message || e, 0); }
  }
  var r = spUpsert_('MARKET_POSTS', [o]);
  return { key: key, added: r.add === 1, status: o['Trạng thái Claude'] || spS_(old && old['Trạng thái Claude']) };
}

/* ───────── F5 · danh sách trang theo dõi (chỉ Admin). Chỉ trang công khai — không theo dõi trang cá nhân riêng tư. ───────── */
function spWatch_(p, me) {
  var op = spS_(p.op) || 'save';
  if (op === 'off') {
    var k0 = spS_(p.id); if (!spKeys_('WATCHLIST')[k0]) return { ok: false, code: 'NOTFOUND', error: 'Không thấy trang này.' };
    spUpsert_('WATCHLIST', [{ 'Khoá': k0, 'Đang theo dõi': 'Không', 'Cập nhật lúc': spStamp_() }]);
    return { id: k0 };
  }
  var name = spS_(p.name).slice(0, 200), link = spS_(p.link);
  if (!name) return { ok: false, code: 'NAME', error: 'Cần tên trang.' };
  if (link && !/^https?:\/\//i.test(link)) return { ok: false, code: 'LINK', error: 'Link phải bắt đầu bằng https://' };
  var type = SP_WATCH_TYPES.indexOf(spS_(p.type)) >= 0 ? spS_(p.type) : 'Khác';
  var grp = SP_WATCH_GROUPS.indexOf(spS_(p.group)) >= 0 ? spS_(p.group) : 'Chung';
  var id = spS_(p.id) || ('W' + Utilities.getUuid().replace(/-/g, '').slice(0, 10));
  var old = spKeys_('WATCHLIST')[id];
  var o = { 'Khoá': id, 'Tên': name, 'Link': link, 'Loại': type, 'Nhóm': grp, 'Ghi chú': spS_(p.note).slice(0, 500), 'Đang theo dõi': 'Có', 'Cập nhật lúc': spStamp_() };
  if (!old) { o['Người thêm'] = me.pic; o['Thêm lúc'] = spStamp_(); }
  spUpsert_('WATCHLIST', [o]);
  return { id: id, added: !old };
}

/* ───────── Cài đặt (Admin). Khoá bí mật chỉ nhận vào, KHÔNG bao giờ trả ra. ───────── */
function spSecretInfo_(k) { var at = spJson_(k + '_AT', null); return { set: !!spProp_(k, ''), at: at && at.at || '', by: at && at.by || '' }; }
function spSetup_(p, me) {
  var op = spS_(p.op) || 'status';
  var canRead = me.isAdmin || me.byKey;
  if (!canRead) return spDeny_();
  if (op === 'status') {
    var cfg = spCfg_();
    return { meta: spSecretInfo_('SP_META_TOKEN'), claude: spSecretInfo_('SP_CLAUDE_KEY'), pages: cfg.pages, acts: cfg.acts, pm: cfg.pm, qm: cfg.qm,
      apiV: spApiV_(), book: spBook_().getUrl(), cur: spJson_('SP_CUR', null) ? { job: spJson_('SP_CUR', {}).job, i: spJson_('SP_CUR', {}).i, total: (spJson_('SP_CUR', {}).tasks || []).length } : null,
      last: { daily: spJson_('SP_LAST_daily', null), hourly: spJson_('SP_LAST_hourly', null) } };
  }
  if (op === 'discover') {
    var accts = spAdPages_('me/accounts', { fields: 'id,name,category', limit: 100 }).map(function (a) { return { id: String(a.id), name: a.name, category: a.category }; });
    var ads = spAdPages_('me/adaccounts', { fields: 'id,name,currency,account_status', limit: 100 }).map(function (a) { return { id: a.id, name: a.name, currency: a.currency, status: a.account_status }; });
    return { pages: accts, acts: ads };
  }
  if (op === 'run') { var job = /^(daily|hourly)$/.test(spS_(p.job)) ? spS_(p.job) : null; return spRun_(job); }
  if (op === 'triggers') return { triggers: spTriggers_() };
  if (me.byKey) return spDeny_();                                   // lệnh bằng khoá chỉ xem / chạy
  if (op === 'save') {
    var who = { at: spStamp_(), by: me.pic };
    if (p.meta !== undefined && spS_(p.meta)) {
      var tok = spS_(p.meta);
      try { spGraph_('me', { fields: 'id,name' }, tok); }
      catch (e) { return { ok: false, code: 'META', error: 'Khoá Meta không dùng được: ' + spScrub_(e.message).split(tok).join('[khoá]') }; }
      spProps_().setProperty('SP_META_TOKEN', tok); spProps_().setProperty('SP_META_TOKEN_AT', JSON.stringify(who));
    }
    if (p.claude !== undefined && spS_(p.claude)) { spProps_().setProperty('SP_CLAUDE_KEY', spS_(p.claude)); spProps_().setProperty('SP_CLAUDE_KEY_AT', JSON.stringify(who)); }
    if (p.pages !== undefined) {
      var pages = (typeof p.pages === 'string' ? JSON.parse(p.pages) : p.pages || []).map(function (x) { return { id: spS_(x.id), name: spS_(x.name).slice(0, 80), key: spS_(x.key).slice(0, 20) }; }).filter(function (x) { return /^\d+$/.test(x.id); });
      spProps_().setProperty('SP_PAGES', JSON.stringify(pages));
    }
    if (p.acts !== undefined) {
      var acts = (typeof p.acts === 'string' ? JSON.parse(p.acts) : p.acts || []).map(function (a) { a = spS_(a); return /^act_/.test(a) ? a : 'act_' + a; }).filter(function (a) { return /^act_\d+$/.test(a); });
      spProps_().setProperty('SP_ACTS', JSON.stringify(acts));
    }
    ['pm:SP_PAGE_METRICS', 'qm:SP_POST_METRICS'].forEach(function (x) {
      var a = x.split(':'); if (p[a[0]] === undefined) return;
      var v = typeof p[a[0]] === 'string' ? JSON.parse(p[a[0]]) : p[a[0]];
      spProps_().setProperty(a[1], JSON.stringify(v || {}));
    });
    if (p.apiV !== undefined && /^v\d+\.\d+$/.test(spS_(p.apiV))) spProps_().setProperty('SP_META_V', spS_(p.apiV));
    spLog_('cài đặt', 'lưu', 'người lưu ' + me.pic, 0);
    return spSetup_({ op: 'status' }, me);
  }
  if (op === 'clear') {
    var k = spS_(p.which) === 'claude' ? 'SP_CLAUDE_KEY' : 'SP_META_TOKEN';
    spProps_().deleteProperty(k); spProps_().deleteProperty(k + '_AT');
    spLog_('cài đặt', 'xoá khoá', k + ' · ' + me.pic, 0);
    return { cleared: k === 'SP_CLAUDE_KEY' ? 'claude' : 'meta' };
  }
  return { ok: false, code: 'OP', error: 'Lệnh cài đặt lạ.' };
}

/* ───────── chẩn đoán (chỉ đọc) ───────── */
function spDiag_(p, me) {
  var ss = spBook_(), tabs = {};
  Object.keys(SPT).forEach(function (t) { var sh = ss.getSheetByName(t); tabs[t] = sh ? Math.max(0, sh.getLastRow() - 1) : -1; });
  var out = { v: SP.VER, tabs: tabs, meta: !!spProp_('SP_META_TOKEN', ''), claude: !!spProp_('SP_CLAUDE_KEY', ''),
    pages: spCfg_().pages.length, acts: spCfg_().acts.length, cur: !!spProp_('SP_CUR', ''),
    last: { daily: spJson_('SP_LAST_daily', null), hourly: spJson_('SP_LAST_hourly', null) } };
  if (me.isAdmin || me.byKey) {
    var lg = spObjs_('LOG').slice(-15);
    out.log = lg.map(function (o) { return [spS_(o['Giờ']), spS_(o['Việc']), spS_(o['Kết quả']), spScrub_(o['Chi tiết']).slice(0, 300)]; });
    try { out.triggers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) {}
  }
  return out;
}
