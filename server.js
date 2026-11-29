// server.js — local / Node hosting. Serves index.html and the same /api as the Cloudflare function.
//   npm install && cp .env.example .env   (fill it in)   &&   npm start     -> http://localhost:3000
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from './notion-core.js';

const here = path.dirname(fileURLToPath(import.meta.url));
try {   // tiny .env loader (no extra dependency)
    fs.readFileSync(path.join(here, '.env'), 'utf8').split(/\r?\n/).forEach((l) => {
        const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l);
        if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
} catch (e) { /* no .env file: use real environment variables */ }

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use('/api', (req, res) => {
    res.set({
        'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
        'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'content-type,x-app-key',
        'Cache-Control': 'no-store'
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    handle({ method: req.method, path: req.originalUrl.split('?')[0], body: req.body, key: req.get('x-app-key') }, process.env)
        .then((out) => res.status(out.status).json(out.body))
        .catch((e) => res.status(500).json({ error: String(e && e.message || e) }));
});
app.get('/', (req, res) => res.sendFile(path.join(here, 'index.html')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Tour Expense Sheet running on http://localhost:' + port));
