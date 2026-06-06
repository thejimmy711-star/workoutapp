import db from '../db.js';
import EXERCISES from '../data/exercises.js';

export function renderModal(exerciseId) {
  const ex = EXERCISES[exerciseId];
  if (!ex) return;

  let modal = document.getElementById('exerciseModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'exerciseModal';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${ex.name}">
      <div class="modal-header">
        <h2>${ex.name}</h2>
        <button class="modal-close" id="modalClose" aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <p class="exercise-desc">${ex.description}</p>

        <h3>Muscles</h3>
        <p><strong>Primary:</strong> ${ex.muscles.primary.join(', ')}</p>
        ${ex.muscles.secondary.length ? `<p><strong>Secondary:</strong> ${ex.muscles.secondary.join(', ')}</p>` : ''}

        <h3>Instructions</h3>
        <ol class="exercise-steps">
          ${ex.instructions.map(s => `<li>${s}</li>`).join('')}
        </ol>

        <h3>Coaching Cues</h3>
        <ul class="exercise-cues">
          ${ex.cues.map(c => `<li>💡 ${c}</li>`).join('')}
        </ul>

        <h3>Common Mistakes</h3>
        <ul class="exercise-mistakes">
          ${ex.mistakes.map(m => `<li>⚠️ ${m}</li>`).join('')}
        </ul>

        ${ex.substitutions.length ? `
          <h3>Substitutions</h3>
          <ul class="substitution-list">
            ${ex.substitutions.map(id => {
              const sub = EXERCISES[id];
              return sub ? `<li>${sub.name}</li>` : '';
            }).join('')}
          </ul>` : ''}

        <h3>Personal Notes</h3>
        <textarea id="exNoteInput" class="form-input" rows="3"
          placeholder="Your notes about this exercise..."></textarea>
        <button class="btn btn--ghost btn--sm" id="saveNoteBtn">Save Note</button>

        <h3>Recent Performances</h3>
        <div id="recentPerfs">Loading...</div>

        ${ex.videoUrl ? `
          <h3>Video</h3>
          <a href="${ex.videoUrl}" target="_blank" rel="noopener" class="video-link">Watch on YouTube →</a>` : ''}
      </div>
    </div>`;

  modal.classList.add('modal-overlay--visible');
  document.body.classList.add('modal-open');

  // Load note and recent performances asynchronously
  _loadExerciseData(exerciseId, modal);

  modal.querySelector('#modalClose').addEventListener('click', () => _closeModal(modal));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) _closeModal(modal);
  });
  document.addEventListener('keydown', function onEsc(e) {
    if (e.key === 'Escape') { _closeModal(modal); document.removeEventListener('keydown', onEsc); }
  });

  modal.querySelector('#saveNoteBtn').addEventListener('click', async () => {
    const content = modal.querySelector('#exNoteInput').value.trim();
    await db.exerciseNotes.put({ exerciseId, content, updatedAt: new Date() });
    const btn = modal.querySelector('#saveNoteBtn');
    btn.textContent = 'Saved ✓';
    setTimeout(() => { btn.textContent = 'Save Note'; }, 2000);
  });
}

async function _loadExerciseData(exerciseId, modal) {
  const [note, logs] = await Promise.all([
    db.exerciseNotes.get(exerciseId),
    db.setLogs.where('exerciseId').equals(exerciseId).reverse().limit(25).sortBy('timestamp'),
  ]);

  if (note) {
    const textarea = modal.querySelector('#exNoteInput');
    if (textarea) textarea.value = note.content;
  }

  // Group logs by session (last 5 sessions)
  const bySession = {};
  for (const log of logs) {
    if (!bySession[log.sessionId]) bySession[log.sessionId] = [];
    bySession[log.sessionId].push(log);
  }

  const sessionIds = Object.keys(bySession).slice(0, 5);
  const sessions = await Promise.all(sessionIds.map(id => db.sessions.get(parseInt(id))));

  const perfsEl = modal.querySelector('#recentPerfs');
  if (!perfsEl) return;

  if (!sessions.length) {
    perfsEl.innerHTML = '<p class="empty-state">No recorded performances yet.</p>';
    return;
  }

  perfsEl.innerHTML = sessions.map((s, i) => {
    if (!s) return '';
    const sLogs = bySession[sessionIds[i]];
    const date = new Date(s.startTime).toLocaleDateString();
    const sets = sLogs.map(l => {
      const parts = [];
      if (l.weight)    parts.push(`${l.weight} lbs`);
      if (l.reps)      parts.push(`${l.reps} reps`);
      if (l.duration)  parts.push(`${l.duration}s`);
      if (l.distance)  parts.push(`${l.distance}m`);
      if (l.bandColor) parts.push(l.bandColor);
      if (l.side && l.side !== 'both') parts.push(l.side);
      return parts.join(' × ');
    }).filter(Boolean).join(' | ');
    return `<div class="perf-row"><span class="perf-date">${date}</span><span class="perf-sets">${sets || '—'}</span></div>`;
  }).join('');
}

function _closeModal(modal) {
  modal.classList.remove('modal-overlay--visible');
  document.body.classList.remove('modal-open');
}

// Full-page view for exercise detail (linked from search, history)
export async function render(container, exerciseId) {
  const ex = EXERCISES[exerciseId];
  if (!ex) { container.innerHTML = '<p>Exercise not found.</p>'; return; }

  const [note, logs] = await Promise.all([
    db.exerciseNotes.get(exerciseId),
    db.setLogs.where('exerciseId').equals(exerciseId).reverse().limit(30).sortBy('timestamp'),
  ]);

  container.innerHTML = `
    <div class="view-header">
      <button class="back-btn" onclick="history.back()">← Back</button>
      <h1>${ex.name}</h1>
    </div>
    <div class="exercise-detail">
      <p class="exercise-desc">${ex.description}</p>

      <div class="card">
        <h2>Muscles</h2>
        <p><strong>Primary:</strong> ${ex.muscles.primary.join(', ')}</p>
        ${ex.muscles.secondary.length ? `<p><strong>Secondary:</strong> ${ex.muscles.secondary.join(', ')}</p>` : ''}
      </div>

      <div class="card">
        <h2>Instructions</h2>
        <ol class="exercise-steps">${ex.instructions.map(s => `<li>${s}</li>`).join('')}</ol>
      </div>

      <div class="card">
        <h2>Coaching Cues</h2>
        <ul class="exercise-cues">${ex.cues.map(c => `<li>💡 ${c}</li>`).join('')}</ul>
      </div>

      <div class="card">
        <h2>Common Mistakes</h2>
        <ul class="exercise-mistakes">${ex.mistakes.map(m => `<li>⚠️ ${m}</li>`).join('')}</ul>
      </div>

      <div class="card">
        <h2>Personal Notes</h2>
        <textarea id="exNoteInput" class="form-input" rows="4">${note?.content || ''}</textarea>
        <button class="btn btn--ghost" id="saveNoteBtn">Save Note</button>
      </div>

      <div class="card">
        <h2>Recent Performances</h2>
        ${_formatLogs(logs)}
      </div>
    </div>`;

  container.querySelector('#saveNoteBtn').addEventListener('click', async () => {
    const content = container.querySelector('#exNoteInput').value.trim();
    await db.exerciseNotes.put({ exerciseId, content, updatedAt: new Date() });
    container.querySelector('#saveNoteBtn').textContent = 'Saved ✓';
  });
}

function _formatLogs(logs) {
  if (!logs.length) return '<p class="empty-state">No performances recorded yet.</p>';
  return `<div class="perf-list">
    ${logs.slice(0, 20).map(l => {
      const parts = [];
      if (l.weight)    parts.push(`${l.weight} lbs`);
      if (l.reps)      parts.push(`${l.reps} reps`);
      if (l.duration)  parts.push(`${l.duration}s`);
      if (l.distance)  parts.push(`${l.distance}m`);
      if (l.bandColor) parts.push(l.bandColor);
      if (l.side && l.side !== 'both') parts.push(`(${l.side})`);
      const date = new Date(l.timestamp).toLocaleDateString();
      return `<div class="perf-row">
        <span class="perf-date">${date}</span>
        <span class="perf-sets">${parts.join(' × ') || '—'}</span>
      </div>`;
    }).join('')}
  </div>`;
}
