/**
 * DUMMY placeholder drawings for dummy products that have no real photo yet: a flat garment
 * silhouette in the product's colour, clearly marked "PLACEHOLDER", with a separate front and
 * side-profile drawing (the side is drawn, never a flipped front). Transparent, so they hang on
 * the homepage rack like cut-out photos. Written by the dev seed into apps/web/public/dummy and
 * removed by `npm run db:clear-dummy`.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DUMMY_RANGES } from './dummy-catalog';
import { slugOf } from './hoodies';

type Shape = 'hoodie' | 'jeans' | 'shirt' | 'jacket';

const SHAPES: Record<string, Shape> = {
  hoodies: 'hoodie',
  jeans: 'jeans',
  shirts: 'shirt',
  jackets: 'jacket',
};

/** Paths on a 960 × 1200 canvas, garment touching the top, centred. [fill, shade, detail lines] */
const DRAWINGS: Record<
  Shape,
  Record<'front' | 'side', { body: string[]; shade: string[]; lines: string[] }>
> = {
  hoodie: {
    front: {
      body: [
        'M300 150 L660 150 L760 235 L772 1060 Q480 1092 188 1060 L200 235 Z',
        'M300 150 L200 235 L122 900 L118 1000 L214 1006 L245 470 Z',
        'M660 150 L760 235 L838 900 L842 1000 L746 1006 L715 470 Z',
        'M326 170 Q322 22 480 14 Q638 22 634 170 Q566 238 480 240 Q394 238 326 170 Z',
      ],
      shade: [
        'M372 168 Q380 70 480 64 Q580 70 588 168 Q540 214 480 216 Q420 214 372 168 Z',
        'M326 770 L634 770 L672 945 L288 945 Z',
        'M188 1028 L772 1028 L772 1062 Q480 1094 188 1062 Z',
      ],
      lines: ['M446 228 L440 420', 'M514 228 L520 420', 'M120 968 L216 972', 'M840 968 L744 972'],
    },
    side: {
      body: [
        'M384 150 Q480 128 592 158 L626 1060 Q482 1088 342 1060 Z',
        'M560 150 Q700 160 702 306 Q694 432 606 440 Z',
      ],
      shade: [
        'M418 168 Q472 146 548 172 L566 984 L470 998 L428 992 Z',
        'M342 1028 L626 1028 L626 1062 Q482 1090 342 1062 Z',
      ],
      lines: ['M430 958 L566 954', 'M598 170 Q672 210 676 300'],
    },
  },
  jeans: {
    front: {
      body: ['M262 14 L698 14 L724 1186 L522 1186 L480 400 L438 1186 L236 1186 Z'],
      shade: ['M262 14 L698 14 L702 84 L258 84 Z'],
      lines: ['M480 84 L480 330', 'M300 110 Q340 200 420 210', 'M660 110 Q620 200 540 210'],
    },
    side: {
      body: ['M396 14 L566 14 L600 1186 L414 1186 Z'],
      shade: ['M396 14 L566 14 L568 84 L394 84 Z'],
      lines: ['M482 84 L506 1186', 'M560 120 Q520 220 470 240'],
    },
  },
  shirt: {
    front: {
      body: [
        'M318 90 L642 90 L748 170 L758 1010 Q480 1040 202 1010 L212 170 Z',
        'M318 90 L212 170 L140 860 L144 940 L232 946 L262 420 Z',
        'M642 90 L748 170 L820 860 L816 940 L728 946 L698 420 Z',
      ],
      shade: ['M380 30 L480 120 L580 30 L642 90 L560 170 L480 130 L400 170 L318 90 Z'],
      lines: [
        'M480 130 L480 1030',
        'M496 260 L496 262',
        'M496 420 L496 422',
        'M496 580 L496 582',
        'M496 740 L496 742',
      ],
    },
    side: {
      body: ['M400 70 Q480 52 570 84 L606 1010 Q480 1034 360 1010 Z'],
      shade: [
        'M430 96 Q478 80 540 104 L556 930 L476 942 L440 936 Z',
        'M420 36 L540 40 L560 96 L404 92 Z',
      ],
      lines: ['M444 900 L556 898'],
    },
  },
  jacket: {
    front: {
      body: [
        'M300 110 L660 110 L770 196 L780 860 Q480 884 180 860 L190 196 Z',
        'M300 110 L190 196 L120 800 L126 880 L222 884 L250 420 Z',
        'M660 110 L770 196 L840 800 L834 880 L738 884 L710 420 Z',
      ],
      shade: [
        'M340 60 L480 170 L620 60 L672 118 L540 330 L480 250 L420 330 L288 118 Z',
        'M180 820 L780 820 L780 862 Q480 886 180 862 Z',
      ],
      lines: ['M480 250 L480 870', 'M300 470 L420 470', 'M540 470 L660 470'],
    },
    side: {
      body: ['M390 90 Q482 70 588 104 L626 860 Q480 882 352 860 Z'],
      shade: [
        'M424 118 Q478 98 552 124 L570 820 L478 832 L436 826 Z',
        'M352 820 L626 820 L626 862 Q480 884 352 862 Z',
      ],
      lines: ['M444 790 L566 788'],
    },
  },
};

/** Mixes a #rrggbb colour towards white (amount > 0) or black (amount < 0). */
function tint(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r! << 16) | (g! << 8) | b!).toString(16).slice(1)}`;
}

/** Side drawings start lower than their front ones; lift them so the collar meets the hook. */
const SIDE_LIFT: Record<Shape, number> = { hoodie: -112, jeans: 0, shirt: -24, jacket: -48 };

export function placeholderSvg(shape: Shape, view: 'front' | 'side', hex: string, title: string) {
  const d = DRAWINGS[shape][view];
  const light = tint(hex, 0.22);
  const dark = tint(hex, -0.35);
  const label = title.replace(/[<&>"]/g, '');
  const lift = view === 'side' ? SIDE_LIFT[shape] : 0;
  // Fits inside the garment: across the chest on a front, down the middle on a side.
  const text =
    view === 'front'
      ? `<text x="480" y="${shape === 'jacket' ? 690 : 640}" text-anchor="middle" font-size="28" letter-spacing="6">PLACEHOLDER</text>`
      : `<text transform="translate(${shape === 'hoodie' ? 500 : 492} 560) rotate(-90)" text-anchor="middle" font-size="26" letter-spacing="6">PLACEHOLDER</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 1200" role="img" aria-label="Placeholder drawing: ${label}, ${view}">
<defs><linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="${light}"/><stop offset="0.55" stop-color="${hex}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<g transform="translate(0 ${lift})">
<g stroke="rgb(255 255 255 / 0.14)" stroke-width="3" stroke-linejoin="round">
${d.body.map((p) => `<path d="${p}" fill="url(#l)"/>`).join('\n')}
${d.shade.map((p) => `<path d="${p}" fill="${dark}" fill-opacity="0.55"/>`).join('\n')}
</g>
<g fill="none" stroke="rgb(255 255 255 / 0.22)" stroke-width="4" stroke-linecap="round">${d.lines.map((p) => `<path d="${p}"/>`).join('')}</g>
<g font-family="Arial, sans-serif" fill="rgb(255 255 255 / 0.5)">${text}</g>
</g>
</svg>
`;
}

/**
 * Writes front.svg and side.svg for each dummy product that has no photo file at all, so a real
 * photo is never paired with a drawing. Returns how many products got drawings.
 */
export function writePlaceholderDrawings(publicDir: string) {
  let written = 0;
  for (const range of DUMMY_RANGES) {
    const shape = SHAPES[range.slug]!;
    for (const item of range.items) {
      const dir = join(publicDir, 'dummy', slugOf(item));
      if (existsSync(dir) && readdirSync(dir).length) continue;
      mkdirSync(dir, { recursive: true });
      for (const view of ['front', 'side'] as const) {
        writeFileSync(join(dir, `${view}.svg`), placeholderSvg(shape, view, item.hex, item.title));
      }
      written++;
    }
  }
  return written;
}
