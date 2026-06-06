# WorkoutApp

Strength training companion for ultramarathon runners. Mobile-first PWA. Fully offline.

## Features

- 4-day program (Lower Posterior / Upper Push / Lower Single-Leg / Upper Pull) with warm-up and core finisher
- Superset tracking with auto-starting rest timers
- Weight autofill from last session with ±5 lbs one-tap adjustment
- Unilateral (per-side) tracking for split squats, lunges, step-ups, calf raises, carries, etc.
- Pull-up auto-progression (assisted → bodyweight → weighted)
- Time-based exercises (planks, carries) with countdown timers
- Band color tracking for banded exercises
- PR detection with instant toast notification
- Auto-progression suggestions after complete sessions
- Deload detection based on recovery + RPE trends
- Recovery check-in before each session (sleep, energy, leg freshness)
- Injury tracking post-session
- RPE logging
- Bodyweight tracking
- Race calendar with countdown
- Full analytics dashboard with Chart.js graphs
- Plate calculator for Smith Machine movements
- Exercise detail pages with instructions, cues, mistakes, substitutions
- Personal notes per exercise
- Session history
- JSON and CSV export/import
- Dark mode (system default or manual)
- Installable PWA — add to home screen for app-like experience

## Stack

- Vanilla JS (ES modules)
- CSS custom properties, mobile-first
- IndexedDB via [Dexie.js](https://dexie.org) (vendored locally)
- [Chart.js](https://chartjs.org) for analytics (vendored locally)
- Service worker for full offline capability

## Setup

No build step required.

**Option 1 — Local dev server**
```bash
npx serve .
# or
python3 -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

**Option 2 — Deploy to Vercel / Netlify**
Push to GitHub, connect repo. No build config needed — it's all static files.

**Install as PWA on iPhone**
1. Open in Safari
2. Tap the Share icon → "Add to Home Screen"
3. Tap Add

## Data

All data is stored in IndexedDB on-device. Nothing leaves your phone.

Use Settings → Export JSON to create backups. Import JSON to restore on a new device.

## Architecture notes

The data schema stores a `templateSnapshot` on every session so historical sessions render correctly even if the workout template changes later. Set logs reference `parentExerciseId` (not the substitution) so progression history stays unified across variations. Timer state is persisted to `localStorage` using end-timestamps (not interval decrements) so the rest timer survives navigation, backgrounding, and page reload.

Firebase sync can be added later: the session/setLog schema maps directly to Firestore documents without structural changes.
