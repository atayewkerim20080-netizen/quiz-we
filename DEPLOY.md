# Деплой на Render + Upstash Redis — бесплатно, без ноутбука

Сайт будет жить на `onrender.com`, данные — в Upstash Redis. Всё бесплатно, карта не нужна.

> MongoDB Atlas в вашем регионе отдаёт ошибку 403, поэтому используется Upstash — он работает.

## Шаг 1. База данных Upstash Redis

Я уже создал временную базу и загрузил в неё демо-тест на 10 вопросов. Её нужно забрать себе, иначе она исчезнет через 3 дня.

1. Откройте ссылку: https://upstash.com/start-redis/console/58364bab-ebd5-48bf-a822-67fffaa58776
2. Зарегистрируйтесь (Google, GitHub или почта) — бесплатно.
3. Нажмите **Claim** / «Забрать базу». Теперь она ваша и не исчезнет.
4. В консоли базы найдите раздел **REST API** и скопируйте два значения:
   - `UPSTASH_REDIS_REST_URL` — адрес вида `https://...upstash.io`
   - `UPSTASH_REDIS_REST_TOKEN` — длинный токен
5. Сохраните их в блокнот.

Если не хотите забирать временную базу, можно создать свою: https://console.upstash.com → **Create database** → Name `quiz`, Type **Free**, регион любой → скопировать URL и token из REST API.

## Шаг 2. Код на GitHub

**Регистрация:** https://github.com/signup  
**Новый репозиторий:** https://github.com/new

1. Зарегистрируйтесь (бесплатно).
2. Создайте репозиторий:
   - Name: `quiz-web`
   - **Public**
   - галочки README / .gitignore / license **не ставьте**
   - **Create repository**
3. Распакуйте `quiz-web-deploy.zip` (лежит в папке `quiz-web`).
4. В репозитории: **Add file → Upload files** → перетащите **всё содержимое** распакованной папки (файлы `server.js`, `package.json`, папки `lib`, `public`, `test`, `data` и т.д.).
5. **Commit changes**.
6. Скопируйте адрес репозитория: `https://github.com/ваш_логин/quiz-web`.

## Шаг 3. Сервер на Render

**Регистрация:** https://dashboard.render.com/register  
**Новый сервис:** https://dashboard.render.com/new/web-service

1. Регистрируйтесь кнопкой **Sign up with GitHub** — репозиторий будет сразу виден.
2. **New → Web Service** → выберите `quiz-web` → **Connect**.
3. Заполните:
   - **Name:** `quiz-web`
   - **Region:** Frankfurt
   - **Branch:** `main` (если покажет `master` — выберите его)
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** **Free**
4. **Advanced → Add Environment Variable**, добавьте две переменные:
   - `UPSTASH_REDIS_REST_URL` = адрес из шага 1
   - `UPSTASH_REDIS_REST_TOKEN` = токен из шага 1
5. **Create Web Service**. Ждите 2–5 минут до статуса **Live**.
6. Проверьте: `https://quiz-web.onrender.com/health` → `{"ok":true}`.

## Что прислать мне

Два адреса:
1. GitHub-репозиторий;
2. сайт на Render (`https://quiz-web.onrender.com`).

Пароли и токены присылать **не нужно** — я проверю всё по публичным адресам.

## Важно

- Render Free засыпает после 15 минут без запросов и просыпается за ~1 минуту при первом открытии. Ссылка работает без вашего ноутбука, просто первый вход медленнее.
- Ответы не теряются: они хранятся в Upstash, а не на диске Render.
- Ссылку с результатами (с токеном преподавателя) никому не отправляйте.
