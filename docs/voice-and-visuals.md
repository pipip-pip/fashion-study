# Voice and visuals

How Fashion Study talks and how its diagrams look. Every card, caption, button label and message follows this guide. When adding a new technique, read it first.

---

## Part 1: Voice

### Who's talking

A warm, upbeat sewing-studio mentor who is on your side. Encouraging, a little playful, always precise. Think of the tutor who leans over your machine, says "ooh, nice curve," and then shows you exactly where to clip.

### The rules

1. **Talk to "you".** Second person, present tense. "Press the seam open," not "The seam should be pressed open."
2. **Short sentences. One action per step.** If a step has an "and then", it is probably two steps.
3. **Open with energy.** Start steps with the verb or a quick, friendly lead-in ("Here's the fun part:", "Right sides together for this one."). Don't start every step that way, because it gets tiring.
4. **Celebrate progress.** Finishing the last step, marking a technique studied, unlocking a new one, logging a make. Celebrations are short and specific ("French seam: done. That's couture-level insides.").
5. **Mistakes are normal and fixable.** Name the symptom, reassure in a few words, give the fix.
   "Puckering? Totally normal on your first curve. Clip a little closer and press again."
6. **"Why this matters", sparingly.** Add one line only where it changes how you understand the step. Not on every step.
7. **Precise terminology, always.** Right side / wrong side, seam allowance, princess seam, facing, staystitching, ease, slash-and-spread, grainline, notch. Explain a term the first time a card uses it if it's not obvious, then use it plainly.
8. **Accuracy beats fun.** Never change a technical fact, measurement, seam allowance, step order or source citation while rewriting. If something already in the app looks technically wrong, **flag it to the owner instead of rewriting it**. Add it to "Open questions" at the bottom of this file.
9. **Emoji: at most one, only on celebration moments.** Never inside instructions, captions, mistakes or error messages.
10. **No forced cheer.** Exclamation marks are rare: about one per card, never two in a row. No "Super easy!!", no "Don't worry, it's simple!" (that's talking down). Respect that you are a design student learning a craft.

### Lengths

| Text | Limit |
|---|---|
| Step caption (under a diagram) | 2 sentences max, ideally under 25 words |
| "Why this matters" line | 1 sentence |
| Mistake (symptom + fix) | 2 sentences |
| Celebration | 1 short line (+ optional single emoji) |
| Error message | What happened, then what to do. 2 sentences |

### Before → after

| Before | After |
|---|---|
| Sew the seam with wrong sides together. Trim to 3 mm. Press. | Wrong sides together for this one. Yes, it feels backwards, and that's the French seam magic. Stitch, then trim close to 3 mm so no fuzz peeks through later. |
| Clip the seam allowance on inward curves. | Inward curve? Snip into the seam allowance so it can spread. Stop just short of the stitching. |
| Common mistake: dart point too blunt. | Bubble at the dart tip? That's a blunt point. Restitch so the last few stitches run right along the fold, then tie off instead of backstitching. |
| None yet. Tag this technique on a garment in the library. | No garments use this yet. Tag it on one in your library and it'll show up here. |
| Import failed: … | That file didn't import: … Check it's a Fashion Study backup and try again. |

### Microcopy patterns

- **Frequent confirmations stay plain.** "Saved" is just "Saved". Praise is saved for real milestones, so it keeps meaning something.
- **Buttons:** plain verbs. "Save", "Next step", "Back", "I've studied this". Personality lives in the messages, not the buttons.
- **Empty states:** say what will appear here and how to get it there, in a friendly tone.
- **Confirmations for destructive actions:** stay clear and serious. "Delete "Linen shirt" and its photos? This can't be undone." Playfulness never hides a consequence.
- **Errors:** what went wrong, then the next thing to try. No blame, no jokes.

### Source citations

Every card keeps its textbook citation (title, author, chapter/page). The tone rewrite never removes or alters a citation. AI-written cards keep the "AI summary: check it against the textbook" label.

### Beginner layer

The owner is learning from zero, so every lesson step also has a **plain** version (`lessons-plain.js`). With "Beginner help" on (the default), the StepCard shows the plain text first and the original caption underneath as "In sewing-class words".

- Write for someone who has never sewn. Use everyday words first, with the proper term in brackets: "good sides together (right sides together)".
- One action per sentence. Up to 4 short sentences. This is the one place the 2-sentence limit doesn't apply.
- Say what your hands do: "set the iron down, hold, lift", not just "press".
- Same facts, measurements and step order as the caption. The plain text explains; it never adds or changes technique.
- When you add or reorder steps in a lesson, update its array in `lessons-plain.js` too. The console warns if the counts don't match.
- Sewing terms in captions, plain text and mistakes link to `glossary.js` automatically (first use per text). Add new terms there, with a definition of 1 to 3 short sentences.
- "How to read this picture" is built automatically from the symbols a diagram uses (`readItems()` in `stepcard.js`). When you add a new symbol, add a plain-words line for it there.

---

## Part 2: Visuals

### Principle

Each technique is taught **picture first**. A step is a diagram plus a caption of at most 2 sentences. If a step can't be drawn, ask whether it's really a separate step.

All diagrams are drawn originally for this app as SVG. **Never copy or trace illustrations from any book or ebook**, including the bundled textbook.

### The StepCard

```
┌─────────────────────────────┐
│ Step 2 of 5        Symbols ⓘ│
│ ┌─────────────────────────┐ │
│ │                         │ │
│ │       large SVG         │ │
│ │        diagram          │ │
│ │                         │ │
│ └─────────────────────────┘ │
│ Caption, two sentences max. │
│ ● ● ○ ○ ○  progress         │
│ [ ← Back ]      [ Next → ]  │
└─────────────────────────────┘
```

- Navigate with Back/Next buttons, swipe left/right, or the arrow keys.
- The progress indicator shows dots plus "Step n of N" text (not dots alone).
- **Symbols** opens the legend from any step.
- The final step ends with a short celebration line.

### Diagram canvas

- `viewBox="0 0 320 200"` (16:10). Diagrams scale to the card width, with no fixed pixel sizes.
- Generous margins (16 units). Labels never touch the edge.
- One idea per diagram. Show only the layers involved in this step.
- Views: **flat** (fabric lying on the table, from above) by default. **Cross-section** (a slice through the seam, layers as thick lines) when layer order matters, as with French seams, enclosed seams and facings.

### Colour tokens

Diagrams use only CSS variables, so they follow the light/dark theme automatically.

| Token | Use | Light | Dark |
|---|---|---|---|
| `--dg-right` | Right side of fabric | warm linen `#D9C3A5` | `#7A6650` |
| `--dg-wrong` | Wrong side of fabric | pale `#F1E9DC` | `#3A352E` |
| `--dg-edge` | Fabric outline, cut edges | `--ink` | `--ink` |
| `--dg-stitch` | Stitching lines | `--ink` | `--ink` |
| `--dg-hi` | "Working on this now" highlight | violet `#7B3FC4` | `#B48CF2` |
| `--dg-guide` | Grainline, measurements, labels | `--muted` | `--muted` |
| `--dg-ok` / `--dg-bad` | Correct / mistake panels | `--made` / `--danger` | same tokens |

**Highlight is never red, orange or coral.** The app's error colour (`--danger`) is brick red (`#984337`, or salmon `#D98A7E` in dark mode), and progress/warning is amber (`--progress`). The highlight is violet so it can't be read as a mistake. Mistakes are also always marked with a "✕ Mistake" label and `--dg-bad` outline, while highlights are never labelled as mistakes and use a thicker line, not a ✕.

### Symbols (never colour alone)

| Meaning | Drawn as |
|---|---|
| **Right side** of fabric | `--dg-right` fill **+ diagonal hatch** (45° lines) |
| **Wrong side** of fabric | `--dg-wrong` fill, **plain**, no hatch |
| Fabric, either side up | `--dg-right` fill, **no hatch** (`fabric(d, 'flat')`). Use for layout and grain steps, where diagonal hatching could be read as bias |
| Interfacing | Light fill + **dot pattern** |
| Cut line / raw edge | **Solid** line, 1.5 |
| Tacking (temporary stitches) | **Long dashes** (14 on, 8 off) |
| Zigzag, overlock, hand stitches | The actual thread path, thin solid line |
| Selvedge | Solid edge with a **thick dotted** band |
| Pattern piece (paper) | Pale fill, **dotted outline** |
| Stitching line | **Dashed** line (6 on, 4 off), 2 |
| Fold line | **Dot-dash** line |
| Grainline | **Double-headed arrow** with a short "GRAIN" label |
| Direction of fold, press or stitch | **Curved or straight arrow** with a solid head. Pressing arrows have an iron-shaped icon at their tail |
| Notch | Small solid triangle on the edge |
| Clip / notch cut | Short solid line or V into the seam allowance |
| Working on this now | `--dg-hi` stroke **+ a thicker line weight or a pulsing outline** |
| Measurement | Thin line with end ticks and a value ("1 cm") |
| Right angle | Small square in the corner (`square(…)`): measure at 90° to the edge |
| Label / callout | Small sans text. A callout has a leader line to a dot |

In **cross-sections**, each layer of fabric is drawn as a two-band strip: one band per face, using the same right side (hatched) and wrong side (plain) fills.

Because every meaning has a shape or pattern as well as a colour, the diagrams still read in greyscale and for colour-blind viewers.

### Geometry rules (every diagram)

1. **Name every important point once** (arrow ends, measurement start and end points) and draw arrows, dimension lines and labels from those variables. Never hand-place a measurement line separately from the thing it measures. See `grainLayout()` in `lessons-more.js`.
2. **Compute relationships before labelling them.** Only draw "A = B" if the lengths match within 1 unit; otherwise label "A > B" or "A < B". Build the alt text from the same computed values, because it's what the AI tutor reads.
3. **Measurements start and end exactly on the features they measure**, and are perpendicular to the reference edge when they measure a distance.
4. **No decorative marks that could read as sewing information** (grain direction, fold, cut line, stitch line). Every mark has one meaning, listed in "How to read this picture" (`readItems()` in `stepcard.js`).
5. **Grainline arrows run parallel to the selvedge**, unless the step is explicitly about bias or crossgrain, and then the step text says so.

### Self-check (fail the step on any "no")

- Does every label and claim in the picture match the drawn geometry?
- Does every term in the step text point to something visible in the picture (e.g. "each end of the arrow" → both ends are clearly marked)?
- Do the text and picture use the same orientation words? Avoid top/bottom/left/right unless the picture matches. Prefer "each end", "toward the selvedge".
- Would a beginner who copied the picture exactly get a correct result?
- Is the sewing practice shown correct by standard home-sewing conventions?

### Mistake vs correct

Two panels side by side (stacked on narrow screens). The **mistake** panel is labelled "✕ Mistake" and outlined in `--dg-bad`. The **correct** panel is labelled "✓ Correct" and outlined in `--dg-ok`. The label text and symbol always appear, never only the colour. Use these panels where a mistake is common and visible (blunt dart tip, unclipped curve, raw edges escaping a French seam).

### Animation

- Optional, one per step at most: a fold rotating, a stitch line drawing itself, a seam allowance pressing open.
- CSS/SVG only, 0.8 to 1.5 s, plays once when the step appears, with a replay button.
- `prefers-reduced-motion: reduce` → no animation; show the **end state**.

### Accessibility

- Every diagram has `role="img"` and a descriptive `aria-label` (alt text) that says what the picture shows, not "diagram of step 2". Example: "Two layers of fabric, wrong sides together, stitched 6 mm from the raw edge. The seam allowance is highlighted for trimming."
- Text in diagrams is at least 11 units at the 320 width and uses `--ink` or `--muted` for contrast.
- StepCard controls are real buttons, reachable by keyboard, with visible focus.

### Building blocks

Diagrams are composed from shared helpers in `diagrams.js` (one place to change the look):

`fabric(shape, side)` · `seam(path)` · `stitch(path)` · `cut(path)` · `fold(path)` · `grain(x1,y1,x2,y2)` · `arrow(path, kind)` · `notch(x,y,angle)` · `label(x,y,text)` · `callout(x,y,text)` · `measure(…)` · `highlight(el)` · `compare(mistakeSvg, correctSvg)`

---

## Part 3: Skill progress visuals

| State | Meaning | Look |
|---|---|---|
| Locked | Prerequisites not yet Studied | Muted, dashed outline, padlock icon, "Locked" text |
| Ready | All prerequisites at least Studied | Solid outline, open-ring icon, "Ready" text |
| Studied | You ticked "I've studied this" | Half-filled ring in `--studied`, "Studied" text |
| Sewn | Used in a garment with status "Made" | Fully filled ring in `--made` with a check mark and solid card fill. Clearly the most "complete" state. "Sewn" text |

Celebrations:
- **Locked → Ready:** a small, quick "unlocked" pulse on the node and one line ("Set-in sleeve is unlocked. Your easing skills got you here.").
- **First time anything becomes Sewn:** a bigger moment, a short burst animation and one line, optionally with one emoji ("Your first sewn technique 🎉 That's real garment-making.").
- Both respect reduced motion (static badge + message only).

---

## Open questions (technical flags)

Anything that looked technically questionable during a rewrite is listed here for the owner to decide. It is not silently changed.

- **Set-in sleeve, ease-stitch position.** The textbook (Ch 14, p. 378) says to ease-stitch "slightly inside the seamline (not outside!)". That can be read as "in the seam allowance" or "on the garment side of the seamline". The card currently says and draws it *in the seam allowance, just beside the seamline*. Please confirm with your instructor or the book's figure 14.5b.
- **Grainline, step 3 (nap / place on fold).** The "nap: all one way" arrows use the general move arrow, which the key describes as "move, fold, turn or sew in this direction". That's two meanings for one mark. Suggest a dedicated nap/direction symbol, and grainline arrows on the pieces.
- **Grainline, step 4 (cutting).** The "long strokes" arrow uses the stitch arrow; the key reads it as "sew in this direction". Cutting isn't sewing.
- **Grainline, step 5 (marking).** The piece is drawn right side up (hatched), but markings usually go on the wrong side. Confirm which side the lesson intends.
