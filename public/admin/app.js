import { h, icon, iconBtn, toast, confirmBox, when, fill, monthName, niceCode, api, stretch, newSalt } from './ui.js';
import { renderFile } from '/shared/docs.js';
import { homePaths, blogPaths, postPaths, roomPaths, hasPage, livePosts, langsOf, routeError, findRoute } from '/shared/routes.js';
import { money, digits, igHandle, DEFAULT_LOOK } from '/shared/render.js';
import { LANGS, OTHERS, isText, look, walk, gaps, setTranslation, keepTranslations, isDoc } from '/shared/lang.js';
import qrcode from './qrcode.mjs';

const app = document.getElementById('app');
const DRAFT = 'neapol-draft';
const S = { me: null, base: null, baseId: 0, draft: null, info: null, page: '', codes: null, orders: null, preview: innerWidth > 1240, wide: false, lang: 'az', timer: 0 };
const isOwner = () => S.me.role === 'owner';
const get = (path) => path.reduce((o, k) => o?.[k], S.draft);
const put = (path, v) => {
  const o = get(path.slice(0, -1));
  const k = path.at(-1);
  if (typeof v === 'string' && isText(path)) keepTranslations(o, k, v);
  o[k] = v;
  touch();
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const AREAS = { seo: 'SEO', contact: 'Əlaqə', look: 'Görünüş', hero: 'Açılış', about: 'Haqqımızda', types: 'Kateqoriyalar', perks: 'Xidmətlər', menu: 'Menyu', call: 'Rezervasiya', instagram: 'Instagram', faq: 'Suallar', footer: 'Son bölmə', blog: 'Bloq' };
const changed = () => Object.keys(AREAS).filter((k) => !same(S.base[k], S.draft[k]));
const guard = (fn) => async (...a) => {
  try { return await fn(...a); } catch (e) {
    if (e.status === 401 && S.me) { S.me = null; clearInterval(S.timer); login('Vaxt bitdi, yenidən daxil olun.'); } else toast(e.message, { bad: true });
  }
};

/* ---------- Giriş ekranları ---------- */
const wordmark = () => h('img.wordmark', { src: '/assets/img/wordmark.svg', alt: 'Neapol', width: 766, height: 206 });
function gate(title, lead, fields, button, submit) {
  const err = h('p.err', { role: 'alert' });
  const btn = h('button.btn', { type: 'submit' }, button);
  document.title = 'Neapol idarəetmə';
  app.replaceChildren(h('main.gate', null, h('div.gate-in', null, wordmark(), h('h1', null, title), lead && h('p', null, lead),
    h('form', { onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      try { await submit(Object.fromEntries(new FormData(e.target))); } catch (x) { err.textContent = x.message; btn.disabled = false; }
    } }, fields.map(([name, label, type, auto, value]) => h('label.field', null, h('span', null, label), h('input', { name, type, autocomplete: auto, required: true, value: value || '', autocapitalize: 'none', spellcheck: false }))), err, btn))));
  app.querySelector('input')?.focus();
}
function login(note) {
  gate('Panelə giriş', note, [['login', 'Giriş adı', 'text', 'username'], ['password', 'Parol', 'password', 'current-password']], 'Daxil ol', async (f) => {
    const { salt } = await api('POST', '/login/start', { login: f.login });
    await api('POST', '/login', { login: f.login, key: await stretch(f.password, salt) });
    await start();
  });
}
const goodPassword = (a, b) => {
  if (a.length < 10) throw new Error('Parol ən azı 10 işarə olmalıdır.');
  if (a !== b) throw new Error('İki parol eyni deyil.');
};
async function acceptInvite(token) {
  let who;
  try { who = await api('POST', '/invite/check', { token }); } catch (e) { return login(e.message); }
  gate(`Salam, ${who.name}`, 'Panelə girmək üçün giriş adı və parol təyin edin.', [['login', 'Giriş adı', 'text', 'username', who.login], ['a', 'Parol, ən azı 10 işarə', 'password', 'new-password'], ['b', 'Parolu təkrar yazın', 'password', 'new-password']], 'Hesabı yarat', async (f) => {
    goodPassword(f.a, f.b);
    const salt = newSalt();
    await api('POST', '/invite', { token, login: f.login, salt, key: await stretch(f.a, salt) });
    history.replaceState(null, '', '/admin/');
    await start();
  });
}

/* ---------- Forma sahələri ---------- */
function field(path, label, { type = 'text', help, max, rows, placeholder, after } = {}) {
  const v = get(path);
  const count = max && h('span.count');
  const props = {
    value: v ?? '', placeholder, rows,
    oninput: (e) => { put(path, type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value); tally(); after?.(); },
  };
  const el = rows ? h('textarea', props) : h('input', { type, step: type === 'number' ? 'any' : undefined, min: type === 'number' ? 0 : undefined, ...props });
  const tally = () => { if (count) { count.textContent = `${el.value.length} / ${max}`; count.classList.toggle('over', el.value.length > max); } };
  tally();
  return h('label.field', null, h('span.field-top', null, h('span', null, label), count), el, help && h('small', null, help));
}
const toggle = (label, on, set, help) => h('label.toggle', null, h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: (e) => set(e.target.checked) }), h('span', null, label, help && h('small', null, help)));

async function shrink(file, width, crop) {
  if (!file.type.startsWith('image/')) throw new Error('Bu fayl şəkil deyil.');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('Bu şəkil açılmadı. JPG, PNG və ya WebP seçin.'); }
  const w = crop ? crop[0] : Math.min(width, bmp.width);
  const ht = crop ? crop[1] : Math.round((bmp.height * w) / bmp.width);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: ht });
  const k = Math.max(w / bmp.width, ht / bmp.height);
  c.getContext('2d').drawImage(bmp, (w - bmp.width * k) / 2, (ht - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
  const blobOf = (t, q) => new Promise((r) => { c.toBlob(r, t, q); });
  let blob = crop ? null : await blobOf('image/webp', 0.82);
  if (!blob || blob.type !== 'image/webp') blob = await blobOf('image/jpeg', 0.85);
  return { blob, w, h: ht };
}
// Yüklənən faylın adı: şəklin təsviri, yoxdursa yanındakı ad, o da yoxdursa faylın öz adı
const mediaName = (path, p, f) => { const o = get(path.slice(0, -1)) || {}; return slug(p?.alt || o.name || o.title || o.quote || f.name.replace(/\.\w+$/, '')); };
function picture(path, { alt = false, credit = false, width = 1600, crop, small, label = 'Şəkli dəyiş' } = {}) {
  const box = h('div.pic'), by = h('div');
  const drawBy = () => credit && by.replaceChildren(field([...path, 'credit'], 'Fotonun müəllifi', { help: 'Başqasının fotosudursa, adı və lisenziyanı yazın. Şəklin altında görünür.' }));
  const draw = () => {
    const p = get(path);
    const file = h('input', { type: 'file', accept: 'image/*', class: 'sr', onchange: guard(async () => {
      if (!file.files[0]) return;
      box.classList.add('busy');
      try {
        const big = await shrink(file.files[0], width, crop);
        const to = `/media?name=${mediaName(path, p, file.files[0])}`;
        const { src } = await api('POST', to, big.blob);
        const next = { ...p, src, w: big.w, h: big.h };
        if (small) next.small = (await api('POST', to, (await shrink(file.files[0], small, crop && [small, Math.round((small * crop[1]) / crop[0])])).blob)).src;
        // Köhnə müəllifin adı yeni şəklin altında qalmasın
        delete next.credit; if (next.tr) next.tr = Object.fromEntries(Object.entries(next.tr).map(([l, { credit: _, ...t }]) => { if (t.was) { const { credit: _w, ...was } = t.was; t.was = was; } return [l, t]; }));
        put(path, next); drawBy();
      } finally { box.classList.remove('busy'); draw(); }
    }) });
    box.replaceChildren(p?.src ? h('img', { src: `/${p.src}`, alt: '', loading: 'lazy' }) : h('div.pic-none', null, 'Şəkil yoxdur'), h('label.btn.quiet.small', null, label, file));
  };
  draw(); drawBy();
  return h('div.pic-field', null, box, alt && field([...path, 'alt'], 'Şəklin təsviri', { help: 'Google və ekran oxuyan proqramlar üçün: şəkildə nə var?' }), credit && by);
}
/* Sıralana bilən siyahı */
function list(path, { name, fields, make, min = 0, max = 30, add }) {
  const box = h('div.items');
  const draw = (openAt = -1) => {
    const all = get(path) || [];
    const move = (i, by) => { const n = [...all]; [n[i], n[i + by]] = [n[i + by], n[i]]; put(path, n); draw(); };
    box.replaceChildren(...all.map((it, i) => h('details.item', { open: i === openAt },
      h('summary', null, icon('down'), h('span', null, name(it) || 'Adsız')),
      h('div.item-body', null, fields([...path, i]),
        h('div.item-foot', null,
          h('button.btn.quiet.small', { type: 'button', disabled: !i, onclick: () => move(i, -1) }, 'Yuxarı'),
          h('button.btn.quiet.small', { type: 'button', disabled: i === all.length - 1, onclick: () => move(i, 1) }, 'Aşağı'),
          all.length > min && h('button.btn.quiet.small.red', { type: 'button', onclick: () => {
            put(path, all.filter((_, n) => n !== i)); draw();
            toast(`"${name(it) || 'Adsız'}" silindi.`, { action: 'Geri qaytar', run: () => { const n = [...get(path)]; n.splice(i, 0, it); put(path, n); draw(); } });
          } }, 'Sil'))))),
    ...(make && all.length < max ? [h('button.btn.quiet', { type: 'button', onclick: () => { put(path, [...all, make()]); draw(all.length); } }, icon('plus'), add)] : []));
  };
  draw();
  return box;
}
const block = (title, ...kids) => h('section.block', null, title && h('h2', null, title), ...kids);
const pair = (...kids) => h('div.pair', null, ...kids);
const TWO_LINES = 'Hər sətir saytda da ayrı sətirdə görünür.';

/* ---------- Tərcümə ----------
   Rus və ya ingilis dili seçiləndə səhifədə yalnız tərcümə olunan mətnlər qalır: üstdə Azərbaycan mətni, altda tərcüməsi. */
const LABELS = { title: 'Başlıq', text: 'Mətn', booking: 'Rezervasiya formasında ad', badge: 'Sağdakı qeyd', lead: 'Yanındakı cümlə', name: 'Ad', about: 'Tərkibi', place: 'Yer', km: 'Məsafə', quote: 'Böyük cümlə', q: 'Sual', a: 'Cavab', alt: 'Şəklin təsviri', credit: 'Fotonun müəllifi', description: 'Google təsviri', shareTitle: 'Link paylaşılanda başlıq', shareText: 'Link paylaşılanda mətn', address: 'Ünvan', city: 'Şəhər', body: 'Mətn' };
const LIMITS = { 'seo.title': 65, 'seo.description': 165, 'about.text': 260 };
const needs = (lang, areas) => gaps(S.draft, lang).filter((p) => !areas || areas.includes(p[0])).length;
function langBar(areas, redraw) {
  const bar = h('div.langbar', { role: 'group', 'aria-label': 'Hansı dili redaktə edirsiniz' });
  const draw = () => fill(bar, Object.entries(LANGS).map(([l, { name }]) => {
    const n = l === 'az' ? 0 : needs(l, areas());
    return h('button', { type: 'button', 'aria-pressed': String(S.lang === l), onclick: () => { S.lang = l; redraw(); drawFrame(); } }, name, n > 0 && h('b', { title: `${n} mətnin tərcüməsi lazımdır` }, String(n)));
  }));
  draw();
  bar.addEventListener('redraw', draw);
  return bar;
}
function translationField(o, key, path) {
  const lang = S.lang;
  const az = o[key];
  const max = LIMITS[path.join('.')];
  const count = max && h('span.count');
  const state = h('p.tr-state', { role: 'status' });
  const long = az.includes('\n') || az.length > 70;
  const article = key === 'body';
  const el = h(long ? 'textarea' : 'input', { value: look(o, key, lang).text, lang, rows: article ? 22 : long ? Math.min(6, Math.max(2, az.split('\n').length, Math.ceil(az.length / 60))) : undefined, oninput: () => { setTranslation(o, key, lang, el.value); tell(); touch(); } });
  const tell = () => {
    const now = look(o, key, lang);
    if (count) { count.textContent = `${el.value.length} / ${max}`; count.classList.toggle('over', el.value.length > max); }
    fill(state, now.state === 'none' && (path[0] === 'blog' && path[1] === 'posts' ? 'Tərcümə yoxdur. Başlıq, təsvir və mətn tərcümə olunana qədər yazı bu dildə saytda çıxmır.' : 'Tərcümə yoxdur, saytda Azərbaycan mətni görünür.'),
      now.state === 'old' && ['Azərbaycan mətni sonradan dəyişib. Tərcüməni düzəldin, o vaxta qədər saytda ', isDoc(o) ? 'köhnə tərcümə qalır. ' : 'Azərbaycan mətni görünür. ', h('button.btn.quiet.small', { type: 'button', onclick: () => { setTranslation(o, key, lang, el.value); tell(); touch(); } }, 'Tərcümə düzgündür')]);
    state.hidden = now.state === 'ok';
    document.querySelector('.langbar')?.dispatchEvent(new Event('redraw'));
  };
  tell();
  return h('div.tr-field', null, h('label.field', null, h('span.field-top', null, h('span', null, LABELS[key]), count), article ? h('details.tr-az', { lang: 'az' }, h('summary', null, 'Azərbaycan mətni'), az) : h('span.tr-az', { lang: 'az' }, az), el), state);
}
function translatePage(areas) {
  const groups = new Map();
  for (const area of areas) walk(S.draft[area], (o, k, p) => {
    if (!o[k].trim()) return;
    // Şəklin təsviri aid olduğu yeməyin və ya kartın yanında göstərilir
    const at = k === 'alt' || k === 'credit' ? p.slice(0, -2) : p.slice(0, -1);
    const id = at.join('.');
    if (!groups.has(id)) groups.set(id, { owner: get(at), at, fields: [] });
    groups.get(id).fields.push(translationField(o, k, p));
  }, [area]);
  return [...groups.values()].map(({ owner, at, fields }) => {
    const inList = typeof at.at(-1) === 'number';
    return h('section.tr-group', { class: inList ? 'card-item' : '' }, inList && h('h3', null, owner.title || owner.name || owner.q || owner.quote || owner.place || 'Adsız'), fields);
  });
}
// Səhifənin üstünə dil seçimini qoyur və seçilən dilə görə ya adi redaktoru, ya da tərcüməni göstərir
function inLangs(areas, build) {
  const body = h('div.lang-body');
  const draw = () => {
    const kids = S.lang === 'az' ? [build()].flat() : translatePage(areas());
    fill(body, kids.length ? kids : h('p.empty', null, 'Burada tərcümə olunan mətn yoxdur.'));
    bar.dispatchEvent(new Event('redraw'));
  };
  const bar = langBar(areas, draw);
  draw();
  return [bar, body];
}

/* ---------- Səhifələr ---------- */
const newImage = () => ({ src: '', alt: '', w: 0, h: 0 });
const TEXT_TABS = {
  hero: ['Açılış', 'top', () => [field(['hero', 'title'], 'Əsas cümlə', { rows: 2, help: TWO_LINES }), S.draft.hero.video && toggle('Açılışda video göstər', S.draft.hero.video.on !== false, (v) => put(['hero', 'video', 'on'], v), 'Söndürsəniz, videonun yerinə aşağıdakı şəkil görünür.'), h('h3', null, 'Açılış şəkli'), picture(['hero', 'image'], { alt: true, width: 2400, small: 1200 })]],
  about: ['Haqqımızda', 'haqqimizda', () => [field(['about', 'text'], 'Skrolla dolan mətn', { rows: 6, max: 260, help: 'Uzun mətn telefonda ekrana sığmaya bilər.' })]],
  types: ['Kateqoriyalar', 'kotteclar', () => [field(['types', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), list(['types', 'items'], { name: (t) => t.title, min: 3, max: 3, fields: (p) => [field([...p, 'title'], 'Ad'), field([...p, 'text'], 'Qısa təsvir'), field([...p, 'booking'], 'Rezervasiya formasında ad', { help: 'Qonağın mesajında bu ad yazılır.' }), picture([...p, 'image'], { alt: true }), S.draft.types.items[p[2]].page && h('details.sub', null, h('summary', null, 'Ayrıca səhifəsi'), h('p.lead', null, 'Google-da bu kateqoriyanı axtaranlar bu səhifəyə gəlir.'), slugFields(p, () => roomPaths(get(p))), field([...p, 'page', 'title'], 'Başlıq', { max: 48 }), field([...p, 'page', 'description'], 'Google təsviri', { rows: 3, max: 165 }), field([...p, 'page', 'body'], 'Mətn', { rows: 16 }), markHelp()), h('h3', null, 'Otağın fotoları'), h('p.lead', null, 'Foto əlavə etsəniz, qonaq karta toxunanda fotolar açılır. Foto yoxdursa, birbaşa rezervasiya açılır.'), list([...p, 'gallery'], { name: (t) => t.image?.alt, max: 30, add: 'Foto əlavə et', make: () => ({ image: newImage() }), fields: (g) => picture([...g, 'image'], { alt: true, width: 1080, small: 540 }) })] })]],
  perks: ['Xidmətlər', 'xidmatlar', () => [field(['perks', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), list(['perks', 'items'], { name: (t) => t.title, min: 1, max: 12, add: 'Xidmət əlavə et', make: () => ({ title: '', badge: '', text: '', image: newImage() }), fields: (p) => [pair(field([...p, 'title'], 'Ad'), field([...p, 'badge'], 'Sağdakı qeyd', { placeholder: '7/24' })), field([...p, 'text'], 'Təsvir'), picture([...p, 'image'], { alt: true, width: 1200 })] })]],
  call: ['Rezervasiya', '.call', () => [field(['call', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), field(['call', 'text'], 'Mətn', { rows: 2 }), h('h3', null, 'Yaxınlıqdakı yerlər'), list(['call', 'near'], { name: (t) => `${t.place} ${t.km}`, max: 10, add: 'Yer əlavə et', make: () => ({ place: '', km: '' }), fields: (p) => pair(field([...p, 'place'], 'Yer'), field([...p, 'km'], 'Məsafə', { placeholder: '14 km' })) }), h('h3', null, 'Axan şəkillər'), list(['call', 'gallery'], { name: (t) => t.image?.alt || `Şəkil ${get(['call', 'gallery']).indexOf(t) + 1}`, min: 4, max: 12, add: 'Şəkil əlavə et', make: () => ({ image: newImage() }), fields: (p) => picture([...p, 'image'], { alt: true, width: 1000 }) })]],
  instagram: ['Instagram', 'instagram', () => [h('p.lead', null, 'Hər kart bir Instagram paylaşımına aparır.'), list(['instagram', 'posts'], { name: (t) => t.quote, min: 1, max: 10, add: 'Paylaşım əlavə et', make: () => ({ url: '', quote: '', text: '', image: newImage() }), fields: (p) => [field([...p, 'url'], 'Paylaşımın linki', { type: 'url', placeholder: 'https://www.instagram.com/p/...' }), field([...p, 'quote'], 'Böyük cümlə', { rows: 2 }), field([...p, 'text'], 'Kiçik mətn', { rows: 2 }), picture([...p, 'image'], { alt: true, width: 1100 })] })]],
  faq: ['Suallar', 'suallar', () => [field(['faq', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), list(['faq', 'items'], { name: (t) => t.q, min: 1, max: 20, add: 'Sual əlavə et', make: () => ({ q: '', a: '' }), fields: (p) => [field([...p, 'q'], 'Sual'), field([...p, 'a'], 'Cavab', { rows: 4, help: 'Keçid belə yazılır: [menyudan](#menyu)' })] }), h('h3', null, 'Yandakı şəkil'), picture(['faq', 'image'], { alt: true })]],
  footer: ['Son bölmə', '.foot', () => [field(['footer', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), field(['footer', 'text'], 'Mətn', { rows: 2 }), h('h3', null, 'Arxa fon şəkli'), picture(['footer', 'image'], { alt: true, width: 2000 })]],
};
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[əı]/g, (c) => ({ ə: 'e', ı: 'i' }[c])).replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');
const freshId = (name) => { const used = new Set(S.draft.menu.groups.flatMap((g) => g.items).map((d) => d.id)); const b = slug(name).slice(0, 24) || 'yemek'; let n = b; for (let i = 2; used.has(n); i++) n = `${b}-${i}`; return n; };

const menuPage = () => inLangs(() => ['menu'], menuEditor);
function menuEditor() {
  const M = ['menu', 'groups'];
  const body = h('div');
  let at = Math.min(S.group || 0, S.draft.menu.groups.length - 1);
  const draw = (focusLast) => {
    S.group = at;
    const groups = get(M);
    const g = groups[at];
    const items = [...M, at, 'items'];
    const move = (i, by) => { const n = [...g.items]; [n[i], n[i + by]] = [n[i + by], n[i]]; put(items, n); draw(); };
    fill(body,
      h('div.tabs', { role: 'tablist' }, groups.map((x, i) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === at), onclick: () => { at = i; draw(); } }, x.title || 'Adsız bölmə')),
        groups.length < 10 && h('button.add', { type: 'button', onclick: () => { put(M, [...groups, { title: 'Yeni bölmə', items: [] }]); at = groups.length; draw(); } }, icon('plus'), 'Bölmə')),
      h('div.group-head', null, field([...M, at, 'title'], 'Bölmənin adı', { after: () => { body.querySelector('[aria-selected="true"]').textContent = g.title || 'Adsız bölmə'; } }),
        iconBtn('up', 'Bölməni sola çək', () => { const n = [...groups]; [n[at], n[at - 1]] = [n[at - 1], n[at]]; at--; put(M, n); draw(); }, { disabled: !at, class: 'left' }),
        iconBtn('down', 'Bölməni sağa çək', () => { const n = [...groups]; [n[at], n[at + 1]] = [n[at + 1], n[at]]; at++; put(M, n); draw(); }, { disabled: at === groups.length - 1, class: 'left' }),
        iconBtn('trash', 'Bölməni sil', async () => {
          if (g.items.length && !await confirmBox(`"${g.title}" silinsin?`, `Bölmədəki ${g.items.length} yemək də silinəcək. Dərc etməyənə qədər sayt dəyişmir.`, 'Sil', { danger: true })) return;
          put(M, groups.filter((_, i) => i !== at)); at = Math.max(0, at - 1); draw();
        }, { disabled: groups.length === 1 })),
      h('ul.dish-list', null, g.items.map((d, i) => {
        const p = [...items, i];
        const row = h('li', { class: d.off ? 'off' : '' },
          picture([...p, 'image'], { width: 900, label: 'Şəkil' }),
          h('div.dish-main', null, h('div.dish-top', null, field([...p, 'name'], 'Ad'), field([...p, 'price'], 'Qiymət, AZN', { type: 'number' })), field([...p, 'about'], 'Tərkibi'), field([...p, 'image', 'alt'], 'Şəklin təsviri')),
          h('div.dish-side', null, toggle('Var', !d.off, (v) => { put([...p, 'off'], !v); row.classList.toggle('off', !v); }),
            h('div.row', null, iconBtn('up', 'Yuxarı', () => move(i, -1), { disabled: !i }), iconBtn('down', 'Aşağı', () => move(i, 1), { disabled: i === g.items.length - 1 }),
              iconBtn('trash', 'Sil', () => { put(items, g.items.filter((_, n) => n !== i)); draw(); toast(`"${d.name}" silindi.`, { action: 'Geri qaytar', run: () => { const n = [...get(items)]; n.splice(i, 0, d); put(items, n); draw(); } }); }))));
        return row;
      })),
      !g.items.length && h('p.empty', null, 'Bu bölmədə hələ yemək yoxdur.'),
      h('button.btn.quiet', { type: 'button', onclick: () => { put(items, [...g.items, { id: freshId(`y-${Date.now().toString(36)}`), name: '', about: '', price: 0, off: false, image: newImage() }]); draw(true); } }, icon('plus'), 'Yemək əlavə et'));
    if (focusLast) { const f = body.querySelector('.dish-list li:last-child .dish-main input'); f?.scrollIntoView({ block: 'center' }); f?.focus(); }
  };
  draw();
  return [
    S.draft.menu.sample && h('div.notice', null, icon('warn'), h('p', null, 'Bu yeməklər və qiymətlər nümunədir, amma qonaqlar onları real sayır.'), h('button.btn.small', { type: 'button', onclick: (e) => { put(['menu', 'sample'], false); e.target.closest('.notice').remove(); } }, 'Artıq real menyudur')),
    body,
    block('Menyu bölməsinin başlığı', field(['menu', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), field(['menu', 'lead'], 'Yanındakı cümlə')),
  ];
}
function textPage() {
  const body = h('div.stack');
  const tabs = h('div.tabs', { role: 'tablist' });
  const draw = (k) => {
    S.textTab = k;
    tabs.replaceChildren(...Object.entries(TEXT_TABS).map(([n, [t]]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(n === k), onclick: () => draw(n) }, t)));
    fill(body, inLangs(() => [k], TEXT_TABS[k][2]));
    jump(TEXT_TABS[k][1]);
  };
  draw(S.textTab || 'hero');
  return [tabs, body];
}
const contactPage = () => inLangs(() => ['contact'], () => [
  block('Telefon və mesaj', field(['contact', 'whatsapp'], 'WhatsApp nömrəsi', { type: 'tel', help: 'Rezervasiya və yemək sifarişləri bu nömrəyə gedir.' }), pair(field(['contact', 'phones', 0], 'Əsas telefon', { type: 'tel' }), field(['contact', 'phones', 1], 'İkinci telefon', { type: 'tel' })), field(['contact', 'email'], 'E-mail', { type: 'email', help: 'Boş qalsa, saytda görünmür.' })),
  block('Sosial şəbəkələr', field(['contact', 'instagram'], 'Instagram adı', { placeholder: 'neapolhotelbaku' }), field(['contact', 'facebook'], 'Facebook linki', { type: 'url' })),
  block('Ünvan', field(['contact', 'address'], 'Ünvan'), field(['contact', 'city'], 'Şəhər'), pair(field(['contact', 'lat'], 'Enlik'), field(['contact', 'lng'], 'Uzunluq')), h('p.lead', null, 'Koordinatlar xəritə keçidi və Google üçündür.')),
  block('Qaydalar', pair(field(['contact', 'checkin'], 'Giriş saatı', { type: 'time' }), field(['contact', 'checkout'], 'Çıxış saatı', { type: 'time' })),
    h('label.field', null, h('span', null, 'Ulduz sayı'), h('select', { onchange: (e) => put(['contact', 'stars'], +e.target.value) }, [0, 1, 2, 3, 4, 5].map((n) => h('option', { value: n, selected: n === +S.draft.contact.stars }, n ? `${n} ulduz` : 'Göstərmə')))),
    toggle('Ev heyvanı qəbul olunur', S.draft.contact.pets, (v) => put(['contact', 'pets'], v)), h('p.lead', null, 'Bu məlumat Google-a gedir. Suallar bölməsindəki cavabı da ayrıca dəyişin.')),
]);

/* ---------- Bloq ---------- */
const markHelp = () => h('details.sub', null, h('summary', null, 'Mətn necə yazılır'), h('ul.marks', null, [['## Başlıq', 'bölmənin başlığı'], ['### Kiçik başlıq', 'bölmənin içində'], ['**söz**', 'qalın yazı'], ['[söz](/vip-kottec/)', 'keçid'], ['- sətir', 'siyahı'], ['1. sətir', 'nömrəli siyahı'], ['> cümlə', 'ayrıca qeyd'], ['| A | B |', 'cədvəl, hər sətir yeni sətirdə'], ['![təsvir](https://ünvan) Foto: ad', 'şəkil və altında müəllifi']].map(([a, b]) => h('li', null, h('code', null, a), b))), h('p.lead', null, 'Hissələrin arasında bir boş sətir buraxın.'));
// Ünvan hər dildə ayrıdır. Dərc olunandan sonra dəyişəndə köhnə link işləmir
function slugFields(p, paths) {
  const lines = Object.keys(LANGS).map((l) => {
    const out = h('small.mono');
    const say = () => { out.textContent = `${S.draft.seo.url.replace(/\/+$/, '')}/${paths()[l]}`; };
    const f = field([...p, 'slugs', l], `Ünvan, ${LANGS[l].name.toLowerCase().replace('i̇', 'i')}`, { after: say });
    say(); f.append(out);
    return f;
  });
  return h('div.stack', null, lines, h('small', null, 'Yalnız kiçik latın hərfi, rəqəm və tire. Səhifə Google-a düşəndən sonra ünvanı dəyişməyin, köhnə linklər itir.'));
}
const bakuDay = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const blogPage = () => inLangs(() => ['blog'], blogEditor);
function blogEditor() {
  if (!S.draft.blog) S.draft.blog = { title: 'Bloq', lead: '', posts: [] };
  const P = ['blog', 'posts'];
  const box = h('div.stack');
  const open = (i) => { S.post = i; draw(); drawFrame(); scrollTo(0, 0); };
  const listView = () => {
    const posts = get(P);
    return [
      h('div.bar', null, h('button.btn', { type: 'button', onclick: () => {
        put(P, [{ slugs: { az: '', ru: '', en: '' }, title: '', description: '', body: '', date: bakuDay(), updated: '', on: false, image: newImage() }, ...posts]); open(0);
      } }, icon('plus'), 'Yazı əlavə et')),
      posts.length ? h('ul.log', null, posts.map((p, i) => h('li', null, h('div', null, h('strong', null, p.title || 'Adsız yazı'), h('p', null, `${p.date}${p.on === false ? ', gizlidir' : ''}${Object.keys(LANGS).filter((l) => !langsOf(p).includes(l)).map((l) => `, ${{ ru: 'rusca', en: 'ingiliscə' }[l]} yoxdur`).join('')}`)),
        h('div.row', null, h('button.btn.quiet.small', { type: 'button', onclick: () => open(i) }, 'Aç'), iconBtn('trash', `${p.title || 'Adsız yazı'}: sil`, () => {
          put(P, posts.filter((_, n) => n !== i)); draw();
          toast(`"${p.title || 'Adsız yazı'}" silindi.`, { action: 'Geri qaytar', run: () => { const n = [...get(P)]; n.splice(i, 0, p); put(P, n); draw(); } });
        }))))) : h('p.empty', null, 'Hələ yazı yoxdur.'),
      block('Bloqun başlığı', field(['blog', 'title'], 'Başlıq', { rows: 2, help: TWO_LINES }), field(['blog', 'lead'], 'Giriş cümləsi', { rows: 3, max: 165, help: 'Google-da bloqun təsviri kimi də görünür.' })),
    ];
  };
  const postView = (i) => {
    const p = [...P, i];
    const post = get(p);
    const slugs = h('div');
    const drawSlugs = () => slugs.replaceChildren(slugFields(p, () => postPaths(get(p))));
    let own = !!post.slugs.az;
    drawSlugs();
    return [
      h('button.btn.quiet.small', { type: 'button', onclick: () => open(-1) }, 'Bütün yazılar'),
      toggle('Saytda görünsün', post.on !== false, (v) => put([...p, 'on'], v), 'Hazır olana qədər söndürün.'),
      field([...p, 'title'], 'Başlıq', { max: 60, after: () => { if (!own) { post.slugs.az = slug(get([...p, 'title'])); drawSlugs(); } } }),
      field([...p, 'description'], 'Qısa təsvir', { rows: 3, max: 165, help: 'Google-da və başlığın altında görünür. Oxucu bu yazıdan nə öyrənəcək?' }),
      field([...p, 'body'], 'Mətn', { rows: 24 }), markHelp(),
      h('h3', null, 'Şəkil'), picture([...p, 'image'], { alt: true, credit: true, crop: [1200, 630], small: 800 }),
      pair(field([...p, 'date'], 'Tarix', { type: 'date' }), field([...p, 'updated'], 'Yenilənmə tarixi', { type: 'date', help: 'Mətni ciddi dəyişəndə yazın.' })),
      h('h3', null, 'Ünvan'), slugs,
    ];
  };
  const draw = () => fill(box, get(P)[S.post] ? postView(S.post) : listView());
  draw();
  return box;
}

/* SEO yoxlaması */
function audit() {
  const { seo, contact, look } = S.draft;
  const noAlt = [{ image: seo.image }, S.draft.footer, ...S.draft.types.items, ...S.draft.call.gallery, ...S.draft.menu.groups.flatMap((g) => g.items).filter((d) => d.image?.src), ...S.draft.perks.items, ...S.draft.types.items.flatMap((t) => t.gallery || []), ...S.draft.instagram.posts, ...livePosts(S.draft), S.draft.faq, S.draft.hero].filter((x) => !x.image?.alt?.trim()).length;
  const t = seo.title.length, d = seo.description.length;
  return [
    [t >= 30 && t <= 65, `Səhifə başlığı ${t} işarədir`, 'Google 30-65 işarəni tam göstərir.'],
    [d >= 90 && d <= 165, `Təsvir ${d} işarədir`, 'Google 90-165 işarəni tam göstərir.'],
    [/bakı|sumqayıt/i.test(seo.title) && /hotel|otel|kottec/i.test(seo.title), 'Başlıqda yer və xidmət adı', 'Axtarılan sözlər başlıqda olmalıdır: "Bakı", "kottec", "hotel".'],
    [seo.index, 'Sayt axtarışa açıqdır', 'Bağlı olsa, Google saytı göstərmir.'],
    [!noAlt, noAlt ? `${noAlt} şəklin təsviri yoxdur` : 'Şəkillərin təsviri var', 'Təsvirlər "Səhifə mətnləri", "Menyu" və "Bloq" bölmələrində, şəklin altında yazılır.'],
    [!routeError(S.draft), routeError(S.draft) || 'Səhifə ünvanları düzgündür', 'Bunu düzəltməsəniz, dərc alınmayacaq.'],
    [S.draft.types.items.every(hasPage), 'Hər kateqoriyanın ayrıca səhifəsi var', '"Səhifə mətnləri" bölməsində kateqoriyanı açıb "Ayrıca səhifəsi" hissəsini doldurun.'],
    [livePosts(S.draft).length >= 3, `Bloqda ${livePosts(S.draft).length} yazı var`, 'Bir neçə faydalı yazı saytın axtarışda görünməsinə kömək edir.'],
    ...OTHERS.map((l) => { const n = needs(l); return [!n, n ? `${LANGS[l].name} dilində ${n} mətnin tərcüməsi lazımdır` : `${LANGS[l].name} dili tamdır`, 'Mətni olan səhifədə yuxarıdan dili seçin. Tərcümə olmayan yerdə Azərbaycan mətni görünür.']; }),
    [!!seo.image.src, 'Paylaşım şəkli', 'Link WhatsApp və Instagram-da göndəriləndə görünür.'],
    [!!(contact.address && contact.lat && contact.lng), 'Ünvan və koordinatlar', 'Xəritə və yerli axtarış üçün lazımdır.'],
    [!!seo.ga, 'Google Analytics', 'Neçə nəfərin gəldiyini və WhatsApp düyməsini basdığını görmək üçün ID-ni aşağıda yazın.'],
    [look.sections.faq && look.sections.types, 'Əsas bölmələr açıqdır', 'Kateqoriyalar və suallar axtarış üçün ən dolu bölmələrdir.'],
  ];
}
const checks = (rows) => h('ul.checks', null, rows.map(([ok, t, why]) => h('li', { class: ok ? 'ok' : 'warn' }, icon(ok ? 'ok' : 'warn'), h('div', null, h('strong', null, t), !ok && h('p', null, why)))));
const seoPage = () => inLangs(() => ['seo'], seoEditor);
function seoEditor() {
  const g = h('div.google');
  const share = h('div.share');
  const marks = h('div');
  const draw = () => {
    const { seo } = S.draft;
    const cut = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')} ...` : s);
    const host = seo.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    g.replaceChildren(h('div.g-site', null, h('img', { src: '/assets/img/favicon.svg', alt: '', width: 26, height: 26 }), h('div', null, h('span', null, seo.name), h('small', null, seo.url))), h('div.g-title', null, cut(seo.title, 62)), h('p', null, cut(seo.description, 158)));
    share.replaceChildren(h('img', { src: `/${seo.image.src}`, alt: '' }), h('div', null, h('small', null, host), h('strong', null, seo.shareTitle || seo.title), h('p', null, seo.shareText || seo.description)));
    marks.replaceChildren(checks(audit()));
  };
  draw();
  const f = (k, label, o) => field(['seo', k], label, { ...o, after: draw });
  const img = picture(['seo', 'image'], { alt: true, crop: [1200, 630], label: 'Paylaşım şəklini dəyiş' });
  img.addEventListener('change', () => setTimeout(draw, 3000));
  return [
    block('Google-da görünüş', g, f('title', 'Səhifə başlığı', { max: 65 }), f('description', 'Təsvir', { rows: 3, max: 165 })),
    block('Yoxlama', marks),
    block('Link paylaşılanda', share, f('shareTitle', 'Başlıq'), f('shareText', 'Mətn', { rows: 2 }), img, h('p.lead', null, 'Şəkil 1200 x 630 ölçüsünə kəsilir.')),
    block('Texniki', f('name', 'Hotelin rəsmi adı'), f('url', 'Saytın ünvanı', { type: 'url', help: 'Domen dəyişməsə, buna toxunmayın.' }),
      f('google', 'Google Search Console kodu', { help: 'Domen artıq DNS qeydi ilə təsdiqlənib, burası boş qala bilər.' }), f('ga', 'Google Analytics ID', { placeholder: 'G-XXXXXXXXXX' }),
      toggle('Axtarış sistemlərinə açıq', S.draft.seo.index, (v) => { put(['seo', 'index'], v); draw(); }, 'Söndürsəniz, sayt Google-dan çıxacaq.'),
      h('p.lead', null, 'Hotel məlumatı (schema.org), sitemap.xml və robots.txt hər dərcdə özü yenilənir.')),
  ];
}
function contrast(a, b) {
  const L = (x) => { const c = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
function lookPage() {
  const warn = h('p.lead');
  const draw = () => { const k = contrast(S.draft.look.gold, S.draft.look.night); warn.textContent = k < 4.5 ? 'Bu iki rəng bir-birinə yaxındır, düymələrdəki yazı çətin oxunacaq.' : 'Rənglər düymələrdə yaxşı oxunur.'; warn.classList.toggle('red', k < 4.5); };
  const color = (k, label) => h('label.color', null, h('input', { type: 'color', value: S.draft.look[k], oninput: (e) => { put(['look', k], e.target.value); draw(); } }), h('span', null, label));
  draw();
  return [
    block('Bölmələr', h('p.lead', null, 'Söndürülən bölmə saytdan və yuxarıdakı menyudan çıxır, mətni isə burada qalır.'), Object.keys(S.draft.look.sections).map((k) => toggle(AREAS[k], S.draft.look.sections[k], (v) => put(['look', 'sections', k], v)))),
    block('Rənglər', h('div.colors', null, color('gold', 'Qızılı: düymələr'), color('night', 'Tünd yaşıl: fon və yazı')), warn, h('button.btn.quiet.small', { type: 'button', onclick: () => { put(['look'], { ...S.draft.look, ...DEFAULT_LOOK }); show('gorunus'); } }, 'Loqonun rənglərinə qaytar')),
  ];
}

/* Sifarişlər */
const STATUS = { new: 'Yeni', accepted: 'Qəbul edilib', done: 'Çatdırılıb', cancelled: 'Ləğv edilib' };
const setStatus = (o, status) => guard(async () => { Object.assign(o, await api('POST', `/orders/${o.id}`, { status })); const d = await api('GET', '/orders'); S.orders.today = d.today; badge(); show(S.page); })();
const orderCard = (o) => h('li.order', { class: o.status },
  h('div.order-top', null, h('strong', null, `№${o.id}`), h('span', null, `Kottec/otaq ${o.room}`), h('time', null, when(o.at)), h('span.state', null, STATUS[o.status])),
  h('ul', null, o.items.map((i) => h('li', null, h('span', null, `${i.n} x ${i.name}`), h('span', null, money(i.n * i.price))))),
  o.note && h('p.note', null, `Qeyd: ${o.note}`),
  h('div.order-foot', null, h('b', null, money(o.total)), o.status === 'new' && h('button.btn.small', { type: 'button', onclick: () => setStatus(o, 'accepted') }, 'Qəbul et'), o.status === 'accepted' && h('button.btn.small', { type: 'button', onclick: () => setStatus(o, 'done') }, 'Çatdırıldı'),
    ['new', 'accepted'].includes(o.status) && h('button.btn.quiet.small', { type: 'button', onclick: async () => { if (await confirmBox(`№${o.id} ləğv edilsin?`, 'Qonağa ayrıca xəbər verin, panel ona mesaj göndərmir.', 'Ləğv et', { danger: true })) setStatus(o, 'cancelled'); } }, 'Ləğv')));
function ordersPage() {
  const { orders, today } = S.orders;
  return [
    h('p.lead', null, 'WhatsApp mesajındakı nömrəni burada tapın. Mesajın mətni ilə burası fərqlənirsə, bura düzgündür: qonaq mesajı dəyişə bilər, bu siyahını isə yox.'),
    h('p.sums', null, h('span', null, 'Bu gün ', h('b', null, `${today.n} sifariş`)), h('span', null, 'Məbləğ ', h('b', null, money(today.total)))),
    orders.length ? h('ul.orders', null, orders.map(orderCard)) : h('p.empty', null, 'Hələ sifariş yoxdur. Qonaq saytda kodu yazıb sifariş verən kimi burada görünəcək.'),
    orders.length >= 50 && orders.length % 50 === 0 && h('button.btn.quiet', { type: 'button', onclick: guard(async () => { const more = await api('GET', `/orders?before=${orders.at(-1).id}`); S.orders.orders.push(...more.orders); show('sifarisler'); }) }, 'Köhnə sifarişlər'),
  ];
}
function badge() {
  const n = S.orders?.today.fresh || 0;
  const el = document.querySelector('[data-badge]');
  if (el) { el.textContent = n || ''; el.hidden = !n; }
  document.title = `${n ? `(${n}) ` : ''}Neapol idarəetmə`;
}
async function watchOrders() {
  if (document.hidden) return;
  try {
    const last = S.orders?.orders[0]?.id || 0;
    const d = await api('GET', '/orders');
    if (same(d.orders, S.orders?.orders.slice(0, 50))) return;
    const fresh = S.orders && d.orders.filter((o) => o.id > last);
    S.orders = d;
    badge();
    fresh?.forEach((o) => toast(`Yeni sifariş №${o.id}, kottec/otaq ${o.room}`));
    if (['sifarisler', 'umumi'].includes(S.page)) show(S.page);
  } catch { /* növbəti yoxlamada yenidən cəhd olunur */ }
}

/* Kottec kodları */
function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `-4 -4 ${n + 8} ${n + 8}`);
  s.setAttribute('shape-rendering', 'crispEdges');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}
async function printOut(kind, month, rooms) {
  const box = document.getElementById('print');
  const codes = S.codes.months[month];
  if (kind === 'cards') {
    box.replaceChildren(h('div.cards', null, rooms.map((r) => h('article.card', null,
      h('div', null, h('img.wm', { src: '/assets/img/wordmark.svg', alt: 'Neapol' }), h('h2', null, 'Yeməyi otağınıza sifariş edin'), h('p', null, 'QR kodu telefonla skan edin, yeməyi seçin. Kod özü yazılacaq.')),
      h('div', null, h('div.qr', null, qrSvg(`${location.origin}/#kod=${codes[r.id]}`)), h('p.no', null, r.name)),
      h('div.code', null, h('b', null, niceCode(codes[r.id])), h('span', null, monthName(month)))))));
  } else {
    box.replaceChildren(h('h1', null, `Kottec kodları: ${monthName(month)}`), h('table', null, h('tr', null, h('th', null, 'Kottec/otaq'), h('th', null, 'Kod')), rooms.map((r) => h('tr', null, h('td', null, r.name), h('td', null, niceCode(codes[r.id]))))));
  }
  await Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  print();
}
function codesPage() {
  const C = S.codes;
  const all = Object.keys(C.months);
  const future = all.filter((m) => m >= C.now);
  if (!future.includes(S.month)) S.month = C.now;
  const month = S.month;
  const picked = new Set(C.rooms.map((r) => r.id));
  const chosen = () => C.rooms.filter((r) => picked.has(r.id));
  const reload = async (note) => { S.codes = await api('GET', '/codes'); show('kodlar'); if (note) toast(note); };
  const verdict = h('p.verdict', { role: 'status' });
  const check = (e) => {
    const t = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
    verdict.className = 'verdict';
    verdict.textContent = '';
    if (t.length < 6) return;
    for (const [m, codes] of Object.entries(C.months)) {
      const id = Object.keys(codes).find((k) => codes[k] === t);
      if (!id) continue;
      const room = C.rooms.find((r) => r.id === +id)?.name || 'silinmiş nömrə';
      const ok = C.open.includes(m);
      verdict.textContent = ok ? `Düzgündür: ${room}` : `İndi keçərli deyil: ${room}, ${monthName(m)}`;
      verdict.classList.add(ok ? 'ok' : 'bad');
      return;
    }
    verdict.textContent = 'Belə kod yoxdur';
    verdict.classList.add('bad');
  };
  const count = h('span');
  const tell = () => { count.textContent = picked.size === C.rooms.length ? `Hamısı seçilib: ${picked.size}` : `Seçilib: ${picked.size}`; };
  tell();
  const pickAll = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Hamısını seç', onchange: (e) => { C.rooms.forEach((r) => (e.target.checked ? picked.add(r.id) : picked.delete(r.id))); table.querySelectorAll('tbody input').forEach((i) => { i.checked = e.target.checked; }); tell(); } });
  const table = h('table.codes', null, h('thead', null, h('tr', null, h('th', null, pickAll), h('th', null, 'Kottec/otaq'), h('th', null, 'Kod'), isOwner() && h('th', null, h('span.sr', null, 'Dəyiş')))), h('tbody', null, C.rooms.map((r) => h('tr', null,
    h('td', null, h('input', { type: 'checkbox', checked: true, 'aria-label': r.name, onchange: (e) => { if (e.target.checked) picked.add(r.id); else picked.delete(r.id); pickAll.checked = picked.size === C.rooms.length; tell(); } })), h('td', null, r.name), h('td.mono', null, niceCode(C.months[month][r.id] || '------')),
    isOwner() && h('td', null, iconBtn('renew', `${r.name}: yeni kod`, async () => {
      if (!await confirmBox(`${r.name} üçün yeni kod?`, `${monthName(month)} üçün köhnə kod dərhal işləməyəcək. Kottecə yeni kart yapışdırın.`, 'Yeni kod yarat', { danger: true })) return;
      guard(async () => { await api('POST', '/codes/renew', { month, room: r.id }); await reload(`${r.name} üçün yeni kod hazırdır.`); })();
    }))))));
  const need = (fn) => () => (picked.size ? fn() : toast('Əvvəlcə ən azı bir kottec seçin.', { bad: true }));
  return [
    h('div.check', null, h('label.field', null, h('span', null, 'Kodu yoxla'), h('input.mono', { type: 'text', maxLength: 9, placeholder: 'K7M-4PX', autocomplete: 'off', spellcheck: false, oninput: check })), verdict),
    h('div.tabs', { role: 'tablist' }, future.map((m) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(m === month), onclick: () => { S.month = m; show('kodlar'); } }, m === C.now ? `${monthName(m)}, indi` : monthName(m)))),
    h('p.lead', null, month === C.now ? 'Bu kodlar indi işləyir.' : `Bu kodlar ayın 1-də işə düşür. Kartları əvvəlcədən çap edin, köhnə kod ayın ${C.grace}-nə qədər də keçir.`),
    h('div.bar', null, h('button.btn', { type: 'button', onclick: need(() => printOut('cards', month, chosen())) }, icon('print'), 'Kartları çap et'), h('button.btn.quiet', { type: 'button', onclick: need(() => printOut('list', month, chosen())) }, 'Siyahını çap et'), count),
    table,
    isOwner() && block('Yeni kodlar', h('p.lead', null, 'Növbəti ayın kodları hər ay özü yaranır. Kartları irəlicədən çap etmək istəsəniz, bir neçə ayı indi yaradın.'),
      h('form.bar', { onsubmit: (e) => { e.preventDefault(); guard(async () => { const { made } = await api('POST', '/codes/generate', { months: +e.target.elements.n.value }); await reload(made ? `${made} yeni kod yarandı.` : 'Bu ayların kodları artıq var.'); })(); } },
        h('label.field.inline', null, h('span', null, 'Gələcək'), h('select', { name: 'n' }, [1, 3, 6, 12].map((n) => h('option', { value: n }, `${n} ay`)))), h('button.btn', { type: 'submit' }, 'Kodları yarat')),
      h('button.btn.quiet.red', { type: 'button', onclick: async () => { if (await confirmBox(`${monthName(month)}: bütün kodlar yenilənsin?`, 'Bu ay üçün çap olunmuş bütün kartlar dərhal işləməyəcək, hamısını yenidən çap etməli olacaqsınız.', 'Hamısını yenilə', { danger: true })) guard(async () => { await api('POST', '/codes/renew', { month }); await reload('Bütün kodlar yeniləndi.'); })(); } }, icon('renew'), `${monthName(month)} kodlarının hamısını yenilə`)),
    isOwner() && roomsBlock(reload),
  ];
}
function roomsBlock(reload) {
  let rooms = S.codes.rooms.map((r) => ({ ...r }));
  const ul = h('ul.rooms');
  const save = h('button.btn', { type: 'button', hidden: true, onclick: guard(async () => {
    const gone = S.codes.rooms.filter((r) => !rooms.some((x) => x.id === r.id));
    if (gone.length && !await confirmBox('Kotteclər silinsin?', `${gone.map((r) => r.name).join(', ')}: kodları artıq işləməyəcək.`, 'Sil və yadda saxla', { danger: true })) return;
    await api('POST', '/rooms', { rooms });
    await reload('Kottec siyahısı yadda saxlandı.');
  }) }, 'Siyahını yadda saxla');
  const draw = () => ul.replaceChildren(...rooms.map((r, i) => h('li', null, h('input', { type: 'text', value: r.name, maxLength: 40, 'aria-label': 'Kottecin adı', oninput: (e) => { r.name = e.target.value; save.hidden = false; } }), iconBtn('close', `${r.name || 'Yeni'}: sil`, () => { rooms.splice(i, 1); save.hidden = false; draw(); }))));
  draw();
  return block('Kottec və otaqlar', h('p.lead', null, 'Hotelin öz adlarını və ya nömrələrini yazın, məsələn "VIP 5". Bu ad kartda və sifarişdə görünür. Ad dəyişəndə kod dəyişmir.'), ul, h('div.bar', null, h('button.btn.quiet', { type: 'button', onclick: () => { rooms.push({ id: 0, name: '' }); draw(); ul.lastChild.querySelector('input').focus(); } }, icon('plus'), 'Kottec əlavə et'), save));
}

/* Ümumi baxış */
function homePage() {
  const { today, orders } = S.orders;
  const C = S.codes;
  const next = Object.keys(C.months).find((m) => m > C.now);
  const todo = [];
  if (isOwner()) {
    if (S.draft.menu.sample) todo.push(['Menyudakı yeməklər və qiymətlər nümunədir', 'menyu', 'Menyunu aç']);
    if (C.rooms.length === 30 && C.rooms.every((r, i) => r.name === String(i + 1))) todo.push(['Kottec siyahısı şərtidir: 1-dən 30-a. Öz adlarınızı yazın, sonra kartları çap edin', 'kodlar', 'Kodları aç']);
    for (const l of OTHERS) {
      const list = gaps(S.draft, l);
      const page = { menu: 'menyu', contact: 'elaqe', seo: 'seo', blog: 'bloq' }[list[0]?.[0]] || 'metnler';
      if (list.length) todo.push([`${LANGS[l].name} dilində ${list.length} mətnin tərcüməsi lazımdır`, page, 'Tərcüməni aç', () => { S.lang = l; if (page === 'metnler') S.textTab = list[0][0]; }]);
    }
    const bad = audit().filter(([ok, t]) => !ok && !/tərcüməsi/.test(t));
    if (bad.length) todo.push([`SEO yoxlamasında ${bad.length} məqam qalıb: ${bad[0][1]}`, 'seo', 'SEO-nu aç']);
    if (!S.draft.contact.email) todo.push(['E-mail yazılmayıb, saytda göstərilmir', 'elaqe', 'Əlaqəni aç']);
  }
  const live = orders.filter((o) => ['new', 'accepted'].includes(o.status)).slice(0, 5);
  return [
    h('dl.facts', null,
      h('div', null, h('dt', null, 'Bu günkü sifarişlər'), h('dd', null, String(today.n)), h('p', null, money(today.total))),
      h('div', null, h('dt', null, 'İndi işləyən kodlar'), h('dd', null, monthName(C.now)), h('p', null, next ? `${monthName(next)} kodları da hazırdır` : '')),
      isOwner() && h('div', null, h('dt', null, 'Sayt son dəfə dərc olunub'), h('dd', null, when(S.info.at)), h('p', null, S.info.who))),
    todo.length > 0 && block('Görüləcək işlər', h('ul.todo', null, todo.map(([t, p, a, before]) => h('li', null, h('span', null, t), h('a.btn.quiet.small', { href: `#/${p}`, onclick: before }, a))))),
    block('Gözləyən sifarişlər', live.length ? h('ul.orders', null, live.map(orderCard)) : h('p.empty', null, 'Gözləyən sifariş yoxdur.')),
  ];
}
function historyPage() {
  const ul = h('ul.log');
  guard(async () => {
    const all = await api('GET', '/versions');
    ul.replaceChildren(...all.map((v, i) => h('li', null, h('div', null, h('strong', null, v.note), h('p', null, `${when(v.at)}, ${v.who}`)), i ? h('button.btn.quiet.small', { type: 'button', onclick: guard(async () => { S.draft = await api('GET', `/versions/${v.id}`); touch(); toast('Köhnə versiya açıldı. Yoxlayın, uyğundursa dərc edin.'); }) }, 'Bu versiyanı aç') : h('span.state', null, 'İndi saytda'))));
  })();
  return [h('p.lead', null, 'Hər dərc burada qalır. Köhnə versiyanı açanda sayt dərhal dəyişmir, əvvəlcə önizləmədə görürsünüz.'), ul];
}
function usersPage() {
  const ul = h('ul.log');
  const linkBox = h('div');
  const giveLink = (name, token) => {
    const url = `${location.origin}/admin/#devet=${token}`;
    linkBox.replaceChildren(h('div.notice.good', null, h('p', null, `${name} üçün dəvət linki. Yalnız ona göndərin, bir dəfə işləyir və 3 gün keçərlidir.`), h('input.mono', { readOnly: true, value: url, onfocus: (e) => e.target.select() }), h('button.btn.small', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url); toast('Link kopyalandı.'); } catch { linkBox.querySelector('input').select(); } } }, 'Kopyala')));
    linkBox.scrollIntoView({ block: 'center' });
  };
  const ROLE = { owner: 'Sahib: hər şeyi idarə edir', staff: 'İşçi: sifarişlər və kodlar' };
  const load = guard(async () => {
    const all = await api('GET', '/users');
    ul.replaceChildren(...all.map((u) => h('li', null, h('div', null, h('strong', null, u.name), h('p', null, `${ROLE[u.role]}${u.ready ? `, giriş adı ${u.login}` : ', hələ parol qoymayıb'}`)),
      u.id === S.me.id ? h('span.state', null, 'Bu sizsiniz') : h('div.row', null, h('button.btn.quiet.small', { type: 'button', onclick: guard(async () => giveLink(u.name, (await api('POST', `/users/${u.id}/invite`)).token)) }, u.ready ? 'Parolu sıfırla' : 'Yeni link'),
        h('button.btn.quiet.small.red', { type: 'button', onclick: async () => { if (await confirmBox(`${u.name} silinsin?`, 'Bu adam panelə daha girə bilməyəcək.', 'Sil', { danger: true })) guard(async () => { await api('DELETE', `/users/${u.id}`); load(); })(); } }, 'Sil')))));
  });
  load();
  return [ul, linkBox,
    block('İşçi əlavə et', h('form.stack', { onsubmit: (e) => { e.preventDefault(); const f = e.target.elements; guard(async () => { const name = f.name.value.trim(); const { token } = await api('POST', '/users', { name, role: f.role.value }); e.target.reset(); giveLink(name, token); load(); })(); } },
      pair(h('label.field', null, h('span', null, 'Ad'), h('input', { name: 'name', type: 'text', required: true, maxLength: 60 })), h('label.field', null, h('span', null, 'Səlahiyyət'), h('select', { name: 'role' }, h('option', { value: 'staff' }, ROLE.staff), h('option', { value: 'owner' }, ROLE.owner)))), h('button.btn', { type: 'submit' }, 'Dəvət linki yarat'))),
  ];
}
function accountPage() {
  return [block('Parolu dəyiş', h('form.stack', { onsubmit: (e) => {
    e.preventDefault();
    const f = e.target.elements;
    guard(async () => {
      goodPassword(f.a.value, f.b.value);
      const { salt } = await api('POST', '/login/start', { login: S.me.login });
      const next = newSalt();
      await api('POST', '/password', { old: await stretch(f.old.value, salt), salt: next, key: await stretch(f.a.value, next) });
      e.target.reset();
      toast('Parol dəyişdi. Başqa cihazlarda yenidən daxil olmaq lazımdır.');
    })();
  } }, h('input', { type: 'text', autocomplete: 'username', value: S.me.login, hidden: true }), [['old', 'İndiki parol', 'current-password'], ['a', 'Yeni parol, ən azı 10 işarə', 'new-password'], ['b', 'Yeni parolu təkrar yazın', 'new-password']].map(([n, l, c]) => h('label.field', null, h('span', null, l), h('input', { name: n, type: 'password', autocomplete: c, required: true }))), h('button.btn', { type: 'submit' }, 'Parolu dəyiş')))];
}

/* ---------- Çərçivə ---------- */
const PAGES = {
  umumi: ['Ümumi baxış', 'home', homePage, 'staff'], sifarisler: ['Sifarişlər', 'order', ordersPage, 'staff'], kodlar: ['Kottec kodları', 'key', codesPage, 'staff'],
  menyu: ['Menyu', 'menu', menuPage, 'site', 'menyu'], bloq: ['Bloq', 'blog', blogPage, 'site', 'top'], metnler: ['Səhifə mətnləri', 'text', textPage, 'site'], elaqe: ['Əlaqə', 'phone', contactPage, 'site', '.foot'], seo: ['SEO', 'search', seoPage, 'site', 'top'], gorunus: ['Görünüş', 'look', lookPage, 'site', 'top'],
  tarixce: ['Tarixçə', 'history', historyPage, 'site', 'top'], isciler: ['İstifadəçilər', 'users', usersPage, 'owner'], hesab: ['Hesabım', 'user', accountPage, 'staff'],
};
let frame;
let frameTimer;
let anchor = 'top';
function jump(to = anchor) {
  anchor = to;
  const doc = frame?.contentDocument;
  if (!doc?.body) return;
  const el = /^\./.test(to) ? doc.querySelector(to) : doc.getElementById(to);
  // scrollIntoView panelin özünü də sürüşdürür, ona görə yalnız önizləmə sürüşür
  if (el) doc.defaultView.scrollTo({ top: el.getBoundingClientRect().top + doc.defaultView.scrollY, behavior: 'instant' });
}
// Önizləmədə hansı səhifə açıqdır: bloqda yazının özü (gizli olsa da), qalan yerdə ana səhifə
function previewOf() {
  const lang = PAGES[S.page]?.[3] === 'site' ? S.lang : 'az';
  if (S.look && findRoute(S.draft, S.look[lang])) return [S.draft, S.look[lang]];
  if (S.page !== 'bloq') return [S.draft, homePaths()[lang]];
  const post = S.draft.blog?.posts[S.post];
  if (!post) return [S.draft, findRoute(S.draft, blogPaths()[lang]) ? blogPaths()[lang] : homePaths()[lang]];
  const shown = { ...post, on: true, date: post.date || bakuDay(), slugs: { ...post.slugs, az: post.slugs.az || 'yeni-yazi' }, langs: Object.keys(LANGS) };
  return [{ ...S.draft, blog: { ...S.draft.blog, posts: S.draft.blog.posts.with(S.post, shown) } }, postPaths(shown)[lang]];
}
function drawFrame() {
  if (!frame || !S.preview) return;
  let html;
  try { html = renderFile(...previewOf(), { build: new Date().toISOString(), preview: true }); } catch { return; }
  if (!html) return;
  frame.onload = () => {
    jump();
    frame.contentDocument.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      e.preventDefault();
      if (a.closest('.langs')) { S.lang = a.hreflang; show(S.page); drawFrame(); return; }
      const hash = a.getAttribute('href');
      // Saytın öz səhifələrinə keçid önizləmədə də açılır
      const to = /^\/[a-z0-9/-]*(#.*)?$/.test(hash) && findRoute(S.draft, hash.slice(1).split('#')[0]);
      if (to) { S.look = to.paths; S.lang = to.lang; anchor = hash.split('#')[1] || 'top'; drawFrame(); return; }
      if (hash.length > 1 && hash.startsWith('#')) jump(hash.slice(1));
    });
  };
  frame.srcdoc = html.replace('<head>', `<head>\n<base href="${location.origin}/">`);
}
function fitFrame() {
  const box = document.querySelector('.stage');
  if (!box?.clientWidth) return;
  const w = S.wide ? 1280 : Math.max(390, box.clientWidth);
  const k = Math.min(1, box.clientWidth / w);
  Object.assign(frame.style, { width: `${w}px`, height: `${S.wide ? Math.min(820, box.clientHeight / k) : box.clientHeight / k}px`, transform: `scale(${k})` });
}
function topbar() {
  const el = document.getElementById('publish');
  if (!el) return;
  const c = changed();
  fill(el, c.length ? h('span.dirty', null, `Dərc olunmayıb: ${c.map((k) => AREAS[k]).join(', ')}`) : h('span', null, 'Saytla eynidir'),
    c.length > 0 && h('button.btn.quiet.small', { type: 'button', onclick: async () => { if (await confirmBox('Dəyişikliklər atılsın?', 'Dərc olunmamış hər şey silinəcək, sayt necə var elə qalacaq.', 'At', { danger: true })) { S.draft = structuredClone(S.base); touch(); show(S.page); } } }, 'Ləğv et'),
    h('button.btn', { type: 'button', disabled: !c.length, onclick: publishNow }, 'Dərc et'));
}
function touch() {
  if (same(S.base, S.draft)) localStorage.removeItem(DRAFT);
  else localStorage.setItem(DRAFT, JSON.stringify({ base: S.baseId, draft: S.draft }));
  topbar();
  clearTimeout(frameTimer);
  frameTimer = setTimeout(drawFrame, 600);
}
const publishNow = guard(async () => {
  const c = changed();
  const bad = routeError(S.draft);
  if (bad) throw new Error(bad);
  const btn = document.querySelector('#publish .btn:last-child');
  btn.disabled = true;
  btn.textContent = 'Dərc olunur…';
  try {
    S.draft.contact.instagram = igHandle(S.draft.contact.instagram);
    const r = await api('PUT', '/content', { base: S.baseId, content: S.draft, note: c.map((k) => AREAS[k]).join(', ') });
    S.base = structuredClone(S.draft);
    S.baseId = r.id;
    S.info = r;
    touch();
    const left = OTHERS.map((l) => [LANGS[l].name.toLowerCase().replace('i̇', 'i'), needs(l)]).filter(([, n]) => n);
    toast(left.length ? `Dərc olundu. Tərcümə gözləyən mətnlər: ${left.map(([l, n]) => `${l} dilində ${n}`).join(', ')}.` : 'Dərc olundu, sayt yeniləndi.', { action: 'Sayta bax', run: () => window.open(`/${LANGS[S.lang].dir}`, '_blank', 'noopener') });
  } finally { topbar(); }
});
function show(name) {
  const keep = S.page === name ? scrollY : 0;
  if (S.page !== name) { S.look = null; S.post = -1; }
  S.page = name;
  const [title, , build, kind, to] = PAGES[name];
  const side = kind === 'site';
  document.body.classList.toggle('with-preview', side && S.preview);
  document.querySelector('.shell').classList.remove('nav-open');
  document.querySelectorAll('.nav a').forEach((a) => { if (a.hash === `#/${name}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.getElementById('eye').hidden = !side;
  if (to) anchor = to;
  document.getElementById('page').replaceChildren(h('h1', null, title), ...build().flat().filter(Boolean));
  scrollTo(0, keep);
  if (side && S.preview) { fitFrame(); drawFrame(); }
}
function route() {
  const n = location.hash.slice(2);
  const ok = PAGES[n] && (PAGES[n][3] === 'staff' || isOwner());
  show(ok ? n : 'umumi');
}
function shell() {
  const link = (n) => h('a', { href: `#/${n}` }, icon(PAGES[n][1]), h('span', null, PAGES[n][0]), n === 'sifarisler' && h('b.badge', { 'data-badge': '', hidden: true }));
  frame = h('iframe', { title: 'Saytın önizləməsi', tabIndex: -1 });
  const size = (wide, label) => h('button', { type: 'button', 'aria-pressed': String(S.wide === wide), onclick: (e) => { S.wide = wide; document.body.classList.toggle('wide', wide); [...e.target.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.target))); fitFrame(); drawFrame(); } }, label);
  const logout = guard(async () => { await api('POST', '/logout'); S.me = null; clearInterval(S.timer); login(); });
  app.replaceChildren(h('div.shell', null,
    h('aside.nav', null, h('a.logo', { href: '#/umumi' }, wordmark()),
      h('nav', { 'aria-label': 'Bölmələr' }, h('div', null, ['umumi', 'sifarisler', 'kodlar'].map(link)), isOwner() && h('div', null, h('h2', null, 'Sayt'), ['menyu', 'metnler', 'bloq', 'elaqe', 'seo', 'gorunus', 'tarixce'].map(link)), h('div', null, h('h2', null, 'Panel'), isOwner() && link('isciler'), link('hesab'))),
      h('div.who', null, h('span', null, S.me.name), iconBtn('out', 'Çıxış', logout))),
    h('div.main', null,
      h('header.top', null, iconBtn('burger', 'Bölmələri aç', () => document.querySelector('.shell').classList.toggle('nav-open'), { class: 'burger' }), h('a.see', { href: '/', target: '_blank', rel: 'noopener' }, 'Sayta bax'),
        iconBtn('eye', 'Önizləmə', () => { S.preview = !S.preview; show(S.page); if (S.preview) drawFrame(); }, { id: 'eye' }), isOwner() && h('div', { id: 'publish' })),
      h('main', { id: 'page' })),
    h('section.preview', { 'aria-label': 'Önizləmə' }, h('div.preview-top', null, h('span', null, 'Önizləmə'), h('div.seg', null, size(false, 'Telefon'), size(true, 'Kompüter')), iconBtn('close', 'Önizləməni bağla', () => { S.preview = false; show(S.page); })), h('div.stage', null, frame)),
    h('button.shade', { type: 'button', 'aria-label': 'Bölmələri bağla', onclick: () => document.querySelector('.shell').classList.remove('nav-open') })));
}
async function start() {
  S.me = await api('GET', '/me');
  const [orders, codes, content] = await Promise.all([api('GET', '/orders'), api('GET', '/codes'), isOwner() ? api('GET', '/content') : null]);
  Object.assign(S, { orders, codes });
  if (content) {
    S.info = content; S.base = content.content; S.baseId = content.id; S.draft = structuredClone(content.content);
    let kept;
    try { kept = JSON.parse(localStorage.getItem(DRAFT)); } catch { /* korlanmış qaralama atılır */ }
    if (kept?.base === S.baseId) S.draft = kept.draft; else localStorage.removeItem(DRAFT);
  }
  shell();
  topbar();
  badge();
  route();
  clearInterval(S.timer);
  S.timer = setInterval(watchOrders, 20000);
}
addEventListener('hashchange', () => { const t = location.hash.match(/^#devet=([0-9a-f]+)$/); if (t) acceptInvite(t[1]); else if (S.me) route(); });
addEventListener('resize', () => frame && fitFrame());
addEventListener('beforeunload', (e) => { if (S.draft && changed().length) e.preventDefault(); });

const invited = location.hash.match(/^#devet=([0-9a-f]+)$/);
if (invited) acceptInvite(invited[1]);
else start().catch((e) => login(e.status === 401 ? '' : e.message));
