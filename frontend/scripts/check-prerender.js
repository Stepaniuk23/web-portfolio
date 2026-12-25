/*
 * Проверка готовых HTML после сборки. Запускается сама в конце "npm run build".
 * Если хоть одна страница не в порядке, сборка завершается с ошибкой —
 * и пустая или сломанная страница не попадёт на сайт.
 *
 * Отдельно: node scripts/check-prerender.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const BUILD = path.join(ROOT, "build");
const LANGUAGES = ["en", "cs", "uk", "ru"];

const read = (file) => fs.readFileSync(file, "utf8");
const readJson = (rel) => JSON.parse(read(path.join(ROOT, rel)));
const each = (fn) => Object.fromEntries(LANGUAGES.map((l) => [l, fn(l)]));

const locales = each((l) => readJson(`src/i18n/locales/${l}.json`));
const content = each((l) =>
  l === "en" ? {} : readJson(`src/i18n/content/${l}.json`),
);

const problems = [];
const count = (html, re) => (html.match(re) || []).length;
const exists = (url) => fs.existsSync(path.join(BUILD, decodeURI(url)));
const pageFile = (url) => (url === "/" ? "index.html" : `${url.slice(1)}.html`);

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");

const squeeze = (s) => s.replace(/\s+/g, " ").trim();

// Только видимый текст: без скриптов и тегов
const visibleText = (html) =>
  squeeze(
    decode(
      html
        .replace(/<(script|noscript|style)\b[\s\S]*?<\/\1>/g, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<[^>]+>/g, " "),
    ),
  );

function checkPage(url) {
  const fail = (message) => problems.push(`${url}: ${message}`);
  if (!exists(pageFile(url))) return fail("нет HTML-файла");

  const html = read(path.join(BUILD, pageFile(url)));
  const split = html.indexOf("<body");
  const head = html.slice(0, split);
  const body = html.slice(split);
  const text = visibleText(body);

  const [, prefix, rest] = url.match(/^\/(cs|uk|ru)?(?:\/|$)(.*)$/) || [];
  const lang = prefix || "en";
  const t = locales[lang];

  // 1. Текст на нужном языке
  if (!html.includes(`<html lang="${lang}"`)) fail(`<html lang> не "${lang}"`);
  if (!/<h1\b/.test(body)) fail("в <body> нет заголовка h1");
  const expected = [t.nav.about, t.nav.contact, t.footer.motto, t.footer.rights];
  const [section, id] = (rest ?? "").split("/");
  const story =
    id && content[lang][section === "weddings" ? "stories" : "editorials"]?.[id];
  if (story) expected.push(story.content.intro, story.content.aftermath);
  for (const phrase of expected) {
    if (!text.includes(squeeze(phrase))) fail(`нет текста «${phrase.slice(0, 50)}»`);
  }

  // 2. Ссылки: они есть и ведут на существующие страницы
  const links = [...body.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((m) => m[1]);
  if (links.length < 10) fail(`мало ссылок: ${links.length}`);
  for (const href of new Set(links)) {
    if (href.startsWith("/") && !exists(pageFile(href))) {
      fail(`ссылка на несуществующую страницу ${href}`);
    }
  }

  // 3. Теги: ровно по одному и только в <head>
  const tags = {
    title: /<title\b/g,
    description: /<meta\b[^>]*name="description"/g,
    canonical: /<link\b[^>]*rel="canonical"/g,
    "og:title": /<meta\b[^>]*property="og:title"/g,
    "og:url": /<meta\b[^>]*property="og:url"/g,
  };
  for (const [name, re] of Object.entries(tags)) {
    if (count(head, re) !== 1) fail(`в <head> тегов ${name}: ${count(head, re)}`);
  }
  if (count(head, /<link\b[^>]*hreflang=/gi) !== LANGUAGES.length + 1) {
    fail("неверное число hreflang");
  }
  if (/<(title|meta|link)\b/.test(body)) fail("теги для <head> попали в <body>");
  if (/noindex/.test(html)) fail("на странице noindex");

  // 4. Все файлы /static/... и /images/... существуют
  const files = html.match(/(?<=["'(])\/(?:static|images)\/[^"')\s]+/g) || [];
  for (const file of new Set(files)) {
    if (!exists(file)) fail(`нет файла ${file}`);
  }
  if (!/<img\b/.test(body) && !/-policy$/.test(url)) fail("нет фотографий");
  if (/<img\b[^>]*src="(?!\/static\/|data:)/.test(body)) fail("странный адрес фото");

  // 5. Баннера cookie нет
  if (body.includes("cookie-banner") || text.includes(squeeze(t.cookie.text))) {
    fail("в HTML попал баннер cookie");
  }

  // 6. Данные для Google (JSON-LD) читаются
  for (const [, json] of body.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    try {
      JSON.parse(json);
    } catch {
      fail("повреждён JSON-LD");
    }
  }
}

const sitemap = [
  ...read(path.join(BUILD, "sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g),
].map((m) => new URL(m[1]).pathname);
if (!sitemap.length) problems.push("sitemap.xml пуст");

const policies = LANGUAGES.flatMap((l) =>
  ["privacy-policy", "cookie-policy"].map((p) => (l === "en" ? `/${p}` : `/${l}/${p}`)),
);
const pages = [...sitemap, ...policies];
pages.forEach(checkPage);

// Пустая оболочка для галерей и 404: без текста и без canonical
const shell = read(path.join(BUILD, "app.html"));
if (!shell.includes('<div id="root"></div>')) problems.push("app.html: оболочка не пустая");
if (/rel="canonical"|hreflang=/.test(shell)) problems.push("app.html: лишний canonical или hreflang");

const lastRule = readJson("vercel.json").rewrites.at(-1);
if (lastRule.source !== "/(.*)" || lastRule.destination !== "/app") {
  problems.push('vercel.json: последнее правило должно быть "/(.*)" -> "/app"');
}

if (problems.length) {
  console.error(`Проверка HTML: ошибок ${problems.length}`);
  problems.forEach((p) => console.error(` - ${p}`));
  process.exit(1);
}
console.log(`Проверка HTML: ${pages.length} страниц в порядке (в sitemap ${sitemap.length}).`);
