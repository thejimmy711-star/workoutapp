// Timestamp-based timers — survive navigation, backgrounding, and page reload.
// State is persisted to localStorage so battery-death doesn't lose the timer.

const REST_KEY  = 'wa_rest_timer';
const WORK_KEY  = 'wa_work_timer';

let restCallback  = null;
let workCallback  = null;
let restRafId     = null;
let workRafId     = null;

// ─── REST TIMER ─────────────────────────────────────────────────────────────

export function startRestTimer(seconds, onTick, onDone) {
  stopRestTimer();
  const endAt = Date.now() + seconds * 1000;
  localStorage.setItem(REST_KEY, JSON.stringify({ endAt, paused: false, remaining: seconds }));
  restCallback = { onTick, onDone };
  _tickRest();
}

export function pauseRestTimer() {
  const state = _getRestState();
  if (!state || state.paused) return;
  const remaining = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
  localStorage.setItem(REST_KEY, JSON.stringify({ endAt: null, paused: true, remaining }));
  cancelAnimationFrame(restRafId);
  restRafId = null;
  if (restCallback?.onTick) restCallback.onTick(remaining, true);
}

export function resumeRestTimer(onTick, onDone) {
  const state = _getRestState();
  if (!state || !state.paused) return;
  restCallback = { onTick, onDone };
  const endAt = Date.now() + state.remaining * 1000;
  localStorage.setItem(REST_KEY, JSON.stringify({ endAt, paused: false, remaining: state.remaining }));
  _tickRest();
}

export function addRestTime(seconds) {
  const state = _getRestState();
  if (!state || state.paused) {
    const remaining = (state?.remaining || 0) + seconds;
    localStorage.setItem(REST_KEY, JSON.stringify({ endAt: null, paused: true, remaining }));
    if (restCallback?.onTick) restCallback.onTick(remaining, true);
    return;
  }
  const newEnd = state.endAt + seconds * 1000;
  localStorage.setItem(REST_KEY, JSON.stringify({ ...state, endAt: newEnd }));
}

export function skipRestTimer() {
  stopRestTimer();
  if (restCallback?.onDone) restCallback.onDone();
  restCallback = null;
}

export function stopRestTimer() {
  cancelAnimationFrame(restRafId);
  restRafId = null;
  localStorage.removeItem(REST_KEY);
}

export function getRestState() {
  return _getRestState();
}

export function resumeRestIfActive(onTick, onDone) {
  const state = _getRestState();
  if (!state) return false;
  if (state.paused) {
    resumeRestTimer(onTick, onDone);
  } else {
    restCallback = { onTick, onDone };
    _tickRest();
  }
  return true;
}

function _getRestState() {
  try {
    const raw = localStorage.getItem(REST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function _tickRest() {
  const state = _getRestState();
  if (!state || state.paused) return;
  const remaining = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
  if (restCallback?.onTick) restCallback.onTick(remaining, false);
  if (remaining <= 0) {
    localStorage.removeItem(REST_KEY);
    cancelAnimationFrame(restRafId);
    restRafId = null;
    if (restCallback?.onDone) restCallback.onDone();
    restCallback = null;
    return;
  }
  restRafId = requestAnimationFrame(_tickRest);
}

// ─── WORKOUT TIMER ───────────────────────────────────────────────────────────

export function startWorkoutTimer(onTick) {
  const startAt = Date.now();
  localStorage.setItem(WORK_KEY, JSON.stringify({ startAt }));
  workCallback = { onTick };
  _tickWork();
}

export function resumeWorkoutTimer(onTick) {
  const state = _getWorkState();
  if (!state) return;
  workCallback = { onTick };
  _tickWork();
}

export function stopWorkoutTimer() {
  cancelAnimationFrame(workRafId);
  workRafId = null;
  localStorage.removeItem(WORK_KEY);
  workCallback = null;
}

export function getWorkoutElapsedSeconds() {
  const state = _getWorkState();
  if (!state) return 0;
  return Math.floor((Date.now() - state.startAt) / 1000);
}

export function getWorkoutStartTime() {
  const state = _getWorkState();
  return state ? new Date(state.startAt) : null;
}

function _getWorkState() {
  try {
    const raw = localStorage.getItem(WORK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function _tickWork() {
  const elapsed = getWorkoutElapsedSeconds();
  if (workCallback?.onTick) workCallback.onTick(elapsed);
  workRafId = requestAnimationFrame(_tickWork);
}

// ─── COUNTDOWN TIMER (for time-based exercises) ───────────────────────────

export function createCountdownTimer(seconds, onTick, onDone) {
  let rafId = null;
  const endAt = Date.now() + seconds * 1000;

  function tick() {
    const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (onTick) onTick(remaining);
    if (remaining <= 0) {
      if (onDone) onDone();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  tick();

  return {
    stop: () => cancelAnimationFrame(rafId),
  };
}

// ─── FORMAT HELPERS ──────────────────────────────────────────────────────────

export function formatSeconds(s) {
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}
