/*
 * Elite Business Brokers — valuation & affordability engine.
 * Pure functions, no DOM. Used by the browser UI and by calculator.test.mjs.
 *
 * Method (open, shown on the page): a business is valued as a multiple of SDE
 * (seller's discretionary earnings). Small-business SDE multiples commonly sit
 * in the ~2x-5x band depending on industry, size, and owner dependence; the
 * table below uses conservative mid-band figures. The estimate is a range
 * (0.85x - 1.15x of the mid-point), NOT an appraisal.
 */
export const INDUSTRIES = [
  { id: 'restaurants', label: 'Restaurant / food service', multiple: 2.5 },
  { id: 'retail', label: 'Retail / e-commerce', multiple: 2.5 },
  { id: 'services', label: 'Home & personal services', multiple: 3.0 },
  { id: 'trades', label: 'Construction / trades', multiple: 3.0 },
  { id: 'healthcare', label: 'Health / dental / veterinary', multiple: 3.5 },
  { id: 'manufacturing', label: 'Manufacturing / distribution', multiple: 3.5 },
  { id: 'professional', label: 'Professional / B2B services', multiple: 3.5 },
  { id: 'saas', label: 'SaaS / online / recurring revenue', multiple: 4.0 },
  { id: 'other', label: 'Other / not sure', multiple: 2.5 },
];

const DEFAULT_INDUSTRY = 'other';
const LOW_FACTOR = 0.85;
const HIGH_FACTOR = 1.15;

export function sdeMultiple(industryId) {
  const hit = INDUSTRIES.find((i) => i.id === industryId);
  return (hit || INDUSTRIES.find((i) => i.id === DEFAULT_INDUSTRY)).multiple;
}

function num(v) {
  if (typeof v === 'string') v = v.replace(/[$,\s]/g, '');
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

/**
 * calculate(inputs) -> {
 *   ok, errors:[], multiple,
 *   low, mid, high,               // asking-price estimate range
 *   netLow, netMid, netHigh,      // seller keeps (after commission+closing)
 *   downPayment, loanAmount, monthly, dscr, cashOnCash  // buyer view (nulls when n/a)
 * }
 * Money inputs may be numbers or formatted strings ("$1,200,000").
 */
export function calculate(inputs = {}) {
  const errors = [];
  const sde = num(inputs.sde);
  if (!Number.isFinite(sde) || sde <= 0) {
    errors.push('Enter your yearly owner earnings (SDE) — roughly profit plus your salary and one-time expenses.');
  }
  if (errors.length) {
    return {
      ok: false, errors, multiple: sdeMultiple(inputs.industryId),
      low: null, mid: null, high: null,
      netLow: null, netMid: null, netHigh: null,
      downPayment: null, loanAmount: null, monthly: null, dscr: null, cashOnCash: null,
    };
  }

  const multiple = sdeMultiple(inputs.industryId);
  const mid = Math.round(sde * multiple);
  const low = Math.round(mid * LOW_FACTOR);
  const high = Math.round(mid * HIGH_FACTOR);

  const commissionPct = num(inputs.commissionPct);
  const closingPct = num(inputs.closingPct);
  const netLow = sellerNet(low, commissionPct, closingPct);
  const netMid = sellerNet(mid, commissionPct, closingPct);
  const netHigh = sellerNet(high, commissionPct, closingPct);

  // Buyer view on the mid-point price.
  const downPct = num(inputs.downPct);
  const hasBuyer = Number.isFinite(downPct);
  let downPayment = null, loanAmount = null, monthly = null, dscr = null, cashOnCash = null;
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
    } else if (monthly === 0) {
      dscr = null; // no debt service to cover
      cashOnCash = downPayment > 0 ? Math.round((sde / downPayment) * 1000) / 10 : null;
    }
  }

  return { ok: true, errors: [], multiple, low, mid, high, netLow, netMid, netHigh, downPayment, loanAmount, monthly, dscr, cashOnCash };
}

// Browser attach (site.js reads window.EBBCalculator). Harmless under Node.
if (typeof window !== 'undefined') {
  window.EBBCalculator = { calculate, INDUSTRIES, monthlyPayment, sellerNet, sdeMultiple };
}
