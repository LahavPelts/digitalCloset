// Shrinks photos before they are saved, so the closet stays fast and small.

export const PHOTO_SIZE = 1280;
export const THUMB_SIZE = 520;

async function drawScaled(blob, maxSize, quality) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; // transparent PNGs would turn black as JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('The photo could not be saved.'))),
        'image/jpeg',
        quality
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Returns a full-size photo and a small thumbnail for the closet grid. */
export async function preparePhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('That file is not a photo. Choose a JPG, PNG or HEIC image.');
  }
  try {
    const photo = await drawScaled(file, PHOTO_SIZE, 0.85);
    const thumb = await drawScaled(file, THUMB_SIZE, 0.8);
    return { photo, thumb };
  } catch {
    throw new Error('This photo could not be opened. Try taking it again or choose another one.');
  }
}
