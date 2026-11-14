// Redline — lexicon.js
// Finance-specific word lists, curated for this tool. The categories follow
// Loughran & McDonald (2011, Journal of Finance), who showed that general
// sentiment dictionaries misread financial text ("liability", "tax", "cost"
// are not negative in a 10-K). These lists are an independent, compact
// selection in that spirit — not a copy of the LM master dictionary.
// Matching is on lower-case word forms; inflections are listed explicitly so
// nothing depends on a stemmer.

const words = (s) => s.trim().split(/\s+/);

export const LEXICON = {
  negative: new Set(words(`
    loss losses lost lose losing decline declined declines declining decrease decreased decreases decreasing
    adverse adversely impair impaired impairment impairments weak weaker weakness weakened weakening
    difficult difficulty difficulties challenging unfavorable unfavourable deteriorate deteriorated deteriorating deterioration
    fail failed failing failure failures default defaults defaulted downturn downturns shortfall shortfalls
    delay delayed delays disruption disruptions disrupt disrupted disruptive restructuring restructured layoffs closure closures
    terminate terminated termination penalty penalties breach breaches breached slowdown slowed severe severely
    harm harmed harmful negative negatively worse worsen worsened worsening unable inability
    softer softness shortage shortages downgrade downgraded downgrades write-down writedown write-off writeoff impairing
    deficit deficits insolvency insolvent bankruptcy bankrupt distress distressed recall recalls
    contraction contracted erosion eroded pressure pressures headwind headwinds weaken underperform underperformed
    unprofitable lawsuit lawsuits fraud misconduct investigation investigations violation violations
    cyberattack cyberattacks breakdown outage outages damage damages damaged burden burdensome adversity
    inflationary costly overcapacity obsolete obsolescence attrition dilution dilutive curtail curtailed suspend suspended
  `)),
  positive: new Set(words(`
    gain gains gained improve improved improvement improvements improving strong stronger strongest strength strengths
    achieve achieved achievement achievements success successful successfully profitable profitability record
    benefit benefited benefits beneficial favorable favourable exceed exceeded exceeding exceeds outperform outperformed
    efficient efficiency efficiencies opportunity opportunities progress progressed attractive advantage advantages advantaged
    innovative innovation excellent momentum robust resilient resilience accelerate accelerated accelerating
    expand expanded expansion leading leadership enhance enhanced enhancement confident confidence encouraging
    rebound rebounded recovery recovered upside strengthen strengthened strengthening tailwind tailwinds
    win wins won best positive positively solid healthy outstanding milestone milestones grew
  `)),
  uncertainty: new Set(words(`
    may might could uncertain uncertainty uncertainties approximately approximate risk risks risky possible possibly
    depend depends dependent depending fluctuate fluctuates fluctuation fluctuations volatile volatility unpredictable
    unknown unknowns assume assumes assumed assumption assumptions believe believes probable probably perhaps
    unclear vary varies variability variable doubt indefinite tentative speculative contingent contingency
    exposure exposed sometimes somewhat appear appears seem seems likely unlikely roughly
  `)),
  litigious: new Set(words(`
    litigation litigations lawsuit lawsuits plaintiff plaintiffs defendant defendants court courts settlement settlements
    legal legally proceeding proceedings allege alleged alleges allegation allegations indemnify indemnification
    jurisdiction jurisdictions arbitration statute statutes statutory injunction subpoena counsel attorney attorneys
    claimant claimants adjudication appeal appealed appeals verdict judgment judgments tribunal prosecution regulators
    enforcement infringement infringe infringed class-action antitrust testimony deposition
  `)),
  constraining: new Set(words(`
    required require requires requirement requirements must obligation obligations obligated covenant covenants
    restrict restricted restricts restriction restrictions limit limited limits limitation limitations prohibit prohibited
    prohibits comply complying compliance commitment commitments mandatory condition conditions impose imposed imposes
    bound binding necessitate necessitates preclude precluded constrain constrained constraint constraints
    entitled permitted approval approvals
  `)),
  forward: new Set(words(`
    expect expects expected expecting anticipate anticipates anticipated intend intends intended plan plans planned
    project projects projected projection projections forecast forecasts forecasted outlook guidance target targets
    estimate estimates estimated will would should aim aims aspire aspiration goal goals going-forward
    continue continues upcoming future next pipeline objective objectives commit
  `)),
};

// Words that flip a following positive word (Loughran & McDonald's approach to negation).
export const NEGATORS = new Set(words(`not no never neither nor without none cannot isn't wasn't aren't don't doesn't didn't won't hardly`));

export const CATEGORIES = [
  { key: "negative", label: "Negative", color: "#ff6a4a" },
  { key: "positive", label: "Positive", color: "#3ddc97" },
  { key: "uncertainty", label: "Uncertainty", color: "#f2c14e" },
  { key: "litigious", label: "Litigious", color: "#8f7dff" },
  { key: "constraining", label: "Constraining", color: "#1fd8c4" },
  { key: "forward", label: "Forward-looking", color: "#7aa7ff" },
];

export const STOPWORDS = new Set(words(`
  a about above after again against all also am an and any are as at be because been before being below between both but by
  can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how
  i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own
  same she should so some such than that the their theirs them themselves then there these they this those through to too under until up
  very was we were what when where which while who whom why will with would you your yours yourself yourselves
  company companys our us we million billion thousand per year years quarter quarters fiscal including include includes included
  may might could also certain within upon one two three well across related among based which whether however therefore thus
  item items period periods result results due approximately compared total first second third fourth new
`));
