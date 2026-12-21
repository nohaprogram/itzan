/* تحليل نتائج الطالبات — حسابات ونماذج Word المدرسة (مأخوذة من «مؤشر» ومربوطة بدرجات اتزان) */
window.ANA = (function(){
  var BN = ["ممتاز","جيد جدًا","جيد مرتفع","جيد","مقبول","ضعيف"], TN = ["","الأول","الثاني"];
  var GN = {1:"أول ثانوي", 2:"ثاني ثانوي", 3:"ثالث ثانوي"};
  function bands(fm){ return [.9,.8,.75,.7,.5,0].map(function(x){ return Math.round(x*fm*100)/100; }); }
  function f2(x){ return x === "" ? "" : (+x).toFixed(2); }
  function pc(x){ return x === "" ? "" : (x*100).toFixed(2)+"%"; }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function gradeOf(cl, students){
    var s = (students || []).filter(function(x){ return x.cls === cl; })[0]; if(s && +s.g) return +s.g;
    var t = String(cl || ""); return /ثالث/.test(t) ? 3 : /ثان/.test(t) ? 2 : /أول|اول/.test(t) ? 1 : 0;
  }
  /* d: {name, teacher, total, avg, fm, v:[درجات]} */
  function calc(d){
    var fm = +d.fm > 0 ? +d.fm : 20, LO = bands(fm), v = (d.v || []).filter(function(x){ return isFinite(x) && x >= 0 && x <= fm; }), n = v.length, t = +d.total || 0, r = {n:n, t:t, fm:fm};
    r.full = v.filter(function(x){ return x === fm; }).length; r.max = n ? Math.max.apply(null, v) : ""; r.min = n ? Math.min.apply(null, v) : "";
    r.cnt = LO.map(function(lo, k){ return v.filter(function(x){ return x >= lo && (k ? x < LO[k-1] : true); }).length; }); r.pct = r.cnt.map(function(c){ return n ? c/n : ""; });
    var m = n ? v.reduce(function(a, b){ return a+b; }, 0)/n : ""; r.mean = m; r.mp = n ? m/fm : "";
    r.sd = n > 1 ? Math.sqrt(v.reduce(function(a, b){ return a + Math.pow(b-m, 2); }, 0)/(n-1)) : "";
    r.weak = n ? (r.cnt[3]+r.cnt[4]+r.cnt[5])/n : "";
    r.msg = !n ? "" : !t ? "⚠ عدد طالبات الصف غير معروف" : n > t ? "⚠ المختبرات ("+n+") أكثر من عدد الطالبات ("+t+")" : "✓ البيانات سليمة";
    return r;
  }
  /* exams: سجلات الدوريات؛ يُجمع كل ما في مادة واحدة (وإن تعددت المعلمات والفصول) في عمود واحد كما في مؤشر */
  function build(exams, grade, lb, students, opt){
    var by = {}, order = [];
    (exams || []).forEach(function(e){
      if(e.lb !== lb || gradeOf(e.cl, students) !== grade) return;
      var o = by[e.sub]; if(!o){ o = by[e.sub] = {name:e.sub, teachers:{}, classes:{}, v:[], fm:+e.mx || 20, avg:""}; order.push(e.sub); }
      if(e.t) o.teachers[e.t] = 1; if(e.cl) o.classes[e.cl] = 1;
      (e.rows || []).forEach(function(r){ if(r.g > 1) o.v.push(+r.g); });
    });
    return order.sort(function(a, b){ return a.localeCompare(b, "ar"); }).map(function(k){
      var o = by[k]; o.teacher = Object.keys(o.teachers).join("، ");
      o.total = Object.keys(o.classes).reduce(function(a, c){ return a + (students || []).filter(function(x){ return x.cls === c; }).length; }, 0);
      if(opt && opt.gradeTotal){ var gt = (students || []).filter(function(x){ return +x.g === grade; }).length; if(gt) o.total = gt; }
      return o; });
  }
  var ROWS = function(fm){ return [["عدد الطالبات المختبرات", function(r){ return r.n; }], ["عدد الطالبات غير المختبرات", function(r){ return r.t ? Math.max(r.t-r.n, 0) : ""; }], ["عدد الحاصلات على الدرجة الكاملة ("+fm+")", function(r){ return r.full; }],
    ["أعلى درجة", function(r){ return f2(r.max); }], ["أدنى درجة", function(r){ return f2(r.min); }]]
    .concat(BN.map(function(n, k){ return ["نسبة الحاصلات على "+n, function(r){ return pc(r.pct[k]); }]; }))
    .concat([["الانحراف المعياري", function(r){ return f2(r.sd); }], ["نسبة الضعف النوعي (جيد + مقبول + ضعيف)", function(r){ return pc(r.weak); }], ["متوسط الدرجات من "+fm, function(r){ return f2(r.mean); }], ["النسبة المئوية للمتوسط", function(r){ return pc(r.mp); }]]); };
  function table(cols){
    if(!cols.length) return '<p class="hint">لا توجد درجات محفوظة لهذا الصف والدوري.</p>';
    var R = cols.map(calc), fm = R[0].fm;
    return '<div class="scroll"><table class="pltab"><thead><tr><th>المؤشر</th>'+cols.map(function(d){ return '<th>'+esc(d.name)+'<br><small class="hint">'+esc(d.teacher)+'</small></th>'; }).join("")+'</tr></thead><tbody>'+
      ROWS(fm).map(function(row){ return '<tr><td>'+esc(row[0])+'</td>'+R.map(function(r){ return '<td>'+esc(row[1](r))+'</td>'; }).join("")+'</tr>'; }).join("")+
      '<tr><td>فحص صحة البيانات</td>'+R.map(function(r){ return '<td>'+esc(r.msg)+'</td>'; }).join("")+'</tr></tbody></table></div>';
  }
  /* تعبئة نموذج المدرسة (Word) — نفس منطق مؤشر */
  async function word(cols, o){
    if(typeof JSZip === "undefined") throw new Error("jszip");
    var fin = !!o.final, res = await fetch("/forms/n"+(fin ? 41 : 40)+".docx", {cache:"no-cache"}); if(!res.ok) throw new Error("form");
    var z = await JSZip.loadAsync(await res.arrayBuffer()), x = new DOMParser().parseFromString(await z.file("word/document.xml").async("string"), "application/xml");
    var W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
    var kids = function(el, n){ return Array.prototype.filter.call(el.childNodes, function(c){ return c.namespaceURI === W && c.localName === n; }); };
    var all = function(el, n, ns){ return Array.prototype.slice.call(el.getElementsByTagNameNS(ns || W, n)); };
    var txt = function(el){ return all(el, "t").map(function(t){ return t.textContent; }).join("").trim(); };
    var mk = function(n, a){ var e = x.createElementNS(W, "w:"+n); for(var k in (a || {})) e.setAttributeNS(W, "w:"+k, a[k]); return e; };
    var rs = cols.map(calc);
    var val = function(lb, d, r){ var L = lb.replace(/\s+/g, " ");
      if(/^المادة/.test(L)) return d.name; if(L.indexOf("اسم المعلمة") >= 0) return d.teacher; if(L.indexOf("عدد طالبات") >= 0) return d.total || r.n;
      if(L.indexOf("درجة كاملة") >= 0 || L.indexOf("الدرجة الكاملة") >= 0) return r.full; if(L.indexOf("أعلى درجة") >= 0) return f2(r.max); if(L.indexOf("أدنى درجة") >= 0) return f2(r.min);
      if(L.indexOf("الانحراف") >= 0) return f2(r.sd); if(L.indexOf("الضعف النوعي") >= 0) return pc(r.weak); if(L.indexOf("إجمالي") >= 0) return d.avg;
      if(L.indexOf("النسبة المئوية") >= 0) return pc(r.mp); if(L.indexOf("متوسط") >= 0) return f2(r.mean);
      if(L.indexOf("الحاصلات على") >= 0){ var k = /ممتاز/.test(L) ? 0 : /جد/.test(L) ? 1 : /مرتفع/.test(L) ? 2 : /مقبول/.test(L) ? 4 : /ضعيف/.test(L) ? 5 : /جيد/.test(L) ? 3 : -1; return k < 0 ? "" : pc(r.pct[k]); }
      return ""; };
    var put = function(tc, v){ var p = kids(tc, "p")[0] || tc.appendChild(mk("p")); kids(p, "r").forEach(function(r){ r.remove(); }); if(v === "" || v == null) return;
      var r = mk("r"), pr = mk("rPr"); pr.appendChild(mk("rFonts", {ascii:"Traditional Arabic", hAnsi:"Traditional Arabic", cs:"Traditional Arabic"})); pr.appendChild(mk("sz", {val:"24"})); pr.appendChild(mk("szCs", {val:"24"})); pr.appendChild(mk("rtl"));
      var t = mk("t"); t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve"); t.textContent = String(v); r.appendChild(pr); r.appendChild(t); p.appendChild(r); };
    all(x, "txbxContent").forEach(function(tb){ var T = all(tb, "t"), k = 0, fill = [TN[o.term] || "", "الثانوية", GN[o.grade] || ""], yr = false;
      T.forEach(function(t){ var s = t.textContent; if(/^\s*\.{3,}\s*$/.test(s) && k < 3){ t.textContent = fill[k++]; } else if(!yr && /144/.test(s)){ t.textContent = s.replace("144", o.year || "1448"); yr = true; } }); });
    var body = all(x, "body")[0], sect = kids(body, "sectPr")[0], base = Array.prototype.filter.call(body.childNodes, function(n){ return n !== sect; });
    var pages = Math.max(1, Math.ceil(cols.length/7)), did = 1000;
    for(var pg = 0; pg < pages; pg++){ var nodes = base;
      if(pg){ var br = mk("p"), rr = mk("r"); rr.appendChild(mk("br", {type:"page"})); br.appendChild(rr); body.insertBefore(br, sect);
        nodes = base.map(function(n){ var c = n.cloneNode(true); body.insertBefore(c, sect); return c; });
        nodes.forEach(function(n){ if(n.nodeType !== 1) return; all(n, "docPr", WP).forEach(function(e){ e.setAttribute("id", String(++did)); });
          [n].concat(Array.prototype.slice.call(n.getElementsByTagName("*"))).forEach(function(e){ e.removeAttribute("w14:paraId"); e.removeAttribute("w14:textId"); }); }); }
      var tbl = nodes.filter(function(n){ return n.nodeType === 1 && n.namespaceURI === W && n.localName === "tbl"; })[0]; if(!tbl) continue;
      kids(tbl, "tr").forEach(function(tr){ var tcs = kids(tr, "tc"); if(tcs.length < 2) return; var lb = txt(tcs[0]);
        for(var j = 1; j < tcs.length; j++){ var c = pg*7 + j - 1; put(tcs[j], c < cols.length ? val(lb, cols[c], rs[c]) : ""); } }); }
    z.file("word/document.xml", new XMLSerializer().serializeToString(x));
    return await z.generateAsync({type:"blob", mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
  }
  /* مواد الصف التي لها درجات في دوريات أخرى ولم تُحفظ لهذا الدوري */
  function missing(exams, grade, lb, students){
    var have = {}, other = {};
    (exams || []).forEach(function(e){ if(gradeOf(e.cl, students) !== grade) return; if(e.lb === lb) have[e.sub] = 1; else { (other[e.sub] = other[e.sub] || {})[e.t || ""] = 1; } });
    return Object.keys(other).filter(function(k){ return !have[k]; }).sort().map(function(k){ return {sub:k, t:Object.keys(other[k]).filter(Boolean).join("، ")}; });
  }
  return {missing:missing, calc:calc, build:build, table:table, word:word, gradeOf:gradeOf, GN:GN};
})();
