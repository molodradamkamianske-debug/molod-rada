# Внутрішня робота молодіжної роботи

## Файли
| Файл | Що в ньому |
|---|---|
| index.html | головна сторінка: вхід і каркас |
| css/style.css | усе оформлення |
| js/firebase-config.js | **ваші ключі Firebase** |
| js/data.js | підрозділи, посади, каталог KPI |
| js/store.js | спільна база та синхронізація |
| js/auth.js | вхід лише для дозволених пошт |
| js/app.js | навігація та спільні функції |
| js/pages/*.js | окремі сторінки |
| assets/logo.svg | логотип |
| firestore.rules | захист бази |

## Налаштування (один раз)
1. https://console.firebase.google.com → Add project.
2. Authentication → Sign-in method: увімкніть **Email/Password** та **Google**.
3. Firestore Database → Create database → Production mode.
4. Firestore → Rules: вставте весь вміст `firestore.rules` → Publish.
5. Project settings → Your apps → Web (`</>`): скопіюйте значення в `js/firebase-config.js`.
6. Додайте першу пошту (свою). Firestore → Data → Start collection `allowed`.
   - Document ID: ваша пошта малими літерами
   - поле `name` (string): Прізвище та Ім'я
   - поле `unit` (string): `Керівництво`
   - поле `position` (string): `Голова МР`
7. Опублікуйте папку (GitHub Pages або Firebase Hosting).
8. Authentication → Settings → Authorized domains: додайте домен сайту (наприклад `ім'я.github.io`).

Далі інші пошти додаються в самому застосунку: **Учасники → Дозволити пошту**.

## Перевірка на комп'ютері
Відкрийте термінал у папці та виконайте `python -m http.server 8000`, потім відкрийте http://localhost:8000.
Подвійний клік по index.html не підійде для входу через Google.
