import db from '../db.js';

// Return previous performance data for an exercise, optionally per-side.
export async function getAutofill(exerciseId, side = null) {
  if (side && side !== 'both') {
    return db.getLastSideSetForExercise(exerciseId, side);
  }
  return db.getLastSetForExercise(exerciseId);
}

// Get the pull-up progression state for use in the current session.
export async function getPullupState() {
  const history = await db.pullupHistory.orderBy('date').reverse().limit(1).first();
  if (!history) return { mode: 'assisted', strictMax: 0, assistWeight: 20, addedWeight: 0 };
  return history.state;
}

// Determine pull-up mode from strict rep max.
export function getPullupMode(strictMax) {
  if (strictMax < 1)  return 'assisted';
  if (strictMax < 5)  return 'bodyweight-low';
  if (strictMax < 10) return 'bodyweight-progress';
  return 'weighted';
}

// Build display text for pull-up progression tier.
export function pullupTierLabel(state) {
  switch (state.mode) {
    case 'assisted':            return `Assisted Pull-Up — ${state.assistWeight} lbs assist`;
    case 'bodyweight-low':      return `Bodyweight Pull-Up — ${state.strictMax} max`;
    case 'bodyweight-progress': return `Bodyweight Pull-Up — Progress reps`;
    case 'weighted':            return `Weighted Pull-Up — +${state.addedWeight} lbs`;
    default:                    return 'Pull-Up Progression';
  }
}
