# Why Guidance Works

Standalone English interactive essay for GitHub Pages. Open `/blog/demystifying-cfg/`; the main homepage links to it beside the paper. No site build step. KaTeX 0.19.1, its auto-render extension, WOFF2 fonts, and MIT license are vendored under `assets/katex/`. Google Fonts is optional; system/Georgia fallbacks are defined.

## Local preview

From the repository root:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:8765/blog/demystifying-cfg/`. The existing Jekyll homepage requires Jekyll to render its Markdown, but this essay is plain HTML and works directly.

A self-contained preview can also be generated without a server:

```sh
python3 blog/demystifying-cfg/build_preview.py /tmp/cfg-preview.html
```

Open the resulting HTML in a browser. Images, figure PDFs (download links), CSS, JavaScript, and KaTeX fonts are embedded. Body text uses system fonts offline; mathematics retains its LaTeX typesetting. Links to the full paper and homepage still require the internet.

## Sources and scientific scope

Content follows the local paper's `main_paper/prelim.tex`, `experiment.tex`, `theory.tex`, `proof_sketch.tex`, `efficiency.tex`, and `appendix/app_exp.tex` as read on December 1, 2026.

- All 18 `{model}-{prompt}-{mode}.webp` assets are panel crops from `figs/vis_gen_v4.pdf`. Rows: Emu3, LlamaGen, Lumina. Prompt groups: oranges, rose. Columns in each group: conditional, finite CFG, difference-only. They were rasterized at 3400 pixels wide and cropped into 544-pixel square panels. These are paper outputs, not newly generated images.
- Legacy `texture.webp`: `figs/low_level_complexity_color_orientation_summary_v7.pdf`.
- Legacy `alignment.webp`: `figs/prefill_summary_l1_v5.pdf`.
- The empirical section now shows eight complete, uncropped figures in `assets/originals/`, with exact original PDFs and full-size zoom:
  - `generation`: `vis_gen_v4.pdf`.
  - `texture`: `low_level_complexity_color_orientation_summary_v7.pdf`.
  - `shared-prefix`: `vis_cond_uncond_v4.pdf`.
  - `logit-alignment`: `prefill_summary_l1_v5.pdf`.
  - `pixel-alignment`: `prefill_summary_relative_l2_v5.pdf`.
  - `repeat-unconditional`: `heatmap_uncond_lumina.pdf`.
  - `repeat-conditional`: `heatmap_cond_lumina.pdf`.
  - `proof-sketch`: `proof_sketch_flowchart.pdf`.
- `wavelet.webp`: `figs/vis-wavelet.pdf`.
- Opening animation reveals a final paper image in 16×16 display tiles. It is explicitly labeled as an illustration, not a measured token trajectory or partial VQ decode.
- The theory lab uses 144 tokens, a feature start at position 51 (one-based), a configurable feature length, a supplied initial background token, and explicitly illustrative handcrafted logits. It does not train the theorem's transformer. Both branches evaluate the same prefix for each prediction. The lambda threshold is demonstration-specific. The finite grid illustrates the theorem, not its asymptotic guarantees.
- At the feature boundary, toy conditional scores are [3, 2], unconditional scores are [3, 0], and guided scores follow `conditional + lambda * (conditional - unconditional)`. Ties select the background. Once the feature is in the prefix, both branches prefer repetition of that feature inside the block. Outside the block, both prefer the background.
- Empirical generation panels use greedy decoding and the paper's finite guidance scale lambda = 10. Shared-prefix alignment and forced-prefix repetition are separate experiments, clearly distinguished in the text.
- Attention reuse illustration masks text weights, renormalizes image weights, and applies them to conditional values to approximate the unconditional attention output in selected layers. Reported 25% savings are AR **attention FLOPs**, not end-to-end latency. The DPG-Bench table preserves the reported scores and temperature settings.

## Accessibility and motion

Native keyboard-operable controls, focus indicators, labeled sliders and canvases, text descriptions of generation states, lazy-loaded experimental images, and reduced-motion support. Opening autoplay runs once and stops; it pauses offscreen or while the document is hidden. Theory generation starts manually and plays continuously through the first-feature boundary to completion. It uses requestAnimationFrame, a fixed muted teal/sand palette, and persistent logit bars whose widths interpolate without numeric labels. Manual pause, stepping, and scrubbing remain available. AttnReuse plays once when it enters view (except with reduced motion), offers pause/resume and five stage buttons, and shows the output crossing from the conditional branch into the unconditional branch. No tracking or backend services.

## Validation

Checked in headless Chrome with Playwright at 1440, 768, 390, and 320px widths: no horizontal overflow, no browser errors, all original figures load, CFG failure/recovery and feature boundary behavior, feature-length changes, playback pause/resume, reuse row sums (1.00 → 0.60 → 1.00), and both DPG-Bench temperature tables. Also checked JavaScript syntax and Git whitespace.

The revision was checked at the same four viewport widths: all seven original figures and PDFs, modal zoom and Escape dismissal, the five reuse stages, pause/resume, and the offline artifact with browser networking disabled.

The main-text Texture Sparsity and Orthonormality assumptions are available in the expandable setup above the generation lab. The informal theorem and its four conclusions are shown below the original proof-sketch figure and its three-stage explanation, with LaTeX formulas rendered by local KaTeX, also available offline. Continuous generation across the feature boundary and through completion was checked after removing the automatic pause.

## Mathematical exposition and length

All page equations are authored in LaTeX, including inline notation, dynamic guidance labels, and reuse formulas. `script.js` renders static delimited expressions and explicitly typesets dynamic expressions. Rendering errors fail the browser checks rather than silently displaying malformed math.

The default theory path is a short setup introduction → optional setup and architecture disclosures → optional training-algorithm disclosure → generation lab → optional proof-sketch disclosure → theorem. Setup contains the exact target distribution and assumptions; architecture has its own disclosure. All four disclosures start collapsed and use native keyboard-operable details/summary elements. The normalized population cross-entropy loss and two-step population-gradient algorithm from `appendix/theory.tex` are available in a default-collapsed disclosure directly before the Generation Lab. The per-token loss symbol in the algorithm is a notational abbreviation of the paper's negative log conditional probability. Asymptotic theorem conditions have their own expandable block. Repeated prose and the duplicated wavelet discussion were removed from the default theory path to keep it focused.

Validated the local and fully offline pages: eight figure zooms, all LaTeX expressions and fonts, static and dynamic CFG/reuse formulas, model and optimization details, continuous generation past the feature boundary, and layouts at 1440/768/390/320 pixels.

## December 4 layout and appendix update

- Live logit bars and guidance controls sit beside the three generation grids on desktop/tablet. Below 701px, logits follow the grids immediately, before the timeline and phase explanation. Existing animation and logit semantics are unchanged.
- Short metric guides explain pixel entropy, total variation, orientation entropy, logit/pixel discrepancies and their magnitude baselines, and position-wise/sequence-average repetition. Definitions follow `main_paper/experiment.tex` and `appendix/app_exp.tex`; texture complexity is distinguished from image quality. DPG-Bench has a brief prompt-following explanation.
- `assets/originals/attnreuse-0.webp` and `attnreuse-1.webp` reproduce the full appendix panels `figs/all_temp0.png` and `all_temp1.png`, at their original 3368×1737 resolution, encoded as quality-94 WebP with transparency composited onto white for readable black labels. No panels are cropped. Base is the top row, AttnReuse the bottom; temperature applies to the AR columns, not SD3. A single comparison area switches between the two panels, defaulting to sampling (tau = 1). Both figures support full-size zoom, and the image selector is independent of the DPG-Bench table selector.
- Checked local and offline pages, all ten figure assets, new figure zooms, collapsed/expanded theory, local LaTeX, continuous generation through completion, guidance failure/recovery, five reuse stages, and layouts at 1440/768/390/320px.

## AR and CFG introductory animations

- The opening now includes two synchronized token canvases below the real output images. The no-guidance canvas repeats one gray code; the guided canvas uses a fixed six-color illustrative code pattern. Both canvases and both image masks use the same `heroCount`, including playback, pause, and scrubbing. These codes are not extracted VQ tokens, pixel samples, or recorded partial decodes.
- The AR primer generates 24 numbered schematic tokens in one dimension, moves them in row order into a 6×4 grid, then reveals an example paper image after the decoder. A faint copy of the sequence remains for comparison. Desktop and mobile use different diagram coordinates. The displayed paper image is not an actual decode of those 24 codes.
- The CFG primer illustrates six autoregressive steps. Each step feeds one shared prefix into the same model with two text conditions, computes schematic three-candidate logits, combines them using lambda = 1, selects the guided argmax, and appends only that token to the shared prefix. It recomputes both branches for every step. No candidate-score numbers are displayed. The accompanying text distinguishes greedy decoding from sampling.
- Both primer animations play once on first entering view, suspend progress offscreen or in a hidden document, offer pause/reset/replay, and honor reduced motion with a static completed illustration. The AR primer also supports scrubbing; the CFG primer supports manual stage stepping.
- Source: `main_paper/prelim.tex`, with the same CFG convention used throughout the paper. Checked synchronization, reshape, shared-prefix updates, manual controls, completion, responsive layouts at 1440/768/390/320px, LaTeX rendering, and embedded assets in the offline preview.

## Preview asset cache

The stylesheet and application script URLs carry content-hash version queries so a browser cannot pair fresh HTML with an older cached animation script. Refresh these hashes when editing either asset. The portable preview builder resolves local paths without URL queries before embedding the files.

## Lunar theme and first-feature touchdown

The opening uses a code-native star field, shaded moon, flight-log typography, and a dark instrument panel. Reading sections retain light backgrounds for original figures, prose, and LaTeX.

The opening quotation follows NASA’s Apollo Lunar Surface Journal transcript at 109:24:23: https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.step.html. The parenthetical “(a)” follows the transcript. The animation first replaces the two referents with “in prediction” and “in the image,” then changes the leads to the essay’s original small-difference/remarkable-difference wording. Attribution changes from Armstrong to an explicitly labeled research analogy as soon as the words change. The source link remains visible. The finite animation supports pause, original-quote reset, replay, offscreen suspension, and reduced motion.

In the Generation Lab, an original SVG astronaut leaps and plants a generic flag only when token 51 has actually been generated as the feature. At the decision before that token, the astronaut remains on approach; a background-only continuation does not plant a flag. The state follows the existing generated sequence, including guidance changes, reset, scrubbing, and replay. Animation does not pause token generation. Reduced-motion mode shows the corresponding static pose. The astronaut is an explanatory metaphor and does not alter the model or paper results.

Validated original/intermediate/final quote states, attribution, pause/resume, touchdown animation and flag timing, failure without CFG, continuous generation through the boundary, reset/replay, existing AR/CFG/AttnReuse controls, local mathematical rendering, the offline preview, and layouts at 1440/768/390/320px.


## December 7: slower flight and attention comparison

- The Armstrong quote holds its original wording for six seconds. Prediction and image change separately, with two-second transitions beginning at 6 and 9.5 seconds; the final analogy begins at 14 seconds. Playback ends at 19 seconds.
- The Generation Lab has three selectable lunar phases: approach before the feature, surface exploration during the feature, and return to orbit after the feature. Background tokens take 135 ms, interior feature tokens 280 ms. Each boundary takes 2.8 seconds, followed by a 1.6-second touchdown or lift-off. These are continuous slow-motion segments, not automatic pauses.
- Astronaut poses and the **Next-token logit** bars share the same frame clock. Bar interpolation is an explanatory transition between discrete predictions, labeled as resolving the next token; it does not simulate extra model updates. Pause freezes both. Manual scrubbing and reduced motion show settled poses and logits. Missing the feature does not plant a flag.
- AttnReuse compares two schematic attention matrices, then masks and renormalizes a working copy of the conditional weights, applies conditional values, and replaces the unconditional attention output at a selected layer. The original conditional computation stays intact. The standard unconditional attention is a comparison reference, not an extra computation required by AttnReuse. Weight magnitudes use color and bars without numeric labels.
- A normalization callout opens during the normalization step and remains visible through replacement. It compares the remaining visual mass with a complete row, preserves visual-weight ratios, includes the LaTeX formula, and can be closed or reopened. The animation uses five paced stages with pause/resume and manual navigation.

Validated in offline headless Chrome: real-time quote holds and staggered transitions; both generation boundaries, shared-clock pause/resume, feature-length changes, no-CFG failure and complete guided generation; all five reuse stages and autoplay, preserved normalization ratios and row sums, popup controls, appendix switching, and local LaTeX. Checked layouts at 1440/768/390/320px with no horizontal overflow or browser errors.


## Timing and matrix alignment refinement

The opening is restored to its original seven-second sequence: original quote until 2.8 seconds, referent replacement, then the final analogy at 4.9 seconds. Phrase transitions take 650 ms. Regular Generation Lab tokens now take 90 ms, including the feature interior; the 2.8-second boundary and 1.6-second touchdown/lift-off segments remain unchanged. Attention branch cards share their desktop grid rows and constrain their content to one equal-width column, aligning the two attention matrices regardless of title wrapping or replacement state. On mobile the cards stack with equal matrix dimensions.

The subsequent quote-only pacing adjustment shortens playback to six seconds (original wording until 2.4 seconds, final analogy at 4.2 seconds), with 550 ms phrase transitions.


## December 8: the mechanism beside the opening images

The opening now pairs the original no-guidance/oranges comparison with a compact Generation Lab. Its two 12×12 grids run the same handcrafted toy model as the full lab, with fixed feature length 12 and guidance 0 versus 1. A first-feature decision inset compares the two possible winners without numeric logits; it intentionally stays at that boundary as the generation progresses. Three stage buttons pause shared playback at the background prefix, the first-feature decision, or the return to background. A link leads to the full interactive lab.

Image reveals, existing schematic token views, and the miniature share the opening progress, pause/resume, replay, and reduced-motion behavior. The 256 display tiles and 144 toy tokens use normalized progress, not a claimed token correspondence. The miniature is explicitly labeled as a toy theory example, separate from the real model outputs. Its model settings are independent of the full lab's controls. Desktop places it beside the oranges; narrower screens stack the panels for readability. No dependencies, external requests, storage, or user-content HTML sinks were added.

Validated offline in Chrome at 1440/1024/768/390/320px: side-by-side/stacked layout, no horizontal overflow, toy sequence correctness, shared progress and phase jumps, pause/resume/replay, reduced motion, independent full-lab controls, local LaTeX, and no runtime errors. Reviewed the client-side DOM and dependency boundary; the new animation uses local constants, canvas drawing, and textContent.


## Independent opening cards and live CFG logits

The opening is now two sibling cards with separate playback. The left card contains smaller paper images, their schematic token views, and its own timeline. The right card has an independent animation clock, play/pause/replay, scrubber, and phase buttons. Its feature length is 24 (twice the previous miniature length), with fixed guidance 1 and the same toy model as the full lab. Changing either card never controls the other.

The right card now evaluates conditional and unconditional logits on the current **guided prefix** at every step, showing conditional, unconditional, their difference, and CFG in four persistent bar rows. It uses the paper's guidance convention and shows the unit-guidance formula in local LaTeX. The comparison without CFG still has its own background-only trajectory. The first-feature and return-to-background transitions interpolate slowly on the miniature's own animation clock; other tokens advance continuously. Autoplay runs once on entry, pauses offscreen or in a hidden document, and honors reduced motion. The full lab's controls remain independent.

Checked desktop/tablet/mobile layouts at 1440/1024/900/768/390/320px, independent playback and scrubbing in both directions, the exact four logit vectors before/inside/after the feature, both slow transitions, pause/resume/replay, completion, reduced motion, LaTeX, and full-lab isolation. No browser errors or horizontal overflow. Client-side review found no new security issues: state and DOM updates use local constants and safe element/text APIs; no new external requests, dependencies, storage, or credentials are introduced.


## December 10: Finding 1 carousel and difference-only decoding

The left opening card now loops over six complete, unmodified uploaded result triptychs: one model and one prompt per slide. It has no token canvases or tile-reveal animation. Labels always follow the original left-to-right ordering: conditional logits, finite CFG logits, difference-only logits. The model and full prompt update with each slide. Playback advances every 6.5 visible seconds, wraps around, pauses offscreen/when hidden/while the figure dialog is open, and supports pause, previous/next, a case selector, and full-size zoom. Reduced motion starts it paused. The right lab remains independent.

Source mapping (all published copies are byte-identical):

| Uploaded file | Published file under `assets/finding1/` | Model / prompt |
| --- | --- | --- |
| `result_p4_combined.png` | `emu3-oranges.png` | Emu3 / oranges |
| `result_p7_combined.png` | `emu3-rose.png` | Emu3 / rose |
| `index_0004.png` | `llamagen-oranges.png` | LlamaGen / oranges |
| `index_0007.png` | `llamagen-rose.png` | LlamaGen / rose |
| `prompt_4.png` | `lumina-oranges.png` | Lumina-mGPT 2.0 / oranges |
| `prompt_7.png` | `lumina-rose.png` | Lumina-mGPT 2.0 / rose |

The labels and simple-English definitions distinguish next-token logits from image-quality metrics. Lambda is explicitly the CFG strength, with the paper's convention `conditional + lambda * difference`; the supplied real-model results use lambda 10 and greedy decoding. Difference-only decodes from conditional minus unconditional logits alone. Definitions and examples follow `main_paper/prelim.tex`, Finding 1 in `main_paper/experiment.tex`, and the generation setup in `appendix/app_exp.tex`. Real-model difference-only outputs can have excessive texture; no equivalence to finite CFG is claimed for them.

Both labs now independently generate a third trajectory by taking the greedy argmax of the logit difference on that trajectory's own prefix. It is not copied from CFG. To make this meaningful in the handcrafted example, small residual differences are retained away from the first-feature boundary: conditional/unconditional logits are [4,.4]/[3.9,.4] for background and [1,4]/[1,3.9] when repeating an introduced feature. The boundary remains [3,2]/[3,0]. Conditional and unconditional argmaxes still agree, conditional-only still misses the feature, and difference-only now recovers the same target as sufficiently strong CFG. These illustrative residuals are disclosed in the page; they are not measured model logits or an additional theorem claim. The full lab's guidance slider can still make CFG fail while difference-only succeeds. All three generation labels and both logit panels use the same LaTeX notation as the opening image columns.

Validated offline in Chrome: all six uploaded images and their labels, modal zoom, looping autoplay, independent controls, no old token views or masks, exact difference-only decoding for feature lengths 6/12/24, equality with CFG at lambda 1, conditional collapse at lambda 0, all generation canvases through playback, reduced motion, local mathematics, and layouts at 1440/1024/768/390/320px. No horizontal overflow or runtime errors. No new dependencies, remote requests, storage, or dynamic HTML sinks were introduced.

The two LlamaGen triptychs were refreshed from the updated `index_0004.png` and `index_0007.png` (1536×512). Their image URLs now carry content-hash versions to refresh browser caches; the offline preview builder resolves image URLs without their query strings.
