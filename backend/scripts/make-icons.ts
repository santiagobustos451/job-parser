// Draws the app's logo (frontend/logo.svg) as PNG files for the browser
// extension, which cannot use an SVG icon in every browser.
//
//   node scripts/make-icons.ts
//
// The shapes below are the same as in logo.svg, on a 100 x 100 grid: change both together.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const OUT = join(import.meta.dirname, '..', '..', 'extension', 'icons');
const SIZES = [16, 32, 48, 96, 128];
const BLUE = [0x2b, 0x4b, 0xd6];
/** Samples per pixel side, for smooth edges. */
const SAMPLES = 4;

type Box = { x: number; y: number; w: number; h: number; r: number };
const TILE: Box = { x: 0, y: 0, w: 100, h: 100, r: 22 };
const BARS: (Box & { opacity: number })[] = [
  { x: 18, y: 57, w: 12, h: 20, r: 3, opacity: 0.55 },
  { x: 36, y: 44, w: 12, h: 33, r: 3, opacity: 0.8 },
];
const CHECK = [
  [57, 56],
  [67, 68],
  [82, 28],
] as const;
const CHECK_HALF_WIDTH = 5.5;

function inBox(px: number, py: number, b: Box): boolean {
  // Distance to the box shrunk by its corner radius.
  const dx = Math.max(b.x + b.r - px, 0, px - (b.x + b.w - b.r));
  const dy = Math.max(b.y + b.r - py, 0, py - (b.y + b.h - b.r));
  return dx * dx + dy * dy <= b.r * b.r;
}

function nearLine(
  px: number,
  py: number,
  [ax, ay]: readonly [number, number],
  [bx, by]: readonly [number, number],
): boolean {
  const t = Math.max(
    0,
    Math.min(
      1,
      ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) /
        ((bx - ax) ** 2 + (by - ay) ** 2),
    ),
  );
  const dx = px - (ax + t * (bx - ax));
  const dy = py - (ay + t * (by - ay));
  return dx * dx + dy * dy <= CHECK_HALF_WIDTH ** 2;
}

/** Colour and coverage of one point of the grid: [r, g, b, alpha]. */
function sample(px: number, py: number): [number, number, number, number] {
  if (!inBox(px, py, TILE)) return [0, 0, 0, 0];
  let white = 0;
  for (const bar of BARS) if (inBox(px, py, bar)) white = bar.opacity;
  if (
    nearLine(px, py, CHECK[0], CHECK[1]) ||
    nearLine(px, py, CHECK[1], CHECK[2])
  ) {
    white = 1;
  }
  return [
    BLUE[0]! + (255 - BLUE[0]!) * white,
    BLUE[1]! + (255 - BLUE[1]!) * white,
    BLUE[2]! + (255 - BLUE[2]!) * white,
    1,
  ];
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size: number): Buffer {
  // Each row starts with a filter byte (0 = none).
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const [r, g, b, a] = sample(
            ((x + (sx + 0.5) / SAMPLES) * 100) / size,
            ((y + (sy + 0.5) / SAMPLES) * 100) / size,
          );
          sum[0]! += r * a;
          sum[1]! += g * a;
          sum[2]! += b * a;
          sum[3]! += a;
        }
      }
      const at = y * (size * 4 + 1) + 1 + x * 4;
      const covered = sum[3]! || 1;
      rows[at] = Math.round(sum[0]! / covered);
      rows[at + 1] = Math.round(sum[1]! / covered);
      rows[at + 2] = Math.round(sum[2]! / covered);
      rows[at + 3] = Math.round((sum[3]! / SAMPLES ** 2) * 255);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const size of SIZES) {
  writeFileSync(join(OUT, `icon-${size}.png`), png(size));
}
console.log(`Wrote ${SIZES.length} icons to ${OUT}`);
