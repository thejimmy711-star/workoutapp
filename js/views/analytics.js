/* global Chart */
import db from '../db.js';
import EXERCISES from '../data/exercises.js';

export async function render(container) {
  container.innerHTML = `
    <div class="view-header"><h1>Analytics</h1></div>
    <div class="analytics">

      <div class="card">
        <h2>Strength Progress</h2>
        <label class="form-label">Exercise</label>
        <select id="strengthExSelect" class="form-input">
          ${Object.values(EXERCISES)
            .filter(e => e.type === 'weight')
            .map(e => `<option value="${e.id}">${e.name}</option>`)
            .join('')}
        </select>
        <canvas id="strengthChart" height="200"></canvas>
      </div>

      <div class="card">
        <h2>Weekly Volume (sets)</h2>
        <canvas id="volumeChart" height="150"></canvas>
      </div>

      <div class="card">
        <h2>Workout Frequency</h2>
        <canvas id="freqChart" height="120"></canvas>
      </div>

      <div class="card">
        <h2>Recovery Score Trend</h2>
        <canvas id="recoveryChart" height="150"></canvas>
      </div>

      <div class="card">
        <h2>RPE Trend</h2>
        <canvas id="rpeChart" height="150"></canvas>
      </div>

      <div class="card">
        <h2>Session Duration (min)</h2>
        <canvas id="durationChart" height="150"></canvas>
      </div>

      <div class="card">
        <h2>Bodyweight</h2>
        <canvas id="bwChart" height="150"></canvas>
      </div>
    </div>`;

  const [sessions, recovery, bodyweight] = await Promise.all([
    db.sessions.where('status').equals('completed').sortBy('startTime'),
    db.recovery.orderBy('date').toArray(),
    db.bodyweight.orderBy('date').toArray(),
  ]);

  _renderStrengthChart(container, container.querySelector('#strengthExSelect').value);
  _renderVolumeChart(container, sessions);
  _renderFreqChart(container, sessions);
  _renderRecoveryChart(container, recovery);
  _renderRPEChart(container, sessions);
  _renderDurationChart(container, sessions);
  _renderBWChart(container, bodyweight);

  container.querySelector('#strengthExSelect').addEventListener('change', (e) => {
    _renderStrengthChart(container, e.target.value);
  });
}

async function _renderStrengthChart(container, exerciseId) {
  const logs = await db.setLogs
    .where('exerciseId').equals(exerciseId)
    .filter(l => l.completed && l.weight && l.reps)
    .sortBy('timestamp');

  // Best set per session (max volume)
  const byDate = {};
  for (const l of logs) {
    const date = new Date(l.timestamp).toLocaleDateString();
    if (!byDate[date] || (l.weight * l.reps) > (byDate[date].weight * byDate[date].reps)) {
      byDate[date] = l;
    }
  }

  const labels = Object.keys(byDate);
  const weights = labels.map(d => byDate[d].weight);

  _drawChart(container, 'strengthChart', {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Best Weight (lbs)',
        data: weights,
        borderColor: '#4f8ef7',
        backgroundColor: 'rgba(79,142,247,0.15)',
        tension: 0.3,
        fill: true,
      }],
    },
  });
}

async function _renderVolumeChart(container, sessions) {
  // Group by week
  const weeks = {};
  for (const s of sessions) {
    const d = new Date(s.startTime);
    const week = _weekLabel(d);
    const logs = await db.setLogs.where('sessionId').equals(s.id).filter(l => l.completed).count();
    weeks[week] = (weeks[week] || 0) + logs;
  }
  const labels = Object.keys(weeks).slice(-12);
  const data   = labels.map(w => weeks[w]);

  _drawChart(container, 'volumeChart', {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Sets', data, backgroundColor: '#4f8ef7' }],
    },
  });
}

function _renderFreqChart(container, sessions) {
  const months = {};
  for (const s of sessions) {
    const key = new Date(s.startTime).toLocaleDateString('default', { month: 'short', year: '2-digit' });
    months[key] = (months[key] || 0) + 1;
  }
  const labels = Object.keys(months).slice(-12);
  const data   = labels.map(m => months[m]);

  _drawChart(container, 'freqChart', {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Workouts', data, backgroundColor: '#22c55e' }],
    },
  });
}

function _renderRecoveryChart(container, recovery) {
  const labels = recovery.map(r => new Date(r.date).toLocaleDateString());
  const data   = recovery.map(r => r.score);

  _drawChart(container, 'recoveryChart', {
    type: 'line',
    data: {
      labels: labels.slice(-20),
      datasets: [{
        label: 'Recovery Score',
        data: data.slice(-20),
        borderColor: '#22c55e',
        tension: 0.3,
        fill: false,
      }],
    },
  });
}

function _renderRPEChart(container, sessions) {
  const withRPE = sessions.filter(s => s.rpe);
  const labels  = withRPE.map(s => new Date(s.startTime).toLocaleDateString());
  const data    = withRPE.map(s => s.rpe);

  _drawChart(container, 'rpeChart', {
    type: 'line',
    data: {
      labels: labels.slice(-20),
      datasets: [{
        label: 'RPE',
        data: data.slice(-20),
        borderColor: '#f59e0b',
        tension: 0.3,
        fill: false,
      }],
    },
    options: { scales: { y: { min: 1, max: 10 } } },
  });
}

function _renderDurationChart(container, sessions) {
  const withDur = sessions.filter(s => s.endTime);
  const labels  = withDur.map(s => new Date(s.startTime).toLocaleDateString());
  const data    = withDur.map(s => Math.round((new Date(s.endTime) - new Date(s.startTime)) / 60000));

  _drawChart(container, 'durationChart', {
    type: 'bar',
    data: {
      labels: labels.slice(-20),
      datasets: [{ label: 'Minutes', data: data.slice(-20), backgroundColor: '#a78bfa' }],
    },
  });
}

function _renderBWChart(container, bodyweight) {
  const labels = bodyweight.map(b => new Date(b.date).toLocaleDateString());
  const data   = bodyweight.map(b => b.weight);

  _drawChart(container, 'bwChart', {
    type: 'line',
    data: {
      labels: labels.slice(-30),
      datasets: [{
        label: 'Weight (lbs)',
        data: data.slice(-30),
        borderColor: '#f87171',
        tension: 0.3,
        fill: false,
      }],
    },
  });
}

const chartInstances = {};

function _drawChart(container, canvasId, config) {
  const canvas = container.querySelector(`#${canvasId}`);
  if (!canvas) return;
  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }
  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#e5e7eb' : '#374151';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';

  const defaults = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: { legend: { labels: { color: textColor } } },
    scales: {
      x: { ticks: { color: textColor, maxTicksLimit: 8 }, grid: { color: gridColor } },
      y: { ticks: { color: textColor }, grid: { color: gridColor } },
    },
  };

  chartInstances[canvasId] = new Chart(canvas, {
    ...config,
    options: _merge(defaults, config.options || {}),
  });
}

function _weekLabel(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  return d.toLocaleDateString('default', { month: 'short', day: 'numeric' });
}

function _merge(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      _merge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}
