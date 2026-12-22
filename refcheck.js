/* thesischeck — reference checker. Verifies references against Crossref and cross-checks in-text citations. */
(function (g) {
  "use strict";
  var API = "https://api.crossref.org/works";
  var STOP = { the: 1, and: 1, for: 1, with: 1, from: 1, into: 1, its: 1, are: 1, was: 1, of: 1, in: 1, on: 1, a: 1, an: 1, to: 1, by: 1, at: 1, as: 1, or: 1, among: 1, between: 1, study: 0 };

  function norm(t) { return t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014\u2212]/g, "-").replace(/\u00a0/g, " ").replace(/\r/g, ""); }
  function tokens(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/<[^>]+>/g, " ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(function (w) { return w.length >= 3 && !STOP[w]; }); }
  function plain(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  // split a thesis into body and reference list
  function splitDoc(text) {
    text = norm(text);
    var re = /^\s*(?:\d+(?:\.\d+)*\.?\s*)?(references|reference list|bibliography|works cited|list of references)\s*:?\s*$/gim, m, last = null;
    while ((m = re.exec(text))) last = m;
    if (!last) return { body: "", refs: text, found: false };
    var refs = text.slice(last.index + last[0].length), body = text.slice(0, last.index);
    var app = refs.search(/^\s*(appendix|appendices)\b/im);
    if (app > 0) refs = refs.slice(0, app);
    return { body: body, refs: refs, found: true };
  }

  var YEAR_RE = /\((\d{4})[a-z]?(?:,\s*[A-Za-z]+(?:\s+\d{1,2})?)?\)|\((n\.\s?d\.)\)|\b((?:19|20)\d{2})[a-z]?\b/;
  function parseRefs(refText) {
    var lines = norm(refText).split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean), out = [];
    lines.forEach(function (l) {
      var startsLikeRef = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u017F'\-]+(?:\s[A-Z][A-Za-z'\-]+)?,?\s/.test(l) || /^[A-Z][A-Za-z&.\s]{2,60}\.\s*\(\d{4}/.test(l) || /^\[\d+\]/.test(l);
      if (out.length && (!startsLikeRef || !YEAR_RE.test(l)) && !/^\[\d+\]/.test(l) && out[out.length - 1].length < 600) out[out.length - 1] += " " + l;
      else out.push(l);
    });
    return out.filter(function (r) { return r.length > 25 && YEAR_RE.test(r); }).map(parseRef);
  }

  function parseRef(s) {
    var doiM = s.match(/\b(10\.\d{4,9}\/[^\s"<>]+)/i);
    var doi = doiM ? doiM[1].replace(/[.,;)\]]+$/, "") : null;
    var ym = s.match(YEAR_RE), year = null;
    if (ym) year = ym[1] ? +ym[1] : ym[3] ? +ym[3] : null;
    var first = (s.replace(/^\[\d+\]\s*/, "").match(/^([^,(.]+?)(?:,|\s\(|\.)/) || [])[1] || "";
    first = first.replace(/\s+[A-Z]\.?$/, "").trim();
    var title = "";
    var tm = s.match(/\(\s*(?:\d{4}[a-z]?|n\.\s?d\.)[^)]*\)\.?\s*(.+?[.?!])(?:\s|$)/);
    if (tm) title = tm[1].replace(/[.?!]$/, "");
    var web = /https?:\/\/(?!doi\.org|dx\.doi\.org)/i.test(s) || /retrieved from|available at|accessed/i.test(s);
    var book = /\b(press|publishers?|publishing|edition|ed\.\)|eds\.\)|pp\.|thesis|dissertation|unpublished|report|government|ministry|act,? no|policy|handbook|pearson|sage|wiley|mcgraw|routledge|prentice|cengage|oxford university|cambridge university|harvard business school|longman|macmillan)\b/i.test(s) || /\(\d+(st|nd|rd|th) ed\.?\)/i.test(s);
    return { raw: s, doi: doi, year: year, first: first, surname: (first.split(/\s+/).pop() || "").toLowerCase(), title: title, kind: book ? "book/report" : web ? "web" : "article" };
  }

  function containment(cTitle, refText) {
    var ct = tokens(cTitle); if (!ct.length) return 0;
    var rt = {}; tokens(refText).forEach(function (w) { rt[w] = 1; });
    var hit = ct.filter(function (w) { return rt[w]; }).length;
    return hit / ct.length;
  }
  function crYear(it) { var d = (it.issued && it.issued["date-parts"]) || (it["published-print"] && it["published-print"]["date-parts"]) || (it["published-online"] && it["published-online"]["date-parts"]); return d && d[0] && d[0][0] ? d[0][0] : null; }
  function crAuthor(it) { return it.author && it.author[0] ? (it.author[0].family || it.author[0].name || "") : ""; }
  function describe(it) {
    return { title: (it.title || [""])[0], journal: (it["container-title"] || [""])[0], year: crYear(it), first: crAuthor(it), doi: it.DOI };
  }
  function authorOk(ref, it) {
    var fam = plain(crAuthor(it)); if (!fam) return true;
    return plain(ref.raw.slice(0, 120)).indexOf(fam.split(/\s+/).pop()) >= 0;
  }

  function judge(ref, it, viaDoi) {
    var d = describe(it), sim = containment(d.title, ref.raw), aOk = authorOk(ref, it);
    var yDiff = ref.year && d.year ? Math.abs(ref.year - d.year) : 0;
    var issues = [];
    if (yDiff > 1) issues.push("the year is " + d.year + ", not " + ref.year);
    else if (yDiff === 1) issues.push("the year is " + d.year + " in Crossref (" + ref.year + " in the list; often online-first vs print)");
    if (!aOk) issues.push("the first author is " + String(d.first).replace(/[&<>"]/g, ""));
    if (viaDoi && sim < 0.5) return { status: "doi-mismatch", level: "error", match: d, sim: sim,
      msg: "This DOI belongs to a different publication. The DOI or the reference is wrong." };
    if (sim >= 0.8 && aOk && yDiff <= 1) return { status: "verified", level: yDiff === 1 ? "info" : "ok", match: d, sim: sim, msg: "Found in Crossref" + (issues.length ? ". Note: " + issues.join("; ") + "." : ".") };
    if (!viaDoi && !aOk && yDiff > 1) return null;
    if (sim >= 0.7 || (sim >= 0.55 && aOk && yDiff <= 1)) return { status: "partial", level: "warn", match: d, sim: sim, msg: "Closest match in Crossref differs" + (issues.length ? ": " + issues.join("; ") : " in the title") + ". Check the details against the original." };
    return null;
  }

  async function getJSON(url, fetchImpl) {
    for (var attempt = 0; attempt < 3; attempt++) {
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
      try {
        var r = await fetchImpl(url, ctl ? { signal: ctl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (r.status === 404) return { notFound: true };
        if (r.status === 429 || r.status >= 500) { await new Promise(function (res) { setTimeout(res, 1500 * (attempt + 1)); }); continue; }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return await r.json();
      } catch (e) { if (timer) clearTimeout(timer); if (attempt === 2) throw e; }
    }
    throw new Error("Crossref did not answer");
  }

  async function checkOne(ref, fetchImpl) {
    var now = new Date().getFullYear();
    if (ref.year && ref.year > now + 1) return { ref: ref, status: "future", level: "error", msg: "Dated " + ref.year + ", which is in the future. Possibly an invented reference." };
    try {
      if (ref.doi) {
        var j = await getJSON(API + "/" + encodeURIComponent(ref.doi), fetchImpl);
        if (j.notFound) return { ref: ref, status: "doi-missing", level: "error", msg: "The DOI " + ref.doi.replace(/[&<>"]/g, "") + " does not exist in Crossref. Invented references often carry made-up DOIs; check it at doi.org, because a few genuine DOIs are registered elsewhere." };
        var jd = judge(ref, j.message, true);
        if (jd) { jd.ref = ref; return jd; }
        return { ref: ref, status: "partial", level: "warn", match: describe(j.message), msg: "The DOI exists but its record matches the reference only loosely. Check title, authors and year." };
      }
      var q = API + "?rows=3&select=DOI,title,author,issued,container-title,type&query.bibliographic=" + encodeURIComponent(ref.raw.slice(0, 300));
      var s = await getJSON(q, fetchImpl), items = (s.message && s.message.items) || [], best = null;
      items.forEach(function (it) { var r = judge(ref, it, false); if (r && (!best || (r.status === "verified" && best.status !== "verified") || (r.status === best.status && r.sim > best.sim))) best = r; });
      if (best) { best.ref = ref; return best; }
      if (ref.kind !== "article") return { ref: ref, status: "unindexed", level: "info", msg: "Not in Crossref, which is normal for many " + (ref.kind === "web" ? "websites" : "books, reports and theses") + ". Check it by hand." };
      return { ref: ref, status: "notfound", level: "warn", msg: "No matching publication found in Crossref. Some genuine African and local journals are not indexed, but invented references also end up here. Check that the article exists." };
    } catch (e) {
      return { ref: ref, status: "error", level: "info", msg: "Could not reach Crossref. Check the internet connection and try again." };
    }
  }

  async function checkRefs(refs, fetchImpl, onProgress, limit) {
    fetchImpl = fetchImpl || (typeof fetch !== "undefined" ? fetch.bind(g) : null);
    var list = refs.slice(0, limit || 200), out = new Array(list.length), next = 0, done = 0;
    async function worker() {
      while (next < list.length) { var i = next++; out[i] = await checkOne(list[i], fetchImpl); done++; if (onProgress) onProgress(done, list.length); }
    }
    await Promise.all([worker(), worker(), worker()]);
    return out;
  }

  // in-text citations: (Smith, 2020), (Smith & Jones, 2019; Brown et al., 2018), Smith (2020), Smith et al. (2020)
  function inTextCitations(body) {
    body = norm(body);
    var found = {}, add = function (name, yr) {
      name = name.replace(/\s+et\s+al\.?/i, "").replace(/^(see|e\.g\.,?|cf\.|also)\s+/i, "").trim();
      var sur = name.split(/\s*(?:&|\band\b|,)\s*/)[0].trim().split(/\s+/).pop();
      if (!sur || !/^[A-Z\u00C0-\u017F]/.test(sur) || /^(Table|Figure|Chapter|Section|Appendix|Model|Equation|In|The|This|See)$/.test(sur)) return;
      var key = sur.toLowerCase() + "|" + yr; found[key] = found[key] || { surname: sur, year: yr, n: 0 }; found[key].n++;
    };
    var par = /\(([^()]{3,400}?\b(?:19|20)\d{2}[a-z]?[^()]*)\)/g, m;
    while ((m = par.exec(body))) {
      m[1].split(";").forEach(function (part) {
        var mm = part.match(/^\s*(.+?),?\s+((?:19|20)\d{2})[a-z]?(?:[,:]\s*(?:p|pp)\.?\s*[\d\-]+)?\s*$/);
        if (mm && /[A-Za-z]/.test(mm[1]) && mm[1].length < 80) add(mm[1], +mm[2]);
      });
    }
    var narr = /\b([A-Z][A-Za-z\u00C0-\u017F'\-]+(?:\s+(?:et\s+al\.?|(?:&|and)\s+[A-Z][A-Za-z'\-]+))?)\s+\(((?:19|20)\d{2})[a-z]?(?:[,:]\s*(?:p|pp)\.?\s*[\d\-]+)?\)/g;
    while ((m = narr.exec(body))) add(m[1], +m[2]);
    return Object.keys(found).map(function (k) { return found[k]; });
  }

  // match citations with the list: missing from the list, never cited, or cited with a year one out
  function crossCheck(cites, refs) {
    var missing = [], yearClash = [], used = {};
    cites.forEach(function (c) {
      var s = plain(c.surname), same = [];
      refs.forEach(function (r, i) { if (plain(r.surname) === s) same.push(i); });
      var exact = same.filter(function (i) { return refs[i].year === c.year; });
      if (exact.length) { exact.forEach(function (i) { used[i] = 1; }); return; }
      var near = same.filter(function (i) { return refs[i].year && Math.abs(refs[i].year - c.year) === 1; });
      if (near.length) { near.forEach(function (i) { used[i] = 1; }); yearClash.push(c); return; }
      missing.push(c);
    });
    return { missing: missing, yearClash: yearClash, uncited: refs.filter(function (r, i) { return !used[i] && r.year; }) };
  }

  g.TCRefs = { splitDoc: splitDoc, parseRefs: parseRefs, checkRefs: checkRefs, inTextCitations: inTextCitations, crossCheck: crossCheck };
})(typeof window !== "undefined" ? window : globalThis);
