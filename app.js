/* thesischeck — page wiring */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var csvText = null;
  var LABEL = { error: "Can't be right", warn: "Check", info: "Note", ok: "Fine" };

  // tabs
  Array.prototype.forEach.call(document.querySelectorAll("nav button"), function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("nav button").forEach(function (x) { x.classList.toggle("on", x === b); });
      document.querySelectorAll("section.tab").forEach(function (s) { s.classList.toggle("on", s.id === "tab-" + b.dataset.tab); });
    });
  });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function render(target, findings, extraHtml, intro) {
    var count = { error: 0, warn: 0, info: 0, ok: 0 };
    findings.forEach(function (x) { count[x.level]++; });
    var h = '<div class="summary">';
    ["error", "warn", "info", "ok"].forEach(function (l) { if (count[l]) h += '<span class="chip ' + l + '">' + count[l] + " " + LABEL[l].toLowerCase() + "</span>"; });
    h += '<label class="toggle noprint"><input type="checkbox" class="hideok"> Hide the fine ones</label>';
    h += '<button class="btn ghost noprint printbtn" style="padding:6px 12px;font-size:14px">Print / save PDF</button></div>';
    if (intro) h += '<p class="lead">' + intro + "</p>";
    if (!findings.length) h += '<div class="empty">No statistics were recognised. Paste text with results such as “t(120) = 2.31, p = .02” or SPSS tables.</div>';
    findings.forEach(function (x) {
      h += '<div class="card ' + x.level + '"><h3><span class="lvl">' + LABEL[x.level] + "</span><span>" + esc(x.title) + "</span></h3><p>" + x.body + "</p>" +
        (x.snippet ? '<div class="snip">' + esc(x.snippet) + "</div>" : "") + "</div>";
    });
    if (extraHtml) h += extraHtml;
    target.innerHTML = h;
    target.querySelector(".hideok").addEventListener("change", function (e) { target.classList.toggle("hide-ok", e.target.checked); });
    target.querySelector(".printbtn").addEventListener("click", function () { window.print(); });
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- data tab ----------
  function setCsv(text, name) {
    csvText = text; $("csvName").textContent = name; $("runData").disabled = false;
  }
  $("csvFile").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function () { setCsv(r.result, f.name); }; r.readAsText(f);
  });
  $("demoData").addEventListener("click", function () {
    setCsv(window.TC_DEMO.csv, "Demo: synthetic survey, 384 respondents");
    $("codebook").value = window.TC_DEMO.codebook;
    runData();
  });
  $("runData").addEventListener("click", runData);
  function runData() {
    if (!csvText) return;
    try {
      var data = TCData.parseCSV(csvText), cb = TCData.parseCodebook($("codebook").value);
      var res = TCData.checkData(data, cb);
      var extra = "";
      if (res.descriptives.length) {
        extra = '<h2 style="margin-top:22px">Scale scores as they should be reported</h2><p class="lead">Average of each scale\'s items, after setting missing codes aside and reversing the declared items. A respondent with any item missing gets no score.</p><table class="desc"><tr><th>Scale</th><th style="text-align:right">N</th><th style="text-align:right">Mean</th><th style="text-align:right">SD</th></tr>' +
          res.descriptives.map(function (d) { return "<tr><td>" + esc(d.name) + "</td><td class=n>" + d.n + "</td><td class=n>" + d.mean.toFixed(2) + "</td><td class=n>" + d.sd.toFixed(2) + "</td></tr>"; }).join("") + "</table>";
      }
      render($("dataOut"), res.findings, extra, "Data file: " + res.n + " respondents, " + res.columns + " columns.");
    } catch (err) {
      $("dataOut").innerHTML = '<div class="card error"><h3><span class="lvl">Error</span><span>Could not read the file</span></h3><p>' + esc(err.message) + "</p></div>";
    }
  }

  // ---------- results tab ----------
  function loadMammoth(cb) {
    if (window.mammoth) return cb();
    var s = document.createElement("script"); s.src = "mammoth.browser.min.js"; s.onload = cb;
    s.onerror = function () { alert("Could not load the Word reader. Paste the text instead."); };
    document.head.appendChild(s);
  }
  $("docxFile").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    $("docxName").textContent = "Reading " + f.name + "…";
    var r = new FileReader();
    r.onload = function () {
      loadMammoth(function () {
        mammoth.convertToHtml({ arrayBuffer: r.result }).then(function (out) {
          $("resultsText").value = TCResults.htmlToText(out.value);
          $("docxName").textContent = f.name;
          runResults();
        }).catch(function (err) { $("docxName").textContent = "Could not read " + f.name + ": " + err.message; });
      });
    };
    r.readAsArrayBuffer(f);
  });
  $("demoResults").addEventListener("click", function () {
    var d = window.TC_DEMO;
    $("resultsText").value = d.results; $("sN").value = d.settings.N; $("sK").value = d.settings.k; $("sMin").value = d.settings.min; $("sMax").value = d.settings.max;
    $("docxName").textContent = "Example: invented results with planted errors";
    runResults();
  });
  $("runResults").addEventListener("click", runResults);
  function runResults() {
    var t = $("resultsText").value;
    if (!t.trim()) { $("resultsOut").innerHTML = '<div class="empty">Paste the results chapter or choose a Word file first.</div>'; return; }
    var st = { N: $("sN").value || null, k: $("sK").value || null, min: $("sMin").value, max: $("sMax").value };
    var res = TCResults.checkResults(t, st);
    render($("resultsOut"), res.findings, "", null);
  }
  // ---------- references tab ----------
  $("refDocx").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    $("refName").textContent = "Reading " + f.name + "…";
    var r = new FileReader();
    r.onload = function () {
      loadMammoth(function () {
        mammoth.convertToHtml({ arrayBuffer: r.result }).then(function (out) {
          $("refText").value = TCResults.htmlToText(out.value);
          $("refName").textContent = f.name;
        }).catch(function (err) { $("refName").textContent = "Could not read " + f.name + ": " + err.message; });
      });
    };
    r.readAsArrayBuffer(f);
  });
  $("demoRefs").addEventListener("click", function () {
    $("refText").value = window.TC_DEMO.references;
    $("refName").textContent = "Example: real and deliberately invented references";
    runRefs();
  });
  $("runRefs").addEventListener("click", runRefs);
  var refBusy = false;
  function runRefs() {
    if (refBusy) return;
    var t = $("refText").value;
    if (!t.trim()) { $("refsOut").innerHTML = '<div class="empty">Paste the text or choose a Word file first.</div>'; return; }
    var sp = TCRefs.splitDoc(t), refs = TCRefs.parseRefs(sp.refs);
    if (!refs.length) { $("refsOut").innerHTML = '<div class="empty">No references recognised. Put them under a “References” heading, one per line, each with a year.</div>'; return; }
    refBusy = true; $("runRefs").disabled = true;
    var limit = 200;
    $("refsOut").innerHTML = '<p class="lead">Looking up ' + Math.min(refs.length, limit) + ' reference(s) in Crossref…</p><div class="bar"><i id="refBar"></i></div>';
    TCRefs.checkRefs(refs, null, function (done, total) {
      $("refProgress").textContent = done + " of " + total;
      var b = $("refBar"); if (b) b.style.width = (100 * done / total) + "%";
    }, limit).then(function (results) {
      var findings = [];
      if (sp.found && sp.body.trim()) {
        var cites = TCRefs.inTextCitations(sp.body), cc = TCRefs.crossCheck(cites, refs);
        var nm = function (c) { return esc(c.surname) + " (" + c.year + ")"; };
        if (cc.missing.length) findings.push({ level: "error", title: cc.missing.length + " citation(s) not in the reference list", body: cc.missing.map(nm).join(", ") + ". Every source cited in the text must appear in the list." });
        if (cc.yearClash.length) findings.push({ level: "warn", title: cc.yearClash.length + " citation(s) with a different year from the list", body: "Cited with a year that differs by one from the reference list: " + cc.yearClash.map(nm).join(", ") + "." });
        if (cc.uncited.length) findings.push({ level: "warn", title: cc.uncited.length + " reference(s) never cited in the text", body: cc.uncited.map(function (r) { return esc(r.first) + " (" + r.year + ")"; }).join(", ") + ". APA style lists only sources cited in the text." });
        if (!cc.missing.length && !cc.uncited.length && !cc.yearClash.length) findings.push({ level: "ok", title: "Citations and reference list match", body: cites.length + " cited source(s) all appear in the list, and every listed reference is cited." });
      } else findings.push({ level: "info", title: "Citations not cross-checked", body: "No text was found before a “References” heading, so only the list itself was checked." });
      results.forEach(function (r) {
        var m = r.match, extra = "";
        if (m && m.title) extra = '<div class="match">Crossref: “' + esc(m.title) + "”" + (m.first ? ", " + esc(m.first) : "") + (m.year ? " (" + m.year + ")" : "") + (m.journal ? ", <i>" + esc(m.journal) + "</i>" : "") + (m.doi ? ' · <a href="https://doi.org/' + esc(encodeURI(m.doi)) + '" target="_blank" rel="noopener">doi.org/' + esc(m.doi) + "</a>" : "") + "</div>";
        var label = r.ref.first + (r.ref.year ? " (" + r.ref.year + ")" : "") + (r.ref.title ? ": " + r.ref.title.slice(0, 70) + (r.ref.title.length > 70 ? "…" : "") : "");
        findings.push({ level: r.level, title: label, body: r.msg + extra, snippet: r.ref.raw });
      });
      var order = { error: 0, warn: 1, info: 2, ok: 3 };
      findings.sort(function (a, b) { return order[a.level] - order[b.level]; });
      var skipped = refs.length > limit ? " Only the first " + limit + " were looked up." : "";
      render($("refsOut"), findings, "", refs.length + " reference(s) read." + skipped + " Crossref covers most international journals but not all African journals, books or reports, so a “Check” means look it up by hand, not that it is fake.");
    }).catch(function (err) {
      $("refsOut").innerHTML = '<div class="empty">The check stopped: ' + esc(err.message) + "</div>";
    }).then(function () { refBusy = false; $("runRefs").disabled = false; });
  }
})();
