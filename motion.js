// Scroll stories and draggable stickers.
// Without JavaScript, or with "reduce motion" on, every scene shows its finished state.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = n => Math.min(1, Math.max(0, n));

  if (!calm) {
    document.documentElement.classList.add('anim');
    const stories = [...document.querySelectorAll('.story')];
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
      if (printer) {
        const top = printer.getBoundingClientRect().top;
        const p = clamp((innerHeight * 0.85 - top) / (innerHeight * 0.5));
        printer.style.setProperty('--p', p.toFixed(4));
      }
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    draw();
  }

  // Stickers land on the page, then can be dragged and thrown with a mouse or trackpad.
  // Touch keeps normal scrolling. The bounce comes from anime.js.
  const spring = !calm && window.anime ? anime.createSpring({ stiffness: 220, damping: 13 }) : null;
  let layer = 1;
  document.querySelectorAll('.stickers img').forEach((s, i) => {
    const at = { x: 0, y: 0, size: 1 };
    let from = null, last = null, speed = [0, 0], move = null;
    const place = () => { s.style.translate = `${at.x}px ${at.y}px`; s.style.scale = at.size; };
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
  });
}
