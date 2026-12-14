# @redaq/editor

[English](README.md)

Редакторы документов, таблиц и презентаций [Redaq](https://redaq.kz) в вашем веб-приложении. Файлы и
пользователи остаются в вашей системе, редакторы работают на сервере Redaq в вашей сети.

- `@redaq/editor` — открывает редактор на странице
- `@redaq/editor/react`, `@redaq/editor/vue` — компоненты (React 18+, Vue 3.3+)
- `@redaq/editor/server` — подписывает настройки и проверяет сохранённые файлы (Node.js 18+, Bun, Deno)

Типы TypeScript внутри, зависимостей нет. Лицензия пакета — MIT. Сервер Redaq — отдельный коммерческий
продукт с бесплатной редакцией: [установка](https://redaq.kz/docs) одной командой.

```bash
npm install @redaq/editor
```

## Как это работает

1. Ваш сервер подписывает настройки с коротким сроком: какой файл, какой пользователь, что ему можно.
2. Страница открывает с ними редактор. Сервер Redaq скачивает файл по вашей ссылке.
3. Новые версии приходят на ваш `callbackUrl`. Вы проверяете подпись и сохраняете файл.

## Сервер

```js
import { signConfig, verifyCallback } from '@redaq/editor/server';

const SECRET = process.env.HOST_JWT_SECRET; // из .env сервера Redaq; в браузер не передавайте

const token = signConfig(
  {
    document: { key: 'contract-42:v3', url: 'https://app.example.kz/files/42', fileType: 'docx', title: 'Договор.docx' },
    editor: { user: { id: 'u-17', name: 'Алия' }, lang: 'ru', callbackUrl: 'https://app.example.kz/redaq/callback' },
  },
  SECRET,
);

// POST callbackUrl; body — тело запроса как есть
const claims = verifyCallback({ authorization: req.headers.authorization, body, secret: SECRET, key: 'contract-42:v3' });
if (!claims) return res.writeHead(403).end();
if (claims.status === 'saved') await storeNewVersion(body);
res.writeHead(204).end();
```

`key` обозначает содержимое: все, кто открыл один `key`, правят вместе. Не меняйте его, пока файл меняется
только в редакторе, и никогда не отдавайте другому файлу. Перед запуском прочитайте,
[как выбирать `key`](https://redaq.kz/docs/integration) и что значат `superseded` и `base`.

`sessionApi({ server, key, secret })` показывает, кто в документе, сохраняет его сейчас или закрывает для всех.

## Страница

```js
import { openEditor } from '@redaq/editor';

const editor = await openEditor('https://docs.example.kz', 'editor', token); // элемент или его id
editor.on('saved', ({ at }) => console.log('сохранено', new Date(at)));
await editor.save();
```

Сам редактор загружается с вашего сервера Redaq, поэтому всегда той же версии, что и сервер.

## React

```jsx
import { RedaqEditor } from '@redaq/editor/react';

<RedaqEditor server="https://docs.example.kz" token={token} onSaved={({ at }) => {}} onError={({ code }) => {}} />
```

## Vue

```vue
<RedaqEditor server="https://docs.example.kz" :token="token" @saved="onSaved" @error="onError" />
```

Импорт — `import { RedaqEditor } from '@redaq/editor/vue'`. В обоих случаях компонент занимает всю высоту
родителя, а `ref` даёт доступ к командам редактора.

## Примеры

- [Node.js](examples/node): вся интеграция в одном файле — начните с него
- [React](examples/react/App.jsx), [Vue](examples/vue/App.vue)

События, команды, права и коды ошибок — в [руководстве интегратора](https://redaq.kz/docs/integration).

## Помощь

Ошибки пакета — в [issues](https://github.com/redaq-kz/editor/issues). Вопросы о сервере и лицензии, а также
всё о безопасности — на support@redaq.kz. Не публикуйте ключ лицензии и `HOST_JWT_SECRET`.
