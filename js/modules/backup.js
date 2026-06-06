import db from '../db.js';

// ─── EXPORT ─────────────────────────────────────────────────────────────────

export async function exportJSON() {
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions:      await db.sessions.toArray(),
    setLogs:       await db.setLogs.toArray(),
    recovery:      await db.recovery.toArray(),
    injuries:      await db.injuries.toArray(),
    bodyweight:    await db.bodyweight.toArray(),
    prs:           await db.prs.toArray(),
    races:         await db.races.toArray(),
    exerciseNotes: await db.exerciseNotes.toArray(),
    settings:      await db.settings.toArray(),
    pullupHistory: await db.pullupHistory.toArray(),
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  _download(blob, `workoutapp-backup-${_dateSlug()}.json`);
}

export async function exportCSV() {
  const logs = await db.setLogs.toArray();
  const sessions = await db.sessions.toArray();
  const sessionMap = Object.fromEntries(sessions.map(s => [s.id, s]));

  const rows = [
    ['Date', 'Day', 'ExerciseId', 'Side', 'Set', 'Weight', 'Reps', 'Duration', 'Distance', 'BandColor', 'Completed'],
    ...logs.map(l => {
      const session = sessionMap[l.sessionId] || {};
      return [
        new Date(l.timestamp).toISOString().slice(0, 10),
        session.dayNumber || '',
        l.exerciseId,
        l.side || 'both',
        l.setNumber,
        l.weight || '',
        l.reps || '',
        l.duration || '',
        l.distance || '',
        l.bandColor || '',
        l.completed ? 'yes' : 'no',
      ].join(',');
    }),
  ];

  const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  _download(blob, `workoutapp-sets-${_dateSlug()}.csv`);
}

// ─── IMPORT ─────────────────────────────────────────────────────────────────

export async function importJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data.version || !data.sessions) {
          return reject(new Error('Invalid backup file format.'));
        }
        await _restoreTable('sessions',      data.sessions);
        await _restoreTable('setLogs',       data.setLogs);
        await _restoreTable('recovery',      data.recovery);
        await _restoreTable('injuries',      data.injuries);
        await _restoreTable('bodyweight',    data.bodyweight);
        await _restoreTable('prs',           data.prs);
        await _restoreTable('races',         data.races);
        await _restoreTable('exerciseNotes', data.exerciseNotes, true);
        await _restoreTable('settings',      data.settings, true);
        await _restoreTable('pullupHistory', data.pullupHistory);
        resolve({ ok: true, sessionCount: data.sessions.length });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

async function _restoreTable(tableName, rows, useKeyPath = false) {
  if (!rows || !rows.length) return;
  const table = db[tableName];
  if (useKeyPath) {
    await table.bulkPut(rows);
  } else {
    // Strip IDs and let Dexie auto-assign to avoid collisions
    const stripped = rows.map(r => { const { id, ...rest } = r; return rest; });
    await table.bulkAdd(stripped);
  }
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function _download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function _dateSlug() {
  return new Date().toISOString().slice(0, 10);
}
