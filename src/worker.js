import seed from './content.json';
import { digits, siteUrl } from '../public/shared/render.js';
import { renderFile, typeOf } from '../public/shared/docs.js';
import { routeError } from '../public/shared/routes.js';
import { UI, langOf, translate, put } from '../public/shared/lang.js';

const HOST = 'neapolhotel.com';
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const enc = new TextEncoder();
const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
class Fail extends Error { constructor(status, text) { super(text); this.status = status; } }
const need = (ok, status, text) => { if (!ok) throw new Fail(status, text); };
const text = (v, max) => String(v ?? '').trim().slice(0, max);

/* ---------- Aylıq kodlar ---------- */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTVXYZ'; // 0/O, 1/I/L kimi qarışan işarələr yoxdur
const CODE_LENGTH = 6;
const GRACE_DAYS = 3; // ayın əvvəlində kart dəyişənə qədər köhnə kod da keçir
const addMonths = (k, n) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const today = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); // Bakı vaxtı, UTC+4
const thisMonth = () => today().slice(0, 7);
const openMonths = () => (+today().slice(8) <= GRACE_DAYS ? [thisMonth(), addMonths(thisMonth(), -1)] : [thisMonth()]);
function newCode() {
  let c = '';
  while (c.length < CODE_LENGTH) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 232) c += LETTERS[n % 29]; // 232 = 29 * 8, bütün işarələr bərabər ehtimallıdır
  }
  return c;
}
// Çatmayan kodları yaradır, mövcud kodlara toxunmur
async function fillCodes(db, months) {
  const { results: rooms } = await db.prepare('SELECT id FROM rooms WHERE active = 1').all();
  const { results: have } = await db.prepare(`SELECT month, room FROM codes WHERE month IN (${months.map(() => '?').join()})`).bind(...months).all();
  const known = new Set(have.map((c) => `${c.month}/${c.room}`));
  const todo = months.flatMap((m) => rooms.filter((r) => !known.has(`${m}/${r.id}`)).map((r) => [m, r.id]));
  for (let i = 0; i < todo.length; i += 50) {
    await db.batch(todo.slice(i, i + 50).map(([m, r]) => db.prepare('INSERT INTO codes (month, room, code) VALUES (?, ?, ?) ON CONFLICT (month, room) DO NOTHING').bind(m, r, newCode())));
  }
  return todo.length;
}
async function roomOf(db, raw) {
  const code = String(raw ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  const months = openMonths();
  return db.prepare(`SELECT r.id, r.name FROM codes c JOIN rooms r ON r.id = c.room AND r.active = 1 WHERE c.code = ? AND c.month IN (${months.map(() => '?').join()})`).bind(code, ...months).first();
}

/* ---------- Cəhd limiti ---------- */
const visitor = (req) => { const ip = req.headers.get('CF-Connecting-IP') || 'local'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
async function hit(db, key, max, seconds) {
  const t = now();
  const row = await db.prepare(`INSERT INTO rate (key, n, reset) VALUES (?1, 1, ?2 + ?3)
    ON CONFLICT (key) DO UPDATE SET n = CASE WHEN reset < ?2 THEN 1 ELSE n + 1 END, reset = CASE WHEN reset < ?2 THEN ?2 + ?3 ELSE reset END RETURNING n`).bind(key, t, seconds).first();
  return row.n <= max;
}
const unhit = (db, key) => db.prepare('UPDATE rate SET n = n - 1 WHERE key = ? AND n > 0').bind(key).run();

/* ---------- Məzmun ---------- */
let release = 'dev'; // yerləşdirilmiş kodun nömrəsi: dəyişəndə hazır səhifələr yenidən qurulur
async function publish(db, content, who, note) {
  const out = await db.batch([
    db.prepare('INSERT INTO versions (at, who, note, content) VALUES (?, ?, ?, ?) RETURNING id').bind(now(), who, note, JSON.stringify(content)),
    db.prepare('DELETE FROM site'), // səhifələr ilk açılanda yenidən qurulur
    db.prepare('DELETE FROM versions WHERE id <= (SELECT MAX(id) FROM versions) - 200'),
  ]);
  return out[0].results[0].id;
}
const latest = async (db) => {
  const row = () => db.prepare('SELECT id, at, who, content FROM versions ORDER BY id DESC LIMIT 1').first();
  return (await row()) || (await publish(db, seed, 'Quraşdırma', 'Saytın ilk versiyası'), row());
};
/* Hazır səhifə "site" cədvəlində saxlanılır. ETag-da kodun və məzmunun nömrəsi var: biri dəyişəndə səhifə ilk açılışda yenidən qurulur. */
async function ready(db, key) {
  const get = () => db.prepare('SELECT v.id, s.body, s.etag FROM (SELECT MAX(id) AS id FROM versions) v LEFT JOIN site s ON s.key = ?').bind(key).first();
  const row = await get();
  if (row.id && row.etag?.startsWith(`"${release}-${row.id}-`)) return row;
  const v = await latest(db);
  const body = renderFile(JSON.parse(v.content), key, { build: new Date(v.at * 1000).toISOString() });
  if (body === null) return null;
  const etag = `"${release}-${v.id}-${(await sha(body)).slice(0, 16)}"`;
  await db.prepare('INSERT INTO site (key, body, etag) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET body = excluded.body, etag = excluded.etag').bind(key, body, etag).run();
  return { body, etag };
}
async function page(req, env, key, status = 200) {
  const row = await ready(env.DB, key);
  if (!row) return null;
  const headers = { ETag: row.etag, 'Cache-Control': 'no-cache', 'Content-Type': typeOf(key), 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Strict-Transport-Security': 'max-age=15552000' };
  if (new URL(req.url).hostname.endsWith('.workers.dev') || row.body.includes('name="robots" content="noindex')) headers['X-Robots-Tag'] = 'noindex';
  if (status === 200 && (req.headers.get('If-None-Match') || '').replace('W/', '') === row.etag) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : row.body, { status, headers });
}
async function visit(req, env, url) {
  const at = url.pathname;
  if (!['GET', 'HEAD'].includes(req.method) || at === '/admin' || at.startsWith('/admin/')) return env.ASSETS.fetch(req);
  if (['/sitemap.xml', '/robots.txt', '/llms.txt'].includes(at)) return page(req, env, at.slice(1));
  const clean = at.replace(/index\.html$/, '').replace(/\/*$/, '/').replace(/^\/+/, '/').toLowerCase();
  // Yalnız saytın öz ünvanlarına bənzəyən sorğu bazaya gedir
  const found = /^\/([a-z0-9-]+\/){0,3}$/.test(clean) && await page(req, env, clean.slice(1));
  if (found) return at === clean ? found : Response.redirect(`${url.origin}${clean}${url.search}`, 301);
  if (/\.[a-z0-9]{2,5}$/i.test(at)) return env.ASSETS.fetch(req);
  return page(req, env, `404/${langOf(at.split('/')[1])}`, 404);
}

/* ---------- Giriş ---------- */
const COOKIE = '__Host-neapol';
const cookie = (v, age) => ({ 'Set-Cookie': `${COOKIE}=${v}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}` });
async function whoami(req, db) {
  const t = (req.headers.get('Cookie') || '').match(/__Host-neapol=([0-9a-f]{64})/)?.[1];
  if (!t) return null;
  return db.prepare('SELECT u.id, u.login, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.until > ?').bind(await sha(t), now()).first();
}
async function signIn(db, user) {
  const t = random(32);
  await db.prepare('INSERT INTO sessions (token, user, until) VALUES (?, ?, ?)').bind(await sha(t), user, now() + 14 * DAY).run();
  return cookie(t, 14 * DAY);
}
const isHex = (s, n) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/.test(s);
async function invite(db, user) {
  const t = random(24);
  await db.batch([
    db.prepare('DELETE FROM invites WHERE user = ?').bind(user),
    db.prepare('INSERT INTO invites (token, user, until) VALUES (?, ?, ?)').bind(await sha(t), user, now() + 3 * DAY),
  ]);
  return t;
}

/* ---------- API ---------- */
const open = {
  async 'POST /code'({ db, req, body }) {
    const t = UI[langOf(body.lang)].api;
    const key = `code:${visitor(req)}`;
    need(await hit(db, key, 40, 900), 429, t.tries);
    const room = await roomOf(db, body.code);
    need(room, 422, t.code);
    await unhit(db, key);
    return { room: room.name };
  },
  async 'POST /order'({ db, req, body }) {
    const lang = langOf(body.lang);
    const t = UI[lang].api;
    const key = `code:${visitor(req)}`;
    need(await hit(db, key, 40, 900), 429, t.tries);
    const room = await roomOf(db, body.code);
    need(room, 422, t.code);
    await unhit(db, key);
    const content = JSON.parse((await latest(db)).content);
    need(content.look.sections.menu !== false, 409, t.closed);
    const dishes = new Map(content.menu.groups.flatMap((g) => g.items).map((d) => [d.id, d]));
    need(Array.isArray(body.items) && body.items.length && body.items.length <= 60, 400, t.empty);
    const seen = new Set();
    const items = body.items.map((x) => {
      const { id, n } = x || {};
      const d = dishes.get(id);
      need(d && !d.off, 409, d ? put(t.gone, { name: translate(d, 'name', lang) }) : t.removed);
      need(Number.isInteger(n) && n > 0 && n <= 20 && !seen.has(id), 400, t.count);
      seen.add(id);
      return { name: d.name, n, price: +d.price };
    });
    need(items.reduce((s, i) => s + i.n, 0) <= 60, 400, t.many);
    need(await hit(db, `order:${room.id}`, 8, 1800), 429, t.often);
    const total = Math.round(items.reduce((s, i) => s + i.n * i.price, 0) * 100) / 100;
    const note = text(body.note, 200);
    const { id } = await db.prepare('INSERT INTO orders (at, room, items, total, note) VALUES (?, ?, ?, ?, ?) RETURNING id').bind(now(), room.name, JSON.stringify(items), total, note).first();
    // Mesajı heyət oxuyur, ona görə yeməklərin adı həmişə Azərbaycan dilindədir
    const message = [`Salam! Yemək sifarişi №${id}`, '', ...items.map((i) => `${i.n} x ${i.name}`), '', `Kottec/otaq: ${room.name}`, ...(note ? [`Qeyd: ${note}`] : [])].join('\n');
    return { id, url: `https://wa.me/${digits(content.contact.whatsapp)}?text=${encodeURIComponent(message)}` };
  },
  async 'POST /login/start'({ db, body }) {
    const login = text(body.login, 60).toLowerCase();
    const u = await db.prepare('SELECT salt FROM users WHERE login = ?').bind(login).first();
    return { salt: u?.salt || (await sha(`neapol-salt:${login}`)).slice(0, 32) };
  },
  async 'POST /login'({ db, req, body }) {
    const login = text(body.login, 60).toLowerCase();
    const keys = [`login:${visitor(req)}`, `user:${login}`];
    for (const [i, k] of keys.entries()) need(await hit(db, k, i ? 20 : 8, 900), 429, 'Çox səhv cəhd oldu. 15 dəqiqə sonra yenidən yoxlayın.');
    const u = await db.prepare('SELECT id, salt, hash FROM users WHERE login = ?').bind(login).first();
    need(u?.hash && isHex(body.key, 64) && u.hash === (await sha(u.salt + body.key)), 401, 'Giriş adı və ya parol düzgün deyil.');
    await db.batch(keys.map((k) => db.prepare('DELETE FROM rate WHERE key = ?').bind(k)));
    return [{ ok: true }, await signIn(db, u.id)];
  },
  async 'POST /invite/check'({ db, body }) {
    const u = await db.prepare('SELECT u.name, u.login, u.role FROM invites i JOIN users u ON u.id = i.user WHERE i.token = ? AND i.until > ?').bind(await sha(String(body.token)), now()).first();
    need(u, 404, 'Bu dəvət linki artıq işləmir. Panelin sahibindən yenisini istəyin.');
    return u;
  },
  async 'POST /invite'({ db, body }) {
    const token = await sha(String(body.token));
    const i = await db.prepare('SELECT user FROM invites WHERE token = ? AND until > ?').bind(token, now()).first();
    need(i, 404, 'Bu dəvət linki artıq işləmir. Panelin sahibindən yenisini istəyin.');
    const login = text(body.login, 60).toLowerCase();
    need(/^[a-z0-9._@-]{3,60}$/.test(login), 400, 'Giriş adında yalnız latın hərfi, rəqəm, nöqtə və @ ola bilər, ən azı 3 işarə.');
    need(isHex(body.salt, 32) && isHex(body.key, 64), 400, 'Parol göndərilmədi.');
    need(!(await db.prepare('SELECT 1 FROM users WHERE login = ? AND id != ?').bind(login, i.user).first()), 409, 'Bu giriş adı tutulub.');
    const hash = await sha(body.salt + body.key);
    await db.batch([
      db.prepare('UPDATE users SET login = ?, salt = ?, hash = ? WHERE id = ?').bind(login, body.salt, hash, i.user),
      db.prepare('DELETE FROM invites WHERE user = ?').bind(i.user),
      db.prepare('DELETE FROM sessions WHERE user = ?').bind(i.user),
    ]);
    return [{ ok: true }, await signIn(db, i.user)];
  },
};

const STATUS = ['new', 'accepted', 'done', 'cancelled'];
const orderRow = (o) => ({ ...o, items: JSON.parse(o.items) });
const staff = {
  'GET /me': ({ user }) => user,
  async 'POST /logout'({ db, req }) {
    const t = (req.headers.get('Cookie') || '').match(/__Host-neapol=([0-9a-f]{64})/)?.[1];
    if (t) await db.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha(t)).run();
    return [{ ok: true }, cookie('', 0)];
  },
  async 'POST /password'({ db, user, req, body }) {
    need(await hit(db, `pass:${user.id}`, 8, 900), 429, 'Çox səhv cəhd oldu. 15 dəqiqə sonra yenidən yoxlayın.');
    const u = await db.prepare('SELECT salt, hash FROM users WHERE id = ?').bind(user.id).first();
    need(isHex(body.old, 64) && u.hash === (await sha(u.salt + body.old)), 401, 'İndiki parol düzgün deyil.');
    need(isHex(body.salt, 32) && isHex(body.key, 64), 400, 'Yeni parol göndərilmədi.');
    await db.batch([
      db.prepare('UPDATE users SET salt = ?, hash = ? WHERE id = ?').bind(body.salt, await sha(body.salt + body.key), user.id),
      db.prepare('DELETE FROM sessions WHERE user = ?').bind(user.id),
    ]);
    return [{ ok: true }, await signIn(db, user.id)];
  },
  async 'GET /orders'({ db, url }) {
    const before = +url.searchParams.get('before') || 1e12;
    const start = Math.floor(Date.parse(`${today()}T00:00:00+04:00`) / 1000);
    const [list, sum] = await db.batch([
      db.prepare('SELECT * FROM orders WHERE id < ? ORDER BY id DESC LIMIT 50').bind(before),
      db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total, SUM(status = 'new') AS fresh FROM orders WHERE at >= ? AND status != 'cancelled'").bind(start),
    ]);
    return { orders: list.results.map(orderRow), today: sum.results[0] };
  },
  async 'POST /orders/:id'({ db, id, body }) {
    need(STATUS.includes(body.status), 400, 'Belə vəziyyət yoxdur.');
    const o = await db.prepare('UPDATE orders SET status = ? WHERE id = ? RETURNING *').bind(body.status, id).first();
    need(o, 404, 'Sifariş tapılmadı.');
    return orderRow(o);
  },
  async 'GET /codes'({ db }) {
    await fillCodes(db, [thisMonth(), addMonths(thisMonth(), 1)]);
    const [rooms, codes] = await db.batch([
      db.prepare('SELECT id, name FROM rooms WHERE active = 1 ORDER BY pos, id'),
      db.prepare('SELECT month, room, code FROM codes WHERE month >= ? ORDER BY month').bind(addMonths(thisMonth(), -1)),
    ]);
    const months = {};
    for (const c of codes.results) (months[c.month] ??= {})[c.room] = c.code;
    return { rooms: rooms.results, months, now: thisMonth(), open: openMonths(), grace: GRACE_DAYS };
  },
};

const owner = {
  async 'GET /content'({ db }) { const v = await latest(db); return { id: v.id, at: v.at, who: v.who, content: JSON.parse(v.content) }; },
  async 'PUT /content'({ db, user, body }) {
    const v = await latest(db);
    need(v.id === body.base, 409, 'Bu arada sayt başqa cihazdan dəyişdirilib. Səhifəni yeniləyin.');
    const c = body.content;
    need(c?.seo && c.contact && c.look?.sections && c.menu?.groups && JSON.stringify(c).length < 900000, 400, 'Məzmun natamamdır.');
    need(digits(c.contact.whatsapp).length >= 9, 400, 'WhatsApp nömrəsi düzgün deyil.');
    need(/^https:\/\/[a-z0-9.-]+\/?/i.test(siteUrl(c)), 400, 'Saytın ünvanı https:// ilə başlamalıdır.');
    const ids = c.menu.groups.flatMap((g) => g.items).map((d) => d.id);
    need(new Set(ids).size === ids.length && ids.every(Boolean), 400, 'Menyuda təkrarlanan yemək var.');
    need(c.menu.groups.every((g) => g.items.every((d) => Number.isFinite(+d.price) && +d.price >= 0)), 400, 'Menyuda qiyməti düzgün olmayan yemək var.');
    const bad = routeError(c);
    need(!bad, 400, bad);
    return { id: await publish(db, c, user.name, text(body.note, 200) || 'Dəyişiklik'), at: now(), who: user.name };
  },
  async 'GET /versions'({ db }) { return (await db.prepare('SELECT id, at, who, note FROM versions ORDER BY id DESC LIMIT 60').all()).results; },
  async 'GET /versions/:id'({ db, id }) {
    const v = await db.prepare('SELECT content FROM versions WHERE id = ?').bind(id).first();
    need(v, 404, 'Versiya tapılmadı.');
    return JSON.parse(v.content);
  },
  async 'POST /media'({ db, req, url }) {
    const bytes = new Uint8Array(await req.arrayBuffer());
    need(bytes.length > 100 && bytes.length < 1800000, 413, 'Şəkil çox böyükdür.');
    const head = String.fromCharCode(...bytes.slice(0, 12));
    const type = head.startsWith('\xff\xd8\xff') ? ['jpg', 'image/jpeg'] : head.startsWith('RIFF') && head.endsWith('WEBP') ? ['webp', 'image/webp'] : null;
    need(type, 415, 'Yalnız şəkil yükləmək olar.');
    // Fayl adı şəkildə nə olduğunu desin: vip-kottec-qonaq-otagi-3f9a1c2b7d.webp
    const name = url.searchParams.get('name') || '';
    need(/^[a-z0-9-]{0,60}$/.test(name), 400, 'Şəklin adı düzgün deyil.');
    const id = `${name ? `${name}-` : ''}${random(name ? 5 : 8)}.${type[0]}`;
    await db.prepare('INSERT INTO media (id, type, bytes, at) VALUES (?, ?, ?, ?)').bind(id, type[1], bytes, now()).run();
    return { src: `media/${id}` };
  },
  async 'POST /rooms'({ db, body }) {
    const list = (Array.isArray(body.rooms) ? body.rooms : []).map((r) => ({ id: +r.id || 0, name: text(r.name, 40) })).filter((r) => r.name);
    need(list.length && list.length <= 200, 400, 'Ən azı bir kottec olmalıdır.');
    need(new Set(list.map((r) => r.name.toLowerCase())).size === list.length, 400, 'Eyni ad iki dəfə yazılıb.');
    await db.batch([
      db.prepare('UPDATE rooms SET active = 0'),
      ...list.map((r, i) => (r.id
        ? db.prepare('UPDATE rooms SET name = ?, pos = ?, active = 1 WHERE id = ?').bind(r.name, i, r.id)
        : db.prepare('INSERT INTO rooms (name, pos) VALUES (?, ?)').bind(r.name, i))),
    ]);
    const { results } = await db.prepare('SELECT DISTINCT month FROM codes WHERE month >= ?').bind(thisMonth()).all();
    await fillCodes(db, results.map((r) => r.month));
    return { ok: true };
  },
  async 'POST /codes/generate'({ db, body }) {
    const n = Math.min(12, Math.max(1, +body.months || 1));
    return { made: await fillCodes(db, Array.from({ length: n + 1 }, (_, i) => addMonths(thisMonth(), i))) };
  },
  async 'POST /codes/renew'({ db, body }) {
    need(/^\d{4}-\d\d$/.test(body.month) && body.month >= thisMonth(), 400, 'Keçmiş ayın kodu dəyişmir.');
    await (body.room ? db.prepare('DELETE FROM codes WHERE month = ? AND room = ?').bind(body.month, +body.room) : db.prepare('DELETE FROM codes WHERE month = ?').bind(body.month)).run();
    return { made: await fillCodes(db, [body.month]) };
  },
  async 'GET /users'({ db }) {
    return (await db.prepare('SELECT id, login, name, role, hash IS NOT NULL AS ready FROM users ORDER BY id').all()).results;
  },
  async 'POST /users'({ db, body }) {
    const name = text(body.name, 60);
    need(name && ['owner', 'staff'].includes(body.role), 400, 'Ad və səlahiyyət yazın.');
    const { id } = await db.prepare('INSERT INTO users (name, role) VALUES (?, ?) RETURNING id').bind(name, body.role).first();
    return { id, token: await invite(db, id) };
  },
  async 'POST /users/:id/invite'({ db, id }) {
    need(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first(), 404, 'İstifadəçi tapılmadı.');
    return { token: await invite(db, id) };
  },
  async 'DELETE /users/:id'({ db, id, user }) {
    need(id !== user.id, 400, 'Öz hesabınızı silə bilməzsiniz.');
    await db.batch(['sessions', 'invites'].map((t) => db.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(id)).concat(db.prepare('DELETE FROM users WHERE id = ?').bind(id)));
    return { ok: true };
  },
};

async function api(req, env, url) {
  const path = url.pathname.slice(4);
  const id = +(path.match(/\/(\d+)(?=\/|$)/)?.[1] || 0);
  const name = `${req.method} ${path.replace(/\/\d+(?=\/|$)/, '/:id')}`;
  if (req.method !== 'GET') {
    const site = req.headers.get('Sec-Fetch-Site');
    need(site ? site === 'same-origin' : req.headers.get('Origin') === url.origin, 403, 'Sorğu saytın özündən gəlməlidir.');
  }
  const ctx = { req, url, id, db: env.DB, body: {} };
  const guarded = staff[name] || owner[name];
  need(open[name] || guarded, 404, 'Belə ünvan yoxdur.');
  if (guarded) {
    ctx.user = await whoami(req, env.DB);
    need(ctx.user, 401, 'Daxil olun.');
    need(staff[name] || ctx.user.role === 'owner', 403, 'Bunun üçün sahib səlahiyyəti lazımdır.');
  }
  if (req.method !== 'GET' && name !== 'POST /media') {
    const raw = await req.text();
    need(raw.length < 1000000, 413, 'Sorğu çox böyükdür.');
    try { ctx.body = raw ? JSON.parse(raw) : {}; } catch { throw new Fail(400, 'Sorğu oxunmadı.'); }
    need(ctx.body && typeof ctx.body === 'object', 400, 'Sorğu oxunmadı.');
  }
  const out = await (open[name] || guarded)(ctx);
  return Array.isArray(out) && out.length === 2 && out[1]?.['Set-Cookie'] ? json(out[0], 200, out[1]) : json(out);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    release = env.RELEASE?.id?.slice(0, 8) || 'dev';
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (url.pathname.startsWith('/media/')) {
        const cached = await caches.default.match(req);
        if (cached) return cached;
        const m = await env.DB.prepare('SELECT type, bytes FROM media WHERE id = ?').bind(url.pathname.slice(7)).first();
        if (!m) return new Response('Tapılmadı', { status: 404 });
        const res = new Response(new Uint8Array(m.bytes), { headers: { 'Content-Type': m.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
        if (req.method === 'GET') ctx.waitUntil(caches.default.put(req, res.clone()));
        return res;
      }
      return await visit(req, env, url);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e.stack || e);
      return url.pathname.startsWith('/api/') ? json({ error: 'Serverdə xəta oldu. Bir az sonra yenidən yoxlayın.' }, 500) : new Response('Xəta oldu. Səhifəni yeniləyin.', { status: 500 });
    }
  },
  async scheduled(_, env) {
    await fillCodes(env.DB, [thisMonth(), addMonths(thisMonth(), 1)]);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE until < ?').bind(now()),
      env.DB.prepare('DELETE FROM invites WHERE until < ?').bind(now()),
      env.DB.prepare('DELETE FROM rate WHERE reset < ?').bind(now()),
    ]);
  },
};
