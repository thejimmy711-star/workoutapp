// Plate calculator for Smith Machine movements.
// Given a target weight and bar weight, returns optimal plate combination per side.

const PLATES = [45, 35, 25, 10, 5, 2.5];

export function calcPlates(targetWeight, barWeight = 15) {
  const perSide = (targetWeight - barWeight) / 2;
  if (perSide < 0) return { error: `Target is less than bar weight (${barWeight} lbs)`, plates: [] };
  if (perSide === 0) return { plates: [], total: barWeight, perSide: 0 };

  const result = [];
  let remaining = perSide;

  for (const plate of PLATES) {
    while (remaining >= plate) {
      result.push(plate);
      remaining -= plate;
    }
  }

  // remaining should be ~0; if not, target isn't achievable exactly
  const achieved = barWeight + result.reduce((a, b) => a + b, 0) * 2;

  return {
    plates: result,   // per side
    total: achieved,
    perSide: result.reduce((a, b) => a + b, 0),
    impossible: remaining > 0.01,
  };
}

export function formatPlates(plates) {
  if (!plates || plates.length === 0) return 'Bar only';
  const counts = {};
  for (const p of plates) {
    counts[p] = (counts[p] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([p, n]) => n > 1 ? `${n}×${p}` : `${p}`)
    .join(' + ');
}

export function renderPlateCalc(targetWeight, barWeight = 15) {
  const result = calcPlates(targetWeight, barWeight);
  if (result.error) return `<span class="plate-error">${result.error}</span>`;
  if (result.impossible) {
    return `<span class="plate-warn">Can't hit exactly — closest: ${result.total} lbs</span>
            <span class="plate-detail">Each side: ${formatPlates(result.plates)}</span>`;
  }
  return `<span class="plate-total">${result.total} lbs</span>
          <span class="plate-detail">Each side: ${formatPlates(result.plates)}</span>`;
}
