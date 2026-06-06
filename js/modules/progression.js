import db from '../db.js';

// Check if a completed set is a PR and record it.
export async function checkPRs(exerciseId, sessionId, { weight, reps, duration, distance }) {
  const newPRs = [];

  if (weight && reps) {
    const volume = weight * reps;
    const wPR = await db.checkAndSavePR(exerciseId, sessionId, 'weight', weight);
    const rPR = await db.checkAndSavePR(exerciseId, sessionId, 'reps', reps);
    const vPR = await db.checkAndSavePR(exerciseId, sessionId, 'volume', volume);
    if (wPR) newPRs.push({ type: 'weight', value: weight, label: `${weight} lbs` });
    if (rPR) newPRs.push({ type: 'reps',   value: reps,   label: `${reps} reps` });
    if (vPR) newPRs.push({ type: 'volume', value: volume, label: `${volume} lbs volume` });
  }

  if (duration) {
    const dPR = await db.checkAndSavePR(exerciseId, sessionId, 'duration', duration);
    if (dPR) newPRs.push({ type: 'duration', value: duration, label: `${duration}s held` });
  }

  if (distance) {
    const diPR = await db.checkAndSavePR(exerciseId, sessionId, 'distance', distance);
    if (diPR) newPRs.push({ type: 'distance', value: distance, label: `${distance}m` });
  }

  return newPRs;
}

// After a session completes, check if all prescribed sets were hit and suggest progression.
export async function checkAutoProgression(sessionId, day) {
  const logs = await db.setLogs.where('sessionId').equals(sessionId).toArray();
  const suggestions = [];

  for (const ss of day.supersets) {
    for (const ex of ss.exercises) {
      const exLogs = logs.filter(l => l.exerciseId === ex.exerciseId && l.completed);
      if (exLogs.length === 0) continue;

      // Check if all sets completed for this exercise
      const completedSets = exLogs.filter(l => l.side !== 'left').length; // count bilateral or right for unilateral
      const prescribed = ex.sets;
      if (completedSets < prescribed) continue;

      // Check if all reps were hit
      if (ex.reps) {
        const allHitReps = exLogs.every(l => l.reps >= ex.reps);
        if (allHitReps && exLogs[0].weight) {
          suggestions.push({
            exerciseId: ex.exerciseId,
            currentWeight: exLogs[0].weight,
            suggestedWeight: exLogs[0].weight + 5,
          });
        }
      }
    }
  }

  return suggestions;
}

// Calculate deload recommendation from recent session data.
export async function checkDeloadRecommendation() {
  const recentSessions = await db.sessions
    .where('status').equals('completed')
    .reverse().limit(8).sortBy('startTime');

  if (recentSessions.length < 4) return null;

  const recentRecovery = await Promise.all(
    recentSessions.slice(0, 4).map(s =>
      db.recovery.where('sessionId').equals(s.id).first()
    )
  );

  const scores = recentRecovery
    .filter(Boolean)
    .map(r => r.score);

  if (scores.length < 3) return null;

  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  const recentRPEs = recentSessions.slice(0, 4).map(s => s.rpe).filter(Boolean);
  const avgRPE = recentRPEs.length
    ? recentRPEs.reduce((a, b) => a + b, 0) / recentRPEs.length
    : null;

  // Trigger deload suggestion if recovery is consistently low and RPE is high
  if (avgScore < 50 && avgRPE !== null && avgRPE > 7.5) {
    return { avgScore: Math.round(avgScore), avgRPE: Math.round(avgRPE * 10) / 10 };
  }

  return null;
}

// Save a pull-up progression entry after the session.
export async function savePullupState(sessionId, state) {
  await db.pullupHistory.add({
    sessionId,
    date: new Date(),
    state,
  });
}
