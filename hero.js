const hero = document.querySelector('.hero-reveal');
const stage = hero.querySelector('.hero-stage');
const copy = hero.querySelector('.hero-copy');
const start = hero.querySelector('.hero-start');
const inspect = hero.querySelector('.hero-inspect');
const pagination = hero.querySelector('.scene-pagination');
const count = hero.querySelector('.scene-count');
const previous = hero.querySelector('.scene-prev');
const next = hero.querySelector('.scene-next');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const pointerMotion = window.matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
const transitionTime = 700;
const gestureGap = 220;

const introLook = { background: '#140400', light: '#59362b', position: '73%' };
const looks = [
  { background: '#240e09', light: '#764331', position: '72%', x: 22, z: -11, lid: 105 },
  { background: '#30211d', light: '#746053', position: '77%', x: 17, z: -5, lid: 112 },
  { background: '#442a1d', light: '#916448', position: '69%', x: 13, z: 2, lid: 101 },
  { background: '#291215', light: '#754b43', position: '74%', x: 20, z: 7, lid: 115 },
];
const panels = [copy.querySelector('.intro-panel')];
document.querySelectorAll('#chocolate article').forEach((card) => {
  const panel = document.createElement('div');
  panel.className = 'hero-panel';
  panel.inert = true;
  const title = document.createElement('h2');
  title.textContent = card.querySelector('h3').textContent;
  const description = document.createElement('p');
  description.textContent = card.querySelector('p').textContent;
  panel.append(title, description);
  panels.push(panel);
  copy.append(panel);
});

let scene = 0;
let currentLook = introLook;
let transitionUntil = 0;
let pointer = null;
let inspecting = false;
let wheelTime = -Infinity;
let wheelHandled = false;
let wheelClaimed = false;
let wheelDistance = 0;
let touch = null;
const lastScene = panels.length - 1;

function setLook(look) {
  for (const [prefix, palette] of [['base', currentLook], ['scene', look]]) {
    stage.style.setProperty(`--${prefix}-background`, palette.background);
    stage.style.setProperty(`--${prefix}-light`, palette.light);
    stage.style.setProperty(`--${prefix}-position`, palette.position);
  }

  stage.classList.add('is-crossfading');
  stage.style.setProperty('--scene-opacity', 0);
  // Flush the base color before starting the new overlay fade.
  void stage.offsetWidth;
  stage.classList.remove('is-crossfading');
  stage.style.setProperty('--scene-opacity', 1);
  stage.style.setProperty('--package-x', `${look.x}deg`);
  stage.style.setProperty('--package-z', `${look.z}deg`);
  stage.style.setProperty('--lid-angle', `${look.lid}deg`);
  stage.style.setProperty('--package-y', '9%');
  currentLook = look;
}

function setInspect(value) {
  inspecting = value;
  hero.classList.toggle('is-inspecting', value);
  inspect.setAttribute('aria-pressed', String(value));
}

function releasePointer(event) {
  if (pointer === null || (event && event.pointerId !== pointer)) return;
  pointer = null;
  setInspect(false);
}

function clearInspect() {
  releasePointer();
  setInspect(false);
}

function showScene(index, focusTarget) {
  if (index < 1 || index > lastScene || performance.now() < transitionUntil) return;
  const moveFocus = document.activeElement === start ||
    (document.activeElement === previous && index === 1) ||
    (document.activeElement === next && index === lastScene);
  transitionUntil = performance.now() + (reducedMotion.matches ? 0 : transitionTime);
  clearInspect();
  panels[scene].classList.remove('is-current');
  panels[scene].inert = true;
  scene = index;
  hero.dataset.scene = String(scene);
  hero.classList.add('is-active');
  pagination.hidden = false;
  inspect.hidden = false;
  panels[scene].inert = false;
  panels[scene].classList.add('is-current');
  count.textContent = `${String(scene).padStart(2, '0')} / ${String(lastScene).padStart(2, '0')}`;
  previous.disabled = scene === 1;
  next.disabled = scene === lastScene;
  setLook(looks[scene - 1]);

  if (moveFocus || focusTarget) {
    (focusTarget || (next.disabled ? previous : next)).focus({ preventScroll: true });
  }
}

async function revealPattern() {
  const pattern = stage.querySelector('.hero-pattern img');
  const logo = stage.querySelector('.hero-logo');
  const openingControls = [logo, copy, hero.querySelector('.hero-controls')];
  // Keep keyboard focus out of controls while the pattern is covering the stage.
  openingControls.forEach((element) => { element.inert = true; });
  hero.classList.add('is-pattern-loading');

  let timeout;
  try {
    const ready = Promise.race([
      pattern.decode(),
      new Promise((resolve) => { timeout = window.setTimeout(resolve, 6000); }),
    ]).catch(() => {
      // The stage background can still open if the pattern image is unavailable.
    });
    await Promise.all([
      ready,
      reducedMotion.matches ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, 3100)),
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    ]);
  } finally {
    window.clearTimeout(timeout);
  }

  hero.classList.remove('is-pattern-loading');
  if (!reducedMotion.matches) {
    hero.classList.add('is-pattern-revealing');
    const animation = pattern.getAnimations().find(({ animationName }) => animationName === 'hero-pattern-settle');
    await animation?.finished.catch(() => {});
  }

  hero.classList.remove('is-pattern-revealing');
  if (!reducedMotion.matches) {
    hero.classList.add('is-content-revealing');
    const animation = logo.getAnimations().find(({ animationName }) => animationName === 'hero-copy-reveal');
    await animation?.finished.catch(() => {});
    hero.classList.remove('is-content-revealing');
  }

  openingControls.forEach((element) => { element.inert = false; });
  start.hidden = false;
}

revealPattern();

function centerPattern() {
  stage.style.removeProperty('--pattern-x');
  stage.style.removeProperty('--pattern-y');
}

stage.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || !pointerMotion.matches ||
      hero.classList.contains('is-pattern-loading') ||
      hero.classList.contains('is-pattern-revealing') ||
      hero.classList.contains('is-active') ||
      hero.classList.contains('is-pulling-back')) return;

  const bounds = stage.getBoundingClientRect();
  const offset = (position, size) => (Math.min(1, Math.max(0, position / size)) * 2 - 1) * 30;
  stage.style.setProperty('--pattern-x', `${offset(event.clientX - bounds.left, bounds.width)}px`);
  stage.style.setProperty('--pattern-y', `${offset(event.clientY - bounds.top, bounds.height)}px`);
});
stage.addEventListener('pointerleave', centerPattern);
pointerMotion.addEventListener('change', centerPattern);

start.addEventListener('click', () => {
  hero.scrollIntoView({ block: 'start', behavior: 'instant' });
  showScene(1, next);
});
previous.addEventListener('click', () => showScene(scene - 1));
next.addEventListener('click', () => showScene(scene + 1));

function heroAtViewport() {
  const bounds = hero.getBoundingClientRect();
  return bounds.top >= -2 && bounds.top <= 2 && bounds.bottom >= window.innerHeight - 2;
}

window.addEventListener('wheel', (event) => {
  if (!scene || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  const now = performance.now();
  if (now - wheelTime > gestureGap) {
    wheelHandled = false;
    wheelClaimed = false;
    wheelDistance = 0;
  }
  wheelTime = now;
  if (wheelHandled) {
    if (wheelClaimed && event.cancelable) event.preventDefault();
    return;
  }
  if (!heroAtViewport()) return;
  const direction = Math.sign(event.deltaY);
  const target = scene + direction;
  if (target < 1 || target > lastScene) {
    wheelHandled = true;
    return;
  }
  if (!event.cancelable) return;
  event.preventDefault();
  wheelClaimed = true;
  const deltaScale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  wheelDistance += event.deltaY * deltaScale;
  if (Math.abs(wheelDistance) < 24) return;
  wheelHandled = true;
  showScene(target);
}, { passive: false });

hero.addEventListener('touchstart', (event) => {
  touch = scene && event.touches.length === 1 && !event.target.closest('button, a')
    ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
    : null;
}, { passive: true });
hero.addEventListener('touchend', (event) => {
  if (!touch) return;
  const point = event.changedTouches[0];
  const dx = point.clientX - touch.x;
  const dy = point.clientY - touch.y;
  touch = null;
  if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    showScene(scene + (dx < 0 ? 1 : -1));
  }
}, { passive: true });
hero.addEventListener('touchcancel', () => { touch = null; });

inspect.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  pointer = event.pointerId;
  inspect.setPointerCapture(pointer);
  setInspect(true);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  inspect.addEventListener(event, releasePointer);
}
inspect.addEventListener('click', (event) => {
  if (event.detail === 0) setInspect(!inspecting);
});
inspect.addEventListener('blur', clearInspect);
window.addEventListener('blur', clearInspect);
hero.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') clearInspect();
  if (!scene || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showScene(scene + (event.key === 'ArrowRight' ? 1 : -1));
  }
});

function enableHeroPullback() {
  const views = [...stage.querySelectorAll('.hero-package')];
  if (!views.length) return;
  let activePackage = 0;
  let view = views[0];
  const renderers = [];
  const details = stage.querySelector('.hero-product-details');
  const title = details.querySelector('h2');
  const [description, notes] = details.querySelectorAll('p');
  const purchase = details.querySelector('.hero-product-purchase');
  const productCopy = [
    [title.innerHTML, description.textContent, notes.textContent],
    ['<span lang="en">Allulose</span> 알룰로스',
      '설탕 대신 알룰로스를 사용한 저당 초콜릿입니다. 알룰로스의 부드러운 단맛이 초콜릿이 녹는 동안 입안에 은은하게 퍼지며, 카카오의 깊은 풍미와 자연스럽게 어우러집니다. 단맛이 잦아든 뒤에는 카카오의 향이 가볍게 남아 깔끔한 마무리를 느낄 수 있습니다.',
      'Soft · Clean · Mild'],
    ['<span lang="en">Erythritol</span> 에리스리톨',
      '설탕 대신 에리스리톨을 사용한 저당 초콜릿입니다. 첫입에는 카카오의 풍미와 가벼운 단맛이 느껴지고, 초콜릿이 녹으면서 에리스리톨 특유의 시원한 감각이 입안에 번집니다. 단맛과 함께 스치는 청량감이 산뜻한 인상을 남깁니다.',
      'Cool · Clear · Fresh'],
    ['<span lang="en">Monk Fruit</span> 나한과',
      '설탕 대신 나한과 열매에서 추출한 감미료를 사용한 저당 초콜릿입니다. 나한과 특유의 둥글고 풍부한 단맛이 카카오의 깊은 풍미와 어우러지며, 초콜릿이 녹을수록 은은한 과실감이 느껴집니다. 한 조각이 녹은 뒤에도 부드러운 단맛이 입안에 길게 이어집니다.',
      'Round · Fruity · Rich'],
  ];
  let switchingPackage = false;
  const cover = stage.querySelector('.hero-cover');
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ramp = (value, from, to) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  let frame = 0;
  let progress = 0;
  let cameraProgress = 0;
  let orbit = 0;
  let pitch = 0;
  let orbitFrame = 0;
  let previousPointer;
  let dragId = null;
  let lastWheel = -Infinity;
  let consumeWheelTail = false;

  function paint() {
    const modelOpacity = ramp(progress, .30, .42);
    const copyOpacity = 1 - ramp(progress, 0, .20);
    cameraProgress = ramp(progress, .30, 1);
    hero.classList.toggle('has-started-pullback', progress > 0);
    hero.classList.toggle('can-orbit-package', progress === 1);
    if (progress < 1) {
      orbit = 0;
      pitch = 0;
      previousPointer = undefined;
      view.classList.remove('has-orbit-angle');
    }
    hero.classList.toggle('is-pulling-back', progress > 0);
    stage.style.setProperty('--pullback-pattern-scale', 1 - .30 * ramp(progress, .05, .30));
    stage.style.setProperty('--pullback-mask', `${100 - 48 * ramp(progress, .09, .30)}%`);
    stage.style.setProperty('--pullback-pattern-opacity', 1 - ramp(progress, .10, .30));
    stage.style.setProperty('--pullback-copy-opacity', copyOpacity);
    stage.style.setProperty('--pullback-model-opacity', modelOpacity);
    stage.style.setProperty('--poster-scale', 1 + 2.6 * (1 - cameraProgress));
    cover.inert = copyOpacity === 0;
    view.setAttribute('aria-hidden', String(modelOpacity < .5));
    if (modelOpacity > 0) renderers[activePackage]?.(cameraProgress, orbit, pitch);
  }

  function play(destination) {
    const initial = progress;
    const startTime = performance.now();
    centerPattern();
    if (reducedMotion.matches) {
      progress = destination;
      paint();
      return;
    }
    function step(now) {
      const portion = clamp((now - startTime) / 1350);
      progress = initial + (destination - initial) * portion;
      paint();
      frame = portion < 1 ? requestAnimationFrame(step) : 0;
    }
    frame = requestAnimationFrame(step);
  }

  function selectPackage(index) {
    view.hidden = true;
    view.setAttribute('aria-hidden', 'true');
    activePackage = index;
    view = views[index];
    view.hidden = false;
    view.setAttribute('aria-hidden', 'false');
    [title.innerHTML, description.textContent, notes.textContent] = productCopy[index];
  }

  function turnPackage(direction) {
    const destination = activePackage + direction;
    const initialOrbit = orbit % (2 * Math.PI);
    const initialPitch = pitch;
    const start = performance.now();
    switchingPackage = true;
    purchase.disabled = true;
    previousPointer = undefined;
    if (dragId !== null && stage.hasPointerCapture(dragId)) stage.releasePointerCapture(dragId);
    dragId = null;
    stage.classList.remove('is-package-dragging', 'is-package-zoomed');

    function step(now) {
      const portion = reducedMotion.matches ? 1 : clamp((now - start) / 1150);
      orbit = initialOrbit + direction * 2 * Math.PI * ramp(portion, 0, 1);
      pitch = initialPitch * (1 - ramp(portion, 0, 1));
      if (portion >= .5 && activePackage !== destination) selectPackage(destination);
      details.style.setProperty('--package-copy-opacity', Math.abs(2 * portion - 1));
      paintOrbit();
      if (portion < 1) {
        frame = requestAnimationFrame(step);
      } else {
        frame = 0;
        switchingPackage = false;
        purchase.disabled = false;
        details.style.removeProperty('--package-copy-opacity');
      }
    }

    step(start);
  }

  function playGesture(direction) {
    if (progress === 1 && activePackage + direction >= 0 && activePackage + direction < views.length) {
      turnPackage(direction);
    } else {
      play(direction > 0 ? 1 : 0);
    }
  }

  function canPlay(direction) {
    const bounds = stage.getBoundingClientRect();
    return !isPurchaseOpen() && !hero.classList.contains('is-pattern-loading') &&
      !hero.classList.contains('is-pattern-revealing') &&
      bounds.top >= -2 && bounds.top < innerHeight * .4 &&
      (direction > 0 ? progress === 0 || activePackage < views.length - 1 : progress === 1);
  }

  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const now = performance.now();
    if (now - lastWheel > 200) consumeWheelTail = false;
    lastWheel = now;
    if (frame || consumeWheelTail) {
      consumeWheelTail = true;
      if (event.cancelable) event.preventDefault();
      return;
    }
    if (!event.cancelable || !stage.contains(event.target) || !canPlay(event.deltaY)) return;
    event.preventDefault();
    consumeWheelTail = true;
    playGesture(Math.sign(event.deltaY));
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    const direction = event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : 0;
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!frame && !canPlay(direction)) return;
    event.preventDefault();
    if (!frame) playGesture(direction);
  });

  const isPurchaseOpen = () => hero.classList.contains('is-purchase-open');

  hero.addEventListener('purchase-view-change', () => {
    previousPointer = undefined;
    if (dragId !== null && stage.hasPointerCapture(dragId)) stage.releasePointerCapture(dragId);
    dragId = null;
    stage.classList.remove('is-package-dragging', 'is-package-zoomed');
    paint();
  });

  function paintOrbit() {
    orbitFrame = 0;
    if (progress !== 1 || isPurchaseOpen()) return;
    renderers[activePackage]?.(1, orbit, pitch);
    const turn = ((orbit / (2 * Math.PI)) % 1 + 1) % 1;
    const cell = Math.round(turn * 24) % 24;
    view.style.setProperty('--orbit-x', `${(cell % 6) * 20}%`);
    view.style.setProperty('--orbit-y', `${Math.floor(cell / 6) * 100 / 3}%`);
    view.classList.add('has-orbit-angle');
  }

  stage.addEventListener('pointerdown', (event) => {
    if (progress !== 1 || switchingPackage || isPurchaseOpen() || event.button !== 0 || event.target.closest("a, button")) return;
    dragId = event.pointerId;
    previousPointer = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(dragId);
    stage.classList.add('is-package-dragging');
  });
  stage.addEventListener('pointermove', (event) => {
    if (progress !== 1 || switchingPackage || isPurchaseOpen() || (event.pointerType !== 'mouse' && event.pointerId !== dragId)) return;
    const last = previousPointer;
    previousPointer = { x: event.clientX, y: event.clientY };
    if (last && event.pointerId === dragId && (event.clientX !== last.x || event.clientY !== last.y)) {
      stage.classList.add('is-package-zoomed');
    }
    const bounds = view.getBoundingClientRect();
    const offsetX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    const offsetY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    const steer = (offset) => Math.sign(offset) * ramp(Math.abs(offset), .15, 1);
    orbit = .26 - .72 * steer(offsetX);
    pitch = .28 * steer(offsetY);
    if (!orbitFrame) orbitFrame = requestAnimationFrame(paintOrbit);
  });
  stage.addEventListener('pointerleave', () => {
    if (dragId === null) previousPointer = undefined;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(name, (event) => {
      if (event.pointerId !== dragId) return;
      dragId = null;
      previousPointer = undefined;
      stage.classList.remove('is-package-dragging', 'is-package-zoomed');
    });
  }

  hero.classList.add('has-package-pullback');
  const observer = new ResizeObserver(paint);
  observer.observe(stage);
  paint();

  import('./package-view.mjs')
    .then(({ loadPackage }) => Promise.allSettled(views.map(async (packageView, index) => {
      renderers[index] = await loadPackage(packageView, () => cameraProgress, packageView.dataset.model);
      paint();
    })))
    .catch(() => { /* Pre-rendered angles are available without WebGL. */ });
}

enableHeroPullback();
