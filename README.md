# Elite Business Brokers — bigbusinessbrokers.com

Lead-first static site for Elite Business Brokers (Doug). Every page funnels to a
valuation request or a confidential broker call. The hero asset is a dual-mode
calculator (seller valuation + buyer affordability) in the BizBuySell pattern —
but with open math, no email wall, and a seller “you keep” net view.

## Run locally

```bash
cd app
python -m http.server 8741 --bind 127.0.0.1
# open http://127.0.0.1:8741/
```

No build step, no dependencies. Pages: `index.html`, `calculator.html`,
`sell.html`, `buy.html`, `faq.html`. Calculator engine: `app/calc/calculator.js`
(pure, tested). Tests:

```bash
node app/calc/calculator.test.mjs      # 32 checks (v1 math)
node app/calc/calculator.v2.test.mjs   # 46 checks (drivers, recalibration, buyer expansion)
```

## Calculator v2 (verified vs BizBuySell + 2026 data, Jev-judged)

- Multiples recalibrated to 2026 marketplace medians (services 2.5x, trades 2.7x,
  SaaS 3.3x, restaurants 2.3x; car-wash 4.7x / laundromat 4.1x added).
- Five value drivers (owner involvement, growth, durability, qualifications,
  records) blend the multiple, clamped to the 0.85x-1.15x market band.
- Revenue benchmark: SDE margin vs industry typical, with verdict.
- Buyer: ROI incl. principal paydown, reverse buying power (cash- vs
  coverage-limited), working capital + current/quick ratios.

## Discoverability (SEO/AEO/GEO) + OpenAI App

- JSON-LD on every page (Organization/WebSite/Service/WebApplication/FAQPage/
  HowTo), matched to visible text; canonical + OpenGraph; robots.txt,
  sitemap.xml, llms.txt. Honest note: schema describes the entity; the visible
  Q&A/steps are what AI systems quote.
- `app/mcp/` — MCP server wrapping the identical engine (4 tools:
  calculate_valuation, buyer_affordability, working_capital, list_industries).
  Deploy over HTTPS and submit as a ChatGPT App. See `app/mcp/README.md`.

## Deploy (the domain is currently parked at GoDaddy)

1. Point `bigbusinessbrokers.com` DNS (A/AAAA or CNAME) at the host that will
   serve the `app/` folder as the docroot.
2. Upload the contents of `app/` (not the `docs/` folder).
3. Verify `https://bigbusinessbrokers.com/` serves `index.html` (calculator
   computes, no console errors) — the parked `/lander` redirect must be gone.

## Before launch — Alston to supply (search `TODO-EBB` in `app/`)

- [ ] Broker of record name + license number (`TODO-EBB-BROKER-NAME`, `TODO-EBB-LICENSE`)
- [ ] Phone + email (`TODO-EBB-PHONE`, `TODO-EBB-EMAIL`) — also replace `mailto:TODO-EBB-EMAIL` in `site.js`
- [ ] Established year, tagline, address/service area (`TODO-EBB-YEAR`, `TODO-EBB`, `TODO-EBB-CITY` variants in footers)
- [ ] Actual fee structure for the FAQ + sell page (`TODO-EBB` fee rows)
- [ ] Lead endpoint: replace the `mailto:` fallback in `app/assets/site.js`
      `initLeadForms()` with the CRM/webhook URL (GHL form or endpoint), so leads
      land in the pipeline instead of Alston's mail app. **This is the launch blocker.**

## Design notes

- Tokens: ink navy `#0E1626`, bone `#F5F1E8`, brass `#B08D3E`; Fraunces serif
  display + Public Sans + IBM Plex Mono for money.
- Calculator math (shown on-page): `price = SDE × industry multiple`
  (2.5×–4.0× by industry), range = 0.85×–1.15× of mid; seller net =
  price × (1 − commission% − closing%); buyer DSCR / cash-on-cash from an
  amortizing loan on the mid-point price. Estimate, not an appraisal.

## Spec & plan

- `docs/superpowers/specs/2026-12-09-elite-business-brokers-design.md`
- `docs/superpowers/plans/2026-12-09-ebb-website-plan.md`

## Follow-ups (on Alston's go)

Merge the Genspark Opus research file (pattern table, 3 visual directions,
guides) into copy/pages; Lovable/Stitch mockup pass; Genspark AI Image logo;
CRM lead wiring; listings; blog.
