// Filtering, searching and sorting the closet. Pure functions, no DOM.

import { CATEGORIES, COLORS, SEASONS, OCCASIONS, STATUSES, labelOf } from './constants.js';

export function emptyFilters() {
  return { category: '', query: '', colors: [], seasons: [], occasions: [], statuses: [] };
}

/** Number of filters set in the filter panel (category and search are shown elsewhere). */
export function panelFilterCount(filters) {
  return filters.colors.length + filters.seasons.length + filters.occasions.length + filters.statuses.length;
}

function normalize(value) {
  return String(value || '').toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

function searchText(item) {
  return normalize(
    [
      item.name,
      item.brand,
      item.size,
      item.notes,
      labelOf(CATEGORIES, item.category),
      labelOf(COLORS, item.color),
      labelOf(COLORS, item.color2),
      labelOf(STATUSES, item.status),
      ...(item.seasons || []).map((id) => labelOf(SEASONS, id)),
      ...(item.occasions || []).map((id) => labelOf(OCCASIONS, id)),
    ].join(' ')
  );
}

/**
 * Within one group (for example colors) any selected value matches.
 * Across groups every group must match. Every search word must appear somewhere.
 */
export function matchesFilters(item, filters) {
  if (filters.category && item.category !== filters.category) return false;
  if (filters.colors.length && !filters.colors.some((c) => item.color === c || item.color2 === c)) return false;
  if (filters.seasons.length && !filters.seasons.some((s) => (item.seasons || []).includes(s))) return false;
  if (filters.occasions.length && !filters.occasions.some((o) => (item.occasions || []).includes(o))) return false;
  if (filters.statuses.length && !filters.statuses.includes(item.status)) return false;

  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  if (words.length) {
    const haystack = searchText(item);
    if (!words.every((word) => haystack.includes(word))) return false;
  }
  return true;
}

const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

export function sortItems(items, sort) {
  const list = [...items];
  switch (sort) {
    case 'most-worn':
      return list.sort((a, b) => b.timesWorn - a.timesWorn || newestFirst(a, b));
    case 'least-worn':
      return list.sort((a, b) => a.timesWorn - b.timesWorn || newestFirst(a, b));
    case 'name':
      return list.sort((a, b) => {
        if (!a.name !== !b.name) return a.name ? -1 : 1; // unnamed items go last
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || newestFirst(a, b);
      });
    default:
      return list.sort(newestFirst);
  }
}

export function applyFilters(items, filters, sort) {
  return sortItems(items.filter((item) => matchesFilters(item, filters)), sort);
}

export function countByCategory(items) {
  const counts = {};
  for (const item of items) counts[item.category] = (counts[item.category] || 0) + 1;
  return counts;
}
