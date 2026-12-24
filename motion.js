// Scroll stories and draggable stickers.
// Without JavaScript, or with "reduce motion" on, every scene shows its finished state.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = n => Math.min(1, Math.max(0, n));

  if (!calm) {
    document.documentElement.classList.add('anim');
    const stories = [...document.querySelectorAll('.story')];
    const scenes = [...document.querySelectorAll('.stage, .over, figure')];
    const printer = document.querySelector('.printer');
    let queued = false;

    const draw = () => {
      queued = false;
      for (const s of stories) {
        const box = s.getBoundingClientRect();
        const p = clamp(-box.top / (box.height - innerHeight));
        s.style.setProperty('--p', p.toFixed(4));
        for (const el of s.querySelectorAll('[data-at], [data-until]')) {
          el.classList.toggle('on', p >= (el.dataset.at || 0) && p < (el.dataset.until || 2));
        }
      }
      // Covers and screens move once in view, and reset after they have left.
      for (const s of scenes) {
        const box = s.getBoundingClientRect();
        const seen = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
        if (seen >= Math.min(box.height, innerHeight) * .4) s.classList.add('live');
        else if (seen <= 0) s.classList.remove('live');
      }
      if (printer) {
        const top = printer.getBoundingClientRect().top;
        const p = clamp((innerHeight * 0.85 - top) / (innerHeight * 0.5));
        printer.style.setProperty('--p', p.toFixed(4));
      }
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    addEventListener('load', queue);
    draw();
  }

  // The clicked project card grows into its case study.
  const works = document.querySelectorAll('.deck a');
  works.forEach(a => a.addEventListener('click', () => {
    works.forEach(w => { w.style.viewTransitionName = w === a ? 'work' : ''; });
  }));

  // Tap ripple, again on every click: dishes and drinks on the POS, categories on the Shinobi home page.
  const ripple = k => {
    k.classList.remove('tapped');
    void k.offsetWidth;
    k.classList.add('tapped');
  };
  document.querySelectorAll('.keys i').forEach(k => k.addEventListener('click', () => ripple(k)));

  // Shinobi search works with the categories on the page: typing singles out the ones that match,
  // and clicking one writes its name in the search bar.
  const find = document.querySelector('.find');
  if (find) {
    const input = find.querySelector('input'), said = find.querySelector('p');
    const kinds = [...document.querySelectorAll('.keys.front i')];
    let touched = false, before = '';
    const show = () => {
      const words = input.value.toLowerCase().split(/[\s&]+/).filter(Boolean);
      const hits = words.length ? kinds.filter(k => words.every(w => k.dataset.find.includes(w))) : [];
      kinds.forEach(k => k.classList.toggle('miss', hits.length > 0 && !hits.includes(k)));
      said.textContent = !words.length ? '' : hits.length ? hits.map(k => k.dataset.name).join(', ') : 'No matching category';
      return hits;
    };
    const search = again => {
      touched = true;
      const hits = show(), now = hits.map(k => k.dataset.name).join();
      if (again || now !== before) hits.forEach(ripple);
      before = now;
    };
    input.addEventListener('focus', () => { if (!touched) { touched = true; input.value = ''; show(); } });
    input.addEventListener('input', () => search(false));
    find.addEventListener('submit', e => { e.preventDefault(); search(true); });
    kinds.forEach(k => {
      k.addEventListener('click', () => { touched = true; input.value = k.dataset.name; show(); });
      // On arrival three categories tap themselves; the bar follows along, then clears.
      k.addEventListener('animationstart', e => { if (e.animationName === 'tap' && !touched) input.value = k.dataset.name; });
    });
    kinds[4].addEventListener('animationend', e => {
      if (e.animationName === 'tap') setTimeout(() => { if (!touched) input.value = ''; }, 900);
    });
  }

  // Stickers land on the page, then can be dragged and thrown with a mouse or trackpad.
  // Touch keeps normal scrolling. The bounce comes from anime.js.
  const spring = !calm && window.anime ? anime.createSpring({ stiffness: 220, damping: 13 }) : null;
  let layer = 1;
  document.querySelectorAll('.stickers img').forEach((s, i) => {
    const at = { x: 0, y: 0, size: 1 };
    let from = null, last = null, speed = [0, 0], move = null, edge = null;
    // Once picked up, a sticker cannot leave the visible screen, even while it glides or bounces.
    const hold = (v, [min, max]) => Math.min(max, Math.max(min, v));
    const place = () => {
      if (edge) { at.x = hold(at.x, edge.x); at.y = hold(at.y, edge.y); }
      s.style.translate = `${at.x}px ${at.y}px`; s.style.scale = at.size;
    };
    const go = (to, opts) => { move = anime.animate(at, { ...to, ...opts, onUpdate: place }); };

    s.draggable = false;
    if (spring) {
      at.size = 1.25;
      place();
      go({ size: 1 }, { ease: spring, delay: 120 + i * 110 });
    }
    s.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      if (move) move.pause();
      const box = s.getBoundingClientRect(), gap = 12, page = document.documentElement;
      edge = {
        x: [at.x - box.left + gap, at.x + page.clientWidth - box.right - gap],
        y: [at.y - box.top + gap, at.y + innerHeight - box.bottom - gap],
      };
      from = [e.clientX - at.x, e.clientY - at.y];
      last = [e.clientX, e.clientY, e.timeStamp];
      speed = [0, 0];
      at.size = 1.06;
      place();
      s.setPointerCapture(e.pointerId);
      s.style.zIndex = ++layer;
      s.classList.add('held');
    });
    s.addEventListener('pointermove', e => {
      if (!from) return;
      const dt = Math.max(8, e.timeStamp - last[2]);
      speed = [(e.clientX - last[0]) / dt, (e.clientY - last[1]) / dt];
      last = [e.clientX, e.clientY, e.timeStamp];
      at.x = e.clientX - from[0];
      at.y = e.clientY - from[1];
      place();
    });
    const drop = () => {
      if (!from) return;
      from = null;
      s.classList.remove('held');
      const throwBy = v => Math.max(-140, Math.min(140, v * 90));
      if (spring) go({ x: at.x + throwBy(speed[0]), y: at.y + throwBy(speed[1]), size: 1 }, { ease: spring });
      else { at.size = 1; place(); }
    };
    s.addEventListener('pointerup', drop);
    s.addEventListener('pointercancel', drop);
    addEventListener('resize', () => {
      if (!edge) return;
      if (move) move.pause();
      edge = from = null;
      s.classList.remove('held');
      at.x = at.y = 0;
      at.size = 1;
      place();
    });
  });
}
