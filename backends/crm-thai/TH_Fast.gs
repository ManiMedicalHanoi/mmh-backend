/* TH_Fast.gs v1.0 (28/12/2026) — compressed answer cache. Same file in crm-thai and crm-thai-dental.
   Before: chunks of 90,000 characters. Thai / Vietnamese letters take 3 bytes each, so a chunk went over Google's 100 KB limit per key and the
   whole answer was silently NOT cached — every request read the sheet again (visit list 11.6 s measured on Thailand Dental).
   Now: gzip + one slot per name, overwritten when the data version changes, so the number of cache keys stays small (Google keeps about 1,000 keys and
   drops the ones that expire first, e.g. the keys that prevent double saving).
   Emergency switch: Script Property THF_OFF = 1 (back to the old cache). */
var THF = { KH: 95000 };
function thfOff_(){ if(THF.off == null){ try{ THF.off = props_().getProperty('THF_OFF') === '1'; }catch(e){ THF.off = false; } } return THF.off; }
function thfNum_(ver){ return Math.max.apply(null, String(ver).split('.').map(function(x){ return Number(x) || 0; })); }
function thfHead_(name){ try{ var h = CacheService.getScriptCache().get('f_' + name + '|H'); return h ? JSON.parse(h) : null; }catch(e){ return null; } }
function thfGet_(name, ver){
  try{
    var h = thfHead_(name); if(!h || h.v !== ver || !(h.n > 0)) return null;
    var ks = [], b = ''; for(var i = 0; i < h.n; i++) ks.push('f_' + name + '|' + h.g + '|' + i);
    var g = CacheService.getScriptCache().getAll(ks);
    for(var j = 0; j < h.n; j++){ var q = g[ks[j]]; if(q == null) return null; b += q; }
    if(b.length !== h.l) return null;
    return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b), 'application/x-gzip')).getDataAsString('UTF-8'));
  }catch(e){ return null; }                                        /* two requests writing at once ⇒ mixed chunks, gzip refuses ⇒ treated as a miss */
}
function thfPut_(name, ver, obj){
  try{
    var c = CacheService.getScriptCache(), h = thfHead_(name), a = thfNum_(ver);
    if(h && Number(h.a) > a + 2000) return false;                  /* a newer answer is already stored */
    var b = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(obj), 'application/json')).getBytes()), n = Math.ceil(b.length / THF.KH), g = h && h.g === 0 ? 1 : 0, m = {};
    if(n > 40) return false;
    for(var i = 0; i < n; i++) m['f_' + name + '|' + g + '|' + i] = b.substr(i * THF.KH, THF.KH);
    c.putAll(m, CFG.CACHE_TTL); c.put('f_' + name + '|H', JSON.stringify({ v: ver, a: a, g: g, n: n, l: b.length }), CFG.CACHE_TTL); return true;
  }catch(e){ return false; }
}
