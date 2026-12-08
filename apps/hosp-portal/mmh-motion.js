/* mmh-motion.js — bộ chuyển động dùng chung cho app MMH (skill mmh-ui-polish). Không phụ thuộc thư viện.
   window.MM: reveal · count · flash · swap · seg · stuck · toast · spark · skel · tween · flip · sheet · img · reduced
   Mọi hàm: giảm chuyển động ⇒ ra kết quả cuối ngay; lỗi ⇒ không làm mất nội dung. */
(function(){
  "use strict";
  if (window.MM) return;
  var mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches:false };
  var reduced = function(){ return !!mq.matches; };
  var EASE = { out:function(t){ return 1 - Math.pow(1 - t, 3); }, io:function(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2; } };
  var NF = (function(){ try { return new Intl.NumberFormat("vi-VN"); } catch(e){ return { format:String }; } })();

  /* R19: hiện dần khi phần tử vào khung nhìn. Tự hiện hết sau failMs dù IntersectionObserver lỗi. */
  function reveal(root, o){
    o = o || {}; root = root || document;
    var els = [].slice.call(root.querySelectorAll("[data-mm-reveal]:not(.mm-in)"));
    if (!els.length) return;
    els.forEach(function(el, i){ if (!el.style.getPropertyValue("--mm-i")) el.style.setProperty("--mm-i", o.stagger === false ? 0 : Math.min(i, 8)); });
    var show = function(el){ el.classList.add("mm-in"); };
    if (reduced() || !("IntersectionObserver" in window)) { els.forEach(show); return; }
    document.documentElement.classList.add("mm-on");
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ show(e.target); io.unobserve(e.target); } }); }, { rootMargin:"0px 0px -8% 0px" });
    els.forEach(function(el){ io.observe(el); });
    setTimeout(function(){ els.forEach(show); io.disconnect(); }, o.failMs || 1800);
  }

  /* R04: chạy số. fmt(v) tuỳ chọn; mặc định số nguyên kiểu Việt (1.234). Nhớ số cũ ở el._mmv. */
  function count(el, to, o){
    if (!el) return;
    o = o || {};
    var from = o.from != null ? o.from : (el._mmv != null ? el._mmv : parseFloat(String(el.textContent).replace(/\./g,"").replace(",", ".")) || 0);
    var fmt = o.fmt || function(v){ return NF.format(Math.round(v)); };
    el._mmv = to; el.classList.add("mm-num");
    if (el._mmr) cancelAnimationFrame(el._mmr);
    if (reduced() || from === to || !isFinite(from) || !isFinite(to)) { el.textContent = fmt(to); return; }
    var dur = o.dur || Math.min(900, 300 + Math.abs(to - from) / Math.max(1, Math.abs(to)) * 500), t0 = performance.now();
    (function step(now){
      var t = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(from + (to - from) * EASE.out(t));
      if (t < 1) el._mmr = requestAnimationFrame(step); else el._mmr = 0;
    })(t0);
  }

  /* R03: nháy nền kem 1 lần (chạy lại được). */
  function flash(el){ if (!el) return; el.classList.remove("mm-flash"); void el.offsetWidth; el.classList.add("mm-flash");
    setTimeout(function(){ el.classList.remove("mm-flash"); }, 1700); }

  /* R05 / R22: đổi DOM trong View Transition nếu trình duyệt có; trả Promise. */
  function swap(fn){
    if (reduced() || !document.startViewTransition) { fn(); return Promise.resolve(); }
    try { return document.startViewTransition(fn).finished.catch(function(){}); }
    catch(e){ fn(); return Promise.resolve(); }
  }

  /* R06: thanh chọn có nền trượt. Gọi lại sau khi đổi aria-pressed. */
  function seg(box){
    if (!box) return;
    var ind = box.querySelector(".mm-seg-ind"); if (!ind){ ind = document.createElement("i"); ind.className = "mm-seg-ind"; box.prepend(ind); }
    var on = box.querySelector('[aria-pressed="true"],.on,.active'); if (!on){ ind.style.width = "0"; return; }
    ind.style.width = on.offsetWidth + "px"; ind.style.transform = "translateX(" + on.offsetLeft + "px)";
    if (!box._mmseg){ box._mmseg = 1; box.addEventListener("click", function(){ requestAnimationFrame(function(){ seg(box); }); });
      if (window.ResizeObserver) new ResizeObserver(function(){ seg(box); }).observe(box); }
  }

  /* R09: thêm .mm-stuck cho thanh dính khi trang đã cuộn qua nó. */
  function stuck(bar){
    if (!bar || !("IntersectionObserver" in window)) return;
    var s = document.createElement("div"); s.style.cssText = "height:1px;margin-bottom:-1px;pointer-events:none";
    bar.parentNode.insertBefore(s, bar);
    new IntersectionObserver(function(es){ bar.classList.toggle("mm-stuck", !es[0].isIntersecting); }).observe(s);
  }

  /* R10: thông báo nhỏ đáy màn hình. */
  var tEl, tT;
  function toast(msg, ms){
    if (!tEl){ tEl = document.createElement("div"); tEl.className = "mm-toast"; tEl.setAttribute("role","status"); document.body.appendChild(tEl); }
    tEl.textContent = msg; clearTimeout(tT);
    requestAnimationFrame(function(){ tEl.classList.add("on"); });
    tT = setTimeout(function(){ tEl.classList.remove("on"); }, ms || 2600);
  }

  /* R12: sparkline SVG (chuỗi). o: w, h, area, dot, label. Vẽ nét: MM.sparkIn(svgEl). */
  function spark(vals, o){
    o = o || {}; var w = o.w || 96, h = o.h || 28, p = 2;
    var v = (vals || []).map(Number).filter(function(x){ return isFinite(x); });
    if (v.length < 2) return '<svg class="mm-spark" width="'+w+'" height="'+h+'" aria-hidden="true"></svg>';
    var mn = Math.min.apply(0, v), mx = Math.max.apply(0, v), r = mx - mn || 1;
    var pts = v.map(function(x, i){ return [p + i * (w - 2*p) / (v.length - 1), h - p - (x - mn) / r * (h - 2*p)]; });
    var d = pts.map(function(q, i){ return (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("");
    var last = pts[pts.length - 1];
    return '<svg class="mm-spark" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+(o.label || "Xu hướng")+'">' +
      (o.area === false ? "" : '<path class="ar" d="'+d+"L"+last[0].toFixed(1)+" "+(h-p)+"L"+p+" "+(h-p)+'Z"/>') +
      '<path class="ln" d="'+d+'"/>' + (o.dot === false ? "" : '<circle class="dot" r="2.2" cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'"/>') + "</svg>";
  }
  function sparkIn(svg){
    var ln = svg && svg.querySelector("path.ln"); if (!ln || reduced() || !ln.getTotalLength) return;
    var L = ln.getTotalLength(); ln.style.strokeDasharray = L; ln.style.strokeDashoffset = L;
    ln.animate([{ strokeDashoffset:L }, { strokeDashoffset:0 }], { duration:700, easing:"cubic-bezier(.22,1,.36,1)", fill:"forwards" });
  }

  /* R02: khung xương. kind: "list" (n dòng) | "card" | html tuỳ ý. */
  function skel(el, kind, n){
    if (!el) return; n = n || 4;
    var h = kind === "card" ? '<span class="mm-skel t"></span>' + '<span class="mm-skel l"></span>'.repeat(3)
          : '<span class="mm-skel l"></span>'.repeat(n);
    el.setAttribute("aria-busy","true"); el.innerHTML = h;
  }

  /* R13: tween số / mảng số (viewBox…). step(giá trị) gọi mỗi khung hình. Trả Promise. */
  function tween(from, to, dur, step, ease){
    var arr = Array.isArray(from), f = arr ? from : [from], t = arr ? to : [to], e = EASE[ease] || EASE.out;
    if (reduced() || !dur) { step(arr ? t : t[0]); return Promise.resolve(); }
    return new Promise(function(res){
      var t0 = performance.now();
      (function fr(now){
        var k = Math.min(1, (now - t0) / dur), q = e(k);
        var v = f.map(function(a, i){ return a + (t[i] - a) * q; });
        step(arr ? v : v[0]);
        if (k < 1) requestAnimationFrame(fr); else res();
      })(t0);
    });
  }

  /* R07: FLIP — ghi vị trí con theo data-key, gọi mutate(), rồi trượt từ chỗ cũ sang chỗ mới; con mới hiện mờ. */
  function flip(box, mutate, sel){
    sel = sel || "[data-key]";
    var before = {}; [].forEach.call(box.querySelectorAll(sel), function(el){ before[el.getAttribute("data-key")] = el.getBoundingClientRect(); });
    mutate();
    if (reduced() || !Element.prototype.animate) return;
    [].forEach.call(box.querySelectorAll(sel), function(el){
      var b = before[el.getAttribute("data-key")], a = el.getBoundingClientRect();
      if (!b) { el.animate([{ opacity:0, transform:"translateY(-6px)" }, { opacity:1, transform:"none" }], { duration:240, easing:"cubic-bezier(.22,1,.36,1)" }); return; }
      var dx = b.left - a.left, dy = b.top - a.top;
      if (dx || dy) el.animate([{ transform:"translate("+dx+"px,"+dy+"px)" }, { transform:"none" }], { duration:260, easing:"cubic-bezier(.22,1,.36,1)" });
    });
  }

  /* R08: thẻ trượt từ dưới, kéo xuống để đóng, Esc / bấm nền để đóng. Trả hàm close(). */
  function sheet(html, o){
    o = o || {};
    var bg = document.createElement("div"); bg.className = "mm-sheet-bg";
    var sh = document.createElement("div"); sh.className = "mm-sheet"; sh.setAttribute("role","dialog"); sh.setAttribute("aria-modal","true");
    if (o.label) sh.setAttribute("aria-label", o.label);
    if (typeof html === "string") sh.innerHTML = html; else sh.appendChild(html);
    document.body.append(bg, sh);
    requestAnimationFrame(function(){ bg.classList.add("on"); sh.classList.add("on"); });
    var done = false, y0 = null, dy = 0;
    function close(){
      if (done) return; done = true; bg.classList.remove("on"); sh.classList.remove("on"); sh.style.transform = "";
      document.removeEventListener("keydown", key);
      setTimeout(function(){ bg.remove(); sh.remove(); o.onClose && o.onClose(); }, reduced() ? 0 : 320);
    }
    function key(e){ if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key); bg.addEventListener("click", close);
    sh.addEventListener("touchstart", function(e){ if (sh.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = "none"; } }, { passive:true });
    sh.addEventListener("touchmove", function(e){ if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = "translateY(" + dy + "px)"; }, { passive:true });
    sh.addEventListener("touchend", function(){ if (y0 == null) return; sh.style.transition = ""; y0 = null; if (dy > 90) close(); else sh.style.transform = ""; });
    var f = sh.querySelector("button,[href],input,select,textarea"); f && setTimeout(function(){ f.focus({ preventScroll:true }); }, 60);
    return close;
  }

  /* R18: ảnh img.mm-img hiện mờ khi tải xong (ảnh lỗi vẫn hiện để thấy alt). */
  function img(root){
    [].forEach.call((root || document).querySelectorAll("img.mm-img:not(.ok)"), function(im){
      var ok = function(){ im.classList.add("ok"); };
      if (im.complete) ok(); else { im.addEventListener("load", ok, { once:true }); im.addEventListener("error", ok, { once:true }); }
    });
  }

  window.MM = { reduced:reduced, reveal:reveal, count:count, flash:flash, swap:swap, seg:seg, stuck:stuck, toast:toast,
    spark:spark, sparkIn:sparkIn, skel:skel, tween:tween, flip:flip, sheet:sheet, img:img, ease:EASE, version:"1.0" };
})();
