/*************************************************************************************************
 * MKT_EventHubSua.gs — Event Hub v3.0 (28/12/2026, góp ý của nhóm Marketing trên app Sự kiện MKT)
 * ① ehCheo_: hai sự kiện CÙNG NGÀY đang nối nhầm dòng của nhau ở file MKT Offline ⇒ tự trả về đúng dòng.
 *    Chỉ đổi khi chữ RIÊNG của mỗi dòng (có ở dòng này, không có ở dòng kia) khớp với tên file kế hoạch / tên / địa điểm của sự kiện BÊN KIA
 *    rõ hơn hẳn sự kiện đang giữ nó, ở CẢ HAI phía. Ghi nhật ký; không xoá, không gộp sự kiện nào.
 *    ehHopHon_: lúc ghép lần đầu, ngày có nhiều dòng mà app mới có 1 sự kiện ⇒ không nhận dòng kém khớp hơn dòng khác.
 * ② ehFormTplBan_: mẫu việc có sẵn trong tab TEMPLATE của sổ Event Hub, dùng khi chưa dán link mẫu SOP "Master v…" và sheet "Event form_Task" không còn
 *    (trước đây app chỉ nhận được câu báo lỗi, hộp Chọn việc theo mẫu đứng mãi ở màn chờ).
 * ③ ehMauTick_: đọc lại mẫu việc 30 phút / lần trong lượt chạy nền ⇒ người dùng luôn nhận bản đã đọc sẵn. ehMeNhanh_: biết quyền mà không phải mở sổ.
 *************************************************************************************************/
var EH_CH = { GAP: .5 };
function ehChuRieng_(a, b){ var B = {}; ehWords_(b).forEach(function(w){ B[w] = 1; }); var o = {}; ehWords_(a).forEach(function(w){ if (!B[w] && !/^\d+$/.test(w)) o[w] = 1; }); return Object.keys(o); }
/* phần chữ riêng của 1 dòng có mặt trong tên file kế hoạch, tên, địa điểm của sự kiện (KHÔNG xét tên dòng đang nối) */
function ehKhop_(ev, chu){ if (!chu.length) return 0; var s = {}; ehWords_([ev._fn, ev.name, ev.venue, ev.city].map(ehS_).join(' ')).forEach(function(w){ s[w] = 1; }); return chu.filter(function(w){ return s[w]; }).length / chu.length; }
function ehCheo_(events){
  var L = events.filter(function(e){ return ehS_(e.offlineName) && ehS_(e.start) && !ehS_(e.sample) && !ehS_(e.mergedTo); }), out = [];
  L.forEach(function(a, i){ L.slice(i + 1).forEach(function(b){
    if (ehS_(a.start) !== ehS_(b.start)) return;
    var na = ehS_(a.offlineName), nb = ehS_(b.offlineName), ra = ehChuRieng_(na, nb), rb = ehChuRieng_(nb, na); if (!ra.length || !rb.length) return;
    if (ehKhop_(a, rb) - ehKhop_(a, ra) < EH_CH.GAP || ehKhop_(b, ra) - ehKhop_(b, rb) < EH_CH.GAP) return;
    a.offlineName = nb; b.offlineName = na; out.push([a, b]);
  }); });
  return out;
}
function ehHopHon_(ev, khac, o){ return khac.some(function(x){ var rx = ehChuRieng_(x.name, o.name), ro = ehChuRieng_(o.name, x.name); return rx.length && ehKhop_(ev, rx) - ehKhop_(ev, ro) >= EH_CH.GAP; }); }

/* ── mẫu việc có sẵn (tab TEMPLATE) ── cùng dạng { forms: { SEMINAR: { phases: [{ no, name, tasks }] } } }; e = số ngày so với ngày D, unit = Lịch | Làm việc */
function ehFormTplBan_(force){
  var c = CacheService.getScriptCache(), hit = !force && c.get('eh_form_ban'); if (hit){ try { return JSON.parse(hit); } catch(e){} }
  var T = ehRead_(ehBook_(), 'TEMPLATE'), nhom = {}, thu = [];
  T.forEach(function(t){
    var g = ehS_(t.group); if (!g) return;
    if (!nhom[g]){ var m = /^\s*(\d+)\s*[.)]?\s*(.*)$/.exec(g); nhom[g] = { no: m ? m[1] : String(thu.length + 1), name: m && m[2] ? m[2] : g, group: g, role: '', tasks: [] }; thu.push(g); }
    if (/lớn/i.test(ehS_(t.kind))){ nhom[g].role = ehS_(t.role); return; }
    var title = ehTaskFix_(ehS_(t.title)); if (!title) return;
    nhom[g].tasks.push({ no: nhom[g].no + '.' + (nhom[g].tasks.length + 1), title: title, pic: '', role: ehS_(t.role), s: null, e: ehS_(t.offset) === '' ? null : +t.offset, unit: ehS_(t.unit), sText: '', eText: '',
                         proof: ehS_(t.proof), hint: ehS_(t.hint), apply: ehS_(t.apply), milestone: ehS_(t.milestone) });
  });
  if (!thu.length) return { ok:false, error:'Tab TEMPLATE của sổ dữ liệu sự kiện chưa có việc mẫu nào.' };
  var forms = {};
  Object.keys(EH_FORM_KEYS).forEach(function(k){
    var F = EH_FORM_KEYS[k];
    forms[k] = { label: F, type: F, phases: thu.map(function(g){ var n = nhom[g];
      return { no: n.no, name: n.name, group: n.group, role: n.role, tasks: n.tasks.filter(function(t){ return !(t.apply === 'Triển lãm' && k !== 'EXHIBITION') && !(t.apply === 'Workshop' && k !== 'WORKSHOP'); }).map(function(t){
        var x = {}; for (var j in t) x[j] = t[j]; x.key = 'TPL|' + k + '|' + n.no + '|' + ehNorm_(t.title).slice(0, 60); return x; }) }; }).filter(function(p){ return p.tasks.length; }) };
  });
  var out = { ok:true, ban:1, sheet:'TEMPLATE', at: ehNow_(), forms: forms };
  try { c.put('eh_form_ban', JSON.stringify(out), 21600); } catch(e){}
  return out;
}
/* việc đã tick từ mẫu có sẵn ⇒ dòng TASKS, cùng dạng việc sinh theo mẫu trước đây; việc trùng tên đã có ⇒ bỏ, hạng mục đã có ⇒ dùng lại */
function ehBanTasks_(F, e, picks, me, existing){
  var fk = ehFormKeyOf_(e.type), form = F.forms[fk] || F.forms.SEMINAR, want = {}, have = {}, cha = {}, out = [], order = 0, smp = ehS_(e.sample) ? 'x' : '';
  (picks || []).forEach(function(p){ if (p && p.key) want[String(p.key)] = p; });
  (existing || []).forEach(function(t){ if (ehS_(t.eventId) !== e.id) return; order = Math.max(order, +t.order || 0); have[ehNorm_(t.title)] = 1; if (!ehS_(t.parentId) && ehS_(t.group) && !cha[ehS_(t.group)]) cha[ehS_(t.group)] = ehS_(t.id); });
  form.phases.forEach(function(ph){
    var L = ph.tasks.filter(function(t){ return want[t.key] && !have[ehNorm_(t.title)]; }); if (!L.length) return;
    var goc = function(o){ var b = { eventId: e.id, group: ph.group, status: 'Chưa làm', note: '', order: ++order, doneAt: '', updatedAt: ehNow_(), updatedBy: me.pic, createdBy: me.pic, formKey: fk + ' TPL', sample: smp }; for (var k in o) b[k] = o[k]; return b; };
    if (!cha[ph.group]){ var id = ehId_('T'); cha[ph.group] = id; out.push(goc({ id: id, parentId: '', title: ph.name, role: ph.role, pic: ehS_(e[ph.role]), due: '', offset: '', unit: '', dueManual: '', proof: '', hint: '' })); }
    L.forEach(function(t){
      var p = want[t.key], man = /^\d{4}-\d{2}-\d{2}$/.test(ehS_(p.due)) ? ehS_(p.due) : '', off = t.e == null || man ? '' : t.e;
      out.push(goc({ id: ehId_('T'), parentId: cha[ph.group], title: t.title, role: t.role, pic: p.pic != null ? ehS_(p.pic) : ehS_(e[t.role]), due: man || ehDue_(e, off, t.unit), offset: off, unit: man ? '' : t.unit, dueManual: man ? 'x' : '',
                     proof: t.proof, hint: t.hint, milestone: t.milestone })); });
  });
  return out;
}
function ehMauTick_(){ var c = CacheService.getScriptCache(); if (c.get('eh_mau_t')) return; c.put('eh_mau_t', '1', 1800); ehFormTpl_(true); }

/* ai đang hỏi + có phải quản lý — không mở sổ khi danh sách quản lý còn trong đệm */
function ehMeNhanh_(p){
  var me = tfWho_(p); if (me.err) return me;
  me.manager = !!me.admin || /^(director|hod|manager|leader)$/.test(me.level);
  if (!me.manager){
    var c = CacheService.getScriptCache(), L = null; try { L = JSON.parse(c.get('eh_mgrs') || 'null'); } catch(e){}
    if (!L){ L = ehMgrs_(ehBook_()); try { c.put('eh_mgrs', JSON.stringify(L), 1500); } catch(e){} }
    me.manager = L.indexOf(me.pic) >= 0;
  }
  return me;
}
