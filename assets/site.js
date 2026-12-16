{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal on scroll (content is visible without JS)
  const io = 'IntersectionObserver' in window && !reduce
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'})
    : null;
  for (const el of document.querySelectorAll('[data-r]')) io ? io.observe(el) : el.classList.add('in');

  // Custom cursor with labels on [data-cur]
  if (matchMedia('(pointer: fine)').matches && !reduce) {
    const c = document.createElement('div');
    c.className = 'cur';
    c.innerHTML = '<span></span>';
    document.body.appendChild(c);
    let x = 0, y = 0, cx = 0, cy = 0;
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; c.classList.add('on'); });
    document.addEventListener('mouseleave', () => c.classList.remove('on'));
    const loop = () => { cx += (x - cx) * .2; cy += (y - cy) * .2; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); };
    loop();
    for (const el of document.querySelectorAll('[data-cur]')) {
      el.addEventListener('mouseenter', () => { c.firstChild.textContent = el.dataset.cur; c.classList.add('big'); });
      el.addEventListener('mouseleave', () => c.classList.remove('big'));
    }
  }

  // Magnetic primary buttons
  if (matchMedia('(pointer: fine)').matches && !reduce) {
    for (const b of document.querySelectorAll('.btn')) {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .12}px,${(e.clientY - r.top - r.height / 2) * .2}px)`;
      });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    }
  }

  // Statements: words turn from grey to ink as the reader scrolls through them
  const stmts = [...document.querySelectorAll('.stmt')];
  if (stmts.length && !reduce) {
    const sets = stmts.map(st => {
      const walk = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walk.nextNode()) nodes.push(walk.currentNode);
      for (const n of nodes) {
        const f = document.createDocumentFragment();
        for (const part of n.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { f.appendChild(document.createTextNode(part)); continue; }
          const s = document.createElement('span'); s.className = 'wd'; s.textContent = part; f.appendChild(s);
        }
        n.replaceWith(f);
      }
      st.classList.add('sc');
      return {st, words: [...st.querySelectorAll('.wd')]};
    });
    let ticking = false;
    const paint = () => {
      ticking = false;
      const vh = innerHeight;
      for (const {st, words} of sets) {
        const r = st.getBoundingClientRect();
        // starts when the top reaches 85% of the viewport, done when the bottom reaches 45%
        const p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .4)));
        const lit = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle('on', i < lit));
      }
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, {passive: true});
    addEventListener('resize', paint);
    paint();
  }

  // Waiting-list pop-up: "Join the waiting list" opens it in place instead of scrolling to the footer
  const wlm = document.getElementById('wlm');
  if (wlm && wlm.showModal) {
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href="#waitlist"]');
      if (!a) return;
      e.preventDefault();
      wlm.showModal();
      if (window.MGutil) MGutil.track('waitlist_modal_open', {page: location.pathname});
    });
    wlm.querySelector('.x').addEventListener('click', () => wlm.close());
    wlm.addEventListener('click', e => { if (e.target === wlm) wlm.close(); });   // click outside the card
  }

  // Email signups: subscribe through Kit in the background and thank the visitor in place.
  // Kit then runs the form's automations (tags, welcome sequence) as usual.
  for (const f of document.querySelectorAll('form[data-kit]')) {
    f.addEventListener('submit', e => {
      e.preventDefault();
      const ok = f.querySelector('.ok'), err = f.querySelector('.err'), b = f.querySelector('button'), label = b.innerHTML;
      ok.hidden = err.hidden = true; b.disabled = true; b.textContent = 'Sending…';
      fetch(f.action, {method: 'POST', body: new FormData(f), headers: {Accept: 'application/json'}})
        .then(r => { if (!r.ok) throw 0; return r.json().catch(() => ({})); })
        .then(j => {
          if (j && j.status === 'failed') throw 0;
          if (j && j.status === 'quarantined' && j.url) ok.innerHTML = 'One more step: <a class="ul" target="_blank" rel="noopener" href="' + j.url + '">confirm you\'re not a bot</a> and you\'re in.';
          ok.hidden = false; f.querySelector('.row').hidden = true;
          if (window.MGutil) MGutil.track(f.dataset.event || 'newsletter_subscribe', {page: location.pathname});
        })
        .catch(x => {
          // The browser blocked the call (an ad blocker, a strict setting or a sandboxed preview):
          // post the form to Kit inside a hidden frame, so the signup still goes through and the
          // visitor stays on this page and sees the thank-you here.
          if (x instanceof TypeError) {
            let sink = document.getElementById('kit-sink');
            if (!sink) {
              sink = document.createElement('iframe');
              sink.id = sink.name = 'kit-sink'; sink.title = 'Signup'; sink.hidden = true;
              sink.setAttribute('aria-hidden', 'true'); sink.tabIndex = -1;
              document.body.appendChild(sink);
            }
            f.target = 'kit-sink';
            HTMLFormElement.prototype.submit.call(f);
            ok.hidden = false; f.querySelector('.row').hidden = true;
            if (window.MGutil) MGutil.track(f.dataset.event || 'newsletter_subscribe', {page: location.pathname, via: 'frame'});
            return;
          }
          err.hidden = false;
        })
        .finally(() => { b.disabled = false; b.innerHTML = label; });
    });
  }

  const yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
}

// Old madgrowth.io home anchors (#build, #pricing, #stack...) still land somewhere useful
(function () {
  const map = { build: 'portfolio-career-accelerator/', stack: 'stack/', guides: 'guides/', pricing: '#paths', howitworks: '#paths', who: '#paths', why: '#paths', gap: '#paths' };
  const h = location.hash.slice(1);
  if (!h || !(h in map) || document.getElementById(h)) return;
  if (!document.getElementById('paths')) return; // home page only
  const t = map[h];
  if (t[0] === '#') { const el = document.getElementById(t.slice(1)); if (el) { history.replaceState(null, '', t); el.scrollIntoView(); } }
  else location.replace(t);
})();

// Header: solid white bar once the page scrolls, so the menu stays readable over any content
(function () {
  const hd = document.querySelector('.hd');
  if (!hd) return;
  const on = () => hd.classList.toggle('sc', scrollY > 8);
  addEventListener('scroll', on, {passive: true});
  on();
})();

// Mobile menu: the Menu button opens the main nav full screen
(function () {
  const hd = document.querySelector('.hd'), b = hd && hd.querySelector('.mbtn');
  if (!b) return;
  const set = open => {
    hd.classList.toggle('open', open); document.documentElement.classList.toggle('mopen', open);
    b.setAttribute('aria-expanded', open); b.querySelector('span').textContent = open ? 'Close' : 'Menu';
    hd.style.setProperty('--hdh', hd.getBoundingClientRect().height + 'px');
  };
  b.addEventListener('click', () => set(!hd.classList.contains('open')));
  hd.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches) set(false); });
})();

/* Money: euros by default, dollars for visitors in a US time zone */
(function () {
  try {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    var us = /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Boise|Detroit|Menominee|Indiana|Kentucky|North_Dakota)/.test(tz) || tz === 'Pacific/Honolulu';
    if (!us) return;
    [].forEach.call(document.querySelectorAll('[data-usd]'), function (e) { e.textContent = e.getAttribute('data-usd'); });
  } catch (e) {}
})();

/* The Agent Stack founding price: while founding spots are left, show the founding price and how many
   spots remain; once they're gone, show the standard price. The count comes from the Stack app,
   which records every Stripe checkout. If the call fails, the founding text stays as it is. */
(function () {
  var f = document.querySelectorAll('[data-stk="f"]');
  if (!f.length || !window.fetch) return;
  fetch('https://stack.madgrowth.io/api/spots').then(function (r) { return r.json(); }).then(function (d) {
    if (d.founding_left > 0) {
      [].forEach.call(document.querySelectorAll('[data-stk-left]'), function (e) { e.textContent = '\u00a0· ' + d.founding_left + ' left'; });
      return;
    }
    [].forEach.call(f, function (e) { e.hidden = true; });
    [].forEach.call(document.querySelectorAll('[data-stk="s"]'), function (e) { e.hidden = false; });
  }).catch(function () {});
})();
