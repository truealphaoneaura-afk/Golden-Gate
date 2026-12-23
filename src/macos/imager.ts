import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import {
  GIF_DEFAULT_DURATION_SEC,
  GIF_DURATION_PRESETS,
  GIF_MAX_DURATION_SEC,
  GIF_MIN_DURATION_SEC,
  GIF_PRESET_CONFIG,
  GIF_PRESET_ORDER,
  GIF_TIER_CONFIG,
  GIF_TIER_ORDER,
  GifBigResId,
  GifPresetId,
  GifTierId,
  IMAGE_ASPECT_CONFIG,
  IMAGE_ASPECT_ORDER,
  IMAGE_RESOLUTION_CONFIG,
  IMAGE_RESOLUTION_ORDER,
  IMAGE_TIER_CONFIG,
  IMAGE_TIER_ORDER,
  ImageAspectId,
  ImageOutputKind,
  ImageResolutionId,
  ImageTierId,
  clampGifDurationSec,
  computeGifDimensions,
  computeImageDimensions,
} from './constants';
import {
  ChatMessage,
  GeneratedImageItem,
  GeneratedImageMeta,
  isCodingModelSelected,
  isImageModelSelected,
  serverAiState,
  settings,
} from './state';
import { checkServerGeminiStatus } from './ai';
import { enterGameFullscreen, exitGameFullscreen, mk, toast, uid } from './utils';

export interface ImageStudioSelection {
  outputKind?: ImageOutputKind;
  gifTier?: GifTierId;
  gifBigRes?: GifBigResId;
  gifPreset?: GifPresetId;
  gifDurationSec?: number;
  mode: ImageTierId;
  resolution: ImageResolutionId;
  aspectRatio: ImageAspectId;
  width: number;
  height: number;
  nativeSize: '1K' | '2K' | '4K';
}

let lastGifDurationSec = GIF_DEFAULT_DURATION_SEC;
let lastGifTier: GifTierId = 'fast';
let lastGifBigRes: GifBigResId = '4k';

function formatDurationLabel(sec: number): string {
  return Number.isInteger(sec) ? `${sec}s` : `${sec.toFixed(1)}s`;
}

export interface ImageReferencePayload {
  dataUrl: string;
  mimeType: string;
  label?: string;
}

export const IMAGE_STARTER_PROMPTS: string[] = [
  'Cyberpunk Tokyo street in neon rain',
  'Golden Gate Bridge at bioluminescent sunset',
  'Cozy treehouse library in a misty redwood forest',
  'Retro sci-fi desert rover under twin moons',
  'Minimalist crystal terrarium on dark slate',
];

const IMAGE_INTENT_RE =
  /\b(generate|create|draw|paint|sketch|render|illustrate|design|make|animate)\s+(?:a|an|me|some)?\s*(?:image|picture|photo|illustration|artwork|painting|wallpaper|poster|banner|logo|icon|portrait|concept\s+art|scene|gif|animated\s+gif|animation)\b/i;

export function isImageQuery(raw: string): boolean {
  return IMAGE_INTENT_RE.test(String(raw || '').trim());
}

export function shouldPromptImageStudio(raw: string, hasImageRef = false): boolean {
  const q = String(raw || '').trim();
  if (!q) return false;
  if (isImageModelSelected()) return true;
  if (hasImageRef) return true;
  if (!isCodingModelSelected() && isImageQuery(q)) return true;
  return false;
}

export function mountImageStudioPrompt({
  host,
  query,
  compact = false,
  hasReferenceImage = false,
  initialOutputKind,
  initialGifTier,
  initialGifBigRes,
  initialGifDurationSec,
  initialMode,
  initialResolution,
  onPick,
  onCancel,
}: {
  host: HTMLElement;
  query: string;
  compact?: boolean;
  hasReferenceImage?: boolean;
  initialOutputKind?: ImageOutputKind;
  initialGifTier?: GifTierId;
  initialGifBigRes?: GifBigResId;
  initialGifDurationSec?: number;
  initialMode?: ImageTierId;
  initialResolution?: ImageResolutionId;
  onPick: (sel: ImageStudioSelection) => void;
  onCancel?: () => void;
}): void {
  type ChooserStep = 'format' | 'gif-tier' | 'gif-device' | 1 | 2 | 3;
  let step: ChooserStep =
    initialOutputKind === 'gif'
      ? 'gif-tier'
      : initialMode && initialResolution
      ? 3
      : initialMode
      ? 2
      : 'format';
  let chosenMode: ImageTierId = initialMode || 'draft';
  let chosenRes: ImageResolutionId = initialResolution || '1080p';
  let chosenGifTier: GifTierId = initialGifTier || lastGifTier;
  let chosenGifBigRes: GifBigResId = initialGifBigRes || lastGifBigRes;
  let chosenGifDuration: number = clampGifDurationSec(initialGifDurationSec ?? lastGifDurationSec);

  const card = mk('div', 'coder-tier-card image-studio-card' + (compact ? ' compact' : ''));
  host.innerHTML = '';
  host.appendChild(card);

  const renderStep = () => {
    card.innerHTML = '';

    const hdr = mk('div', 'coder-tier-hdr');
    const titleMap: Record<ChooserStep, string> = {
      format: '🎨 Image or Animated GIF?',
      'gif-tier': '🎞️ GIF Step 1 of 2 · Choose GIF Mode',
      'gif-device': '🎞️ GIF Step 2 of 2 · Length & Screen',
      1: '🎨 Step 1 of 3 · Choose Image Mode',
      2: '📐 Step 2 of 3 · Choose Resolution',
      3: '🖼️ Step 3 of 3 · Choose Aspect Ratio',
    };
    const title = mk('div', 'coder-tier-title', titleMap[step]);
    const qText = `${hasReferenceImage ? '[Editing] ' : ''}"${query.length > 68 ? query.slice(0, 68) + '…' : query}"`;
    const qPreview = mk('div', 'coder-tier-query', qText);
    hdr.append(title, qPreview);
    card.appendChild(hdr);

    if (step === 'gif-tier') {
      const crumb = mk('div', 'img-studio-crumb', '24 fps Full-Scene Animation · 0.5s–20s · Phone (9:16) or PC (16:9)');
      card.appendChild(crumb);
    } else if (step === 'gif-device') {
      const gtCfg = GIF_TIER_CONFIG[chosenGifTier];
      const resTxt = chosenGifTier === 'big' ? chosenGifBigRes.toUpperCase() : gtCfg.resLabel;
      const crumb = mk('div', 'img-studio-crumb', `${gtCfg.label} (${resTxt}) · 24 fps Full-Scene Loop`);
      card.appendChild(crumb);
    } else if (typeof step === 'number' && step > 1) {
      const crumb = mk('div', 'img-studio-crumb');
      const modeLabel = IMAGE_TIER_CONFIG[chosenMode].label;
      const parts = [modeLabel];
      if (step === 3) parts.push(IMAGE_RESOLUTION_CONFIG[chosenRes].label);
      crumb.textContent = parts.join(' · ');
      card.appendChild(crumb);
    }

    if (step === 'format') {
      const grid = mk('div', 'coder-tier-grid');

      const imgBtn = mk('button', 'coder-tier-opt deep');
      imgBtn.type = 'button';
      const imgTop = mk('div', 'coder-tier-opt-top');
      imgTop.append(mk('span', 'coder-tier-badge', '1 · 2 · 3 Modes'), mk('span', 'coder-tier-time', '360p – 8K'));
      imgBtn.append(
        imgTop,
        mk('div', 'coder-tier-opt-name', '🖼️ Still Image'),
        mk('div', 'coder-tier-opt-desc', 'Pick Draft, 2-Image Compare, or Ultra quality across all resolutions & aspects.')
      );
      imgBtn.onclick = () => {
        step = 1;
        renderStep();
      };

      const gifBtn = mk('button', 'coder-tier-opt quick');
      gifBtn.type = 'button';
      const gifTop = mk('div', 'coder-tier-opt-top');
      gifTop.append(mk('span', 'coder-tier-badge', '1 · 2 · 3 Modes'), mk('span', 'coder-tier-time', '720p · 1440p · 4K/8K'));
      gifBtn.append(
        gifTop,
        mk('div', 'coder-tier-opt-name', '🎞️ Animated GIF'),
        mk(
          'div',
          'coder-tier-opt-desc',
          '24 fps loop (0.5s–20s): 1 Fast 720p, 2 HD 1440p Studio, or 3 Big Project (~5m) at 4K/8K.'
        )
      );
      gifBtn.onclick = () => {
        step = 'gif-tier';
        renderStep();
      };

      grid.append(imgBtn, gifBtn);
      card.appendChild(grid);
    } else if (step === 'gif-tier') {
      const grid = mk('div', 'coder-tier-grid');
      GIF_TIER_ORDER.forEach((tid) => {
        const cfg = GIF_TIER_CONFIG[tid];
        const toneCls = tid === 'fast' ? 'quick' : tid === 'hd' ? 'deep' : 'openworld';
        const btn = mk('button', `coder-tier-opt ${toneCls}`);
        btn.type = 'button';
        const top = mk('div', 'coder-tier-opt-top');
        top.append(mk('span', 'coder-tier-badge', cfg.badge), mk('span', 'coder-tier-time', cfg.durationLabel));
        const lbl = mk('div', 'coder-tier-opt-name', `${cfg.label} (${cfg.resLabel})`);
        const desc = mk('div', 'coder-tier-opt-desc', cfg.desc);
        btn.append(top, lbl, desc);
        btn.onclick = () => {
          chosenGifTier = tid;
          lastGifTier = tid;
          step = 'gif-device';
          renderStep();
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    } else if (step === 'gif-device') {
      if (chosenGifTier === 'big') {
        const resBox = mk('div', 'gif-res-box');
        const resLbl = mk('div', 'gif-len-lbl', '🎬 Big Project Resolution (4K / 8K Option)');
        const resRow = mk('div', 'gif-res-toggle');
        (['4k', '8k'] as GifBigResId[]).forEach((rid) => {
          const btn = mk('button', 'gif-res-btn' + (chosenGifBigRes === rid ? ' active' : '')) as HTMLButtonElement;
          btn.type = 'button';
          btn.append(
            mk('div', 'gif-res-title', rid === '4k' ? '4K Cinema' : '8K Master'),
            mk('div', 'gif-res-sub', rid === '4k' ? '2160p · Full 4K GIF + PNG' : '4320p · 8K Master PNG + GIF')
          );
          btn.onclick = () => {
            chosenGifBigRes = rid;
            lastGifBigRes = rid;
            renderStep();
          };
          resRow.appendChild(btn);
        });
        resBox.append(resLbl, resRow);
        card.appendChild(resBox);
      }

      const lenBox = mk('div', 'gif-len-box');
      const lenHdr = mk('div', 'gif-len-hdr');
      const lenLbl = mk('span', 'gif-len-lbl', '⏱️ GIF Loop Length (0.5s – 20s)');
      const lenVal = mk('span', 'gif-len-val', formatDurationLabel(chosenGifDuration));
      lenHdr.append(lenLbl, lenVal);

      const slider = mk('input', 'gif-len-slider') as HTMLInputElement;
      slider.type = 'range';
      slider.min = String(GIF_MIN_DURATION_SEC);
      slider.max = String(GIF_MAX_DURATION_SEC);
      slider.step = '0.5';
      slider.value = String(chosenGifDuration);

      const presetRow = mk('div', 'gif-len-presets');
      const presetBtns: Array<{ sec: number; btn: HTMLButtonElement }> = [];
      const syncLenUI = (nextSec: number) => {
        chosenGifDuration = clampGifDurationSec(nextSec);
        lastGifDurationSec = chosenGifDuration;
        slider.value = String(chosenGifDuration);
        lenVal.textContent = formatDurationLabel(chosenGifDuration);
        presetBtns.forEach(({ sec, btn }) => btn.classList.toggle('active', Math.abs(sec - chosenGifDuration) < 0.01));
      };

      slider.oninput = () => syncLenUI(parseFloat(slider.value));

      GIF_DURATION_PRESETS.forEach((sec) => {
        const chip = mk('button', 'gif-len-chip', formatDurationLabel(sec)) as HTMLButtonElement;
        chip.type = 'button';
        chip.onclick = () => syncLenUI(sec);
        presetBtns.push({ sec, btn: chip });
        presetRow.appendChild(chip);
      });
      syncLenUI(chosenGifDuration);

      lenBox.append(lenHdr, slider, presetRow);
      card.appendChild(lenBox);

      const activeBigRes: GifBigResId = chosenGifTier === 'big' ? chosenGifBigRes : '4k';
      const grid = mk('div', 'img-aspect-grid gif-device-grid');
      GIF_PRESET_ORDER.forEach((pid) => {
        const cfg = GIF_PRESET_CONFIG[pid];
        const dims = computeGifDimensions(chosenGifTier, pid, activeBigRes);
        const btn = mk('button', 'img-aspect-btn gif-preset-btn');
        btn.type = 'button';

        const frameBox = mk('div', 'img-aspect-wire-wrap');
        const wire = mk('div', 'img-aspect-wire');
        if (pid === 'phone') {
          wire.style.width = '14px';
          wire.style.height = '24px';
        } else {
          wire.style.width = '26px';
          wire.style.height = '15px';
        }
        frameBox.appendChild(wire);

        const lbl = mk('div', 'img-aspect-lbl', pid === 'phone' ? '📱 Phone' : '🖥️ PC Monitor');
        const name = mk('div', 'img-aspect-name', `${cfg.subLabel} · ${dims.resLabel}`);
        const px = mk('div', 'img-aspect-px', `${dims.width} × ${dims.height}`);
        btn.append(frameBox, lbl, name, px);

        btn.onclick = () => {
          lastGifDurationSec = chosenGifDuration;
          lastGifTier = chosenGifTier;
          if (chosenGifTier === 'big') lastGifBigRes = chosenGifBigRes;
          onPick({
            outputKind: 'gif',
            gifTier: chosenGifTier,
            gifBigRes: chosenGifTier === 'big' ? chosenGifBigRes : undefined,
            gifPreset: pid,
            gifDurationSec: chosenGifDuration,
            mode: chosenGifTier === 'fast' ? 'draft' : 'ultra',
            resolution: dims.resolutionId,
            aspectRatio: cfg.aspectRatio,
            width: dims.width,
            height: dims.height,
            nativeSize: dims.nativeSize,
          });
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    } else if (step === 1) {
      const grid = mk('div', 'coder-tier-grid');
      IMAGE_TIER_ORDER.forEach((id) => {
        const cfg = IMAGE_TIER_CONFIG[id];
        const toneCls = id === 'draft' ? 'quick' : id === 'compare' ? 'deep' : 'openworld';
        const btn = mk('button', `coder-tier-opt ${toneCls}`);
        btn.type = 'button';
        const top = mk('div', 'coder-tier-opt-top');
        top.append(mk('span', 'coder-tier-badge', cfg.badge), mk('span', 'coder-tier-time', cfg.durationLabel));
        const lbl = mk('div', 'coder-tier-opt-name', cfg.label);
        const desc = mk('div', 'coder-tier-opt-desc', cfg.desc);
        btn.append(top, lbl, desc);
        btn.onclick = () => {
          chosenMode = id;
          step = 2;
          renderStep();
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    } else if (step === 2) {
      const groups: Array<{ key: 'standard' | 'studio' | 'ultra'; label: string }> = [
        { key: 'standard', label: 'Standard & Video' },
        { key: 'studio', label: 'Studio Masters' },
        { key: 'ultra', label: 'Ultra Format Presets' },
      ];
      groups.forEach((g) => {
        const sec = mk('div', 'img-studio-sec');
        sec.appendChild(mk('div', 'img-studio-sec-lbl', g.label));
        const grid = mk('div', 'img-res-grid');
        IMAGE_RESOLUTION_ORDER.filter((id) => IMAGE_RESOLUTION_CONFIG[id].group === g.key).forEach((id) => {
          const r = IMAGE_RESOLUTION_CONFIG[id];
          const b = mk('button', 'img-res-btn' + (chosenRes === id ? ' selected' : ''));
          b.type = 'button';
          b.append(mk('div', 'img-res-name', r.label), mk('div', 'img-res-hint', r.hint));
          b.onclick = () => {
            chosenRes = id;
            step = 3;
            renderStep();
          };
          grid.appendChild(b);
        });
        sec.appendChild(grid);
        card.appendChild(sec);
      });
    } else {
      const grid = mk('div', 'img-aspect-grid');
      IMAGE_ASPECT_ORDER.forEach((aid) => {
        const asp = IMAGE_ASPECT_CONFIG[aid];
        const dims = computeImageDimensions(chosenRes, aid);
        const isRecommended =
          (chosenRes === 'ultrawide' && (aid === '21:9' || aid === '4:1' || aid === '8:1')) ||
          (chosenRes === 'ultratall' && (aid === '9:16' || aid === '1:4' || aid === '1:8'));

        const btn = mk('button', 'img-aspect-btn' + (isRecommended ? ' recommended' : ''));
        btn.type = 'button';

        const frameBox = mk('div', 'img-aspect-wire-wrap');
        const maxWire = 24;
        const ratio = asp.w / asp.h;
        const ww = ratio >= 1 ? maxWire : Math.max(4, Math.round(maxWire * ratio));
        const wh = ratio >= 1 ? Math.max(4, Math.round(maxWire / ratio)) : maxWire;
        const wire = mk('div', 'img-aspect-wire');
        wire.style.width = `${ww}px`;
        wire.style.height = `${wh}px`;
        frameBox.appendChild(wire);

        const lbl = mk('div', 'img-aspect-lbl', asp.label);
        const name = mk('div', 'img-aspect-name', asp.name);
        const px = mk('div', 'img-aspect-px', `${dims.width} × ${dims.height}`);
        btn.append(frameBox, lbl, name, px);

        btn.onclick = () => {
          onPick({
            outputKind: 'image',
            mode: chosenMode,
            resolution: chosenRes,
            aspectRatio: aid,
            width: dims.width,
            height: dims.height,
            nativeSize: dims.nativeSize,
          });
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    }

    const foot = mk('div', 'coder-tier-foot');
    const leftGroup = mk('div');
    leftGroup.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;';
    if (step !== 'format') {
      const backBtn = mk('button', 'btn', '← Back');
      backBtn.type = 'button';
      backBtn.style.cssText = 'padding:5px 11px;font-size:11.5px;';
      backBtn.onclick = () => {
        if (step === 'gif-tier' || step === 1) step = 'format';
        else if (step === 'gif-device') step = 'gif-tier';
        else if (step === 2) step = 1;
        else step = 2;
        renderStep();
      };
      leftGroup.appendChild(backBtn);
    }
    const hintText =
      step === 'format'
        ? 'Pick Still Image (1/2/3 studio) or Animated GIF (720p, 1440p, or ~5m 4K/8K).'
        : step === 'gif-tier'
        ? '1 Fast 720p, 2 HD 1440p Studio, or 3 Big Project (~5m at 4K/8K with Arcade lounge!).'
        : step === 'gif-device'
        ? 'Set length (0.5s–20s), then pick Phone (9:16) or PC Monitor (16:9).'
        : step === 1
        ? 'Play Snake, Minesweeper, or Breakout while rendering (click button in Mode 1, auto-opens in 2 & 3).'
        : step === 2
        ? 'Pick target pixel scale — exact dimensions are shown on the next step.'
        : 'Pick any aspect ratio — generation starts immediately.';
    const hint = mk('span', '', hintText);
    hint.style.opacity = '0.72';
    leftGroup.appendChild(hint);

    foot.appendChild(leftGroup);
    if (onCancel) {
      const cBtn = mk('button', 'btn', 'Cancel');
      cBtn.type = 'button';
      cBtn.style.cssText = 'padding:5px 12px;font-size:11.5px;';
      cBtn.onclick = onCancel;
      foot.appendChild(cBtn);
    }
    card.appendChild(foot);
  };

  renderStep();
}

export async function rasterizeSvgToExactPng(svg: string, width: number, height: number): Promise<string> {
  try {
    const sizedSvg = svg.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
      const cleaned = attrs
        .replace(/\swidth\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
        .replace(/\sheight\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
        .replace(/\spreserveAspectRatio\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
      return `<svg${cleaned} width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice">`;
    });
    const blob = new Blob([sizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('SVG load error'));
        el.src = url;
      });
      const renderScale = (w: number, h: number): string => {
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        if (!ctx) return '';
        ctx.drawImage(img, 0, 0, w, h);
        const out = cv.toDataURL('image/png');
        return out.startsWith('data:image/png') && out.length > 64 ? out : '';
      };

      const fullPng = renderScale(width, height);
      if (fullPng) return fullPng;

      // Browser canvas area cap fallback (e.g. mobile Safari on 7680x7680)
      const safeCap = 4096;
      const ratio = width / height;
      const sw = ratio >= 1 ? safeCap : Math.max(64, Math.round(safeCap * ratio));
      const sh = ratio >= 1 ? Math.max(64, Math.round(safeCap / ratio)) : safeCap;
      const fallbackPng = renderScale(sw, sh);
      if (fallbackPng) return fallbackPng;
      throw new Error('Canvas PNG empty');
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function synthesizeZeroKeySvg(prompt: string, width: number, height: number, variantIdx: number, mode: ImageTierId): string {
  const ql = prompt.toLowerCase();
  const rng = makeRng(hashSeed(`${prompt}::${variantIdx}::${mode}`));

  const isSpace = /\b(space|planet|moon|galaxy|nebula|star|cosmos|sci-?fi|rover|alien|orbit)\b/.test(ql);
  const isCyber = /\b(cyber|neon|tokyo|city|night|futuristic|synth|blade|street|rain)\b/.test(ql);
  const isOcean = /\b(ocean|sea|water|bridge|golden gate|island|beach|wave|ship|lake)\b/.test(ql);
  const isForest = /\b(forest|tree|redwood|woods|jungle|nature|mountain|valley|library|cabin)\b/.test(ql);
  const isDesert = /\b(desert|dune|sand|canyon|sun|mars|pyramid|sunset)\b/.test(ql);

  let skyA = '#0f172a';
  let skyB = '#3b0764';
  let accent = '#38bdf8';
  let glow = '#f97316';
  let ground = '#090d16';

  if (variantIdx === 1) {
    skyA = '#071324';
    skyB = '#0f766e';
    accent = '#a855f7';
    glow = '#22d3ee';
  } else if (isCyber) {
    skyA = '#09061a';
    skyB = '#31105e';
    accent = '#22d3ee';
    glow = '#ec4899';
    ground = '#070510';
  } else if (isSpace) {
    skyA = '#030712';
    skyB = '#1e1b4b';
    accent = '#60a5fa';
    glow = '#c084fc';
    ground = '#0b1022';
  } else if (isOcean) {
    skyA = '#0c1e3e';
    skyB = '#c2410c';
    accent = '#fb923c';
    glow = '#fde047';
    ground = '#082f49';
  } else if (isForest) {
    skyA = '#06201a';
    skyB = '#134e4a';
    accent = '#34d399';
    glow = '#fcd34d';
    ground = '#041410';
  } else if (isDesert) {
    skyA = '#27122a';
    skyB = '#b45309';
    accent = '#fbbf24';
    glow = '#f97316';
    ground = '#451a03';
  }

  const parts: string[] = [];
  parts.push(
    `<defs>`,
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${skyA}"/><stop offset="65%" stop-color="${skyB}"/><stop offset="100%" stop-color="${ground}"/></linearGradient>`,
    `<radialGradient id="orb" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="35%" stop-color="${glow}" stop-opacity="0.85"/><stop offset="100%" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="hill1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${skyB}"/><stop offset="100%" stop-color="${ground}"/></linearGradient>`,
    `<filter id="blurGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${Math.max(4, Math.round(Math.min(width, height) * 0.015))}"/></filter>`,
    `</defs>`
  );

  parts.push(`<rect width="${width}" height="${height}" fill="url(#sky)"/>`);

  // Stars / dust particles (animated rain/twinkle layer)
  const starCount = mode === 'ultra' ? 75 : mode === 'compare' ? 45 : 28;
  parts.push(`<g data-anim="rain">`);
  for (let i = 0; i < starCount; i++) {
    const sx = (rng() * width).toFixed(1);
    const sy = (rng() * height * 0.68).toFixed(1);
    const sr = (0.8 + rng() * Math.min(width, height) * 0.003).toFixed(1);
    const op = (0.3 + rng() * 0.65).toFixed(2);
    parts.push(`<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#f8fafc" opacity="${op}"/>`);
  }
  parts.push(`</g>`);

  // Sun / Moon / Portal orb
  const ox = width * (0.28 + rng() * 0.44);
  const oy = height * (0.26 + rng() * 0.24);
  const or = Math.min(width, height) * (isSpace ? 0.22 : 0.17);
  parts.push(`<g data-anim="pulse">`);
  parts.push(`<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${(or * 1.9).toFixed(1)}" fill="url(#orb)" filter="url(#blurGlow)"/>`);
  parts.push(`<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${or.toFixed(1)}" fill="${glow}" opacity="0.92"/>`);
  parts.push(`</g>`);
  if (isSpace) {
    parts.push(
      `<g data-anim="spin"><ellipse cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" rx="${(or * 1.85).toFixed(1)}" ry="${(or * 0.32).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="${Math.max(2, Math.round(or * 0.05))}" opacity="0.7" transform="rotate(-14 ${ox.toFixed(1)} ${oy.toFixed(1)})"/></g>`
    );
  }

  // Layered horizons / mountains / skyline
  const layers = mode === 'ultra' ? 4 : 3;
  for (let l = 0; l < layers; l++) {
    const baseY = height * (0.56 + l * 0.11);
    const pts: string[] = [`0,${height}`, `0,${baseY.toFixed(1)}`];
    const segs = isCyber ? 16 : 12;
    for (let s = 0; s <= segs; s++) {
      const px = (s / segs) * width;
      const py = isCyber
        ? baseY - (rng() > 0.45 ? rng() * height * (0.22 - l * 0.04) : 0)
        : baseY - Math.sin(s * 0.9 + l * 1.7) * height * 0.08 - rng() * height * 0.08;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      if (isCyber && s < segs) {
        const nx = ((s + 1) / segs) * width;
        pts.push(`${nx.toFixed(1)},${py.toFixed(1)}`);
      }
    }
    pts.push(`${width},${height}`);
    const op = (0.45 + l * 0.18).toFixed(2);
    const animTag = l === 0 ? ' data-anim="drift"' : l === 1 ? ' data-anim="wave"' : ' data-anim="bob"';
    parts.push(`<polygon${animTag} points="${pts.join(' ')}" fill="${l === layers - 1 ? ground : 'url(#hill1)'}" opacity="${op}"/>`);
  }

  // Hero centerpiece silhouette (moves prominently in GIFs)
  const heroX = width * 0.5;
  const heroY = height * 0.54;
  const heroSize = Math.min(width, height) * 0.16;
  parts.push(
    `<g data-anim="hero">`,
    `<circle cx="${heroX.toFixed(1)}" cy="${heroY.toFixed(1)}" r="${(heroSize * 0.72).toFixed(1)}" fill="${accent}" opacity="0.22" filter="url(#blurGlow)"/>`,
    `<polygon points="${heroX.toFixed(1)},${(heroY - heroSize).toFixed(1)} ${(heroX + heroSize * 0.72).toFixed(1)},${(heroY + heroSize * 0.55).toFixed(1)} ${heroX.toFixed(1)},${(heroY + heroSize * 0.25).toFixed(1)} ${(heroX - heroSize * 0.72).toFixed(1)},${(heroY + heroSize * 0.55).toFixed(1)}" fill="${glow}" opacity="0.92"/>`,
    `<g data-anim="spin"><circle cx="${heroX.toFixed(1)}" cy="${heroY.toFixed(1)}" r="${(heroSize * 1.15).toFixed(1)}" fill="none" stroke="${accent}" stroke-width="${Math.max(2, Math.round(heroSize * 0.05))}" stroke-dasharray="${Math.round(heroSize * 0.45)} ${Math.round(heroSize * 0.25)}" opacity="0.82"/></g>`,
    `<g data-anim="pulse"><circle cx="${heroX.toFixed(1)}" cy="${heroY.toFixed(1)}" r="${(heroSize * 0.24).toFixed(1)}" fill="#ffffff" opacity="0.95"/></g>`,
    `</g>`
  );

  // Water reflection / neon grid
  if (isOcean || isCyber) {
    const wy = height * 0.72;
    parts.push(`<rect data-anim="wave" x="0" y="${wy.toFixed(1)}" width="${width}" height="${(height - wy).toFixed(1)}" fill="${ground}" opacity="0.72"/>`);
    parts.push(`<g data-anim="wave">`);
    for (let r = 0; r < 10; r++) {
      const ry = wy + ((height - wy) * (r + 0.5)) / 10;
      const rw = width * (0.14 + rng() * 0.35);
      const rx = ox - rw / 2 + (rng() - 0.5) * width * 0.08;
      parts.push(`<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${Math.max(2, Math.round(height * 0.006))}" rx="4" fill="${accent}" opacity="0.5"/>`);
    }
    parts.push(`</g>`);
  }

  // Foreground geometric accent frame / focal rays
  if (mode === 'ultra' || mode === 'compare') {
    parts.push(`<g data-anim="sway">`);
    parts.push(`<line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${(width * 0.12).toFixed(1)}" y2="${height}" stroke="${accent}" stroke-opacity="0.16" stroke-width="${Math.max(6, Math.round(width * 0.02))}"/>`);
    parts.push(`<line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${(width * 0.88).toFixed(1)}" y2="${height}" stroke="${glow}" stroke-opacity="0.14" stroke-width="${Math.max(6, Math.round(width * 0.02))}"/>`);
    parts.push(`</g>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + step)));
  }
  return btoa(chunks.join(''));
}

interface AnimatedSvgNodeMeta {
  el: Element;
  kind: string;
  baseTransform: string;
  baseOpacity: string | null;
  cx: number;
  cy: number;
  bw: number;
  bh: number;
  isNested: boolean;
}

function measureElementInParent(
  el: Element,
  parentEl: Element,
  fallbackW: number,
  fallbackH: number
): { cx: number; cy: number; bw: number; bh: number } {
  try {
    const gEl = el as unknown as SVGGraphicsElement;
    const pEl = parentEl as unknown as SVGGraphicsElement;
    const bbox = gEl.getBBox?.();
    if (!bbox || (!bbox.width && !bbox.height)) {
      return { cx: fallbackW / 2, cy: fallbackH / 2, bw: fallbackW * 0.2, bh: fallbackH * 0.2 };
    }
    const elCtm = gEl.getScreenCTM?.();
    const pCtm = pEl.getScreenCTM?.();
    if (!elCtm || !pCtm) {
      return {
        cx: bbox.x + bbox.width / 2,
        cy: bbox.y + bbox.height / 2,
        bw: bbox.width,
        bh: bbox.height,
      };
    }
    const rel = pCtm.inverse().multiply(elCtm);
    const corners = [
      new DOMPoint(bbox.x, bbox.y).matrixTransform(rel),
      new DOMPoint(bbox.x + bbox.width, bbox.y).matrixTransform(rel),
      new DOMPoint(bbox.x, bbox.y + bbox.height).matrixTransform(rel),
      new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height).matrixTransform(rel),
    ];
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return {
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      bw: Math.max(1, maxX - minX),
      bh: Math.max(1, maxY - minY),
    };
  } catch {
    return { cx: fallbackW / 2, cy: fallbackH / 2, bw: fallbackW * 0.2, bh: fallbackH * 0.2 };
  }
}

export async function encodeAnimatedGifFromSvg(
  baseSvg: string,
  width: number,
  height: number,
  prompt: string,
  onProgress?: (pct: number, stage?: string) => void,
  durationSec: number = GIF_DEFAULT_DURATION_SEC,
  quality: GifTierId = 'fast',
  progressStartPct = 68
): Promise<string> {
  const GIF_FPS = 24;
  const clampedSec = clampGifDurationSec(durationSec);
  const totalFrames = Math.max(12, Math.round(clampedSec * GIF_FPS));
  const maxCycleFrames =
    quality === 'big'
      ? Math.max(width, height) > 3900
        ? 24
        : 28
      : quality === 'hd'
      ? 48
      : 72;
  let cycles = 1;
  while (Math.round(totalFrames / cycles) > maxCycleFrames && Math.round(totalFrames / (cycles + 1)) >= 12) {
    cycles++;
  }
  const cycleFrames = Math.max(12, Math.round(totalFrames / cycles));
  const delayForFrame = (frameIdx: number) => (frameIdx % 6 === 5 ? 50 : 40);
  const parser = new DOMParser();
  const doc = parser.parseFromString(baseSvg, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') {
    throw new Error('Invalid animated SVG source.');
  }
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  root.setAttribute('preserveAspectRatio', 'xMidYMid slice');

  const SKIP_TAGS = new Set(['defs', 'style', 'title', 'desc', 'metadata', 'clippath', 'mask', 'filter']);
  const savedMeta: AnimatedSvgNodeMeta[] = [];
  const seenEls = new Set<Element>();
  let skippedBackdrop = false;

  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;left:-99999px;top:-99999px;width:${width}px;height:${height}px;visibility:hidden;pointer-events:none;opacity:0;`;
  const adoptedRoot = document.adoptNode ? document.adoptNode(root) : root;
  probe.appendChild(adoptedRoot);
  document.body.appendChild(probe);

  try {
    const pickKindForBounds = (
      cx: number,
      cy: number,
      bw: number,
      bh: number,
      autoIdx: number,
      nested: boolean
    ): string => {
      if (nested) {
        const subKinds = ['flap', 'sway', 'pulse', 'bob'];
        return subKinds[autoIdx % subKinds.length];
      }
      if (cy > height * 0.64 && bw > width * 0.4) return 'wave';
      if (bw * bh > width * height * 0.045 && cx > width * 0.14 && cx < width * 0.86) return 'hero';
      if (cy < height * 0.35 && bw < width * 0.35) return autoIdx % 2 === 0 ? 'drift' : 'pulse';
      const fallbackKinds = ['bob', 'sway', 'drift', 'hero'];
      return fallbackKinds[autoIdx % fallbackKinds.length];
    };

    let autoIdx = 0;
    const visitNode = (el: Element, parentEl: Element, depth: number, insideHero: boolean) => {
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) return;

      const explicitAnim = el.getAttribute('data-anim')?.trim().toLowerCase() || '';
      const box = measureElementInParent(el, parentEl, width, height);
      const isFullBleed = box.bw >= width * 0.88 && box.bh >= height * 0.88;

      // Leave only the base full-canvas background rect static so moving objects pop clearly
      if (!explicitAnim && !skippedBackdrop && (tag === 'rect' || tag === 'path') && isFullBleed && depth <= 1) {
        skippedBackdrop = true;
        return;
      }

      // If a <g> has no data-anim and wraps the whole canvas or multiple <g> layers, unwrap it so parts move independently
      if (tag === 'g' && !explicitAnim) {
        const visualChildren = Array.from(el.children).filter((c) => !SKIP_TAGS.has(c.tagName.toLowerCase()));
        const childGroups = visualChildren.filter((c) => c.tagName.toLowerCase() === 'g');
        if (depth <= 1 && (isFullBleed || childGroups.length >= 2 || visualChildren.length >= 5)) {
          visualChildren.forEach((child) => visitNode(child, el, depth + 1, insideHero));
          return;
        }
      }

      const animKind = explicitAnim || pickKindForBounds(box.cx, box.cy, box.bw, box.bh, autoIdx++, insideHero);
      if (animKind !== 'none' && !seenEls.has(el)) {
        seenEls.add(el);
        savedMeta.push({
          el,
          kind: animKind,
          baseTransform: el.getAttribute('transform') || '',
          baseOpacity: el.getAttribute('opacity'),
          cx: box.cx,
          cy: box.cy,
          bw: box.bw,
          bh: box.bh,
          isNested: insideHero,
        });
      }

      // Animate child <g> sub-parts inside a main <g> so wings, limbs, wheels, flames, etc. move cleanly too
      if (tag === 'g' && depth < 3) {
        const subGroups = Array.from(el.children).filter((c) => {
          const t = c.tagName.toLowerCase();
          return t === 'g' || c.hasAttribute('data-anim');
        });
        subGroups.forEach((child) => visitNode(child, el, depth + 1, true));
      }
    };

    Array.from(root.children).forEach((child) => visitNode(child, root, 0, false));
  } finally {
    probe.remove();
  }

  const serializer = new XMLSerializer();
  const frameSvgs: string[] = [];
  for (let f = 0; f < cycleFrames; f++) {
    const t = f / cycleFrames;
    const phase = t * Math.PI * 2;
    savedMeta.forEach((m, idx) => {
      const amp = m.isNested ? 0.58 : 1;
      const rawKind = m.kind;
      const wingDir = rawKind.includes('left') ? -1 : 1;
      const p = phase + idx * 0.85;
      let tx = 0;
      let ty = 0;
      let rot = 0;
      let sc = 1;
      let pivotX = m.cx;
      let pivotY = m.cy;

      if (rawKind.includes('hero')) {
        tx = Math.sin(p) * width * 0.034 * amp;
        ty = (Math.sin(p * 2) * height * 0.032 - Math.abs(Math.sin(p)) * height * 0.016) * amp;
        rot = Math.sin(p) * 5.5 * amp;
        sc = 1 + Math.sin(p * 2) * 0.048 * amp;
      } else if (rawKind.includes('flap') || rawKind.includes('wing')) {
        pivotY = m.cy + m.bh * 0.2;
        rot = wingDir * Math.sin(phase) * 18;
        ty = Math.sin(phase) * height * 0.022 * amp;
      } else if (
        rawKind.includes('sway') ||
        rawKind.includes('tail') ||
        rawKind.includes('limb') ||
        rawKind.includes('cape') ||
        rawKind.includes('hair')
      ) {
        pivotY = m.cy + m.bh * 0.22;
        rot = Math.sin(p) * 12.5 * (m.isNested ? 1 : 0.88);
        ty = Math.cos(p) * height * 0.02 * amp;
      } else if (rawKind.includes('drift') || rawKind.includes('glide') || rawKind.includes('fly') || rawKind.includes('cloud')) {
        const speedMul = rawKind.includes('slow') ? 0.65 : 1;
        tx = Math.sin(p) * width * 0.072 * amp * speedMul;
        ty = Math.cos(p * 2) * height * 0.016 * amp;
      } else if (rawKind.includes('wave') || rawKind.includes('water') || rawKind.includes('ripple')) {
        tx = Math.sin(p) * width * 0.052 * amp;
        ty = Math.cos(p) * height * 0.026 * amp;
        rot = Math.sin(p) * 2.4 * amp;
      } else if (rawKind.includes('spin') || rawKind.includes('rot') || rawKind.includes('wheel')) {
        if (m.bw > width * 0.65 && m.bh > height * 0.65) {
          rot = Math.sin(p) * 12;
        } else {
          rot = (idx % 2 === 0 ? 1 : -1) * t * 360;
        }
      } else if (
        rawKind.includes('rain') ||
        rawKind.includes('snow') ||
        rawKind.includes('spark') ||
        rawKind.includes('twinkle') ||
        rawKind.includes('star')
      ) {
        tx = Math.sin(p) * width * 0.036;
        ty = Math.cos(p) * height * 0.048;
        const opBase = m.baseOpacity !== null ? parseFloat(m.baseOpacity) || 0.9 : 0.92;
        m.el.setAttribute('opacity', Math.max(0.4, Math.min(1, opBase * (0.68 + 0.32 * Math.sin(p * 2)))).toFixed(2));
      } else if (rawKind.includes('pulse') || rawKind.includes('glow') || rawKind.includes('fire') || rawKind.includes('flame')) {
        const opBase = m.baseOpacity !== null ? parseFloat(m.baseOpacity) || 0.92 : 0.95;
        m.el.setAttribute('opacity', Math.max(0.45, Math.min(1, opBase * (0.68 + 0.32 * Math.sin(p)))).toFixed(2));
        sc = 1 + Math.sin(p) * 0.13;
        ty = Math.sin(p) * height * 0.014 * amp;
      } else {
        ty = Math.sin(p) * height * 0.038 * amp;
        tx = Math.cos(p) * width * 0.018 * amp;
        rot = Math.sin(p) * 4.5 * amp;
      }

      const tParts: string[] = [];
      if (tx !== 0 || ty !== 0) tParts.push(`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`);
      if (rot !== 0) tParts.push(`rotate(${rot.toFixed(2)} ${pivotX.toFixed(1)} ${pivotY.toFixed(1)})`);
      if (Math.abs(sc - 1) > 0.002) {
        tParts.push(
          `translate(${m.cx.toFixed(1)} ${m.cy.toFixed(1)}) scale(${sc.toFixed(3)}) translate(${(-m.cx).toFixed(1)} ${(-m.cy).toFixed(1)})`
        );
      }
      const combined = [...tParts, m.baseTransform].filter(Boolean).join(' ');
      if (combined) m.el.setAttribute('transform', combined);
      else m.el.removeAttribute('transform');
    });
    frameSvgs.push(serializer.serializeToString(root));
  }

  onProgress?.(progressStartPct, `Decoding 24 fps frames (${formatDurationLabel(clampedSec)})…`);
  const blobUrls: string[] = [];
  let frameImgs: HTMLImageElement[];
  try {
    frameImgs = await Promise.all(
      frameSvgs.map(
        (svgStr) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            const url = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
            blobUrls.push(url);
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = () => reject(new Error('Frame SVG load error'));
            im.src = url;
          })
      )
    );
  } finally {
    blobUrls.forEach((u) => URL.revokeObjectURL(u));
  }

  // Deterministic ambient sparks so even subtle scenes visibly shimmer
  const sparkRng = makeRng(hashSeed(`gif::${prompt}`));
  const sparks = Array.from({ length: quality === 'big' ? 28 : quality === 'hd' ? 22 : 18 }, () => ({
    x: sparkRng() * width,
    y: sparkRng() * height * 0.85,
    r: Math.max(1.8, Math.min(width, height) * (0.002 + sparkRng() * 0.004)),
    phase: sparkRng() * Math.PI * 2,
    driftX: (sparkRng() - 0.5) * width * 0.03,
    driftY: -height * (0.015 + sparkRng() * 0.025),
  }));

  const paletteFmt: 'rgb444' | 'rgb565' = quality === 'fast' ? 'rgb444' : 'rgb565';
  const paletteColors = quality === 'fast' ? 224 : 256;

  // Sample palette from multiple frames cleanly
  const sampleCount = quality === 'fast' ? 2 : 3;
  const sw = Math.max(96, Math.min(240, Math.round(width / 8)));
  const sh = Math.max(96, Math.min(240, Math.round(height / 8)));
  const sampleCv = document.createElement('canvas');
  sampleCv.width = sw * sampleCount;
  sampleCv.height = sh;
  const sampleCtx = sampleCv.getContext('2d');
  if (!sampleCtx) throw new Error('No 2D canvas context');
  sampleCtx.drawImage(frameImgs[0], 0, 0, sw, sh);
  sampleCtx.drawImage(frameImgs[Math.floor(cycleFrames / 2)], sw, 0, sw, sh);
  if (sampleCount === 3) {
    sampleCtx.drawImage(frameImgs[Math.floor((cycleFrames * 3) / 4)], sw * 2, 0, sw, sh);
  }
  const sampleRgba = sampleCtx.getImageData(0, 0, sw * sampleCount, sh).data;
  const globalPalette = quantize(sampleRgba, paletteColors, { format: paletteFmt });

  // Choose progressive GIF encoding dimensions to protect against browser canvas RAM limits on 8K/4K
  const makeDimsCandidate = (maxLongEdge: number): [number, number] => {
    const longEdge = Math.max(width, height);
    if (longEdge <= maxLongEdge) return [width, height];
    const s = maxLongEdge / longEdge;
    return [Math.max(64, Math.round((width * s) / 2) * 2), Math.max(64, Math.round((height * s) / 2) * 2)];
  };
  const candidates: Array<[number, number]> =
    quality === 'big'
      ? [makeDimsCandidate(3840), makeDimsCandidate(2560), makeDimsCandidate(1920)]
      : quality === 'hd'
      ? [makeDimsCandidate(2560), makeDimsCandidate(1920)]
      : [[width, height]];

  const encodeStartPct = progressStartPct + 3;
  const encodeSpan = Math.max(10, 95 - encodeStartPct);

  for (let candIdx = 0; candIdx < candidates.length; candIdx++) {
    const [encW, encH] = candidates[candIdx];
    const scaleX = encW / width;
    const scaleY = encH / height;

    try {
      const cv = document.createElement('canvas');
      cv.width = encW;
      cv.height = encH;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('No 2D canvas context');
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

      const gif = GIFEncoder();
      onProgress?.(
        encodeStartPct,
        `Encoding ${encW}×${encH} 24 fps GIF (${formatDurationLabel(clampedSec)}, ${totalFrames} frames)…`
      );

      let firstIndexed: Uint8Array | null = null;
      const cachedFrameChunks: Array<Uint8Array | null> = new Array(cycleFrames).fill(null);

      for (let i = 0; i < cycleFrames; i++) {
        const t = i / cycleFrames;
        const phase = t * Math.PI * 2;
        ctx.clearRect(0, 0, encW, encH);
        ctx.drawImage(frameImgs[i], 0, 0, encW, encH);

        ctx.save();
        for (const sp of sparks) {
          const alpha = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(phase + sp.phase));
          const sx = (sp.x + Math.sin(phase + sp.phase) * sp.driftX) * scaleX;
          const sy = (sp.y + Math.sin(phase + sp.phase * 0.5) * sp.driftY) * scaleY;
          const sr = Math.max(1.2, sp.r * scaleX);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        const rgba = ctx.getImageData(0, 0, encW, encH).data;
        const indexed = applyPalette(rgba, globalPalette, paletteFmt);
        if (i === 0) {
          firstIndexed = indexed;
          gif.writeFrame(indexed, encW, encH, {
            palette: globalPalette,
            delay: delayForFrame(0),
            repeat: 0,
          });
        } else {
          const startOffset = gif.bytesView().length;
          gif.writeFrame(indexed, encW, encH, {
            delay: delayForFrame(i),
          });
          if (cycles > 1) {
            cachedFrameChunks[i] = gif.bytesView().slice(startOffset);
          }
        }

        if (i % 4 === 3 || i === cycleFrames - 1) {
          const stepPct = encodeStartPct + Math.round(((i + 1) / cycleFrames) * encodeSpan);
          onProgress?.(stepPct, `Encoding ${encW}×${encH} 24 fps (${i + 1}/${cycleFrames})…`);
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      let emitted = cycleFrames;
      for (let c = 1; c < cycles && emitted < totalFrames; c++) {
        const baseIdx = emitted;
        if (firstIndexed) {
          gif.writeFrame(firstIndexed, encW, encH, {
            delay: delayForFrame(baseIdx),
          });
          emitted++;
        }
        for (let i = 1; i < cycleFrames && emitted < totalFrames; i++) {
          const chunk = cachedFrameChunks[i];
          if (!chunk) continue;
          const targetCs = Math.round(delayForFrame(emitted) / 10);
          if (chunk.length >= 6 && chunk[0] === 0x21 && chunk[1] === 0xf9) {
            chunk[4] = targetCs & 0xff;
          }
          gif.stream.writeBytesView(chunk);
          emitted++;
        }
        onProgress?.(95 + Math.round(((c + 1) / cycles) * 4), `Finalizing ${formatDurationLabel(clampedSec)} 24 fps loop…`);
        await new Promise((r) => setTimeout(r, 0));
      }

      gif.finish();
      const outBytes = gif.bytes();
      if (outBytes.length > 6 * 1024 * 1024) {
        return URL.createObjectURL(new Blob([new Uint8Array(outBytes)], { type: 'image/gif' }));
      }
      return 'data:image/gif;base64,' + uint8ToBase64(outBytes);
    } catch (err) {
      if (candIdx === candidates.length - 1) throw err;
    }
  }

  throw new Error('Failed to encode animated GIF frames.');
}

export interface ImageGenerationResult {
  images: GeneratedImageItem[];
  meta: GeneratedImageMeta;
  engineLabel: string;
}

export async function runImageStudioGeneration(
  prompt: string,
  sel: ImageStudioSelection,
  opts: {
    referenceImage?: ImageReferencePayload | null;
    onPercent?: (pct: number, stage?: string) => void;
  } = {}
): Promise<ImageGenerationResult> {
  const t0 = performance.now();
  const onPercent = opts.onPercent || (() => {});
  const isGif = sel.outputKind === 'gif';
  const gifTier: GifTierId =
    sel.gifTier ||
    (isGif
      ? sel.resolution === '4k' || sel.resolution === '8k'
        ? 'big'
        : sel.resolution === '1440p' || sel.mode === 'ultra'
        ? 'hd'
        : 'fast'
      : 'fast');
  const gifTierCfg = GIF_TIER_CONFIG[gifTier];
  const gifBigRes: GifBigResId | undefined =
    isGif && gifTier === 'big' ? sel.gifBigRes || (sel.resolution === '8k' ? '8k' : '4k') : undefined;
  const gifDurSec = isGif ? clampGifDurationSec(sel.gifDurationSec) : undefined;
  const tierCfg = IMAGE_TIER_CONFIG[sel.mode];
  const resCfg = IMAGE_RESOLUTION_CONFIG[sel.resolution];

  if (!serverAiState.checked) {
    await checkServerGeminiStatus();
  }

  const useZeroKey = settings.aiMode === 'web' || (settings.aiMode === 'auto' && !serverAiState.configured);
  if (useZeroKey) {
    if (isGif) {
      const zeroStages =
        gifTier === 'big'
          ? [
              [22, `Zero-Key Studio · Planning ${resCfg.label} Big Project choreography…`],
              [52, `Zero-Key Studio · Layering ${resCfg.label} vector highlights & depth…`],
            ]
          : gifTier === 'hd'
          ? [
              [26, 'Zero-Key Studio · Designing 1440p lighting & animated layers…'],
              [56, 'Zero-Key Studio · Building 1440p studio vectors…'],
            ]
          : [[30, `Zero-Key Studio · Building ${formatDurationLabel(gifDurSec!)} animated 720p scene…`]];

      const stepWait = gifTier === 'big' ? 500 : gifTier === 'hd' ? 350 : 120;
      for (const [pct, lbl] of zeroStages) {
        onPercent(Number(pct), String(lbl));
        await new Promise((r) => setTimeout(r, stepWait));
      }

      const svg = synthesizeZeroKeySvg(prompt, sel.width, sel.height, 0, gifTier === 'fast' ? 'compare' : 'ultra');
      const gifDataUrl = await encodeAnimatedGifFromSvg(
        svg,
        sel.width,
        sel.height,
        prompt,
        onPercent,
        gifDurSec,
        gifTier,
        gifTier === 'fast' ? 68 : 74
      );
      const gifLabel = sel.gifPreset
        ? `${GIF_PRESET_CONFIG[sel.gifPreset].label} · ${gifTierCfg.label}`
        : `${gifTierCfg.label} GIF`;
      onPercent(100, 'GIF ready!');
      const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      return {
        images: [
          {
            id: uid(),
            dataUrl: gifDataUrl,
            svg,
            mimeType: 'image/gif',
            width: sel.width,
            height: sel.height,
            label: gifLabel,
          },
        ],
        engineLabel: `🎞️ Zero-Key ${gifTierCfg.label} · ${resCfg.label} · ${formatDurationLabel(gifDurSec!)}`,
        meta: {
          outputKind: 'gif',
          gifTier,
          gifBigRes,
          gifPreset: sel.gifPreset,
          gifDurationSec: gifDurSec,
          mode: gifTier === 'fast' ? 'draft' : 'ultra',
          resolution: sel.resolution,
          aspectRatio: sel.aspectRatio,
          width: sel.width,
          height: sel.height,
          nativeSize: sel.nativeSize,
          prompt,
          modelUsed: `Zero-Key ${gifTierCfg.label} GIF`,
          elapsedMs,
        },
      };
    }

    const stages =
      sel.mode === 'ultra'
        ? [
            [24, 'Zero-Key Studio · Pass 1/2 planning composition & palette…'],
            [64, 'Zero-Key Studio · Pass 2/2 rendering gradients & highlights…'],
          ]
        : sel.mode === 'compare'
        ? [
            [35, 'Zero-Key Studio · Synthesizing Option A & Option B…'],
            [82, 'Zero-Key Studio · Rasterizing exact PNG dimensions…'],
          ]
        : [[55, 'Zero-Key Studio · Rendering fast draft…']];

    const stepMs = Math.max(80, Math.round(tierCfg.offlineTargetMs / stages.length));
    for (const [pct, lbl] of stages) {
      onPercent(Number(pct), String(lbl));
      await new Promise((r) => setTimeout(r, stepMs));
    }

    const count = sel.mode === 'compare' ? 2 : 1;
    const outImgs: GeneratedImageItem[] = [];
    for (let i = 0; i < count; i++) {
      const svg = synthesizeZeroKeySvg(prompt, sel.width, sel.height, i, sel.mode);
      const dataUrl = await rasterizeSvgToExactPng(svg, sel.width, sel.height);
      outImgs.push({
        id: uid(),
        dataUrl,
        svg,
        mimeType: 'image/png',
        width: sel.width,
        height: sel.height,
        label: sel.mode === 'compare' ? (i === 0 ? 'Option A · Warm' : 'Option B · Cool') : tierCfg.label,
      });
    }
    onPercent(100, 'Ready!');
    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
    return {
      images: outImgs,
      engineLabel: `🎨 Zero-Key Vector Canvas · ${tierCfg.badge}`,
      meta: {
        outputKind: 'image',
        mode: sel.mode,
        resolution: sel.resolution,
        aspectRatio: sel.aspectRatio,
        width: sel.width,
        height: sel.height,
        nativeSize: sel.nativeSize,
        prompt,
        modelUsed: 'Zero-Key Vector Canvas',
        elapsedMs,
      },
    };
  }

  let refPayload: { data: string; mimeType: string } | undefined;
  if (opts.referenceImage?.dataUrl) {
    const m = opts.referenceImage.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (m && /^image\/(png|jpeg|webp)$/i.test(m[1])) {
      refPayload = { mimeType: m[1], data: m[2] };
    }
  }

  const connectStage = isGif
    ? gifTier === 'big'
      ? `Connecting to Big Project ${resCfg.label} Cinema (4-Pass ~5m)…`
      : gifTier === 'hd'
      ? 'Connecting to HD 1440p GIF Studio…'
      : 'Connecting to Fast 720p GIF Studio…'
    : `Connecting to DDG Image 27 (${tierCfg.label})…`;
  onPercent(5, connectStage);

  const apiMode = isGif ? (gifTier === 'big' ? 'gif-big' : gifTier === 'hd' ? 'gif-hd' : 'gif') : sel.mode;
  const timeoutMs = isGif
    ? gifTier === 'big'
      ? 420000
      : gifTier === 'hd'
      ? 140000
      : 40000
    : sel.mode === 'draft'
    ? 45000
    : sel.mode === 'compare'
    ? 90000
    : 110000;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);

  let resp: Response;
  try {
    resp = await fetch('/api/gemini/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        mode: apiMode,
        resolution: resCfg.label,
        aspectRatio: sel.aspectRatio,
        width: sel.width,
        height: sel.height,
        referenceImage: refPayload,
      }),
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }

  if (!resp.ok || !resp.body) {
    clearTimeout(timer);
    const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || `HTTP ${resp.status}`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let donePayload: {
    images?: Array<{ id?: string; label?: string; svg?: string; width?: number; height?: number; refinedPrompt?: string }>;
    modelUsed?: string;
    refinedPrompt?: string;
  } | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let splitIdx = buf.indexOf('\n\n');
    while (splitIdx !== -1) {
      const frame = buf.slice(0, splitIdx);
      buf = buf.slice(splitIdx + 2);
      for (const line of frame.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const rawJson = line.slice(5).trim();
        if (!rawJson) continue;
        const evt = JSON.parse(rawJson) as {
          type?: string;
          pct?: number;
          stage?: string;
          error?: string;
          images?: Array<{ id?: string; label?: string; svg?: string; width?: number; height?: number; refinedPrompt?: string }>;
          modelUsed?: string;
          refinedPrompt?: string;
        };
        if (evt.type === 'progress') {
          onPercent(Number(evt.pct) || 25, evt.stage);
        } else if (evt.type === 'error') {
          clearTimeout(timer);
          throw new Error(evt.error || 'Image generation error');
        } else if (evt.type === 'done') {
          donePayload = evt;
        }
      }
      splitIdx = buf.indexOf('\n\n');
    }
  }
  clearTimeout(timer);

  if (!donePayload?.images?.length) {
    throw new Error('No image returned from DDG Image 27.');
  }

  if (isGif) {
    const baseSvg = donePayload.images[0]?.svg || '';
    const encStart = gifTier === 'big' ? 82 : 68;
    const gifDataUrl = await encodeAnimatedGifFromSvg(
      baseSvg,
      sel.width,
      sel.height,
      prompt,
      onPercent,
      gifDurSec,
      gifTier,
      encStart
    );
    const gifLabel = sel.gifPreset
      ? `${GIF_PRESET_CONFIG[sel.gifPreset].label} · ${resCfg.label} GIF`
      : donePayload.images[0]?.label || `${gifTierCfg.label} GIF`;
    onPercent(100, 'GIF ready!');
    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
    return {
      images: [
        {
          id: donePayload.images[0]?.id || uid(),
          dataUrl: gifDataUrl,
          svg: baseSvg,
          mimeType: 'image/gif',
          width: sel.width,
          height: sel.height,
          label: gifLabel,
          refinedPrompt: donePayload.images[0]?.refinedPrompt || donePayload.refinedPrompt,
        },
      ],
      engineLabel: `🎞️ ${donePayload.modelUsed || gifTierCfg.label} · ${formatDurationLabel(gifDurSec!)}`,
      meta: {
        outputKind: 'gif',
        gifTier,
        gifBigRes,
        gifPreset: sel.gifPreset,
        gifDurationSec: gifDurSec,
        mode: gifTier === 'fast' ? 'draft' : 'ultra',
        resolution: sel.resolution,
        aspectRatio: sel.aspectRatio,
        width: sel.width,
        height: sel.height,
        nativeSize: sel.nativeSize,
        prompt,
        modelUsed: donePayload.modelUsed || `DDG Image 27 · ${gifTierCfg.label}`,
        elapsedMs,
      },
    };
  }

  onPercent(96, `Rasterizing exact ${sel.width} × ${sel.height} PNG…`);
  const rendered: GeneratedImageItem[] = [];
  for (let i = 0; i < donePayload.images.length; i++) {
    const rawItem = donePayload.images[i];
    const svg = rawItem.svg || '';
    const dataUrl = await rasterizeSvgToExactPng(svg, sel.width, sel.height);
    rendered.push({
      id: rawItem.id || uid(),
      dataUrl,
      svg,
      mimeType: 'image/png',
      width: sel.width,
      height: sel.height,
      label: rawItem.label || `Image ${i + 1}`,
      refinedPrompt: rawItem.refinedPrompt || donePayload.refinedPrompt,
    });
  }

  onPercent(100, 'Image ready!');
  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
  return {
    images: rendered,
    engineLabel: `🎨 ${donePayload.modelUsed || 'DDG Image 27'}`,
    meta: {
      outputKind: 'image',
      mode: sel.mode,
      resolution: sel.resolution,
      aspectRatio: sel.aspectRatio,
      width: sel.width,
      height: sel.height,
      nativeSize: sel.nativeSize,
      prompt,
      modelUsed: donePayload.modelUsed || 'DDG Image 27',
      elapsedMs,
    },
  };
}

export function downloadImageItem(
  item: GeneratedImageItem,
  filenameBase: string,
  fmt?: 'png' | 'svg' | 'gif',
  gifDurationSec?: number,
  gifQuality?: GifTierId
): void {
  const isGif = fmt === 'gif' || (!fmt && item.mimeType === 'image/gif');
  const resolvedFmt = fmt || (isGif ? 'gif' : 'png');
  const safeBase =
    filenameBase
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36) || 'ddg-image';
  const a = document.createElement('a');
  if (resolvedFmt === 'svg' && item.svg) {
    const blob = new Blob([item.svg], { type: 'image/svg+xml;charset=utf-8' });
    const u = URL.createObjectURL(blob);
    a.href = u;
    a.download = `${safeBase}-${item.width}x${item.height}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
    toast('Downloaded', `${item.width} × ${item.height} SVG`, '🖼️');
    return;
  }
  if (resolvedFmt === 'png' && item.mimeType === 'image/gif' && item.svg) {
    void rasterizeSvgToExactPng(item.svg, item.width, item.height).then((url) => {
      const dl = document.createElement('a');
      dl.href = url;
      dl.download = `${safeBase}-${item.width}x${item.height}.png`;
      dl.click();
      toast('Downloaded', `${item.width} × ${item.height} Master PNG`, '🖼️');
    });
    return;
  }
  if (!item.dataUrl && item.svg) {
    if (isGif) {
      void encodeAnimatedGifFromSvg(
        item.svg,
        item.width,
        item.height,
        filenameBase,
        undefined,
        gifDurationSec,
        gifQuality || 'fast'
      ).then((url) => {
        item.dataUrl = url;
        const dl = document.createElement('a');
        dl.href = url;
        dl.download = `${safeBase}-${item.width}x${item.height}.gif`;
        dl.click();
        toast('Downloaded', `${item.width} × ${item.height} GIF`, '🎞️');
      });
    } else {
      void rasterizeSvgToExactPng(item.svg, item.width, item.height).then((url) => {
        item.dataUrl = url;
        const dl = document.createElement('a');
        dl.href = url;
        dl.download = `${safeBase}-${item.width}x${item.height}.png`;
        dl.click();
        toast('Downloaded', `${item.width} × ${item.height} PNG`, '🖼️');
      });
    }
    return;
  }
  a.href = item.dataUrl;
  a.download = `${safeBase}-${item.width}x${item.height}.${isGif ? 'gif' : 'png'}`;
  a.click();
  toast('Downloaded', `${item.width} × ${item.height} ${isGif ? 'GIF' : 'PNG'}`, isGif ? '🎞️' : '🖼️');
}

export async function snapshotImageItemToPng(item: GeneratedImageItem): Promise<ImageReferencePayload> {
  const label = item.label || `${item.width} × ${item.height}`;
  const isNativeRaster = /^image\/(png|jpeg|webp)$/i.test(item.mimeType || '');
  if (isNativeRaster && item.dataUrl?.startsWith('data:image/')) {
    return { dataUrl: item.dataUrl, mimeType: item.mimeType || 'image/png', label };
  }
  const src = item.dataUrl || (item.svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(item.svg) : '');
  if (!src) {
    return { dataUrl: '', mimeType: 'image/png', label };
  }
  const maxEdge = 1024;
  const scale = Math.min(1, maxEdge / Math.max(1, item.width, item.height));
  const w = Math.max(64, Math.round(item.width * scale));
  const h = Math.max(64, Math.round(item.height * scale));
  const dataUrl = await new Promise<string>((resolve) => {
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      if (!ctx) return resolve(src);
      ctx.drawImage(im, 0, 0, w, h);
      resolve(cv.toDataURL('image/png'));
    };
    im.onerror = () => resolve(src);
    im.src = src;
  });
  return { dataUrl, mimeType: 'image/png', label };
}

export function openImageStudioLightbox(
  item: GeneratedImageItem,
  meta?: GeneratedImageMeta,
  onEdit?: (item: GeneratedImageItem) => void
): void {
  const isGif = item.mimeType === 'image/gif' || meta?.outputKind === 'gif';
  const stage = mk('div', 'img-studio-lightbox');

  const topInfo = mk('div', 'img-lb-hdr');
  const title = mk('div', 'img-lb-title', item.label || (isGif ? 'Animated GIF' : 'DDG Image 27'));
  const specParts = [`${item.width} × ${item.height} px`];
  if (meta) {
    const gtLabel = meta.gifTier ? GIF_TIER_CONFIG[meta.gifTier]?.label : 'Animated GIF';
    const loopInfo = isGif && meta.gifDurationSec ? `${gtLabel} · ${formatDurationLabel(meta.gifDurationSec)} loop` : gtLabel;
    specParts.push(isGif ? loopInfo : IMAGE_RESOLUTION_CONFIG[meta.resolution]?.label || meta.resolution, meta.aspectRatio);
  }
  const spec = mk('div', 'img-lb-meta', specParts.join(' · '));
  topInfo.append(title, spec);

  const imgWrap = mk('div', 'img-lb-canvas');
  const img = mk('img', 'img-lb-img');
  img.src = item.dataUrl || (item.svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(item.svg) : '');
  img.alt = meta?.prompt || item.label;
  img.setAttribute('referrerPolicy', 'no-referrer');
  imgWrap.appendChild(img);

  const bar = mk('div', 'img-lb-bar');
  const dlMain = mk('button', 'btn btn-accent', isGif ? '⬇ Download GIF' : '⬇ Download PNG');
  dlMain.type = 'button';
  dlMain.onclick = () =>
    downloadImageItem(item, meta?.prompt || item.label, isGif ? 'gif' : 'png', meta?.gifDurationSec, meta?.gifTier);
  bar.appendChild(dlMain);

  if (isGif && item.svg && (meta?.gifTier === 'big' || meta?.gifTier === 'hd')) {
    const masterResLbl = meta?.resolution === '8k' ? '8K' : meta?.resolution === '4k' ? '4K' : '1440p';
    const dlMasterPng = mk('button', 'btn', `⬇ ${masterResLbl} PNG`);
    dlMasterPng.type = 'button';
    dlMasterPng.onclick = () => downloadImageItem(item, meta?.prompt || item.label, 'png');
    bar.appendChild(dlMasterPng);
  }

  if (item.svg && (!isGif || meta?.gifTier === 'big' || meta?.gifTier === 'hd')) {
    const dlSvg = mk('button', 'btn', '⬇ SVG');
    dlSvg.type = 'button';
    dlSvg.onclick = () => downloadImageItem(item, meta?.prompt || item.label, 'svg');
    bar.appendChild(dlSvg);
  }
  if (onEdit) {
    const editBtn = mk('button', 'btn', '🎨 Edit');
    editBtn.type = 'button';
    editBtn.onclick = () => {
      exitGameFullscreen();
      onEdit(item);
    };
    bar.appendChild(editBtn);
  }

  stage.append(topInfo, imgWrap, bar);
  enterGameFullscreen({ content: stage });
}

export function renderImageResultBlock(
  msg: ChatMessage,
  handlers: {
    compact?: boolean;
    onEditImage?: (item: GeneratedImageItem) => void;
    onRerun?: () => void;
    onSelectCompare?: (idx: number) => void;
  } = {}
): HTMLElement {
  const wrap = mk('div', 'img-result-wrap' + (handlers.compact ? ' compact' : ''));
  const images = msg.images || [];
  const meta = msg.imageMeta;
  const isGifMsg = meta?.outputKind === 'gif' || images.some((it) => it.mimeType === 'image/gif');

  if (meta) {
    const tierCfg = IMAGE_TIER_CONFIG[meta.mode];
    const resCfg = IMAGE_RESOLUTION_CONFIG[meta.resolution];
    const secStr = `${(meta.elapsedMs / 1000).toFixed(1)}s`;
    const loopLen = meta.gifDurationSec ? `${formatDurationLabel(meta.gifDurationSec)} loop · ` : '';
    const gifTierInfo = meta.gifTier ? GIF_TIER_CONFIG[meta.gifTier] : GIF_TIER_CONFIG.fast;
    const gifResTag = meta.gifTier === 'big' ? (resCfg?.label || '4K') : gifTierInfo.resLabel;
    const metaText = isGifMsg
      ? `🎞️ Animated GIF · ${gifTierInfo.label} (${gifResTag}) · 24 fps · ${loopLen}${
          meta.gifPreset ? GIF_PRESET_CONFIG[meta.gifPreset]?.label || meta.gifPreset : meta.aspectRatio
        } (${meta.aspectRatio}) · ${meta.width} × ${meta.height} px · ${secStr}`
      : `${tierCfg?.label || meta.mode} · ${resCfg?.label || meta.resolution} · ${meta.width} × ${meta.height} px · ${meta.aspectRatio} · ${secStr}`;
    wrap.appendChild(mk('div', 'img-meta-line', metaText));
  }

  const grid = mk('div', 'img-gallery-grid' + (images.length > 1 ? ' compare' : ' single'));
  images.forEach((item, idx) => {
    const itemIsGif = item.mimeType === 'image/gif' || isGifMsg;
    const card = mk('div', 'img-gallery-card' + (msg.selectedImageIdx === idx ? ' chosen' : ''));

    const frame = mk('div', 'img-frame');
    frame.style.aspectRatio = `${item.width} / ${item.height}`;
    const img = mk('img', 'img-preview');
    img.src = item.dataUrl || (item.svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(item.svg) : '');
    img.alt = meta?.prompt || item.label;
    img.setAttribute('referrerPolicy', 'no-referrer');
    img.onclick = () => openImageStudioLightbox(item, meta, handlers.onEditImage);
    frame.appendChild(img);

    const cardFoot = mk('div', 'img-card-foot');
    const lblText =
      images.length > 1
        ? `${item.label}${msg.selectedImageIdx === idx ? ' · Selected' : ''}`
        : `${item.label} · ${item.width} × ${item.height}${itemIsGif ? ' GIF' : ''}`;
    const lbl = mk('div', 'img-card-lbl', lblText);

    const acts = mk('div', 'img-card-acts');
    if (images.length > 1 && handlers.onSelectCompare) {
      const pickBtn = mk('button', 'btn' + (msg.selectedImageIdx === idx ? ' btn-accent' : ''), msg.selectedImageIdx === idx ? '✓ Kept' : 'Keep');
      pickBtn.type = 'button';
      pickBtn.onclick = () => handlers.onSelectCompare?.(idx);
      acts.appendChild(pickBtn);
    }

    const fsBtn = mk('button', 'btn', '⛶ Full');
    fsBtn.type = 'button';
    fsBtn.onclick = () => openImageStudioLightbox(item, meta, handlers.onEditImage);

    const dlBtn = mk('button', 'btn', itemIsGif ? '⬇ GIF' : '⬇ PNG');
    dlBtn.type = 'button';
    dlBtn.onclick = () =>
      downloadImageItem(item, meta?.prompt || item.label, itemIsGif ? 'gif' : 'png', meta?.gifDurationSec, meta?.gifTier);

    acts.append(fsBtn, dlBtn);

    if (itemIsGif && item.svg && meta?.gifTier === 'big') {
      const pngTag = meta?.resolution === '8k' ? '8K PNG' : '4K PNG';
      const pngBtn = mk('button', 'btn', `⬇ ${pngTag}`);
      pngBtn.type = 'button';
      pngBtn.onclick = () => downloadImageItem(item, meta?.prompt || item.label, 'png');
      acts.appendChild(pngBtn);
    }

    if (handlers.onEditImage) {
      const editBtn = mk('button', 'btn', '🎨 Edit');
      editBtn.type = 'button';
      editBtn.onclick = () => handlers.onEditImage?.(item);
      acts.appendChild(editBtn);
    }

    cardFoot.append(lbl, acts);
    card.append(frame, cardFoot);
    grid.appendChild(card);
  });

  wrap.appendChild(grid);

  if (handlers.onRerun) {
    const bar = mk('div', 'img-result-foot');
    const rerunBtn = mk('button', 'btn', '↻ Re-run Options');
    rerunBtn.type = 'button';
    rerunBtn.onclick = handlers.onRerun;
    bar.appendChild(rerunBtn);
    wrap.appendChild(bar);
  }

  return wrap;
}
