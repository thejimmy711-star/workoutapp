import db from '../db.js';
import { DAYS, getNextDayNumber, estimateSessionMinutes } from '../data/program.js';
import EXERCISES from '../data/exercises.js';
import { checkDeloadRecommendation } from '../modules/progression.js';

export async function render(container) {
  const [lastSession, streak, races, recentPRs, recoveryTrend, deload] = await Promise.all([
    db.sessions.where('status').equals('completed').reverse().limit(1).first(),
    _calcStreak(),
    db.races.orderBy('date').first(),
    db.prs.orderBy('date').reverse().limit(5).toArray(),
    _recentRecoveryScore(),
    checkDeloadRecommendation(),
  ]);

  const nextDayNum  = getNextDayNumber(lastSession?.dayNumber);
  const nextDay     = DAYS.find(d => d.dayNumber === nextDayNum);
  const raceCountdown = races ? _daysUntil(new Date(races.date)) : null;
  const lastSessionDate = lastSession ? _relDate(new Date(lastSession.startTime)) : 'No workouts yet';

  const [weeklyVol, monthlyFreq] = await Promise.all([_weeklyVolume(), _monthlyFrequency()]);

  container.innerHTML = `
    <div class="dashboard">
      <h1 class="dashboard__title">WorkoutApp</h1>

      ${deload ? `
        <div class="alert alert--warning">
          <strong>Consider a deload week.</strong>
          Average recovery ${deload.avgScore}/100 · RPE ${deload.avgRPE}/10 over last 4 sessions.
        </div>` : ''}

      <div class="dash-grid">

        <div class="dash-card dash-card--primary">
          <div class="dash-card__label">Next Workout</div>
          <div class="dash-card__value">Day ${nextDayNum}</div>
          <div class="dash-card__sub">${nextDay?.name}</div>
          <div class="dash-card__sub">~${estimateSessionMinutes(nextDay)} min</div>
          <a href="#/workout" class="btn btn--primary btn--sm" style="margin-top:0.75rem">Start →</a>
        </div>

        <div class="dash-card">
          <div class="dash-card__label">Recovery</div>
          <div class="dash-card__value ${_recoveryClass(recoveryTrend)}">${recoveryTrend ?? '—'}</div>
          <div class="dash-card__sub">/ 100</div>
        </div>

        <div class="dash-card">
          <div class="dash-card__label">Current Streak</div>
          <div class="dash-card__value">${streak.current}</div>
          <div class="dash-card__sub">workouts</div>
        </div>

        ${races ? `
          <div class="dash-card">
            <div class="dash-card__label">📍 ${races.name}</div>
            <div class="dash-card__value">${raceCountdown}</div>
            <div class="dash-card__sub">days away · ${races.distance}</div>
          </div>` : `
          <div class="dash-card dash-card--ghost">
            <div class="dash-card__label">Race</div>
            <a href="#/race" class="btn btn--ghost btn--sm">Add Race →</a>
          </div>`}

        <div class="dash-card">
          <div class="dash-card__label">Last Workout</div>
          <div class="dash-card__value dash-card__value--sm">${lastSessionDate}</div>
          ${lastSession ? `<div class="dash-card__sub">Day ${lastSession.dayNumber}</div>` : ''}
        </div>

        <div class="dash-card">
          <div class="dash-card__label">Weekly Volume</div>
          <div class="dash-card__value">${weeklyVol.sets}</div>
          <div class="dash-card__sub">sets this week</div>
        </div>

        <div class="dash-card">
          <div class="dash-card__label">Monthly Workouts</div>
          <div class="dash-card__value">${monthlyFreq}</div>
          <div class="dash-card__sub">this month</div>
        </div>

        <div class="dash-card">
          <div class="dash-card__label">Best Streak</div>
          <div class="dash-card__value">${streak.best}</div>
          <div class="dash-card__sub">workouts</div>
        </div>
      </div>

      ${recentPRs.length ? `
        <section class="dash-section">
          <h2 class="dash-section__title">Recent PRs 🏆</h2>
          <div class="pr-list">
            ${recentPRs.map(pr => {
              const ex = EXERCISES[pr.exerciseId];
              return `<div class="pr-item">
                <span class="pr-exercise">${ex?.name || pr.exerciseId}</span>
                <span class="pr-value">${_prLabel(pr)}</span>
                <span class="pr-date">${_relDate(new Date(pr.date))}</span>
              </div>`;
            }).join('')}
          </div>
        </section>` : ''}

      <section class="dash-section">
        <h2 class="dash-section__title">Recent Sessions</h2>
        ${await _recentSessions()}
      </section>
    </div>`;
}

async function _recentSessions() {
  const sessions = await db.sessions
    .where('status').equals('completed')
    .reverse().limit(5).sortBy('startTime');

  if (!sessions.length) return '<p class="empty-state">No sessions yet. Start your first workout!</p>';

  return `<div class="session-list">
    ${sessions.map(s => {
      const day = DAYS.find(d => d.dayNumber === s.dayNumber);
      const dur = s.endTime ? Math.round((new Date(s.endTime) - new Date(s.startTime)) / 60000) : null;
      return `
        <a href="#/history/${s.id}" class="session-item">
          <div class="session-item__day">Day ${s.dayNumber}</div>
          <div class="session-item__name">${day?.name || ''}</div>
          <div class="session-item__meta">
            ${_relDate(new Date(s.startTime))}
            ${dur ? ` · ${dur} min` : ''}
            ${s.rpe ? ` · RPE ${s.rpe}` : ''}
          </div>
        </a>`;
    }).join('')}
  </div>`;
}

async function _calcStreak() {
  const sessions = await db.sessions
    .where('status').equals('completed')
    .reverse().sortBy('startTime');

  if (!sessions.length) return { current: 0, best: 0 };

  let current = 0;
  let best    = 0;
  let streak  = 0;
  let prevDate = null;

  for (const s of [...sessions].reverse()) {
    const d = new Date(s.startTime);
    d.setHours(0, 0, 0, 0);
    if (!prevDate) {
      streak = 1;
    } else {
      const diff = (d - prevDate) / 86400000;
      if (diff <= 2) streak++;
      else streak = 1;
    }
    prevDate = d;
    if (streak > best) best = streak;
  }

  // Check if streak is still active (last session within 2 days)
  const lastDate = new Date(sessions[0].startTime);
  lastDate.setHours(0, 0, 0, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysSinceLast = (today - lastDate) / 86400000;
  current = daysSinceLast <= 2 ? streak : 0;

  return { current, best };
}

async function _recentRecoveryScore() {
  const recent = await db.recovery.orderBy('date').reverse().limit(3).toArray();
  if (!recent.length) return null;
  return Math.round(recent.reduce((a, b) => a + b.score, 0) / recent.length);
}

async function _weeklyVolume() {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const logs = await db.setLogs
    .where('timestamp').above(weekAgo)
    .filter(l => l.completed)
    .toArray();
  return { sets: logs.length };
}

async function _monthlyFrequency() {
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  return db.sessions
    .where('status').equals('completed')
    .filter(s => new Date(s.startTime) >= monthAgo)
    .count();
}

function _daysUntil(date) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(date); target.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((target - today) / 86400000));
}

function _relDate(date) {
  const now = new Date();
  const diff = Math.floor((now - date) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7)  return `${diff} days ago`;
  return date.toLocaleDateString();
}

function _prLabel(pr) {
  if (pr.type === 'weight')    return `${pr.value} lbs`;
  if (pr.type === 'reps')      return `${pr.value} reps`;
  if (pr.type === 'volume')    return `${pr.value} lbs vol`;
  if (pr.type === 'duration')  return `${pr.value}s`;
  if (pr.type === 'distance')  return `${pr.value}m`;
  return String(pr.value);
}

function _recoveryClass(score) {
  if (score === null) return '';
  if (score >= 70) return 'value--good';
  if (score >= 45) return 'value--ok';
  return 'value--warn';
}
