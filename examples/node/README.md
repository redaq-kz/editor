# Node.js example

You need a running [Redaq server](https://redaq.kz/docs) and any `test.docx` in this folder.

```bash
npm install @redaq/editor
EDITORS=http://192.168.1.10:8080 SELF=http://192.168.1.20:3000 HOST_JWT_SECRET=... node server.mjs
```

- `EDITORS` — the Redaq server, as your browser sees it
- `SELF` — this machine, as the Redaq server sees it: it downloads the file from here, so not `localhost`
- `HOST_JWT_SECRET` — from the `.env` file of the Redaq server

Open the `SELF` address, change the text and close the tab. In about a minute the new version is in `test.docx`.
Set `FILE=budget.xlsx` to try a spreadsheet.
