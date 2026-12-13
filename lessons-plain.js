/* Beginner layer: every lesson step again, in plain everyday words, for
 * someone who has never sewn. Shown above the sewing-class caption when
 * "Beginner help" is on (see stepcard.js).
 *
 * Rules (docs/voice-and-visuals.md, "Beginner layer"): one action per sentence,
 * everyday words first with the proper term in brackets, and never change a
 * fact, measurement or step order from the original caption. Arrays line up
 * one-to-one with each lesson's steps.
 */
(() => {
  'use strict';
  const PLAIN = {
    'french-seam': [
      'Lay your two fabric pieces on top of each other with their back sides touching (wrong sides together), so the good sides face out. This is the opposite of a normal seam, and it\'s on purpose.',
      'Sew a straight line 1 cm in from the cut edges. That works when your pattern gives you 1.5 cm of extra fabric at the edge (the seam allowance). If your pattern gives only 1 cm, sew 5 mm in instead.',
      'Cut away most of the extra fabric beyond your stitches, leaving a strip only about 3 mm wide. Don\'t cut the stitches. A narrow strip hides completely in the next steps.',
      'Press the seam: set the iron down on it, hold, then lift. Lay the little strip to one side or open it out. A flat seam now gives you a sharp fold next.',
      'Flip the fabric over the seam so the good sides now face each other. Fold exactly on your line of stitches, so they sit right on the folded edge. Press the fold. The trimmed edges are now tucked inside.',
      'Sew a second line 5 mm in from the folded edge. It traps the trimmed edges inside a little tube, so they can never fray or show.',
      'Open the fabric out, good side up. Press the finished seam so it lies toward the back of the garment. That\'s the usual way.',
    ],
    darts: [
      'Lay the fabric back side up (wrong side). Copy the dart from your pattern with chalk or a fabric marker: two lines (the legs) meeting at a point, like a long thin triangle. Mark the point clearly.',
      'Fold the fabric down the middle of the triangle, good sides together, so one leg lies exactly on top of the other. Push pins straight across the dart to hold it.',
      'Sew along the marked leg, from the wide end toward the point. For the last 1 cm, steer so your stitches run right next to the fold and slowly fade into it.',
      'At the point, don\'t sew backwards to lock the stitches (backstitch), because it makes a lump. Leave long thread ends and tie them in a knot. Or make your last few stitches shorter so they stay put.',
      'Press the dart flat, just as you sewed it. Then press it again over a tailor\'s ham, so the curve stays. Up-and-down darts lie toward the centre; sideways darts lie downward.',
    ],
    'set-in-sleeve': [
      'Find the notches: little triangle marks on the edge of the rounded sleeve top (the cap). One notch means front, two notches mean back. The notch at the very top will meet the garment\'s shoulder seam.',
      'Set the machine to a long stitch. Sew round the sleeve top from the back notches to the front notch. Keep this line in the seam allowance, just beside the line where you\'ll sew the sleeve on later. Leave long thread ends.',
      'Hold the thread ends and pull gently, so the sleeve top starts to curl into a cup shape. Slide the fabric along so the tiny ripples spread out evenly. Soft ripples only: no folds or pleats.',
      'Lay the sleeve top over a tailor\'s ham and steam it with the iron. The steam shrinks the ripples away. Only press the edge strip (the seam allowance), not up into the rounded part.',
      'Fold the sleeve in half lengthwise, good sides together, and sew the seam under the arm. Press that seam open before you carry on.',
      'Turn the garment inside out. Keep the sleeve the right way out. Push the sleeve into the armhole so the good sides face each other and the underarm seams of sleeve and garment meet.',
      'Pin the matching points first: the top notch to the shoulder seam, then the two back notches and the one front notch to their partners on the armhole. Spread the slight fullness evenly between the pins.',
      'Sew round the armhole with the sleeve on top, starting at the underarm seam. At the underarm, leave the edge strips standing up. Don\'t cut or snip them.',
      'Turn everything the right way out and look at the sleeve top. Small puckers (tiny pleats) are very normal on a first sleeve. Unpick just that part and sew it again.',
    ],
    grainline: [
      'First, straighten the fabric. Pull out one thread across the cut end and cut along the line it leaves. Fold the fabric in half so the two factory edges (selvedges) meet. It should lie flat, with no slanting ripples.',
      'Lay out all the paper pattern pieces before you cut anything. Each piece has a long arrow called the grainline. It must run in the same direction as the selvedge. To check, measure straight from each end of the arrow to the selvedge. Both numbers must be the same. If they differ, nudge the piece until they match.',
      'Follow the pattern\'s special notes. A "place on fold" edge goes exactly on the folded edge. Fuzzy fabrics with a direction (nap) and one-way prints need every piece pointing the same way. Stripes and checks may need to line up.',
      'Hold the paper down with pins or weights, keeping pins inside the seam allowance. Cut with long, smooth scissor strokes. Keep the fabric flat on the table; don\'t lift it.',
      'Before you take the paper off, copy every mark onto the fabric. At each notch, snip about 3 mm into the edge. Mark dart points and placement lines too.',
    ],
    'plain-seam': [
      'Lay the two pieces on top of each other, good sides together. Line up the cut edges and the notches. Pin straight across the edge, at a right angle. Fabric that doesn\'t slip may not need pins.',
      'Test before you sew the real thing. Set the stitch length to about 2.5 mm, which suits medium-weight woven fabric. Sew on a scrap of the same fabric, folded into two layers.',
      'Find the line on the needle plate that matches your seam allowance. Keep the fabric\'s cut edge on that line as you sew. Watch the line, not the needle.',
      'Lock both ends: sew a few stitches, sew a few backwards with the reverse button, then go forwards again (backstitch). Do the same at the end. On delicate fabric, tie the thread ends in a knot instead.',
      'Press the seam closed, exactly as you sewed it, to settle the stitches. Then open the two edge strips and press them flat apart. Or press both to one side if the design wants that.',
    ],
    pressing: [
      'Test the iron on a spare scrap first, to check the heat and steam don\'t melt, shine or shrink it. Test any interfacing too.',
      'Lay the seam flat, still closed, exactly as you sewed it. Set the iron down on it, hold, and lift. This settles the stitches.',
      'Open the seam with your fingers or the tip of the iron. Press the two edge strips flat apart, or both to one side. Do this from the back (wrong side).',
      'Curved parts need a curved surface underneath. Press darts and curved seams over a tailor\'s ham. Press sleeve seams over a seam roll or a sleeve board.',
      'On the good side, put a press cloth between the iron and the fabric. Leave the piece lying flat until it cools. The shape sets as it cools.',
    ],
    'seam-finishes': [
      'Sew the seam and press it first, as in the Plain seam lesson.',
      'Choose how to stop the cut edges fraying. Seam pressed open, one strip each side? Finish each strip on its own. Both strips pressed to one side? Finish them together: quicker, and common on casual clothes.',
      'Option 1, pinked: cut along the edge with pinking shears, which have zigzag blades. If your fabric frays a lot, also sew a straight line 6 mm from the edge.',
      'Option 2, zigzag: sew along the edge with the zigzag stitch. Let the needle\'s right-hand swing land just off the fabric. Test on a scrap first, so the edge doesn\'t curl into a ridge (that\'s called tunnelling).',
      'Option 3, overlocked: run the edge through an overlocker, guiding it along the blade so only a tiny sliver is cut off. Secure the thread ends at each end.',
      'Press the seam again once the edges are finished.',
    ],
    'hand-stitches': [
      'Thread a fine needle with one strand of thread, no longer than your forearm. Start with a knot, or a couple of tiny stitches on the same spot, hidden in the seam allowance.',
      'Tacking (temporary stitches): sew in and out with even stitches about 1 cm long, just inside the seam line. You\'ll pull them out easily later.',
      'Slip stitch: bring the needle out of the folded edge. Pick up just one or two threads of the garment right opposite. Slide the needle 5–6 mm along inside the fold, and come out again. Repeat.',
      'Catch stitch: work from left to right, with the needle pointing left. Take a tiny stitch in the garment, then a tiny one in the hem a little further right. The threads cross like a row of Xs.',
      'Keep the thread relaxed, not tight, so the fabric doesn\'t pucker. To finish, make two small stitches on the same spot inside the seam allowance.',
    ],
    hems: [
      'Cut on the diagonal (bias) or a circle skirt? Hang it up for 24 hours first. Then make the hem level by measuring up from the floor all the way round.',
      'Mark where the finished bottom edge will be (the hemline). Trim the fabric below it to an even depth: roughly 1–2 cm on curved hems, 3–5 cm on straight skirts and trousers.',
      'Double-fold hem: fold up the full hem depth and press. Tuck the cut edge right into that crease and press again, so it\'s hidden. Sew close to the inner fold (edgestitch).',
      'Blind hem: finish the cut edge first. Fold up the hem and press. Fold the top of the hem back a few millimetres. Hand-sew between the layers with catch stitch or slip stitch, picking up just one thread of the garment.',
      'Press from the back (wrong side). Go gently at the top of the hem, so it doesn\'t leave a hard line on the front.',
    ],
    'flat-felled-seam': [
      'Decide where the strong, double-stitched seam will show. On the outside, like jeans? Sew the pieces back sides together. On the inside, like shirts? Sew them good sides together.',
      'Press both edge strips (seam allowances) together to one side.',
      'Trim the strip underneath to about half its width, around 5–6 mm.',
      'Fold the wider strip over the trimmed one, tucking its cut edge underneath. Press.',
      'Sew close to the fold (edgestitch) through all the layers. Keep this line parallel to the first seam.',
    ],
    'hong-kong-seam': [
      'Cut diagonal strips (bias strips) about 3 cm wide from a light fabric, like lining, silk habotai or cotton lawn. They will wrap the cut edges.',
      'Sew the seam and press it open, as in the Plain seam lesson.',
      'Lay a strip on one edge strip of the seam, good sides together, cut edges level. Sew 6 mm from the edge. Don\'t pull or stretch the strip as you sew.',
      'Press the strip away from the edge strip. Wrap it round the cut edge to the underside, and press.',
      'From the top, sew exactly in the groove where the strip meets the fabric (stitch in the ditch). This catches the strip underneath. Trim off any extra strip underneath.',
      'Do the same on the other edge strip. Then press the seam open again.',
    ],
    'curved-seams': [
      'Right after cutting, sew a line just inside the seam line on every single curved edge (staystitch). It stops the curve stretching.',
      'Joining a curve that dips in to one that bulges out? Match the notches first and use lots of pins, with the inward curve on top. Where it has to spread to fit, snip its edge up to the staystitching.',
      'On a tight curve, shorten the stitch a little and sew slowly. If you need to turn, stop with the needle down in the fabric and turn the fabric (pivot).',
      'Cut into the edge strip so the curve lies flat. Inward curves get straight snips (clips). Outward curves get small V-shapes cut out (notches). Stop about 2 mm before the stitches, and don\'t cut both layers in the same spot.',
      'Seams that end up hidden between layers: trim each layer to a different width (grade), so there\'s no thick lump. Then press over a tailor\'s ham.',
    ],
    gathers: [
      'Set the stitch length to a long 4–5 mm. Loosen the top tension a little.',
      'Sew two lines side by side in the seam allowance, about 6 mm apart. Leave long thread ends. Don\'t backstitch.',
      'Divide both edges into four equal parts and mark them. Put the pieces good sides together and match up the marks.',
      'Pull the bottom threads (bobbin threads) from both ends, sliding the fabric along until the edge fits. Wind the loose ends round a pin in a figure of eight to hold them.',
      'Push the gathers so they\'re even, and pin close together. Sew on the seam line with the gathered side on top. Keep the little folds straight, at right angles to the seam.',
      'Pull out any gathering thread that shows. Press only the seam allowance, never the gathers themselves.',
    ],
    'pleats-tucks': [
      'Copy every fold line and placement line from the pattern onto the fabric, carefully. For pleats pressed outward, mark on the good side with chalk or thread tracing: something that comes out later.',
      'Fold each pleat along its fold line and bring it over to its placement line, following the arrows on the pattern. Pin.',
      'Check every pleat is the same depth. Check the folds follow the straight grain where they should.',
      'Tack (sew temporary stitches) across the top, inside the seam allowance, to hold the pleats. Going to press them? Tack down their length too.',
      'Press: sharp pleats with a press cloth and steam, soft pleats only at the top. If the design asks for it, sew part-way down, or edgestitch close to the folds.',
      'Sew on the waistband, yoke or cuff. Then pull out the tacking.',
    ],
    interfacing: [
      'Interfacing is an extra layer that makes fabric firmer. Pick one slightly lighter than your fabric and made the same way: woven for woven fabric, knit for knit. Always test it on a scrap first.',
      'Cut the interfacing with its grain the same way as the garment piece. To keep seams thinner, leave off the seam allowances or trim them after fusing, if your fabric allows.',
      'Find the glue side: it feels rough or looks shiny. Put it face down on the back (wrong side) of the fabric. Cover with a press cloth.',
      'Press, don\'t iron. Set the iron down and hold firmly for 10–15 seconds. Lift, move so you overlap the last spot, and repeat. Use the heat and steam the maker recommends.',
      'Let the piece cool completely, lying flat, before you move it.',
    ],
    'bias-binding': [
      'Cut strips exactly on the diagonal (true bias), four times as wide as the finished binding, plus a little extra for the fold. Join strips with diagonal seams that follow the straight grain, pressed open.',
      'Staystitch the garment edge so it can\'t stretch. Making a bound edge? Cut off the seam allowance first, because the binding wraps round the cut edge instead.',
      'Sew the binding to the edge, good sides together. Stretch it very slightly round inward curves, like necklines and armholes. Let it sit a tiny bit loose (ease it) round outward curves.',
      'Press the binding up and fold it over the edge to the inside, tucking its cut edge under.',
      'Finish it one of three ways: stitch in the ditch from the good side, edgestitch, or slip-stitch it by hand on the inside.',
    ],
  };

  for (const [id, plain] of Object.entries(PLAIN)) {
    const lesson = LESSONS[id];
    if (!lesson) { console.warn(`Beginner text for unknown lesson "${id}"`); continue; }
    if (plain.length !== lesson.steps.length) console.warn(`Beginner text for "${id}" has ${plain.length} steps; the lesson has ${lesson.steps.length}`);
    lesson.steps.forEach((s, i) => { if (plain[i]) s.plain = plain[i]; });
  }
})();
