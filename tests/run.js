/* Run with: node tests/run.js  (no packages needed)
   Expected values were computed independently in Python (scipy, pandas). */
"use strict";
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
["stats.js", "datacheck.js", "resultscheck.js", "refcheck.js"].forEach(f => require(path.join(root, f)));
const S = globalThis.TCStats, D = globalThis.TCData, R = globalThis.TCResults, F = globalThis.TCRefs;
const read = f => fs.readFileSync(path.join(root, f), "utf8");
let pass = 0, fail = 0;
function ok(name, cond, got) { if (cond) pass++; else fail++; console.log((cond ? "ok    " : "FAIL  ") + name + (cond ? "" : "  got: " + got)); }
const near = (name, got, want, tol) => ok(name, Math.abs(got - want) <= (tol || 5e-4), got);

// probability functions
near("p of t(310) = 1.85", S.pT(1.85, 310), 0.065265);
near("p of t(310) = 2.10", S.pT(2.10, 310), 0.036537);
near("p of F(4, 307) = 1.92", S.pF(1.92, 4, 307), 0.106950);
near("p of chi-square(1) = 4.20", S.pChi2(4.2, 1), 0.040424);
near("p of z = 1.96", S.pZ(1.96), 0.049996);

// data check on the synthetic survey
const codebook = "missing: 99\nscale SQ = Service quality: SQ1-SQ6 | reverse SQ3, SQ5 | range 1-5\nscale PF = Price fairness: PF1-PF3 | range 1-5\nscale CS = Customer satisfaction: CS1-CS4 | range 1-5\nscale TR = Trust: TR1-TR3 | range 1-5\nscale CL = Customer loyalty: CL1-CL4 | range 1-5\ncategorical: gender, age_group, county\nbinary RP: 1=Yes, 2=No\nmodel CS ~ PF + county\nmodel TR ~ CS + PF\nmodel RP ~ CS + gender";
const res = D.checkData(D.parseCSV(read("demo/pilot_survey_data.csv")), D.parseCodebook(codebook));
const cl = res.descriptives.find(d => /loyalty/i.test(d.name));
ok("384 respondents read", res.n === 384, res.n);
ok("loyalty N = 313", cl.n === 313, cl.n);
near("loyalty mean = 2.973", cl.mean, 2.973);
near("loyalty SD = 0.983", cl.sd, 0.983);
ok("99 flagged as an error", res.findings.some(f => f.level === "error" && /99/.test(f.title)));
ok("unreversed items flagged (alpha -0.16)", res.findings.some(f => /-0\.16/.test(f.title)));

// results check: seven planted errors
const rr = R.checkResults(read("demo/sample_results.txt"), { N: 312, k: 3, min: 1, max: 5 });
ok("seven errors found in the sample chapter", rr.findings.filter(f => f.level === "error").length === 7, rr.findings.filter(f => f.level === "error").length);

// reference check with stand-in Crossref records, so the test needs no internet
const rec = { title: ["Firm Resources and Sustained Competitive Advantage"], author: [{ family: "Barney" }], issued: { "date-parts": [[1991]] }, "container-title": ["Journal of Management"], DOI: "10.1177/014920639101700108" };
const fakeFetch = async url => {
  const m = decodeURIComponent(url).match(/works\/(.+)$/);
  if (m) return m[1] === rec.DOI ? { ok: true, status: 200, json: async () => ({ message: rec }) } : { ok: false, status: 404 };
  return { ok: true, status: 200, json: async () => ({ message: { items: [rec] } }) };
};
(async () => {
  const sp = F.splitDoc(read("demo/sample_references.txt")), refs = F.parseRefs(sp.refs);
  ok("six references read", refs.length === 6, refs.length);
  const out = await F.checkRefs(refs, fakeFetch), by = s => out.find(r => r.ref.surname === s).status;
  ok("real reference verified", by("barney") === "verified", by("barney"));
  ok("DOI of another paper caught", by("inventedname") === "doi-mismatch", by("inventedname"));
  ok("made-up DOI caught", by("wanjala") === "doi-missing", by("wanjala"));
  const cc = F.crossCheck(F.inTextCitations(sp.body), refs);
  ok("missing citation caught (Zeithaml)", cc.missing.length === 1 && cc.missing[0].surname === "Zeithaml", JSON.stringify(cc.missing));
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
