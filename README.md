# Status Light

**3D-светофор, где каждая лампа — живой бэкенд-сервис.** Сломай любой прямо с сайта и посмотри, как система замечает сбой, ограничивает ущерб и восстанавливается сама.

![Status Light: база данных уронена, API отвечает из кэша](docs/screenshot.png)

| Лампа | Сервис | Что делает |
|---|---|---|
| Сердце | API | `GET /work` идёт в базу, при ошибке отвечает из кэша |
| Смайлик | База данных | `GET /query` за 20–60 мс |
| Клевер | Очередь | `POST /enqueue` кладёт задачу и пишет её в базу |
| Радуга | Кэш | `GET /get` за 2–8 мс, хранит последний удачный ответ базы |

Лампа горит — сервис здоров. Мерцает — тормозит. Гаснет с красным контуром — упал. Все посетители видят одно и то же состояние в реальном времени.

## Что тут продумано

- **Настоящие сбои.** Каждый сервис — отдельный HTTP-сервер на своём порту (7101–7104). Монитор и API ходят к ним реальными HTTP-запросами. «Уронить» закрывает порт, и монитор получает `ECONNREFUSED`.
- **Монитор.** `GET /health` каждые 2 с с таймаутом 1,5 с, скользящее окно из 10 проверок (доля успешных, p95, неудачи подряд), конечный автомат `UP → DEGRADED → DOWN` с гистерезисом: обратно в `UP` только после 3 здоровых проверок подряд.
- **Circuit breaker api → db.** 5 ошибок подряд или 50% из 20 → `open`. В этом состоянии API не ходит в базу и сразу отвечает из кэша, через 8 с переходит в `half-open` и делает один пробный запрос.
- **Автовосстановление.** Сбой, вызванный кнопкой, заканчивается сам через 20–40 с. Сервис, который лежит дольше 15 с, healer перезапускает (загрузка 3 с).
- **Инциденты.** Таймлайн каждого сбоя, MTTD и MTTR. Хранятся в MongoDB, а без неё — в памяти с тем же интерфейсом.
- **Лимиты.** Одно действие в 10 с с одного IP (token bucket) и не больше 2 сломанных сервисов одновременно.
- **Realtime.** WebSocket: снимок состояния при подключении, все события, переподключение с экспоненциальной задержкой.
- **«Под капотом».** Живая схема с бегущими пакетами, состояние breaker'а, спарклайны задержки, поток логов.

Логика статусов, breaker'а, лимитов и healer'а написана чистыми функциями без сети и покрыта тестами (`npm test`).

## Архитектура

```mermaid
flowchart LR
  subgraph Browser["Браузер (Next.js + Three.js)"]
    UI["3D-светофор, панель хаоса,<br/>инциденты, «Под капотом»"]
  end

  subgraph Server["Node.js-процесс (Fastify)"]
    HTTP["REST /api/*"]
    WS["WebSocket /ws"]
    Bus(("шина событий"))
    Chaos["chaos + rate limit"]
    Monitor["монитор<br/>окно + автомат статусов"]
    Breaker["circuit breaker"]
    Healer["healer"]
    Inc["инциденты"]
    Traffic["фоновый трафик"]

    subgraph Services["4 сервиса на внутренних портах"]
      API[":7101 api"]
      DB[":7102 db"]
      Q[":7103 queue"]
      C[":7104 cache"]
    end
  end

  Mongo[("MongoDB Atlas<br/>или память")]

  UI -- "POST /api/chaos" --> HTTP --> Chaos
  UI <-- "события" --> WS
  Chaos -- "режим сбоя" --> Services
  Traffic --> API & Q
  API -- "основной путь" --> Breaker --> DB
  API -. "запасной путь" .-> C
  Q --> DB
  Monitor -- "GET /health каждые 2 с" --> Services
  Healer -- "перезапуск" --> Services
  Monitor & Breaker & Chaos & Healer --> Bus
  Bus --> WS
  Bus --> Inc --> Mongo
```

## Структура

```
apps/
  server/   Fastify, ws, zod — сервисы, монитор, breaker, healer, хаос, инциденты
  web/      Next.js (App Router), @react-three/fiber, drei, postprocessing
packages/
  shared/   общие типы сообщений и статусов, расчёт MTTD/MTTR
```

## Локальный запуск

Нужен Node.js 22+.

```bash
npm install
npm run dev        # фронт на http://localhost:3000, бэк на http://localhost:8080
npm test           # unit-тесты бэка
```

MongoDB не обязательна: без `MONGODB_URI` инциденты хранятся в памяти. Чтобы проверить работу с базой:

```bash
docker compose up -d mongo
MONGODB_URI=mongodb://localhost:27017/status-light npm run dev
```

Переменные окружения — в `apps/server/.env.example` и `apps/web/.env.example`.

### Демо без бэкенда

`npm run build:demo -w apps/web` собирает статический сайт в `apps/web/out`. Сервер в нём работает прямо в браузере: те же чистые функции из `packages/shared` (окно, автомат статусов, breaker, лимиты, правило healer'а), но вместо HTTP — моделируемые задержки и отказы. Подходит для любого статического хостинга. Состояние у каждого посетителя своё.

## Доступность и производительность

- Сцена грузится через `next/dynamic` без SSR, интерфейс виден сразу. В скрытой вкладке рендер стоит на паузе.
- На телефоне нет параллакса, `dpr` не выше 1,5, Bloom в половинном разрешении.
- При `prefers-reduced-motion` камера не покачивается, лампы не мерцают (DEGRADED — просто тусклая лампа), пакеты на схеме не бегают.
- Без WebGL показывается 2D-версия: четыре лампы в тех же цветах.
- Всё управление доступно с клавиатуры, тосты озвучиваются через `aria-live`.

## Деплой

Бэкенд — на Render (один бесплатный web service), фронт — на Vercel, база — MongoDB Atlas (бесплатный тариф). Делай по порядку.

### 1. MongoDB Atlas (по желанию)

1. Создай бесплатный кластер M0 на [cloud.mongodb.com](https://cloud.mongodb.com).
2. **Database Access** → добавь пользователя с паролем.
3. **Network Access** → разреши `0.0.0.0/0` (у Render на бесплатном тарифе нет фиксированных IP).
4. **Connect → Drivers** → скопируй строку и добавь имя базы: `mongodb+srv://user:pass@cluster.xxxxx.mongodb.net/status-light`.

Без Atlas всё тоже работает: инциденты будут храниться в памяти и пропадут при перезапуске.

### 2. Бэкенд на Render

1. [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** → выбери этот репозиторий. Render прочитает `render.yaml`.
2. Заполни переменные:
   - `WEB_ORIGIN` — адрес фронта, например `https://status-light.vercel.app`. Пока его нет, поставь временное значение и поменяй после шага 3.
   - `MONGODB_URI` — строка из Atlas, или оставь пустой.
3. После деплоя проверь: `https://<имя>.onrender.com/healthz` → `{"ok":true,...}`.

### 3. Фронт на Vercel

1. [vercel.com/new](https://vercel.com/new) → импортируй репозиторий.
2. **Root Directory** → `apps/web`. Фреймворк определится как Next.js, установка и сборка берутся из `apps/web/vercel.json`.
3. **Environment Variables**:
   - `NEXT_PUBLIC_API_URL` = `https://<имя>.onrender.com`
   - `NEXT_PUBLIC_WS_URL` = `wss://<имя>.onrender.com/ws`
4. Deploy. Скопируй адрес и пропиши его в `WEB_ORIGIN` на Render (иначе CORS и WebSocket вернут отказ).

### Переменные окружения

| Переменная | Где | Пример |
|---|---|---|
| `PORT` | server | `8080` (Render задаёт сам) |
| `WEB_ORIGIN` | server | `https://status-light.vercel.app` |
| `MONGODB_URI` | server | строка из Atlas; если пусто — память |
| `NEXT_PUBLIC_API_URL` | web | `https://status-light.onrender.com` |
| `NEXT_PUBLIC_WS_URL` | web | `wss://status-light.onrender.com/ws` |

### Бесплатный тариф Render

Сервис засыпает после 15 минут без запросов, первое пробуждение занимает 30–50 секунд. Пока он просыпается, сайт показывает «Будим сервер…» с анимацией светофора.

## Шрифт заголовка

Огромное слово на фоне задумано шрифтом **Tkachenko Sketch 4F** (4th february). Он бесплатный на MyFonts,
но выдаётся под лицензией MyFonts, поэтому в репозиторий файл не положен. Пока его нет, браузер берёт похожий
рукописный **Amatic SC** (OFL, пакет `@fontsource/amatic-sc`). Чтобы включить оригинал: получите шрифт
с веб-лицензией, положите `apps/web/public/fonts/tkachenko-sketch-4f.woff2` и добавьте `@font-face`
с именем `"Tkachenko Sketch 4F"` в `apps/web/app/globals.css` — переменная `--font-sketch` уже его ждёт.
