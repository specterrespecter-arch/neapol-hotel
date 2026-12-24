/* Kiçik köməkçilər. Mətn həmişə mətn kimi yazılır, HTML kimi yox. */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k in el && !['list', 'form', 'width', 'height'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
const PATHS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', order: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', key: 'M8 11.5a4.500 4.500 0 100 9 4.500 4.500 0 000-9zM11.200 12.800L20 4M16 8l3 3M8 16h.01',
  menu: 'M7 3v7a2 2 0 004 0V3M9 12v9M16 3c-2 1-3 4-3 7h3zM16 3v18', text: 'M5 5h14M5 10h14M5 15h9M5 20h6', phone: 'M6 3h3l2 5-2.500 1.500a12 12 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', look: 'M12 3a9 9 0 100 18c2 0 2-1.500 1.500-2.500S14 16 15.500 16H18a3 3 0 003-3c0-5.500-4-10-9-10zM7.500 11h.01M11 7.500h.01M15.500 8.500h.01',
  history: 'M4 12a8 8 0 108-8 8 8 0 00-7 4M4 4v4h4M12 8v4l3 2', users: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 010 6M18 14.500c2.200.8 3.500 2.700 3.500 5.500',
  blog: 'M4 20l1-4L16.500 4.500a2 2 0 013 3L8 19zM14 7l3 3M12 20h8',
  user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4.500 20.500c.5-4 3.500-6 7.500-6s7 2 7.500 6',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5', plus: 'M12 5v14M5 12h14', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  ok: 'M5 12.500l4.500 4.500L19 7.500', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01', burger: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', out: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9', print: 'M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z', renew: 'M19 5v5h-5M5 19v-5h5M18.500 10A7 7 0 006 8M5.500 14A7 7 0 0018 16',
};
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('i');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', PATHS[name]);
  s.append(p);
  return s;
}
export const iconBtn = (name, label, onclick, extra = {}) => h('button.icon-btn', { type: 'button', title: label, 'aria-label': label, onclick, ...extra }, icon(name));
export function toast(text, { bad = false, action, run } = {}) {
  const box = document.getElementById('toasts');
  const t = h('div.toast', { class: bad ? 'bad' : '' }, h('span', null, text), action && h('button', { type: 'button', onclick: () => { t.remove(); run(); } }, action));
  box.append(t);
  setTimeout(() => t.remove(), action || bad ? 9000 : 4500);
}
export function confirmBox(title, body, yes, { danger = false } = {}) {
  return new Promise((done) => {
    const d = h('dialog.box', { onclose: () => { d.remove(); done(d.returnValue === 'yes'); } },
      h('form', { method: 'dialog' }, h('h2', null, title), h('p', null, body),
        h('div.box-foot', null, h('button.btn.quiet', { value: 'no' }, 'Ləğv et'), h('button.btn', { value: 'yes', class: danger ? 'danger' : '' }, yes))));
    document.body.append(d);
    d.showModal();
  });
}
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const pad = (n) => String(n).padStart(2, '0');
// Bakı vaxtı (UTC+4). Brauzerlərin çoxu Azərbaycan dilində ay adlarını bilmir, ona görə özümüz yazırıq
export function when(sec) {
  const d = new Date((sec + 4 * 3600) * 1000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
export const fill = (el, ...kids) => { el.replaceChildren(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false)); return el; };
export const monthName = (k) => `${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
export const niceCode = (c) => `${c.slice(0, 3)}-${c.slice(3)}`;
export class ApiError extends Error { constructor(status, text) { super(text); this.status = status; } }
export async function api(method, path, body) {
  const raw = body instanceof Blob;
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers: body && !raw ? { 'Content-Type': 'application/json' } : {}, body: raw ? body : body && JSON.stringify(body) });
  } catch { throw new ApiError(0, 'Serverə qoşulmaq alınmadı. İnternet bağlantısını yoxlayın.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'Xəta oldu. Yenidən yoxlayın.');
  return data;
}
/* Parol serverə getmir: brauzerdə 600 000 dəfə emal olunur, serverə yalnız nəticə göndərilir */
export async function stretch(password, saltHex) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Uint8Array.from(saltHex.match(/../g), (x) => parseInt(x, 16)) }, raw, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const newSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
