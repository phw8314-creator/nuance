(() => {
  const section = document.querySelector('.brand-tasting');
  const chart = section.querySelector('.tasting-profile-chart');
  const handles = [...chart.querySelectorAll('[role="slider"]')];
  const curve = chart.querySelector('.tasting-profile-curve');
  const area = chart.querySelector('.tasting-profile-area');
  const comparison = chart.querySelector('.tasting-profile-comparison');
  const match = section.querySelector('.tasting-match');
  const images = match.querySelector('.tasting-match-images');
  const copy = match.querySelector('.tasting-match-copy');
  const name = match.querySelector('[data-match-name]');
  const notes = match.querySelector('[data-match-notes]');
  const stageNotes = section.querySelectorAll('[data-stage-note]');
  const description = match.querySelector('[data-match-description]');
  const score = match.querySelector('[data-match-score]');
  const link = match.querySelector('[data-match-link]');
  const announcement = match.querySelector('[role="status"]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const x = [72, 185, 298];
  const graphHeight = 176;
  const top = 33;
  const baseline = 152;
  const defaults = [55, 60, 45];
  let values = [...defaults];

  // Convert the previous illustrative graph's SVG coordinates to a 0–100 preference scale.
  const products = [
    ['stevia', 'Stevia 스테비아', 'package', [45, 75, 100], ['선명한 시작', '빠르게 퍼짐', '단맛이 길게 남음'], '스테비아는 첫입부터 단맛이 선명하고 초콜릿이 녹은 뒤에도 여운이 이어져요.'],
    ['allulose', 'Allulose 알룰로스', 'allulose', [104, 75, 130], ['부드러운 시작', '은은하게 퍼짐', '깔끔한 마무리'], '알룰로스는 녹는 동안 단맛이 은은하게 퍼지고, 잦아든 뒤에는 카카오 향이 가볍게 남아요.'],
    ['erythritol', 'Erythritol 에리스리톨', 'erythritol', [79, 89, 135], ['가벼운 단맛', '청량감이 번짐', '산뜻한 마무리'], '에리스리톨은 가벼운 단맛으로 시작해 녹을수록 시원한 감각이 번지고 산뜻하게 끝나요.'],
    ['monk-fruit', 'Monk Fruit 나한과', 'monk-fruit', [94, 54, 75], ['둥근 단맛', '은은한 과실감', '부드러운 긴 여운'], '나한과는 녹으면서 풍부한 단맛과 과실감이 드러나고, 단맛이 입안에 부드럽게 이어져요.'],
  ].map(([id, title, asset, originalPoints, tastingNotes, summary]) => {
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.src = `assets/nuance-${asset}-front.webp`;
    images.append(image);
    const profile = originalPoints.map((point) => Math.round((152 - point) / 119 * 100));
    return { id, title, image, profile, tastingNotes, summary };
  });

  let activeProduct;
  let drag;
  let recommendationTimer;
  let pendingMatch;
  let keyboardTimer;
  let resetFrame;
  let scoreFrame;
  let shownScore = 0;
  let targetScore;
  let copyAnimation;

  function yFor(value) {
    return baseline - value / 100 * (baseline - top);
  }

  function pathFor(profile) {
    const y = profile.map(yFor);
    // Horizontal tangents at the points keep each segment inside its endpoint range.
    const start = y[0] + (baseline - y[0]) * .8;
    const end = y[2] + (baseline - y[2]) * .22;
    return `M20 ${start} C42 ${start} 53 ${y[0]} ${x[0]} ${y[0]} C112 ${y[0]} 145 ${y[1]} ${x[1]} ${y[1]} C225 ${y[1]} 258 ${y[2]} ${x[2]} ${y[2]} C318 ${y[2]} 337 ${end} 350 ${end}`;
  }

  function draw() {
    const path = pathFor(values);
    curve.setAttribute('d', path);
    area.setAttribute('d', `${path} V${baseline} H20 Z`);
    handles.forEach((handle, index) => {
      const rounded = Math.round(values[index]);
      handle.style.left = `${x[index] / 370 * 100}%`;
      handle.style.top = `${yFor(values[index]) / graphHeight * 100}%`;
      handle.setAttribute('aria-valuenow', rounded);
      handle.firstElementChild.textContent = rounded;
    });
  }

  function closestProduct() {
    return products.map((product) => {
      const squaredError = values.reduce((sum, value, index) => sum + (value - product.profile[index]) ** 2, 0);
      return { product, error: Math.sqrt(squaredError / values.length) };
    }).reduce((best, result) => result.error < best.error ? result : best);
  }

  function showScore(value, animate) {
    if (value === targetScore && animate && !reducedMotion.matches) return;
    targetScore = value;
    cancelAnimationFrame(scoreFrame);
    if (!animate || reducedMotion.matches) {
      shownScore = value;
      score.textContent = `${value}%`;
      return;
    }
    const start = shownScore;
    const started = performance.now();
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - started) / 220));
      shownScore = Math.round(start + (value - start) * progress);
      score.textContent = `${shownScore}%`;
      if (progress < 1) scoreFrame = requestAnimationFrame(tick);
    }
    scoreFrame = requestAnimationFrame(tick);
  }

  function renderMatch(result, { compare = false, animate = true } = {}) {
    const { product, error } = result;
    const percent = Math.round(100 - error);
    if (product !== activeProduct) {
      activeProduct?.image.classList.remove('is-current');
      product.image.classList.add('is-current');
      activeProduct = product;
      name.textContent = product.title;
      notes.textContent = product.tastingNotes.join(' · ');
      stageNotes.forEach((note, index) => {
        note.textContent = product.tastingNotes[index];
      });
      description.textContent = product.summary;
      link.href = `${product.id}.html`;
      link.setAttribute('aria-label', `${product.title} 상세 보기 · Explore Product`);
      copyAnimation?.cancel();
      if (animate && !reducedMotion.matches) {
        copyAnimation = copy.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      }
    }
    showScore(percent, animate);
    if (compare) {
      comparison.setAttribute('d', pathFor(product.profile));
      chart.classList.add('show-comparison');
      announcement.textContent = `추천 제품 ${product.title}, 취향 일치도 ${percent}%`;
    }
  }

  function update(index, value) {
    values[index] = Math.round(Math.max(0, Math.min(100, value)));
    draw();
    pendingMatch = closestProduct();
    if (!recommendationTimer) {
      recommendationTimer = setTimeout(() => {
        recommendationTimer = undefined;
        renderMatch(pendingMatch);
      }, 110);
    }
  }

  function prepareAdjustment() {
    cancelAnimationFrame(resetFrame);
    clearTimeout(keyboardTimer);
    clearTimeout(recommendationTimer);
    recommendationTimer = undefined;
    chart.classList.remove('show-comparison');
    handles.forEach((handle) => handle.classList.remove('is-adjusting'));
  }

  function finishAdjustment() {
    clearTimeout(recommendationTimer);
    recommendationTimer = undefined;
    handles.forEach((handle) => handle.classList.remove('is-adjusting'));
    renderMatch(closestProduct(), { compare: true });
  }

  handles.forEach((handle, index) => {
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      prepareAdjustment();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture(event.pointerId);
      handle.classList.add('is-adjusting');
      drag = { id: event.pointerId, clientY: event.clientY, value: values[index] };
    });
    handle.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return;
      const pixelsPerValue = chart.clientHeight * (baseline - top) / graphHeight / 100;
      update(index, drag.value - (event.clientY - drag.clientY) / pixelsPerValue);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      handle.addEventListener(type, (event) => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        finishAdjustment();
      });
    }

    handle.addEventListener('keydown', (event) => {
      const changes = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? 100 : values[index] + (changes[event.key] ?? NaN);
      if (!Number.isFinite(next) || drag) return;
      event.preventDefault();
      prepareAdjustment();
      handle.classList.add('is-adjusting');
      update(index, next);
      keyboardTimer = setTimeout(finishAdjustment, 230);
    });
  });

  section.querySelector('.tasting-reset').addEventListener('click', () => {
    drag = null;
    prepareAdjustment();
    const start = [...values];
    const started = performance.now();
    function reset(now) {
      const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - started) / 360));
      const eased = progress * progress * (3 - 2 * progress);
      values = defaults.map((value, index) => start[index] + (value - start[index]) * eased);
      draw();
      if (progress < 1) {
        resetFrame = requestAnimationFrame(reset);
      } else {
        renderMatch(closestProduct());
        announcement.textContent = '기본 단맛 프로필로 초기화했어요.';
      }
    }
    reset(started);
  });

  draw();
  renderMatch(closestProduct(), { animate: false });
})();
