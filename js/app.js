// Redline — app.js: inputs and rendering. Analysis lives in analyse.js.
import { analyse, compare, fogLabel } from "./analyse.js";
import { LEXICON, NEGATORS, CATEGORIES } from "./lexicon.js";
import { SAMPLES } from "./samples.js";

const $ = (id) => document.getElementById(id);
const GRID = "rgba(255,255,255,.06)";
const MAX_ANNOTATE_WORDS = 25000;
const COLOR = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.color]));
const charts = {};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("en-US");
const kpi = (label, value, unit, sub, cls = "") =>
  `<div class="kpi"><span class="label">${label}</span><div class="value ${cls}">${value}${unit ? `<small>${esc(unit)}</small>` : ""}</div><div class="sub">${sub || "&nbsp;"}</div></div>`;
const signed = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v.length < 300000) localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

// ---------- file loading ------------------------------------------------------
function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,noscript,template").forEach((e) => e.remove());
  Array.from(doc.getElementsByTagName("ix:header")).forEach((e) => e.remove());
  doc.querySelectorAll("[style]").forEach((e) => { if (/display\s*:\s*none/i.test(e.getAttribute("style"))) e.remove(); });
  doc.querySelectorAll("br").forEach((e) => e.replaceWith("\n"));
  doc.querySelectorAll("p,div,li,tr,h1,h2,h3,h4,h5,h6,table,section").forEach((e) => e.append("\n"));
  doc.querySelectorAll("td,th").forEach((e) => e.append(" "));
  return (doc.body ? doc.body.textContent : "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function readFile(input, target, after) {
  input.addEventListener("change", () => {
    const f = input.files && input.files[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { alert("That file is over 25 MB. Paste the section you need instead."); return; }
    const r = new FileReader();
    r.onload = () => {
      const raw = String(r.result || "");
      const isHtml = /\.html?$/i.test(f.name) || /^\s*<(?:!doctype|html|\?xml)/i.test(raw.slice(0, 200));
      target.value = isHtml ? htmlToText(raw) : raw;
      input.value = "";
      after();
    };
    r.readAsText(f);
  });
}

// ---------- charts ---------------------------------------------------------------
function upsert(key, canvasId, cfg) {
  if (charts[key]) charts[key].destroy();
  charts[key] = new Chart($(canvasId), cfg);
}

// ---------- READ ------------------------------------------------------------------
function renderRead() {
  const text = $("doc").value;
  store.set("redline.doc", text);
  const out = $("read-out");
  if (!text.trim()) { out.hidden = true; $("doc-meta").textContent = "—"; return; }
  const A = analyse(text);
  if (!A.words) { out.hidden = true; return; }
  out.hidden = false;
  $("doc-meta").textContent = `${nf.format(A.words)} words · ${nf.format(A.sentenceCount)} sentences`;

  const toneCls = A.net > 0.1 ? "pos" : A.net < -0.1 ? "neg" : "";
  $("read-kpis").innerHTML =
    kpi("Words", nf.format(A.words), "", `${nf.format(A.sentenceCount)} sentences · ${A.asl.toFixed(1)} words each`) +
    kpi("Fog index", A.fog.toFixed(1), "", fogLabel(A.fog) + ` · Flesch ${A.flesch.toFixed(0)}`) +
    kpi("Net tone", signed(A.net, 2), "", `${A.counts.positive} positive, ${A.counts.negative} negative hits`, toneCls) +
    kpi("Uncertainty", A.per1k.uncertainty.toFixed(1), "/ 1k", `litigious ${A.per1k.litigious.toFixed(1)} · constraining ${A.per1k.constraining.toFixed(1)}`);

  // tone profile
  upsert("profile", "profile-chart", {
    type: "bar",
    data: {
      labels: CATEGORIES.map((c) => c.label),
      datasets: [{ data: CATEGORIES.map((c) => +A.per1k[c.key].toFixed(2)), backgroundColor: CATEGORIES.map((c) => c.color + "cc"), borderRadius: 6, barThickness: 16 }],
    },
    options: {
      indexAxis: "y", responsive: true, maintainAspectRatio: false, animation: { duration: 450 },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.parsed.x.toFixed(1)} per 1,000 words · ${A.counts[CATEGORIES[c.dataIndex].key]} hits` } } },
      scales: {
        x: { beginAtZero: true, grid: { color: GRID, drawTicks: false }, border: { display: false } },
        y: { grid: { display: false }, border: { display: false }, ticks: { color: "#a8aab0", font: { family: '"Geist", system-ui, sans-serif', size: 12.5 } } },
      },
    },
  });

  // flow
  upsert("flow", "flow-chart", {
    type: "line",
    data: {
      labels: A.flow.map((f) => f.at + "%"),
      datasets: [
        { label: "Net tone", data: A.flow.map((f) => +f.net.toFixed(2)), borderColor: "#f3f3f1", backgroundColor: "#f3f3f1", borderWidth: 2, pointRadius: 2.5, tension: .35, cubicInterpolationMode: "monotone", yAxisID: "y",
          fill: { target: { value: 0 }, above: "rgba(61,220,151,.10)", below: "rgba(255,106,74,.12)" } },
        { label: "Uncertainty / 1k", data: A.flow.map((f) => +f.unc.toFixed(1)), borderColor: "#f2c14e", backgroundColor: "#f2c14e", borderWidth: 1.4, borderDash: [5, 4], pointRadius: 0, tension: .35, cubicInterpolationMode: "monotone", yAxisID: "y1" },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 450 }, interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: (it) => (it.length ? "Through " + it[0].label + " of the text" : "") } } },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { maxTicksLimit: 6, maxRotation: 0 } },
        y: { min: -1, max: 1, grid: { color: (c) => (c.tick && c.tick.value === 0 ? "rgba(255,255,255,.3)" : GRID), drawTicks: false }, border: { display: false }, ticks: { stepSize: 0.5 } },
        y1: { position: "right", beginAtZero: true, grid: { display: false }, border: { display: false } },
      },
    },
  });

  // passages
  const quote = (s, cat) => `<li><p>${markSentence(s.text, cat)}</p></li>`;
  $("neg-list").innerHTML = A.negSents.length ? A.negSents.map((s) => quote(s, "negative")).join("") : `<li class="empty">No negative passages found.</li>`;
  $("fwd-list").innerHTML = A.fwdSents.length ? A.fwdSents.map((s) => quote(s, "forward")).join("") : `<li class="empty">No forward-looking statements found.</li>`;

  // terms
  const cloud = (arr) => (arr.length ? arr.map(([w, c]) => `<span class="term">${esc(w)}<b>${c}</b></span>`).join("") : `<span class="empty">Too short to rank.</span>`);
  $("terms").innerHTML = cloud(A.topTerms.slice(0, 20));
  $("bigrams").innerHTML = cloud(A.topBigrams.slice(0, 12));
  $("drivers").innerHTML = CATEGORIES.map((c) => {
    const top = A.topHits[c.key].slice(0, 6);
    return `<div class="driver"><span class="driver-label"><span class="dot" style="background:${c.color}"></span>${c.label}</span><span class="driver-words">${top.length ? top.map(([w, n]) => `${esc(w)} <b>${n}</b>`).join(" · ") : "—"}</span></div>`;
  }).join("");

  // figures
  $("fig-count").textContent = A.figures.length ? `${A.figures.length}${A.figures.length >= 40 ? "+" : ""} found` : "";
  $("figs").innerHTML = A.figures.length
    ? `<thead><tr><th>Figure</th><th>In context</th></tr></thead><tbody>` + A.figures.map((f) => `<tr><td>${esc(f.value)}</td><td class="ctx">${highlightFigure(f.context, f.value)}</td></tr>`).join("") + "</tbody>"
    : `<tbody><tr><td class="empty">No figures found.</td></tr></tbody>`;

  renderAnnotated(text, A.words);
}

function highlightFigure(ctx, value) {
  const i = ctx.indexOf(value);
  const clip = (s) => (s.length > 240 ? s.slice(0, 240) + "…" : s);
  if (i < 0) return esc(clip(ctx));
  const start = Math.max(0, i - 110), end = Math.min(ctx.length, i + value.length + 110);
  return (start > 0 ? "…" : "") + esc(ctx.slice(start, i)) + `<mark class="fig">${esc(value)}</mark>` + esc(ctx.slice(i + value.length, end)) + (end < ctx.length ? "…" : "");
}

/** Wrap category words in a sentence; `only` limits marking to one category. */
function markSentence(text, only) {
  const re = /[A-Za-z]+(?:['-][A-Za-z]+)*/g;
  let out = "", last = 0, m;
  const prev = [];
  while ((m = re.exec(text))) {
    const w = m[0].toLowerCase();
    let cat = null;
    if (only === "negative" && LEXICON.positive.has(w) && prev.slice(-3).some((p) => NEGATORS.has(p))) cat = "negative";
    else if (LEXICON[only] && LEXICON[only].has(w)) cat = only;
    out += esc(text.slice(last, m.index)) + (cat ? `<mark class="c-${cat}">${esc(m[0])}</mark>` : esc(m[0]));
    last = m.index + m[0].length;
    prev.push(w);
  }
  return out + esc(text.slice(last));
}

function renderAnnotated(text, nWords) {
  const re = /[A-Za-z]+(?:['-][A-Za-z]+)*/g;
  let out = "", last = 0, m, count = 0;
  const prev = [];
  while ((m = re.exec(text))) {
    if (++count > MAX_ANNOTATE_WORDS) break;
    const w = m[0].toLowerCase();
    const cats = [];
    for (const c of CATEGORIES) {
      if (!LEXICON[c.key].has(w)) continue;
      if (c.key === "positive" && prev.slice(-3).some((p) => NEGATORS.has(p))) cats.push("negative");
      else cats.push(c.key);
    }
    const seg = esc(text.slice(last, m.index));
    out += seg + (cats.length ? `<mark class="${cats.map((c) => "c-" + c).join(" ")}" title="${cats.join(", ")}">${esc(m[0])}</mark>` : esc(m[0]));
    last = m.index + m[0].length;
    prev.push(w); if (prev.length > 3) prev.shift();
  }
  if (count <= MAX_ANNOTATE_WORDS) out += esc(text.slice(last));
  else out += `<span class="trunc">Showing the first ${nf.format(MAX_ANNOTATE_WORDS)} of ${nf.format(nWords)} words. Scores above cover the whole document.</span>`;
  $("annotated").innerHTML = out;
}

function buildCatToggles() {
  const hidden = new Set(["forward", "constraining"]);
  const box = $("cat-toggles");
  box.innerHTML = CATEGORIES.map((c) => `<button class="cat ${hidden.has(c.key) ? "" : "on"}" data-cat="${c.key}" aria-pressed="${!hidden.has(c.key)}" style="--c:${c.color}"><span class="dot"></span>${c.label}</button>`).join("");
  const apply = () => CATEGORIES.forEach((c) => $("annotated").classList.toggle("hide-" + c.key, !box.querySelector(`[data-cat="${c.key}"]`).classList.contains("on")));
  box.addEventListener("click", (e) => {
    const b = e.target.closest(".cat"); if (!b) return;
    b.classList.toggle("on"); b.setAttribute("aria-pressed", String(b.classList.contains("on"))); apply();
  });
  apply();
}

// ---------- COMPARE -----------------------------------------------------------------
let rlFilter = "changes";
let lastCmp = null;

function renderCompare() {
  const a = $("doc-a").value, b = $("doc-b").value;
  store.set("redline.a", a); store.set("redline.b", b);
  const out = $("cmp-out");
  if (!a.trim() || !b.trim()) { out.hidden = true; lastCmp = null; return; }
  const C = compare(a, b);
  lastCmp = C;
  out.hidden = false;
  const total = C.b.sentenceCount || 1;
  $("cmp-kpis").innerHTML =
    kpi("Added", C.added.length, "sentences", `${Math.round(C.added.length / total * 100)}% of the current text`, C.added.length ? "pos" : "") +
    kpi("Removed", C.removed.length, "sentences", `from ${C.a.sentenceCount} in the prior text`, C.removed.length ? "neg" : "") +
    kpi("Rewritten", C.modified.length, "sentences", "matched, but worded differently") +
    kpi("Changed", Math.round(C.changedShare * 100) + "%", "", "of the current version is new or edited");

  const rows = [
    ["Words", C.a.words, C.b.words, 0, true],
    ["Sentences", C.a.sentenceCount, C.b.sentenceCount, 0, true],
    ["Fog index", C.a.fog, C.b.fog, 1],
    ["Net tone", C.a.net, C.b.net, 2],
    ...CATEGORIES.map((c) => [c.label + " / 1k", C.a.per1k[c.key], C.b.per1k[c.key], 1]),
  ];
  $("cmp-metrics").innerHTML = `<thead><tr><th>Measure</th><th>Prior</th><th>Current</th><th>Change</th></tr></thead><tbody>` +
    rows.map(([l, x, y, d, intg]) => {
      const ch = y - x;
      const pct = intg && x ? ` <span class="muted">(${signed(ch / x * 100, 0)}%)</span>` : "";
      const bad = (l.startsWith("Negative") || l.startsWith("Uncertainty") || l.startsWith("Litigious") || l.startsWith("Fog")) ? ch > 0 : l === "Net tone" ? ch < 0 : null;
      const cls = bad === null || Math.abs(ch) < 1e-9 ? "" : bad ? "neg" : "pos";
      return `<tr><td>${l}</td><td>${intg ? nf.format(x) : x.toFixed(d)}</td><td>${intg ? nf.format(y) : y.toFixed(d)}</td><td class="${cls}">${intg ? signed(ch, 0) : signed(ch, d)}${pct}</td></tr>`;
    }).join("") + "</tbody>";

  const cloud = (arr) => (arr.length ? arr.map(([w, c]) => `<span class="term">${esc(w)}<b>${c}</b></span>`).join("") : `<span class="empty">None used twice or more.</span>`);
  $("new-terms").innerHTML = cloud(C.newTerms);
  $("gone-terms").innerHTML = cloud(C.droppedTerms);
  renderRedline();
}

function renderRedline() {
  if (!lastCmp) return;
  const show = (t) => rlFilter === "all" || (rlFilter === "changes" ? t !== "unchanged" : rlFilter === t);
  const tag = { added: "Added", removed: "Removed", modified: "Rewritten", unchanged: "Unchanged" };
  const items = lastCmp.timeline.filter((x) => show(x.type));
  $("redline").innerHTML = items.length ? items.map((x) => {
    let body;
    if (x.type === "modified") body = x.diff.map((d) => (d.op === "eq" ? esc(d.text) : d.op === "ins" ? `<ins>${esc(d.text)}</ins>` : `<del>${esc(d.text)}</del>`)).join("");
    else if (x.type === "removed") body = `<del>${esc(x.text)}</del>`;
    else if (x.type === "added") body = `<ins>${esc(x.text)}</ins>`;
    else body = esc(x.text);
    return `<div class="rl rl-${x.type}"><span class="rl-tag">${tag[x.type]}</span><p>${body}</p></div>`;
  }).join("") : `<p class="empty">Nothing in this view — the two versions match here.</p>`;
}

// ---------- wiring ----------------------------------------------------------------------
const runRead = debounce(renderRead, 280);
const runCompare = debounce(renderCompare, 380);

$("doc").addEventListener("input", runRead);
$("doc-a").addEventListener("input", runCompare);
$("doc-b").addEventListener("input", runCompare);
$("sample-read").addEventListener("change", (e) => {
  const s = SAMPLES[e.target.value];
  if (s) { $("doc").value = s.text; renderRead(); }
  e.target.value = "";
});
$("clear-read").addEventListener("click", () => { $("doc").value = ""; renderRead(); $("doc").focus(); });
$("load-pair").addEventListener("click", () => { $("doc-a").value = SAMPLES.rf2025.text; $("doc-b").value = SAMPLES.rf2026.text; renderCompare(); });
readFile($("file-read"), $("doc"), renderRead);
readFile($("file-a"), $("doc-a"), renderCompare);
readFile($("file-b"), $("doc-b"), renderCompare);
document.querySelectorAll("#rl-filter button").forEach((b) => b.addEventListener("click", () => {
  rlFilter = b.dataset.f;
  document.querySelectorAll("#rl-filter button").forEach((x) => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  renderRedline();
}));
document.addEventListener("tabchange", () => Object.values(charts).forEach((c) => { if (c.canvas.closest(".panel.active")) c.resize(); }));

buildCatToggles();
// first visit opens on a worked example; after that, the reader's own text comes back
$("doc").value = store.get("redline.doc") ?? SAMPLES.call.text;
$("doc-a").value = store.get("redline.a") ?? SAMPLES.rf2025.text;
$("doc-b").value = store.get("redline.b") ?? SAMPLES.rf2026.text;
renderRead();
renderCompare();
