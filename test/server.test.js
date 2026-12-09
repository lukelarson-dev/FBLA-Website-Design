const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server');

const folder = path.join(os.tmpdir(), `kitline-test-${process.pid}-${Date.now()}`);
const server = createServer({ dataFile: path.join(folder, 'state.json') });
let origin;

async function call(route, options) {
  const response = await fetch(`${origin}${route}`, options);
  return { status: response.status, body: await response.json() };
}

test('request, approval, checkout, and return update quantities safely', async () => {
  await fs.mkdir(folder, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  const initial = await call('/api/snapshot');
  assert.equal(initial.status, 200);
  assert.equal(initial.body.stats.pending, 4);
  const resource = initial.body.resources.find(item => item.id === 'r-01');
  const startingAvailable = resource.available;

  const created = await call('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Test workshop', organization: 'Demo Club', resourceId: resource.id, quantity: 1, needBy: '2026-12-20', note: '' }) });
  assert.equal(created.status, 201);
  const id = created.body.request.id;
  const approved = await call(`/api/requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve' }) });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.resources.find(item => item.id === resource.id).available, startingAvailable - 1);

  const checkedOut = await call(`/api/requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'checkout' }) });
  assert.equal(checkedOut.body.requests.find(item => item.id === id).status, 'checked_out');
  const returned = await call(`/api/requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'return' }) });
  assert.equal(returned.body.requests.find(item => item.id === id).status, 'returned');
  assert.equal(returned.body.resources.find(item => item.id === resource.id).available, startingAvailable);

  const invalid = await call(`/api/requests/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'checkout' }) });
  assert.equal(invalid.status, 409);
});

test('bad request input is rejected without changing the queue', async () => {
  const before = await call('/api/snapshot');
  const result = await call('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: '', organization: 'Demo Club', resourceId: 'r-06', quantity: 1, needBy: 'not-a-date' }) });
  const afterSnapshot = await call('/api/snapshot');
  assert.equal(result.status, 400);
  assert.equal(afterSnapshot.body.requests.length, before.body.requests.length);
  const badDate = await call('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Date test', organization: 'Demo Club', resourceId: 'r-06', quantity: 1, needBy: '2026-02-31' }) });
  assert.equal(badDate.status, 400);
});

test('new catalog items are saved and appear in the snapshot', async () => {
  const result = await call('/api/resources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Portable speaker', category: 'Audio', total: '2', location: 'Student center' }) });
  assert.equal(result.status, 201);
  assert.equal(result.body.resources.at(-1).name, 'Portable speaker');
  assert.equal(result.body.resources.at(-1).available, 2);
});

test('the app shell and local assets are served', async () => {
  const page = await fetch(`${origin}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const html = await page.text();
  assert.match(html, /Kitline — Weber High resource desk/);
  assert.doesNotMatch(html, /TRAINING DEMO|Reset demo/);
  const css = await fetch(`${origin}/styles.css`);
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-security-policy') || '', /default-src 'self'/);
  const script = await fetch(`${origin}/app.js`);
  assert.equal(script.status, 200);
  assert.match(await script.text(), /loadSnapshot/);
  const icon = await fetch(`${origin}/favicon.svg`);
  assert.equal(icon.status, 200);
  assert.match(icon.headers.get('content-type'), /image\/svg\+xml/);
});

test('health check is uncached and reports the current mode', async () => {
  const response = await fetch(`${origin}/healthz`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { status: 'ok', mode: 'interactive' });
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.match(response.headers.get('permissions-policy') || '', /camera=\(\)/);
});

test('production mode exposes data without allowing public changes', async () => {
  const locked = createServer({ dataFile: path.join(folder, 'readonly.json'), readOnly: true });
  await new Promise(resolve => locked.listen(0, '127.0.0.1', resolve));
  const lockedOrigin = `http://127.0.0.1:${locked.address().port}`;
  try {
    const snapshot = await fetch(`${lockedOrigin}/api/snapshot`).then(response => response.json());
    assert.equal(snapshot.readOnly, true);
    assert.equal(snapshot.resources.length, 12);
    assert.equal(snapshot.requests.length, 21);
    assert.equal(snapshot.resources.find(item => item.id === 'r-06').available, 0);
    const attempt = await fetch(`${lockedOrigin}/api/reset`, { method: 'POST' });
    assert.equal(attempt.status, 403);
  } finally {
    await new Promise(resolve => locked.close(resolve));
  }
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await fs.rm(folder, { recursive: true, force: true });
});
