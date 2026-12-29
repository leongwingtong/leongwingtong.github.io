// Scroll stories and draggable stickers.
// Without JavaScript, or with "reduce motion" on, every scene shows its finished state.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Visitor counts (GoatCounter, no cookies). Does nothing if the counter is blocked, and it skips the local preview by itself.
  const tally = (path, title) => { if (window.goatcounter && goatcounter.count) goatcounter.count({ path, title, event: true }); };

  // Back to top: appears after one screen of scrolling, and moves up when the footer's last line arrives so it never covers it.
  {
    const up = document.createElement('a');
    up.className = 'up';
    up.href = '#top';
    up.setAttribute('aria-label', 'Back to top');
    up.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
    document.body.append(up);
    const end = document.querySelector('footer .end');
    const place = () => {
      up.classList.toggle('on', scrollY > innerHeight);
      const over = end ? innerHeight - end.getBoundingClientRect().top : 0;
      up.style.setProperty('--lift', Math.max(0, over) + 'px');
    };
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);
    place();
  }

  // Reading counts. The section a third of the way down the screen is the one being read. Its clock runs only while the page
  // is in view and someone has moved, scrolled or typed in the last minute. Case studies count 5, 15 and 45 seconds in each
  // section, and the section people were on when they left. Other pages only count 5 seconds.
  const story = /\/work\//.test(location.pathname);
  const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const label = page === 'index' ? 'Home' : page === 'about' ? 'About' : document.title.split(',')[0];
  const parts = [...document.querySelectorAll('main section, footer')].reduce((list, el) => {
    const head = el.matches('footer, .next') ? null : el.querySelector('h1, h2');
    const name = el.matches('.next') || story && el.matches('footer') ? 'End' : el.matches('footer') ? 'Contact' : el.matches('.intro, .hero') ? 'Intro' : head && head.textContent.trim();
    const last = list[list.length - 1];
    if (name && !(last && last.name === name)) list.push({ el, name, n: list.length, time: 0, marks: story ? [5, 15, 45] : [5] });
    return list;
  }, []);
  const reading = () => parts.reduce((now, p) => p.el.getBoundingClientRect().top <= innerHeight / 3 ? p : now, parts[0]);
  const key = p => `${page}-${p.n}-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  let active = performance.now(), beat = active, left = false;
  for (const t of ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'keydown']) addEventListener(t, () => { active = performance.now(); }, { passive: true });
  if (parts.length) setInterval(() => {
    const now = performance.now(), gap = Math.min(now - beat, 1500);
    beat = now;
    if (document.hidden || now - active > 60000) return;
    const p = reading();
    p.time += gap / 1000;
    if (p.time >= p.marks[0]) {
      const s = p.marks.shift();
      tally(`read-${key(p)}-${s}s`, `${label}: read "${p.name}" for ${s}+ seconds`);
    }
  }, 1000);
  if (story && parts.length) addEventListener('pagehide', () => {
    if (left) return;
    left = true;
    const p = reading();
    tally(`left-${key(p)}`, `${label}: left at "${p.name}"`);
  });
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

  // The recorded checkout plays while it is on screen; a click pauses it. With "reduce motion" on it waits for a click.
  const demo = document.querySelector('.demo');
  if (demo) {
    const film = demo.querySelector('video'), what = demo.getAttribute('aria-label').replace('Pause ', '');
    let stopped = calm, near = false;
    const update = () => {
      demo.classList.toggle('paused', stopped);
      demo.setAttribute('aria-label', (stopped ? 'Play ' : 'Pause ') + what);
      if (near && !stopped) film.play().catch(e => { if (e.name === 'NotAllowedError') { stopped = true; update(); } });
      else film.pause();
    };
    demo.addEventListener('click', () => { stopped = !stopped; update(); });
    new IntersectionObserver(([e]) => { near = e.isIntersecting; update(); }, { threshold: .4 }).observe(demo);
  }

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

  // Each sticker plays its own little movement on hover, or once after a tap.
  document.querySelectorAll('.stickers > *').forEach(s => {
    let over = false;
    const play = () => { if (!calm) s.classList.add('play'); };
    s.addEventListener('pointerenter', e => { over = e.pointerType !== 'touch'; if (over) play(); });
    s.addEventListener('pointerleave', () => { over = false; });
    s.addEventListener('pointerup', e => { if (e.pointerType === 'touch') play(); });
    s.addEventListener('animationiteration', () => { if (!over) s.classList.remove('play'); });
  });

  // Earlier work: the row drifts sideways and loops. It waits while someone is pointing at it, dragging it, touching it,
  // tabbing through it or looking at a design, and the Pause button stops it for good.
  const reel = document.querySelector('.reel');
  if (reel) {
    const look = document.querySelector('.look'), hold = document.querySelector('.hold');
    const row = reel.querySelector('ul'), count = row.children.length;
    const lap = () => row.children.length > count ? row.children[count].offsetLeft - row.children[0].offsetLeft : 0;

    // Drag with the mouse to browse, with a short glide on release. Touch screens already swipe by themselves.
    let grab = null, gliding = false, dragged = false;
    const slide = by => {
      const l = lap();
      let to = reel.scrollLeft + by;
      if (l) to = (to % l + l) % l;
      reel.scrollLeft = to;
    };
    reel.addEventListener('pointerdown', e => {
      dragged = gliding = false;
      if (e.pointerType === 'mouse' && e.button === 0) grab = { id: e.pointerId, from: e.clientX, x: e.clientX, t: e.timeStamp, v: 0 };
    });
    reel.addEventListener('pointermove', e => {
      if (!grab || e.pointerId !== grab.id) return;
      if (!dragged) {
        if (Math.abs(e.clientX - grab.from) < 6) return;
        dragged = true;
        reel.setPointerCapture(e.pointerId);
        reel.classList.add('held');
      }
      const by = grab.x - e.clientX, ms = Math.max(e.timeStamp - grab.t, 1);
      slide(by);
      grab.v = grab.v * .6 + by / ms * .4;
      grab.x = e.clientX;
      grab.t = e.timeStamp;
    });
    const drop = e => {
      if (!grab) return;
      let v = dragged && !calm && e.timeStamp - grab.t < 80 ? Math.max(-2.5, Math.min(2.5, grab.v)) : 0, then = performance.now();
      grab = null;
      reel.classList.remove('held');
      const glide = now => {
        if (!gliding) return;
        const ms = Math.min(now - then, 60);
        then = now;
        slide(v * ms);
        v *= Math.pow(.995, ms);
        if (Math.abs(v) > .04) requestAnimationFrame(glide);
        else gliding = false;
      };
      if (v) { gliding = true; requestAnimationFrame(glide); }
    };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);

    reel.addEventListener('click', e => {
      const b = e.target.closest('button');
      // Letting go after a drag is not a click on the design underneath.
      if (!b || dragged && e.detail) return;
      const img = look.querySelector('img'), name = b.querySelector('b').textContent;
      look.querySelector('h2').textContent = name;
      look.querySelector('.when').textContent = (b.querySelector('span') || {}).textContent || '';
      look.querySelector('.note').textContent = b.dataset.note;
      img.removeAttribute('src');
      img.width = b.dataset.w;
      img.height = b.dataset.h;
      img.alt = name + ', full design';
      img.src = b.dataset.full;
      look.showModal();
      tally('design-' + b.dataset.full.replace(/^.*early-|\.jpg$/g, ''), 'Opened: ' + name);
      look.scrollTop = 0;
    });
    look.querySelector('.shut').addEventListener('click', () => look.close());
    look.addEventListener('click', e => { if (e.target === look) look.close(); });

    if (!calm) {
      // Two more sets make the loop seamless, on very wide screens too; keyboards and screen readers only meet the first.
      const first = [...row.children];
      [...first, ...first].forEach(li => {
        const twin = li.cloneNode(true);
        twin.setAttribute('aria-hidden', 'true');
        twin.querySelector('button').tabIndex = -1;
        row.append(twin);
      });
      // The drift is a browser animation, not a scroll: scrolling rounds to whole pixels, which looks uneven this slowly.
      // As soon as someone takes over, the distance travelled is handed to the scroll position, so nothing jumps.
      let stopped = false, over = false, near = false, touchedAt = -1e9, drift = null, from = 0, length = 0;
      const speed = .04;
      const settle = () => {
        if (!drift) return;
        const to = (from + (drift.currentTime || 0) * speed) % length;
        drift.cancel();
        drift = null;
        reel.scrollLeft = to;
      };
      const check = () => {
        if (!near || stopped || over || grab || gliding || look.open || performance.now() - touchedAt < 2500 || reel.querySelector(':focus-visible')) return settle();
        if (drift) return;
        length = lap();
        if (!length) return;
        reel.scrollLeft %= length;
        from = reel.scrollLeft;
        drift = row.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-length}px)` }], { duration: length / speed, iterations: Infinity });
      };
      hold.hidden = false;
      hold.addEventListener('click', () => { stopped = !stopped; hold.classList.toggle('off', stopped); hold.setAttribute('aria-label', (stopped ? 'Play' : 'Pause') + ' the moving row'); check(); });
      reel.addEventListener('pointerenter', e => { over = e.pointerType === 'mouse'; check(); });
      reel.addEventListener('pointerleave', () => { over = false; });
      reel.addEventListener('focusin', check);
      for (const t of ['touchstart', 'touchmove', 'touchend', 'wheel']) reel.addEventListener(t, () => { touchedAt = performance.now(); settle(); }, { passive: true });
      addEventListener('resize', settle);
      let timer = 0;
      new IntersectionObserver(([e]) => {
        near = e.isIntersecting;
        clearInterval(timer);
        if (near) timer = setInterval(check, 200);
        check();
      }).observe(reel);
    }
  }

  // The copyright year follows the calendar. The year in the HTML is the starting point, so a wrong clock can't take it backwards.
  const owner = document.querySelector('footer .end span');
  if (owner) owner.textContent = owner.textContent.replace(/\d{4}/, y => Math.max(y, new Date().getFullYear()));

  // Make the artwork harder to save: no right-click menu, long-press menu or drag-out on images and video.
  // Text and links keep their normal menu, and the stickers and footer icons still move (they use pointer events).
  const art = e => { if (e.target.closest('img, video, .stage, .stickers, .drop')) e.preventDefault(); };
  document.addEventListener('contextmenu', art);
  document.addEventListener('dragstart', art);

  // The email: the Copy button, or a click on the address itself, copies it.
  // The full address is put together here, so it is never written out in the pages for bots to collect.
  const mail = document.querySelector('footer .mail');
  if (mail) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.innerHTML = '<span>Copy</span><span role="status"></span>';
    mail.after(button);
    mail.textContent = ['leongwingtong', 'gmail.com'].join('@');
    const said = button.lastChild;
    let timer = 0;
    const byHand = text => {
      const box = document.createElement('textarea');
      box.value = text;
      box.style.cssText = 'position:fixed;opacity:0';
      document.body.append(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      return ok;
    };
    const copy = async () => {
      const text = mail.textContent.trim();
      let ok = true;
      try { await navigator.clipboard.writeText(text); } catch { ok = byHand(text); }
      if (!ok) return;
      tally('email-copied', 'Copied the email address');
      button.classList.add('done');
      said.textContent = 'Copied!';
      clearTimeout(timer);
      timer = setTimeout(() => { button.classList.remove('done'); said.textContent = ''; }, 2000);
    };
    button.addEventListener('click', copy);
    mail.addEventListener('click', copy);
  }

  // Footer icons: four solid boxes that fall, tumble, knock into each other and settle on the line.
  // A mouse can pick them up and throw them; a tap makes one hop.
  const pile = document.querySelector('.drop');
  if (pile && !calm) {
    const room = pile.parentElement, icons = [...pile.children];
    let bodies = [], floor = 0, left = 0, right = 0, frame = 0, before = 0, quiet = 0, held = null, wide = 0;
    const corners = b => {
      const c = Math.cos(b.a), s = Math.sin(b.a);
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + i * b.w * c - j * b.h * s, b.y + i * b.w * s + j * b.h * c]);
    };
    // Push two bodies (or one and a wall) apart at a point; n points from a to b.
    const hit = (a, b, [px, py], [nx, ny], share) => {
      const ax = px - a.x, ay = py - a.y, bx = b ? px - b.x : 0, by = b ? py - b.y : 0;
      const vx = (b ? b.vx - b.va * by : 0) - (a.vx - a.va * ay), vy = (b ? b.vy + b.va * bx : 0) - (a.vy + a.va * ax);
      const vn = vx * nx + vy * ny;
      if (vn >= 0) return;
      const mass = (x, y) => 1 / a.m + (ax * y - ay * x) ** 2 / a.i + (b ? 1 / b.m + (bx * y - by * x) ** 2 / b.i : 0);
      const j = -(1 + (vn < -140 ? .38 : 0)) * vn / mass(nx, ny) * share;
      const tx = -ny, ty = nx, rub = Math.max(-.45 * j, Math.min(.45 * j, -(vx * tx + vy * ty) / mass(tx, ty) * share));
      const ix = nx * j + tx * rub, iy = ny * j + ty * rub;
      a.vx -= ix / a.m; a.vy -= iy / a.m; a.va -= (ax * iy - ay * ix) / a.i;
      if (b) { b.vx += ix / b.m; b.vy += iy / b.m; b.va += (bx * iy - by * ix) / b.i; }
    };
    const wall = (b, n, depth) => {
      const deep = corners(b).map(p => [p, depth(p)]).filter(([, d]) => d > 0);
      deep.forEach(([p]) => hit(b, null, p, n, 1 / deep.length));
      const most = Math.max(0, ...deep.map(([, d]) => d));
      b.x -= n[0] * most * .5; b.y -= n[1] * most * .5;
    };
    const pair = (a, b) => {
      if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r) return;
      const A = corners(a), B = corners(b);
      let depth = Infinity, n;
      for (const t of [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2]) {
        let x = Math.cos(t), y = Math.sin(t);
        if ((b.x - a.x) * x + (b.y - a.y) * y < 0) { x = -x; y = -y; }
        const d = Math.max(...A.map(p => p[0] * x + p[1] * y)) - Math.min(...B.map(p => p[0] * x + p[1] * y));
        if (d <= 0) return;
        if (d < depth) { depth = d; n = [x, y]; }
      }
      const inside = (o, [x, y]) => {
        const c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dy = y - o.y;
        return Math.abs(dx * c + dy * s) <= o.w + .5 && Math.abs(dy * c - dx * s) <= o.h + .5;
      };
      let points = [...B.filter(p => inside(a, p)), ...A.filter(p => inside(b, p))];
      if (!points.length) points = [[(a.x + b.x) / 2, (a.y + b.y) / 2]];
      points.forEach(p => hit(a, b, p, n, 1 / points.length));
      const push = Math.max(0, depth - .3) * .4, k = a.m / (a.m + b.m);
      a.x -= n[0] * push * (1 - k); a.y -= n[1] * push * (1 - k);
      b.x += n[0] * push * k; b.y += n[1] * push * k;
    };
    const step = dt => {
      for (const b of bodies) {
        if (b === held) {
          const reach = v => Math.max(-2600, Math.min(2600, v / .04));
          b.vx = reach(b.to[0] - b.x); b.vy = reach(b.to[1] - b.y); b.va *= .97;
        } else b.vy += 2400 * dt;
        b.va *= .9985; b.vx *= .9995;
        b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      }
      bodies.forEach((a, i) => bodies.slice(i + 1).forEach(b => pair(a, b)));
      for (const b of bodies) {
        wall(b, [0, 1], p => p[1] - floor);
        wall(b, [-1, 0], p => left - p[0]);
        wall(b, [1, 0], p => p[0] - right);
      }
    };
    const paint = () => bodies.forEach(b => { b.el.style.transform = `translate(${(b.x - b.home[0]).toFixed(2)}px, ${(b.y - b.home[1]).toFixed(2)}px) rotate(${b.a.toFixed(4)}rad)`; });
    const tick = now => {
      const time = Math.min(.034, (now - before) / 1000 || .016);
      before = now;
      for (let k = 0; k < 8; k++) step(time / 8);
      paint();
      quiet = !held && bodies.every(b => Math.hypot(b.vx, b.vy) < 14 && Math.abs(b.va) < .12) ? quiet + 1 : 0;
      frame = quiet > 30 ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { quiet = 0; if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    const start = () => {
      icons.forEach(el => { el.style.transform = ''; });
      const box = room.getBoundingClientRect(), row = icons[0].getBoundingClientRect();
      wide = innerWidth;
      floor = box.height; right = box.width;
      left = innerWidth > 1000 ? row.left - box.left - 60 : 0;
      bodies = icons.map((el, i) => {
        const r = el.getBoundingClientRect(), w = r.width / 2, h = r.height / 2, m = w * h / 2500;
        const home = [r.left - box.left + w, r.top - box.top + h];
        return { el, w, h, m, i: m * (w * w + h * h) / 3, r: Math.hypot(w, h), home, x: home[0], y: -140 - i * 130,
          a: Math.random() * 2.4 - 1.2, vx: Math.random() * 160 - 80, vy: 0, va: Math.random() * 9 - 4.5 };
      });
      held = null;
      paint();
      pile.classList.add('live');
      wake();
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; held = null; pile.classList.remove('live'); };
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) stop();
      else if (e.intersectionRatio >= .3 && !pile.classList.contains('live')) start();
    }, { threshold: [0, .3] }).observe(pile);
    addEventListener('resize', () => { if (pile.classList.contains('live') && innerWidth !== wide) start(); });

    icons.forEach((el, i) => {
      el.draggable = false;
      const spot = e => { const box = room.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
      let grip = [0, 0];
      el.addEventListener('pointerdown', e => {
        const b = bodies[i];
        if (!b || e.pointerType === 'touch') return;
        const [x, y] = spot(e);
        grip = [b.x - x, b.y - y];
        b.to = [b.x, b.y];
        held = b;
        el.setPointerCapture(e.pointerId);
        el.classList.add('held');
        wake();
      });
      el.addEventListener('pointermove', e => {
        if (held !== bodies[i] || !held) return;
        const [x, y] = spot(e);
        held.to = [x + grip[0], y + grip[1]];
      });
      const free = () => { if (held === bodies[i]) held = null; el.classList.remove('held'); };
      el.addEventListener('pointercancel', free);
      el.addEventListener('pointerup', e => {
        free();
        if (e.pointerType === 'touch' && bodies[i]) { bodies[i].vy = -760; bodies[i].va = Math.random() * 14 - 7; wake(); }
      });
    });
  }

  // Stickers land on the page, then can be dragged and thrown with a mouse or trackpad.
  // Touch keeps normal scrolling. The bounce comes from anime.js.
  const spring = !calm && window.anime ? anime.createSpring({ stiffness: 220, damping: 13 }) : null;
  let layer = 1;
  document.querySelectorAll('.stickers > *').forEach((s, i) => {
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
