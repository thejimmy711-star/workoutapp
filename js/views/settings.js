import db from '../db.js';
import { exportJSON, exportCSV, importJSON } from '../modules/backup.js';

export async function render(container) {
  const [darkMode, barWeight, coachNotes] = await Promise.all([
    db.getSetting('darkMode', 'system'),
    db.getSetting('barWeight', 15),
    db.getSetting('coachNotes', ''),
  ]);

  container.innerHTML = `
    <div class="view-header"><h1>Settings</h1></div>

    <div class="settings">

      <div class="card">
        <h2>Appearance</h2>
        <div class="setting-row">
          <label class="form-label">Theme</label>
          <select class="form-input" id="darkModeSelect">
            <option value="system" ${darkMode==='system'?'selected':''}>System Default</option>
            <option value="dark"   ${darkMode==='dark'  ?'selected':''}>Dark Mode</option>
            <option value="light"  ${darkMode==='light' ?'selected':''}>Light Mode</option>
          </select>
        </div>
      </div>

      <div class="card">
        <h2>Equipment</h2>
        <div class="setting-row">
          <label class="form-label">Smith Machine Bar Weight (lbs)</label>
          <input class="form-input" type="number" id="barWeightInput" value="${barWeight}" min="0" max="100">
        </div>
      </div>

      <div class="card">
        <h2>Coach Notes</h2>
        <p class="setting-desc">Your personal training philosophy and reminders.</p>
        <textarea class="form-input" id="coachNotes" rows="6"
          placeholder="Recovery beats hero workouts&#10;Skip progression during peak mileage&#10;Strength supports running"
        >${coachNotes}</textarea>
      </div>

      <div class="card">
        <h2>Connected Services</h2>
        <div class="connected-list">
          <div class="connected-item connected-item--soon">Garmin <span class="badge">Coming Soon</span></div>
          <div class="connected-item connected-item--soon">Strava <span class="badge">Coming Soon</span></div>
          <div class="connected-item connected-item--soon">Apple Health <span class="badge">Coming Soon</span></div>
        </div>
      </div>

      <div class="card">
        <h2>Backup & Restore</h2>
        <div class="backup-row">
          <button class="btn btn--secondary" id="exportJsonBtn">Export JSON</button>
          <button class="btn btn--secondary" id="exportCsvBtn">Export CSV</button>
        </div>
        <div class="backup-row" style="margin-top:0.75rem">
          <label class="btn btn--ghost" style="cursor:pointer">
            Import JSON
            <input type="file" id="importFile" accept=".json" style="display:none">
          </label>
        </div>
        <div id="importStatus"></div>
      </div>

      <div class="card">
        <h2>Data</h2>
        <button class="btn btn--danger" id="clearDataBtn">Clear All Data</button>
        <p class="setting-desc">This cannot be undone. Export a backup first.</p>
      </div>

      <button class="btn btn--primary btn--full" id="saveSettingsBtn">Save Settings</button>
    </div>`;

  container.querySelector('#darkModeSelect').addEventListener('change', async (e) => {
    await db.setSetting('darkMode', e.target.value);
    applyDarkMode(e.target.value);
  });

  container.querySelector('#saveSettingsBtn').addEventListener('click', async () => {
    const bw    = parseFloat(container.querySelector('#barWeightInput').value) || 15;
    const notes = container.querySelector('#coachNotes').value;
    await Promise.all([
      db.setSetting('barWeight', bw),
      db.setSetting('coachNotes', notes),
    ]);
    localStorage.setItem('wa_bar_weight', bw);
    const btn = container.querySelector('#saveSettingsBtn');
    btn.textContent = 'Saved ✓';
    setTimeout(() => { btn.textContent = 'Save Settings'; }, 2000);
  });

  container.querySelector('#exportJsonBtn').addEventListener('click', exportJSON);
  container.querySelector('#exportCsvBtn').addEventListener('click', exportCSV);

  container.querySelector('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const statusEl = container.querySelector('#importStatus');
    statusEl.textContent = 'Importing...';
    try {
      const result = await importJSON(file);
      statusEl.textContent = `Imported ${result.sessionCount} sessions successfully.`;
    } catch (err) {
      statusEl.textContent = `Import failed: ${err.message}`;
    }
  });

  container.querySelector('#clearDataBtn').addEventListener('click', async () => {
    if (!confirm('Delete all data? This cannot be undone.')) return;
    await Promise.all([
      db.sessions.clear(), db.setLogs.clear(), db.recovery.clear(),
      db.injuries.clear(), db.bodyweight.clear(), db.prs.clear(),
      db.pullupHistory.clear(),
    ]);
    alert('All data cleared.');
  });
}

export function applyDarkMode(setting) {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const useDark = setting === 'dark' || (setting === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', useDark);
}

export async function initDarkMode() {
  const setting = await db.getSetting('darkMode', 'system');
  applyDarkMode(setting);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    applyDarkMode(setting);
  });
  const barWeight = await db.getSetting('barWeight', 15);
  localStorage.setItem('wa_bar_weight', barWeight);
}
