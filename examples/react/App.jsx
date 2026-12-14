import { useEffect, useRef, useState } from 'react';
import { RedaqEditor } from '@redaq/editor/react';

/** `/api/redaq-token` is your endpoint: it checks access to the file and returns signConfig(…) as text. */
export default function App({ fileId }) {
  const editor = useRef(null);
  const [token, setToken] = useState(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setToken(null);
    fetch(`/api/redaq-token?file=${encodeURIComponent(fileId)}`, { signal: abort.signal })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`http_${res.status}`))))
      .then(setToken)
      .catch((err) => abort.signal.aborted || setStatus(err.message));
    return () => abort.abort();
  }, [fileId]);

  const save = () => editor.current?.save().catch((err) => setStatus(err.message));

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header>
        <button onClick={save}>Save now</button> {status}
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>
        {token && (
          <RedaqEditor
            ref={editor}
            server="https://docs.example.com"
            token={token}
            onSaved={({ at }) => setStatus(`Saved at ${new Date(at).toLocaleTimeString()}`)}
            onError={({ code }) => setStatus(code)}
          />
        )}
      </div>
    </div>
  );
}
