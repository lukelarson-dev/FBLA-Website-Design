const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { data: null, page: 'overview', requestFilter: 'all', inventoryFilter: 'All', search: '', insightPeriod: '90', calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1), localBookings: [], deletedRoomReservationIds: [], localRequests: [], requestUpdates: {}, role: 'guest' };
const content = $('#page-content');
const dialog = $('#request-dialog');
const resourceDialog = $('#resource-dialog');
const bookingDialog = $('#booking-dialog');
const sourcesDialog = $('#sources-dialog');
const policyDialog = $('#policy-dialog');
try { state.localBookings = JSON.parse(localStorage.getItem('kitline-demo-room-requests') || '[]'); } catch { state.localBookings = []; }
try { state.deletedRoomReservationIds = JSON.parse(localStorage.getItem('kitline-deleted-room-reservations') || '[]'); } catch { state.deletedRoomReservationIds = []; }
try { state.localRequests = JSON.parse(localStorage.getItem('kitline-demo-resource-requests') || '[]'); } catch { state.localRequests = []; }
try { state.requestUpdates = JSON.parse(localStorage.getItem('kitline-demo-request-updates') || '{}'); } catch { state.requestUpdates = {}; }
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
function allBookings() { const deleted = new Set(state.deletedRoomReservationIds); return [...(state.data?.roomReservations || []).filter(item => !deleted.has(item.id)), ...state.localBookings.filter(item => item.status !== 'Declined (demo)')]; }
function deleteRoomBooking(id) {
  const local = state.localBookings.some(item => item.id === id);
  const oldBookings = state.localBookings;
  const oldDeleted = state.deletedRoomReservationIds;
  if (local) state.localBookings = state.localBookings.filter(item => item.id !== id);
  else state.deletedRoomReservationIds = [...new Set([...state.deletedRoomReservationIds, id])];
  try {
    if (local) localStorage.setItem('kitline-demo-room-requests', JSON.stringify(state.localBookings));
    else localStorage.setItem('kitline-deleted-room-reservations', JSON.stringify(state.deletedRoomReservationIds));
  } catch {
    state.localBookings = oldBookings;
    state.deletedRoomReservationIds = oldDeleted;
    showToast('This browser could not save the deletion.');
    return;
  }
  render();
  showToast('Calendar event deleted from this browser.');
}
function deleteRoomButton(item, text = '×') { return `<button class="calendar-delete" type="button" data-booking-delete="${esc(item.id)}" aria-label="Permanently delete ${esc(item.title)} from this browser" title="Delete event">${text}</button>`; }
function allRequests() { return [...(state.data?.requests || []).map(item => ({ ...item, ...(state.requestUpdates[item.id] || {}), demoManaged: true })), ...state.localRequests.map(item => ({ ...item, localOnly: true }))]; }
function localAvailability(resource) {
  const inUse = state.localRequests.filter(item => item.resourceId === resource.id && ['approved','checked_out'].includes(item.status)).reduce((sum,item)=>sum+item.quantity,0);
  return Math.max(0, resource.available - inUse);
}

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
  if (kind === 'approved') return '<svg class="checkmark-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.1 3.1L13 4.9"/></svg>';
  return ({ checkout: '↗', return: '↙', declined: '×', added: '+', request: '＋' })[kind] || '·';
}
function activityMarkup(item) {
  return `<div class="activity-item"><span class="activity-icon ${esc(item.kind)}" aria-hidden="true">${activityIcon(item.kind)}</span><div><strong>${esc(item.text)}</strong><span>${esc(item.detail)} <span aria-hidden="true">·</span> ${esc(relativeTime(item.time))}</span></div></div>`;
}
function statsMarkup() {
  const stats = state.data.stats;
  const requests = allRequests();
  const availableUnits = state.data.resources.reduce((sum,item)=>sum+localAvailability(item),0);
  const pending = requests.filter(item=>item.status==='pending').length;
  const checkedOut = requests.filter(item=>item.status==='checked_out').reduce((sum,item)=>sum + Number(item.quantity || 0), 0);
  return `<section class="stats-grid" aria-label="Resource desk summary">
    <article class="stat-card"><div class="stat-head"><span>Available equipment</span><span class="stat-icon green" aria-hidden="true">▦</span></div><div class="stat-value"><strong>${availableUnits}</strong><span>units ready</span></div><div class="stat-foot">Across ${state.data.resources.length} catalog items</div></article>
    <article class="stat-card"><div class="stat-head"><span>Pending requests</span><span class="stat-icon orange" aria-hidden="true">◷</span></div><div class="stat-value"><strong>${pending}</strong><span>need review</span></div><div class="stat-foot">Sample equipment requests</div></article>
    <article class="stat-card"><div class="stat-head"><span>Checked out</span><span class="stat-icon blue" aria-hidden="true">↗</span></div><div class="stat-value"><strong>${checkedOut}</strong><span>${checkedOut === 1 ? 'unit in use' : 'units in use'}</span></div><div class="stat-foot">Record a return in Requests</div></article>
    <article class="stat-card"><div class="stat-head"><span>Clubs & groups</span><span class="stat-icon purple" aria-hidden="true">♧</span></div><div class="stat-value"><strong>${stats.organizations}</strong><span>in this demo</span></div><div class="stat-foot">Example Weber High organizations</div></article>
  </section>`;
}
function upcomingRoomUsage() {
  const today = new Date(); today.setHours(0,0,0,0);
  const until = new Date(today); until.setDate(until.getDate() + 30);
  const upcoming = allBookings().filter(item => { const date = new Date(`${item.date}T12:00:00`); return date >= today && date < until; });
  return (state.data.rooms || []).map(room => {
    const holds = upcoming.filter(item => item.roomId === room.id);
    const minutes = holds.reduce((sum,item) => { const [sh,sm]=item.start.split(':').map(Number); const [eh,em]=item.end.split(':').map(Number); return sum + (eh*60+em-sh*60-sm); }, 0);
    return { ...room, holds: holds.length, hours: Math.round(minutes / 6) / 10 };
  }).sort((a,b) => b.holds-a.holds || b.hours-a.hours);
}
function recommendationBoard() {
  const requests = insightRequestRows();
  const equipmentSignals = state.data.resources.map(item => {
    const matches = requests.filter(request => request.resourceId === item.id);
    const available = localAvailability(item);
    const committed = item.total - available;
    return { ...item, available, committed, pressure: item.total ? committed / item.total : 0, requestCount: matches.length, requestedUnits: matches.reduce((sum,request) => sum + Number(request.quantity || 0), 0) };
  }).filter(item => item.requestCount >= 2 || (item.requestCount > 0 && item.pressure >= .5))
    .sort((a,b) => Number(a.available > 0)-Number(b.available > 0) || b.requestCount-a.requestCount || b.pressure-a.pressure || b.requestedUnits-a.requestedUnits)
    .slice(0,3);
  const roomUsage = upcomingRoomUsage();
  const roomSignals = roomUsage.filter(room => room.holds >= 3 || room.hours >= 4);
  const range = state.insightPeriod === 'all' ? 'all recorded requests' : `the last ${state.insightPeriod} days`;
  const equipmentContent = equipmentSignals.length ? equipmentSignals.map(item => {
    const unavailable = item.available === 0;
    const advice = unavailable
      ? `All ${item.total} units are reserved or checked out. Review the pending request and suggest an available alternative before approving another.`
      : item.pressure >= .5
      ? 'At least half the stock is committed. Check return dates and overlapping requests before approving another hold.'
      : 'Requests are repeating while most units remain free. Try scheduled checkout windows before buying more.';
    return `<article class="recommendation-card${unavailable ? ' recommendation-card-critical' : ''}"><div class="recommendation-card-top"><h3>${esc(item.name)}</h3><span class="recommendation-flag${unavailable ? ' recommendation-flag-critical' : ''}"${unavailable ? ' role="status"' : ''}>${unavailable ? '0 available' : 'Watch'}</span></div><p class="recommendation-metric">${item.requestCount} request${item.requestCount === 1 ? '' : 's'} · ${item.requestedUnits} units requested · ${item.available} of ${item.total} free</p><p>${advice}</p></article>`;
  }).join('') : `<div class="recommendation-empty"><strong>No equipment pressure flagged.</strong><span>Watch level: 2+ requests or at least half of the stock committed.</span></div>`;
  const roomContent = roomSignals.length ? roomSignals.map(room => `<article class="recommendation-card"><div class="recommendation-card-top"><h3>${esc(room.name)}</h3><span class="recommendation-flag">Busy</span></div><p class="recommendation-metric">${room.holds} holds · ${room.hours} booked hours in the next 30 days</p><p>Check for overlapping dates and offer another suitable space when the room is already held.</p></article>`).join('') : (() => {
    const busiest = roomUsage[0];
    return `<div class="recommendation-empty"><strong>Room use looks balanced.</strong><span>${busiest ? `Busiest room: ${esc(busiest.name)} · ${busiest.holds} holds · ${busiest.hours} hours in the next 30 days.` : 'No sample room holds in the next 30 days.'}</span><span>Watch level: 3+ holds or 4+ booked hours per room.</span></div>`;
  })();
  return `<section class="panel recommendation-board" aria-labelledby="recommendation-title"><div class="panel-head recommendation-board-head"><div><p class="eyebrow">STAFF COORDINATOR</p><h2 class="panel-title" id="recommendation-title">Recommendation board</h2><p class="panel-subtitle">Demand signals from ${esc(range)} and upcoming room holds. Demo data only.</p></div></div><div class="recommendation-grid"><section class="recommendation-group" aria-label="Equipment recommendations"><div class="recommendation-group-head"><h3>Equipment status</h3><button class="text-button" data-nav="inventory" type="button">View inventory</button></div>${equipmentContent}</section><section class="recommendation-group" aria-label="Room recommendations"><div class="recommendation-group-head"><h3>Room demand</h3><button class="text-button" data-nav="spaces" type="button">Open calendar</button></div>${roomContent}</section></div></section>`;
}
function overview() {
  const pending = allRequests().filter(item => item.status === 'pending').slice(0, 4);
  const activity = state.data.events.slice(0, 4);
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(now).toUpperCase();
  return `<div class="welcome-row"><div><p class="eyebrow">${dateLabel} <span aria-hidden="true">·</span> WEBER HIGH RESOURCE DESK</p><h1>Equipment and spaces for Weber clubs.</h1><p>Browse shared gear, track requests, and plan a place to meet.</p></div><span class="date-chip"><strong>${state.data.organizations.length}</strong> example groups</span></div>
    <section class="hero"><div class="hero-copy"><p class="hero-kicker"><span></span> Shared equipment · meeting spaces</p><h2>Find what your club needs.</h2><p>Check equipment availability or send a request for a meeting space.</p><div class="hero-actions"><button class="button button-primary button-small" data-nav="spaces" type="button">View room calendar</button><button class="hero-link" data-nav="inventory" type="button">Browse equipment</button></div></div><div class="hero-art"><img src="https://cmsv2-assets.apptegy.net/uploads/25033/file/6099017/3f3a4d17-5d6e-4411-9726-4fdcb5028965.jpeg" alt="Weber High School Centennial Celebration banner, 1927–2027" fetchpriority="high" decoding="async"></div></section>
    ${statsMarkup()}
    ${state.role === 'coordinator' ? recommendationBoard() : ''}
    <div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Requests to review</h2><p class="panel-subtitle">Pending equipment requests</p></div><button class="text-button" data-nav="requests">All requests</button></div><div class="request-list">${pending.length ? pending.map(item => requestRow(item, true)).join('') : '<div class="empty-state">No equipment requests need review.</div>'}</div></section>
    <section class="panel"><div class="panel-head"><div><h2 class="panel-title">Recent handoffs</h2><p class="panel-subtitle">Latest handoffs and returns</p></div><button class="text-button" data-nav="activity">View log</button></div><div class="activity-list">${activity.length ? activity.map(activityMarkup).join('') : '<div class="empty-state">No equipment activity yet.</div>'}</div></section></div>`;
}
function pageHeading(kicker, title, description, button = '') {
  return `<header class="page-heading"><div><p class="eyebrow">${esc(kicker)}</p><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${button}</header>`;
}
function inventoryPage() {
  const categories = ['All', ...new Set(state.data.resources.map(item => item.category))];
  const items = state.data.resources.map(item => ({...item, available: localAvailability(item)})).filter(item => {
    const query = state.search.toLowerCase();
    return (state.inventoryFilter === 'All' || item.category === state.inventoryFilter) && `${item.name} ${item.category} ${item.location}`.toLowerCase().includes(query);
  });
  return `${pageHeading('SHARED CATALOG', 'Inventory', 'Browse equipment and check what is available.')}
    <div class="toolbar"><label class="search-box"><span aria-hidden="true">⌕</span><input id="inventory-search" type="search" value="${esc(state.search)}" placeholder="Search resources…" aria-label="Search resources"></label><label class="select-wrap"><span class="sr-only">Filter by category</span><select class="select-control" id="category-filter">${categories.map(category => `<option ${category === state.inventoryFilter ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select></label><span class="tiny-date">${items.length} item${items.length === 1 ? '' : 's'}</span></div>
    <section class="resource-grid" aria-label="Resource catalog">${items.length ? items.map(item => { const localOut=state.localRequests.filter(request=>request.resourceId===item.id&&request.status==='checked_out').reduce((sum,request)=>sum+request.quantity,0); return `<article class="resource-card"><div class="resource-top"><span class="resource-icon" aria-hidden="true">${iconFor(item.category)}</span><span class="${item.available ? 'resource-available' : 'resource-unavailable'}">${item.available ? `${item.available} available` : 'Fully booked'}</span></div><h3>${esc(item.name)}</h3><span class="resource-category">${esc(item.category)}</span><div class="resource-meta"><span>${item.total} total · ${item.checkedOut+localOut} out</span><span>${esc(item.location)}</span></div></article>`; }).join('') : '<div class="panel empty-state">No resources match that search.</div>'}</section>`;
}
function actionsFor(item) {
  if (item.localOnly) {
    if (state.role !== 'coordinator') return '<span class="tiny-date">Your sample request</span>';
    const button = (action,label,danger='') => `<button class="action-button ${danger}" data-action="${action}" data-id="${esc(item.id)}" data-local="true">${label}</button>`;
    if (item.status === 'pending') return `<div class="action-group">${button('approve','Approve')}${button('decline','Decline','danger')}</div>`;
    if (item.status === 'approved') return `<div class="action-group">${button('checkout','Check out')}${button('decline','Cancel','danger')}</div>`;
    if (item.status === 'checked_out') return `<div class="action-group">${button('return','Mark returned')}</div>`;
    return '<span class="tiny-date">Complete</span>';
  }
  if (state.data.readOnly) {
    if (state.role !== 'coordinator' || !item.demoManaged) return '<span class="tiny-date" aria-label="No action available in the sample">—</span>';
    if (item.status === 'pending') return `<div class="action-group"><button class="action-button" data-demo-request="approve" data-id="${esc(item.id)}">Approve</button><button class="action-button danger" data-demo-request="deny" data-id="${esc(item.id)}">Deny</button><button class="action-button" data-demo-request="suggest" data-id="${esc(item.id)}">Suggest alternative</button></div>`;
    return `<span class="tiny-date">${item.status === 'alternative_suggested' ? 'Alternative suggested' : 'Coordinator decision saved here'}</span>`;
  }
  const buttons = [];
  if (item.status === 'pending') buttons.push(`<button class="action-button" data-action="approve" data-id="${esc(item.id)}">Approve</button>`, `<button class="action-button danger" data-action="decline" data-id="${esc(item.id)}">Decline</button>`);
  if (item.status === 'approved') buttons.push(`<button class="action-button" data-action="checkout" data-id="${esc(item.id)}">Check out</button>`, `<button class="action-button danger" data-action="decline" data-id="${esc(item.id)}">Cancel</button>`);
  if (item.status === 'checked_out') buttons.push(`<button class="action-button" data-action="return" data-id="${esc(item.id)}">Mark returned</button>`);
  return buttons.length ? `<div class="action-group">${buttons.join('')}</div>` : '<span class="tiny-date">—</span>';
}
function requestTable(item) {
  const suggestion = item.suggestion ? `<span class="table-secondary">Suggested instead: ${esc(item.suggestion)}</span>` : '';
  return `<tr><td><span class="table-primary">${esc(item.title)}</span><span class="table-secondary">${esc(item.organization)}</span>${suggestion}</td><td>${esc(resourceName(item.resourceId))}</td><td>${item.quantity}</td><td>${moneylessDate(item.needBy)}</td><td>${statusPill(item.status)}</td><td>${actionsFor(item)}</td></tr>`;
}
function requestsPage() {
  const filters = ['all', 'pending', 'approved', 'checked_out', 'returned', 'declined'];
  const requests = allRequests().filter(item => state.requestFilter === 'all' || item.status === state.requestFilter);
  const pendingCount = allRequests().filter(item=>item.status==='pending').length;
  return `${pageHeading('THE REQUEST QUEUE', 'Requests', 'Track equipment requests from review through return.')}
    <div class="toolbar"><div class="filter-tabs" role="group" aria-label="Filter requests by status">${filters.map(filter => `<button class="filter-tab ${state.requestFilter === filter ? 'active' : ''}" data-filter="${filter}">${filter === 'all' ? 'All requests' : esc(statusLabel(filter))}${filter === 'pending' ? ` (${pendingCount})` : ''}</button>`).join('')}</div></div>
    <div class="table-wrap" role="region" aria-label="Equipment requests table" tabindex="0"><table class="data-table"><thead><tr><th scope="col">Plan & group</th><th scope="col">Resource</th><th scope="col">Qty</th><th scope="col">Need by</th><th scope="col">Status</th><th scope="col">Next step</th></tr></thead><tbody>${requests.length ? requests.map(requestTable).join('') : '<tr><td colspan="6" class="empty-state">No requests in this view.</td></tr>'}</tbody></table></div>`;
}
function insightRequestRows() {
  const requests = allRequests();
  if (state.insightPeriod === 'all') return requests;
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - Number(state.insightPeriod));
  return requests.filter(item => new Date(item.createdAt || `${item.needBy}T12:00:00`) >= cutoff);
}
function insightsPage() {
  const requests = insightRequestRows();
  const fulfilled = requests.filter(item => item.status === 'returned').length;
  const groups = new Set(requests.map(item => item.organization)).size;
  const resources = state.data.resources.map(item => ({ ...item, used: item.reserved + item.checkedOut, demand: requests.filter(request => request.resourceId === item.id).length }));
  const categoryDemand = Object.entries(requests.reduce((out, request) => {
    const category = state.data.resources.find(item => item.id === request.resourceId)?.category || 'Other';
    out[category] = (out[category] || 0) + 1; return out;
  }, {})).sort((a,b) => b[1]-a[1]);
  const maxDemand = Math.max(1, ...categoryDemand.map(([,count]) => count));
  const totalUnits = resources.reduce((sum,item) => sum + item.total, 0);
  const usedUnits = resources.reduce((sum,item) => sum + item.used, 0);
  const utilization = totalUnits ? Math.round(usedUnits / totalUnits * 100) : 0;
  const today = new Date(); today.setHours(0,0,0,0);
  const until = new Date(today); until.setDate(until.getDate() + 30);
  const upcomingBookings = allBookings().filter(item => { const date = new Date(`${item.date}T12:00:00`); return date >= today && date < until; });
  const roomUsage = (state.data.rooms || []).map(room => {
    const holds = upcomingBookings.filter(item => item.roomId === room.id);
    const hours = holds.reduce((sum,item) => { const [sh,sm]=item.start.split(':').map(Number); const [eh,em]=item.end.split(':').map(Number); return sum + (eh*60+em-sh*60-sm)/60; }, 0);
    return { ...room, holds: holds.length, hours };
  }).sort((a,b) => b.hours-a.hours);
  const topGroup = Object.entries(requests.reduce((out,item) => { out[item.organization]=(out[item.organization]||0)+1; return out; }, {})).sort((a,b)=>b[1]-a[1])[0];
  const rangeLabel = state.insightPeriod === 'all' ? 'All sample history' : `Last ${state.insightPeriod} days`;
  return `${pageHeading('RESOURCE DESK REPORTS', 'Insights', 'Use request history and current inventory to make better sharing decisions.', '<button class="button button-primary button-small" type="button" data-export-insights>Download CSV report</button>')}
    <div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Sample insights are calculated from fictional demo records. They are not school inventory or usage statistics.</div>
    <div class="toolbar insight-toolbar"><span class="insight-range-label">Request history</span><div class="filter-tabs" role="group" aria-label="Choose request history period">${[['30','30 days'],['90','90 days'],['all','All history']].map(([value,label])=>`<button class="filter-tab ${state.insightPeriod===value?'active':''}" data-insight-period="${value}" aria-pressed="${state.insightPeriod===value}">${label}</button>`).join('')}</div><span class="tiny-date">${esc(rangeLabel)}</span></div>
    <section class="stats-grid insight-stats" aria-label="Sample request insights">
      <article class="stat-card"><div class="stat-head"><span>Requests received</span><span class="stat-icon orange" aria-hidden="true">↗</span></div><div class="stat-value"><strong>${requests.length}</strong><span>sample requests</span></div><div class="stat-foot">${esc(rangeLabel)}</div></article>
      <article class="stat-card"><div class="stat-head"><span>Items returned</span><span class="stat-icon green" aria-hidden="true"><svg class="checkmark-icon" viewBox="0 0 16 16"><path d="m3 8.5 3.1 3.1L13 4.9"/></svg></span></div><div class="stat-value"><strong>${fulfilled}</strong><span>completed handoffs</span></div><div class="stat-foot">Returns recorded in the sample history</div></article>
      <article class="stat-card"><div class="stat-head"><span>Groups served</span><span class="stat-icon purple" aria-hidden="true">♧</span></div><div class="stat-value"><strong>${groups}</strong><span>unique groups</span></div><div class="stat-foot">${topGroup ? `Most active: ${esc(topGroup[0])}` : 'No requests in this period'}</div></article>
      <article class="stat-card"><div class="stat-head"><span>Inventory in use</span><span class="stat-icon blue" aria-hidden="true">▦</span></div><div class="stat-value"><strong>${utilization}%</strong><span>of listed units</span></div><div class="stat-foot">${usedUnits} of ${totalUnits} units reserved or checked out</div></article>
    </section>
    <div class="insights-grid">
      <section class="panel insight-panel"><div class="panel-head"><div><h2 class="panel-title">What groups request</h2><p class="panel-subtitle">Requests by equipment category · ${esc(rangeLabel)}</p></div></div><div class="insight-bars">${categoryDemand.length ? categoryDemand.map(([category,count])=>`<div class="insight-bar-row"><div class="insight-bar-label"><span>${esc(category)}</span><strong>${count}</strong></div><div class="insight-track"><span style="width:${Math.round(count/maxDemand*100)}%"></span></div></div>`).join('') : '<p class="empty-state">No requests in this period.</p>'}</div></section>
      <section class="panel insight-panel"><div class="panel-head"><div><h2 class="panel-title">Inventory availability</h2><p class="panel-subtitle">Most committed resources first</p></div></div><div class="insight-usage">${[...resources].sort((a,b)=>b.used/b.total-a.used/a.total).slice(0,6).map(item=>{const percent=Math.round(item.used/item.total*100);return `<div class="usage-row"><div class="usage-title"><strong>${esc(item.name)}</strong><span>${item.total-item.used} of ${item.total} available</span></div><div class="usage-track" role="img" aria-label="${percent}% of ${esc(item.name)} is committed"><span style="width:${percent}%"></span></div><span class="usage-demand">${item.demand} request${item.demand===1?'':'s'}</span></div>`;}).join('')}</div></section>
      <section class="panel insight-panel room-insight-panel"><div class="panel-head"><div><h2 class="panel-title">Room use coming up</h2><p class="panel-subtitle">Sample holds during the next 30 days</p></div><button class="text-button" data-nav="spaces">Open calendar</button></div><div class="room-insight-list">${roomUsage.map(room=>`<div class="room-insight-row"><div><strong>${esc(room.name)}</strong><span>${room.capacity} seats · ${room.holds} sample hold${room.holds===1?'':'s'}</span></div><strong>${room.hours} hr${room.hours===1?'':'s'}</strong></div>`).join('')}</div></section>
      <section class="panel insight-note-panel"><p class="eyebrow">A DECISION THIS VIEW CAN SUPPORT</p><h2>Plan the next shared purchase.</h2><p>Compare category demand with what is already committed. A busy category and a high usage rate could signal that groups need more units or a better checkout schedule.</p><div class="insight-callout"><strong>Current sample leader</strong><span>${topGroup ? `${esc(topGroup[0])} has ${topGroup[1]} requests in this period.` : 'No group activity in this period.'}</span></div></section>
    </div>`;
}
function activityPage() {
  return `${pageHeading('RECENT HANDOFFS', 'Activity', 'Review approvals, checkouts, and returns in one timeline.')}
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
  const days = Array.from({length:42}, (_, index) => { const day = new Date(start); day.setDate(start.getDate()+index); const key=localDateKey(day); const events=reservations.filter(item=>item.date===key); return `<div class="calendar-day ${day.getMonth()===month.getMonth()?'':'outside-month'} ${key===localDateKey(new Date())?'today':''}"><span class="calendar-date">${day.getDate()}</span><div class="calendar-events">${events.map(item=>`<div class="calendar-event" title="${esc(item.title)} · ${esc(item.organization)}"><div><strong>${esc(item.start)}</strong> ${esc(item.title)}<small>${esc(rooms.find(room=>room.id===item.roomId)?.name||'Space')}</small></div>${deleteRoomButton(item)}</div>`).join('')}</div></div>`; }).join('');
  const monthEvents = reservations.filter(item => { const [year, monthNumber] = item.date.split('-').map(Number); return year === month.getFullYear() && monthNumber === month.getMonth() + 1; }).sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const agenda = monthEvents.length ? `<ol class="calendar-agenda">${monthEvents.map(item => `<li><time datetime="${esc(item.date)}T${esc(item.start)}"><strong>${moneylessDate(item.date,{weekday:'short',month:'short',day:'numeric'})}</strong><span>${esc(item.start)}–${esc(item.end)}</span></time><div><strong>${esc(item.title)}</strong><span>${esc(rooms.find(room=>room.id===item.roomId)?.name||'Space')} · ${esc(item.organization)}</span>${deleteRoomButton(item,'Delete event')}</div></li>`).join('')}</ol>` : '<p class="calendar-empty">No sample holds this month.</p>';
  return `${pageHeading('ROOMS & SPACES', 'Find a place to meet.', 'Browse sample rooms, check availability, and send a request.', '<span class="sample-tag">SAMPLE AVAILABILITY</span>')}
    <div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Example only: room names and holds are fictional. Requests save in this browser and do not book real school space.</div>
    ${state.role === 'coordinator' ? `<section class="panel review-panel"><div class="panel-head"><div><h2 class="panel-title">Room requests to review</h2><p class="panel-subtitle">Staff preview · sample requests from this browser only</p></div><span class="tiny-date">${reviewQueue.length} pending</span></div><div class="review-list">${reviewQueue.length ? reviewQueue.map(item=>`<article class="review-row"><div><strong>${esc(item.title)}</strong><span>${esc(item.organization)} · ${esc(state.data.rooms.find(room=>room.id===item.roomId)?.name||'Space')} · ${moneylessDate(item.date)} · ${esc(item.start)}–${esc(item.end)}</span></div><div class="action-group"><button class="action-button" data-booking-action="approve" data-id="${esc(item.id)}">Approve sample</button><button class="action-button danger" data-booking-action="decline" data-id="${esc(item.id)}">Decline</button>${deleteRoomButton(item,'Delete')}</div></article>`).join('') : '<div class="empty-state">No sample requests are waiting in this browser.</div>'}</div></section>` : ''}
    ${state.role === 'member' && state.localBookings.length ? `<section class="panel review-panel"><div class="panel-head"><div><h2 class="panel-title">My sample requests</h2><p class="panel-subtitle">Visible only in this browser</p></div></div><div class="review-list">${state.localBookings.map(item=>`<article class="review-row"><div><strong>${esc(item.title)}</strong><span>${esc(item.organization)} · ${esc(state.data.rooms.find(room=>room.id===item.roomId)?.name||'Space')} · ${moneylessDate(item.date)} · ${esc(item.status)}</span></div>${deleteRoomButton(item,'Delete')}</article>`).join('')}</div></section>` : ''}
    <section class="space-grid" aria-label="Sample spaces">${rooms.map(room=>`<article class="space-card"><div class="space-card-top"><span class="space-symbol" aria-hidden="true">▤</span><span class="resource-category">${esc(room.type)}</span></div><h2>${esc(room.name)}</h2><p class="space-location">${esc(room.location)}</p><div class="space-details"><span>Up to ${room.capacity}</span><span>${room.amenities.map(esc).join(' · ')}</span></div><button class="button button-primary button-small" data-book-room="${esc(room.id)}" type="button">Request this room</button></article>`).join('')}</section>
    <section class="panel calendar-panel"><div class="calendar-heading"><div><p class="eyebrow">SAMPLE ROOM HOLDS</p><h2>${esc(label)}</h2><p class="panel-subtitle">Sample holds and requests from this browser</p></div><div class="calendar-controls"><button class="button button-quiet button-small" data-month="prev" aria-label="Previous month">Previous</button><button class="button button-quiet button-small" data-month="today">Today</button><button class="button button-quiet button-small" data-month="next" aria-label="Next month">Next</button></div></div><div class="calendar-grid"><div class="calendar-weekday">Sun</div><div class="calendar-weekday">Mon</div><div class="calendar-weekday">Tue</div><div class="calendar-weekday">Wed</div><div class="calendar-weekday">Thu</div><div class="calendar-weekday">Fri</div><div class="calendar-weekday">Sat</div>${days}</div>${agenda}</section>`;
}
function render() {
  if (!state.data) return;
  const names = { overview: 'Overview', inventory: 'Inventory', spaces: 'Room calendar', requests: 'Requests', insights: 'Insights', activity: 'Activity' };
  $('#crumb-current').textContent = names[state.page];
  $$('.nav-item').forEach(item => {
    const active = item.dataset.page === state.page;
    item.classList.toggle('active', active);
    if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
  $('#inventory-count').textContent = state.data.resources.length;
  $('#pending-count').textContent = allRequests().filter(item=>item.status==='pending').length;
  const roleLabels = { guest: ['GU','Guest visitor','Explore sample workspace'], member: ['CM','Club member','Demo access · no real account'], coordinator: ['SC','Staff coordinator','Demo review · this browser only'] };
  const role = roleLabels[state.role] || roleLabels.guest;
  $('#profile-avatar').textContent = role[0]; $('#profile-name').textContent = role[1]; $('#profile-role').textContent = role[2];
  $('#profile-options-top').textContent = role[1];
  $('#profile-options-top').setAttribute('aria-label', `Demo access: ${role[1]}. Change preview role`);
  $('#new-request-top').hidden = false;
  $('#request-intro').textContent = state.data.readOnly ? 'This example request is saved only in this browser.' : 'Tell the resource desk what your group needs.';
  $('#request-submit').textContent = state.data.readOnly ? 'Save sample request' : 'Send request';
  content.innerHTML = ({ overview, inventory: inventoryPage, spaces: spacesPage, requests: requestsPage, insights: insightsPage, activity: activityPage })[state.page]();
  const heroImage = $('.hero-art img');
  heroImage?.addEventListener('error', () => {
    const fallback = document.createElement('div');
    fallback.className = 'hero-image-fallback';
    fallback.innerHTML = '<strong>Weber High School</strong><span>Centennial Celebration · 1927–2027</span>';
    heroImage.replaceWith(fallback);
  }, { once: true });
  if (state.data.readOnly && state.page !== 'spaces') content.insertAdjacentHTML('afterbegin', '<div class="readonly-note" role="note"><span aria-hidden="true">◉</span> Demo data · Requests stay in this browser and are not real reservations.</div>');
  const search = $('#inventory-search');
  if (search) search.addEventListener('input', () => { state.search = search.value; const cursor = search.selectionStart; render(); $('#inventory-search').focus(); $('#inventory-search').setSelectionRange(cursor, cursor); });
  $('#category-filter')?.addEventListener('change', event => { state.inventoryFilter = event.target.value; render(); });
}
function exportInsights() {
  const requests = insightRequestRows();
  const quote = value => `"${String(value ?? '').replaceAll('"','""')}"`;
  const rows = [['Report type','Name','Category','Requests in selected period','Total units','In use','Available','Upcoming holds','Upcoming hours']];
  for (const item of state.data.resources) {
    const count = requests.filter(request=>request.resourceId===item.id).length;
    rows.push(['Inventory',item.name,item.category,count,item.total,item.reserved+item.checkedOut,item.available,'','']);
  }
  const start = new Date(); start.setHours(0,0,0,0); const end = new Date(start); end.setDate(end.getDate()+30);
  for (const room of state.data.rooms || []) {
    const holds=allBookings().filter(item=>item.roomId===room.id&&new Date(`${item.date}T12:00:00`)>=start&&new Date(`${item.date}T12:00:00`)<end);
    const hours=holds.reduce((sum,item)=>{const [sh,sm]=item.start.split(':').map(Number);const [eh,em]=item.end.split(':').map(Number);return sum+(eh*60+em-sh*60-sm)/60;},0);
    rows.push(['Room use',room.name,room.type,'',room.capacity,'','',holds.length,hours]);
  }
  const blob=new Blob([`\uFEFF${rows.map(row=>row.map(quote).join(',')).join('\r\n')}`],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob); const link=document.createElement('a'); link.href=url; link.download='kitline-sample-resource-report.csv'; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  showToast('Sample inventory and room report downloaded.');
}
function openBooking(roomId = '') {
  const form = $('#booking-form'); form.reset();
  $('#booking-room').innerHTML = (state.data.rooms || []).map(room=>`<option value="${esc(room.id)}" ${room.id===roomId?'selected':''}>${esc(room.name)} · up to ${room.capacity}</option>`).join('');
  $('#booking-org-options').innerHTML = state.data.organizations.map(name=>`<option value="${esc(name)}"></option>`).join('');
  const now = new Date(); const today = new Date(now.getFullYear(),now.getMonth(),now.getDate()); const todayKey = localDateKey(today);
  const monthStart = new Date(state.calendarMonth.getFullYear(),state.calendarMonth.getMonth(),1);
  const dateInput = $('#booking-date'); dateInput.min = todayKey; dateInput.value = localDateKey(monthStart > today ? monthStart : today);
  const slots = []; for (let hour=14; hour<=20; hour++) for (const min of ['00','30']) if (!(hour===20 && min==='30')) slots.push(`${String(hour).padStart(2,'0')}:${min}`);
  const minutes = time => { const [hour,minute] = time.split(':').map(Number); return hour*60+minute; };
  const option = time => `<option value="${time}">${new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(new Date(`2000-01-01T${time}:00`))}</option>`;
  const syncTimes = () => {
    const earliest = dateInput.value === todayKey ? Math.ceil((now.getHours()*60+now.getMinutes())/30)*30 : 14*60;
    const starts = slots.filter(time=>minutes(time)>=earliest&&slots.some(end=>minutes(end)>minutes(time)));
    if (!starts.length && dateInput.value === todayKey) { const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate()+1); dateInput.value=localDateKey(tomorrow); return syncTimes(); }
    $('#booking-start').innerHTML = starts.map(option).join('');
    const start = starts[0] || slots[0]; $('#booking-start').value = start;
    const ends = slots.filter(time=>minutes(time)>minutes(start));
    $('#booking-end').innerHTML = ends.map(option).join(''); $('#booking-end').value = ends[0] || '';
  };
  dateInput.onchange = syncTimes; syncTimes();
  if (typeof bookingDialog.showModal === 'function') bookingDialog.showModal(); else showToast('Room requests need a modern browser.');
}
function openRequest() {
  const form = $('#request-form');
  form.reset();
  const today = new Date();
  $('#request-intro').textContent = state.data.readOnly ? 'This example request is saved only in this browser.' : 'Tell the resource desk what your group needs.';
  $('#request-submit').textContent = state.data.readOnly ? 'Save sample request' : 'Send request';
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  $('#request-date').min = `${yyyy}-${mm}-${dd}`;
  $('#request-date').value = `${yyyy}-${mm}-${dd}`;
  $('#org-options').innerHTML = state.data.organizations.map(name => `<option value="${esc(name)}"></option>`).join('');
  const available = state.data.resources.map(item=>({...item,available:localAvailability(item)})).filter(item => item.available > 0);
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
  const period = event.target.closest('[data-insight-period]');
  if (period) { state.insightPeriod = period.dataset.insightPeriod; render(); return; }
  if (event.target.closest('[data-export-insights]')) { exportInsights(); return; }
  if (event.target.closest('#new-request-top, [data-open-request]')) { openRequest(); return; }
  if (event.target.closest('[data-open-resource]')) { openResource(); return; }
  const book = event.target.closest('[data-book-room]'); if (book) { openBooking(book.dataset.bookRoom); return; }
  const monthButton = event.target.closest('[data-month]'); if (monthButton) { if(monthButton.dataset.month==='today') state.calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1); else state.calendarMonth=new Date(state.calendarMonth.getFullYear(),state.calendarMonth.getMonth()+(monthButton.dataset.month==='next'?1:-1),1); render(); return; }
  if (event.target.closest('#profile-options')) { $('#access-dialog').showModal(); return; }
  if (event.target.closest('#profile-options-top')) { $('#access-dialog').showModal(); return; }
  if (event.target.closest('[data-close-access]')) { $('#access-dialog').close(); return; }
  const roleOption = event.target.closest('[data-role]');
  if (roleOption) { state.role=roleOption.dataset.role; try { localStorage.setItem('kitline-demo-role',state.role); } catch {} $('#access-dialog').close(); render(); showToast(`Demo view switched to ${roleOption.textContent.trim()}.`); return; }
  const bookingDelete = event.target.closest('[data-booking-delete]');
  if (bookingDelete) {
    if (window.confirm('Permanently delete this sample calendar event from this browser? This cannot be undone.')) deleteRoomBooking(bookingDelete.dataset.bookingDelete);
    return;
  }
  const bookingAction = event.target.closest('[data-booking-action]');
  if (bookingAction) {
    const booking=state.localBookings.find(item=>item.id===bookingAction.dataset.id);
    if (booking && state.role==='coordinator') { booking.status=bookingAction.dataset.bookingAction==='approve'?'Approved (demo)':'Declined (demo)'; try { localStorage.setItem('kitline-demo-room-requests',JSON.stringify(state.localBookings)); } catch {} render(); showToast('Demo request updated in this browser.'); }
    return;
  }
  if (event.target.closest('[data-close]')) { dialog.close(); return; }
  if (event.target.closest('[data-close-resource]')) { resourceDialog.close(); return; }
  if (event.target.closest('[data-close-booking]')) { bookingDialog.close(); return; }
  if (event.target.closest('[data-open-sources]')) { sourcesDialog.showModal(); return; }
  if (event.target.closest('[data-close-sources]')) { sourcesDialog.close(); return; }
  if (event.target.closest('[data-open-policy]')) { policyDialog.showModal(); return; }
  if (event.target.closest('[data-close-policy]')) { policyDialog.close(); return; }
  const filter = event.target.closest('[data-filter]');
  if (filter) { state.requestFilter = filter.dataset.filter; render(); return; }
  const demoRequestAction = event.target.closest('[data-demo-request]');
  if (demoRequestAction) {
    if (state.role !== 'coordinator') return showToast('Switch to Staff coordinator to review sample requests.');
    const request = (state.data.requests || []).find(item => item.id === demoRequestAction.dataset.id);
    if (!request) return showToast('That sample request could not be found.');
    const actionName = demoRequestAction.dataset.demoRequest;
    let update = { status: actionName === 'approve' ? 'approved' : 'declined' };
    if (actionName === 'suggest') {
      const source = state.data.resources.find(item => item.id === request.resourceId);
      const alternatives = state.data.resources.map(item => ({...item, available: localAvailability(item)})).filter(item => item.id !== request.resourceId && item.available > 0);
      const alternative = alternatives.find(item => item.category === source?.category) || alternatives[0];
      if (!alternative) return showToast('No sample alternative is currently available.');
      update = { status: 'alternative_suggested', suggestion: alternative.name };
    }
    state.requestUpdates[request.id] = update;
    try { localStorage.setItem('kitline-demo-request-updates', JSON.stringify(state.requestUpdates)); }
    catch { delete state.requestUpdates[request.id]; return showToast('This browser could not save the sample decision.'); }
    render();
    showToast(actionName === 'approve' ? 'Sample request approved in this browser.' : actionName === 'deny' ? 'Sample request denied in this browser.' : `Suggested ${update.suggestion} in this browser.`);
    return;
  }
  const action = event.target.closest('[data-action]');
  if (action) {
    action.disabled = true;
    if (action.dataset.local === 'true') {
      const item=state.localRequests.find(request=>request.id===action.dataset.id);
      if (!item) { showToast('That sample request could not be found.'); return; }
      if (action.dataset.action==='approve') {
        const resource=state.data.resources.find(entry=>entry.id===item.resourceId);
        if (!resource || localAvailability(resource)<item.quantity) { showToast('Not enough sample units are available.'); action.disabled=false; return; }
      }
      item.status=({approve:'approved',decline:'declined',checkout:'checked_out',return:'returned'})[action.dataset.action]||item.status;
      try { localStorage.setItem('kitline-demo-resource-requests',JSON.stringify(state.localRequests)); }
      catch { showToast('This browser could not save the sample request.'); action.disabled=false; return; }
      render(); showToast(({approve:'Sample request approved.',decline:'Sample request declined.',checkout:'Sample checkout recorded.',return:'Sample return recorded.'})[action.dataset.action]||'Sample request updated.');
      return;
    }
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
  delete payload.demoConsent;
  try {
    if (state.data.readOnly) {
      const demoRequest={...payload,quantity:Number(payload.quantity),id:`local-request-${Date.now()}`,status:'pending',createdAt:new Date().toISOString()};
      state.localRequests.unshift(demoRequest);
      try { localStorage.setItem('kitline-demo-resource-requests',JSON.stringify(state.localRequests)); }
      catch { state.localRequests.shift(); throw new Error('This browser could not save the sample request.'); }
    } else {
      const result = await api('/api/requests', { method: 'POST', body: JSON.stringify(payload) });
      state.data = result.snapshot;
    }
    dialog.close();
    state.page = 'requests'; state.requestFilter = 'all'; render();
    showToast(state.data.readOnly?'Sample request saved in this browser.':'Request sent to the resource desk.');
  } catch (error) { showToast(error.message); }
  finally { submit.disabled = false; }
});
$('#resource-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('button[type="submit"]', event.currentTarget);
  submit.disabled = true;
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
  delete payload.demoConsent;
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
  delete form.demoConsent;
  if (new Date(`${form.date}T${form.start}:00`) <= new Date()) return showToast('Choose a future start time.');
  if (form.end <= form.start) return showToast('Choose an end time after the start time.');
  const overlaps = allBookings().some(item => item.roomId===form.roomId && item.date===form.date && form.start < item.end && form.end > item.start);
  if (overlaps) return showToast('That sample space already has a hold at that time.');
  const room = state.data.rooms.find(item=>item.id===form.roomId);
  const booking = { ...form, id: `local-${Date.now()}`, status: 'Pending review' };
  state.localBookings.unshift(booking);
  try { localStorage.setItem('kitline-demo-room-requests', JSON.stringify(state.localBookings)); } catch { showToast('This browser could not save the sample request.'); return; }
  bookingDialog.close(); render(); showToast(`Sample request saved for ${room?.name || 'the space'} on this device.`);
});
$('#request-dialog').addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
$('#resource-dialog').addEventListener('click', event => { if (event.target === resourceDialog) resourceDialog.close(); });
$('#booking-dialog').addEventListener('click', event => { if (event.target === bookingDialog) bookingDialog.close(); });
$('#sources-dialog').addEventListener('click', event => { if (event.target === sourcesDialog) sourcesDialog.close(); });
$('#policy-dialog').addEventListener('click', event => { if (event.target === policyDialog) policyDialog.close(); });
$('#access-dialog').addEventListener('click', event => { if (event.target === $('#access-dialog')) $('#access-dialog').close(); });
loadSnapshot();
