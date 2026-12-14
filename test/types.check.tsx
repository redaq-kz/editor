// Compile-only: the .d.ts files as a host would use them (`bunx tsc -p test`).
import { createRef } from 'react';
import { openEditor, type Editor } from '../index.js';
import { RedaqEditor } from '../react.js';
import { RedaqEditor as VueEditor } from '../vue.js';
import { h } from 'vue';
import { sessionApi, signConfig, verifyCallback } from '../server.js';

async function browser(el: HTMLElement) {
  const ed = await openEditor('https://docs.example', el, 't');
  ed.on('saved', ({ at, reason }) => at.toFixed() + reason);
  ed.on('users', (people) => people.map((p) => p.name));
  const { at } = await ed.save();
  return at;
}

const ref = createRef<Editor>();
const page = (
  <RedaqEditor ref={ref} server="https://docs.example" token="t" onSaved={(s) => s.at} onPickImage={() => {}} />
);

async function server(body: Uint8Array) {
  const token = signConfig({ document: { key: 'k', url: 'u', fileType: 'docx', sha256: 'ab' }, editor: { user: { id: 'a' } } }, 's');
  const claims = verifyCallback({ authorization: 'Bearer x', body, secret: 's', key: 'k' });
  if (claims?.status === 'saved' && !claims.base?.includes('ab')) claims.authors.map((a) => a.name);
  if (claims?.status === 'superseded' && claims.reason === 'replaced') claims.authors.map((a) => a.id);
  const state = await sessionApi({ server: 'https://docs.example', key: 'k', secret: 's' }).get();
  return [token, state.users];
}

const vue = h(VueEditor, { server: 'https://docs.example', token: 't', onSaved: (s) => s.at });

export { browser, page, server, vue };
