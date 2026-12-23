import {
  GIF_PRESET_CONFIG,
  GIF_PRESET_ORDER,
  VIDEO_DEFAULT_DURATION_SEC,
  VIDEO_DURATION_PRESETS,
  VIDEO_MAX_DURATION_SEC,
  VIDEO_MIN_DURATION_SEC,
  VIDEO_MODEL_ID,
  VIDEO_TIER_CONFIG,
  VIDEO_TIER_ORDER,
  VideoBigResId,
  VideoPresetId,
  VideoTierId,
  clampVideoDurationSec,
  computeGifDimensions,
  formatVideoClock,
  formatVideoDuration,
} from './constants';
import {
  ChatMessage,
  GeneratedVideoMeta,
  VideoBackdropKind,
  VideoCameraKind,
  VideoParticleKind,
  VideoResearchMeta,
  VideoResearchSource,
  VideoResearchSourceCategory,
  VideoSceneSpec,
  isVideoModelSelected,
  serverAiState,
  settings,
} from './state';
import { checkServerGeminiStatus } from './ai';
import { enablePlaybackAudioSession, synthesizeAmbientLoopWav } from './audio';
import { enterGameFullscreen, mk, toast } from './utils';

export const VIDEO_STARTER_PROMPTS: string[] = [
  'Create a 30s cyberpunk rain city short film with neon reflections & synthwave sky',
  'Make a 1m scenic mountain sunrise timelapse with aurora night & golden clouds',
  'Build a 2m deep-space voyage past ringed planets, nebulas & shooting stars',
  'Direct a 5m fantasy castle saga shifting from dawn forest to storm citadel',
];

export interface VideoStudioSelection {
  videoTier: VideoTierId;
  videoBigRes?: VideoBigResId;
  videoPreset: VideoPresetId;
  durationSec: number;
  width: number;
  height: number;
  aspectRatio: '9:16' | '16:9';
  resLabel: string;
}

const VALID_BACKDROPS: VideoBackdropKind[] = [
  'city',
  'mountains',
  'ocean',
  'space',
  'forest',
  'castle',
  'desert',
  'neon',
  'abstract',
];
const VALID_PARTICLES: VideoParticleKind[] = [
  'stars',
  'rain',
  'snow',
  'embers',
  'sakura',
  'dust',
  'fireflies',
  'sparkles',
];
const VALID_CAMERAS: VideoCameraKind[] = [
  'pan-right',
  'pan-left',
  'zoom-in',
  'pull-back',
  'orbit',
  'drift',
];

let lastVideoTier: VideoTierId = 'fast';
let lastVideoBigRes: VideoBigResId = '4k';
let lastVideoDurationSec: number = VIDEO_DEFAULT_DURATION_SEC;

export function isVideoQuery(raw: string): boolean {
  const q = String(raw || '').toLowerCase().trim();
  if (!q) return false;
  if (/\b(youtube|short[s]?\s+feed|watch\s+|search\s+|explain\s+|what\s+is\s+|how\s+to\s+fix|html\s+game|3d\s+game)\b/.test(q)) {
    return false;
  }
  return /\b(make|create|generate|render|build|direct|produce)\b.{0,32}\b(video|movie|short\s*film|animation|clip|trailer|timelapse|music\s*video)\b/.test(
    q
  );
}

export function shouldPromptVideoStudio(raw: string): boolean {
  if (isVideoModelSelected()) return true;
  return isVideoQuery(raw);
}

export function computeSceneCountForDuration(durationSec: number): number {
  if (durationSec <= 10) return 2;
  if (durationSec <= 25) return 3;
  if (durationSec <= 45) return 4;
  if (durationSec <= 90) return 6;
  if (durationSec <= 150) return 8;
  if (durationSec <= 240) return 10;
  return 12;
}

function clampByte(n: unknown, fallback: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(255, Math.round(v)));
}

function safeRgb(v: unknown, fb: [number, number, number]): [number, number, number] {
  if (!Array.isArray(v) || v.length < 3) return fb;
  return [clampByte(v[0], fb[0]), clampByte(v[1], fb[1]), clampByte(v[2], fb[2])];
}

function safeHex(v: unknown, fb: string): string {
  const s = String(v || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fb;
}

function safeText(v: unknown, fb: string, maxLen = 120): string {
  const s = String(v || '').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, maxLen) : fb;
}

function pickBackdropFromPrompt(p: string): VideoBackdropKind {
  const s = p.toLowerCase();
  if (/cyberpunk|synth|vaporwave|retro\s*80|neon\s*grid/.test(s)) return 'neon';
  if (/city|tokyo|street|skyline|downtown|rain\s*city|building/.test(s)) return 'city';
  if (/space|galaxy|nebula|planet|star|cosmos|orbit|moon|rocket|sci[\s-]?fi/.test(s)) return 'space';
  if (/ocean|sea|beach|wave|island|pirate|sunset\s*water|coast/.test(s)) return 'ocean';
  if (/forest|wood|jungle|tree|sakura|cherry|nature|firefl/.test(s)) return 'forest';
  if (/castle|knight|dragon|fantasy|kingdom|citadel|medieval|gothic/.test(s)) return 'castle';
  if (/desert|dune|pyramid|canyon|sand|wasteland|mars/.test(s)) return 'desert';
  if (/abstract|aurora|magic|energy|music|dream|visualizer/.test(s)) return 'abstract';
  return 'mountains';
}

const BACKDROP_PALETTES: Record<
  VideoBackdropKind,
  {
    skyTop: [number, number, number];
    skyMid: [number, number, number];
    skyHor: [number, number, number];
    groundRgb: [number, number, number];
    accent: string;
    particles: VideoParticleKind;
    chords: number[];
  }
> = {
  city: {
    skyTop: [10, 16, 40],
    skyMid: [28, 34, 78],
    skyHor: [110, 56, 118],
    groundRgb: [14, 18, 34],
    accent: '#38bdf8',
    particles: 'rain',
    chords: [130.8, 164.8, 196.0, 146.8],
  },
  neon: {
    skyTop: [14, 8, 36],
    skyMid: [58, 16, 86],
    skyHor: [236, 72, 153],
    groundRgb: [18, 8, 38],
    accent: '#f472b6',
    particles: 'sparkles',
    chords: [110.0, 146.8, 164.8, 196.0],
  },
  space: {
    skyTop: [4, 6, 18],
    skyMid: [16, 18, 48],
    skyHor: [48, 32, 92],
    groundRgb: [8, 10, 26],
    accent: '#a78bfa',
    particles: 'stars',
    chords: [146.8, 220.0, 174.6, 130.8],
  },
  ocean: {
    skyTop: [18, 44, 88],
    skyMid: [54, 102, 156],
    skyHor: [248, 182, 128],
    groundRgb: [14, 58, 92],
    accent: '#38bdf8',
    particles: 'sparkles',
    chords: [196.0, 164.8, 146.8, 130.8],
  },
  forest: {
    skyTop: [14, 42, 48],
    skyMid: [34, 86, 82],
    skyHor: [168, 212, 154],
    groundRgb: [14, 34, 24],
    accent: '#4ade80',
    particles: 'fireflies',
    chords: [174.6, 130.8, 196.0, 146.8],
  },
  castle: {
    skyTop: [16, 22, 48],
    skyMid: [44, 42, 82],
    skyHor: [186, 118, 92],
    groundRgb: [22, 22, 34],
    accent: '#fbbf24',
    particles: 'embers',
    chords: [110.0, 130.8, 164.8, 146.8],
  },
  desert: {
    skyTop: [36, 52, 102],
    skyMid: [148, 96, 78],
    skyHor: [252, 196, 116],
    groundRgb: [142, 84, 42],
    accent: '#fb923c',
    particles: 'dust',
    chords: [146.8, 164.8, 110.0, 130.8],
  },
  mountains: {
    skyTop: [16, 38, 86],
    skyMid: [66, 104, 158],
    skyHor: [248, 196, 146],
    groundRgb: [24, 36, 56],
    accent: '#fbbf24',
    particles: 'snow',
    chords: [130.8, 196.0, 164.8, 146.8],
  },
  abstract: {
    skyTop: [10, 14, 34],
    skyMid: [32, 22, 74],
    skyHor: [56, 138, 168],
    groundRgb: [12, 16, 36],
    accent: '#22d3ee',
    particles: 'sparkles',
    chords: [164.8, 196.0, 220.0, 146.8],
  },
};

export function synthesizeFallbackStoryboard(
  prompt: string,
  durationSec: number
): { title: string; subtitle: string; scenes: VideoSceneSpec[] } {
  const cleanP = safeText(prompt, 'Cinematic Horizon', 72);
  const primary = pickBackdropFromPrompt(prompt);
  const pal = BACKDROP_PALETTES[primary];
  const count = computeSceneCountForDuration(durationSec);
  const perScene = durationSec / count;
  const secondaryOrder: VideoBackdropKind[] = [
    primary,
    primary === 'city' ? 'neon' : primary === 'mountains' ? 'forest' : primary === 'space' ? 'abstract' : 'mountains',
    primary === 'ocean' ? 'mountains' : primary === 'castle' ? 'forest' : 'abstract',
    primary === 'desert' ? 'space' : primary === 'neon' ? 'city' : 'ocean',
  ];

  const actLabels = [
    'Opening Shot',
    'Rising Light',
    'Across the Horizon',
    'Deep Atmosphere',
    'Golden Turning Point',
    'Beyond the Ridge',
    'Twilight Drift',
    'Electric Pulse',
    'Silent Orbit',
    'Storm & Radiance',
    'Final Ascent',
    'Closing Echo',
  ];
  const words = cleanP.replace(/^(create|make|generate|render|build|direct)\s+(a|an|me)?\s*(\d+[sm]\s*)?/i, '').trim();
  const titleBase = words
    ? words.slice(0, 44).replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Cinematic Vision';

  const scenes: VideoSceneSpec[] = [];
  for (let i = 0; i < count; i++) {
    const bd = i === 0 || i === count - 1 ? primary : secondaryOrder[i % secondaryOrder.length];
    const p = BACKDROP_PALETTES[bd];
    const tFrac = count > 1 ? i / (count - 1) : 0.35;
    // Shift lighting across the film arc (dawn -> bright -> golden hour -> night -> sunrise)
    const timeOfDay = 0.22 + Math.sin(tFrac * Math.PI * 1.4) * 0.28 + 0.14;
    const duskBoost = Math.max(0, 1 - Math.abs(timeOfDay - 0.5) * 3.5);
    const skyHor: [number, number, number] = [
      clampByte(p.skyHor[0] + duskBoost * 38 - (i % 2 === 1 ? 18 : 0), p.skyHor[0]),
      clampByte(p.skyHor[1] + duskBoost * 12, p.skyHor[1]),
      clampByte(p.skyHor[2] - duskBoost * 18 + (i % 3 === 2 ? 28 : 0), p.skyHor[2]),
    ];
    const caption =
      i === 0
        ? `Entering the world of ${titleBase}.`
        : i === count - 1
        ? `The light settles across ${bd === 'city' ? 'the sleeping skyline' : bd === 'space' ? 'the endless stars' : 'the quiet horizon'}.`
        : `${actLabels[i % actLabels.length]} — ${titleBase}.`;
    scenes.push({
      title: `${i + 1}. ${actLabels[i % actLabels.length]}`,
      caption,
      backdrop: bd,
      particles: i === 0 ? pal.particles : p.particles,
      camera: VALID_CAMERAS[i % VALID_CAMERAS.length],
      skyTop: p.skyTop,
      skyMid: p.skyMid,
      skyHor,
      groundRgb: p.groundRgb,
      accent: p.accent,
      timeOfDay: Math.max(0.08, Math.min(0.95, timeOfDay)),
      chordHz: p.chords[i % p.chords.length],
      durationSec: perScene,
    });
  }

  return {
    title: titleBase,
    subtitle: `${formatVideoDuration(durationSec)} · ${count} Chapters · ${primary.toUpperCase()}`,
    scenes,
  };
}

function parseDirectorStoryboard(
  rawText: string,
  prompt: string,
  durationSec: number
): { title: string; subtitle: string; scenes: VideoSceneSpec[]; aiDirected: boolean } {
  const fallback = synthesizeFallbackStoryboard(prompt, durationSec);
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start === -1 || end <= start) return { ...fallback, aiDirected: false };

  try {
    const cleaned = rawText.slice(start, end + 1);
    const obj = JSON.parse(cleaned) as Record<string, unknown>;
    const rawScenes = Array.isArray(obj.scenes) ? obj.scenes : [];
    if (!rawScenes.length) return { ...fallback, aiDirected: false };

    const targetCount = computeSceneCountForDuration(durationSec);
    const scenes: VideoSceneSpec[] = [];
    for (let i = 0; i < targetCount; i++) {
      const src = (rawScenes[i] || rawScenes[i % rawScenes.length] || {}) as Record<string, unknown>;
      const fb = fallback.scenes[i] || fallback.scenes[0];
      const bdRaw = String(src.backdrop || '').toLowerCase() as VideoBackdropKind;
      const backdrop = VALID_BACKDROPS.includes(bdRaw) ? bdRaw : fb.backdrop;
      const ptRaw = String(src.particles || '').toLowerCase() as VideoParticleKind;
      const particles = VALID_PARTICLES.includes(ptRaw) ? ptRaw : fb.particles;
      const cmRaw = String(src.camera || '').toLowerCase() as VideoCameraKind;
      const camera = VALID_CAMERAS.includes(cmRaw) ? cmRaw : fb.camera;
      const tod = Number(src.timeOfDay);
      const hz = Number(src.chordHz);
      scenes.push({
        title: safeText(src.title, fb.title, 48),
        caption: safeText(src.caption, fb.caption, 110),
        backdrop,
        particles,
        camera,
        skyTop: safeRgb(src.skyTop, fb.skyTop),
        skyMid: safeRgb(src.skyMid, fb.skyMid),
        skyHor: safeRgb(src.skyHor, fb.skyHor),
        groundRgb: safeRgb(src.groundRgb, fb.groundRgb),
        accent: safeHex(src.accent, fb.accent),
        timeOfDay: Number.isFinite(tod) ? Math.max(0.05, Math.min(0.95, tod)) : fb.timeOfDay,
        chordHz: Number.isFinite(hz) && hz >= 70 && hz <= 440 ? hz : fb.chordHz,
        durationSec: durationSec / targetCount,
      });
    }

    return {
      title: safeText(obj.title, fallback.title, 60),
      subtitle: safeText(obj.subtitle, fallback.subtitle, 80),
      scenes,
      aiDirected: true,
    };
  } catch {
    return { ...fallback, aiDirected: false };
  }
}

// =========================================================================
// Deep 100-Page Web Research (All 12 DDG 2.0 Sources) + Live Progress Panel
// =========================================================================
export const VIDEO_RESEARCH_INDEX_NAMES: string[] = [
  'DuckDuckGo',
  'Wikipedia',
  'Wikidata',
  'Wikimedia Commons',
  'OpenAlex',
  'Hacker News',
  'Reddit',
  'Open Library',
  'GitHub',
  'Internet Archive',
  'Podcasts',
  'YouTube',
];

export interface VideoResearchProgressEvent {
  type: 'phase' | 'index' | 'page' | 'done';
  phase?: 'discovering' | 'reading' | 'synthesizing';
  message?: string;
  name?: string;
  count?: number;
  totalIndexesDone?: number;
  totalIndexes?: number;
  totalCandidates?: number;
  targetPages?: number;
  pagesAttempted?: number;
  pagesRead?: number;
  pagesSkipped?: number;
  skipped?: boolean;
  domain?: string;
  title?: string;
  entry?: VideoResearchSource;
  indexesHit?: string[];
  research?: VideoResearchMeta;
}

export interface VideoResearchController {
  element: HTMLElement;
  update: (evt: VideoResearchProgressEvent) => void;
  markDone: (meta: VideoResearchMeta) => void;
  setSkipHandler: (fn: () => void) => void;
}

function safeHttpUrl(raw: string): string {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    // invalid
  }
  return '';
}

function extractVisualCuesLocal(sources: VideoResearchSource[]): string[] {
  const counts = new Map<string, number>();
  const re = /\b(neon|cyberpunk|rain|fog|mist|aurora|dawn|dusk|sunset|sunrise|twilight|midnight|starlight|galaxy|nebula|ocean|waves|desert|dunes|mountain|glacier|volcano|forest|jungle|castle|citadel|temple|skyline|lantern|ember|snow|blizzard|crystal|golden|crimson|emerald|indigo|violet|shadow|reflection|thunder|storm|cloud|horizon|meadow|canyon)\b/gi;
  for (const s of sources) {
    const hay = `${s.title} ${s.excerpt}`;
    let m: RegExpExecArray | null;
    while ((m = re.exec(hay)) !== null) {
      const w = m[1].toLowerCase();
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w]) => w);
}

function buildLocalResearchMeta(
  sources: VideoResearchSource[],
  indexesHit: string[],
  stats: {
    targetPages: number;
    totalCandidates: number;
    pagesAttempted: number;
    pagesRead: number;
    pagesSkipped: number;
    elapsedMs: number;
    skippedEarly?: boolean;
    offlineFallback?: boolean;
  }
): VideoResearchMeta {
  const usable = sources.filter((s) => s.excerpt && s.excerpt.trim().length >= 20);
  const keyFacts = usable.slice(0, 14).map((s) => `[${s.sourceIndex}] ${s.excerpt.slice(0, 220)}`);
  const visualCues = extractVisualCuesLocal(usable);
  const dossierSummary = usable
    .slice(0, 5)
    .map((s) => `${s.title}: ${s.excerpt.slice(0, 160)}`)
    .join(' | ')
    .slice(0, 900);
  return {
    ...stats,
    indexesHit,
    dossierSummary,
    keyFacts,
    visualCues,
    sources: sources.slice(0, stats.targetPages),
  };
}

export function createVideoResearchPanel(opts: { compact?: boolean } = {}): VideoResearchController {
  const root = mk('div', 'vid-research-live' + (opts.compact ? ' compact' : ''));

  const hdr = mk('div', 'vid-rl-hdr');
  const titleWrap = mk('div', 'vid-rl-title-wrap');
  const pulseDot = mk('span', 'vid-rl-dot');
  const titleTxt = mk('span', 'vid-rl-title', '🌐 Deep Web Research · 0 / 100 pages');
  titleWrap.append(pulseDot, titleTxt);

  const skipBtn = mk('button', 'btn vid-rl-skip', '⏭ Skip & Direct Now') as HTMLButtonElement;
  skipBtn.type = 'button';
  hdr.append(titleWrap, skipBtn);

  const barTrack = mk('div', 'vid-rl-track');
  const barFill = mk('div', 'vid-rl-fill');
  barTrack.appendChild(barFill);

  const idxGrid = mk('div', 'vid-rl-indexes');
  const idxMap = new Map<string, HTMLElement>();
  VIDEO_RESEARCH_INDEX_NAMES.forEach((name) => {
    const chip = mk('span', 'vid-rl-idx', name);
    idxMap.set(name, chip);
    idxGrid.appendChild(chip);
  });

  const ticker = mk('div', 'vid-rl-ticker', 'Initializing 12 DDG 2.0 web indexes…');

  root.append(hdr, barTrack, idxGrid, ticker);

  let skipHandler: (() => void) | null = null;
  skipBtn.onclick = () => {
    skipBtn.disabled = true;
    skipBtn.textContent = 'Starting Director…';
    skipHandler?.();
  };

  return {
    element: root,
    setSkipHandler: (fn) => {
      skipHandler = fn;
    },
    update: (evt) => {
      if (evt.type === 'phase') {
        if (evt.message) ticker.textContent = evt.message;
        if (evt.phase === 'reading' && evt.targetPages) {
          titleTxt.textContent = `🌐 Deep Web Research · 0 / ${evt.targetPages} pages`;
        }
      } else if (evt.type === 'index' && evt.name) {
        const chip = idxMap.get(evt.name);
        if (chip) {
          const cnt = evt.count || 0;
          chip.classList.toggle('hit', cnt > 0);
          chip.classList.toggle('miss', cnt === 0);
          chip.textContent = cnt > 0 ? `${evt.name} · ${cnt}` : evt.name;
        }
        if (typeof evt.totalCandidates === 'number') {
          ticker.textContent = `Scanned ${evt.totalIndexesDone || 0}/${evt.totalIndexes || 12} DDG 2.0 indexes · ${evt.totalCandidates} unique pages queued…`;
        }
      } else if (evt.type === 'page') {
        const read = evt.pagesRead || 0;
        const target = evt.targetPages || 100;
        const skipped = evt.pagesSkipped || 0;
        const pct = Math.min(100, Math.round((read / Math.max(1, target)) * 100));
        barFill.style.width = `${pct}%`;
        titleTxt.textContent = `🌐 Deep Web Research · ${read} / ${target} pages read${skipped ? ` (${skipped} skipped)` : ''}`;
        if (evt.entry) {
          ticker.textContent = `Read ${evt.entry.domain} — ${evt.entry.title}`;
        } else if (evt.skipped && evt.domain) {
          ticker.textContent = `Skipped ${evt.domain} (blocked/timeout), trying next candidate…`;
        }
      }
    },
    markDone: (meta) => {
      root.classList.add('done');
      pulseDot.classList.add('done');
      skipBtn.style.display = 'none';
      const pct = Math.min(100, Math.round((meta.pagesRead / Math.max(1, meta.targetPages)) * 100));
      barFill.style.width = `${meta.offlineFallback ? 100 : pct}%`;
      const sec = (meta.elapsedMs / 1000).toFixed(1);
      if (meta.offlineFallback) {
        titleTxt.textContent = `🌐 Web Research Unavailable · Using Built-In Cinema Knowledge`;
        ticker.textContent = 'Directing video from prompt cues…';
      } else if (meta.skippedEarly) {
        titleTxt.textContent = `✓ Research Skipped Early · ${meta.pagesRead}/${meta.targetPages} pages read (${meta.indexesHit.length} sources · ${sec}s)`;
        ticker.textContent = meta.visualCues.length
          ? `Visual cues gathered: ${meta.visualCues.slice(0, 6).join(', ')} — directing storyboard now…`
          : 'Proceeding straight to storyboard direction with gathered context…';
      } else {
        titleTxt.textContent = `✓ Read ${meta.pagesRead}/${meta.targetPages} pages across ${meta.indexesHit.length} DDG 2.0 sources · ${sec}s`;
        ticker.textContent = meta.visualCues.length
          ? `Visual cues: ${meta.visualCues.slice(0, 7).join(', ')} — directing storyboard now…`
          : `Context dossier ready (${meta.keyFacts.length} key facts) — directing storyboard now…`;
      }
    },
  };
}

export async function streamDeepVideoResearch(
  prompt: string,
  opts: {
    targetPages?: number;
    skipSignal?: AbortSignal;
    onEvent?: (evt: VideoResearchProgressEvent) => void;
  } = {}
): Promise<VideoResearchMeta> {
  const targetPages = Math.max(10, Math.min(100, opts.targetPages || 100));
  const t0 = performance.now();
  const collected: VideoResearchSource[] = [];
  const indexesHitSet = new Set<string>();
  let totalCandidates = 0;
  let pagesAttempted = 0;
  let pagesRead = 0;
  let pagesSkipped = 0;

  const ctrl = new AbortController();
  const onSkipAbort = () => ctrl.abort();
  if (opts.skipSignal) {
    if (opts.skipSignal.aborted) {
      return buildLocalResearchMeta([], [], {
        targetPages,
        totalCandidates: 0,
        pagesAttempted: 0,
        pagesRead: 0,
        pagesSkipped: 0,
        elapsedMs: 1,
        skippedEarly: true,
      });
    }
    opts.skipSignal.addEventListener('abort', onSkipAbort, { once: true });
  }

  try {
    const res = await fetch('/api/video/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, targetPages }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`HTTP ${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx = buf.indexOf('\n\n');
      while (idx !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of frame.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const js = line.slice(5).trim();
          if (!js) continue;
          try {
            const evt = JSON.parse(js) as VideoResearchProgressEvent;
            if (evt.type === 'index' && evt.name && (evt.count || 0) > 0) {
              indexesHitSet.add(evt.name);
            }
            if (typeof evt.totalCandidates === 'number') totalCandidates = evt.totalCandidates;
            if (typeof evt.pagesAttempted === 'number') pagesAttempted = evt.pagesAttempted;
            if (typeof evt.pagesRead === 'number') pagesRead = evt.pagesRead;
            if (typeof evt.pagesSkipped === 'number') pagesSkipped = evt.pagesSkipped;
            if (evt.type === 'page' && evt.entry) {
              collected.push(evt.entry);
            }
            if (evt.type === 'done' && evt.research) {
              opts.onEvent?.(evt);
              return evt.research;
            }
            opts.onEvent?.(evt);
          } catch {
            // ignore malformed SSE chunk
          }
        }
        idx = buf.indexOf('\n\n');
      }
    }
    return buildLocalResearchMeta(collected, Array.from(indexesHitSet), {
      targetPages,
      totalCandidates,
      pagesAttempted,
      pagesRead: collected.length,
      pagesSkipped,
      elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
    });
  } catch {
    if (opts.skipSignal?.aborted) {
      return buildLocalResearchMeta(collected, Array.from(indexesHitSet), {
        targetPages,
        totalCandidates,
        pagesAttempted,
        pagesRead: collected.length,
        pagesSkipped,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
        skippedEarly: true,
      });
    }
    return buildLocalResearchMeta(collected, Array.from(indexesHitSet), {
      targetPages,
      totalCandidates,
      pagesAttempted,
      pagesRead: collected.length,
      pagesSkipped,
      elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
      offlineFallback: collected.length === 0,
    });
  } finally {
    opts.skipSignal?.removeEventListener('abort', onSkipAbort);
  }
}

export function enrichStoryboardWithResearch(
  board: { title: string; subtitle: string; scenes: VideoSceneSpec[] },
  research: VideoResearchMeta
): { title: string; subtitle: string; scenes: VideoSceneSpec[] } {
  if (!research.sources.length) return board;

  const topTitle = research.sources[0]?.title.replace(/\s+[—-]\s+(Wikipedia|Wikidata|GitHub|Archive|Podcast|Wikimedia).*$/i, '').trim();
  const cueHint = research.visualCues.join(' ');
  const cueBackdrop: VideoBackdropKind | null = cueHint
    ? pickBackdropFromPrompt(cueHint)
    : null;

  const facts = research.keyFacts.map((f) =>
    f.replace(/^\[[^\]]+\]\s*/, '').replace(/\s+/g, ' ').trim()
  );
  const subtitle = topTitle && topTitle.length >= 3 && topTitle.length <= 56
    ? `Informed by ${research.pagesRead} web pages · ${topTitle}`
    : `Grounded in ${research.pagesRead} web pages across ${research.indexesHit.length} sources`;

  const scenes = board.scenes.map((sc, idx) => {
    const factRaw = facts[idx % Math.max(1, facts.length)] || '';
    const shortCap = factRaw
      ? factRaw.split(/(?<=[.!?])\s+/)[0].slice(0, 92).trim()
      : sc.caption;
    const shouldSwapBackdrop =
      idx > 0 && idx < board.scenes.length - 1 && idx % 3 === 1 && cueBackdrop;
    const bd = shouldSwapBackdrop ? cueBackdrop : sc.backdrop;
    const pal = BACKDROP_PALETTES[bd];
    return {
      ...sc,
      backdrop: bd,
      particles: shouldSwapBackdrop ? pal.particles : sc.particles,
      caption: shortCap.length >= 18 ? shortCap : sc.caption,
      accent: shouldSwapBackdrop ? pal.accent : sc.accent,
    };
  });

  return {
    title: board.title,
    subtitle: safeText(subtitle, board.subtitle, 80),
    scenes,
  };
}

function formatDossierForDirector(research: VideoResearchMeta): string {
  if (!research.sources.length) return '';
  const factsBlock = research.keyFacts.slice(0, 12).map((f, i) => `${i + 1}. ${f}`).join('\n');
  const cuesLine = research.visualCues.length ? research.visualCues.join(', ') : 'cinematic atmosphere';
  const topSources = research.sources.slice(0, 8).map((s) => `${s.sourceIndex}: ${s.title}`).join('; ');
  return `DEEP WEB RESEARCH CONTEXT (${research.pagesRead} pages read across ${research.indexesHit.join(', ')}):
Visual/Atmosphere Cues: ${cuesLine}
Top Sources: ${topSources}
Key Facts & Story Context:
${factsBlock}

Weave these real details, authentic names, visual moods, and narrative beats naturally into the film title, scene titles, captions, backdrops, and color progression.`;
}

async function callDirectorStream(
  promptText: string,
  thinkingLevel: 'medium' | 'high',
  timeoutMs: number,
  onDelta?: (acc: string) => void,
  useGrounding = false
): Promise<string> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/gemini/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: promptText,
        history: [],
        model: 'gemini-3-flash-preview',
        thinkingLevel,
        systemInstruction:
          'You are DDG Video 27 Film Director. Output ONLY valid JSON matching the requested storyboard schema. Ground scene titles, captions, moods, and locations in the provided web research context. No markdown commentary outside the JSON.',
        useGrounding,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let accum = '';
    let finalText = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx = buf.indexOf('\n\n');
      while (idx !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of frame.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const js = line.slice(5).trim();
          if (!js) continue;
          try {
            const evt = JSON.parse(js) as { type?: string; text?: string; error?: string };
            if (evt.type === 'delta' && evt.text) {
              accum += evt.text;
              onDelta?.(accum);
            } else if (evt.type === 'done') {
              finalText = String(evt.text || accum).trim();
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Video director error');
            }
          } catch (e) {
            if (e instanceof Error && !e.message.includes('JSON')) throw e;
          }
        }
        idx = buf.indexOf('\n\n');
      }
    }
    return (finalText || accum).trim();
  } finally {
    clearTimeout(timer);
  }
}

export async function runVideoStudioGeneration(
  prompt: string,
  sel: VideoStudioSelection,
  opts: {
    onPercent?: (pct: number, stage?: string) => void;
    onResearchEvent?: (evt: VideoResearchProgressEvent) => void;
    onResearchComplete?: (meta: VideoResearchMeta) => void;
    skipResearchSignal?: AbortSignal;
    targetResearchPages?: number;
  } = {}
): Promise<{ meta: GeneratedVideoMeta; engineLabel: string }> {
  const t0 = performance.now();
  const onPercent = opts.onPercent || (() => {});
  const tierCfg = VIDEO_TIER_CONFIG[sel.videoTier];
  const durSec = clampVideoDurationSec(sel.durationSec);
  const sceneCount = computeSceneCountForDuration(durSec);
  const targetPages = opts.targetResearchPages || 100;

  // Stage 1: Deep 100-page web research across all 12 DDG 2.0 sources (0% -> 58%)
  onPercent(4, `Deep Web Research · Scanning all 12 DDG 2.0 sources (0/${targetPages} pages)…`);
  const research = await streamDeepVideoResearch(prompt, {
    targetPages,
    skipSignal: opts.skipResearchSignal,
    onEvent: (evt) => {
      opts.onResearchEvent?.(evt);
      if (evt.type === 'index') {
        const done = evt.totalIndexesDone || 0;
        const total = evt.totalIndexes || 12;
        onPercent(Math.round(4 + (done / total) * 10), `Discovering sources · ${done}/${total} DDG 2.0 indexes…`);
      } else if (evt.type === 'page') {
        const read = evt.pagesRead || 0;
        const pct = Math.min(58, Math.round(14 + (read / targetPages) * 44));
        onPercent(pct, `Reading web context · ${read}/${targetPages} pages read…`);
      }
    },
  });
  opts.onResearchComplete?.(research);

  if (!serverAiState.checked) {
    await checkServerGeminiStatus();
  }

  const useZeroKey = settings.aiMode === 'web' || (settings.aiMode === 'auto' && !serverAiState.configured);
  const dossierText = formatDossierForDirector(research);
  let board = {
    ...enrichStoryboardWithResearch(synthesizeFallbackStoryboard(prompt, durSec), research),
    aiDirected: false,
  };

  if (useZeroKey) {
    onPercent(72, `Zero-Key Cinema · Weaving ${research.pagesRead} pages into ${sceneCount} scenes…`);
    await new Promise((r) => setTimeout(r, sel.videoTier === 'big' ? 420 : sel.videoTier === 'hd' ? 240 : 120));
    onPercent(90, `Zero-Key Cinema · Staging ${sel.resLabel} ${sel.aspectRatio} layers & soundtrack…`);
    await new Promise((r) => setTimeout(r, 120));
  } else {
    const passes = sel.videoTier === 'big' ? 3 : sel.videoTier === 'hd' ? 2 : 1;
    let prevJson = '';
    for (let p = 1; p <= passes; p++) {
      const pctStart = 60 + Math.round(((p - 1) / passes) * 34);
      const pctEnd = 60 + Math.round((p / passes) * 34);
      const stageLabel =
        p === 1
          ? `Pass 1/${passes} · Directing ${sceneCount}-scene storyboard from ${research.pagesRead} pages…`
          : p === 2
          ? `Pass 2/${passes} · Refining color grading, camera motion & grounded captions…`
          : `Pass 3/${passes} · Finalizing cinema arc & ambient score…`;
      onPercent(pctStart, stageLabel);
      const dirPrompt =
        p === 1
          ? `Direct a ${formatVideoDuration(durSec)} cinematic video for: "${prompt}".

${dossierText}

Create EXACTLY ${sceneCount} sequential scenes matching this JSON schema:
{
  "title": "Short poetic film title",
  "subtitle": "Short tagline",
  "scenes": [
    {
      "title": "Scene title",
      "caption": "Short evocative subtitle (6-14 words)",
      "backdrop": "city|mountains|ocean|space|forest|castle|desert|neon|abstract",
      "particles": "stars|rain|snow|embers|sakura|dust|fireflies|sparkles",
      "camera": "pan-right|pan-left|zoom-in|pull-back|orbit|drift",
      "skyTop": [r,g,b],
      "skyMid": [r,g,b],
      "skyHor": [r,g,b],
      "groundRgb": [r,g,b],
      "accent": "#hex6",
      "timeOfDay": 0.15..0.85,
      "chordHz": 110..240
    }
  ]
}
Output ONLY valid JSON.`
          : `Polish and elevate this ${formatVideoDuration(durSec)} video storyboard JSON for "${prompt}". Keep factual grounding from the research below, deepen the color transitions, emotional captions, camera variety, and lighting progression across all ${sceneCount} scenes.\n\n${dossierText}\n\nReturn ONLY valid JSON.\n\n${prevJson}`;

      try {
        const raw = await callDirectorStream(
          dirPrompt,
          p === 1 && sel.videoTier === 'fast' ? 'medium' : 'high',
          sel.videoTier === 'big' ? 75000 : 50000,
          (acc) => {
            const pct = Math.min(pctEnd, pctStart + Math.round((acc.length / 2400) * (pctEnd - pctStart)));
            onPercent(pct, stageLabel);
          },
          p === 1
        );
        const parsed = parseDirectorStoryboard(raw, prompt, durSec);
        if (parsed.aiDirected) {
          board = parsed;
          prevJson = JSON.stringify({ title: parsed.title, subtitle: parsed.subtitle, scenes: parsed.scenes });
        }
      } catch {
        if (p > 1 && board.aiDirected) break;
      }
    }
  }

  onPercent(100, tierCfg.readyLabel);
  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
  const resTag = sel.videoTier === 'big' ? (sel.videoBigRes || '4k').toUpperCase() : tierCfg.resLabel;
  const resBadge = research.pagesRead > 0 ? ` · 🌐 ${research.pagesRead} pages` : '';

  return {
    engineLabel: `🎬 ${board.aiDirected ? 'DDG Video 27 AI Director' : 'Zero-Key DDG Video 27'} · ${tierCfg.label} (${resTag}) · ${formatVideoDuration(durSec)}${resBadge}`,
    meta: {
      videoTier: sel.videoTier,
      videoBigRes: sel.videoTier === 'big' ? sel.videoBigRes || '4k' : undefined,
      videoPreset: sel.videoPreset,
      durationSec: durSec,
      aspectRatio: sel.aspectRatio,
      width: sel.width,
      height: sel.height,
      resLabel: resTag,
      title: board.title,
      subtitle: board.subtitle,
      prompt,
      modelUsed: `${VIDEO_MODEL_ID} · ${tierCfg.label}`,
      elapsedMs,
      scenes: board.scenes,
      aiDirected: board.aiDirected,
      researchMeta: research,
    },
  };
}

// =========================================================================
// 2-Step Video Studio Settings Chooser (Matches GIF Studio 1:1!)
// =========================================================================
export function mountVideoStudioPrompt(opts: {
  host: HTMLElement;
  query: string;
  compact?: boolean;
  initialTier?: VideoTierId;
  initialBigRes?: VideoBigResId;
  initialDurationSec?: number;
  onPick: (sel: VideoStudioSelection) => void;
  onCancel?: () => void;
}): void {
  const { host, query, compact = false, onPick, onCancel } = opts;
  let step: 1 | 2 = 1;
  let chosenTier: VideoTierId = opts.initialTier || lastVideoTier;
  let chosenBigRes: VideoBigResId = opts.initialBigRes || lastVideoBigRes;
  let chosenDuration: number = clampVideoDurationSec(opts.initialDurationSec ?? lastVideoDurationSec);

  const card = mk('div', 'image-studio-card video-studio-card' + (compact ? ' compact' : ''));

  const renderStep = () => {
    card.innerHTML = '';

    const hdr = mk('div', 'coder-tier-hdr');
    const title = mk(
      'div',
      'coder-tier-title',
      step === 1 ? '🎬 Video Step 1 of 2 · Choose Video Mode' : '🎬 Video Step 2 of 2 · Length & Screen'
    );
    const qPreview = mk('div', 'coder-tier-query', `"${query.length > 68 ? query.slice(0, 68) + '…' : query}"`);
    hdr.append(title, qPreview);
    card.appendChild(hdr);

    if (step === 1) {
      card.appendChild(
        mk('div', 'img-studio-crumb', 'Multi-Scene Cinema Video · 5s–5m · Same modes & Phone/PC sizes as GIFs')
      );
      const grid = mk('div', 'coder-tier-grid');
      VIDEO_TIER_ORDER.forEach((tid) => {
        const cfg = VIDEO_TIER_CONFIG[tid];
        const toneCls = tid === 'fast' ? 'quick' : tid === 'hd' ? 'deep' : 'openworld';
        const btn = mk('button', `coder-tier-opt ${toneCls}`);
        btn.type = 'button';
        const top = mk('div', 'coder-tier-opt-top');
        top.append(mk('span', 'coder-tier-badge', cfg.badge), mk('span', 'coder-tier-time', cfg.durationLabel));
        btn.append(
          top,
          mk('div', 'coder-tier-opt-name', `${cfg.label} (${cfg.resLabel})`),
          mk('div', 'coder-tier-opt-desc', cfg.desc)
        );
        btn.onclick = () => {
          chosenTier = tid;
          lastVideoTier = tid;
          step = 2;
          renderStep();
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    } else {
      const gtCfg = VIDEO_TIER_CONFIG[chosenTier];
      const resTxt = chosenTier === 'big' ? chosenBigRes.toUpperCase() : gtCfg.resLabel;
      card.appendChild(
        mk(
          'div',
          'img-studio-crumb',
          `${gtCfg.label} (${resTxt}) · ${computeSceneCountForDuration(chosenDuration)} Chapters · 24 fps Cinema`
        )
      );

      if (chosenTier === 'big') {
        const resBox = mk('div', 'gif-res-box');
        resBox.appendChild(mk('div', 'gif-len-lbl', '🎬 Big Project Resolution (4K / 8K Option)'));
        const resRow = mk('div', 'gif-res-toggle');
        (['4k', '8k'] as VideoBigResId[]).forEach((rid) => {
          const btn = mk('button', 'gif-res-btn' + (chosenBigRes === rid ? ' active' : '')) as HTMLButtonElement;
          btn.type = 'button';
          btn.append(
            mk('div', 'gif-res-title', rid === '4k' ? '4K Cinema' : '8K Master'),
            mk('div', 'gif-res-sub', rid === '4k' ? '2160p · Full 4K Video' : '4320p · 8K Cinema Profile')
          );
          btn.onclick = () => {
            chosenBigRes = rid;
            lastVideoBigRes = rid;
            renderStep();
          };
          resRow.appendChild(btn);
        });
        resBox.appendChild(resRow);
        card.appendChild(resBox);
      }

      const lenBox = mk('div', 'gif-len-box');
      const lenHdr = mk('div', 'gif-len-hdr');
      const lenLbl = mk('span', 'gif-len-lbl', '⏱️ Video Length (5s – 5m)');
      const lenVal = mk('span', 'gif-len-val', formatVideoDuration(chosenDuration));
      lenHdr.append(lenLbl, lenVal);

      const slider = mk('input', 'gif-len-slider') as HTMLInputElement;
      slider.type = 'range';
      slider.min = String(VIDEO_MIN_DURATION_SEC);
      slider.max = String(VIDEO_MAX_DURATION_SEC);
      slider.step = '5';
      slider.value = String(chosenDuration);

      const presetRow = mk('div', 'gif-len-presets');
      const presetBtns: Array<{ sec: number; btn: HTMLButtonElement }> = [];
      const crumbEl = card.querySelector('.img-studio-crumb');
      const syncLen = (nextSec: number) => {
        chosenDuration = clampVideoDurationSec(nextSec);
        lastVideoDurationSec = chosenDuration;
        slider.value = String(chosenDuration);
        lenVal.textContent = formatVideoDuration(chosenDuration);
        if (crumbEl) {
          crumbEl.textContent = `${gtCfg.label} (${resTxt}) · ${computeSceneCountForDuration(chosenDuration)} Chapters · 24 fps Cinema`;
        }
        presetBtns.forEach(({ sec, btn }) => btn.classList.toggle('active', sec === chosenDuration));
      };
      slider.oninput = () => syncLen(parseFloat(slider.value));

      VIDEO_DURATION_PRESETS.forEach((sec) => {
        const chip = mk('button', 'gif-len-chip', formatVideoDuration(sec)) as HTMLButtonElement;
        chip.type = 'button';
        chip.onclick = () => syncLen(sec);
        presetBtns.push({ sec, btn: chip });
        presetRow.appendChild(chip);
      });
      syncLen(chosenDuration);
      lenBox.append(lenHdr, slider, presetRow);
      card.appendChild(lenBox);

      const activeBigRes: VideoBigResId = chosenTier === 'big' ? chosenBigRes : '4k';
      const grid = mk('div', 'img-aspect-grid gif-device-grid');
      GIF_PRESET_ORDER.forEach((pid) => {
        const cfg = GIF_PRESET_CONFIG[pid];
        const dims = computeGifDimensions(chosenTier, pid, activeBigRes);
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
        btn.append(
          frameBox,
          mk('div', 'img-aspect-lbl', pid === 'phone' ? '📱 Phone' : '🖥️ PC Monitor'),
          mk('div', 'img-aspect-name', `${cfg.subLabel} · ${dims.resLabel}`),
          mk('div', 'img-aspect-px', `${dims.width} × ${dims.height}`)
        );
        btn.onclick = () => {
          lastVideoTier = chosenTier;
          lastVideoDurationSec = chosenDuration;
          if (chosenTier === 'big') lastVideoBigRes = chosenBigRes;
          onPick({
            videoTier: chosenTier,
            videoBigRes: chosenTier === 'big' ? chosenBigRes : undefined,
            videoPreset: pid,
            durationSec: chosenDuration,
            width: dims.width,
            height: dims.height,
            aspectRatio: cfg.aspectRatio,
            resLabel: dims.resLabel,
          });
        };
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    }

    const foot = mk('div', 'coder-tier-foot');
    foot.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;';
    if (step === 2) {
      const backBtn = mk('button', 'btn', '← Back');
      backBtn.type = 'button';
      backBtn.style.cssText = 'padding:3px 10px;font-size:11px;';
      backBtn.onclick = () => {
        step = 1;
        renderStep();
      };
      foot.appendChild(backBtn);
    } else {
      foot.appendChild(mk('span', '', ''));
    }
    if (onCancel) {
      const cancelBtn = mk('button', 'btn', 'Cancel');
      cancelBtn.type = 'button';
      cancelBtn.style.cssText = 'padding:3px 10px;font-size:11px;';
      cancelBtn.onclick = onCancel;
      foot.appendChild(cancelBtn);
    }
    card.appendChild(foot);
  };

  renderStep();
  host.appendChild(card);
}

// =========================================================================
// Real-Time Multi-Scene Cinematic Canvas Renderer (24+ fps)
// =========================================================================
function mixC(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}
function hashSeed(i: number, k: number): number {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function camOffset(camera: VideoCameraKind, localT: number): { panX: number; panY: number; zoom: number } {
  const t = Math.max(0, Math.min(1, localT));
  const ease = t * t * (3 - 2 * t);
  switch (camera) {
    case 'pan-right':
      return { panX: (ease - 0.5) * 0.14, panY: 0, zoom: 1.04 };
    case 'pan-left':
      return { panX: (0.5 - ease) * 0.14, panY: 0, zoom: 1.04 };
    case 'zoom-in':
      return { panX: 0, panY: -ease * 0.03, zoom: 1 + ease * 0.18 };
    case 'pull-back':
      return { panX: 0, panY: 0, zoom: 1.18 - ease * 0.18 };
    case 'orbit':
      return { panX: Math.sin(ease * Math.PI * 2) * 0.07, panY: Math.cos(ease * Math.PI * 2) * 0.025, zoom: 1.08 };
    default:
      return { panX: Math.sin(ease * Math.PI) * 0.05, panY: -ease * 0.02, zoom: 1.03 + ease * 0.06 };
  }
}

export function drawVideoSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: VideoSceneSpec,
  localT: number,
  globalSec: number,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const cam = camOffset(scene.camera, localT);
  const horY = h * (0.58 + cam.panY);

  // 1. 4-stop atmospheric sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, `rgb(${scene.skyTop[0]},${scene.skyTop[1]},${scene.skyTop[2]})`);
  sky.addColorStop(0.36, `rgb(${scene.skyMid[0]},${scene.skyMid[1]},${scene.skyMid[2]})`);
  sky.addColorStop(0.62, `rgb(${scene.skyHor[0]},${scene.skyHor[1]},${scene.skyHor[2]})`);
  sky.addColorStop(1, `rgb(${scene.groundRgb[0]},${scene.groundRgb[1]},${scene.groundRgb[2]})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // 2. Stars (visible for space, night, neon, city, abstract)
  const showStars = scene.backdrop === 'space' || scene.backdrop === 'neon' || scene.backdrop === 'abstract' || scene.timeOfDay < 0.42;
  if (showStars) {
    const starCount = scene.backdrop === 'space' ? 110 : 54;
    for (let i = 0; i < starCount; i++) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(globalSec * 2.2 + i * 1.7));
      const sx = (((hashSeed(i, 1.3) + cam.panX * 0.25) % 1) + 1) % 1 * w;
      const sy = hashSeed(i, 4.1) * h * 0.62;
      const r = 0.7 + hashSeed(i, 7.9) * (scene.backdrop === 'space' ? 2.1 : 1.4);
      ctx.fillStyle = i % 6 === 0 ? `rgba(186,230,253,${tw.toFixed(2)})` : `rgba(255,255,255,${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Sun / Moon / Planet + soft corona glow
  const celX = w * (0.5 + Math.sin(scene.timeOfDay * Math.PI * 2) * 0.22 - cam.panX * 0.35);
  const celY = h * (0.28 + Math.cos(scene.timeOfDay * Math.PI) * 0.14);
  const celR = Math.min(w, h) * (scene.backdrop === 'space' ? 0.16 : scene.backdrop === 'neon' ? 0.15 : 0.085);
  const corona = ctx.createRadialGradient(celX, celY, celR * 0.3, celX, celY, celR * 3.4);
  corona.addColorStop(0, scene.accent + 'cc');
  corona.addColorStop(0.35, `rgba(${scene.skyHor[0]},${scene.skyHor[1]},${scene.skyHor[2]},0.35)`);
  corona.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(celX, celY, celR * 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = scene.backdrop === 'space' ? `rgb(${mixC(scene.skyMid[0], 255, 0.3)},${mixC(scene.skyMid[1], 240, 0.3)},${mixC(scene.skyMid[2], 255, 0.35)})` : '#fffbeb';
  ctx.beginPath();
  ctx.arc(celX, celY, celR, 0, Math.PI * 2);
  ctx.fill();

  // Soft aurora / nebula ribbons for abstract & space
  if (scene.backdrop === 'abstract' || scene.backdrop === 'space') {
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      const by = h * (0.22 + r * 0.14);
      ctx.moveTo(0, by);
      for (let x = 0; x <= w + 24; x += 24) {
        ctx.lineTo(x, by + Math.sin(x * 0.012 + globalSec * (0.7 + r * 0.25) + r * 2) * (h * 0.055));
      }
      for (let x = w + 24; x >= 0; x -= 24) {
        ctx.lineTo(x, by + h * 0.09 + Math.sin(x * 0.012 + globalSec * (0.7 + r * 0.25) + r * 2) * (h * 0.038));
      }
      ctx.closePath();
      ctx.fillStyle = r === 0 ? scene.accent + '2b' : 'rgba(168,85,247,0.16)';
      ctx.fill();
    }
  }

  // 4. Layered Clouds
  if (scene.backdrop !== 'space') {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let c = 0; c < 6; c++) {
      const cx = ((((hashSeed(c, 12.1) + globalSec * (0.012 + c * 0.002) - cam.panX * 0.4) % 1.4) + 1.4) % 1.4 - 0.2) * w;
      const cy = h * (0.12 + hashSeed(c, 18.4) * 0.26);
      const cw = w * (0.12 + hashSeed(c, 21.7) * 0.14);
      const ch = h * (0.032 + hashSeed(c, 26.2) * 0.025);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.42, cy + ch * 0.15, cw * 0.65, ch * 0.8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.4, cy + ch * 0.18, cw * 0.58, ch * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Apply camera transform for parallax foreground layers
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-w * 0.5 - cam.panX * w, -h * 0.5);

  const gCol = `rgb(${scene.groundRgb[0]},${scene.groundRgb[1]},${scene.groundRgb[2]})`;
  const midCol = `rgb(${mixC(scene.groundRgb[0], scene.skyHor[0], 0.35)},${mixC(scene.groundRgb[1], scene.skyHor[1], 0.35)},${mixC(scene.groundRgb[2], scene.skyHor[2], 0.35)})`;

  // 5. Bespoke Backdrop World Painting
  if (scene.backdrop === 'city' || scene.backdrop === 'neon') {
    if (scene.backdrop === 'neon') {
      // Glowing synthwave perspective grid
      ctx.fillStyle = gCol;
      ctx.fillRect(-w * 0.3, horY, w * 1.6, h * 0.6);
      ctx.strokeStyle = scene.accent + '88';
      ctx.lineWidth = 1.4;
      const scroll = (globalSec * 0.9) % 1;
      for (let i = 0; i < 12; i++) {
        const y = horY + Math.pow((i + scroll) / 12, 2.1) * (h * 0.52);
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, y);
        ctx.lineTo(w * 1.3, y);
        ctx.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * w * 0.04, horY);
        ctx.lineTo(w * 0.5 + i * w * 0.24, h * 1.2);
        ctx.stroke();
      }
    }
    // Parallax skyline towers with lit windows
    const count = 20;
    for (let i = 0; i < count; i++) {
      const bx = -w * 0.12 + (i / count) * w * 1.24;
      const bw = w * (0.04 + hashSeed(i, 31.1) * 0.042);
      const bh = h * (0.12 + hashSeed(i, 35.7) * 0.3);
      ctx.fillStyle = i % 2 === 0 ? gCol : midCol;
      ctx.fillRect(bx, horY - bh, bw, bh + h * 0.45);
      // Glowing windows
      ctx.fillStyle = i % 3 === 0 ? scene.accent + 'cc' : 'rgba(254,240,138,0.68)';
      const rows = Math.floor(bh / 14);
      const cols = Math.max(2, Math.floor(bw / 10));
      for (let ry = 1; ry < rows; ry += 2) {
        for (let cx = 0; cx < cols; cx++) {
          if (hashSeed(i * 19 + ry, cx * 7) > 0.48) {
            ctx.fillRect(bx + 4 + cx * 8, horY - bh + ry * 12, 4, 5);
          }
        }
      }
    }
  } else if (scene.backdrop === 'ocean') {
    ctx.fillStyle = gCol;
    ctx.fillRect(-w * 0.3, horY, w * 1.6, h * 0.6);
    for (let l = 0; l < 6; l++) {
      const wy = horY + l * (h * 0.068);
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, h * 1.2);
      for (let x = -w * 0.3; x <= w * 1.3; x += 24) {
        const amp = 4 + l * 2.5;
        ctx.lineTo(x, wy + Math.sin(x * 0.018 + globalSec * (1.2 + l * 0.25) + l * 1.4) * amp);
      }
      ctx.lineTo(w * 1.3, h * 1.2);
      ctx.closePath();
      ctx.fillStyle = `rgb(${mixC(scene.groundRgb[0], scene.skyHor[0], 0.12 + (5 - l) * 0.08)},${mixC(scene.groundRgb[1], scene.skyHor[1], 0.14 + (5 - l) * 0.09)},${mixC(scene.groundRgb[2], scene.skyHor[2], 0.18 + (5 - l) * 0.08)})`;
      ctx.fill();
    }
    // Sun reflection shimmer path on the water
    for (let s = 0; s < 14; s++) {
      const sy = horY + 12 + s * (h * 0.028);
      const sw = 18 + s * 10 + Math.sin(globalSec * 3.5 + s) * 14;
      ctx.fillStyle = `rgba(255,244,200,${(0.45 - s * 0.026).toFixed(2)})`;
      ctx.fillRect(celX - sw * 0.5, sy, sw, 3);
    }
  } else if (scene.backdrop === 'space') {
    // Glowing planet ring
    ctx.strokeStyle = scene.accent + 'aa';
    ctx.lineWidth = Math.max(4, celR * 0.18);
    ctx.beginPath();
    ctx.ellipse(celX, celY, celR * 1.9, celR * 0.42, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    // Distant ridge horizon
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, h * 1.2);
    for (let x = -w * 0.3; x <= w * 1.3; x += 28) {
      ctx.lineTo(x, h * 0.82 - Math.abs(Math.sin(x * 0.008)) * h * 0.08);
    }
    ctx.lineTo(w * 1.3, h * 1.2);
    ctx.closePath();
    ctx.fillStyle = gCol;
    ctx.fill();
  } else if (scene.backdrop === 'castle') {
    // Rolling hills + dramatic castle silhouette
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, h * 1.2);
    for (let x = -w * 0.3; x <= w * 1.3; x += 24) {
      ctx.lineTo(x, horY + Math.sin(x * 0.007) * h * 0.06);
    }
    ctx.lineTo(w * 1.3, h * 1.2);
    ctx.closePath();
    ctx.fillStyle = midCol;
    ctx.fill();
    const cx = w * 0.5;
    ctx.fillStyle = gCol;
    ctx.fillRect(cx - w * 0.13, horY - h * 0.16, w * 0.26, h * 0.22);
    [[-0.14, 0.26], [-0.05, 0.36], [0.05, 0.32], [0.14, 0.24]].forEach(([ox, th]) => {
      const tx = cx + ox * w;
      ctx.fillRect(tx - w * 0.025, horY - h * th, w * 0.05, h * th + h * 0.06);
      ctx.beginPath();
      ctx.moveTo(tx - w * 0.032, horY - h * th);
      ctx.lineTo(tx, horY - h * (th + 0.09));
      ctx.lineTo(tx + w * 0.032, horY - h * th);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = scene.accent;
      ctx.fillRect(tx - 3, horY - h * (th - 0.05), 6, 10);
      ctx.fillStyle = gCol;
    });
    ctx.fillRect(-w * 0.3, horY + h * 0.04, w * 1.6, h * 0.5);
  } else {
    // Mountains / Forest / Desert / Abstract multi-layer parallax ridges
    const layers = scene.backdrop === 'desert' ? 3 : 3;
    for (let l = 0; l < layers; l++) {
      const ly = horY - (2 - l) * h * 0.045;
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, h * 1.2);
      for (let x = -w * 0.3; x <= w * 1.3; x += 22) {
        const amp = scene.backdrop === 'desert' ? h * (0.04 + l * 0.015) : h * (0.14 - l * 0.028);
        const ridge = Math.abs(Math.sin(x * (0.005 + l * 0.0025) + l * 1.8)) * amp + Math.cos(x * 0.013 - l) * (amp * 0.28);
        ctx.lineTo(x, ly - ridge + l * h * 0.055);
      }
      ctx.lineTo(w * 1.3, h * 1.2);
      ctx.closePath();
      ctx.fillStyle = l === 2 ? gCol : l === 1 ? midCol : `rgb(${mixC(scene.skyHor[0], scene.groundRgb[0], 0.42)},${mixC(scene.skyHor[1], scene.groundRgb[1], 0.42)},${mixC(scene.skyHor[2], scene.groundRgb[2], 0.42)})`;
      ctx.fill();
    }
    if (scene.backdrop === 'forest') {
      ctx.fillStyle = gCol;
      for (let t = 0; t < 24; t++) {
        const tx = -w * 0.1 + (t / 24) * w * 1.2;
        const th = h * (0.12 + hashSeed(t, 44.2) * 0.12);
        ctx.beginPath();
        ctx.moveTo(tx - w * 0.025, horY + h * 0.2);
        ctx.lineTo(tx, horY + h * 0.14 - th);
        ctx.lineTo(tx + w * 0.025, horY + h * 0.2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // 6. Atmospheric Particles (rain, snow, embers, sakura, fireflies, dust, sparkles)
  const ptCount = scene.particles === 'rain' ? 68 : 42;
  for (let i = 0; i < ptCount; i++) {
    const speed = scene.particles === 'rain' ? 1.15 : scene.particles === 'embers' ? -0.22 : 0.14;
    const px = (((hashSeed(i, 51.3) + globalSec * (scene.particles === 'sakura' ? 0.04 : 0.015) + Math.sin(globalSec + i) * 0.01) % 1) + 1) % 1 * w;
    const py = (((hashSeed(i, 61.9) + globalSec * speed) % 1) + 1) % 1 * h;
    if (scene.particles === 'rain') {
      ctx.strokeStyle = 'rgba(186,230,253,0.44)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 3, py + 15);
      ctx.stroke();
    } else if (scene.particles === 'sakura') {
      ctx.fillStyle = 'rgba(249,168,212,0.72)';
      ctx.beginPath();
      ctx.ellipse(px, py, 4, 2.2, globalSec + i, 0, Math.PI * 2);
      ctx.fill();
    } else if (scene.particles === 'embers') {
      ctx.fillStyle = 'rgba(251,146,60,0.82)';
      ctx.beginPath();
      ctx.arc(px, py, 1.8 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    } else if (scene.particles === 'fireflies') {
      const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(globalSec * 3.8 + i * 2.3));
      ctx.fillStyle = `rgba(190,242,100,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = scene.particles === 'dust' ? 'rgba(253,224,140,0.36)' : 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.arc(px, py, scene.particles === 'snow' ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Cinematic Vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,6,14,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

function drawVideoTimelineFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  meta: GeneratedVideoMeta,
  tSec: number,
  showCaptions: boolean
): { sceneIdx: number; scene: VideoSceneSpec } {
  const clampedT = Math.max(0, Math.min(meta.durationSec, tSec));
  let acc = 0;
  let sceneIdx = meta.scenes.length - 1;
  let localSec = 0;
  for (let i = 0; i < meta.scenes.length; i++) {
    const d = meta.scenes[i].durationSec;
    if (clampedT < acc + d || i === meta.scenes.length - 1) {
      sceneIdx = i;
      localSec = Math.max(0, clampedT - acc);
      break;
    }
    acc += d;
  }
  const scene = meta.scenes[sceneIdx];
  const localT = Math.max(0, Math.min(1, localSec / Math.max(0.1, scene.durationSec)));

  drawVideoSceneFrame(ctx, w, h, scene, localT, clampedT, 1);

  // Smooth crossfade into the next scene during the final 1.2s
  const fadeDur = Math.min(1.2, scene.durationSec * 0.3);
  if (sceneIdx < meta.scenes.length - 1 && scene.durationSec - localSec < fadeDur) {
    const fadeT = 1 - (scene.durationSec - localSec) / fadeDur;
    drawVideoSceneFrame(ctx, w, h, meta.scenes[sceneIdx + 1], 0, clampedT, fadeT);
  }

  // Opening title card (first 2.8s)
  if (clampedT < 2.8) {
    const ta = clampedT < 0.45 ? clampedT / 0.45 : clampedT > 2.2 ? (2.8 - clampedT) / 0.6 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ta));
    const fs = Math.max(16, Math.round(Math.min(w, h) * 0.085));
    ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(meta.title, w * 0.5 + 2, h * 0.46 + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(meta.title, w * 0.5, h * 0.46);
    ctx.font = `600 ${Math.max(11, Math.round(fs * 0.42))}px system-ui, sans-serif`;
    ctx.fillStyle = scene.accent;
    ctx.fillText(meta.subtitle, w * 0.5, h * 0.46 + fs * 0.85);
    ctx.restore();
  }

  // Live scene caption subtitle
  if (showCaptions && scene.caption && clampedT >= 1.2) {
    const fs = Math.max(11, Math.round(Math.min(w, h) * 0.042));
    ctx.save();
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const textW = Math.min(w * 0.88, ctx.measureText(scene.caption).width + 24);
    const barY = h - fs * 2.4;
    ctx.fillStyle = 'rgba(6,10,20,0.66)';
    ctx.fillRect((w - textW) * 0.5, barY, textW, fs * 1.75);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(scene.caption, w * 0.5, barY + fs * 1.22, w * 0.84);
    ctx.restore();
  }

  // Subtle fade-in / fade-out at film edges
  if (clampedT < 0.6) {
    ctx.fillStyle = `rgba(0,0,0,${(1 - clampedT / 0.6).toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  } else if (meta.durationSec - clampedT < 1.0) {
    ctx.fillStyle = `rgba(0,0,0,${(1 - (meta.durationSec - clampedT)).toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  return { sceneIdx, scene };
}

// =========================================================================
// Interactive Cinema Video Player Card (Play, Scrub, Audio, CC, Fullscreen, Export WebM!)
// =========================================================================
export function renderVideoResultBlock(
  msg: ChatMessage,
  opts: {
    compact?: boolean;
    onRerun?: () => void;
    onOpenSource?: (url: string) => void;
  } = {}
): HTMLElement {
  const meta = msg.videoMeta!;
  const wrap = mk('div', 'video-result-card' + (opts.compact ? ' compact' : ''));
  const isPhone = meta.aspectRatio === '9:16';

  const hdr = mk('div', 'vid-card-hdr');
  hdr.append(
    mk('span', 'vid-card-title', `🎬 ${meta.title}`),
    mk('span', 'vid-card-meta', `${VIDEO_TIER_CONFIG[meta.videoTier].label} (${meta.resLabel}) · ${formatVideoDuration(meta.durationSec)} · ${meta.aspectRatio}`)
  );
  wrap.appendChild(hdr);

  const stage = mk('div', 'vid-stage' + (isPhone ? ' portrait' : ''));
  const canvas = document.createElement('canvas');
  const drawW = isPhone ? 432 : 768;
  const drawH = isPhone ? 768 : 432;
  canvas.width = drawW;
  canvas.height = drawH;
  canvas.className = 'vid-canvas';
  const ctx = canvas.getContext('2d')!;
  stage.appendChild(canvas);

  const badgeOverlay = mk('div', 'vid-scene-badge', meta.scenes[0]?.title || 'Scene 1');
  stage.appendChild(badgeOverlay);
  wrap.appendChild(stage);

  let playing = true;
  let loop = true;
  let showCaptions = true;
  let audioOn = true;
  let voiceOn = true;
  let volume = 0.72;
  let audioBlocked = false;
  let curT = 0;
  let lastPerf = performance.now();
  let rafId = 0;
  let destroyed = false;
  let lastSceneIdx = -1;
  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let mediaDest: MediaStreamAudioDestinationNode | null = null;
  let filterNode: BiquadFilterNode | null = null;
  let sfxFilter: BiquadFilterNode | null = null;
  let sfxGain: GainNode | null = null;
  let padOscs: OscillatorNode[] = [];
  let sfxSource: AudioBufferSourceNode | null = null;
  let lfoOsc: OscillatorNode | null = null;
  let arpTimer: number | null = null;
  let arpStep = 0;
  let activeChordHz = meta.scenes[0]?.chordHz || 146.8;
  let activeSceneRef: VideoSceneSpec = meta.scenes[0];
  let mediaRecorder: MediaRecorder | null = null;
  let recChunks: BlobPart[] = [];
  let isRecording = false;
  let recTimerText = '';
  // Real HTML5 <audio> soundtrack element (works across all browsers, iframes & iOS Silent Switch)
  const bgAudioEl = document.createElement('audio');
  bgAudioEl.loop = true;
  bgAudioEl.preload = 'auto';
  bgAudioEl.setAttribute('playsinline', '');
  bgAudioEl.setAttribute('webkit-playsinline', '');
  bgAudioEl.style.display = 'none';
  stage.appendChild(bgAudioEl);
  let bgAudioUrl = '';
  let bgAudioKey = '';
  let bgAudioPlaying = false;
  let usingHtmlAudioFallback = false;

  const revokeBgAudio = () => {
    if (bgAudioUrl) {
      try {
        URL.revokeObjectURL(bgAudioUrl);
      } catch {
        /* ignore */
      }
      bgAudioUrl = '';
      bgAudioKey = '';
    }
  };

  const syncBgAudioSource = (sc: VideoSceneSpec | undefined) => {
    if (!sc) return;
    const hz = Math.round(sc.chordHz || 146.8);
    const tex: 'none' | 'rain' | 'surf' | 'wind' =
      sc.particles === 'rain'
        ? 'rain'
        : sc.backdrop === 'mountains' || sc.backdrop === 'forest' || sc.backdrop === 'desert'
        ? 'wind'
        : 'none';
    const key = `${hz}|${tex}`;
    if (bgAudioKey === key && bgAudioUrl) return;
    try {
      const prevUrl = bgAudioUrl;
      const blob = synthesizeAmbientLoopWav({
        chordHz: hz,
        durationSec: 10,
        sampleRate: 22050,
        texture: tex,
        warmth: true,
        arp: true,
      });
      bgAudioUrl = URL.createObjectURL(blob);
      bgAudioKey = key;
      bgAudioEl.src = bgAudioUrl;
      bgAudioEl.load();
      if (prevUrl) {
        try {
          URL.revokeObjectURL(prevUrl);
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  };

  const soundUnlockBtn = mk('button', 'vid-sound-unlock', '🔊 Click to enable sound') as HTMLButtonElement;
  soundUnlockBtn.type = 'button';
  soundUnlockBtn.style.display = 'none';
  stage.appendChild(soundUnlockBtn);

  const stopSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      /* ignore */
    }
  };

  const speakSceneCaption = (sc: VideoSceneSpec | undefined) => {
    if (!sc || !voiceOn || !audioOn || !playing || audioBlocked || destroyed) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const text = (sc.caption || sc.title || '').trim();
      if (!text) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.96;
      utter.pitch = sc.backdrop === 'space' || sc.backdrop === 'castle' ? 0.92 : 1.0;
      utter.volume = Math.max(0.15, Math.min(1, volume));
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /^en(-US|-GB)?/i.test(v.lang) && /natural|neural|samantha|daniel|karen|serena|aria|google/i.test(v.name)) ||
        voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch {
      /* ignore */
    }
  };

  const stopAudioNodes = (closeCtx: boolean) => {
    if (arpTimer !== null) {
      window.clearInterval(arpTimer);
      arpTimer = null;
    }
    padOscs.forEach((o) => {
      try { o.stop(); } catch { /* ignore */ }
    });
    padOscs = [];
    try { sfxSource?.stop(); } catch { /* ignore */ }
    sfxSource = null;
    try { lfoOsc?.stop(); } catch { /* ignore */ }
    lfoOsc = null;
    if (closeCtx && audioCtx) {
      try { void audioCtx.close(); } catch { /* ignore */ }
      audioCtx = null;
      masterGain = null;
      mediaDest = null;
      filterNode = null;
      sfxFilter = null;
      sfxGain = null;
    }
  };

  const stopAudio = () => {
    stopSpeech();
    stopAudioNodes(false);
    bgAudioPlaying = false;
    try {
      bgAudioEl.pause();
    } catch {
      /* ignore */
    }
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
      } catch {
        /* ignore */
      }
    }
  };

  const createNoiseBuffer = (ctx2: AudioContext, seconds = 3): AudioBuffer => {
    const len = Math.max(1, Math.floor(ctx2.sampleRate * seconds));
    const buf = ctx2.createBuffer(1, len, ctx2.sampleRate);
    const data = buf.getChannelData(0);
    // Warm pink-ish noise
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    return buf;
  };

  const applySceneAudioMood = (sc: VideoSceneSpec | undefined) => {
    if (!sc) return;
    activeSceneRef = sc;
    activeChordHz = sc.chordHz || 146.8;
    if (!audioCtx || !masterGain || !filterNode) return;
    const now = audioCtx.currentTime;
    const isMinor = sc.backdrop === 'city' || sc.backdrop === 'neon' || sc.backdrop === 'castle' || sc.particles === 'rain';
    const ratios = isMinor ? [0.5, 1, 1.189, 1.498] : [0.5, 1, 1.26, 1.498];
    padOscs.forEach((o, i) => {
      try {
        o.frequency.setTargetAtTime(activeChordHz * (ratios[i] || 1), now, 0.45);
      } catch {
        /* ignore */
      }
    });
    const cutoff =
      sc.backdrop === 'space' ? 680 :
      sc.backdrop === 'city' || sc.backdrop === 'neon' ? 1450 :
      sc.backdrop === 'ocean' ? 920 : 1200;
    try {
      filterNode.frequency.setTargetAtTime(cutoff, now, 0.5);
    } catch {
      /* ignore */
    }
    if (sfxFilter && sfxGain) {
      let sFreq = 650;
      let sLevel = 0.06;
      if (sc.particles === 'rain') { sFreq = 1950; sLevel = 0.19; }
      else if (sc.backdrop === 'ocean') { sFreq = 460; sLevel = 0.22; }
      else if (sc.particles === 'snow') { sFreq = 520; sLevel = 0.14; }
      else if (sc.backdrop === 'city' || sc.backdrop === 'neon') { sFreq = 320; sLevel = 0.11; }
      else if (sc.backdrop === 'forest') { sFreq = 980; sLevel = 0.09; }
      else if (sc.backdrop === 'desert') { sFreq = 420; sLevel = 0.13; }
      try {
        sfxFilter.frequency.setTargetAtTime(sFreq, now, 0.6);
        sfxGain.gain.setTargetAtTime(sLevel, now, 0.6);
      } catch {
        /* ignore */
      }
    }
  };

  const syncAudioFreq = (hz: number) => {
    activeChordHz = hz || 146.8;
    const sc = meta.scenes[Math.max(0, lastSceneIdx)] || activeSceneRef;
    applySceneAudioMood({ ...sc, chordHz: activeChordHz });
    if (audioOn && playing && !destroyed) {
      syncBgAudioSource({ ...sc, chordHz: activeChordHz });
      if (bgAudioPlaying && bgAudioEl.paused) {
        bgAudioEl.play().catch(() => {});
      }
    }
  };

  const playArpNote = () => {
    if (!audioCtx || !masterGain || !playing || !audioOn) return;
    const sc = activeSceneRef || meta.scenes[0];
    const isMinor = sc?.backdrop === 'city' || sc?.backdrop === 'neon' || sc?.backdrop === 'castle' || sc?.particles === 'rain';
    const scale = isMinor
      ? [1, 1.189, 1.498, 1.782, 2, 1.498, 1.335, 1.189]
      : [1, 1.26, 1.498, 1.888, 2, 1.498, 1.26, 1.122];
    const mult = scale[arpStep % scale.length];
    arpStep++;
    try {
      const now = audioCtx.currentTime;
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = sc?.backdrop === 'neon' || sc?.backdrop === 'city' ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(activeChordHz * mult * (arpStep % 4 === 0 ? 2 : 1), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      o.connect(g);
      g.connect(masterGain);
      o.start(now);
      o.stop(now + 1.22);
    } catch {
      /* ignore */
    }
  };

  const ensureAudioContext = (): AudioContext | null => {
    try {
      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = null;
        masterGain = null;
        mediaDest = null;
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = Math.max(0, Math.min(1, volume)) * 0.34;
        masterGain.connect(audioCtx.destination);
        if (typeof audioCtx.createMediaStreamDestination === 'function') {
          try {
            mediaDest = audioCtx.createMediaStreamDestination();
            masterGain.connect(mediaDest);
          } catch {
            mediaDest = null;
          }
        }
      }
      return audioCtx;
    } catch {
      return null;
    }
  };

  const startAudio = (hz: number, forceResume = false) => {
    activeChordHz = hz || 146.8;
    enablePlaybackAudioSession();
    const curScene = { ...(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]), chordHz: activeChordHz };
    syncBgAudioSource(curScene);
    bgAudioEl.volume = Math.max(0, Math.min(1, volume));
    if (bgAudioUrl) {
      const p = bgAudioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          bgAudioPlaying = true;
          usingHtmlAudioFallback = false;
          audioBlocked = false;
          soundUnlockBtn.style.display = 'none';
          // Mute direct WebAudio speaker output when <audio> is actively playing so there is no echo
          if (masterGain && audioCtx && !isRecording) {
            try {
              masterGain.disconnect(audioCtx.destination);
            } catch {
              /* ignore */
            }
          }
          if (forceResume && playing && audioOn && voiceOn) {
            speakSceneCaption(curScene);
          }
        }).catch(() => {
          bgAudioPlaying = false;
          usingHtmlAudioFallback = true;
          audioBlocked = true;
          soundUnlockBtn.style.display = 'inline-flex';
        });
      }
    }
    const ctx2 = ensureAudioContext();
    if (!ctx2 || !masterGain) return;
    if (forceResume && ctx2.state !== 'running' && ctx2.state !== 'closed') {
      void ctx2.resume().then(() => {
        if (!bgAudioPlaying) {
          audioBlocked = false;
          soundUnlockBtn.style.display = 'none';
        }
        if (playing && audioOn && voiceOn) {
          speakSceneCaption(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);
        }
      }).catch(() => {});
    }
    stopAudioNodes(false);
    try {
      const now = ctx2.currentTime;
      masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.34, now, 0.25);

      filterNode = ctx2.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.frequency.value = 1200;
      filterNode.Q.value = 0.7;
      const padBus = ctx2.createGain();
      padBus.gain.value = 0.32;
      padBus.connect(filterNode);
      filterNode.connect(masterGain);

      const ratios = [0.5, 1, 1.26, 1.498];
      const types: OscillatorType[] = ['sine', 'sawtooth', 'triangle', 'sine'];
      const detunes = [0, -5, 4, 2];
      padOscs = ratios.map((r, i) => {
        const o = ctx2.createOscillator();
        const og = ctx2.createGain();
        o.type = types[i];
        o.frequency.value = activeChordHz * r;
        o.detune.value = detunes[i];
        og.gain.value = i === 1 ? 0.14 : i === 0 ? 0.28 : 0.18;
        o.connect(og);
        og.connect(padBus);
        o.start(now);
        return o;
      });

      // Gentle LFO breathing on the pad filter
      lfoOsc = ctx2.createOscillator();
      const lfoGain = ctx2.createGain();
      lfoOsc.type = 'sine';
      lfoOsc.frequency.value = 0.18;
      lfoGain.gain.value = 260;
      lfoOsc.connect(lfoGain);
      lfoGain.connect(filterNode.frequency);
      lfoOsc.start(now);

      // Ambient scene SFX noise bed (rain / surf / wind / night hum)
      sfxSource = ctx2.createBufferSource();
      sfxSource.buffer = createNoiseBuffer(ctx2, 3);
      sfxSource.loop = true;
      sfxFilter = ctx2.createBiquadFilter();
      sfxFilter.type = 'bandpass';
      sfxFilter.frequency.value = 700;
      sfxFilter.Q.value = 0.8;
      sfxGain = ctx2.createGain();
      sfxGain.gain.value = 0.12;
      sfxSource.connect(sfxFilter);
      sfxFilter.connect(sfxGain);
      sfxGain.connect(masterGain);
      sfxSource.start(now);

      applySceneAudioMood(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);

      // Melodic arpeggiator chimes
      const tempoMs =
        activeSceneRef?.backdrop === 'neon' || activeSceneRef?.backdrop === 'city' ? 480 :
        activeSceneRef?.backdrop === 'space' ? 1050 : 720;
      playArpNote();
      arpTimer = window.setInterval(playArpNote, tempoMs);

      if (ctx2.state !== 'running' && !bgAudioPlaying) {
        audioBlocked = true;
        soundUnlockBtn.style.display = 'inline-flex';
      } else {
        audioBlocked = false;
        soundUnlockBtn.style.display = 'none';
      }
      if (usingHtmlAudioFallback && masterGain && ctx2) {
        try {
          masterGain.connect(ctx2.destination);
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  };

  soundUnlockBtn.onclick = () => {
    audioOn = true;
    audioBlocked = false;
    audioBtn.textContent = '🔊';
    audioBtn.classList.add('active');
    soundUnlockBtn.style.display = 'none';
    startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
    if (playing && voiceOn) {
      speakSceneCaption(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);
    }
  };

  // Start audio automatically on mount (shows unlock chip if browser requires a click first)
  startAudio(meta.scenes[0]?.chordHz || 146.8, false);

  // Controls Bar
  const ctrl = mk('div', 'vid-controls');
  const playBtn = mk('button', 'btn vid-btn', '⏸') as HTMLButtonElement;
  playBtn.type = 'button';
  playBtn.title = 'Play / Pause';

  const timeTxt = mk('span', 'vid-time', `0:00 / ${formatVideoClock(meta.durationSec)}`);
  const scrubWrap = mk('div', 'vid-scrub-wrap');
  const scrub = mk('input', 'vid-scrub') as HTMLInputElement;
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = String(meta.durationSec);
  scrub.step = '0.2';
  scrub.value = '0';
  scrubWrap.appendChild(scrub);

  // Chapter tick markers along the timeline!
  let markAcc = 0;
  meta.scenes.forEach((sc, i) => {
    if (i > 0) {
      const tick = mk('span', 'vid-chapter-tick');
      tick.style.left = `${(markAcc / meta.durationSec) * 100}%`;
      tick.title = sc.title;
      scrubWrap.appendChild(tick);
    }
    markAcc += sc.durationSec;
  });

  const ccBtn = mk('button', 'btn vid-btn active', 'CC') as HTMLButtonElement;
  ccBtn.type = 'button';
  ccBtn.title = 'Toggle captions';
  ccBtn.onclick = () => {
    showCaptions = !showCaptions;
    ccBtn.classList.toggle('active', showCaptions);
  };

  const audioBtn = mk('button', 'btn vid-btn active', '🔊') as HTMLButtonElement;
  audioBtn.type = 'button';
  audioBtn.title = 'Mute / unmute soundtrack & SFX';
  audioBtn.onclick = () => {
    audioOn = !audioOn;
    audioBtn.textContent = audioOn ? '🔊' : '🔇';
    audioBtn.classList.toggle('active', audioOn);
    if (audioOn && playing) {
      startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
      if (voiceOn) speakSceneCaption(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);
    } else {
      stopAudio();
      soundUnlockBtn.style.display = 'none';
    }
  };

  const volWrap = mk('div', 'vid-vol-wrap');
  const volSlider = mk('input', 'vid-vol-slider') as HTMLInputElement;
  volSlider.type = 'range';
  volSlider.min = '0';
  volSlider.max = '1';
  volSlider.step = '0.05';
  volSlider.value = String(volume);
  volSlider.title = 'Audio volume';
  volSlider.oninput = () => {
    volume = Math.max(0, Math.min(1, parseFloat(volSlider.value) || 0));
    if (volume === 0) {
      audioOn = false;
      audioBtn.textContent = '🔇';
      audioBtn.classList.remove('active');
    } else if (!audioOn) {
      audioOn = true;
      audioBtn.textContent = '🔊';
      audioBtn.classList.add('active');
      if (playing) startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
    }
    bgAudioEl.volume = audioOn ? volume : 0;
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.setTargetAtTime(audioOn ? volume * 0.34 : 0, audioCtx.currentTime, 0.08);
      } catch {
        /* ignore */
      }
    }
  };
  volWrap.appendChild(volSlider);

  const voiceBtn = mk('button', 'btn vid-btn active', '🗣️') as HTMLButtonElement;
  voiceBtn.type = 'button';
  voiceBtn.title = 'Toggle spoken narration voiceover';
  voiceBtn.onclick = () => {
    voiceOn = !voiceOn;
    voiceBtn.classList.toggle('active', voiceOn);
    if (voiceOn && audioOn && playing) {
      if (audioBlocked) startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
      speakSceneCaption(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);
    } else {
      stopSpeech();
    }
  };

  const loopBtn = mk('button', 'btn vid-btn active', '🔁') as HTMLButtonElement;
  loopBtn.type = 'button';
  loopBtn.title = 'Toggle loop';
  loopBtn.onclick = () => {
    loop = !loop;
    loopBtn.classList.toggle('active', loop);
  };

  const fsBtn = mk('button', 'btn vid-btn', '⛶') as HTMLButtonElement;
  fsBtn.type = 'button';
  fsBtn.title = 'Watch Full Screen';
  fsBtn.onclick = () => {
    if (audioOn && audioBlocked) {
      startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
    }
    const fsWrap = mk('div', 'vid-fs-host');
    const fsCanvas = document.createElement('canvas');
    fsCanvas.width = drawW;
    fsCanvas.height = drawH;
    fsCanvas.className = 'vid-fs-canvas';
    const fsCtx = fsCanvas.getContext('2d')!;
    fsWrap.appendChild(fsCanvas);
    let fsAlive = true;
    const fsTick = () => {
      if (!fsAlive || !fsCanvas.isConnected) {
        fsAlive = false;
        return;
      }
      drawVideoTimelineFrame(fsCtx, drawW, drawH, meta, curT, showCaptions);
      requestAnimationFrame(fsTick);
    };
    enterGameFullscreen({
      content: fsWrap,
      onExit: () => {
        fsAlive = false;
      },
    });
    requestAnimationFrame(fsTick);
  };

  ctrl.append(playBtn, timeTxt, scrubWrap, ccBtn, audioBtn, volWrap, voiceBtn, loopBtn, fsBtn);
  wrap.appendChild(ctrl);

  // Action bar: Chapters toggle, Export WebM, Re-run Settings
  const actRow = mk('div', 'vid-act-row');
  const chaptersBtn = mk('button', 'btn', `📑 ${meta.scenes.length} Chapters`) as HTMLButtonElement;
  chaptersBtn.type = 'button';
  const exportBtn = mk('button', 'btn btn-accent', '⬇ Export WebM') as HTMLButtonElement;
  exportBtn.type = 'button';
  actRow.append(chaptersBtn, exportBtn);

  if (opts.onRerun) {
    const rerunBtn = mk('button', 'btn', '↻ New Settings');
    rerunBtn.type = 'button';
    rerunBtn.onclick = opts.onRerun;
    actRow.appendChild(rerunBtn);
  }
  const recStatus = mk('span', 'vid-rec-status');
  actRow.appendChild(recStatus);
  wrap.appendChild(actRow);

  // Collapsible Scene Chapters list
  const chapList = mk('div', 'vid-chapters');
  chapList.style.display = 'none';
  let cAcc = 0;
  meta.scenes.forEach((sc, i) => {
    const startAt = cAcc;
    const item = mk('button', 'vid-chap-btn');
    item.type = 'button';
    item.append(
      mk('span', 'vid-chap-t', formatVideoClock(startAt)),
      mk('span', 'vid-chap-name', sc.title),
      mk('span', 'vid-chap-kind', `${sc.backdrop} · ${sc.camera}`)
    );
    item.onclick = () => {
      curT = startAt;
      lastSceneIdx = i;
      badgeOverlay.textContent = sc.title;
      if (playing && audioOn) {
        if (audioBlocked) startAudio(sc.chordHz, true);
        else syncAudioFreq(sc.chordHz);
        if (voiceOn) speakSceneCaption(sc);
      } else {
        syncAudioFreq(sc.chordHz);
      }
      if (!playing) {
        drawVideoTimelineFrame(ctx, drawW, drawH, meta, curT, showCaptions);
        scrub.value = String(curT);
        timeTxt.textContent = `${formatVideoClock(curT)} / ${formatVideoClock(meta.durationSec)}`;
      }
    };
    chapList.appendChild(item);
    cAcc += sc.durationSec;
  });
  chaptersBtn.onclick = () => {
    const open = chapList.style.display !== 'none';
    chapList.style.display = open ? 'none' : 'flex';
  };
  wrap.appendChild(chapList);

  // Research Context Strip + Clickable Source Pills + Expandable All Sources Drawer
  const resMeta = meta.researchMeta;
  if (resMeta) {
    const rStrip = mk('div', 'vid-research-strip');
    const rTop = mk('div', 'vid-rs-top');
    const secStr = (resMeta.elapsedMs / 1000).toFixed(1);
    const badgeTxt = resMeta.offlineFallback
      ? '🌐 Offline · Built-In Context'
      : resMeta.skippedEarly
      ? `🌐 ${resMeta.pagesRead}/${resMeta.targetPages} pages read (skipped early) · ${resMeta.indexesHit.length} sources · ${secStr}s`
      : `🌐 ${resMeta.pagesRead}/${resMeta.targetPages} pages read · ${resMeta.indexesHit.length} sources · ${secStr}s`;
    rTop.appendChild(mk('span', 'vid-rs-badge', badgeTxt));

    const openSafeUrl = (rawUrl: string) => {
      const safe = safeHttpUrl(rawUrl);
      if (!safe) return;
      if (opts.onOpenSource) {
        opts.onOpenSource(safe);
      } else {
        const a = document.createElement('a');
        a.href = safe;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
    };

    const allDrawer = mk('div', 'vid-sources-drawer');
    allDrawer.style.display = 'none';

    if (resMeta.sources.length) {
      const toggleBtn = mk('button', 'btn vid-rs-toggle', `View All ${resMeta.sources.length} Sources`) as HTMLButtonElement;
      toggleBtn.type = 'button';
      toggleBtn.onclick = () => {
        const open = allDrawer.style.display !== 'none';
        allDrawer.style.display = open ? 'none' : 'flex';
        toggleBtn.textContent = open
          ? `View All ${resMeta.sources.length} Sources`
          : `Hide ${resMeta.sources.length} Sources`;
      };
      rTop.appendChild(toggleBtn);
    }
    rStrip.appendChild(rTop);

    if (resMeta.visualCues.length) {
      rStrip.appendChild(
        mk('div', 'vid-rs-cues', `Cues woven into scenes: ${resMeta.visualCues.slice(0, 8).join(' · ')}`)
      );
    }

    if (resMeta.sources.length) {
      const pillRow = mk('div', 'vid-source-pills');
      resMeta.sources.slice(0, opts.compact ? 4 : 6).forEach((src) => {
        const safe = safeHttpUrl(src.url);
        if (!safe) return;
        const pill = mk('button', 'vid-source-pill') as HTMLButtonElement;
        pill.type = 'button';
        pill.title = `${src.title}\n${src.domain} (${src.sourceIndex})`;
        pill.append(
          mk('span', 'vid-sp-idx', src.sourceIndex),
          mk('span', 'vid-sp-title', src.title.length > 34 ? src.title.slice(0, 34) + '…' : src.title)
        );
        pill.onclick = () => openSafeUrl(safe);
        pillRow.appendChild(pill);
      });
      rStrip.appendChild(pillRow);

      // Filterable All Sources Drawer
      const filterRow = mk('div', 'vid-sd-filters');
      const listEl = mk('div', 'vid-sd-list');
      const cats: Array<{ id: 'all' | VideoResearchSourceCategory; label: string }> = [
        { id: 'all', label: `All (${resMeta.sources.length})` },
        { id: 'wiki', label: 'Wiki' },
        { id: 'web', label: 'Web' },
        { id: 'research', label: 'Research' },
        { id: 'community', label: 'Community' },
        { id: 'media', label: 'Media' },
      ];
      let activeCat: 'all' | VideoResearchSourceCategory = 'all';

      const renderDrawerList = () => {
        listEl.innerHTML = '';
        const filtered = activeCat === 'all'
          ? resMeta.sources
          : resMeta.sources.filter((s) => s.category === activeCat);
        if (!filtered.length) {
          listEl.appendChild(mk('div', 'vid-sd-empty', 'No pages in this category.'));
          return;
        }
        filtered.forEach((src) => {
          const safe = safeHttpUrl(src.url);
          if (!safe) return;
          const row = mk('button', 'vid-sd-row') as HTMLButtonElement;
          row.type = 'button';
          const rowTop = mk('div', 'vid-sd-row-top');
          rowTop.append(
            mk('span', 'vid-sd-status ' + src.status, src.status === 'read' ? 'READ' : 'SNIP'),
            mk('span', 'vid-sd-src', src.sourceIndex),
            mk('span', 'vid-sd-title', src.title),
            mk('span', 'vid-sd-dom', src.domain)
          );
          row.appendChild(rowTop);
          if (src.excerpt) {
            row.appendChild(mk('div', 'vid-sd-excerpt', src.excerpt));
          }
          row.onclick = () => openSafeUrl(safe);
          listEl.appendChild(row);
        });
      };

      cats.forEach((c) => {
        const fb = mk('button', 'vid-sd-fbtn' + (c.id === 'all' ? ' active' : ''), c.label) as HTMLButtonElement;
        fb.type = 'button';
        fb.onclick = () => {
          activeCat = c.id;
          filterRow.querySelectorAll('.vid-sd-fbtn').forEach((el) => el.classList.remove('active'));
          fb.classList.add('active');
          renderDrawerList();
        };
        filterRow.appendChild(fb);
      });

      allDrawer.append(filterRow, listEl);
      renderDrawerList();
      rStrip.appendChild(allDrawer);
    }

    wrap.appendChild(rStrip);
  }

  playBtn.onclick = () => {
    playing = !playing;
    playBtn.textContent = playing ? '⏸' : '▶';
    lastPerf = performance.now();
    if (playing && audioOn) {
      startAudio(meta.scenes[Math.max(0, lastSceneIdx)]?.chordHz || 146.8, true);
      if (voiceOn) speakSceneCaption(meta.scenes[Math.max(0, lastSceneIdx)] || meta.scenes[0]);
    } else if (!playing) {
      stopAudio();
    }
  };

  scrub.oninput = () => {
    curT = Math.max(0, Math.min(meta.durationSec, parseFloat(scrub.value) || 0));
    const { sceneIdx, scene } = drawVideoTimelineFrame(ctx, drawW, drawH, meta, curT, showCaptions);
    const changed = sceneIdx !== lastSceneIdx;
    lastSceneIdx = sceneIdx;
    badgeOverlay.textContent = scene.title;
    timeTxt.textContent = `${formatVideoClock(curT)} / ${formatVideoClock(meta.durationSec)}`;
    syncAudioFreq(scene.chordHz);
    if (changed && playing && audioOn && voiceOn) {
      speakSceneCaption(scene);
    }
  };

  // Real Canvas + WebAudio Soundtrack -> WebM Recorder (works for full length OR Stop & Save early!)
  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    isRecording = false;
    exportBtn.textContent = '⬇ Export WebM';
    recStatus.textContent = '';
  };

  exportBtn.onclick = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      toast('Export Unavailable', 'Your browser does not support WebM canvas recording.', '⚠️');
      return;
    }
    try {
      // Ensure audio soundtrack is running and unlocked so the WebM contains live Opus audio!
      audioOn = true;
      audioBtn.textContent = '🔊';
      audioBtn.classList.add('active');
      startAudio(meta.scenes[0]?.chordHz || 146.8, true);

      const canvasStream = canvas.captureStream(24);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      if (mediaDest && mediaDest.stream.getAudioTracks().length > 0) {
        tracks.push(...mediaDest.stream.getAudioTracks());
      }
      const combinedStream = new MediaStream(tracks);
      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm',
      ];
      const mime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;
      const hasAudioTrack = combinedStream.getAudioTracks().length > 0;
      recChunks = [];
      mediaRecorder = mime
        ? new MediaRecorder(combinedStream, { mimeType: mime })
        : new MediaRecorder(combinedStream);
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunks.push(ev.data);
      };
      mediaRecorder.onstop = () => {
        if (!recChunks.length) return;
        const blob = new Blob(recChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'ddg-video'}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('Video Exported', `${meta.title} saved as WebM${hasAudioTrack ? ' (with audio)' : ''}`, '🎬');
      };
      curT = 0;
      lastSceneIdx = -1;
      playing = true;
      playBtn.textContent = '⏸';
      lastPerf = performance.now();
      isRecording = true;
      mediaRecorder.start(250);
      exportBtn.textContent = '⏹ Stop & Save';
      toast('Recording WebM', hasAudioTrack ? 'Recording video + soundtrack from 0:00…' : 'Recording video from 0:00…', '⏺');
    } catch (err) {
      toast('Export Failed', err instanceof Error ? err.message : 'Recording error', '⚠️');
    }
  };

  const tick = (now: number) => {
    if (destroyed) return;
    if (!wrap.isConnected) {
      // Delay cleanup slightly in case element is temporarily detached during re-render
      window.setTimeout(() => {
        if (!wrap.isConnected) {
          destroyed = true;
          cancelAnimationFrame(rafId);
          stopSpeech();
          stopAudioNodes(true);
          try {
            bgAudioEl.pause();
            bgAudioEl.removeAttribute('src');
            bgAudioEl.load();
          } catch {
            /* ignore */
          }
          revokeBgAudio();
          if (isRecording) stopRecording();
        }
      }, 600);
      rafId = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - lastPerf) / 1000));
    lastPerf = now;
    if (playing) {
      curT += dt;
      if (curT >= meta.durationSec) {
        if (isRecording) {
          curT = meta.durationSec;
          stopRecording();
        }
        if (loop) {
          curT = 0;
          lastSceneIdx = -1;
        } else {
          curT = meta.durationSec;
          playing = false;
          playBtn.textContent = '▶';
          stopAudio();
        }
      }
    }
    const { sceneIdx, scene } = drawVideoTimelineFrame(ctx, drawW, drawH, meta, curT, showCaptions);
    if (sceneIdx !== lastSceneIdx) {
      lastSceneIdx = sceneIdx;
      badgeOverlay.textContent = scene.title;
      syncAudioFreq(scene.chordHz);
      if (playing && audioOn && voiceOn && !audioBlocked) {
        speakSceneCaption(scene);
      }
    }
    scrub.value = String(curT);
    timeTxt.textContent = `${formatVideoClock(curT)} / ${formatVideoClock(meta.durationSec)}`;
    if (isRecording) {
      const nextRec = `● REC ${formatVideoClock(curT)} / ${formatVideoClock(meta.durationSec)}`;
      if (nextRec !== recTimerText) {
        recTimerText = nextRec;
        recStatus.textContent = nextRec;
      }
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return wrap;
}
