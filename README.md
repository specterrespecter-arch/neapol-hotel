# Neapol Villas & Rooms

Hotelin saytı və idarəetmə paneli. Hər ikisi bir Cloudflare Worker-dir: https://neapolhotel.com və https://neapolhotel.com/admin/

- `public/` sayt faylları (dizayn, şəkillər, skript) və `public/admin/` panel
- `public/shared/render.js` məzmundan səhifəni, sitemap.xml və robots.txt fayllarını qurur
- `public/shared/lang.js` dillər (AZ `/`, RU `/ru/`, EN `/en/`): saytın sabit yazıları və tərcümə qaydası; `translations.js` hazır tərcümə lüğəti
- `src/worker.js` server: sifarişlər, kottec kodları, giriş, dərc, tarixçə
- `src/content.json` yalnız ilk məzmundur. Canlı məzmun D1 bazasındadır və paneldən dəyişir
- `migrations/` baza cədvəlləri
- kökdəki `index.html` köhnə GitHub Pages ünvanını yeni domenə yönləndirir

Mətn, menyu, qiymət, şəkil, SEO və kodlar üçün koda toxunmaq lazım deyil, hamısı paneldədir. Məzmunun əsli Azərbaycan dilindədir, rus və ingilis tərcüməsi paneldə yanında yazılır. Tərcümə boşdursa və ya Azərbaycan mətni sonradan dəyişibsə, saytda Azərbaycan mətni görünür.

## Lokal işlətmək

```bash
npm install
npx wrangler d1 migrations apply neapol --local
npm run dev
```

## Yerləşdirmək

```bash
npm run deploy
```

Kottec kodları və parollar heç vaxt bu repoya yazılmır.

Kottec, həyət və qaraj fotoları hotelindir, qalan bir hissəsi Pexels-dən şərti fotolardır. QR kod kitabxanası: qrcode-generator (MIT, Kazuhiko Arase). Şriftlər: Host Grotesk və kiril hərfləri üçün Onest (OFL).
