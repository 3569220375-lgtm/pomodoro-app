// Free nature/landscape images from Lorem Picsum (specific nature-oriented IDs)
export const sceneryImages = [
  'https://picsum.photos/seed/mountain/1080/1920',
  'https://picsum.photos/seed/lake/1080/1920',
  'https://picsum.photos/seed/forest/1080/1920',
  'https://picsum.photos/seed/ocean/1080/1920',
  'https://picsum.photos/seed/sunset/1080/1920',
  'https://picsum.photos/seed/stars/1080/1920',
  'https://picsum.photos/seed/field/1080/1920',
  'https://picsum.photos/seed/cherry/1080/1920',
  'https://picsum.photos/seed/aurora/1080/1920',
  'https://picsum.photos/seed/waves/1080/1920',
  'https://picsum.photos/seed/meadow/1080/1920',
  'https://picsum.photos/seed/clouds/1080/1920',
  'https://picsum.photos/seed/river/1080/1920',
  'https://picsum.photos/seed/autumn/1080/1920',
  'https://picsum.photos/seed/snow/1080/1920',
  'https://picsum.photos/seed/desert/1080/1920',
  'https://picsum.photos/seed/waterfall/1080/1920',
  'https://picsum.photos/seed/garden/1080/1920',
  'https://picsum.photos/seed/island/1080/1920',
  'https://picsum.photos/seed/moonlight/1080/1920',
];

export function getRandomScenery(exclude?: string): string {
  const pool = exclude ? sceneryImages.filter(s => s !== exclude) : sceneryImages;
  return pool[Math.floor(Math.random() * pool.length)];
}
