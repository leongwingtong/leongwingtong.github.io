// Scroll stories and draggable stickers.
// Without JavaScript, or with "reduce motion" on, every scene shows its finished state.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = n => Math.min(1, Math.max(0, n));

  document.documentElement.classList.add('js');

  if (!calm) {
    document.documentElement.classList.add('anim');
    const stories = [...document.querySelectorAll('.story')];
    const scenes = [...document.querySelectorAll('.stage, .cut')];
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
      // Project scenes play once half in view, and reset after they have left.
      for (const s of scenes) {
        const box = s.getBoundingClientRect();
        const seen = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
        if (seen >= box.height / 2) s.classList.add('live');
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

  const money = cents => (cents / 100).toFixed(2);

  // POS: a working cart
  const cart = document.querySelector('.cart');
  if (cart) {
    const lines = [...cart.querySelectorAll('li')].map(el => ({ el, price: Math.round(el.dataset.price * 100), qty: 1 }));
    const pay = cart.querySelector('.pay'), said = cart.querySelector('.said'), swipe = cart.querySelector('input');
    let total = 0;
    const show = (text = '') => {
      total = 0;
      for (const l of lines) {
        total += l.price * l.qty;
        l.el.querySelector('.qty').textContent = l.qty;
        l.el.querySelector('.sum').textContent = money(l.price * l.qty);
        l.el.classList.toggle('none', !l.qty);
      }
      cart.querySelector('.total').textContent = money(total);
      pay.disabled = swipe.disabled = !total;
      swipe.value = 0;
      said.textContent = text;
    };
    const empty = text => { lines.forEach(l => { l.qty = 0; }); show(text); };
    lines.forEach(l => l.el.addEventListener('click', e => {
      const b = e.target.closest('[data-add]');
      if (b) { l.qty = Math.min(99, Math.max(0, l.qty + Number(b.dataset.add))); show(); }
    }));
    swipe.addEventListener('change', () => { if (swipe.value > 90) empty('Order cleared'); else swipe.value = 0; });
    pay.addEventListener('click', () => empty(`Paid ${money(total)}. Next customer, please.`));
    show();
  }

  // Dashboard: prices wait until they are synced
  const sync = document.querySelector('.sync');
  if (sync) {
    const go = sync.querySelector('.pay'), said = sync.querySelector('.said'), out = sync.querySelector('output');
    const pos = [...sync.querySelectorAll('.pos label')].map(el => ({ el, live: 500, box: el.querySelector('input') }));
    const count = n => `${n} terminal${n > 1 ? 's' : ''}`;
    let price = 500;
    const waiting = () => pos.filter(t => t.box.checked && t.live !== price);
    const show = () => {
      const wait = waiting();
      out.textContent = money(price);
      for (const t of pos) {
        const w = wait.includes(t);
        t.el.classList.toggle('waiting', w);
        t.el.querySelector('b').textContent = money(t.live);
        t.el.querySelector('small').textContent = w ? 'Not synced' : 'Live';
      }
      go.disabled = !wait.length;
      go.textContent = wait.length ? `Sync ${count(wait.length)}` : 'Nothing to sync';
    };
    sync.addEventListener('click', e => {
      const b = e.target.closest('[data-add]');
      if (b) { price = Math.min(990, Math.max(100, price + Number(b.dataset.add))); said.textContent = ''; show(); }
    });
    sync.addEventListener('change', () => { said.textContent = ''; show(); });
    go.addEventListener('click', () => {
      const wait = waiting(), to = price;
      wait.forEach((t, i) => setTimeout(() => { t.live = to; show(); }, calm ? 0 : i * 160));
      said.textContent = `${money(to)} is now live on ${count(wait.length)}`;
    });
    show();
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
