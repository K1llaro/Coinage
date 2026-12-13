import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const offset = y * (size * 4 + 1);
    rows[offset] = 0;
    pixels.copy(rows, offset + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function smoothstep(edge0, edge1, value) {
  const amount = clamp01((value - edge0) / (edge1 - edge0));
  return amount * amount * (3 - 2 * amount);
}

// The C is a thick circular round-capped arc with its opening to the right.
function cDistance(nx, ny, radius, gap) {
  const angle = Math.atan2(ny, nx);
  if (Math.abs(angle) <= gap) {
    const edge = angle >= 0 ? gap : -gap;
    const ex = Math.cos(edge) * radius;
    const ey = Math.sin(edge) * radius;
    return Math.hypot(nx - ex, ny - ey);
  }
  return Math.abs(Math.hypot(nx, ny) - radius);
}

function shade(x, y, size, maskable) {
  const nx = (x + 0.5) / size - 0.5;
  const ny = (y + 0.5) / size - 0.5;
  const distance = Math.hypot(nx, ny);
  const radius = maskable ? 0.315 : 0.455;

  if (distance > radius) {
    if (!maskable) return [0, 0, 0, 0];
    const glow = Math.max(0, 1 - distance * 1.8);
    return [
      Math.round(4 + glow * 5),
      Math.round(10 + glow * 8),
      Math.round(8 + glow * 4),
      255,
    ];
  }

  const gradient = clamp01(0.5 + nx * 0.55 + ny * 0.72);
  let r = mix(255, 213, gradient);
  let g = mix(224, 155, gradient);
  let b = mix(102, 20, gradient);

  const topLight = Math.max(
    0,
    1 - Math.hypot((nx + 0.14) / 0.28, (ny + 0.18) / 0.15),
  );
  r = Math.min(255, r + topLight * 14);
  g = Math.min(255, g + topLight * 20);
  b = Math.min(255, b + topLight * 26);

  const ring = 1 - smoothstep(0.006, 0.014, Math.abs(distance - radius * 0.77));
  r = mix(r, 176, ring * 0.18);
  g = mix(g, 120, ring * 0.18);
  b = mix(b, 14, ring * 0.18);

  const rim = smoothstep(radius * 0.82, radius, distance);
  r = mix(r, 150, rim * 0.36);
  g = mix(g, 94, rim * 0.36);
  b = mix(b, 6, rim * 0.36);

  if (distance > radius - 0.009) {
    r = 112;
    g = 69;
    b = 2;
  }

  const letterDistance = cDistance(nx, ny, 0.205, 0.64);
  if (letterDistance < 0.073) {
    const letterShade = clamp01(0.5 + ny * 0.8);
    r = 55 - letterShade * 7;
    g = 38 - letterShade * 5;
    b = 4;
  }

  return [Math.round(r), Math.round(g), Math.round(b), 255];
}

function renderPixels(size, maskable = false, supersample = 4) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      for (let sy = 0; sy < supersample; sy += 1) {
        for (let sx = 0; sx < supersample; sx += 1) {
          const [pr, pg, pb, pa] = shade(
            x * supersample + sx,
            y * supersample + sy,
            size * supersample,
            maskable,
          );
          const weight = pa / 255;
          r += pr * weight;
          g += pg * weight;
          b += pb * weight;
          alpha += weight;
        }
      }
      const offset = (y * size + x) * 4;
      if (alpha > 0) {
        pixels[offset] = Math.round(r / alpha);
        pixels[offset + 1] = Math.round(g / alpha);
        pixels[offset + 2] = Math.round(b / alpha);
        pixels[offset + 3] = Math.round((alpha / (supersample * supersample)) * 255);
      }
    }
  }
  return pixels;
}

function render(size, maskable = false, supersample = 4) {
  return encodePng(size, renderPixels(size, maskable, supersample));
}

// Small ICO frames must be classic DIBs. GDI+ reads PNG frames below 256px
// incorrectly on Windows, so every frame is written as 32-bit BGRA + an AND mask.
function encodeDibFrame(size) {
  const pixels = renderPixels(size, false, 4);
  const maskRowBytes = Math.ceil(size / 32) * 4;
  const xorSize = size * size * 4;
  const maskSize = maskRowBytes * size;
  const data = Buffer.alloc(40 + xorSize + maskSize);
  data.writeUInt32LE(40, 0);
  data.writeInt32LE(size, 4);
  data.writeInt32LE(size * 2, 8);
  data.writeUInt16LE(1, 12);
  data.writeUInt16LE(32, 14);
  data.writeUInt32LE(0, 16);
  data.writeUInt32LE(xorSize + maskSize, 20);
  data.writeInt32LE(0, 24);
  data.writeInt32LE(0, 28);
  data.writeUInt32LE(0, 32);
  data.writeUInt32LE(0, 36);

  const maskOffset = 40 + xorSize;
  for (let y = 0; y < size; y += 1) {
    const sourceY = size - 1 - y;
    for (let x = 0; x < size; x += 1) {
      const source = (sourceY * size + x) * 4;
      const target = 40 + (y * size + x) * 4;
      data[target] = pixels[source + 2];
      data[target + 1] = pixels[source + 1];
      data[target + 2] = pixels[source];
      data[target + 3] = pixels[source + 3];
      if (pixels[source + 3] === 0) {
        const maskRow = maskOffset + y * maskRowBytes;
        data[maskRow + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  return data;
}

function write(path, buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buffer);
  console.log(`wrote ${path}`);
}

write(join("public", "icons", "icon-192.png"), render(192));
write(join("public", "icons", "icon-512.png"), render(512));
write(join("public", "icons", "maskable-512.png"), render(512, true));
write(join("public", "icons", "apple-touch-icon.png"), render(180, true));
write(join("src", "app", "icon.png"), render(64));

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoFrames = icoSizes.map((size) => encodeDibFrame(size));
const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(icoFrames.length, 4);
const icoDirectory = Buffer.alloc(icoFrames.length * 16);
let icoOffset = 6 + icoDirectory.length;
for (let index = 0; index < icoFrames.length; index += 1) {
  const size = icoSizes[index];
  const frame = icoFrames[index];
  const entry = index * 16;
  icoDirectory[entry] = size >= 256 ? 0 : size;
  icoDirectory[entry + 1] = size >= 256 ? 0 : size;
  icoDirectory[entry + 2] = 0;
  icoDirectory[entry + 3] = 0;
  icoDirectory.writeUInt16LE(1, entry + 4);
  icoDirectory.writeUInt16LE(32, entry + 6);
  icoDirectory.writeUInt32LE(frame.length, entry + 8);
  icoDirectory.writeUInt32LE(icoOffset, entry + 12);
  icoOffset += frame.length;
}
write(
  join("desktop", "Centuro.ico"),
  Buffer.concat([icoHeader, icoDirectory, ...icoFrames]),
);
