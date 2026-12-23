import {
  GIF_ULTRA_DITHER_OPTIONS,
  GIF_ULTRA_DURATION_MAX,
  GIF_ULTRA_DURATION_MIN,
  GIF_ULTRA_DURATION_PRESETS,
  GIF_ULTRA_FORMATS,
  GIF_ULTRA_FORMAT_ORDER,
  GIF_ULTRA_FPS_OPTIONS,
  GIF_ULTRA_PALETTE_OPTIONS,
  GifUltraDitherId,
  GifUltraFormatId,
  GifUltraFps,
  GifUltraLoopMode,
  GifUltraPaletteId,
} from './constants';
import { renderGifUltraFrame } from './gifUltraEngine';
import { ChatMessage, GifUltraMeta, GifUltraSceneSpec } from './state';
import { mk } from './utils';

const PREFS_KEY = 'gg_gif_ultra_prefs_v1';
const MAX_SAFE_GIF_FRAMES = 240; // keeps 1080p browser encoding fast & safe against mobile RAM crashes

export interface GifUltraPrefs {
  format: GifUltraFormatId;
  durationSec: number;
  fps: GifUltraFps;
  dither: GifUltraDitherId;
  palette: GifUltraPaletteId;
  loopMode: GifUltraLoopMode;
  seamlessLoop: boolean;
}

const DEFAULT_PREFS: GifUltraPrefs = {
  format: '9:16',
  durationSec: 4,
  fps: 30,
  dither: 'floyd',
  palette: 'local',
  loopMode: 'loop',
  seamlessLoop: true,
};

export function getGifUltraPrefs(): GifUltraPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw) as Partial<GifUltraPrefs>;
    const format: GifUltraFormatId = p.format === '16:9' ? '16:9' : '9:16';
    const durationSec = Math.max(
      GIF_ULTRA_DURATION_MIN,
      Math.min(GIF_ULTRA_DURATION_MAX, Number(p.durationSec) || DEFAULT_PREFS.durationSec)
    );
    const fps: GifUltraFps = GIF_ULTRA_FPS_OPTIONS.includes(p.fps as GifUltraFps)
      ? (p.fps as GifUltraFps)
      : DEFAULT_PREFS.fps;
    const dither: GifUltraDitherId =
      p.dither === 'bayer8' || p.dither === 'atkinson' ? p.dither : 'floyd';
    const palette: GifUltraPaletteId = p.palette === 'global' ? 'global' : 'local';
    const loopMode: GifUltraLoopMode = p.loopMode === 'pingpong' ? 'pingpong' : 'loop';
    return {
      format,
      durationSec: Math.round(durationSec * 2) / 2,
      fps,
      dither,
      palette,
      loopMode,
      seamlessLoop: p.seamlessLoop !== false,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function setGifUltraPrefs(patch: Partial<GifUltraPrefs>): GifUltraPrefs {
  const next = { ...getGifUltraPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function estimateGifFrames(durationSec: number, fps: GifUltraFps): {
  requested: number;
  gifPacked: number;
  capped: boolean;
  estBytes: number;
} {
  const requested = Math.max(2, Math.round(durationSec * fps));
  const capped = requested > MAX_SAFE_GIF_FRAMES;
  const gifPacked = capped ? MAX_SAFE_GIF_FRAMES : requested;
  // Approximate compressed 1080p GIF bytes (~220–420 KB/frame depending on dither & palette)
  const estBytes = Math.round(gifPacked * 240 * 1024);
  return { requested, gifPacked, capped, estBytes };
}

export function createInitialGifUltraMeta(prompt: string, prefs: GifUltraPrefs, hasRefImage = false): GifUltraMeta {
  const fmt = GIF_ULTRA_FORMATS[prefs.format];
  const { gifPacked } = estimateGifFrames(prefs.durationSec, prefs.fps);
  return {
    prompt,
    format: prefs.format,
    width: fmt.width,
    height: fmt.height,
    durationSec: prefs.durationSec,
    fps: prefs.fps,
    dither: prefs.dither,
    palette: prefs.palette,
    loopMode: prefs.loopMode,
    seamlessLoop: prefs.seamlessLoop,
    status: 'directing',
    stageLabel: 'Directing 1080p scene lighting & motion…',
    progress: 6,
    frameCount: gifPacked,
    renderedFrames: 0,
    fileSizeBytes: 0,
    effectiveGifFps: prefs.fps === 120 ? 100 : prefs.fps,
    elapsedMs: 0,
    scene: null,
    hasRefImage,
  };
}

export function mountGifUltraControlStrip(host: HTMLElement, onChange?: (p: GifUltraPrefs) => void): void {
  host.innerHTML = '';
  const strip = mk('div', 'gu-strip');

  const render = () => {
    const p = getGifUltraPrefs();
    const fmt = GIF_ULTRA_FORMATS[p.format];
    const est = estimateGifFrames(p.durationSec, p.fps);
    strip.innerHTML = '';

    // Row 1: Format (strictly 9:16 1080p & 16:9 1080p) + FPS (24/30/60/120)
    const row1 = mk('div', 'gu-strip-row');

    const fmtGrp = mk('div', 'gu-seg');
    for (const fid of GIF_ULTRA_FORMAT_ORDER) {
      const f = GIF_ULTRA_FORMATS[fid];
      const b = mk('button', 'gu-seg-btn' + (p.format === fid ? ' active' : ''), `${f.shortLabel} · ${f.subLabel}`) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => {
        const next = setGifUltraPrefs({ format: fid });
        render();
        onChange?.(next);
      };
      fmtGrp.append(b);
    }

    const fpsGrp = mk('div', 'gu-seg');
    for (const fpsVal of GIF_ULTRA_FPS_OPTIONS) {
      const b = mk('button', 'gu-seg-btn' + (p.fps === fpsVal ? ' active' : ''), `${fpsVal} fps`) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => {
        const next = setGifUltraPrefs({ fps: fpsVal });
        render();
        onChange?.(next);
      };
      fpsGrp.append(b);
    }

    row1.append(fmtGrp, fpsGrp);

    // Row 2: Duration slider (0.5s – 20s) + quick presets
    const row2 = mk('div', 'gu-strip-row gu-dur-row');
    const durLbl = mk('span', 'gu-lbl', 'Length');
    const slider = mk('input', 'gu-slider') as HTMLInputElement;
    slider.type = 'range';
    slider.min = String(GIF_ULTRA_DURATION_MIN);
    slider.max = String(GIF_ULTRA_DURATION_MAX);
    slider.step = '0.5';
    slider.value = String(p.durationSec);
    const durVal = mk('span', 'gu-val-tab', `${p.durationSec.toFixed(1)}s`);
    slider.oninput = () => {
      const val = Math.round(Number(slider.value) * 2) / 2;
      durVal.textContent = `${val.toFixed(1)}s`;
      const cur = setGifUltraPrefs({ durationSec: val });
      updateReadout(cur);
      onChange?.(cur);
    };
    const presets = mk('div', 'gu-presets');
    for (const sec of GIF_ULTRA_DURATION_PRESETS) {
      const chip = mk('button', 'gu-preset-btn' + (Math.abs(p.durationSec - sec) < 0.01 ? ' active' : ''), `${sec}s`) as HTMLButtonElement;
      chip.type = 'button';
      chip.onclick = () => {
        const next = setGifUltraPrefs({ durationSec: sec });
        render();
        onChange?.(next);
      };
      presets.append(chip);
    }
    row2.append(durLbl, slider, durVal, presets);

    // Row 3: Dither + Palette + Loop + Readout
    const row3 = mk('div', 'gu-strip-row gu-opts-row');
    const ditherSel = mk('select', 'gu-sel') as HTMLSelectElement;
    ditherSel.title = 'Dithering algorithm';
    for (const d of GIF_ULTRA_DITHER_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = `Dither: ${d.label}`;
      if (p.dither === d.id) opt.selected = true;
      ditherSel.append(opt);
    }
    ditherSel.onchange = () => {
      const next = setGifUltraPrefs({ dither: ditherSel.value as GifUltraDitherId });
      updateReadout(next);
      onChange?.(next);
    };

    const palSel = mk('select', 'gu-sel') as HTMLSelectElement;
    palSel.title = '256-color palette strategy';
    for (const pl of GIF_ULTRA_PALETTE_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = pl.id;
      opt.textContent = pl.label;
      if (p.palette === pl.id) opt.selected = true;
      palSel.append(opt);
    }
    palSel.onchange = () => {
      const next = setGifUltraPrefs({ palette: palSel.value as GifUltraPaletteId });
      updateReadout(next);
      onChange?.(next);
    };

    const loopBtn = mk('button', 'gu-seg-btn' + (p.seamlessLoop ? ' active' : ''), p.seamlessLoop ? 'Seamless Loop: On' : 'Seamless Loop: Off') as HTMLButtonElement;
    loopBtn.type = 'button';
    loopBtn.onclick = () => {
      const next = setGifUltraPrefs({ seamlessLoop: !p.seamlessLoop });
      render();
      onChange?.(next);
    };

    const readout = mk('span', 'gu-readout');
    const updateReadout = (cur: GifUltraPrefs) => {
      const cf = GIF_ULTRA_FORMATS[cur.format];
      const ce = estimateGifFrames(cur.durationSec, cur.fps);
      const fpsNote = cur.fps >= 60 ? ` · GIF spec max ${cur.fps === 120 ? '100' : '60'} fps (WebM keeps ${cur.fps} fps)` : '';
      const capNote = ce.capped ? ` · Packed ${ce.gifPacked}/${ce.requested} frames for safe RAM` : ` · ${ce.gifPacked} frames`;
      readout.textContent = `${cf.width}×${cf.height} · ${cur.durationSec.toFixed(1)}s · ${cur.fps} fps${capNote} · ~${formatBytes(ce.estBytes)}${fpsNote}`;
      readout.classList.toggle('warn', ce.capped || cur.fps >= 60);
    };
    updateReadout(p);

    row3.append(ditherSel, palSel, loopBtn);
    strip.append(row1, row2, row3, readout);
    void fmt;
    void est;
  };

  render();
  host.append(strip);
}

const activeWorkers = new WeakMap<GifUltraMeta, Worker>();
const activeRefImgs = new WeakMap<GifUltraMeta, HTMLImageElement | null>();

export function cancelGifUltraJob(meta: GifUltraMeta): void {
  const w = activeWorkers.get(meta);
  if (w) {
    try {
      w.terminate();
    } catch {
      // ignore
    }
    activeWorkers.delete(meta);
  }
  if (meta.status === 'directing' || meta.status === 'rendering' || meta.status === 'encoding') {
    meta.status = 'cancelled';
    meta.stageLabel = 'Cancelled';
  }
}

async function loadImageEl(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function buildPosterThumbnail(srcCanvas: HTMLCanvasElement, w: number, h: number): string {
  try {
    const ratio = w / h;
    const tw = ratio >= 1 ? 320 : 180;
    const th = Math.round(tw / ratio);
    const cv = document.createElement('canvas');
    cv.width = tw;
    cv.height = th;
    const ctx = cv.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(srcCanvas, 0, 0, tw, th);
    return cv.toDataURL('image/jpeg', 0.8);
  } catch {
    return '';
  }
}

function pickGlobalPaletteSeed(
  scene: GifUltraSceneSpec,
  width: number,
  height: number,
  loopMode: GifUltraLoopMode,
  seamlessLoop: boolean,
  refImg?: HTMLImageElement | null
): ArrayBuffer {
  // Sample 4 evenly spaced frames into a compact 2x2 montage for a balanced temporal global palette
  const sw = Math.round(width / 4);
  const sh = Math.round(height / 4);
  const montage = document.createElement('canvas');
  montage.width = sw * 2;
  montage.height = sh * 2;
  const mctx = montage.getContext('2d');
  const frameCv = document.createElement('canvas');
  frameCv.width = width;
  frameCv.height = height;
  const fctx = frameCv.getContext('2d');
  if (mctx && fctx) {
    const samples = [0, 1, 2, 3];
    for (let i = 0; i < samples.length; i++) {
      renderGifUltraFrame(fctx, scene, width, height, i, 4, loopMode, seamlessLoop, refImg);
      const gx = (i % 2) * sw;
      const gy = Math.floor(i / 2) * sh;
      mctx.drawImage(frameCv, gx, gy, sw, sh);
    }
    const data = mctx.getImageData(0, 0, montage.width, montage.height);
    return data.data.buffer.slice(0);
  }
  return new Uint8ClampedArray(16).buffer;
}

export async function encodeGifFromScene(
  meta: GifUltraMeta,
  onUpdate: () => void,
  signal?: AbortSignal
): Promise<void> {
  if (!meta.scene) return;
  const scene = meta.scene;
  const t0 = performance.now();
  const est = estimateGifFrames(meta.durationSec, meta.fps);
  const totalFrames = est.gifPacked;
  meta.frameCount = totalFrames;
  meta.renderedFrames = 0;
  meta.status = 'rendering';
  meta.stageLabel = `Rendering & dithering ${meta.width}×${meta.height} (${meta.dither})…`;
  meta.progress = 14;
  onUpdate();

  const refImg = activeRefImgs.get(meta) || null;
  const cv = document.createElement('canvas');
  cv.width = meta.width;
  cv.height = meta.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    meta.status = 'error';
    meta.error = 'Unable to create 1080p Canvas 2D context.';
    onUpdate();
    return;
  }

  // Generate crisp poster thumbnail on frame 0
  renderGifUltraFrame(ctx, scene, meta.width, meta.height, 0, totalFrames, meta.loopMode, meta.seamlessLoop, refImg);
  meta.posterUrl = buildPosterThumbnail(cv, meta.width, meta.height);

  // Terminate any prior worker on this card
  const prevW = activeWorkers.get(meta);
  if (prevW) {
    try {
      prevW.terminate();
    } catch {
      // ignore
    }
  }

  const worker = new Worker(new URL('./gifUltraWorker.ts', import.meta.url), { type: 'module' });
  activeWorkers.set(meta, worker);

  const onAbort = () => {
    cancelGifUltraJob(meta);
    onUpdate();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  await new Promise<void>((resolve, reject) => {
    let finished = false;
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
      if (activeWorkers.get(meta) === worker) activeWorkers.delete(meta);
    };

    worker.onerror = (ev) => {
      if (finished) return;
      finished = true;
      cleanup();
      worker.terminate();
      reject(new Error(ev.message || 'GIF encoder worker crashed.'));
    };

    worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as
        | { type: 'progress'; frameIndex: number; totalFrames: number }
        | { type: 'done'; buffer: ArrayBuffer; byteLength: number; effectiveFps: number }
        | { type: 'error'; message: string };
      if (finished) return;
      if (msg.type === 'progress') {
        meta.renderedFrames = msg.frameIndex;
        meta.progress = Math.min(96, Math.round(14 + (msg.frameIndex / msg.totalFrames) * 82));
        meta.stageLabel = `Encoding frame ${msg.frameIndex} / ${msg.totalFrames} · ${meta.dither}`;
        if (msg.frameIndex === msg.totalFrames) meta.status = 'encoding';
        onUpdate();
      } else if (msg.type === 'done') {
        finished = true;
        cleanup();
        worker.terminate();
        if (meta.gifUrl && meta.gifUrl.startsWith('blob:')) URL.revokeObjectURL(meta.gifUrl);
        const blob = new Blob([msg.buffer], { type: 'image/gif' });
        meta.gifUrl = URL.createObjectURL(blob);
        meta.fileSizeBytes = msg.byteLength;
        meta.effectiveGifFps = msg.effectiveFps;
        meta.elapsedMs += Math.round(performance.now() - t0);
        meta.progress = 100;
        meta.status = 'ready';
        meta.stageLabel = '1080p GIF ready';
        onUpdate();
        resolve();
      } else if (msg.type === 'error') {
        finished = true;
        cleanup();
        worker.terminate();
        reject(new Error(msg.message));
      }
    };

    let seedBuf: ArrayBuffer | undefined;
    if (meta.palette === 'global') {
      seedBuf = pickGlobalPaletteSeed(scene, meta.width, meta.height, meta.loopMode, meta.seamlessLoop, refImg);
    }

    worker.postMessage(
      {
        type: 'init',
        width: meta.width,
        height: meta.height,
        totalFrames,
        fps: meta.fps,
        dither: meta.dither,
        palette: meta.palette,
        globalPaletteSeed: seedBuf,
      },
      seedBuf ? [seedBuf] : []
    );

    // Pump frames asynchronously yielding to the browser event loop so UI stays 60fps responsive!
    let idx = 0;
    const pumpNext = () => {
      if (finished || meta.status === 'cancelled' || signal?.aborted) return;
      if (idx >= totalFrames) {
        meta.status = 'encoding';
        meta.stageLabel = 'Packing binary GIF89a loop…';
        onUpdate();
        worker.postMessage({ type: 'finish' });
        return;
      }
      renderGifUltraFrame(ctx, scene, meta.width, meta.height, idx, totalFrames, meta.loopMode, meta.seamlessLoop, refImg);
      const imgData = ctx.getImageData(0, 0, meta.width, meta.height);
      const buf = imgData.data.buffer;
      worker.postMessage({ type: 'frame', frameIndex: idx, buffer: buf }, [buf]);
      idx++;
      // Yield 0–4ms to keep chat smooth while streaming frames
      setTimeout(pumpNext, 0);
    };
    pumpNext();
  }).catch((err) => {
    if (meta.status !== 'cancelled') {
      meta.status = 'error';
      meta.error = err instanceof Error ? err.message : 'GIF encoding failed.';
      onUpdate();
    }
  });
}

export async function runGifUltraPipeline(
  meta: GifUltraMeta,
  refImage: { data: string; mimeType: string } | null,
  signal: AbortSignal,
  onUpdate: () => void
): Promise<void> {
  const tStart = performance.now();
  meta.status = 'directing';
  meta.stageLabel = 'Directing 1080p scene lighting & motion…';
  meta.progress = 8;
  meta.error = undefined;
  onUpdate();

  if (refImage?.data) {
    const imgEl = await loadImageEl(`data:${refImage.mimeType};base64,${refImage.data}`);
    activeRefImgs.set(meta, imgEl);
  } else {
    activeRefImgs.set(meta, null);
  }

  try {
    const resp = await fetch('/api/gif-ultra/direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        prompt: meta.prompt,
        format: meta.format,
        durationSec: meta.durationSec,
        fps: meta.fps,
        dither: meta.dither,
        referenceImage: refImage || undefined,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; scene?: GifUltraSceneSpec; error?: string };
    if (!resp.ok || !data.scene) {
      throw new Error(data.error || `Scene direction failed (HTTP ${resp.status}).`);
    }
    meta.scene = data.scene;
    meta.elapsedMs = Math.round(performance.now() - tStart);
    await encodeGifFromScene(meta, onUpdate, signal);
  } catch (err) {
    if (signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
      meta.status = 'cancelled';
      meta.stageLabel = 'Cancelled';
      onUpdate();
      return;
    }
    meta.status = 'error';
    meta.error = err instanceof Error ? err.message : 'Unable to generate 1080p GIF.';
    meta.elapsedMs = Math.round(performance.now() - tStart);
    onUpdate();
  }
}

export async function exportGifUltraWebm(
  meta: GifUltraMeta,
  onStatus: (label: string) => void
): Promise<void> {
  if (!meta.scene) return;
  if (typeof MediaRecorder === 'undefined') {
    onStatus('WebM recording is not supported in this browser.');
    return;
  }
  const cv = document.createElement('canvas');
  cv.width = meta.width;
  cv.height = meta.height;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const refImg = activeRefImgs.get(meta) || null;
  const streamFps = Math.min(60, meta.fps);
  const stream = cv.captureStream(streamFps);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14_000_000 });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const totalFrames = Math.max(12, Math.round(meta.durationSec * streamFps));
  onStatus(`Recording ${meta.width}×${meta.height} WebM (${streamFps} fps)…`);
  rec.start();

  const donePromise = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  const frameIntervalMs = 1000 / streamFps;
  for (let i = 0; i < totalFrames; i++) {
    renderGifUltraFrame(ctx, meta.scene, meta.width, meta.height, i, totalFrames, meta.loopMode, meta.seamlessLoop, refImg);
    if (i % 15 === 0) onStatus(`Recording WebM frame ${i + 1} / ${totalFrames}…`);
    await new Promise((r) => setTimeout(r, frameIntervalMs));
  }
  rec.stop();
  const blob = await donePromise;
  if (meta.webmUrl && meta.webmUrl.startsWith('blob:')) URL.revokeObjectURL(meta.webmUrl);
  meta.webmUrl = URL.createObjectURL(blob);

  const slug = meta.prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'gif-ultra';
  const a = document.createElement('a');
  a.href = meta.webmUrl;
  a.download = `${slug}-${meta.format.replace(':', 'x')}-1080p-${meta.durationSec}s-${meta.fps}fps.webm`;
  document.body.append(a);
  a.click();
  a.remove();
  onStatus(`Downloaded WebM (${formatBytes(blob.size)})`);
}

function triggerGifDownload(meta: GifUltraMeta): void {
  if (!meta.gifUrl) return;
  const slug = meta.prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'gif-ultra';
  const a = document.createElement('a');
  a.href = meta.gifUrl;
  a.download = `${slug}-${meta.format.replace(':', 'x')}-1080p-${meta.durationSec}s-${meta.fps}fps.gif`;
  document.body.append(a);
  a.click();
  a.remove();
}

export function renderGifUltraCard(
  msg: ChatMessage,
  opts: {
    onCancel?: () => void;
    onRetry?: () => void;
    onRefresh?: () => void;
  }
): HTMLElement {
  const meta = msg.gifUltraMeta!;
  const card = mk('div', 'gu-card');

  // Header
  const hdr = mk('div', 'gu-card-hdr');
  const titleWrap = mk('div', 'gu-card-title-wrap');
  const title = mk('div', 'gu-card-title', meta.scene?.title || 'GIF Ultra 1080p');
  const subParts = [
    `${meta.width}×${meta.height} (${meta.format})`,
    `${meta.durationSec.toFixed(1)}s`,
    `${meta.fps} fps`,
    meta.frameCount ? `${meta.frameCount} frames` : '',
    meta.fileSizeBytes > 0 ? formatBytes(meta.fileSizeBytes) : '',
    meta.scene?.modelUsed ? `Directed by ${meta.scene.modelUsed}` : '',
  ].filter(Boolean);
  const sub = mk('div', 'gu-card-sub', subParts.join(' · '));
  titleWrap.append(title, sub);
  hdr.append(titleWrap);

  if (meta.status === 'directing' || meta.status === 'rendering' || meta.status === 'encoding') {
    const cancelBtn = mk('button', 'gu-act-btn', 'Cancel') as HTMLButtonElement;
    cancelBtn.type = 'button';
    cancelBtn.onclick = () => {
      cancelGifUltraJob(meta);
      opts.onCancel?.();
    };
    hdr.append(cancelBtn);
  }
  card.append(hdr);

  // Active Progress
  if (meta.status === 'directing' || meta.status === 'rendering' || meta.status === 'encoding') {
    const progWrap = mk('div', 'gu-prog-wrap');
    const progLbl = mk('div', 'gu-prog-lbl');
    progLbl.append(mk('span', '', meta.stageLabel), mk('span', 'gu-val-tab', `${meta.progress}%`));
    const bar = mk('div', 'gu-prog-bar');
    const fill = mk('div', 'gu-prog-fill');
    fill.style.width = `${meta.progress}%`;
    bar.append(fill);
    progWrap.append(progLbl, bar);
    card.append(progWrap);
  }

  // Error or Cancelled State
  if (meta.status === 'error' || meta.status === 'cancelled') {
    const errBox = mk('div', 'gu-error-box');
    errBox.append(
      mk('div', 'gu-error-text', meta.status === 'cancelled' ? 'Generation cancelled.' : meta.error || 'Generation failed.')
    );
    if (opts.onRetry) {
      const retryBtn = mk('button', 'gu-act-btn primary', 'Retry') as HTMLButtonElement;
      retryBtn.type = 'button';
      retryBtn.onclick = () => opts.onRetry?.();
      errBox.append(retryBtn);
    }
    card.append(errBox);
    return card;
  }

  // Preview Stage (Live Canvas OR Encoded 1080p GIF + 100% Pixel Loupe)
  if (meta.scene) {
    let viewMode: 'gif' | 'live' = meta.gifUrl ? 'gif' : 'live';
    let playing = true;
    let loupeOn = false;
    let curFrame = 0;
    let rafId = 0;
    const totalFrames = Math.max(1, meta.frameCount || Math.round(meta.durationSec * meta.fps));
    const refImg = activeRefImgs.get(meta) || null;

    const stage = mk('div', 'gu-stage ' + (meta.format === '9:16' ? 'portrait' : 'landscape'));
    const liveCv = mk('canvas', 'gu-canvas') as HTMLCanvasElement;
    liveCv.width = meta.width;
    liveCv.height = meta.height;
    const gifImg = mk('img', 'gu-gif-img') as HTMLImageElement;
    gifImg.alt = meta.prompt;
    gifImg.referrerPolicy = 'no-referrer';
    if (meta.gifUrl) gifImg.src = meta.gifUrl;

    const loupeCv = mk('canvas', 'gu-loupe') as HTMLCanvasElement;
    loupeCv.width = 160;
    loupeCv.height = 160;
    loupeCv.style.display = 'none';

    const syncVisibility = () => {
      const showGif = viewMode === 'gif' && Boolean(meta.gifUrl);
      gifImg.style.display = showGif ? 'block' : 'none';
      liveCv.style.display = showGif ? 'none' : 'block';
    };
    syncVisibility();

    stage.append(liveCv, gifImg, loupeCv);
    card.append(stage);

    const drawCurFrame = (idx: number) => {
      const ctx = liveCv.getContext('2d');
      if (!ctx || !meta.scene) return;
      renderGifUltraFrame(ctx, meta.scene, meta.width, meta.height, idx, totalFrames, meta.loopMode, meta.seamlessLoop, refImg);
    };
    drawCurFrame(0);

    // 100% unscaled pixel loupe on hover / pointer move
    const updateLoupe = (ev: PointerEvent) => {
      if (!loupeOn) return;
      const rect = stage.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      const sx = Math.max(0, Math.min(meta.width - 160, Math.round(nx * meta.width - 80)));
      const sy = Math.max(0, Math.min(meta.height - 160, Math.round(ny * meta.height - 80)));
      const lctx = loupeCv.getContext('2d');
      if (lctx) {
        lctx.imageSmoothingEnabled = false;
        lctx.clearRect(0, 0, 160, 160);
        if (viewMode === 'gif' && meta.gifUrl && gifImg.complete && gifImg.naturalWidth > 0) {
          lctx.drawImage(gifImg, sx, sy, 160, 160, 0, 0, 160, 160);
        } else {
          lctx.drawImage(liveCv, sx, sy, 160, 160, 0, 0, 160, 160);
        }
      }
      loupeCv.style.display = 'block';
      loupeCv.style.left = `${Math.max(8, Math.min(rect.width - 168, ev.clientX - rect.left - 80))}px`;
      loupeCv.style.top = `${Math.max(8, Math.min(rect.height - 168, ev.clientY - rect.top - 80))}px`;
    };
    stage.addEventListener('pointermove', updateLoupe);
    stage.addEventListener('pointerleave', () => {
      loupeCv.style.display = 'none';
    });

    // Transport & view controls
    const transport = mk('div', 'gu-transport');
    const playBtn = mk('button', 'gu-act-btn', 'Pause') as HTMLButtonElement;
    playBtn.type = 'button';
    const scrubber = mk('input', 'gu-scrubber') as HTMLInputElement;
    scrubber.type = 'range';
    scrubber.min = '0';
    scrubber.max = String(Math.max(0, totalFrames - 1));
    scrubber.value = '0';
    const frameReadout = mk('span', 'gu-val-tab', `Frame 1 / ${totalFrames}`);

    playBtn.onclick = () => {
      playing = !playing;
      playBtn.textContent = playing ? 'Pause' : 'Play';
      if (!playing && viewMode === 'gif') {
        viewMode = 'live';
        syncVisibility();
        viewToggle.textContent = 'Show Encoded GIF';
      }
      if (playing) tick();
    };
    scrubber.oninput = () => {
      playing = false;
      playBtn.textContent = 'Play';
      viewMode = 'live';
      syncVisibility();
      if (meta.gifUrl) viewToggle.textContent = 'Show Encoded GIF';
      curFrame = Number(scrubber.value) || 0;
      frameReadout.textContent = `Frame ${curFrame + 1} / ${totalFrames}`;
      drawCurFrame(curFrame);
    };

    const viewToggle = mk('button', 'gu-act-btn', meta.gifUrl ? 'Show Live 24-bit' : 'Live 24-bit') as HTMLButtonElement;
    viewToggle.type = 'button';
    if (!meta.gifUrl) viewToggle.disabled = true;
    viewToggle.onclick = () => {
      if (!meta.gifUrl) return;
      viewMode = viewMode === 'gif' ? 'live' : 'gif';
      syncVisibility();
      viewToggle.textContent = viewMode === 'gif' ? 'Show Live 24-bit' : 'Show Encoded GIF';
    };

    const loupeBtn = mk('button', 'gu-act-btn', '100% Loupe') as HTMLButtonElement;
    loupeBtn.type = 'button';
    loupeBtn.onclick = () => {
      loupeOn = !loupeOn;
      loupeBtn.classList.toggle('active', loupeOn);
      if (!loupeOn) loupeCv.style.display = 'none';
    };

    transport.append(playBtn, scrubber, frameReadout, viewToggle, loupeBtn);
    card.append(transport);

    let lastStep = performance.now();
    const frameMs = 1000 / Math.min(60, meta.fps);
    const tick = () => {
      if (!card.isConnected && curFrame > 1) {
        cancelAnimationFrame(rafId);
        return;
      }
      if (!playing) return;
      const now = performance.now();
      if (viewMode === 'live' && now - lastStep >= frameMs) {
        lastStep = now;
        curFrame = (curFrame + 1) % totalFrames;
        scrubber.value = String(curFrame);
        frameReadout.textContent = `Frame ${curFrame + 1} / ${totalFrames}`;
        drawCurFrame(curFrame);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    // Director note
    if (meta.scene.directorNote) {
      const note = mk('div', 'gu-note', meta.scene.directorNote);
      card.append(note);
    }

    // Re-encode & Export bar (when ready)
    if (meta.status === 'ready') {
      const actions = mk('div', 'gu-actions');

      const ditherSel = mk('select', 'gu-sel') as HTMLSelectElement;
      for (const d of GIF_ULTRA_DITHER_OPTIONS) {
        const o = document.createElement('option');
        o.value = d.id;
        o.textContent = d.label;
        if (meta.dither === d.id) o.selected = true;
        ditherSel.append(o);
      }

      const palSel = mk('select', 'gu-sel') as HTMLSelectElement;
      for (const pl of GIF_ULTRA_PALETTE_OPTIONS) {
        const o = document.createElement('option');
        o.value = pl.id;
        o.textContent = pl.label;
        if (meta.palette === pl.id) o.selected = true;
        palSel.append(o);
      }

      const reBtn = mk('button', 'gu-act-btn', 'Re-encode GIF') as HTMLButtonElement;
      reBtn.type = 'button';
      reBtn.onclick = () => {
        meta.dither = ditherSel.value as GifUltraDitherId;
        meta.palette = palSel.value as GifUltraPaletteId;
        void encodeGifFromScene(meta, () => opts.onRefresh?.());
      };

      const dlGif = mk('button', 'gu-act-btn primary', `Download GIF (${formatBytes(meta.fileSizeBytes)})`) as HTMLButtonElement;
      dlGif.type = 'button';
      dlGif.onclick = () => triggerGifDownload(meta);

      const statusMsg = mk('span', 'gu-export-status');
      const dlWebm = mk('button', 'gu-act-btn', `Download WebM (${meta.fps >= 60 ? `${meta.fps} fps` : 'Smooth'})`) as HTMLButtonElement;
      dlWebm.type = 'button';
      dlWebm.onclick = () => {
        dlWebm.disabled = true;
        void exportGifUltraWebm(meta, (lbl) => {
          statusMsg.textContent = lbl;
        }).finally(() => {
          dlWebm.disabled = false;
        });
      };

      const fullBtn = mk('button', 'gu-act-btn', 'Fullscreen') as HTMLButtonElement;
      fullBtn.type = 'button';
      fullBtn.onclick = () => {
        const target = viewMode === 'gif' && meta.gifUrl ? gifImg : liveCv;
        if (target.requestFullscreen) {
          void target.requestFullscreen().catch(() => {});
        }
      };

      actions.append(ditherSel, palSel, reBtn, dlGif, dlWebm, fullBtn);
      card.append(actions);
      if (meta.fps >= 60) {
        const fpsHint = mk(
          'div',
          'gu-fps-note',
          `Encoded GIF packed at ${meta.effectiveGifFps} fps effective (GIF89a centisecond limit). Use Download WebM for buttery smooth ${Math.min(60, meta.fps)} fps video playback.`
        );
        card.append(fpsHint);
      }
      card.append(statusMsg);
    }
  }

  return card;
}
