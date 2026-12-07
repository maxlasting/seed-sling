import meadow from './assets/meadow.webp';
import coast from './assets/coast.webp';
import canyon from './assets/canyon.webp';
import pines from './assets/pines.webp';
import frost from './assets/frost.webp';
import aurora from './assets/aurora.webp';

export const landscapes = [meadow, coast, canyon, pines, frost, aurora]
  .map(asset => typeof asset === 'string' ? asset : asset.src);

const images = new Map<number, HTMLImageElement>();

export function chapterLandscape(chapter: number) {
  let image = images.get(chapter);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = landscapes[chapter];
    images.set(chapter, image);
  }
  return image;
}
