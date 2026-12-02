// Fixed lists the closet is organized by. Ids are stored with each item,
// labels are what the app shows, so labels can change without breaking saved data.

export const CATEGORIES = [
  { id: 'top', label: 'Top', plural: 'Tops' },
  { id: 'bottom', label: 'Bottom', plural: 'Bottoms' },
  { id: 'dress', label: 'Dress', plural: 'Dresses' },
  { id: 'outerwear', label: 'Outerwear', plural: 'Outerwear' },
  { id: 'shoes', label: 'Shoes', plural: 'Shoes' },
  { id: 'bag', label: 'Bag', plural: 'Bags' },
  { id: 'accessory', label: 'Accessory', plural: 'Accessories' },
];

export const COLORS = [
  { id: 'black', label: 'Black', hex: '#1c1c21' },
  { id: 'white', label: 'White', hex: '#ffffff' },
  { id: 'grey', label: 'Grey', hex: '#9aa0a8' },
  { id: 'beige', label: 'Beige', hex: '#dcc9a6' },
  { id: 'brown', label: 'Brown', hex: '#7a5236' },
  { id: 'red', label: 'Red', hex: '#c8312f' },
  { id: 'pink', label: 'Pink', hex: '#ee9cb8' },
  { id: 'orange', label: 'Orange', hex: '#ea7f2a' },
  { id: 'yellow', label: 'Yellow', hex: '#f2cb3c' },
  { id: 'green', label: 'Green', hex: '#3f8a4f' },
  { id: 'blue', label: 'Blue', hex: '#4b87d2' },
  { id: 'navy', label: 'Navy', hex: '#1f2f5c' },
  { id: 'purple', label: 'Purple', hex: '#7b4fa8' },
  { id: 'multi', label: 'Multicolor', hex: 'conic-gradient(#c8312f, #f2cb3c, #3f8a4f, #4b87d2, #7b4fa8, #c8312f)' },
];

export const SEASONS = [
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'fall', label: 'Fall' },
  { id: 'winter', label: 'Winter' },
];

export const OCCASIONS = [
  { id: 'work', label: 'Work' },
  { id: 'casual', label: 'Casual' },
  { id: 'evening', label: 'Evening' },
  { id: 'sport', label: 'Sport' },
];

export const STATUSES = [
  { id: 'closet', label: 'In closet' },
  { id: 'laundry', label: 'In laundry' },
  { id: 'lent', label: 'Lent out' },
  { id: 'donate', label: 'To donate' },
];

export const SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'most-worn', label: 'Most worn' },
  { id: 'least-worn', label: 'Least worn' },
  { id: 'name', label: 'Name A to Z' },
];

export function find(list, id) {
  return list.find((entry) => entry.id === id) || null;
}

export function labelOf(list, id) {
  const entry = find(list, id);
  return entry ? entry.label : '';
}
