const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const DATA_DIR = process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'state.json');
const PUBLIC_DIR = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

const seed = require('./sample-data.json');

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function available(resource) { return resource.total - resource.reserved - resource.checkedOut; }
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function makeId(prefix) { return `${prefix}-${crypto.randomBytes(3).toString('hex')}`; }
function addEvent(state, text, detail, kind) {
  state.events.unshift({ id: makeId('e'), text, detail, time: new Date().toISOString(), kind });
  state.events = state.events.slice(0, 40);
}

async function readState(file = DATA_FILE) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(seed, null, 2));
    return clone(seed);
  }
}

async function writeState(state, file = DATA_FILE) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(state, null, 2));
  await fs.rename(temp, file);
}

async function bodyJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 12_000) throw Object.assign(new Error('Request is too large.'), { status: 413 });
  }
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw Object.assign(new Error('Please send valid JSON.'), { status: 400 }); }
}

function snapshot(state, readOnly = false) {
  return {
    ...state,
    rooms: state.rooms || clone(seed.rooms || []),
    roomReservations: state.roomReservations || clone(seed.roomReservations || []),
    readOnly,
    resources: state.resources.map(item => ({ ...item, available: available(item) })),
    stats: {
      availableUnits: state.resources.reduce((sum, item) => sum + available(item), 0),
      pending: state.requests.filter(item => item.status === 'pending').length,
      checkedOut: state.requests.filter(item => item.status === 'checked_out').length,
      organizations: state.organizations.length
    }
  };
}

async function handleApi(req, res, url, file = DATA_FILE, readOnly = false) {
  const state = await readState(file);
  const send = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };

  if (req.method === 'GET' && url.pathname === '/api/snapshot') return send(200, snapshot(readOnly ? clone(seed) : state, readOnly));
  if (readOnly && req.method !== 'GET') return send(403, { error: 'This workspace is currently read-only.' });
  if (req.method === 'POST' && url.pathname === '/api/reset') {
    const fresh = clone(seed);
    await writeState(fresh, file);
    return send(200, snapshot(fresh, readOnly));
  }
  if (req.method === 'POST' && url.pathname === '/api/requests') {
    const input = await bodyJson(req);
    const title = String(input.title || '').trim();
    const organization = String(input.organization || '').trim();
    const resource = state.resources.find(item => item.id === input.resourceId);
    const quantity = Number(input.quantity);
    const needBy = String(input.needBy || '');
    if (!title || title.length > 90 || !organization || organization.length > 60 || !resource || !Number.isInteger(quantity) || quantity < 1 || quantity > 20 || !validDate(needBy)) {
      return send(400, { error: 'Add a short event name, group, resource, quantity, and date.' });
    }
    if (!state.organizations.includes(organization)) state.organizations.push(organization);
    const request = { id: makeId('q'), title, organization, resourceId: resource.id, quantity, needBy, status: 'pending', note: String(input.note || '').trim().slice(0, 240), createdAt: new Date().toISOString() };
    state.requests.unshift(request);
    addEvent(state, `${organization} sent a request`, `${resource.name} · ${quantity} unit${quantity === 1 ? '' : 's'}`, 'request');
    await writeState(state, file);
    return send(201, { request, snapshot: snapshot(state, readOnly) });
  }
  const match = url.pathname.match(/^\/api\/requests\/([^/]+)$/);
  if (req.method === 'PATCH' && match) {
    const input = await bodyJson(req);
    const item = state.requests.find(request => request.id === match[1]);
    if (!item) return send(404, { error: 'Request not found.' });
    const resource = state.resources.find(entry => entry.id === item.resourceId);
    const transitions = {
      approve: { from: ['pending'], to: 'approved', event: 'Request approved', detail: 'Reserved for pickup', kind: 'approved' },
      decline: { from: ['pending', 'approved'], to: 'declined', event: 'Request declined', detail: 'The group was notified', kind: 'declined' },
      checkout: { from: ['approved'], to: 'checked_out', event: 'Resource checked out', detail: 'Pickup recorded', kind: 'checkout' },
      return: { from: ['checked_out'], to: 'returned', event: 'Resource returned', detail: 'Ready for the next group', kind: 'return' }
    };
    const transition = transitions[input.action];
    if (!transition || !transition.from.includes(item.status)) return send(409, { error: 'That action is not available for this request.' });
    if (input.action === 'approve' && available(resource) < item.quantity) return send(409, { error: 'There are not enough available units to approve this request.' });
    if (input.action === 'approve') resource.reserved += item.quantity;
    if (input.action === 'decline' && item.status === 'approved') resource.reserved -= item.quantity;
    if (input.action === 'checkout') { resource.reserved -= item.quantity; resource.checkedOut += item.quantity; }
    if (input.action === 'return') resource.checkedOut -= item.quantity;
    item.status = transition.to;
    const resourceLabel = `${resource.name} · ${item.quantity} unit${item.quantity === 1 ? '' : 's'} · ${item.organization}`;
    addEvent(state, transition.event, resourceLabel, transition.kind);
    await writeState(state, file);
    return send(200, snapshot(state, readOnly));
  }
  if (req.method === 'POST' && url.pathname === '/api/resources') {
    const input = await bodyJson(req);
    const name = String(input.name || '').trim();
    const category = String(input.category || '').trim();
    const total = Number(input.total);
    if (!name || name.length > 70 || !category || category.length > 30 || !Number.isInteger(total) || total < 1 || total > 100) return send(400, { error: 'Enter an item name, category, and a quantity from 1 to 100.' });
    const item = { id: makeId('r'), name, category, icon: 'box', total, reserved: 0, checkedOut: 0, location: String(input.location || 'Resource desk').trim().slice(0, 80), condition: 'Good' };
    state.resources.push(item);
    addEvent(state, `${name} added to inventory`, `${total} units · ${category}`, 'added');
    await writeState(state, file);
    return send(201, snapshot(state, readOnly));
  }
  return send(404, { error: 'Route not found.' });
}

function createServer({ dataFile = DATA_FILE, readOnly = process.env.NODE_ENV === 'production' } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data: https://cmsv2-assets.apptegy.net; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    try {
      if (req.method === 'GET' && url.pathname === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify({ status: 'ok', mode: readOnly ? 'read-only' : 'interactive' }));
      }
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url, dataFile, readOnly);
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const known = new Set(['index.html', 'styles.css', 'app.js', 'favicon.svg']);
      if (!known.has(requested)) { res.writeHead(404); return res.end('Not found'); }
      const contents = await fs.readFile(path.join(PUBLIC_DIR, requested));
      res.writeHead(200, { 'Content-Type': MIME[path.extname(requested)], 'Cache-Control': 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : contents);
    } catch (error) {
      const status = error.status || 500;
      if (status === 500) console.error(error);
      if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: status === 500 ? 'The request could not be completed.' : error.message }));
    }
  });
}

if (require.main === module) {
  createServer().listen(PORT, HOST, () => console.log(`Kitline resource desk ready at http://${HOST}:${PORT}`));
}

module.exports = { createServer, readState, writeState, snapshot, available, seed };
