/* StepCard: one step at a time, diagram first. Back/Next buttons, swipe,
 * arrow keys, a progress bar, a replay button for animated steps, and a
 * Symbols legend. Lessons (see lessons.js) supply steps as
 * { svg, caption, why?, plain? } and an optional `done` celebration line.
 * Beginner help (on by default) adds: the step in plain words (`plain`, from
 * lessons-plain.js), a "How to read this picture" key built from the symbols
 * the diagram actually uses, and tappable sewing words (glossary.js).
 * extra(i, el): optional; called on every step change with a container below
 * Back/Next (so its buttons aren't next to them), so the page can add its own per-step parts (the question box).
 * mount() returns { show(n) } to jump to a step.
 */
const StepCard = (() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const pref = (k, dflt) => { try { const v = localStorage.getItem(k); return v == null ? dflt : v === '1'; } catch { return dflt; } };
  const setPref = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* private mode */ } };
  const link = (t) => (typeof Glossary !== 'undefined' ? Glossary.linkify(t) : esc(t));

  function mount(root, { title, steps, done, extra }) {
    let i = 0;
    root.classList.add('stepcard');
    root.innerHTML = `
      <div class="sc-head">
        <span class="sc-count" aria-live="polite"></span>
        <span class="sc-tools">
          <button type="button" class="link small sc-beginner" aria-pressed="false"></button>
          <button type="button" class="link small sc-replay" hidden>Replay</button>
          <button type="button" class="link small sc-legend">Symbols</button>
        </span>
      </div>
      <div class="sc-figure" tabindex="0" aria-roledescription="step diagram"></div>
      <details class="sc-read"><summary>How to read this picture</summary><div class="sc-read-body"></div></details>
      <p class="sc-plain"></p>
      <p class="sc-caption"></p>
      <p class="sc-why"></p>
      <p class="sc-done" hidden></p>
      <div class="sc-progress" aria-hidden="true">${steps.map(() => '<span></span>').join('')}</div>
      <div class="sc-nav">
        <button type="button" class="sc-back">← Back</button>
        <button type="button" class="primary sc-next">Next step →</button>
      </div>
      <div class="sc-extra"></div>`;
    const q = (s) => root.querySelector(s);
    const fig = q('.sc-figure');

    function show(n, { focus } = {}) {
      i = Math.max(0, Math.min(steps.length - 1, n));
      const s = steps[i];
      fig.innerHTML = s.svg;
      q('.sc-count').textContent = `${title ? title + ' · ' : ''}Step ${i + 1} of ${steps.length}`;
      const beginner = pref('beginnerHelp', true);
      const b = q('.sc-beginner');
      b.textContent = `Beginner help: ${beginner ? 'on' : 'off'}`;
      b.setAttribute('aria-pressed', String(beginner));
      q('.sc-read').hidden = !beginner;
      if (beginner) q('.sc-read-body').innerHTML = readPicture(s.svg);
      const plain = beginner && s.plain;
      q('.sc-plain').hidden = !plain;
      q('.sc-plain').innerHTML = plain ? link(s.plain) : '';
      q('.sc-caption').classList.toggle('sc-caption-sub', !!plain);
      q('.sc-caption').innerHTML = (plain ? '<span class="sc-tag">In sewing-class words:</span> ' : '') + link(s.caption);
      q('.sc-why').innerHTML = s.why ? `<span>Why this matters:</span> ${esc(s.why)}` : '';
      q('.sc-why').hidden = !s.why;
      const last = i === steps.length - 1;
      q('.sc-done').hidden = !(last && done);
      q('.sc-done').textContent = last && done ? done : '';
      q('.sc-replay').hidden = !s.svg.includes('dg-anim') && !s.svg.includes('dg-reveal');
      q('.sc-back').disabled = i === 0;
      q('.sc-next').textContent = last ? 'Start again ↺' : 'Next step →';
      [...q('.sc-progress').children].forEach((el, k) => el.className = k < i ? 'past' : k === i ? 'now' : '');
      if (extra) extra(i, q('.sc-extra'));
      if (focus) fig.focus({ preventScroll: true });
    }
    const next = () => show(i === steps.length - 1 ? 0 : i + 1);
    const back = () => show(i - 1);

    q('.sc-next').onclick = next;
    q('.sc-back').onclick = back;
    q('.sc-replay').onclick = () => { fig.innerHTML = steps[i].svg; };
    q('.sc-legend').onclick = openLegend;
    q('.sc-beginner').onclick = () => { setPref('beginnerHelp', !pref('beginnerHelp', true)); show(i); };
    const read = q('.sc-read');
    read.open = pref('readPictureOpen', true);
    read.addEventListener('toggle', () => setPref('readPictureOpen', read.open));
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
    return { show: (n) => { show(n); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  }

  /* ---------- How to read this picture ---------- */

  // Each entry: [test on the diagram's SVG, icon, plain explanation]. Only the
  // symbols a step actually uses are listed, in this order.
  function readItems() {
    const D = DG;
    const box = (body) => `<svg class="dg sc-key-icon" viewBox="0 0 64 32" aria-hidden="true" focusable="false">${body}</svg>`;
    const has = (...c) => (svg) => c.some((k) => new RegExp(`class="(?:[^"]*\\s)?${k}(?=[\\s"])`).test(svg));
    return [
      [has('dg-hi', 'dg-hi-edge', 'dg-hi-fill', 'dg-hi-group', 'dg-hi-band', 'dg-measure-hi', 'dg-binding'), box(D.stitch('M4 16 H60', { hi: true })),
        '<strong>Purple</strong> = what you do in this step. Look here first.'],
      [has('dg-right'), box(D.fabric(D.rect(6, 4, 52, 24), 'right')),
        '<strong>Striped fabric</strong> = the good side (right side) is facing you.'],
      [has('dg-flat'), box(D.fabric(D.rect(6, 4, 52, 24), 'flat')),
        '<strong>Plain tan fabric</strong> = the fabric lying flat. Which side faces up doesn\'t matter in this step.'],
      [has('dg-wrong'), box(D.fabric(D.rect(6, 4, 52, 24), 'wrong')),
        '<strong>Plain pale fabric</strong> = the back (wrong side) is facing you.'],
      [has('dg-interfacing'), box(D.fabric(D.rect(6, 4, 52, 24), 'interfacing')),
        '<strong>Dotted fabric</strong> = interfacing, the extra stiffening layer.'],
      [has('dg-stitch'), box(D.stitch('M4 16 H60')),
        '<strong>Dashed line</strong> = sew here, or stitches already sewn.'],
      [has('dg-tack'), box('<path class="dg-tack" d="M4 16 H60"/>'),
        '<strong>Long dashes</strong> = temporary hand stitches (tacking) you pull out later.'],
      [has('dg-zz'), box('<path class="dg-zz" d="M4 16 L10 8 L16 16 L22 8 L28 16 L34 8 L40 16 L46 8 L52 16 L58 8"/>'),
        '<strong>Zigzag or looping line</strong> = the path the thread takes.'],
      [has('dg-thread'), box('<path class="dg-thread" d="M6 22 C20 4 40 30 58 10"/>'),
        '<strong>Thin wavy line</strong> = loose thread or thread ends.'],
      [has('dg-cut'), box(D.cut('M4 16 H60')),
        '<strong>Solid dark line</strong> = a cut edge, or where to cut.'],
      [has('dg-fold', 'dg-fold-tiny'), box(D.fold('M4 16 H60')),
        '<strong>Dot-dash line</strong> = a fold. Fold the fabric here.'],
      [has('dg-selvedge'), box('<path class="dg-selvedge" d="M4 16 H60"/>' + D.cut('M4 16 H60')),
        '<strong>Thick dotted edge</strong> = the selvedge, the factory edge that doesn\'t fray.'],
      [has('dg-paper'), box('<path class="dg-paper" d="M8 4 H56 V28 H8 Z"/>'),
        '<strong>Dotted outline</strong> = the paper pattern piece.'],
      [has('dg-grain'), box(D.grain(8, 20, 56, 20)),
        '<strong>Arrow marked GRAIN</strong> = keep it parallel to the selvedge.'],
      [has('dg-iron'), box(D.arrow('M30 8 V28', { kind: 'press', iron: [16, 12] })),
        '<strong>Iron</strong> = press here: put the iron down, hold, lift. Don\'t slide it.'],
      [has('dg-arrow-move', 'dg-arrow-stitch'), box(D.arrow('M6 22 Q32 0 56 20')),
        '<strong>Arrow</strong> = move, fold, turn or sew in this direction.'],
      [has('dg-pin'), box(D.pin(10, 16, 44)),
        '<strong>Line with a round head</strong> = a pin.'],
      [has('dg-notch'), box(D.notch(32, 10) + D.cut('M4 10 H60')),
        '<strong>Small dark triangle</strong> = a notch, a mark that shows which points line up.'],
      [has('dg-measure', 'dg-measure-hi'), box(D.measure(8, 22, 56, 22, '1 cm')),
        '<strong>Line with little end bars</strong> = a measurement.'],
      [has('dg-square'), box(D.square(20, 26, 0, -1, 1, 0, 8) + D.cut('M6 26 H58') + D.guide('M20 26 V4')),
        '<strong>Small square corner</strong> = a right angle. Measure straight across to the edge, not on a slant.'],
      [has('dg-ghost'), box('<g class="dg-ghost">' + D.fabric(D.rect(6, 4, 52, 24), 'right') + '</g>'),
        '<strong>Faded part</strong> = fabric you cut away, or how it was before.'],
      [has('dg-ham'), box('<ellipse class="dg-ham" cx="32" cy="18" rx="26" ry="10"/>'),
        '<strong>Rounded cushion shape</strong> = a tailor\'s ham for pressing curves.'],
      [has('dg-guideline'), box('<path class="dg-guideline" d="M4 16 H60"/>'),
        '<strong>Thin grey line</strong> = a guide line to sew along or line things up with. It isn\'t sewn.'],
    ];
  }
  function readPicture(svg) {
    const slice = /class="(?:[^"]*\s)?dg-ply(?=[\s"])/.test(svg);
    const view = slice
      ? '<p><strong>Side view, like a slice of cake.</strong> Imagine cutting straight through the fabric and looking at the cut from the side. Each thick bar is one layer of fabric: its striped half is the good side, its plain half is the back.</p>'
      : '<p><strong>Top view.</strong> The fabric is lying flat on the table and you\'re looking down at it.</p>';
    const items = readItems().filter(([test]) => test(svg))
      .map(([, icon, text]) => `<li>${icon}<span>${text}</span></li>`).join('');
    return view + (items ? `<ul class="sc-key">${items}</ul>` : '')
      + '<p class="small muted">Words with a dotted underline are sewing terms. Tap one to see what it means.</p>';
  }

  /* ---------- Legend ---------- */

  function legendItems() {
    const D = DG;
    const box = (body, alt) => `<svg class="dg dg-legend-icon" viewBox="0 0 64 32" role="img" aria-label="${esc(alt)}">${body}</svg>`;
    return [
      [box(D.fabric(D.rect(6, 4, 52, 24), 'right'), 'Hatched fabric swatch'), 'Right side of fabric', 'Warm fill with diagonal hatching'],
      [box(D.fabric(D.rect(6, 4, 52, 24), 'flat'), 'Plain tan swatch'), 'Fabric, either side up', 'Warm fill, no hatching. Used where it doesn\'t matter which side faces up'],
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
      [box(D.square(20, 26, 0, -1, 1, 0, 8) + D.cut('M6 26 H58'), 'Small square corner'), 'Right angle', 'Small square in the corner: measure at 90° to the edge'],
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
