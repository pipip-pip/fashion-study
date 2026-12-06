/* Sewing words in plain English, for absolute beginners.
 * Glossary.linkify(text) turns known terms into tappable buttons; tapping one
 * opens a short definition. Each term is linked once per text (its first use).
 * Definitions follow docs/voice-and-visuals.md, "Beginner layer".
 */
const Glossary = (() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // [name, [words that point here], definition]
  const TERMS = [
    // Fabric sides and edges
    ['Right side', ['right side', 'right sides', 'good side', 'good sides', 'right side out', 'right side up'],
      'The "good" side of the fabric: the side people see on the finished garment. In the pictures it has diagonal stripes.'],
    ['Wrong side', ['wrong side', 'wrong sides', 'back side', 'back sides', 'wrong side out', 'wrong side up', 'inside out'],
      'The back of the fabric: the side that ends up hidden on the inside. In the pictures it is plain, with no stripes.'],
    ['Right sides together', ['right sides together', 'good sides together', 'right sides face', 'good sides facing'],
      'Put the two pieces face to face, good sides touching. While you sew you see the back sides. This is how most seams start.'],
    ['Wrong sides together', ['wrong sides together', 'back sides touching', 'wrong sides touching'],
      'Put the two pieces back to back, so the good sides face out. Only a few techniques, like the French seam, start this way.'],
    ['Raw edge', ['raw edge', 'raw edges', 'cut edge', 'cut edges'],
      'The edge where the fabric was cut with scissors. It has no finish, so loose threads can come away from it (it frays).'],
    ['Selvedge', ['selvedge', 'selvedges'],
      'The two long edges of the fabric as it comes off the roll. They are finished at the factory, so they don\'t fray. They often look a little different, sometimes with tiny holes or printed text.'],

    // Seams
    ['Seam', ['seam', 'seams'],
      'The line where two pieces of fabric are sewn together.'],
    ['Seam allowance', ['seam allowance', 'seam allowances', 'allowance', 'allowances', 'edge strip', 'edge strips'],
      'The strip of fabric between the cut edge and the line you sew on. It\'s extra fabric so your stitches don\'t sit right on the fraying edge. Your pattern tells you how wide it is, often 1 cm or 1.5 cm.'],
    ['Seam line', ['seam line', 'seamline', 'stitching line', 'line you sew on'],
      'The line you sew along. It sits a seam allowance\'s width in from the cut edge.'],
    ['Enclosed seam', ['enclosed seam', 'enclosed seams'],
      'A seam that ends up hidden between two layers of fabric, like the seam round a collar or facing (a lining strip that neatens an edge such as a neckline).'],
    ['Seam finish', ['seam finish', 'seam finishes', 'finish each allowance', 'finish them together'],
      'Anything you do to a raw edge so it stops fraying: zigzag, overlocking, pinking or wrapping it in a strip of fabric.'],

    // Sewing machine
    ['Stitch length', ['stitch length', 'long stitch', 'longest stitch', 'long machine stitch'],
      'How long each machine stitch is, set with a dial or button. About 2.5 mm is normal sewing. 4 to 5 mm is a long stitch, used for stitches you\'ll pull up or take out.'],
    ['Backstitch (machine)', ['backstitch', 'backstitches', 'backstitching', 'sew backwards'],
      'On the machine: sew a few stitches, hold the reverse button to sew a few backwards, then go forwards again. It locks the stitching so it doesn\'t unravel. By hand, a backstitch is a small stitch made back over the last one, for the same purpose.'],
    ['Tie off', ['tie off', 'tie a knot', 'tie the threads', 'tied knot', 'tie them in a knot'],
      'Instead of backstitching, pull both thread ends to the same side and knot them together. Gentler on delicate fabric and dart points.'],
    ['Needle plate', ['needle plate', 'guide on the needle plate', 'metal plate'],
      'The flat metal plate under the needle. It has engraved lines with numbers (in mm or inches). Keep the fabric edge on the line that matches your seam allowance, and your seam will be straight and the right width.'],
    ['Presser foot', ['presser foot'],
      'The small metal foot that holds the fabric down while the machine sews. A lever lifts and lowers it.'],
    ['Pivot', ['pivot'],
      'Turning a corner or a tight curve: stop with the needle down in the fabric, lift the presser foot, turn the fabric, lower the foot and carry on.'],
    ['Top tension', ['top tension', 'tension', 'tension dial'],
      'The dial that sets how tightly the top thread is pulled. Normal sewing needs the middle setting. For gathering you loosen it a little, so the bottom thread slides easily.'],
    ['Bobbin thread', ['bobbin thread', 'bobbin threads', 'bottom thread', 'bottom threads'],
      'The thread that comes from the small spool (bobbin) under the needle plate. It forms the underside of every machine stitch.'],
    ['Zigzag stitch', ['zigzag', 'zigzag stitch'],
      'A machine stitch that swings left and right. Sewn over a raw edge, it wraps the threads and stops fraying.'],
    ['Overlock', ['overlock', 'overlocked', 'overlocker', 'serger'],
      'An overlocker (also called a serger) is a separate machine that trims the edge and wraps it in thread in one go. Most shop-bought clothes have overlocked seams inside.'],
    ['Staystitch', ['staystitch', 'staystitching', 'staystitched'],
      'A line of normal machine stitching through one layer only, just inside the seam line, sewn right after cutting. It stops curved edges like necklines stretching out of shape.'],
    ['Edgestitch', ['edgestitch', 'edgestitching', 'sew close to the fold'],
      'A line of stitching very close to a fold or seam, about 1 to 2 mm away. It holds things flat and shows on the outside, so sew it neatly.'],
    ['Stitch in the ditch', ['stitch in the ditch', 'the ditch', 'sew exactly in the groove'],
      'Sewing from the good side exactly in the groove of an existing seam. The stitches sink into the groove and almost disappear, while they catch a layer underneath.'],

    // Cutting and marking
    ['Pattern piece', ['pattern piece', 'pattern pieces', 'paper pattern'],
      'A paper shape for one part of the garment (front, back, sleeve...). You pin it on the fabric and cut around it.'],
    ['Grainline', ['grainline', 'grainline arrow', 'grain', 'straight grain'],
      'The direction of the threads running along the length of the fabric, parallel to the selvedge. The long arrow on a pattern piece must sit parallel to the selvedge, or the garment will twist and hang badly.'],
    ['Bias', ['bias', 'true bias', 'bias-cut', 'bias strips', 'bias strip', 'diagonal'],
      'The diagonal direction across the fabric, at 45° to the threads. Fabric cut on the bias stretches and drapes. That\'s why bias strips bend smoothly round curves.'],
    ['Place on fold', ['place on fold'],
      'A note on a pattern edge: lay that edge exactly on the folded edge of the fabric. When you unfold it you get one whole, symmetrical piece.'],
    ['Nap', ['nap'],
      'A fabric surface with a direction, like velvet, corduroy or faux fur. Stroke it one way and it looks different. Every piece must point the same way or the colours won\'t match.'],
    ['One-way print', ['one-way print', 'one-way prints', 'one-way fabric'],
      'A print with a top and bottom (for example, flowers all growing upward). Every pattern piece has to face the same direction.'],
    ['Notch', ['notch', 'notches'],
      'Two meanings. 1) A small triangle mark on the edge of a pattern piece that shows which points line up when you join pieces. You mark it with a tiny 3 mm snip. 2) On outward curves, "notching" means cutting small V-shapes out of the seam allowance.'],
    ['Placement line', ['placement line', 'placement lines', 'fold line', 'fold lines'],
      'Lines printed on a pattern piece that show where to fold the fabric (fold line) or where to put something, like a pleat or pocket (placement line). Copy them onto the fabric.'],
    ['Thread tracing', ['thread tracing'],
      'Marking a line with long, loose hand stitches in a contrast thread. It shows on both sides and pulls out cleanly afterwards.'],
    ['Trim', ['trim', 'trimmed', 'trimming'],
      'Cut away some of the extra fabric with scissors, without cutting your stitches.'],
    ['Clip', ['clip', 'clips', 'clipped', 'snip', 'snips', 'snipped'],
      'A small straight cut into the seam allowance toward the stitching, stopping just before it. It lets an inward curve spread out so it lies flat.'],
    ['Grade', ['grade', 'grading'],
      'Trimming each layer of a seam allowance to a different width, so the edges are staggered. This stops a thick, lumpy ridge.'],
    ['Pinking shears', ['pinking shears', 'pinked'],
      'Scissors with zigzag blades. A zigzag cut edge frays less than a straight one.'],

    // Pressing
    ['Press', ['press', 'presses', 'pressed', 'pressing'],
      'Put the iron down, hold it, lift it straight up, and move to the next spot. Don\'t slide it back and forth: that\'s ironing, and it stretches the fabric out of shape.'],
    ['Press cloth', ['press cloth'],
      'A thin cotton cloth laid between the iron and the fabric. It stops shine marks, scorching and glue getting on the iron.'],
    ['Tailor\'s ham', ['tailor\'s ham', 'ham'],
      'A firm, stuffed cushion shaped a bit like a ham. You press curved areas (darts, curved seams, sleeve tops) over it, so they keep their rounded shape.'],
    ['Seam roll', ['seam roll'],
      'A firm, sausage-shaped cushion. You press long, narrow seams like sleeve seams over it, so only the seam gets pressed.'],
    ['Sleeve board', ['sleeve board'],
      'A small ironing board that fits inside a sleeve, so you can press it without creasing the other side.'],
    ['Interfacing', ['interfacing', 'fuse', 'fused', 'fusing', 'fusible'],
      'An extra layer added to the wrong side of fabric to make it firmer, for collars, cuffs and waistbands. Fusible interfacing has glue on one side and sticks on when you press it.'],

    // Hand sewing
    ['Tacking', ['tacking', 'tack', 'tacked'],
      'Long, temporary hand stitches that hold layers together until you machine-sew. You pull them out afterwards. (In American English: basting.)'],
    ['Running stitch', ['running stitch', 'running stitches'],
      'The simplest hand stitch: the needle goes in and out of the fabric in a straight line.'],
    ['Slip stitch', ['slip stitch', 'slip-stitch', 'slip-stitched'],
      'A nearly invisible hand stitch. The thread travels inside a fold and only picks up a thread or two of the garment.'],
    ['Catch stitch', ['catch stitch', 'catch-stitch'],
      'A hand stitch that forms a row of small Xs. It holds a hem flat but stays a bit stretchy.'],

    // Shaping and garment parts
    ['Dart', ['dart', 'darts'],
      'A long, thin triangle of fabric folded and sewn closed. It turns flat fabric into a 3D shape for curves like the bust, waist or hips.'],
    ['Dart legs', ['dart legs', 'legs'],
      'The two long sides of a dart\'s triangle. You sew along them.'],
    ['Ease', ['ease', 'ease-stitch', 'ease stitching', 'fullness', 'eased'],
      'Fitting a slightly longer edge onto a shorter one without any pleats or tucks. You sew long stitches and pull them gently so the fabric bunches very slightly.'],
    ['Sleeve cap', ['cap', 'sleeve cap'],
      'The rounded top of a sleeve, which is sewn into the armhole.'],
    ['Armhole', ['armhole'],
      'The opening in the garment body where the sleeve is sewn in.'],
    ['Underarm seam', ['underarm seam', 'underarm seams', 'underarm'],
      'The seam that runs under the arm: on the sleeve it closes the sleeve into a tube, and on the body it\'s where the side seam meets the armhole.'],
    ['Gathers', ['gathers', 'gathering', 'gathered'],
      'Lots of tiny soft folds made by pulling up long stitches, so a wide piece of fabric fits a shorter edge. Think of a full skirt on a waistband.'],
    ['Pleat', ['pleat', 'pleats'],
      'A fold of fabric that is folded over and held at the top. Unlike gathers, pleats are neat and evenly spaced.'],
    ['Hem', ['hem', 'hems', 'hemline', 'blind hem', 'double-fold'],
      'The finished bottom edge of a garment or sleeve. The hemline is where that edge will sit. The fabric below it is folded up inside.'],
    ['Binding', ['binding', 'bias binding', 'bound edge'],
      'A narrow strip of fabric (usually cut on the bias) that wraps around a raw edge to neaten it. It shows as a slim band.'],
    ['Fell', ['fell'],
      'The folded-over, stitched-down part of a flat-felled seam. Look at the inside leg of jeans: that strong double-stitched seam is a fell.'],
    ['Yoke', ['yoke'],
      'A shaped piece at the top of a garment, like across the shoulders of a shirt or the hips of a skirt.'],
    ['Woven and knit', ['woven', 'wovens', 'knit', 'knits'],
      'Woven fabric (cotton shirting, denim) is made of threads crossing over and under, and barely stretches. Knit fabric (T-shirt jersey) is made of loops, like knitting, and stretches.'],
    ['Inward / outward curve', ['inward curve', 'inward curves', 'outward curve', 'outward curves', 'concave', 'convex', 'opposite curves'],
      'An inward (concave) curve dips in, like a neckline. An outward (convex) curve bulges out, like the edge of a round collar.'],
    ['Turn of cloth', ['turn of cloth'],
      'The small amount of fabric that gets used up when fabric folds over its own thickness. Thicker fabric uses up more.'],
    ['Lining fabrics', ['lining', 'habotai', 'lawn'],
      'Light, smooth fabrics. Lining goes inside garments. Habotai is a soft, thin silk. Lawn is a fine, crisp cotton.'],
  ];

  const lookup = new Map();
  TERMS.forEach(([, words], i) => words.forEach((w) => lookup.set(w.toLowerCase(), i)));
  const words = [...lookup.keys()].sort((a, b) => b.length - a.length);
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RE = new RegExp(`\\b(?:${words.map(reEsc).join('|')})\\b`, 'gi');

  // Text in, HTML out: known terms become buttons (first use of each term only).
  function linkify(text) {
    const s = String(text ?? '');
    const seen = new Set();
    let out = '', last = 0;
    for (const m of s.matchAll(RE)) {
      const i = lookup.get(m[0].toLowerCase());
      if (i == null || seen.has(i)) continue;
      seen.add(i);
      out += esc(s.slice(last, m.index)) + `<button type="button" class="term" data-term="${i}" aria-haspopup="true">${esc(m[0])}</button>`;
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  /* ---------- Popover ---------- */

  let pop = null, owner = null;
  function hide() {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    if (owner) owner.setAttribute('aria-expanded', 'false');
    owner = null;
  }
  function show(btn) {
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'term-pop';
      pop.setAttribute('role', 'dialog');
      pop.hidden = true;
      document.body.appendChild(pop);
    }
    if (owner === btn) return hide();
    hide();
    const [name, , def] = TERMS[+btn.dataset.term];
    pop.setAttribute('aria-label', name);
    pop.innerHTML = `<strong>${esc(name)}</strong><p>${esc(def)}</p><button type="button" class="link small term-close">Got it</button>`;
    pop.hidden = false;
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    const left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - w - 8));
    pop.style.left = left + 'px';
    pop.style.top = (window.scrollY + r.bottom + 6) + 'px';
    owner = btn;
    btn.setAttribute('aria-expanded', 'true');
    pop.querySelector('.term-close').focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.term');
    if (btn) { e.stopPropagation(); show(btn); return; }
    if (e.target.closest('.term-close')) { const o = owner; hide(); o?.focus(); return; }
    if (pop && !e.target.closest('.term-pop')) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pop && !pop.hidden) { const o = owner; hide(); o?.focus(); }
  });
  window.addEventListener('hashchange', hide);

  return { linkify, hide };
})();
