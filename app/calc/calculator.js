/*
 * Elite Business Brokers — valuation & affordability engine (v2).
 * Pure functions, no DOM. Used by the browser UI, the tests, and the MCP app.
 *
 * Method (open, shown on the page): value = SDE x blended multiple.
 *  - Base multiple by industry, recalibrated to 2026 marketplace data
 *    (Acquisition Ace table sourced to BizBuySell Insight transaction data).
 *  - Five value drivers adjust the multiple up/down (BizBuySell pattern);
 *    the blend is clamped inside the industry band (median x 0.85..1.15),
 *    which replaces the old flat +-15% range with quartile-style bounds.
 *  - Optional revenue benchmarks the SDE margin against a typical figure.
 * An estimate, NOT an appraisal. Multiples are marketplace averages.
 */
export const INDUSTRIES = [
  { id: 'restaurants', label: 'Restaurant / food service', multiple: 2.3, typicalMargin: 12 },
  { id: 'retail', label: 'Retail / e-commerce', multiple: 2.5, typicalMargin: 10 },
  { id: 'services', label: 'Home & personal services', multiple: 2.5, typicalMargin: 15 },
  { id: 'trades', label: 'Construction / trades', multiple: 2.7, typicalMargin: 12 },
  { id: 'healthcare', label: 'Health / dental / veterinary', multiple: 3.2, typicalMargin: 15 },
  { id: 'manufacturing', label: 'Manufacturing / distribution', multiple: 3.2, typicalMargin: 12 },
  { id: 'professional', label: 'Professional / B2B services', multiple: 3.0, typicalMargin: 18 },
  { id: 'saas', label: 'SaaS / online / recurring revenue', multiple: 3.3, typicalMargin: 20 },
  { id: 'carwash', label: 'Car wash / laundromat', multiple: 4.7, typicalMargin: 20 },
  { id: 'laundromat', label: 'Laundromat', multiple: 4.1, typicalMargin: 20 },
  { id: 'other', label: 'Other / not sure', multiple: 2.6, typicalMargin: 12 },
];

const DEFAULT_INDUSTRY = 'other';
const LOW_FACTOR = 0.85;
const HIGH_FACTOR = 1.15;

/** Five value drivers (BizBuySell pattern). delta moves the multiple. */
export const DRIVERS = [
  {
    id: 'ownerInvolvement', label: 'Owner involvement',
    options: [
      { value: 'fulltime', label: 'Owner works full-time in it', delta: -0.3 },
      { value: 'parttime', label: 'Owner part-time / semi-absentee', delta: 0 },
      { value: 'absentee', label: 'Manager-run / absentee', delta: 0.3 },
    ],
  },
  {
    id: 'growth', label: '5-year growth',
    options: [
      { value: 'decline', label: 'Steady decline', delta: -0.25 },
      { value: 'flat', label: 'Steady & sustainable', delta: 0 },
      { value: 'growth', label: 'Consistent growth', delta: 0.25 },
    ],
  },
  {
    id: 'durability', label: 'Revenue durability',
    options: [
      { value: 'new', label: 'Mostly new customers', delta: -0.2 },
      { value: 'mixed', label: 'Partly recurring', delta: 0 },
      { value: 'recurring', label: 'Contracts / subscriptions', delta: 0.2 },
    ],
  },
  {
    id: 'qualifications', label: 'Buyer qualifications needed',
    options: [
      { value: 'licensed', label: 'License / credential required', delta: -0.2 },
      { value: 'experience', label: 'Some experience needed', delta: 0 },
      { value: 'capable', label: 'Generally capable buyer', delta: 0.2 },
    ],
  },
  {
    id: 'records', label: 'Financial records',
    options: [
      { value: 'messy', label: 'Books are a mess', delta: -0.25 },
      { value: 'reasonable', label: 'Reasonable records', delta: 0 },
      { value: 'audited', label: 'Clean / audited financials', delta: 0.15 },
    ],
  },
];

function industry(id) {
  return INDUSTRIES.find((i) => i.id === id) || INDUSTRIES.find((i) => i.id === DEFAULT_INDUSTRY);
}

export function sdeMultiple(industryId) {
  return industry(industryId).multiple;
}

/** Quartile-style band around the industry median multiple. Exact (unrounded)
 *  so range math stays consistent; UI rounds for display. */
export function industryBand(industryId) {
  const ind = industry(industryId);
  return {
    id: ind.id, label: ind.label, multiple: ind.multiple,
    lowMultiple: ind.multiple * LOW_FACTOR,
    highMultiple: ind.multiple * HIGH_FACTOR,
    typicalMargin: ind.typicalMargin ?? null,
  };
}

function num(v) {
  if (typeof v === 'string') v = v.replace(/[$,\s%]/g, '');
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** Seller net after broker commission and closing costs. Never negative. */
export function sellerNet(price, commissionPct, closingPct) {
  const p = num(price);
  if (!Number.isFinite(p) || p <= 0) return null;
  const keep = 1 - (num(commissionPct) || 0) / 100 - (num(closingPct) || 0) / 100;
  return Math.max(0, Math.round(p * keep));
}

/** Level monthly payment for an amortizing loan. 0% rate = straight line. */
export function monthlyPayment(principal, annualRatePct, years) {
  const P = num(principal), r = num(annualRatePct), y = num(years);
  if (!Number.isFinite(P) || P <= 0) return 0;
  if (!Number.isFinite(y) || y <= 0) return null;
  if (!Number.isFinite(r) || r <= 0) return Math.round(P / (y * 12));
  const i = r / 100 / 12;
  const n = Math.round(y * 12);
  return Math.round((P * i) / (1 - Math.pow(1 + i, -n)));
}

/** Max price a buyer can service: limited by cash down OR coverage target. */
export function buyingPower({ cash, downPct, ratePct, termYears, sde, targetDscr = 1.25 } = {}) {
  const c = num(cash), dp = num(downPct), e = num(sde), t = num(targetDscr);
  if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(dp) || dp < 0 || dp >= 100) {
    return { maxPrice: 0, limiting: 'cash', cashPrice: 0, coveragePrice: null, targetDscr: Number.isFinite(t) ? t : 1.25 };
  }
  const cashPrice = (c * 100) / dp === Infinity ? null : (dp === 0 ? null : Math.round((c * 100) / dp));
  let coveragePrice = null;
  if (Number.isFinite(e) && e > 0 && Number.isFinite(t) && t > 0) {
    const maxAnnualDebt = e / t;
    const maxMonthly = maxAnnualDebt / 12;
    // Exact (unrounded) payment per $1 of loan — monthlyPayment() rounds to
    // whole dollars, which zeroes this for small principals.
    const r = num(ratePct), y = num(termYears);
    let perDollar = null;
    if (Number.isFinite(y) && y > 0) {
      if (!Number.isFinite(r) || r <= 0) {
        perDollar = 1 / (y * 12);
      } else {
        const i = r / 100 / 12;
        const n = Math.round(y * 12);
        perDollar = i / (1 - Math.pow(1 + i, -n));
      }
    }
    if (perDollar && perDollar > 0) {
      const maxLoan = Math.floor(maxMonthly / perDollar);
      coveragePrice = Math.round(maxLoan / (1 - dp / 100));
    }
  }
  let maxPrice, limiting;
  if (cashPrice !== null && (coveragePrice === null || cashPrice <= coveragePrice)) {
    maxPrice = cashPrice; limiting = 'cash';
  } else if (coveragePrice !== null) {
    maxPrice = coveragePrice; limiting = 'coverage';
  } else {
    maxPrice = cashPrice ?? 0; limiting = 'cash';
  }
  return { maxPrice: Math.max(0, Math.round(maxPrice || 0)), limiting, cashPrice, coveragePrice, targetDscr: Number.isFinite(t) ? t : 1.25 };
}

/** Working capital + ratios. Nulls propagate cleanly (no NaN). */
export function workingCapital({ currentAssets, inventory, currentLiabilities } = {}) {
  const ca = num(currentAssets), inv = num(inventory) || 0, cl = num(currentLiabilities);
  if (!Number.isFinite(ca) || !Number.isFinite(cl)) {
    return { workingCapital: null, currentRatio: null, quickRatio: null };
  }
  return {
    workingCapital: Math.round(ca - cl),
    currentRatio: cl > 0 ? Math.round((ca / cl) * 100) / 100 : null,
    quickRatio: cl > 0 ? Math.round(((ca - inv) / cl) * 100) / 100 : null,
  };
}

/**
 * calculate(inputs) -> {
 *   ok, errors, industryId, multiple (base), blendedMultiple, driverAdjustments[],
 *   low, mid, high, netLow, netMid, netHigh,
 *   sdeMargin, typicalMargin, marginVerdict,
 *   downPayment, loanAmount, monthly, dscr, cashOnCash, roiPct, buyingPower,
 *   workingCapital {workingCapital, currentRatio, quickRatio}
 * }
 * Back-compat: `multiple` is the BASE industry multiple; `mid` uses the blend.
 * With no drivers supplied, blend = base and range = band (old behavior).
 */
export function calculate(inputs = {}) {
  const errors = [];
  const sde = num(inputs.sde);
  if (!Number.isFinite(sde) || sde <= 0) {
    errors.push('Enter your yearly owner earnings (SDE) — roughly profit plus your salary and one-time expenses.');
  }
  const band = industryBand(inputs.industryId);
  if (errors.length) {
    return {
      ok: false, errors, industryId: band.id, multiple: band.multiple, blendedMultiple: band.multiple,
      driverAdjustments: [], low: null, mid: null, high: null,
      netLow: null, netMid: null, netHigh: null,
      sdeMargin: null, typicalMargin: band.typicalMargin, marginVerdict: null,
      downPayment: null, loanAmount: null, monthly: null, dscr: null, cashOnCash: null, roiPct: null,
      buyingPower: null,
      workingCapital: workingCapital(inputs),
    };
  }

  // --- blended multiple from value drivers, clamped to the band ---
  const driverAdjustments = [];
  let delta = 0;
  if (inputs.drivers && typeof inputs.drivers === 'object') {
    for (const d of DRIVERS) {
      const picked = d.options.find((o) => o.value === inputs.drivers[d.id]);
      if (picked) {
        delta += picked.delta;
        driverAdjustments.push({ driver: d.id, label: d.label, choice: picked.value, choiceLabel: picked.label, delta: picked.delta });
      }
    }
  }
  // Round the blend to 2dp for display, then clamp the ROUNDED value inside
  // the band so `mid` can never exceed `high` by rounding.
  const rawBlend = band.multiple + delta;
  const blendedMultiple = Math.min(
    Math.round(band.highMultiple * 100) / 100,
    Math.max(Math.round(band.lowMultiple * 100) / 100, Math.round(rawBlend * 100) / 100)
  );
  const mid = Math.round(sde * blendedMultiple);
  const low = Math.min(Math.round(sde * band.lowMultiple), mid);
  const high = Math.max(Math.round(sde * band.highMultiple), mid);

  // --- revenue benchmark / SDE margin ---
  const revenue = num(inputs.revenue);
  let sdeMargin = null, marginVerdict = null;
  if (Number.isFinite(revenue) && revenue > 0) {
    sdeMargin = Math.round((sde / revenue) * 1000) / 10;
    const t = band.typicalMargin;
    marginVerdict = t == null ? null : (sdeMargin >= t + 3 ? 'above' : sdeMargin <= t - 3 ? 'below' : 'in line');
  }

  const commissionPct = num(inputs.commissionPct);
  const closingPct = num(inputs.closingPct);
  const netLow = sellerNet(low, commissionPct, closingPct);
  const netMid = sellerNet(mid, commissionPct, closingPct);
  const netHigh = sellerNet(high, commissionPct, closingPct);

  // --- buyer view ---
  const downPct = num(inputs.downPct);
  const hasBuyer = Number.isFinite(downPct);
  let downPayment = null, loanAmount = null, monthly = null, dscr = null, cashOnCash = null, roiPct = null, bp = null;
  if (hasBuyer) {
    const dp = Math.min(100, Math.max(0, downPct));
    downPayment = Math.round((mid * dp) / 100);
    loanAmount = mid - downPayment;
    monthly = monthlyPayment(loanAmount, inputs.ratePct, inputs.termYears);
    if (monthly !== null && monthly > 0) {
      const annualDebt = monthly * 12;
      dscr = Math.round((sde / annualDebt) * 100) / 100;
      const annualCashFlow = sde - annualDebt;
      cashOnCash = downPayment > 0 ? Math.round((annualCashFlow / downPayment) * 1000) / 10 : null;
      // ROI adds first-year principal paydown to cash flow (buyers care about both).
      const i = (num(inputs.ratePct) || 0) / 100 / 12;
      const n12 = Math.round((num(inputs.termYears) || 0) * 12);
      let principalPaid = 0;
      if (i > 0 && n12 >= 12 && loanAmount > 0) {
        let bal = loanAmount;
        for (let m = 0; m < 12; m++) {
          const interest = bal * i;
          const principalPart = Math.min(bal, monthly - interest);
          bal -= principalPart;
          principalPaid += principalPart;
        }
      } else if (loanAmount > 0) {
        principalPaid = monthly * 12;
      }
      roiPct = downPayment > 0 ? Math.round(((annualCashFlow + principalPaid) / downPayment) * 1000) / 10 : null;
    } else if (monthly === 0) {
      dscr = null;
      cashOnCash = downPayment > 0 ? Math.round((sde / downPayment) * 1000) / 10 : null;
      roiPct = cashOnCash;
    }
    bp = buyingPower({
      cash: inputs.cash ?? downPayment, downPct: dp,
      ratePct: inputs.ratePct, termYears: inputs.termYears, sde, targetDscr: inputs.targetDscr,
    });
  }

  return {
    ok: true, errors: [], industryId: band.id, multiple: band.multiple, blendedMultiple,
    driverAdjustments, low, mid, high, netLow, netMid, netHigh,
    sdeMargin, typicalMargin: band.typicalMargin, marginVerdict,
    downPayment, loanAmount, monthly, dscr, cashOnCash, roiPct,
    buyingPower: bp,
    workingCapital: workingCapital(inputs),
  };
}

// Browser attach (site.js reads window.EBBCalculator). Harmless under Node.
if (typeof window !== 'undefined') {
  window.EBBCalculator = { calculate, INDUSTRIES, DRIVERS, industryBand, buyingPower, workingCapital, monthlyPayment, sellerNet, sdeMultiple };
}
