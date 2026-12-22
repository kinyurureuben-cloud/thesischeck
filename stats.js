/* thesischeck — statistics helpers (no dependencies) */
(function (g) {
  "use strict";

  function lnGamma(z) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var x = z, y = z, tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function betacf(a, b, x) {
    var MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  // Regularised incomplete beta I_x(a,b)
  function ibeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  // Upper regularised gamma Q(a,x)
  function gammaQ(a, x) {
    if (x <= 0) return 1;
    var gln = lnGamma(a);
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 0; n < 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 3e-14) break; }
      return 1 - sum * Math.exp(-x + a * Math.log(x) - gln);
    }
    var b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (var i = 1; i < 500; i++) {
      var an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; var del2 = d * c; h *= del2;
      if (Math.abs(del2 - 1) < 3e-14) break;
    }
    return Math.exp(-x + a * Math.log(x) - gln) * h;
  }

  function pT(t, df) { return ibeta(df / (df + t * t), df / 2, 0.5); }          // two-tailed
  function pF(F, d1, d2) { if (F <= 0) return 1; return ibeta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2); }
  function pChi2(x, df) { return gammaQ(df / 2, x / 2); }
  function pZ(z) { return gammaQ(0.5, z * z / 2); }                               // two-tailed
  function pR(r, df) { if (Math.abs(r) >= 1) return 0; var t = r * Math.sqrt(df / (1 - r * r)); return pT(t, df); }

  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function variance(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return s / (a.length - 1); }
  function sd(a) { return Math.sqrt(variance(a)); }
  function corr(x, y) {
    var mx = mean(x), my = mean(y), sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < x.length; i++) { var dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return sxy / Math.sqrt(sxx * syy);
  }
  // rows: array of arrays (complete cases only)
  function cronbach(rows) {
    var k = rows[0].length, cols = [], totals = [];
    for (var j = 0; j < k; j++) cols.push(rows.map(function (r) { return r[j]; }));
    for (var i = 0; i < rows.length; i++) { var s = 0; for (var jj = 0; jj < k; jj++) s += rows[i][jj]; totals.push(s); }
    var sv = 0; cols.forEach(function (c) { sv += variance(c); });
    return (k / (k - 1)) * (1 - sv / variance(totals));
  }
  function itemRest(rows) {
    var k = rows[0].length, out = [];
    for (var j = 0; j < k; j++) {
      var item = [], rest = [];
      rows.forEach(function (r) { var s = 0; for (var q = 0; q < k; q++) if (q !== j) s += r[q]; item.push(r[j]); rest.push(s); });
      out.push(corr(item, rest));
    }
    return out;
  }

  g.TCStats = { lnGamma: lnGamma, ibeta: ibeta, gammaQ: gammaQ, pT: pT, pF: pF, pChi2: pChi2, pZ: pZ, pR: pR,
    mean: mean, variance: variance, sd: sd, corr: corr, cronbach: cronbach, itemRest: itemRest };
})(typeof window !== "undefined" ? window : globalThis);
