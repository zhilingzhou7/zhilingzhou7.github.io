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

// The opening uses paper outputs, revealed in raster order; it is not a model trace.
let heroCount = reducedMotion.matches ? 256 : 0;
let heroPlaying = !reducedMotion.matches;
let heroVisible = true;
const heroMasks = [...document.querySelectorAll('.reveal-mask')].map((mask) => {
  const cells = Array.from({ length: 256 }, () => document.createElement('i'));
  mask.append(...cells);
  return cells;
});
// Colored codes are schematic, not extracted VQ tokens or sampled image pixels.
const heroCodeColors = ['#7e9c9c','#9db4ad','#ddb580','#db9457','#edb46c','#547579'];
function heroCode(index) {
  const x=index%16, y=Math.floor(index/16);
  if (y>10) return x>3 && x<13 && y<14 ? 5 : 2;
  if (y>4 && y<11 && ((x-8)**2/36+(y-8)**2/12)<1) return (x+y)%3===0 ? 4 : 3;
  return (Math.floor(x/4)+Math.floor(y/3))%2;
}
function drawHeroTokens(mode) {
  const canvas=$('hero-'+mode+'-tokens'), ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const cellStep = 21;
  const gridSize = 16 * cellStep;
  const gridLeft = (canvas.width - gridSize) / 2;
  const gridTop = 43 + (336 - gridSize) / 2;
  for(let i=0;i<256;i++) {
    const color=i<heroCount ? mode==='plain' ? '#929b9c' : heroCodeColors[heroCode(i)] : '#263c44';
    ctx.fillStyle=color;ctx.fillRect(i*2,4,1.5,12);
    const x=gridLeft+i%16*cellStep,y=gridTop+Math.floor(i/16)*cellStep;
    ctx.fillRect(x,y,cellStep-2,cellStep-2);
    if(i===heroCount-1){ctx.strokeStyle='#fff2ce';ctx.lineWidth=2;ctx.strokeRect(x-1,y-1,cellStep,cellStep);}
  }
  canvas.dataset.count=heroCount;
  canvas.setAttribute('aria-label',`${heroCount} schematic tokens. ${mode==='plain' ? 'Repeated gray code without guidance.' : 'Varied colored codes with guidance.'} Same progress as the image above.`);
}
function renderHero() {
  heroMasks.forEach((cells) => cells.forEach((cell, i) => {
    cell.className = i < heroCount ? 'shown' : i === heroCount ? 'head' : '';
  }));
  drawHeroTokens('plain'); drawHeroTokens('guided');
  $('hero-progress').value = heroCount;
  $('hero-count').textContent = `${heroCount} / 256`;
  $('hero-play').textContent = heroPlaying ? 'Ⅱ' : heroCount === 256 ? '↺' : '▶';
  $('hero-play').setAttribute('aria-label', heroPlaying ? 'Pause opening animation' : heroCount === 256 ? 'Replay opening animation' : 'Play opening animation');
  $('hero-status').textContent = heroCount === 256 ? 'Complete' : heroPlaying ? 'Generating' : 'Paused';
}
$('hero-play').addEventListener('click', () => {
  if (heroCount === 256) { heroCount = 0; heroPlaying = true; }
  else heroPlaying = !heroPlaying;
  renderHero();
});
$('hero-progress').addEventListener('input', (event) => {
  heroPlaying = false; heroCount = +event.target.value; renderHero();
});
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }).observe($('hero-lab'));
setInterval(() => {
  if (!heroPlaying || !heroVisible || document.hidden) return;
  heroCount = Math.min(256, heroCount + 2);
  if (heroCount === 256) heroPlaying = false;
  renderHero();
}, 65);
renderHero();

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
function targetSequence() {
  return Array.from({ length: TOTAL }, (_, i) => i >= START && i < START + featureLength ? 1 : 0);
}
function nextScores(prefix) {
  const position = prefix.length;
  if (position === START) return { conditional: [3, 2], unconditional: [3, 0] };
  if (position > START && position < START + featureLength) {
    const hasFeature = prefix.slice(START).includes(1);
    return hasFeature ? { conditional: [1, 4], unconditional: [1, 4] } : { conditional: [4, 0.4], unconditional: [4, 0.4] };
  }
  return { conditional: [4, 0.4], unconditional: [4, 0.4] };
}
function guidedScores(scores, lambda) {
  return scores.conditional.map((score, i) => score + lambda * (score - scores.unconditional[i]));
}
function generate(lambda) {
  const sequence = [0];
  while (sequence.length < TOTAL) {
    const values = guidedScores(nextScores(sequence), lambda);
    // A tie deterministically selects background. The threshold is demo-specific.
    sequence.push(values[1] > values[0] ? 1 : 0);
  }
  return sequence;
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
const logitRows = ['Conditional logits', 'Unconditional logits', 'Logit difference', 'Guided logits'].map((name) => {
  const row = document.createElement('div'); row.className = 'score-group';
  const label = document.createElement('span'); label.textContent = name;
  const stack = document.createElement('div'); stack.className = 'bar-stack';
  const bars = [0, 1].map((isFeature) => {
    const line = document.createElement('div'); line.className = 'bar-line';
    const fill = document.createElement('span'); fill.className = 'bar-fill' + (isFeature ? ' feature' : '');
    line.append(fill); stack.append(line); return fill;
  });
  row.append(label, stack); $('score-bars').append(row); return { row, bars };
});
function renderLogits(sequence) {
  const prefix = sequence.slice(0, Math.min(step, TOTAL - 1));
  const logits = nextScores(prefix);
  const difference = logits.conditional.map((n, i) => n - logits.unconditional[i]);
  const guided = guidedScores(logits, guidance);
  [logits.conditional, logits.unconditional, difference, guided].forEach((values, rowIndex) => {
    logitRows[rowIndex].bars.forEach((bar, i) => { bar.style.width = `${values[i] / 6 * 95}%`; });
    const ranking = values[0] === values[1] ? 'equal' : values[1] > values[0] ? 'feature higher' : 'background higher';
    logitRows[rowIndex].row.setAttribute('aria-label', `${logitRows[rowIndex].row.firstChild.textContent}: ${ranking}`);
  });
  $('score-title').textContent = step === TOTAL ? 'Final-token logits' : 'Next-token logits';
  $('decision-verdict').textContent = step === TOTAL ? 'Sequence complete · replay or inspect a boundary' : `Next token → ${guided[1] > guided[0] ? 'feature' : 'background'}${guided[1] === guided[0] ? ' (tie: background wins in this demo)' : ''}`;
}
function renderTheory() {
  const target = targetSequence(), plain = generate(0), guided = generate(guidance);
  document.documentElement.style.setProperty('--background', background);
  document.documentElement.style.setProperty('--feature', feature);
  drawGrid('target-grid', target, step, true);drawGrid('plain-grid', plain, step);drawGrid('guided-grid', guided, step);drawSequence(guided);
  $('target-grid').setAttribute('aria-label', `Target: a warm sand feature at positions 51 through ${START + featureLength}, on a muted teal background.`);
  const match = guided.every((token, i) => token === target[i]);
  $('guided-grid').setAttribute('aria-label', `${step} of 144 tokens generated at guidance ${guidance.toFixed(1)}. ${step > START ? guided[START] ? 'Feature introduced.' : 'Feature boundary missed.' : 'Background prefix.'}`);
  $('plain-grid').setAttribute('aria-label', `${step} of 144 conditional-only tokens, all background.`);
  $('theory-progress').value = step;$('theory-count').textContent = `${step} / 144`;$('sequence-label').textContent = `${step} / 144 tokens`;
  setLatex('guided-lambda', String.raw`\lambda=${guidance.toFixed(1)}`);
  setLatex('guidance-value', String.raw`\lambda=${guidance.toFixed(1)}`);
  $('target-range').textContent = `positions 51–${START + featureLength}`;$('length-value').textContent = featureLength;
  $('theory-play').textContent = playing ? 'Ⅱ Pause' : step === TOTAL ? '↺ Replay' : '▶ Play';
  $('theory-step').disabled = step === TOTAL;
  $('plain-result').textContent = step === TOTAL ? 'Incorrect · the feature is missing' : 'Repeating the background';
  $('guided-result').textContent = step === TOTAL ? match ? 'Correct · exact target recovered' : 'Incorrect · the feature is missing' : step <= START ? 'Waiting for the feature boundary' : guided[START] ? 'Feature introduced · continuing' : 'Missed the feature · repeating';
  const info = phaseInfo(guided);$('phase-label').textContent = info[0];$('phase-title').textContent = info[1];$('phase-copy').textContent = info[2];
  const phase = step < START ? 0 : step === START ? 1 : step < START + featureLength ? 2 : 3;
  document.querySelectorAll('[data-step]').forEach((button, i) => { button.classList.toggle('active', i === phase);button.setAttribute('aria-pressed', String(i === phase)); });
  const landingState = step <= START ? 'approach' : guided[START] ? 'landed' : 'missed';
  if ($('lunar-landing').dataset.state !== landingState) $('lunar-landing').dataset.state = landingState;
  $('landing-status').textContent = landingState === 'landed' ? 'First feature planted' : landingState === 'missed' ? 'Still repeating the background' : step === START ? 'One token before touchdown' : 'Approaching the transition';
  $('landing-copy').textContent = landingState === 'landed' ? 'The feature is now in the prefix. Repetition can carry it forward.' : landingState === 'missed' ? 'No feature entered the prefix, so no flag is planted. Try more guidance.' : 'The flag marks the first feature token entering the prefix.';
  renderLogits(guided);
}
function setTheoryPlaying(value) {
  playing = value; previousFrameTime = null; frameElapsed = 0;
  if (theoryFrame !== null) cancelAnimationFrame(theoryFrame);
  theoryFrame = playing ? requestAnimationFrame(advanceTheory) : null;
}
function jumpTo(position) { setTheoryPlaying(false); step = position; renderTheory(); }
$('theory-play').addEventListener('click', () => {
  if (step === TOTAL) step = 1;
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
  if (!theoryVisible || document.hidden) { previousFrameTime = null; frameElapsed = 0; }
  else {
    if (previousFrameTime !== null) frameElapsed += Math.min(timestamp - previousFrameTime, 180);
    previousFrameTime = timestamp;
    if (frameElapsed >= 90) {
      const advance = Math.floor(frameElapsed / 90); frameElapsed %= 90;
      step = Math.min(TOTAL, step + advance);
      if (step === TOTAL) playing = false;
      renderTheory();
    }
  }
  theoryFrame = playing ? requestAnimationFrame(advanceTheory) : null;
}
renderTheory();

const weights = [0.18, 0.22, 0.08, 0.12, 0.16, 0.10, 0.09, 0.05];
const visualMass = weights.slice(2).reduce((a, b) => a + b, 0);
let reuseStage = 0, reuseTimer = null, reuseVisible = false, reuseStarted = false;
const attentionCells = weights.map((_, i) => {
  const cell = document.createElement('div');cell.className = 'attention-cell' + (i < 2 ? ' text-cell' : '');
  const value = document.createElement('b'), box = document.createElement('div'), fill = document.createElement('div'), label = document.createElement('small');
  box.className = 'weight-box';fill.className = 'weight-fill';box.append(fill);label.textContent = i < 2 ? `text ${i + 1}` : `visual ${i - 1}`;
  cell.append(value, box, label);$('attention-row').append(cell);return {value, fill};
});
function renderReuse() {
  const values = weights.map((n, i) => reuseStage === 0 ? n : i < 2 ? 0 : reuseStage === 1 ? n : n / visualMass);
  attentionCells.forEach((cell, i) => {cell.value.textContent = values[i].toFixed(2);cell.fill.style.height = `${values[i] / .3 * 100}%`;});
  setLatex('reuse-sum', String.raw`\text{Row sum}=${values.reduce((a, b) => a + b, 0).toFixed(2)}`);
  setLatex('reuse-equation', [
    String.raw`A^{\mathrm{cond}}`,
    String.raw`\widetilde A=A^{\mathrm{cond}}\odot M_{\mathrm{vis}}`,
    String.raw`A^{\mathrm{reuse}}_{ij}=\frac{\widetilde A_{ij}}{\sum_k\widetilde A_{ik}}`,
    String.raw`O^{\mathrm{reuse}}=A^{\mathrm{reuse}}V^{\mathrm{cond}}`,
    String.raw`O^{\mathrm{reuse}}\approx O^{\mathrm{uncond}}`
  ][reuseStage]);
  const reuseCopy = [
    String.raw`Compute the conditional attention weights \(A^{\mathrm{cond}}\) and value vectors \(V^{\mathrm{cond}}\). Cache both for reuse. Orange entries attend to text; green entries attend to visual tokens.`,
    'Mask out the text-token keys: their weights become zero. The visual weights remain unchanged, but now sum to only 0.60.',
    String.raw`Normalize over visual keys only. Dividing every remaining weight by 0.60 restores a row sum of 1. This gives the reused attention weights \(A^{\mathrm{reuse}}\).`,
    String.raw`Multiply the reused weights by the conditional value vectors \(V^{\mathrm{cond}}\). This weighted sum produces the reusable attention output, without computing a fresh unconditional attention row.`,
    'Pass that output into the unconditional branch at this selected layer. It replaces the standard unconditional attention computation here; the rest of the branch continues to produce approximate unconditional logits for CFG.'
  ][reuseStage];
  $('reuse-explanation').textContent = reuseCopy;
  renderLatexIn($('reuse-explanation'));
  $('reuse-lab').dataset.stage = reuseStage;
  $('flow-weight-label').textContent = ['Conditional weights', 'Text weights → zero', 'Reused weights', 'Reused weights', 'Reused weights'][reuseStage];
  $('flow-skip-label').textContent = reuseStage === 4 ? 'bypassed in this layer' : 'standard CFG computation';
  document.querySelectorAll('[data-reuse]').forEach((b) => {b.classList.toggle('active', +b.dataset.reuse === reuseStage);b.setAttribute('aria-pressed', String(+b.dataset.reuse === reuseStage));});
}
function stopReuse() {
  clearInterval(reuseTimer); reuseTimer = null;
  $('reuse-lab').classList.remove('is-playing');
  $('reuse-play').textContent = reuseStage === 4 ? '↺ Replay animation' : '▶ Play animation';
}
function startReuse() {
  reuseStarted = true;
  if (reuseStage === 4) reuseStage = 0;
  renderReuse(); $('reuse-lab').classList.add('is-playing');
  $('reuse-play').textContent = 'Ⅱ Pause';
  reuseTimer = setInterval(() => {
    if (!reuseVisible || document.hidden) return;
    if (reuseStage === 4) { stopReuse(); return; }
    reuseStage++; renderReuse();
  }, 2200);
}
document.querySelectorAll('[data-reuse]').forEach((b) => b.addEventListener('click', () => {
  reuseStarted = true; stopReuse(); reuseStage = +b.dataset.reuse; renderReuse(); stopReuse();
}));
$('reuse-play').addEventListener('click', () => { if (reuseTimer) stopReuse(); else startReuse(); });
new IntersectionObserver(([entry]) => {
  reuseVisible = entry.isIntersecting;
  if (reuseVisible && !reuseStarted && !reducedMotion.matches) startReuse();
}, {threshold: 0.3}).observe($('reuse-lab'));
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
reducedMotion.addEventListener('change', (event) => {if (event.matches) {heroPlaying = false;heroCount = 256;setTheoryPlaying(false);stopReuse();renderHero();renderTheory();}});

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
const quoteAnimation = primerAnimation('quote', 7000, progress => {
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
