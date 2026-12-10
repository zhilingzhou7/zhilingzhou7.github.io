'use strict';
const $ = (id) => document.getElementById(id);
const mathOptions = { throwOnError: true, strict: 'error', trust: false };
function renderLatexIn(element) {
  renderMathInElement(element, {
    ...mathOptions,
    delimiters: [{left: '\\[', right: '\\]', display: true}, {left: '\\(', right: '\\)', display: false}],
    errorCallback: (message, error) => { throw error || new Error(message); }
  });
}
function setLatex(id, expression) {
  const element = $(id);
  if (element.dataset.latex === expression) return;
  katex.render(expression, element, mathOptions);
  element.dataset.latex = expression;
}
renderLatexIn(document.body);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Cycle complete uploaded result triptychs; no tile reveal or token animation.
const heroSlides = [...document.querySelectorAll('.result-slide')];
let heroIndex = 0, heroPlaying = !reducedMotion.matches, heroVisible = false;
let heroElapsed = 0, heroPrevious = null;
function renderHero() {
  heroSlides.forEach((slide, index) => { slide.hidden = index !== heroIndex; });
  $('hero-model').textContent = heroSlides[heroIndex].dataset.model;
  $('hero-prompt').textContent = heroSlides[heroIndex].dataset.prompt;
  $('hero-case').value = heroIndex;
  $('hero-count').textContent = `${heroIndex + 1} / ${heroSlides.length}`;
  $('hero-play').textContent = heroPlaying ? 'Ⅱ Pause' : '▶ Play';
  $('hero-play').setAttribute('aria-label', heroPlaying ? 'Pause result carousel' : 'Play result carousel');
  $('hero-status').textContent = heroPlaying ? 'Cycling results' : 'Paused';
}
function changeHero(index) {
  heroIndex = (index + heroSlides.length) % heroSlides.length;
  heroElapsed = 0; heroPrevious = null; renderHero();
}
$('hero-play').addEventListener('click', () => { heroPlaying = !heroPlaying; heroPrevious = null; renderHero(); });
$('hero-previous').addEventListener('click', () => changeHero(heroIndex - 1));
$('hero-next').addEventListener('click', () => changeHero(heroIndex + 1));
$('hero-case').addEventListener('change', event => changeHero(+event.target.value));
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }, {threshold: .15}).observe($('hero-lab'));
function advanceHero(time) {
  if (heroPlaying && heroVisible && !document.hidden && !$('figure-dialog').open) {
    if (heroPrevious !== null) heroElapsed += Math.min(time - heroPrevious, 100);
    heroPrevious = time;
    if (heroElapsed >= 6500) changeHero(heroIndex + 1);
  } else heroPrevious = null;
  requestAnimationFrame(advanceHero);
}
renderHero();requestAnimationFrame(advanceHero);

// Preserve complete paper figures; the dialog provides a readable full-size view.
const figureDialog = $('figure-dialog');
document.querySelectorAll('[data-figure]').forEach((button) => button.addEventListener('click', () => {
  const original = button.querySelector('img');
  $('figure-expanded').src = original.src;
  $('figure-expanded').alt = original.alt;
  $('figure-dialog-title').textContent = original.alt;
  figureDialog.showModal();
}));
$('figure-close').addEventListener('click', () => figureDialog.close());
figureDialog.addEventListener('click', (event) => { if (event.target === figureDialog) figureDialog.close(); });

// A finite, explicitly illustrative autoregressive process, not fitted model logits.
// At each step both branches see the SAME prefix of the trajectory being generated.
const TOTAL = 144, START = 50, COLS = 12;
let featureLength = 12, guidance = 1, step = 1, playing = false;
const background = '#779b9e', feature = '#dfad80';
let theoryVisible = false, theoryFrame = null, previousFrameTime = null, frameElapsed = 0;
let motionActive = false, flightSequence = [];
function targetSequence() {
  return Array.from({ length: TOTAL }, (_, i) => i >= START && i < START + featureLength ? 1 : 0);
}
// Small illustrative residuals preserve branch argmax alignment while allowing difference-only decoding.
function nextScores(prefix, length = featureLength) {
  const position = prefix.length;
  if (position === START) return { conditional: [3, 2], unconditional: [3, 0] };
  if (position > START && position < START + length) {
    const hasFeature = prefix.slice(START).includes(1);
    return hasFeature ? { conditional: [1, 4], unconditional: [1, 3.9] } : { conditional: [4, 0.4], unconditional: [3.9, 0.4] };
  }
  return { conditional: [4, 0.4], unconditional: [3.9, 0.4] };
}
function guidedScores(scores, lambda) {
  return scores.conditional.map((score, i) => score + lambda * (score - scores.unconditional[i]));
}
function generate(lambda, length = featureLength) {
  const sequence = [0];
  while (sequence.length < TOTAL) {
    const values = guidedScores(nextScores(sequence, length), lambda);
    // A tie deterministically selects background. The threshold is demo-specific.
    sequence.push(values[1] > values[0] ? 1 : 0);
  }
  return sequence;
}
function differenceScores(scores) {
  return scores.conditional.map((value, i) => value - scores.unconditional[i]);
}
function generateDifference(length = featureLength) {
  const sequence = [0];
  while (sequence.length < TOTAL) {
    const values = differenceScores(nextScores(sequence, length));
    sequence.push(values[1] > values[0] ? 1 : 0);
  }
  return sequence;
}
const logitSymbols = [String.raw`\operatorname{logit}^{\mathrm{cond}}`, String.raw`\operatorname{logit}^{\mathrm{uncond}}`, String.raw`\operatorname{logit}^{\mathrm{diff}}`, String.raw`\operatorname{logit}^{\lambda}`];
function addLogitSymbol(label, rowIndex) {
  const symbol = document.createElement('small'); symbol.className = 'logit-symbol';
  katex.render(logitSymbols[rowIndex], symbol, mathOptions); label.append(symbol);
}
function drawGrid(id, sequence, count, isTarget = false) {
  const canvas = $(id), ctx = canvas.getContext('2d'), size = canvas.width / COLS;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < TOTAL; i++) {
    const x = (i % COLS) * size, y = Math.floor(i / COLS) * size;
    const shown = isTarget || i < count;
    ctx.fillStyle = shown ? sequence[i] ? feature : background : '#243943';
    ctx.globalAlpha = isTarget ? 0.84 : 1;
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    ctx.globalAlpha = 1;
    if (i >= START && i < START + featureLength && !shown) {
      ctx.strokeStyle = '#a9815a88';ctx.lineWidth = 1.5;ctx.setLineDash([4, 4]);
      ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);ctx.setLineDash([]);
    }
    if (i === count - 1) {
      ctx.strokeStyle = '#fff8dc';ctx.lineWidth = 3;
      ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);
    }
    if (isTarget && (i === START || i === START + featureLength - 1)) {
      ctx.fillStyle = '#17252b';ctx.font = 'bold 17px system-ui';ctx.textAlign = 'center';ctx.textBaseline = 'middle';ctx.fillText(String(i + 1), x + size / 2, y + size / 2);
    }
  }
}
function drawSequence(sequence) {
  const canvas = $('sequence-strip'), ctx = canvas.getContext('2d'), w = canvas.width / TOTAL;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < TOTAL; i++) {
    ctx.fillStyle = i < step ? sequence[i] ? feature : background : '#2a404a';
    ctx.fillRect(i * w + 1, 8, w - 2, 30);
    if (i === step - 1) { ctx.fillStyle = '#fff8dc';ctx.fillRect(i * w, 0, w, 4); }
    if (i >= START && i < START + featureLength) { ctx.fillStyle = feature;ctx.globalAlpha = .5;ctx.fillRect(i * w, 43, w, 3);ctx.globalAlpha = 1; }
  }
}
function phaseInfo(sequence) {
  if (step === TOTAL) return ['COMPLETE', 'One boundary changes the whole image.', sequence.every((v, i) => v === targetSequence()[i]) ? 'Your sequence matches the target exactly. Guidance introduced the first feature; repetition then completed the block.' : 'The feature never entered the prefix. The result repeats the background. Return to the first-feature decision and increase guidance.'];
  if (step < START) return ['BEFORE THE FEATURE', 'Repetition is useful here.', 'The prefix contains background tokens. Continuing the background is exactly the right thing to do.'];
  if (step === START) return ['THE FIRST FEATURE · TOKEN 51', 'A small difference changes the winner.', 'Both branches rank background first. But only the conditional branch gives the requested feature a stronger logit. Increase guidance to make that difference count.'];
  if (step < START + featureLength) return sequence[START] === 1 ? ['INSIDE THE FEATURE', 'Now repetition works in our favor.', 'The first feature is already in the prefix. Both branches can attend to it and repeat it. Guidance no longer needs to change the winner here.'] : ['INSIDE THE FEATURE', 'The missing first token matters.', 'There is no feature token in the generated prefix to repeat. In this illustration, the missed transition leaves generation repeating the background.'];
  return ['AFTER THE FEATURE', 'Back to the background.', 'Outside the feature interval, attention returns to an almost uniform pattern in the theory. Background dominates again, ending the feature block.'];
}
// Keep the same bar elements between steps so width transitions remain continuous.
const logitRows = ['Conditional', 'Unconditional', 'Difference only', 'CFG'].map((name, rowIndex) => {
  const row = document.createElement('div'); row.className = 'score-group';
  const label = document.createElement('span'); label.textContent = name; addLogitSymbol(label, rowIndex);
  const stack = document.createElement('div'); stack.className = 'bar-stack';
  const bars = [0, 1].map((isFeature) => {
    const line = document.createElement('div'); line.className = 'bar-line';
    const fill = document.createElement('span'); fill.className = 'bar-fill' + (isFeature ? ' feature' : '');
    line.append(fill); stack.append(line); return fill;
  });
  row.append(label, stack); $('score-bars').append(row); return { row, bars, name };
});
function isFeatureBoundary(position = step) { return position === START || position === START + featureLength; }
function isFlightTransition(position = step) { return isFeatureBoundary(position) || position === START + 1 || position === START + featureLength + 1; }
function tokenDuration(position = step) {
  if (isFeatureBoundary(position)) return 2800;
  if (position === START + 1 || position === START + featureLength + 1) return 1600;
  return 90;
}
function flightFraction() { return motionActive && !reducedMotion.matches ? Math.min(1, frameElapsed / tokenDuration()) : 1; }
function logitVectors(sequence, position) {
  const logits = nextScores(sequence.slice(0, Math.min(position, TOTAL - 1)));
  return [logits.conditional, logits.unconditional, logits.conditional.map((n, i) => n - logits.unconditional[i]), guidedScores(logits, guidance)];
}
function renderLogits(sequence) {
  const current = logitVectors(sequence, step);
  const fraction = isFlightTransition() && motionActive && !reducedMotion.matches ? Math.min(1, flightFraction() / .72) : 1;
  const previous = fraction < 1 ? logitVectors(sequence, step - 1) : current;
  const ease = fraction * fraction * (3 - 2 * fraction);
  current.forEach((values, rowIndex) => {
    const shown = values.map((n, i) => previous[rowIndex][i] + (n - previous[rowIndex][i]) * ease);
    logitRows[rowIndex].bars.forEach((bar, i) => { bar.style.width = `${shown[i] / 6 * 95}%`; });
    const ranking = shown[0] === shown[1] ? 'equal' : shown[1] > shown[0] ? 'feature higher' : 'background higher';
    logitRows[rowIndex].row.setAttribute('aria-label', `${logitRows[rowIndex].name}: ${ranking}`);
  });
  $('score-title').textContent = 'Next-token logit';
  const guided = current[3];
  $('decision-verdict').textContent = step === TOTAL ? 'Sequence complete · replay or inspect a boundary' : fraction < 1 ? 'Slow motion · resolving the next token' : `Next token → ${guided[1] > guided[0] ? 'feature' : 'background'}${guided[1] === guided[0] ? ' (tie: background wins in this demo)' : ''}`;
}
function renderFlight(sequence) {
  const scene = $('lunar-landing'), q = flightFraction(), ease = q * q * (3 - 2 * q);
  const entered = step > START && sequence[START] === 1;
  const phase = step < START ? 0 : step < START + featureLength ? 1 : 2;
  const slow = isFlightTransition();
  $('theory-lab').dataset.slowMotion = String(slow && motionActive);
  $('theory-lab').dataset.motionActive = String(motionActive);
  scene.dataset.phase = phase;
  scene.dataset.state = step <= START ? 'approach' : !entered ? 'missed' : phase === 1 ? 'surface' : 'orbit';
  let x = 0, y = 0, flag = 0;
  if (step < START) {
    const cruise = Math.min(1, (step - 1 + q) / (START - 1));
    x = 12 + 25 * cruise; y = -18 - 4 * Math.sin(cruise * Math.PI);
  } else if (step === START) {
    x = 37 + (sequence[START] === 1 ? 60 * ease : 0); y = -18 - 10 * Math.sin(q * Math.PI);
  } else if (!entered) { x = 37; y = -18; }
  else if (step === START + 1) { x = 97 + 33 * ease; y = -18 * (1 - ease); flag = Math.max(0, (q - .65) / .35); }
  else if (step < START + featureLength) {
    const walk = Math.min(1, (step - START - 1 + q) / Math.max(1, featureLength - 1));
    x = 130 + 20 * walk; y = -3 * Math.abs(Math.sin(walk * Math.PI * 3)); flag = 1;
  } else if (step === START + featureLength) { x = 150; y = -6 * Math.sin(q * Math.PI); flag = 1; }
  else if (step === START + featureLength + 1) { x = 150 + 45 * ease; y = -24 * ease - 10 * Math.sin(q * Math.PI); flag = 1; }
  else { const orbit = (step - START - featureLength + q) / (TOTAL - START - featureLength); x = 195 + 6 * Math.sin(orbit * Math.PI); y = -24 - 3 * Math.sin(orbit * Math.PI * 2); flag = 1; }
  scene.querySelector('.moonwalker').style.transform = `translate(${x}px, ${y}px)`;
  const planted = scene.querySelector('.landing-flag'); planted.style.opacity = flag; planted.style.transform = `translateY(${-6 * (1 - flag)}px) scaleY(${.8 + .2 * flag})`;
  scene.querySelector('.landing-zone').style.opacity = entered ? .45 : .1;
  $('landing-phase').textContent = ['01 / APPROACH · BEFORE THE FEATURE','02 / LUNAR SURFACE · GENERATE THE FEATURE','03 / RETURN TO ORBIT · AFTER THE FEATURE'][phase];
  $('flight-tempo').textContent = slow ? 'Slow motion' : phase === 1 ? 'Lunar exploration' : 'Cruise';
  $('landing-status').textContent = !entered && step > START ? 'No touchdown: the feature is missing' : phase === 0 ? 'Approaching the landing site' : step === START ? sequence[START] === 1 ? 'A slow descent into the first feature' : 'Hovering at the feature boundary' : phase === 1 ? 'Touch down, plant the flag, explore' : 'Lift off; return to the background';
  $('landing-copy').textContent = !entered && step > START ? 'The model keeps repeating background tokens.' : phase === 0 ? 'Background tokens carry the sequence toward its feature boundary.' : phase === 1 ? 'The first feature changes the prefix. Repetition builds the rest of the block.' : 'The feature block is complete. Background tokens resume; the flag stays behind.';
}
function renderTheory() {
  const target = targetSequence(), plain = generate(0), guided = generate(guidance), difference = generateDifference();
  flightSequence = guided;
  document.documentElement.style.setProperty('--background', background);
  document.documentElement.style.setProperty('--feature', feature);
  drawGrid('target-grid', target, step, true);drawGrid('plain-grid', plain, step);drawGrid('guided-grid', guided, step);drawGrid('difference-grid', difference, step);drawSequence(guided);
  $('target-grid').setAttribute('aria-label', `Target: a warm sand feature at positions 51 through ${START + featureLength}, on a muted teal background.`);
  const match = guided.every((token, i) => token === target[i]);
  $('guided-grid').setAttribute('aria-label', `${step} of 144 tokens generated at guidance ${guidance.toFixed(1)}. ${step > START ? guided[START] ? 'Feature introduced.' : 'Feature boundary missed.' : 'Background prefix.'}`);
  $('difference-grid').setAttribute('aria-label', `${step} of 144 tokens decoded independently from conditional minus unconditional logits. ${step > START ? 'Feature introduced.' : 'Background prefix.'}`);
  $('plain-grid').setAttribute('aria-label', `${step} of 144 conditional-only tokens, all background.`);
  $('theory-progress').value = step;$('theory-count').textContent = `${step} / 144`;$('sequence-label').textContent = `${step} / 144 tokens`;
  setLatex('guided-lambda', String.raw`\lambda=${guidance.toFixed(1)}`);
  setLatex('guidance-value', String.raw`\lambda=${guidance.toFixed(1)}`);
  $('target-range').textContent = `positions 51–${START + featureLength}`;$('length-value').textContent = featureLength;
  $('theory-play').textContent = playing ? 'Ⅱ Pause' : step === TOTAL ? '↺ Replay' : '▶ Play';
  $('theory-step').disabled = step === TOTAL;
  $('plain-result').textContent = step === TOTAL ? 'Incorrect · the feature is missing' : 'Repeating the background';
  $('guided-result').textContent = step === TOTAL ? match ? 'Correct · exact target recovered' : 'Incorrect · the feature is missing' : step <= START ? 'Waiting for the feature boundary' : guided[START] ? 'Feature introduced · continuing' : 'Missed the feature · repeating';
  $('difference-result').textContent = step === TOTAL ? 'Correct · exact target recovered' : step <= START ? 'Waiting for the feature boundary' : 'Feature introduced · continuing';
  const info = phaseInfo(guided);$('phase-label').textContent = info[0];$('phase-title').textContent = info[1];$('phase-copy').textContent = info[2];
  const phase = step < START ? 0 : step < START + featureLength ? 1 : 2;
  document.querySelectorAll('[data-step]').forEach((button, i) => { button.classList.toggle('active', i === phase);button.setAttribute('aria-pressed', String(i === phase)); });
  renderFlight(guided);
  renderLogits(guided);
}
function setTheoryPlaying(value) {
  playing = value; previousFrameTime = null;
  if (value) motionActive = true;
  if (theoryFrame !== null) cancelAnimationFrame(theoryFrame);
  theoryFrame = playing ? requestAnimationFrame(advanceTheory) : null;
}
function jumpTo(position) { setTheoryPlaying(false); step = position; frameElapsed = 0; motionActive = false; renderTheory(); }
$('theory-play').addEventListener('click', () => {
  if (step === TOTAL) { step = 1; frameElapsed = 0; }
  setTheoryPlaying(!playing); renderTheory();
});
$('theory-step').addEventListener('click', () => jumpTo(Math.min(TOTAL, step + 1)));
$('theory-reset').addEventListener('click', () => jumpTo(1));
$('theory-progress').addEventListener('input', (event) => jumpTo(+event.target.value));
$('show-boundary').addEventListener('click', () => jumpTo(START));
document.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => jumpTo(button.dataset.step === 'end' ? START + featureLength : +button.dataset.step)));
$('guidance').addEventListener('input', (event) => { guidance = +event.target.value; renderTheory(); });
$('feature-length').addEventListener('input', (event) => { featureLength = +event.target.value; renderTheory(); });
new IntersectionObserver(([entry]) => { theoryVisible = entry.isIntersecting; }).observe($('theory-lab'));
function advanceTheory(timestamp) {
  if (!playing) { theoryFrame = null; return; }
  if (!theoryVisible || document.hidden) previousFrameTime = null;
  else {
    if (previousFrameTime !== null) frameElapsed += Math.min(timestamp - previousFrameTime, 100);
    previousFrameTime = timestamp;
    if (frameElapsed >= tokenDuration()) {
      frameElapsed -= tokenDuration(); step = Math.min(TOTAL, step + 1);
      if (step === TOTAL) { playing = false; motionActive = false; }
      renderTheory();
    } else { renderFlight(flightSequence); if (isFlightTransition()) renderLogits(flightSequence); }
  }
  theoryFrame = playing ? requestAnimationFrame(advanceTheory) : null;
}
renderTheory();

// Independent opening experiment, using the full lab's toy model with a longer feature.
const MINI_FEATURE_LENGTH = 24;
const miniSequences = { plain: generate(0, MINI_FEATURE_LENGTH), guided: generate(1, MINI_FEATURE_LENGTH), difference: generateDifference(MINI_FEATURE_LENGTH) };
let miniCount = reducedMotion.matches ? TOTAL : 1;
let miniPlaying = false, miniVisible = false, miniStarted = false, miniMotionActive = false;
let miniFrame = null, miniPrevious = null, miniElapsed = 0;
const miniLogitRows = ['Conditional', 'Unconditional', 'Difference only', 'CFG'].map((label, rowIndex) => {
  const row = document.createElement('div'); row.className = 'mini-logit-row';
  const title = document.createElement('span'); title.textContent = label; addLogitSymbol(title, rowIndex);
  const stack = document.createElement('div'); stack.className = 'mini-logit-bars';
  const bars = ['background', 'feature'].map(kind => {
    const bar = document.createElement('i'); bar.className = 'mini-' + kind + '-bar'; stack.append(bar); return bar;
  });
  row.append(title, stack); $('mini-logit-rows').append(row); return { row, bars, label };
});
function miniTransition(position = miniCount) { return [START, START + 1, START + MINI_FEATURE_LENGTH, START + MINI_FEATURE_LENGTH + 1].includes(position); }
function miniDuration(position = miniCount) {
  if (position === START || position === START + MINI_FEATURE_LENGTH) return 1600;
  if (position === START + 1 || position === START + MINI_FEATURE_LENGTH + 1) return 900;
  return position > START && position < START + MINI_FEATURE_LENGTH ? 130 : 65;
}
function miniVectors(position) {
  const scores = nextScores(miniSequences.guided.slice(0, Math.min(position, TOTAL - 1)), MINI_FEATURE_LENGTH);
  return [scores.conditional, scores.unconditional, scores.conditional.map((v,i) => v - scores.unconditional[i]), guidedScores(scores, 1)];
}
function renderMiniLogits() {
  const current = miniVectors(miniCount);
  const fraction = miniTransition() && miniMotionActive && !reducedMotion.matches ? Math.min(1, miniElapsed / miniDuration() / .8) : 1;
  const previous = fraction < 1 ? miniVectors(miniCount - 1) : current;
  const ease = fraction * fraction * (3 - 2 * fraction);
  miniLogitRows.forEach(({row, bars, label}, r) => {
    const shown = current[r].map((v,i) => previous[r][i] + (v - previous[r][i]) * ease);
    bars.forEach((bar,i) => { bar.style.width = `${shown[i] / 6 * 95}%`; });
    row.setAttribute('aria-label', `${label}: ${shown[0] === shown[1] ? 'equal' : shown[1] > shown[0] ? 'feature higher' : 'background higher'}`);
  });
  $('mini-decision-verdict').textContent = miniCount === TOTAL ? 'Complete · the requested feature is present' : fraction < 1 ? 'Slow motion · resolving the next token' : `Next token → ${current[3][1] > current[3][0] ? 'feature' : 'background'}`;
}
function renderHeroMechanism() {
  const count = miniCount;
  const phase = count < START ? 'before' : count < START + MINI_FEATURE_LENGTH ? 'feature' : 'after';
  const entered = count > START;
  $('opening-mechanism').dataset.phase = phase;
  for (const mode of ['plain', 'guided', 'difference']) {
    const canvas = $('mini-' + mode + '-grid'), ctx = canvas.getContext('2d'), size = canvas.width / COLS;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < TOTAL; i++) {
      const x = i % COLS * size, y = Math.floor(i / COLS) * size;
      ctx.fillStyle = i < count ? miniSequences[mode][i] ? feature : background : '#223644';
      ctx.fillRect(x + 1.5, y + 1.5, size - 3, size - 3);
      if (i >= START && i < START + MINI_FEATURE_LENGTH && i >= count) {
        ctx.strokeStyle = '#dfad8055'; ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      }
      if (i === count - 1) {
        ctx.strokeStyle = '#f4e2c5'; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
      }
    }
    canvas.dataset.count = count;
    canvas.setAttribute('aria-label', `${count} of 144 toy tokens. ${mode === 'plain' ? 'Without CFG: background only.' : entered ? `${mode === 'guided' ? 'CFG' : 'Difference-only'}: the requested feature has entered the sequence.` : `${mode === 'guided' ? 'CFG' : 'Difference-only'}: approaching the first feature decision.`}`);
  }
  $('mini-plain-result').textContent = count === TOTAL ? 'Feature missing' : 'Repeating the background';
  $('mini-guided-result').textContent = count === TOTAL ? 'Requested feature recovered' : entered ? 'Feature introduced' : count === START ? 'Ready to introduce a feature' : 'Approaching the feature';
  $('mini-difference-result').textContent = count === TOTAL ? 'Requested feature recovered' : entered ? 'Feature introduced' : count === START ? 'Ready to introduce a feature' : 'Approaching the feature';
  $('mini-phase-copy').textContent = count === START ? 'Both branches prefer background. CFG amplifies their difference, making the first feature win.' : phase === 'before' ? 'Both branches favor background. Repetition is useful until the feature needs to begin.' : phase === 'feature' ? 'The first feature is now in the prefix. Both branches favor repeating it; a small difference still favors the feature.' : 'Outside the feature block, both branches return to background. The feature is complete.';
  document.querySelectorAll('[data-mini-phase]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.miniPhase === phase)));
  $('mini-generation-play').textContent = miniPlaying ? 'Ⅱ Pause' : miniCount === TOTAL ? '↺ Replay' : '▶ Play';
  $('mini-generation-play').setAttribute('aria-label', `${miniPlaying ? 'Pause' : miniCount === TOTAL ? 'Replay' : 'Play'} miniature generation`);
  $('mini-generation-progress').value = miniCount;
  $('mini-generation-count').textContent = `${miniCount} / 144`;
  renderMiniLogits();
}
function setMiniPlaying(value) {
  miniPlaying = value; miniPrevious = null;
  if (value) miniMotionActive = true;
  cancelAnimationFrame(miniFrame);
  miniFrame = value ? requestAnimationFrame(advanceMini) : null;
}
function advanceMini(time) {
  if (!miniPlaying) return;
  if (miniVisible && !document.hidden) {
    if (miniPrevious !== null) miniElapsed += Math.min(time - miniPrevious, 100);
    miniPrevious = time;
    if (miniElapsed >= miniDuration()) {
      miniElapsed -= miniDuration(); miniCount = Math.min(TOTAL, miniCount + 1);
      if (miniCount === TOTAL) { miniPlaying = false; miniMotionActive = false; }
      renderHeroMechanism();
    } else if (miniTransition()) renderMiniLogits();
  } else miniPrevious = null;
  miniFrame = miniPlaying ? requestAnimationFrame(advanceMini) : null;
}
function jumpMini(position) {
  miniStarted = true; setMiniPlaying(false); miniMotionActive = false; miniElapsed = 0;
  miniCount = Math.max(1, Math.min(TOTAL, position)); renderHeroMechanism();
}
document.querySelectorAll('[data-mini-phase]').forEach(button => button.addEventListener('click', () => {
  jumpMini({ before: 1, feature: START, after: START + MINI_FEATURE_LENGTH }[button.dataset.miniPhase]);
}));
$('mini-generation-play').addEventListener('click', () => {
  miniStarted = true;
  if (miniCount === TOTAL) { miniCount = 1; miniElapsed = 0; }
  setMiniPlaying(!miniPlaying); renderHeroMechanism();
});
$('mini-generation-progress').addEventListener('input', event => jumpMini(+event.target.value));
new IntersectionObserver(([entry]) => {
  miniVisible = entry.isIntersecting;
  if (miniVisible && !miniStarted && !reducedMotion.matches) { miniStarted = true; setMiniPlaying(true); renderHeroMechanism(); }
}, {threshold: .2}).observe($('opening-mechanism'));
reducedMotion.addEventListener('change', event => { if (event.matches) jumpMini(TOTAL); });
renderHeroMechanism();

// Standard-CFG reference maps and the conditional copy used by AttnReuse.
const conditionalWeights = [
  [.18,.22,.08,.12,.16,.10,.09,.05],
  [.12,.15,.10,.18,.12,.15,.11,.07],
  [.09,.13,.14,.11,.19,.12,.13,.09]
];
const unconditionalWeights = [
  [.025,.015,.13,.19,.24,.16,.15,.09],
  [.02,.02,.14,.24,.16,.21,.13,.08],
  [.015,.025,.17,.14,.24,.15,.15,.11]
];
const reusedWeights = conditionalWeights.map(row => { const mass = row.slice(2).reduce((a,b)=>a+b,0); return row.map((v,i)=>i<2?0:v/mass); });
let reuseStage = 0, reuseTimer = null, reuseVisible = false, reuseStarted = false, reuseElapsed = 0, reusePrevious = null, normalizeOverride = null;
const reuseDurations = [3800,3200,6500,4500,3500];
function makeAttentionMap(id, rows, emptyText = false) {
  const root = $(id);
  rows.forEach(row => row.forEach((value,i)=>{
    const cell=document.createElement('i');cell.className=i<2?'attention-text-key':'attention-visual-key';
    cell.style.background=i<2 ? emptyText?'#718595':'#d6a16f' : '#7aafa9';
    cell.style.opacity=.12+Math.min(1,value/.3)*.88;
    if(value===0)cell.style.opacity='.06'; root.append(cell);
  }));
}
makeAttentionMap('conditional-attention-map',conditionalWeights);
makeAttentionMap('unconditional-attention-map',unconditionalWeights,true);
makeAttentionMap('replacement-attention-map',reusedWeights,true);
const workingCells = conditionalWeights[0].map((value,i)=>{
  const cell=document.createElement('i');cell.className=i<2?'working-text':'working-visual';
  $('working-attention-row').append(cell);return cell;
});
for(const [id,row] of [['masked-attention-mass',conditionalWeights[0]],['normalized-attention-mass',reusedWeights[0]]]) {
  row.slice(2).forEach((value,i)=>{const segment=document.createElement('i');segment.style.width=`${value*100}%`;segment.style.background=`hsl(${167+i*5} 22% ${40+i*5}%)`;
  $(id).append(segment);});
}
function setNormalizeVisible(open) {
  $('normalize-popover').hidden=!open;$('normalize-toggle').setAttribute('aria-expanded',String(open));
  $('normalize-toggle').textContent=open?'Hide normalization −':'Why normalize? ＋';
}
function renderReuse() {
  $('reuse-lab').dataset.stage=reuseStage;
  const stageWeights=reuseStage<2?conditionalWeights[0]:reusedWeights[0];
  workingCells.forEach((cell,i)=>{
    const masked=reuseStage>=1&&i<2;cell.style.opacity=masked?.08:1;
    cell.style.setProperty('--weight-height',`${stageWeights[i]/.3*100}%`);
    cell.classList.toggle('masked',masked);
  });
  $('working-copy-label').textContent=['Conditional weights','Text entries removed','Visual weights renormalized','Multiply by conditional values','Ready to replace the attention output'][reuseStage];
  $('reuse-operation').textContent=['Compare the visual patterns','Copy the conditional weights; remove text','Keep the pattern, restore its full weight','Use the conditional value vectors','Replace the unconditional attention output'][reuseStage];
  const replaced=reuseStage===4;
  $('unconditional-title').textContent=replaced?'Reuse this output instead.':'Similar visual attention.';
  $('unconditional-subtitle').textContent=replaced?'Skip standard attention here; the rest of the branch continues.':'Standard CFG reference: its own attention computation.';
  $('unconditional-output-label').textContent=replaced?'Replacement output':'Unconditional output';
  setLatex('unconditional-output-equation',replaced?String.raw`A^{\mathrm{reuse}}V^{\mathrm{cond}}`:String.raw`A^{\mathrm{uncond}}V^{\mathrm{uncond}}`);
  document.querySelector('.reuse-replacement').setAttribute('aria-hidden',String(!replaced));
  document.querySelector('.unconditional-reference').setAttribute('aria-hidden',String(replaced));
  setNormalizeVisible(normalizeOverride ?? (reuseStage>=2));
  setLatex('reuse-equation',[
    String.raw`A^{\mathrm{cond}},\ A^{\mathrm{uncond}}`,
    String.raw`\widetilde A=A^{\mathrm{cond}}\odot M_{\mathrm{vis}}`,
    String.raw`A^{\mathrm{reuse}}_{ij}=\frac{\widetilde A_{ij}}{\sum_k\widetilde A_{ik}}`,
    String.raw`O^{\mathrm{reuse}}=A^{\mathrm{reuse}}V^{\mathrm{cond}}`,
    String.raw`O^{\mathrm{reuse}}\approx O^{\mathrm{uncond}}`
  ][reuseStage]);
  $('reuse-explanation').textContent=[
    'Both branches use the same visual prefix. Their attention to visual tokens is similar, though not identical; these are schematic reference patterns.',
    'Work on a copy of the conditional weights. Mask its text entries; keep the original conditional computation intact.',
    'The remaining weights retain their relative pattern. Renormalization makes them a complete distribution over visual keys again.',
    'Apply the renormalized weights to the cached conditional values. This produces an approximation to the unconditional attention output.',
    'Use that approximation in the unconditional branch at this selected layer. Its standard attention computation is bypassed; later computation continues normally.'
  ][reuseStage];
  document.querySelectorAll('[data-reuse]').forEach(button=>{const active=+button.dataset.reuse===reuseStage;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}
function stopReuse() {
  cancelAnimationFrame(reuseTimer);reuseTimer=null;reusePrevious=null;
  $('reuse-lab').classList.remove('is-playing');
  $('reuse-play').textContent=reuseStage===4?'↺ Replay animation':'▶ Play animation';
}
function tickReuse(time) {
  if(reuseVisible&&!document.hidden) {
    if(reusePrevious!==null)reuseElapsed+=Math.min(100,time-reusePrevious);
    reusePrevious=time;
    if(reuseElapsed>=reuseDurations[reuseStage]) {
      reuseElapsed=0;
      if(reuseStage===4){stopReuse();return;}
      reuseStage++;renderReuse();
    }
  } else reusePrevious=null;
  reuseTimer=requestAnimationFrame(tickReuse);
}
function startReuse() {
  reuseStarted=true;
  if(reuseStage===4){reuseStage=0;reuseElapsed=0;normalizeOverride=null;}
  renderReuse();$('reuse-lab').classList.add('is-playing');$('reuse-play').textContent='Ⅱ Pause';
  reusePrevious=null;reuseTimer=requestAnimationFrame(tickReuse);
}
document.querySelectorAll('[data-reuse]').forEach(button=>button.addEventListener('click',()=>{
  reuseStarted=true;stopReuse();reuseStage=+button.dataset.reuse;reuseElapsed=0;normalizeOverride=null;renderReuse();stopReuse();
}));
$('normalize-toggle').addEventListener('click',()=>{normalizeOverride=$('normalize-popover').hidden;setNormalizeVisible(normalizeOverride);});
$('normalize-close').addEventListener('click',()=>{normalizeOverride=false;setNormalizeVisible(false);$('normalize-toggle').focus();});
$('reuse-play').addEventListener('click',()=>{if(reuseTimer!==null)stopReuse();else startReuse();});
new IntersectionObserver(([entry])=>{reuseVisible=entry.isIntersecting;if(reuseVisible&&!reuseStarted&&!reducedMotion.matches)startReuse();},{threshold:.2}).observe($('reuse-lab'));
renderReuse();

const results = { '0': [['Emu3', 76.7, 74.7], ['Janus-Pro 7B', 83.3, 82.3], ['Lumina-GPT 2.0', 52.3, 52.2]], '1': [['Emu3', 80.6, 80.4], ['Janus-Pro 7B', 84.1, 82.0], ['Lumina-GPT 2.0', 84.3, 83.7]] };
function renderResults() {
  $('results-body').replaceChildren(...results[$('results-temperature').value].map((row) => {
    const tr = document.createElement('tr');row.forEach((value) => {const td = document.createElement('td');td.textContent = typeof value === 'number' ? value.toFixed(1) : value;tr.append(td);});return tr;
  }));
}
$('results-temperature').addEventListener('change', renderResults);renderResults();
const sections = [...document.querySelectorAll('section.chapter')];
const navLinks = [...document.querySelectorAll('.chapter-nav a')];
function updateNav() {
  let current = sections[0].id;
  sections.forEach((section) => {if (section.getBoundingClientRect().top < window.innerHeight * .4) current = section.id;});
  navLinks.forEach((link) => {const active = link.hash === `#${current}`;link.classList.toggle('current', active);if (active) link.setAttribute('aria-current', 'location');else link.removeAttribute('aria-current');});
}
window.addEventListener('scroll', updateNav, {passive: true});updateNav();
reducedMotion.addEventListener('change', (event) => {if (event.matches) {heroPlaying = false;heroPrevious = null;setTheoryPlaying(false);stopReuse();renderHero();renderTheory();}});

// Show one complete appendix comparison at a time; sampling is the default.
document.querySelectorAll('[data-image-temperature]').forEach((button) => {
  button.addEventListener('click', () => {
    const temperature = button.dataset.imageTemperature;
    document.querySelectorAll('[data-image-temperature]').forEach((option) => {
      option.setAttribute('aria-pressed', String(option.dataset.imageTemperature === temperature));
    });
    document.querySelectorAll('[data-example-temperature]').forEach((figure) => {
      figure.hidden = figure.dataset.exampleTemperature !== temperature;
    });
  });
});

// Shared finite animation clock: one autoplay on entry, pause offscreen, explicit replay.
function primerAnimation(id, duration, draw, label = id === 'ar' ? 'sequence-to-image' : 'CFG branches') {
  const root = $(id + '-primer'), play = $(id + '-play');
  const state = { elapsed: reducedMotion.matches ? duration : 0, playing: false, visible: false, started: false, frame: null, previous: null };
  function render() {
    draw(state.elapsed / duration);
    play.textContent = state.playing ? 'Ⅱ Pause' : state.elapsed >= duration ? '↺ Replay' : '▶ Play';
    play.setAttribute('aria-label', `${state.playing ? 'Pause' : state.elapsed >= duration ? 'Replay' : 'Play'} ${label} animation`);
  }
  function tick(now) {
    if (state.visible && !document.hidden && state.previous !== null) state.elapsed = Math.min(duration, state.elapsed + Math.min(now - state.previous, 100));
    state.previous = state.visible && !document.hidden ? now : null;
    if (state.elapsed === duration) state.playing = false;
    render(); state.frame = state.playing ? requestAnimationFrame(tick) : null;
  }
  function pause() { state.playing = false; state.previous = null; cancelAnimationFrame(state.frame); state.frame = null; }
  function seek(progress) { pause(); state.started = true; state.elapsed = Math.max(0, Math.min(1, progress)) * duration; render(); }
  play.addEventListener('click', () => {
    state.started = true;
    if (state.playing) pause();
    else { if (state.elapsed >= duration) state.elapsed = 0; state.playing = true; state.previous = null; state.frame = requestAnimationFrame(tick); }
    render();
  });
  $(id + '-reset').addEventListener('click', () => seek(0));
  new IntersectionObserver(([entry]) => {
    state.visible = entry.isIntersecting;
    if (state.visible && !state.started && !reducedMotion.matches) { state.started = true; state.playing = true; state.frame = requestAnimationFrame(tick); render(); }
  }, { threshold: .2 }).observe(root);
  reducedMotion.addEventListener('change', (event) => { if (event.matches) seek(1); });
  render(); return {state, seek, render};
}
const svgNS = 'http://www.w3.org/2000/svg';
function svgNode(name, attributes) {
  const el = document.createElementNS(svgNS, name);
  Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value)); return el;
}
const arColors = ['#8ca9a4', '#bad0ba', '#d9b77e', '#df9456', '#e8b26d', '#688b86'];
const arCodes = [0,0,1,0,1,0,0,2,3,4,2,0,0,3,4,3,4,0,5,5,2,2,5,5];
const arCells = arCodes.map((code, i) => {
  $('ar-grid-slots').append(svgNode('rect', {x:96+i%6*34,y:172+Math.floor(i/6)*34,width:29,height:29,rx:4,class:'ar-slot'}));
  const group = svgNode('g', {}), cell = svgNode('rect', {width:26,height:26,rx:4,fill:arColors[code]});
  const label = svgNode('text', {x:13,y:17,class:'ar-token-number'});label.textContent = i+1;
  group.append(cell,label);$('ar-token-cells').append(group);return group;
});
const arTrail = arCodes.map(code => {const cell=svgNode('rect',{rx:3,fill:arColors[code]});$('ar-sequence-trail').append(cell);return cell;});
const arAnimation = primerAnimation('ar', 9000, (progress) => {
  const mobile=window.innerWidth<=560;
  const sx=mobile?12:20, sy=mobile?58:46, spacing=mobile?15.6:32;
  const gx=mobile?20:96, gy=mobile?190:172, gridSpacing=mobile?28:34;
  $('ar-diagram').setAttribute('viewBox',mobile?'0 0 400 460':'0 0 800 350');
  function attrs(id, values){Object.entries(values).forEach(([key,value])=>$(id).setAttribute(key,value));}
  attrs('ar-sequence-label',{x:sx,y:28});
  attrs('ar-sequence-guide',{d:mobile?'M12 90H388':'M20 87H780'});
  $('ar-sequence-note').style.display=mobile?'none':'';
  attrs('ar-grid-label',{x:gx,y:mobile?165:150});
  attrs('ar-decoder-box',{x:mobile?220:390,y:mobile?210:214,width:mobile?156:120});
  attrs('ar-decoder-label',{x:mobile?298:450,y:mobile?243:247});
  attrs('ar-decode-path',{d:mobile?'M190 238H220M298 266V300':'M310 242H390M510 242H565'});
  attrs('ar-decode-arrows',{d:mobile?'M212 233L220 238L212 243M293 292L298 300L303 292':'M382 237L390 242L382 247M557 237L565 242L557 247'});
  [...$('ar-grid-slots').children].forEach((cell,i)=>{cell.setAttribute('x',gx+i%6*gridSpacing);cell.setAttribute('y',gy+Math.floor(i/6)*gridSpacing);cell.setAttribute('width',mobile?25:29);cell.setAttribute('height',mobile?25:29);});
  const count = Math.min(24, Math.floor(progress / .45 * 24));
  arCells.forEach((cell, i) => {
    const local = Math.max(0, Math.min(1, (progress - .46 - Math.floor(i / 6) * .09) / .075));
    const ease = local * local * (3 - 2 * local);
    const x = sx+i*spacing + (gx+i%6*gridSpacing - (sx+i*spacing))*ease;
    const y = sy+(gy+Math.floor(i/6)*gridSpacing-sy)*ease;
    const size=mobile?12+12*ease:26;
    cell.firstChild.setAttribute('width',size);cell.firstChild.setAttribute('height',size);
    cell.lastChild.setAttribute('x',size/2);cell.lastChild.setAttribute('y',size*.66);cell.lastChild.style.fontSize=(mobile?6+4*ease:10)+'px';
    const trail=arTrail[i];trail.setAttribute('x',sx+i*spacing);trail.setAttribute('y',sy);trail.setAttribute('width',mobile?12:26);trail.setAttribute('height',mobile?12:26);trail.style.opacity=progress>.46 && i<count ? .3:0;
    cell.setAttribute('transform', `translate(${x},${y})`);cell.style.opacity = i < count ? 1 : 0;
  });
  $('ar-decoded').classList.toggle('ready', progress >= .88);
  $('ar-progress').value = Math.floor(progress * 1000);
  $('ar-count').textContent = `${count} / 24 tokens`;
  $('ar-status').textContent = progress < .45 ? 'Predict visual tokens' : progress < .88 ? 'Arrange the sequence in rows' : 'Decode the spatial grid';
  $('ar-explanation').textContent = progress < .45 ? 'Start with the prompt. Predict one visual token, append it, and use the longer prefix to predict the next.' : progress < .88 ? 'Move the same tokens into rows, from left to right. Their numbers stay unchanged: only the layout changes, from a sequence to a grid.' : 'The image decoder maps the grid of learned codes to pixels. Arranging tokens is not itself decoding: the decoder produces the final image.';
});
$('ar-progress').addEventListener('input', event => arAnimation.seek(+event.target.value / 1000));
window.addEventListener('resize', () => arAnimation.render());

const cfgColors = ['#8d9896', '#df9a60', '#7ea6a1'];
const cfgCodeNames = ['gray', 'orange', 'teal'];
const cfgChosenCodes = [1,2,1,0,2,1];
const cfgBars = ['cond','uncond','guided'].map(name => {
  const container = $('cfg-' + name + '-bars');
  return cfgColors.map(color => { const bar = document.createElement('i'); bar.style.background = color;container.append(bar);return bar; });
});
let lastCfgStage = -1;
const cfgAnimation = primerAnimation('cfg', 18000, progress => {
  const stage = Math.min(29, Math.floor(progress * 30 + 1e-8));
  if (stage === lastCfgStage) return;
  lastCfgStage = stage;
  const turn = Math.floor(stage/5), phase = stage%5, selected = cfgChosenCodes[turn];
  const uncond = [3,.25,.25], cond = [3,.45,.45];
  if (selected !== 0) cond[selected] = 2.2;
  const guided = cond.map((value,i)=>value+(value-uncond[i]));
  const completed = turn + (phase === 4 ? 1 : 0);
  $('cfg-primer').dataset.phase = phase;
  $('cfg-primer').dataset.turn = turn;
  const prefix = [0,...cfgChosenCodes.slice(0,completed)];
  $('cfg-prefix').replaceChildren(...prefix.map((code,i)=>{
    const token=document.createElement('i');token.style.background=cfgColors[code];token.title=`Token ${i+1}: ${cfgCodeNames[code]} code`;
    if (i===prefix.length-1 && phase===4) token.className='new-token'; return token;
  }));
  $('cfg-prefix').setAttribute('aria-label', `Shared prefix: ${prefix.map(code=>cfgCodeNames[code]).join(', ')} codes. Both branches receive this same sequence.`);
  [cond,uncond,guided].forEach((values,row)=>cfgBars[row].forEach((bar,i)=>{bar.style.width=(phase >= (row===2 ? 2:1) ? values[i]/5*100 : 0)+'%';}));
  $('cfg-next-token').style.background=phase>=3 ? cfgColors[selected] : '#e1e6db';
  $('cfg-next-token').textContent=phase>=3 ? '' : '?';
  $('cfg-next-token').setAttribute('aria-label',phase>=3 ? `Selected next token: ${cfgCodeNames[selected]} code`:'Next token not yet selected');
  const actions=['same prefix','compute both branches','combine with CFG','select one token','append and repeat'];
  $('cfg-status').textContent=`Step ${turn+1} · ${actions[phase]}`;
  $('cfg-count').textContent=`${completed} / 6 new tokens`;
  $('cfg-explanation').textContent=[
    'Both branches receive exactly the same visual tokens. Only the text condition differs.',
    'Compute conditional and unconditional logits for this next position. Each colored bar refers to the same candidate code in both branches.',
    'At this step, add the conditional–unconditional difference to the conditional logits. The result is one guided prediction.',
    'Choose one token from the guided logits. This demonstration uses the highest logit; it does not select a separate token for each branch.',
    completed===6 ? 'Six new tokens have been appended. Every one required fresh conditional and unconditional predictions on the growing shared prefix.' : 'Append the selected token once. Both branches now use this longer prefix to compute the following token.'
  ][phase];
});
$('cfg-step').addEventListener('click',()=>cfgAnimation.seek(Math.min(1,(Math.floor(cfgAnimation.state.elapsed/18000*30+1e-8)+1)/30)));

// A sourced quotation becomes an explicitly labeled research analogy.
let quoteStage = '';
const quoteAnimation = primerAnimation('quote', 6000, progress => {
  $('quote-progress-fill').style.width = `${progress * 100}%`;
  const stage = progress < .4 ? 'original' : progress < .7 ? 'terms' : 'final';
  if (stage === quoteStage) return;
  quoteStage = stage;
  $('quote-primer').dataset.quoteStage = stage;
  refreshQuoteWidths();
  $('quote-status').textContent = stage === 'original' ? 'APOLLO 11 / ORIGINAL TRANSMISSION' : 'FROM THE MOON / TO IMAGE GENERATION';
  $('quote-credit').textContent = stage === 'original' ? 'Neil Armstrong · Apollo 11 · 1969' : 'A research analogy inspired by Armstrong’s words';
  $('quote-readable').textContent = stage === 'original' ? 'That’s one small step for (a) man; one giant leap for mankind.' : stage === 'terms' ? 'That’s one small step in prediction. One giant leap in the image.' : 'A small difference in prediction. A remarkable difference in the image.';
}, 'quotation transformation');

function refreshQuoteWidths() {
  const stage = $('quote-primer').dataset.quoteStage;
  document.querySelectorAll('.quote-swap').forEach(swap => {
    const destination = stage === 'final' || (stage === 'terms' && swap.classList.contains('quote-target'));
    const text = swap.querySelector(destination ? '.swap-destination' : '.swap-source');
    swap.style.width = `${Math.ceil(text.getBoundingClientRect().width)}px`;
  });
}
window.addEventListener('resize', refreshQuoteWidths);
document.fonts.ready.then(refreshQuoteWidths);
