// После `next build` в демо-режиме: шрифты в CSS должны ссылаться относительно самого CSS-файла,
// чтобы статический сайт открывался из любой папки.
import { readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const out = new URL("../out/", import.meta.url).pathname;
const cssDir = join(out, "_next/static/css");
for (const f of readdirSync(cssDir)) {
  const p = join(cssDir, f);
  writeFileSync(p, readFileSync(p, "utf8").replace(/url\((?:\.\/)?_next\/static\/media\//g, "url(../media/"));
}

const html = join(out, "index.html");
const meta =
  '<meta name="claude:search" content="Интерактивный 3D-светофор на Three.js, где каждая лампа — живой бэкенд-сервис: API, база данных, очередь и кэш. Посетитель ломает сервисы кнопками и смотрит, как монитор, circuit breaker и автовосстановление справляются со сбоем. Есть живая схема запросов, логи и инциденты с MTTD и MTTR."/>';
writeFileSync(html, readFileSync(html, "utf8").replace("</title>", "</title>" + meta));
rmSync(join(out, "404.html"), { force: true });
console.log("demo: пути и мета-теги исправлены");

// Хостинг артефактов не принимает пути с «_» в начале: переносим _next → assets
// и убираем файлы Pages Router, которые App Router не загружает.
import { renameSync, existsSync } from "node:fs";
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
if (existsSync(join(out, "_next"))) renameSync(join(out, "_next"), join(out, "assets"));
for (const f of walk(join(out, "assets"))) {
  const rel = f.slice(out.length);
  if (rel.split("/").some((seg) => seg.startsWith("_"))) rmSync(f);
}
for (const f of [...walk(join(out, "assets")), join(out, "index.html"), join(out, "index.txt")]) {
  if (!/\.(js|html|txt|css)$/.test(f)) continue;
  const src = readFileSync(f, "utf8");
  const next = src.replaceAll("./_next/", "./assets/").replaceAll('"/_next/', '"/assets/').replaceAll('+"/_next/"', '+"/assets/"');
  if (next !== src) writeFileSync(f, next);
}
console.log("demo: _next → assets");
