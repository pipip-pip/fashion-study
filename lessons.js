/* Visual lessons: step-by-step diagrams for technique cards.
 * Each lesson: { steps: [{ svg, caption, why? }], done, mistakes: [{ text, compare? }] }.
 * Captions follow docs/voice-and-visuals.md (2 sentences max). Diagrams are drawn
 * originally from DG building blocks; never traced from any book.
 */
const LESSONS = (() => {
  'use strict';
  const D = DG;
  const XS = '18 34 284 128'; // zoomed canvas for French seam cross-sections

  /* ================= French seam (cross-section) ================= */

  // Two layers, wrong sides together. Raw edges at the right.
  const fsLayers = (x2 = 270) => D.ply(40, x2, 70, 'right') + D.ply(40, x2, 84, 'wrong');
  const fsNames = D.label(40, 62, 'piece A', { small: true }) + D.label(40, 116, 'piece B', { small: true });

  // After turning: right sides together, trimmed allowance tucked inside the fold.
  function fsTurned({ hiAllowance, stitch2, hiStitch2, anim2, whiskers } = {}) {
    let s = D.ply(40, 230, 67, 'wrong') + D.ply(40, 230, 95, 'right');
    s += `<path class="dg-fab dg-wrong" d="M230 67 C262 67 262 109 230 109 L230 102 C255 102 255 74 230 74 Z"/>
          <path class="dg-fab dg-right" d="M230 74 C255 74 255 102 230 102 L230 95 C246 95 246 81 230 81 Z"/>
          <path class="dg-ply-edge" d="M230 67 C262 67 262 109 230 109 M230 81 C246 81 246 95 230 95"/>`;
    const allowance = D.ply(224, 242, 81, 'right', { t: 3.5 }) + D.ply(224, 242, 88, 'wrong', { t: 3.5 });
    s += hiAllowance ? D.highlight(allowance) : allowance;
    s += D.stitch('M239 79 V97');
    if (stitch2) s += D.stitch('M216 60 V116', { hi: hiStitch2, anim: anim2 });
    if (whiskers) s += `<path class="dg-bad-mark" d="M254 80 q6 -3 10 -9 M255 88 q8 1 13 -2 M254 96 q6 3 9 9"/>`;
    return s;
  }

  const frenchSeam = {
    steps: [
      {
        caption: 'Wrong sides together for this one. Yes, it feels backwards, and that\'s the French seam magic.',
        svg: D.svg('Cross-section of two layers of fabric stacked with their wrong sides touching and right sides facing out. Raw edges line up on the right.',
          D.anim('drop', D.ply(40, 270, 70, 'right', { hi: true })) + D.ply(40, 270, 84, 'wrong') + fsNames
          + D.callout(150, 84, 150, 146, 'wrong sides touching', { anchor: 'middle' }), XS),
      },
      {
        caption: 'Stitch 1 cm from the raw edge on a 1.5 cm allowance. Working with a 1 cm allowance? Stitch at 5 mm instead.',
        svg: D.svg('Cross-section of the two layers with a line of stitching through both, 1 centimetre in from the raw edges.',
          fsLayers() + fsNames + D.stitch('M210 60 V108', { hi: true, anim: true }) + D.measure(210, 126, 270, 126, '1 cm'), XS),
      },
      {
        caption: 'Trim the allowance to about 3 mm. Close trimming now means no fuzz peeks through later.',
        svg: D.svg('Cross-section of the stitched layers. The seam allowance is cut back to about 3 millimetres from the stitching; the trimmed-off part is faded.',
          fsLayers(228) + D.ghost(D.ply(228, 270, 70, 'right') + D.ply(228, 270, 84, 'wrong'))
          + fsNames + D.stitch('M210 60 V108') + D.cut('M228 56 V112', { hi: true }) + D.measure(210, 126, 228, 126, '≈3 mm'), XS),
      },
      {
        caption: 'Press the seam to one side or open. A crisp press here gives you a sharp turn next.',
        svg: D.svg('An iron presses down on the trimmed, stitched seam allowance.',
          fsLayers(228) + fsNames + D.stitch('M210 60 V108') + D.arrow('M219 44 V62', { kind: 'press', iron: [219, 40], hi: true }), XS),
      },
      {
        caption: 'Fold along the seam so right sides are together, with the stitching exactly on the fold. Press.',
        why: 'This fold is what traps the raw edges inside a neat little tube.',
        svg: D.svg('Cross-section after folding: the fabric now has right sides together, folded exactly on the first stitching line. The trimmed allowance sits inside the fold.',
          fsTurned({ hiAllowance: true }) + D.fold('M258 54 V122', { hi: true })
          + D.callout(233, 88, 40, 146, 'raw edges tucked inside', { anchor: 'start' }) + D.label(264, 50, 'fold', { small: true }), XS),
      },
      {
        caption: 'Stitch 5 mm from the fold. Those trimmed edges are now sealed in for good.',
        svg: D.svg('Cross-section of the folded seam with a second line of stitching 5 millimetres from the fold, enclosing the trimmed raw edges.',
          fsTurned({ stitch2: true, hiStitch2: true, anim2: true }) + D.measure(216, 128, 254, 128, '5 mm'), XS),
      },
      {
        caption: 'Press the finished seam to one side, towards the back by convention.',
        svg: D.svg('Fabric seen from the right side: a front panel and a back panel joined by the finished French seam, with an iron and arrow pressing the seam towards the back.',
          D.fabric(D.rect(30, 36, 130, 124), 'right') + D.fabric(D.rect(160, 36, 130, 124), 'right')
          + D.cut('M160 36 V160') + D.ghost(D.stitch('M168 36 V160'))
          + D.arrow('M150 98 H196', { kind: 'press', iron: [124, 86], hi: true })
          + D.label(95, 178, 'front', { anchor: 'middle' }) + D.label(225, 178, 'back', { anchor: 'middle' })),
      },
    ],
    done: 'French seam: done. That\'s couture-level insides.',
    mistakes: [
      { text: 'Seam ended up on the outside? You started right sides together out of habit. Unpick, flip to wrong sides together and go again.' },
      {
        text: 'Whiskers of thread poking through the second row? The allowance wasn\'t trimmed close enough. Unpick the second row, trim to about 3 mm and restitch.',
        compare: D.compare(
          D.svg('Finished French seam in cross-section with frayed threads poking out past the fold.', fsTurned({ stitch2: true, whiskers: true }) + D.callout(262, 88, 290, 146, 'whiskers', { anchor: 'end', bad: true }), XS),
          D.svg('Finished French seam in cross-section with the raw edges fully enclosed and nothing showing past the fold.', fsTurned({ stitch2: true }), XS),
        ),
      },
      { text: 'Garment came out bigger or smaller than drafted? The two stitching widths have to add up to your seam allowance: 1 cm + 5 mm on a 1.5 cm allowance.' },
      { text: 'Puckering on a tight curve? The enclosed allowance can\'t spread there. Save French seams for straight or gentle curves.' },
    ],
  };

  /* ================= Darts (flat, wrong side) ================= */

  const dPanel = D.fabric(D.rect(30, 20, 260, 160), 'wrong') + D.label(40, 36, 'wrong side', { small: true });
  const dFlap = D.fabric('M160 180 L160 60 L134 180 Z', 'wrong', { flap: true });
  // Close-up of a dart point, for the tie-off step and the blunt-point mistake.
  const dZoom = (body) => D.fabric(D.rect(20, 10, 280, 180), 'wrong') + D.fabric('M160 190 L160 30 L112 190 Z', 'wrong', { flap: true }) + D.fold('M160 192 V24') + body;

  const darts = {
    steps: [
      {
        caption: 'Mark both dart legs and the point on the wrong side. Accurate marks now mean a dart that lands exactly where it was drafted.',
        svg: D.svg('A piece of fabric, wrong side up, with a narrow triangular dart marked: two legs meeting at a point near the middle.',
          dPanel + D.grain(70, 150, 70, 60) + D.stitch('M134 180 L160 60 L186 180', { hi: true }) + D.dot(160, 60, { hi: true })
          + D.callout(160, 60, 214, 48, 'point') + D.callout(182, 160, 214, 150, 'dart legs')),
      },
      {
        caption: 'Fold the dart right sides together, matching the legs exactly. Pin across the dart.',
        svg: D.svg('The dart folded along its centre so the two legs sit on top of each other, held with two pins placed across the dart.',
          dPanel + D.anim('flip', dFlap, { ox: 160, oy: 120 }) + D.fold('M160 182 V58', { hi: true })
          + D.pin(108, 150, 60) + D.pin(122, 112, 46) + D.label(170, 120, 'fold', { small: true })),
      },
      {
        caption: 'Stitch from the wide end to the point. Over the last centimetre, run right along the fold so it tapers to nothing.',
        why: 'That gentle taper is what stops a bubble forming at the tip.',
        svg: D.svg('Stitching runs from the wide end of the folded dart up to the point, curving to run right along the fold for the last centimetre.',
          dPanel + dFlap + D.fold('M160 182 V58') + D.stitch('M134 180 L156 85 Q159 70 160 60', { hi: true, anim: true })
          + D.arrow('M118 156 L130 104', { kind: 'stitch' }) + D.callout(158.5, 75, 206, 60, 'last 1 cm: on the fold')),
      },
      {
        caption: 'Skip the backstitch at the point. Leave long tails and tie a knot, or shorten your stitch for the last few stitches.',
        svg: D.svg('Close-up of the dart point: the stitching ends exactly at the fold and two long thread tails are tied in a knot.',
          dZoom(D.stitch('M112 190 L154 64 Q158 46 160 30') + `<path class="dg-thread dg-hi" d="M160 30 C170 16 190 22 214 10 M160 30 C176 34 196 28 222 40"/><circle class="dg-hi-fill" cx="176" cy="26" r="4"/>`
            + D.callout(176, 26, 234, 70, 'tie off here') + D.label(234, 88, 'no backstitch', { small: true }))),
      },
      {
        caption: 'Press the dart flat as sewn, then over a ham. Vertical darts go towards the centre, horizontal darts downwards.',
        why: 'The ham keeps the curve your dart just built.',
        svg: D.svg('A panel with two vertical darts, each pressed towards the centre line, with an iron and arrows showing the direction.',
          dPanel + D.guide('M160 24 V176') + D.label(160, 192, 'centre', { anchor: 'middle', small: true })
          + D.fabric('M110 180 L110 70 L124 180 Z', 'wrong', { flap: true }) + D.fabric('M210 180 L210 70 L196 180 Z', 'wrong', { flap: true })
          + D.stitch('M124 180 L110 70') + D.stitch('M196 180 L210 70')
          + D.arrow('M98 130 H136', { kind: 'press', hi: true }) + D.arrow('M222 130 H184', { kind: 'press', hi: true })
          + D.ironIcon(160, 56)),
      },
    ],
    done: 'Darts: done. Flat fabric, now with shape.',
    mistakes: [
      {
        text: 'Bubble or dimple at the tip? That\'s a blunt point or a backstitch. Restitch so the last stitches run right along the fold, then tie off.',
        compare: D.compare(
          D.svg('Close-up of a dart point where the stitching meets the fold at a sharp angle, leaving a bubble of fabric at the tip.',
            dZoom(D.stitch('M112 190 L146 80 L160 64') + `<path class="dg-bad-mark" d="M160 64 q12 -10 4 -24 q-4 -8 -4 -10"/>`
              + D.callout(166, 50, 232, 60, 'bubble', { bad: true }))),
          D.svg('Close-up of a dart point where the stitching tapers smoothly onto the fold and ends in a tied knot.',
            dZoom(D.stitch('M112 190 L154 64 Q158 46 160 30') + `<path class="dg-thread" d="M160 30 C170 16 190 22 214 10 M160 30 C176 34 196 28 222 40"/>`)),
        ),
      },
      { text: 'Stitching line bowing outwards? Redraw the leg with a ruler (or the drafted curve) and stitch right on it.' },
      { text: 'Left and right darts don\'t match? Check both are the same length and angle before you press anything.' },
      { text: 'Pressed it flat on the board? Give it a second press over a ham to bring the shape back.' },
    ],
  };

  /* ================= Set-in sleeve ================= */

  const CAP = [
    [[40, 120], [70, 70], [120, 32], [160, 32]],
    [[160, 32], [200, 32], [250, 70], [280, 120]],
  ];
  const sleevePath = (capD = 'M40 120 C70 70 120 32 160 32 C200 32 250 70 280 120') => capD + ' L240 190 L80 190 Z';
  // Notch at position T on the cap, pointing into the sleeve.
  const capNotch = (T, opts) => {
    const p = D.at(CAP, T);
    return D.notch(p.x, p.y, Math.atan2(p.ny, p.nx) * 180 / Math.PI + 90, opts);
  };
  const notches = (opts) => capNotch(0.42, opts) + capNotch(0.5, opts) + capNotch(1, opts) + capNotch(1.55, opts);
  const sleeve = (opts = {}) => D.fabric(sleevePath(opts.capD), 'right', opts) + notches(opts.hiNotches ? { hi: true } : {});
  const sleeveNames = D.label(22, 190, 'back', { small: true }) + D.label(298, 190, 'front', { small: true, anchor: 'end' });
  const easeStitch = (opts) => D.stitch(D.offsetPath(CAP, 6, 0.45, 1.55), opts);
  const rippledCap = (amp) => D.offsetPath(CAP, 0, 0, 0.45) + D.offsetPath(CAP, 0, 0.45, 1.55, { wave: amp, waves: 16 }).replace('M', ' L') + D.offsetPath(CAP, 0, 1.55, 2).replace('M', ' L');

  // The armhole seen from inside the garment (garment wrong side out, sleeve right side out inside it).
  const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
  const onRing = (deg, rx = 66, ry = 76) => [160 + rx * Math.cos(deg * Math.PI / 180), 105 + ry * Math.sin(deg * Math.PI / 180)];
  const armhole = D.fabric(D.rect(14, 8, 292, 186) + ' ' + ell(160, 105, 72, 82), 'wrong', { extra: 'fill-rule="evenodd"' })
    + D.fabric(ell(160, 105, 66, 76), 'right') + D.label(20, 24, 'garment:', { small: true }) + D.label(20, 38, 'wrong side out', { small: true });
  const ringPin = (deg, len = 24) => { const [x, y] = onRing(deg, 82, 92); return D.pin(x, y, len, deg + 180); };

  const setInSleeve = {
    steps: [
      {
        caption: 'Find your notches before anything else. One notch marks the front, two mark the back, and the centre notch meets the shoulder seam.',
        why: 'Matching notches is what stops a sleeve twisting on the body.',
        svg: D.svg('A one-piece sleeve, right side up. The cap has a single notch on the front side, two notches on the back side and one notch at the top centre.',
          sleeve({ hiNotches: true }) + D.grain(160, 172, 160, 80) + sleeveNames
          + D.callout(160, 32, 160, 14, 'centre → shoulder seam', { anchor: 'middle' }) + D.callout(D.at(CAP, 0.46).x, D.at(CAP, 0.46).y, 8, 40, '2 = back', { anchor: 'start' }) + D.callout(D.at(CAP, 1.55).x, D.at(CAP, 1.55).y, 312, 40, '1 = front', { anchor: 'end' })),
      },
      {
        caption: 'Ease-stitch the cap between the notches with a long machine stitch. Keep it in the seam allowance, just beside the seamline.',
        svg: D.svg('The sleeve with a row of long machine stitches running around the cap from the back notches to the front notch, inside the seam allowance.',
          sleeve() + D.guide(D.offsetPath(CAP, 12)) + easeStitch({ hi: true, anim: true }) + sleeveNames
          + D.callout(160, 38, 160, 120, 'ease stitching', { anchor: 'middle' }) + D.label(160, 136, '(long stitch length)', { anchor: 'middle', small: true })),
      },
      {
        caption: 'Gently pull the threads so the cap starts to curl. Spread the fullness evenly, with no tucks or pleats.',
        svg: D.svg('The ease stitching pulled up: the cap edge has a slight, even ripple between the notches and arrows show the threads being drawn up from each end.',
          D.anim('fade', sleeve({ capD: rippledCap(1.4) })) + easeStitch({ hi: true }) + sleeveNames
          + D.arrow(`M${D.at(CAP, 0.45).x - 4} ${D.at(CAP, 0.45).y + 6} l-22 18`, { hi: true })
          + D.arrow(`M${D.at(CAP, 1.55).x + 4} ${D.at(CAP, 1.55).y + 6} l22 18`, { hi: true })
          + D.label(160, 120, 'even ripple, no tucks', { anchor: 'middle', small: true })),
      },
      {
        caption: 'Steam the cap over a tailor\'s ham to shrink out the fullness. Press the seam allowance only, not up into the cap.',
        why: 'Shrinking the ease now gives you a smooth, round cap later.',
        svg: D.svg('The sleeve cap draped over a tailor\'s ham. The seam allowance around the cap is highlighted and an iron presses only there.',
          `<ellipse class="dg-ham" cx="160" cy="150" rx="124" ry="44"/>` + D.label(160, 186, 'tailor\'s ham', { anchor: 'middle', small: true })
          + `<g transform="translate(32 56) scale(0.8)">${sleeve({ capD: rippledCap(0.6) })}<path class="dg-hi-band" d="${D.offsetPath(CAP, 5, 0.3, 1.7)}"/></g>`
          + D.arrow('M252 26 L222 58', { kind: 'press', iron: [266, 16], hi: true }) + D.label(20, 30, 'seam allowance only', { small: true, hi: true })),
      },
      {
        caption: 'Stitch the underarm seam, right sides together. Press it open before you go further.',
        svg: D.svg('The sleeve folded in half lengthwise, right sides together, with the underarm seam stitched along the open side.',
          D.fabric('M160 32 C200 32 250 70 280 120 L240 190 L160 190 Z', 'wrong') + D.fold('M160 30 V192')
          + D.stitch('M266 120 L229 186', { hi: true, anim: true }) + D.label(150, 110, 'fold', { small: true, anchor: 'end' })
          + D.callout(250, 150, 290, 170, 'underarm seam', { anchor: 'end' })),
      },
      {
        caption: 'Garment wrong side out, sleeve right side out. Slip the sleeve into the armhole so right sides face and the underarm seams meet.',
        svg: D.svg('Looking into the armhole of the garment, which is wrong side out. The sleeve, right side out, sits inside the armhole with its underarm seam lined up with the garment side seam.',
          armhole + D.label(160, 100, 'sleeve:', { anchor: 'middle', small: true }) + D.label(160, 114, 'right side out', { anchor: 'middle', small: true })
          + D.anim('fade', D.arrow('M292 160 Q262 120 222 112', { hi: true }))
          + D.cut('M160 181 V194', { hi: true }) + D.callout(160, 181, 124, 184, 'seams meet', { hi: true, anchor: 'end' })),
      },
      {
        caption: 'Pin the key points: shoulder seam to centre notch, two back notches, one front notch. Spread the ease evenly between them.',
        svg: D.svg('The sleeve inside the armhole with pins at the shoulder seam, the two back notches, the front notch and the underarm seam.',
          armhole + ringPin(-90) + ringPin(198) + ringPin(208) + ringPin(-18) + ringPin(90)
          + `<path class="dg-hi-band" d="M${onRing(205, 66, 76)} A66 76 0 0 1 ${onRing(-20, 66, 76)}"/>`
          + D.label(160, 108, 'ease spread evenly', { anchor: 'middle', small: true, hi: true })
          + D.label(22, 92, '2 back', { small: true }) + D.label(298, 76, '1 front', { small: true, anchor: 'end' })),
      },
      {
        caption: 'Stitch with the sleeve side up, starting at the underarm seam. Leave the seam allowances at the underarm upright; don\'t trim or clip them.',
        why: 'Sleeve side up lets you see and smooth the ease as you go.',
        svg: D.svg('Stitching runs all the way around the armhole, starting and ending at the underarm seam, with the sleeve on top.',
          armhole + D.stitch(`M160 175 A60 70 0 1 1 160 35 A60 70 0 1 1 160 175`, { hi: true, anim: true })
          + D.arrow('M132 178 Q118 174 108 166', { kind: 'stitch' })
          + D.label(160, 100, 'sleeve side up', { anchor: 'middle', small: true }) + D.callout(160, 175, 124, 184, 'start here', { anchor: 'end' })),
      },
      {
        caption: 'Turn it out and check the cap. Puckers? Totally normal on your first sleeves. Unpick that section and restitch.',
        svg: D.svg('The finished sleeve from the right side, with a smooth, rounded cap and an even stitching line around the armhole.',
          sleeve() + D.stitch(D.offsetPath(CAP, 10)) + sleeveNames + D.label(160, 120, 'smooth cap, no puckers', { anchor: 'middle', small: true })),
      },
    ],
    done: 'Set-in sleeve: done. Smooth caps are the tricky part, and you\'ve just walked through it.',
    mistakes: [
      {
        text: 'Puckers or tiny pleats in the cap? Totally normal at first. Unpick that section, spread the ease again and restitch.',
        compare: D.compare(
          D.svg('A sleeve cap with small puckers and pleats along the armhole stitching.',
            sleeve({ capD: rippledCap(3) }) + D.stitch(D.offsetPath(CAP, 10, 0, 2, { wave: 3, waves: 16 }))
            + `<path class="dg-bad-mark" d="M112 52 l6 10 M142 40 l4 11 M178 40 l-4 11 M208 52 l-6 10"/>`),
          D.svg('A sleeve cap with a smooth curve and even stitching.', sleeve() + D.stitch(D.offsetPath(CAP, 10))),
        ),
      },
      { text: 'Sleeve twisting on the body? Check the notches: one to the front, two to the back. It may be in the wrong armhole.' },
      { text: 'The cap just won\'t ease in? There may be too much ease in the pattern, or the fabric won\'t ease. Sample it, and try another sleeve style or fabric if it keeps happening.' },
      { text: 'Cap looks flattened? The iron went up past the stitching. Press the seam allowance only.' },
    ],
  };

  return { 'french-seam': frenchSeam, darts, 'set-in-sleeve': setInSleeve };
})();
