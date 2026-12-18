# Главная страница: ночная 3D-сцена с поездом

Первый экран — закреплённая на 400% высоты экрана 3D-сцена (Three.js + GSAP ScrollTrigger + Lenis):
грузовой состав идёт по заснеженному ночному лесу, камера облетает его по ключевым кадрам,
в финале поезд разгоняется и исчезает в тумане. Ниже — секции на фоне ночного порта с контейнеровозом.

## Почему Next.js, а не Vite

Сайт уже работает на Next.js 16: трекинг, кабинет и админка живут там же. Отдельный проект на Vite
дал бы два фронтенда, два деплоя и дублирование шапки и форм. Поэтому сцена сделана как клиентский модуль
внутри Next.js. Сборщик — Turbopack, он работает так же быстро, как Vite.

Остальной стек — как в задании:
- TypeScript, Three.js r187;
- GSAP ScrollTrigger, Lenis;
- pmndrs/postprocessing.

Движок `src/landing/engine` не зависит от React и Next.js. Его можно перенести в проект на Vite
без изменений: функция `createEngine({ canvas, ... })`.

## Файлы

```
src/app/(landing)/
  layout.tsx            ночная палитра (.night), шапка, плавная прокрутка
  page.tsx              порядок секций
src/landing/
  config.ts             ВСЕ числа сцены: палитра, путь, состав, ключевые кадры камеры, эффекты, качество
  content.ts            тексты, контакты (заглушки помечены TODO)
  engine/
    index.ts            createEngine(): сборка сцены, цикл кадров, адаптивное качество, dispose
    curve.ts            путь: Catmull-Rom сплайн, точки и базис «вправо/вверх/вперёд» по метрам
    terrain.ts          снег с холмами, насыпь, шпалы (инстансы), мокрые рельсы
    forest.ts           ели: 2 уровня детализации, инстансы, снег по нормалям
    train.ts            локомотив и вагоны из примитивов, слияние геометрии, колёса, фары, луч прожектора
    snow.ts             снегопад в шейдере (бесконечная «коробка» вокруг камеры)
    env.ts              небо для отражений (PMREM), луна, звёзды, лунный и заполняющий свет
    camera.ts           камера по ключам, whip-переход, тряска Перлина, угловая скорость
    fx.ts               bloom, AgX-тонмаппинг, цветокоррекция, виньетка, зерно, аберрация, «линза»
    quality.ts          стартовый пресет по устройству и понижение при просадке FPS
    model.ts            необязательная загрузка GLB (Draco + KTX2) с прогрессом
    noise.ts            шум для рельефа и тряски
    textures.ts         процедурные текстуры бортов, снега, щебня
  ui/
    Hero.tsx            закреплённый герой: холст, тексты этапов, леттербокс, прелоадер, постер
    SmoothScroll.tsx    Lenis + ScrollTrigger, параллакс фонов [data-parallax]
    Header.tsx          прозрачная шапка, мобильное меню
    Sections.tsx        трекинг, услуги, почему мы, контейнеры, расчёт, контакты, подвал
    Calculator.tsx      ориентировочный расчёт перевозки
    Icons.tsx           иконки и знак LogisticAnora
scripts/landing-art/    рендер фонов-кораблей и постера (Playwright)
public/landing/         poster.jpg, ship-1..3.jpg
```

## Ключевые кадры камеры

Координаты заданы относительно поезда: x — вправо по ходу, y — вверх, z — метры по рельсам вперёд.
Ноль — точка в 10 м позади головы локомотива. Поскольку z отсчитывается по рельсам, на кривой камера
остаётся у пути. Правится в `CAMERA.keys` в `config.ts`.

| p (доля прокрутки) | Этап | Камера (x, y, z) | Смотрит на | FOV | Крен | Переход |
|---|---|---|---|---|---|---|
| 0.00 | S1 | 7.5, 1.1, −13 | 0, 2.6, 14 | 40° | 0° | — |
| 0.20 | S1 | 6.2, 0.9, −6 | −0.5, 2.8, 16 | 36° | −1.5° | плавный наезд |
| 0.30 | S2 | −5.4, 1.9, −4 | 1.2, 2.5, 16 | 50° | 2° | **whip** — резкий разворот на левый борт |
| 0.46 | S2 | −4.6, 2.0, −62 | 0.2, 2.2, −44 | 48° | 0.5° | плавно вдоль состава |
| 0.57 | S3 | −6, 38, −52 | 0, 0, −40 | 46° | 0° | плавный подъём (дрон) |
| 0.71 | S3 | 12, 52, 2 | 0, 0, −30 | 42° | 8° | облёт сверху |
| 0.80 | S4 | 3.2, 2.4, −178 | 0, 40, 30 | 36° | 0° | плавно назад и вниз, **камера замирает** |
| 1.00 | S4 | = 0.80 | = 0.80 | 36° | 0° | стоит; поезд разгоняется и уходит в туман |

Как движется поезд (`TRAIN_MOTION`):
- до p = 0.8 голова равномерно проходит путь от 400 до 900 м;
- после — разгон по закону q^2.6, до 2300 м, где поезд уходит в туман.

Тексты этапов (`STAGE_TEXT_RANGES`):

| Этап | Доли прокрутки | Анимация |
|---|---|---|
| 1 | 0–0.22 | появление с размытием и сдвигом (GSAP-таймлайн на той же прокрутке) |
| 2 | 0.27–0.48 | то же |
| 3 | 0.54–0.74 | то же |
| 4 | 0.80–1 | то же |

## Эффекты

| Эффект | Когда работает |
|---|---|
| Тряска камеры (шум Перлина) | Амплитуда растёт со скоростью поезда, максимум 9 см и 0,35° крена |
| Хроматическая аберрация | Растёт с угловой скоростью камеры, сильнее всего на whip-переходе |
| «Линза» (бочка) | На быстрых поворотах камеры |
| Bloom | Фары, хвостовые огни, луна |
| Зерно, виньетка, цветокоррекция | Всегда: холодный тил-нэви, придавленные тени |
| Леттербокс | Чёрные полосы на этапах 2–3 |

## Производительность и устройства

| Пресет | DPR | Ели | Снежинки | Тени | Bloom / аберрация / линза |
|---|---|---|---|---|---|
| high (компьютер) | 1.5 | 2800 | 14 000 | 2048 | да |
| medium | 1.25 | 1800 | 8 000 | 1024 | да |
| low (телефон, ≤4 ядер или ≤4 ГБ) | 1 | 900 | 2 600 | нет | нет (зерно и виньетка остаются) |

Как держится частота кадров:
- Если два окна по 1,5 с подряд дают меньше 48 FPS, качество опускается на шаг. Обратно не поднимается, чтобы не «прыгать».
- Пока герой за экраном, кадры не рисуются (ScrollTrigger `onToggle`).
- Отрисовку экономят инстансы (ели, шпалы, снег) и слияние геометрии вагонов: примерно 10 вызовов отрисовки на вагон.

## Состояния и доступность

| Ситуация | Что видит посетитель |
|---|---|
| Загрузка | Фирменный прелоадер с процентами: этапы сборки сцены и компиляция шейдеров |
| Нет WebGL2 или ошибка | Постер `poster.jpg` с тем же текстом и кнопками |
| Медленная сеть | Через 9 с — постер; сцена подменит его, когда догрузится |
| `prefers-reduced-motion` | Нет тряски, аберрации, линзы и леттербокса, нет Lenis; камера стоит в ключевом кадре этапа, смена этапа — через затемнение |
| Телефон | Облегчённая сцена; свайпы нативные (Lenis не перехватывает касания) |

Доступность:
- Тексты — настоящий DOM поверх холста: один `h1`, этапы 2–4 — `h2`.
- Холст скрыт от скринридеров (`aria-hidden`).
- Номера этапов 01–04 — кнопки, по ним можно перейти клавиатурой.
- Контраст: белый на затемнённой сцене; `#9fb4c6` на `#0a1622` — 8,9:1; тёмный текст на циане — 7:1.

## Ассеты: откуда и как оптимизировать

Сейчас в проекте нет ни одного чужого ассета: состав, лес, снег и текстуры строятся кодом.
Фоны-корабли и постер отрендерены своей сценой (`scripts/landing-art`).

1. **Готовая модель состава** — по желанию, для большей реалистичности.
   - Где взять: CC0 или купленная модель, например Sketchfab с лицензией CC0/CC-BY или маркетплейсы с коммерческой лицензией. Сохраните ссылку на источник и лицензию.
   - Как подготовить в Blender: назовите узлы `loco`, `wagon_box`, `wagon_gondola`; поезд смотрит вдоль +Z, ноль — центр вагона на уровне головки рельса; масштаб 1 = 1 м.
   - Оптимизация: `npx @gltf-transform/cli optimize in.glb public/landing/train.glb --compress draco --texture-compress ktx2`. Цель — до 6–8 МБ, 2K-текстуры, до 150 тыс. треугольников на состав.
   - Декодеры: скопируйте `node_modules/three/examples/jsm/libs/draco/` в `public/landing/draco/`, а `.../libs/basis/` — в `public/landing/basis/`.
   - Включение: `LOADING.trainModelUrl = "/landing/train.glb"` в `config.ts`. Прелоадер покажет прогресс загрузки.
2. **Фоны-корабли** — три кадра 16:9 по промптам ниже. Положите их в `public/landing/ship-1.jpg`, `ship-2.jpg`, `ship-3.jpg`.
   - Перед заливкой сожмите до 2560×1440, JPEG 80% или AVIF: `npx @squoosh/cli --mozjpeg '{"quality":80}' -d public/landing ship-*.png`.
   - Кадры лежат под тёмной подложкой, поэтому детали в тенях не критичны.
3. **Постер** — после изменений сцены: `npm run dev`, затем `BASE_URL=http://localhost:3000 node scripts/landing-art/render.mjs poster`.

## Промпты для фонов (контейнеровоз ночью)

Общее для всех трёх: одна палитра и один свет, чтобы кадры смотрелись серией. 16:9, 4K, без текста и логотипов.

1. **ship-1 — нос 3/4 у причала**
   > Photorealistic night shot of a large container ship moored at a port quay, low camera at water level, three-quarter view of the bow, stacks of weathered multicolored shipping containers, ship-to-shore gantry cranes overhead with small warm work lights, sodium quay lamps reflecting as long orange streaks on dark rippled water, thin low mist over the sea, cold teal-navy color grade with crushed blacks, a few cyan accent lights, moonlit overcast sky, cinematic 35mm lens, shallow depth of field, subtle film grain, 16:9, 4K, no text, no logos, no people

2. **ship-2 — борт целиком, широкий план**
   > Photorealistic wide side view at night of a long container ship along a port berth, full hull length across the frame, white accommodation tower with lit windows at the stern, colorful container stacks, gantry cranes silhouetted against a dark navy sky, warm port lights and their reflections on calm black water, drifting sea fog in the distance, cold teal-navy grade, crushed blacks, cinematic anamorphic look, subtle film grain, 16:9, 4K, no text, no logos, no people

3. **ship-3 — сверху, как с дрона**
   > Photorealistic aerial drone view at night looking down at a container ship at a port terminal, rows of stacked containers seen from above, gantry crane booms reaching over the deck, deck floodlights creating pools of warm light, dark sea with scattered light reflections, light mist over the water, city and port lights glowing far in the background, cold teal-navy color grade, crushed blacks, cinematic, subtle film grain, 16:9, 4K, no text, no logos, no people

Негативный промпт, если генератор его поддерживает:
`text, watermark, logo, brand names, people, daylight, oversaturated, cartoon, CGI look, distorted cranes`.

## Запуск

```bash
npm install
npm run dev                       # http://localhost:3000
npm run build && npm start        # рабочая сборка
node scripts/landing-art/render.mjs         # перерендерить фоны-корабли
BASE_URL=http://localhost:3000 node scripts/landing-art/render.mjs poster   # перерендерить постер
```

Если хочется поменять ракурс, скорость, лес или эффекты, всё лежит в `src/landing/config.ts`.
