# Neapol Villas & Rooms

Hotelin saytı və idarəetmə paneli. Hər ikisi bir Cloudflare Worker-dir: https://neapolhotel.com və https://neapolhotel.com/admin/

- `public/` sayt faylları (dizayn, şəkillər, skript) və `public/admin/` panel
- `public/shared/render.js` ana səhifəni və bütün səhifələrin ortaq hissəsini qurur; `docs.js` bloqu, kateqoriya səhifələrini, məxfiliyi, 404-ü, sitemap.xml, robots.txt və llms.txt fayllarını; `routes.js` bütün ünvanların siyahısıdır
- `public/track.js` Google Analytics: yalnız paneldə ID yazılanda işləyir, kottec kodunu və mesaj mətnini göndərmir
- `public/shared/lang.js` dillər (AZ `/`, RU `/ru/`, EN `/en/`): saytın sabit yazıları və tərcümə qaydası; `translations.js` hazır tərcümə lüğəti
- `src/worker.js` server: sifarişlər, kottec kodları, giriş, dərc, tarixçə
- `src/content.json` yalnız ilk məzmundur. Canlı məzmun D1 bazasındadır və paneldən dəyişir
- `migrations/` baza cədvəlləri
- kökdəki `index.html` köhnə GitHub Pages ünvanını yeni domenə yönləndirir

Mətn, menyu, qiymət, şəkil, SEO və kodlar üçün koda toxunmaq lazım deyil, hamısı paneldədir. Məzmunun əsli Azərbaycan dilindədir, rus və ingilis tərcüməsi paneldə yanında yazılır. Tərcümə boşdursa və ya Azərbaycan mətni sonradan dəyişibsə, saytda Azərbaycan mətni görünür. Bloq istisnadır: yazı yalnız tam tərcümə olunduğu dildə çıxır, köhnə tərcümə isə düzəldilənə qədər qalır.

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

Kottec, həyət və qaraj fotoları hotelindir, yemək fotolarının bir hissəsi və ümumi məqalələrin üz qabığı Pexels-dəndir. Məqalələrdə adı çəkilən yerlərin fotoları Vikimedia Commons-dandır: müəllif və lisenziya hər fotonun altında yazılıb, həmin fotoların kiçildilmiş variantları da öz lisenziyası ilə yayılır. QR kod kitabxanası: qrcode-generator (MIT, Kazuhiko Arase). Şriftlər: Host Grotesk və kiril hərfləri üçün Onest (OFL).
