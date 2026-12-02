import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeItem, validateItem, displayName, costPerWear } from '../js/item.js';

const NOW = '2026-12-02T12:00:00.000Z';

test('fills in defaults for a new item', () => {
  const item = normalizeItem({ category: 'top' }, NOW);
  assert.ok(item.id);
  assert.equal(item.status, 'closet');
  assert.equal(item.timesWorn, 0);
  assert.equal(item.price, null);
  assert.deepEqual(item.seasons, []);
  assert.equal(item.createdAt, NOW);
});

test('keeps known values and drops unknown ones', () => {
  const item = normalizeItem(
    {
      id: 'a',
      category: 'jumpsuit',
      color: 'teal',
      seasons: ['summer', 'monsoon', 'summer'],
      occasions: ['work'],
      status: 'stolen',
      extra: 'ignored',
    },
    NOW
  );
  assert.equal(item.category, '');
  assert.equal(item.color, '');
  assert.deepEqual(item.seasons, ['summer']);
  assert.deepEqual(item.occasions, ['work']);
  assert.equal(item.status, 'closet');
  assert.equal('extra' in item, false);
});

test('reads form values: trims text, parses numbers', () => {
  const item = normalizeItem(
    { name: '  Black boots ', price: '249.90', timesWorn: '3', purchaseDate: '2026-03-14' },
    NOW
  );
  assert.equal(item.name, 'Black boots');
  assert.equal(item.price, 249.9);
  assert.equal(item.timesWorn, 3);
  assert.equal(item.purchaseDate, '2026-03-14');
});

test('rejects bad numbers and dates', () => {
  const item = normalizeItem({ price: '-5', timesWorn: 'lots', purchaseDate: 'March' }, NOW);
  assert.equal(item.price, null);
  assert.equal(item.timesWorn, 0);
  assert.equal(item.purchaseDate, '');
});

test('second color is cleared when it matches the main color', () => {
  assert.equal(normalizeItem({ color: 'blue', color2: 'blue' }, NOW).color2, '');
  assert.equal(normalizeItem({ color: 'blue', color2: 'white' }, NOW).color2, 'white');
});

test('photo and category are required', () => {
  assert.deepEqual(Object.keys(validateItem(normalizeItem({}, NOW))).sort(), ['category', 'photo']);
  assert.deepEqual(validateItem(normalizeItem({ photo: 'blob', category: 'bag' }, NOW)), {});
});

test('display name falls back to the category', () => {
  assert.equal(displayName(normalizeItem({ name: 'Red scarf', category: 'accessory' })), 'Red scarf');
  assert.equal(displayName(normalizeItem({ category: 'accessory' })), 'Accessory');
});

test('cost per wear', () => {
  assert.equal(costPerWear(normalizeItem({ price: 120, timesWorn: 14 })), 8.57);
  assert.equal(costPerWear(normalizeItem({ price: 120 })), null);
  assert.equal(costPerWear(normalizeItem({ timesWorn: 3 })), null);
});
