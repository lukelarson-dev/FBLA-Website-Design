const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { data: null, page: 'overview', requestFilter: 'all', inventoryFilter: 'All', search: '', calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1), localBookings: [], role: 'guest' };
const content = $('#page-content');
const dialog = $('#request-dialog');
const resourceDialog = $('#resource-dialog');
const bookingDialog = $('#booking-dialog');
try { state.localBookings = JSON.parse(localStorage.getItem('kitline-demo-room-requests') || '[]'); } catch { state.localBookings = []; }
try { state.role = localStorage.getItem('kitline-demo-role') || 'guest'; } catch {}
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
function localDateKey(date) { return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-'); }
function allBookings() { return [...(state.data?.roomReservations || []), ...state.localBookings.filter(item => item.status !== 'Declined (demo)')]; }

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
function spacesPage() {
  const month = state.calendarMonth;
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(month);
  const rooms = state.data.rooms || [];
  const reservations = allBookings();
  const reviewQueue = state.localBookings.filter(item => item.status === 'Pending review');
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first); start.setDate(1 - first.getDay());
  const days = Array.from({length:42}, (_, index) => { const day = new Date(start); day.setDate(start.getDate()+index); const key=localDateKey(day); const events=reservations.filter(item=>item.date===key); return `<div class="calendar-day ${day.getMonth()===month.getMonth()?'':'outside-month'} ${key===localDateKey(new Date())?'today':''}"><span class="calendar-date">${day.getDate()}</span><div class="calendar-events">${events.map(item=>`<div class="calendar-event" title="${esc(item.title)} · ${esc(item.organization)}"><strong>${esc(item.start)}</strong> ${esc(item.title)}<small>${esc(rooms.find(room=>room.id===item.roomId)?.name||'Space')}</small></div>`).join('')}</div></div>`; }).join('');
  return `${pageHeading('ROOMS & SPACES', 'Find a place to meet.', 'Browse sample spaces, check the calendar, and send a room request.', '<span class="sample-tag">SAMPLE AVAILABILITY</span>')}
    <div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Example only: room names and holds are fictional. Requests save in this browser and do not book real school space.</div>
    ${state.role === 'coordinator' ? `<section class="panel review-panel"><div class="panel-head"><div><h2 class="panel-title">Room requests to review</h2><p class="panel-subtitle">Staff preview · sample requests from this browser only</p></div><span class="tiny-date">${reviewQueue.length} pending</span></div><div class="review-list">${reviewQueue.length ? reviewQueue.map(item=>`<article class="review-row"><div><strong>${esc(item.title)}</strong><span>${esc(item.organization)} · ${esc(state.data.rooms.find(room=>room.id===item.roomId)?.name||'Space')} · ${moneylessDate(item.date)} · ${esc(item.start)}–${esc(item.end)}</span></div><div class="action-group"><button class="action-button" data-booking-action="approve" data-id="${esc(item.id)}">Approve sample</button><button class="action-button danger" data-booking-action="decline" data-id="${esc(item.id)}">Decline</button></div></article>`).join('') : '<div class="empty-state">No sample requests are waiting in this browser.</div>'}</div></section>` : ''}
    ${state.role === 'member' && state.localBookings.length ? `<section class="panel review-panel"><div class="panel-head"><div><h2 class="panel-title">My sample requests</h2><p class="panel-subtitle">Visible only in this browser</p></div></div><div class="review-list">${state.localBookings.map(item=>`<article class="review-row"><div><strong>${esc(item.title)}</strong><span>${esc(item.organization)} · ${esc(state.data.rooms.find(room=>room.id===item.roomId)?.name||'Space')} · ${moneylessDate(item.date)} · ${esc(item.status)}</span></div></article>`).join('')}</div></section>` : ''}
    <section class="space-grid" aria-label="Sample spaces">${rooms.map(room=>`<article class="space-card"><div class="space-card-top"><span class="space-symbol" aria-hidden="true">▤</span><span class="resource-category">${esc(room.type)}</span></div><h2>${esc(room.name)}</h2><p class="space-location">${esc(room.location)}</p><div class="space-details"><span>Up to ${room.capacity}</span><span>${room.amenities.map(esc).join(' · ')}</span></div><button class="button button-primary button-small" data-book-room="${esc(room.id)}" type="button">Request this space →</button></article>`).join('')}</section>
    <section class="panel calendar-panel"><div class="calendar-heading"><div><p class="eyebrow">SAMPLE ROOM HOLDS</p><h2>${esc(label)}</h2><p class="panel-subtitle">Requests from this browser appear here after you send them.</p></div><div class="calendar-controls"><button class="icon-button" data-month="prev" aria-label="Previous month">‹</button><button class="button button-quiet button-small" data-month="today">Today</button><button class="icon-button" data-month="next" aria-label="Next month">›</button></div></div><div class="calendar-grid"><div class="calendar-weekday">Sun</div><div class="calendar-weekday">Mon</div><div class="calendar-weekday">Tue</div><div class="calendar-weekday">Wed</div><div class="calendar-weekday">Thu</div><div class="calendar-weekday">Fri</div><div class="calendar-weekday">Sat</div>${days}</div></section>`;
}
function render() {
  if (!state.data) return;
  const names = { overview: 'Overview', inventory: 'Inventory', spaces: 'Spaces', requests: 'Requests', activity: 'Activity' };
  $('#crumb-current').textContent = names[state.page];
  $$('.nav-item').forEach(item => {
    const active = item.dataset.page === state.page;
    item.classList.toggle('active', active);
    if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
  $('#inventory-count').textContent = state.data.resources.length;
  $('#pending-count').textContent = state.data.stats.pending;
  const roleLabels = { guest: ['GU','Guest visitor','Explore sample workspace'], member: ['CM','Club member','Demo access · no real account'], coordinator: ['SC','Staff coordinator','Demo review · this browser only'] };
  const role = roleLabels[state.role] || roleLabels.guest;
  $('#profile-avatar').textContent = role[0]; $('#profile-name').textContent = role[1]; $('#profile-role').textContent = role[2];
  $('#new-request-top').hidden = state.data.readOnly;
  content.innerHTML = ({ overview, inventory: inventoryPage, spaces: spacesPage, requests: requestsPage, activity: activityPage })[state.page]();
  if (state.data.readOnly) content.insertAdjacentHTML('afterbegin', '<div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Example workspace · sample inventory and activity. Space requests are saved only in this browser.</div>');
  const search = $('#inventory-search');
  if (search) search.addEventListener('input', () => { state.search = search.value; const cursor = search.selectionStart; render(); $('#inventory-search').focus(); $('#inventory-search').setSelectionRange(cursor, cursor); });
  $('#category-filter')?.addEventListener('change', event => { state.inventoryFilter = event.target.value; render(); });
}
function openBooking(roomId = '') {
  const form = $('#booking-form'); form.reset();
  $('#booking-room').innerHTML = (state.data.rooms || []).map(room=>`<option value="${esc(room.id)}" ${room.id===roomId?'selected':''}>${esc(room.name)} · up to ${room.capacity}</option>`).join('');
  $('#booking-org-options').innerHTML = state.data.organizations.map(name=>`<option value="${esc(name)}"></option>`).join('');
  const now = new Date(); const date = new Date(Math.max(now.getTime(), state.calendarMonth.getTime()));
  $('#booking-date').min = localDateKey(now); $('#booking-date').value = localDateKey(date);
  const slots = []; for (let hour=14; hour<=20; hour++) for (const min of ['00','30']) if (!(hour===20 && min==='30')) slots.push(`${String(hour).padStart(2,'0')}:${min}`);
  $('#booking-start').innerHTML = slots.map(time=>`<option value="${time}">${new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(new Date(`2000-01-01T${time}:00`))}</option>`).join('');
  $('#booking-end').innerHTML = slots.slice(1).map(time=>`<option value="${time}">${new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(new Date(`2000-01-01T${time}:00`))}</option>`).join('');
  if (typeof bookingDialog.showModal === 'function') bookingDialog.showModal(); else showToast('Room requests need a modern browser.');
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
  const book = event.target.closest('[data-book-room]'); if (book) { openBooking(book.dataset.bookRoom); return; }
  const monthButton = event.target.closest('[data-month]'); if (monthButton) { if(monthButton.dataset.month==='today') state.calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1); else state.calendarMonth=new Date(state.calendarMonth.getFullYear(),state.calendarMonth.getMonth()+(monthButton.dataset.month==='next'?1:-1),1); render(); return; }
  if (event.target.closest('#profile-options')) { $('#access-dialog').showModal(); return; }
  if (event.target.closest('[data-close-access]')) { $('#access-dialog').close(); return; }
  const roleOption = event.target.closest('[data-role]');
  if (roleOption) { state.role=roleOption.dataset.role; try { localStorage.setItem('kitline-demo-role',state.role); } catch {} $('#access-dialog').close(); render(); showToast(`Demo view switched to ${roleOption.textContent.trim()}.`); return; }
  const bookingAction = event.target.closest('[data-booking-action]');
  if (bookingAction) {
    const booking=state.localBookings.find(item=>item.id===bookingAction.dataset.id);
    if (booking && state.role==='coordinator') { booking.status=bookingAction.dataset.bookingAction==='approve'?'Approved (demo)':'Declined (demo)'; try { localStorage.setItem('kitline-demo-room-requests',JSON.stringify(state.localBookings)); } catch {} render(); showToast('Demo request updated in this browser.'); }
    return;
  }
  if (event.target.closest('[data-close]')) { dialog.close(); return; }
  if (event.target.closest('[data-close-resource]')) { resourceDialog.close(); return; }
  if (event.target.closest('[data-close-booking]')) { bookingDialog.close(); return; }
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
$('#booking-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.currentTarget).entries());
  if (form.end <= form.start) return showToast('Choose an end time after the start time.');
  const overlaps = allBookings().some(item => item.roomId===form.roomId && item.date===form.date && form.start < item.end && form.end > item.start);
  if (overlaps) return showToast('That sample space already has a hold at that time.');
  const room = state.data.rooms.find(item=>item.id===form.roomId);
  const booking = { ...form, id: `local-${Date.now()}`, status: 'Sample request' };
  state.localBookings.unshift(booking);
  try { localStorage.setItem('kitline-demo-room-requests', JSON.stringify(state.localBookings)); } catch { showToast('This browser could not save the sample request.'); return; }
  bookingDialog.close(); render(); showToast(`Sample request saved for ${room?.name || 'the space'} on this device.`);
});
$('#request-dialog').addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
$('#resource-dialog').addEventListener('click', event => { if (event.target === resourceDialog) resourceDialog.close(); });
$('#booking-dialog').addEventListener('click', event => { if (event.target === bookingDialog) bookingDialog.close(); });
$('#access-dialog').addEventListener('click', event => { if (event.target === $('#access-dialog')) $('#access-dialog').close(); });
loadSnapshot();
