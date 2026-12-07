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

const seed = {
  resources: [
    { id: 'r-01', name: 'Podcast field kit', category: 'Audio', icon: 'mic', total: 3, reserved: 0, checkedOut: 0, location: 'Media studio', condition: 'Excellent' },
    { id: 'r-02', name: 'Pop-up canopy', category: 'Event gear', icon: 'tent', total: 4, reserved: 2, checkedOut: 0, location: 'Storage A · shelf 2', condition: 'Good' },
    { id: 'r-03', name: 'Mirrorless camera', category: 'Media', icon: 'camera', total: 2, reserved: 0, checkedOut: 1, location: 'Media studio', condition: 'Excellent' },
    { id: 'r-04', name: 'Folding table set', category: 'Event gear', icon: 'table', total: 8, reserved: 0, checkedOut: 0, location: 'Storage B · rack 1', condition: 'Good' },
    { id: 'r-05', name: 'Button maker', category: 'Creative', icon: 'spark', total: 2, reserved: 0, checkedOut: 0, location: 'Makerspace', condition: 'Excellent' },
    { id: 'r-06', name: 'Portable projector', category: 'Tech', icon: 'display', total: 3, reserved: 0, checkedOut: 0, location: 'IT office', condition: 'Good' },
    { id: 'r-07', name: 'Reusable signage kit', category: 'Event gear', icon: 'sign', total: 6, reserved: 0, checkedOut: 0, location: 'Storage A · shelf 4', condition: 'Good' },
    { id: 'r-08', name: 'Tripod + light pair', category: 'Media', icon: 'light', total: 4, reserved: 0, checkedOut: 0, location: 'Media studio', condition: 'Excellent' }
  ],
  requests: [
    { id: 'q-1042', title: 'Welcome week interview booth', organization: 'Student Media', resourceId: 'r-01', quantity: 1, needBy: '2026-12-12', status: 'pending', note: 'Recording 3 short student interviews.', createdAt: '2026-12-05T14:20:00.000Z' },
    { id: 'q-1041', title: 'Winter club showcase', organization: 'Arts Collective', resourceId: 'r-02', quantity: 2, needBy: '2026-12-10', status: 'approved', note: 'Outdoor welcome table by the library.', createdAt: '2026-12-04T16:45:00.000Z' },
    { id: 'q-1040', title: 'Volunteer portraits', organization: 'Key Club', resourceId: 'r-03', quantity: 1, needBy: '2026-12-08', status: 'checked_out', note: 'Return to the media studio after the shoot.', createdAt: '2026-12-03T11:10:00.000Z' },
    { id: 'q-1039', title: 'Community craft afternoon', organization: 'Green Team', resourceId: 'r-05', quantity: 1, needBy: '2026-12-14', status: 'pending', note: 'Making take-home buttons from scrap paper.', createdAt: '2026-12-02T09:05:00.000Z' },
    { id: 'q-1038', title: 'Club fair display', organization: 'Robotics Club', resourceId: 'r-04', quantity: 3, needBy: '2026-12-01', status: 'returned', note: 'Tables are folded and ready for storage.', createdAt: '2026-11-28T13:30:00.000Z' }
  ],
  events: [
    { id: 'e-1', text: 'Arts Collective request approved', detail: 'Pop-up canopy · 2 units', time: '2026-12-05T16:20:00.000Z', kind: 'approved' },
    { id: 'e-2', text: 'Volunteer portraits checked out', detail: 'Mirrorless camera · Key Club', time: '2026-12-05T13:40:00.000Z', kind: 'checkout' },
    { id: 'e-3', text: 'Club fair display returned', detail: 'Folding table set · Robotics Club', time: '2026-12-05T10:15:00.000Z', kind: 'return' }
  ],
  organizations: ['Arts Collective', 'Green Team', 'Key Club', 'Robotics Club', 'Student Media']
};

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

  if (req.method === 'GET' && url.pathname === '/api/snapshot') return send(200, snapshot(state, readOnly));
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
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url, dataFile, readOnly);
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
      const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const known = new Set(['index.html', 'styles.css', 'app.js']);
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
  createServer().listen(PORT, HOST, () => console.log(`Kitline demo ready at http://${HOST}:${PORT}`));
}

module.exports = { createServer, readState, writeState, snapshot, available, seed };

