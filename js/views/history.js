import db from '../db.js';
import { DAYS } from '../data/program.js';
import EXERCISES from '../data/exercises.js';

export async function render(container) {
  const sessions = await db.sessions
    .where('status').anyOf(['completed', 'abandoned'])
    .reverse().sortBy('startTime');

  container.innerHTML = `
    <div class="view-header"><h1>History</h1></div>
    ${sessions.length === 0
      ? '<p class="empty-state">No sessions recorded yet.</p>'
      : `<div class="session-list">
          ${sessions.map(s => _sessionCard(s)).join('')}
        </div>`}`;

  container.querySelectorAll('.session-item').forEach(el => {
    el.addEventListener('click', () => {
      window.location.hash = `#/history/${el.dataset.sessionId}`;
    });
  });
}

export async function renderSession(container, sessionId) {
  const id = parseInt(sessionId);
  const session = await db.sessions.get(id);
  if (!session) { container.innerHTML = '<p>Session not found.</p>'; return; }

  const [logs, recovery] = await Promise.all([
    db.setLogs.where('sessionId').equals(id).sortBy('timestamp'),
    db.recovery.where('sessionId').equals(id).first(),
  ]);

  const day = DAYS.find(d => d.dayNumber === session.dayNumber);
  const dur = session.endTime
    ? Math.round((new Date(session.endTime) - new Date(session.startTime)) / 60000) : null;

  // Group logs by exercise
  const byExercise = {};
  for (const log of logs) {
    if (!byExercise[log.exerciseId]) byExercise[log.exerciseId] = [];
    byExercise[log.exerciseId].push(log);
  }

  container.innerHTML = `
    <div class="view-header">
      <button class="back-btn" onclick="history.back()">← Back</button>
      <h1>Day ${session.dayNumber} — ${day?.name || ''}</h1>
      <div class="session-meta">
        ${new Date(session.startTime).toLocaleDateString()}
        ${dur ? ` · ${dur} min` : ''}
        ${session.rpe ? ` · RPE ${session.rpe}/10` : ''}
        ${session.status === 'abandoned' ? ' · <span class="badge badge--warn">Abandoned</span>' : ''}
      </div>
    </div>

    ${recovery ? `
      <div class="card">
        <h2>Recovery Check-In</h2>
        <div class="stat-row"><span>Sleep</span><strong>${recovery.sleep}/5</strong></div>
        <div class="stat-row"><span>Energy</span><strong>${recovery.energy}/5</strong></div>
        <div class="stat-row"><span>Leg Freshness</span><strong>${recovery.legFreshness}/5</strong></div>
        <div class="stat-row"><span>Score</span><strong>${recovery.score}/100</strong></div>
        ${recovery.notes ? `<p class="session-notes">${recovery.notes}</p>` : ''}
      </div>` : ''}

    <div class="card">
      <h2>Sets Logged</h2>
      ${Object.entries(byExercise).map(([exId, exLogs]) => {
        const ex = EXERCISES[exId];
        return `
          <div class="history-exercise">
            <div class="history-exercise__name">${ex?.name || exId}</div>
            ${exLogs.map(l => {
              const parts = [];
              if (l.weight)    parts.push(`${l.weight} lbs`);
              if (l.reps)      parts.push(`${l.reps} reps`);
              if (l.duration)  parts.push(`${l.duration}s`);
              if (l.distance)  parts.push(`${l.distance}m`);
              if (l.bandColor) parts.push(l.bandColor);
              const side = l.side && l.side !== 'both' ? ` (${l.side})` : '';
              return `<div class="history-set">
                Set ${l.setNumber + 1}${side}: ${parts.join(' × ') || '—'}
                ${!l.completed ? ' <span class="badge badge--warn">incomplete</span>' : ''}
              </div>`;
            }).join('')}
          </div>`;
      }).join('')}
    </div>

    ${session.notes ? `
      <div class="card">
        <h2>Session Notes</h2>
        <p>${session.notes}</p>
      </div>` : ''}`;
}

function _sessionCard(s) {
  const day = DAYS.find(d => d.dayNumber === s.dayNumber);
  const dur = s.endTime
    ? Math.round((new Date(s.endTime) - new Date(s.startTime)) / 60000) : null;
  const date = new Date(s.startTime);

  return `
    <div class="session-item" data-session-id="${s.id}">
      <div class="session-item__day">Day ${s.dayNumber}</div>
      <div class="session-item__name">${day?.name || ''}</div>
      <div class="session-item__meta">
        ${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        ${dur ? ` · ${dur} min` : ''}
        ${s.rpe ? ` · RPE ${s.rpe}` : ''}
        ${s.status === 'abandoned' ? ' · <span class="badge badge--warn">Abandoned</span>' : ''}
      </div>
    </div>`;
}
