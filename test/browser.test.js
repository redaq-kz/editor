import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';

GlobalRegistrator.register();
// The files share one process in any order: server.test.js needs the real fetch back.
afterAll(() => GlobalRegistrator.unregister());
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/** api.js stand-in: an Editor that records what the wrappers do with it. */
const editors = [];
class FakeEditor {
  constructor(target, token) {
    Object.assign(this, { target, token, handlers: {}, destroyed: false });
    editors.push(this);
  }
  on(name, fn) {
    (this.handlers[name] ??= []).push(fn);
    return () => {};
  }
  emit(name, data) {
    for (const fn of this.handlers[name] ?? []) fn(data);
  }
  destroy() {
    this.destroyed = true;
  }
}
const scripts = [];
beforeAll(() => {
  // "Loading" api.js: a script tag for it gets window.Redaq, or fails for a bad server.
  const append = document.head.appendChild.bind(document.head);
  document.head.appendChild = (el) => {
    if (el.tagName !== 'SCRIPT') return append(el);
    scripts.push(el.src);
    queueMicrotask(() => {
      if (el.src.includes('down.example')) return el.onerror();
      window.Redaq = { Editor: FakeEditor };
      el.onload();
    });
    return el;
  };
});
afterEach(() => {
  editors.length = 0;
  document.body.innerHTML = '';
});
const tick = () => new Promise((r) => setTimeout(r, 5));

const { EVENTS, loadApi, openEditor } = await import('../index.js');

test('api.js is loaded once per server; a failed load can be retried', async () => {
  const before = scripts.length;
  await Promise.all([loadApi('https://docs.example/x'), loadApi('https://docs.example')]);
  expect(scripts.slice(before)).toEqual(['https://docs.example/api.js']);
  await expect(loadApi('https://down.example')).rejects.toThrow('api_not_loaded');
  await expect(loadApi('https://down.example')).rejects.toThrow('api_not_loaded');
  expect(scripts.filter((s) => s.includes('down')).length).toBe(2);
  const ed = await openEditor('https://docs.example', 'box', 't1');
  expect([ed.target, ed.token]).toEqual(['box', 't1']);
});

test('React: opens, passes events, reopens on a new token, destroys on unmount', async () => {
  const { act, createElement, createRef, StrictMode } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { RedaqEditor } = await import('../react.js');
  const got = [];
  const ref = createRef();
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const render = (token) =>
    act(async () => {
      root.render(
        createElement(StrictMode, null,
          createElement(RedaqEditor, {
            server: 'https://docs.example',
            token,
            ref,
            onSaved: (s) => got.push(['saved', s.at]),
            onPickImage: () => got.push(['pickImage']),
          })),
      );
      await tick();
    });

  await render('t1');
  // StrictMode mounts twice: still one live editor.
  expect(editors.filter((e) => !e.destroyed).map((e) => e.token)).toEqual(['t1']);
  const first = editors.find((e) => !e.destroyed);
  expect(first.target.tagName).toBe('DIV');
  expect(ref.current).toBe(first);
  expect(Object.keys(first.handlers)).toEqual(EVENTS);
  first.emit('saved', { at: 7 });
  first.emit('pickImage');
  expect(got).toEqual([['saved', 7], ['pickImage']]);

  await render('t2');
  expect(first.destroyed).toBe(true);
  const second = editors.find((e) => !e.destroyed);
  expect(second.token).toBe('t2');

  await act(async () => root.unmount());
  expect(second.destroyed).toBe(true);
});

test('React: a server that is down reaches onError', async () => {
  const { act, createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { RedaqEditor } = await import('../react.js');
  const errors = [];
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => {
    root.render(createElement(RedaqEditor, { server: 'https://down.example', token: 't', onError: (e) => errors.push(e.code) }));
    await tick();
  });
  expect(errors).toEqual(['api_not_loaded']);
  await act(async () => root.unmount());
});

test('Vue: opens, emits events, reopens on a new token, destroys on unmount', async () => {
  const { createApp, h, nextTick, ref } = await import('vue');
  const { RedaqEditor } = await import('../vue.js');
  const got = [];
  const token = ref('t1');
  const comp = ref(null);
  const app = createApp({
    render: () =>
      h(RedaqEditor, {
        ref: comp,
        server: 'https://docs.example',
        token: token.value,
        onSaved: (s) => got.push(['saved', s.at]),
        onPickImage: () => got.push(['pickImage']),
      }),
  });
  app.mount(document.body.appendChild(document.createElement('div')));
  await tick();
  const [first] = editors;
  expect(first.token).toBe('t1');
  expect(comp.value.editor).toBe(first);
  first.emit('saved', { at: 9 });
  first.emit('pickImage');
  expect(got).toEqual([['saved', 9], ['pickImage']]);

  token.value = 't2';
  await nextTick();
  await tick();
  expect(first.destroyed).toBe(true);
  expect(editors.filter((e) => !e.destroyed).map((e) => e.token)).toEqual(['t2']);

  app.unmount();
  expect(editors.every((e) => e.destroyed)).toBe(true);
});
