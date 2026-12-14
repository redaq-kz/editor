// A complete host: a page with the editor, the file, and the callback that stores new versions.
// For trying things out only: there is no sign-in, and anyone on the network can read the file.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { signConfig, verifyCallback } from '@redaq/editor/server';

const EDITORS = process.env.EDITORS; // the Redaq server, as the browser sees it
const SELF = process.env.SELF; // this host, as the Redaq server sees it (not localhost)
const SECRET = process.env.HOST_JWT_SECRET;
const FILE = process.env.FILE ?? 'test.docx';
const PORT = Number(process.env.PORT ?? 3000);
if (!EDITORS || !SELF || !SECRET) throw new Error('set EDITORS, SELF and HOST_JWT_SECRET (see README.md)');

// One key per file for its whole life; a real host uses "<file id>:<version>".
const key = `demo-${Date.now()}`;

createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/file') return res.end(await readFile(FILE));
    if (req.method === 'POST' && req.url === '/callback') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const claims = verifyCallback({ authorization: req.headers.authorization, body, secret: SECRET, key });
      if (!claims) return res.writeHead(403).end();
      if (claims.status === 'saved') {
        await writeFile(FILE, body);
        console.log(`${FILE} saved (${claims.reason})`);
      }
      return res.writeHead(204).end();
    }
    if (req.method !== 'GET' || req.url !== '/') return res.writeHead(404).end();
    const token = signConfig(
      {
        document: { key, url: `${SELF}/file`, fileType: FILE.split('.').pop(), title: FILE },
        editor: { user: { id: '1', name: 'Demo' }, lang: 'en', callbackUrl: `${SELF}/callback` },
      },
      SECRET,
    );
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><body style="margin:0"><div id="editor" style="height:100vh"></div>
<script src="${EDITORS}/api.js"></script>
<script>new Redaq.Editor('editor', '${token}')</script>`);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end();
  }
}).listen(PORT, () => console.log(`open ${SELF}`));
