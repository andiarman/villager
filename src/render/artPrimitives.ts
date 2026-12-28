import { Texture } from 'pixi.js';
import { PALETTE } from './palette';

export interface PixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, alpha];
}

export function createBuffer(width: number, height: number): PixelBuffer {
  return {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  };
}

export function setPx(
  buf: PixelBuffer,
  x: number,
  y: number,
  rgba: [number, number, number, number]
): void {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || ix >= buf.width || iy < 0 || iy >= buf.height) return;
  const idx = (iy * buf.width + ix) * 4;
  if (rgba[3] === 255) {
    buf.data[idx] = rgba[0];
    buf.data[idx + 1] = rgba[1];
    buf.data[idx + 2] = rgba[2];
    buf.data[idx + 3] = 255;
  } else if (rgba[3] > 0) {
    const srcA = rgba[3] / 255;
    const dstA = buf.data[idx + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA > 0) {
      buf.data[idx] = Math.round((rgba[0] * srcA + buf.data[idx] * dstA * (1 - srcA)) / outA);
      buf.data[idx + 1] = Math.round((rgba[1] * srcA + buf.data[idx + 1] * dstA * (1 - srcA)) / outA);
      buf.data[idx + 2] = Math.round((rgba[2] * srcA + buf.data[idx + 2] * dstA * (1 - srcA)) / outA);
      buf.data[idx + 3] = Math.round(outA * 255);
    }
  }
}

export function fillRect(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  hex: string,
  alpha = 255
): void {
  const rgba = hexToRgba(hex, alpha);
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      setPx(buf, px, py, rgba);
    }
  }
}

export function fillEllipse(
  buf: PixelBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  hex: string,
  alpha = 255
): void {
  const rgba = hexToRgba(hex, alpha);
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = (px + 0.5 - cx) / rx;
      const dy = (py + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setPx(buf, px, py, rgba);
      }
    }
  }
}

export function fillPolygon(
  buf: PixelBuffer,
  points: [number, number][],
  hex: string,
  alpha = 255
): void {
  const rgba = hexToRgba(hex, alpha);
  let minY = buf.height;
  let maxY = 0;
  for (const [, y] of points) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const yStart = Math.max(0, Math.floor(minY));
  const yEnd = Math.min(buf.height - 1, Math.ceil(maxY));

  for (let y = yStart; y <= yEnd; y++) {
    const sy = y + 0.5;
    const nodes: number[] = [];
    let j = points.length - 1;
    for (let i = 0; i < points.length; i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if ((yi < sy && yj >= sy) || (yj < sy && yi >= sy)) {
        nodes.push(xi + ((sy - yi) / (yj - yi)) * (xj - xi));
      }
      j = i;
    }
    nodes.sort((a, b) => a - b);
    for (let i = 0; i < nodes.length - 1; i += 2) {
      const xStart = Math.max(0, Math.floor(nodes[i]));
      const xEnd = Math.min(buf.width - 1, Math.ceil(nodes[i + 1]));
      for (let x = xStart; x <= xEnd; x++) {
        setPx(buf, x, y, rgba);
      }
    }
  }
}

export function applyColoredOutline(buf: PixelBuffer, outlineHex: string): void {
  const outline = hexToRgba(outlineHex, 255);
  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= buf.width || y < 0 || y >= buf.height) return false;
    return buf.data[(y * buf.width + x) * 4 + 3] >= 200;
  };

  const toOutline: [number, number][] = [];
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      if (isOpaque(x, y)) continue;
      if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
        toOutline.push([x, y]);
      }
    }
  }
  for (const [x, y] of toOutline) {
    setPx(buf, x, y, outline);
  }
}

export function bufferToTexture(buf: PixelBuffer): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = buf.width;
  canvas.height = buf.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height);
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = Texture.from(canvas);
  tex.source.scaleMode = 'nearest';
  return tex;
}

/**
 * Contact shadow standar (opacity 0.25-0.35, cokelat tua #2a1e17)
 */
export function drawContactShadow(
  buf: PixelBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 80
): void {
  fillEllipse(buf, cx, cy, rx, ry, PALETTE.shadow.contact, alpha);
}

/**
 * Blok 3/4 Top-Down dengan sisi atas (highlight/midtone) dan sisi depan vertikal lebih gelap.
 */
export function drawBevelBlock(
  buf: PixelBuffer,
  x: number,
  y: number,
  w: number,
  topH: number,
  frontH: number,
  colors: { highlight: string; midtone: string; front: string; outline: string }
): void {
  fillRect(buf, x, y, w, topH, colors.midtone);
  fillRect(buf, x + 1, y + 1, Math.max(1, w - 2), Math.min(2, topH), colors.highlight);
  fillRect(buf, x, y + topH, w, frontH, colors.front);
  applyColoredOutline(buf, colors.outline);
}

/**
 * Pola papan kayu horizontal berselang-seling dengan sambungan vertikal.
 */
export function drawWoodPlanks(buf: PixelBuffer, x: number, y: number, w: number, h: number): void {
  const plankColors = [PALETTE.wood.plankMid, PALETTE.wood.plankAlt, PALETTE.wood.plankWarm];
  for (let row = 0; row < h; row += 4) {
    const color = plankColors[(row / 4) % plankColors.length];
    const plankH = Math.min(3, h - row);
    fillRect(buf, x, y + row, w, plankH, color);
    if (row + 3 < h) {
      fillRect(buf, x, y + row + 3, w, 1, PALETTE.wood.seam);
    }
    const jointX = ((row * 5 + 7) % Math.max(4, w - 2)) + 1;
    fillRect(buf, x + jointX, y + row, 1, plankH, PALETTE.wood.seam);
  }
}

/**
 * Bongkahan batu/kristal bersudut tajam dengan 2-3 facet shading.
 */
export function drawJaggedRock(
  buf: PixelBuffer,
  basePoly: [number, number][],
  highlightPoly: [number, number][],
  midColor: string,
  highlightColor: string
): void {
  fillPolygon(buf, basePoly, midColor);
  fillPolygon(buf, highlightPoly, highlightColor);
}

/**
 * Cluster dedaunan bulat asimetris dengan 3 tingkat shading (shadow, midtone, highlight).
 */
export function drawFoliageCluster(
  buf: PixelBuffer,
  clusters: { cx: number; cy: number; rx: number; ry: number; color: string }[]
): void {
  for (const c of clusters) {
    fillEllipse(buf, c.cx, c.cy, c.rx, c.ry, c.color);
  }
}

/**
 * Menggambar lapisan salju pixel-art organik di sisi atas objek eksterior saat WINTER.
 */
export function drawSnowCap(
  buf: PixelBuffer,
  startX: number,
  topY: number,
  width: number,
  seed: number
): void {
  for (let i = 0; i < width; i++) {
    const px = startX + i;
    const h = 2 + (((seed + i * 3) % 3) === 0 ? 1 : 0);
    fillRect(buf, px, topY, 1, 1, PALETTE.winterSnow.highlight);
    if (h >= 2) {
      fillRect(buf, px, topY + 1, 1, h - 1, PALETTE.winterSnow.midtone);
    }
    fillRect(buf, px, topY + h, 1, 1, PALETTE.winterSnow.shadow);
  }
}

/**
 * Menggambar 2-4 piksel daun gugur oranye/cokelat acak di atas dinding, tanah, dan properti saat AUTUMN.
 */
export function drawAutumnLeavesOverlay(
  buf: PixelBuffer,
  startX: number,
  startY: number,
  width: number,
  height: number,
  seed: number
): void {
  const leafColors = [PALETTE.ore.bright, PALETTE.wood.midtone, PALETTE.ore.midtone];
  const count = 2 + (Math.abs(seed) % 3); // 2..4 leaves
  for (let i = 0; i < count; i++) {
    const lx = startX + ((seed * 7 + i * 11) % Math.max(2, width - 2));
    const ly = startY + ((seed * 5 + i * 13) % Math.max(2, height - 2));
    const color = leafColors[i % leafColors.length];
    fillRect(buf, lx, ly, 2, 1, color);
    fillRect(buf, lx + (i % 2), ly + 1, 1, 1, PALETTE.wood.shadow);
  }
}
