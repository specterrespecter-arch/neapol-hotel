/* Google Analytics: səhifə tam açılandan sonra yüklənir, ona görə saytı yavaşlatmır.
   Ünvanın # hissəsi (kottecin kodu orada ola bilər) Google-a getmir.
   Analytics-də "Enhanced measurement" söndürülmüş qalmalıdır: o, WhatsApp linkini mesajın mətni ilə birgə göndərir. */
(() => {
  const id = document.currentScript.dataset.ga;
  const w = window;
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  const clean = (u) => String(u || '').split('#')[0];
  const off = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  const eea = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ');
  gtag('consent', 'default', { ...off, analytics_storage: 'granted' });
  gtag('consent', 'default', { ...off, analytics_storage: 'denied', region: eea });
  gtag('js', new Date());
  gtag('set', { page_location: clean(location.href), page_referrer: clean(document.referrer) });
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    const h = a?.getAttribute('href') || '';
    // Mesajın mətni göndərilmir, yalnız hansı düymənin basıldığı
    if (/^https:\/\/wa\.me\//.test(h)) gtag('event', 'contact_whatsapp', { place: place(a) });
    else if (h.startsWith('tel:')) gtag('event', 'contact_call', { place: place(a) });
  }, true);
  addEventListener('neapol-order', () => gtag('event', 'food_order'));
  const place = (a) => a.closest('footer') ? 'footer' : a.closest('dialog') ? 'booking' : a.closest('header') ? 'header' : a.closest('.ask-box') ? 'text' : 'page';
  const load = () => { const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`; document.head.append(s); };
  const later = () => (w.requestIdleCallback ? requestIdleCallback(load, { timeout: 4000 }) : setTimeout(load, 1500));
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
