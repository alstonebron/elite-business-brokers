# Elite Business Brokers — Website Design Spec

Date: 2026-12-09 · Status: APPROVED by Alston ("yes everything we do needs to be geared towards leads. lets go")
Domain: bigbusinessbrokers.com (currently parked — GoDaddy `/lander` redirect; greenfield build)

## Intent and the why

Elite Business Brokers (Doug) sells businesses and represents sellers. The site's one job is
**lead generation**: get business owners to request a valuation / book a confidential
consultation, and get qualified buyers to raise a hand. Every page, widget, and button exists
to produce a lead or earn the trust that produces one.

## Goals

- Best-in-class UI and function for a business-broker firm, explicitly built to beat the
  BizBuySell pattern (see below).
- A working **BizBuySell-style calculator** as the hero lead magnet, seller-first with a
  buyer mode: instant SDE-multiple estimate with a range, seller net-after-costs view, and
  buyer affordability / SBA financing math (down payment, loan, DSCR, cash-on-cash).
- Every calculator result ends in a lead capture (email/phone for the full report or a
  booked broker call), never a dead end.
- Trust devices that work **without testimonials**: license/credential numbers, years in
  practice, deal counts, transparent process and fee explanation, open calculator math.
- Deployable static site (single folder, no build step) that can be pointed at the domain.

## Non-goals / anti-goals

- Not a listing marketplace (no public searchable inventory v1; listings are broker-gated).
- Not a clone of BizBuySell's branding, copy, or comp data (pattern inspiration only).
- Anti-goal: a pretty brochure that collects no leads, or a gated calculator that gives
  nothing before the email wall (BizBuySell's friction is the thing to beat).

## Constraints

- Static HTML/CSS/JS only (no backend v1). Lead forms are `mailto:`/placeholder-wired and
  clearly marked; real CRM/webhook wiring is a later task.
- Calculator math must be transparent and labeled an estimate, not an appraisal.
- No client testimonials, invented stats, or unverifiable claims in copy. Placeholders for
  Doug/EBB facts (license no., years, deal count, phone, email) are marked `TODO-EBB:` in
  code and rendered as visible placeholders until Alston supplies real values.
- Accessibility floor: responsive to mobile, visible focus, reduced-motion respected.

## Prior art (verified 2026-12-09)

- bigbusinessbrokers.com: parked domain, 114-byte JS redirect to `/lander`. No existing site.
- BizBuySell valuation funnel: free **BizWorth** estimate (location + industry + financials,
  high/low range) → **Benchmark** report vs 150,000+ comps → human M&A valuation.
  Buyer tools: ROI, cash-on-cash, buying power, DSCR, working capital.
- EBB differentiators vs that pattern: seller net-proceeds view (price minus commission,
  closing costs, taxes note), report delivered by a named broker, booking embedded in the
  result, and math shown openly instead of paywalled.

## Approaches considered

1. **Lead-first single-site (CHOSEN).** Calculator-hero homepage + supporting pages
   (Sell, Buy, Calculator, Process/Fees, About, FAQ, Contact). Every CTA funnels to
   valuation/booking. Trade-off: needs Alston's real EBB facts to replace placeholders.
2. **Marketplace clone.** Mirror BizBuySell listings/search. Rejected: EBB is a broker firm,
   not a marketplace; listings require inventory/data we don't have; fights the why.
3. **Brochure + contact form.** Rejected: collects fewer, colder leads; wastes the
   calculator asset Alston explicitly asked for.

## Design direction (my calls, per frontend-design)

- **Subject:** private deal-making. Feel: a deal room / ledger, not classifieds and not SaaS.
- **Palette:** ink navy `#0E1626` (ground), bone `#F5F1E8` (light ground),
  brass/gold `#B08D3E` (accent, used sparingly), slate text `#2B3442`, hairline `#D8D2C4`.
  No gradients-as-decoration, no identical card grid.
- **Type:** a serif display face for headlines (ledger/editorial feel) + a clean sans for
  UI/body and tabular numbers for money. Loaded from Google Fonts.
- **Layout:** left-aligned editorial structure, hairline rules that encode sections,
  calculator presented as a working instrument (ruled table aesthetic), one bold moment:
  the live range bar that moves as inputs change.
- **Motion:** only answers to user action (calculator updates, accordion, form feedback).
  No scroll-choreography defaults.

## Page map (v1 build)

1. `index.html` — hero with calculator teaser/full calculator, trust strip, process,
   seller vs buyer paths, FAQ teaser, booking CTA.
2. `calculator.html` — full dual-mode calculator (Seller valuation + Buyer affordability),
   downloadable/printable summary (print stylesheet), lead capture for full report.
3. `sell.html` — selling process, timeline, fees/commission explained, confidentiality.
4. `buy.html` — buyer readiness, financing explainer, buyer calculator link.
5. `faq.html` — starter-guide style FAQ (from Alston's research brief topics).
6. Shared `app/assets/styles.css` + `app/calc/calculator.js` (pure functions, testable).

Calculator engine (`calculate()` in calculator.js) is pure and separately testable:
inputs → SDE multiple by industry → value range (low/mid/high); seller net = price −
commission % − closing %; buyer DSCR / cash-on-cash / monthly payment (amortization).

## What's left to the builder

- Visual polish within the token system above; responsive breakpoints.
- Real EBB facts (placeholders until supplied by Alston).
- Lead-form endpoint (placeholder `mailto:` + TODO marker in v1).

## Out-of-scope follow-ups (later, on Alston's go)

- Genspark Opus deep-research file merge (pattern table, 3 visual directions, guides)
- Lovable/Stitch mockup pass; Genspark AI Image logo redo
- CRM/webhook lead wiring, listings inventory, blog
