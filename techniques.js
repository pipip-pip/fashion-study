/* Technique vocabulary and hand-authored cards.
 *
 * TECHNIQUES is the fixed vocabulary from the spec's skill tree: every feature
 * tagged on a garment is one of these, so labels stay consistent.
 *
 * CARDS holds the written technique cards (tiers 1 and 2, plus bias binding
 * because the Hong Kong seam needs it). To add a card, copy an entry in CARDS
 * and use the technique's id as the key.
 */

const TIERS = {
  1: 'Foundations',
  2: 'Seams and shaping',
  3: 'Edges and closures',
  4: 'Components',
  5: 'Advanced',
};

// [id, name, tier, prerequisites, typically seen in]
const CONSTRUCTION = [
  ['grainline', 'Grainline, cutting and marking', 1, [], 'Everything'],
  ['plain-seam', 'Plain seam and seam allowance', 1, [], 'Everything'],
  ['pressing', 'Pressing', 1, [], 'Everything'],
  ['seam-finishes', 'Basic seam finishes (zigzag, overlock, pinked)', 1, ['plain-seam'], 'Fast fashion, casualwear'],
  ['hand-stitches', 'Hand stitches (slip, catch, tack)', 1, [], 'Hems, linings'],
  ['hems', 'Hems (double-fold, blind)', 1, ['pressing', 'hand-stitches'], 'Skirts, trousers'],

  ['french-seam', 'French seam', 2, ['plain-seam'], 'Sheer blouses, silk'],
  ['flat-felled-seam', 'Flat-felled seam', 2, ['plain-seam'], 'Jeans, shirts'],
  ['hong-kong-seam', 'Hong Kong seam', 2, ['plain-seam', 'bias-binding'], 'Unlined jackets'],
  ['darts', 'Darts (bust, waist, French)', 2, ['plain-seam', 'pressing'], 'Bodices, fitted skirts'],
  ['curved-seams', 'Curved seams, clipping and notching', 2, ['plain-seam'], 'Necklines, princess seams'],
  ['gathers', 'Gathers and easing', 2, ['plain-seam'], 'Skirts, puff sleeves'],
  ['pleats-tucks', 'Pleats and tucks', 2, ['grainline', 'pressing'], 'Skirts, trousers, shirts'],
  ['interfacing', 'Interfacing', 2, ['pressing'], 'Collars, facings, waistbands'],

  ['facings', 'Facings', 3, ['curved-seams', 'interfacing'], 'Sleeveless tops, dresses'],
  ['bias-binding', 'Bias binding', 3, ['curved-seams'], 'Necklines, armholes'],
  ['waistbands', 'Waistbands', 3, ['interfacing'], 'Skirts, trousers'],
  ['centred-lapped-zip', 'Centred and lapped zips', 3, ['plain-seam', 'pressing'], 'Skirts, dresses'],
  ['invisible-zip', 'Invisible zip', 3, ['centred-lapped-zip'], 'Dresses, fitted skirts'],
  ['fly-front-zip', 'Fly-front zip', 3, ['centred-lapped-zip', 'waistbands'], 'Trousers, jeans'],
  ['buttonholes', 'Buttonholes and buttons', 3, ['interfacing'], 'Shirts, coats'],
  ['plackets', 'Plackets (continuous, tower)', 3, ['interfacing', 'buttonholes'], 'Shirt sleeves, necklines'],

  ['set-in-sleeve', 'Set-in sleeve', 4, ['gathers', 'curved-seams'], 'Shirts, jackets, dresses'],
  ['raglan-sleeve', 'Raglan sleeve', 4, ['curved-seams'], 'Sweatshirts, casual tops'],
  ['kimono-drop-shoulder', 'Kimono and drop shoulder', 4, ['plain-seam'], 'Oversized tops'],
  ['cuffs', 'Cuffs', 4, ['plackets', 'interfacing'], 'Shirts'],
  ['flat-collars', 'Flat collars (Peter Pan)', 4, ['curved-seams', 'interfacing'], 'Blouses, dresses'],
  ['shirt-collar', 'Shirt collar with stand', 4, ['flat-collars', 'buttonholes'], 'Shirts'],
  ['pockets', 'Pockets (patch, in-seam, slant)', 4, ['plain-seam', 'pressing'], 'Trousers, skirts, jackets'],

  ['princess-seams', 'Princess seams', 5, ['curved-seams', 'darts'], 'Fitted dresses, jackets'],
  ['welt-pockets', 'Welt and jetted pockets', 5, ['pockets', 'interfacing'], 'Tailored jackets, trousers'],
  ['bagged-lining', 'Bagged lining', 5, ['set-in-sleeve', 'facings'], 'Jackets, coats'],
  ['knit-construction', 'Knit construction (stretch seams, bands)', 5, ['seam-finishes'], 'T-shirts, activewear'],
  ['notched-lapel', 'Notched lapel and tailoring basics', 5, ['shirt-collar', 'interfacing'], 'Blazers, coats'],
  ['bound-buttonholes', 'Bound buttonholes', 5, ['buttonholes', 'welt-pockets'], 'Couture coats'],
];

// [id, name, tier, prerequisites, unlocks route]
const PATTERN = [
  ['reading-patterns', 'Reading commercial patterns', 1, [], 'Beginner'],
  ['measurements', 'Taking measurements', 1, [], 'All'],
  ['basic-blocks', 'Basic blocks (bodice, skirt, sleeve, trouser)', 2, ['measurements'], 'Intermediate'],
  ['dart-rotation', 'Dart rotation and pivot method', 2, ['basic-blocks'], 'Intermediate'],
  ['slash-and-spread', 'Slash-and-spread (adding fullness)', 3, ['dart-rotation'], 'Intermediate'],
  ['truing-seams', 'Seam allowance and truing seams', 3, ['basic-blocks'], 'Intermediate'],
  ['collar-sleeve-drafting', 'Collar and sleeve drafting', 4, ['slash-and-spread'], 'Advanced'],
  ['draping-basics', 'Draping basics', 4, ['grainline', 'basic-blocks'], 'Advanced'],
  ['drafting-from-measurements', 'Drafting from measurements', 5, ['collar-sleeve-drafting', 'draping-basics'], 'Advanced'],
];

const TECHNIQUES = [
  ...CONSTRUCTION.map(([id, name, tier, prerequisites, seenIn]) => ({ id, name, tier, track: 'construction', prerequisites, seenIn })),
  ...PATTERN.map(([id, name, tier, prerequisites, unlocks]) => ({ id, name, tier, track: 'pattern', prerequisites, unlocks })),
];

/* ---------- Sources ---------- */

const BOOKS = {
  pstd: {
    title: 'Professional Sewing Techniques for Designers',
    author: 'Julie Cole and Sharon Czachor',
    pdf: 'books/pstd.pdf', // bundled copy, not in git (see .gitignore)
    url: 'https://librarysupply.co.nz/shop/the-arts/design-industrial-and-commercial-arts-illustration/fashion-and-textile-design/professional-sewing-techniques-for-designers_176302',
  },
  couture: {
    title: 'Couture Sewing Techniques',
    author: 'Claire B. Shaeffer',
    url: 'https://www.powells.com/book/couture-sewing-techniques-revised-updated-9781600853357',
  },
};

// Where each technique is explained in the bundled PDF, as PDF viewer page numbers
// (printed page + 16 for this scan). Found by matching the book's contents headings.
const BOOK_PAGES = {
  pstd: {
    'grainline': 37,        // Ch 2, Grainlines (p. 21)
    'plain-seam': 158,      // Ch 6, Let's Begin to Stitch (p. 142)
    'pressing': 72,         // Ch 2, Pressing Equipment / How to Press (p. 56)
    'seam-finishes': 161,   // Ch 6, Serged Seam Finish (p. 145); more at p. 164
    'hand-stitches': 186,   // Ch 6, Essential Hand Stitches (p. 170); hem stitches p. 413
    'hems': 415,            // Ch 15, Hems (p. 399)
    'french-seam': 183,     // Ch 6, French Seam (p. 167)
    'flat-felled-seam': 181,// Ch 6, Flat-Felled Seam (p. 165)
    'hong-kong-seam': 180,  // Ch 6, Hong Kong Finish (p. 164)
    'darts': 107,           // Ch 4, Darts (p. 91)
    'curved-seams': 163,    // Ch 6, Shaped Seams (p. 147)
    'gathers': 172,         // Ch 6, Eased and Gathered Seams (p. 156)
    'pleats-tucks': 203,    // Ch 7, Tucks and Pleats (p. 187)
    'interfacing': 90,      // Ch 3, How to Apply Stabilizers (p. 74)
    'bias-binding': 354,    // Ch 12, Bias Bindings (p. 338); cutting bias p. 152
    'set-in-sleeve': 394,   // Ch 14, Set-in Sleeves (p. 378); chapter starts p. 375
  },
};

// Videos and articles are search links on the vetted channels, not specific
// videos: paste the exact one you watched into the card once you've found a good one.
const yt = (channel, topic) => ({
  label: `${channel}: search "${topic}"`,
  url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${channel} ${topic}`),
});
const threads = (topic) => ({
  label: `Threads Magazine: search "${topic}"`,
  url: 'https://www.threadsmagazine.com/?s=' + encodeURIComponent(topic),
});
const sources = (topic, book = 'pstd') => ({
  book,
  videos: [yt('Professor Pincushion', topic), yt('Made to Sew', topic)],
  article: threads(topic),
});

/* ---------- Cards ---------- */

const CARDS = {
  'grainline': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'Grain is the direction of the yarns in a woven fabric. The lengthwise grain (warp) runs parallel to the selvedge and is the most stable. The crosswise grain (weft) runs selvedge to selvedge and gives slightly. The true bias sits at 45° and stretches the most. The grainline arrow on a pattern piece tells you how to place it against those yarns.',
    why: 'Cut on grain, and your garment hangs straight and behaves the same on both sides of the body. Cut off grain, and side seams twist, hems dip, and no amount of pressing fixes it. Accurate cutting and marking is also what makes every later step line up: notches match, darts land where they were drafted.',
    fabrics: 'Stable wovens like calico and poplin are forgiving. Slippery or loosely woven fabrics (chiffon, satin, viscose) shift off grain easily, so cut them in a single layer, often on paper. Knits have no true grain, but their direction of greatest stretch must go around the body.',
    sources: sources('grainline cutting fabric'),
  },

  'plain-seam': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'The basic seam. Two pieces go right sides together and are joined with a line of straight stitching a set distance from the raw edge. That distance is the seam allowance. Industry allowances vary by position: commonly 1 cm on most seams and 6 mm on enclosed edges such as collars and facings. Home patterns usually use 1.5 cm throughout.',
    why: 'Almost every other seam is a plain seam plus a finish or a fold. So a consistent allowance and good stitches here decide the fit and look of the whole garment. Sew 2 mm too wide on eight panels and you\'ve taken over 3 cm out of the garment.',
    fabrics: 'Suits every woven. Match the needle to the fabric: fine (60–70) for lightweight, 80–90 for medium, 100+ for denim and canvas. Knits need a stretch stitch or an overlocker instead, or the seam will pop.',
    sources: sources('plain seam seam allowance'),
  },

  'pressing': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'Pressing means lifting the iron and setting it down, using heat, steam and pressure to shape and set the fabric. It\'s different from ironing, which slides the iron back and forth to remove creases. In construction, you press each seam before another seam crosses it.',
    why: 'Pressing as you sew is the difference between "homemade" and professional. It melds the stitches into the fabric, makes seams lie flat, shapes darts and curves to fit the body, and makes every next step more accurate.',
    fabrics: 'Cotton and linen take high heat and steam. Wool wants steam, a cloth and a clapper. Silk needs a lower, mostly dry iron and can water-spot. Synthetics need low heat. Press velvet and corduroy face down on a needle board, or on a spare piece of the same fabric, so the pile isn\'t crushed.',
    sources: sources('pressing techniques sewing'),
  },

  'seam-finishes': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A seam finish treats the raw edge of a seam allowance so it doesn\'t fray and the inside looks tidy. The three basics: pinked (cut with zigzag shears), zigzagged (a machine stitch over the edge) and overlocked (a three- or four-thread overlocker trims and wraps the edge in one pass).',
    why: 'Unfinished edges fray in wear and washing until the seam fails. The finish is also a quality signal. Open up any garment and read its seam finishes: it\'s one of the fastest ways to judge how it was made and at what price point.',
    fabrics: 'Pinking only suits firmly woven fabrics that barely fray, and lined garments. Zigzag works on most light to medium wovens. Overlocking is the industry default for casualwear and knits. Sheer or unlined? Use an enclosed seam instead (French, flat-felled, Hong Kong).',
    sources: sources('seam finishes'),
  },

  'hand-stitches': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A small set of hand stitches covers most construction needs. Tacking (basting) is a long, temporary running stitch that holds layers for fitting or machine sewing. The slip stitch joins a folded edge to another layer invisibly, with the thread travelling inside the fold. The catch stitch (herringbone) is a crossed stitch worked left to right that holds a hem or interfacing with a little give.',
    why: 'Hand stitches give you control the machine can\'t: invisible hems, linings attached with no visible line, layers held exactly while you fit. They\'re standard in tailoring and couture, and a quiet marker of quality in ready-to-wear.',
    fabrics: 'Any fabric, but they matter most where machine stitching would show or mark: wool suiting, silk, velvet, linings. The catch stitch suits knits and bias hems because it stretches. Tack fine fabrics with silk thread, which leaves no press marks.',
    sources: sources('hand stitches slip stitch catch stitch'),
  },

  'hems': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A hem finishes the lower edge of a garment or sleeve by turning the raw edge to the inside. A double-fold hem turns the edge twice and is machine-stitched, so the stitching shows on the right side. A blind hem turns up a deeper allowance with a finished raw edge, attached by hand or with a blind-hem machine stitch, so almost nothing shows.',
    why: 'The hem sets the final length and changes how the garment hangs: a deeper hem adds weight and helps a skirt or trouser fall cleanly. The type of hem is a design decision too. Topstitched reads casual, invisible reads tailored.',
    fabrics: 'Double-fold machine hems suit shirts, casual wovens and denim. Blind hems suit wool, suiting and dress-weight fabrics. Sheers want a narrow rolled or baby hem. Hem knits with a twin needle or coverstitch so the hem stretches.',
    sources: sources('hems double fold blind hem'),
  },

  'french-seam': {
    // Steps and mistakes are visual: see LESSONS in lessons.js.
    what: 'An enclosed seam sewn in two passes. First wrong sides together, then turned and sewn again right sides together, which traps the raw edges inside a narrow tube. From the outside it looks like a plain seam. Inside, there isn\'t a raw edge in sight.',
    why: 'You get a clean, strong finish wherever the inside shows through, or where an overlocked edge would look heavy. It\'s the classic seam for sheer and fine fabrics, and a mark of quality in blouses and lingerie.',
    fabrics: 'Made for chiffon, georgette, organza, voile, lawn and fine silk. Too bulky for medium and heavy fabrics. Best on straight or gently curved seams, like side seams and sleeve seams.',
    sources: sources('french seam'),
  },


  'flat-felled-seam': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A strong enclosed seam. One allowance is trimmed, the other folds around it, and the whole thing is stitched down flat, leaving two parallel rows of stitching on one side. It\'s the seam on the inside leg of jeans and the side seams of traditional shirts.',
    why: 'It\'s very hard-wearing, lies completely flat, and has no raw edges on either side. That makes it perfect for unlined, hard-worn garments and reversible pieces. The visible stitching doubles as a design feature.',
    fabrics: 'Denim, drill, twill, shirting, canvas. Skip it on bulky fabrics (too many layers) and on very fine or stretchy ones.',
    sources: sources('flat felled seam'),
  },

  'hong-kong-seam': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A seam finish where each raw allowance of a plain seam is wrapped in a narrow bias strip. The strip is sewn to the allowance, wrapped over the raw edge to the underside, and held by stitching in the ditch. The strip\'s own raw edge stays flat underneath, out of sight.',
    why: 'It gives a beautiful inside to unlined jackets, coats and skirts, where the seam allowances are on show. It adds less bulk than a full bound seam, and it\'s a signature of high-end and couture workrooms.',
    fabrics: 'Medium to heavy fabrics in unlined garments: wool, linen, heavy cotton, denim, brocade. Bind with something thin and smooth. Not for sheers (use a French seam) or lightweight, drapey fabrics.',
    sources: sources('hong kong seam finish'),
  },

  'darts': {
    // Steps and mistakes are visual: see LESSONS in lessons.js.
    what: 'A dart is a stitched, tapering fold. It takes fabric out at an edge and releases it at a point, turning flat cloth into a three-dimensional shape. Bust darts point to the fullest part of the bust. Waist darts shape between waist and bust or hip. The French dart is one long, often curved dart running from the low side seam up towards the bust.',
    why: 'Darts are the basic unit of fit, shaping fabric over the bust, waist, hip and shoulder blade. They\'re also where pattern manipulation starts: rotate a dart, or turn it into a seam or gathers, and a basic block becomes a design.',
    fabrics: 'Any woven. On thick fabrics, slash the dart open and press it flat to cut bulk. On sheers the dart shows through, so sew it very neatly or turn it into gathers or a seam. Stretch knits usually don\'t need darts.',
    sources: sources('sewing darts'),
  },

  'set-in-sleeve': {
    // New card. Steps and mistakes are visual: see LESSONS in lessons.js.
    // Checked against the textbook, Ch 14 "Sleeves", Set-in Sleeves (printed p. 378).
    what: 'A sleeve sewn into a round armhole. Its cap is a little longer than the armhole edge it joins, and that extra (the ease) is worked in invisibly, so the sleeve rounds smoothly over the shoulder. Notches guide the match: one for the front, two for the back, and a centre notch that meets the shoulder seam.',
    why: 'It\'s the classic sleeve of shirts, jackets and dresses. A smooth, pucker-free cap is one of the clearest signs of skilled construction, and it takes practice, so expect to unpick a few.',
    fabrics: 'Fabrics that ease well, like wool and many medium-weight wovens, are the friendliest. If a fabric won\'t ease and the cap keeps puckering in your sample, try a different fabric or sleeve style.',
    sources: sources('set in sleeve'),
  },


  'curved-seams': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A curved seam joins edges that aren\'t straight: either two matching curves (a neckline to its facing) or an inward curve to an outward curve (a princess seam). The edge of the allowance is a different length from the stitching line, so the allowance must be clipped (small snips on inward curves, so it can spread) or notched (small wedges cut from outward curves, so it can overlap) before it lies flat.',
    why: 'Curves are what make garments follow the body: necklines, armholes, princess seams, collars. Handle them well and the curve stays smooth and the length it was drafted, with no puckers or pulled edges.',
    fabrics: 'Any fabric, but loosely woven and bias-prone fabrics need staystitching most. Fabric frays badly? Clip less and trim the allowance narrower instead.',
    sources: sources('curved seams clipping notching'),
  },

  'gathers': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'Gathering draws a longer edge up into small, soft folds so it can join a shorter one, adding visible fullness: a gathered skirt into a waistband, a puff sleeve head. Easing uses the same idea with much less difference in length, so the extra disappears with no visible folds, like a set-in sleeve cap into an armhole.',
    why: 'Gathers add volume and movement as a design feature. Ease builds invisible shape and room. It\'s what lets a flat sleeve fit over the curve of the shoulder.',
    fabrics: 'Light to medium fabrics gather best: lawn, voile, challis, crepe, soft silks. A common ratio is 1.5 to 3 times the finished length, more for finer fabrics. Heavy or stiff fabrics gather bulkily, so use pleats there instead.',
    sources: sources('gathering fabric easing'),
  },

  'pleats-tucks': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'A pleat is a fold of fabric held at one end (and sometimes pressed along its length) that releases fullness in a controlled, structured way. Common types: knife pleats (all folded one way), box pleats (two folds turned away from each other) and inverted pleats (two folds meeting). A tuck is a fold stitched along part or all of its length, either decorative (pin tucks) or to release fullness at a set point (release tucks).',
    why: 'Pleats add room to move while keeping a clean, tailored line. Think trouser fronts, shirt backs under a yoke, pleated skirts. Tucks add texture and subtle shaping. Both are more structured alternatives to gathers.',
    fabrics: 'Crisp fabrics that hold a crease: wool suiting, cotton shirting, linen, polyester (which can be permanently heat-set). Soft, drapey fabrics give unpressed pleats that fall like folds. Very thick fabrics get bulky where pleats overlap.',
    sources: sources('pleats and tucks'),
  },

  'interfacing': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'Interfacing is an extra layer on the wrong side of parts of a garment, adding body, stability and strength. Fusible interfacing has a heat-activated adhesive and is bonded with an iron or press. Sew-in interfacing is tacked or stitched in place. It comes woven, non-woven and knitted, in many weights.',
    why: 'It supports the areas that take strain or need to hold a shape: collars, cuffs, waistbands, facings, button and buttonhole areas, pocket openings, hems of tailored jackets. Without it, those areas stretch, collapse or wrinkle.',
    fabrics: 'Most wovens take fusibles well. Use sew-in (often silk organza) on fabrics that can\'t take heat or would show glue: velvet, sequins, some sheers and textured fabrics. On knits, use knit or stretch interfacing so the area can still give where it needs to.',
    sources: sources('interfacing fusible sew-in'),
  },

  'bias-binding': {
    // Steps and mistakes are visual: see LESSONS in lessons-more.js.
    what: 'Bias binding is a strip of fabric cut on the true bias (45° to the selvedge), which lets it stretch and curve. Use it to enclose a raw edge so it shows as a narrow band, or turn it fully to the inside as a bias facing so nothing shows on the outside.',
    why: 'It gives a neat, lightweight finish on curved edges like necklines and armholes, without the bulk of a separate facing. It can be a contrast design detail, and it\'s the basis of Hong Kong seams and other bound finishes.',
    fabrics: 'Make binding from light, stable but pliable fabrics: lawn, voile, silk, fine shirting, or the garment fabric itself if it\'s light enough. Avoid thick or stiff fabrics, which won\'t curve or fold cleanly.',
    sources: sources('bias binding neckline'),
  },
};
