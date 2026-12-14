/**
 * `<RedaqEditor server={…} token={…} onSaved={…} />` — the editor as a React component
 * (React 18+). `ref` gets the editor once it is created (`save()`, `insertImage()`, …).
 * A new `server` or `token` opens a new editor; handlers may change freely.
 */
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EVENTS, loadApi } from './index.js';

/** `ready` → `onReady`, `pickImage` → `onPickImage`. */
const handlerOf = (event) => 'on' + event[0].toUpperCase() + event.slice(1);

export const RedaqEditor = forwardRef(function RedaqEditor(
  { server, token, className, style, ...handlers },
  ref,
) {
  const box = useRef(null);
  const latest = useRef(handlers);
  latest.current = handlers;
  const [editor, setEditor] = useState(null);
  useImperativeHandle(ref, () => editor, [editor]);

  useEffect(() => {
    let opened = null;
    let gone = false;
    // Created only if still wanted: StrictMode's mount-unmount-mount must not open two sessions.
    loadApi(server).then(
      ({ Editor }) => {
        if (gone) return;
        const ed = (opened = new Editor(box.current, token));
        for (const event of EVENTS) ed.on(event, (data) => latest.current[handlerOf(event)]?.(data));
        setEditor(ed);
      },
      (err) => gone || latest.current.onError?.({ code: err.message }),
    );
    return () => {
      gone = true;
      opened?.destroy();
      setEditor(null);
    };
  }, [server, token]);

  return createElement('div', { ref: box, className, style: { height: '100%', ...style } });
});
