# Redline — Read the Filing, Track What Changed

Paste a 10-K section, MD&A or earnings-call transcript (or open a saved EDGAR
.htm / .txt) and read it like an analyst — entirely in your browser; the text
is never uploaded.

- **Read** — finance-specific tone (negative, positive, uncertainty, litigious, constraining, forward-looking) per 1,000 words with negation handling; Gunning Fog and Flesch readability; tone through the document; the most negative passages; guidance and forward-looking sentences; key terms and phrases; every figure with its context; an annotated, colour-coded copy of the text.
- **Compare** — a sentence-level redline of two versions (added, removed, rewritten with a word-level diff), tone and readability deltas, and vocabulary that appeared or disappeared — the "Lazy Prices" workflow for year-on-year risk factors.
- **Method** — every formula and its source (Loughran & McDonald 2011; Li 2008; Cohen, Malloy & Nguyen 2020).

Word lists are an independent curation in the Loughran–McDonald spirit, not the LM master dictionary. Sample texts are original and describe an invented company.

> Part of the zero-cost finance suite alongside Meridian, MarketPulse, Ledger, Abacus, Tenline, Tenor and Covenant.

## Cost: $0/day
No data, no server, no model. Analysis is in `js/analyse.js` (pure functions), tested in `tests/analyse.test.mjs`.

## Run it locally
```bash
python3 -m http.server 8000      # open http://localhost:8000
node --test tests/               # 7 analysis tests
```

Personal, educational tool — not investment advice, not SEBI-registered research.
