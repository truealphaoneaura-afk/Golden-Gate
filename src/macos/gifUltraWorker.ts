import { GIFEncoder, applyPalette, quantize } from 'gifenc';

type DitherId = 'floyd' | 'bayer8' | 'atkinson';
type PaletteId = 'local' | 'global';

interface InitMsg {
  type: 'init';
  width: number;
  height: number;
  totalFrames: number;
  fps: 24 | 30 | 60 | 120;
  dither: DitherId;
  palette: PaletteId;
  globalPaletteSeed?: ArrayBuffer;
}

interface FrameMsg {
  type: 'frame';
  frameIndex: number;
  buffer: ArrayBuffer;
}

interface FinishMsg {
  type: 'finish';
}

type WorkerIn = InitMsg | FrameMsg | FinishMsg;

// 8x8 Bayer ordered dithering threshold matrix normalized to [-0.5, +0.5]
const BAYER_8 = (() => {
  const m = [
    0, 32, 8, 40, 2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44, 4, 36, 14, 46, 6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47, 7, 39, 13, 45, 5, 37,
    63, 31, 55, 23, 61, 29, 53, 21,
  ];
  const out = new Float32Array(64);
  for (let i = 0; i < 64; i++) out[i] = m[i] / 64 - 0.5;
  return out;
})();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function applyOrderedBayer(rgba: Uint8ClampedArray, w: number, h: number, strength = 18): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) {
    const row = (y & 7) << 3;
    const base = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = base + (x << 2);
      const t = BAYER_8[row + (x & 7)] * strength;
      out[i] = clampByte(rgba[i] + t);
      out[i + 1] = clampByte(rgba[i + 1] + t);
      out[i + 2] = clampByte(rgba[i + 2] + t);
      out[i + 3] = 255;
    }
  }
  return out;
}

function buildPaletteLookup(palette: number[][]): Uint8Array {
  // 5-bit per channel lookup table (32x32x32 = 32768 entries) for blazing fast nearest-color matching
  const lut = new Uint8Array(32768);
  const plen = palette.length;
  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        let bestIdx = 0;
        let bestDist = 1e9;
        for (let k = 0; k < plen; k++) {
          const p = palette[k];
          const dr = r - p[0];
          const dg = g - p[1];
          const db = b - p[2];
          // Perceptual weighted Euclidean distance
          const d = dr * dr * 3 + dg * dg * 4 + db * db * 2;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = k;
          }
        }
        lut[(r5 << 10) | (g5 << 5) | b5] = bestIdx;
      }
    }
  }
  return lut;
}

function errorDiffuse(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  palette: number[][],
  lut: Uint8Array,
  mode: 'floyd' | 'atkinson'
): Uint8Array {
  const n = w * h;
  const idxOut = new Uint8Array(n);
  // Two-row rolling float error buffer (or 3 rows for Atkinson)
  const stride = w * 3;
  const err0 = new Float32Array(stride);
  const err1 = new Float32Array(stride);
  const err2 = mode === 'atkinson' ? new Float32Array(stride) : err1;

  for (let y = 0; y < h; y++) {
    const rowPix = y * w;
    for (let x = 0; x < w; x++) {
      const p4 = (rowPix + x) << 2;
      const eIdx = x * 3;
      let r = rgba[p4] + err0[eIdx];
      let g = rgba[p4 + 1] + err0[eIdx + 1];
      let b = rgba[p4 + 2] + err0[eIdx + 2];
      err0[eIdx] = 0;
      err0[eIdx + 1] = 0;
      err0[eIdx + 2] = 0;

      if (r < 0) r = 0;
      else if (r > 255) r = 255;
      if (g < 0) g = 0;
      else if (g > 255) g = 255;
      if (b < 0) b = 0;
      else if (b > 255) b = 255;

      const palIdx = lut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
      idxOut[rowPix + x] = palIdx;
      const c = palette[palIdx];
      const er = r - c[0];
      const eg = g - c[1];
      const eb = b - c[2];

      if (mode === 'floyd') {
        // Clamp diffusion slightly to keep highlights crisp without salt-and-pepper noise
        const dr = er * 0.0625; // / 16
        const dg = eg * 0.0625;
        const db = eb * 0.0625;
        if (x + 1 < w) {
          const k = eIdx + 3;
          err0[k] += dr * 7;
          err0[k + 1] += dg * 7;
          err0[k + 2] += db * 7;
        }
        if (y + 1 < h) {
          if (x > 0) {
            const k = eIdx - 3;
            err1[k] += dr * 3;
            err1[k + 1] += dg * 3;
            err1[k + 2] += db * 3;
          }
          err1[eIdx] += dr * 5;
          err1[eIdx + 1] += dg * 5;
          err1[eIdx + 2] += db * 5;
          if (x + 1 < w) {
            const k = eIdx + 3;
            err1[k] += dr;
            err1[k + 1] += dg;
            err1[k + 2] += db;
          }
        }
      } else {
        // Atkinson (6/8 diffused -> crisp retro highlights & clean midtones)
        const dr = er * 0.125;
        const dg = eg * 0.125;
        const db = eb * 0.125;
        if (x + 1 < w) {
          const k = eIdx + 3;
          err0[k] += dr;
          err0[k + 1] += dg;
          err0[k + 2] += db;
        }
        if (x + 2 < w) {
          const k = eIdx + 6;
          err0[k] += dr;
          err0[k + 1] += dg;
          err0[k + 2] += db;
        }
        if (y + 1 < h) {
          if (x > 0) {
            const k = eIdx - 3;
            err1[k] += dr;
            err1[k + 1] += dg;
            err1[k + 2] += db;
          }
          err1[eIdx] += dr;
          err1[eIdx + 1] += dg;
          err1[eIdx + 2] += db;
          if (x + 1 < w) {
            const k = eIdx + 3;
            err1[k] += dr;
            err1[k + 1] += dg;
            err1[k + 2] += db;
          }
        }
        if (y + 2 < h) {
          err2[eIdx] += dr;
          err2[eIdx + 1] += dg;
          err2[eIdx + 2] += db;
        }
      }
    }
    if (mode === 'floyd') {
      err0.set(err1);
      err1.fill(0);
    } else {
      err0.set(err1);
      err1.set(err2);
      err2.fill(0);
    }
  }
  return idxOut;
}

function delayMsForFrame(fps: 24 | 30 | 60 | 120, idx: number): number {
  // GIF89a stores integer centiseconds (10ms units)
  if (fps === 24) return [40, 40, 50][idx % 3]; // avg 43.3ms = 23.1–24 fps
  if (fps === 30) return [30, 30, 40][idx % 3]; // avg 33.3ms = 30.0 fps
  if (fps === 60) return [20, 10, 20][idx % 3]; // avg 16.7ms = 60.0 fps peak spec
  return 10; // 1cs = 100 fps GIF89a maximum legal frame rate
}

let gif: ReturnType<typeof GIFEncoder> | null = null;
let cfg: InitMsg | null = null;
let globalPalette: number[][] | null = null;
let globalLut: Uint8Array | null = null;
let prevIdxFrame: Uint8Array | null = null;
let totalDelayMs = 0;
let writtenCount = 0;

self.onmessage = (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') {
      cfg = msg;
      gif = GIFEncoder();
      globalPalette = null;
      globalLut = null;
      prevIdxFrame = null;
      totalDelayMs = 0;
      writtenCount = 0;

      if (msg.palette === 'global' && msg.globalPaletteSeed) {
        const seedBytes = new Uint8ClampedArray(msg.globalPaletteSeed);
        globalPalette = quantize(seedBytes, 256, { format: 'rgb565' });
        globalLut = buildPaletteLookup(globalPalette);
      }
      return;
    }

    if (msg.type === 'frame' && cfg && gif) {
      const { width, height, dither, palette: palMode, fps, totalFrames } = cfg;
      const rgba = new Uint8ClampedArray(msg.buffer);

      let activePal: number[][];
      let activeLut: Uint8Array | null = null;

      if (palMode === 'global') {
        if (!globalPalette) {
          // Sample every 4th pixel for blazing fast high-quality 256-color quantization
          globalPalette = quantize(rgba, 256, { format: 'rgb565' });
          globalLut = buildPaletteLookup(globalPalette);
        }
        activePal = globalPalette;
        activeLut = globalLut;
      } else {
        activePal = quantize(rgba, 256, { format: 'rgb565' });
        if (dither !== 'bayer8') activeLut = buildPaletteLookup(activePal);
      }

      let indexed: Uint8Array;
      if (dither === 'bayer8') {
        const pre = applyOrderedBayer(rgba, width, height, 14);
        indexed = applyPalette(pre, activePal, 'rgb565');
      } else {
        indexed = errorDiffuse(rgba, width, height, activePal, activeLut!, dither);
      }

      const delay = delayMsForFrame(fps, msg.frameIndex);
      totalDelayMs += delay;
      writtenCount++;

      // Write full 1080p frame cleanly (gifenc writes origin 0,0 and LZW-compresses static spans losslessly)
      gif.writeFrame(indexed, width, height, {
        palette: palMode === 'global' && msg.frameIndex > 0 ? undefined : activePal,
        delay,
        repeat: msg.frameIndex === 0 ? 0 : undefined,
        dispose: 1,
      });

      void prevIdxFrame;

      self.postMessage({
        type: 'progress',
        frameIndex: msg.frameIndex + 1,
        totalFrames,
      });
      return;
    }

    if (msg.type === 'finish' && gif && cfg) {
      gif.finish();
      const bytes = gif.bytes();
      const out = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const effectiveFps = totalDelayMs > 0 ? Number(((writtenCount * 1000) / totalDelayMs).toFixed(1)) : cfg.fps;
      const workerSelf = self as unknown as { postMessage: (message: unknown, transfer?: Transferable[]) => void };
      workerSelf.postMessage({ type: 'done', buffer: out, byteLength: bytes.byteLength, effectiveFps }, [out]);
      gif = null;
      prevIdxFrame = null;
      globalPalette = null;
      globalLut = null;
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'GIF encoding failed in worker.',
    });
  }
};
