'use strict';

const clients = [
  { id: 'c1', name: 'Teszt Ügyfél' },
  { id: 'c2', name: 'Teszt Ügyfél 2' },
];
const trainers = [
  { id: 't1', name: 'Teszt Edző', location: 'XI. kerület', goal: 'Kezdő', price: '8 000 Ft', photo: 'edzo-1.jpg', gender: 'Férfi' },
  { id: 't2', name: 'Teszt Edző 2', location: 'XIII. kerület', goal: 'Erőfejlesztés', price: '9 500 Ft', photo: 'edzo-2.jpg', gender: 'Nő' },
];
const labels = { pending: 'Függőben', proposed: 'Másik időpont szükséges', accepted: 'Elfogadva', completed: 'Teljesítve', declined: 'Elutasítva' };
const storageKey = 'lendul-iphone-demo-v1';
const initialData = () => ({ profile: 'c1', requests: [], alerts: [], messages: [], saved: {} });
let data = initialData();
try {
  data = JSON.parse(localStorage.getItem(storageKey)) ?? data;
} catch {}
let view = 'search';
let selected = '';
let focused = '';
let requestView = 'requests';
const filters = { location: '', mode: 'Személyes', gender: '' };
const main = document.querySelector('#screen');
const footer = document.querySelector('#footer');
const id = () => crypto.randomUUID();
const isTrainer = () => trainers.some((trainer) => trainer.id === data.profile);
const account = (key) => [...clients, ...trainers].find((item) => item.id === key);
const other = (request) => account(isTrainer() ? request.client : request.trainer);
const myRequests = () => data.requests.filter((request) => [request.client, request.trainer].includes(data.profile));
const sameConversation = (a, b) => a.client === b.client && a.trainer === b.trainer;
const conversation = (request) => myRequests().find((item) => sameConversation(item, request) && ['accepted', 'completed'].includes(item.status));
const html = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const button = (label, action, value, className = '') =>
  `<button type="button" class="${className}" data-action="${action}" data-id="${value}">${html(label)}</button>`;
const badge = (count) => count ? `<span class="badge">${count}</span>` : '';
const notice = (owner, title, request, chat = false) => data.alerts.unshift({ id: id(), owner, title, request: request.id, chat, read: false });
const unread = () => data.alerts.filter((item) => item.owner === data.profile && !item.read);
function chatKeys(alerts) {
  const requests = new Map(data.requests.map((request) => [request.id, request]));
  const partners = new Set();
  for (const alert of alerts) {
    const request = alert.chat && requests.get(alert.request);
    if (request) partners.add(other(request).id);
  }
  return partners;
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch {}
}
function show(next, nextId = '') {
  view = next;
  selected = nextId;
  render();
  main.scrollTop = 0;
}

function search() {
  const results = trainers.filter((trainer) => (filters.mode === 'Online' || !filters.location || filters.location === trainer.location)
    && (!filters.gender || filters.gender === trainer.gender));
  return `<section class="hero"><span class="eyebrow">SZEMÉLYI EDZÉS · BUDAPEST</span><h1>Hol az edzőm?</h1>
    <p>Próbáld ki az edzőkeresést és az időpontkérést. A profilok kitaláltak, a próbád ebben a böngészőben marad.</p></section>
    <section class="panel stack"><div><label for="location">Helyszín</label>
      <select id="location" data-filter="location" ${filters.mode === 'Online' ? 'disabled' : ''}>
        <option value="">Budapest – bárhol</option>
        ${trainers.map(({ location }) => `<option ${filters.location === location ? 'selected' : ''}>${location}</option>`).join('')}
      </select></div>
      <div><label>Edzés módja</label><div class="row">
        ${['Személyes', 'Online'].map((mode) => button(mode, 'mode', mode, mode === filters.mode ? 'primary' : '')).join('')}
      </div></div>
      <div><label for="gender">Edző neme</label><select id="gender" data-filter="gender"><option value="">Mindegy</option>
        ${['Nő', 'Férfi'].map((gender) => `<option ${filters.gender === gender ? 'selected' : ''}>${gender}</option>`).join('')}</select></div>
    </section><h2>Talált edzők · ${results.length}</h2>
    ${results.map(trainerCard).join('') || '<p>A kiválasztott szűrőkhöz nincs mintaedző.</p>'}`;
}

function trainerCard(trainer) {
  const saved = (data.saved[data.profile] ?? []).includes(trainer.id);
  return `<article class="card"><div class="row"><img class="portrait" src="./${trainer.photo}" alt="">
    <div><h2>${trainer.name}</h2><p class="muted">${trainer.location} · ${trainer.price} / alkalom</p>
    <p class="muted">${trainer.goal} · Személyes és online</p></div></div>
    <div class="row actions">${button('Profil megnyitása', 'trainer', trainer.id, 'primary')}
    ${!isTrainer() ? button(saved ? '♥ Mentve' : '♡ Mentés', 'save', trainer.id) : ''}</div></article>`;
}

function trainerProfile(trainer) {
  return `<section class="hero"><span class="eyebrow">SZEMÉLYI EDZŐ</span><h1>${trainer.name}</h1><p>${trainer.location} · ${trainer.goal}</p></section>
    ${trainerCard(trainer)}
    ${isTrainer() ? '<p>Időpontot a Profil fülön kiválasztott ügyfélfiókból kérhetsz.</p>' : `
      <form id="request-form" class="card stack" data-submit="new" data-id="${trainer.id}">
        <h2>Időpontkérés</h2>
        <div><label for="goal">Edzési cél</label><input id="goal" name="goal" maxlength="100" value="Erőfejlesztés" required></div>
        <div><label for="time">Javasolt időpont</label><input id="time" name="time" maxlength="160" placeholder="Pl. kedd 17:00" required></div>
        <button class="primary" type="submit">Kérés küldése</button>
      </form>`}`;
}

function requestCard(request, chats) {
  const trainer = isTrainer();
  const chat = chats.get(other(request).id);
  let actions = '';
  if (trainer && request.status === 'pending') {
    actions = button('Elfogadás', 'accepted', request.id, 'primary') +
      button('Másik időpont szükséges', 'proposed', request.id) + button('Elutasítás', 'declined', request.id);
  } else if (!trainer && request.status === 'proposed') {
    actions = button('Új időpont javaslata', 'reschedule', request.id, 'primary');
  } else if (!trainer && request.status === 'accepted') {
    actions = button('Edzés teljesítve', 'completed', request.id, 'primary');
  }
  if (chat) actions += button('Üzenet írása', 'chat', chat.id);
  return `<article class="card ${focused === request.id ? 'highlighted' : ''}">
    <div class="row between"><h2>${other(request).name}</h2><span class="pill ${request.status}">
      ${trainer && request.status === 'proposed' ? 'Új ügyfélidőpontra vár' : labels[request.status]}</span></div>
    <p>${html(request.goal)} · ${html(request.time)}</p><div class="row actions">${actions}</div></article>`;
}

function requests(unreadChats) {
  const items = myRequests();
  const partners = new Map();
  for (const item of items) {
    if (!['accepted', 'completed'].includes(item.status)) continue;
    const key = other(item).id;
    if (!partners.has(key)) partners.set(key, item);
  }
  const selector = `<div class="row">${button('Kérések', 'section', 'requests', requestView === 'requests' ? 'primary' : '')}
    <button type="button" data-action="section" data-id="chats" class="${requestView === 'chats' ? 'primary' : ''}">Beszélgetések${badge(unreadChats.size)}</button></div>`;
  if (requestView === 'chats') {
    return `<h1>Beszélgetések</h1>${selector}${[...partners.values()].map((item) =>
      `<article class="card"><h2>${other(item).name}${badge(Number(unreadChats.has(other(item).id)))}</h2>
      <div class="actions">${button('Beszélgetés megnyitása', 'chat', item.id, 'primary')}</div></article>`).join('') ||
      '<p>A beszélgetés akkor nyílik meg, amikor az edző elfogad egy kérést.</p>'}`;
  }
  const groups = new Map();
  for (const item of items.filter((item) => item.status === 'completed')) {
    const key = other(item).id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const ongoing = items.filter((item) => item.status !== 'completed').sort((a, b) => Number(b.id === focused) - Number(a.id === focused));
  return `<h1>${isTrainer() ? 'Beérkezett kérések' : 'Kéréseim'}</h1>${selector}
    ${ongoing.map((item) => requestCard(item, partners)).join('')}
    ${[...groups.values()].map((group) => `<details class="card" ${group.some((item) => item.id === focused) ? 'open' : ''}>
      <summary>${other(group[0]).name} · ${group.length} teljesített edzés</summary>${group.map((item) => requestCard(item, partners)).join('')}</details>`).join('')}
    ${!items.length ? '<p>Még nincs kérésed.</p>' : ''}`;
}

function formScreen(request, mode) {
  const chat = mode === 'chat';
  const title = chat ? other(request).name : 'Új időpont javaslata';
  const history = data.messages.filter((message) => sameConversation(request, message));
  return `<div class="row between"><h1>${title}</h1><button type="button" data-view="requests">Vissza</button></div>
    ${chat ? history.map((message) => `<p class="card message ${message.sender === data.profile ? 'own' : ''}">${html(message.body)}</p>`).join('')
      : `<p>Korábbi javaslat: ${html(request.time)}</p>`}
    <form id="entry-form" data-submit="${mode}" data-id="${request.id}">
      <label for="entry">${chat ? 'Üzenet' : 'Új javasolt időpont'}</label>
      <input id="entry" name="entry" maxlength="${chat ? 2000 : 160}" placeholder="${chat ? 'Írj üzenetet…' : 'Pl. csütörtök 18:00'}" required>
    </form>`;
}

function profile() {
  const completed = myRequests().filter((item) => item.status === 'completed').length;
  return `<section class="hero"><span class="eyebrow">${isTrainer() ? 'EDZŐI PROFIL' : 'ÜGYFÉLPROFIL'}</span><h1>${account(data.profile).name}</h1>
    <p>${completed} teljesített edzés${isTrainer() ? '' : ` · ${Math.floor(completed / 5) + 1}. szint`}</p></section>
    <section class="card stack"><h2>Tesztfiókok</h2><p>Válts ügyfél és edző között, hogy mindkét oldalt kipróbáld.</p>
    <div class="row">${[...clients, ...trainers].map(({ id, name }) => button(id === data.profile ? '✓ ' + name : name, 'profile', id, id === data.profile ? 'primary' : '')).join('')}</div>
    </section>`;
}

function alerts() {
  const items = data.alerts.filter((item) => item.owner === data.profile);
  return `<h1>Értesítések</h1>${items.map((item) => button(
    item.title + (item.read ? ' · Olvasott' : ' · Új'), 'alert', item.id, 'full')).join('') || '<p>Még nincs értesítésed.</p>'}`;
}

function render() {
  const pending = unread();
  const unreadChats = chatKeys(pending);
  const total = pending.filter((item) => !item.chat).length + unreadChats.size;
  document.querySelector('#alerts').innerHTML = 'Értesítések' + badge(total);
  for (const tab of document.querySelectorAll('#tabs button')) {
    const page = tab.dataset.view;
    tab.hidden = page === 'saved' && isTrainer();
    tab.setAttribute('aria-current', page === view ? 'page' : 'false');
    if (page === 'requests') tab.innerHTML = 'Kérések' + badge(total);
  }
  const request = data.requests.find((item) => item.id === selected);
  const usesFooter = request && ['chat', 'reschedule'].includes(view);
  footer.hidden = !usesFooter;
  footer.innerHTML = usesFooter ? `<button class="primary" type="submit" form="entry-form">${view === 'chat' ? 'Küldés' : 'Időpontjavaslat küldése'}</button>` : '';
  if (usesFooter) main.innerHTML = formScreen(request, view);
  else if (view === 'trainer') main.innerHTML = trainerProfile(account(selected));
  else if (view === 'requests') main.innerHTML = requests(unreadChats);
  else if (view === 'profile') main.innerHTML = profile();
  else if (view === 'alerts') main.innerHTML = alerts();
  else if (view === 'saved') main.innerHTML = '<h1>Mentett edzők</h1>' + (trainers.filter(
    (trainer) => (data.saved[data.profile] ?? []).includes(trainer.id)).map(trainerCard).join('') || '<p>Még nem mentettél edzőt.</p>');
  else main.innerHTML = search();
}

function openChat(request) {
  for (const item of unread()) {
    const about = data.requests.find((entry) => entry.id === item.request);
    if (item.chat && about && sameConversation(about, request)) item.read = true;
  }
  save();
  show('chat', request.id);
}

document.addEventListener('click', (event) => {
  const control = event.target.closest('button');
  if (!control) return;
  if (control.dataset.view) {
    focused = '';
    show(control.dataset.view);
    return;
  }
  const { action, id: value } = control.dataset;
  const request = myRequests().find((item) => item.id === value);
  if (action === 'profile') {
    data.profile = value;
    requestView = 'requests';
    save();
    show('profile');
  } else if (action === 'mode') {
    filters.mode = value;
    render();
  } else if (action === 'save') {
    const saved = data.saved[data.profile] ?? [];
    data.saved[data.profile] = saved.includes(value) ? saved.filter((key) => key !== value) : [...saved, value];
    save();
    render();
  } else if (action === 'trainer') show('trainer', value);
  else if (action === 'section') {
    requestView = value;
    render();
  } else if (action === 'chat' && request && conversation(request)) openChat(request);
  else if (action === 'reschedule' && request?.status === 'proposed') show('reschedule', value);
  else if (action === 'alert') {
    const item = unread().find((entry) => entry.id === value) ?? data.alerts.find((entry) => entry.id === value && entry.owner === data.profile);
    if (!item) return;
    item.read = true;
    save();
    const about = myRequests().find((entry) => entry.id === item.request);
    if (item.chat && about && conversation(about)) openChat(about);
    else {
      focused = item.request;
      requestView = 'requests';
      show('requests');
    }
  } else if (request && (
    (isTrainer() && request.status === 'pending' && ['accepted', 'proposed', 'declined'].includes(action)) ||
    (!isTrainer() && request.status === 'accepted' && action === 'completed')
  )) {
    request.status = action;
    if (isTrainer()) notice(request.client, labels[action], request);
    save();
    render();
  }
});

document.addEventListener('change', (event) => {
  const filter = event.target.dataset.filter;
  if (filter) {
    filters[filter] = event.target.value;
    render();
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form.dataset.submit) return;
  event.preventDefault();
  const values = new FormData(form);
  const entry = String(values.get('entry') ?? '').trim();
  const target = form.dataset.id;
  const request = myRequests().find((item) => item.id === target);
  if (form.dataset.submit === 'new' && !isTrainer()) {
    const time = String(values.get('time')).trim();
    const goal = String(values.get('goal')).trim();
    if (!time || !goal) return;
    const created = { id: id(), client: data.profile, trainer: target, goal, time, status: 'pending' };
    data.requests.unshift(created);
    notice(target, 'Új időpontkérés', created);
    focused = created.id;
    requestView = 'requests';
    save();
    show('requests');
  } else if (form.dataset.submit === 'reschedule' && !isTrainer() && request?.status === 'proposed' && entry && entry !== request.time) {
    request.time = entry;
    request.status = 'pending';
    notice(request.trainer, 'Új időpontjavaslat', request);
    focused = request.id;
    save();
    show('requests');
  } else if (form.dataset.submit === 'chat' && request && entry && conversation(request)) {
    data.messages.push({ client: request.client, trainer: request.trainer, sender: data.profile, body: entry });
    notice(other(request).id, 'Új üzenet', request, true);
    save();
    render();
    main.scrollTop = main.scrollHeight;
  }
});

function syncViewport() {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale !== 1) return;
  document.documentElement.style.setProperty('--visible-height', viewport.height + 'px');
  document.documentElement.style.setProperty('--visible-top', viewport.offsetTop + 'px');
  document.documentElement.toggleAttribute('data-keyboard', window.innerHeight - viewport.height > 120);
}
window.visualViewport?.addEventListener('resize', syncViewport);
window.visualViewport?.addEventListener('scroll', syncViewport);
syncViewport();
render();
