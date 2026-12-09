// Movimento e navegação da página: revelação no scroll, parallax leve, topo fixo,
// menu mobile, destaque da seção atual, QR Code da própria página e CTA flutuante.
// Animações desligadas com prefers-reduced-motion e nas capturas (?shot).
(function () {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('no-anim');

  // 1) Revelação ao entrar na tela (fade + subida + desfoque saindo)
  const reveals = document.querySelectorAll('[data-reveal]');
  if (!still && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
    reveals.forEach(el => io.observe(el));
  }

  // 2) Parallax relativo à posição do elemento na tela
  const px = Array.from(document.querySelectorAll('[data-parallax]'));
  if (!still && px.length) {
    let ticking = false;
    const run = () => {
      const vh = window.innerHeight;
      px.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const d = (r.top + r.height / 2) - vh / 2; // distância do centro da tela
        const k = parseFloat(el.dataset.parallax) || 0;
        const rot = parseFloat(el.dataset.rotate) || 0;
        el.style.transform = `translate3d(0, ${(-d * k).toFixed(1)}px, 0) rotate(${(-d * rot).toFixed(2)}deg)`;
      });
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    addEventListener('resize', run);
    run();
  }

  // 3) Topo fixo: fundo mais sólido ao rolar + menu mobile
  const nav = document.querySelector('.nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 24);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const toggle = nav.querySelector('.nav__toggle');
    const close = () => { nav.classList.remove('is-open'); toggle && toggle.setAttribute('aria-expanded', 'false'); };
    toggle && toggle.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open));
    });
    nav.querySelectorAll('.nav__panel a').forEach(a => a.addEventListener('click', close));
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

    // destaque da seção atual
    const links = Array.from(nav.querySelectorAll('.nav__links a'));
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const targets = Array.from(map.keys()).map(id => document.getElementById(id)).filter(Boolean);
    if ('IntersectionObserver' in window && targets.length && !root.classList.contains('no-anim')) {
      const seen = new Set();
      const spy = new IntersectionObserver(entries => {
        entries.forEach(e => e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id));
        const current = targets.filter(t => seen.has(t.id)).pop();
        links.forEach(a => a.removeAttribute('aria-current'));
        if (current) map.get(current.id).setAttribute('aria-current', 'true');
      }, { rootMargin: '-45% 0px -50% 0px' });
      targets.forEach(t => spy.observe(t));
    }
  }

  // 4) QR Code apontando para a própria página (só aparece no desktop, via CSS)
  const qrBox = document.querySelector('[data-qr]');
  if (qrBox && typeof qrcode === 'function') {
    const url = location.href.split('#')[0].split('?')[0];
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    const svg = qrBox.querySelector('svg'); if (svg) { svg.querySelectorAll('path').forEach(p => p.setAttribute('fill', '#5E0403')); }
    qrBox.setAttribute('title', url);
  }

  // 5) CTA flutuante: aparece quando o formulário sai da tela; some no rodapé
  const cta = document.querySelector('.float-cta');
  const form = document.getElementById('cadastro');
  const foot = document.querySelector('.foot');
  if (cta && form && 'IntersectionObserver' in window) {
    let formVisible = true, footVisible = false;
    const update = () => cta.classList.toggle('is-on', !formVisible && !footVisible && window.scrollY > 240);
    new IntersectionObserver(([e]) => { formVisible = e.isIntersecting; update(); }, { threshold: 0.05 }).observe(form);
    if (foot) new IntersectionObserver(([e]) => { footVisible = e.isIntersecting; update(); }, { threshold: 0.2 }).observe(foot);
    addEventListener('scroll', update, { passive: true });
  }
  // 6) Produtos: seção fixada com rolagem horizontal (ref catskills)
  const hs = document.querySelector('[data-hscroll]');
  if (hs && !still) {
    const track = hs.querySelector('.hs__track');
    const vp = hs.querySelector('.hs__viewport');
    const bar = hs.querySelector('.hs__bar i');
    hs.classList.add('is-pinned');
    let dist = 0, raf = 0;
    const update = () => {
      raf = 0;
      const pad = parseFloat(getComputedStyle(hs).paddingBottom) || 0;
      const total = hs.offsetHeight - pad - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -hs.getBoundingClientRect().top / total)) : 0;
      track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px, 0, 0)`;
      if (bar) bar.style.transform = `scaleX(${p.toFixed(3)})`;
    };
    const measure = () => {
      dist = Math.max(0, track.scrollWidth - vp.clientWidth);
      const pad = parseFloat(getComputedStyle(hs).paddingBottom) || 0;
      hs.style.height = (window.innerHeight + dist * 1.35 + pad) + 'px';
      update();
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    measure();
  }
})();
