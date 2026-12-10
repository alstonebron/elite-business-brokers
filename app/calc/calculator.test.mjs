import { calculate, INDUSTRIES, monthlyPayment, sellerNet } from './calculator.js';

let pass = 0, fail = 0;
function eq(name, got, want, tol = 1) {
  const ok = typeof want === 'number' ? Math.abs(got - want) <= tol : got === want;
  if (ok) { pass++; console.log(`PASS ${name}: ${got}`); }
  else { fail++; console.log(`FAIL ${name}: got ${got}, want ${want}`); }
}
function truthy(name, cond, extra = '') {
  if (cond) { pass++; console.log(`PASS ${name} ${extra}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
}

// Industries present with sane multiples
eq('industry count >= 8', INDUSTRIES.length >= 8, true);
truthy('default/other industry exists', INDUSTRIES.some(i => i.id === 'other'));

// Core valuation: pick an industry, read its multiple from the table so the test
// pins the arithmetic (range = 0.85x / 1.15x of mid), not a magic constant.
const ind = INDUSTRIES.find(i => i.id === 'other');
const r = calculate({ industryId: 'other', sde: 200000, revenue: 900000, commissionPct: 10, closingPct: 3, downPct: 20, ratePct: 9, termYears: 10 });
eq('other multiple', r.multiple, ind.multiple, 0.001);
eq('mid = sde * multiple', r.mid, 200000 * ind.multiple);
eq('low = 0.85 * mid', r.low, r.mid * 0.85);
eq('high = 1.15 * mid', r.high, r.mid * 1.15);
truthy('range ordered', r.low < r.mid && r.mid < r.high, `${r.low} < ${r.mid} < ${r.high}`);

// Seller net: price * (1 - commission - closing)
eq('sellerNet() helper', sellerNet(500000, 10, 3), 435000);
eq('netMid', r.netMid, r.mid * 0.87);
truthy('net < gross', r.netMid < r.mid);

// Buyer math: 20% down on mid, 9% / 10yr amortization
const n = 120, i = 0.09 / 12, P = r.mid * 0.8;
const expectedMonthly = P * i / (1 - Math.pow(1 + i, -n));
eq('monthlyPayment() helper', monthlyPayment(P, 9, 10), expectedMonthly, 1);
eq('buyer monthly', r.monthly, expectedMonthly, 1);
eq('down payment $', r.downPayment, r.mid * 0.2);
truthy('DSCR computed', r.dscr > 0, `dscr=${r.dscr.toFixed(2)}`);
truthy('cash-on-cash computed', Number.isFinite(r.cashOnCash), `coc=${r.cashOnCash}`);

// Industry lookup changes the answer
const r2 = calculate({ industryId: 'manufacturing', sde: 200000 });
truthy('manufacturing multiple > other', r2.multiple > r.multiple, `${r2.multiple} > ${r.multiple}`);

// Unknown industry falls back to default, never crashes
const r3 = calculate({ industryId: 'nope-xyz', sde: 100000 });
eq('unknown industry -> other multiple', r3.multiple, ind.multiple, 0.001);

// Invalid inputs: guidance, no NaN / negatives leaking out
for (const bad of [{ sde: 0 }, { sde: -5 }, { sde: NaN }, {}, { sde: 'abc' }]) {
  const b = calculate(bad);
  truthy(`invalid ${JSON.stringify(bad)} -> ok:false`, b.ok === false && Array.isArray(b.errors) && b.errors.length > 0);
  truthy(`invalid ${JSON.stringify(bad)} -> no NaN money`, !Number.isNaN(b.mid) || b.mid === null);
}
const b0 = calculate({ industryId: 'other', sde: 0 });
eq('invalid mid is null', b0.mid, null);

// 100% down -> no loan, no payment, no divide-by-zero DSCR
const r4 = calculate({ industryId: 'other', sde: 200000, downPct: 100, ratePct: 9, termYears: 10 });
eq('100% down monthly 0', r4.monthly, 0);
eq('100% down dscr null', r4.dscr, null);

// 0% rate -> straight-line principal
eq('0% rate monthly', monthlyPayment(120000, 0, 10), 1000);

// Commission+closing >= 100% -> net clamped at 0, never negative
eq('sellerNet clamp', sellerNet(100000, 90, 20), 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
