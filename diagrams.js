/* Diagram building blocks. Each helper returns an SVG string in a 320×200
 * canvas. Colours come from CSS variables (see styles.css, "Diagrams"), so
 * every diagram follows the light/dark theme. Conventions are documented in
 * docs/voice-and-visuals.md: change the look here, not in individual lessons.
 */
const DG = (() => {
  'use strict';
  let uid = 0;
  const escA = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cls = (...c) => c.filter(Boolean).join(' ');

  // Shared patterns and arrowheads, inserted into the page once.
  const DEFS = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
      <pattern id="dg-pat-right" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" style="fill:var(--dg-right)"/>
        <line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--dg-hatch);stroke-width:1.6"/>
      </pattern>
      <pattern id="dg-pat-interfacing" width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" style="fill:var(--dg-wrong)"/>
        <circle cx="3" cy="3" r="0.9" style="fill:var(--dg-guide)"/>
      </pattern>
      <marker id="dg-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 Z" style="fill:var(--dg-guide)"/>
      </marker>
      <marker id="dg-head-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 Z" style="fill:var(--dg-stitch)"/>
      </marker>
      <marker id="dg-head-hi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 Z" style="fill:var(--dg-hi)"/>
      </marker>
    </defs></svg>`;
  function install() {
    if (document.getElementById('dg-pat-right')) return;
    document.body.insertAdjacentHTML('afterbegin', DEFS);
  }

  /* ---------- Canvas ---------- */

  // alt: what the picture shows, read aloud by screen readers.
  const svg = (alt, body, vb = '0 0 320 200') =>
    `<svg class="dg" viewBox="${vb}" role="img" aria-label="${escA(alt)}">${body}</svg>`;

  /* ---------- Fabric ---------- */

  // A flat piece of fabric. side: 'right' (hatched) | 'wrong' (plain) | 'interfacing' (dotted)
  // | 'flat' (plain tan, no hatching: use when which side is up doesn't matter, e.g. layout
  // and grain steps, where diagonal hatching could be misread as bias or grain direction).
  // flap: a folded layer lying on top (adds a soft shadow so it reads as raised).
  const fabric = (d, side = 'right', { hi, flap, extra = '' } = {}) =>
    `<path class="${cls('dg-fab', 'dg-' + side, hi && 'dg-hi-edge', flap && 'dg-flap')}" d="${d}" ${extra}/>`;
  const rect = (x, y, w, h) => `M${x} ${y} H${x + w} V${y + h} H${x} Z`;

  // A layer seen in cross-section: two bands, one per face. top: which face is on top.
  function ply(x1, x2, y, top = 'right', { hi, t = 7 } = {}) {
    const bottom = top === 'right' ? 'wrong' : 'right';
    return `<g class="${cls('dg-ply', hi && 'dg-hi-edge')}">
      <rect class="dg-fab dg-${top} dg-band" x="${x1}" y="${y}" width="${x2 - x1}" height="${t}"/>
      <rect class="dg-fab dg-${bottom} dg-band" x="${x1}" y="${y + t}" width="${x2 - x1}" height="${t}"/>
      <rect class="dg-ply-edge" x="${x1}" y="${y}" width="${x2 - x1}" height="${t * 2}"/></g>`;
  }

  /* ---------- Lines ---------- */

  // Stitching line (dashed). anim: draws itself in when the step appears.
  function stitch(d, { hi, anim } = {}) {
    const line = `<path class="${cls('dg-stitch', hi && 'dg-hi')}" d="${d}"`;
    if (!anim) return line + '/>';
    const id = 'dg-m' + (++uid);
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="200">
      <path class="dg-reveal" d="${d}" pathLength="1"/></mask>${line} mask="url(#${id})"/>`;
  }
  const cut = (d, { hi } = {}) => `<path class="${cls('dg-cut', hi && 'dg-hi')}" d="${d}"/>`;
  const fold = (d, { hi } = {}) => `<path class="${cls('dg-fold', hi && 'dg-hi')}" d="${d}"/>`;
  const guide = (d) => `<path class="dg-guideline" d="${d}"/>`;

  // Grainline: double-headed arrow with a label. The arrow tips land exactly on
  // (x1,y1) and (x2,y2), so measurements can start at those same points.
  // dg-head draws its tip 2 marker units past the path end (refX 8 of 10), scaled by
  // markerWidth/10 and the 1.5 stroke width: pull the path in by that much.
  const TIP = 2 * (7 / 10) * 1.5;
  function grain(x1, y1, x2, y2) {
    const r = Math.atan2(y2 - y1, x2 - x1), a = r * 180 / Math.PI;
    const dx = Math.cos(r) * TIP, dy = Math.sin(r) * TIP;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `<path class="dg-grain" d="M${x1 + dx} ${y1 + dy} L${x2 - dx} ${y2 - dy}" marker-start="url(#dg-head)" marker-end="url(#dg-head)"/>
      <text class="dg-label dg-small" transform="translate(${mx} ${my}) rotate(${a}) translate(0 -5)" text-anchor="middle">GRAIN</text>`;
  }

  // Direction arrow. kind: 'move' (fold, turn, place) | 'stitch' | 'press' (adds an iron at the tail).
  function arrow(d, { kind = 'move', hi, iron } = {}) {
    const head = hi ? 'dg-head-hi' : kind === 'move' ? 'dg-head' : 'dg-head-ink';
    let out = `<path class="${cls('dg-arrow', 'dg-arrow-' + kind, hi && 'dg-hi')}" d="${d}" marker-end="url(#${head})"/>`;
    if (kind === 'press' && iron) out += ironIcon(iron[0], iron[1]);
    return out;
  }
  // A small iron (soleplate down), centred at x,y.
  const ironIcon = (x, y) => `<g class="dg-iron" transform="translate(${x - 14} ${y - 9})">
      <path d="M2 16 C4 6 10 3 20 3 H27 V16 Z"/><path d="M12 3 C12 -2 24 -2 24 3" class="dg-iron-handle"/></g>`;

  /* ---------- Marks ---------- */

  // Notch: small solid triangle pointing into the fabric. angle in degrees (0 = pointing down).
  const notch = (x, y, angle = 0, { hi } = {}) =>
    `<path class="${cls('dg-notch', hi && 'dg-hi-fill')}" transform="translate(${x} ${y}) rotate(${angle})" d="M-4 -1 L4 -1 L0 7 Z"/>`;
  // Clip into a seam allowance (short solid line).
  const clip = (x1, y1, x2, y2, { hi } = {}) => `<path class="${cls('dg-cut', hi && 'dg-hi')}" d="M${x1} ${y1} L${x2} ${y2}"/>`;
  // Dressmaker's pin lying across the fabric: head at x,y.
  const pin = (x, y, len = 34, angle = 0) => `<g class="dg-pin" transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M0 0 H${len}"/><circle r="3.2"/></g>`;
  const dot = (x, y, { hi, bad } = {}) => `<circle class="${cls('dg-dot', hi && 'dg-hi-fill', bad && 'dg-bad-fill')}" cx="${x}" cy="${y}" r="3"/>`;

  /* ---------- Text ---------- */

  const label = (x, y, text, { anchor = 'start', small, hi } = {}) =>
    `<text class="${cls('dg-label', small && 'dg-small', hi && 'dg-hi-text')}" x="${x}" y="${y}" text-anchor="${anchor}">${escA(text)}</text>`;
  // Callout: dot on the thing, leader line, text at tx,ty.
  // bad: marks a mistake (used only inside the Mistake panel).
  function callout(x, y, tx, ty, text, { anchor, hi, bad } = {}) {
    const a = anchor || (tx < x ? 'end' : 'start');
    // Leader ends at the side of the text nearest the dot (width estimated at 6.6 per character).
    const w = String(text).length * 6.6;
    const [l, r] = a === 'end' ? [tx - w, tx] : a === 'middle' ? [tx - w / 2, tx + w / 2] : [tx, tx + w];
    const lx = a === 'middle' ? tx : x <= l ? l - 3 : x >= r ? r + 3 : tx;
    const ly = a === 'middle' || (x > l && x < r) ? (y < ty ? ty - 12 : ty + 4) : ty - 4;
    return `<path class="dg-leader" d="M${x} ${y} L${lx} ${ly}"/>${dot(x, y, { hi, bad })}${label(tx, ty, text, { anchor: a, hi })}`;
  }
  // Measurement: thin line with end ticks and a value. text '' draws no value (label it
  // separately). hi: this step's action (violet).
  function measure(x1, y1, x2, y2, text, { above = true, hi } = {}) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(a) * 4, ny = Math.cos(a) * 4;
    const deg = a * 180 / Math.PI;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `<g class="${cls('dg-measure', hi && 'dg-hi')}"><path d="M${x1} ${y1} L${x2} ${y2} M${x1 - nx} ${y1 - ny} L${x1 + nx} ${y1 + ny} M${x2 - nx} ${y2 - ny} L${x2 + nx} ${y2 + ny}"/>
      ${text === '' ? '</g>' : `<text class="dg-label dg-small" transform="translate(${mx} ${my}) rotate(${deg}) translate(0 ${above ? -6 : 13})" text-anchor="middle">${escA(text)}</text></g>`}`;
  }
  // Right-angle mark: a small square in the corner at (x,y), with legs of length s
  // along unit directions (ux,uy) and (vx,vy).
  const square = (x, y, ux, uy, vx, vy, s = 5, { hi } = {}) =>
    `<path class="${cls('dg-square', hi && 'dg-hi')}" d="M${x + vx * s} ${y + vy * s} L${x + vx * s + ux * s} ${y + vy * s + uy * s} L${x + ux * s} ${y + uy * s}"/>`;

  /* ---------- Groups ---------- */

  // Wrap parts in a highlight group ("working on this now").
  const highlight = (body) => `<g class="dg-hi-group">${body}</g>`;
  // Faded "before" state, e.g. fabric about to be trimmed away.
  const ghost = (body) => `<g class="dg-ghost">${body}</g>`;
  // Animate a group in. kind: 'fade' | 'drop' | 'flip' (mirror around x = ox) | 'pull'.
  const anim = (kind, body, { ox = 160, oy = 100 } = {}) =>
    `<g class="dg-anim dg-anim-${kind}" style="transform-origin:${ox}px ${oy}px">${body}</g>`;

  // Mistake vs correct, side by side (stacked on narrow screens).
  const compare = (mistake, correct, caption) => `
    <div class="dg-compare">
      <figure class="dg-panel dg-panel-bad"><figcaption><span aria-hidden="true">✕</span> Mistake</figcaption>${mistake}</figure>
      <figure class="dg-panel dg-panel-ok"><figcaption><span aria-hidden="true">✓</span> Correct</figcaption>${correct}</figure>
    </div>${caption ? `<p class="dg-compare-caption">${escA(caption)}</p>` : ''}`;

  /* ---------- Geometry helpers for curves ---------- */

  // Point and unit normal on a cubic Bézier at t.
  function bez(p, t) {
    const [a, b, c, d] = p, u = 1 - t;
    const x = u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0];
    const y = u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1];
    const dx = 3 * u * u * (b[0] - a[0]) + 6 * u * t * (c[0] - b[0]) + 3 * t * t * (d[0] - c[0]);
    const dy = 3 * u * u * (b[1] - a[1]) + 6 * u * t * (c[1] - b[1]) + 3 * t * t * (d[1] - c[1]);
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, nx: -dy / len, ny: dx / len, angle: Math.atan2(dy, dx) * 180 / Math.PI };
  }
  // A path parallel to a run of Bézier segments, offset by `off` along the normal,
  // between parameter t0 and t1 (t runs 0..n across n segments). wave adds ripples.
  function offsetPath(segs, off, t0 = 0, t1 = segs.length, { wave = 0, waves = 14 } = {}) {
    const pts = [];
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const T = t0 + (t1 - t0) * i / N;
      const s = Math.min(segs.length - 1, Math.floor(T));
      const q = bez(segs[s], T - s);
      const w = wave ? Math.sin(i / N * Math.PI * 2 * waves) * wave : 0;
      pts.push(`${(q.x + q.nx * (off + w)).toFixed(1)} ${(q.y + q.ny * (off + w)).toFixed(1)}`);
    }
    return 'M' + pts.join(' L');
  }
  const at = (segs, T) => { const s = Math.min(segs.length - 1, Math.floor(T)); return bez(segs[s], T - s); };

  return {
    install, svg, fabric, rect, ply, stitch, cut, fold, guide, grain, arrow, ironIcon, notch, clip, pin, dot,
    label, callout, measure, square, highlight, ghost, anim, compare, bez, at, offsetPath,
  };
})();
