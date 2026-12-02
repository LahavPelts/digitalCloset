import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyFilters, matchesFilters, sortItems, applyFilters, panelFilterCount, countByCategory } from '../js/filters.js';
import { normalizeItem } from '../js/item.js';

const make = (fields) => normalizeItem({ photo: 'blob', ...fields });

const shirt = make({
  id: 'shirt',
  name: 'White linen shirt',
  category: 'top',
  color: 'white',
  seasons: ['summer', 'spring'],
  occasions: ['work', 'casual'],
  brand: 'Zara',
  timesWorn: 14,
  createdAt: '2026-03-01T10:00:00.000Z',
});
const jeans = make({
  id: 'jeans',
  name: 'Straight jeans',
  category: 'bottom',
  color: 'blue',
  color2: 'navy',
  seasons: ['fall', 'winter', 'spring'],
  occasions: ['casual'],
  status: 'laundry',
  timesWorn: 30,
  createdAt: '2026-01-15T10:00:00.000Z',
});
const boots = make({
  id: 'boots',
  category: 'shoes',
  color: 'black',
  seasons: ['winter'],
  occasions: ['evening'],
  notes: 'Need new heels',
  createdAt: '2026-06-20T10:00:00.000Z',
});
const all = [shirt, jeans, boots];

const filters = (overrides) => ({ ...emptyFilters(), ...overrides });
const ids = (items) => items.map((item) => item.id);

test('no filters keeps everything', () => {
  assert.deepEqual(ids(all.filter((item) => matchesFilters(item, emptyFilters()))), ['shirt', 'jeans', 'boots']);
});

test('category filter', () => {
  assert.deepEqual(ids(applyFilters(all, filters({ category: 'bottom' }), 'newest')), ['jeans']);
});

test('colors match the main or second color, any of the selected', () => {
  assert.deepEqual(ids(applyFilters(all, filters({ colors: ['navy'] }), 'newest')), ['jeans']);
  assert.deepEqual(ids(applyFilters(all, filters({ colors: ['white', 'black'] }), 'newest')), ['boots', 'shirt']);
});

test('different filter groups must all match', () => {
  assert.deepEqual(ids(applyFilters(all, filters({ seasons: ['spring'], occasions: ['work'] }), 'newest')), ['shirt']);
  assert.deepEqual(ids(applyFilters(all, filters({ seasons: ['winter'], statuses: ['closet'] }), 'newest')), ['boots']);
});

test('search looks at name, brand, notes and labels, ignoring case', () => {
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'zara' }), 'newest')), ['shirt']);
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'HEELS' }), 'newest')), ['boots']);
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'white shirt' }), 'newest')), ['shirt']);
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'laundry' }), 'newest')), ['jeans']);
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'shoes' }), 'newest')), ['boots']);
  assert.deepEqual(ids(applyFilters(all, filters({ query: 'white jeans' }), 'newest')), []);
});

test('sorting', () => {
  assert.deepEqual(ids(sortItems(all, 'newest')), ['boots', 'shirt', 'jeans']);
  assert.deepEqual(ids(sortItems(all, 'most-worn')), ['jeans', 'shirt', 'boots']);
  assert.deepEqual(ids(sortItems(all, 'least-worn')), ['boots', 'shirt', 'jeans']);
  assert.deepEqual(ids(sortItems(all, 'name')), ['jeans', 'shirt', 'boots']); // unnamed last
});

test('sorting does not change the original list', () => {
  const copy = [...all];
  sortItems(all, 'most-worn');
  assert.deepEqual(all, copy);
});

test('panel filter count ignores category and search', () => {
  assert.equal(panelFilterCount(filters({ category: 'top', query: 'x', colors: ['red', 'blue'], seasons: ['fall'] })), 3);
});

test('count by category', () => {
  assert.deepEqual(countByCategory(all), { top: 1, bottom: 1, shoes: 1 });
});
