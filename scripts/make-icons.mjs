import { readFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const source = await readFile('public/favicon.svg');
const outDir = 'public/icons';
await mkdir(outDir, { recursive: true });

const png = (size, name) => sharp(source, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(`${outDir}/${name}`);

await Promise.all([
  png(192, 'icon-192.png'),
  png(512, 'icon-512.png'),
  png(512, 'icon-maskable-512.png'),
  png(180, 'apple-touch-icon.png'),
]);
console.log('Icons written to public/icons');
