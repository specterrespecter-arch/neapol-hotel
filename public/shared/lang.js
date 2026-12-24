/* Dillər: saytın sabit yazıları (UI) və məzmun tərcüməsinin qaydası.
   Məzmunun əsli Azərbaycan dilindədir. Tərcümə iki yerdən gəlir:
   1) paneldə yazılan: mətnin yanında saxlanır, obj.tr.ru.title
   2) hazır lüğət (translations.js): Azərbaycan mətni -> tərcümə
   Tərcümə yoxdursa və ya Azərbaycan mətni sonradan dəyişibsə, Azərbaycan mətni göstərilir.
   Məqalə və otaq səhifəsi istisnadır: orada köhnə tərcümə qalır, bir hərf düzəlişi bütöv səhifəni başqa dilə keçirməsin. */
import { WORDS } from './translations.js';

export const LANGS = { az: { name: 'Azərbaycan', locale: 'az_AZ', dir: '' }, ru: { name: 'Rus', locale: 'ru_RU', dir: 'ru/' }, en: { name: 'İngilis', locale: 'en_US', dir: 'en/' } };
export const OTHERS = ['ru', 'en'];
export const langOf = (v) => (Object.hasOwn(LANGS, v) ? v : 'az');
const KEYS = new Set(['title', 'text', 'booking', 'badge', 'lead', 'name', 'about', 'place', 'km', 'quote', 'q', 'a', 'alt', 'credit', 'description', 'shareTitle', 'shareText', 'address', 'city', 'body']);
export const isText = (path) => KEYS.has(path.at(-1)) && path.join('.') !== 'seo.name' && path[0] !== 'look';

const word = (lang, az) => {
  if (Object.hasOwn(WORDS, az)) return WORDS[az][lang];
  if (/^\d+([.,]\d+)? km$/.test(az)) return lang === 'ru' ? az.replace('km', 'км') : az;
  return /\p{L}/u.test(az) ? '' : az;
};
// Tərcümənin vəziyyəti: ok, none (yoxdur), old (Azərbaycan mətni sonradan dəyişib)
export function look(o, key, lang) {
  const az = o[key] ?? '';
  const t = o.tr?.[lang];
  if (!t || !Object.hasOwn(t, key)) { const v = word(lang, az); return { text: v, state: v || !az ? 'ok' : 'none' }; }
  const was = t.was?.[key];
  if (was !== undefined && was !== az) return { text: t[key], state: 'old' };
  return { text: t[key], state: t[key] || !az ? 'ok' : 'none' };
}
export const isDoc = (o) => 'body' in o || 'langs' in o;
export const translate = (o, key, lang) => { const t = look(o, key, lang); return ((t.state === 'ok' || (t.state === 'old' && isDoc(o))) && t.text) || o[key]; };

export function walk(v, fn, path = []) {
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) {
    if (k === 'tr') continue;
    const p = [...path, Array.isArray(v) ? +k : k];
    if (typeof x === 'string') { if (isText(p)) fn(v, k, p); } else walk(x, fn, p);
  }
}
export function localize(content, lang) {
  if (lang === 'az') return content;
  const c = structuredClone(content);
  walk(c, (o, k) => { o[`${k}`] = translate(o, k, lang); });
  return c;
}
export function gaps(content, lang) {
  const out = [];
  walk(content, (o, k, p) => { if (o[k].trim() && look(o, k, lang).state !== 'ok') out.push(p); });
  return out;
}
const tidy = (o, lang) => {
  const t = o.tr[lang];
  if (t.was && !Object.keys(t.was).length) delete t.was;
  if (!Object.keys(t).length) delete o.tr[lang];
  if (!Object.keys(o.tr).length) delete o.tr;
};
// Paneldə tərcümə yazılanda
export function setTranslation(o, key, lang, v) {
  o.tr ??= {}; const t = (o.tr[lang] ??= {});
  if (t.was) delete t.was[key];
  if (v === word(lang, o[key] ?? '')) delete t[key]; else t[key] = v;
  tidy(o, lang);
}
// Azərbaycan mətni dəyişməzdən əvvəl: köhnə tərcümə itmir, "yoxlanmalıdır" kimi qalır
export function keepTranslations(o, key, next) {
  for (const lang of OTHERS) {
    const { text } = look(o, key, lang);
    if (!text) continue;
    const was = o.tr?.[lang]?.was?.[key] ?? o[key];
    o.tr ??= {}; const t = (o.tr[lang] ??= {});
    if (next === was) { if (t.was) delete t.was[key]; if (text === word(lang, was)) delete t[key]; else t[key] = text; }
    else { t[key] = text; (t.was ??= {})[key] = was; }
    tidy(o, lang);
  }
}

/* page: HTML-dəki yazılar, doc: bloq və otaq səhifələri, js: script.js-in yazıları, api: serverin qonağa cavabları */
export const UI = {
  az: {
    sep: ',',
    page: {
      skip: 'Əsas məzmuna keç', nav: 'Əsas menyu', langs: 'Saytın dili', types: 'Kotteclər', menu: 'Menyu', perks: 'Xidmətlər', faq: 'Suallar', blog: 'Bloq',
      book: 'Rezerv et', in: 'Giriş', out: 'Çıxış', vacancy: 'Boş yer soruş', about: 'Haqqımızda', stars: '{n} ulduzlu hotel', seeTypes: 'Kotteclərə bax', askPrice: 'Qiymət soruş', photos: '{n} foto', photoView: 'Fotolar', prevPhoto: 'Əvvəlki foto', nextPhoto: 'Növbəti foto',
      prevPerk: 'Əvvəlki xidmətlər', nextPerk: 'Növbəti xidmətlər', groups: 'Menyu bölmələri', gone: 'Bitib',
      cart: 'Səbət', clear: 'Boşalt', empty: 'Hələ boşdur. Bəyəndiyiniz yeməyin yanındakı + düyməsini basın.', total: 'Cəmi', code: 'Kottecin kodu', note: 'Qeyd (istəyə görə)', noteHint: 'Məsələn, soğansız',
      send: 'Sifarişi WhatsApp-a göndər', cartHint: 'Hazırlanma vaxtını və yekun məbləği hotel mesajda təsdiqləyir.',
      booking: 'Rezervasiya', near: 'Yaxınlıqdakı yerlər', ask: 'Sualınızı yazın, mesajı sizin üçün hazırlayaq.', askHint: 'Bu şənbə boş kottec var?', askSend: 'Mesajı hazırla',
      fromIg: 'Instagram-dan', igLead: 'Kotteclərdən yeni kadrları {at} səhifəmizdə paylaşırıq.', seePost: 'Paylaşıma bax', prevPost: 'Əvvəlki paylaşım', nextPost: 'Növbəti paylaşım',
      faqCall: 'Burada cavab tapmasanız, zəng edin:', map: 'Xəritədə aç', close: 'Bağla', bookTitle: 'Rezervasiya sorğusu', category: 'Kateqoriya', message: 'Mesajınız',
      viaWa: 'WhatsApp ilə göndər', viaIg: 'Instagram-da yaz', call: 'Zəng et', bookHint: 'Sorğu göndəriləndən sonra boş yeri və qiyməti otel təsdiqləyir.',
    },
    doc: {book: 'Rezerv et', home: 'Ana səhifə', path: 'Səhifənin yeri', read: '{n} dəqiqəlik oxu', updated: 'Yenilənib: {d}', all: 'Bütün yazılar', more: 'Digər yazılar', write: 'WhatsApp-da yazın', call: 'Zəng edin', details: 'Ətraflı',
      hello: 'Salam! Boş yer və qiymət barədə məlumat verərdiniz.', asideTitle: 'Tarixi yazın, boş yeri və qiyməti deyək', asideText: 'Giriş {in}, çıxış {out}. {address}.',
      photos: 'Fotolar', others: 'Digər kateqoriyalar', pages: 'Səhifələr', privacy: 'Məxfilik', lostTitle: 'Belə səhifə yoxdur', lostText: 'Link köhnə ola bilər və ya ünvan səhv yazılıb. Axtardığınız böyük ehtimalla buradadır:',
      months: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'],
    },
    js: {
      dates: '{in} - {out} tarixləri üçün ', date: '{in} tarixi üçün ', book: 'Salam! {dates}{type} ilə maraqlanıram. Boş yer və qiymət barədə məlumat verərdiniz.', ask: 'Salam! {q}',
      copied: 'Mesaj kopyalandı. Instagram söhbətinə yapışdırıb göndərin.', copy: 'Mesajı kopyalayıb Instagram söhbətinə yapışdırın.',
      minus: '{name}: birini çıxar', plus: '{name}: birini əlavə et', add: '{name}: səbətə at', pill: 'Səbət: {n}',
      codeHelp: 'TV-nin yanındakı kartda yazılıb. Kartdakı QR kodu skan etsəniz, özü yazılır.', codeWait: 'Kod yoxlanılır…', codeOk: 'Kod təsdiqləndi.', codeFirst: 'Əvvəlcə 6 işarəli kodu yazın.', room: 'Kottec/otaq {room}',
      preview: 'Önizləmədə sifariş göndərilmir.', offline: 'İnternet bağlantısı yoxdur. Yenidən yoxlayın.', fail: 'Xəta oldu. Yenidən yoxlayın.', making: 'Sifariş hazırlanır…',
      done: 'Sifariş №{id} qeydə alındı. Təsdiq üçün mesajı ', doneLink: 'WhatsApp-da göndərin',
    },
    api: {
      tries: 'Çox səhv cəhd oldu. 15 dəqiqə sonra yenidən yoxlayın.', code: 'Bu kod düzgün deyil və ya vaxtı keçib. TV-nin yanındakı karta baxın.', closed: 'Yemək sifarişi hazırda bağlıdır.', empty: 'Səbət boşdur.',
      gone: '"{name}" bitib. Səhifəni yeniləyin.', removed: 'Səbətdəki yemək menyudan çıxarılıb. Səhifəni yeniləyin.', count: 'Say düzgün deyil.', many: 'Bir sifarişdə ən çox 60 porsiya ola bilər. Daha çoxu üçün zəng edin.', often: 'Bu kottecdən qısa müddətdə çox sifariş gəlib. Zəng edin, kömək edək.',
    },
  },
  ru: {
    sep: ',',
    page: {
      skip: 'Перейти к содержанию', nav: 'Главное меню', langs: 'Язык сайта', types: 'Коттеджи', menu: 'Меню', perks: 'Услуги', faq: 'Вопросы', blog: 'Блог',
      book: 'Забронировать', in: 'Заезд', out: 'Выезд', vacancy: 'Узнать о наличии', about: 'О нас', stars: 'Отель, звёзд: {n}', seeTypes: 'Смотреть коттеджи', askPrice: 'Узнать цену', photos: '{n} фото', photoView: 'Фотографии', prevPhoto: 'Предыдущее фото', nextPhoto: 'Следующее фото',
      prevPerk: 'Предыдущие услуги', nextPerk: 'Следующие услуги', groups: 'Разделы меню', gone: 'Закончилось',
      cart: 'Корзина', clear: 'Очистить', empty: 'Пока пусто. Нажмите + рядом с блюдом, которое вам понравилось.', total: 'Итого', code: 'Код коттеджа', note: 'Пожелания (необязательно)', noteHint: 'Например, без лука',
      send: 'Отправить заказ в WhatsApp', cartHint: 'Время приготовления и итоговую сумму отель подтвердит в переписке. Текст заказа будет на азербайджанском, чтобы персонал сразу его понял.',
      booking: 'Бронирование', near: 'Что рядом', ask: 'Напишите вопрос, а мы подготовим сообщение за вас.', askHint: 'Есть свободный коттедж на субботу?', askSend: 'Подготовить сообщение',
      fromIg: 'Из Instagram', igLead: 'Новые кадры из коттеджей мы публикуем на странице {at}.', seePost: 'Смотреть публикацию', prevPost: 'Предыдущая публикация', nextPost: 'Следующая публикация',
      faqCall: 'Не нашли ответ? Позвоните:', map: 'Открыть на карте', close: 'Закрыть', bookTitle: 'Запрос на бронирование', category: 'Категория', message: 'Ваше сообщение',
      viaWa: 'Отправить в WhatsApp', viaIg: 'Написать в Instagram', call: 'Позвонить', bookHint: 'После запроса отель подтвердит наличие мест и цену.',
    },
    doc: {book: 'Бронь', home: 'Главная', path: 'Где вы находитесь', read: '{n} мин чтения', updated: 'Обновлено: {d}', all: 'Все статьи', more: 'Другие статьи', write: 'Написать в WhatsApp', call: 'Позвонить', details: 'Подробнее',
      hello: 'Здравствуйте! Подскажите, пожалуйста, есть ли свободные места и какая цена.', asideTitle: 'Напишите дату, мы скажем, что свободно и сколько стоит', asideText: 'Заезд с {in}, выезд до {out}. {address}.',
      photos: 'Фотографии', others: 'Другие категории', pages: 'Страницы', privacy: 'Конфиденциальность', lostTitle: 'Такой страницы нет', lostText: 'Возможно, ссылка устарела или в адресе ошибка. Скорее всего, вам нужно одно из этого:',
      months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    },
    js: {
      dates: ' с {in} по {out}', date: ' с {in}', book: 'Здравствуйте! Интересует {type}{dates}. Подскажите, пожалуйста, есть ли свободные места и какая цена.', ask: 'Здравствуйте! {q}',
      copied: 'Сообщение скопировано. Вставьте его в чат Instagram и отправьте.', copy: 'Скопируйте сообщение и вставьте его в чат Instagram.',
      minus: '{name}: убрать одну порцию', plus: '{name}: добавить ещё одну', add: '{name}: в корзину', pill: 'Корзина: {n}',
      codeHelp: 'Код указан на карточке рядом с телевизором. Если отсканировать QR-код на ней, он введётся сам.', codeWait: 'Проверяем код…', codeOk: 'Код подтверждён.', codeFirst: 'Сначала введите код из 6 символов.', room: 'Коттедж/номер {room}',
      preview: 'В предпросмотре заказ не отправляется.', offline: 'Нет подключения к интернету. Попробуйте ещё раз.', fail: 'Произошла ошибка. Попробуйте ещё раз.', making: 'Готовим заказ…',
      done: 'Заказ №{id} записан. Чтобы подтвердить его, ', doneLink: 'отправьте сообщение в WhatsApp',
    },
    api: {
      tries: 'Слишком много неверных попыток. Попробуйте снова через 15 минут.', code: 'Код неверный или уже не действует. Проверьте карточку рядом с телевизором.', closed: 'Заказ еды сейчас недоступен.', empty: 'Корзина пуста.',
      gone: '«{name}» закончилось. Обновите страницу.', removed: 'Блюда из вашей корзины больше нет в меню. Обновите страницу.', count: 'Неверное количество.', many: 'В одном заказе может быть не больше 60 порций. Если нужно больше, позвоните нам.', often: 'Из этого коттеджа за короткое время пришло много заказов. Позвоните нам, мы поможем.',
    },
  },
  en: {
    sep: '.',
    page: {
      skip: 'Skip to main content', nav: 'Main menu', langs: 'Site language', types: 'Cottages', menu: 'Menu', perks: 'Services', faq: 'Questions', blog: 'Blog',
      book: 'Book now', in: 'Check-in', out: 'Check-out', vacancy: 'Check availability', about: 'About us', stars: '{n}-star hotel', seeTypes: 'See the cottages', askPrice: 'Ask for a price', photos: '{n} photos', photoView: 'Photos', prevPhoto: 'Previous photo', nextPhoto: 'Next photo',
      prevPerk: 'Previous services', nextPerk: 'Next services', groups: 'Menu sections', gone: 'Sold out',
      cart: 'Your basket', clear: 'Empty it', empty: 'Nothing here yet. Tap + next to a dish you like.', total: 'Total', code: 'Cottage code', note: 'Note (optional)', noteHint: 'For example, no onions',
      send: 'Send the order on WhatsApp', cartHint: 'The hotel confirms the preparation time and the final amount in the chat. The order text is in Azerbaijani so the staff can read it right away.',
      booking: 'Booking', near: 'Places nearby', ask: 'Type your question and we will prepare the message for you.', askHint: 'Is a cottage free this Saturday?', askSend: 'Prepare the message',
      fromIg: 'From Instagram', igLead: 'We share new photos from the cottages on our page, {at}.', seePost: 'View the post', prevPost: 'Previous post', nextPost: 'Next post',
      faqCall: 'Can’t find your answer? Call us:', map: 'Open in maps', close: 'Close', bookTitle: 'Booking request', category: 'Category', message: 'Your message',
      viaWa: 'Send on WhatsApp', viaIg: 'Message on Instagram', call: 'Call', bookHint: 'After you send the request, the hotel confirms availability and the price.',
    },
    doc: {book: 'Book', home: 'Home', path: 'You are here', read: '{n} min read', updated: 'Updated {d}', all: 'All articles', more: 'More articles', write: 'Message on WhatsApp', call: 'Call', details: 'Details',
      hello: 'Hello! Could you tell me what is available and what it costs?', asideTitle: 'Send us your date and we will tell you what is free and the price', asideText: 'Check-in from {in}, check-out by {out}. {address}.',
      photos: 'Photos', others: 'Other categories', pages: 'Pages', privacy: 'Privacy', lostTitle: 'This page does not exist', lostText: 'The link may be old or the address may have a typo. You were probably looking for one of these:',
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    },
    js: {
      dates: ' from {in} to {out}', date: ' from {in}', book: 'Hello! I am interested in a {type}{dates}. Could you tell me if it is available and what it costs?', ask: 'Hello! {q}',
      copied: 'Message copied. Paste it into the Instagram chat and send it.', copy: 'Copy the message and paste it into the Instagram chat.',
      minus: '{name}: remove one', plus: '{name}: add one more', add: '{name}: add to basket', pill: 'Basket: {n}',
      codeHelp: 'It is on the card next to the TV. Scan the QR code on the card and it fills in by itself.', codeWait: 'Checking the code…', codeOk: 'Code confirmed.', codeFirst: 'Enter the 6-character code first.', room: 'Cottage/room {room}',
      preview: 'Orders are not sent from the preview.', offline: 'No internet connection. Please try again.', fail: 'Something went wrong. Please try again.', making: 'Preparing your order…',
      done: 'Order №{id} is saved. To confirm it, ', doneLink: 'send the message on WhatsApp',
    },
    api: {
      tries: 'Too many wrong attempts. Try again in 15 minutes.', code: 'This code is wrong or has expired. Check the card next to the TV.', closed: 'Food ordering is closed at the moment.', empty: 'Your basket is empty.',
      gone: '"{name}" is sold out. Refresh the page.', removed: 'A dish in your basket is no longer on the menu. Refresh the page.', count: 'The quantity is not valid.', many: 'One order can have up to 60 portions. Call us if you need more.', often: 'This cottage has sent many orders in a short time. Call us and we will help.',
    },
  },
};
export const put = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
