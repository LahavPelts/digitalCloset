import { CATEGORIES, COLORS, SEASONS, OCCASIONS, STATUSES, SORTS, find, labelOf } from './constants.js';
import { normalizeItem, validateItem, displayName, costPerWear } from './item.js';
import { emptyFilters, applyFilters, panelFilterCount, countByCategory } from './filters.js';
import { getAllItems, putItem, putItems, deleteItem, requestPersistentStorage } from './db.js';
import { preparePhoto } from './image.js';
import { createBackup, backupFileName, readBackup } from './backup.js';

const $ = (selector, root = document) => root.querySelector(selector);

const el = {
  shell: $('#app-shell'),
  count: $('#item-count'),
  search: $('#search'),
  filterBtn: $('#filter-btn'),
  filterBadge: $('#filter-badge'),
  categories: $('#categories'),
  grid: $('#grid'),
  empty: $('#empty'),
  addBtn: $('#add-btn'),
  backupBtn: $('#backup-btn'),
  sheet: $('#sheet'),
  filterDialog: $('#filter-dialog'),
  filterForm: $('#filter-form'),
  filterFields: $('#filter-fields'),
  clearFilters: $('#clear-filters'),
  showResults: $('#show-results'),
  backupDialog: $('#backup-dialog'),
  downloadBackup: $('#download-backup'),
  restoreBtn: $('#restore-btn'),
  restoreInput: $('#restore-input'),
  confirmDialog: $('#confirm-dialog'),
  toast: $('#toast'),
};

const SORT_KEY = 'closet-sort';

const state = {
  items: [],
  filters: emptyFilters(),
  sort: loadSort(),
  loaded: false,
  loadError: false,
  sheetItemId: null,
  lastTileId: null,
};

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  camera:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/></svg>',
  hanger:
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 14.5v-2.2c0-1 .6-1.6 1.5-2.1 1.3-.7 2.4-1.7 2.4-3.4a3.9 3.9 0 0 0-7.8 0"/><path d="M24 14.5 6.2 27.6a2.2 2.2 0 0 0 1.3 4h33a2.2 2.2 0 0 0 1.3-4z"/></svg>',
};

// ---------- small helpers

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

const money = new Intl.NumberFormat('en-IL', {
  style: 'currency',
  currency: 'ILS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatDay(isoDay) {
  const [year, month, day] = isoDay.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function lastWornText(iso) {
  if (!iso) return '';
  const then = new Date(iso);
  const today = new Date();
  const startOf = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(then)) / 86400000);
  if (days <= 0) return 'Last worn today';
  if (days === 1) return 'Last worn yesterday';
  if (days < 30) return `Last worn ${days} days ago`;
  return `Last worn ${then.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function loadSort() {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return find(SORTS, saved) ? saved : 'newest';
  } catch {
    return 'newest';
  }
}

function saveSort() {
  try {
    localStorage.setItem(SORT_KEY, state.sort);
  } catch {
    // Storage blocked; the sort just won't be remembered.
  }
}

function getItem(id) {
  return state.items.find((item) => item.id === id) || null;
}

// ---------- photo URLs

const thumbUrls = new Map(); // item id -> { blob, url }

function thumbUrl(item) {
  const blob = item.thumb || item.photo;
  const cached = thumbUrls.get(item.id);
  if (cached && cached.blob === blob) return cached.url;
  if (cached) URL.revokeObjectURL(cached.url);
  const url = URL.createObjectURL(blob);
  thumbUrls.set(item.id, { blob, url });
  return url;
}

function forgetThumb(id) {
  const cached = thumbUrls.get(id);
  if (cached) URL.revokeObjectURL(cached.url);
  thumbUrls.delete(id);
}

let sheetUrls = [];

function sheetUrl(blob) {
  const url = URL.createObjectURL(blob);
  sheetUrls.push(url);
  return url;
}

function releaseSheetUrls() {
  sheetUrls.forEach((url) => URL.revokeObjectURL(url));
  sheetUrls = [];
}

// ---------- toast

let toastTimer = null;

function hideToast() {
  clearTimeout(toastTimer);
  el.toast.hidden = true;
  el.toast.innerHTML = '';
}

function toast(message, action) {
  clearTimeout(toastTimer);
  el.toast.innerHTML = `<span>${esc(message)}</span>${
    action ? `<button type="button" class="toast-action">${esc(action.label)}</button>` : ''
  }`;
  el.toast.hidden = false;
  if (action) {
    $('.toast-action', el.toast).addEventListener('click', () => {
      hideToast();
      action.run();
    });
  }
  toastTimer = setTimeout(hideToast, action ? 6000 : 3500);
}

// ---------- saving

async function saveItem(item) {
  await putItem(item);
  const index = state.items.findIndex((existing) => existing.id === item.id);
  if (index >= 0) state.items[index] = item;
  else state.items.push(item);
  renderCloset();
}

async function removeItem(item) {
  await deleteItem(item.id);
  state.items = state.items.filter((existing) => existing.id !== item.id);
  forgetThumb(item.id);
  renderCloset();
}

// ---------- closet

function chipInputs({ type, name, list, selected }) {
  return list
    .map(
      (entry) => `<label class="chip">
        <input type="${type}" name="${name}" value="${entry.id}"${selected.includes(entry.id) ? ' checked' : ''}>
        <span>${esc(entry.label)}</span>
      </label>`
    )
    .join('');
}

function swatchInputs({ type, name, selected }) {
  return COLORS.map(
    (color) => `<label class="swatch" title="${esc(color.label)}">
      <input type="${type}" name="${name}" value="${color.id}"${selected.includes(color.id) ? ' checked' : ''}>
      <span class="swatch-dot" style="--c: ${color.hex}"></span>
      <span class="swatch-label">${esc(color.label)}</span>
    </label>`
  ).join('');
}

function statusTag(status, extraClass = '') {
  return `<span class="hang-tag ${extraClass}">${esc(labelOf(STATUSES, status))}</span>`;
}

function tileHtml(item) {
  const meta = item.brand || labelOf(COLORS, item.color);
  return `<li>
    <a class="tile" href="#/item/${encodeURIComponent(item.id)}" data-id="${esc(item.id)}">
      <span class="tile-photo">
        <img src="${thumbUrl(item)}" alt="" loading="lazy" decoding="async">
        ${item.status !== 'closet' ? statusTag(item.status, 'on-photo') : ''}
      </span>
      <span class="tile-name">${esc(displayName(item))}</span>
      ${meta ? `<span class="tile-meta">${esc(meta)}</span>` : ''}
    </a>
  </li>`;
}

function renderCategories() {
  const counts = countByCategory(state.items);
  const chips = [
    { id: '', label: 'All', n: state.items.length },
    ...CATEGORIES.map((category) => ({ id: category.id, label: category.plural, n: counts[category.id] || 0 })),
  ];
  el.categories.innerHTML = chips
    .map(
      (chip) => `<button type="button" class="cat" data-category="${chip.id}" aria-pressed="${
        state.filters.category === chip.id
      }">${esc(chip.label)}<span class="cat-n">${chip.n}</span></button>`
    )
    .join('');
}

function renderEmpty(visibleCount) {
  if (state.loadError) {
    el.empty.hidden = false;
    el.empty.innerHTML = `<div class="empty-inner">
      ${ICON.hanger}
      <h2>Your closet can't be opened in this browser</h2>
      <p>This browser is blocking storage, which happens in private windows. Open the app in a normal window to see and save your items.</p>
    </div>`;
    return;
  }
  if (!state.loaded || visibleCount > 0) {
    el.empty.hidden = true;
    el.empty.innerHTML = '';
    return;
  }
  el.empty.hidden = false;
  if (state.items.length === 0) {
    el.empty.innerHTML = `<div class="empty-inner">
      ${ICON.hanger}
      <h2>Your closet is empty</h2>
      <p>Add your first item: take a photo and pick a category. Everything else is optional.</p>
      <button class="btn primary" type="button" data-action="add">Add item</button>
    </div>`;
  } else {
    el.empty.innerHTML = `<div class="empty-inner">
      ${ICON.hanger}
      <h2>Nothing matches</h2>
      <p>None of your ${plural(state.items.length, 'item', 'items')} fit this search and these filters.</p>
      <button class="btn ghost" type="button" data-action="clear-all">Clear search and filters</button>
    </div>`;
  }
}

function renderCloset() {
  const total = state.items.length;
  if (state.loadError) el.count.textContent = 'Storage blocked';
  else if (!state.loaded) el.count.textContent = 'Loading your closet…';
  else el.count.textContent = total ? plural(total, 'item', 'items') : 'No items yet';

  renderCategories();

  const panelCount = panelFilterCount(state.filters);
  el.filterBadge.hidden = panelCount === 0;
  el.filterBadge.textContent = String(panelCount);
  el.filterBtn.setAttribute('aria-label', panelCount ? `Filters, ${panelCount} on` : 'Filters');

  const visible = applyFilters(state.items, state.filters, state.sort);
  el.grid.innerHTML = visible.map(tileHtml).join('');
  el.showResults.textContent = visible.length ? `Show ${plural(visible.length, 'item', 'items')}` : 'No items match';
  renderEmpty(visible.length);
}

function clearAllFilters() {
  state.filters = emptyFilters();
  el.search.value = '';
  renderCloset();
}

// ---------- filter panel

function renderFilterFields() {
  const f = state.filters;
  el.filterFields.innerHTML = `
    <fieldset class="field">
      <legend>Color</legend>
      <div class="swatches">${swatchInputs({ type: 'checkbox', name: 'colors', selected: f.colors })}</div>
    </fieldset>
    <fieldset class="field">
      <legend>Season</legend>
      <div class="chips">${chipInputs({ type: 'checkbox', name: 'seasons', list: SEASONS, selected: f.seasons })}</div>
    </fieldset>
    <fieldset class="field">
      <legend>Occasion</legend>
      <div class="chips">${chipInputs({ type: 'checkbox', name: 'occasions', list: OCCASIONS, selected: f.occasions })}</div>
    </fieldset>
    <fieldset class="field">
      <legend>Status</legend>
      <div class="chips">${chipInputs({ type: 'checkbox', name: 'statuses', list: STATUSES, selected: f.statuses })}</div>
    </fieldset>
    <fieldset class="field">
      <legend>Sort by</legend>
      <div class="chips">${chipInputs({ type: 'radio', name: 'sort', list: SORTS, selected: [state.sort] })}</div>
    </fieldset>`;
}

function readFilterForm() {
  const data = new FormData(el.filterForm);
  state.filters = {
    ...state.filters,
    colors: data.getAll('colors'),
    seasons: data.getAll('seasons'),
    occasions: data.getAll('occasions'),
    statuses: data.getAll('statuses'),
  };
  state.sort = data.get('sort') || 'newest';
  saveSort();
  renderCloset();
}

// ---------- routing (hash based, so the phone's back button works)

function currentRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'add') return { view: 'add' };
  if (parts[0] === 'item' && parts[1]) {
    return { view: parts[2] === 'edit' ? 'edit' : 'item', id: decodeURIComponent(parts[1]) };
  }
  return { view: 'closet' };
}

function navigate(hash) {
  history.pushState({ inApp: true }, '', hash);
  route();
}

function goBack() {
  if (history.state && history.state.inApp) {
    history.back();
  } else {
    history.replaceState(null, '', location.pathname + location.search);
    route();
  }
}

function openSheet(html) {
  el.sheet.innerHTML = html;
  el.sheet.hidden = false;
  el.sheet.scrollTop = 0;
  el.shell.inert = true;
  document.body.classList.add('sheet-open');
  const heading = $('[data-autofocus]', el.sheet);
  if (heading) heading.focus({ preventScroll: true });
}

function closeSheet() {
  if (el.sheet.hidden) return;
  el.sheet.hidden = true;
  el.sheet.innerHTML = '';
  el.shell.inert = false;
  document.body.classList.remove('sheet-open');
  state.sheetItemId = null;
  const tile = state.lastTileId && el.grid.querySelector(`[data-id="${CSS.escape(state.lastTileId)}"]`);
  if (tile) tile.focus({ preventScroll: true });
}

function route() {
  if (!state.loaded) return;
  releaseSheetUrls();
  const current = currentRoute();

  if (current.view === 'closet') {
    closeSheet();
    return;
  }
  if (current.view === 'add') {
    state.sheetItemId = null;
    openSheet(formHtml(null));
    bindForm(null);
    return;
  }

  const item = getItem(current.id);
  if (!item) {
    history.replaceState(null, '', location.pathname + location.search);
    closeSheet();
    return;
  }
  state.sheetItemId = item.id;
  if (current.view === 'edit') {
    openSheet(formHtml(item));
    bindForm(item);
  } else {
    openSheet(itemHtml(item));
  }
}

// ---------- item page

function itemHtml(item) {
  const rows = [];
  const colors = [item.color, item.color2].filter(Boolean).map((id) => find(COLORS, id));
  if (colors.length) {
    rows.push([
      'Color',
      colors
        .map((c) => `<span class="color-chip"><span class="swatch-dot small" style="--c: ${c.hex}"></span>${esc(c.label)}</span>`)
        .join(''),
    ]);
  }
  if (item.seasons.length) rows.push(['Season', esc(item.seasons.map((id) => labelOf(SEASONS, id)).join(', '))]);
  if (item.occasions.length) rows.push(['Occasion', esc(item.occasions.map((id) => labelOf(OCCASIONS, id)).join(', '))]);
  if (item.brand) rows.push(['Brand', esc(item.brand)]);
  if (item.size) rows.push(['Size', esc(item.size)]);
  if (item.price !== null) rows.push(['Price', esc(money.format(item.price))]);
  if (item.purchaseDate) rows.push(['Bought', esc(formatDay(item.purchaseDate))]);
  const perWear = costPerWear(item);
  if (perWear !== null) rows.push(['Cost per wear', esc(money.format(perWear))]);

  const worn = item.timesWorn ? `Worn ${plural(item.timesWorn, 'time', 'times')}` : 'Not worn yet';
  const lastWorn = lastWornText(item.lastWornAt);

  return `
    <div class="sheet-bar">
      <button class="icon-btn" type="button" data-action="back" aria-label="Back to closet">${ICON.back}</button>
      <span class="sheet-bar-title">${esc(labelOf(CATEGORIES, item.category))}</span>
      <button class="text-btn" type="button" data-action="edit">Edit</button>
    </div>
    <article class="item-view">
      <figure class="item-photo"><img src="${sheetUrl(item.photo)}" alt="Photo of ${esc(displayName(item))}"></figure>
      <div class="item-info">
        <h2 class="item-name" tabindex="-1" data-autofocus>${esc(displayName(item))}</h2>
        ${statusTag(item.status)}
        <div class="wear">
          <p><span class="wear-count">${worn}</span>${lastWorn ? `<span class="wear-last">${esc(lastWorn)}</span>` : ''}</p>
          <button class="btn primary" type="button" data-action="wear">Wore it today</button>
        </div>
        ${rows.length ? `<dl class="details">${rows.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>` : ''}
        ${item.notes ? `<div class="notes"><h3>Notes</h3><p>${esc(item.notes)}</p></div>` : ''}
        <button class="btn danger-ghost" type="button" data-action="delete">Delete item</button>
      </div>
    </article>`;
}

async function logWear(item) {
  const before = { timesWorn: item.timesWorn, lastWornAt: item.lastWornAt };
  const now = new Date().toISOString();
  const updated = { ...item, timesWorn: item.timesWorn + 1, lastWornAt: now, updatedAt: now };
  try {
    await saveItem(updated);
  } catch {
    toast("The wear couldn't be saved. Try again.");
    return;
  }
  route();
  $('[data-action="wear"]', el.sheet)?.focus({ preventScroll: true });
  toast(`Logged. Worn ${plural(updated.timesWorn, 'time', 'times')}.`, {
    label: 'Undo',
    run: async () => {
      const current = getItem(item.id);
      if (!current) return;
      await saveItem({ ...current, ...before, updatedAt: new Date().toISOString() });
      if (state.sheetItemId === item.id) route();
    },
  });
}

function confirmDelete() {
  return new Promise((resolve) => {
    const dialog = el.confirmDialog;
    dialog.returnValue = '';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.showModal();
  });
}

async function deleteFlow(item) {
  if (!(await confirmDelete())) return;
  try {
    await removeItem(item);
  } catch {
    toast("The item couldn't be deleted. Try again.");
    return;
  }
  goBack();
  toast('Item deleted.');
}

// ---------- add / edit form

function formHtml(item) {
  const editing = Boolean(item);
  const v = item || normalizeItem({ category: state.filters.category });
  const options = (list, selected, blankLabel) =>
    (blankLabel !== undefined ? `<option value="">${esc(blankLabel)}</option>` : '') +
    list
      .map((entry) => `<option value="${entry.id}"${entry.id === selected ? ' selected' : ''}>${esc(entry.label)}</option>`)
      .join('');

  return `
  <form class="item-form" id="item-form" novalidate>
    <div class="sheet-bar">
      <button class="text-btn" type="button" data-action="back">Cancel</button>
      <h2 class="sheet-bar-title" tabindex="-1" data-autofocus>${editing ? 'Edit item' : 'Add item'}</h2>
      <span class="sheet-bar-spacer" aria-hidden="true"></span>
    </div>

    <div class="form-body">
      <div class="field">
        <label class="photo-picker${v.photo ? ' has-photo' : ''}" id="photo-picker">
          <input type="file" accept="image/*" id="f-photo" class="visually-hidden" aria-describedby="photo-error">
          <img id="photo-preview" alt=""${v.photo ? ` src="${sheetUrl(v.photo)}"` : ''}>
          <span class="photo-prompt">${ICON.camera}<span>Take or choose a photo</span></span>
          <span class="photo-busy">Preparing photo…</span>
          <span class="photo-change">Change photo</span>
        </label>
        <p class="field-error" id="photo-error" hidden></p>
      </div>

      <fieldset class="field" aria-describedby="category-error">
        <legend>Category</legend>
        <div class="chips">${chipInputs({ type: 'radio', name: 'category', list: CATEGORIES, selected: [v.category] })}</div>
        <p class="field-error" id="category-error" hidden></p>
      </fieldset>

      <p class="form-note">The photo and category are all you need. Everything below is optional.</p>

      <div class="field">
        <label for="f-name">Name</label>
        <input id="f-name" name="name" type="text" maxlength="120" placeholder="White linen shirt" value="${esc(v.name)}" autocomplete="off">
      </div>

      <fieldset class="field">
        <legend>Main color</legend>
        <div class="swatches">${swatchInputs({ type: 'radio', name: 'color', selected: [v.color] })}</div>
      </fieldset>

      <div class="field">
        <label for="f-color2">Second color</label>
        <select id="f-color2" name="color2">${options(COLORS, v.color2, 'None')}</select>
      </div>

      <fieldset class="field">
        <legend>Season</legend>
        <div class="chips">${chipInputs({ type: 'checkbox', name: 'seasons', list: SEASONS, selected: v.seasons })}</div>
      </fieldset>

      <fieldset class="field">
        <legend>Occasion</legend>
        <div class="chips">${chipInputs({ type: 'checkbox', name: 'occasions', list: OCCASIONS, selected: v.occasions })}</div>
      </fieldset>

      <div class="field-row">
        <div class="field">
          <label for="f-brand">Brand</label>
          <input id="f-brand" name="brand" type="text" maxlength="80" placeholder="Zara" value="${esc(v.brand)}" autocomplete="off">
        </div>
        <div class="field">
          <label for="f-size">Size</label>
          <input id="f-size" name="size" type="text" maxlength="30" placeholder="M" value="${esc(v.size)}" autocomplete="off">
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="f-price">Price (₪)</label>
          <input id="f-price" name="price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="120" value="${v.price ?? ''}">
        </div>
        <div class="field">
          <label for="f-date">Bought on</label>
          <input id="f-date" name="purchaseDate" type="date" value="${esc(v.purchaseDate)}">
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="f-status">Status</label>
          <select id="f-status" name="status">${options(STATUSES, v.status)}</select>
        </div>
        <div class="field">
          <label for="f-worn">Times worn</label>
          <input id="f-worn" name="timesWorn" type="number" inputmode="numeric" min="0" step="1" value="${v.timesWorn}">
        </div>
      </div>

      <div class="field">
        <label for="f-notes">Notes</label>
        <textarea id="f-notes" name="notes" rows="3" maxlength="2000" placeholder="Dry clean only">${esc(v.notes)}</textarea>
      </div>
    </div>

    <div class="form-foot">
      <button class="btn primary wide" type="submit">${editing ? 'Save changes' : 'Add to closet'}</button>
    </div>
  </form>`;
}

function setError(form, field, message) {
  const node = $(`#${field}-error`, form);
  node.textContent = message;
  node.hidden = !message;
}

function bindForm(existing) {
  const form = $('#item-form', el.sheet);
  const input = $('#f-photo', form);
  const preview = $('#photo-preview', form);
  const picker = $('#photo-picker', form);
  const submit = $('button[type="submit"]', form);
  let photo = existing ? existing.photo : null;
  let thumb = existing ? existing.thumb : null;
  let saving = false;

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    picker.classList.add('busy');
    submit.disabled = true;
    setError(form, 'photo', '');
    try {
      const prepared = await preparePhoto(file);
      photo = prepared.photo;
      thumb = prepared.thumb;
      preview.src = sheetUrl(photo);
      picker.classList.add('has-photo');
    } catch (error) {
      setError(form, 'photo', error.message);
    } finally {
      picker.classList.remove('busy');
      submit.disabled = false;
      input.value = '';
    }
  });

  form.addEventListener('change', (event) => {
    if (event.target.name === 'category') setError(form, 'category', '');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(form);
    const now = new Date().toISOString();
    const item = normalizeItem(
      {
        ...(existing || {}),
        name: data.get('name'),
        category: data.get('category') || '',
        color: data.get('color') || '',
        color2: data.get('color2') || '',
        seasons: data.getAll('seasons'),
        occasions: data.getAll('occasions'),
        brand: data.get('brand'),
        size: data.get('size'),
        price: data.get('price'),
        purchaseDate: data.get('purchaseDate'),
        status: data.get('status'),
        timesWorn: data.get('timesWorn'),
        notes: data.get('notes'),
        photo,
        thumb,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      },
      now
    );

    const errors = validateItem(item);
    setError(form, 'photo', errors.photo || '');
    setError(form, 'category', errors.category || '');
    if (errors.photo) {
      picker.scrollIntoView({ block: 'center' });
      input.focus({ preventScroll: true });
      return;
    }
    if (errors.category) {
      const first = $('input[name="category"]', form);
      first.scrollIntoView({ block: 'center' });
      first.focus({ preventScroll: true });
      return;
    }

    saving = true;
    submit.disabled = true;
    try {
      await saveItem(item);
    } catch {
      saving = false;
      submit.disabled = false;
      toast("The item couldn't be saved. Your device may be out of storage space.");
      return;
    }
    requestPersistentStorage();
    goBack();
    toast(existing ? 'Changes saved.' : 'Added to your closet.');
  });
}

// ---------- backup

async function downloadBackup() {
  if (!state.items.length) {
    toast('Your closet is empty, so there is nothing to back up yet.');
    return;
  }
  el.downloadBackup.disabled = true;
  try {
    const blob = await createBackup(state.items);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName();
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    el.backupDialog.close();
    toast(`Backup downloaded with ${plural(state.items.length, 'item', 'items')}.`);
  } catch {
    toast("The backup couldn't be created. Try again.");
  } finally {
    el.downloadBackup.disabled = false;
  }
}

async function restoreBackup(file) {
  try {
    const items = await readBackup(file);
    if (!items.length) {
      toast('This backup has no items in it.');
      return;
    }
    await putItems(items);
    for (const item of items) {
      const index = state.items.findIndex((existing) => existing.id === item.id);
      if (index >= 0) state.items[index] = item;
      else state.items.push(item);
    }
    renderCloset();
    el.backupDialog.close();
    requestPersistentStorage();
    toast(`Restored ${plural(items.length, 'item', 'items')} from the backup.`);
  } catch (error) {
    toast(error.message || "The backup couldn't be restored.");
  }
}

// ---------- events

function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function bindEvents() {
  el.search.addEventListener('input', () => {
    state.filters = { ...state.filters, query: el.search.value };
    renderCloset();
  });

  el.categories.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    state.filters = { ...state.filters, category: button.dataset.category };
    renderCloset();
  });

  el.grid.addEventListener('click', (event) => {
    const tile = event.target.closest('a.tile');
    if (!tile) return;
    event.preventDefault();
    state.lastTileId = tile.dataset.id;
    navigate(`#/item/${encodeURIComponent(tile.dataset.id)}`);
  });

  el.empty.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'add') navigate('#/add');
    if (action === 'clear-all') clearAllFilters();
  });

  el.addBtn.addEventListener('click', () => navigate('#/add'));

  el.filterBtn.addEventListener('click', () => {
    renderFilterFields();
    renderCloset();
    el.filterDialog.showModal();
  });
  el.filterFields.addEventListener('change', readFilterForm);
  el.clearFilters.addEventListener('click', () => {
    state.filters = { ...emptyFilters(), category: state.filters.category, query: state.filters.query };
    renderFilterFields();
    renderCloset();
  });

  el.backupBtn.addEventListener('click', () => el.backupDialog.showModal());
  el.downloadBackup.addEventListener('click', downloadBackup);
  el.restoreBtn.addEventListener('click', () => el.restoreInput.click());
  el.restoreInput.addEventListener('change', () => {
    const file = el.restoreInput.files && el.restoreInput.files[0];
    el.restoreInput.value = '';
    if (file) restoreBackup(file);
  });

  [el.filterDialog, el.backupDialog, el.confirmDialog].forEach(closeOnBackdrop);

  el.sheet.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'back') {
      goBack();
      return;
    }
    const item = getItem(state.sheetItemId);
    if (!item) return;
    if (action === 'edit') navigate(`#/item/${encodeURIComponent(item.id)}/edit`);
    if (action === 'wear') logWear(item);
    if (action === 'delete') deleteFlow(item);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !el.sheet.hidden && !document.querySelector('dialog[open]')) {
      goBack();
    }
  });

  window.addEventListener('popstate', route);
}

async function init() {
  bindEvents();
  renderCloset();
  try {
    const stored = await getAllItems();
    state.items = stored.map((raw) => normalizeItem(raw)).filter((item) => item.photo && item.category);
  } catch {
    state.loadError = true;
  }
  state.loaded = true;
  renderCloset();
  route();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline support is a bonus; the app works without it.
    });
  }
}

init();
