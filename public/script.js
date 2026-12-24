// Nömrə, Instagram və yemək siyahısı səhifədən oxunur, admin paneldə dəyişir
const DATA = JSON.parse(document.getElementById('site-data').textContent);
const PHONE = DATA.phone;
const T = DATA.t; // səhifənin dilindəki yazılar
const say = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n) => Math.min(1, Math.max(0, n));

/* Görünəndə açılan elementlər */
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    seen.unobserve(e.target);
  }
}, { threshold: 0.12 });
$$('[data-lines], [data-soft]').forEach((el) => seen.observe(el));
$$('.bento, .rail').forEach((group) =>
  $$('[data-soft]', group).forEach((el, i) => el.style.setProperty('--d', `${Math.min(i, 3) * 0.12}s`)));

/* Haqqımızda mətni: skrolla hərf-hərf tündləşir */
const story = $('.story');
const ink = $('[data-ink]');
let chars = [];
if (!calm && ink) {
  const text = ink.textContent;
  const copy = document.createElement('span');
  copy.className = 'visually-hidden';
  copy.textContent = text;
  const show = document.createElement('span');
  show.setAttribute('aria-hidden', 'true');
  text.split(' ').forEach((word, i) => {
    if (i) show.append(' ');
    const w = document.createElement('span');
    w.className = 'w';
    for (const ch of word) {
      const c = document.createElement('span');
      c.className = 'c';
      c.textContent = ch;
      w.append(c);
      chars.push(c);
    }
    show.append(w);
  });
  ink.replaceChildren(copy, show);
}

/* Hero fotosu: yaxın plandan başlayır, skrolla uzaqlaşır */
const hero = $('.hero');
const photo = $('.hero-photo');
const zoom = $('.film') ? 0.05 : 0.16; // videoda lövhə kənardan kəsilməsin
let queued = false;
function onScroll() {
  queued = false;
  const vh = innerHeight;
  if (scrollY < hero.offsetHeight) {
    photo.style.transform = `scale(${1 + zoom - zoom * clamp(scrollY / (hero.offsetHeight * 0.55))})`;
  }
  if (!ink) return;
  // Bölmə kilidli olanda mətn skrolla dolur, son 8% isə dolmuş halda qalır
  const box = story.getBoundingClientRect();
  const room = box.height - vh;
  const text = ink.getBoundingClientRect();
  const done = room > 80
    ? clamp(-box.top / (room * 0.92))
    : clamp((vh * 0.82 - text.top) / (vh * 0.42 + text.height * 0.4));
  const lit = Math.round(done * chars.length);
  chars.forEach((c, i) => c.classList.toggle('on', i < lit));
}
if (!calm) {
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
}

/* Açılış videosu: səhifə tam yüklənəndən sonra arxa planda gətirilir.
   Server hissə-hissə yükləməni vermir, Safari isə onsuz videonu açmır, ona görə fayl bütöv alınır. */
const film = $('.film');
const net = navigator.connection;
if (film && !calm && !net?.saveData && net?.effectiveType !== 'slow-2g') {
  let video = null;
  const visible = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) video?.pause();
    else if (video) video.play().catch(() => {});
    else load();
  });
  async function load() {
    video = document.createElement('video');
    video.muted = video.loop = video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    video.disablePictureInPicture = true;
    try {
      const r = await fetch(matchMedia('(max-width: 760px), (orientation: portrait)').matches ? film.dataset.videoSmall : film.dataset.video, { priority: 'low' });
      if (!r.ok) throw new Error(r.status);
      video.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' }));
      video.addEventListener('playing', () => video.classList.add('on'), { once: true });
      film.append(video);
      if (scrollY < hero.offsetHeight) await video.play();
    } catch { /* video açılmasa, ilk kadr şəkil kimi qalır */ }
  }
  const start = () => (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => visible.observe(hero), { timeout: 2000 });
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
}

/* Xidmət karuseli */
if ($('#rail')) {
  const rail = $('#rail');
  const railBtns = $$('[data-rail]');
  function railState() {
    railBtns[0].disabled = rail.scrollLeft < 8;
    railBtns[1].disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  }
  railBtns.forEach((b) => b.addEventListener('click', () => {
    const step = rail.children.length > 1 ? rail.children[1].offsetLeft - rail.children[0].offsetLeft : 0;
    rail.scrollBy({ left: step * b.dataset.rail, behavior: calm ? 'auto' : 'smooth' });
  }));
  rail.addEventListener('scroll', railState, { passive: true });
  addEventListener('resize', railState);
  railState();
}

/* Instagram paylaşımları */
if ($('#deck')) {
  const slides = $$('.slide');
  const deck = $('#deck');
  const cards = [...deck.children];
  let current = 0;
  function turn(by) {
    current = (current + by + slides.length) % slides.length;
    slides.forEach((s, i) => { s.classList.toggle('on', i === current); s.inert = i !== current; });
    cards.forEach((c, i) => {
      c.dataset.pos = (i - current + cards.length) % cards.length;
      c.tabIndex = i === current ? 0 : -1;
    });
  }
  $$('[data-word]').forEach((b) => b.addEventListener('click', () => turn(Number(b.dataset.word))));
  // Arxadakı posta klik onu önə gətirir, öndəki post Instagram-da açılır
  deck.addEventListener('click', (e) => {
    const i = cards.indexOf(e.target.closest('a'));
    if (i < 0 || i === current) return;
    e.preventDefault();
    turn(i - current);
  });
  let touchX = 0;
  deck.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  deck.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* Suallar: eyni anda bir cavab açıq qalır */
$('#qa')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const open = btn.getAttribute('aria-expanded') !== 'true';
  $$('.q').forEach((q) => {
    const mine = q.contains(btn) && open;
    q.classList.toggle('open', mine);
    $('button', q).setAttribute('aria-expanded', mine);
  });
});

/* Tarixlər: çıxış həmişə girişdən sonra olur */
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const nextDay = (s) => { const d = new Date(`${s}T12:00`); d.setDate(d.getDate() + 1); return iso(d); };
const pretty = (s) => s.split('-').reverse().join('.');
function linkDates(form, changed) {
  const { in: from, out: to } = form.elements;
  from.min = iso(new Date());
  to.min = nextDay(from.min);
  form.addEventListener('change', () => {
    to.min = nextDay(from.value || from.min);
    if (to.value && to.value < to.min) to.value = to.min;
    changed?.();
  });
}

/* Dil seçimi: qonaq eyni bölmədə qalır, səbət və kod brauzerdə saxlandığı üçün itmir */
function likedLang() { try { return localStorage.getItem('neapol-lang'); } catch { return null; } }
$$('.langs a').forEach((a) => a.addEventListener('click', () => {
  try { localStorage.setItem('neapol-lang', a.hreflang); } catch { /* yaddaş bağlıdır */ }
  const here = $$('main > section[id]').findLast((s) => s.getBoundingClientRect().top < innerHeight / 2 && s.getBoundingClientRect().bottom > innerHeight / 2);
  a.hash = here ? here.id : '';
}));

/* Rezervasiya pəncərəsi */
const book = $('#book');
const form = $('#book-form');
const hint = $('#book-hint');
const hintText = hint.textContent;
let question = '';
let edited = false;

function compose() {
  const { in: from, out: to, msg } = form.elements;
  if (!edited) {
    const when = { in: pretty(from.value), out: pretty(to.value) };
    const dates = from.value && to.value ? say(T.dates, when) : from.value ? say(T.date, when) : '';
    // "Premium kottec" cümlənin ortasında kiçik hərflə yazılır, "VIP" olduğu kimi qalır
    const type = form.elements.type.value.replace(/^[A-ZА-Я](?=[a-zа-я])/, (c) => c.toLowerCase());
    msg.value = question ? say(T.ask, { q: question }) : say(T.book, { dates, type });
  }
  $('#send-wa').href = `https://wa.me/${PHONE}?text=${encodeURIComponent(msg.value)}`;
}
function openBook({ type, from, to, ask = '' } = {}) {
  question = ask;
  edited = false;
  hint.textContent = hintText;
  if (type) form.elements.type.value = type;
  if (from !== undefined) {
    form.elements.in.value = from;
    form.elements.out.value = to;
    form.elements.out.min = nextDay(from || form.elements.in.min);
  }
  compose();
  book.showModal();
}
linkDates(form, compose);
form.addEventListener('submit', (e) => e.preventDefault());
form.elements.msg.addEventListener('input', () => { edited = true; compose(); });
form.addEventListener('change', (e) => {
  if (e.target.name === 'msg') return;
  question = '';
  compose();
});
$$('[data-book]').forEach((b) => b.addEventListener('click', () => {
  b.closest('dialog')?.close();
  openBook({ type: b.dataset.book });
}));
book.addEventListener('click', (e) => { if (e.target === book) book.close(); });
$('#send-ig')?.addEventListener('click', async () => {
  const msg = form.elements.msg;
  try {
    await navigator.clipboard.writeText(msg.value);
    hint.textContent = T.copied;
  } catch {
    msg.select();
    hint.textContent = T.copy;
  }
  open(`https://ig.me/m/${DATA.instagram}`, '_blank', 'noopener');
});

/* Otaq fotoları. Pəncərə açılmayınca heç bir foto yüklənmir, böyük fotolar isə yalnız baxılanda gəlir. */
const view = $('#view');
if (view) {
  const strip = $('#view-strip');
  const [back, next] = $$('.view-go', view);
  let cells = [];
  let at = 0;
  let gliding = false;
  let rest;

  const pics = () => $$('img', strip);
  const mark = () => {
    $('#view-count').textContent = `${at + 1} / ${cells.length}`;
    back.disabled = at === 0;
    next.disabled = at === cells.length - 1;
    pics().forEach((p, i) => { if (Math.abs(i - at) < 2 && !p.src) p.src = cells[i].dataset.full; });
  };
  const place = (smooth) => strip.scrollTo({ left: at * strip.clientWidth, behavior: smooth && !calm ? 'smooth' : 'instant' });
  const go = (by) => {
    const to = Math.max(0, Math.min(cells.length - 1, at + by));
    if (to === at) return;
    at = to;
    gliding = true;
    mark();
    place(true);
  };
  const sync = () => {
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    if (i !== at && cells[i]) { at = i; mark(); }
  };
  // Kiçik foto böyüyüb öz yerinə keçir, bağlananda geri qayıdır
  const morph = (from, change, to) => {
    if (calm || !document.startViewTransition) { change(); return; }
    from.style.viewTransitionName = 'shot';
    let end;
    const run = document.startViewTransition(() => {
      from.style.viewTransitionName = '';
      change();
      end = to();
      end.style.viewTransitionName = 'shot';
    });
    run.finished.finally(() => { if (end) end.style.viewTransitionName = ''; });
  };
  const show = (gal, i) => {
    cells = $$('.mosaic button', gal);
    at = i;
    strip.innerHTML = cells.map((c) => {
      const p = $('img', c);
      return `<li><img alt="${esc(p.alt)}" style="--r:${p.getAttribute('width') / p.getAttribute('height')};background-image:url('${esc(p.getAttribute('src'))}')"></li>`;
    }).join('');
    morph(cells[i], () => { view.showModal(); place(); mark(); }, () => pics()[at]);
  };
  const hide = () => {
    const cell = cells[at];
    cell.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    morph(pics()[at], () => { view.close(); cell.focus({ preventScroll: true }); }, () => cell);
  };

  strip.addEventListener('scroll', () => {
    if (!gliding) sync();
    clearTimeout(rest);
    rest = setTimeout(() => { gliding = false; sync(); }, 140);
  }, { passive: true });
  addEventListener('resize', () => { if (view.open) place(); });
  back.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  $('#view-x').addEventListener('click', hide);
  strip.addEventListener('click', (e) => { if (e.target.tagName !== 'IMG') hide(); });
  view.addEventListener('cancel', (e) => { if (e.cancelable) { e.preventDefault(); hide(); } });
  view.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) { e.preventDefault(); go(by); }
  });

  $$('[data-gallery]').forEach((tile) => {
    const gal = document.getElementById(tile.dataset.gallery);
    const buttons = $$('.mosaic button', gal);
    // Barmaq və ya kursor karta çatanda ilk fotolar əvvəlcədən gəlir
    const warm = () => buttons.slice(0, 5).forEach((b) => { $('img', b).loading = 'eager'; });
    ['pointerenter', 'focus'].forEach((e) => tile.addEventListener(e, warm, { once: true }));
    tile.addEventListener('click', () => { gal.showModal(); gal.scrollTop = 0; });
    buttons.forEach((b, i) => b.addEventListener('click', () => show(gal, i)));
    gal.addEventListener('click', (e) => {
      const r = gal.getBoundingClientRect();
      if (e.target === gal && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) gal.close();
    });
  });
}

const stay = $('#stay');
linkDates(stay);
stay.addEventListener('submit', (e) => {
  e.preventDefault();
  openBook({ from: stay.elements.in.value, to: stay.elements.out.value });
});
$('#ask').addEventListener('submit', (e) => {
  e.preventDefault();
  openBook({ ask: e.target.elements.q.value.trim() });
});

/* Menyu və səbət */
if ($('#cart')) {
  const dishes = Object.fromEntries(DATA.menu.map((d) => [d.id, { ...d, name: esc(d.name) }]));
  const tabs = $('#tabs');
  const panel = $('#dishes');
  const cart = $('#cart');
  const pill = $('#cart-pill');
  const cartHint = $('#cart-hint');
  const emptyText = $('#cart-empty').textContent;
  const cartHintText = cartHint.textContent;
  const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const money = (n) => {
    const v = Math.round(n * 100) / 100;
    return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', DATA.sep)} AZN`;
  };
  let basket = {};
  try {
    const saved = JSON.parse(localStorage.getItem('neapol-basket')) || {};
    for (const [id, n] of Object.entries(saved)) if (dishes[id] && n > 0) basket[id] = Math.min(20, Math.floor(n));
  } catch { /* yaddaş bağlıdırsa, səbət sadəcə boş başlayır */ }

  const stepper = (d) => `<div class="step">
    <button type="button" data-add="-1" data-id="${d.id}" aria-label="${say(T.minus, d)}">${icon('minus')}</button>
    <span>${basket[d.id]}</span>
    <button type="button" data-add="1" data-id="${d.id}" aria-label="${say(T.plus, d)}">${icon('plus')}</button></div>`;
  const adder = (d) => basket[d.id] ? stepper(d)
    : `<button class="plus" type="button" data-add="1" data-id="${d.id}" aria-label="${say(T.add, d)}">${icon('plus')}</button>`;

  function openGroup(i) {
    [...tabs.children].forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; });
    [...panel.children].forEach((p, n) => { p.hidden = n !== i; });
    tabs.children[i].focus({ preventScroll: true });
  }
  function drawBasket() {
    const picked = Object.keys(basket).map((id) => dishes[id]);
    const count = picked.reduce((n, d) => n + basket[d.id], 0);
    const total = money(picked.reduce((n, d) => n + basket[d.id] * d.price, 0));
    $('#cart-empty').hidden = count > 0;
    if (count) $('#cart-empty').textContent = emptyText;
    $('#cart-order').hidden = $('#cart-clear').hidden = count === 0;
    $('#cart-total').textContent = total;
    $('#cart-list').innerHTML = picked.map((d) =>
      `<li><span>${d.name}<b>${money(d.price * basket[d.id])}</b></span>${stepper(d)}</li>`).join('');
    $$('[data-slot]').forEach((el) => { el.innerHTML = adder(dishes[el.dataset.slot]); });
    pill.innerHTML = `${say(T.pill, { n: count })} <span>${total}</span>`;
    pillState();
    cartHint.textContent = cartHintText;
    try { localStorage.setItem('neapol-basket', JSON.stringify(basket)); } catch { /* yaddaş bağlıdır */ }
  }
  // Səbətin özü və ya səhifənin sonu görünəndə üzən düymə gizlənir
  const pillOff = new Set();
  function pillState() { pill.hidden = pillOff.size > 0 || !Object.keys(basket).length; }
  const pillWatch = new IntersectionObserver((es) => {
    es.forEach((e) => pillOff[e.isIntersecting ? 'add' : 'delete'](e.target));
    pillState();
  }, { threshold: 0.15 });
  pillWatch.observe(cart);
  pillWatch.observe($('footer'));

  $('#menyu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const { id, add } = b.dataset;
    const area = b.closest('#cart-list') ? '#cart-list' : '#dishes';
    basket[id] = Math.min(20, (basket[id] || 0) + Number(add));
    if (basket[id] <= 0) delete basket[id];
    drawBasket();
    // Düymələr yenidən çəkilir, klaviatura fokusu yerində qalsın
    ($(`${area} [data-id="${id}"][data-add="${add}"]`) || $(`${area} [data-id="${id}"]`) || $('#cart-list button'))?.focus({ preventScroll: true });
  });
  tabs.addEventListener('click', (e) => {
    const i = [...tabs.children].indexOf(e.target.closest('button'));
    if (i >= 0) openGroup(i);
  });
  tabs.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const all = [...tabs.children];
    openGroup((all.indexOf(document.activeElement) + by + all.length) % all.length);
  });
  $('#cart-clear').addEventListener('click', () => { basket = {}; drawBasket(); });
  pill.addEventListener('click', () => cart.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }));

  /* Kottecin kodu: hər kottecin hər ay öz kodu var. Kodu server yoxlayır. */
  const codeInput = $('#cart-code');
  const codeSays = $('#code-says');
  let guest = null; // { room, code }
  let codeRun = 0;
  const plainCode = () => codeInput.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const niceCode = (c) => (c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c);
  async function ask(path, body) {
    if (DATA.preview) throw new Error(T.preview);
    let res;
    try {
      res = await fetch(`/api${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, lang: DATA.lang }) });
    } catch { throw new Error(T.offline); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error((res.status < 500 && data.error) || T.fail), { status: res.status });
    return data;
  }
  function sayCode(text, state = '') {
    codeSays.textContent = text;
    codeSays.dataset.state = state;
    codeInput.setAttribute('aria-invalid', state === 'bad');
    $('#cart-room').hidden = !guest;
    $('#cart-room').textContent = guest ? say(T.room, guest) : '';
  }
  async function checkCode() {
    const run = ++codeRun;
    const code = plainCode();
    guest = null;
    if (code.length < 6) return sayCode(T.codeHelp);
    sayCode(T.codeWait, 'wait');
    try {
      const { room } = await ask('/code', { code });
      if (run !== codeRun) return;
      guest = { room, code };
      try { sessionStorage.setItem('neapol-code', code); } catch { /* yaddaş bağlıdır */ }
      sayCode(T.codeOk, 'ok');
    } catch (e) {
      if (run === codeRun) sayCode(e.message, 'bad');
    }
  }
  codeInput.addEventListener('input', () => {
    if (codeInput.selectionStart === codeInput.value.length) codeInput.value = niceCode(plainCode());
    checkCode();
  });
  // Kartdakı QR kod saytı #kod=... ilə açır
  function codeFromLink() {
    const found = location.hash.match(/^#kod=([0-9a-z-]+)$/i);
    if (!found) return false;
    // Qonaq əvvəl başqa dil seçibsə, kartdakı QR kod da həmin dildə açılır
    const liked = $(`.langs a[hreflang="${likedLang()}"]`);
    if (liked && liked.hreflang !== DATA.lang) { location.replace(liked.pathname + location.hash); return true; }
    $('#menu-langs').hidden = false;
    codeInput.value = found[1];
    codeInput.value = niceCode(plainCode());
    history.replaceState(null, '', `${location.pathname}${location.search}#menyu`);
    const toMenu = () => $('#menyu').scrollIntoView({ behavior: 'instant' });
    toMenu();
    if (document.readyState !== 'complete') addEventListener('load', () => setTimeout(toMenu), { once: true });
    return true;
  }
  if (!codeFromLink()) {
    try { codeInput.value = niceCode(sessionStorage.getItem('neapol-code') || ''); } catch { /* yaddaş bağlıdır */ }
  }
  checkCode();
  addEventListener('hashchange', () => { if (codeFromLink()) checkCode(); });

  cart.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!guest) {
      if (codeSays.dataset.state === 'wait') return;
      if (plainCode().length < 6) sayCode(`${T.codeFirst} ${T.codeHelp}`, 'bad');
      codeInput.focus();
      return;
    }
    const picked = Object.keys(basket);
    const btn = $('button[type="submit"]', cart);
    if (!picked.length || btn.disabled) return;
    btn.disabled = true;
    cartHint.textContent = T.making;
    // Pəncərə klik anında açılmalıdır, sonra açılsa brauzer onu bloklayır
    const win = DATA.preview ? null : open('', '_blank');
    if (win) win.opener = null;
    try {
      const { id, url } = await ask('/order', { code: guest.code, items: picked.map((d) => ({ id: d, n: basket[d] })), note: cart.elements.note.value.trim() });
      if (win) win.location.href = url;
      dispatchEvent(new Event('neapol-order')); // statistika üçün: yalnız fakt, kod və yeməklər yox
      basket = {};
      cart.elements.note.value = '';
      drawBasket();
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = T.doneLink;
      const done = $('#cart-empty');
      done.replaceChildren(say(T.done, { id }), link, '.');
      done.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } catch (err) {
      win?.close();
      cartHint.textContent = err.message;
      if (err.status === 422) { guest = null; sayCode(err.message, 'bad'); }
    }
    btn.disabled = false;
  });
  drawBasket();
}
