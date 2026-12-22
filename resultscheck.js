/* thesischeck — results-chapter checker. checkResults(text, settings) -> findings */
(function (g) {
  "use strict";
  var S = g.TCStats;
  var NUM = "[-]?\\s?\\d*\\.?\\d+";
  var P_RE = /(?:\bp(?:-value)?|\bsig(?:\.|nificance)?(?:\s+value)?)\s*(=|<=|>=|<|>|≤|≥|\bof\b|\bwas\b|\bis\b)\s*(0?\.\d+|0|1(?:\.0+)?)/i;

  function norm(t) {
    return t.replace(/[\u2212\u2013\u2014]/g, "-").replace(/\u00a0/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/\r/g, "");
  }
  function dec(s) { s = String(s).trim(); var i = s.indexOf("."); return i < 0 ? 0 : s.length - i - 1; }
  function val(s) { return parseFloat(String(s).replace(/\s/g, "")); }
  function half(s) { return 0.5 * Math.pow(10, -dec(s)); }
  function fmtP(p) { return p < 0.001 ? "< .001" : p.toFixed(3).replace(/^0/, ""); }
  function f(x, d) { return x == null || isNaN(x) ? "–" : x.toFixed(d == null ? 3 : d); }
  function snip(text, i, len) { var a = Math.max(0, i - 50), b = Math.min(text.length, i + len + 50); return (a > 0 ? "…" : "") + text.slice(a, b).replace(/\s+/g, " ").trim() + (b < text.length ? "…" : ""); }

  function readP(after) {
    var m = after.match(P_RE);
    if (!m || m.index > 70) return null;
    var op = m[1].toLowerCase();
    if (op === "of" || op === "was" || op === "is") op = "=";
    if (op === "≤") op = "<="; if (op === "≥") op = ">=";
    return { op: op, str: m[2], v: val(m[2]) };
  }

  // p range implied by a reported statistic, allowing for its rounding
  function pRange(fn, statStr) {
    var v = Math.abs(val(statStr)), h = half(statStr), lo = Math.max(0, v - h), hi = v + h;
    return { min: fn(hi), max: fn(lo), mid: fn(v) };
  }

  // compare reported p with computed range; returns {level, msg}
  function judge(rep, pr) {
    var zero = rep.op === "=" && rep.v === 0;
    var consistent;
    if (zero) consistent = pr.min < 0.0005;
    else if (rep.op === "=") consistent = !(rep.v + half(rep.str) < pr.min || rep.v - half(rep.str) > pr.max);
    else if (rep.op === "<" || rep.op === "<=") consistent = pr.min < rep.v + 1e-12;
    else consistent = pr.max > rep.v - 1e-12;
    var repSig = zero || ((rep.op === "<" || rep.op === "<=") && rep.v <= 0.05) || (rep.op === "=" && rep.v < 0.05);
    var compSig = pr.max < 0.05, compNs = pr.min >= 0.05;
    if (consistent) return { level: "ok", msg: "Reported p " + rep.op + " " + rep.str + " fits the statistic (recomputed p " + fmtP(pr.mid) + ")." + (zero ? " Write it as p < .001: a p-value is never exactly zero." : "") };
    if ((repSig && compNs) || (!repSig && compSig))
      return { level: "error", msg: "Reported p " + rep.op + " " + rep.str + " but the statistic gives p " + fmtP(pr.mid) + ". <b>This changes the conclusion</b> (significant vs not significant at .05)." };
    return { level: "warn", msg: "Reported p " + rep.op + " " + rep.str + " but the statistic gives p " + fmtP(pr.mid) + ". The conclusion at .05 is the same, but the numbers do not match." };
  }

  function checkResults(raw, st) {
    st = st || {};
    var text = norm(raw), out = [], zeroP = 0;
    var N = st.N ? +st.N : null, k = st.k ? +st.k : null;
    var dfRes = N && k ? N - k - 1 : null;
    var add = function (level, kind, title, body, sn) { out.push({ level: level, kind: kind, title: title, body: body, snippet: sn || "" }); };
    var rx = function (src, flags) { return new RegExp(src, flags || "g"); };
    var m;

    // ---- tests reported in text ----
    var tests = [
      { name: "t", re: rx("\\bt\\s*\\(\\s*(\\d+(?:\\.\\d+)?)\\s*\\)\\s*=\\s*(" + NUM + ")"), df: function (m) { return [val(m[1])]; }, stat: 2,
        fn: function (df) { return function (x) { return S.pT(x, df[0]); }; } },
      { name: "F", re: rx("\\bF\\s*\\(\\s*(\\d+)\\s*,\\s*(\\d+(?:\\.\\d+)?)\\s*\\)\\s*=\\s*(" + NUM + ")"), df: function (m) { return [val(m[1]), val(m[2])]; }, stat: 3,
        fn: function (df) { return function (x) { return S.pF(x, df[0], df[1]); }; } },
      { name: "r", re: rx("\\br\\s*\\(\\s*(\\d+)\\s*\\)\\s*=\\s*(" + NUM + ")"), df: function (m) { return [val(m[1])]; }, stat: 2,
        fn: function (df) { return function (x) { return S.pR(x, df[0]); }; } },
      { name: "χ²", re: rx("(?:χ\\s*2|χ²|chi-?squared?|\\bX\\s*2|\\bx²)\\s*\\(\\s*(\\d+)(?:\\s*,\\s*N\\s*=\\s*\\d+)?\\s*\\)\\s*=\\s*(" + NUM + ")", "gi"), df: function (m) { return [val(m[1])]; }, stat: 2,
        fn: function (df) { return function (x) { return S.pChi2(x, df[0]); }; } },
      { name: "z", re: rx("\\b[zZ]\\s*=\\s*(" + NUM + ")"), df: function () { return []; }, stat: 1,
        fn: function () { return function (x) { return S.pZ(x); }; } },
      // without degrees of freedom: use the sample size and predictors from settings
      { name: "t", nodf: true, re: rx("\\bt(?:-value|-statistic|\\s+value|\\s+statistic)?\\s*(?:=|of|was)\\s*(" + NUM + ")"), df: function () { return dfRes ? [dfRes] : null; }, stat: 1,
        fn: function (df) { return function (x) { return S.pT(x, df[0]); }; } },
      { name: "F", nodf: true, re: rx("\\bF(?:-value|-statistic|-ratio|\\s+value|\\s+statistic|\\s+ratio)?\\s*(?:=|of|was)\\s*(" + NUM + ")"), df: function () { return dfRes ? [k, dfRes] : null; }, stat: 1,
        fn: function (df) { return function (x) { return S.pF(x, df[0], df[1]); }; } },
      { name: "r", nodf: true, re: rx("\\br\\s*=\\s*(" + NUM + ")"), df: function () { return N ? [N - 2] : null; }, stat: 1,
        fn: function (df) { return function (x) { return S.pR(x, df[0]); }; } }
    ];
    var checkedTests = 0, unchecked = 0;
    tests.forEach(function (T) {
      T.re.lastIndex = 0;
      while ((m = T.re.exec(text))) {
        var statStr = m[T.stat].replace(/\s/g, ""), rep = readP(text.slice(m.index + m[0].length, m.index + m[0].length + 90));
        var sn = snip(text, m.index, m[0].length + 30);
        if (T.name === "r" && Math.abs(val(statStr)) > 1) { add("error", "impossible", "A correlation larger than 1", "r = " + statStr + " is impossible: correlations lie between −1 and +1.", sn); continue; }
        if ((T.name === "F" || T.name === "χ²") && val(statStr) < 0) { add("error", "impossible", "A negative " + T.name, T.name + " cannot be negative.", sn); continue; }
        if (!rep) continue;
        if (rep.op === "=" && rep.v === 0) zeroP++;
        var df = T.df(m);
        if (!df) { unchecked++; continue; }
        var pr = pRange(T.fn(df), statStr), j = judge(rep, pr);
        checkedTests++;
        var label = T.name + (df.length ? "(" + df.join(", ") + ")" : "") + " = " + statStr;
        if (j.level !== "ok" || T.nodf) {
          add(j.level, "p", (j.level === "ok" ? "Consistent: " : j.level === "error" ? "p-value does not fit: " : "p-value mismatch: ") + label,
            j.msg + (T.nodf ? " <i>Degrees of freedom assumed from N = " + N + " and " + k + " predictor(s).</i>" : ""), sn);
        } else add("ok", "p", "Consistent: " + label, j.msg, sn);
      }
    });

    // ---- percentages: "X out of Y ... Z%" ----
    var pctRe = /(\d+)\s+(?:out of|of)\s+(\d+)([^\d%]{0,100}?)(\d+(?:\.\d+)?)\s*(?:%|per\s?cent)/gi;
    while ((m = pctRe.exec(text))) {
      var x = +m[1], y = +m[2], z = m[4];
      if (y === 0 || x > y) continue;
      var exact = 100 * x / y, ok = Math.abs(exact - val(z)) <= half(z) + 0.051;
      add(ok ? "ok" : "error", "percent", ok ? "Percentage adds up: " + x + "/" + y : "Percentage does not add up: " + x + " of " + y + " is not " + z + "%",
        x + " ÷ " + y + " = " + exact.toFixed(2) + "%." + (ok ? "" : " The text reports " + z + "%."), snip(text, m.index, m[0].length));
    }

    // ---- Cronbach's alpha values ----
    var aRe = /(?:cronbach'?s?\s+(?:alpha|α)(?:\s+coefficient)?(?:\s+values?)?|alpha\s+coefficient|\bα)\s*(?:=|of|was|is|:)?\s*(-?\s?\d*\.\d+|\d+)/gi;
    while ((m = aRe.exec(text))) {
      var before = text.slice(Math.max(0, m.index - 40), m.index).toLowerCase();
      var a = val(m[1]);
      if (/significan|level/.test(before) || (a <= 0.1 && a > 0)) continue;
      var sna = snip(text, m.index, m[0].length);
      if (a > 1 || a < 0) add("error", "alpha", "Impossible Cronbach's alpha: " + m[1], "Alpha cannot be above 1. A negative alpha means an item was not reversed or was mis-entered; it is never a usable reliability.", sna);
      else if (a === 1) add("warn", "alpha", "Alpha of exactly 1.00", "A perfect alpha almost never happens with real survey data. Check that the items are not copies of each other.", sna);
      else if (a < 0.7) add("info", "alpha", "Alpha below 0.70: " + m[1], "Below the usual 0.70 threshold; the thesis should say how it handled this.", sna);
    }

    // ---- means outside the answer scale ----
    if (st.min != null && st.max != null && st.min !== "" && st.max !== "") {
      var mRe = /\b(?:M|[Mm]ean(?:\s+score)?|[Aa]verage(?:\s+score)?)\s*(?:value\s*)?(?:=|of|was|is|:)\s*(\d*\.?\d+)(?!\s*%)/g;
      while ((m = mRe.exec(text))) {
        var mv = val(m[1]);
        if (mv > +st.max || mv < +st.min) add("error", "mean", "Mean of " + m[1] + " is outside the " + st.min + "–" + st.max + " scale",
          "A mean of answers on a " + st.min + "–" + st.max + " scale cannot be " + m[1] + ". Check for missing-value codes such as 99 left in the data, or a typing error.", snip(text, m.index, m[0].length));
      }
    }

    // ---- R squared, adjusted R squared, F from R squared (per paragraph) ----
    text.split(/\n\s*\n|\n/).forEach(function (para) {
      var r2 = null, adj = null, fm;
      var r2Re = /\b(adjusted\s+)?R\s*(?:2|²|\^2|-?squared|\s+squared?)\s*(?:value\s*)?(?:=|of|was|is|:)\s*(\d*\.\d+|\d+)/gi;
      while ((fm = r2Re.exec(para))) {
        var v = val(fm[2]);
        if (v > 1) { add("error", "r2", "R² above 1: " + fm[2], "R² is a proportion and cannot exceed 1. If it is a percentage, write it as one.", snip(para, fm.index, fm[0].length)); continue; }
        if (fm[1]) adj = { s: fm[2], v: v, i: fm.index }; else if (!r2) r2 = { s: fm[2], v: v, i: fm.index };
      }
      if (r2 && adj && N && k) {
        var lo = Math.max(0, r2.v - half(r2.s)), hi = r2.v + half(r2.s);
        var aLo = 1 - (1 - lo) * (N - 1) / (N - k - 1), aHi = 1 - (1 - hi) * (N - 1) / (N - k - 1);
        var okA = adj.v + half(adj.s) >= aLo - 0.001 && adj.v - half(adj.s) <= aHi + 0.001;
        add(okA ? "ok" : "warn", "r2", okA ? "Adjusted R² fits R², N and k" : "Adjusted R² does not fit R² = " + r2.s,
          "With N = " + N + " and " + k + " predictors, adjusted R² should be " + f(1 - (1 - r2.v) * (N - 1) / (N - k - 1)) + "; the text reports " + adj.s + "." + (okA ? "" : " Either N, the number of predictors or one of the values is wrong."), snip(para, adj.i, 40));
      }
      var fRe = new RegExp("\\bF\\s*\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*\\)\\s*=\\s*(" + NUM + ")", "g");
      if (r2 && (fm = fRe.exec(para))) {
        var d1 = +fm[1], d2 = +fm[2], Fv = val(fm[3]);
        var lo2 = Math.max(0, r2.v - half(r2.s)), hi2 = Math.min(0.99999, r2.v + half(r2.s));
        var fLo = (lo2 / d1) / ((1 - lo2) / d2), fHi = (hi2 / d1) / ((1 - hi2) / d2);
        var okF = Fv >= fLo - half(fm[3]) && Fv <= fHi + half(fm[3]);
        add(okF ? "ok" : "error", "r2", okF ? "F fits R²" : "F does not fit R² = " + r2.s,
          "With R² = " + r2.s + " and df (" + d1 + ", " + d2 + "), F should be about " + f((r2.v / d1) / ((1 - r2.v) / d2), 2) + " (allowing for rounding, " + f(fLo, 2) + " to " + f(fHi, 2) + "). The text reports F = " + fm[3] + ".", snip(para, fm.index, fm[0].length));
      }
    });

    // ---- SPSS-style tables (tab-separated rows) ----
    var lines = text.split("\n");
    var cellsOf = function (line) { return line.split(/\t|\s{2,}|\|/).map(function (c) { return c.trim(); }).filter(function (c) { return c !== ""; }); };
    var numOf = function (c) { var s = c.replace(/[a-z*]+$/i, "").replace(/^\((.*)\)$/, "$1"); return /^-?\d*\.?\d+$/.test(s) ? s : null; };
    var anova = null, summary = null;
    for (var li = 0; li < lines.length; li++) {
      var L = lines[li];
      if (/sum of squares/i.test(L) && /mean square/i.test(L)) {
        var an = {};
        for (var q = li + 1; q < Math.min(lines.length, li + 8); q++) {
          var cs = cellsOf(lines[q]), lab = (cs[0] || "").toLowerCase(), ns = cs.map(numOf).filter(function (v) { return v != null; });
          if (/regression|between/.test(lab) && ns.length >= 5) an.reg = ns.slice(-5);
          else if (/residual|within|error/.test(lab) && ns.length >= 3) an.res = ns.slice(-3);
          else if (/total/.test(lab) && ns.length >= 2) an.tot = ns.slice(-2);
        }
        if (an.reg && an.res) anova = an;
      }
      if (/r\s*square/i.test(L) && /adjust/i.test(L)) {
        for (var q2 = li + 1; q2 < Math.min(lines.length, li + 4); q2++) {
          var ns2 = cellsOf(lines[q2]).map(numOf).filter(function (v) { return v != null; });
          if (ns2.length >= 3) { if (ns2.length >= 4 && val(ns2[0]) >= 1 && Number.isInteger(val(ns2[0]))) ns2 = ns2.slice(1); summary = { R: ns2[0], R2: ns2[1], adj: ns2[2], line: lines[q2] }; break; }
        }
      }
    }
    if (anova) {
      var r = anova.reg, s = anova.res, ssR = val(r[0]), dfR = val(r[1]), msR = val(r[2]), Fr = val(r[3]), sig = r[4], ssE = val(s[0]), dfE = val(s[1]), msE = val(s[2]);
      var exF = (ssR / dfR) / (ssE / dfE), relF = Math.abs(Fr - exF) / exF;
      var nImp = dfR + dfE + 1, msg = [];
      var lvl = "ok";
      if (Math.abs(msR - ssR / dfR) > half(r[2]) + 0.01 * msR) { lvl = "error"; msg.push("Regression mean square should be " + f(ssR / dfR) + " (" + r[0] + " ÷ " + r[1] + "), not " + r[2] + "."); }
      if (Math.abs(msE - ssE / dfE) > half(s[2]) + 0.01 * msE) { lvl = "error"; msg.push("Residual mean square should be " + f(ssE / dfE) + " (" + s[0] + " ÷ " + s[1] + "), not " + s[2] + "."); }
      if (relF > 0.02) { lvl = "error"; msg.push("F should be " + f(exF, 2) + " (regression mean square ÷ residual mean square), not " + r[3] + "."); }
      if (anova.tot) {
        var ssT = val(anova.tot[0]), dfT = val(anova.tot[1]);
        if (Math.abs(ssT - ssR - ssE) > half(anova.tot[0]) * 3 + 0.005 * ssT) { lvl = "error"; msg.push("Sums of squares do not add up: " + r[0] + " + " + s[0] + " ≠ " + anova.tot[0] + "."); }
        if (dfT !== dfR + dfE) { lvl = "error"; msg.push("Degrees of freedom do not add up: " + dfR + " + " + dfE + " ≠ " + dfT + "."); }
      }
      var jp = judge({ op: val(sig) === 0 ? "=" : "=", str: sig, v: val(sig) }, pRange(function (x) { return S.pF(x, dfR, dfE); }, r[3]));
      if (jp.level !== "ok") { lvl = lvl === "error" ? "error" : jp.level; msg.push("Sig.: " + jp.msg); }
      msg.push("The table implies N = " + nImp + " and " + dfR + " predictor(s)." + (N && N !== nImp ? " <b>The settings say N = " + N + "</b>: one of them is wrong." : ""));
      if (N && N !== nImp && lvl === "ok") lvl = "warn";
      add(lvl, "table", lvl === "ok" ? "ANOVA table is internally consistent" : "ANOVA table has errors", msg.join("<br>"), "Regression " + r.join("  ") + " / Residual " + s.join("  "));
      if (!N) N = nImp; if (!k) k = dfR; dfRes = dfE;
    }
    if (summary) {
      var Rv = val(summary.R), R2v = val(summary.R2), adjv = val(summary.adj), ms = [], lv = "ok";
      var r2lo = Math.pow(Math.max(0, Rv - half(summary.R)), 2), r2hi = Math.pow(Rv + half(summary.R), 2);
      if (R2v + half(summary.R2) < r2lo || R2v - half(summary.R2) > r2hi) { lv = "error"; ms.push("R = " + summary.R + " gives R² = " + f(Rv * Rv) + ", but the table shows " + summary.R2 + "."); }
      if (N && k) {
        var exAdj = 1 - (1 - R2v) * (N - 1) / (N - k - 1);
        if (Math.abs(adjv - exAdj) > half(summary.adj) + half(summary.R2) * 1.1 + 0.0005) { lv = lv === "error" ? "error" : "warn"; ms.push("With N = " + N + " and " + k + " predictors, adjusted R² should be " + f(exAdj) + ", not " + summary.adj + "."); }
      }
      if (adjv > R2v) { lv = "error"; ms.push("Adjusted R² cannot be larger than R²."); }
      add(lv, "table", lv === "ok" ? "Model summary is internally consistent" : "Model summary has errors", ms.join("<br>") || "R, R² and adjusted R² agree" + (N && k ? " with N = " + N + " and " + k + " predictor(s)." : "."), summary.line.replace(/\t/g, "  "));
    }
    // coefficients table
    var catWords = /\b(county|region|gender|sex|education|location|department|marital|religion|age\s*group|level of education|industry|sector|branch|campus)\b/i;
    for (var li2 = 0; li2 < lines.length; li2++) {
      var Lh = lines[li2];
      if (!(/std\.?\s*error|\bs\.?e\.?\b/i.test(Lh) && /sig|\bp\b/i.test(Lh))) continue;
      for (var q3 = li2 + 1; q3 < Math.min(lines.length, li2 + 25); q3++) {
        var cs3 = cellsOf(lines[q3]);
        if (!cs3.length) continue;
        if (/sum of squares|r\s*square/i.test(lines[q3])) break;
        var label3 = cs3.filter(function (c) { return numOf(c) == null; }).join(" ");
        var ns3 = cs3.map(numOf).filter(function (v) { return v != null; });
        if (/^\d+$/.test(cs3[0]) && ns3.length >= 5) ns3 = ns3.slice(1);
        if (ns3.length < 4 || !label3) continue;
        var B, SE, T, P;
        if (ns3.length >= 5) { B = ns3[0]; SE = ns3[1]; T = ns3[3]; P = ns3[4]; } else { B = ns3[0]; SE = ns3[1]; T = ns3[2]; P = ns3[3]; }
        var seV = val(SE);
        if (seV <= 0) continue;
        var combos = [val(B) - half(B), val(B) + half(B)].map(function (b) { return [b / (seV + half(SE)), b / Math.max(1e-9, seV - half(SE))]; });
        var all = [].concat(combos[0], combos[1]), tmin = Math.min.apply(null, all), tmax = Math.max.apply(null, all);
        var tv = val(T), okT = tv >= tmin - half(T) && tv <= tmax + half(T), ms3 = [], lv3 = "ok";
        if (!okT) { lv3 = "error"; ms3.push("t should be B ÷ SE = " + B + " ÷ " + SE + " ≈ " + f(val(B) / seV, 2) + ", but the table shows t = " + T + "."); }
        if (dfRes) {
          var jj = judge({ op: "=", str: P, v: val(P) }, pRange(function (x) { return S.pT(x, dfRes); }, T));
          if (jj.level !== "ok") { lv3 = lv3 === "error" ? "error" : jj.level; ms3.push("Sig.: " + jj.msg); }
        }
        if (catWords.test(label3) && !/dummy|=|vs|\(ref/i.test(label3)) { if (lv3 === "ok") lv3 = "warn"; ms3.push("“" + label3 + "” sounds like a category. If it was entered as one number (e.g. county codes 1, 22, 47), the coefficient has no meaning; categories need dummy variables."); }
        add(lv3, "coef", (lv3 === "ok" ? "Coefficient row consistent: " : "Coefficient row: ") + label3, ms3.join("<br>") || "t = B ÷ SE and the p-value agree" + (dfRes ? " (df = " + dfRes + ")." : "."), lines[q3].replace(/\t/g, "  "));
      }
      break;
    }

    if (zeroP) add("info", "style", "p = .000 written " + zeroP + " time(s)", "A p-value is never exactly zero. Report it as p < .001.", "");
    if (unchecked) add("info", "nodf", unchecked + " test(s) reported without degrees of freedom", "Enter the sample size (N) and number of predictors in the settings so these can be checked too.", "");

    var order = { error: 0, warn: 1, info: 2, ok: 3 };
    out.sort(function (a, b) { return order[a.level] - order[b.level]; });
    var count = { error: 0, warn: 0, info: 0, ok: 0 }; out.forEach(function (o) { count[o.level]++; });
    return { findings: out, count: count };
  }

  // convert mammoth HTML to text with table rows on one tab-separated line
  function htmlToText(html, doc) {
    var d = (doc || document).createElement("div"); d.innerHTML = html;
    var lines = [];
    (function walk(node) {
      for (var c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        var tag = c.tagName.toLowerCase();
        if (tag === "table") { Array.prototype.forEach.call(c.querySelectorAll("tr"), function (tr) { lines.push(Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); }).join("\t")); }); lines.push(""); }
        else if (/^(p|h\d|li)$/.test(tag)) lines.push(c.textContent.trim());
        else walk(c);
      }
    })(d);
    return lines.join("\n");
  }

  g.TCResults = { checkResults: checkResults, htmlToText: htmlToText };
})(typeof window !== "undefined" ? window : globalThis);
