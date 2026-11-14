// Redline — analyse.js
// Pure text analytics: no DOM, no network. Everything runs in the reader's
// browser; the text is never sent anywhere.
import { LEXICON, NEGATORS, CATEGORIES, STOPWORDS } from "./lexicon.js";

const ABBREV = /\b(?:Inc|Corp|Co|Ltd|LLC|Mr|Mrs|Ms|Dr|No|vs|etc|e\.g|i\.e|U\.S|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|approx|Fig|St)\.$/i;

/** Normalise whitespace and typographic quotes. */
export function clean(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Split into sentences, keeping abbreviations and decimals intact. */
export function sentences(text) {
  const t = clean(text);
  if (!t) return [];
  const out = [];
  // paragraphs and bullet lines are hard boundaries
  for (const para of t.split(/\n+/)) {
    let buf = "";
    const parts = para.split(/(?<=[.!?;:]["')\]]?)\s+(?=["'(\[]?[A-Z0-9•\-–])/);
    for (const p of parts) {
      buf = buf ? buf + " " + p : p;
      if (ABBREV.test(buf) || /\b[A-Z]\.$/.test(buf)) continue;
      if (buf.trim()) out.push(buf.trim());
      buf = "";
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out.filter((s) => /[A-Za-z]/.test(s));
}

/** Lower-case word tokens (letters, inner hyphens and apostrophes). */
export function tokens(text) {
  return (String(text).toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) || []);
}

/** Syllable estimate, good enough for readability indices. */
export function syllables(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

/** Classify one token in context; returns the list of categories it counts toward. */
function classify(tok, prev) {
  const cats = [];
  for (const { key } of CATEGORIES) {
    if (!LEXICON[key].has(tok)) continue;
    if (key === "positive" && prev.some((p) => NEGATORS.has(p))) { cats.push("negative"); continue; }
    cats.push(key);
  }
  return cats;
}

/** Full single-document analysis. */
export function analyse(text, opts = {}) {
  const chunksN = opts.chunks || 20;
  const sents = sentences(text);
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, 0]));
  const hits = Object.fromEntries(CATEGORIES.map((c) => [c.key, new Map()]));
  const termFreq = new Map();
  const bigramFreq = new Map();
  let nWords = 0, nSyll = 0, nComplex = 0;
  const sentInfo = [];

  sents.forEach((s, si) => {
    const toks = tokens(s);
    const sc = Object.fromEntries(CATEGORIES.map((c) => [c.key, 0]));
    toks.forEach((tok, i) => {
      nWords++;
      const sy = syllables(tok);
      nSyll += sy;
      if (sy >= 3 && !/(?:es|ed|ing)$/.test(tok)) nComplex++;
      const cats = classify(tok, toks.slice(Math.max(0, i - 3), i));
      for (const c of cats) {
        counts[c]++; sc[c]++;
        hits[c].set(tok, (hits[c].get(tok) || 0) + 1);
      }
      if (tok.length > 3 && !STOPWORDS.has(tok)) termFreq.set(tok, (termFreq.get(tok) || 0) + 1);
      if (i > 0) {
        const a = toks[i - 1];
        if (a.length > 2 && tok.length > 2 && !STOPWORDS.has(a) && !STOPWORDS.has(tok)) {
          const bg = a + " " + tok;
          bigramFreq.set(bg, (bigramFreq.get(bg) || 0) + 1);
        }
      }
    });
    const hasNum = /\d/.test(s);
    sentInfo.push({ i: si, text: s, words: toks.length, ...sc, hasNum });
  });

  const per1k = (n) => (nWords ? (n / nWords) * 1000 : 0);
  const asl = sents.length ? nWords / sents.length : 0;
  const fog = nWords ? 0.4 * (asl + 100 * (nComplex / nWords)) : 0;
  const flesch = nWords ? 206.835 - 1.015 * asl - 84.6 * (nSyll / nWords) : 0;
  const net = counts.positive + counts.negative ? (counts.positive - counts.negative) / (counts.positive + counts.negative) : 0;

  // tone through the document, in equal word-count chunks
  const flow = [];
  if (nWords) {
    const size = Math.max(1, Math.ceil(nWords / Math.min(chunksN, Math.max(1, Math.floor(nWords / 40)))));
    let acc = { w: 0, pos: 0, neg: 0, unc: 0, start: 0 };
    let wordPos = 0;
    sentInfo.forEach((si, k) => {
      acc.w += si.words; acc.pos += si.positive; acc.neg += si.negative; acc.unc += si.uncertainty;
      wordPos += si.words;
      if (acc.w >= size || k === sentInfo.length - 1) {
        flow.push({
          at: Math.round((wordPos / nWords) * 100),
          net: acc.pos + acc.neg ? (acc.pos - acc.neg) / (acc.pos + acc.neg) : 0,
          neg: acc.w ? (acc.neg / acc.w) * 1000 : 0,
          unc: acc.w ? (acc.unc / acc.w) * 1000 : 0,
        });
        acc = { w: 0, pos: 0, neg: 0, unc: 0 };
      }
    });
  }

  const top = (m, n, min = 2) => [...m.entries()].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);

  const negSents = sentInfo
    .filter((s) => s.negative > 0 && s.words >= 6)
    .map((s) => ({ ...s, score: (s.negative - s.positive) / Math.sqrt(s.words) }))
    .sort((a, b) => b.score - a.score).slice(0, 6);
  const fwdSents = sentInfo
    .filter((s) => s.forward > 0 && s.words >= 6)
    .map((s) => ({ ...s, score: s.forward + (s.hasNum ? 2 : 0) + (/\b(guidance|outlook|expect|target|forecast)/i.test(s.text) ? 1.5 : 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 6);

  return {
    sentences: sents,
    sentInfo,
    words: nWords,
    sentenceCount: sents.length,
    asl,
    complexPct: nWords ? (nComplex / nWords) * 100 : 0,
    fog,
    flesch,
    counts,
    per1k: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, per1k(v)])),
    net,
    flow,
    topTerms: top(termFreq, 24),
    topBigrams: top(bigramFreq, 14),
    topHits: Object.fromEntries(Object.entries(hits).map(([k, m]) => [k, top(m, 8, 1)])),
    negSents,
    fwdSents,
    figures: figures(sents),
    termFreq,
  };
}

/** Percentages, currency amounts and multiples, each with its sentence. */
export function figures(sents, limit = 40) {
  const re = /(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?\s?(?:billion|million|thousand|bn|mn|m|k|crore|lakh)?|\b\d[\d,]*(?:\.\d+)?\s?(?:%|percent|per cent|basis points|bps|bp\b|x\b|billion|million|crore))/gi;
  const out = [];
  for (const s of sents) {
    const m = s.match(re);
    if (!m) continue;
    for (const v of m) {
      out.push({ value: v.trim(), context: s });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/** Readability label for a Fog index. */
export function fogLabel(f) {
  if (f >= 18) return "very hard — post-graduate";
  if (f >= 16) return "hard — graduate level";
  if (f >= 13) return "college level";
  if (f >= 10) return "plain business English";
  return "easy reading";
}

// ---------------------------------------------------------------------------
// Comparison: sentence-level redline between two documents
// ---------------------------------------------------------------------------
const norm = (s) => tokens(s).join(" ");

function jaccard(a, b) {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
}

/** Token-level LCS diff -> [{op: "eq"|"ins"|"del", text}] */
export function wordDiff(a, b) {
  const A = a.split(/(\s+)/).filter((x) => x !== "");
  const B = b.split(/(\s+)/).filter((x) => x !== "");
  const n = A.length, m = B.length;
  if (n * m > 400000) return [{ op: "del", text: a }, { op: "ins", text: " " + b }];
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const ops = [];
  const push = (op, text) => { const l = ops[ops.length - 1]; if (l && l.op === op) l.text += text; else ops.push({ op, text }); };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { push("eq", A[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push("del", A[i]); i++; }
    else { push("ins", B[j]); j++; }
  }
  while (i < n) push("del", A[i++]);
  while (j < m) push("ins", B[j++]);
  return ops;
}

/**
 * Compare two texts. Sentences are matched exactly first, then by word-set
 * similarity (Jaccard >= threshold) to find edited sentences.
 */
export function compare(textA, textB, threshold = 0.5) {
  const a = analyse(textA), b = analyse(textB);
  const SA = a.sentences, SB = b.sentences;
  const keyA = SA.map(norm), keyB = SB.map(norm);
  const usedA = new Array(SA.length).fill(false);
  const matchB = new Array(SB.length).fill(-1);

  // 1. exact matches (first unused occurrence)
  const idx = new Map();
  keyA.forEach((k, i) => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(i); });
  keyB.forEach((k, j) => {
    const list = idx.get(k);
    if (list && list.length) { const i = list.shift(); usedA[i] = true; matchB[j] = i; }
  });

  // 2. fuzzy matches for the rest
  const setA = SA.map((s) => new Set(tokens(s)));
  const setB = SB.map((s) => new Set(tokens(s)));
  const modified = [];
  SB.forEach((s, j) => {
    if (matchB[j] >= 0) return;
    let best = -1, bestSim = threshold;
    for (let i = 0; i < SA.length; i++) {
      if (usedA[i]) continue;
      const sim = jaccard(setA[i], setB[j]);
      if (sim >= bestSim) { bestSim = sim; best = i; }
    }
    if (best >= 0) {
      usedA[best] = true; matchB[j] = best;
      modified.push({ j, i: best, sim: bestSim, before: SA[best], after: s, diff: wordDiff(SA[best], s) });
    }
  });

  const added = SB.map((s, j) => ({ j, text: s })).filter((x) => matchB[x.j] < 0);
  const removed = SA.map((s, i) => ({ i, text: s })).filter((x) => !usedA[x.i]);
  const unchanged = SB.length - added.length - modified.length;

  // ordered redline: walk B, slotting removed A-sentences in after their predecessor
  const timeline = [];
  const remByAfter = new Map();
  removed.forEach((r) => {
    let anchor = -1;
    for (let k = r.i - 1; k >= 0; k--) { const j = matchB.indexOf(k); if (j >= 0) { anchor = j; break; } }
    if (!remByAfter.has(anchor)) remByAfter.set(anchor, []);
    remByAfter.get(anchor).push(r);
  });
  (remByAfter.get(-1) || []).forEach((r) => timeline.push({ type: "removed", text: r.text }));
  const modByJ = new Map(modified.map((m) => [m.j, m]));
  SB.forEach((s, j) => {
    if (modByJ.has(j)) timeline.push({ type: "modified", ...modByJ.get(j) });
    else if (matchB[j] < 0) timeline.push({ type: "added", text: s });
    else timeline.push({ type: "unchanged", text: s });
    (remByAfter.get(j) || []).forEach((r) => timeline.push({ type: "removed", text: r.text }));
  });

  // vocabulary that appears / disappears
  const vocab = (from, to) => [...to.termFreq.entries()]
    .filter(([w, c]) => c >= 2 && !from.termFreq.has(w))
    .sort((x, y) => y[1] - x[1]).slice(0, 20);

  return {
    a, b, added, removed, modified, unchanged, timeline,
    newTerms: vocab(a, b),
    droppedTerms: vocab(b, a),
    changedShare: SB.length ? (added.length + modified.length) / SB.length : 0,
  };
}
