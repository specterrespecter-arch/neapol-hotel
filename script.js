const PHONE = '994502129699'; // rezervasiya nömrəsi (WhatsApp)
const INSTAGRAM_DM = 'https://ig.me/m/neapolhotelbaku';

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
const ink = $('[data-ink]');
let chars = [];
if (!calm) {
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
  const box = ink.getBoundingClientRect();
  const done = clamp((vh * 0.82 - box.top) / (vh * 0.42 + box.height * 0.4));
  const lit = Math.round(done * chars.length);
  chars.forEach((c, i) => c.classList.toggle('on', i < lit));
}
if (!calm) {
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
}

/* Xidmət karuseli */
const rail = $('#rail');
const railBtns = $$('[data-rail]');
function railState() {
  railBtns[0].disabled = rail.scrollLeft < 8;
  railBtns[1].disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
}
railBtns.forEach((b) => b.addEventListener('click', () => {
  const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
  rail.scrollBy({ left: step * b.dataset.rail, behavior: calm ? 'auto' : 'smooth' });
}));
rail.addEventListener('scroll', railState, { passive: true });
addEventListener('resize', railState);
railState();

/* Instagram paylaşımları */
const slides = $$('.slide');
let current = 0;
$$('[data-word]').forEach((b) => b.addEventListener('click', () => {
  current = (current + Number(b.dataset.word) + slides.length) % slides.length;
  slides.forEach((s, i) => { s.classList.toggle('on', i === current); s.inert = i !== current; });
}));

/* Suallar: eyni anda bir cavab açıq qalır */
$('#qa').addEventListener('click', (e) => {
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
      : `Salam! ${dates}${type.value.toLocaleLowerCase('az').replace('vip', 'VIP')} ilə maraqlanıram. Boş yer və qiymət barədə məlumat verərdiniz.`;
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
$('#send-ig').addEventListener('click', async () => {
  const msg = form.elements.msg;
  try {
    await navigator.clipboard.writeText(msg.value);
    hint.textContent = 'Mesaj kopyalandı. Instagram söhbətinə yapışdırıb göndərin.';
  } catch {
    msg.select();
    hint.textContent = 'Mesajı kopyalayıb Instagram söhbətinə yapışdırın.';
  }
  open(INSTAGRAM_DM, '_blank', 'noopener');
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
