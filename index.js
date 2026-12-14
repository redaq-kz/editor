/**
 * @redaq/editor — the editors in a host's page.
 *
 *   import { openEditor } from '@redaq/editor';
 *   const editor = await openEditor('https://docs.example.kz', element, configToken);
 *   editor.on('saved', ({ at }) => …);
 *
 * The editor itself comes from the server (`/api.js`), so it always matches the server's
 * version; this module only loads it and types it.
 */

/** api.js by its address: loaded once, then shared. */
const loading = new Map();

/** Loads `<server>/api.js` once and resolves to its `Redaq` namespace. */
export function loadApi(server) {
  const src = new URL('/api.js', server).href;
  let api = loading.get(src);
  if (!api) {
    api = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      const fail = () => {
        loading.delete(src);
        script.remove();
        reject(new Error('api_not_loaded'));
      };
      // api.js sets window.Redaq; taken at once, so another server's api.js can't swap it.
      script.onload = () => (window.Redaq ? resolve(window.Redaq) : fail());
      script.onerror = fail;
      document.head.appendChild(script);
    });
    loading.set(src, api);
  }
  return api;
}

/** The editor in `target` (an element or its id) with a config JWT your server signed. */
export async function openEditor(server, target, token) {
  const { Editor } = await loadApi(server);
  return new Editor(target, token);
}

/** Event names, in the order api.js documents them. */
export const EVENTS = ['ready', 'error', 'connection', 'users', 'saved', 'mention', 'rename', 'pickImage'];
