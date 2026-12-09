(function () {
  'use strict';

  let currentStep = 1;

  // ── Step navigation ────────────────────────────────────────────────────────
  window.goToStep = function (n) {
    if (n > currentStep && !validateStep(currentStep)) return;

    document.querySelectorAll('.form-step').forEach(s => s.classList.remove('active'));
    document.getElementById('step' + n).classList.add('active');

    document.querySelectorAll('.progress-step').forEach(s => {
      const num = parseInt(s.dataset.step);
      s.classList.remove('active', 'done');
      if (num === n) s.classList.add('active');
      if (num < n) s.classList.add('done');
    });

    document.querySelectorAll('.progress-line').forEach((l, i) => {
      l.classList.toggle('done', i + 1 < n);
    });

    currentStep = n;
    if (n === 2) updateLiveEstimate();
    window.scrollTo({ top: document.getElementById('calculator').offsetTop - 80, behavior: 'smooth' });
  };

  // ── Validation ─────────────────────────────────────────────────────────────
  function validateStep(n) {
    if (n === 1) {
      const fields = ['partL', 'partW', 'partH'];
      let ok = true;
      fields.forEach(id => {
        const el = document.getElementById(id);
        const val = parseFloat(el.value);
        el.classList.toggle('error', !val || val < 4);
        if (!val || val < 4) ok = false;
      });
      if (!ok) showFieldError('Please enter all three part dimensions (minimum 4 mm).');
      return ok;
    }
    if (n === 3) {
      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      let ok = true;
      document.getElementById('name').classList.toggle('error', !name);
      document.getElementById('email').classList.toggle('error', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ok = false;
      return ok;
    }
    return true;
  }

  function showFieldError(msg) {
    // Simple: browsers show native validation; just alert for step-level errors
    console.warn(msg);
  }

  // ── Live estimate on step 2 ────────────────────────────────────────────────
  function getFormParams() {
    return {
      partL: parseFloat(document.getElementById('partL').value) || 0,
      partW: parseFloat(document.getElementById('partW').value) || 0,
      partH: parseFloat(document.getElementById('partH').value) || 0,
      cavities: parseInt(document.getElementById('cavities').value) || 1,
      sliders: document.getElementById('sliders').value,
      steelGrade: document.getElementById('steelGrade').value,
      complexity: document.querySelector('input[name="complexity"]:checked')?.value || 'medium',
      surfaceFinish: document.getElementById('surfaceFinish').value,
      country: document.querySelector('input[name="country"]:checked')?.value || 'china'
    };
  }

  function updateLiveEstimate() {
    const params = getFormParams();
    if (!params.partL || !params.partW || !params.partH) return;

    fetch('/api/quotes/estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    })
      .then(r => r.json())
      .then(data => {
        if (data.priceMin) {
          document.getElementById('previewMin').textContent = formatUSD(data.priceMin);
          document.getElementById('previewMax').textContent = formatUSD(data.priceMax);
          document.getElementById('estimatePreview').style.display = 'block';
        }
      })
      .catch(() => {});
  }

  // ── Attach live update listeners ───────────────────────────────────────────
  ['cavities', 'sliders', 'steelGrade', 'surfaceFinish'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => {
      if (currentStep === 2) updateLiveEstimate();
    });
  });
  document.querySelectorAll('input[name="country"], input[name="complexity"]').forEach(el => {
    el.addEventListener('change', () => {
      if (currentStep === 2) updateLiveEstimate();
    });
  });

  // ── Complexity card click highlight ───────────────────────────────────────
  document.querySelectorAll('.complexity-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.complexity-card').forEach(c => c.classList.remove('checked'));
      card.classList.add('checked');
    });
  });

  // ── Form submission ────────────────────────────────────────────────────────
  document.getElementById('calcForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateStep(3)) return;

    const btn = document.getElementById('submitBtn');
    btn.querySelector('.btn-text').style.display = 'none';
    btn.querySelector('.btn-loading').style.display = '';
    btn.disabled = true;

    const params = getFormParams();
    const payload = {
      ...params,
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      company: document.getElementById('company').value.trim(),
      partMaterial: document.getElementById('partMaterial').value,
      annualQuantity: document.getElementById('annualQuantity').value,
      notes: document.getElementById('notes').value.trim()
    };

    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Server error');
      showResult(data, params);
    } catch (err) {
      alert('Something went wrong: ' + err.message + '\nPlease try again or contact us directly.');
    } finally {
      btn.querySelector('.btn-text').style.display = '';
      btn.querySelector('.btn-loading').style.display = 'none';
      btn.disabled = false;
    }
  });

  // ── Show result ────────────────────────────────────────────────────────────
  function showResult(data, params) {
    document.getElementById('calcForm').style.display = 'none';
    document.querySelector('.progress-bar').style.display = 'none';
    const panel = document.getElementById('resultPanel');
    panel.style.display = 'block';

    document.getElementById('resultMin').textContent = formatUSD(data.priceMin);
    document.getElementById('resultMax').textContent = formatUSD(data.priceMax);

    const breakdownEl = document.getElementById('resultBreakdown');
    breakdownEl.innerHTML = `
      <div class="bd-row"><span>Part size</span><span>${params.partL} × ${params.partW} × ${params.partH} mm</span></div>
      <div class="bd-row"><span>Cavities</span><span>${params.cavities}</span></div>
      <div class="bd-row"><span>Complexity</span><span>${params.complexity.replace('_', ' ')}</span></div>
      <div class="bd-row"><span>Steel grade</span><span>${params.steelGrade}</span></div>
      <div class="bd-row"><span>Country</span><span>${params.country}</span></div>
    `;

    window.scrollTo({ top: document.getElementById('calculator').offsetTop - 80, behavior: 'smooth' });
  }

  window.resetCalc = function () {
    document.getElementById('calcForm').style.display = '';
    document.querySelector('.progress-bar').style.display = 'flex';
    document.getElementById('resultPanel').style.display = 'none';
    document.getElementById('calcForm').reset();
    goToStep(1);
    // reset complexity selection
    document.querySelectorAll('.complexity-card').forEach(c => c.classList.remove('checked'));
    document.querySelector('.complexity-card:nth-child(3)')?.classList.add('checked');
  };

  // ── Helpers ────────────────────────────────────────────────────────────────
  function formatUSD(n) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  }
})();
