/* global Dexie */
const db = new Dexie('WorkoutApp');

db.version(1).stores({
  sessions:      '++id, dayNumber, templateVersion, startTime, status',
  setLogs:       '++id, sessionId, exerciseId, variationId, side, timestamp',
  recovery:      '++id, sessionId, date',
  injuries:      '++id, sessionId, date, location',
  bodyweight:    '++id, date',
  prs:           '++id, exerciseId, type, date',
  races:         '++id, date',
  exerciseNotes: 'exerciseId',
  settings:      'key',
  pullupHistory: '++id, sessionId, date',
});

// --- Settings helpers ---
db.getSetting = async (key, defaultValue = null) => {
  const row = await db.settings.get(key);
  return row ? row.value : defaultValue;
};

db.setSetting = async (key, value) => {
  await db.settings.put({ key, value });
};

// --- Last-session autofill ---
db.getLastSetForExercise = async (exerciseId) => {
  const lastLog = await db.setLogs
    .where('exerciseId').equals(exerciseId)
    .reverse().sortBy('timestamp');
  if (!lastLog.length) return null;
  const latest = lastLog[0];
  return {
    weight:    latest.weight,
    reps:      latest.reps,
    duration:  latest.duration,
    distance:  latest.distance,
    bandColor: latest.bandColor,
  };
};

db.getLastSideSetForExercise = async (exerciseId, side) => {
  const logs = await db.setLogs
    .where('exerciseId').equals(exerciseId)
    .filter(l => l.side === side)
    .reverse().sortBy('timestamp');
  if (!logs.length) return null;
  const latest = logs[0];
  return {
    weight:    latest.weight,
    reps:      latest.reps,
    duration:  latest.duration,
    distance:  latest.distance,
    bandColor: latest.bandColor,
  };
};

// --- PR helpers ---
db.checkAndSavePR = async (exerciseId, sessionId, type, value) => {
  const existing = await db.prs
    .where('[exerciseId+type]').equals([exerciseId, type])
    .first();
  if (!existing || value > existing.value) {
    if (existing) await db.prs.delete(existing.id);
    await db.prs.add({ exerciseId, sessionId, type, value, date: new Date() });
    return true;
  }
  return false;
};

// --- Recovery score calculation ---
db.calcRecoveryScore = (sleep, energy, legFreshness) => {
  return Math.round(((sleep + energy + legFreshness) / 15) * 100);
};

// --- Active session helpers ---
db.getActiveSession = async () => {
  const sessions = await db.sessions
    .where('status').equals('in-progress')
    .reverse().sortBy('startTime');
  return sessions[0] || null;
};

export default db;
