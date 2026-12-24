/* Saytın bütün ünvanları bir yerdə: menyu, sitemap, server və panel buradan oxuyur */
import { LANGS, look } from './lang.js';

const TAKEN = new Set(['blog', 'admin', 'api', 'media', 'assets', 'shared', 'ru', 'en', 'az', '404', 'mexfilik', 'konfidencialnost', 'privacy']);
export const slugOf = (o, lang) => o?.slugs?.[lang] || o?.slugs?.az || '';
// Yazı yalnız tam tərcümə olunduğu dildə çıxır: başqa dilin ünvanında Azərbaycan mətni Google üçün təkrar səhifədir
export const langsOf = (p) => p.langs || Object.keys(LANGS).filter((l) => l === 'az' || ['title', 'description', 'body'].every((k) => look(p, k, l).text));
export const livePosts = (c, lang = 'az') => (c.blog?.posts || []).filter((p) => p.on !== false && slugOf(p, 'az') && langsOf(p).includes(lang)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const only = (paths, langs) => Object.fromEntries(Object.entries(paths).filter(([l]) => langs.includes(l)));
export const hasPage = (t) => !!(t?.page?.body && slugOf(t, 'az'));
const each = (fn) => Object.fromEntries(Object.keys(LANGS).map((l) => [l, LANGS[l].dir + fn(l)]));
export const homePaths = () => each(() => '');
export const blogPaths = () => each(() => 'blog/');
export const postPaths = (p) => each((l) => `blog/${slugOf(p, l)}/`);
export const roomPaths = (t) => each((l) => `${slugOf(t, l)}/`);
export const privacyPaths = () => each((l) => ({ az: 'mexfilik/', ru: 'konfidencialnost/', en: 'privacy/' }[l]));

export function routes(c) {
  const posts = livePosts(c);
  return [
    { kind: 'home', paths: homePaths() },
    ...c.types.items.filter(hasPage).map((item) => ({ kind: 'room', item, paths: roomPaths(item) })),
    ...(posts.length ? [{ kind: 'blog', paths: only(blogPaths(), posts.flatMap(langsOf)), date: posts.map((p) => p.updated || p.date).sort().at(-1) }] : []),
    ...posts.map((item) => ({ kind: 'post', item, paths: only(postPaths(item), langsOf(item)), date: item.updated || item.date })),
    { kind: 'privacy', paths: privacyPaths() },
  ];
}
export function findRoute(c, path) {
  for (const r of routes(c)) for (const lang of Object.keys(LANGS)) if (r.paths[lang] === path) return { ...r, lang };
  return null;
}
// Dərc etməzdən əvvəl: ünvanlar düzgün yazılıbmı, təkrarlanırmı
export function routeError(c) {
  const seen = new Set();
  const check = (o, name, folder) => {
    for (const lang of Object.keys(LANGS)) {
      const s = slugOf(o, lang);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length > 80) return `"${name}": ünvanda yalnız kiçik latın hərfi, rəqəm və tire ola bilər.`;
      if (!folder && TAKEN.has(s)) return `"${name}": "${s}" ünvanı saytın özü üçün ayrılıb.`;
      const at = `${lang}/${folder}${s}`;
      if (seen.has(at)) return `"${name}": bu ünvan artıq başqa səhifədə var (${s}).`;
      seen.add(at);
    }
    return '';
  };
  for (const t of c.types?.items || []) if (t.page?.body) { const e = check(t, t.title, ''); if (e) return e; }
  for (const p of c.blog?.posts || []) {
    if (!p.title?.trim()) return 'Bloqda başlığı olmayan yazı var.';
    if (p.on !== false && !(p.description?.trim() && p.body?.trim())) return `"${p.title}": təsvir və mətn yazılmalıdır, ya da yazını gizlədin.`;
    if (!/^\d{4}-\d\d-\d\d$/.test(p.date || '')) return `"${p.title}": tarix seçin.`;
    const e = check(p, p.title, 'blog/'); if (e) return e;
  }
  return '';
}
