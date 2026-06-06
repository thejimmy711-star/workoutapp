import { search } from '../modules/search.js';
import EXERCISES from '../data/exercises.js';

export async function render(container) {
  container.innerHTML = `
    <div class="view-header"><h1>Search</h1></div>
    <div class="search-wrap">
      <input class="search-input" type="search" id="searchInput"
             placeholder="Search exercises, sessions, notes..." autofocus>
    </div>
    <div id="searchResults" class="search-results"></div>`;

  const input = container.querySelector('#searchInput');
  const results = container.querySelector('#searchResults');
  let debounce;

  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(async () => {
      const q = input.value.trim();
      if (!q) { results.innerHTML = ''; return; }
      const found = await search(q);
      results.innerHTML = _renderResults(found, q);
    }, 200);
  });
}

function _renderResults({ exercises, sessions, notes, prs }, q) {
  let html = '';

  if (exercises.length) {
    html += `<div class="search-section">
      <h2 class="search-section__title">Exercises</h2>
      ${exercises.map(ex => `
        <a href="#/exercise/${ex.id}" class="search-item">
          <div class="search-item__name">${_highlight(ex.name, q)}</div>
          <div class="search-item__sub">${ex.muscles.primary.join(', ')}</div>
        </a>`).join('')}
    </div>`;
  }

  if (sessions.length) {
    html += `<div class="search-section">
      <h2 class="search-section__title">Sessions</h2>
      ${sessions.map(s => `
        <a href="#/history/${s.id}" class="search-item">
          <div class="search-item__name">Day ${s.dayNumber} — ${new Date(s.startTime).toLocaleDateString()}</div>
          <div class="search-item__sub">${_highlight(s.notes || '', q)}</div>
        </a>`).join('')}
    </div>`;
  }

  if (notes.length) {
    html += `<div class="search-section">
      <h2 class="search-section__title">Notes</h2>
      ${notes.map(n => `
        <a href="#/exercise/${n.exerciseId}" class="search-item">
          <div class="search-item__name">${n.exerciseName}</div>
          <div class="search-item__sub">${_highlight(n.content, q)}</div>
        </a>`).join('')}
    </div>`;
  }

  if (prs.length) {
    html += `<div class="search-section">
      <h2 class="search-section__title">PRs</h2>
      ${prs.map(pr => {
        const ex = EXERCISES[pr.exerciseId];
        return `
          <a href="#/exercise/${pr.exerciseId}" class="search-item">
            <div class="search-item__name">${ex?.name || pr.exerciseId}</div>
            <div class="search-item__sub">${pr.type}: ${pr.value}</div>
          </a>`;
      }).join('')}
    </div>`;
  }

  if (!html) {
    html = `<p class="empty-state">No results for "${q}"</p>`;
  }

  return html;
}

function _highlight(text, q) {
  if (!q || !text) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>').slice(0, 120);
}
