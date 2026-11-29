// Cloudflare Pages Functions entry: handles every /api/* request.
// Set these in Cloudflare Pages -> Settings -> Variables and Secrets:
//   NOTION_EXP_KEY, NOTION_EXP_SHEETS_DB, NOTION_EXP_LINES_DB, APP_PASSCODE   (and optional ALLOWED_ORIGIN)
import { handle } from '../../notion-core.js';

export async function onRequest(context) {
    const { request, env } = context;
    const cors = {
        'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
        'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'content-type,x-app-key',
        'Access-Control-Max-Age': '86400',
        'Cache-Control': 'no-store'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let body;
    if (request.method === 'PUT' || request.method === 'POST') { try { body = await request.json(); } catch (e) { body = undefined; } }
    const url = new URL(request.url);
    const out = await handle({ method: request.method, path: url.pathname, body, key: request.headers.get('x-app-key') }, env);
    return new Response(JSON.stringify(out.body), { status: out.status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
}
