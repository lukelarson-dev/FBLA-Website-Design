const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { data: null, page: 'overview', requestFilter: 'all', inventoryFilter: 'All', search: '' };
const content = $('#page-content');
const dialog = $('#request-dialog');
const resourceDialog = $('#resource-dialog');
let toastTimer;

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function moneylessDate(value, options = { month: 'short', day: 'numeric' }) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? 'Date not set' : new Intl.DateTimeFormat('en-US', options).format(date);
}
function relativeTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  const delta = Math.round((date - Date.now()) / 60000);
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (Math.abs(delta) < 60) return formatter.format(delta, 'minute');
  if (Math.abs(delta) < 1440) return formatter.format(Math.round(delta / 60), 'hour');
  return formatter.format(Math.round(delta / 1440), 'day');
}
function iconFor(category = '') {
  const icons = { Audio: '♫', Media: '◉', 'Event gear': '⌂', Creative: '✳', Tech: '▣' };
  return icons[category] || '□';
}
function resourceName(id) {
  return state.data.resources.find(item => item.id === id)?.name || 'Resource';
}
function statusLabel(value) {
  return ({ checked_out: 'Checked out', returned: 'Returned' })[value] || value.charAt(0).toUpperCase() + value.slice(1);
}
function statusPill(status) { return `<span class="status ${esc(status)}">${esc(statusLabel(status))}</span>`; }

async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Something went wrong.');
  return body;
}
async function loadSnapshot() {
  try {
    state.data = await api('/api/snapshot');
    render();
  } catch (error) {
    content.innerHTML = `<section class="panel empty-state"><strong>The resource desk could not load.</strong><p>${esc(error.message)} Check the local server connection.</p></section>`;
  }
}
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

function requestRow(item, compact = false) {
  const detail = `${esc(item.organization)} <span aria-hidden="true">·</span> ${esc(resourceName(item.resourceId))}`;
  return `<div class="request-row"><span class="request-symbol" aria-hidden="true">${iconFor(state.data.resources.find(resource => resource.id === item.resourceId)?.category)}</span><div class="request-copy"><strong>${esc(item.title)}</strong><span>${detail}</span></div><div class="row-side">${statusPill(item.status)}<span class="tiny-date">${compact ? `By ${moneylessDate(item.needBy)}` : moneylessDate(item.needBy)}</span></div></div>`;
}
function activityIcon(kind) {
  return ({ approved: '✓', checkout: '↗', return: '↙', declined: '×', added: '+', request: '＋' })[kind] || '·';
}
function activityMarkup(item) {
  return `<div class="activity-item"><span class="activity-icon ${esc(item.kind)}" aria-hidden="true">${activityIcon(item.kind)}</span><div><strong>${esc(item.text)}</strong><span>${esc(item.detail)} <span aria-hidden="true">·</span> ${esc(relativeTime(item.time))}</span></div></div>`;
}
function statsMarkup() {
  const stats = state.data.stats;
  return `<section class="stats-grid" aria-label="Resource desk summary">
    <article class="stat-card"><div class="stat-head"><span>Available units</span><span class="stat-icon green" aria-hidden="true">▦</span></div><div class="stat-value"><strong>${stats.availableUnits}</strong><span>ready to share</span></div><div class="stat-foot"><em>Across ${state.data.resources.length} items</em> in the catalog</div></article>
    <article class="stat-card"><div class="stat-head"><span>Needs a decision</span><span class="stat-icon orange" aria-hidden="true">◷</span></div><div class="stat-value"><strong>${stats.pending}</strong><span>requests</span></div><div class="stat-foot">A quick review keeps plans moving</div></article>
    <article class="stat-card"><div class="stat-head"><span>Out with groups</span><span class="stat-icon blue" aria-hidden="true">↗</span></div><div class="stat-value"><strong>${stats.checkedOut}</strong><span>checkouts</span></div><div class="stat-foot">Track returns in one place</div></article>
    <article class="stat-card"><div class="stat-head"><span>Groups in this view</span><span class="stat-icon purple" aria-hidden="true">♧</span></div><div class="stat-value"><strong>${stats.organizations}</strong><span>organizations</span></div><div class="stat-foot">A sample of Weber High organizations</div></article>
  </section>`;
}
function overview() {
  const pending = state.data.requests.filter(item => item.status === 'pending').slice(0, 4);
  const activity = state.data.events.slice(0, 4);
  const now = new Date();
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(now).toUpperCase();
  return `<div class="welcome-row"><div><p class="eyebrow">${dateLabel} <span aria-hidden="true">·</span> RESOURCE DESK</p><h1>${greeting}, Warriors<span>.</span></h1><p>Here's what's happening across the Warrior community.</p></div><span class="date-chip"><strong>${state.data.organizations.length}</strong> groups in this sample</span></div>
    <section class="hero"><div class="hero-copy"><p class="hero-kicker"><span></span> Weber Warriors, working together.</p><h2>Make every Warrior event easier to pull together.</h2><p>One shared catalog for club nights, service projects, and school events.</p></div><div class="hero-art" aria-hidden="true"><div class="art-back"></div><div class="art-card"><div class="art-chip">↗</div><div class="art-title">A good idea, in motion</div><div class="art-line"></div><div class="art-line short"></div><div class="art-check">✓</div></div></div></section>
    ${statsMarkup()}
    <div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">A few things to review</h2><p class="panel-subtitle">Requests from Warrior clubs and groups</p></div><button class="text-button" data-nav="requests">View all →</button></div><div class="request-list">${pending.length ? pending.map(item => requestRow(item, true)).join('') : '<div class="empty-state">You’re all caught up. Nice work.</div>'}</div></section>
    <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Recent activity</h2><p class="panel-subtitle">A shared view of what moved</p></div><button class="text-button" data-nav="activity">See activity →</button></div><div class="activity-list">${activity.length ? activity.map(activityMarkup).join('') : '<div class="empty-state">New activity will show up here.</div>'}</div></section></div>`;
}
function pageHeading(kicker, title, description, button = '') {
  return `<header class="page-heading"><div><p class="eyebrow">${esc(kicker)}</p><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${button}</header>`;
}
function inventoryPage() {
  const categories = ['All', ...new Set(state.data.resources.map(item => item.category))];
  const items = state.data.resources.filter(item => {
    const query = state.search.toLowerCase();
    return (state.inventoryFilter === 'All' || item.category === state.inventoryFilter) && `${item.name} ${item.category} ${item.location}`.toLowerCase().includes(query);
  });
  return `${pageHeading('SHARED CATALOG', 'Inventory', 'A clear view of what’s ready, reserved, and out with a group.', state.data.readOnly ? '' : '<button class="button button-primary" data-open-resource type="button">＋ Add resource</button>')}
    <div class="toolbar"><label class="search-box"><span aria-hidden="true">⌕</span><input id="inventory-search" type="search" value="${esc(state.search)}" placeholder="Search resources…" aria-label="Search resources"></label><label class="select-wrap"><span class="sr-only">Filter by category</span><select class="select-control" id="category-filter">${categories.map(category => `<option ${category === state.inventoryFilter ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select></label><span class="tiny-date">${items.length} item${items.length === 1 ? '' : 's'}</span></div>
    <section class="resource-grid" aria-label="Resource catalog">${items.length ? items.map(item => `<article class="resource-card"><div class="resource-top"><span class="resource-icon" aria-hidden="true">${iconFor(item.category)}</span><span class="${item.available ? 'resource-available' : 'resource-unavailable'}">${item.available ? `${item.available} available` : 'Fully booked'}</span></div><h3>${esc(item.name)}</h3><span class="resource-category">${esc(item.category)}</span><div class="resource-meta"><span>${item.total} total · ${item.checkedOut} out</span><span>${esc(item.location)}</span></div></article>`).join('') : '<div class="panel empty-state">No resources match that search.</div>'}</section>`;
}
function actionsFor(item) {
  if (state.data.readOnly) return '<span class="tiny-date">View only</span>';
  const buttons = [];
  if (item.status === 'pending') buttons.push(`<button class="action-button" data-action="approve" data-id="${esc(item.id)}">Approve</button>`, `<button class="action-button danger" data-action="decline" data-id="${esc(item.id)}">Decline</button>`);
  if (item.status === 'approved') buttons.push(`<button class="action-button" data-action="checkout" data-id="${esc(item.id)}">Check out</button>`, `<button class="action-button danger" data-action="decline" data-id="${esc(item.id)}">Cancel</button>`);
  if (item.status === 'checked_out') buttons.push(`<button class="action-button" data-action="return" data-id="${esc(item.id)}">Mark returned</button>`);
  return buttons.length ? `<div class="action-group">${buttons.join('')}</div>` : '<span class="tiny-date">—</span>';
}
function requestTable(item) {
  return `<tr><td><span class="table-primary">${esc(item.title)}</span><span class="table-secondary">${esc(item.organization)}</span></td><td>${esc(resourceName(item.resourceId))}</td><td>${item.quantity}</td><td>${moneylessDate(item.needBy)}</td><td>${statusPill(item.status)}</td><td>${actionsFor(item)}</td></tr>`;
}
function requestsPage() {
  const filters = ['all', 'pending', 'approved', 'checked_out', 'returned', 'declined'];
  const requests = state.data.requests.filter(item => state.requestFilter === 'all' || item.status === state.requestFilter);
  return `${pageHeading('THE REQUEST QUEUE', 'Requests', 'Approve the plan, then keep the handoff and return easy to follow.', state.data.readOnly ? '' : '<button class="button button-primary" data-open-request type="button">＋ New request</button>')}
    <div class="toolbar"><div class="filter-tabs" role="group" aria-label="Filter requests by status">${filters.map(filter => `<button class="filter-tab ${state.requestFilter === filter ? 'active' : ''}" data-filter="${filter}">${filter === 'all' ? 'All requests' : esc(statusLabel(filter))}${filter === 'pending' ? ` (${state.data.stats.pending})` : ''}</button>`).join('')}</div></div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Plan & group</th><th scope="col">Resource</th><th scope="col">Qty</th><th scope="col">Need by</th><th scope="col">Status</th><th scope="col">Next step</th></tr></thead><tbody>${requests.length ? requests.map(requestTable).join('') : '<tr><td colspan="6" class="empty-state">No requests in this view.</td></tr>'}</tbody></table></div>`;
}
function activityPage() {
  return `${pageHeading('A SHARED RECORD', 'Activity', 'A simple audit trail helps every group stay in the loop.')}
    <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Latest updates</h2><p class="panel-subtitle">Most recent changes first</p></div><span class="tiny-date">${state.data.events.length} events</span></div><div class="activity-list">${state.data.events.map(activityMarkup).join('') || '<div class="empty-state">No activity yet.</div>'}</div></section>`;
}
function render() {
  if (!state.data) return;
  const names = { overview: 'Overview', inventory: 'Inventory', requests: 'Requests', activity: 'Activity' };
  $('#crumb-current').textContent = names[state.page];
  $$('.nav-item').forEach(item => {
    const active = item.dataset.page === state.page;
    item.classList.toggle('active', active);
    if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
  $('#inventory-count').textContent = state.data.resources.length;
  $('#pending-count').textContent = state.data.stats.pending;
  $('#new-request-top').hidden = state.data.readOnly;
  content.innerHTML = ({ overview, inventory: inventoryPage, requests: requestsPage, activity: activityPage })[state.page]();
  if (state.data.readOnly) content.insertAdjacentHTML('afterbegin', '<div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Example workspace · sample inventory and activity · updates disabled.</div>');
  const search = $('#inventory-search');
  if (search) search.addEventListener('input', () => { state.search = search.value; const cursor = search.selectionStart; render(); $('#inventory-search').focus(); $('#inventory-search').setSelectionRange(cursor, cursor); });
  $('#category-filter')?.addEventListener('change', event => { state.inventoryFilter = event.target.value; render(); });
}
function openRequest() {
  if (state.data.readOnly) return showToast('This workspace is currently view only.');
  const form = $('#request-form');
  form.reset();
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  $('#request-date').min = `${yyyy}-${mm}-${dd}`;
  $('#request-date').value = `${yyyy}-${mm}-${dd}`;
  $('#org-options').innerHTML = state.data.organizations.map(name => `<option value="${esc(name)}"></option>`).join('');
  const available = state.data.resources.filter(item => item.available > 0);
  $('#request-resource').innerHTML = available.map(item => `<option value="${esc(item.id)}">${esc(item.name)} · ${item.available} available</option>`).join('');
  if (!available.length) { showToast('There are no available resources to request right now.'); return; }
  dialog.showModal();
  $('#request-title').focus();
}
function openResource() {
  if (state.data.readOnly) return showToast('This workspace is currently view only.');
  $('#resource-form').reset();
  resourceDialog.showModal();
  $('#resource-name').focus();
}

document.addEventListener('click', async event => {
  const nav = event.target.closest('[data-page], [data-nav]');
  if (nav) { state.page = nav.dataset.page || nav.dataset.nav; state.search = ''; render(); $('#main').focus({ preventScroll: true }); return; }
  if (event.target.closest('#new-request-top, [data-open-request]')) { openRequest(); return; }
  if (event.target.closest('[data-open-resource]')) { openResource(); return; }
  if (event.target.closest('[data-close]')) { dialog.close(); return; }
  if (event.target.closest('[data-close-resource]')) { resourceDialog.close(); return; }
  const filter = event.target.closest('[data-filter]');
  if (filter) { state.requestFilter = filter.dataset.filter; render(); return; }
  const action = event.target.closest('[data-action]');
  if (action) {
    action.disabled = true;
    try { state.data = await api(`/api/requests/${encodeURIComponent(action.dataset.id)}`, { method: 'PATCH', body: JSON.stringify({ action: action.dataset.action }) }); render(); showToast(({ approve: 'Request approved and units reserved.', decline: 'Request declined.', checkout: 'Checkout recorded.', return: 'Return recorded. Thanks for sharing.' })[action.dataset.action]); }
    catch (error) { showToast(error.message); action.disabled = false; }
  }
});

$('#request-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('button[type="submit"]', event.currentTarget);
  submit.disabled = true;
  const form = new FormData(event.currentTarget);
  const payload = Object.fromEntries(form.entries());
  try {
    const result = await api('/api/requests', { method: 'POST', body: JSON.stringify(payload) });
    state.data = result.snapshot;
    dialog.close();
    state.page = 'requests'; state.requestFilter = 'all'; render();
    showToast('Request sent to the resource desk.');
  } catch (error) { showToast(error.message); }
  finally { submit.disabled = false; }
});
$('#resource-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('button[type="submit"]', event.currentTarget);
  submit.disabled = true;
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  try {
    state.data = await api('/api/resources', { method: 'POST', body: JSON.stringify(payload) });
    resourceDialog.close();
    state.page = 'inventory'; state.inventoryFilter = 'All'; state.search = ''; render();
    showToast('Resource added to the shared catalog.');
  } catch (error) { showToast(error.message); }
  finally { submit.disabled = false; }
});
$('#request-dialog').addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
$('#resource-dialog').addEventListener('click', event => { if (event.target === resourceDialog) resourceDialog.close(); });
loadSnapshot();

