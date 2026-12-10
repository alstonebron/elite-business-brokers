# Elite Business Brokers Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a lead-first static site for Elite Business Brokers (bigbusinessbrokers.com) with a working dual-mode BizBuySell-style calculator as the hero lead magnet.

**Architecture:** Static HTML/CSS/JS in `app/` — no build step, no backend v1. Pure calculator engine in `app/calc/calculator.js` (exported functions, Node-testable), presentation in `app/assets/styles.css`, pages as static HTML that mount the same calculator component.

**Tech Stack:** HTML5, CSS (custom properties, no framework), vanilla JS, Google Fonts. Node for engine tests only.

**Spec:** `docs/superpowers/specs/2026-12-09-elite-business-brokers-design.md`

## Global Constraints

- Lead-first: every page ends in a valuation/booking CTA; no dead ends.
- Calculator math labeled "estimate, not an appraisal"; formulas shown openly.
- No invented testimonials/stats/license numbers — `TODO-EBB:` placeholders in code.
- Static only; lead forms `mailto:` + TODO marker in v1.
- Palette: ink navy `#0E1626`, bone `#F5F1E8`, brass `#B08D3E`, slate `#2B3442`, hairline `#D8D2C4`.
- Responsive to mobile; visible focus; `prefers-reduced-motion` respected.

## Review Focus

- Zero/negative SDE or revenue input → calculator shows a guidance message, never NaN/negative price.
- Down payment ≥ price or rate 0% → buyer math shows $0 loan / cash purchase cleanly, no divide-by-zero.
- Mobile 390px: calculator inputs stack and the range bar stays readable.
- Lead form empty submit → inline error, no navigation, inputs preserved.
- Print view of calculator summary → clean one-page report, no nav/buttons.

## File Structure

- `app/calc/calculator.js` — pure engine: `sdeMultiple(industry)`, `valueRange(sde, multiple)`, `sellerNet(price, commissionPct, closingPct)`, `monthlyPayment(principal, annualRatePct, years)`, `buyerMath({...})`, `calculate(inputs)`.
- `app/calc/calculator.test.mjs` — Node tests for the engine.
- `app/assets/styles.css` — design tokens + layout + calculator instrument styling + print rules.
- `app/index.html` — homepage, calculator-hero.
- `app/calculator.html` — full dual-mode calculator page.
- `app/sell.html`, `app/buy.html`, `app/faq.html` — supporting lead pages.
- `app/assets/site.js` — FAQ accordion, form handling, calculator UI binding.

### Task 1: Calculator engine

**Files:**
- Create: `app/calc/calculator.js`
- Test: `app/calc/calculator.test.mjs`

**Interfaces:**
- Produces: `INDUSTRIES` (id → {label, multiple}), `calculate({industryId, sde, revenue, commissionPct, closingPct, downPct, ratePct, termYears})` → `{ok, errors, multiple, low, mid, high, netLow, netMid, netHigh, monthly, dscr, cashOnCash}` (money fields null when not applicable/invalid).

- [ ] Step 1: Write failing tests — known multiples (e.g. a 2.5× industry: SDE 200000 → mid 500000, low 0.85×mid, high 1.15×mid), seller net = mid × (1 − commission − closing), monthly payment amortization spot-check, invalid SDE (0/negative/NaN) → `ok:false` with errors, 100% down → monthly 0.
- [ ] Step 2: Run `node app/calc/calculator.test.mjs` — expect FAIL (module missing/functions undefined).
- [ ] Step 3: Implement `calculator.js` with the exact signatures above. Industry multiples: conservative published-style SDE multiples by category (restaurants/food ~2–3×, retail ~2–3×, services ~3–4×, manufacturing ~3–5×, default 2.5×). Guard every division.
- [ ] Step 4: Run tests — expect PASS all.
- [ ] Step 5: Commit `feat: calculator engine with seller/buyer math`.

### Task 2: Styles + site chrome

**Files:**
- Create: `app/assets/styles.css`
- Create: `app/assets/site.js`

**Interfaces:**
- Consumes: spec palette/type tokens.
- Produces: header/nav/footer markup classes, `.calc` instrument styles, accordion + form behavior in `site.js` (`bindCalculator(rootEl, mountEl)`, `initFaq()`, `initLeadForms()`).

- [ ] Step 1: Write `styles.css` tokens, base, nav, hero, ruled-section layout, calculator instrument, range bar, buttons, forms, footer, print rules, reduced-motion.
- [ ] Step 2: Write `site.js` — calculator UI binding (reads inputs → `calculate()` → renders range bar + numbers), FAQ accordion, lead-form validation with inline errors.
- [ ] Step 3: Verify by loading a scratch page headlessly — no console errors.
- [ ] Step 4: Commit `feat: design system + calculator UI binding`.

### Task 3: Pages (home, calculator, sell, buy, faq)

**Files:**
- Create: `app/index.html`, `app/calculator.html`, `app/sell.html`, `app/buy.html`, `app/faq.html`

**Interfaces:**
- Consumes: Task 2 styles/behavior, Task 1 engine.
- Produces: five pages; homepage embeds calculator; every page has valuation/booking CTA; EBB facts as `TODO-EBB:` placeholders.

- [ ] Step 1: `index.html` — navy hero, headline, calculator, trust strip (placeholders), process, seller/buyer paths, FAQ teaser, booking CTA, footer.
- [ ] Step 2: `calculator.html` — dual-mode full calculator with mode toggle, formula transparency, print summary, lead capture for full report.
- [ ] Step 3: `sell.html`, `buy.html`, `faq.html` — lead-focused supporting pages.
- [ ] Step 4: Serve `app/` locally; headless-Chrome probe each page: title present, calculator computes on default inputs, no console errors, mobile width renders.
- [ ] Step 5: Commit `feat: EBB pages with calculator hero`.

### Task 4: Verify + package

**Files:**
- Create: `README.md` (project root) — run/deploy notes, placeholder list.

- [ ] Step 1: Run engine tests again; run headless probes; screenshot homepage + calculator at desktop/mobile widths and eyeball them.
- [ ] Step 2: Write README (serve locally, deploy steps for the parked domain, TODO-EBB facts needed from Alston).
- [ ] Step 3: Commit `docs: run/deploy + placeholder inventory`.
- [ ] Step 4: Save Claude-Mem proof record; report to Alston with preview paths + what he needs to supply.
