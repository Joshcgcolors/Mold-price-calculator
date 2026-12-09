(function () {
  'use strict';

  const API = '/api/admin';
  let token = localStorage.getItem('mq_admin_token');
  let currentPage = 1;
  let currentSearch = '';
  let currentStatus = '';
  let debounceTimer;

  const statusColors = {
    new: 'status-new', contacted: 'status-contacted', quoted: 'status-quoted',
    negotiating: 'status-negotiating', won: 'status-won', lost: 'status-lost'
  };
  const statusLabels = {
    new: '● New', contacted: '📞 Contacted', quoted: '📄 Quoted',
    negotiating: '🤝 Negotiating', won: '✓ Won', lost: '✗ Lost'
  };
  const pipelineColors = {
    new: '#1a56db', contacted: '#d97706', quoted: '#7c3aed',
    negotiating: '#ea580c', won: '#059669', lost: '#9ca3af'
  };

  // ── Auth ───────────────────────────────────────────────────────────────────
  if (token) showApp();

  document.getElementById('loginBtn').addEventListener('click', login);
  document.getElementById('loginPassword').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
  document.getElementById('logoutBtn').addEventListener('click', logout);

  async function login() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    errorEl.style.display = 'none';

    const btn = document.getElementById('loginBtn');
    btn.textContent = 'Signing in…'; btn.disabled = true;

    try {
      const res = await apiFetch('/login', { method: 'POST', body: { username, password } }, true);
      token = res.token;
      localStorage.setItem('mq_admin_token', token);
      showApp();
    } catch (e) {
      errorEl.textContent = e.message; errorEl.style.display = 'block';
    } finally {
      btn.textContent = 'Sign In'; btn.disabled = false;
    }
  }

  function logout() {
    token = null; localStorage.removeItem('mq_admin_token');
    document.getElementById('app').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
  }

  function showApp() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('app').style.display = 'flex';
    loadDashboard();
  }

  // ── Navigation ─────────────────────────────────────────────────────────────
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      showView(el.dataset.view);
    });
  });

  window.showView = function (view) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('view' + capitalize(view)).classList.add('active');
    document.querySelector(`.nav-item[data-view="${view}"]`)?.classList.add('active');

    if (view === 'dashboard') loadDashboard();
    if (view === 'quotes') { currentPage = 1; loadQuotes(); }
    if (view === 'pipeline') loadPipeline();
  };

  // ── Dashboard ──────────────────────────────────────────────────────────────
  async function loadDashboard() {
    const stats = await apiFetch('/stats');
    const { counts, totalValue, recentWeek } = stats;

    document.getElementById('weekBadge').textContent = `${recentWeek} new this week`;

    const statDefs = [
      { label: 'New', value: counts.new, cls: 'status-new' },
      { label: 'Contacted', value: counts.contacted, cls: 'status-contacted' },
      { label: 'Quoted', value: counts.quoted, cls: 'status-quoted' },
      { label: 'Negotiating', value: counts.negotiating, cls: 'status-negotiating' },
      { label: 'Won', value: counts.won, cls: 'status-won' },
      { label: 'Lost', value: counts.lost, cls: 'status-lost' }
    ];
    document.getElementById('statsGrid').innerHTML = statDefs.map(s => `
      <div class="stat-card">
        <div class="label">${s.label}</div>
        <div class="value ${s.cls ? '' : ''}">${s.value}</div>
      </div>
    `).join('');

    const recent = await apiFetch('/quotes?limit=10');
    document.getElementById('recentTable').innerHTML = renderTable(recent.rows);
  }

  // ── Quotes table ───────────────────────────────────────────────────────────
  async function loadQuotes() {
    const params = new URLSearchParams({ page: currentPage, limit: 25 });
    if (currentSearch) params.set('search', currentSearch);
    if (currentStatus) params.set('status', currentStatus);
    const data = await apiFetch('/quotes?' + params);
    document.getElementById('quotesTable').innerHTML = renderTable(data.rows);
    renderPagination(data.total, 25, currentPage);
  }

  function renderTable(rows) {
    if (!rows.length) return `<div class="table-wrap"><div class="empty-state">No quotes found</div></div>`;
    return `<div class="table-wrap"><table>
      <thead><tr>
        <th>Date</th><th>Name</th><th>Company</th><th>Dimensions</th><th>Cavities</th>
        <th>Estimate</th><th>Status</th><th></th>
      </tr></thead>
      <tbody>${rows.map(r => `
        <tr class="row-link" onclick="openQuote('${r.id}')">
          <td>${formatDate(r.created_at)}</td>
          <td><strong>${esc(r.name)}</strong><br><small>${esc(r.email)}</small></td>
          <td>${esc(r.company || '—')}</td>
          <td>${r.part_l}×${r.part_w}×${r.part_h} mm</td>
          <td>${r.cavities}</td>
          <td>${formatUSD(r.price_min)} – ${formatUSD(r.price_max)}</td>
          <td><span class="status-pill ${statusColors[r.status] || 'status-new'}">${statusLabels[r.status] || r.status}</span></td>
          <td><button class="btn btn-outline btn-sm" onclick="event.stopPropagation();openQuote('${r.id}')">View</button></td>
        </tr>`).join('')}
      </tbody></table></div>`;
  }

  function renderPagination(total, limit, page) {
    const pages = Math.ceil(total / limit);
    if (pages <= 1) { document.getElementById('pagination').innerHTML = ''; return; }
    let html = `<button class="page-btn" onclick="goPage(${page-1})" ${page<=1?'disabled':''}>← Prev</button>`;
    for (let i = 1; i <= pages; i++) {
      html += `<button class="page-btn ${i===page?'active':''}" onclick="goPage(${i})">${i}</button>`;
    }
    html += `<button class="page-btn" onclick="goPage(${page+1})" ${page>=pages?'disabled':''}>Next →</button>`;
    document.getElementById('pagination').innerHTML = html;
  }
  window.goPage = function (n) { currentPage = n; loadQuotes(); };

  document.getElementById('searchInput').addEventListener('input', e => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { currentSearch = e.target.value; currentPage = 1; loadQuotes(); }, 350);
  });
  document.getElementById('statusFilter').addEventListener('change', e => {
    currentStatus = e.target.value; currentPage = 1; loadQuotes();
  });
  document.getElementById('exportBtn').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = API + '/export?_t=' + token;
    a.download = 'mold-quotes.csv';
    a.click();
  });

  // ── Pipeline ───────────────────────────────────────────────────────────────
  async function loadPipeline() {
    const statuses = ['new', 'contacted', 'quoted', 'negotiating', 'won', 'lost'];
    const data = await apiFetch('/quotes?limit=200');
    const groups = {};
    statuses.forEach(s => groups[s] = []);
    data.rows.forEach(r => { if (groups[r.status]) groups[r.status].push(r); });

    document.getElementById('pipelineBoard').innerHTML = statuses.map(s => `
      <div class="pipeline-col">
        <div class="pipeline-col-header" style="background:${pipelineColors[s]}22;color:${pipelineColors[s]}">
          <span>${statusLabels[s]}</span>
          <span>${groups[s].length}</span>
        </div>
        <div class="pipeline-cards">
          ${groups[s].length ? groups[s].map(r => `
            <div class="pipeline-card" onclick="openQuote('${r.id}')">
              <div class="pc-name">${esc(r.name)}</div>
              <div class="pc-company">${esc(r.company || r.email)}</div>
              <div class="pc-price">${formatUSD(r.price_min)} – ${formatUSD(r.price_max)}</div>
              <div class="pc-date">${formatDate(r.created_at)}</div>
            </div>`).join('') : '<div class="pipeline-empty">Empty</div>'}
        </div>
      </div>`).join('');
  }

  // ── Quote Modal ────────────────────────────────────────────────────────────
  window.openQuote = async function (id) {
    const q = await apiFetch(`/quotes/${id}`);
    document.getElementById('modalTitle').textContent = `Quote — ${q.name}`;

    document.getElementById('modalBody').innerHTML = `
      <div class="modal-section">
        <h3>Contact</h3>
        <div class="detail-grid">
          <div class="detail-item"><div class="di-label">Name</div><div class="di-value">${esc(q.name)}</div></div>
          <div class="detail-item"><div class="di-label">Email</div><div class="di-value"><a href="mailto:${esc(q.email)}">${esc(q.email)}</a></div></div>
          <div class="detail-item"><div class="di-label">Phone</div><div class="di-value">${esc(q.phone || '—')}</div></div>
          <div class="detail-item"><div class="di-label">Company</div><div class="di-value">${esc(q.company || '—')}</div></div>
        </div>
      </div>

      <div class="modal-section">
        <h3>Part Specifications</h3>
        <div class="detail-grid">
          <div class="detail-item"><div class="di-label">Dimensions (L×W×H)</div><div class="di-value">${q.part_l} × ${q.part_w} × ${q.part_h} mm</div></div>
          <div class="detail-item"><div class="di-label">Material</div><div class="di-value">${esc(q.part_material || '—')}</div></div>
          <div class="detail-item"><div class="di-label">Cavities</div><div class="di-value">${q.cavities}</div></div>
          <div class="detail-item"><div class="di-label">Sliders</div><div class="di-value">${esc(q.sliders)}</div></div>
          <div class="detail-item"><div class="di-label">Steel Grade</div><div class="di-value">${esc(q.steel_grade)}</div></div>
          <div class="detail-item"><div class="di-label">Complexity</div><div class="di-value">${esc(q.complexity)}</div></div>
          <div class="detail-item"><div class="di-label">Surface Finish</div><div class="di-value">${esc(q.surface_finish)}</div></div>
          <div class="detail-item"><div class="di-label">Country</div><div class="di-value">${esc(q.country)}</div></div>
          <div class="detail-item"><div class="di-label">Annual Volume</div><div class="di-value">${esc(q.annual_quantity || '—')}</div></div>
          <div class="detail-item price-highlight"><div class="di-label">Estimate</div><div class="di-value">${formatUSD(q.price_min)} – ${formatUSD(q.price_max)}</div></div>
        </div>
        ${q.notes ? `<div style="margin-top:12px;background:#f9fafb;border-radius:8px;padding:12px;font-size:.88rem;"><strong>Notes:</strong> ${esc(q.notes)}</div>` : ''}
      </div>

      <div class="modal-section">
        <h3>Admin Controls</h3>
        <div class="admin-controls">
          <div class="form-group">
            <label>Status</label>
            <select id="modalStatus">
              ${['new','contacted','quoted','negotiating','won','lost'].map(s =>
                `<option value="${s}" ${q.status===s?'selected':''}>${statusLabels[s]}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Assigned To</label>
            <input type="text" id="modalAssigned" value="${esc(q.assigned_to || '')}">
          </div>
          <div class="form-group">
            <label>Follow-up Date</label>
            <input type="date" id="modalFollowUp" value="${q.follow_up_date || ''}">
          </div>
        </div>
        <div class="form-group" style="margin-top:10px">
          <label>Admin Notes</label>
          <textarea id="modalNotes" rows="3">${esc(q.admin_notes || '')}</textarea>
        </div>
        <button class="btn btn-primary btn-sm" onclick="saveQuote('${q.id}')">Save Changes</button>
      </div>

      ${q.history?.length ? `
      <div class="modal-section">
        <h3>Status History</h3>
        <div class="history-timeline">
          ${q.history.map(h => `
            <div class="history-item">
              <div class="history-dot"></div>
              <div class="history-content">
                <div class="hc-status">${statusLabels[h.old_status] || h.old_status || 'Created'} → ${statusLabels[h.new_status] || h.new_status}</div>
                <div class="hc-time">${formatDate(h.changed_at)}</div>
                ${h.note ? `<div class="hc-note">${esc(h.note)}</div>` : ''}
              </div>
            </div>`).join('')}
        </div>
      </div>` : ''}
    `;

    document.getElementById('quoteModal').style.display = 'flex';
  };

  window.saveQuote = async function (id) {
    const payload = {
      status: document.getElementById('modalStatus').value,
      adminNotes: document.getElementById('modalNotes').value,
      assignedTo: document.getElementById('modalAssigned').value,
      followUpDate: document.getElementById('modalFollowUp').value
    };
    await apiFetch(`/quotes/${id}`, { method: 'PATCH', body: payload });
    document.getElementById('quoteModal').style.display = 'none';
    // Reload current view
    const activeView = document.querySelector('.view.active')?.id;
    if (activeView === 'viewDashboard') loadDashboard();
    if (activeView === 'viewQuotes') loadQuotes();
    if (activeView === 'viewPipeline') loadPipeline();
  };

  window.closeModal = function (e) {
    if (e.target === document.getElementById('quoteModal')) {
      document.getElementById('quoteModal').style.display = 'none';
    }
  };

  // ── API helper ─────────────────────────────────────────────────────────────
  async function apiFetch(path, opts = {}, noAuth = false) {
    const headers = { 'Content-Type': 'application/json' };
    if (!noAuth && token) headers['Authorization'] = 'Bearer ' + token;

    const res = await fetch(API + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });

    if (res.status === 401) { logout(); throw new Error('Session expired'); }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  // ── Utilities ──────────────────────────────────────────────────────────────
  function formatUSD(n) {
    if (!n) return '—';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  }
  function formatDate(s) {
    if (!s) return '—';
    return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function esc(s) {
    if (!s) return '';
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
})();
