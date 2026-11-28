/* StepCard: one step at a time, diagram first. Back/Next buttons, swipe,
 * arrow keys, a progress bar, a replay button for animated steps, and a
 * Symbols legend. Lessons (see lessons.js) supply steps as
 * { svg, caption, why? } and an optional `done` celebration line.
 */
const StepCard = (() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function mount(root, { title, steps, done }) {
    let i = 0;
    root.classList.add('stepcard');
    root.innerHTML = `
      <div class="sc-head">
        <span class="sc-count" aria-live="polite"></span>
        <span class="sc-tools">
          <button type="button" class="link small sc-replay" hidden>Replay</button>
          <button type="button" class="link small sc-legend">Symbols</button>
        </span>
      </div>
      <div class="sc-figure" tabindex="0" aria-roledescription="step diagram"></div>
      <p class="sc-caption"></p>
      <p class="sc-why"></p>
      <p class="sc-done" hidden></p>
      <div class="sc-progress" aria-hidden="true">${steps.map(() => '<span></span>').join('')}</div>
      <div class="sc-nav">
        <button type="button" class="sc-back">← Back</button>
        <button type="button" class="primary sc-next">Next step →</button>
      </div>`;
    const q = (s) => root.querySelector(s);
    const fig = q('.sc-figure');

    function show(n, { focus } = {}) {
      i = Math.max(0, Math.min(steps.length - 1, n));
      const s = steps[i];
      fig.innerHTML = s.svg;
      q('.sc-count').textContent = `${title ? title + ' · ' : ''}Step ${i + 1} of ${steps.length}`;
      q('.sc-caption').textContent = s.caption;
      q('.sc-why').innerHTML = s.why ? `<span>Why this matters:</span> ${esc(s.why)}` : '';
      q('.sc-why').hidden = !s.why;
      const last = i === steps.length - 1;
      q('.sc-done').hidden = !(last && done);
      q('.sc-done').textContent = last && done ? done : '';
      q('.sc-replay').hidden = !s.svg.includes('dg-anim') && !s.svg.includes('dg-reveal');
      q('.sc-back').disabled = i === 0;
      q('.sc-next').textContent = last ? 'Start again ↺' : 'Next step →';
      [...q('.sc-progress').children].forEach((el, k) => el.className = k < i ? 'past' : k === i ? 'now' : '');
      if (focus) fig.focus({ preventScroll: true });
    }
    const next = () => show(i === steps.length - 1 ? 0 : i + 1);
    const back = () => show(i - 1);

    q('.sc-next').onclick = next;
    q('.sc-back').onclick = back;
    q('.sc-replay').onclick = () => { fig.innerHTML = steps[i].svg; };
    q('.sc-legend').onclick = openLegend;
    root.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (i < steps.length - 1) show(i + 1, { focus: true }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1, { focus: true }); }
    });
    // Swipe: a mostly horizontal drag of 40px or more on the diagram.
    let sx = null, sy = 0;
    fig.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    fig.addEventListener('pointerup', (e) => {
      if (sx == null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? (i < steps.length - 1 && show(i + 1)) : back());
    });
    fig.style.touchAction = 'pan-y';
    show(0);
  }

  /* ---------- Legend ---------- */

  function legendItems() {
    const D = DG;
    const box = (body, alt) => `<svg class="dg dg-legend-icon" viewBox="0 0 64 32" role="img" aria-label="${esc(alt)}">${body}</svg>`;
    return [
      [box(D.fabric(D.rect(6, 4, 52, 24), 'right'), 'Hatched fabric swatch'), 'Right side of fabric', 'Warm fill with diagonal hatching'],
      [box(D.fabric(D.rect(6, 4, 52, 24), 'wrong'), 'Plain fabric swatch'), 'Wrong side of fabric', 'Pale, plain fill'],
      [box(D.fabric(D.rect(6, 4, 52, 24), 'interfacing'), 'Dotted swatch'), 'Interfacing', 'Dotted fill'],
      [box(D.ply(6, 58, 9, 'right'), 'Two-band strip'), 'Layer in cross-section', 'One band per face: hatched band is the right side'],
      [box(D.stitch('M4 16 H60'), 'Dashed line'), 'Stitching line', 'Dashed'],
      [box('<path class="dg-tack" d="M4 16 H60"/>', 'Long dashed line'), 'Tacking (temporary stitches)', 'Long dashes'],
      [box('<path class="dg-zz" d="M4 16 L10 8 L16 16 L22 8 L28 16 L34 8 L40 16 L46 8 L52 16 L58 8"/>', 'Zigzag line'), 'Zigzag, overlock or hand stitches', 'Drawn as the thread path'],
      [box('<path class="dg-paper" d="M8 4 H56 V28 H8 Z"/>', 'Dotted outline'), 'Pattern piece (paper)', 'Pale, with a dotted outline'],
      [box(D.cut('M4 16 H60'), 'Solid line'), 'Cut line or raw edge', 'Solid'],
      [box('<path class="dg-selvedge" d="M4 16 H60"/>' + D.cut('M4 16 H60'), 'Thick dotted edge'), 'Selvedge', 'Thick dotted edge'],
      [box(D.fold('M4 16 H60'), 'Dot-dash line'), 'Fold line', 'Dot-dash'],
      [box(D.grain(8, 20, 56, 20), 'Double-headed arrow'), 'Grainline', 'Double-headed arrow'],
      [box(D.arrow('M6 22 Q32 0 56 20'), 'Curved arrow'), 'Fold, turn or move', 'Arrow'],
      [box(D.arrow('M30 8 V28', { kind: 'press', iron: [16, 12] }), 'Iron with arrow'), 'Press', 'Arrow with an iron'],
      [box(D.notch(32, 10) + D.cut('M4 10 H60'), 'Small triangle on an edge'), 'Notch', 'Small solid triangle'],
      [box(D.pin(10, 16, 44), 'Pin'), 'Pin', 'Round head with a shaft'],
      [box(D.stitch('M4 16 H60', { hi: true }), 'Thick violet dashed line'), 'Working on this now', 'Violet and thicker than the rest'],
      [box(D.measure(8, 22, 56, 22, '1 cm'), 'Line with end ticks'), 'Measurement', 'Thin line with end ticks'],
    ];
  }
  function openLegend() {
    let dlg = document.getElementById('legend');
    if (!dlg) {
      document.body.insertAdjacentHTML('beforeend', `
        <dialog id="legend" aria-labelledby="legend-title">
          <div class="legend-head"><h2 id="legend-title">Diagram symbols</h2>
          <form method="dialog"><button class="link">Close</button></form></div>
          <ul class="legend-list">${legendItems().map(([icon, name, how]) => `
            <li>${icon}<span><strong>${esc(name)}</strong><br><span class="muted small">${esc(how)}</span></span></li>`).join('')}
          </ul>
        </dialog>`);
      dlg = document.getElementById('legend');
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    dlg.showModal();
  }

  return { mount, openLegend };
})();
