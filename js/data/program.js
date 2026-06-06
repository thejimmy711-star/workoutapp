export const TEMPLATE_VERSION = 1;

export const WARMUP = [
  { exerciseId: '90-90-hip-stretch', label: '90/90 Hip Stretch', sets: 1, reps: null, duration: 60, bilateral: false, note: '60 sec each side' },
  { exerciseId: 'banded-clamshell',  label: 'Banded Clamshell',  sets: 2, reps: 15,  duration: null, bilateral: false, note: '2×15 each side' },
  { exerciseId: 'glute-bridge',      label: 'Glute Bridge',      sets: 2, reps: 15,  duration: null, bilateral: true,  note: '2×15' },
  { exerciseId: 'worlds-greatest-stretch', label: "World's Greatest Stretch", sets: 1, reps: 5, duration: null, bilateral: false, note: '5 each side' },
  { exerciseId: 'leg-swings',        label: 'Leg Swings',        sets: 1, reps: 10,  duration: null, bilateral: false, note: '10 fwd/back + 10 lateral each' },
  { exerciseId: 'toe-yoga',          label: 'Toe Yoga',          sets: 1, reps: null, duration: 60, bilateral: true,  note: '1 minute' },
  { exerciseId: 'short-foot',        label: 'Short Foot Drill',  sets: 1, reps: null, duration: 60, bilateral: true,  note: '1 minute' },
];

export const FINISHER = [
  { exerciseId: 'pallof-press',   label: 'Pallof Press',   sets: 2, reps: 10, duration: null, bilateral: false, note: '2×10 each side' },
  { exerciseId: 'suitcase-carry', label: 'Suitcase Carry', sets: 2, reps: null, distance: 30, bilateral: false, note: '2×30m each hand' },
  { exerciseId: 'mcgill-curl-up', label: 'McGill Curl-Up', sets: 2, reps: 8,  duration: null, bilateral: true,  note: '2×8' },
];

export const DAYS = [
  {
    dayNumber: 1,
    name: 'Lower — Posterior Chain',
    version: TEMPLATE_VERSION,
    supersets: [
      {
        label: 'A',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'smith-rdl',        sets: 4, reps: 8,  type: 'weight', bilateral: true,  restCategory: 'compound' },
          { exerciseId: 'seated-leg-curl',  sets: 4, reps: 10, type: 'weight', bilateral: true,  restCategory: 'accessory' },
        ],
      },
      {
        label: 'B',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'smith-sldl',  sets: 3, reps: 10, type: 'weight', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'leg-press',   sets: 3, reps: 10, type: 'weight', bilateral: true, restCategory: 'compound' },
        ],
      },
      {
        label: 'C',
        restSeconds: 60,
        exercises: [
          { exerciseId: 'standing-calf-raise', sets: 4, reps: 15, type: 'weight',     bilateral: true, restCategory: 'accessory' },
          { exerciseId: 'dead-bug',            sets: 4, reps: 10, type: 'bodyweight', bilateral: true, restCategory: 'core' },
        ],
      },
      {
        label: 'D',
        restSeconds: 60,
        exercises: [
          { exerciseId: 'tibialis-raise', sets: 3, reps: 20, type: 'bodyweight', bilateral: true, restCategory: 'accessory' },
        ],
      },
    ],
  },

  {
    dayNumber: 2,
    name: 'Upper — Push',
    version: TEMPLATE_VERSION,
    supersets: [
      {
        label: 'A',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'smith-bench',      sets: 4, reps: 5,  type: 'weight', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'db-lateral-raise', sets: 4, reps: 12, type: 'weight', bilateral: true, restCategory: 'accessory' },
        ],
      },
      {
        label: 'B',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'pullup-progression',    sets: 3, reps: null, type: 'pullup', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'cable-tricep-pushdown', sets: 3, reps: 12,   type: 'weight', bilateral: true, restCategory: 'accessory' },
        ],
      },
      {
        label: 'C',
        restSeconds: 60,
        exercises: [
          { exerciseId: 'smith-ohp',  sets: 3, reps: 8,  type: 'weight', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'plank-hold', sets: 3, reps: null, duration: 45, type: 'time', bilateral: true, restCategory: 'core' },
        ],
      },
    ],
  },

  {
    dayNumber: 3,
    name: 'Lower — Single-Leg & Glute',
    version: TEMPLATE_VERSION,
    supersets: [
      {
        label: 'A',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'smith-bulgarian',  sets: 4, reps: 8,  type: 'weight', bilateral: false, restCategory: 'compound' },
          { exerciseId: 'abductor-adductor', sets: 4, reps: 15, type: 'weight', bilateral: true,  restCategory: 'accessory' },
        ],
      },
      {
        label: 'B',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'smith-hip-thrust', sets: 4, reps: 10, type: 'weight', bilateral: true,  restCategory: 'compound' },
          { exerciseId: 'db-walking-lunge', sets: 3, reps: 12, type: 'weight', bilateral: false, restCategory: 'compound' },
        ],
      },
      {
        label: 'C',
        restSeconds: 60,
        exercises: [
          { exerciseId: 'single-leg-calf-raise', sets: 3, reps: 15, type: 'weight', bilateral: false, restCategory: 'accessory' },
          { exerciseId: 'smith-step-up',         sets: 3, reps: 10, type: 'weight', bilateral: false, restCategory: 'compound' },
        ],
      },
    ],
  },

  {
    dayNumber: 4,
    name: 'Upper — Pull',
    version: TEMPLATE_VERSION,
    supersets: [
      {
        label: 'A',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'lat-pulldown',  sets: 4, reps: 8,  type: 'weight', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'cable-face-pull', sets: 4, reps: 15, type: 'weight', bilateral: true, restCategory: 'accessory' },
        ],
      },
      {
        label: 'B',
        restSeconds: 90,
        exercises: [
          { exerciseId: 'cable-seated-row',     sets: 3, reps: 10,   type: 'weight', bilateral: true, restCategory: 'compound' },
          { exerciseId: 'pullup-progression',   sets: 3, reps: null, type: 'pullup', bilateral: true, restCategory: 'compound' },
        ],
      },
      {
        label: 'C',
        restSeconds: 60,
        exercises: [
          { exerciseId: 'db-curl',       sets: 3, reps: 12, type: 'weight', bilateral: true, restCategory: 'accessory' },
          { exerciseId: 'rear-delt-fly', sets: 3, reps: 15, type: 'weight', bilateral: true, restCategory: 'accessory' },
        ],
      },
    ],
  },
];

export function getNextDayNumber(lastDayNumber) {
  if (!lastDayNumber) return 1;
  return (lastDayNumber % 4) + 1;
}

export function getDayByNumber(n) {
  return DAYS.find(d => d.dayNumber === n) || DAYS[0];
}

// Count total prescribed sets in a day (for progress tracking)
export function countPrescribedSets(day) {
  return day.supersets.reduce((total, ss) => {
    return total + ss.exercises.reduce((t, ex) => {
      // Unilateral = left + right = 2x sets
      return t + ex.sets * (ex.bilateral === false ? 2 : 1);
    }, 0);
  }, 0);
}

// Estimate session duration in minutes
export function estimateSessionMinutes(day) {
  const FINISHER_MIN = 10;
  const WARMUP_MIN = 8;
  let workMin = 0;
  for (const ss of day.supersets) {
    const maxSets = Math.max(...ss.exercises.map(e => e.sets));
    const setTime = ss.exercises.length * 0.75; // ~45s per exercise per round
    const restTime = (ss.restSeconds / 60) * (maxSets - 1);
    workMin += setTime * maxSets + restTime;
  }
  return Math.round(WARMUP_MIN + workMin + FINISHER_MIN);
}
