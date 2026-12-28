let TWELVE = {
  initialized: false,
  data: null,
  state: null,
  days: [],
  selectedDate: null,
  startISO: null,
  weeks: 12,
};

async function initTwelveFromJson() {
  // Only run when twelve section exists on page
  const grid = document.getElementById('tw-grid');
  if (!grid) return;

  // Load JSON
  let data;
  try {
    const r = await fetch('twelve.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status} loading twelve.json`);
    data = await r.json();
  } catch (err) {
    console.error(err);
    grid.innerHTML = `<p style="opacity:.8;">Failed to load twelve.json: ${err.message}</p>`;
    return;
  }

  // Store and render
  TWELVE.data = data;
  TWELVE.startISO = data.start || TWELVE.startISO || twDefaultStartMondayISO();
  TWELVE.weeks = Number.isFinite(data.weeks) ? data.weeks : 12;

  // Build state from JSON logs
  TWELVE.state = twBuildStateFromJson(data);

  // Restore UI selections (optional)
  TWELVE.selectedDate = TWELVE.state.selectedDate || null;

  // Build date grid
  TWELVE.days = twBuildDays(TWELVE.startISO, TWELVE.weeks);

  // Render everything
  twRenderAll();
}

function twBuildStateFromJson(data) {
  const st = { activitiesByDate: {} };

  const logs = Array.isArray(data.logs) ? data.logs : [];
  for (const day of logs) {
    const iso = (day.date || '').trim();
    if (!iso) continue;

    const items = Array.isArray(day.items) ? day.items : [];
    st.activitiesByDate[iso] = items.map((it) => ({
      name: (it.thing ?? it.name ?? 'Untitled').toString(),
      // Older logs used three weighted fields. New entries only need points.
      points: clamp(0, 100, Number(it.points ?? (
        .6 * (Number(it.g1) || 0) + .2 * (Number(it.g2) || 0) + .2 * (Number(it.g3) || 0)
      )) || 0),
    }));
  }
  return st;
}

/* ---------- Build day list for 12 weeks ---------- */
// We use GitHub-like layout: columns=weeks, rows=7 days starting Monday.
function twBuildDays(startISO, weeks) {
  const start = parseISODate(startISO);
  const out = [];
  for (let w = 0; w < weeks; w++) {
    for (let r = 0; r < 7; r++) {
      const d = new Date(start);
      d.setDate(start.getDate() + w * 7 + r);
      out.push({ iso: toISO(d), week: w, row: r });
    }
  }
  return out;
}

function twComputeDay(st, iso) {
  const acts = st.activitiesByDate?.[iso] || [];

  const points = acts.reduce((sum, a) => sum + a.points, 0);
  return { total: clamp01(points / 100), acts, points };
}

function twWeekProgress(week) {
  const days = TWELVE.days.slice(week * 7, week * 7 + 7);
  const points = days.reduce((sum, day) => sum + twComputeDay(TWELVE.state, day.iso).points, 0);
  return clamp01(points / 100);
}

function twIntensity(v01) {
  if (v01 <= 0) return 0;
  if (v01 < 0.06) return 1;
  if (v01 < 0.11) return 2;
  if (v01 < 0.16) return 3;
  return 4;
}

/* ---------- Render all ---------- */
function twRenderAll() {
  twRenderWeekLabels();
  twRenderGrid();
  twRenderWeeklyBars();
  twRenderAllPastAvgDonut(); // last 4 weeks
  twRenderSelectedDay();
}

/* ---------- Render week labels (optional) ---------- */
function twRenderWeekLabels() {
  const el = document.getElementById('tw-week-labels');
  if (!el) return;

  el.innerHTML = '';
  for (let w = 0; w < TWELVE.weeks; w++) {
    const span = document.createElement('span');
    // label every 2 weeks to reduce clutter
    span.textContent = `W${w + 1}`;
    el.appendChild(span);
  }
}

/* ---------- Render grid ---------- */
function twRenderGrid() {
  const grid = document.getElementById('tw-grid');
  if (!grid) return;

  grid.innerHTML = '';

  // Expect your CSS to set #tw-grid as:
  // display:grid; grid-auto-flow:column; grid-template-rows: repeat(7, ...);
  // If not, it will still render but may look odd.
  for (let w = 0; w < TWELVE.weeks; w++) {
    for (let r = 0; r < 7; r++) {
      const iso = TWELVE.days[w * 7 + r].iso;
      const d = twComputeDay(TWELVE.state, iso);

      const lv = twIntensity(d.total);
      const cell = document.createElement('button');
      cell.className = `tw-cell lv${lv}`;
      cell.dataset.iso = iso;

      // selection outline
      if (TWELVE.selectedDate === iso) cell.classList.add('selected');

      cell.title = iso + ' · ' + pct(d.total);
      cell.setAttribute('aria-label', cell.title);
      cell.onclick = () => {
        TWELVE.selectedDate = iso;
        twRenderAll();
        grid.querySelector(`[data-iso="${iso}"]`)?.focus();
      };

      grid.appendChild(cell);
    }
  }
}

function twRenderWeeklyBars() {
  const wrap = document.getElementById('tw-weekly-bars');
  if (!wrap) return;

  wrap.innerHTML = '';

  for (let w = 0; w < TWELVE.weeks; w++) {
    const pctInt = Math.round(twWeekProgress(w) * 100);
    const row = document.createElement('div');
    row.className = 'tw-weekbar';
    row.innerHTML = `
      <div class="tw-weekbar-top">
        <span>Week ${w + 1}</span>
        <span>${pctInt}%</span>
      </div>
      <div class="tw-weekbar-track">
        <div class="tw-weekbar-fill" style="width:${pctInt}%"></div>
      </div>
    `;
    wrap.appendChild(row);
  }
}

function twRenderAllPastAvgDonut() {
  const donut = document.getElementById('tw-avg-donut');
  const text = document.getElementById('tw-avg-text');
  if (!donut || !text) return;

  let sum = 0;
  let cnt = 0;

  for (let w = 0; w < TWELVE.weeks; w++) {
    const v = twWeekProgress(w);
    if (!v) continue;
    sum += v;
    cnt += 1;
  }

  const avg = cnt ? sum / cnt : 0;
  const pctInt = Math.round(avg * 100);

  const rest = document.body.classList.contains('light')
    ? 'rgba(0,0,0,0.10)'
    : 'rgba(255,255,255,0.10)';

  donut.style.background = `conic-gradient(var(--accent) ${pctInt * 3.6}deg, ${rest} 0deg)`;
  text.textContent = `${pctInt}%`;
  document.querySelectorAll('#sprout [data-at]').forEach(part => {
    part.classList.toggle('grown', pctInt >= Number(part.dataset.at));
  });
}

function twRenderSelectedDay() {
  const infoEl = document.getElementById('tw-day-info');
  const listEl = document.getElementById('tw-act-list');
  if (!infoEl || !listEl) return;

  const iso = TWELVE.selectedDate;
  if (!iso) {
    infoEl.textContent = 'Click a cell';
    listEl.innerHTML = '';
    return;
  }

  const d = twComputeDay(TWELVE.state, iso);

  infoEl.textContent = iso + ' · ' + pct(d.total);

  // List items
  const acts = d.acts || [];
  if (!acts.length) {
    listEl.innerHTML = `<div style="opacity:.75;">No items logged.</div>`;
    return;
  }

  listEl.innerHTML = '';
  for (const a of acts) {
    const sum = Math.round(a.points);
    const div = document.createElement('div');
    div.className = 'tw-act-item';
    div.innerHTML = `
      <div class="tw-act-top">
        <div class="tw-act-name">${escapeHtml(a.name || 'Untitled')}</div>
        <div class="tw-act-meta">+${sum}%</div>
      </div>
    `;
    listEl.appendChild(div);
  }
}

/* ---------- Utilities ---------- */
function pct(v01) { return `${Math.round(v01 * 100)}%`; }
function clamp(min, max, x) { return Math.max(min, Math.min(max, x)); }
function clamp01(x) { return clamp(0, 1, x); }

function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Default plan start: this week's Monday
function twDefaultStartMondayISO() {
  const now = new Date();
  const day = now.getDay(); // 0 Sun .. 6 Sat
  const delta = (day === 0) ? -6 : (1 - day); // shift to Monday
  const mon = new Date(now);
  mon.setDate(now.getDate() + delta);
  return toISO(mon);
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
