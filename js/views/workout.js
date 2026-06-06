import db from '../db.js';
import { DAYS, WARMUP, FINISHER, getNextDayNumber, getDayByNumber, countPrescribedSets, estimateSessionMinutes } from '../data/program.js';
import EXERCISES, { TYPE, BAND_COLORS } from '../data/exercises.js';
import { getAutofill, getPullupState, pullupTierLabel } from '../modules/autofill.js';
import { checkPRs, checkAutoProgression, savePullupState } from '../modules/progression.js';
import { startRestTimer, pauseRestTimer, resumeRestTimer, addRestTime, skipRestTimer, stopRestTimer, resumeRestIfActive, startWorkoutTimer, stopWorkoutTimer, getWorkoutElapsedSeconds, formatSeconds, getWorkoutStartTime } from '../modules/timer.js';
import { renderPlateCalc } from '../modules/plateCalc.js';

// ─── STATE ───────────────────────────────────────────────────────────────────

let session        = null;
let day            = null;
let phase          = 'select'; // select | recovery | warmup | workout | finisher | complete
let completedSets  = new Set(); // `${exerciseId}-${side}-${setIndex}`
let setLogs        = {};        // key: above → logged data
let pullupState    = null;
let restTimerEl    = null;
let progressionSuggestions = [];

// ─── ENTRY POINT ─────────────────────────────────────────────────────────────

export async function render(container) {
  const active = await db.getActiveSession();

  if (active) {
    await _showRecoveryChoice(container, active);
  } else {
    await _showDaySelect(container);
  }
}

// ─── DAY SELECTION ──────────────────────────────────────────────────────────

async function _showDaySelect(container) {
  const lastSession = await db.sessions
    .where('status').equals('completed')
    .reverse().limit(1).first();
  const nextDay = getNextDayNumber(lastSession?.dayNumber);

  container.innerHTML = `
    <div class="view-header"><h1>Start Workout</h1></div>
    <div class="day-list">
      ${DAYS.map(d => `
        <button class="day-card ${d.dayNumber === nextDay ? 'day-card--next' : ''}"
                data-day="${d.dayNumber}">
          <div class="day-card__badge">Day ${d.dayNumber}</div>
          <div class="day-card__name">${d.name}</div>
          <div class="day-card__meta">~${estimateSessionMinutes(d)} min · ${countPrescribedSets(d)} sets</div>
          ${d.dayNumber === nextDay ? '<div class="day-card__next">Recommended</div>' : ''}
        </button>
      `).join('')}
    </div>`;

  container.querySelectorAll('.day-card').forEach(btn => {
    btn.addEventListener('click', () => _startSession(container, parseInt(btn.dataset.day)));
  });
}

// ─── RESUME / START OVER / SKIP ──────────────────────────────────────────────

async function _showRecoveryChoice(container, activeSession) {
  day = getDayByNumber(activeSession.dayNumber);
  const startedAt = new Date(activeSession.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  container.innerHTML = `
    <div class="view-header"><h1>Workout In Progress</h1></div>
    <div class="recovery-choice card">
      <p class="recovery-choice__label">You started <strong>Day ${activeSession.dayNumber} — ${day.name}</strong> at ${startedAt}.</p>
      <p class="recovery-choice__label">What would you like to do?</p>
      <button class="btn btn--primary" id="resumeBtn">Resume Where I Left Off</button>
      <button class="btn btn--secondary" id="startOverBtn">Start Over</button>
      <button class="btn btn--ghost" id="skipBtn">Skip This Day</button>
      <button class="btn btn--ghost" id="viewPrevBtn">View Previous Attempt</button>
    </div>`;

  container.querySelector('#resumeBtn').addEventListener('click', async () => {
    session = activeSession;
    const logs = await db.setLogs.where('sessionId').equals(session.id).toArray();
    logs.forEach(l => {
      if (l.completed) completedSets.add(`${l.exerciseId}-${l.side || 'both'}-${l.setNumber}`);
    });
    _showWorkoutPhase(container);
  });

  container.querySelector('#startOverBtn').addEventListener('click', async () => {
    await db.sessions.update(activeSession.id, { status: 'abandoned' });
    await _startSession(container, activeSession.dayNumber);
  });

  container.querySelector('#skipBtn').addEventListener('click', async () => {
    await db.sessions.update(activeSession.id, { status: 'abandoned' });
    const nextDayNum = getNextDayNumber(activeSession.dayNumber);
    await _startSession(container, nextDayNum);
  });

  container.querySelector('#viewPrevBtn').addEventListener('click', () => {
    import('./history.js').then(m => m.renderSession(container, activeSession.id));
  });
}

// ─── SESSION START ────────────────────────────────────────────────────────────

async function _startSession(container, dayNumber) {
  day = getDayByNumber(dayNumber);
  completedSets = new Set();
  setLogs = {};

  session = await db.sessions.add({
    dayNumber,
    templateVersion: day.version,
    templateSnapshot: day,
    startTime: new Date(),
    endTime: null,
    status: 'in-progress',
    rpe: null,
    notes: '',
    bodyweight: null,
  });
  session = await db.sessions.get(session);

  pullupState = await getPullupState();
  _showRecoveryForm(container);
}

// ─── RECOVERY CHECK-IN ────────────────────────────────────────────────────────

function _showRecoveryForm(container) {
  container.innerHTML = `
    <div class="view-header">
      <h1>Day ${day.dayNumber} — ${day.name}</h1>
      <p class="view-sub">Before you start — how are you feeling?</p>
    </div>
    <form class="recovery-form card" id="recoveryForm">
      ${_ratingRow('sleep', 'Sleep Quality', '😴')}
      ${_ratingRow('energy', 'Energy Level', '⚡')}
      ${_ratingRow('legs', 'Leg Freshness', '🦵')}
      <div class="form-group">
        <label class="form-label">Notes (optional)</label>
        <textarea class="form-input" id="recoveryNotes" rows="2"
          placeholder="Long run yesterday, travel day, poor sleep..."></textarea>
      </div>
      <button type="submit" class="btn btn--primary">Start Workout</button>
    </form>`;

  container.querySelector('#recoveryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sleep  = parseInt(container.querySelector('input[name="sleep"]:checked')?.value || 3);
    const energy = parseInt(container.querySelector('input[name="energy"]:checked')?.value || 3);
    const legs   = parseInt(container.querySelector('input[name="legs"]:checked')?.value || 3);
    const notes  = container.querySelector('#recoveryNotes').value.trim();
    const score  = db.calcRecoveryScore(sleep, energy, legs);

    await db.recovery.add({ sessionId: session.id, date: new Date(), sleep, energy, legFreshness: legs, notes, score });
    startWorkoutTimer(() => _updateWorkoutHeader());
    _showWarmupPhase(container);
  });
}

function _ratingRow(name, label, emoji) {
  return `
    <div class="rating-row">
      <span class="rating-label">${emoji} ${label}</span>
      <div class="rating-stars">
        ${[1,2,3,4,5].map(v => `
          <label class="star-label">
            <input type="radio" name="${name}" value="${v}" ${v === 3 ? 'checked' : ''}>
            <span class="star">${v}</span>
          </label>
        `).join('')}
      </div>
    </div>`;
}

// ─── WARMUP ──────────────────────────────────────────────────────────────────

function _showWarmupPhase(container) {
  phase = 'warmup';
  let warmupChecked = new Set();

  container.innerHTML = `
    <div class="workout-header" id="workoutHeader">
      <div class="workout-timer" id="workoutTimer">0:00</div>
      <div class="workout-title">Warm-Up</div>
    </div>
    <div class="warmup-list card">
      ${WARMUP.map((item, i) => `
        <label class="checklist-item" data-idx="${i}">
          <input type="checkbox" class="checklist-cb" data-idx="${i}">
          <div class="checklist-content">
            <span class="checklist-name">${item.label}</span>
            <span class="checklist-note">${item.note}</span>
          </div>
          <span class="checklist-check">✓</span>
        </label>
      `).join('')}
    </div>
    <button class="btn btn--primary btn--full" id="startWorkoutBtn" disabled>
      Start Workout →
    </button>`;

  resumeRestIfActive(
    (r, p) => _updateRestDisplay(r, p),
    () => _onRestDone()
  );

  const startBtn = container.querySelector('#startWorkoutBtn');
  container.querySelectorAll('.checklist-cb').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) warmupChecked.add(cb.dataset.idx);
      else warmupChecked.delete(cb.dataset.idx);
      startBtn.disabled = warmupChecked.size < WARMUP.length;
      cb.closest('.checklist-item').classList.toggle('checklist-item--done', cb.checked);
    });
  });

  startBtn.addEventListener('click', () => _showWorkoutPhase(container));

  _startWorkoutHeaderTick(container);
}

// ─── MAIN WORKOUT ─────────────────────────────────────────────────────────────

async function _showWorkoutPhase(container) {
  phase = 'workout';
  const totalSets = countPrescribedSets(day);
  const doneCount = completedSets.size;
  const elapsed = getWorkoutElapsedSeconds();
  const remaining = totalSets - doneCount;
  const avgSecPerSet = elapsed > 0 && doneCount > 0 ? elapsed / doneCount : 120;
  const estRemaining = Math.round((remaining * avgSecPerSet) / 60);

  let html = `
    <div class="workout-header" id="workoutHeader">
      <div class="workout-timer" id="workoutTimer">${formatSeconds(elapsed)}</div>
      <div class="workout-title">Day ${day.dayNumber} — ${day.name}</div>
    </div>
    <div class="progress-bar-wrap">
      <div class="progress-bar" style="width:${Math.round((doneCount/totalSets)*100)}%"></div>
    </div>
    <div class="progress-label">
      ${doneCount} of ${totalSets} sets complete
      ${doneCount > 0 ? `· ~${estRemaining} min remaining` : ''}
    </div>
    <div id="restTimerBanner" class="rest-timer-banner hidden"></div>`;

  for (const ss of day.supersets) {
    html += `<div class="superset-block">
      <div class="superset-label">Superset ${ss.label} · Rest ${ss.restSeconds}s</div>`;

    for (const ex of ss.exercises) {
      const exDef = EXERCISES[ex.exerciseId];
      const sides = ex.bilateral === false ? ['left', 'right'] : ['both'];

      for (const side of sides) {
        const sideLabel = side !== 'both' ? ` — ${side.charAt(0).toUpperCase() + side.slice(1)}` : '';
        const autofill = await getAutofill(ex.exerciseId, side);
        const isSmith = ex.exerciseId.startsWith('smith-');

        html += `
          <div class="exercise-card" data-exercise="${ex.exerciseId}" data-side="${side}">
            <div class="exercise-card__header">
              <button class="exercise-name-btn" data-exercise="${ex.exerciseId}">
                ${exDef.name}${sideLabel}
                <span class="info-icon">ⓘ</span>
              </button>
              ${isSmith ? `<button class="plate-btn" data-exercise="${ex.exerciseId}" data-side="${side}">🍽 Plates</button>` : ''}
            </div>
            <div class="set-rows" id="sets-${ex.exerciseId}-${side}">
              ${_renderSetRows(ex, side, autofill)}
            </div>
            ${ex.type === TYPE.PULLUP ? _renderPullupControls() : ''}
          </div>`;
      }
    }
    html += `</div>`;
  }

  html += `<button class="btn btn--primary btn--full" id="toFinisherBtn">Core Finisher →</button>`;

  container.innerHTML = html;
  _attachWorkoutEvents(container, totalSets);
  _startWorkoutHeaderTick(container);
  resumeRestIfActive(
    (r, p) => _updateRestBanner(container, r, p),
    () => container.querySelector('#restTimerBanner')?.classList.add('hidden')
  );
}

function _renderSetRows(ex, side, autofill) {
  let rows = '';
  for (let i = 0; i < ex.sets; i++) {
    const key = `${ex.exerciseId}-${side}-${i}`;
    const done = completedSets.has(key);
    const prev = autofill ? _prevLabel(autofill, ex.type) : '';

    rows += `
      <div class="set-row ${done ? 'set-row--done' : ''}"
           data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${i}">
        <span class="set-num">Set ${i + 1}</span>
        ${_renderSetInputs(ex, i, side, autofill, done)}
        <button class="set-complete-btn ${done ? 'set-complete-btn--done' : ''}"
                data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${i}">
          ${done ? '✓' : '✓'}
        </button>
      </div>
      ${prev && i === 0 ? `<div class="set-prev">Last: ${prev}</div>` : ''}`;
  }
  return rows;
}

function _renderSetInputs(ex, setIdx, side, autofill, done) {
  const prevWeight = autofill?.weight || '';
  const prevReps   = autofill?.reps || ex.reps || '';

  if (ex.type === TYPE.WEIGHT) {
    return `
      <div class="weight-control">
        <button class="adj-btn" data-action="minus" data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}">−5</button>
        <input class="weight-input" type="number" step="2.5"
               value="${prevWeight}"
               data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}" data-field="weight"
               placeholder="lbs" ${done ? 'disabled' : ''}>
        <button class="adj-btn" data-action="plus" data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}">+5</button>
      </div>
      <input class="reps-input" type="number" min="0" max="999"
             value="${prevReps}"
             data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}" data-field="reps"
             placeholder="reps" ${done ? 'disabled' : ''}>`;
  }

  if (ex.type === TYPE.BODYWEIGHT) {
    return `<input class="reps-input reps-input--wide" type="number" min="0" max="999"
             value="${prevReps}"
             data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}" data-field="reps"
             placeholder="reps" ${done ? 'disabled' : ''}>`;
  }

  if (ex.type === TYPE.TIME) {
    const dur = ex.duration || EXERCISES[ex.exerciseId]?.defaultDuration || 30;
    return `<button class="timer-btn" data-duration="${dur}"
                    data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}">
              ▶ ${dur}s
            </button>`;
  }

  if (ex.type === TYPE.DISTANCE) {
    return `<span class="distance-label">${ex.distance || EXERCISES[ex.exerciseId]?.defaultDistance || 30}m</span>`;
  }

  if (ex.type === TYPE.BAND) {
    const prev = autofill?.bandColor || '';
    return `<select class="band-select"
                    data-exercise="${ex.exerciseId}" data-side="${side}" data-setidx="${setIdx}" data-field="bandColor">
              <option value="">Band color</option>
              ${BAND_COLORS.map(c => `<option value="${c}" ${c === prev ? 'selected' : ''}>${c}</option>`).join('')}
            </select>`;
  }

  if (ex.type === TYPE.PULLUP) {
    return _renderPullupSetInput(setIdx, side);
  }

  return '';
}

function _renderPullupSetInput(setIdx, side) {
  const mode = pullupState?.mode || 'assisted';
  if (mode === 'assisted') {
    return `<div class="weight-control">
      <button class="adj-btn" data-action="pullup-minus" data-setidx="${setIdx}" data-side="${side}">−5</button>
      <input class="weight-input" type="number" value="${pullupState?.assistWeight || 20}"
             data-exercise="pullup-progression" data-side="${side}" data-setidx="${setIdx}" data-field="assistWeight"
             placeholder="lbs assist">
      <button class="adj-btn" data-action="pullup-plus" data-setidx="${setIdx}" data-side="${side}">+5</button>
    </div>
    <input class="reps-input" type="number" value="" placeholder="reps"
           data-exercise="pullup-progression" data-side="${side}" data-setidx="${setIdx}" data-field="reps">`;
  }
  if (mode === 'weighted') {
    return `<div class="weight-control">
      <button class="adj-btn" data-action="pullup-minus" data-setidx="${setIdx}" data-side="${side}">−2.5</button>
      <input class="weight-input" type="number" value="${pullupState?.addedWeight || 0}"
             data-exercise="pullup-progression" data-side="${side}" data-setidx="${setIdx}" data-field="addedWeight"
             placeholder="+lbs">
      <button class="adj-btn" data-action="pullup-plus" data-setidx="${setIdx}" data-side="${side}">+2.5</button>
    </div>
    <input class="reps-input" type="number" value="" placeholder="reps"
           data-exercise="pullup-progression" data-side="${side}" data-setidx="${setIdx}" data-field="reps">`;
  }
  // bodyweight modes
  return `<input class="reps-input reps-input--wide" type="number" value="" placeholder="reps"
                 data-exercise="pullup-progression" data-side="${side}" data-setidx="${setIdx}" data-field="reps">`;
}

function _renderPullupControls() {
  const label = pullupTierLabel(pullupState || {});
  return `<div class="pullup-controls">
    <div class="pullup-tier">${label}</div>
    <div class="pullup-edit">
      <label>Current strict max:
        <input type="number" id="pullupStrictMax" value="${pullupState?.strictMax || 0}" min="0" max="50" style="width:60px">
        reps
      </label>
      <button class="btn btn--ghost btn--sm" id="updatePullupTier">Update Tier</button>
    </div>
  </div>`;
}

function _prevLabel(autofill, type) {
  if (type === TYPE.WEIGHT && autofill.weight) return `${autofill.weight} lbs × ${autofill.reps || '?'} reps`;
  if (type === TYPE.BODYWEIGHT && autofill.reps) return `${autofill.reps} reps`;
  if (type === TYPE.TIME && autofill.duration) return `${autofill.duration}s`;
  if (type === TYPE.BAND && autofill.bandColor) return autofill.bandColor;
  return '';
}

// ─── WORKOUT EVENT HANDLERS ──────────────────────────────────────────────────

function _attachWorkoutEvents(container, totalSets) {
  // ±5 buttons
  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('.adj-btn');
    if (btn) {
      const { action, exercise, side, setidx } = btn.dataset;
      const row = container.querySelector(
        `.set-row[data-exercise="${exercise}"][data-side="${side}"][data-setidx="${setidx}"]`
      );
      if (!row) return;

      if (action === 'minus' || action === 'plus') {
        const input = row.querySelector(`input[data-field="weight"]`);
        if (!input) return;
        const delta = action === 'plus' ? 5 : -5;
        input.value = Math.max(0, (parseFloat(input.value) || 0) + delta);
      }
      if (action === 'pullup-minus' || action === 'pullup-plus') {
        const field = pullupState?.mode === 'weighted' ? 'addedWeight' : 'assistWeight';
        const input = row.querySelector(`input[data-field="${field}"]`);
        if (!input) return;
        const delta = pullupState?.mode === 'weighted'
          ? (action === 'pullup-plus' ? 2.5 : -2.5)
          : (action === 'pullup-plus' ? 5 : -5);
        input.value = Math.max(0, (parseFloat(input.value) || 0) + delta);
      }
    }

    // Timer buttons
    const timerBtn = e.target.closest('.timer-btn');
    if (timerBtn) {
      const { duration, exercise, side, setidx } = timerBtn.dataset;
      timerBtn.textContent = `⏱ ${duration}s`;
      const { createCountdownTimer } = await import('../modules/timer.js');
      timerBtn.disabled = true;
      createCountdownTimer(parseInt(duration), (rem) => {
        timerBtn.textContent = `⏱ ${rem}s`;
      }, () => {
        timerBtn.textContent = `✓ Done`;
        _logSet(container, exercise, side, parseInt(setidx), { duration: parseInt(duration) }, totalSets);
      });
    }

    // Exercise info
    const infoBtn = e.target.closest('.exercise-name-btn');
    if (infoBtn) {
      const { renderModal } = await import('./exerciseDetail.js');
      renderModal(infoBtn.dataset.exercise);
    }

    // Plate calc
    const plateBtn = e.target.closest('.plate-btn');
    if (plateBtn) {
      const { exercise, side } = plateBtn.dataset;
      const row = container.querySelector(`.set-row[data-exercise="${exercise}"][data-side="${side}"][data-setidx="0"]`);
      const weight = parseFloat(row?.querySelector('input[data-field="weight"]')?.value) || 0;
      const barWeight = parseInt(localStorage.getItem('wa_bar_weight') || 15);
      _showToast(renderPlateCalc(weight, barWeight), 4000, true);
    }

    // Set complete
    const completeBtn = e.target.closest('.set-complete-btn');
    if (completeBtn) {
      const { exercise, side, setidx } = completeBtn.dataset;
      const idx = parseInt(setidx);
      const row = container.querySelector(
        `.set-row[data-exercise="${exercise}"][data-side="${side}"][data-setidx="${setidx}"]`
      );
      await _handleSetComplete(container, exercise, side, idx, row, totalSets);
    }

    // Pull-up tier update
    const updateTier = e.target.closest('#updatePullupTier');
    if (updateTier) {
      const strictMax = parseInt(container.querySelector('#pullupStrictMax')?.value || 0);
      const { getPullupMode } = await import('../modules/autofill.js');
      const mode = getPullupMode(strictMax);
      pullupState = { ...pullupState, strictMax, mode };
      _showToast(`Pull-up tier updated: ${mode.replace('-', ' ')}`);
    }

    // Rest timer banner controls
    const restAction = e.target.dataset.restAction;
    if (restAction === 'pause')  { pauseRestTimer(); }
    if (restAction === 'resume') { resumeRestTimer((r, p) => _updateRestBanner(container, r, p), () => container.querySelector('#restTimerBanner')?.classList.add('hidden')); }
    if (restAction === 'add15')  { addRestTime(15); }
    if (restAction === 'add30')  { addRestTime(30); }
    if (restAction === 'skip')   { skipRestTimer(); container.querySelector('#restTimerBanner')?.classList.add('hidden'); }

    // To finisher
    if (e.target.id === 'toFinisherBtn') {
      _showFinisherPhase(container);
    }
  });
}

async function _handleSetComplete(container, exerciseId, side, idx, row, totalSets) {
  const key = `${exerciseId}-${side}-${idx}`;
  if (completedSets.has(key)) return; // already done

  const ex = day.supersets.flatMap(ss => ss.exercises).find(e => e.exerciseId === exerciseId);
  const data = _collectSetData(row, ex);

  const newPRs = await _logSet(container, exerciseId, side, idx, data, totalSets);

  // Auto-start rest timer
  const ss = day.supersets.find(s => s.exercises.some(e => e.exerciseId === exerciseId));
  const restSec = ss?.restSeconds || 60;
  startRestTimer(restSec,
    (r, p) => _updateRestBanner(container, r, p),
    () => container.querySelector('#restTimerBanner')?.classList.add('hidden')
  );

  if (newPRs && newPRs.length) {
    newPRs.forEach(pr => _showToast(`🏆 PR: ${pr.label}`, 3000));
  }
}

function _collectSetData(row, ex) {
  const data = {};
  const getVal = (field) => {
    const el = row?.querySelector(`[data-field="${field}"]`);
    return el ? (el.type === 'number' ? parseFloat(el.value) || null : el.value || null) : null;
  };

  if (ex?.type === TYPE.WEIGHT) {
    data.weight = getVal('weight');
    data.reps = getVal('reps');
  } else if (ex?.type === TYPE.BODYWEIGHT) {
    data.reps = getVal('reps');
  } else if (ex?.type === TYPE.BAND) {
    data.bandColor = getVal('bandColor');
    data.reps = getVal('reps');
  } else if (ex?.type === TYPE.PULLUP) {
    data.reps = getVal('reps');
    data.assistWeight = getVal('assistWeight');
    data.addedWeight = getVal('addedWeight');
    data.pullupMode = pullupState?.mode;
  } else if (ex?.type === TYPE.DISTANCE) {
    data.distance = ex.distance || EXERCISES[ex.exerciseId]?.defaultDistance;
  }
  return data;
}

async function _logSet(container, exerciseId, side, setIdx, data, totalSets) {
  const key = `${exerciseId}-${side}-${setIdx}`;
  completedSets.add(key);

  await db.setLogs.add({
    sessionId: session.id,
    exerciseId,
    variationId: null,
    side: side || 'both',
    setNumber: setIdx,
    weight:    data.weight    || null,
    reps:      data.reps      || null,
    duration:  data.duration  || null,
    distance:  data.distance  || null,
    bandColor: data.bandColor || null,
    pullupMode: data.pullupMode || null,
    assistWeight: data.assistWeight || null,
    addedWeight:  data.addedWeight  || null,
    completed: true,
    timestamp: new Date(),
    isWarmup:  false,
    isFinisher: false,
  });

  // Update UI
  const row = container.querySelector(
    `.set-row[data-exercise="${exerciseId}"][data-side="${side}"][data-setidx="${setIdx}"]`
  );
  if (row) {
    row.classList.add('set-row--done');
    const btn = row.querySelector('.set-complete-btn');
    if (btn) btn.classList.add('set-complete-btn--done');
    row.querySelectorAll('input, select').forEach(el => el.disabled = true);
  }

  // Progress bar
  const done = completedSets.size;
  const pct = Math.round((done / totalSets) * 100);
  const bar = container.querySelector('.progress-bar');
  const label = container.querySelector('.progress-label');
  if (bar) bar.style.width = `${pct}%`;
  if (label) {
    const elapsed = getWorkoutElapsedSeconds();
    const remaining = totalSets - done;
    const avgSecPerSet = elapsed > 0 && done > 0 ? elapsed / done : 120;
    const estMin = Math.max(1, Math.round((remaining * avgSecPerSet) / 60));
    label.textContent = `${done} of ${totalSets} sets complete · ~${estMin} min remaining`;
  }

  return checkPRs(exerciseId, session.id, data);
}

// ─── REST TIMER BANNER ────────────────────────────────────────────────────────

function _updateRestBanner(container, remaining, paused) {
  const banner = container.querySelector('#restTimerBanner');
  if (!banner) return;
  banner.classList.remove('hidden');
  banner.innerHTML = `
    <div class="rest-timer__time ${remaining <= 10 ? 'rest-timer__time--urgent' : ''}">${formatSeconds(remaining)}</div>
    <div class="rest-timer__controls">
      ${paused
        ? `<button data-rest-action="resume">▶</button>`
        : `<button data-rest-action="pause">⏸</button>`}
      <button data-rest-action="add15">+15s</button>
      <button data-rest-action="add30">+30s</button>
      <button data-rest-action="skip">Skip</button>
    </div>`;
}

function _onRestDone() {
  _showToast('Rest complete — next set!', 2000);
}

// ─── FINISHER ─────────────────────────────────────────────────────────────────

function _showFinisherPhase(container) {
  phase = 'finisher';
  let finisherChecked = new Set();

  const elapsed = formatSeconds(getWorkoutElapsedSeconds());

  container.innerHTML = `
    <div class="workout-header" id="workoutHeader">
      <div class="workout-timer" id="workoutTimer">${elapsed}</div>
      <div class="workout-title">Core Finisher</div>
    </div>
    <div class="warmup-list card">
      ${FINISHER.map((item, i) => `
        <label class="checklist-item" data-idx="${i}">
          <input type="checkbox" class="checklist-cb" data-idx="${i}">
          <div class="checklist-content">
            <span class="checklist-name">${item.label}</span>
            <span class="checklist-note">${item.note}</span>
          </div>
          <span class="checklist-check">✓</span>
        </label>
      `).join('')}
    </div>
    <button class="btn btn--primary btn--full" id="toCompleteBtn" disabled>
      Finish Workout →
    </button>`;

  const finishBtn = container.querySelector('#toCompleteBtn');
  container.querySelectorAll('.checklist-cb').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) finisherChecked.add(cb.dataset.idx);
      else finisherChecked.delete(cb.dataset.idx);
      finishBtn.disabled = finisherChecked.size < FINISHER.length;
      cb.closest('.checklist-item').classList.toggle('checklist-item--done', cb.checked);
    });
  });

  finishBtn.addEventListener('click', () => _showCompletePhase(container));
  _startWorkoutHeaderTick(container);
}

// ─── SESSION COMPLETE ─────────────────────────────────────────────────────────

async function _showCompletePhase(container) {
  phase = 'complete';
  stopRestTimer();

  const elapsed = getWorkoutElapsedSeconds();
  const elapsedMin = Math.round(elapsed / 60);

  progressionSuggestions = await checkAutoProgression(session.id, day);

  container.innerHTML = `
    <div class="view-header"><h1>Workout Complete! 💪</h1></div>
    <div class="complete-stats card">
      <div class="stat-row"><span>Duration</span><strong>${elapsedMin} min</strong></div>
      <div class="stat-row"><span>Day</span><strong>Day ${day.dayNumber} — ${day.name}</strong></div>
    </div>

    <form class="complete-form" id="completeForm">
      <div class="form-group">
        <label class="form-label">Bodyweight (lbs, optional)</label>
        <input class="form-input" type="number" step="0.1" id="bwInput" placeholder="e.g. 165.5">
      </div>

      <div class="form-group">
        <label class="form-label">Session RPE (1–10)</label>
        <div class="rpe-row">
          ${[1,2,3,4,5,6,7,8,9,10].map(v => `
            <label class="rpe-label">
              <input type="radio" name="rpe" value="${v}">
              <span class="rpe-btn">${v}</span>
            </label>`).join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Any issues? (select all that apply)</label>
        <div class="injury-grid">
          ${['None','Foot','Ankle','Calf','Knee','Hip','Back','Other'].map(loc => `
            <label class="injury-label">
              <input type="checkbox" name="injury" value="${loc}" ${loc==='None'?'checked':''}>
              <span>${loc}</span>
            </label>`).join('')}
        </div>
        <div id="injuryDetail" class="hidden">
          <label class="form-label">Severity (1–5)</label>
          <div class="rating-stars">
            ${[1,2,3,4,5].map(v => `
              <label class="star-label">
                <input type="radio" name="injurySeverity" value="${v}">
                <span class="star">${v}</span>
              </label>`).join('')}
          </div>
          <input class="form-input" type="text" id="injuryNotes" placeholder="Notes...">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Session notes (optional)</label>
        <textarea class="form-input" id="sessionNotes" rows="3" placeholder="How did it feel? What went well?"></textarea>
      </div>

      ${progressionSuggestions.length ? `
        <div class="progression-suggestions card">
          <h3>Auto-Progression Suggestions</h3>
          ${progressionSuggestions.map((s, i) => `
            <div class="progression-item">
              <span>${EXERCISES[s.exerciseId]?.name}: ${s.currentWeight} → ${s.suggestedWeight} lbs?</span>
              <label><input type="radio" name="prog_${i}" value="accept" checked> Accept</label>
              <label><input type="radio" name="prog_${i}" value="decline"> Decline</label>
            </div>`).join('')}
        </div>` : ''}

      <button type="submit" class="btn btn--primary btn--full">Save & Finish</button>
    </form>`;

  // Show injury detail when non-None selected
  const noneBox = container.querySelector('input[name="injury"][value="None"]');
  container.querySelectorAll('input[name="injury"]').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.value !== 'None' && cb.checked) noneBox.checked = false;
      if (cb.value === 'None' && cb.checked) {
        container.querySelectorAll('input[name="injury"]').forEach(x => {
          if (x.value !== 'None') x.checked = false;
        });
      }
      const hasInjury = !noneBox.checked;
      container.querySelector('#injuryDetail').classList.toggle('hidden', !hasInjury);
    });
  });

  container.querySelector('#completeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await _saveSession(container);
  });
}

async function _saveSession(container) {
  const rpe = parseInt(container.querySelector('input[name="rpe"]:checked')?.value);
  const notes = container.querySelector('#sessionNotes').value.trim();
  const bw = parseFloat(container.querySelector('#bwInput').value) || null;
  const endTime = new Date();

  await db.sessions.update(session.id, {
    status: 'completed',
    endTime,
    rpe: rpe || null,
    notes,
    bodyweight: bw,
  });

  if (bw) {
    await db.bodyweight.add({ date: endTime, weight: bw });
  }

  // Injuries
  const injuryBoxes = [...container.querySelectorAll('input[name="injury"]:checked')];
  const locations = injuryBoxes.map(b => b.value).filter(v => v !== 'None');
  if (locations.length) {
    const severity = parseInt(container.querySelector('input[name="injurySeverity"]:checked')?.value) || 1;
    const injuryNotes = container.querySelector('#injuryNotes')?.value.trim() || '';
    for (const location of locations) {
      await db.injuries.add({ sessionId: session.id, date: endTime, location, severity, notes: injuryNotes });
    }
  }

  // Pull-up state save
  if (pullupState) {
    const strictMax = parseInt(container.querySelector('#pullupStrictMax')?.value || pullupState.strictMax || 0);
    await savePullupState(session.id, { ...pullupState, strictMax });
  }

  stopWorkoutTimer();

  _showToast('Workout saved! 🎉', 3000);
  setTimeout(() => {
    window.location.hash = '#/';
  }, 1500);
}

// ─── WORKOUT HEADER TIMER ─────────────────────────────────────────────────────

function _startWorkoutHeaderTick(container) {
  function tick() {
    const el = container.querySelector('#workoutTimer');
    if (!el || !document.contains(el)) return;
    el.textContent = formatSeconds(getWorkoutElapsedSeconds());
    requestAnimationFrame(tick);
  }
  tick();
}

function _updateWorkoutHeader() {
  const el = document.querySelector('#workoutTimer');
  if (el) el.textContent = formatSeconds(getWorkoutElapsedSeconds());
}

// ─── TOAST ────────────────────────────────────────────────────────────────────

function _showToast(html, duration = 2500, isHtml = false) {
  let toast = document.getElementById('wa-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'wa-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  if (isHtml) toast.innerHTML = html;
  else toast.textContent = html;
  toast.classList.add('toast--visible');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove('toast--visible'), duration);
}
