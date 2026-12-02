// notion-core.js
// Shared backend logic. Used by:
//   - server.js                      (Node / Express, for local use or any Node host)
//   - functions/api/[[path]].js      (Cloudflare Pages Functions)
// Keeps the Notion token on the server so it never reaches the browser.

const NOTION_VERSION = '2022-06-28';
const BUDGET = 36;          // max Notion calls per request (Cloudflare free plan allows 50 subrequests)
const MAX_LINES = 500;
const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = (v, n) => String(v == null ? '' : v).slice(0, n || 2000);
const ok = (body) => ({ status: 200, body });
const fail = (status, message, extra) => ({ status, body: Object.assign({ error: message }, extra || {}) });

function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
}
function sameSecret(a, b) {
    a = String(a || ''); b = String(b || '');
    let d = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return d === 0;
}

/* ---------- Notion property helpers ---------- */
const rtW = (x) => { x = S(x); return { rich_text: x ? [{ type: 'text', text: { content: x } }] : [] }; };
const titleW = (x) => ({ title: [{ type: 'text', text: { content: S(x) || '(blank)' } }] });
const numW = (x) => { const n = parseFloat(String(x == null ? '' : x).replace(/,/g, '')); return { number: Number.isFinite(n) ? n : null }; };
const dateW = (x) => ({ date: /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? { start: x } : null });
const rtR = (p) => (p && p.rich_text ? p.rich_text.map((t) => t.plain_text).join('') : '');
const titleR = (p) => (p && p.title ? p.title.map((t) => t.plain_text).join('') : '');
const numR = (p) => (p && typeof p.number === 'number' ? p.number : null);
const dateR = (p) => (p && p.date && p.date.start ? String(p.date.start).slice(0, 10) : '');
const amt = (n) => (n == null ? '' : String(n));

/* ---------- Notion client with a per-request call budget ---------- */
class BudgetError extends Error {}
function makeClient(env) {
    const base = (env.NOTION_API_BASE || 'https://api.notion.com/v1').replace(/\/$/, '');
    const st = { calls: 0 };
    async function call(method, path, body, tries) {
        if (st.calls >= BUDGET) throw new BudgetError('budget');
        st.calls++;
        const res = await fetch(base + path, {
            method,
            headers: { Authorization: 'Bearer ' + env.NOTION_EXP_KEY, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined
        });
        if (res.status === 429 && (tries == null ? 3 : tries) > 0) {
            const wait = (parseFloat(res.headers.get('retry-after')) || 1) * 1000;
            await sleep(Math.min(wait, 5000));
            return call(method, path, body, (tries == null ? 3 : tries) - 1);
        }
        const text = await res.text();
        let data; try { data = JSON.parse(text); } catch (e) { data = { message: text }; }
        if (!res.ok) { const err = new Error(data.message || ('Notion error ' + res.status)); err.status = res.status; err.code = data.code; throw err; }
        return data;
    }
    return { call, st, left: () => BUDGET - st.calls };
}
async function queryAll(c, dbId, filter, sorts) {
    const out = []; let cursor;
    do {
        const r = await c.call('POST', '/databases/' + dbId + '/query', { filter, sorts, page_size: 100, start_cursor: cursor });
        out.push.apply(out, r.results); cursor = r.has_more ? r.next_cursor : undefined;
    } while (cursor);
    return out;
}
const bySheetId = (id) => ({ property: 'SheetId', rich_text: { equals: id } });

/* ---------- mapping ---------- */
function sheetProps(sh, lineCount) {
    return {
        Ref: titleW(sh.ref), SheetId: rtW(sh.id), Name: rtW(sh.group), Guide: rtW(sh.guide), Car: rtW(sh.car), Pax: rtW(sh.pax),
        From: dateW(sh.from), To: dateW(sh.to), Cash: numW(sh.cash), Remark: rtW(sh.remark),
        UpdatedAt: { number: Number(sh.updatedAt) || Date.now() }, Lines: { number: lineCount }
    };
}
function readSheet(page) {
    const p = page.properties || {};
    return {
        id: rtR(p.SheetId), ref: titleR(p.Ref) === '(blank)' ? '' : titleR(p.Ref), group: rtR(p.Name), guide: rtR(p.Guide), car: rtR(p.Car), pax: rtR(p.Pax),
        from: dateR(p.From), to: dateR(p.To), cash: amt(numR(p.Cash)), remark: rtR(p.Remark),
        updatedAt: numR(p.UpdatedAt) || 0, lineCount: numR(p.Lines) || 0
    };
}
function lineHash(l, order) { // the Draw part is appended only when used, so rows saved before 1.2.0 keep the same Hash and are not rewritten
    const parts = [l.date, l.detail, l.rate, l.advance, l.other, l.note, order];
    if (l.draw) parts.push('d' + l.draw);
    if (l.nRate || l.nAdv || l.nDraw) parts.push('n' + [l.nRate || '', l.nAdv || '', l.nDraw || ''].join('\u0002'));
    return hash(parts.join('\u0001'));
}
function lineProps(sid, l, order) {
    return {
        Detail: titleW(l.detail), SheetId: rtW(sid), LineId: rtW(l.id), Date: dateW(l.date),
        Rate: numW(l.rate), Advance: numW(l.advance), Other: numW(l.other), Draw: numW(l.draw), Note: rtW(l.note), 'Note Rate': rtW(l.nRate), 'Note Adv': rtW(l.nAdv), 'Note Draw': rtW(l.nDraw), Order: { number: order }, Hash: rtW(lineHash(l, order))
    };
}
/* Order values are kept as they are whenever the relative order is unchanged, so deleting or inserting a row in the
   middle only writes that one row (Notion allows ~3 writes per second). New rows get a value between their neighbours. */
function assignOrder(lines, byLid) {
    const out = []; let prev = -1;
    const stored = (l) => { const p = byLid.get(l.id); const o = p ? numR((p.properties || {}).Order) : null; return o; };
    for (let i = 0; i < lines.length; i++) {
        const o = stored(lines[i]);
        if (o != null && o > prev) { out.push(o); prev = o; continue; }
        let next = null;
        for (let j = i + 1; j < lines.length; j++) { const q = stored(lines[j]); if (q != null && q > prev) { next = q; break; } }
        let v = next == null ? prev + 1 : (prev + next) / 2;
        if (next != null && next - prev < 1e-6) v = prev + 1e-7;
        out.push(v); prev = v;
    }
    return out;
}
function readLine(page) {
    const p = page.properties || {};
    return { id: rtR(p.LineId), date: dateR(p.Date), detail: titleR(p.Detail) === '(blank)' ? '' : titleR(p.Detail), rate: amt(numR(p.Rate)), advance: amt(numR(p.Advance)), other: amt(numR(p.Other)), draw: amt(numR(p.Draw)), note: rtR(p.Note), nRate: rtR(p['Note Rate']), nAdv: rtR(p['Note Adv']), nDraw: rtR(p['Note Draw']) };
}
function cleanLine(x, i) {
    x = x && typeof x === 'object' ? x : {};
    const n = (v) => { const t = String(v == null ? '' : v).replace(/,/g, '').trim(); return t !== '' && Number.isFinite(parseFloat(t)) ? String(parseFloat(t)) : ''; };
    return {
        id: ID_RE.test(String(x.id || '')) ? String(x.id) : 'l' + i + hash(JSON.stringify(x)),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) ? x.date : '',
        detail: S(x.detail, 1500).trim(), rate: n(x.rate), advance: n(x.advance), other: n(x.other), draw: n(x.draw), note: S(x.note, 300).trim(), nRate: S(x.nRate, 300).trim(), nAdv: S(x.nAdv, 300).trim(), nDraw: S(x.nDraw, 300).trim()
    };
}

/* ---------- operations ---------- */
async function findSheetPage(c, env, id) {
    const r = await c.call('POST', '/databases/' + env.NOTION_EXP_SHEETS_DB + '/query', { filter: bySheetId(id), page_size: 1 });
    return r.results[0] || null;
}
async function runOps(c, ops, reserve) {
    // executes ops three at a time, never using the last `reserve` calls; returns number of ops left
    let i = 0;
    while (i < ops.length) {
        const room = c.left() - reserve;
        if (room <= 0) break;
        const group = ops.slice(i, i + Math.min(3, room));
        await Promise.all(group.map((f) => f()));
        i += group.length;
    }
    return ops.length - i;
}

const SCHEMA_OK = new Set();   // databases already checked by this server / isolate
async function putSheet(env, id, b) {
    if (!ID_RE.test(id)) return fail(400, 'Invalid sheet id');
    if (!b || typeof b !== 'object') return fail(400, 'Missing body');
    const sk = env.NOTION_EXP_SHEETS_DB + '|' + env.NOTION_EXP_LINES_DB;
    if (!SCHEMA_OK.has(sk)) { await ensureSchema(env); SCHEMA_OK.add(sk); }   // self-heal: adds the Draw column the first time an upgraded app saves
    const sh = {
        id, ref: S(b.ref, 200), group: S(b.group, 500), guide: S(b.guide, 200), car: S(b.car, 200), pax: S(b.pax, 100),
        from: b.from, to: b.to, cash: b.cash, remark: S(b.remark, 1500), updatedAt: Number(b.updatedAt) || Date.now()
    };
    const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, MAX_LINES).map(cleanLine);
    const c = makeClient(env);
    let page = await findSheetPage(c, env, id);
    if (!page) page = await c.call('POST', '/pages', { parent: { database_id: env.NOTION_EXP_SHEETS_DB }, properties: Object.assign(sheetProps(sh, 0), { UpdatedAt: { number: 0 } }) });
    const existing = await queryAll(c, env.NOTION_EXP_LINES_DB, bySheetId(id));
    const byLid = new Map(); const ops = [];
    existing.forEach((p) => {
        const lid = rtR((p.properties || {}).LineId);
        if (byLid.has(lid)) ops.push(() => c.call('PATCH', '/pages/' + p.id, { archived: true }));   // duplicate row left by an earlier partial run
        else byLid.set(lid, p);
    });
    const seen = new Set();
    const order = assignOrder(lines, byLid);
    lines.forEach((l, i) => {
        seen.add(l.id);
        const p = byLid.get(l.id);
        if (!p) ops.push(() => c.call('POST', '/pages', { parent: { database_id: env.NOTION_EXP_LINES_DB }, properties: lineProps(id, l, order[i]) }));
        else if (rtR((p.properties || {}).Hash) !== lineHash(l, order[i])) ops.push(() => c.call('PATCH', '/pages/' + p.id, { properties: lineProps(id, l, order[i]) }));
    });
    byLid.forEach((p, lid) => { if (!seen.has(lid)) ops.push(() => c.call('PATCH', '/pages/' + p.id, { archived: true })); });
    let left;
    try { left = await runOps(c, ops, 1); } catch (e) { if (e instanceof BudgetError) left = ops.length; else throw e; }
    if (left > 0) return ok({ complete: false, remaining: left });
    await c.call('PATCH', '/pages/' + page.id, { properties: sheetProps(sh, lines.length) });
    return ok({ complete: true, calls: c.st.calls });
}
async function getSheet(env, id) {
    if (!ID_RE.test(id)) return fail(400, 'Invalid sheet id');
    const c = makeClient(env);
    const page = await findSheetPage(c, env, id);
    if (!page) return fail(404, 'Not found');
    const rows = await queryAll(c, env.NOTION_EXP_LINES_DB, bySheetId(id), [{ property: 'Order', direction: 'ascending' }]);
    const sh = readSheet(page); sh.lines = rows.map(readLine); delete sh.lineCount;
    return ok(sh);
}
async function listSheets(env) {
    const c = makeClient(env);
    const rows = await queryAll(c, env.NOTION_EXP_SHEETS_DB, undefined, [{ property: 'UpdatedAt', direction: 'descending' }]);
    return ok({ sheets: rows.map(readSheet).filter((s) => s.id && s.updatedAt > 0) });
}
async function deleteSheet(env, id) {
    if (!ID_RE.test(id)) return fail(400, 'Invalid sheet id');
    const c = makeClient(env);
    const page = await findSheetPage(c, env, id);
    const rows = await queryAll(c, env.NOTION_EXP_LINES_DB, bySheetId(id));
    const ops = rows.map((p) => () => c.call('PATCH', '/pages/' + p.id, { archived: true }));
    let left;
    try { left = await runOps(c, ops, 1); } catch (e) { if (e instanceof BudgetError) left = ops.length; else throw e; }
    if (left > 0) return ok({ complete: false, remaining: left });
    if (page) await c.call('PATCH', '/pages/' + page.id, { archived: true });
    return ok({ complete: true });
}
async function setup(env, b) {
    const m = String((b && b.parentPageId) || '').replace(/-/g, '').match(/[0-9a-f]{32}(?![0-9a-f])/i);
    if (!m) return fail(400, 'Please give the Notion page link or ID that will hold the two databases');
    const raw = m[0], parent = raw.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    const c = makeClient(env);
    const T = () => ({ rich_text: {} }), N = () => ({ number: { format: 'number_with_commas' } }), P = () => ({ number: {} }), D = () => ({ date: {} });
    const sheets = await c.call('POST', '/databases', {
        parent: { type: 'page_id', page_id: parent }, title: [{ type: 'text', text: { content: 'Tour Expense Sheets' } }],
        properties: { Ref: { title: {} }, Name: T(), Guide: T(), Car: T(), Pax: T(), From: D(), To: D(), Cash: N(), Remark: T(), SheetId: T(), UpdatedAt: P(), Lines: P() }
    });
    const lines = await c.call('POST', '/databases', {
        parent: { type: 'page_id', page_id: parent }, title: [{ type: 'text', text: { content: 'Tour Expense Lines' } }],
        properties: { Detail: { title: {} }, Date: D(), Rate: N(), Advance: N(), Other: N(), Draw: N(), Note: T(), 'Note Rate': T(), 'Note Adv': T(), 'Note Draw': T(), SheetId: T(), LineId: T(), Order: P(), Hash: T() }
    });
    return ok({ NOTION_EXP_SHEETS_DB: sheets.id.replace(/-/g, ''), NOTION_EXP_LINES_DB: lines.id.replace(/-/g, '') });
}

/* Databases made by the first version have a "Group" column and no "Note" column: upgrade them in place. */
async function ensureSchema(env) {
    const c = makeClient(env);
    const sh = await c.call('GET', '/databases/' + env.NOTION_EXP_SHEETS_DB);
    const ln = await c.call('GET', '/databases/' + env.NOTION_EXP_LINES_DB);
    const sp = sh.properties || {}, lp = ln.properties || {}, changed = [];
    const sUp = {}, lUp = {};
    if (!sp.Name) { if (sp.Group) sUp.Group = { name: 'Name' }; else sUp.Name = { rich_text: {} }; }
    if (!lp.Note) lUp.Note = { rich_text: {} };
    for (const nm of ['Note Rate', 'Note Adv', 'Note Draw']) if (!lp[nm]) lUp[nm] = { rich_text: {} };
    if (!lp.Draw) lUp.Draw = { number: { format: 'number_with_commas' } };
    if (Object.keys(sUp).length) { await c.call('PATCH', '/databases/' + env.NOTION_EXP_SHEETS_DB, { properties: sUp }); changed.push('Name'); }
    if (Object.keys(lUp).length) { await c.call('PATCH', '/databases/' + env.NOTION_EXP_LINES_DB, { properties: lUp }); changed.push(Object.keys(lUp).join('+')); }
    return changed;
}

/* ---------- router ---------- */
// req: { method, path ('/api/sheets/abc' or '/sheets/abc'), body, key (value of x-app-key) }
export async function handle(req, env) {
    const method = req.method.toUpperCase();
    const path = '/' + String(req.path || '').replace(/^\/?api\/?/, '').replace(/^\/+|\/+$/g, '');
    const parts = path.split('/').filter(Boolean);
    if (parts[0] === 'health') return ok({ ok: true, needsPasscode: !!env.APP_PASSCODE, version: '1.3.0' });
    if (env.APP_PASSCODE && !sameSecret(req.key, env.APP_PASSCODE)) return fail(401, 'Wrong or missing passcode');
    if (!env.NOTION_EXP_KEY) return fail(500, 'Server is missing NOTION_EXP_KEY');
    try {
        if (parts[0] === 'setup' && method === 'POST') return await setup(env, req.body);
        if (!env.NOTION_EXP_SHEETS_DB || !env.NOTION_EXP_LINES_DB) return fail(500, 'Server is missing NOTION_EXP_SHEETS_DB / NOTION_EXP_LINES_DB (run setup first)');
        if (parts[0] === 'ping') {
            const upgraded = await ensureSchema(env);
            return ok({ ok: true, upgraded });
        }
        if (parts[0] === 'sheets') {
            if (parts.length === 1 && method === 'GET') return await listSheets(env);
            if (parts.length === 2 && method === 'GET') return await getSheet(env, parts[1]);
            if (parts.length === 2 && method === 'PUT') return await putSheet(env, parts[1], req.body);
            if (parts.length === 2 && method === 'DELETE') return await deleteSheet(env, parts[1]);
        }
        return fail(404, 'Unknown route');
    } catch (e) {
        const st = e.status && e.status >= 400 && e.status < 600 ? e.status : 502;
        return fail(st === 401 || st === 403 ? 502 : st, 'Notion: ' + (e.message || 'request failed'), { code: e.code });
    }
}
