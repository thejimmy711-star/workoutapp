import db from '../db.js';
import EXERCISES from '../data/exercises.js';

// Fast local search across exercises, sessions, notes, and PRs.
export async function search(query) {
  if (!query || query.trim().length < 2) return { exercises: [], sessions: [], notes: [], prs: [] };

  const q = query.toLowerCase().trim();

  // Exercises (static data)
  const exercises = Object.values(EXERCISES).filter(ex =>
    ex.name.toLowerCase().includes(q) ||
    ex.description.toLowerCase().includes(q) ||
    ex.muscles.primary.join(' ').toLowerCase().includes(q)
  ).slice(0, 8);

  // Sessions by notes or date
  const allSessions = await db.sessions.where('status').equals('completed').toArray();
  const sessions = allSessions.filter(s =>
    (s.notes && s.notes.toLowerCase().includes(q)) ||
    new Date(s.startTime).toLocaleDateString().includes(q)
  ).slice(0, 5);

  // Exercise notes
  const allNotes = await db.exerciseNotes.toArray();
  const notes = allNotes.filter(n =>
    n.content && n.content.toLowerCase().includes(q)
  ).map(n => ({ ...n, exerciseName: EXERCISES[n.exerciseId]?.name || n.exerciseId })).slice(0, 5);

  // PRs
  const allPRs = await db.prs.toArray();
  const prs = allPRs.filter(pr => {
    const ex = EXERCISES[pr.exerciseId];
    return ex && ex.name.toLowerCase().includes(q);
  }).slice(0, 5);

  return { exercises, sessions, notes, prs };
}
