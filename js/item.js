// The shape of one closet item, and the rules for cleaning up data that comes
// from the form or from a backup file.

import { CATEGORIES, COLORS, SEASONS, OCCASIONS, STATUSES, find } from './constants.js';

function newId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function text(value, maxLength = 200) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function oneOf(list, value, fallback = '') {
  return find(list, value) ? value : fallback;
}

function someOf(list, values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((value) => find(list, value)))];
}

function count(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

function money(value) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) / 100 : null;
}

function isoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
}

function timestamp(value, fallback) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

/**
 * Returns a complete, valid item. Unknown fields are dropped and every known
 * field is coerced to its expected type, so the rest of the app can trust it.
 * Photo blobs are passed through as they are.
 */
export function normalizeItem(raw = {}, now = new Date().toISOString()) {
  const color = oneOf(COLORS, raw.color);
  const color2 = oneOf(COLORS, raw.color2);
  return {
    id: text(raw.id, 100) || newId(),
    photo: raw.photo ?? null,
    thumb: raw.thumb ?? null,
    name: text(raw.name, 120),
    category: oneOf(CATEGORIES, raw.category),
    color,
    color2: color2 === color ? '' : color2,
    seasons: someOf(SEASONS, raw.seasons),
    occasions: someOf(OCCASIONS, raw.occasions),
    brand: text(raw.brand, 80),
    size: text(raw.size, 30),
    price: money(raw.price),
    purchaseDate: isoDate(raw.purchaseDate),
    status: oneOf(STATUSES, raw.status, 'closet'),
    timesWorn: count(raw.timesWorn),
    lastWornAt: timestamp(raw.lastWornAt, ''),
    notes: text(raw.notes, 2000),
    createdAt: timestamp(raw.createdAt, now),
    updatedAt: timestamp(raw.updatedAt, now),
  };
}

/** Problems that stop an item from being saved, keyed by field. */
export function validateItem(item) {
  const errors = {};
  if (!item.photo) errors.photo = 'Add a photo of the item.';
  if (!item.category) errors.category = 'Pick a category.';
  return errors;
}

/** The name to show for an item, falling back to its category. */
export function displayName(item) {
  if (item.name) return item.name;
  const category = find(CATEGORIES, item.category);
  return category ? category.label : 'Item';
}

/** Price divided by times worn, or null when either is missing. */
export function costPerWear(item) {
  if (!item.price || !item.timesWorn) return null;
  return Math.round((item.price / item.timesWorn) * 100) / 100;
}
