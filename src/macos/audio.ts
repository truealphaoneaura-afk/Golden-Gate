import {
  AUDIO_DEFAULT_DURATION_SEC,
  AUDIO_DURATION_PRESETS,
  AUDIO_MAX_DURATION_SEC,
  AUDIO_MIN_DURATION_SEC,
  AUDIO_MODEL_ID,
  AUDIO_TIER_CONFIG,
  AUDIO_TIER_ORDER,
  AudioChannelId,
  AudioFormatId,
  AudioStyleId,
  AudioTierId,
  clampAudioDurationSec,
  formatAudioClock,
  formatAudioDuration,
} from './constants';
import {
  AudioChapterSpec,
  ChatMessage,
  GeneratedAudioMeta,
  isAudioModelSelected,
  serverAiState,
  settings,
} from './state';
import { checkServerGeminiStatus } from './ai';
import { mk, toast } from './utils';

export const AUDIO_STARTER_PROMPTS: string[] = [
  'Create a 1h warm rain & ambient piano soundscape for deep focus',
  'Make a 30m cozy lo-fi chill beats track with soft vinyl warmth',
  'Compose a 2h ultra-deep sleep drone with ocean surf & slow pads',
  'Build a 2m epic cinematic space orchestra cue rising to a climax',
];

export interface AudioStyleMeta {
  id: AudioStyleId;
  label: string;
  icon: string;
  desc: string;
  accent: string;
  palette: [string, string, string];
}

export const AUDIO_STYLE_ORDER: AudioStyleId[] = [
  'ambient',
  'lofi',
  'cinema',
  'synthwave',
  'nature',
  'sleep',
  'podcast',
];

export const AUDIO_STYLE_CONFIG: Record<AudioStyleId, AudioStyleMeta> = {
  ambient: {
    id: 'ambient',
    label: 'Ambient / Focus',
    icon: '🌊',
    desc: 'Warm evolving pads & gentle keys',
    accent: '#06b6d4',
    palette: ['#0891b2', '#6366f1', '#22d3ee'],
  },
  lofi: {
    id: 'lofi',
    label: 'Lo-Fi Chill',
    icon: '☕',
    desc: 'Soft electric chords, vinyl warmth & mellow groove',
    accent: '#f59e0b',
    palette: ['#d97706', '#ec4899', '#fbbf24'],
  },
  cinema: {
    id: 'cinema',
    label: 'Epic Cinema',
    icon: '🎻',
    desc: 'Swelling strings, brass warmth & sub pulse',
    accent: '#f43f5e',
    palette: ['#e11d48', '#8b5cf6', '#fb7185'],
  },
  synthwave: {
    id: 'synthwave',
    label: 'Synthwave',
    icon: '🌆',
    desc: 'Retro arpeggios, analog bass & neon glow',
    accent: '#d946ef',
    palette: ['#c026d3', '#3b82f6', '#f472b6'],
  },
  nature: {
    id: 'nature',
    label: 'Nature Soundscape',
    icon: '🌧️',
    desc: 'Rain, ocean surf, wind & distant chime harmonics',
    accent: '#10b981',
    palette: ['#059669', '#0ea5e9', '#34d399'],
  },
  sleep: {
    id: 'sleep',
    label: 'Sleep Drone',
    icon: '🌙',
    desc: 'Slow breathing sub drones & soft filtered haze',
    accent: '#818cf8',
    palette: ['#4f46e5', '#0f766e', '#a5b4fc'],
  },
  podcast: {
    id: 'podcast',
    label: 'Podcast Bed',
    icon: '🎙️',
    desc: 'Clean, subtle mid-scooped background groove',
    accent: '#38bdf8',
    palette: ['#0284c7', '#14b8a6', '#7dd3fc'],
  },
};

export interface AudioStudioSelection {
  audioTier: AudioTierId;
  durationSec: number;
  sampleRate: 44100 | 48000 | 96000;
  bitDepth: 16 | 24 | 32;
  qualityLabel: string;
  channels: AudioChannelId;
  format: AudioFormatId;
  style: AudioStyleId;
  reverb: boolean;
  warmth: boolean;
  autoFade: boolean;
}

let lastAudioTier: AudioTierId = 'studio';
let lastAudioDurationSec: number = AUDIO_DEFAULT_DURATION_SEC;
let lastAudioChannels: AudioChannelId = 'stereo';
let lastAudioFormat: AudioFormatId = 'wav';
let lastAudioReverb = true;
let lastAudioWarmth = true;
let lastAudioAutoFade = true;

export function detectAudioStyle(raw: string): AudioStyleId {
  const q = String(raw || '').toLowerCase();
  if (/\b(sleep|bedtime|insomnia|nap|drone|meditat|yoga|healing|432\s*hz|delta|theta|calm\s+night)\b/.test(q)) {
    return 'sleep';
  }
  if (/\b(rain|ocean|wave[s]?|surf|forest|wind|storm|thunder|waterfall|stream|river|bird|nature|campfire|fireplace)\b/.test(q)) {
    return 'nature';
  }
  if (/\b(lo[\s-]?fi|lofi|chill\s*hop|study\s*beat|coffee|vinyl|jazz\s*chill|cozy)\b/.test(q)) {
    return 'lofi';
  }
  if (/\b(synth\s*wave|vapor\s*wave|retro|80s|cyber\s*punk|neon|arcade|outrun|electro)\b/.test(q)) {
    return 'synthwave';
  }
  if (/\b(epic|cinema|orchestr|trailer|film\s*score|battle|heroic|dramatic|movie|soundtrack|hans|boss)\b/.test(q)) {
    return 'cinema';
  }
  if (/\b(podcast|intro|outro|voice\s*over|bed|corporate|presentation|background\s*talk)\b/.test(q)) {
    return 'podcast';
  }
  return 'ambient';
}

export function detectRequestedAudioDurationSec(raw: string): number | null {
  const q = String(raw || '').toLowerCase();
  const hMatch = q.match(/\b(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours|h)\b/);
  const mMatch = q.match(/\b(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes|m)\b/);
  const sMatch = q.match(/\b(\d+(?:\.\d+)?)\s*(?:sec|secs|second|seconds|s)\b/);
  if (!hMatch && !mMatch && !sMatch) return null;
  let total = 0;
  if (hMatch) total += parseFloat(hMatch[1]) * 3600;
  if (mMatch) total += parseFloat(mMatch[1]) * 60;
  if (sMatch) total += parseFloat(sMatch[1]);
  if (!Number.isFinite(total) || total <= 0) return null;
  return clampAudioDurationSec(total);
}

export function isAudioQuery(raw: string): boolean {
  const q = String(raw || '').toLowerCase().trim();
  if (!q) return false;
  if (/\b(video|movie|short\s*film|animation|trailer|gif|image|picture|photo|html\s*game|3d\s*game|youtube|search|explain|what\s+is)\b/.test(q)) {
    return false;
  }
  return /\b(make|create|generate|compose|render|build|produce)\b.{0,36}\b(audio|music|track|song|beat[s]?|soundscape|drone|ambient|podcast\s*bed|melody|soundtrack|lofi|lo-fi|white\s*noise|rain\s*sound|sleep\s*sound|ost)\b/.test(
    q
  );
}

export function shouldPromptAudioStudio(raw: string): boolean {
  if (isAudioModelSelected()) return true;
  return isAudioQuery(raw);
}

// Smooth piecewise-logarithmic mapping for slider (0..1000 <-> 5s..7200s)
const SLIDER_MAX = 1000;
const LOG_MIN = Math.log(AUDIO_MIN_DURATION_SEC);
const LOG_MAX = Math.log(AUDIO_MAX_DURATION_SEC);

export function sliderToAudioDuration(pos: number): number {
  const t = Math.max(0, Math.min(1, pos / SLIDER_MAX));
  const raw = Math.exp(LOG_MIN + t * (LOG_MAX - LOG_MIN));
  return clampAudioDurationSec(raw);
}

export function audioDurationToSlider(sec: number): number {
  const clamped = Math.max(AUDIO_MIN_DURATION_SEC, Math.min(AUDIO_MAX_DURATION_SEC, sec));
  const t = (Math.log(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN);
  return Math.round(Math.max(0, Math.min(1, t)) * SLIDER_MAX);
}

export function estimateWavSizeMB(
  durationSec: number,
  sampleRate: number,
  bitDepth: number,
  channels: AudioChannelId
): number {
  const chCount = channels === 'mono' ? 1 : 2;
  const bytesPerSample = bitDepth / 8;
  return (durationSec * sampleRate * chCount * bytesPerSample) / (1024 * 1024);
}

export function computeAudioChapterCount(durationSec: number): number {
  if (durationSec <= 15) return 2;
  if (durationSec <= 45) return 3;
  if (durationSec <= 120) return 4;
  if (durationSec <= 300) return 6;
  if (durationSec <= 900) return 8;
  if (durationSec <= 1800) return 12;
  if (durationSec <= 3600) return 16;
  return 24;
}

const VALID_SCALES: AudioChapterSpec['scale'][] = [
  'minor',
  'major',
  'pentatonic',
  'dorian',
  'lydian',
  'phrygian',
];
const VALID_TEXTURES: AudioChapterSpec['texture'][] = [
  'pad',
  'arp',
  'keys',
  'drone',
  'rain',
  'surf',
  'wind',
  'pulse',
  'strings',
];

const SCALE_INTERVALS: Record<AudioChapterSpec['scale'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function cleanTitle(prompt: string, style: AudioStyleId): string {
  const cleaned = String(prompt || '')
    .replace(/^\s*(make|create|generate|compose|render|build|produce)\s+(me\s+)?(a|an|some)?\s*/i, '')
    .replace(/\b\d+(?:\.\d+)?\s*(?:hr|hrs|hour|hours|h|min|mins|minute|minutes|m|sec|secs|second|seconds|s)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return `${AUDIO_STYLE_CONFIG[style].label} Session`;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 58);
}

const CHAPTER_NAMES_BY_STYLE: Record<AudioStyleId, string[]> = {
  ambient: [
    'Opening Horizon',
    'Soft Drift',
    'Glass Reflections',
    'Quiet Orbit',
    'Luminous Haze',
    'Floating Echoes',
    'Deep Stillness',
    'Gentle Return',
  ],
  lofi: [
    'Warm Needle Drop',
    'Rainy Window',
    'Coffee Steam',
    'Midnight Keys',
    'Late Tape Loop',
    'Neon Crosswalk',
    'Golden Cassette',
    'Quiet Fadeout',
  ],
  cinema: [
    'Overture',
    'Rising Horizon',
    'First Signal',
    'Gathering Storm',
    'Ascension',
    'Peak Resonance',
    'Afterglow',
    'Resolution',
  ],
  synthwave: [
    'Boot Sequence',
    'Highway Pulse',
    'Chrome Sunset',
    'Midnight Grid',
    'Turbo Horizon',
    'Arcade Glow',
    'Starlight Drive',
    'Dawn Signal',
  ],
  nature: [
    'First Drops',
    'Canopy Mist',
    'Rolling Tide',
    'Wind Through Pines',
    'Distant Thunder',
    'Calm Clearing',
    'Twilight Shore',
    'Night Chorus',
  ],
  sleep: [
    'Breath In',
    'Settling Calm',
    'Deep Drift',
    'Weightless Rest',
    'Midnight Wave',
    'REM Horizon',
    'Quiet Harbor',
    'Gentle Waking',
  ],
  podcast: [
    'Intro Bed',
    'Smooth Groove',
    'Topic Flow',
    'Focused Layer',
    'Mid-Show Lift',
    'Warm Break',
    'Closing Pulse',
    'Outro Fade',
  ],
};

export function synthesizeFallbackAudioScore(
  prompt: string,
  durationSec: number,
  style: AudioStyleId,
  tier: AudioTierId
): { title: string; subtitle: string; chapters: AudioChapterSpec[] } {
  const safeDur = Math.max(AUDIO_MIN_DURATION_SEC, Math.min(AUDIO_MAX_DURATION_SEC, durationSec));
  const count = computeAudioChapterCount(safeDur);
  const seed = hashStr(`${prompt}|${style}|${safeDur}`);
  const meta = AUDIO_STYLE_CONFIG[style];
  const names = CHAPTER_NAMES_BY_STYLE[style];

  const baseRoots: Record<AudioStyleId, number[]> = {
    ambient: [48, 50, 53, 55, 52],
    lofi: [53, 55, 50, 57, 48],
    cinema: [45, 48, 50, 52, 43],
    synthwave: [45, 48, 52, 55, 47],
    nature: [48, 55, 50, 53, 46],
    sleep: [41, 43, 45, 48, 38],
    podcast: [50, 52, 55, 48, 53],
  };

  const baseScales: Record<AudioStyleId, AudioChapterSpec['scale'][]> = {
    ambient: ['lydian', 'major', 'pentatonic', 'dorian'],
    lofi: ['dorian', 'minor', 'pentatonic', 'major'],
    cinema: ['minor', 'phrygian', 'dorian', 'major'],
    synthwave: ['minor', 'dorian', 'phrygian'],
    nature: ['pentatonic', 'major', 'lydian'],
    sleep: ['major', 'pentatonic', 'lydian'],
    podcast: ['major', 'dorian', 'pentatonic'],
  };

  const baseTextures: Record<AudioStyleId, AudioChapterSpec['texture'][]> = {
    ambient: ['pad', 'keys', 'arp', 'pad', 'wind'],
    lofi: ['keys', 'rain', 'keys', 'pad'],
    cinema: ['strings', 'pulse', 'pad', 'strings'],
    synthwave: ['arp', 'pulse', 'pad', 'arp'],
    nature: ['rain', 'surf', 'wind', 'rain', 'surf'],
    sleep: ['drone', 'surf', 'pad', 'drone', 'rain'],
    podcast: ['keys', 'pad', 'pulse'],
  };

  const baseTempo: Record<AudioStyleId, number> = {
    ambient: 68,
    lofi: 78,
    cinema: 92,
    synthwave: 108,
    nature: 54,
    sleep: 46,
    podcast: 96,
  };

  const wantRain = /\b(rain|storm|thunder|drizzle)\b/i.test(prompt);
  const wantSurf = /\b(ocean|sea|wave|surf|beach|tide)\b/i.test(prompt);
  const wantWind = /\b(wind|forest|mountain|breeze|pine)\b/i.test(prompt);

  const rootArr = baseRoots[style];
  const scaleArr = baseScales[style];
  const texArr = baseTextures[style];
  const segLen = safeDur / count;
  const chapters: AudioChapterSpec[] = [];

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const arc = Math.sin(t * Math.PI); // gentle rise & fall
    let energy = 0.35 + arc * 0.45;
    if (style === 'sleep') energy = 0.18 + arc * 0.2;
    if (style === 'cinema') energy = 0.32 + arc * 0.65;
    if (style === 'synthwave') energy = 0.55 + arc * 0.4;
    if (tier === 'master') energy = Math.min(1, energy + 0.06);

    let texture = texArr[(seed + i) % texArr.length];
    if (wantRain && i % 2 === 0 && (style === 'nature' || style === 'sleep' || style === 'lofi')) {
      texture = 'rain';
    } else if (wantSurf && (style === 'nature' || style === 'sleep') && i % 2 === 1) {
      texture = 'surf';
    } else if (wantWind && style === 'nature' && i % 3 === 2) {
      texture = 'wind';
    }

    const startSec = Math.round(i * segLen);
    const endSec = i === count - 1 ? safeDur : Math.round((i + 1) * segLen);
    const nameBase = names[(seed + i) % names.length];
    const partLabel = count > names.length ? ` ${Math.floor(i / names.length) + 1}` : '';

    chapters.push({
      title: `${nameBase}${partLabel}`,
      description: `${texture.toUpperCase()} texture · ${scaleArr[(seed + i) % scaleArr.length]} · ${Math.round(baseTempo[style] + (arc - 0.5) * 10)} BPM`,
      startSec,
      endSec: Math.max(startSec + 1, endSec),
      rootMidi: rootArr[(seed + i) % rootArr.length],
      scale: scaleArr[(seed + i) % scaleArr.length],
      energy: Number(energy.toFixed(2)),
      tempoBpm: Math.round(baseTempo[style] + (arc - 0.5) * 12),
      texture,
      accentColor: meta.palette[i % meta.palette.length],
    });
  }

  return {
    title: cleanTitle(prompt, style),
    subtitle: `${meta.label} · ${formatAudioDuration(safeDur)} · ${AUDIO_TIER_CONFIG[tier].qualityLabel}`,
    chapters,
  };
}

function sanitizeAiChapters(
  rawChapters: unknown,
  durationSec: number,
  fallback: AudioChapterSpec[],
  palette: [string, string, string]
): AudioChapterSpec[] {
  if (!Array.isArray(rawChapters) || rawChapters.length < 2) return fallback;
  const count = Math.min(24, Math.max(2, rawChapters.length));
  const segLen = durationSec / count;
  const out: AudioChapterSpec[] = [];
  for (let i = 0; i < count; i++) {
    const item = rawChapters[i] as Record<string, unknown> | undefined;
    const fb = fallback[i % fallback.length];
    const startSec = Math.round(i * segLen);
    const endSec = i === count - 1 ? durationSec : Math.round((i + 1) * segLen);
    const rawScale = String(item?.scale || '').toLowerCase() as AudioChapterSpec['scale'];
    const rawTex = String(item?.texture || '').toLowerCase() as AudioChapterSpec['texture'];
    const rawMidi = Number(item?.rootMidi);
    const rawEnergy = Number(item?.energy);
    const rawBpm = Number(item?.tempoBpm);
    out.push({
      title: String(item?.title || fb.title).slice(0, 42),
      description: String(item?.description || fb.description).slice(0, 90),
      startSec,
      endSec: Math.max(startSec + 1, endSec),
      rootMidi: Number.isFinite(rawMidi) ? Math.max(36, Math.min(64, Math.round(rawMidi))) : fb.rootMidi,
      scale: VALID_SCALES.includes(rawScale) ? rawScale : fb.scale,
      energy: Number.isFinite(rawEnergy) ? Math.max(0.15, Math.min(1, rawEnergy)) : fb.energy,
      tempoBpm: Number.isFinite(rawBpm) ? Math.max(40, Math.min(150, Math.round(rawBpm))) : fb.tempoBpm,
      texture: VALID_TEXTURES.includes(rawTex) ? rawTex : fb.texture,
      accentColor: palette[i % palette.length],
    });
  }
  return out;
}

async function requestAiScoreJson(
  prompt: string,
  sel: AudioStudioSelection,
  chapterCount: number
): Promise<{ title?: string; subtitle?: string; chapters?: unknown } | null> {
  const sys = `You are a master music director. Output ONLY valid JSON (no markdown fences) describing a ${formatAudioDuration(sel.durationSec)} ${sel.style} audio composition with exactly ${chapterCount} evolving chapters. Schema: {"title":"short title","subtitle":"mood & vibe","chapters":[{"title":"chapter name","description":"short musical note","rootMidi":48,"scale":"minor|major|pentatonic|dorian|lydian|phrygian","energy":0.5,"tempoBpm":72,"texture":"pad|arp|keys|drone|rain|surf|wind|pulse|strings"}]}.`;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 14000);
  try {
    const resp = await fetch('/api/gemini/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: sel.audioTier === 'master' ? 'gemini-3-flash-preview' : 'gemini-3.5-flash-lite',
        history: [],
        thinkingLevel: sel.audioTier === 'master' ? 'medium' : 'minimal',
        systemInstruction: sys,
        prompt: `Compose for: "${prompt}". Quality tier: ${sel.audioTier} (${sel.qualityLabel}). Channels: ${sel.channels}.`,
      }),
      signal: ctrl.signal,
    });
    if (!resp.ok || !resp.body) return null;
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let accum = '';
    let finalText = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx = buf.indexOf('\n\n');
      while (idx !== -1) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of frame.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const evt = JSON.parse(payload) as { type?: string; text?: string };
            if (evt.type === 'delta' && evt.text) accum += evt.text;
            else if (evt.type === 'done') finalText = String(evt.text || accum).trim();
          } catch {
            // ignore non-json SSE line
          }
        }
        idx = buf.indexOf('\n\n');
      }
    }
    const full = (finalText || accum).trim();
    const start = full.indexOf('{');
    const end = full.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    return JSON.parse(full.slice(start, end + 1)) as {
      title?: string;
      subtitle?: string;
      chapters?: unknown;
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function runAudioStudioGeneration(
  prompt: string,
  sel: AudioStudioSelection,
  opts: {
    onProgress?: (stage: string, pct: number) => void;
  } = {}
): Promise<GeneratedAudioMeta> {
  const t0 = performance.now();
  const cfg = AUDIO_TIER_CONFIG[sel.audioTier];
  const styleMeta = AUDIO_STYLE_CONFIG[sel.style];
  const safeDur = clampAudioDurationSec(sel.durationSec);
  const chapterCount = computeAudioChapterCount(safeDur);

  opts.onProgress?.(`Analyzing mood & ${formatAudioDuration(safeDur)} arc…`, 12);
  const fallback = synthesizeFallbackAudioScore(prompt, safeDur, sel.style, sel.audioTier);

  let aiComposed = false;
  let finalTitle = fallback.title;
  let finalSubtitle = fallback.subtitle;
  let finalChapters = fallback.chapters;

  // Optional AI Composer pass on Studio HD / Master Hi-Fi when server Gemini is ready
  const shouldTryAi = sel.audioTier !== 'standard' && (serverAiState.checked ? serverAiState.configured : await checkServerGeminiStatus());
  if (shouldTryAi) {
    opts.onProgress?.(
      sel.audioTier === 'master' ? 'Multi-pass AI Composer arranging harmonic arc…' : 'AI Composer shaping chapters & textures…',
      38
    );
    const aiData = await requestAiScoreJson(prompt, { ...sel, durationSec: safeDur }, chapterCount);
    if (aiData && Array.isArray(aiData.chapters)) {
      finalTitle = aiData.title ? String(aiData.title).slice(0, 60) : fallback.title;
      finalSubtitle = aiData.subtitle ? String(aiData.subtitle).slice(0, 96) : fallback.subtitle;
      finalChapters = sanitizeAiChapters(aiData.chapters, safeDur, fallback.chapters, styleMeta.palette);
      aiComposed = true;
    }
  }

  opts.onProgress?.(
    `Tuning ${cfg.qualityLabel} · ${sel.channels === 'spatial' ? 'Spatial 3D' : sel.channels === 'mono' ? 'Mono' : 'Stereo'} DSP chain…`,
    68
  );
  await new Promise((r) => setTimeout(r, sel.audioTier === 'standard' ? 180 : sel.audioTier === 'studio' ? 320 : 480));

  opts.onProgress?.(`Mastering ${chapterCount} evolving chapters…`, 92);
  await new Promise((r) => setTimeout(r, 140));

  opts.onProgress?.('Audio studio ready!', 100);
  return {
    audioTier: sel.audioTier,
    durationSec: safeDur,
    sampleRate: cfg.sampleRate,
    bitDepth: cfg.bitDepth,
    qualityLabel: cfg.qualityLabel,
    channels: sel.channels,
    format: sel.format,
    style: sel.style,
    reverb: sel.reverb,
    warmth: sel.warmth,
    autoFade: sel.autoFade,
    title: finalTitle,
    subtitle: finalSubtitle,
    prompt,
    modelUsed: AUDIO_MODEL_ID,
    elapsedMs: Math.round(performance.now() - t0),
    chapters: finalChapters,
    aiComposed,
  };
}

// =========================================================================
// 2-Step Audio Studio Chooser (Quality Tier -> Duration 5s-2h & DSP Controls)
// =========================================================================
export function mountAudioStudioPrompt(opts: {
  container: HTMLElement;
  query: string;
  initialTier?: AudioTierId;
  initialDurationSec?: number;
  initialStyle?: AudioStyleId;
  initialChannels?: AudioChannelId;
  initialFormat?: AudioFormatId;
  initialReverb?: boolean;
  initialWarmth?: boolean;
  initialAutoFade?: boolean;
  onChoose: (sel: AudioStudioSelection) => void;
  onCancel?: () => void;
}): void {
  const { container, query, onChoose, onCancel } = opts;
  container.innerHTML = '';

  const card = mk('div', 'audio-studio-card');
  const detectedDur = detectRequestedAudioDurationSec(query);
  const detectedStyle = detectAudioStyle(query);

  let step: 1 | 2 = 1;
  let chosenTier: AudioTierId = opts.initialTier || lastAudioTier;
  let chosenDur: number = clampAudioDurationSec(
    opts.initialDurationSec ?? detectedDur ?? lastAudioDurationSec
  );
  let chosenStyle: AudioStyleId = opts.initialStyle || detectedStyle;
  let chosenChannels: AudioChannelId = opts.initialChannels || lastAudioChannels;
  let chosenFormat: AudioFormatId = opts.initialFormat || lastAudioFormat;
  let chosenReverb = opts.initialReverb ?? lastAudioReverb;
  let chosenWarmth = opts.initialWarmth ?? lastAudioWarmth;
  let chosenAutoFade = opts.initialAutoFade ?? lastAudioAutoFade;

  const commit = () => {
    lastAudioTier = chosenTier;
    lastAudioDurationSec = chosenDur;
    lastAudioChannels = chosenChannels;
    lastAudioFormat = chosenFormat;
    lastAudioReverb = chosenReverb;
    lastAudioWarmth = chosenWarmth;
    lastAudioAutoFade = chosenAutoFade;
    const cfg = AUDIO_TIER_CONFIG[chosenTier];
    onChoose({
      audioTier: chosenTier,
      durationSec: chosenDur,
      sampleRate: cfg.sampleRate,
      bitDepth: cfg.bitDepth,
      qualityLabel: cfg.qualityLabel,
      channels: chosenChannels,
      format: chosenFormat,
      style: chosenStyle,
      reverb: chosenReverb,
      warmth: chosenWarmth,
      autoFade: chosenAutoFade,
    });
  };

  const render = () => {
    card.innerHTML = '';
    const hdr = mk('div', 'aud-studio-hdr');
    const titleWrap = mk('div', 'aud-studio-title-wrap');
    titleWrap.appendChild(mk('span', 'aud-studio-pill', step === 1 ? 'Step 1 of 2' : 'Step 2 of 2'));
    titleWrap.appendChild(
      mk(
        'div',
        'aud-studio-title',
        step === 1
          ? '🎧 DDG Audio 27 — Choose Sound Quality'
          : `🎧 ${AUDIO_TIER_CONFIG[chosenTier].label} (${AUDIO_TIER_CONFIG[chosenTier].qualityLabel}) — Duration & Mix`
      )
    );
    hdr.appendChild(titleWrap);
    if (onCancel) {
      const cancelBtn = mk('button', 'btn aud-studio-cancel', '×');
      cancelBtn.type = 'button';
      cancelBtn.title = 'Cancel';
      cancelBtn.onclick = onCancel;
      hdr.appendChild(cancelBtn);
    }
    card.appendChild(hdr);

    const promptPreview = mk('div', 'aud-studio-prompt', `“${query.slice(0, 120)}${query.length > 120 ? '…' : ''}”`);
    card.appendChild(promptPreview);

    if (step === 1) {
      const tierGrid = mk('div', 'aud-tier-grid');
      AUDIO_TIER_ORDER.forEach((tid) => {
        const cfg = AUDIO_TIER_CONFIG[tid];
        const b = mk('button', 'aud-tier-btn' + (chosenTier === tid ? ' active' : ''));
        b.type = 'button';
        const top = mk('div', 'aud-tier-top');
        top.append(mk('span', 'aud-tier-badge', cfg.badge), mk('span', 'aud-tier-rate', cfg.durationLabel));
        b.append(top, mk('div', 'aud-tier-name', cfg.label), mk('div', 'aud-tier-desc', cfg.desc));
        b.onclick = () => {
          chosenTier = tid;
          step = 2;
          render();
        };
        tierGrid.appendChild(b);
      });
      card.appendChild(tierGrid);
      const hint = mk('div', 'aud-studio-hint', 'Next: pick exact length (5 seconds up to 2 hours), Spatial 3D, reverb, warmth & WAV/WebM export.');
      card.appendChild(hint);
    } else {
      const cfg = AUDIO_TIER_CONFIG[chosenTier];

      // Duration section (5s to 2h)
      const durSecWrap = mk('div', 'aud-sec');
      const durHdr = mk('div', 'aud-sec-hdr');
      const durValLbl = mk('span', 'aud-dur-val', formatAudioDuration(chosenDur));
      durHdr.append(mk('span', 'aud-sec-lbl', 'Duration (5s – 2h)'), durValLbl);
      durSecWrap.appendChild(durHdr);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'aud-slider';
      slider.min = '0';
      slider.max = String(SLIDER_MAX);
      slider.value = String(audioDurationToSlider(chosenDur));
      durSecWrap.appendChild(slider);

      const presetRow = mk('div', 'aud-chip-row');
      const presetBtns: Array<{ sec: number; btn: HTMLButtonElement }> = [];
      const syncDurUI = () => {
        durValLbl.textContent = `${formatAudioDuration(chosenDur)} · ${computeAudioChapterCount(chosenDur)} chapters`;
        presetBtns.forEach(({ sec, btn }) => btn.classList.toggle('active', chosenDur === sec));
        syncExportNote();
      };

      slider.oninput = () => {
        chosenDur = sliderToAudioDuration(Number(slider.value));
        syncDurUI();
      };

      AUDIO_DURATION_PRESETS.forEach((sec) => {
        const b = mk('button', 'aud-chip' + (chosenDur === sec ? ' active' : ''), formatAudioDuration(sec));
        b.type = 'button';
        b.onclick = () => {
          chosenDur = sec;
          slider.value = String(audioDurationToSlider(sec));
          syncDurUI();
        };
        presetBtns.push({ sec, btn: b });
        presetRow.appendChild(b);
      });
      durSecWrap.appendChild(presetRow);
      card.appendChild(durSecWrap);

      // Style selector
      const styleWrap = mk('div', 'aud-sec');
      styleWrap.appendChild(mk('div', 'aud-sec-lbl', 'Sound Style'));
      const styleRow = mk('div', 'aud-chip-row');
      const styleBtns: Array<{ id: AudioStyleId; btn: HTMLButtonElement }> = [];
      AUDIO_STYLE_ORDER.forEach((sid) => {
        const sm = AUDIO_STYLE_CONFIG[sid];
        const b = mk('button', 'aud-chip' + (chosenStyle === sid ? ' active' : ''), `${sm.icon} ${sm.label}`);
        b.type = 'button';
        b.title = sm.desc;
        b.onclick = () => {
          chosenStyle = sid;
          styleBtns.forEach((x) => x.btn.classList.toggle('active', x.id === sid));
        };
        styleBtns.push({ id: sid, btn: b });
        styleRow.appendChild(b);
      });
      styleWrap.appendChild(styleRow);
      card.appendChild(styleWrap);

      // Channels + Export Format side-by-side
      const grid2 = mk('div', 'aud-row-2');

      const chWrap = mk('div', 'aud-sec');
      chWrap.appendChild(mk('div', 'aud-sec-lbl', 'Channels'));
      const chRow = mk('div', 'aud-chip-row');
      const chOpts: Array<[AudioChannelId, string]> = [
        ['stereo', '🎧 Stereo 2.0'],
        ['spatial', '🌐 Spatial 3D'],
        ['mono', '📻 Mono 1.0'],
      ];
      const chBtns: Array<{ id: AudioChannelId; btn: HTMLButtonElement }> = [];
      chOpts.forEach(([cid, label]) => {
        const b = mk('button', 'aud-chip' + (chosenChannels === cid ? ' active' : ''), label);
        b.type = 'button';
        b.onclick = () => {
          chosenChannels = cid;
          chBtns.forEach((x) => x.btn.classList.toggle('active', x.id === cid));
          syncExportNote();
        };
        chBtns.push({ id: cid, btn: b });
        chRow.appendChild(b);
      });
      chWrap.appendChild(chRow);

      const fmtWrap = mk('div', 'aud-sec');
      fmtWrap.appendChild(mk('div', 'aud-sec-lbl', 'Export Format'));
      const fmtRow = mk('div', 'aud-chip-row');
      const fmtOpts: Array<[AudioFormatId, string]> = [
        ['wav', '💿 WAV Lossless'],
        ['webm', '🎙️ WebM Opus'],
      ];
      const fmtBtns: Array<{ id: AudioFormatId; btn: HTMLButtonElement }> = [];
      fmtOpts.forEach(([fid, label]) => {
        const b = mk('button', 'aud-chip' + (chosenFormat === fid ? ' active' : ''), label);
        b.type = 'button';
        b.onclick = () => {
          chosenFormat = fid;
          fmtBtns.forEach((x) => x.btn.classList.toggle('active', x.id === fid));
          syncExportNote();
        };
        fmtBtns.push({ id: fid, btn: b });
        fmtRow.appendChild(b);
      });
      fmtWrap.appendChild(fmtRow);
      grid2.append(chWrap, fmtWrap);
      card.appendChild(grid2);

      // DSP Toggles
      const dspWrap = mk('div', 'aud-sec');
      dspWrap.appendChild(mk('div', 'aud-sec-lbl', 'Audio Processing (DSP)'));
      const dspRow = mk('div', 'aud-chip-row');
      const makeToggle = (label: string, get: () => boolean, set: (v: boolean) => void) => {
        const b = mk('button', 'aud-chip aud-toggle' + (get() ? ' active' : ''), label);
        b.type = 'button';
        b.onclick = () => {
          const next = !get();
          set(next);
          b.classList.toggle('active', next);
        };
        return b;
      };
      dspRow.append(
        makeToggle('✨ Reverb Hall', () => chosenReverb, (v) => (chosenReverb = v)),
        makeToggle('🔥 Bass Warmth', () => chosenWarmth, (v) => (chosenWarmth = v)),
        makeToggle('🎚️ Auto-Fade In/Out', () => chosenAutoFade, (v) => (chosenAutoFade = v))
      );
      dspWrap.appendChild(dspRow);
      card.appendChild(dspWrap);

      // Export size note
      const sizeNote = mk('div', 'aud-size-note');
      const syncExportNote = () => {
        if (chosenFormat === 'wav') {
          const mb = estimateWavSizeMB(chosenDur, cfg.sampleRate, cfg.bitDepth, chosenChannels);
          if (chosenDur > 300) {
            sizeNote.textContent = `ℹ️ ${formatAudioDuration(chosenDur)} uncompressed WAV would be ~${mb.toFixed(0)} MB. Offline WAV export works up to 5m; for longer tracks you can play live or capture any segment via WebM Opus.`;
          } else {
            sizeNote.textContent = `💿 Lossless ${cfg.qualityLabel} WAV estimate: ~${mb < 1 ? mb.toFixed(2) : mb.toFixed(1)} MB (${chosenChannels === 'mono' ? 'Mono' : 'Stereo'}).`;
          }
        } else {
          const estMb = (chosenDur * 16) / 1024; // ~128kbps Opus
          sizeNote.textContent = `🎙️ Streamed WebM Opus (~128 kbps): ~${estMb < 1 ? estMb.toFixed(2) : estMb.toFixed(1)} MB full length. Stop & save anytime.`;
        }
      };
      syncDurUI();
      card.appendChild(sizeNote);

      // Action buttons
      const actions = mk('div', 'aud-actions');
      const backBtn = mk('button', 'btn', '← Quality');
      backBtn.type = 'button';
      backBtn.onclick = () => {
        step = 1;
        render();
      };
      const goBtn = mk('button', 'btn primary aud-go-btn', `🎧 Generate ${formatAudioDuration(chosenDur)} Audio`);
      goBtn.type = 'button';
      goBtn.onclick = commit;
      actions.append(backBtn, goBtn);
      card.appendChild(actions);
    }
  };

  render();
  container.appendChild(card);
}

// =========================================================================
// WAV PCM / IEEE Float Encoder (16-bit, 24-bit, 32-bit float)
// =========================================================================
export function encodeWavFromAudioBuffer(buffer: AudioBuffer, bitDepth: 16 | 24 | 32): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, bitDepth === 32 ? 3 : 1, true); // 3 = IEEE float, 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chans: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) chans.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i] || 0));
      if (bitDepth === 16) {
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      } else if (bitDepth === 24) {
        const val = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
      } else {
        view.setFloat32(offset, s, true);
      }
      offset += bytesPerSample;
    }
  }
  return out;
}

// =========================================================================
// Procedural DSP Graph Helpers (Shared between Live Playback & Offline WAV)
// =========================================================================
function createImpulseResponse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = (ch + 1) * 133791;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      data[i] = white * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

function createNoiseBuffer(ctx: BaseAudioContext, kind: 'pink' | 'brown' | 'white', seconds = 4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let last = 0;
    let seed = 918273 + ch * 7919;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      if (kind === 'white') {
        out[i] = white * 0.4;
      } else if (kind === 'brown') {
        last = (last + 0.02 * white) / 1.02;
        out[i] = last * 3.1;
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
        b6 = white * 0.115926;
      }
    }
  }
  return buf;
}

function createWarmCurve(): Float32Array<ArrayBuffer> {
  const n = 256;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
  }
  return curve;
}

function createMasterBus(ctx: BaseAudioContext, meta: GeneratedAudioMeta): {
  input: GainNode;
  output: GainNode;
  fxSend: GainNode;
} {
  const input = ctx.createGain();
  input.gain.value = 0.85;

  const fxSend = ctx.createGain();
  fxSend.gain.value = meta.reverb ? (meta.audioTier === 'master' ? 0.52 : meta.audioTier === 'studio' ? 0.42 : 0.25) : 0;

  // Bass Warmth shelf
  const lowShelf = ctx.createBiquadFilter();
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 180;
  lowShelf.gain.value = meta.warmth ? (meta.audioTier === 'master' ? 5.5 : 4.0) : 0;

  // Gentle presence sculpting for podcast bed
  const midDip = ctx.createBiquadFilter();
  midDip.type = 'peaking';
  midDip.frequency.value = meta.style === 'podcast' ? 1800 : 3200;
  midDip.Q.value = 1.1;
  midDip.gain.value = meta.style === 'podcast' ? -4.5 : meta.audioTier === 'master' ? 1.5 : 0;

  // Soft analog warmth saturator for Studio/Master
  const shaper = ctx.createWaveShaper();
  if (meta.warmth && meta.audioTier !== 'standard') {
    try {
      shaper.curve = createWarmCurve();
      try {
        shaper.oversample = meta.audioTier === 'master' ? '4x' : '2x';
      } catch {
        shaper.oversample = 'none';
      }
    } catch {
      // keep clean linear pass-through
    }
  }

  // Reverb + Stereo Delay (Studio/Master)
  const fxMerge = ctx.createGain();
  if (meta.reverb) {
    try {
      const conv = ctx.createConvolver();
      const revSec = meta.audioTier === 'master' ? 3.2 : meta.audioTier === 'studio' ? 2.4 : 1.4;
      conv.buffer = createImpulseResponse(ctx, revSec, meta.style === 'sleep' ? 2.0 : 2.8);
      const revGain = ctx.createGain();
      revGain.gain.value = meta.style === 'sleep' || meta.style === 'ambient' ? 0.68 : 0.46;
      fxSend.connect(conv);
      conv.connect(revGain);
      revGain.connect(fxMerge);
    } catch {
      // fallback without convolution reverb
    }

    if (meta.audioTier !== 'standard') {
      try {
        const delay = ctx.createDelay(1.5);
        delay.delayTime.value = meta.style === 'synthwave' ? 0.375 : 0.48;
        const fb = ctx.createGain();
        fb.gain.value = meta.audioTier === 'master' ? 0.36 : 0.26;
        const dFilter = ctx.createBiquadFilter();
        dFilter.type = 'lowpass';
        dFilter.frequency.value = 2600;
        const dGain = ctx.createGain();
        dGain.gain.value = 0.22;
        fxSend.connect(delay);
        delay.connect(dFilter);
        dFilter.connect(fb);
        fb.connect(delay);
        dFilter.connect(dGain);
        dGain.connect(fxMerge);
      } catch {
        // fallback without stereo delay
      }
    }
  }

  // Mastering Compressor
  let busTail: AudioNode = shaper;
  try {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = meta.audioTier === 'master' ? -18 : -14;
    comp.knee.value = 18;
    comp.ratio.value = meta.audioTier === 'master' ? 4 : 2.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;
    shaper.connect(comp);
    fxMerge.connect(comp);
    busTail = comp;
  } catch {
    shaper.connect(fxMerge);
    busTail = fxMerge;
  }

  const output = ctx.createGain();
  output.gain.value = 0.92;

  input.connect(lowShelf);
  lowShelf.connect(midDip);
  midDip.connect(shaper);

  if (meta.channels === 'mono') {
    try {
      const monoSum = ctx.createGain();
      monoSum.channelCount = 1;
      monoSum.channelCountMode = 'explicit';
      monoSum.channelInterpretation = 'speakers';
      busTail.connect(monoSum);
      monoSum.connect(output);
    } catch {
      busTail.connect(output);
    }
  } else {
    busTail.connect(output);
  }

  return { input, output, fxSend };
}

function getChapterAtTime(chapters: AudioChapterSpec[], sec: number): AudioChapterSpec {
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    if (sec >= ch.startSec && sec < ch.endSec) return ch;
  }
  return chapters[chapters.length - 1] || chapters[0];
}

// Schedule a single musical slice (bar / phrase) starting at ctxStart
function scheduleAudioSlice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  fxSend: AudioNode,
  meta: GeneratedAudioMeta,
  chapter: AudioChapterSpec,
  ctxStart: number,
  sliceDur: number,
  barIdx: number,
  noiseCache: { pink: AudioBuffer; brown: AudioBuffer; white: AudioBuffer },
  activeNodes?: AudioScheduledSourceNode[]
): void {
  const track = <T extends AudioScheduledSourceNode>(n: T): T => {
    if (activeNodes) activeNodes.push(n);
    return n;
  };
  const scale = SCALE_INTERVALS[chapter.scale] || SCALE_INTERVALS.minor;
  const chordProg = [0, 3, 4, 2];
  const deg = chordProg[barIdx % chordProg.length];
  const noteAt = (stepOffset: number, octaveShift = 0) => {
    const total = deg + stepOffset;
    const oct = Math.floor(total / scale.length) + octaveShift;
    const idx = ((total % scale.length) + scale.length) % scale.length;
    return midiToFreq(chapter.rootMidi + scale[idx] + oct * 12);
  };

  const panSpread = meta.channels === 'spatial' ? 0.85 : meta.channels === 'stereo' ? 0.45 : 0;
  const makePanner = (pan: number): AudioNode => {
    if (meta.channels === 'mono' || typeof ctx.createStereoPanner !== 'function') {
      const g = ctx.createGain();
      return g;
    }
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctxStart);
    return p;
  };

  // 1) Pad / Strings / Drone Chord Layer
  const padGain = ctx.createGain();
  const basePadVol =
    chapter.texture === 'drone' ? 0.14 : meta.style === 'sleep' ? 0.11 : meta.style === 'cinema' ? 0.15 : 0.12;
  const v = basePadVol * (0.55 + chapter.energy * 0.55);
  const padAtk = Math.min(1.1, sliceDur * 0.35);
  const padHold = Math.max(padAtk + 0.01, sliceDur - Math.min(1.2, sliceDur * 0.35));
  const padEnd = Math.max(padHold + 0.02, sliceDur + 0.18);
  padGain.gain.setValueAtTime(0.0001, ctxStart);
  padGain.gain.linearRampToValueAtTime(v, ctxStart + padAtk);
  padGain.gain.setValueAtTime(v * 0.9, ctxStart + padHold);
  padGain.gain.exponentialRampToValueAtTime(0.0001, ctxStart + padEnd);

  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  const cutBase =
    meta.style === 'sleep' ? 420 : meta.style === 'lofi' ? 950 : meta.style === 'synthwave' ? 1800 : 1250;
  padFilter.frequency.setValueAtTime(cutBase * (0.7 + chapter.energy * 0.6), ctxStart);
  padFilter.Q.value = meta.style === 'synthwave' ? 2.2 : 0.8;

  padFilter.connect(padGain);
  padGain.connect(dest);
  if (meta.reverb) padGain.connect(fxSend);

  const chordSteps = meta.audioTier === 'master' ? [0, 2, 4, 6] : [0, 2, 4];
  chordSteps.forEach((step, idx) => {
    const freq = noteAt(step, idx === 3 ? 1 : 0);
    const voices = meta.audioTier === 'master' ? 2 : meta.audioTier === 'studio' ? 2 : 1;
    for (let vc = 0; vc < voices; vc++) {
      const osc = track(ctx.createOscillator());
      osc.type =
        chapter.texture === 'strings' || meta.style === 'synthwave'
          ? 'sawtooth'
          : meta.style === 'sleep'
          ? 'sine'
          : 'triangle';
      osc.frequency.setValueAtTime(freq, ctxStart);
      if (voices > 1) {
        osc.detune.setValueAtTime((vc === 0 ? -1 : 1) * (meta.audioTier === 'master' ? 8.5 : 5.5), ctxStart);
      }
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = (idx === 0 ? 0.42 : 0.26) / voices;
      const panner = makePanner(((idx % 2 === 0 ? -1 : 1) * (0.35 + idx * 0.15)) * panSpread);
      osc.connect(voiceGain);
      voiceGain.connect(panner);
      panner.connect(padFilter);
      osc.start(ctxStart);
      osc.stop(ctxStart + sliceDur + 0.25);
    }
  });

  // Sub-bass foundation for Master Hi-Fi, Cinema, Synthwave, Sleep
  if (meta.audioTier === 'master' || meta.style === 'cinema' || meta.style === 'sleep' || meta.style === 'synthwave') {
    const sub = track(ctx.createOscillator());
    sub.type = meta.style === 'synthwave' ? 'sawtooth' : 'sine';
    const subFreq = noteAt(0, -1);
    sub.frequency.setValueAtTime(Math.max(42, subFreq), ctxStart);
    const subF = ctx.createBiquadFilter();
    subF.type = 'lowpass';
    subF.frequency.value = meta.style === 'synthwave' ? 260 : 140;
    const subG = ctx.createGain();
    const sVol = (meta.style === 'sleep' ? 0.16 : 0.14) * (0.6 + chapter.energy * 0.4);
    const subAtk = Math.min(0.25, sliceDur * 0.35);
    const subEnd = Math.max(subAtk + 0.02, sliceDur + 0.05);
    subG.gain.setValueAtTime(0.0001, ctxStart);
    subG.gain.linearRampToValueAtTime(sVol, ctxStart + subAtk);
    subG.gain.exponentialRampToValueAtTime(0.0001, ctxStart + subEnd);
    sub.connect(subF);
    subF.connect(subG);
    subG.connect(dest);
    sub.start(ctxStart);
    sub.stop(ctxStart + subEnd + 0.07);
  }

  // 2) Melody / Arp / Keys / Pulse Layer
  if (meta.style !== 'nature' && (meta.style !== 'sleep' || meta.audioTier === 'master')) {
    const notesPerBar =
      meta.style === 'synthwave' ? 8 : meta.style === 'lofi' || meta.style === 'podcast' ? 4 : meta.style === 'sleep' ? 2 : 4;
    const stepDur = sliceDur / notesPerBar;
    for (let s = 0; s < notesPerBar; s++) {
      // Skip occasional notes for organic feel
      if (meta.style === 'ambient' && (s + barIdx) % 3 === 1) continue;
      if (meta.style === 'lofi' && s === 2 && barIdx % 2 === 0) continue;

      const tNote = ctxStart + s * stepDur;
      const melOsc = track(ctx.createOscillator());
      melOsc.type =
        meta.style === 'synthwave' ? 'square' : meta.style === 'cinema' ? 'sawtooth' : 'triangle';
      const stepPick = (barIdx * 2 + s * 2) % 7;
      const oct = meta.style === 'sleep' ? 2 : 1;
      melOsc.frequency.setValueAtTime(noteAt(stepPick, oct), tNote);

      const mFilter = ctx.createBiquadFilter();
      mFilter.type = 'lowpass';
      const fEnd = Math.max(0.02, stepDur * 0.9);
      mFilter.frequency.setValueAtTime(meta.style === 'lofi' ? 1400 : 2800, tNote);
      mFilter.frequency.exponentialRampToValueAtTime(420, tNote + fEnd);

      const mGain = ctx.createGain();
      const peak =
        (meta.style === 'synthwave' ? 0.095 : meta.style === 'podcast' ? 0.055 : 0.08) *
        (0.5 + chapter.energy * 0.55);
      const mAtk = Math.min(0.018, stepDur * 0.28);
      const mEnd = Math.max(mAtk + 0.01, stepDur * 0.92);
      mGain.gain.setValueAtTime(0.0001, tNote);
      mGain.gain.linearRampToValueAtTime(peak, tNote + mAtk);
      mGain.gain.exponentialRampToValueAtTime(0.0001, tNote + mEnd);

      const panner = makePanner(Math.sin(s * 1.4 + barIdx) * 0.7 * panSpread);
      melOsc.connect(mFilter);
      mFilter.connect(mGain);
      mGain.connect(panner);
      panner.connect(dest);
      if (meta.reverb) panner.connect(fxSend);
      melOsc.start(tNote);
      melOsc.stop(tNote + Math.max(stepDur, mEnd + 0.01));
    }
  }

  // 3) Subtle Pulse / Kick for Synthwave, Lo-Fi, Cinema, Podcast
  if (meta.style === 'synthwave' || meta.style === 'lofi' || meta.style === 'cinema' || meta.style === 'podcast') {
    const beats = meta.style === 'cinema' ? 2 : 4;
    const bDur = sliceDur / beats;
    for (let b = 0; b < beats; b++) {
      const tb = ctxStart + b * bDur;
      const kick = track(ctx.createOscillator());
      kick.type = 'sine';
      kick.frequency.setValueAtTime(meta.style === 'cinema' ? 92 : 120, tb);
      kick.frequency.exponentialRampToValueAtTime(38, tb + 0.14);
      const kGain = ctx.createGain();
      const kVol =
        (meta.style === 'podcast' ? 0.08 : meta.style === 'lofi' ? 0.14 : 0.2) * (0.65 + chapter.energy * 0.35);
      kGain.gain.setValueAtTime(kVol, tb);
      kGain.gain.exponentialRampToValueAtTime(0.0001, tb + 0.24);
      kick.connect(kGain);
      kGain.connect(dest);
      kick.start(tb);
      kick.stop(tb + 0.26);
    }
  }

  // 4) Environmental / Atmospheric Texture (rain, surf, wind, vinyl)
  const wantTex =
    chapter.texture === 'rain' ||
    chapter.texture === 'surf' ||
    chapter.texture === 'wind' ||
    meta.style === 'nature' ||
    meta.style === 'lofi' ||
    meta.style === 'sleep';
  if (wantTex) {
    const src = track(ctx.createBufferSource());
    src.buffer =
      chapter.texture === 'surf' || meta.style === 'sleep'
        ? noiseCache.brown
        : chapter.texture === 'wind'
        ? noiseCache.white
        : noiseCache.pink;
    src.loop = true;

    const nf = ctx.createBiquadFilter();
    nf.type = chapter.texture === 'wind' ? 'bandpass' : 'lowpass';
    nf.frequency.setValueAtTime(
      chapter.texture === 'rain' ? 1950 : chapter.texture === 'surf' ? 520 : chapter.texture === 'wind' ? 680 : 1200,
      ctxStart
    );
    nf.Q.value = chapter.texture === 'wind' ? 2.6 : 0.7;

    const ng = ctx.createGain();
    const nBase =
      meta.style === 'nature' ? 0.22 : meta.style === 'sleep' ? 0.1 : meta.style === 'lofi' ? 0.045 : 0.07;
    if (chapter.texture === 'surf') {
      ng.gain.setValueAtTime(nBase * 0.35, ctxStart);
      ng.gain.linearRampToValueAtTime(nBase * 1.15, ctxStart + sliceDur * 0.5);
      ng.gain.linearRampToValueAtTime(nBase * 0.3, ctxStart + sliceDur);
    } else {
      ng.gain.setValueAtTime(nBase * 0.7, ctxStart);
      ng.gain.linearRampToValueAtTime(nBase, ctxStart + sliceDur * 0.5);
      ng.gain.linearRampToValueAtTime(nBase * 0.7, ctxStart + sliceDur);
    }
    src.connect(nf);
    nf.connect(ng);
    ng.connect(dest);
    if (meta.reverb && meta.audioTier !== 'standard') ng.connect(fxSend);
    src.start(ctxStart, (barIdx * 1.37) % 3.2);
    src.stop(ctxStart + sliceDur + 0.08);
  }
}

async function renderOfflineWav(
  meta: GeneratedAudioMeta,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const targetRate = meta.sampleRate;
  const duration = Math.min(300, Math.max(AUDIO_MIN_DURATION_SEC, meta.durationSec));
  const channels = meta.channels === 'mono' ? 1 : 2;

  let offline: OfflineAudioContext;
  try {
    offline = new OfflineAudioContext(channels, Math.floor(duration * targetRate), targetRate);
  } catch {
    // Graceful fallback if browser doesn't support 96 kHz OfflineAudioContext
    offline = new OfflineAudioContext(channels, Math.floor(duration * 48000), 48000);
  }

  const bus = createMasterBus(offline, meta);
  const fadeGain = offline.createGain();
  if (meta.autoFade) {
    const fadeIn = Math.min(2.5, duration * 0.15);
    const fadeOut = Math.min(3.5, duration * 0.18);
    fadeGain.gain.setValueAtTime(0.0001, 0);
    fadeGain.gain.linearRampToValueAtTime(1, fadeIn);
    fadeGain.gain.setValueAtTime(1, Math.max(fadeIn, duration - fadeOut));
    fadeGain.gain.linearRampToValueAtTime(0.0001, duration);
  } else {
    fadeGain.gain.setValueAtTime(1, 0);
  }
  bus.output.connect(fadeGain);
  fadeGain.connect(offline.destination);

  const noiseCache = {
    pink: createNoiseBuffer(offline, 'pink', 4),
    brown: createNoiseBuffer(offline, 'brown', 4),
    white: createNoiseBuffer(offline, 'white', 4),
  };

  let t = 0;
  let barIdx = 0;
  while (t < duration) {
    const remaining = duration - t;
    if (remaining < 0.35) break;
    const ch = getChapterAtTime(meta.chapters, t);
    const sliceDur = Math.max(1.8, Math.min(4.2, (60 / Math.max(40, ch.tempoBpm)) * 4));
    const clampedDur = Math.min(sliceDur, remaining);
    scheduleAudioSlice(offline, bus.input, bus.fxSend, meta, ch, t, clampedDur, barIdx, noiseCache);
    t += sliceDur;
    barIdx++;
  }

  onProgress?.(55);
  const rendered = await offline.startRendering();
  onProgress?.(88);
  const wavBytes = encodeWavFromAudioBuffer(rendered, meta.bitDepth);
  onProgress?.(100);
  return new Blob([wavBytes], { type: 'audio/wav' });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// =========================================================================
// Pure-JS Stereo PCM WAV Synthesizer & HTML5 <audio> Playback Helper
// Works 100% independently of AudioContext & bypasses iOS Silent Switch.
// =========================================================================
export function enablePlaybackAudioSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav?.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // ignore unsupported browsers
  }
}

function encodePcm16Wav(left: Float32Array, right: Float32Array | null, sampleRate: number): Blob {
  const numFrames = left.length;
  const numChannels = right ? 2 : 1;
  const blockAlign = numChannels * 2;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let off = 44;
  if (right) {
    for (let i = 0; i < numFrames; i++) {
      const l = Math.max(-1, Math.min(1, left[i]));
      const r = Math.max(-1, Math.min(1, right[i]));
      view.setInt16(off, l < 0 ? l * 0x8000 : l * 0x7fff, true);
      view.setInt16(off + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
      off += 4;
    }
  } else {
    for (let i = 0; i < numFrames; i++) {
      const l = Math.max(-1, Math.min(1, left[i]));
      view.setInt16(off, l < 0 ? l * 0x8000 : l * 0x7fff, true);
      off += 2;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

export function synthesizeAmbientLoopWav(opts: {
  chordHz?: number;
  notes?: number[];
  durationSec?: number;
  sampleRate?: number;
  texture?: 'none' | 'rain' | 'surf' | 'wind';
  warmth?: boolean;
  arp?: boolean;
}): Blob {
  const sr = opts.sampleRate || 22050;
  const dur = Math.max(4, Math.min(24, opts.durationSec || 8));
  const len = Math.floor(sr * dur);
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  const baseHz = Math.max(55, Math.min(440, opts.chordHz || 146.8));
  const freqs = opts.notes && opts.notes.length
    ? opts.notes.map((f) => Math.max(55, Math.min(1200, f)))
    : [baseHz * 0.5, baseHz, baseHz * 1.26, baseHz * 1.498];

  const TWO_PI = Math.PI * 2;
  let lpL = 0;
  let lpR = 0;
  let noiseLast = 0;
  let seed = 48271;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  const texKind = opts.texture || 'none';
  const wantArp = opts.arp !== false;
  const arpStepSec = dur / 16;
  const arpRatios = [1, 1.189, 1.498, 2, 1.498, 1.26, 1.122, 1.498];
  const fadeSamples = Math.min(Math.floor(sr * 0.25), Math.floor(len * 0.1));

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const breath = 0.72 + 0.28 * Math.sin((TWO_PI * t) / dur);
    let sL = 0;
    let sR = 0;

    // Warm layered pad chord
    for (let k = 0; k < Math.min(4, freqs.length); k++) {
      const f = freqs[k];
      // Snap frequency slightly to integer cycles over dur for seamless looping
      const fSnap = Math.max(1, Math.round(f * dur)) / dur;
      const w = k === 0 ? 0.34 : 0.2;
      const pan = k % 2 === 0 ? -0.35 : 0.35;
      const sig =
        Math.sin(TWO_PI * fSnap * t) * 0.72 +
        Math.sin(TWO_PI * fSnap * 2 * t + 0.4) * (opts.warmth === false ? 0.08 : 0.18);
      sL += sig * w * (1 - pan * 0.45);
      sR += sig * w * (1 + pan * 0.45);
    }

    // Gentle melodic chime arpeggio
    if (wantArp) {
      const stepIdx = Math.floor(t / arpStepSec);
      const localT = t - stepIdx * arpStepSec;
      const env = Math.min(1, localT / 0.025) * Math.exp(-localT * 3.6);
      const arpFreq = (opts.notes && opts.notes.length ? opts.notes[stepIdx % opts.notes.length] : baseHz * arpRatios[stepIdx % arpRatios.length]) * (opts.notes?.length ? 1 : 2);
      const chime = (Math.sin(TWO_PI * arpFreq * localT) + 0.25 * Math.sin(TWO_PI * arpFreq * 2 * localT)) * env * 0.22;
      const aPan = Math.sin(stepIdx * 1.1) * 0.55;
      sL += chime * (1 - aPan * 0.5);
      sR += chime * (1 + aPan * 0.5);
    }

    // Optional scene ambience noise
    if (texKind !== 'none') {
      const white = rand();
      noiseLast = (noiseLast + 0.04 * white) / 1.04;
      const surfMod = texKind === 'surf' ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin((TWO_PI * t) / (dur * 0.5))) : 1;
      const gainN = texKind === 'rain' ? 0.14 : texKind === 'surf' ? 0.26 * surfMod : 0.12;
      const nSig = (texKind === 'rain' ? white * 0.5 + noiseLast * 1.8 : noiseLast * 2.8) * gainN;
      sL += nSig;
      sR += nSig * 0.94;
    }

    // Gentle lowpass warmth filter
    const cutAlpha = opts.warmth === false ? 0.42 : 0.26;
    lpL += (sL * breath - lpL) * cutAlpha;
    lpR += (sR * breath - lpR) * cutAlpha;

    // Cross-smooth loop boundary
    let edge = 1;
    if (i < fadeSamples) edge = i / fadeSamples;
    else if (i >= len - fadeSamples) edge = (len - 1 - i) / fadeSamples;

    left[i] = lpL * edge;
    right[i] = lpR * edge;
  }

  // Normalize cleanly to ~0.72 peak so audio is always loud & clear
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(left[i]);
    const b = Math.abs(right[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const norm = peak > 0.001 ? Math.min(2.6, 0.72 / peak) : 1;
  for (let i = 0; i < len; i++) {
    left[i] = Math.tanh(left[i] * norm * 1.1) / Math.tanh(1.1);
    right[i] = Math.tanh(right[i] * norm * 1.1) / Math.tanh(1.1);
  }
  return encodePcm16Wav(left, right, sr);
}

interface SynthesizedSegment {
  blob: Blob;
  url: string;
  durationSec: number;
  bars: number;
  env: Float32Array; // bars * 64 normalized levels for smooth synced visualizer
}

function synthesizeAudioSegmentWav(
  meta: GeneratedAudioMeta,
  startSec: number,
  renderDurSec: number,
  opts: { sampleRate?: number; loopMode?: boolean } = {}
): SynthesizedSegment {
  const sr = opts.sampleRate || (renderDurSec > 45 ? 16000 : 22050);
  const dur = Math.max(1, Math.min(180, renderDurSec));
  const len = Math.floor(sr * dur);
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  const TWO_PI = Math.PI * 2;

  const isMono = meta.channels === 'mono';
  const panSpread = meta.channels === 'spatial' ? 0.88 : meta.channels === 'stereo' ? 0.48 : 0;

  let seed = hashStr(`${meta.title}|${meta.style}|${Math.round(startSec)}`);
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  let brown = 0;
  let pink0 = 0;
  let pink1 = 0;
  let pink2 = 0;

  const chordProg = [0, 3, 4, 2];
  const sliceLen = 3.2;
  const chordSteps = meta.audioTier === 'master' ? [0, 2, 4, 6] : [0, 2, 4];
  const numCh = chordSteps.length;
  const detunes = new Float64Array(numCh);
  const pansL = new Float64Array(numCh);
  const pansR = new Float64Array(numCh);
  const cWeights = new Float64Array(numCh);
  for (let c = 0; c < numCh; c++) {
    detunes[c] = meta.audioTier === 'standard' ? 1 : 1 + (c % 2 === 0 ? 1 : -1) * 0.004;
    const pan = ((c % 2 === 0 ? -1 : 1) * (0.3 + c * 0.15)) * panSpread;
    pansL[c] = 1 - pan * 0.48;
    pansR[c] = 1 + pan * 0.48;
    cWeights[c] = c === 0 ? 0.42 : 0.26;
  }

  const styleIsStrings = meta.style === 'synthwave';
  const styleIsSleep = meta.style === 'sleep';
  const styleIsNature = meta.style === 'nature';
  const styleIsLofi = meta.style === 'lofi';
  const styleIsAmbient = meta.style === 'ambient';
  const styleIsCinema = meta.style === 'cinema';
  const styleIsPodcast = meta.style === 'podcast';
  const wantSub = meta.audioTier === 'master' || styleIsCinema || styleIsSleep || styleIsStrings;
  const wantMel = !styleIsNature && (!styleIsSleep || meta.audioTier === 'master');
  const notesPerBar = styleIsStrings ? 8 : styleIsSleep ? 2 : 4;
  const stepDur = sliceLen / notesPerBar;
  const wantKick = styleIsStrings || styleIsLofi || styleIsCinema || styleIsPodcast;
  const beats = styleIsCinema ? 2 : 4;
  const bDur = sliceLen / beats;
  const padBase = styleIsSleep ? 0.16 : styleIsCinema ? 0.19 : 0.15;
  const melBase = styleIsPodcast ? 0.12 : styleIsStrings ? 0.18 : 0.16;
  const melDecay = styleIsStrings ? 5.2 : 3.4;
  const kickBase = styleIsPodcast ? 0.14 : styleIsLofi ? 0.22 : 0.3;
  const texBase = styleIsNature ? 0.34 : styleIsSleep ? 0.18 : 0.08;

  let lpL = 0;
  let lpR = 0;
  const lpBaseAlpha = styleIsSleep ? 0.08 : styleIsLofi ? 0.16 : styleIsStrings ? 0.34 : 0.22;
  const alpha = Math.min(0.65, lpBaseAlpha * (meta.warmth ? 0.88 : 1.15));

  const chordOmegas = new Float64Array(numCh);
  const chordDetOmegas = new Float64Array(numCh);
  let lastBarIdx = -1;
  let lastStepIdx = -1;
  let curCh = getChapterAtTime(meta.chapters, startSec);
  let curEnergy = 0.55 + curCh.energy * 0.55;
  let curIsStrings = curCh.texture === 'strings' || styleIsStrings;
  let curWantTex = true;
  let curTexSurf = false;
  let curTexWind = false;
  let subOmega = 0;
  let mOmega = 0;
  let mPanL = 1;
  let mPanR = 1;
  let mSkip = false;
  let curScale = SCALE_INTERVALS.minor;
  let curDeg = 0;

  const noteFreqAt = (rootMidi: number, scale: number[], deg: number, stepOffset: number, octShift = 0) => {
    const total = deg + stepOffset;
    const oct = Math.floor(total / scale.length) + octShift;
    const idx = ((total % scale.length) + scale.length) % scale.length;
    return midiToFreq(rootMidi + scale[idx] + oct * 12);
  };

  const invSr = 1 / sr;
  const numBarsFrames = Math.floor(sliceLen * sr);
  const stepFrames = Math.max(1, Math.floor(stepDur * sr));

  // Render sample by sample with hoisted per-bar / per-step parameters
  for (let i = 0; i < len; i++) {
    const localT = i * invSr;
    const barIdx = Math.floor(i / numBarsFrames);
    if (barIdx !== lastBarIdx) {
      lastBarIdx = barIdx;
      lastStepIdx = -1;
      curCh = getChapterAtTime(meta.chapters, opts.loopMode ? startSec : startSec + localT);
      curScale = SCALE_INTERVALS[curCh.scale] || SCALE_INTERVALS.minor;
      curDeg = chordProg[barIdx % chordProg.length];
      curEnergy = 0.55 + curCh.energy * 0.55;
      curIsStrings = curCh.texture === 'strings' || styleIsStrings;
      curTexSurf = curCh.texture === 'surf';
      curTexWind = curCh.texture === 'wind';
      curWantTex =
        curCh.texture === 'rain' || curTexSurf || curTexWind || styleIsNature || styleIsLofi || styleIsSleep;
      for (let c = 0; c < numCh; c++) {
        const f = noteFreqAt(curCh.rootMidi, curScale, curDeg, chordSteps[c], c === 3 ? 1 : 0);
        chordOmegas[c] = TWO_PI * f;
        chordDetOmegas[c] = TWO_PI * f * detunes[c];
      }
      if (wantSub) subOmega = TWO_PI * Math.max(42, noteFreqAt(curCh.rootMidi, curScale, curDeg, 0, -1));
    }

    const barT = localT - barIdx * sliceLen;
    let sL = 0;
    let sR = 0;

    // 1) Chord Pad / Strings / Drone
    const barEnv = Math.min(1, barT * 2.63) * Math.min(1, Math.max(0, (sliceLen - barT) * 2.22));
    const padLevel = padBase * curEnergy * (0.35 + 0.65 * barEnv);
    for (let c = 0; c < numCh; c++) {
      const ph1 = chordOmegas[c] * localT;
      let wave: number;
      if (curIsStrings) {
        wave = ((ph1 % TWO_PI) / Math.PI - 1) * 0.55 + Math.sin(ph1) * 0.45;
      } else if (styleIsSleep) {
        wave = Math.sin(ph1);
      } else {
        wave = Math.sin(ph1) * 0.72 + Math.sin(chordDetOmegas[c] * localT) * 0.28 + Math.sin(ph1 * 2) * 0.14;
      }
      const w = cWeights[c] * padLevel;
      sL += wave * w * pansL[c];
      sR += wave * w * pansR[c];
    }

    // 2) Sub-bass foundation
    if (wantSub) {
      const sub = Math.sin(subOmega * localT) * 0.2 * curEnergy;
      sL += sub;
      sR += sub;
    }

    // 3) Melody / Arp / Keys
    if (wantMel) {
      const stepIdx = Math.floor((i - barIdx * numBarsFrames) / stepFrames);
      if (stepIdx !== lastStepIdx) {
        lastStepIdx = stepIdx;
        mSkip =
          (styleIsAmbient && (stepIdx + barIdx) % 3 === 1) ||
          (styleIsLofi && stepIdx === 2 && barIdx % 2 === 0);
        if (!mSkip) {
          mOmega = TWO_PI * noteFreqAt(curCh.rootMidi, curScale, curDeg, (barIdx * 2 + stepIdx * 2) % 7, styleIsSleep ? 2 : 1);
          const mPan = Math.sin(stepIdx * 1.4 + barIdx) * 0.65 * panSpread;
          mPanL = 1 - mPan * 0.5;
          mPanR = 1 + mPan * 0.5;
        }
      }
      if (!mSkip) {
        const stepT = barT - stepIdx * stepDur;
        const mEnv = Math.min(1, stepT * 66.6) * Math.exp(-stepT * melDecay);
        const phM = mOmega * stepT;
        const sinM = Math.sin(phM);
        const mWave = styleIsStrings
          ? (sinM >= 0 ? 0.45 : -0.45) * 0.55 + sinM * 0.45
          : sinM * 0.8 + Math.sin(phM * 2) * 0.22;
        const mVol = melBase * curEnergy * mEnv;
        sL += mWave * mVol * mPanL;
        sR += mWave * mVol * mPanR;
      }
    }

    // 4) Soft Kick Pulse
    if (wantKick) {
      const bT = barT % bDur;
      if (bT < 0.26) {
        const kPitch = 40 + 78 * Math.exp(-bT * 24);
        const kick = Math.sin(TWO_PI * kPitch * bT) * (kickBase * curEnergy * Math.exp(-bT * 13));
        sL += kick;
        sR += kick;
      }
    }

    // 5) Atmosphere (Rain, Surf, Wind, Vinyl)
    if (curWantTex) {
      const white = rand();
      brown = (brown + 0.025 * white) / 1.025;
      pink0 = 0.997 * pink0 + white * 0.055;
      pink1 = 0.985 * pink1 + white * 0.075;
      pink2 = 0.95 * pink2 + white * 0.15;
      const pink = (pink0 + pink1 + pink2 + white * 0.25) * 0.22;
      const surfMod = curTexSurf ? 0.35 + 0.85 * (0.5 + 0.5 * Math.sin(TWO_PI * localT * 0.18)) : 1;
      const nVol = texBase * surfMod;
      const nSig =
        curTexSurf || styleIsSleep
          ? brown * 3.1 * nVol
          : curTexWind
          ? (pink * 0.6 + brown * 1.4) * nVol
          : (pink + white * 0.12) * nVol;
      sL += nSig;
      sR += nSig * (isMono ? 1 : 0.93);
    }

    lpL += (sL - lpL) * alpha;
    lpR += (sR - lpR) * alpha;

    if (isMono) {
      const m = (lpL + lpR) * 0.5;
      left[i] = m;
      right[i] = m;
    } else {
      left[i] = lpL;
      right[i] = lpR;
    }
  }

  // Optional stereo reverb echo pass
  if (meta.reverb) {
    const d1 = Math.floor(sr * (meta.style === 'synthwave' ? 0.24 : 0.31));
    const d2 = Math.floor(sr * (meta.style === 'synthwave' ? 0.36 : 0.43));
    const wet = meta.style === 'sleep' || meta.style === 'ambient' ? 0.32 : 0.22;
    for (let i = d1; i < len; i++) {
      left[i] += right[i - d1] * wet;
    }
    for (let i = d2; i < len; i++) {
      right[i] += left[i - d2] * wet;
    }
  }

  // Fade edges (Auto-Fade for full track, smooth loop cross-edge for long tracks)
  if (opts.loopMode) {
    const edge = Math.min(Math.floor(sr * 0.22), Math.floor(len * 0.08));
    for (let i = 0; i < edge; i++) {
      const g = i / edge;
      left[i] *= g;
      right[i] *= g;
      left[len - 1 - i] *= g;
      right[len - 1 - i] *= g;
    }
  } else if (meta.autoFade) {
    const fIn = Math.min(Math.floor(sr * 0.65), Math.floor(len * 0.12));
    const fOut = Math.min(Math.floor(sr * 2.0), Math.floor(len * 0.16));
    for (let i = 0; i < fIn; i++) {
      const g = 0.25 + 0.75 * (i / fIn);
      left[i] *= g;
      right[i] *= g;
    }
    for (let i = 0; i < fOut; i++) {
      const g = i / fOut;
      left[len - 1 - i] *= g;
      right[len - 1 - i] *= g;
    }
  }

  // Normalize peak to ~0.78 (-2.1 dBFS) with soft analog warmth saturation
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(left[i]);
    const b = Math.abs(right[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const drive = meta.warmth ? 1.35 : 1.05;
  const gain = peak > 0.001 ? Math.min(4.0, 0.78 / peak) : 1;
  const normDiv = Math.tanh(drive);
  for (let i = 0; i < len; i++) {
    left[i] = Math.tanh(left[i] * gain * drive) / normDiv;
    right[i] = Math.tanh(right[i] * gain * drive) / normDiv;
  }

  // Precompute animated visualizer energy envelope (64 columns per bar frame)
  const bars = Math.max(16, Math.min(180, Math.ceil(dur * 10)));
  const env = new Float32Array(bars * 64);
  const frameStep = Math.floor(len / bars);
  for (let b = 0; b < bars; b++) {
    const s0 = b * frameStep;
    const s1 = Math.min(len, s0 + frameStep);
    let rms = 0;
    const stride = Math.max(1, Math.floor((s1 - s0) / 128));
    let cnt = 0;
    for (let k = s0; k < s1; k += stride) {
      const v = (left[k] + right[k]) * 0.5;
      rms += v * v;
      cnt++;
    }
    const baseAmp = Math.min(1, Math.sqrt(rms / Math.max(1, cnt)) * 2.4);
    for (let col = 0; col < 64; col++) {
      const shape = 0.55 + 0.45 * Math.sin(col * 0.34 + b * 0.55) * Math.cos(col * 0.17 - b * 0.23);
      env[b * 64 + col] = Math.max(0.08, Math.min(1, baseAmp * shape));
    }
  }

  const blob = encodePcm16Wav(left, isMono ? null : right, sr);
  return { blob, url: URL.createObjectURL(blob), durationSec: dur, bars, env };
}

// =========================================================================
// Interactive Audio Studio Result Card (Live Waveform + Scrub + Sleep Timer)
// =========================================================================
export function renderAudioResultBlock(
  msg: ChatMessage,
  opts: {
    onRerun?: () => void;
  } = {}
): HTMLElement {
  const meta = msg.audioMeta!;
  const styleMeta = AUDIO_STYLE_CONFIG[meta.style] || AUDIO_STYLE_CONFIG.ambient;
  const card = mk('div', 'audio-result-card');

  // Header
  const hdr = mk('div', 'aud-res-hdr');
  const titleCol = mk('div', 'aud-res-title-col');
  const titleEl = mk('div', 'aud-res-title', `${styleMeta.icon} ${meta.title}`);
  const subEl = mk('div', 'aud-res-sub', meta.subtitle);
  titleCol.append(titleEl, subEl);

  const badgeRow = mk('div', 'aud-badge-row');
  badgeRow.appendChild(mk('span', 'aud-badge hi', meta.qualityLabel));
  badgeRow.appendChild(
    mk(
      'span',
      'aud-badge',
      meta.channels === 'spatial' ? 'Spatial 3D' : meta.channels === 'mono' ? 'Mono 1.0' : 'Stereo 2.0'
    )
  );
  badgeRow.appendChild(mk('span', 'aud-badge', formatAudioDuration(meta.durationSec)));
  if (meta.reverb) badgeRow.appendChild(mk('span', 'aud-badge dsp', 'Reverb'));
  if (meta.warmth) badgeRow.appendChild(mk('span', 'aud-badge dsp', 'Warmth'));
  if (meta.autoFade) badgeRow.appendChild(mk('span', 'aud-badge dsp', 'Auto-Fade'));
  if (meta.aiComposed) badgeRow.appendChild(mk('span', 'aud-badge ai', 'AI Composed'));

  hdr.append(titleCol, badgeRow);
  card.appendChild(hdr);

  // Live waveform / spectrum canvas
  const waveWrap = mk('div', 'aud-wave-wrap');
  const canvas = document.createElement('canvas');
  canvas.className = 'aud-wave-canvas';
  canvas.width = 720;
  canvas.height = 112;
  waveWrap.appendChild(canvas);

  const chOverlay = mk('div', 'aud-ch-overlay');
  const chNowLbl = mk('span', 'aud-ch-now', meta.chapters[0]?.title || 'Ready');
  const unlockBtn = mk('button', 'aud-sound-unlock', '🔊 Click to enable sound');
  unlockBtn.type = 'button';
  unlockBtn.style.display = 'none';
  chOverlay.append(chNowLbl, unlockBtn);
  waveWrap.appendChild(chOverlay);
  card.appendChild(waveWrap);

  // Real HTML5 <audio> element (plays reliably across all browsers, iframes & iOS Silent Switch)
  const audioEl = document.createElement('audio');
  audioEl.preload = 'auto';
  audioEl.setAttribute('playsinline', '');
  audioEl.setAttribute('webkit-playsinline', '');
  audioEl.style.width = '100%';
  audioEl.style.height = '34px';
  audioEl.style.borderRadius = '9px';
  audioEl.style.display = 'none';
  card.appendChild(audioEl);

  // Scrubbable timeline with chapter markers
  const tlWrap = mk('div', 'aud-tl-wrap');
  const trackBar = mk('div', 'aud-tl-track');
  const trackFill = mk('div', 'aud-tl-fill');
  trackBar.appendChild(trackFill);
  meta.chapters.forEach((ch, idx) => {
    if (idx === 0) return;
    const tick = mk('div', 'aud-tl-tick');
    tick.style.left = `${(ch.startSec / meta.durationSec) * 100}%`;
    tick.title = `${formatAudioClock(ch.startSec)} · ${ch.title}`;
    trackBar.appendChild(tick);
  });
  tlWrap.appendChild(trackBar);

  const timeRow = mk('div', 'aud-time-row');
  const clockCur = mk('span', 'aud-clock', formatAudioClock(0));
  const clockTot = mk('span', 'aud-clock muted', formatAudioClock(meta.durationSec));
  timeRow.append(clockCur, clockTot);
  tlWrap.appendChild(timeRow);
  card.appendChild(tlWrap);

  // Transport controls
  const ctrlRow = mk('div', 'aud-ctrl-row');
  const playBtn = mk('button', 'btn primary aud-play-btn', '▶ Play');
  playBtn.type = 'button';
  const restartBtn = mk('button', 'btn aud-icon-btn', '⏮');
  restartBtn.type = 'button';
  restartBtn.title = 'Restart from 0:00';
  const loopBtn = mk('button', 'btn aud-toggle-btn', '🔁 Loop');
  loopBtn.type = 'button';

  const volWrap = mk('div', 'aud-vol-wrap');
  volWrap.appendChild(mk('span', 'aud-vol-icon', '🔊'));
  const volSlider = document.createElement('input');
  volSlider.type = 'range';
  volSlider.className = 'aud-vol-slider';
  volSlider.min = '0';
  volSlider.max = '100';
  volSlider.value = '80';
  volWrap.appendChild(volSlider);

  // Sleep Timer
  const sleepSel = document.createElement('select');
  sleepSel.className = 'aud-sleep-sel';
  sleepSel.title = 'Sleep Timer';
  [
    ['0', '⏲ Sleep: Off'],
    ['900', '⏲ 15m'],
    ['1800', '⏲ 30m'],
    ['3600', '⏲ 1h'],
    [String(meta.durationSec), '⏲ End'],
  ].forEach(([val, label]) => {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = label;
    sleepSel.appendChild(o);
  });

  ctrlRow.append(playBtn, restartBtn, loopBtn, volWrap, sleepSel);
  card.appendChild(ctrlRow);

  // Footer actions (Export + Chapters toggle + Recreate)
  const footRow = mk('div', 'aud-foot-row');
  const exportBtn = mk(
    'button',
    'btn aud-export-btn',
    meta.format === 'wav' && meta.durationSec <= 300 ? '💿 Export WAV' : '🎙️ Record WebM'
  );
  exportBtn.type = 'button';
  const exportStatus = mk('span', 'aud-export-status');

  const chaptersToggle = mk('button', 'btn', `📑 Chapters (${meta.chapters.length})`);
  chaptersToggle.type = 'button';

  const rerunBtn = opts.onRerun ? mk('button', 'btn', '🔄 New Settings') : null;
  if (rerunBtn && opts.onRerun) {
    rerunBtn.type = 'button';
    rerunBtn.onclick = opts.onRerun;
  }

  footRow.append(exportBtn, chaptersToggle);
  if (rerunBtn) footRow.appendChild(rerunBtn);
  footRow.appendChild(exportStatus);
  card.appendChild(footRow);

  // Collapsible chapter drawer
  const chDrawer = mk('div', 'aud-ch-drawer');
  chDrawer.style.display = 'none';
  const chItems: HTMLElement[] = [];
  meta.chapters.forEach((ch, idx) => {
    const row = mk('button', 'aud-ch-item');
    row.type = 'button';
    const dot = mk('span', 'aud-ch-dot');
    dot.style.background = ch.accentColor;
    const info = mk('span', 'aud-ch-info');
    info.append(mk('span', 'aud-ch-title', `${idx + 1}. ${ch.title}`), mk('span', 'aud-ch-desc', ch.description));
    const ts = mk('span', 'aud-ch-ts', formatAudioClock(ch.startSec));
    row.append(dot, info, ts);
    row.onclick = () => seekTo(ch.startSec);
    chItems.push(row);
    chDrawer.appendChild(row);
  });
  card.appendChild(chDrawer);

  chaptersToggle.onclick = () => {
    const open = chDrawer.style.display !== 'none';
    chDrawer.style.display = open ? 'none' : 'grid';
  };

  // --- Playback Engine State (Real HTML5 <audio> + Pure-JS PCM WAV) ---
  const isFullTrackWav = meta.durationSec <= 60;
  const segCache = new Map<number, SynthesizedSegment>();
  let activeSeg: SynthesizedSegment | null = null;
  let activeChapterIdx = -1;
  let isPlaying = false;
  let loopEnabled = false;
  let playPosSec = 0;
  let lastTickMs = 0;
  let rafId = 0;
  let sleepRemainingSec: number | null = null;
  let recorder: MediaRecorder | null = null;
  let recChunks: BlobPart[] = [];
  let isRecording = false;
  let isExporting = false;
  let cleanedUp = false;

  const getSegmentForPos = (sec: number): { seg: SynthesizedSegment; chIdx: number } => {
    if (isFullTrackWav) {
      let seg = segCache.get(0);
      if (!seg) {
        seg = synthesizeAudioSegmentWav(meta, 0, meta.durationSec, {
          sampleRate: 22050,
          loopMode: false,
        });
        segCache.set(0, seg);
      }
      return { seg, chIdx: 0 };
    }
    const ch = getChapterAtTime(meta.chapters, sec);
    const chIdx = Math.max(0, meta.chapters.indexOf(ch));
    let seg = segCache.get(chIdx);
    if (!seg) {
      seg = synthesizeAudioSegmentWav(meta, ch.startSec, 12.8, {
        sampleRate: 22050,
        loopMode: true,
      });
      segCache.set(chIdx, seg);
    }
    return { seg, chIdx };
  };

  const attachSegment = (sec: number, syncTime: boolean): void => {
    const { seg, chIdx } = getSegmentForPos(sec);
    if (activeSeg?.url !== seg.url) {
      activeSeg = seg;
      activeChapterIdx = chIdx;
      audioEl.src = seg.url;
      audioEl.loop = !isFullTrackWav || loopEnabled;
      audioEl.load();
    }
    audioEl.volume = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
    if (syncTime && isFullTrackWav) {
      try {
        audioEl.currentTime = Math.max(0, Math.min(seg.durationSec - 0.05, sec));
      } catch {
        // ignore if metadata not yet parsed
      }
    }
  };

  // Pre-build the first segment immediately so clicking Play is instant inside the click gesture
  try {
    attachSegment(0, false);
  } catch {
    // will retry on Play
  }

  const cleanupBlobs = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    } catch {
      // ignore
    }
    segCache.forEach((s) => {
      try {
        URL.revokeObjectURL(s.url);
      } catch {
        // ignore
      }
    });
    segCache.clear();
  };

  const syncPlayUI = () => {
    playBtn.textContent = isPlaying ? '⏸ Pause' : '▶ Play';
    const pct = Math.max(0, Math.min(100, (playPosSec / meta.durationSec) * 100));
    trackFill.style.width = `${pct}%`;
    clockCur.textContent = formatAudioClock(playPosSec);
    const ch = getChapterAtTime(meta.chapters, playPosSec);
    const chIdx = Math.max(0, meta.chapters.indexOf(ch));
    const sleepSuffix =
      sleepRemainingSec !== null && sleepRemainingSec > 0 ? ` · Sleep ${formatAudioClock(sleepRemainingSec)}` : '';
    chNowLbl.textContent = `${ch.title}${sleepSuffix}`;
    chItems.forEach((el, i) => el.classList.toggle('active', i === chIdx));
  };

  const drawWave = () => {
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);

    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(1, '#101827');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const ch = getChapterAtTime(meta.chapters, playPosSec);
    const bars = 64;
    const gap = 3;
    const barW = (w - gap * (bars + 1)) / bars;
    const seg = activeSeg;
    const frameIdx = seg
      ? Math.floor(((playPosSec % Math.max(0.1, seg.durationSec)) / Math.max(0.1, seg.durationSec)) * seg.bars) % seg.bars
      : 0;

    for (let i = 0; i < bars; i++) {
      const frac = i / bars;
      const pctPlayed = playPosSec / meta.durationSec;
      let amp: number;
      if (isPlaying && seg) {
        amp = seg.env[frameIdx * 64 + i] || 0.2;
      } else {
        const wave = Math.sin(frac * Math.PI * 6 + ch.rootMidi) * 0.25 + 0.45;
        amp = wave * (0.35 + ch.energy * 0.55);
      }
      const bh = Math.max(6, amp * (h - 24));
      const x = gap + i * (barW + gap);
      const y = (h - bh) / 2;

      const grad = g.createLinearGradient(0, y, 0, y + bh);
      if (frac <= pctPlayed) {
        grad.addColorStop(0, styleMeta.palette[2]);
        grad.addColorStop(1, ch.accentColor);
      } else {
        grad.addColorStop(0, 'rgba(148,163,184,0.34)');
        grad.addColorStop(1, 'rgba(71,85,105,0.22)');
      }
      g.fillStyle = grad;
      if (typeof g.roundRect === 'function') {
        g.beginPath();
        g.roundRect(x, y, barW, bh, 3);
        g.fill();
      } else {
        g.fillRect(x, y, barW, bh);
      }
    }
  };

  const pausePlayback = () => {
    isPlaying = false;
    cancelAnimationFrame(rafId);
    try {
      audioEl.pause();
    } catch {
      // ignore
    }
    syncPlayUI();
    drawWave();
  };

  const startLoop = () => {
    lastTickMs = performance.now();
    const tick = (now: number) => {
      if (!card.isConnected) {
        pausePlayback();
        cleanupBlobs();
        return;
      }
      if (!isPlaying) return;
      const dt = Math.min(0.25, (now - lastTickMs) / 1000);
      lastTickMs = now;

      if (isFullTrackWav && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
        playPosSec = Math.min(meta.durationSec, audioEl.currentTime);
      } else {
        playPosSec += dt;
      }

      if (!isFullTrackWav) {
        const ch = getChapterAtTime(meta.chapters, playPosSec);
        const chIdx = Math.max(0, meta.chapters.indexOf(ch));
        if (chIdx !== activeChapterIdx) {
          attachSegment(playPosSec, false);
          audioEl.play().catch(() => {});
        }
      }

      if (sleepRemainingSec !== null) {
        sleepRemainingSec -= dt;
        if (sleepRemainingSec <= 0) {
          sleepRemainingSec = null;
          sleepSel.value = '0';
          pausePlayback();
          toast('Sleep Timer', 'Audio gently stopped.', '⏲');
          return;
        }
      }

      const userV = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
      let mult = 1;
      if (sleepRemainingSec !== null && sleepRemainingSec < 8) {
        mult = Math.min(mult, Math.max(0.05, sleepRemainingSec / 8));
      }
      audioEl.volume = userV * mult;

      if (playPosSec >= meta.durationSec) {
        if (loopEnabled) {
          playPosSec = 0;
          attachSegment(0, true);
          audioEl.play().catch(() => {});
        } else {
          playPosSec = meta.durationSec;
          pausePlayback();
          if (isRecording) stopWebmRecording();
          return;
        }
      }

      syncPlayUI();
      drawWave();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  };

  audioEl.onended = () => {
    if (!isFullTrackWav) return;
    if (loopEnabled) {
      playPosSec = 0;
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
    } else {
      playPosSec = meta.durationSec;
      pausePlayback();
      if (isRecording) stopWebmRecording();
    }
  };

  audioEl.onplay = () => {
    unlockBtn.style.display = 'none';
    if (!isPlaying) {
      isPlaying = true;
      syncPlayUI();
      startLoop();
    }
  };

  audioEl.onpause = () => {
    if (isPlaying && !audioEl.ended) {
      // Only pause UI if user paused via native controls
      if (audioEl.controls) {
        isPlaying = false;
        cancelAnimationFrame(rafId);
        syncPlayUI();
        drawWave();
      }
    }
  };

  const startPlayback = () => {
    enablePlaybackAudioSession();
    try {
      if (playPosSec >= meta.durationSec) playPosSec = 0;
      attachSegment(playPosSec, true);
      audioEl.loop = !isFullTrackWav || loopEnabled;
      audioEl.volume = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
      const p = audioEl.play();
      isPlaying = true;
      unlockBtn.style.display = 'none';
      syncPlayUI();
      startLoop();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          isPlaying = false;
          cancelAnimationFrame(rafId);
          unlockBtn.style.display = 'inline-flex';
          audioEl.controls = true;
          audioEl.style.display = 'block';
          syncPlayUI();
          drawWave();
          toast('Tap Play on Audio Bar', 'Browser blocked auto-play — tap the native play bar below to hear audio.', '🔊');
        });
      }
    } catch (err) {
      isPlaying = false;
      unlockBtn.style.display = 'inline-flex';
      audioEl.controls = true;
      audioEl.style.display = 'block';
      syncPlayUI();
      toast('Audio Error', String((err as Error)?.message || err), '⚠️');
    }
  };

  const seekTo = (sec: number) => {
    playPosSec = Math.max(0, Math.min(meta.durationSec, sec));
    attachSegment(playPosSec, true);
    if (isPlaying) {
      audioEl.play().catch(() => {});
    }
    syncPlayUI();
    drawWave();
  };

  const stopWebmRecording = () => {
    if (!recorder || !isRecording) return;
    isRecording = false;
    try {
      recorder.stop();
    } catch {
      // ignore
    }
  };

  unlockBtn.onclick = () => {
    startPlayback();
  };

  playBtn.onclick = () => {
    if (isPlaying) pausePlayback();
    else startPlayback();
  };

  restartBtn.onclick = () => seekTo(0);

  loopBtn.onclick = () => {
    loopEnabled = !loopEnabled;
    audioEl.loop = !isFullTrackWav || loopEnabled;
    loopBtn.classList.toggle('active', loopEnabled);
  };

  volSlider.oninput = () => {
    audioEl.volume = Math.max(0, Math.min(1, Number(volSlider.value) / 100));
  };

  sleepSel.onchange = () => {
    const val = Number(sleepSel.value);
    sleepRemainingSec = val > 0 ? val : null;
    syncPlayUI();
  };

  trackBar.onclick = (e) => {
    const r = trackBar.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    seekTo(frac * meta.durationSec);
  };

  exportBtn.onclick = async () => {
    if (isExporting) return;

    const useWebm = meta.format === 'webm' || meta.durationSec > 300;
    if (useWebm) {
      if (isRecording) {
        stopWebmRecording();
        return;
      }
      const capEl = audioEl as HTMLAudioElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const getStream = capEl.captureStream || capEl.mozCaptureStream;
      if (!isPlaying) startPlayback();
      if (typeof MediaRecorder === 'undefined' || !getStream) {
        // Fallback: immediately download the real synthesized WAV clip so export always works
        const { seg } = getSegmentForPos(playPosSec);
        const safeName = meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'audio';
        triggerDownload(seg.blob, `${safeName}.wav`);
        exportStatus.textContent = 'Saved WAV!';
        toast('Audio Exported', `Saved ${safeName}.wav (browser lacks live WebM capture).`, '💾');
        return;
      }
      recChunks = [];
      try {
        const stream = getStream.call(capEl);
        const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
        const supportedMime =
          typeof MediaRecorder.isTypeSupported === 'function'
            ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
            : undefined;
        recorder = supportedMime
          ? new MediaRecorder(stream, { mimeType: supportedMime })
          : new MediaRecorder(stream);
        const actualMime = recorder.mimeType || supportedMime || 'audio/webm';
        const ext = actualMime.includes('mp4') ? 'm4a' : 'webm';
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recChunks.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recChunks, { type: actualMime });
          const safeName = meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'audio';
          triggerDownload(blob, `${safeName}.${ext}`);
          exportBtn.textContent = '🎙️ Record WebM';
          exportBtn.classList.remove('recording');
          exportStatus.textContent = `Saved ${ext.toUpperCase()}!`;
          toast('Audio Exported', `Saved ${safeName}.${ext}`, '💾');
        };
        recorder.start();
        isRecording = true;
        exportBtn.textContent = '⏹ Stop & Save WebM';
        exportBtn.classList.add('recording');
        exportStatus.textContent = 'Recording live…';
      } catch (err) {
        exportStatus.textContent = 'Record failed';
        toast('Record Error', String((err as Error)?.message || err), '⚠️');
      }
      return;
    }

    // Lossless Offline WAV Bounce (<= 5 min), with pure-JS PCM WAV fallback
    isExporting = true;
    exportBtn.disabled = true;
    exportBtn.textContent = 'Rendering WAV…';
    exportStatus.textContent = '10%';
    try {
      let wavBlob: Blob;
      try {
        wavBlob = await renderOfflineWav(meta, (pct) => {
          exportStatus.textContent = `${pct}%`;
        });
      } catch {
        const fbSeg = synthesizeAudioSegmentWav(meta, 0, Math.min(180, meta.durationSec), {
          sampleRate: Math.min(44100, meta.sampleRate),
          loopMode: false,
        });
        wavBlob = fbSeg.blob;
        URL.revokeObjectURL(fbSeg.url);
        exportStatus.textContent = '100%';
      }
      const safeName = meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'audio';
      triggerDownload(wavBlob, `${safeName}-${meta.sampleRate / 1000}khz-${meta.bitDepth}bit.wav`);
      exportStatus.textContent = `Saved (${(wavBlob.size / (1024 * 1024)).toFixed(1)} MB)`;
      toast('WAV Exported', `${meta.qualityLabel} saved!`, '💿');
    } catch (err) {
      exportStatus.textContent = 'Export failed';
      toast('WAV Error', String((err as Error)?.message || err), '⚠️');
    } finally {
      isExporting = false;
      exportBtn.disabled = false;
      exportBtn.textContent = '💿 Export WAV';
    }
  };

  syncPlayUI();
  drawWave();
  return card;
}
