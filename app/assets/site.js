/* Elite Business Brokers — shared UI behavior.
   Calculator binding talks to calc/calculator.js (pure engine). */
(function () {
  'use strict';

  var fmt = function (n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return '$' + Math.round(n).toLocaleString('en-US');
  };

  function val(root, sel) {
    var el = root.querySelector(sel);
    return el ? el.value : '';
  }

  /* ---------- calculator ---------- */
  function bindCalculator(root) {
    if (!root) return;
    var engine = window.EBBCalculator;
    if (!engine) return;

    var mode = 'seller';
    var modeBtns = root.querySelectorAll('[data-calc-mode]');
    var out = {
      result: root.querySelector('[data-calc-result]'),
      error: root.querySelector('[data-calc-error]'),
      big: root.querySelector('[data-calc-big]'),
      sub: root.querySelector('[data-calc-sub]'),
      rows: root.querySelector('[data-calc-rows]'),
      fill: root.querySelector('[data-rb-fill]'),
      marker: root.querySelector('[data-rb-marker]'),
      lowLabel: root.querySelector('[data-rb-low]'),
      highLabel: root.querySelector('[data-rb-high]'),
      formula: root.querySelector('[data-calc-formula]'),
    };

    function setMode(m) {
      mode = m;
      modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-calc-mode') === m ? 'true' : 'false'); });
      root.querySelectorAll('[data-buyer-field]').forEach(function (f) {
        f.style.display = m === 'buyer' ? '' : 'none';
      });
      run();
    }
    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-calc-mode')); });
    });

    function run() {
      var inputs = {
        industryId: val(root, '[data-in="industry"]'),
        sde: val(root, '[data-in="sde"]'),
        commissionPct: val(root, '[data-in="commission"]'),
        closingPct: val(root, '[data-in="closing"]'),
        revenue: val(root, '[data-in="revenue"]'),
        cash: val(root, '[data-in="cash"]'),
        currentAssets: val(root, '[data-in="ca"]'),
        inventory: val(root, '[data-in="inv"]'),
        currentLiabilities: val(root, '[data-in="cl"]'),
        downPct: val(root, '[data-in="down"]'),
        ratePct: val(root, '[data-in="rate"]'),
        termYears: val(root, '[data-in="term"]'),
      };
      var drivers = {};
      root.querySelectorAll('[data-driver]').forEach(function (sel) {
        if (sel.value) drivers[sel.getAttribute('data-driver')] = sel.value;
      });
      inputs.drivers = drivers;
      var r = engine.calculate(inputs);

      if (!r.ok) {
        out.error.textContent = r.errors.join(' ');
        out.error.style.display = 'block';
        out.result.style.display = 'none';
        if (out.formula) out.formula.style.display = 'none';
        return;
      }
      out.error.style.display = 'none';
      out.result.style.display = '';
      if (out.formula) out.formula.style.display = '';

      out.big.textContent = fmt(r.low) + ' – ' + fmt(r.high);
      out.sub.textContent = mode === 'buyer'
        ? 'Estimated asking-price range at a ' + r.blendedMultiple + '× SDE multiple (industry base ' + r.multiple + '×).'
        : 'Estimated asking-price range at a ' + r.blendedMultiple + '× SDE multiple (industry base ' + r.multiple + '×). Most deals land near the middle.';

      // range bar: domain from 0.5*low .. 1.5*high so the fill always fits
      var lo = r.low * 0.5, hi = r.high * 1.5, span = hi - lo;
      var pct = function (x) { return Math.max(0, Math.min(100, ((x - lo) / span) * 100)); };
      out.fill.style.left = pct(r.low) + '%';
      out.fill.style.width = (pct(r.high) - pct(r.low)) + '%';
      out.marker.style.left = 'calc(' + pct(r.mid) + '% - 1px)';
      out.lowLabel.textContent = fmt(r.low);
      out.highLabel.textContent = fmt(r.high);

      var rows = [];
      if (mode === 'seller') {
        rows = [
          ['Likely range (middle)', fmt(r.mid)],
          ['You keep after commission & closing', fmt(r.netMid)],
          ['You keep — low end', fmt(r.netLow)],
          ['You keep — high end', fmt(r.netHigh)],
        ];
        if (r.sdeMargin !== null && r.sdeMargin !== undefined) {
          rows.push(['SDE margin', r.sdeMargin + '% (typical ' + r.typicalMargin + '% — ' + r.marginVerdict + ')']);
        }
      } else {
        rows = [
          ['Likely price (middle)', fmt(r.mid)],
          ['Down payment', fmt(r.downPayment)],
          ['Loan amount', fmt(r.loanAmount)],
          ['Monthly payment (P&I)', r.monthly === null ? '—' : fmt(r.monthly) + '/mo'],
          ['Debt coverage (DSCR)', r.dscr === null ? 'No loan — cash purchase' : r.dscr.toFixed(2) + '×'],
          ['Cash-on-cash return', r.cashOnCash === null ? '—' : r.cashOnCash + '%'],
          ['Return on investment (incl. principal)', r.roiPct === null ? '—' : r.roiPct + '%'],
        ];
        if (r.buyingPower && r.buyingPower.maxPrice > 0) {
          rows.push(['Max price you can service (' + r.buyingPower.limiting + '-limited)', fmt(r.buyingPower.maxPrice)]);
        }
        if (r.workingCapital && r.workingCapital.workingCapital !== null) {
          rows.push(['Working capital', fmt(r.workingCapital.workingCapital)]);
          rows.push(['Current ratio', r.workingCapital.currentRatio === null ? '—' : r.workingCapital.currentRatio + '×']);
          rows.push(['Quick ratio', r.workingCapital.quickRatio === null ? '—' : r.workingCapital.quickRatio + '×']);
        }
      }
      out.rows.innerHTML = rows.map(function (row) {
        return '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>';
      }).join('');

      if (out.formula) {
        out.formula.innerHTML = mode === 'buyer'
          ? 'How we got this: <code>price = SDE × ' + r.blendedMultiple + '</code>, then a down-payment loan amortized over the term at your rate. DSCR = SDE ÷ annual debt payments (lenders generally want 1.25×+); ROI adds first-year principal paydown to cash flow.'
          : 'How we got this: <code>price = SDE × ' + r.blendedMultiple + '</code> (mid-point; industry base ' + r.multiple + '×, adjusted by your value drivers, clamped to the market band), shown as a range. “You keep” subtracts broker commission and closing costs. Estimate, not an appraisal.';
      }

      // carry the estimate into the lead form, if present on the page
      var carry = root.querySelector('[data-estimate-carry]');
      if (carry) carry.value = 'Estimate: ' + fmt(r.low) + ' – ' + fmt(r.high) + ' (mid ' + fmt(r.mid) + ', blended ' + r.blendedMultiple + '× SDE) via ' + mode + ' calculator';
    }

    root.querySelectorAll('[data-in]').forEach(function (el) {
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    });
    run();
  }

  /* ---------- faq accordion ---------- */
  function initFaq() {
    document.querySelectorAll('.faq-item .faq-q').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('.faq-item');
        var open = item.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
  }

  /* ---------- lead forms ---------- */
  function initLeadForms() {
    document.querySelectorAll('form.lead-form').forEach(function (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var valid = true;
        form.querySelectorAll('[required]').forEach(function (f) {
          var wrap = f.closest('.field');
          var errEl = wrap ? wrap.querySelector('.field-error') : null;
          var bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
          if (errEl) {
            errEl.textContent = bad ? 'Please add a valid ' + (f.getAttribute('data-label') || 'value') + '.' : '';
            errEl.classList.toggle('show', bad);
          }
          if (bad) valid = false;
        });
        if (!valid) return;

        var data = {};
        form.querySelectorAll('[name]').forEach(function (f) { data[f.name] = f.value.trim(); });
        var endpoint = window.EBB_LEAD_ENDPOINT || '';
        var leadEmail = window.EBB_LEAD_EMAIL || 'TODO-EBB-EMAIL';
        var ok = document.createElement('div');
        ok.className = 'form-ok';
        if (endpoint) {
          ok.textContent = 'Sending your request…';
          form.appendChild(ok);
          fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ source: 'bigbusinessbrokers.com', page: location.pathname }, data)) })
            .then(function (r) { ok.textContent = r.ok ? 'Received — a broker will reply within one business day. Prefer to talk? Call TODO-EBB-PHONE.' : 'Something hiccuped sending that. Please email ' + leadEmail + ' instead.'; })
            .catch(function () { ok.textContent = 'Could not reach the form service. Please email ' + leadEmail + ' instead.'; });
        } else {
          var subject = encodeURIComponent(data.topic || 'Valuation request') + ' — Elite Business Brokers';
          var body = encodeURIComponent(Object.keys(data).map(function (k) { return k + ': ' + data[k]; }).join('\n'));
          window.location.href = 'mailto:' + leadEmail + '?subject=' + subject + '&body=' + body;
          ok.textContent = 'Almost done — your email app should open with everything filled in. Prefer to talk? Call TODO-EBB-PHONE.';
          form.appendChild(ok);
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-calculator]').forEach(bindCalculator);
    initFaq();
    initLeadForms();
  });
})();
