import sharp from 'sharp';
import { randomBytes } from 'node:crypto';

for (const [name, size, safe] of [
  ['icon-192', 192, false], ['icon-512', 512, false],
  ['icon-maskable', 512, true], ['apple-touch-icon', 180, false],
]) {
  const scale = safe ? 0.78 : 1;
  const shift = 128 * (1 - scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <path fill="#2b1749" d="M0 0h256v256H0z"/>
    <g transform="translate(${shift} ${shift}) scale(${scale})">
      <path fill="#ff834b" d="m41 56 170-19 18 157-166 24z"/>
      <path fill="#f2add3" stroke="#f7eddb" stroke-width="6" d="M207 129a79 79 0 1 1-158-2 79 79 0 0 1 158 2z"/>
      <g fill="none" stroke="#45266a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M128 77v102m-44-77 88 52m0-52-88 52m30-69 14 14 14-14m-28 85 14-14 14 14m-55-57 19-4-5-19m54 76-5-19 19-4m-68 23 5-19-19-4m82-30-19-4 5-19"/>
      </g>
    </g></svg>`;
  await sharp(Buffer.from(svg)).resize(size).png().toFile(`public/${name}.png`);
}
const side = 200;
await sharp(randomBytes(side * side), { raw: { width: side, height: side, channels: 1 } })
  .webp({ quality: 70 }).toFile('public/grain.webp');
