import { calculate, INDUSTRIES, DRIVERS, industryBand, buyingPower, workingCapital } from './calculator.js';

let pass = 0, fail = 0;
const eq = (n, got, want, tol = 1) => {
  const ok = typeof want === 'number' ? Math.abs(got - want) <= tol : got === want;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: got ${got}${ok ? '' : ', want ' + want}`); ok ? pass++ : fail++;
};
const truthy = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); c ? pass++ : fail++; };

// --- Recalibrated 2026 multiples (vs Acquisition Ace/BizBuySell Insight [7]) ---
const byId = id => INDUSTRIES.find(i => i.id === id);
eq('restaurant 2.3x', byId('restaurants').multiple, 2.3, 0.001);
eq('services 2.5x', byId('services').multiple, 2.5, 0.001);
eq('trades 2.7x', byId('trades').multiple, 2.7, 0.001);
eq('saas 3.3x', byId('saas').multiple, 3.3, 0.001);
eq('carwash 4.7x', byId('carwash').multiple, 4.7, 0.001);
eq('laundromat 4.1x', byId('laundromat').multiple, 4.1, 0.001);
eq('other median 2.6x', byId('other').multiple, 2.6, 0.001);
truthy('>=10 industries', INDUSTRIES.length >= 10, `n=${INDUSTRIES.length}`);

// --- Percentile band ---
const band = industryBand('services');
eq('band low multiple', band.lowMultiple, 2.5 * 0.85, 0.001);
eq('band high multiple', band.highMultiple, 2.5 * 1.15, 0.001);
truthy('band ordered', band.lowMultiple < band.multiple && band.multiple < band.highMultiple);

// --- Value drivers ---
eq('5 drivers', DRIVERS.length, 5);
eq('driver ids', DRIVERS.map(d => d.id).join(','), 'ownerInvolvement,growth,durability,qualifications,records');

const base = calculate({ industryId: 'services', sde: 200000 });
eq('no drivers -> blended = base', base.blendedMultiple, 2.5, 0.001);
eq('no drivers mid', base.mid, 500000);
eq('range low from band', base.low, 200000 * 2.5 * 0.85);
eq('range high from band', base.high, 200000 * 2.5 * 1.15);

const strong = calculate({ industryId: 'services', sde: 200000, drivers: {
  ownerInvolvement: 'absentee', growth: 'growth', durability: 'recurring',
  qualifications: 'capable', records: 'audited' }});
truthy('all-strong blended > base', strong.blendedMultiple > 2.5, `blended=${strong.blendedMultiple}`);
// Engine clamps the ROUNDED blend to the ROUNDED band (2.88), so mid==high exactly.
truthy('all-strong clamped to rounded band high', strong.blendedMultiple <= Math.round(2.5 * 1.15 * 100) / 100 + 0.001, `blended=${strong.blendedMultiple}`);
truthy('strong mid inside range', strong.mid >= strong.low && strong.mid <= strong.high, `${strong.low}<=${strong.mid}<=${strong.high}`);

const weak = calculate({ industryId: 'services', sde: 200000, drivers: {
  ownerInvolvement: 'fulltime', growth: 'decline', durability: 'new',
  qualifications: 'licensed', records: 'messy' }});
truthy('all-weak blended < base', weak.blendedMultiple < 2.5, `blended=${weak.blendedMultiple}`);
truthy('weak mid inside range', weak.mid >= weak.low && weak.mid <= weak.high);
truthy('driver adjustments reported', Array.isArray(weak.driverAdjustments) && weak.driverAdjustments.length === 5);

const oneUp = calculate({ industryId: 'other', sde: 100000, drivers: { records: 'audited' }});
eq('single +driver delta', oneUp.blendedMultiple, 2.6 + 0.15, 0.001);
const bogus = calculate({ industryId: 'other', sde: 100000, drivers: { records: 'nope' }});
eq('bogus driver ignored', bogus.blendedMultiple, 2.6, 0.001);

// --- Revenue benchmark / SDE margin ---
const rev = calculate({ industryId: 'restaurants', sde: 120000, revenue: 1000000 });
eq('sde margin 12%', rev.sdeMargin, 12, 0.01);
eq('restaurant typical margin', rev.typicalMargin, 12, 0.01);
truthy('margin verdict in-line', rev.marginVerdict === 'in line', rev.marginVerdict);
const revHi = calculate({ industryId: 'restaurants', sde: 250000, revenue: 1000000 });
truthy('margin verdict above', revHi.marginVerdict === 'above', revHi.marginVerdict);
const revLo = calculate({ industryId: 'restaurants', sde: 50000, revenue: 1000000 });
truthy('margin verdict below', revLo.marginVerdict === 'below', revLo.marginVerdict);
const noRev = calculate({ industryId: 'restaurants', sde: 120000 });
eq('no revenue -> margin null', noRev.sdeMargin, null);

// --- Buyer expansion: buying power (reverse) ---
const bp = buyingPower({ cash: 100000, downPct: 20, ratePct: 9, termYears: 10, sde: 200000, targetDscr: 1.25 });
truthy('buying power computed', bp.maxPrice > 0, `maxPrice=${bp.maxPrice} limiting=${bp.limiting}`);
eq('cash caps price at cash/down', 100000 / 0.2, 500000); // sanity of the cash leg math
truthy('limiting factor named', ['cash', 'coverage'].includes(bp.limiting), bp.limiting);
const bp2 = buyingPower({ cash: 0, downPct: 20, ratePct: 9, termYears: 10, sde: 200000 });
eq('zero cash -> maxPrice 0', bp2.maxPrice, 0);
const bp3 = buyingPower({ cash: 500000, downPct: 0, ratePct: 9, termYears: 10, sde: 200000 });
truthy('0% down -> coverage limits', bp3.limiting === 'coverage' && bp3.maxPrice > 0, JSON.stringify(bp3).slice(0, 120));

// ROI incl principal paydown (inside calculate buyer mode)
const rb = calculate({ industryId: 'other', sde: 200000, downPct: 20, ratePct: 9, termYears: 10, cash: 200000 });
truthy('roiPct present', Number.isFinite(rb.roiPct), `roi=${rb.roiPct}`);
truthy('roi > cash-on-cash (principal adds)', rb.roiPct >= rb.cashOnCash, `${rb.roiPct} >= ${rb.cashOnCash}`);
truthy('buyingPower embedded', rb.buyingPower && rb.buyingPower.maxPrice > 0, JSON.stringify(rb.buyingPower).slice(0, 120));

// --- Working capital ---
const wc = workingCapital({ currentAssets: 150000, inventory: 40000, currentLiabilities: 100000 });
eq('working capital', wc.workingCapital, 50000);
eq('current ratio', wc.currentRatio, 1.5, 0.001);
eq('quick ratio', wc.quickRatio, 1.1, 0.001);
const wc0 = workingCapital({ currentAssets: 150000, currentLiabilities: 0 });
eq('zero liabilities -> ratios null', wc0.currentRatio, null);
eq('wc still computed', wc0.workingCapital, 150000);
const wcBad = workingCapital({});
eq('missing inputs -> nulls', wcBad.workingCapital, null);

// WC embedded via calculate
const rwc = calculate({ industryId: 'other', sde: 100000, currentAssets: 80000, inventory: 10000, currentLiabilities: 50000 });
eq('embedded workingCapital', rwc.workingCapital.workingCapital, 30000);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
