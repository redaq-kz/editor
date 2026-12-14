# @redaq/editor

[Русский](README.ru.md)

Put the [Redaq](https://redaq.kz) document, spreadsheet and presentation editors into your own web app.
Your system keeps the files and the users; the editors run on a Redaq server in your network.

- `@redaq/editor` — opens the editor on a page
- `@redaq/editor/react`, `@redaq/editor/vue` — components (React 18+, Vue 3.3+)
- `@redaq/editor/server` — signs the settings and checks saved files (Node.js 18+, Bun, Deno)

TypeScript types included, no dependencies. The package is MIT-licensed. The Redaq server is a separate
commercial product with a free edition: [install it](https://redaq.kz/docs) with one command.

```bash
npm install @redaq/editor
```

## How it works

1. Your server signs a short-lived config: which file, which user, what they may do.
2. The page opens the editor with it. The Redaq server downloads the file from your URL.
3. New versions come back to your `callbackUrl`. You check the signature and store the file.

## Server

```js
import { signConfig, verifyCallback } from '@redaq/editor/server';

const SECRET = process.env.HOST_JWT_SECRET; // from the Redaq server's .env; never send it to the browser

const token = signConfig(
  {
    document: { key: 'contract-42:v3', url: 'https://app.example.com/files/42', fileType: 'docx', title: 'Contract.docx' },
    editor: { user: { id: 'u-17', name: 'Aliya' }, callbackUrl: 'https://app.example.com/redaq/callback' },
  },
  SECRET,
);

// POST callbackUrl; `body` is the raw request body
const claims = verifyCallback({ authorization: req.headers.authorization, body, secret: SECRET, key: 'contract-42:v3' });
if (!claims) return res.writeHead(403).end();
if (claims.status === 'saved') await storeNewVersion(body);
res.writeHead(204).end();
```

`key` names the content: everyone who opens one key edits together. Keep it while the file changes only
in the editor, and never give it to another file. Read
[how to choose `key`](https://redaq.kz/docs/integration) and what `superseded` and `base` mean before production.

`sessionApi({ server, key, secret })` tells who is in a document, saves it now or closes it for everyone.

## Page

```js
import { openEditor } from '@redaq/editor';

const editor = await openEditor('https://docs.example.com', 'editor', token); // element or its id
editor.on('saved', ({ at }) => console.log('saved', new Date(at)));
await editor.save();
```

The editor itself is loaded from your Redaq server, so it always matches the server's version.

## React

```jsx
import { RedaqEditor } from '@redaq/editor/react';

<RedaqEditor server="https://docs.example.com" token={token} onSaved={({ at }) => {}} onError={({ code }) => {}} />
```

## Vue

```vue
<RedaqEditor server="https://docs.example.com" :token="token" @saved="onSaved" @error="onError" />
```

With `import { RedaqEditor } from '@redaq/editor/vue'`. In both frameworks the component fills its parent's
height, and `ref` gives access to the editor's commands.

## Examples

- [Node.js](examples/node): a complete host in one file — run it first
- [React](examples/react/App.jsx), [Vue](examples/vue/App.vue)

Events, commands, permissions and error codes: [integration guide](https://redaq.kz/docs/integration).

## Help

Bugs in this package: [issues](https://github.com/redaq-kz/editor/issues). Questions about the server or a
license, and anything about security: support@redaq.kz. Never post your license key or `HOST_JWT_SECRET`.
