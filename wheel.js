// Reusable wheel: an inline SVG that rotates with a CSS transition.
//
// Angles are degrees clockwise. The pointer is fixed at the top, so slice i
// spans [i*s, (i+1)*s] in wheel coordinates (s = 360 / n) and the wheel must
// be rotated to -(index + offset) * s for the pointer to land inside slice i.

const WHEEL_LABEL_MAX = 13;
const WHEEL_COLORS = ['#e0573c', '#3c4f7a', '#7a3c6e', '#2f7a6a', '#b8862b', '#5b3c8f'];
const SVG_NS = 'http://www.w3.org/2000/svg';

// Pure: short text for a slice. Drops a trailing parenthetical, then truncates.
function shortLabel(name) {
  const trimmed = String(name).trim();
  let label = trimmed.replace(/\s*\([^)]*\)?\s*$/, '').trim();
  if (!label) label = trimmed;
  if (label.length > WHEEL_LABEL_MAX) label = label.slice(0, WHEEL_LABEL_MAX - 1).trimEnd() + '\u2026';
  return label;
}

// Pure: wheel rotation (rotation of the whole wheel, accumulated) for a landing.
// Always >= currentAngle + turns*360 and lands at slice `index`, `offset` (0-1) across it.
function wheelFinalAngle(currentAngle, index, offset, turns, count) {
  const slice = 360 / count;
  const base = (((-(index + offset) * slice) % 360) + 360) % 360;
  const curMod = ((currentAngle % 360) + 360) % 360;
  const delta = (base - curMod + 360) % 360;
  return currentAngle + delta + turns * 360;
}

function wheelFontSize(count) {
  if (count <= 6) return 11;
  if (count <= 8) return 10;
  if (count <= 10) return 8.5;
  return 7.5;
}

function svgEl(tag, attrs) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

function polar(r, deg) {
  const a = (deg * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
}

// createWheel(container) -> { setItems(items), spinTo(spin) -> Promise<boolean>, showAt(index, offset) }
// spinTo resolves true when the spin finished, false if it was superseded.
function createWheel(container) {
  container.textContent = '';
  container.classList.add('wheel-box');
  const svg = svgEl('svg', { viewBox: '-100 -100 200 200', class: 'wheel-svg', role: 'img', 'aria-label': 'Wheel' });
  const pointer = document.createElement('div');
  pointer.className = 'wheel-pointer';
  // The rotated SVG's corners would overflow the page and cause scrollbars: clip them to a circle.
  // The pointer is a sibling of the clip, so it is not cut off.
  const clip = document.createElement('div');
  clip.className = 'wheel-clip';
  clip.appendChild(svg);
  container.append(clip, pointer);

  let items = [];
  let angle = 0;
  let timer = null;
  let pending = null; // resolve fn of the running spin

  function applyAngle(deg, ms) {
    svg.style.transition = ms > 0 ? `transform ${ms}ms cubic-bezier(0.17, 0.67, 0.12, 0.99)` : 'none';
    void svg.getBoundingClientRect(); // flush so the transition setting applies before the new angle
    svg.style.transform = `rotate(${deg}deg)`;
  }

  function cancelSpin() {
    clearTimeout(timer);
    timer = null;
    if (pending) {
      pending(false);
      pending = null;
    }
  }

  function setItems(newItems) {
    cancelSpin();
    items = newItems.slice();
    angle = 0;
    svg.textContent = '';
    const n = items.length;
    const slice = 360 / n;
    const R = 94;
    const font = wheelFontSize(n);
    svg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: R + 3, fill: '#f2b441' }));
    items.forEach((name, i) => {
      const [x1, y1] = polar(R, i * slice);
      const [x2, y2] = polar(R, (i + 1) * slice);
      let color = WHEEL_COLORS[i % WHEEL_COLORS.length];
      if (i === n - 1 && i > 0 && color === WHEEL_COLORS[0]) color = WHEEL_COLORS[(i + 2) % WHEEL_COLORS.length];
      svg.appendChild(svgEl('path', {
        d: `M0 0 L${x1.toFixed(3)} ${y1.toFixed(3)} A${R} ${R} 0 0 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`,
        fill: color,
        stroke: '#1b1320',
        'stroke-width': 1,
      }));
      const text = svgEl('text', {
        x: R - 8,
        y: 0,
        transform: `rotate(${(i + 0.5) * slice - 90})`,
        'text-anchor': 'end',
        'dominant-baseline': 'central',
        fill: '#fff',
        'font-size': font,
        'font-weight': 600,
      });
      text.textContent = shortLabel(name);
      svg.appendChild(text);
    });
    svg.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 6, fill: '#1b1320' }));
    applyAngle(0, 0);
  }

  function showAt(index, offset) {
    cancelSpin();
    angle = wheelFinalAngle(0, index, offset, 0, items.length);
    applyAngle(angle, 0);
  }

  function spinTo({ index, offset, turns, durationMs }) {
    cancelSpin();
    angle = wheelFinalAngle(angle, index, offset, turns, items.length);
    applyAngle(angle, durationMs);
    return new Promise((resolve) => {
      pending = resolve;
      timer = setTimeout(() => {
        timer = null;
        pending = null;
        resolve(true);
      }, durationMs);
    });
  }

  return { setItems, spinTo, showAt };
}
