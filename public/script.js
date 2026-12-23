// Nömrə, Instagram və yemək siyahısı səhifədən oxunur, admin paneldə dəyişir
const DATA = JSON.parse(document.getElementById('site-data').textContent);
const PHONE = DATA.phone;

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
let queued = false;
function onScroll() {
  queued = false;
  const vh = innerHeight;
  if (scrollY < hero.offsetHeight) {
    photo.style.transform = `scale(${1.16 - 0.16 * clamp(scrollY / (hero.offsetHeight * 0.55))})`;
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

/* Rezervasiya pəncərəsi */
const book = $('#book');
const form = $('#book-form');
const hint = $('#book-hint');
const hintText = hint.textContent;
let question = '';
let edited = false;

function compose() {
  const { type, in: from, out: to, msg } = form.elements;
  if (!edited) {
    const dates = from.value && to.value ? `${pretty(from.value)} - ${pretty(to.value)} tarixləri üçün `
      : from.value ? `${pretty(from.value)} tarixi üçün ` : '';
    msg.value = question
      ? `Salam! ${question}`
      : `Salam! ${dates}${type.value.replace(/^[PS]/, (c) => c.toLowerCase())} ilə maraqlanıram. Boş yer və qiymət barədə məlumat verərdiniz.`;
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
$$('[data-book]').forEach((b) => b.addEventListener('click', () => openBook({ type: b.dataset.book })));
book.addEventListener('click', (e) => { if (e.target === book) book.close(); });
$('#send-ig')?.addEventListener('click', async () => {
  const msg = form.elements.msg;
  try {
    await navigator.clipboard.writeText(msg.value);
    hint.textContent = 'Mesaj kopyalandı. Instagram söhbətinə yapışdırıb göndərin.';
  } catch {
    msg.select();
    hint.textContent = 'Mesajı kopyalayıb Instagram söhbətinə yapışdırın.';
  }
  open(`https://ig.me/m/${DATA.instagram}`, '_blank', 'noopener');
});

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
  const dishes = Object.fromEntries(DATA.menu.map((d) => [d.id, d]));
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
    return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')} AZN`;
  };
  let basket = {};
  try {
    const saved = JSON.parse(localStorage.getItem('neapol-basket')) || {};
    for (const [id, n] of Object.entries(saved)) if (dishes[id] && n > 0) basket[id] = Math.min(20, Math.floor(n));
  } catch { /* yaddaş bağlıdırsa, səbət sadəcə boş başlayır */ }

  const stepper = (d) => `<div class="step">
    <button type="button" data-add="-1" data-id="${d.id}" aria-label="${d.name}: birini çıxar">${icon('minus')}</button>
    <span>${basket[d.id]}</span>
    <button type="button" data-add="1" data-id="${d.id}" aria-label="${d.name}: birini əlavə et">${icon('plus')}</button></div>`;
  const adder = (d) => basket[d.id] ? stepper(d)
    : `<button class="plus" type="button" data-add="1" data-id="${d.id}" aria-label="${d.name}: səbətə at">${icon('plus')}</button>`;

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
    pill.innerHTML = `Səbət: ${count} <span>${total}</span>`;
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
  const CODE_HELP = 'TV-nin yanındakı kartda yazılıb. Kartdakı QR kodu skan etsəniz, özü yazılır.';
  let guest = null; // { room, code }
  let codeRun = 0;
  const plainCode = () => codeInput.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
  const niceCode = (c) => (c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c);
  async function ask(path, body) {
    if (DATA.preview) throw new Error('Önizləmədə sifariş göndərilmir.');
    let res;
    try {
      res = await fetch(`/api${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch { throw new Error('İnternet bağlantısı yoxdur. Yenidən yoxlayın.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Xəta oldu. Yenidən yoxlayın.'), { status: res.status });
    return data;
  }
  function sayCode(text, state = '') {
    codeSays.textContent = text;
    codeSays.dataset.state = state;
    codeInput.setAttribute('aria-invalid', state === 'bad');
    $('#cart-room').hidden = !guest;
    $('#cart-room').textContent = guest ? `Kottec/otaq ${guest.room}` : '';
  }
  async function checkCode() {
    const run = ++codeRun;
    const code = plainCode();
    guest = null;
    if (code.length < 6) return sayCode(CODE_HELP);
    sayCode('Kod yoxlanılır…', 'wait');
    try {
      const { room } = await ask('/code', { code });
      if (run !== codeRun) return;
      guest = { room, code };
      try { sessionStorage.setItem('neapol-code', code); } catch { /* yaddaş bağlıdır */ }
      sayCode('Kod təsdiqləndi.', 'ok');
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
      if (plainCode().length < 6) sayCode(`Əvvəlcə 6 işarəli kodu yazın. ${CODE_HELP}`, 'bad');
      codeInput.focus();
      return;
    }
    const picked = Object.keys(basket);
    const btn = $('button[type="submit"]', cart);
    if (!picked.length || btn.disabled) return;
    btn.disabled = true;
    cartHint.textContent = 'Sifariş hazırlanır…';
    // Pəncərə klik anında açılmalıdır, sonra açılsa brauzer onu bloklayır
    const win = DATA.preview ? null : open('', '_blank');
    if (win) win.opener = null;
    try {
      const { id, url } = await ask('/order', { code: guest.code, items: picked.map((d) => ({ id: d, n: basket[d] })), note: cart.elements.note.value.trim() });
      if (win) win.location.href = url;
      basket = {};
      cart.elements.note.value = '';
      drawBasket();
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'WhatsApp-da göndərin';
      const done = $('#cart-empty');
      done.replaceChildren(`Sifariş №${id} qeydə alındı. Təsdiq üçün mesajı `, link, '.');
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
