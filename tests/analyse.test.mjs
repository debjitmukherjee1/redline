// Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { sentences, tokens, syllables, analyse, compare, wordDiff, figures } from "../js/analyse.js";
import { SAMPLES } from "../js/samples.js";

test("sentence splitter keeps abbreviations and decimals together", () => {
  const s = sentences("Revenue was $1.2 billion, up 4.5% vs. last year. Mr. Smith of Acme Inc. said U.S. sales grew. Next one.");
  assert.equal(s.length, 3);
  assert.ok(s[0].includes("4.5%"));
  assert.ok(s[1].startsWith("Mr. Smith"));
});

test("tokens and syllables", () => {
  assert.deepEqual(tokens("Write-downs aren't GOOD"), ["write-downs", "aren't", "good"]);
  assert.equal(syllables("the"), 1);
  assert.equal(syllables("liquidity"), 4);
});

test("negation flips a positive word to negative", () => {
  const a = analyse("Margins did not improve this year.");
  assert.equal(a.counts.positive, 0);
  assert.equal(a.counts.negative, 1);
  const b = analyse("Margins improve this year.");
  assert.equal(b.counts.positive, 1);
});

test("scores are per 1,000 words and net tone is bounded", () => {
  const a = analyse(SAMPLES.call.text);
  assert.ok(a.words > 200);
  for (const v of Object.values(a.per1k)) assert.ok(v >= 0);
  assert.ok(a.net >= -1 && a.net <= 1);
  assert.ok(a.fog > 5 && a.fog < 25);
});

test("figures pick up currency, percentages and multiples", () => {
  const f = figures(["Sales were $612 million, down 4%, and leverage was 3.6x with 25 basis points of savings."]).map((x) => x.value);
  assert.ok(f.includes("$612 million"));
  assert.ok(f.includes("4%"));
  assert.ok(f.includes("3.6x"));
  assert.ok(f.some((v) => v.startsWith("25 basis")));
});

test("word diff reconstructs both sides", () => {
  const a = "We expect capex of $85 million in fiscal 2026.";
  const b = "We expect capex of $55 million in fiscal 2027.";
  const d = wordDiff(a, b);
  assert.equal(d.filter((x) => x.op !== "ins").map((x) => x.text).join(""), a);
  assert.equal(d.filter((x) => x.op !== "del").map((x) => x.text).join(""), b);
});

test("compare: identical texts show no changes; the sample pair shows real ones", () => {
  const same = compare(SAMPLES.rf2025.text, SAMPLES.rf2025.text);
  assert.equal(same.added.length + same.removed.length + same.modified.length, 0);
  const c = compare(SAMPLES.rf2025.text, SAMPLES.rf2026.text);
  assert.ok(c.added.length > 0 && c.removed.length > 0 && c.modified.length > 0);
  assert.ok(c.newTerms.some(([w]) => w === "tariffs"));
  assert.ok(c.b.per1k.litigious > c.a.per1k.litigious);
  // every current-version sentence appears exactly once in the timeline
  const shown = c.timeline.filter((x) => x.type !== "removed").length;
  assert.equal(shown, c.b.sentenceCount);
});
