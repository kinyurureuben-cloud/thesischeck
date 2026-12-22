/* thesischeck — data checker. Pure functions: parseCSV, parseCodebook, checkData. */
(function (g) {
  "use strict";
  var S = g.TCStats;

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === "," || ch === ";" || ch === "\t") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    var header = rows.shift().map(function (h) { return h.trim(); });
    return { header: header, rows: rows.map(function (r) { return r.map(function (c) { return c.trim(); }); }) };
  }

  function expandItems(spec, header) {
    var out = [];
    spec.split(/[,;]/).forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^([A-Za-z_]+)(\d+)\s*-\s*([A-Za-z_]*)(\d+)$/);
      if (m) { for (var i = +m[2]; i <= +m[4]; i++) out.push(m[1] + i); }
      else out.push(part);
    });
    return out.filter(function (x) { return header ? header.indexOf(x) >= 0 || true : true; });
  }

  function parseCodebook(text) {
    var cb = { missing: [], scales: [], categorical: [], binary: [], models: [], errors: [] };
    text.split(/\n/).forEach(function (raw, idx) {
      var line = raw.replace(/#.*$/, "").trim(); if (!line) return;
      var m;
      if ((m = line.match(/^missing\s*:\s*(.+)$/i))) {
        cb.missing = m[1].split(/[,; ]+/).filter(Boolean).map(Number).filter(function (x) { return !isNaN(x); });
      } else if ((m = line.match(/^scale\s+([A-Za-z0-9_]+)\s*(?:=\s*([^:]+))?:\s*(.+)$/i))) {
        var parts = m[3].split("|"), sc = { code: m[1], name: (m[2] || m[1]).trim(), items: expandItems(parts[0]), reverse: [], min: null, max: null };
        parts.slice(1).forEach(function (p) {
          var mm;
          if ((mm = p.match(/reverse\s+(.+)/i))) sc.reverse = expandItems(mm[1]);
          else if ((mm = p.match(/range\s+(-?\d+)\s*-\s*(-?\d+)/i))) { sc.min = +mm[1]; sc.max = +mm[2]; }
        });
        cb.scales.push(sc);
      } else if ((m = line.match(/^categorical\s*:\s*(.+)$/i))) {
        cb.categorical = cb.categorical.concat(m[1].split(/[,; ]+/).filter(Boolean));
      } else if ((m = line.match(/^binary\s+([A-Za-z0-9_]+)\s*:\s*(.+)$/i))) {
        var codes = {};
        m[2].split(/[,;]/).forEach(function (p) { var q = p.split("="); if (q.length === 2) codes[q[0].trim()] = q[1].trim(); });
        cb.binary.push({ name: m[1], codes: codes });
      } else if ((m = line.match(/^model\s+([A-Za-z0-9_]+)\s*~\s*(.+)$/i))) {
        cb.models.push({ dv: m[1], ivs: m[2].split("+").map(function (s) { return s.trim(); }).filter(Boolean) });
      } else cb.errors.push("Line " + (idx + 1) + " not understood: " + line);
    });
    return cb;
  }

  function num(v) { if (v === "" || v == null) return null; var x = Number(v); return isNaN(x) ? null : x; }
  function f(x, d) { return x == null || isNaN(x) ? "–" : x.toFixed(d == null ? 2 : d); }

  function checkData(data, cb) {
    var H = data.header, R = data.rows, N = R.length, findings = [], col = {};
    H.forEach(function (h, j) { col[h] = R.map(function (r) { return num(r[j]); }); });
    var isId = function (h, j) { return j === 0 && /id|no|number|resp|serial/i.test(h); };
    var isMiss = function (v) { return v == null || cb.missing.indexOf(v) >= 0; };
    var add = function (level, title, body, tag) { findings.push({ level: level, title: title, body: body, tag: tag || "" }); };

    // unknown variables
    var known = {};
    H.forEach(function (h) { known[h] = true; });
    var unknown = [];
    cb.scales.forEach(function (s) { s.items.forEach(function (it) { if (!known[it]) unknown.push(it); }); });
    cb.categorical.concat(cb.binary.map(function (b) { return b.name; })).forEach(function (v) { if (!known[v]) unknown.push(v); });
    if (unknown.length) add("warn", "Codebook names not found in the data", "These names are in the codebook but not in the data file: " + unknown.join(", ") + ". Check spelling and capitals.", "codebook");
    cb.errors.forEach(function (e) { add("warn", "Codebook line skipped", e, "codebook"); });

    // missing-value codes
    cb.missing.forEach(function (code) {
      var hits = [], total = 0;
      H.forEach(function (h, j) { if (isId(h, j)) return; var c = col[h].filter(function (v) { return v === code; }).length; if (c) { hits.push(h + " (" + c + ")"); total += c; } });
      if (total) add("error", "Missing-value code " + code + " appears " + total + " times",
        "Found in " + hits.length + " columns: " + hits.slice(0, 8).join(", ") + (hits.length > 8 ? " and more" : "") +
        ". Unless the analysis sets " + code + " as missing, every one is read as a real answer of " + code + " and will distort means, alpha and regressions.", "missing");
    });
    var blanks = [];
    H.forEach(function (h) { var c = col[h].filter(function (v) { return v == null; }).length; if (c) blanks.push(h + " (" + c + ")"); });
    if (blanks.length) add("info", "Blank answers in " + blanks.length + " columns", blanks.slice(0, 10).join(", ") + (blanks.length > 10 ? " and more" : "") + ". Blanks shrink the sample in every analysis that uses these columns.", "missing");

    // out-of-range values in scale items (not counting declared missing codes)
    cb.scales.forEach(function (s) {
      if (s.min == null) return;
      var bad = [];
      s.items.forEach(function (it) {
        if (!col[it]) return;
        var c = col[it].filter(function (v) { return v != null && cb.missing.indexOf(v) < 0 && (v < s.min || v > s.max); }).length;
        if (c) bad.push(it + " (" + c + ")");
      });
      if (bad.length) add("error", s.name + ": values outside " + s.min + "–" + s.max, "Out-of-range answers in " + bad.join(", ") + ". These are probably entry errors or undeclared missing-value codes.", "range");
    });

    // scales
    var scores = {};
    cb.scales.forEach(function (s) {
      var items = s.items.filter(function (it) { return col[it]; });
      if (items.length < 2) return;
      var clean = [], raw99 = [];
      for (var i = 0; i < N; i++) {
        var r = items.map(function (it) { return col[it][i]; });
        if (r.every(function (v) { return v != null; })) raw99.push(r.slice());
        if (r.every(function (v) { return !isMiss(v); })) clean.push(r);
      }
      var rev = clean.map(function (r) { return r.map(function (v, j) { return s.reverse.indexOf(items[j]) >= 0 && s.min != null ? s.min + s.max - v : v; }); });
      var aAsIs = clean.length > 2 ? S.cronbach(clean) : NaN;
      var aRev = rev.length > 2 ? S.cronbach(rev) : NaN;
      var aRaw = raw99.length > 2 ? S.cronbach(raw99) : NaN;
      var ir = rev.length > 2 ? S.itemRest(rev) : [];
      var negUndeclared = [];
      ir.forEach(function (c, j) { if (c < 0 && s.reverse.indexOf(items[j]) < 0) negUndeclared.push(items[j] + " (" + f(c) + ")"); });
      var lines = [];
      lines.push("Complete answers: " + clean.length + " of " + N + " respondents (" + (N - clean.length) + " dropped because an item is missing).");
      if (s.reverse.length) {
        lines.push("Alpha with " + s.reverse.join(", ") + " reversed: <b>" + f(aRev) + "</b>. Alpha if they are not reversed: <b>" + f(aAsIs) + "</b>.");
      } else lines.push("Alpha: <b>" + f(aAsIs) + "</b>.");
      if (cb.missing.length && Math.abs(aRaw - aAsIs) > 0.005 && raw99.length !== clean.length)
        lines.push("If the code " + cb.missing.join("/") + " is not set as missing, alpha is computed on " + raw99.length + " respondents and comes out at " + f(aRaw) + " (before any reversing).");
      lines.push("Corrected item–total correlations: " + items.map(function (it, j) { return it + " " + f(ir[j]); }).join(", ") + ".");
      var level = "ok";
      if (negUndeclared.length) { level = "error"; lines.push("<b>Negative item–total correlation</b> for " + negUndeclared.join(", ") + ": the item runs against the rest of the scale. It is probably negatively worded and needs reversing, or it has been mis-entered."); }
      else if (s.reverse.length && aAsIs < aRev - 0.1) { level = "warn"; s._title = s.name + ": alpha is " + f(aAsIs) + " unless " + s.reverse.join(" and ") + " are reversed"; lines.push("Check that the analysis really reverses " + s.reverse.join(", ") + ": the alpha changes from " + f(aAsIs) + " to " + f(aRev) + "."); }
      if (aRev < 0.7 && !negUndeclared.length) { if (level === "ok") level = "warn"; lines.push("Alpha is below the usual 0.70 threshold."); }
      add(level, s._title || (s.name + " (" + s.code + ")"), lines.join("<br>"), "scale");

      // scale score (mean of items, missing if any missing)
      var sc = [];
      for (var ii = 0; ii < N; ii++) {
        var vals = items.map(function (it) { var v = col[it][ii]; if (isMiss(v)) return null; return s.reverse.indexOf(it) >= 0 && s.min != null ? s.min + s.max - v : v; });
        sc.push(vals.some(function (v) { return v == null; }) ? null : S.mean(vals));
      }
      scores[s.code] = sc;
      var valid = sc.filter(function (v) { return v != null; });
      s._desc = { n: valid.length, mean: valid.length ? S.mean(valid) : NaN, sd: valid.length > 1 ? S.sd(valid) : NaN };
    });

    // categorical stored as numbers
    cb.categorical.forEach(function (v) {
      if (!col[v]) return;
      var u = {}; col[v].forEach(function (x) { if (!isMiss(x)) u[x] = (u[x] || 0) + 1; });
      var keys = Object.keys(u).map(Number).sort(function (a, b) { return a - b; });
      if (keys.length > 2) add("warn", v + " is a category stored as numbers",
        "Codes used: " + keys.join(", ") + ". In a regression it must go in as dummy variables (one category as the reference). Entered as a single number, the model treats " + keys[keys.length - 1] + " as " + (keys[keys.length - 1] / keys[0]) + " times " + keys[0] + ", which has no meaning.", "category");
    });
    // undeclared columns that look like codes
    var inScale = {}; cb.scales.forEach(function (s) { s.items.forEach(function (it) { inScale[it] = true; }); });
    H.forEach(function (h, j) {
      if (j === 0 || inScale[h] || cb.categorical.indexOf(h) >= 0 || cb.binary.some(function (b) { return b.name === h; })) return;
      var u = {}; col[h].forEach(function (x) { if (!isMiss(x)) u[x] = 1; });
      var keys = Object.keys(u).map(Number).sort(function (a, b) { return a - b; });
      if (keys.length >= 3 && keys.length <= 15 && keys.every(Number.isInteger) && keys[keys.length - 1] - keys[0] + 1 > keys.length * 2)
        add("warn", h + " may be a category code", "It has " + keys.length + " distinct whole-number values with gaps (" + keys.slice(0, 8).join(", ") + "). If these are codes for groups, declare it as categorical.", "category");
    });

    // binary coding
    cb.binary.forEach(function (b) {
      if (!col[b.name]) return;
      var u = {}; col[b.name].forEach(function (x) { if (!isMiss(x)) u[x] = (u[x] || 0) + 1; });
      var keys = Object.keys(u).sort();
      var lab = keys.map(function (k) { return k + " = " + (b.codes[k] || "?") + " (" + u[k] + ")"; }).join(", ");
      if (keys.join() !== "0,1") add("warn", b.name + " is coded " + keys.join(" and ") + ", not 0 and 1",
        lab + ". For logistic regression, recode to 1 = the outcome of interest and 0 = the other. With the current coding, software either rejects it or models the higher code (" + keys[keys.length - 1] + " = " + (b.codes[keys[keys.length - 1]] || "?") + ") as the event, which turns every odds ratio upside down.", "binary");
      else add("ok", b.name + " is coded 0/1", lab + ".", "binary");
    });

    // models: sample size trail
    var getVar = function (name) {
      if (scores[name]) return scores[name];
      if (col[name]) return col[name].map(function (v) { return isMiss(v) ? null : v; });
      return null;
    };
    cb.models.forEach(function (m) {
      var vars = [m.dv].concat(m.ivs), cols = vars.map(getVar), missingVars = vars.filter(function (v, i) { return !cols[i]; });
      if (missingVars.length) { add("warn", "Model " + m.dv + " ~ " + m.ivs.join(" + "), "Unknown variable(s): " + missingVars.join(", ") + ".", "model"); return; }
      var trail = [], alive = []; for (var i = 0; i < N; i++) alive.push(true);
      trail.push("Start: " + N);
      vars.forEach(function (v, k) {
        var before = alive.filter(Boolean).length;
        for (var i = 0; i < N; i++) if (cols[k][i] == null) alive[i] = false;
        var after = alive.filter(Boolean).length;
        if (after !== before) trail.push("after " + v + ": " + after + " (−" + (before - after) + ")");
      });
      var used = alive.filter(Boolean).length, notes = [];
      m.ivs.forEach(function (v) { if (cb.categorical.indexOf(v) >= 0) notes.push(v + " is categorical: enter it as dummy variables, not as one number."); });
      var bin = cb.binary.filter(function (b) { return b.name === m.dv; })[0];
      if (bin) notes.push(m.dv + " is binary: use logistic regression and check which code is modelled as the event.");
      var level = notes.length ? "warn" : (used < N * 0.8 ? "warn" : "ok");
      add(level, "Model " + m.dv + " ~ " + m.ivs.join(" + "), "Respondents used: <b>" + used + " of " + N + "</b> (" + f(100 * used / N, 1) + "%). Trail: " + trail.join(" → ") + "." + (notes.length ? "<br>" + notes.join("<br>") : "") +
        "<br>The thesis should report N = " + used + " for this model; any other N means the analysis did something different.", "model");
    });

    var order = { error: 0, warn: 1, info: 2, ok: 3 };
    return {
      n: N, columns: H.length, findings: findings.sort(function (a, b) { return order[a.level] - order[b.level]; }),
      descriptives: cb.scales.filter(function (s) { return s._desc; }).map(function (s) { return { code: s.code, name: s.name, n: s._desc.n, mean: s._desc.mean, sd: s._desc.sd }; })
    };
  }

  g.TCData = { parseCSV: parseCSV, parseCodebook: parseCodebook, checkData: checkData };
})(typeof window !== "undefined" ? window : globalThis);
