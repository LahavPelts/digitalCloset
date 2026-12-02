// Backup files: the whole closet, photos included, as one JSON file.

import { normalizeItem } from './item.js';

const FORMAT = 'digital-closet-backup';
const FORMAT_VERSION = 1;

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(value) {
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return null;
  const response = await fetch(value);
  return response.blob();
}

export async function createBackup(items) {
  const exported = [];
  for (const item of items) {
    exported.push({
      ...item,
      photo: item.photo ? await blobToDataUrl(item.photo) : null,
      thumb: item.thumb ? await blobToDataUrl(item.thumb) : null,
    });
  }
  const json = JSON.stringify({
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    items: exported,
  });
  return new Blob([json], { type: 'application/json' });
}

export function backupFileName(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return `closet-backup-${day}.json`;
}

/** Reads a backup file and returns the items in it, ready to save. */
export async function readBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('This file is not a closet backup. Choose a file named closet-backup-….json.');
  }
  if (!data || data.format !== FORMAT || !Array.isArray(data.items)) {
    throw new Error('This file is not a closet backup. Choose a file named closet-backup-….json.');
  }

  const items = [];
  for (const raw of data.items) {
    const photo = await dataUrlToBlob(raw.photo);
    if (!photo) continue; // an item without a photo can't be shown, so skip it
    const thumb = (await dataUrlToBlob(raw.thumb)) || photo;
    const item = normalizeItem({ ...raw, photo, thumb });
    if (item.category) items.push(item);
  }
  return items;
}
