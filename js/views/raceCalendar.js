import db from '../db.js';

export async function render(container) {
  const races = await db.races.orderBy('date').toArray();

  container.innerHTML = `
    <div class="view-header"><h1>Race Calendar</h1></div>

    <div class="race-section">
      <button class="btn btn--primary" id="addRaceBtn">+ Add Race</button>

      <div id="raceForm" class="card hidden" style="margin-top:1rem">
        <h2>New Race</h2>
        <form id="raceFormEl">
          <div class="form-group">
            <label class="form-label">Race Name</label>
            <input class="form-input" type="text" id="raceName" placeholder="New River 100" required>
          </div>
          <div class="form-group">
            <label class="form-label">Distance</label>
            <input class="form-input" type="text" id="raceDistance" placeholder="100 Miles" required>
          </div>
          <div class="form-group">
            <label class="form-label">Date</label>
            <input class="form-input" type="date" id="raceDate" required>
          </div>
          <div class="form-group">
            <label class="form-label">Goal</label>
            <input class="form-input" type="text" id="raceGoal" placeholder="Sub-24 Hours">
          </div>
          <button type="submit" class="btn btn--primary">Save Race</button>
          <button type="button" class="btn btn--ghost" id="cancelRaceBtn">Cancel</button>
        </form>
      </div>

      <div class="race-list" id="raceList">
        ${races.length === 0
          ? '<p class="empty-state">No races scheduled. Add your first race.</p>'
          : races.map(r => _raceCard(r)).join('')}
      </div>
    </div>`;

  const form    = container.querySelector('#raceForm');
  const addBtn  = container.querySelector('#addRaceBtn');
  const cancelBtn = container.querySelector('#cancelRaceBtn');

  addBtn.addEventListener('click', () => {
    form.classList.toggle('hidden');
    addBtn.textContent = form.classList.contains('hidden') ? '+ Add Race' : '✕ Cancel';
  });

  cancelBtn.addEventListener('click', () => {
    form.classList.add('hidden');
    addBtn.textContent = '+ Add Race';
  });

  container.querySelector('#raceFormEl').addEventListener('submit', async (e) => {
    e.preventDefault();
    const race = {
      name:     container.querySelector('#raceName').value.trim(),
      distance: container.querySelector('#raceDistance').value.trim(),
      date:     new Date(container.querySelector('#raceDate').value),
      goal:     container.querySelector('#raceGoal').value.trim(),
    };
    await db.races.add(race);
    form.classList.add('hidden');
    addBtn.textContent = '+ Add Race';
    render(container);
  });

  container.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('.race-delete-btn');
    if (delBtn) {
      if (!confirm('Delete this race?')) return;
      await db.races.delete(parseInt(delBtn.dataset.id));
      render(container);
    }
  });
}

function _raceCard(race) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const raceDate = new Date(race.date); raceDate.setHours(0, 0, 0, 0);
  const days = Math.max(0, Math.round((raceDate - today) / 86400000));
  const past = raceDate < today;

  return `
    <div class="race-card ${past ? 'race-card--past' : ''}">
      <div class="race-card__header">
        <div class="race-card__name">${race.name}</div>
        <button class="race-delete-btn btn btn--ghost btn--sm" data-id="${race.id}">✕</button>
      </div>
      <div class="race-card__detail">${race.distance}</div>
      <div class="race-card__date">${new Date(race.date).toLocaleDateString('default', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
      ${race.goal ? `<div class="race-card__goal">Goal: ${race.goal}</div>` : ''}
      ${past
        ? `<div class="race-card__countdown race-card__countdown--past">Race day passed</div>`
        : `<div class="race-card__countdown"><strong>${days}</strong> days away</div>`}
    </div>`;
}
