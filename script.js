(() => {
  const cfg = window.CONFIG || {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // cortina de abertura
  const wipe = document.querySelector('.wipe');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const openWipe = async () => {
    wipe.classList.remove('in', 'cover');
    wipe.classList.add('out');
    await wait(650);
    wipe.classList.remove('out');
  };
  setTimeout(openWipe, 150);

  // transição ao pular de seção
  let busy = false;
  document.addEventListener('click', async e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = document.querySelector(link.getAttribute('href'));
    if (!target) return;
    if (link.dataset.service) document.getElementById('servico').value = link.dataset.service;
    if (calm) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    wipe.classList.add('cover');
    await wait(540);
    target.scrollIntoView({ behavior: 'instant' });
    history.pushState(null, '', link.getAttribute('href'));
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    await openWipe();
    busy = false;
  });

  // entradas conforme a rolagem
  const seen = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    target.classList.add('seen');
    seen.unobserve(target);
  }), { threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach(el => seen.observe(el));

  // topo, barra de progresso, menu atual e título fantasma em paralaxe
  const top = document.querySelector('.top');
  const bar = document.querySelector('.progress');
  const navLinks = [...document.querySelectorAll('.top nav a')];
  const ghosts = [...document.querySelectorAll('.ghost')];
  let queued = false;
  function render() {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    top.classList.toggle('solid', scrollY > 30);
    navLinks.forEach(l => {
      const r = document.querySelector(l.getAttribute('href')).getBoundingClientRect();
      l.setAttribute('aria-current', r.top < innerHeight / 2 && r.bottom > innerHeight / 2);
    });
    if (!calm) ghosts.forEach(g => {
      const r = g.parentElement.getBoundingClientRect();
      g.style.translate = `${(r.top / innerHeight) * 6}vw 0`;
    });
  }
  // processo: a rolagem é o controle do tempo do filme
  const steps = document.querySelector('.process');
  const film = steps.querySelector('video');
  const wide = matchMedia('(min-width: 1001px)');
  let goal = 0, now = 0, ticking = false;
  const progress = () => Math.min(1, Math.max(0, -steps.getBoundingClientRect().top / Math.max(1, steps.offsetHeight - innerHeight)));
  function tick() {
    now += (goal - now) * 0.18;
    if (Math.abs(goal - now) < 0.01) now = goal;
    if (film.readyState && !film.seeking) film.currentTime = now;
    ticking = now !== goal || film.seeking;
    if (ticking) requestAnimationFrame(tick);
  }
  function scrub() {
    if (!steps.classList.contains('scrub') || !film.duration) return;
    goal = progress() * (film.duration - 0.05);
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  }
  // o arquivo vem inteiro (blob) para poder pular a qualquer instante em qualquer servidor
  let loaded = false;
  async function loadFilm() {
    if (loaded || !wide.matches) return;
    loaded = true;
    try {
      const res = await fetch(film.dataset.scrub);
      if (!res.ok) throw new Error(res.status);
      film.addEventListener('loadeddata', scrub, { once: true });
      film.preload = 'auto';
      film.src = URL.createObjectURL(await res.blob());
    } catch {
      steps.classList.remove('scrub'); // sem o filme, ficam os quatro cartões
    }
  }
  if (!calm) {
    steps.classList.add('scrub');
    new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) loadFilm(); }, { rootMargin: '150% 0px' }).observe(steps);
    wide.addEventListener('change', loadFilm);
    addEventListener('scroll', scrub, { passive: true });
  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  render();

  // a foto acompanha o mouse de leve
  const art = document.querySelector('[data-depth]');
  if (!calm && matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      art.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
      art.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    }, { passive: true });
  }

  // serviços: a luz e a foto de cada cartão seguem o mouse
  if (!calm && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--px', `${e.clientX - r.left}px`);
        card.style.setProperty('--py', `${e.clientY - r.top}px`);
        card.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        card.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      }, { passive: true });
      card.addEventListener('pointerleave', () => { card.style.setProperty('--mx', 0); card.style.setProperty('--my', 0); });
    });
  }

  // contato
  const status = document.querySelector('.status');
  document.getElementById('brief').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const via = e.submitter?.dataset.via || 'whatsapp';
    const text = `Olá, Filipe! Sou ${f.get('nome')}.\nPreciso de: ${f.get('servico')}.\n\n${f.get('msg')}`;
    const target = via === 'email' ? cfg.email : cfg.whatsapp;
    if (!target) {
      status.textContent = `Falta configurar o ${via === 'email' ? 'e-mail' : 'WhatsApp'} no arquivo config.js.`;
      return;
    }
    status.textContent = '';
    if (via === 'email') {
      location.href = `mailto:${target}?subject=${encodeURIComponent('Orçamento: ' + f.get('servico'))}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(`https://wa.me/${target}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  });

  const social = document.getElementById('social');
  // o Instagram já está no HTML; aqui entram só as redes que vierem do config.js
  [['LinkedIn', cfg.linkedin], ['GitHub', cfg.github]]
    .filter(([, url]) => url)
    .forEach(([name, url]) => {
      const link = Object.assign(document.createElement('a'), { textContent: name, href: url, target: '_blank', rel: 'noopener' });
      social.append(link);
    });

  // motions e players: só rodam enquanto estão na tela
  const watcher = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) target.pause();
    else if (target.hasAttribute('data-autoplay') && !calm) target.play().catch(() => {});
  }), { threshold: 0.3 });
  document.querySelectorAll('main video:not([data-scrub])').forEach(v => watcher.observe(v));

  // janela para o showreel, a versão vertical e as artes
  const dialog = document.getElementById('viewer');
  const video = dialog.querySelector('video');
  const image = dialog.querySelector('img');
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => {
    const src = button.dataset.open;
    const isVideo = src.includes('.mp4');
    document.querySelectorAll('main video.player').forEach(v => v.pause());
    video.hidden = !isVideo;
    image.hidden = isVideo;
    if (isVideo) video.src = src; else image.src = src;
    dialog.showModal();
    if (isVideo) video.play().catch(() => {});
  }));
  dialog.addEventListener('close', () => video.pause());
})();
