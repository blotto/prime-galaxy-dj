#!/usr/bin/env node
/**
 * Zero-dependency binary icon generator for Prime Galaxy DJ.
 * Emits valid RGBA PNGs (32x32, 180x180) and a multi-resolution ICO (16x16 + 32x32)
 * depicting the Observatory Cyan/Gold polar prime starburst (q = 30, 8 spokes).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

// Precompute IEEE 802.3 CRC32 lookup table for PNG chunk integrity.
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let bit = 0; bit < 8; bit += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBytes, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (stride + 1);
    raw[rowOffset] = 0; // Filter type 0 (None)
    rgba.copy(raw, rowOffset + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Encodes an array of { width, height, rgba } images into a standard
 * Windows/Browser ICO binary using 32-bit BGRA DIB payloads.
 */
function encodeIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  const dirEntries = [];
  const payloads = [];
  let offset = 6 + frames.length * 16;

  for (const frame of frames) {
    const { width, height, rgba } = frame;
    const xorSize = width * height * 4;
    const andRowBytes = Math.ceil(width / 32) * 4;
    const andSize = andRowBytes * height;
    const bmp = Buffer.alloc(40 + xorSize + andSize);

    // BITMAPINFOHEADER (40 bytes)
    bmp.writeUInt32LE(40, 0);
    bmp.writeInt32LE(width, 4);
    bmp.writeInt32LE(height * 2, 8); // ICO DIB height includes AND mask
    bmp.writeUInt16LE(1, 12); // planes
    bmp.writeUInt16LE(32, 14); // 32-bit BGRA
    bmp.writeUInt32LE(0, 16); // BI_RGB
    bmp.writeUInt32LE(xorSize + andSize, 20);

    // Bottom-up BGRA pixel rows
    let ptr = 40;
    for (let y = height - 1; y >= 0; y -= 1) {
      for (let x = 0; x < width; x += 1) {
        const src = (y * width + x) * 4;
        bmp[ptr] = rgba[src + 2]; // B
        bmp[ptr + 1] = rgba[src + 1]; // G
        bmp[ptr + 2] = rgba[src]; // R
        bmp[ptr + 3] = rgba[src + 3]; // A
        ptr += 4;
      }
    }
    // AND mask stays zeroed (alpha channel controls transparency)

    const entry = Buffer.alloc(16);
    entry[0] = width >= 256 ? 0 : width;
    entry[1] = height >= 256 ? 0 : height;
    entry[2] = 0; // palette count
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(bmp.length, 8);
    entry.writeUInt32LE(offset, 12);

    dirEntries.push(entry);
    payloads.push(bmp);
    offset += bmp.length;
  }

  return Buffer.concat([header, ...dirEntries, ...payloads]);
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Renders the Prime Galaxy DJ emblem (8 Primorial Star spokes + golden core)
 * into a crisp RGBA buffer of size `size x size`.
 */
function renderEmblem(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const half = (size - 1) / 2;
  const cornerRadius = size * 0.22;

  // 8 reduced residue angles for q = 30: {1, 7, 11, 13, 17, 19, 23, 29} * 2pi/30
  const residues = [1, 7, 11, 13, 17, 19, 23, 29];
  const spokeAngles = residues.map((r) => (r * Math.PI * 2) / 30);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;

      // Rounded-square SDF for clean app icon mask
      const qx = Math.abs(x - half) - (half - cornerRadius);
      const qy = Math.abs(y - half) - (half - cornerRadius);
      const sdf =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        cornerRadius;
      const maskAlpha = Math.max(0, Math.min(1, 0.5 - sdf));

      if (maskAlpha <= 0) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
        continue;
      }

      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);

      // Deep observatory night sky radial gradient
      let r = 3 + Math.max(0, 1 - dist) * 14;
      let g = 7 + Math.max(0, 1 - dist) * 24;
      let b = 18 + Math.max(0, 1 - dist) * 42;

      // Warm golden center bloom
      const coreGlow = Math.exp(-dist * dist * 8.5);
      r += coreGlow * 252;
      g += coreGlow * 224;
      b += coreGlow * 145;

      // Cyan halo glow
      const midGlow = Math.exp(-Math.pow(dist - 0.35, 2) * 5.0) * 0.42;
      r += midGlow * 56;
      g += midGlow * 189;
      b += midGlow * 248;

      // 8 Primorial Star spokes
      if (dist > 0.05 && dist < 0.88) {
        let spokeStrength = 0;
        for (const sa of spokeAngles) {
          let diff = angle - sa;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const perp = Math.abs(Math.sin(diff)) * dist;
          const beam = Math.exp(-Math.pow(perp / 0.042, 2)) * (1 - dist * 0.45);
          if (beam > spokeStrength) {
            spokeStrength = beam;
          }
        }
        // Color gradient along spoke: gold -> cyan -> indigo
        const spokeR = dist < 0.35 ? 251 : dist < 0.65 ? 56 : 129;
        const spokeG = dist < 0.35 ? 191 : dist < 0.65 ? 189 : 140;
        const spokeB = dist < 0.35 ? 36 : dist < 0.65 ? 248 : 248;
        r += spokeStrength * spokeR * 0.9;
        g += spokeStrength * spokeG * 0.9;
        b += spokeStrength * spokeB * 0.9;
      }

      rgba[idx] = clampByte(r);
      rgba[idx + 1] = clampByte(g);
      rgba[idx + 2] = clampByte(b);
      rgba[idx + 3] = clampByte(maskAlpha * 255);
    }
  }

  return rgba;
}

mkdirSync(PUBLIC_DIR, { recursive: true });

const icon16 = renderEmblem(16);
const icon32 = renderEmblem(32);
const icon180 = renderEmblem(180);

writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), encodePng(32, 32, icon32));
writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), encodePng(180, 180, icon180));
writeFileSync(
  path.join(PUBLIC_DIR, 'favicon.ico'),
  encodeIco([
    { width: 16, height: 16, rgba: icon16 },
    { width: 32, height: 32, rgba: icon32 },
  ]),
);

console.log('Generated public/favicon-32x32.png, public/apple-touch-icon.png, public/favicon.ico');
