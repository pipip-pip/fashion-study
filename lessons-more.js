/* Visual lessons, part 2: the rest of the written technique cards.
 * Same format and rules as lessons.js. Facts, measurements and step order
 * come from the original cards; only the wording changed.
 */
(() => {
  'use strict';
  const D = DG;
  const S = (alt, body, vb) => D.svg(alt, body, vb);
  const XS = '18 34 284 128';

  /* ---------- Shared scenes ---------- */

  // Two plies right sides together (cross-section), raw edges at x2.
  const xsPair = (x2 = 270, y = 70) => D.ply(40, x2, y, 'wrong') + D.ply(40, x2, y + 14, 'right');
  // A seam pressed open (cross-section). Garment right side up; allowances under each side.
  function xsOpen({ hiLeft, hiRight, bound } = {}) {
    let s = D.ply(30, 156, 78, 'right', { t: 6 }) + D.ply(164, 290, 78, 'right', { t: 6 });
    const la = D.ply(114, 156, 94, 'wrong', { t: 6 }), ra = D.ply(164, 206, 94, 'wrong', { t: 6 });
    s += hiLeft ? D.highlight(la) : la;
    s += hiRight ? D.highlight(ra) : ra;
    s += `<path class="dg-fab dg-right" d="M156 78 C163 78 163 106 156 106 L156 100 C158 100 158 84 156 84 Z"/>
          <path class="dg-fab dg-right" d="M164 78 C157 78 157 106 164 106 L164 100 C162 100 162 84 164 84 Z"/>`;
    s += D.stitch('M160 74 V110');
    if (bound) s += [114, 206].map((x) => {
      const d = x < 160 ? -1 : 1;
      return `<path class="dg-binding" d="M${x - d * 6} 92 C${x + d * 6} 92 ${x + d * 6} 108 ${x - d * 6} 108"/>`;
    }).join('');
    return s;
  }
  const pressDown = (x, y = 40) => D.arrow(`M${x} ${y + 12} V${y + 34}`, { kind: 'press', iron: [x, y], hi: true });
  const ham = (cx = 160, cy = 150, rx = 120, ry = 40) => `<ellipse class="dg-ham" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const selvedge = (y) => D.cut(`M24 ${y} H296`) + `<path class="dg-selvedge" d="M24 ${y} H296"/>`;
  // A pattern-paper piece (outlined, no fabric fill).
  const paper = (d, extra = '') => `<path class="dg-paper" d="${d}" ${extra}/>`;
  const zigzag = (x1, x2, y, h = 5, step = 6) => {
    let d = `M${x1} ${y}`; let up = true;
    for (let x = x1 + step; x <= x2; x += step, up = !up) d += ` L${x} ${y + (up ? -h : h)}`;
    return d;
  };
  const wavy = (x1, x2, y, amp = 3, n = 10) => {
    let d = `M${x1} ${y}`;
    const w = (x2 - x1) / n;
    for (let i = 0; i < n; i++) d += ` q${w / 2} ${i % 2 ? amp * 2 : -amp * 2} ${w} 0`;
    return d;
  };

  /* ================= Grainline, cutting and marking ================= */

  // Fabric for this lesson is drawn flat (no diagonal hatching), because hatching
  // could be read as bias or grain direction. Which side faces up doesn't matter here.
  const fabricField = D.fabric(D.rect(24, 30, 272, 140), 'flat');

  /* Step 2 layout check. Every point is defined once, in 1360×870 design units
   * (the units in the step's spec), and drawn at ¼ scale. Arrow, measurements,
   * right-angle marks and labels are all drawn from these same points, and the
   * "A = B" label is computed from the measured lengths, never typed in.
   * tilt: degrees to rotate the pattern piece about its centre (the mistake panel). */
  function grainLayout({ tilt = 0 } = {}) {
    const k = 0.25;
    const fab = { x1: 180, x2: 1180, y1: 228, y2: 742 };   // selvedge = bottom edge, y2
    const piece = { x1: 400, x2: 960, y1: 330, y2: 600 };
    const grainY = 450, grainX1 = 470, grainX2 = 890;
    const c = [(piece.x1 + piece.x2) / 2, (piece.y1 + piece.y2) / 2];
    const r = tilt * Math.PI / 180;
    const rot = ([x, y]) => [c[0] + (x - c[0]) * Math.cos(r) - (y - c[1]) * Math.sin(r),
      c[1] + (x - c[0]) * Math.sin(r) + (y - c[1]) * Math.cos(r)];
    const sc = ([x, y]) => [x * k, y * k];

    const selY = fab.y2;
    const grainA = rot([grainX1, grainY]);                  // one end of the grain arrow
    const grainB = rot([grainX2, grainY]);                  // the other end
    const footA = [grainA[0], selY];                        // straight down to the selvedge
    const footB = [grainB[0], selY];
    const lenA = footA[1] - grainA[1], lenB = footB[1] - grainB[1];
    const rel = Math.abs(lenA - lenB) <= 1 ? 'A = B' : lenA > lenB ? 'A > B' : 'A < B';
    const corners = [[piece.x1, piece.y1], [piece.x2, piece.y1], [piece.x2, piece.y2], [piece.x1, piece.y2]].map(rot).map(sc);

    const [ga, gb, fa, fb] = [grainA, grainB, footA, footB].map(sc);
    const labelY = (selY - 52) * k;
    // Right-angle marks sit on the inside of each measurement, toward the other one.
    const inA = fb[0] > fa[0] ? 1 : -1;
    const body = D.fabric(D.rect(fab.x1 * k, fab.y1 * k, (fab.x2 - fab.x1) * k, (fab.y2 - fab.y1) * k), 'flat')
      + D.cut(`M${fab.x1 * k} ${selY * k} H${fab.x2 * k}`) + `<path class="dg-selvedge" d="M${fab.x1 * k} ${selY * k} H${fab.x2 * k}"/>`
      + D.label((fab.x1 + fab.x2) / 2 * k, selY * k + 16, 'SELVEDGE', { anchor: 'middle', small: true })
      + paper('M' + corners.map((p) => p.join(' ')).join(' L') + ' Z')
      + D.grain(ga[0], ga[1], gb[0], gb[1])
      + D.measure(ga[0], ga[1], fa[0], fa[1], '', { hi: true }) + D.measure(gb[0], gb[1], fb[0], fb[1], '', { hi: true })
      + D.square(fa[0], fa[1], 0, -1, inA, 0, 5, { hi: true }) + D.square(fb[0], fb[1], 0, -1, -inA, 0, 5, { hi: true })
      + D.label(fa[0] - 6 * inA, labelY, 'A', { anchor: inA > 0 ? 'end' : 'start', hi: true })
      + D.label(fb[0] + 6 * inA, labelY, 'B', { anchor: inA > 0 ? 'start' : 'end', hi: true })
      + D.label((fa[0] + fb[0]) / 2, labelY, rel, { anchor: 'middle', hi: true });
    const alt = `Fabric lying flat with the selvedge along the bottom edge. A paper pattern piece sits on it with its grainline arrow ${
      rel === 'A = B' ? 'running parallel to the selvedge' : 'tilted, not parallel to the selvedge'}. Measurement A runs from one end of the arrow straight down to the selvedge, and measurement B from the other end, both at right angles to the selvedge. ${
      rel === 'A = B' ? 'A and B are the same length, so the piece is on grain.' : `A and B are different lengths (${rel}), so the piece is off-grain.`}`;
    return { body, alt, rel, lenA, lenB, vb: '10 47.5 320 160' };
  }
  const grainOk = grainLayout();
  const grainOff = grainLayout({ tilt: 8 });
  if (grainOk.rel !== 'A = B') console.warn('Grainline step 2: A and B differ', grainOk.lenA, grainOk.lenB);

  LESSONS.grainline = {
    steps: [
      { caption: 'Straighten the fabric first. Pull a thread across the cut end, then fold selvedge to selvedge and check it lies flat, with no diagonal ripples.',
        svg: S('Fabric folded in half lengthwise with the selvedges lined up along the bottom and the fold along the top. The cut end on the left follows a pulled thread.',
          D.fabric(D.rect(24, 40, 272, 120), 'flat') + D.fold('M24 40 H296') + selvedge(160) + D.cut('M24 40 V160', { hi: true })
          + D.label(160, 32, 'fold', { anchor: 'middle', small: true }) + D.label(160, 180, 'selvedges together', { anchor: 'middle', small: true })
          + D.callout(24, 100, 40, 196, 'cut along a pulled thread', { anchor: 'start', hi: true })) },
      { caption: 'Lay out every piece before cutting. Measure perpendicular from each end of the grainline arrow to the selvedge; both distances must match so the piece is on grain.',
        svg: S(grainOk.alt, grainOk.body, grainOk.vb) },
      { caption: 'Respect "place on fold" edges, nap and one-way prints, and pattern matching. One-way fabric? Every piece faces the same direction.',
        svg: S('Fabric with a fold on the left. One pattern piece sits against the fold with bracket arrows; two other pieces have direction arrows all pointing up.',
          fabricField + D.fold('M24 30 V170', { hi: true }) + paper('M24 50 H100 V150 H24') + D.arrow('M64 100 H30', { hi: true }) + D.label(30, 164, 'place on fold', { small: true })
          + paper('M130 60 H200 V150 H130 Z') + paper('M216 60 H286 V150 H216 Z')
          + D.arrow('M165 130 V78') + D.arrow('M251 130 V78') + D.label(208, 44, 'nap: all one way', { anchor: 'middle', small: true })) },
      { caption: 'Pin or weight inside the seam allowance. Cut with long, smooth strokes, keeping the fabric flat on the table.',
        svg: S('A pattern piece held with round weights and pins placed inside the seam allowance, with the cutting line highlighted along its edge.',
          fabricField + paper('M80 56 H240 V150 H80 Z') + D.cut('M80 56 H240 V150 H80 Z', { hi: true })
          + `<circle class="dg-weight" cx="110" cy="84" r="11"/><circle class="dg-weight" cx="210" cy="122" r="11"/>`
          + D.pin(94, 136, 26, -90) + D.pin(226, 70, 26, 90) + D.arrow('M250 150 V70', { kind: 'stitch', hi: true }) + D.label(256, 112, 'long strokes', { small: true })) },
      { caption: 'Transfer every marking before you unpin. Snip notches about 3 mm into the allowance, and mark dart points and placement lines.',
        svg: S('A cut fabric piece with short snips at the notches, a chalk dot marking a dart point and a chalk placement line.',
          D.fabric(D.rect(60, 40, 200, 130), 'right') + D.clip(60, 90, 72, 90, { hi: true }) + D.clip(260, 110, 248, 110, { hi: true })
          + D.clip(140, 170, 140, 158, { hi: true }) + D.dot(160, 92, { hi: true }) + D.guide('M100 130 H220')
          + D.callout(72, 90, 22, 64, 'snip ≈3 mm', { anchor: 'start' }) + D.callout(160, 92, 200, 66, 'dart point') + D.label(160, 124, 'placement line', { anchor: 'middle', small: true })) },
    ],
    done: 'Grainline: done. Everything after this lines up because of what you just did.',
    mistakes: [
      { text: 'Eyeballed the grainline? Measure both ends of the arrow to the selvedge, every time.',
        compare: D.compare(
          S(grainOff.alt, grainOff.body, grainOff.vb),
          S(grainOk.alt, grainOk.body, grainOk.vb)) },
      { text: 'Edge came out distorted? You probably lifted the fabric while cutting. Keep it flat on the table.' },
      { text: 'Two left sides? Flip the pattern piece when cutting single-layer.' },
      { text: 'Guessing at the machine? Snip those notches and mark those points before you unpin. It saves time, promise.' },
    ],
  };

  /* ================= Plain seam ================= */

  const twoLayers = D.fabric(D.rect(60, 40, 190, 130), 'right') + D.fabric(D.rect(56, 36, 194, 130), 'wrong');
  LESSONS['plain-seam'] = {
    steps: [
      { caption: 'Right sides together, raw edges and notches matched. Pin at right angles to the edge, or skip pins on stable fabric.',
        svg: S('Two pieces of fabric stacked right sides together with their raw edges and notches lined up on the right, and pins placed at right angles to the edge.',
          twoLayers + D.notch(250, 100, 90, { hi: true }) + D.pin(196, 62, 50) + D.pin(196, 100, 40) + D.pin(196, 140, 50)
          + D.label(66, 30, 'top piece: wrong side up', { small: true }) + D.callout(250, 100, 300, 190, 'notches', { anchor: 'end' })) },
      { caption: 'Test first: stitch length about 2.5 mm for medium wovens, on a scrap of the same fabric, two layers thick.',
        svg: S('A small two-layer scrap of fabric with a test row of stitching, and a measurement showing one stitch is about 2.5 millimetres.',
          D.fabric(D.rect(70, 60, 180, 90), 'right') + D.fabric(D.rect(66, 56, 180, 90), 'wrong') + D.stitch('M80 100 H236', { hi: true, anim: true })
          + D.measure(140, 118, 150, 118, '2.5 mm') + D.label(160, 44, 'scrap, two layers', { anchor: 'middle', small: true })) },
      { caption: 'Line the raw edge up with the right guide on the needle plate. Watch the guide, not the needle.',
        svg: S('The needle plate of a sewing machine with engraved seam guides. The fabric edge runs along the 1.5 centimetre guide, which is highlighted.',
          `<rect class="dg-plate" x="40" y="20" width="240" height="160" rx="6"/>` + [180, 196, 212].map((x) => D.guide(`M${x} 30 V170`)).join('')
          + D.fabric('M40 20 H196 V180 H40 Z', 'wrong') + D.cut('M196 20 V180', { hi: true })
          + D.label(180, 192, '1', { anchor: 'middle', small: true }) + D.label(196, 192, '1.5', { anchor: 'middle', small: true, hi: true }) + D.label(212, 192, '2', { anchor: 'middle', small: true })
          + `<circle class="dg-needle" cx="150" cy="100" r="3"/>` + D.label(140, 104, 'needle', { anchor: 'end', small: true })
          + D.callout(196, 60, 240, 50, 'watch here', { hi: true })) },
      { caption: 'Backstitch a few stitches at the start and the end. On fine fabric, tie off the threads instead.',
        svg: S('A line of stitching with short back-and-forth reinforcing stitches at each end, shown by small arrows.',
          twoLayers + D.stitch('M226 50 V150') + `<path class="dg-thread dg-hi" d="M226 50 V64 M232 64 V50 M226 150 V136 M232 136 V150"/>`
          + D.arrow('M244 66 V50', { kind: 'stitch', hi: true }) + D.arrow('M244 134 V150', { kind: 'stitch', hi: true })
          + D.label(250, 58, 'backstitch', { small: true }) + D.label(250, 146, 'backstitch', { small: true })) },
      { caption: 'Press the seam flat as sewn to set the stitches. Then press it open, or to one side if the design wants that.',
        why: 'Setting the stitches first melts them into the fabric so the seam lies flatter.',
        svg: S('Cross-section of a seam pressed open: the garment lies flat with one seam allowance folded under each side, and an iron pressing from above.',
          xsOpen() + pressDown(160, 30), XS) },
    ],
    done: 'Plain seam: done. Every other seam in this app builds on that one.',
    mistakes: [
      { text: 'Allowance wandering? You\'re watching the needle. Keep your eyes on the plate guide.',
        compare: D.compare(
          S('A stitching line that wobbles in and out from the fabric edge.', twoLayers + D.stitch('M226 50 C218 70 236 80 226 100 C216 120 236 130 226 150')),
          S('A stitching line running straight and parallel to the fabric edge.', twoLayers + D.stitch('M226 50 V150'))) },
      { text: 'One layer stretched? Let the feed dogs move the fabric. No pulling or pushing.' },
      { text: 'Pieces not fitting? Check the allowance: 1.5 cm on a pattern drafted with 1 cm throws everything off.' },
      { text: 'Loopy or puckered stitches? Test length and tension on a scrap before the real thing.' },
    ],
  };

  /* ================= Pressing ================= */

  LESSONS.pressing = {
    steps: [
      { caption: 'Test heat and steam on a scrap first, including any interfacing.',
        svg: S('A small scrap of fabric with a piece of interfacing on it, and an iron coming down to test the heat.',
          D.fabric(D.rect(80, 90, 160, 70), 'right') + D.fabric(D.rect(170, 100, 56, 50), 'interfacing') + pressDown(160, 34)
          + D.label(90, 178, 'scrap', { small: true }) + D.callout(198, 125, 260, 186, 'interfacing too', { anchor: 'end' })) },
      { caption: 'Press the seam flat, exactly as it was sewn. This sets the stitches.',
        svg: S('Cross-section of two layers stitched together, lying flat, with an iron pressing straight down on them.',
          xsPair() + D.stitch('M230 62 V106') + pressDown(160, 30), XS) },
      { caption: 'Open the seam with your fingers or the tip of the iron. Press it open, or to one side, from the wrong side.',
        svg: S('Cross-section of a seam with its allowances opening out to each side, arrows showing the opening, and an iron above.',
          xsOpen({ hiLeft: true, hiRight: true }) + D.arrow('M150 124 Q132 136 116 124', { hi: true }) + D.arrow('M170 124 Q188 136 204 124', { hi: true }) + pressDown(160, 30), XS) },
      { caption: 'Shaped areas go over a shaped surface. Darts and curved seams over a tailor\'s ham, sleeve seams over a seam roll or sleeve board.',
        svg: S('A curved piece of fabric draped over a tailor\'s ham, and beside it a long seam roll.',
          ham(110, 120, 90, 46) + `<path class="dg-fab dg-right" d="M40 112 C70 70 150 70 180 112 L176 120 C150 84 74 84 46 120 Z"/>`
          + `<rect class="dg-ham" x="216" y="90" width="84" height="30" rx="15"/>` + D.label(110, 186, 'tailor\'s ham', { anchor: 'middle', small: true })
          + D.label(258, 140, 'seam roll', { anchor: 'middle', small: true }) + pressDown(110, 20)) },
      { caption: 'Use a press cloth on the right side. Let the piece cool flat before you move it, so the shape sets.',
        svg: S('Fabric right side up, covered by a press cloth, with an iron pressing down. A note says to let it cool flat.',
          D.fabric(D.rect(40, 100, 240, 60), 'right') + `<path class="dg-cloth" d="M70 92 H250 V146 H70 Z"/>` + D.label(160, 124, 'press cloth', { anchor: 'middle', small: true })
          + pressDown(160, 30) + D.label(160, 182, 'then let it cool flat', { anchor: 'middle', hi: true })) },
    ],
    done: 'Pressing: done. Honestly, half of "looks professional" is this.',
    mistakes: [
      { text: 'Edges stretching? You\'re sliding the iron. Lift, press, lift, especially on bias and curves.',
        compare: D.compare(
          S('An iron sliding back and forth along a curved edge, which has gone wavy.', D.fabric('M40 150 L' + wavy(40, 280, 120, 4, 12).slice(1) + ' L280 150 Z', 'right') + D.arrow('M80 80 H240', { kind: 'press' }) + D.arrow('M240 92 H80', { kind: 'press' }) + D.ironIcon(160, 60)),
          S('An iron lifted and pressed straight down in several spots along a smooth edge.', D.fabric('M40 150 L40 120 H280 V150 Z', 'right') + [90, 160, 230].map((x) => D.arrow(`M${x} 72 V108`, { kind: 'press' })).join('') + D.ironIcon(160, 56))) },
      { text: 'Pressing a seam you\'ve already sewn across? Too late to get it flat. Press each seam before it gets crossed.' },
      { text: 'Marks from pins or tacking? Take them out before the iron goes down.' },
      { text: 'Shine on wool or melted synthetics? Use a press cloth on the right side and turn the heat down.' },
    ],
  };

  /* ================= Seam finishes ================= */

  // Top view of one seam allowance with its raw edge at the right.
  const allowance = (edge = D.cut('M250 40 V170')) => D.fabric(D.rect(70, 40, 180, 130), 'wrong') + edge + D.stitch('M90 40 V170') + D.label(96, 34, 'seam', { small: true });
  const vZig = (x, y1, y2, w = 8, step = 8) => { let d = `M${x} ${y1}`; let r = true; for (let y = y1 + step; y <= y2; y += step, r = !r) d += ` L${x + (r ? w : 0)} ${y}`; return d; };
  LESSONS['seam-finishes'] = {
    steps: [
      { caption: 'Sew and press the plain seam first.',
        svg: S('Cross-section of a plain seam pressed open.', xsOpen(), XS) },
      { caption: 'Pick your route. Seam pressed open? Finish each allowance separately. Pressed to one side? Finish them together: quicker, and common in casualwear.',
        svg: S('Two small cross-sections side by side: a seam pressed open with allowances finished separately, and a seam pressed to one side with both allowances finished together.',
          `<g transform="translate(-8 0) scale(0.55)">${xsOpen({ hiLeft: true, hiRight: true })}</g>`
          + `<g transform="translate(150 40)">${D.ply(0, 150, 20, 'right', { t: 5 })}${D.highlight(D.ply(76, 120, 30, 'wrong', { t: 4 }) + D.ply(76, 120, 38, 'wrong', { t: 4 }))}</g>`
          + D.label(80, 140, 'open: separately', { anchor: 'middle', small: true }) + D.label(226, 140, 'to one side: together', { anchor: 'middle', small: true })) },
      { caption: 'Pinked: trim the edge with pinking shears. Frays a lot? Add a row of straight stitching 6 mm from the edge.',
        svg: S('A seam allowance with a zigzag pinked edge and a row of straight stitching 6 millimetres in from it.',
          allowance(`<path class="dg-cut dg-hi" d="${vZig(244, 40, 170, 8, 7)}"/>`) + D.stitch('M220 40 V170', { anim: true }) + D.measure(220, 186, 248, 186, '6 mm')) },
      { caption: 'Zigzag: stitch so the right swing of the needle falls just off the raw edge. Test width and length on a scrap so the edge doesn\'t tunnel.',
        svg: S('A seam allowance with zigzag stitching along the raw edge; the right-hand points of the zigzag fall just past the edge.',
          allowance() + `<path class="dg-zz dg-hi" d="${vZig(238, 40, 170, 16, 8)}"/>` + D.callout(254, 76, 290, 60, 'just off the edge', { anchor: 'end' })) },
      { caption: 'Overlocked: feed the edge along the knife, trimming only a sliver. Secure the thread tails at the ends.',
        svg: S('A seam allowance with dense overlock stitching wrapping the raw edge; a thin sliver trimmed off by the knife is faded.',
          allowance(D.cut('M246 40 V170')) + D.ghost(D.fabric(D.rect(246, 40, 8, 130), 'wrong')) + `<path class="dg-zz dg-hi" d="${vZig(232, 40, 170, 14, 4)}"/>`
          + D.callout(250, 100, 296, 120, 'sliver only', { anchor: 'end' }) + `<path class="dg-thread" d="M239 170 q4 14 14 18"/>` + D.label(258, 192, 'secure tails', { small: true })) },
      { caption: 'Press again after finishing.',
        svg: S('Cross-section of the finished seam pressed open, with an iron pressing down.', xsOpen() + pressDown(160, 30), XS) },
    ],
    done: 'Seam finishes: done. Tidy insides, no fraying.',
    mistakes: [
      { text: 'Edge rolled into a ridge? The zigzag was too wide for one thin layer. Narrow it and test on a scrap.',
        compare: D.compare(
          S('A thin seam allowance whose edge has curled into a ridge under a wide zigzag.', allowance(`<path class="dg-cut" d="M250 40 C240 80 256 120 244 170"/>`) + `<path class="dg-zz" d="${vZig(226, 40, 170, 24, 10)}"/><path class="dg-bad-mark" d="M244 60 q8 10 0 20 M246 120 q8 10 0 20"/>`),
          S('A seam allowance lying flat, with a narrower zigzag just catching the edge.', allowance() + `<path class="dg-zz" d="${vZig(238, 40, 170, 16, 8)}"/>`)) },
      { text: 'Overlocker bit into the garment? Guide the edge so the knife only skims a sliver off the allowance.' },
      { text: 'Finish showing through on fine fabric? Choose something lighter, such as pinked or a narrow zigzag.' },
      { text: 'Can\'t reach the edge? Finish each seam before another seam crosses it.' },
    ],
  };

  /* ================= Hand stitches ================= */

  const hemFold = D.fabric(D.rect(30, 40, 260, 130), 'wrong') + D.fabric(D.rect(30, 110, 260, 60), 'wrong', { flap: true }) + D.fold('M30 170 H290');
  LESSONS['hand-stitches'] = {
    steps: [
      { caption: 'Single thread, no longer than your forearm, and a fine needle. Start with a knot or a couple of small backstitches hidden in the allowance.',
        svg: S('A fine hand needle threaded with a single strand, measured against the length of a forearm, with a small knot at the end.',
          `<path class="dg-needle-shape" d="M40 100 L120 96 L120 104 Z"/><ellipse class="dg-eye" cx="112" cy="100" rx="4" ry="1.6"/>`
          + `<path class="dg-thread dg-hi" d="M112 100 C160 80 220 120 270 100"/><circle class="dg-hi-fill" cx="270" cy="100" r="4"/>`
          + D.measure(112, 130, 270, 130, 'no longer than your forearm', { above: false }) + D.label(270, 88, 'knot', { anchor: 'middle', small: true })) },
      { caption: 'Tacking: even running stitches about 1 cm long, just inside the seam line, so they pull out easily later.',
        svg: S('Two layers of fabric with long, even tacking stitches about 1 centimetre long running just inside the seam line.',
          twoLayers + D.guide('M232 36 V166') + `<path class="dg-tack dg-hi" d="M222 46 V160"/>` + D.measure(206, 46, 206, 70, '1 cm') + D.label(238, 182, 'seam line', { small: true })) },
      { caption: 'Slip stitch: come out of the fold, pick up one or two threads of the garment right opposite, then slide 5–6 mm along inside the fold. Repeat.',
        svg: S('A folded hem edge with slip stitches: tiny catches in the garment alternate with longer hidden runs inside the fold, shown faded.',
          hemFold + D.ghost(`<path class="dg-thread" d="M60 110 H90 M100 110 H130 M140 110 H170 M180 110 H210 M220 110 H250"/>`)
          + `<path class="dg-thread dg-hi" d="M90 110 L94 104 L100 110 M130 110 L134 104 L140 110 M170 110 L174 104 L180 110 M210 110 L214 104 L220 110"/>`
          + D.measure(100, 132, 130, 132, '5–6 mm') + D.label(36, 102, 'garment', { small: true }) + D.label(36, 160, 'hem fold', { small: true })) },
      { caption: 'Catch stitch: work left to right, needle pointing left. Take a tiny stitch in the garment, then a tiny one in the hem further right, so the threads cross.',
        svg: S('Catch stitches forming a row of crossed threads between the hem edge and the garment, worked from left to right.',
          hemFold + `<path class="dg-thread dg-hi" d="M50 120 L80 96 L110 120 L140 96 L170 120 L200 96 L230 120 L260 96"/>`
          + `<path class="dg-thread dg-hi" d="M74 96 L86 96 M134 96 L146 96 M194 96 L206 96 M104 120 L116 120 M164 120 L176 120 M224 120 L236 120"/>`
          + D.arrow('M60 60 H160', { kind: 'stitch' }) + D.label(166, 64, 'left to right', { small: true })) },
      { caption: 'Keep the tension relaxed. Finish with two small stitches on the spot inside the allowance.',
        svg: S('The end of a row of hand stitches finished with two tiny stitches in the same spot, with the thread lying relaxed.',
          hemFold + `<path class="dg-thread" d="M60 110 L64 104 L70 110 M100 110 L104 104 L110 110 M140 110 L144 104 L150 110"/>`
          + `<path class="dg-thread dg-hi" d="M170 128 c6 -8 10 -8 8 0 c-2 8 4 8 8 0"/>` + D.callout(178, 128, 230, 76, 'two small stitches') + D.label(36, 62, 'relaxed, never tight', { small: true })) },
    ],
    done: 'Hand stitches: done. Your invisible-finish toolkit is ready.',
    mistakes: [
      { text: 'Dimples on the right side? The stitches are pulled tight. Relax the tension and let the thread lie.',
        compare: D.compare(
          S('The right side of a garment with a row of small dimples where hand stitches were pulled tight.', D.fabric(D.rect(30, 40, 260, 120), 'right') + `<path class="dg-bad-mark" d="${[70, 110, 150, 190, 230].map((x) => `M${x - 8} 110 q8 -8 16 0`).join(' ')}"/>`),
          S('The right side of a garment lying smooth, with the hand stitches invisible.', D.fabric(D.rect(30, 40, 260, 120), 'right'))) },
      { text: 'Stitches showing on the outside? You\'re picking up too much. One or two threads of the garment is plenty.' },
      { text: 'Thread tangling or wearing thin? It\'s too long. Forearm length, single strand.' },
      { text: 'Tacking marks pressed into the fabric? Take the tacking out before you press.' },
    ],
  };

  /* ================= Hems ================= */

  // Cross-section of a hem: garment wrong side up, hem turned up on top of it.
  // turns 1: single turn (finished edge). turns 2: double fold, raw edge tucked between.
  const xsHem = (turns) => {
    let s = D.ply(40, 250, 110, 'wrong', { t: 6 });
    s += `<path class="dg-fab dg-wrong" d="M250 86 C272 86 272 122 250 122 L250 110 C260 110 260 98 250 98 Z"/>`;
    s += D.ply(170, 250, 86, 'right', { t: 6 });
    if (turns === 2) s += `<path class="dg-fab dg-right" d="M170 86 C152 86 152 110 170 110 L170 104 C162 104 162 92 170 92 Z"/>` + D.ply(170, 236, 98, 'wrong', { t: 6 });
    return s;
  };
  const skirt = (bottom = 'M40 170 Q160 186 280 170') => D.fabric(`M110 30 H210 L280 170 Q160 186 40 170 Z`, 'right');
  LESSONS.hems = {
    steps: [
      { caption: 'Bias-cut or circular? Let it hang for 24 hours first. Then level the hem, measuring up from the floor.',
        why: 'Bias stretches as it hangs, so the hem settles before you mark it.',
        svg: S('A flared skirt on a hanger above the floor line. Equal measurements run from the floor up to the hemline at several points.',
          `<path class="dg-thread" d="M140 30 L160 14 L180 30"/>` + skirt() + D.cut('M20 196 H300') + D.label(20, 190, 'floor', { small: true })
          + D.fold('M48 160 Q160 176 272 160', { hi: true }) + D.measure(80, 164, 80, 196, '') + D.measure(160, 172, 160, 196, '') + D.measure(240, 164, 240, 196, '')
          + D.label(214, 28, 'hang 24 h first', { small: true, hi: true })) },
      { caption: 'Mark the finished hemline, then trim the allowance to an even depth: roughly 1–2 cm on curved hems, 3–5 cm on straight skirts and trousers.',
        svg: S('The lower edge of a garment with the hemline marked as a fold line and the allowance below it trimmed to an even depth.',
          D.fabric(D.rect(30, 30, 260, 140), 'wrong') + D.fold('M30 120 H290', { hi: true }) + D.cut('M30 160 H290', { hi: true }) + D.ghost(D.fabric(D.rect(30, 160, 260, 14), 'wrong'))
          + D.measure(260, 120, 260, 160, '') + D.label(196, 112, 'hemline', { small: true }) + D.label(160, 194, 'even depth', { anchor: 'middle', small: true })) },
      { caption: 'Double-fold: press up the full allowance, tuck the raw edge into the crease and press again. Edgestitch close to the inner fold.',
        svg: S('Cross-section of a double-fold hem: the edge is turned up twice so the raw edge is hidden, with a row of stitching close to the inner fold.',
          xsHem(2) + D.stitch('M178 78 V128', { hi: true, anim: true }) + D.label(40, 140, 'garment, wrong side up', { small: true })
          + D.callout(236, 104, 236, 150, 'raw edge tucked in', { anchor: 'middle' }) + D.label(178, 72, 'edgestitch', { anchor: 'middle', small: true, hi: true }), XS) },
      { caption: 'Blind hem: finish the raw edge, press up the hem, then fold its edge back a few millimetres. Catch-stitch or slip-stitch between the layers, picking up one thread of the garment.',
        svg: S('A hem with a finished edge folded back a few millimetres, and catch stitches worked between the hem and the garment underneath.',
          D.fabric(D.rect(30, 30, 260, 140), 'wrong') + D.fabric(D.rect(30, 96, 260, 74), 'wrong', { flap: true }) + D.fold('M30 170 H290')
          + `<path class="dg-zz" d="${zigzag(30, 290, 96, 3, 4)}"/>` + `<path class="dg-thread dg-hi" d="M50 104 L76 88 L102 104 L128 88 L154 104 L180 88 L206 104 L232 88 L258 104"/>`
          + D.label(36, 24, 'garment', { small: true }) + D.callout(160, 140, 60, 186, 'hem, edge folded back', { anchor: 'start' })) },
      { caption: 'Press from the wrong side. Go gently at the top of the hem so you don\'t leave a hard ridge.',
        svg: S('Cross-section of a finished hem with an iron pressing from the wrong side; the top of the hem is marked to press gently.',
          xsHem(1) + pressDown(210, 40) + D.callout(172, 92, 90, 70, 'gentle here', { hi: true }), XS) },
    ],
    done: 'Hems: done. That\'s the final line of the garment, sorted.',
    mistakes: [
      { text: 'Hem uneven once worn? Try the garment on and level it before you hem.' },
      { text: 'Rippling on a curve? The hem\'s too deep, so its edge is longer than where it folds up to. Ease it in or make it narrower.',
        compare: D.compare(
          S('A deep hem on a curved edge, rippling along its upper edge.', D.fabric('M20 40 Q160 90 300 40 V170 H20 Z', 'wrong') + D.fabric(`M20 100 Q160 150 300 100 V170 H20 Z`, 'wrong', { flap: true }) + `<path class="dg-bad-mark" d="M60 116 q6 -8 12 0 M150 136 q6 -8 12 0 M240 120 q6 -8 12 0"/>`),
          S('A narrow hem on a curved edge, lying flat.', D.fabric('M20 40 Q160 90 300 40 V170 H20 Z', 'wrong') + D.fabric('M20 146 Q160 196 300 146 V170 H20 Z', 'wrong', { flap: true }))) },
      { text: 'Row of dimples on a blind hem? Stitches pulled tight. Keep them relaxed.' },
      { text: 'Shiny line from the outside? You pressed the hem edge hard from the right side. Press from the wrong side.' },
    ],
  };

  /* ================= Flat-felled seam ================= */

  // Cross-section: garment pieces meet at x=160, allowances lying to the right on top.
  const ffBase = D.ply(30, 160, 120, 'right', { t: 6 }) + D.ply(160, 290, 120, 'right', { t: 6 });
  const ffStep = (n) => {
    let s = ffBase;
    const wide = (w) => D.ply(160, 160 + w, 112, 'wrong', { t: 4 });
    const under = (w) => D.ply(160, 160 + w, 104, 'wrong', { t: 4 });
    if (n === 2) s += wide(60) + under(60);
    if (n === 3) s += wide(60) + D.highlight(under(30)) + D.ghost(D.ply(190, 220, 104, 'wrong', { t: 4 }));
    if (n >= 4) s += under(30) + `<path class="dg-fab dg-wrong" d="M160 112 H214 C222 112 222 96 214 96 H170 V100 H212 C216 100 216 108 212 108 H160 Z"/>`;
    if (n === 5) s += D.stitch('M208 90 V132', { hi: true, anim: true });
    return s;
  };
  LESSONS['flat-felled-seam'] = {
    steps: [
      { caption: 'Decide where the fell will show. Outside, jeans style: sew wrong sides together. Inside, shirt style: right sides together.',
        svg: S('Two small cross-sections: wrong sides together for a fell on the outside, right sides together for a fell on the inside.',
          `<g transform="translate(-14 8) scale(0.62)">${D.ply(40, 270, 70, 'right') + D.ply(40, 270, 84, 'wrong') + D.stitch('M230 60 V108')}</g>`
          + `<g transform="translate(146 8) scale(0.62)">${xsPair() + D.stitch('M230 60 V108')}</g>`
          + D.label(80, 104, 'wrong sides together', { anchor: 'middle', small: true }) + D.label(80, 120, '→ fell outside (jeans)', { anchor: 'middle', small: true, hi: true })
          + D.label(240, 104, 'right sides together', { anchor: 'middle', small: true }) + D.label(240, 120, '→ fell inside (shirts)', { anchor: 'middle', small: true, hi: true })) },
      { caption: 'Press both allowances to one side.',
        svg: S('Cross-section of the seam with both seam allowances pressed to the same side.', ffStep(2) + D.arrow('M150 92 Q168 78 196 90', { hi: true }), XS) },
      { caption: 'Trim the under allowance to about half its width, around 5–6 mm.',
        svg: S('Cross-section with the lower of the two allowances trimmed to half the width; the trimmed-off part is faded.',
          ffStep(3) + D.cut('M190 98 V112', { hi: true }) + D.measure(160, 90, 190, 90, '5–6 mm'), XS) },
      { caption: 'Fold the wider allowance over the trimmed one, tucking its raw edge under. Press.',
        svg: S('Cross-section with the wide allowance folded over the trimmed one, its raw edge turned under.', ffStep(4) + pressDown(196, 46), XS) },
      { caption: 'Edgestitch close to the fold through all layers, parallel to the first seam.',
        svg: S('Cross-section of the finished flat-felled seam with a row of stitching close to the fold through every layer.', ffStep(5), XS) },
    ],
    done: 'Flat-felled seam: done. Jeans-grade strength.',
    mistakes: [
      { text: 'Left and right don\'t mirror? You felled in different directions. Decide the direction for each pair before you start.' },
      { text: 'Wavy second row? The trim was uneven. Trim to a steady 5–6 mm.' },
      { text: 'Fold twisting? Press before the final stitch.' },
      { text: 'Fighting a strong curve like an armhole? Reduce the allowance first.' },
    ],
  };

  /* ================= Hong Kong seam ================= */

  LESSONS['hong-kong-seam'] = {
    steps: [
      { caption: 'Cut bias strips about 3 cm wide from a lightweight fabric, like lining, silk habotai or cotton lawn.',
        svg: S('Lightweight fabric with strips marked at 45 degrees to the grain, each about 3 centimetres wide.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + D.grain(56, 160, 56, 50)
          + `<clipPath id="hk-c"><rect x="30" y="30" width="260" height="150"/></clipPath><g clip-path="url(#hk-c)">${[100, 140, 180, 220].map((x) => D.cut(`M${x} 180 L${x + 150} 30`, { hi: true })).join('')}</g>`
          + D.measure(140, 180, 180, 180, '3 cm') + D.label(220, 44, '45°', { small: true })) },
      { caption: 'Sew the plain seam and press it open.',
        svg: S('Cross-section of a plain seam pressed open.', xsOpen(), XS) },
      { caption: 'Lay a strip on one allowance, right sides together, raw edges level. Stitch 6 mm from the edge without stretching the strip.',
        svg: S('A seam allowance seen from above with a bias strip laid along its raw edge, stitched 6 millimetres in.',
          allowance() + D.fabric(D.rect(214, 40, 36, 130), 'wrong', { hi: true }) + D.stitch('M226 40 V170', { hi: true, anim: true }) + D.measure(226, 186, 250, 186, '6 mm') + D.label(206, 30, 'bias strip', { small: true })) },
      { caption: 'Press the strip away from the allowance, wrap it over the raw edge to the underside, and press.',
        svg: S('Cross-section of the seam allowance with the bias strip wrapped around its raw edge to the underside.',
          D.ply(60, 230, 92, 'wrong', { t: 6 }) + D.highlight(`<path class="dg-fab dg-right" d="M200 86 H236 C252 86 252 110 236 110 H190 V106 H236 C246 106 246 90 236 90 H200 Z"/>`)
          + D.arrow('M250 70 Q272 98 252 122', { hi: true }) + D.label(60, 84, 'seam allowance', { small: true }), XS) },
      { caption: 'From the top, stitch in the ditch to catch the strip underneath. Trim any extra strip on the underside.',
        why: 'The ditch hides your stitching in the groove of the first seam.',
        svg: S('Cross-section of the bound allowance with stitching through the groove of the first seam, catching the strip underneath.',
          D.ply(60, 230, 92, 'wrong', { t: 6 }) + `<path class="dg-fab dg-right" d="M200 86 H236 C252 86 252 110 236 110 H190 V106 H236 C246 106 246 90 236 90 H200 Z"/>`
          + D.stitch('M202 76 V118', { hi: true, anim: true }) + D.ghost(D.ply(170, 190, 106, 'right', { t: 2 })) + D.label(196, 70, 'in the ditch', { anchor: 'end', small: true }), XS) },
      { caption: 'Repeat on the other allowance, then press the seam open again.',
        svg: S('Cross-section of a seam pressed open with both allowances wrapped in bias binding.', xsOpen({ bound: true }) + pressDown(160, 30), XS) },
    ],
    done: 'Hong Kong seam: done. Unlined-jacket insides that look lined.',
    mistakes: [
      { text: 'Strip won\'t wrap smoothly? It was cut on the straight grain. Recut on the true bias.' },
      { text: 'Allowance rippling? The strip got stretched as you sewed. Let it feed in relaxed.' },
      { text: 'Ridge showing on the right side? The binding fabric is too heavy. Go lighter.' },
      { text: 'Caught the garment while stitching in the ditch? Fold the garment out of the way before you sew.' },
    ],
  };

  /* ================= Curved seams ================= */

  const neckline = 'M40 40 H110 C110 100 210 100 210 40 H280 V180 H40 Z';
  LESSONS['curved-seams'] = {
    steps: [
      { caption: 'Staystitch single curved edges just inside the seam line, straight after cutting, so they can\'t stretch.',
        svg: S('A bodice front with a scooped neckline and a line of staystitching running just inside the seam line around the curve.',
          D.fabric(neckline, 'right') + D.guide('M110 48 C116 112 204 112 210 48') + D.stitch('M114 48 C120 104 200 104 206 48', { hi: true, anim: true })
          + D.callout(160, 89, 160, 140, 'staystitching', { anchor: 'middle', hi: true })) },
      { caption: 'Joining opposite curves? Match notches first and pin often, inward (concave) curve on top. Clip it up to the staystitching where it needs to spread.',
        svg: S('Two curved edges being joined: an inward curve on top, clipped up to its staystitching, pinned to an outward curve below with notches matched.',
          D.fabric('M30 60 C120 140 200 140 290 60 V20 H30 Z', 'right') + D.fabric('M30 70 C120 150 200 150 290 70 V40 C200 120 120 120 30 40 Z', 'wrong', { flap: true })
          + D.clip(90, 98, 92, 88, { hi: true }) + D.clip(130, 110, 131, 100, { hi: true }) + D.clip(190, 110, 189, 100, { hi: true }) + D.clip(230, 98, 228, 88, { hi: true })
          + D.notch(160, 114, 0) + D.pin(100, 150, 30, -70) + D.pin(220, 150, 30, -110) + D.label(36, 18, 'inward curve on top', { small: true })) },
      { caption: 'Tight curve? Shorten the stitch a little and go slowly. Pivot with the needle down if you need to.',
        svg: S('A tight curve being stitched slowly, with a dot marking where the needle stays down for a pivot.',
          D.fabric(neckline, 'wrong') + D.stitch('M110 48 C116 112 204 112 210 48', { hi: true, anim: true }) + D.dot(160, 96, { hi: true })
          + D.callout(160, 96, 160, 150, 'needle down, pivot', { anchor: 'middle' }) + D.label(160, 30, 'shorter stitch, slower', { anchor: 'middle', small: true })) },
      { caption: 'Clip inward curves, notch outward curves, stopping about 2 mm short of the stitching. Stagger the cuts on each layer.',
        why: 'The cuts let the allowance spread or close up, so the turned seam curves smoothly.',
        svg: S('Two seam allowances: an inward curve with straight clips, and an outward curve with small V-shaped notches cut out, both stopping just short of the stitching.',
          D.fabric('M20 40 C80 110 140 110 150 40 Z', 'wrong') + D.stitch('M28 48 C82 100 134 100 144 48') + D.clip(60, 58, 64, 74, { hi: true }) + D.clip(86, 62, 86, 80, { hi: true }) + D.clip(112, 58, 108, 74, { hi: true })
          + D.fabric('M170 100 C200 30 280 30 300 100 Z', 'wrong') + D.stitch('M178 96 C204 40 274 40 292 96')
          + `<path class="dg-cut dg-hi" d="M196 72 L204 62 L210 74 M228 54 L235 44 L240 54 M258 52 L264 46 L268 58"/>`
          + D.label(84, 128, 'inward: clip', { anchor: 'middle', small: true }) + D.label(236, 128, 'outward: notch', { anchor: 'middle', small: true })
          + D.label(160, 170, 'stop ≈2 mm short of the stitching', { anchor: 'middle', hi: true })) },
      { caption: 'On enclosed seams, grade the layers to different widths. Then press over a ham.',
        svg: S('Cross-section of an enclosed seam with its allowances trimmed to different widths, resting over a tailor\'s ham.',
          ham(160, 160, 130, 30) + D.ply(40, 250, 88, 'wrong', { t: 6 }) + D.ply(40, 250, 112, 'wrong', { t: 6 })
          + `<path class="dg-fab dg-right" d="M250 88 C268 88 268 124 250 124 L250 118 C260 118 260 94 250 94 Z"/>`
          + D.highlight(D.ply(222, 244, 100, 'right', { t: 3 }) + D.ply(232, 244, 106, 'right', { t: 3 }))
          + D.callout(228, 103, 140, 70, 'graded: different widths')) },
    ],
    done: 'Curved seams: done. Necklines and princess seams just got friendlier.',
    mistakes: [
      { text: 'Neckline grew before you sewed it? Staystitch straight after cutting.' },
      { text: 'Clipped through the stitching? Restitch just inside the old line, then clip with the scissor tips pointing in, stopping short.' },
      { text: 'Seam looks angular once turned? Too few clips. Add more, closer together.',
        compare: D.compare(
          S('A turned curved seam with a few widely spaced clips, giving a bumpy, angular edge.', D.fabric('M30 40 L80 108 L160 124 L240 108 L290 40 Z', 'right') + `<path class="dg-bad-mark" d="M80 108 l-4 6 M160 124 v8 M240 108 l4 6"/>`),
          S('A turned curved seam with plenty of clips, giving a smooth curve.', D.fabric('M30 40 C90 130 230 130 290 40 Z', 'right'))) },
      { text: 'Edges don\'t match? Match the seam lines, not the raw edges. Never stretch one layer to fit.' },
    ],
  };

  /* ================= Gathers and easing ================= */

  const gatherRows = (o = {}) => D.stitch('M30 60 H290', o) + D.stitch('M30 74 H290', o);
  LESSONS.gathers = {
    steps: [
      { caption: 'Lengthen the stitch to 4–5 mm and loosen the top tension slightly.',
        svg: S('Two machine dials: stitch length turned up to 4 to 5 millimetres, and top tension turned down slightly.',
          `<circle class="dg-plate" cx="100" cy="100" r="50"/><circle class="dg-plate" cx="220" cy="100" r="50"/>`
          + D.arrow('M100 100 L132 70', { hi: true }) + D.arrow('M220 100 L196 72', { hi: true })
          + D.label(100, 172, 'stitch length 4–5 mm', { anchor: 'middle', small: true }) + D.label(220, 172, 'top tension: a bit lower', { anchor: 'middle', small: true })) },
      { caption: 'Sew two parallel rows in the seam allowance, about 6 mm apart. Leave long thread tails and don\'t backstitch.',
        svg: S('The edge of a fabric piece with two parallel rows of long stitches about 6 millimetres apart inside the seam allowance, with long thread tails at each end.',
          D.fabric(D.rect(30, 40, 260, 140), 'right') + D.guide('M30 68 H290') + gatherRows({ hi: true, anim: true })
          + `<path class="dg-thread" d="M30 60 q-12 6 -14 20 M30 74 q-10 8 -10 22 M290 60 q12 6 14 20 M290 74 q10 8 10 22"/>`
          + D.measure(260, 60, 260, 74, '') + D.label(268, 54, '6 mm', { small: true }) + D.label(36, 98, 'seam line between the rows', { small: true })) },
      { caption: 'Divide both edges into quarters and match the marks, right sides together.',
        svg: S('A long gathered edge and a shorter edge, each divided into quarters with marks, with lines showing which marks match.',
          D.fabric(D.rect(20, 40, 280, 30), 'right') + D.fabric(D.rect(80, 130, 160, 30), 'right')
          + [0, 1, 2, 3, 4].map((i) => D.notch(20 + i * 70, 70, 0, { hi: true }) + D.notch(80 + i * 40, 130, 180, { hi: true }) + D.guide(`M${20 + i * 70} 78 L${80 + i * 40} 122`)).join('')
          + D.label(160, 30, 'gathered edge', { anchor: 'middle', small: true }) + D.label(160, 180, 'shorter edge', { anchor: 'middle', small: true })) },
      { caption: 'Pull the bobbin threads from both ends, sliding the fabric along until the edge fits. Wind the tails round a pin in a figure of eight.',
        svg: S('The edge drawn up into soft gathers, with arrows pulling the bobbin threads from both ends and the tails wound round a pin.',
          D.fabric('M60 170 L' + wavy(60, 260, 40, 3, 20).slice(1) + ' L260 170 Z', 'right')
          + `<path class="dg-thread dg-hi" d="M60 60 H260 M60 74 H260"/>` + D.arrow('M58 67 H22', { hi: true }) + D.arrow('M262 67 H298', { hi: true })
          + D.pin(270, 100, 30) + `<path class="dg-thread" d="M286 94 c6 6 -6 6 0 12 c6 6 -6 6 0 12"/>` + D.label(298, 140, 'figure of eight', { anchor: 'end', small: true })) },
      { caption: 'Spread the fullness evenly and pin closely. Stitch on the seam line, gathered side up, keeping the folds square to the seam.',
        svg: S('The gathered edge pinned to the shorter edge, with stitching along the seam line and the small folds running at right angles to it.',
          D.fabric(D.rect(30, 110, 260, 70), 'right') + D.fabric(D.rect(30, 30, 260, 90), 'wrong')
          + `<path class="dg-fold-tiny" d="${Array.from({ length: 24 }, (_, i) => `M${40 + i * 10.5} 70 V118`).join(' ')}"/>`
          + D.stitch('M30 104 H290', { hi: true, anim: true }) + D.pin(80, 80, 30, 90) + D.pin(160, 80, 30, 90) + D.pin(240, 80, 30, 90) + D.label(36, 24, 'gathered side up', { small: true })) },
      { caption: 'Take out any gathering thread that shows. Press the seam allowance only, never the gathers.',
        svg: S('The finished gathered seam with the allowance highlighted for pressing and the gathers left soft above it.',
          D.fabric(D.rect(30, 30, 260, 90), 'right') + `<path class="dg-fold-tiny" d="${Array.from({ length: 24 }, (_, i) => `M${40 + i * 10.5} 40 V114`).join(' ')}"/>`
          + D.fabric(D.rect(30, 120, 260, 30), 'wrong') + `<path class="dg-hi-band" d="M40 135 H280"/>` + pressDown(240, 150 - 120)
          + D.label(36, 170, 'press here only', { small: true, hi: true }) + D.label(36, 24, 'leave the gathers soft', { small: true })) },
    ],
    done: 'Gathers: done. Fullness, under control.',
    mistakes: [
      { text: 'Folds uneven and twisting? One row isn\'t enough. Use two rows.',
        compare: D.compare(
          S('Gathers made with one row of stitching: the folds are uneven and lean in different directions.', D.fabric(D.rect(30, 40, 260, 120), 'right') + `<path class="dg-fold-tiny" d="M50 60 L60 150 M74 60 L66 150 M110 60 L126 150 M130 60 L120 150 M180 60 L200 150 M240 60 L232 150 M256 60 L270 150"/>` + D.stitch('M30 60 H290')),
          S('Gathers made with two rows: the folds are even and straight.', D.fabric(D.rect(30, 40, 260, 120), 'right') + `<path class="dg-fold-tiny" d="${Array.from({ length: 22 }, (_, i) => `M${42 + i * 11.5} 60 V150`).join(' ')}"/>` + D.stitch('M30 54 H290') + D.stitch('M30 66 H290'))) },
      { text: 'Thread snapped halfway? You may be pulling the top thread. Pull the bobbin threads, gently, from both ends.' },
      { text: 'Bunched here, sparse there? Divide and match the quarters before you pull up.' },
      { text: 'Gathers flattened into creases? Press the allowance only.' },
    ],
  };

  /* ================= Pleats and tucks ================= */

  const pleatMarks = (hiFolds) => [70, 150, 230].map((x) => D.fold(`M${x} 40 V170`, { hi: hiFolds }) + D.guide(`M${x + 30} 40 V170`)).join('');
  LESSONS['pleats-tucks'] = {
    steps: [
      { caption: 'Mark every fold line and placement line accurately. For pleats pressed outward, mark on the right side with chalk or thread tracing that comes out.',
        svg: S('Fabric right side up with pairs of lines: fold lines drawn dot-dash and placement lines drawn thin.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + pleatMarks(true) + D.label(66, 24, 'fold', { anchor: 'end', small: true }) + D.label(104, 24, 'placement', { small: true })) },
      { caption: 'Fold each pleat along its fold line and bring it to its placement line, following the arrows on the pattern. Pin.',
        svg: S('Each fold line folded over to meet its placement line, with arrows showing the direction and pins holding the folds.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + pleatMarks() + [70, 150, 230].map((x) => D.arrow(`M${x} 100 Q${x + 15} 86 ${x + 28} 100`, { hi: true }) + D.pin(x + 30, 54, 26, 90)).join('')) },
      { caption: 'Check the pleat depth is even, and that the folds follow the straight grain where they\'re meant to.',
        svg: S('Folded pleats with matching depth measurements and a grainline arrow parallel to the folds.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + [100, 180, 260].map((x) => D.fabric(D.rect(x - 14, 30, 14, 150), 'right', { flap: true })).join('')
          + D.measure(86, 190, 100, 190, '') + D.measure(166, 190, 180, 190, '') + D.measure(246, 190, 260, 190, '') + D.grain(56, 160, 56, 50) + D.label(160, 22, 'same depth, on grain', { anchor: 'middle', small: true, hi: true })) },
      { caption: 'Tack across the top inside the seam allowance to hold the pleats. Pressing them? Tack down the length too.',
        svg: S('Pleats held by a row of tacking stitches across the top within the seam allowance.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + [100, 180, 260].map((x) => D.fabric(D.rect(x - 14, 30, 14, 150), 'right', { flap: true })).join('')
          + `<path class="dg-tack dg-hi" d="M30 42 H290"/>` + D.guide('M30 52 H290') + D.label(36, 66, 'tacking in the seam allowance', { small: true })) },
      { caption: 'Press: crisp pleats with a cloth and steam, soft pleats only at the top. Stitch part-way down or edgestitch the folds if the design calls for it.',
        svg: S('Pleats being pressed under a press cloth with an iron, with optional stitching part-way down one fold.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + [100, 180, 260].map((x) => D.fabric(D.rect(x - 14, 30, 14, 150), 'right', { flap: true })).join('')
          + `<path class="dg-cloth" d="M40 70 H280 V150 H40 Z"/>` + pressDown(160, 20) + D.stitch('M98 30 V84', { hi: true }) + D.label(104, 60, 'optional', { small: true })) },
      { caption: 'Attach the waistband, yoke or cuff. Then take the tacking out.',
        svg: S('A waistband stitched across the top of the pleats, with the old tacking stitches faded out.',
          D.fabric(D.rect(30, 30, 260, 150), 'right') + [100, 180, 260].map((x) => D.fabric(D.rect(x - 14, 30, 14, 150), 'right', { flap: true })).join('')
          + D.fabric(D.rect(24, 14, 272, 30), 'right', { hi: true }) + D.ghost(`<path class="dg-tack" d="M30 52 H290"/>`) + D.label(160, 34, 'waistband', { anchor: 'middle', small: true })) },
    ],
    done: 'Pleats and tucks: done. Structured fullness unlocked.',
    mistakes: [
      { text: 'Pleats folding the wrong way? Trouser and skirt pleats have conventions. Follow the pattern arrows.' },
      { text: 'Pleated edge doesn\'t fit the waistband? The marks were off. Re-mark and refold.' },
      { text: 'Pleats twisting? The fabric was cut off grain.' },
      { text: 'Bulky, uneven hem on sharp pleats? Hem before pleating, not after.' },
    ],
  };

  /* ================= Interfacing ================= */

  LESSONS.interfacing = {
    steps: [
      { caption: 'Choose an interfacing slightly lighter than your fabric, with a similar structure: woven for wovens, knit for knits. Always fuse a test piece first.',
        svg: S('A fabric swatch next to a slightly lighter interfacing swatch, and a test piece where the two are fused together.',
          D.fabric(D.rect(30, 50, 80, 80), 'right') + D.fabric(D.rect(130, 50, 80, 80), 'interfacing') + D.fabric(D.rect(230, 50, 60, 80), 'right', { hi: true })
          + D.fabric(D.rect(236, 56, 48, 68), 'interfacing') + D.label(70, 150, 'fabric', { anchor: 'middle', small: true }) + D.label(170, 150, 'a bit lighter', { anchor: 'middle', small: true }) + D.label(260, 150, 'test fuse', { anchor: 'middle', small: true, hi: true })) },
      { caption: 'Cut it on the same grain as the garment piece. To cut bulk, leave off the seam allowances or trim them after fusing, if your fabric allows.',
        svg: S('A collar-shaped piece of fabric with interfacing inside it, cut without seam allowances, both with matching grainline arrows.',
          D.fabric(D.rect(40, 40, 240, 120), 'wrong') + D.fabric(D.rect(56, 56, 208, 88), 'interfacing', { hi: true }) + D.grain(100, 130, 100, 70) + D.grain(220, 130, 220, 70)
          + D.measure(40, 176, 56, 176, 'no SA') ) },
      { caption: 'Glue side down: put the rough or shiny side against the wrong side of the fabric. Cover with a press cloth.',
        svg: S('Cross-section of the layers: fabric wrong side up, interfacing glue side down on it, and a press cloth on top.',
          D.ply(40, 280, 110, 'wrong', { t: 6 }) + `<rect class="dg-fab dg-interfacing" x="60" y="98" width="200" height="8"/><path class="dg-glue" d="${zigzag(60, 260, 106, 1.5, 4)}"/>`
          + `<rect class="dg-cloth" x="50" y="84" width="220" height="8"/>` + D.label(282, 140, 'fabric, wrong side up', { anchor: 'end', small: true })
          + D.callout(200, 106, 60, 150, 'glue side down', { hi: true, anchor: 'start' }) + D.label(50, 78, 'press cloth', { small: true }), XS) },
      { caption: 'Press, don\'t iron. Hold firm for 10–15 seconds, lift, overlap and repeat, using the heat and steam the maker specifies.',
        svg: S('An iron pressing down in overlapping spots, lifting between each one, with a note to hold for 10 to 15 seconds.',
          D.fabric(D.rect(40, 120, 240, 40), 'interfacing') + [`<rect class="dg-press-spot" x="50" y="120" width="90" height="40"/>`, `<rect class="dg-press-spot" x="115" y="120" width="90" height="40"/>`, `<rect class="dg-press-spot" x="180" y="120" width="90" height="40"/>`].join('')
          + [95, 160, 225].map((x) => D.arrow(`M${x} 70 V114`, { kind: 'press', hi: true })).join('') + D.ironIcon(95, 56) + D.label(160, 40, '10–15 s each, then lift', { anchor: 'middle', hi: true })) },
      { caption: 'Let the piece cool completely flat before you move it.',
        why: 'The glue sets as it cools. Move it warm and it can bubble later.',
        svg: S('The fused piece lying flat on the table with a note to leave it until cool.',
          D.fabric(D.rect(40, 70, 240, 80), 'wrong') + D.fabric(D.rect(56, 84, 208, 52), 'interfacing') + D.label(160, 176, 'leave flat until cool', { anchor: 'middle', hi: true })) },
    ],
    done: 'Interfacing: done. Collars and facings will thank you.',
    mistakes: [
      { text: 'Feels like cardboard? The interfacing is too heavy. Go lighter than the fabric.' },
      { text: 'Layers shifted? You slid the iron. Press, lift, press.' },
      { text: 'Bubbling or peeling after a wash? Not enough heat, time or pressure. Hold each spot the full 10–15 seconds.' },
      { text: 'Glue on your iron? The adhesive side was facing up. Glue side always goes down on the fabric.' },
      { text: 'Layers puckering after washing? Pre-shrink the fabric, and the interfacing too if it needs it.' },
    ],
  };

  /* ================= Bias binding ================= */

  const neck = 'M30 40 H110 C110 110 210 110 210 40 H290 V180 H30 Z';
  LESSONS['bias-binding'] = {
    steps: [
      { caption: 'Cut strips on the true bias, four times the finished width plus a little for the turn of cloth. Join them with diagonal seams on the straight grain, pressed open.',
        svg: S('Two bias strips joined end to end with a short diagonal seam pressed open, and a measurement of the strip width.',
          D.fabric('M20 80 L160 80 L190 110 L20 110 Z', 'right') + D.fabric('M130 80 L300 80 L300 110 L160 110 Z', 'right', { flap: true })
          + D.stitch('M145 80 L175 110', { hi: true }) + D.measure(30, 80, 30, 110, '') + D.label(40, 70, '4 × finished width + a little', { small: true })
          + D.grain(220, 140, 280, 140) + D.label(160, 140, 'join on the straight grain', { anchor: 'end', small: true })) },
      { caption: 'Staystitch the garment edge. Making a bound edge? Trim off the seam allowance first, since the binding wraps the raw edge instead of turning it.',
        why: 'Leave the allowance on and the neckline ends up tighter and higher than drafted.',
        svg: S('A neckline with staystitching just inside the edge and the seam allowance beyond it faded out, trimmed away.',
          D.fabric(neck, 'right') + D.ghost(`<path class="dg-hi-band" d="M110 40 C110 110 210 110 210 40"/>`) + D.cut('M118 40 C118 100 202 100 202 40', { hi: true }) + D.stitch('M124 40 C124 92 196 92 196 40')
          + D.label(160, 140, 'trim off the seam allowance', { anchor: 'middle', small: true, hi: true })) },
      { caption: 'Sew the binding to the edge, right sides together. Stretch it very slightly on inward curves like necklines and armholes, and ease it on outward curves.',
        svg: S('Bias binding stitched right sides together around a neckline curve, with small arrows showing it is stretched slightly around the curve.',
          D.fabric(neck, 'right') + `<path class="dg-binding-strip" d="M110 40 C110 110 210 110 210 40"/>` + D.stitch('M116 40 C116 102 204 102 204 40', { hi: true, anim: true })
          + D.arrow('M136 118 Q126 112 120 102', { hi: true }) + D.arrow('M184 118 Q194 112 200 102', { hi: true }) + D.label(160, 140, 'stretch very slightly', { anchor: 'middle', small: true })) },
      { caption: 'Press the binding up and over the edge to the inside, turning its raw edge under.',
        svg: S('Cross-section of the binding wrapped over the garment edge to the inside, with its raw edge turned under.',
          D.ply(40, 220, 96, 'right', { t: 6 }) + D.highlight(`<path class="dg-fab dg-right" d="M190 90 H226 C240 90 240 114 226 114 H184 V108 H226 C234 108 234 96 226 96 H190 Z"/>`)
          + `<path class="dg-fab dg-right" d="M184 108 C176 108 176 114 184 114 Z"/>` + D.arrow('M236 74 Q256 100 236 126', { hi: true }) + D.label(40, 88, 'garment', { small: true }), XS) },
      { caption: 'Finish it off your way: stitch in the ditch from the right side, edgestitch, or slip-stitch by hand on the inside.',
        svg: S('Cross-section of the finished binding with three options marked: stitching in the ditch, edgestitching, or hand slip stitches on the inside.',
          D.ply(40, 220, 96, 'right', { t: 6 }) + `<path class="dg-fab dg-right" d="M190 90 H226 C240 90 240 114 226 114 H184 V108 H226 C234 108 234 96 226 96 H190 Z"/>`
          + D.stitch('M192 80 V122', { hi: true }) + D.label(192, 74, 'in the ditch', { anchor: 'middle', small: true }) + D.label(60, 140, 'or edgestitch, or slip-stitch by hand', { small: true }), XS) },
    ],
    done: 'Bias binding: done. Clean curves, no facing needed.',
    mistakes: [
      { text: 'Strips twisting and rippling? They\'re off the true bias. Recut at exactly 45°.' },
      { text: 'Neckline pulling in and cupping? The binding was stretched too much. Ease off.',
        compare: D.compare(
          S('A bound neckline pulled too tight, so the fabric around it cups and puckers.', D.fabric(neck, 'right') + `<path class="dg-binding-strip" d="M118 40 C126 94 194 94 202 40"/>` + `<path class="dg-bad-mark" d="M100 90 q8 -6 14 2 M206 92 q-8 -6 -14 2 M160 120 q-6 -6 0 -12"/>`),
          S('A bound neckline lying flat.', D.fabric(neck, 'right') + `<path class="dg-binding-strip" d="M110 40 C110 110 210 110 210 40"/>`)) },
      { text: 'Neckline tighter and higher than drafted? The seam allowance stayed on. Trim it off for a bound edge.' },
      { text: 'Binding width uneven? Press the wrap before the final stitching.' },
    ],
  };
})();
