/* Ana səhifədən başqa bütün səhifələr: bloq, məqalə, kateqoriya, məxfilik, 404 və robotlar üçün fayllar.
   Bu səhifələrdə script.js yoxdur: rezervasiya düyməsi hazır mesajla WhatsApp-ı açır. */
import { LANGS, UI, localize, put } from './lang.js';
import { routes, findRoute, livePosts, hasPage, homePaths, blogPaths, postPaths, roomPaths } from './routes.js';
import { esc, digits, link, icon, file, img, shots, mosaic, SPRITE, siteUrl, hotelSchema, roomSchema, crumbs, alternates, postList, niceDate, lean, isOn, langLinks, navLinks, pageHead, pageFoot, renderPage } from './render.js';

/* ---------- Mətn: sadə işarələrdən HTML ----------
   ## başlıq, ### kiçik başlıq, - siyahı, 1. nömrəli siyahı, > qeyd, | cədvəl |, **qalın**, [söz](ünvan), ![təsvir](şəkil 1200x630) Foto: müəllif */
const inline = (s) => esc(s)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${link(u)}">${t}</a>`);
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
export function markup(text) {
  const out = [];
  for (const raw of String(text ?? '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const rows = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    while (rows.length) {
      const l = rows[0];
      const take = (re) => { const n = rows.findIndex((r) => !re.test(r)); return rows.splice(0, n < 0 ? rows.length : n); };
      let m;
      if ((m = l.match(/^(#{2,3}) +(.+)$/))) { rows.shift(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
      else if ((m = l.match(/^!\[([^\]]*)\]\((\S+)(?: (\d+)x(\d+))?\)(?: +(.+))?$/))) { rows.shift(); out.push(`<figure><img src="${esc(/^(https:|\/(?!\/))/.test(m[2]) ? m[2] : file(m[2].replace(/^[a-z]+:/i, '')))}" alt="${esc(m[1])}" loading="lazy"${m[3] ? ` width="${m[3]}" height="${m[4]}"` : ''}>${m[5] ? `<figcaption>${inline(m[5])}</figcaption>` : ''}</figure>`); }
      else if (/^- /.test(l)) out.push(`<ul>${take(/^- /).map((r) => `<li>${inline(r.slice(2))}</li>`).join('')}</ul>`);
      else if (/^\d+\. /.test(l)) out.push(`<ol>${take(/^\d+\. /).map((r) => `<li>${inline(r.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`);
      else if (/^> ?/.test(l)) out.push(`<aside>${take(/^> ?/).map((r) => `<p>${inline(r.replace(/^> ?/, ''))}</p>`).join('')}</aside>`);
      else if (/^\|/.test(l)) {
        const [top, ...rest] = take(/^\|/).filter((r) => !/^\|[\s:|-]+\|?$/.test(r)).map(cells);
        // Telefonda sətir karta çevrilir, ona görə hər xanada sütunun adı da var
        out.push(`<div class="table"><table><thead><tr>${top.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest.map((r) => `<tr>${r.map((c, i) => (i ? `<td data-col="${esc(top[i] || '')}">${inline(c)}</td>` : `<th scope="row">${inline(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else out.push(`<p>${inline(take(/^(?!#{2,3} |!\[|- |\d+\. |> |\|)/).join(' ') || rows.shift())}</p>`);
    }
  }
  return out.join('\n');
}
const minutes = (s) => Math.max(1, Math.round(String(s).split(/\s+/).length / 180));

/* ---------- Çərçivə ---------- */
const waLink = (c, text) => `https://wa.me/${digits(c.contact.whatsapp)}?text=${encodeURIComponent(text)}`;
const askRoom = (lang, booking) => put(UI[lang].js.book, { dates: '', type: booking });
const NAME = 'Neapol Hotel';
const titled = (s) => (s.length <= 48 && !s.includes(NAME) ? `${s} | ${NAME}` : s);
const path = (list, lang) => `<nav class="crumbs" aria-label="${UI[lang].doc.path}"><ol>${list.map(([n, p], i) => `<li>${i < list.length - 1 ? `<a href="/${p}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`}</li>`).join('')}</ol></nav>`;

function doc(c, { lang, build, preview, paths, head, top, main, hello, cls = '' }) {
  const { page: t, doc: d } = UI[lang];
  const wa = waLink(c, hello || d.hello);
  const p = c.contact.phones[0];
  const to = paths || homePaths();
  return `${pageHead(c, { lang, build, preview, paths, ...head })}
<body class="doc${cls ? ` ${cls}` : ''}">

${SPRITE}

<a class="skip" href="#main">${t.skip}</a>

<header class="doc-top">
  <nav class="nav wrap" aria-label="${t.nav}">
    <a class="brand" href="/${homePaths()[lang]}" aria-label="${NAME}"><svg aria-hidden="true"><use href="#wordmark"/></svg></a>
    ${navLinks(c, lang, false)}
    ${langLinks(to, lang)}
    <a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">${UI[lang].doc.book}</a>
  </nav>
  <div class="wrap doc-head">
${top}
  </div>
</header>

<main id="main">
${main}
</main>

${pageFoot(c, { lang, build, paths: to, button: `<div class="foot-buttons"><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">${d.write}</a><a class="btn-ghost" href="tel:+${digits(p)}">${esc(p)}</a></div>` })}
</body>
</html>
`;
}
const askBox = (c, lang, hello) => {
  const { doc: d } = UI[lang];
  const k = c.contact;
  return `<aside class="ask-box">
      <h2>${d.asideTitle}</h2>
      <p>${esc(put(d.asideText, { in: k.checkin, out: k.checkout, address: k.address }))}</p>
      <div><a class="btn" href="${esc(waLink(c, hello || d.hello))}" target="_blank" rel="noopener">${d.write}</a><a href="tel:+${digits(k.phones[0])}">${esc(k.phones[0])}</a></div>
    </aside>`;
};

/* ---------- Səhifələr ---------- */
const makers = {
  blog(c, r, o) {
    const { page: t, doc: d } = UI[o.lang];
    const root = siteUrl(c);
    const posts = livePosts(c, o.lang);
    const text = c.blog.lead;
    const trail = [[d.home, homePaths()[o.lang]], [t.blog, r.paths[o.lang]]];
    return doc(c, { ...o, paths: r.paths,
      head: { title: c.blog.seoTitle || titled(c.blog.title.replace(/\n/g, ' ')), description: text, image: c.seo.image, ld: { '@context': 'https://schema.org', '@graph': [
        { '@type': 'Blog', '@id': `${root}${r.paths[o.lang]}#blog`, url: root + r.paths[o.lang], name: c.blog.title.replace(/\n/g, ' '), description: text, inLanguage: o.lang, publisher: { '@id': `${root}#hotel` }, blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: root + postPaths(p)[o.lang], datePublished: p.date, dateModified: p.updated || p.date })) },
        hotelSchema(c, o.lang, false), crumbs(trail.map(([n, p]) => [n, root + p]))] } },
      top: `    ${path(trail, o.lang)}
    <h1>${esc(c.blog.title.replace(/\n/g, ' '))}</h1>
    <p class="doc-lead">${esc(text)}</p>`,
      main: `<section class="wrap posts-all">
${posts.length < 7 ? postList(posts, o.lang, 'h2', { top: true }) : `${postList(posts.slice(0, 4), o.lang, 'h2', { top: true })}
${postList(posts.slice(4), o.lang, 'h2', { grid: true })}`}
</section>` });
  },

  post(c, r, o) {
    const { page: t, doc: d } = UI[o.lang];
    const root = siteUrl(c);
    const p = r.item;
    const url = root + r.paths[o.lang];
    const trail = [[d.home, homePaths()[o.lang]], [t.blog, blogPaths()[o.lang]], [p.title, r.paths[o.lang]]];
    const more = livePosts(c, o.lang).filter((x) => x.slugs.az !== p.slugs.az).slice(0, 3);
    return doc(c, { ...o, paths: r.paths,
      head: { title: titled(p.title), description: p.description, image: p.image?.src ? p.image : c.seo.image, type: 'article', article: p, shareTitle: p.title, ld: { '@context': 'https://schema.org', '@graph': [
        { '@type': 'BlogPosting', '@id': `${url}#post`, headline: p.title, description: p.description, inLanguage: o.lang, ...(p.image?.src ? { image: root + p.image.src.replace(/^\//, '') } : {}), datePublished: p.date, dateModified: p.updated || p.date, mainEntityOfPage: url, author: { '@id': `${root}#hotel` }, publisher: { '@id': `${root}#hotel` } },
        hotelSchema(c, o.lang, false), crumbs(trail.map(([n, x]) => [n, root + x]))] } },
      top: `    ${path(trail, o.lang)}
    <h1>${esc(p.title)}</h1>
    <p class="doc-lead">${esc(p.description)}</p>
    <p class="doc-meta"><time datetime="${esc(p.date)}">${niceDate(p.date, o.lang)}</time><span>${put(d.read, { n: minutes(p.body) })}</span>${p.updated && p.updated !== p.date ? `<span>${put(d.updated, { d: niceDate(p.updated, o.lang) })}</span>` : ''}</p>`,
      main: `<article class="wrap">
  ${p.image?.src ? `<figure class="doc-photo">${img(p.image, { lazy: false })}${p.image.credit ? `<figcaption>${inline(p.image.credit)}</figcaption>` : ''}</figure>` : ''}
  <div class="prose">
${markup(p.body)}
    ${askBox(c, o.lang)}
  </div>
</article>
${more.length ? `<section class="wrap more">
  <h2>${d.more}</h2>
${postList(more, o.lang)}
</section>` : ''}` });
  },

  room(c, r, o) {
    const { page: t, doc: d } = UI[o.lang];
    const root = siteUrl(c);
    const x = r.item;
    const all = shots(x);
    const size = mosaic(all.length);
    const hello = askRoom(o.lang, x.booking);
    const trail = [[d.home, homePaths()[o.lang]], [x.title, r.paths[o.lang]]];
    const others = c.types.items.filter((y) => hasPage(y) && y !== x);
    return doc(c, { ...o, paths: r.paths, hello,
      head: { title: titled(x.page.title), description: x.page.description, image: c.seo.image, ld: { '@context': 'https://schema.org', '@graph': [
        { ...roomSchema(c, x, o.lang), containedInPlace: { '@id': `${root}#hotel` } }, hotelSchema(c, o.lang, false), crumbs(trail.map(([n, p]) => [n, root + p]))] } },
      top: `    ${path(trail, o.lang)}
    <h1>${esc(x.page.title)}</h1>
    <p class="doc-lead">${esc(x.page.description)}</p>`,
      main: `<div class="wrap">
  <div class="doc-photo">${img(x.image, { alt: x.title, lazy: false })}</div>
  <div class="prose">
${markup(x.page.body)}
    ${askBox(c, o.lang, hello)}
  </div>
</div>
${all.length ? `<section class="wrap room-photos" aria-label="${d.photos}">
  <div class="gal-in"><ul class="mosaic">
${all.map((p, n) => { const small = esc(file(p.small || p.src)), full = esc(file(p.src)); return `    <li${size[n] ? ` class="${size[n]}"` : ''}><a href="${full}" target="_blank" rel="noopener"><img src="${small}"${size[n] && p.small ? ` srcset="${small} 540w, ${full} ${+p.w || 1080}w" sizes="(max-width: 700px) 100vw, 600px"` : ''} alt="${esc(p.alt)}" loading="lazy" width="${+p.w || 1080}" height="${+p.h || 1350}"></a></li>`; }).join('\n')}
  </ul></div>
</section>` : ''}
${others.length ? `<section class="wrap more">
  <h2>${d.others}</h2>
  <div class="pairs">
${others.map((y) => `    <a class="tile" href="/${roomPaths(y)[o.lang]}">${img(y.image, { alt: y.title })}<span class="tile-text"><strong>${esc(y.title)}</strong><span>${esc(y.text)}</span></span></a>`).join('\n')}
  </div>
</section>` : ''}` });
  },

  privacy(c, r, o) {
    const { doc: d } = UI[o.lang];
    const root = siteUrl(c);
    const { lead, body } = PRIVACY[o.lang];
    const trail = [[d.home, homePaths()[o.lang]], [d.privacy, r.paths[o.lang]]];
    return doc(c, { ...o, paths: r.paths,
      head: { title: titled(d.privacy), description: lead, image: c.seo.image, ld: { '@context': 'https://schema.org', '@graph': [crumbs(trail.map(([n, p]) => [n, root + p]))] } },
      top: `    ${path(trail, o.lang)}
    <h1>${d.privacy}</h1>
    <p class="doc-lead">${lead}</p>`,
      main: `<div class="wrap"><div class="prose">\n${markup(put(body, { phone: c.contact.phones[0] }))}\n</div></div>` });
  },
};
function lost(c, o) {
  const { page: t, doc: d } = UI[o.lang];
  const list = [[d.home, homePaths()[o.lang]], ...c.types.items.filter(hasPage).map((x) => [x.title, roomPaths(x)[o.lang]]), ...(isOn(c, 'blog', o.lang) ? [[t.blog, blogPaths()[o.lang]]] : [])];
  return doc(c, { ...o, paths: null, cls: 'lost', head: { title: titled(d.lostTitle), index: false },
    top: `    <h1>${d.lostTitle}</h1>
    <p class="doc-lead">${d.lostText}</p>
    <ul class="lost-links">${list.map(([n, p]) => `<li><a class="btn-ghost" href="/${p}">${esc(n)}</a></li>`).join('')}</ul>`, main: '' });
}

const PRIVACY = {
  az: { lead: 'Saytın hansı məlumatı topladığını, nə üçün və nə qədər saxladığını burada qısa yazmışıq.', body: `## Rezervasiya və suallar

Saytda rezervasiya forması yazdıqlarınızı serverə göndərmir. Yalnız mesajı hazırlayır, onu WhatsApp və ya Instagram ilə özünüz göndərirsiniz.

## Yemək sifarişi

Otağa yemək sifariş edəndə kottecin adı, seçdiyiniz yeməklər, qeydiniz və sifarişin vaxtı saxlanılır. Bu, sifarişi hazırlamaq və hesabı yoxlamaq üçündür. Ad və telefon nömrəsi soruşulmur.

Kodu təxmin etmək cəhdlərinin qarşısını almaq üçün internet ünvanınız (IP) qısa müddət sayğacda saxlanılır və bir gün ərzində silinir.

## Statistika

Saytı neçə adamın açdığını və hansı səhifələrin oxunduğunu bilmək üçün Google Analytics işlədə bilərik. O, brauzerdə statistika kukisi yaradır. Reklam kukiləri söndürülüb. Avropa ölkələrindən girənlər üçün statistika kukisi də yaradılmır. İstəsəniz, kukiləri brauzerin ayarlarından bağlaya bilərsiniz.

## Suallarınız

Məlumatınızın silinməsini istəyirsinizsə və ya sualınız varsa, {phone} nömrəsinə zəng edin.` },
  ru: { lead: 'Коротко о том, какие данные собирает сайт, зачем они нужны и сколько хранятся.', body: `## Бронирование и вопросы

Форма бронирования не отправляет ваш текст на наш сервер. Она только готовит сообщение, а отправляете его вы сами через WhatsApp или Instagram.

## Заказ еды

Когда вы заказываете еду в номер, сохраняются название коттеджа, выбранные блюда, ваш комментарий и время заказа. Это нужно, чтобы приготовить заказ и проверить счёт. Имя и номер телефона мы не спрашиваем.

Чтобы код нельзя было подобрать, ваш интернет-адрес (IP) ненадолго попадает в счётчик попыток и удаляется в течение суток.

## Статистика

Чтобы понимать, сколько людей открывает сайт и какие страницы читают, мы можем использовать Google Analytics. Он создаёт в браузере статистические cookie. Рекламные cookie отключены. Для посетителей из стран Европы статистические cookie тоже не создаются. Запретить cookie можно в настройках браузера.

## Вопросы

Если вы хотите удалить свои данные или что-то уточнить, позвоните по номеру {phone}.` },
  en: { lead: 'A short note on what data this site collects, why we need it and how long we keep it.', body: `## Booking and questions

The booking form does not send what you type to our server. It only prepares the message, and you send it yourself on WhatsApp or Instagram.

## Food orders

When you order food to your room, we keep the cottage name, the dishes, your note and the time of the order. We need this to prepare the order and check the bill. We do not ask for your name or phone number.

To stop people guessing room codes, your internet address (IP) is kept in a short-lived counter and deleted within a day.

## Statistics

We may use Google Analytics to see how many people open the site and which pages they read. It sets a statistics cookie in your browser. Advertising cookies are turned off. For visitors from Europe the statistics cookie is not set either. You can block cookies in your browser settings.

## Questions

To have your data deleted or to ask a question, call {phone}.` },
};

/* ---------- Robotlar üçün fayllar ---------- */
function sitemap(c, build) {
  const root = siteUrl(c);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${routes(c).filter((r) => r.kind !== 'privacy').flatMap((r) => {
    const links = alternates(root, r.paths).map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(u)}"/>`).join('');
    const date = r.date || (r.kind === 'home' ? build.slice(0, 10) : '');
    return Object.keys(r.paths).map((l) => `  <url><loc>${esc(root + r.paths[l])}</loc>${links}${date ? `<lastmod>${date}</lastmod>` : ''}</url>\n`);
  }).join('')}</urlset>\n`;
}
// İndeksləmə bağlı olanda da giriş açıqdır: Google "noindex" işarəsini görməlidir
const robots = (c) => `User-agent: *\nAllow: /\nDisallow: /admin/\n${c.seo.index ? `\nSitemap: ${siteUrl(c)}sitemap.xml\n` : ''}`;
function llms(content) {
  const c = localize(lean(content), 'en');
  const root = siteUrl(c);
  const k = c.contact;
  const line = (n, p, d) => `- [${n}](${root}${p.en}): ${d}`;
  return `# Neapol Hotel (${c.seo.name})

> ${c.seo.description}

- Address: ${k.address}, ${k.city}, Azerbaijan
- Phone and WhatsApp: ${k.phones.filter(Boolean).join(', ')}
- Check-in from ${k.checkin}, check-out by ${k.checkout}
- Pets: ${k.pets ? 'allowed' : 'not allowed'}
- Prices are not published on the site. They depend on the category and the date and are confirmed by phone or WhatsApp.

## Pages

${line('Home', homePaths(), c.seo.description)}
${content.types.items.filter(hasPage).map((t, i) => { const x = localize({ types: { items: [t] } }, 'en').types.items[0]; return line(x.title, roomPaths(t), x.page.description); }).join('\n')}

## Articles

${livePosts(c, 'en').map((p) => line(p.title, postPaths(p), p.description)).join('\n')}

## Languages

- Azerbaijani: ${root}
- Russian: ${root}ru/
- English: ${root}en/
`;
}

export const typeOf = (key) => (key.endsWith('.xml') ? 'application/xml; charset=utf-8' : key.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8');
/* key: səhifənin ünvanı ("", "ru/blog/"), fayl adı və ya "404/az". Belə səhifə yoxdursa null qaytarır. */
export function renderFile(content, key, { build, preview = false }) {
  if (key === 'sitemap.xml') return sitemap(content, build);
  if (key === 'robots.txt') return robots(content);
  if (key === 'llms.txt') return llms(content);
  if (key.startsWith('404/')) { const lang = key.slice(4); return lost(localize(lean(content), lang), { lang, build }); }
  const r = findRoute(content, key);
  if (!r) return null;
  if (r.kind === 'home') return renderPage(content, { build, preview, lang: r.lang });
  // Yalnız bu səhifənin uzun mətni tərcümə olunur
  const small = lean(content);
  const at = r.item && (r.kind === 'post' ? small.blog.posts : content.types.items).findIndex((x) => x.slugs?.az === r.item.slugs.az);
  if (r.kind === 'post') small.blog.posts = small.blog.posts.with(at, r.item);
  const { menu, call, instagram, ...rest } = small;
  const c = localize({ ...rest, menu: { groups: [] } }, r.lang);
  const item = r.kind === 'post' ? c.blog.posts[at] : r.kind === 'room' ? c.types.items[at] : null;
  return makers[r.kind](c, { ...r, item }, { lang: r.lang, build, preview });
}
