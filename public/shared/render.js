/* content.json -> saytın faylları. Həm server (src/worker.js), həm də admin paneldəki önizləmə bunu işlədir. */
import { LANGS, UI, localize, put } from './lang.js';
import { livePosts, langsOf, hasPage, homePaths, blogPaths, postPaths, roomPaths, privacyPaths } from './routes.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const digits = (s) => String(s ?? '').replace(/\D/g, '');
export const DEFAULT_LOOK = { gold: '#d4b254', night: '#1b211c' };
export const link = (u) => (/^(https?:\/\/|#|\/(?!\/)|tel:|mailto:)/i.test(u) ? u : '#');
export const json = (v, space) => JSON.stringify(v, null, space).replace(/</g, '\\u003c');
export const lines = (s) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
export const heading = (s) => lines(s).map((l) => `<span class="line"><span>${esc(l)}</span></span>`).join(' ');
// Mətndə [söz](#menyu) yazılışı keçidə çevrilir
const rich = (s) => esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${link(u)}">${t}</a>`);
export const icon = (n, hide) => `<svg${hide ? ' aria-hidden="true"' : ''}><use href="#i-${n}"/></svg>`;
// Səhifə /ru/ və /en/ altında da açılır, ona görə fayl ünvanları kökdən yazılır
export const file = (s) => (!s || /^(https?:|\/|data:|blob:)/.test(s) ? s : `/${s}`);
// alt: true və ya foto təsvirsizdirsə işlənən ehtiyat ad
export const img = (p, { alt = true, lazy = true, cls = '', soft = false, sizes = '' } = {}) =>
  `<img${cls ? ` class="${cls}"` : ''} src="${esc(file(p?.src))}"${sizes && p?.small ? ` srcset="${esc(file(p.small))} 800w, ${esc(file(p.src))} ${+p.w || 1200}w" sizes="${sizes}"` : ''} alt="${esc(p?.alt || (alt === true ? '' : alt))}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}${p?.w ? ` width="${+p.w}" height="${+p.h}"` : ''}${soft ? ' data-soft' : ''}>`;
/* Otaq fotoları: kart kollaj pəncərəsini açır. Fotosu olmayan kateqoriya birbaşa rezervasiyanı açır. */
export const shots = (t) => (t.gallery || []).map((g) => g.image).filter((p) => p?.src);
// Hansı foto iri (2x2), hansı enli (2x1) olsun: 4 və 2 sütunda boş xana qalmasın deyə sayılır
export function mosaic(n) {
  if (n < 3) return Array(n).fill('big');
  const big = n >= 10 ? [0, 7] : [0];
  const wide = (4 - ((n + big.length * 3) % 4)) % 4;
  const from = Math.max(1, n - 3);
  return Array.from({ length: n }, (_, i) => (big.includes(i) ? 'big' : i >= from && i < from + wide ? 'wide' : ''));
}
const gallery = (t, i, w, lang) => {
  const all = shots(t);
  const size = mosaic(all.length);
  return `
<dialog class="gal" id="gal-${i}" aria-labelledby="gal-${i}-title">
  <div class="gal-top">
    <div><h2 id="gal-${i}-title">${esc(t.title)}</h2><p>${esc(t.text)}${hasPage(t) ? ` <a href="/${roomPaths(t)[lang]}">${UI[lang].doc.details}</a>` : ''}</p></div>
    <button class="btn" type="button" data-book="${esc(t.booking)}">${w.book}</button>
    <form method="dialog"><button class="gal-x" aria-label="${w.close}">${icon('close')}</button></form>
  </div>
  <div class="gal-in"><ul class="mosaic">
${all.map((p, n) => {
    const small = esc(file(p.small || p.src)), full = esc(file(p.src));
    return `    <li${size[n] ? ` class="${size[n]}"` : ''} style="--i:${n}"><button type="button" data-full="${full}"><img src="${small}"${size[n] && p.small ? ` srcset="${small} 540w, ${full} ${+p.w || 1080}w" sizes="(max-width: 700px) 100vw, 600px"` : ''} alt="${esc(p.alt)}" loading="lazy" width="${+p.w || 1080}" height="${+p.h || 1350}"></button></li>`;
  }).join('\n')}
  </ul></div>
</dialog>
`;
};
export const money = (n, sep = ',') => {
  const v = Math.round(Number(n) * 100) / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', sep)} AZN`;
};
export const igHandle = (s) => String(s ?? '').trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '');
export const siteUrl = (c) => `${String(c.seo.url || '').replace(/\/+$/, '')}/`;

const abs = (root, src) => (/^https?:/.test(src) ? src : root + String(src || '').replace(/^\//, ''));
export const mapUrl = (k) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k.lat && k.lng ? `Neapol Hotel ${k.lat},${k.lng}` : `Neapol Hotel ${k.address}`)}`;
export const roomSchema = (c, t, lang) => {
  const root = siteUrl(c);
  const url = hasPage(t) ? root + roomPaths(t)[lang] : root + LANGS[lang].dir;
  return { '@type': 'HotelRoom', '@id': `${url}#${hasPage(t) ? 'room' : t.booking}`, name: t.booking, description: t.page?.description || t.text, url, image: [t.image, ...shots(t).slice(0, 5)].filter((p) => p?.src).map((p) => abs(root, p.src)) };
};
export function hotelSchema(c, lang, full = true) {
  const k = c.contact;
  const root = siteUrl(c);
  const same = [k.instagram && `https://www.instagram.com/${igHandle(k.instagram)}/`, k.facebook].filter(Boolean);
  return {
    '@type': 'Hotel',
    '@id': `${root}#hotel`,
    name: c.seo.name,
    alternateName: 'Neapol Hotel',
    url: root,
    logo: `${root}assets/img/neapol-hotel/neapol-hotel-logo.jpg`,
    telephone: k.phones.filter(Boolean).map((p) => `+${digits(p)}`),
    address: { '@type': 'PostalAddress', streetAddress: k.address, addressLocality: k.city, addressCountry: 'AZ' },
    ...(full ? {
      description: c.seo.description,
      image: [c.seo.image, c.faq.image, c.hero.image, ...c.types.items.map((t) => t.image)].filter((p) => p?.src).map((p) => abs(root, p.src)),
      ...(k.lat && k.lng ? { geo: { '@type': 'GeoCoordinates', latitude: +k.lat, longitude: +k.lng } } : {}),
      hasMap: mapUrl(k),
      ...(k.email ? { email: k.email } : {}),
      checkinTime: k.checkin,
      checkoutTime: k.checkout,
      petsAllowed: !!k.pets,
      ...(k.stars ? { starRating: { '@type': 'Rating', ratingValue: String(k.stars) } } : {}),
      amenityFeature: c.perks.items.filter((p) => !/\d/.test(p.badge) || /24/.test(p.badge)).map((p) => ({ '@type': 'LocationFeatureSpecification', name: p.title, value: true })),
      containsPlace: c.types.items.map((t) => roomSchema(c, t, lang)),
    } : {}),
    ...(same.length ? { sameAs: same } : {}),
  };
}
export const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const plain = (s) => String(s).replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');
const homeSchema = (c, lang, url) => ({
  '@context': 'https://schema.org',
  '@graph': [
    hotelSchema(c, lang),
    { '@type': 'WebSite', '@id': `${siteUrl(c)}#website`, url: siteUrl(c), name: 'Neapol Hotel', alternateName: c.seo.name, inLanguage: Object.keys(LANGS), publisher: { '@id': `${siteUrl(c)}#hotel` } },
    { '@type': 'WebPage', '@id': `${url}#page`, url, name: c.seo.title, description: c.seo.description, inLanguage: lang, isPartOf: { '@id': `${siteUrl(c)}#website` }, about: { '@id': `${siteUrl(c)}#hotel` } },
    ...(c.look.sections.faq !== false ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: lang, mainEntity: c.faq.items.filter((q) => q.q && q.a).map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: plain(q.a) } })) }] : []),
  ],
});

export const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <!-- Loqodakı NEAPOL yazısının vektor çəkilişi -->
    <symbol id="wordmark" viewBox="84 320 766 206">
      <g fill="currentColor">
        <path d="M85 325h23v9l54 42v-51h18v190h5v6h-28v-6h5V396l-54-42v161h5v6H85v-6h5V331h-5z"/>
        <path d="M234 325h78l-12 17h-42v39h40v16h-40v107h52l20-8-12 25h-84v-6h6V331h-6z"/>
        <path fill-rule="evenodd" d="M366 325h77v6h-5l18.600 184h6.400v6h-31v-6h6.200L426.200 397h-43.400L371.600 515h5.400v6h-31v-6h6.600L371.300 331H366zM388.300 342l-3.900 39h40.200l-3.900-39z"/>
        <path d="M500 325h60c54 0 54 75 0 75h-36v115h6v6h-30v-6h6V331h-6zM524 342v41h35c30 0 30-41 0-41z" fill-rule="evenodd"/>
        <path d="M764 325h24v179h38l20-8-12 25h-70v-6h6V331h-6z"/>
      </g>
      <ellipse cx="672" cy="423" rx="46" ry="90" fill="none" stroke="currentColor" stroke-width="17"/>
    </symbol>
    <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M7 17L17 7M8.500 7H17v8.500" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-left" viewBox="0 0 24 24"><path d="M14.500 6L8.500 12l6 6" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-right" viewBox="0 0 24 24"><path d="M9.500 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-down" viewBox="0 0 24 24"><path d="M6 9.500l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s6.500-5.800 6.500-11a6.500 6.500 0 10-13 0C5.500 15.200 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.600"/><circle cx="12" cy="10" r="2.300" fill="none" stroke="currentColor" stroke-width="1.600"/></symbol>
    <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 2.300l2.950 6.250 6.850.900-5 4.750 1.250 6.800L12 17.700 5.950 21l1.250-6.800-5-4.750 6.850-.900z" fill="currentColor"/></symbol>
    <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5.500v13M5.500 12h13" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/></symbol>
    <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5.500 12h13" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></symbol>
  </defs>
</svg>`;

const sections = {
  about: (c, t) => `  <section class="story" id="haqqimizda">
    <div class="story-pin">
      <div class="story-grid wrap">
        <p class="label">${t.about}</p>
        <p class="story-text" data-ink>${esc(c.about.text)}</p>
        ${c.contact.stars ? `<div class="stars" role="img" aria-label="${put(t.stars, { n: +c.contact.stars })}">${icon('star').repeat(+c.contact.stars)}</div>` : '<div></div>'}
        ${c.look.sections.types ? `<a class="btn-line" href="#kotteclar">${t.seeTypes} <i>${icon('arrow')}</i></a>` : ''}
      </div>
    </div>
  </section>`,

  types: (c, w) => `  <section class="types" id="kotteclar">
    <div class="wrap">
      <div class="head">
        <h2 data-lines>${heading(c.types.title)}</h2>
        <button class="btn-line" type="button" data-book>${w.askPrice} <i>${icon('arrow')}</i></button>
      </div>
      <div class="bento">
${c.types.items.map((t, i) => `        <button class="tile${i ? '' : ' tile-big'}" type="button" ${shots(t).length ? `data-gallery="gal-${i}" aria-haspopup="dialog"` : `data-book="${esc(t.booking)}"`} data-soft>
          ${img(t.image, { alt: t.title })}
          <span class="tile-text"><strong>${esc(t.title)}</strong><span>${esc(t.text)}</span></span>
${shots(t).length ? `          <span class="tile-count">${put(w.photos, { n: shots(t).length })}</span>\n` : ''}          <svg class="tile-arrow" aria-hidden="true"><use href="#i-arrow"/></svg>
        </button>`).join('\n')}
      </div>
    </div>
  </section>`,

  perks: (c, t) => `  <section class="perks" id="xidmatlar">
    <div class="wrap head">
      <h2 data-lines>${heading(c.perks.title)}</h2>
      <div class="arrows">
        <button type="button" data-rail="-1" aria-label="${t.prevPerk}">${icon('left')}</button>
        <button type="button" data-rail="1" aria-label="${t.nextPerk}">${icon('right')}</button>
      </div>
    </div>
    <ul class="rail" id="rail" tabindex="0" aria-label="${t.perks}">
${c.perks.items.map((p) => `      <li data-soft>${img(p.image)}<div><strong>${esc(p.title)}</strong><b>${esc(p.badge)}</b></div><p>${esc(p.text)}</p></li>`).join('\n')}
    </ul>
  </section>`,

  menu: (c, t, sep, langs) => `  <section class="menu" id="menyu">
    <div class="wrap">
      <div class="menu-langs" id="menu-langs" hidden>${langs}</div>
      <div class="head">
        <h2 data-lines>${heading(c.menu.title)}</h2>
        <p>${esc(c.menu.lead)}</p>
      </div>
      <div class="menu-grid">
        <div>
          <div class="tabs" id="tabs" role="tablist" aria-label="${t.groups}">
${c.menu.groups.map((g, i) => `            <button type="button" role="tab" id="tab-${i}" aria-controls="dishes-${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${esc(g.title)}</button>`).join('\n')}
          </div>
          <div id="dishes">
${c.menu.groups.map((g, i) => `            <div role="tabpanel" id="dishes-${i}" aria-labelledby="tab-${i}"${i ? ' hidden' : ''}><ul class="dishes">
${g.items.map((d) => `              <li${d.off ? ' class="off"' : ''}>${d.image?.src ? `<img src="${esc(file(d.image.src))}" alt="${esc(d.image.alt || d.name)}" width="640" height="440" loading="lazy">` : '<span class="no-img"></span>'}<div class="dish"><h3>${esc(d.name)}</h3><p>${esc(d.about)}</p></div><div class="dish-buy"><b>${money(d.price, sep)}</b>${d.off ? '<span class="gone">${t.gone}</span>' : `<div data-slot="${esc(d.id)}"></div>`}</div></li>`).join('\n')}
            </ul></div>`).join('\n')}
          </div>
        </div>
        <form class="cart" id="cart" aria-labelledby="cart-title">
          <div class="cart-top"><h3 id="cart-title">${t.cart}</h3><button type="button" id="cart-clear" hidden>${t.clear}</button></div>
          <p class="cart-room" id="cart-room" hidden></p>
          <p class="cart-empty" id="cart-empty">${t.empty}</p>
          <ul class="cart-list" id="cart-list"></ul>
          <div class="cart-order" id="cart-order" hidden>
            <p class="cart-sum"><span>${t.total}</span><strong id="cart-total"></strong></p>
            <label for="cart-code">${t.code}</label>
            <input id="cart-code" name="code" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="16" aria-describedby="code-says">
            <p class="code-says" id="code-says" role="status"></p>
            <label>${t.note}<input name="note" type="text" autocomplete="off" maxlength="200" placeholder="${t.noteHint}"></label>
            <button class="btn" type="submit">${t.send}</button>
            <p class="cart-hint" id="cart-hint" role="status">${t.cartHint}</p>
          </div>
        </form>
      </div>
    </div>
  </section>`,

  call: (c, t) => {
    const near = c.call.near.map((n) => `<li>${esc(n.place)} <b>${esc(n.km)}</b></li>`).join('');
    const drift = c.call.gallery.map((g) => `<img src="${esc(file(g.image.src))}" alt="${esc(g.image.alt)}" loading="lazy">`).join('');
    return `  <section class="call">
    <div class="wrap call-text" data-soft>
      <p class="label">${t.booking}</p>
      <h2>${lines(c.call.title).map(esc).join('<br>')}</h2>
      <p>${esc(c.call.text)}</p>
      <button class="btn btn-arrow" type="button" data-book>${t.book} <i>${icon('arrow')}</i></button>
      <p class="tiny">${icon('pin', true)} ${esc(c.contact.address)}</p>
    </div>
${near ? `
    <div class="near" aria-label="${t.near}">
      <ul>${near}</ul>
      <ul aria-hidden="true">${near}</ul>
      <ul aria-hidden="true">${near}</ul>
    </div>
` : ''}
    <div class="drift" data-soft>
      <div class="drift-track" style="animation-duration:${c.call.gallery.length * 13}s" aria-hidden="true">
        <div>${drift}</div>
        <div>${drift}</div>
      </div>
      <form class="ask" id="ask">
        <label for="ask-text">${t.ask}</label>
        <div class="ask-field">
          <input id="ask-text" name="q" type="text" placeholder="${t.askHint}" autocomplete="off" required>
          <button type="submit" aria-label="${t.askSend}">${icon('arrow')}</button>
        </div>
      </form>
    </div>
  </section>`;
  },

  instagram: (c, t) => {
    const at = igHandle(c.contact.instagram);
    return `  <section class="words" id="instagram">
    <div class="wrap words-grid">
      <div class="deck" id="deck">
${c.instagram.posts.map((p, i) => `        <a href="${esc(link(p.url))}" target="_blank" rel="noopener" data-pos="${i}"${i ? ' tabindex="-1"' : ''}>${img(p.image)}</a>`).join('\n')}
      </div>
      <div class="words-side">
        <p class="label">${t.fromIg}</p>
        <p class="words-lead">${put(t.igLead, { at: `<a href="https://www.instagram.com/${esc(at)}/" target="_blank" rel="noopener">@${esc(at)}</a>` })}</p>
      </div>
      <div class="slides" aria-live="polite">
${c.instagram.posts.map((p, i) => `        <figure class="slide${i ? '' : ' on'}"${i ? ' inert' : ''}>
          <blockquote>${esc(p.quote)}</blockquote>
          <p>${esc(p.text)}</p>
          <figcaption><img src="/assets/img/neapol-hotel/neapol-hotel-logo.jpg" alt="Neapol Hotel" width="44" height="44"><span>${esc(at)}<a href="${esc(link(p.url))}" target="_blank" rel="noopener">${t.seePost}</a></span></figcaption>
        </figure>`).join('\n')}
      </div>
      <div class="arrows"${c.instagram.posts.length < 2 ? ' hidden' : ''}>
        <button type="button" data-word="-1" aria-label="${t.prevPost}">${icon('left')}</button>
        <button type="button" data-word="1" aria-label="${t.nextPost}">${icon('right')}</button>
      </div>
    </div>
  </section>`;
  },

  faq: (c, t) => {
    const p = c.contact.phones[0];
    return `  <section class="faq wrap" id="suallar">
    <div class="head">
      <h2 data-lines>${heading(c.faq.title)}</h2>
      <p>${t.faqCall} <a href="tel:+${digits(p)}">${esc(p)}</a></p>
    </div>
    <div class="faq-grid">
      <div class="qa" id="qa">
${c.faq.items.map((q, i) => `        <div class="q${i ? '' : ' open'}"><h3><button type="button" aria-expanded="${!i}" aria-controls="a${i + 1}">${esc(q.q)}${icon('down', true)}</button></h3><div class="a" id="a${i + 1}"><p>${rich(q.a)}</p></div></div>`).join('\n')}
      </div>
      ${img(c.faq.image, { cls: 'faq-img', soft: true })}
    </div>
  </section>`;
  },

  blog: (c, t, sep, langs, lang) => `  <section class="posts-home wrap" id="bloq">
    <div class="head">
      <h2 data-lines>${heading(c.blog.title)}</h2>
      <a class="btn-line" href="/${blogPaths()[lang]}">${UI[lang].doc.all} <i>${icon('arrow')}</i></a>
    </div>
${postList(livePosts(c, lang).slice(0, 3), lang)}
  </section>`,
};
export const niceDate = (d, lang) => { const [y, m, n] = d.split('-').map(Number); return `${n} ${UI[lang].doc.months[m - 1]} ${y}`; };
// İlk yazı böyük şəkillə, qalanları sıra ilə. grid: hamısı eyni ölçülü kart. top: siyahı səhifənin başındadır, ilk şəkil gözlədilmir
// Şəkil kartda yanlardan kəsilir, ona görə sizes kartın enindən böyükdür. Telefonda 70vw: 800 piksellik variant kifayətdir
const CARD = { big: '(max-width: 1000px) 70vw, 50vw', row: '250px', grid: '(max-width: 700px) 70vw, 460px' };
export const postList = (posts, lang, tag = 'h3', { grid = false, top = false } = {}) => `    <ul class="${grid ? 'post-grid' : `posts${posts.length < 2 ? ' one' : ''}`}">
${posts.map((p, i) => `      <li><a href="/${postPaths(p)[lang]}">${p.image?.src ? img(p.image, { alt: p.title, lazy: !(top && !i), sizes: CARD[grid ? 'grid' : i ? 'row' : 'big'] }) : ''}<div><${tag}>${esc(p.title)}</${tag}><p>${esc(p.description)}</p><time datetime="${esc(p.date)}">${niceDate(p.date, lang)}</time></div></a></li>`).join('\n')}
    </ul>`;
// Hər dildə səhifə digər dillərdəki qarşılığını göstərir, qalan dillər üçün əsas səhifə Azərbaycan dilindədir
export const alternates = (root, paths = homePaths()) => [...Object.keys(paths).map((l) => [l, root + paths[l]]), ['x-default', root + paths.az]];
export const SECTION_ORDER = ['about', 'types', 'perks', 'menu', 'call', 'instagram', 'faq', 'blog'];
// Uzun mətnlər (məqalə, otaq səhifəsi) bu səhifədə lazım deyil: onları tərcümə edib daşımırıq
const slim = (o) => { const { tr, body, ...rest } = o; return { ...rest, langs: langsOf(o), ...(tr ? { tr: Object.fromEntries(Object.entries(tr).map(([l, { body: _, ...t }]) => [l, t])) } : {}) }; };
export const lean = (c) => ({ ...c, blog: { ...c.blog, title: c.blog?.title || '', posts: livePosts(c).map(slim) } });


/* Bütün səhifələrin ortaq çərçivəsi: head, yuxarı menyu, aşağı hissə. Ana səhifə, bloq və otaq səhifələri eyni yazını işlədir. */
const colors = (c) => { const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d); return { gold: color(c.look.gold, DEFAULT_LOOK.gold), night: color(c.look.night, DEFAULT_LOOK.night), tint: c.look.gold !== DEFAULT_LOOK.gold || c.look.night !== DEFAULT_LOOK.night }; };
export const isOn = (c, n, lang) => n === 'call' || (c.look.sections[n] !== false && (n !== 'blog' || livePosts(c, lang).length > 0));
export const langLinks = (paths, lang) => `<div class="langs" role="group" aria-label="${UI[lang].page.langs}">${Object.keys(LANGS).map((l) => `<a href="/${paths[l] ?? LANGS[l].dir}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</div>`;
const NAV = [['types', 'kotteclar'], ['menu', 'menyu'], ['perks', 'xidmatlar'], ['faq', 'suallar'], ['blog', '']];
export const navLinks = (c, lang, home) => `<div class="nav-links">
${NAV.filter(([n]) => isOn(c, n, lang)).map(([n, id]) => `      <a href="${n === 'blog' ? `/${blogPaths()[lang]}` : `${home ? '' : `/${LANGS[lang].dir}`}#${id}`}">${UI[lang].page[n]}</a>`).join('\n')}
    </div>`;
export const gaId = (s) => (/^G-[A-Z0-9]+$/i.test(s.ga || '') ? s.ga : '');

export function pageHead(c, { lang, build = '', preview = false, paths, title, description, shareTitle, shareText, image, type = 'website', index = true, ld, article }) {
  const s = c.seo;
  const root = siteUrl(c);
  const { gold, night, tint } = colors(c);
  const ga = gaId(s);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">\n` : ''}<meta name="robots" content="${s.index && index ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
${paths ? `<link rel="canonical" href="${esc(root + paths[lang])}">
${alternates(root, paths).map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${esc(u)}">`).join('\n')}
` : ''}<meta name="theme-color" content="${night}">
${paths ? `<meta property="og:type" content="${type}">
<meta property="og:locale" content="${LANGS[lang].locale}">
${Object.keys(LANGS).filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${LANGS[l].locale}">`).join('\n')}
<meta property="og:site_name" content="${esc(s.name)}">
<meta property="og:url" content="${esc(root + paths[lang])}">
<meta property="og:title" content="${esc(shareTitle || title)}">
<meta property="og:description" content="${esc(shareText || description)}">
<meta property="og:image" content="${esc(abs(root, image.src))}">
${image.w ? `<meta property="og:image:width" content="${+image.w}">\n<meta property="og:image:height" content="${+image.h}">\n` : ''}${image.alt ? `<meta property="og:image:alt" content="${esc(image.alt)}">\n` : ''}${article ? `<meta property="article:published_time" content="${esc(article.date)}">\n<meta property="article:modified_time" content="${esc(article.updated || article.date)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
` : ''}${s.google ? `<meta name="google-site-verification" content="${esc(s.google)}">\n` : ''}<meta name="build" content="${esc(build)}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/host-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${lang === 'en' ? '' : `<link rel="preload" href="/assets/fonts/${lang === 'ru' ? 'onest-cyrillic' : 'host-grotesk-latin-ext'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>\n`}<link rel="stylesheet" href="/styles.css">
${tint ? `<style>:root{--gold:${gold};--gold-hi:color-mix(in srgb,${gold} 82%,white);--night:${night};--ink:${night}}</style>\n` : ''}${preview ? '' : "<script>document.documentElement.classList.add('js')</script>"}
${ld ? `<script type="application/ld+json">
${json(ld, 2)}
</script>
` : ''}${ga && !preview ? `<script src="/track.js" data-ga="${ga}" defer></script>\n` : ''}</head>`;
}
export function pageFoot(c, { lang, build = '', paths, button }) {
  const { page: t, doc } = UI[lang];
  const k = c.contact;
  const at = igHandle(k.instagram);
  const links = [...c.types.items.filter(hasPage).map((x) => [roomPaths(x)[lang], x.title]), ...(isOn(c, 'blog', lang) ? [[blogPaths()[lang], t.blog]] : [])];
  return `<footer class="foot">
  ${img(c.footer.image, { cls: 'foot-photo' })}
  <div class="wrap foot-in">
    <div class="foot-cta">
      <h2 data-lines>${heading(c.footer.title)}</h2>
      <p>${esc(c.footer.text)}</p>
      ${button}
    </div>
    <div class="foot-row">
      <address>
        ${[esc(k.address), ...k.phones.filter(Boolean).map((p) => `<a href="tel:+${digits(p)}">${esc(p)}</a>`), ...(k.email ? [`<a href="mailto:${esc(k.email)}">${esc(k.email)}</a>`] : [])].join('<br>\n        ')}
      </address>
${links.length ? `      <nav class="foot-pages" aria-label="${doc.pages}">
${links.map(([p, n]) => `        <a href="/${p}">${esc(n)}</a>`).join('\n')}
      </nav>
` : ''}      <div class="foot-links">
        ${at ? `<a href="https://www.instagram.com/${esc(at)}/" target="_blank" rel="noopener">Instagram</a>` : ''}
        ${k.facebook ? `<a href="${esc(link(k.facebook))}" target="_blank" rel="noopener">Facebook</a>` : ''}
        <a href="${esc(mapUrl(k))}" target="_blank" rel="noopener">${t.map}</a>
      </div>
    </div>
    <svg class="foot-mark" role="img" aria-label="Neapol" data-soft><use href="#wordmark"/></svg>
    <div class="foot-row foot-legal">
      ${langLinks(paths, lang)}
      <a href="/${privacyPaths()[lang]}">${doc.privacy}</a>
      <span>© ${build ? build.slice(0, 4) : new Date().getFullYear()} ${esc(c.seo.name)}</span>
    </div>
  </div>
</footer>`;
}

export function renderPage(content, { build = '', preview = false, lang = 'az' } = {}) {
  const c = localize(lean(content), lang);
  const { page: t, js, sep } = UI[lang];
  const k = c.contact;
  const s = c.seo;
  const on = (n) => isOn(c, n, lang);
  const at = igHandle(k.instagram);
  const wa = digits(k.whatsapp);
  const paths = homePaths();
  const url = siteUrl(c) + paths[lang];
  const langs = langLinks(paths, lang);
  const data = {
    phone: wa,
    lang,
    sep,
    t: js,
    instagram: at,
    ...(preview ? { preview } : {}),
    menu: on('menu') ? c.menu.groups.flatMap((g) => g.items).filter((d) => !d.off).map(({ id, name, price }) => ({ id, name, price: +price })) : [],
  };

  // Açılış videosu: söndürülübsə və ya köhnə versiyada yoxdursa, əvvəlki foto göstərilir
  const film = c.hero.video?.src && c.hero.video.poster && c.hero.video.on !== false ? c.hero.video : null;
  return `${pageHead(c, { lang, build, preview, paths, title: s.title, description: s.description, shareTitle: s.shareTitle, shareText: s.shareText, image: s.image, ld: homeSchema(c, lang, url) })}
<body>

${SPRITE}

<a class="skip" href="#main">${t.skip}</a>

<header class="hero" id="top">
  ${film ? `<div class="hero-photo film" data-video="${esc(file(film.src))}" data-video-small="${esc(file(film.small || film.src))}">
    <picture><source media="(max-width: 760px), (orientation: portrait)" srcset="${esc(file(film.posterSmall || film.poster))}"><img src="${esc(file(film.poster))}" width="1280" height="720" alt="${esc(film.alt)}" fetchpriority="high"></picture>
  </div>` : `<div class="hero-photo">
    <img src="${esc(file(c.hero.image.src))}"${c.hero.image.small ? ` srcset="${esc(file(c.hero.image.small))} 1200w, ${esc(file(c.hero.image.src))} ${+c.hero.image.w || 2400}w" sizes="(max-width: 700px) 170vw, 110vw"` : ''} width="${+c.hero.image.w || 2400}" height="${+c.hero.image.h || 1600}" alt="${esc(c.hero.image.alt)}" fetchpriority="high">
  </div>`}
  <svg class="hero-mark" aria-hidden="true"><use href="#wordmark"/></svg>

  <nav class="nav wrap" aria-label="${t.nav}">
    ${navLinks(c, lang, true)}
    ${langs}
    <button class="btn" type="button" data-book>${t.book}</button>
  </nav>

  <div class="hero-foot wrap">
    <h1><span class="visually-hidden">${esc(s.name)}: </span>${heading(c.hero.title)}</h1>
    <form class="stay" id="stay">
      <label><span>${t.in}</span><input type="date" name="in"></label>
      <label><span>${t.out}</span><input type="date" name="out"></label>
      <button class="btn" type="submit">${t.vacancy}</button>
    </form>
  </div>
</header>

<main id="main">

${SECTION_ORDER.filter(on).map((n) => sections[n](c, t, sep, langs, lang)).join('\n\n')}
</main>

${pageFoot(c, { lang, build, paths, button: `<button class="btn" type="button" data-book>${t.book}</button>` })}

<dialog class="book" id="book" aria-labelledby="book-title">
  <form method="dialog"><button class="book-x" aria-label="${t.close}">${icon('close')}</button></form>
  <h2 id="book-title">${t.bookTitle}</h2>
  <form id="book-form">
    <fieldset>
      <legend>${t.category}</legend>
      <div class="chips">
${c.types.items.map((t, i) => `        <label><input type="radio" name="type" value="${esc(t.booking)}"${i ? '' : ' checked'}><span>${esc(t.booking)}</span></label>`).join('\n')}
      </div>
    </fieldset>
    <div class="book-dates">
      <label>${t.in}<input type="date" name="in"></label>
      <label>${t.out}<input type="date" name="out"></label>
    </div>
    <label class="book-msg">${t.message}<textarea name="msg" rows="4"></textarea></label>
  </form>
  <div class="book-send">
    <a class="btn" id="send-wa" href="https://wa.me/${wa}" target="_blank" rel="noopener">${t.viaWa}</a>
    ${at ? `<button class="btn-plain" id="send-ig" type="button">${t.viaIg}</button>` : ''}
    <a class="btn-plain" href="tel:+${digits(k.phones[0])}">${t.call}</a>
  </div>
  <p class="book-hint" id="book-hint" role="status">${t.bookHint}</p>
</dialog>
${on('types') && c.types.items.some((x) => shots(x).length) ? `${c.types.items.map((x, i) => (shots(x).length ? gallery(x, i, t, lang) : '')).join('')}
<dialog class="view" id="view" aria-label="${t.photoView}">
  <ul class="view-strip" id="view-strip"></ul>
  <p class="view-count" id="view-count" aria-live="polite"></p>
  <button class="view-x" id="view-x" type="button" aria-label="${t.close}">${icon('close')}</button>
  <button class="view-go" type="button" data-go="-1" aria-label="${t.prevPhoto}">${icon('left')}</button>
  <button class="view-go" type="button" data-go="1" aria-label="${t.nextPhoto}">${icon('right')}</button>
</dialog>
` : ''}${on('menu') ? '\n<button class="cart-pill" id="cart-pill" type="button" hidden></button>\n' : ''}
<script type="application/json" id="site-data">${json(data)}</script>
<script src="/script.js" defer></script>
</body>
</html>
`;
}
