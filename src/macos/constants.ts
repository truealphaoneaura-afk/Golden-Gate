import { PACK_APP_META } from './storepack';

export const WALLPAPERS: Record<string, { name: string; cls: string }> = {
  golden: { name: 'Golden Gate', cls: 'wp-golden' },
  aurora: { name: 'Aurora', cls: 'wp-aurora' },
  sunset: { name: 'Sunset', cls: 'wp-sunset' },
  ocean: { name: 'Ocean', cls: 'wp-ocean' },
  daylight: { name: 'Daylight', cls: 'wp-daylight' },
};

export interface AppMetaItem {
  title: string;
  icon: string;
  grad: string;
  w: number;
  h: number;
}

export const APP_META: Record<string, AppMetaItem> = {
  ddg: { title: 'DuckDuckGo Browser', icon: '🦆', grad: 'linear-gradient(135deg,#de5833,#ea580c)', w: 940, h: 610 },
  youtube: { title: 'YouTube', icon: '▶️', grad: 'linear-gradient(135deg,#ef4444,#b91c1c)', w: 960, h: 620 },
  miniai: { title: 'Mini AI Turbo 2.0', icon: '✨', grad: 'linear-gradient(135deg,#9333ea,#2563eb)', w: 460, h: 560 },
  edu: { title: 'EDU Essay Studio', icon: '🎓', grad: 'linear-gradient(135deg,#10b981,#0ea5e9)', w: 900, h: 600 },
  catalog: { title: 'AI Catalog', icon: '📚', grad: 'linear-gradient(135deg,#0ea5e9,#6366f1)', w: 860, h: 560 },
  finder: { title: 'Finder', icon: '📁', grad: 'linear-gradient(135deg,#38bdf8,#0284c7)', w: 680, h: 460 },
  notes: { title: 'Notes', icon: '📝', grad: 'linear-gradient(135deg,#fbbf24,#d97706)', w: 680, h: 470 },
  terminal: { title: 'Terminal', icon: '⌘', grad: 'linear-gradient(135deg,#1e293b,#0f172a)', w: 650, h: 410 },
  calculator: { title: 'Calculator', icon: '🧮', grad: 'linear-gradient(135deg,#475569,#f59e0b)', w: 310, h: 430 },
  music: { title: 'Music', icon: '🎵', grad: 'linear-gradient(135deg,#fb7185,#a855f7)', w: 430, h: 350 },
  calendar: { title: 'Calendar', icon: '📅', grad: 'linear-gradient(135deg,#ef4444,#b91c1c)', w: 540, h: 460 },
  settings: { title: 'System Settings', icon: '⚙️', grad: 'linear-gradient(135deg,#64748b,#334155)', w: 660, h: 460 },
  astral: { title: 'Control Astral', icon: '◎', grad: 'linear-gradient(135deg,#1d4ed8,#0f172a)', w: 680, h: 560 },
  appstore: { title: 'App Store', icon: '🛍️', grad: 'linear-gradient(135deg,#0ea5e9,#2563eb)', w: 940, h: 620 },
  drivemad: { title: 'Drive Mad', icon: '🚙', grad: 'linear-gradient(135deg,#f97316,#ea580c)', w: 900, h: 580 },
  slope: { title: 'Slope', icon: '🟢', grad: 'linear-gradient(135deg,#10b981,#047857)', w: 940, h: 600 },
  pomodoro: { title: 'Focus Timer', icon: '⏱️', grad: 'linear-gradient(135deg,#ef4444,#dc2626)', w: 380, h: 455 },
  todos: { title: 'Tasks', icon: '☑️', grad: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', w: 460, h: 500 },
  game2048: { title: '2048', icon: '🔢', grad: 'linear-gradient(135deg,#f59e0b,#d97706)', w: 420, h: 560 },
  snake: { title: 'Snake', icon: '🐍', grad: 'linear-gradient(135deg,#22c55e,#15803d)', w: 410, h: 570 },
  paint: { title: 'Pixel Studio', icon: '🎨', grad: 'linear-gradient(135deg,#ec4899,#a855f7)', w: 470, h: 520 },
  colors: { title: 'Color Lab', icon: '💧', grad: 'linear-gradient(135deg,#06b6d4,#2563eb)', w: 440, h: 495 },
  ...PACK_APP_META,
};

export const CODING_MODEL_ID = 'ddg-code-27';
export const ENGINE_X_MODEL_ID = 'ddg-engine-x';
export const IMAGE_MODEL_ID = 'ddg-image-27';
export const VIDEO_MODEL_ID = 'ddg-video-27';
export const AUDIO_MODEL_ID = 'ddg-audio-27';
export const ULTRA_MODEL_ID = 'ddg-2.4-ultra';
export const GIF_ULTRA_MODEL_ID = 'ddg-gif-ultra-1080p';
export const GAMING_MODEL_ID = 'ddg-gaming-27';
export const MAX_STORED_CODE_CHARS = 180000;

export type GifUltraFormatId = '9:16' | '16:9';
export type GifUltraFps = 24 | 30 | 60 | 120;
export type GifUltraDitherId = 'floyd' | 'bayer8' | 'atkinson';
export type GifUltraPaletteId = 'local' | 'global';
export type GifUltraLoopMode = 'loop' | 'pingpong';

export interface GifUltraFormatConfig {
  id: GifUltraFormatId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  subLabel: string;
}

export const GIF_ULTRA_FORMAT_ORDER: GifUltraFormatId[] = ['9:16', '16:9'];

export const GIF_ULTRA_FORMATS: Record<GifUltraFormatId, GifUltraFormatConfig> = {
  '9:16': {
    id: '9:16',
    label: 'Phone 9:16',
    shortLabel: '9:16 Phone',
    width: 1080,
    height: 1920,
    subLabel: '1080×1920',
  },
  '16:9': {
    id: '16:9',
    label: 'PC 16:9',
    shortLabel: '16:9 PC',
    width: 1920,
    height: 1080,
    subLabel: '1920×1080',
  },
};

export const GIF_ULTRA_FPS_OPTIONS: GifUltraFps[] = [24, 30, 60, 120];
export const GIF_ULTRA_DURATION_MIN = 0.5;
export const GIF_ULTRA_DURATION_MAX = 20;
export const GIF_ULTRA_DURATION_PRESETS: number[] = [1, 3, 6, 10, 15, 20];

export const GIF_ULTRA_DITHER_OPTIONS: Array<{ id: GifUltraDitherId; label: string; desc: string }> = [
  { id: 'floyd', label: 'Floyd-Steinberg', desc: 'Error-diffusion gradients with zero banding' },
  { id: 'bayer8', label: 'Ordered 8×8', desc: 'Temporally rock-solid Bayer matrix, minimal shimmer' },
  { id: 'atkinson', label: 'Atkinson', desc: 'Crisp high-contrast highlights and clean edges' },
];

export const GIF_ULTRA_PALETTE_OPTIONS: Array<{ id: GifUltraPaletteId; label: string; desc: string }> = [
  { id: 'local', label: 'Per-Frame Local', desc: 'Adaptive 256-color palette per frame for maximum vibrancy' },
  { id: 'global', label: 'Temporal Global', desc: 'Unified palette across the loop to eliminate color flicker' },
];

export const GIF_ULTRA_STARTER_PROMPTS: string[] = [
  'Rain-slicked Tokyo neon alley at midnight with glowing reflections and drifting steam',
  'Golden Gate Bridge emerging through golden-hour fog over shimmering ocean waves',
  'Bioluminescent deep-sea jellyfish pulsing gracefully through drifting cosmic plankton',
  'Northern lights aurora ribbons shimmering over a calm pine lake under a meteor shower',
  'Cozy mountain cabin at twilight with warm lantern glow, chimney smoke, and falling snow',
];

export const GAMING_STARTER_PROMPTS: Array<{ label: string; prompt: string; game: string }> = [
  { label: 'Elden Ring', prompt: 'Elden Ring all main bosses, weaknesses, Shadow of the Erdtree progression & meta builds', game: 'Elden Ring' },
  { label: 'Minecraft', prompt: 'Minecraft full progression guide, enchanting mechanics, redstone basics & Netherite crafting', game: 'Minecraft' },
  { label: 'Hollow Knight', prompt: 'Hollow Knight all charms, pantheons, true ending requirements & Silksong lore', game: 'Hollow Knight' },
  { label: "Baldur's Gate 3", prompt: "Baldur's Gate 3 best party builds, romance/companion quests & Honor Mode tips", game: "Baldur's Gate 3" },
  { label: 'Zelda TotK', prompt: 'The Legend of Zelda: Tears of the Kingdom Zonai devices, shrines & Sage abilities', game: 'The Legend of Zelda: Tears of the Kingdom' },
  { label: 'Terraria', prompt: 'Terraria boss progression order, Zenith crafting tree & Hardmode preparation', game: 'Terraria' },
];

export type ModelCategoryId = 'chat' | 'coding' | 'gaming' | 'image' | 'video' | 'audio';
export type UltraDepthId = 'fast' | 'deep' | 'exhaustive';
export type UltraDomainId =
  | 'web'
  | 'knowledge'
  | 'science'
  | 'code'
  | 'books'
  | 'data'
  | 'community'
  | 'media';

export const ULTRA_DEPTH_ORDER: UltraDepthId[] = ['fast', 'deep', 'exhaustive'];

export interface UltraDepthConfig {
  id: UltraDepthId;
  label: string;
  shortLabel: string;
  timeHint: string;
  sourcesHint: string;
  desc: string;
}

export const ULTRA_DEPTH_CONFIG: Record<UltraDepthId, UltraDepthConfig> = {
  fast: {
    id: 'fast',
    label: 'Fast Sweep',
    shortLabel: 'Fast',
    timeHint: '~4–8s',
    sourcesHint: '15 sources',
    desc: 'Top high-signal databases plus live web grounding.',
  },
  deep: {
    id: 'deep',
    label: 'Deep Sweep',
    shortLabel: 'Deep',
    timeHint: '~10–18s',
    sourcesHint: '35 sources',
    desc: 'Cross-checks all 8 domains with balanced reasoning.',
  },
  exhaustive: {
    id: 'exhaustive',
    label: 'Exhaustive',
    shortLabel: 'Exhaustive',
    timeHint: '~20–40s',
    sourcesHint: '60 sources',
    desc: 'Every encyclopedia, journal, registry, archive, filing & media index.',
  },
};

export interface UltraDomainMeta {
  id: UltraDomainId | 'all';
  label: string;
  shortLabel: string;
  desc: string;
}

export const ULTRA_DOMAIN_ORDER: Array<UltraDomainId | 'all'> = [
  'all',
  'web',
  'knowledge',
  'science',
  'code',
  'books',
  'data',
  'community',
  'media',
];

export const ULTRA_DOMAIN_META: Record<UltraDomainId | 'all', UltraDomainMeta> = {
  all: { id: 'all', label: 'All Domains', shortLabel: 'All', desc: 'Every database result combined' },
  web: { id: 'web', label: 'Web & Live Grounding', shortLabel: 'Web', desc: 'Google Search grounding & DuckDuckGo' },
  knowledge: { id: 'knowledge', label: 'Encyclopedias & Knowledge', shortLabel: 'Knowledge', desc: 'Wikipedia, Wikidata, Wiktionary, Wikinews, Wikibooks & more' },
  science: { id: 'science', label: 'Science, Medicine & Research', shortLabel: 'Science', desc: 'arXiv, PubMed, Europe PMC, OpenAlex, Semantic Scholar, Crossref, DOAJ, NASA & GBIF' },
  code: { id: 'code', label: 'Code, Packages & AI', shortLabel: 'Code', desc: 'GitHub, Stack Overflow, Hugging Face, npm, PyPI, Crates.io, MDN & Docker Hub' },
  books: { id: 'books', label: 'Books & Digital Archives', shortLabel: 'Books', desc: 'Open Library, Project Gutenberg, Google Books, Internet Archive & Wayback Machine' },
  data: { id: 'data', label: 'News, Laws & Public Data', shortLabel: 'Data', desc: 'GDELT News, Federal Register, SEC EDGAR, World Bank, OpenStreetMap, CoinGecko & OpenFDA' },
  community: { id: 'community', label: 'Discussions & Communities', shortLabel: 'Community', desc: 'Reddit, Hacker News, DEV.to, Super User & Physics StackExchange' },
  media: { id: 'media', label: 'Video, Audio, Art & Media', shortLabel: 'Media', desc: 'YouTube, Wikimedia Commons, Archive Video, Podcasts, Music, TVMaze, Met Museum & Art Institute' },
};

export const ULTRA_STARTER_PROMPTS: string[] = [
  'CRISPR gene editing clinical trials and breakthroughs',
  'Rust vs Go for high-throughput cloud backends',
  'James Webb Space Telescope exoplanet discoveries',
  'History and architecture of the Golden Gate Bridge',
  'Open-weight AI reasoning models benchmarks',
];
export type EngineXTierId = 'slice' | 'openworld_rpg' | 'epic_saga';
export type CoderTierId = 'quick' | 'deep' | 'openworld';
export type ImageOutputKind = 'image' | 'gif';
export type GifPresetId = 'phone' | 'pc';
export type GifTierId = 'fast' | 'hd' | 'big';
export type GifBigResId = '4k' | '8k';
export type VideoTierId = GifTierId;
export type VideoBigResId = GifBigResId;
export type VideoPresetId = GifPresetId;
export type AudioTierId = 'standard' | 'studio' | 'master';
export type AudioChannelId = 'stereo' | 'spatial' | 'mono';
export type AudioFormatId = 'wav' | 'webm';
export type AudioStyleId = 'ambient' | 'lofi' | 'cinema' | 'synthwave' | 'nature' | 'sleep' | 'podcast';
export type ImageTierId = 'draft' | 'compare' | 'ultra';

export interface GifPresetConfigItem {
  id: GifPresetId;
  label: string;
  subLabel: string;
  aspectRatio: '9:16' | '16:9';
  width: number;
  height: number;
}

export const GIF_PRESET_ORDER: GifPresetId[] = ['phone', 'pc'];

export const GIF_PRESET_CONFIG: Record<GifPresetId, GifPresetConfigItem> = {
  phone: {
    id: 'phone',
    label: 'Phone',
    subLabel: '9:16 Portrait',
    aspectRatio: '9:16',
    width: 720,
    height: 1280,
  },
  pc: {
    id: 'pc',
    label: 'PC Monitor',
    subLabel: '16:9 Widescreen',
    aspectRatio: '16:9',
    width: 1280,
    height: 720,
  },
};

export interface GifTierConfigItem {
  id: GifTierId;
  badge: string;
  label: string;
  durationLabel: string;
  resLabel: string;
  desc: string;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  readyLabel: string;
}

export const GIF_TIER_ORDER: GifTierId[] = ['fast', 'hd', 'big'];

export const GIF_TIER_CONFIG: Record<GifTierId, GifTierConfigItem> = {
  fast: {
    id: 'fast',
    badge: '1 · ⚡ ~6s',
    label: 'Fast 720p',
    durationLabel: 'Current Speed',
    resLabel: '720p',
    desc: 'Ultra-fast single-pass animated 720p loop at 24 fps for Phone or PC.',
    usesArcadeLounge: true,
    autoOpenArcade: false,
    readyLabel: 'Fast GIF ready!',
  },
  hd: {
    id: 'hd',
    badge: '2 · ✨ ~25s',
    label: 'HD 1440p Studio',
    durationLabel: 'Better Looking',
    resLabel: '1440p',
    desc: '2-pass Gemini art direction, richer vectors, glow lighting & 256-color palette at 1440p.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    readyLabel: '1440p GIF ready!',
  },
  big: {
    id: 'big',
    badge: '3 · 🚀 ~5m',
    label: 'Big Project Cinema',
    durationLabel: '4K / 8K Option',
    resLabel: '4K / 8K',
    desc: 'Throws all 4 high-thinking AI passes & search grounding for massive projects (~5 min). Choose 4K or 8K.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    readyLabel: 'Big Project GIF ready!',
  },
};

export function computeGifDimensions(
  tier: GifTierId,
  preset: GifPresetId,
  bigRes: GifBigResId = '4k'
): {
  width: number;
  height: number;
  resolutionId: ImageResolutionId;
  resLabel: string;
  nativeSize: '1K' | '2K' | '4K';
} {
  const isPhone = preset === 'phone';
  if (tier === 'fast') {
    return {
      width: isPhone ? 720 : 1280,
      height: isPhone ? 1280 : 720,
      resolutionId: '720p',
      resLabel: '720p',
      nativeSize: '1K',
    };
  }
  if (tier === 'hd') {
    return {
      width: isPhone ? 1440 : 2560,
      height: isPhone ? 2560 : 1440,
      resolutionId: '1440p',
      resLabel: '1440p',
      nativeSize: '2K',
    };
  }
  if (bigRes === '8k') {
    return {
      width: isPhone ? 4320 : 7680,
      height: isPhone ? 7680 : 4320,
      resolutionId: '8k',
      resLabel: '8K',
      nativeSize: '4K',
    };
  }
  return {
    width: isPhone ? 2160 : 3840,
    height: isPhone ? 3840 : 2160,
    resolutionId: '4k',
    resLabel: '4K',
    nativeSize: '4K',
  };
}

export const GIF_MIN_DURATION_SEC = 0.5;
export const GIF_MAX_DURATION_SEC = 20;
export const GIF_DEFAULT_DURATION_SEC = 1.5;
export const GIF_DURATION_PRESETS: number[] = [0.5, 1.5, 3, 5, 10, 15, 20];

export function clampGifDurationSec(sec: number | undefined): number {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return GIF_DEFAULT_DURATION_SEC;
  return Math.max(GIF_MIN_DURATION_SEC, Math.min(GIF_MAX_DURATION_SEC, Math.round(sec * 2) / 2));
}

export const VIDEO_TIER_ORDER: VideoTierId[] = ['fast', 'hd', 'big'];

export const VIDEO_TIER_CONFIG: Record<VideoTierId, GifTierConfigItem> = {
  fast: {
    id: 'fast',
    badge: '1 · ⚡ ~6s',
    label: 'Fast 720p',
    durationLabel: 'Current Speed',
    resLabel: '720p',
    desc: 'Rapid single-pass multi-scene 720p video at 24 fps for Phone or PC.',
    usesArcadeLounge: true,
    autoOpenArcade: false,
    readyLabel: 'Fast Video ready!',
  },
  hd: {
    id: 'hd',
    badge: '2 · ✨ ~25s',
    label: 'HD 1440p Studio',
    durationLabel: 'Better Looking',
    resLabel: '1440p',
    desc: '2-pass AI film direction, layered atmosphere, dynamic camera moves & rich lighting at 1440p.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    readyLabel: '1440p Video ready!',
  },
  big: {
    id: 'big',
    badge: '3 · 🚀 ~5m',
    label: 'Big Project Cinema',
    durationLabel: '4K / 8K Option',
    resLabel: '4K / 8K',
    desc: 'Full multi-pass high-thinking AI director, rich chapter arcs, soundtrack & cinema grading. Choose 4K or 8K.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    readyLabel: 'Cinema Video ready!',
  },
};

export const VIDEO_MIN_DURATION_SEC = 5;
export const VIDEO_MAX_DURATION_SEC = 300;
export const VIDEO_DEFAULT_DURATION_SEC = 15;
export const VIDEO_DURATION_PRESETS: number[] = [5, 15, 30, 60, 120, 180, 300];

export function clampVideoDurationSec(sec: number | undefined): number {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return VIDEO_DEFAULT_DURATION_SEC;
  const rounded = Math.round(sec / 5) * 5;
  return Math.max(VIDEO_MIN_DURATION_SEC, Math.min(VIDEO_MAX_DURATION_SEC, rounded));
}

export function formatVideoDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
}

export function formatVideoClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export interface AudioTierConfigItem {
  id: AudioTierId;
  badge: string;
  label: string;
  durationLabel: string;
  sampleRate: 44100 | 48000 | 96000;
  bitDepth: 16 | 24 | 32;
  qualityLabel: string;
  desc: string;
  readyLabel: string;
}

export const AUDIO_TIER_ORDER: AudioTierId[] = ['standard', 'studio', 'master'];

export const AUDIO_TIER_CONFIG: Record<AudioTierId, AudioTierConfigItem> = {
  standard: {
    id: 'standard',
    badge: '1 · ⚡ ~3s',
    label: 'Standard',
    durationLabel: '44.1 kHz / 16-bit',
    sampleRate: 44100,
    bitDepth: 16,
    qualityLabel: '44.1 kHz · 16-bit',
    desc: 'Clean CD-quality stereo composition with warm pads, balanced mix & instant playback.',
    readyLabel: 'Standard Audio ready!',
  },
  studio: {
    id: 'studio',
    badge: '2 · ✨ ~12s',
    label: 'Studio HD',
    durationLabel: '48 kHz / 24-bit',
    sampleRate: 48000,
    bitDepth: 24,
    qualityLabel: '48 kHz · 24-bit',
    desc: 'Lush detuned chorus voices, stereo ping-pong delay, convolution reverb & AI Composer score pass.',
    readyLabel: 'Studio HD Audio ready!',
  },
  master: {
    id: 'master',
    badge: '3 · 🚀 ~35s',
    label: 'Master Hi-Fi',
    durationLabel: '96 kHz / 32-bit',
    sampleRate: 96000,
    bitDepth: 32,
    qualityLabel: '96 kHz · 32-bit float',
    desc: 'Full multi-layer orchestral/ambient textures, dynamic mastering compressor, deep shimmer & multi-pass AI Composer arc.',
    readyLabel: 'Master Hi-Fi Audio ready!',
  },
};

export const AUDIO_MIN_DURATION_SEC = 5;
export const AUDIO_MAX_DURATION_SEC = 7200; // 2 hours
export const AUDIO_DEFAULT_DURATION_SEC = 60;
export const AUDIO_DURATION_PRESETS: number[] = [5, 30, 60, 300, 900, 1800, 3600, 7200];

export function clampAudioDurationSec(sec: number | undefined): number {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return AUDIO_DEFAULT_DURATION_SEC;
  const clamped = Math.max(AUDIO_MIN_DURATION_SEC, Math.min(AUDIO_MAX_DURATION_SEC, sec));
  if (clamped <= 60) return Math.round(clamped / 5) * 5;
  if (clamped <= 600) return Math.round(clamped / 15) * 15;
  return Math.round(clamped / 60) * 60;
}

export function formatAudioDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (m === 0 && rem === 0) return `${h}h`;
  if (rem === 0) return `${h}h ${m}m`;
  return `${h}h ${m}m ${rem}s`;
}

export function formatAudioClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}
export type ImageResolutionId =
  | '360p'
  | '480p'
  | '720p'
  | '1080p'
  | '1440p'
  | '2k'
  | '4k'
  | '8k'
  | 'ultrawide'
  | 'ultratall';
export type ImageAspectId =
  | '1:1'
  | '4:3'
  | '3:4'
  | '3:2'
  | '2:3'
  | '5:4'
  | '4:5'
  | '16:9'
  | '9:16'
  | '21:9'
  | '4:1'
  | '8:1'
  | '1:4'
  | '1:8';

export interface ImageTierConfigItem {
  id: ImageTierId;
  badge: string;
  label: string;
  durationLabel: string;
  desc: string;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  offlineTargetMs: number;
}

export const IMAGE_TIER_ORDER: ImageTierId[] = ['draft', 'compare', 'ultra'];

export const IMAGE_TIER_CONFIG: Record<ImageTierId, ImageTierConfigItem> = {
  draft: {
    id: 'draft',
    badge: '1 · ⚡ ~4s',
    label: 'Fast Draft',
    durationLabel: '~4 seconds',
    desc: 'Single rapid concept image at your chosen resolution and framing.',
    usesArcadeLounge: true,
    autoOpenArcade: false,
    offlineTargetMs: 280,
  },
  compare: {
    id: 'compare',
    badge: '2 · ⚖️ ~12s',
    label: '2-Image Compare',
    durationLabel: '~12 seconds',
    desc: 'Creates two distinct visual variations side-by-side so you can compare and pick.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 1800,
  },
  ultra: {
    id: 'ultra',
    badge: '3 · 💎 ~10s',
    label: 'Ultra Masterpiece',
    durationLabel: '8–14 seconds',
    desc: 'Fast 2-pass art direction + deep layered render for richer lighting, composition & texture.',
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 1100,
  },
};

export interface ImageResolutionPreset {
  id: ImageResolutionId;
  label: string;
  group: 'standard' | 'studio' | 'ultra';
  hint: string;
  nativeSize: '1K' | '2K' | '4K';
}

export const IMAGE_RESOLUTION_ORDER: ImageResolutionId[] = [
  '360p',
  '480p',
  '720p',
  '1080p',
  '1440p',
  '2k',
  '4k',
  '8k',
  'ultrawide',
  'ultratall',
];

export const IMAGE_RESOLUTION_CONFIG: Record<ImageResolutionId, ImageResolutionPreset> = {
  '360p': { id: '360p', label: '360p', group: 'standard', hint: 'Compact draft (360px base)', nativeSize: '1K' },
  '480p': { id: '480p', label: '480p', group: 'standard', hint: 'SD preview (480px base)', nativeSize: '1K' },
  '720p': { id: '720p', label: '720p', group: 'standard', hint: 'HD standard (720px base)', nativeSize: '1K' },
  '1080p': { id: '1080p', label: '1080p', group: 'standard', hint: 'Full HD crisp (1080px base)', nativeSize: '2K' },
  '1440p': { id: '1440p', label: '1440p', group: 'standard', hint: 'QHD sharp (1440px base)', nativeSize: '2K' },
  '2k': { id: '2k', label: '2K', group: 'studio', hint: '2048px studio master', nativeSize: '2K' },
  '4k': { id: '4k', label: '4K', group: 'studio', hint: '3840px ultra master', nativeSize: '4K' },
  '8k': { id: '8k', label: '8K', group: 'studio', hint: '7680px cinema ultra', nativeSize: '4K' },
  ultrawide: { id: 'ultrawide', label: 'Ultrawide', group: 'ultra', hint: 'Panoramic cinema scale (3440px)', nativeSize: '4K' },
  ultratall: { id: 'ultratall', label: 'Ultratall', group: 'ultra', hint: 'Vertical poster scale (3440px)', nativeSize: '4K' },
};

export interface ImageAspectPreset {
  id: ImageAspectId;
  label: string;
  name: string;
  w: number;
  h: number;
  group: 'square' | 'wide' | 'tall';
}

export const IMAGE_ASPECT_ORDER: ImageAspectId[] = [
  '1:1',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '5:4',
  '4:5',
  '16:9',
  '9:16',
  '21:9',
  '4:1',
  '8:1',
  '1:4',
  '1:8',
];

export const IMAGE_ASPECT_CONFIG: Record<ImageAspectId, ImageAspectPreset> = {
  '1:1': { id: '1:1', label: '1:1', name: 'Square', w: 1, h: 1, group: 'square' },
  '5:4': { id: '5:4', label: '5:4', name: 'Large Format', w: 5, h: 4, group: 'square' },
  '4:5': { id: '4:5', label: '4:5', name: 'Social Portrait', w: 4, h: 5, group: 'tall' },
  '4:3': { id: '4:3', label: '4:3', name: 'Classic Screen', w: 4, h: 3, group: 'wide' },
  '3:4': { id: '3:4', label: '3:4', name: 'Classic Poster', w: 3, h: 4, group: 'tall' },
  '3:2': { id: '3:2', label: '3:2', name: '35mm Photo', w: 3, h: 2, group: 'wide' },
  '2:3': { id: '2:3', label: '2:3', name: 'Vertical Photo', w: 2, h: 3, group: 'tall' },
  '16:9': { id: '16:9', label: '16:9', name: 'Widescreen HD', w: 16, h: 9, group: 'wide' },
  '9:16': { id: '9:16', label: '9:16', name: 'Mobile Story', w: 9, h: 16, group: 'tall' },
  '21:9': { id: '21:9', label: '21:9', name: 'CinemaScope', w: 21, h: 9, group: 'wide' },
  '4:1': { id: '4:1', label: '4:1', name: 'Ultrawide Banner', w: 4, h: 1, group: 'wide' },
  '8:1': { id: '8:1', label: '8:1', name: 'Extreme Strip', w: 8, h: 1, group: 'wide' },
  '1:4': { id: '1:4', label: '1:4', name: 'Ultratall Pillar', w: 1, h: 4, group: 'tall' },
  '1:8': { id: '1:8', label: '1:8', name: 'Skyscraper Scroll', w: 1, h: 8, group: 'tall' },
};

const roundEven = (n: number) => Math.max(64, Math.round(n / 2) * 2);

export function computeImageDimensions(
  resId: ImageResolutionId,
  aspectId: ImageAspectId
): { width: number; height: number; nativeSize: '1K' | '2K' | '4K' } {
  const res = IMAGE_RESOLUTION_CONFIG[resId] || IMAGE_RESOLUTION_CONFIG['1080p'];
  const asp = IMAGE_ASPECT_CONFIG[aspectId] || IMAGE_ASPECT_CONFIG['1:1'];
  const ratio = asp.w / asp.h;
  const maxCap = resId === '8k' ? 7680 : 4096;

  let width = 1024;
  let height = 1024;

  const pTargets: Partial<Record<ImageResolutionId, number>> = {
    '360p': 360,
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '1440p': 1440,
  };

  if (pTargets[resId]) {
    const baseShort = pTargets[resId]!;
    if (ratio >= 1) {
      height = baseShort;
      width = roundEven(baseShort * ratio);
    } else {
      width = baseShort;
      height = roundEven(baseShort / ratio);
    }
  } else if (resId === '2k') {
    const longTarget = 2048;
    if (ratio >= 1) {
      width = longTarget;
      height = roundEven(longTarget / ratio);
    } else {
      height = longTarget;
      width = roundEven(longTarget * ratio);
    }
  } else if (resId === '4k') {
    const longTarget = 3840;
    if (ratio >= 1) {
      width = longTarget;
      height = roundEven(longTarget / ratio);
    } else {
      height = longTarget;
      width = roundEven(longTarget * ratio);
    }
  } else if (resId === '8k') {
    const longTarget = 7680;
    if (ratio >= 1) {
      width = longTarget;
      height = roundEven(longTarget / ratio);
    } else {
      height = longTarget;
      width = roundEven(longTarget * ratio);
    }
  } else if (resId === 'ultrawide') {
    const wideBase = ratio >= 2 ? 3440 : 2560;
    width = wideBase;
    height = roundEven(wideBase / ratio);
  } else if (resId === 'ultratall') {
    const tallBase = ratio <= 0.5 ? 3440 : 2560;
    height = tallBase;
    width = roundEven(tallBase * ratio);
  }

  const longest = Math.max(width, height);
  if (longest > maxCap) {
    const scale = maxCap / longest;
    width = roundEven(width * scale);
    height = roundEven(height * scale);
  }

  return { width, height, nativeSize: res.nativeSize };
}

export interface CoderTierConfigItem {
  id: CoderTierId;
  badge: string;
  label: string;
  durationLabel: string;
  desc: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  passes: number;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  offlineTargetMs: number;
}

export const CODER_TIER_ORDER: CoderTierId[] = ['quick', 'deep', 'openworld'];

export const CODER_TIER_CONFIG: Record<CoderTierId, CoderTierConfigItem> = {
  quick: {
    id: 'quick',
    badge: '1 · ⚡ 1–2s',
    label: 'Quick Prototype (1–2s)',
    durationLabel: '1–2 seconds',
    desc: 'Instant fun 2D retro prototype (simple flat visuals, real gameplay) or quick update.',
    thinkingLevel: 'minimal',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: false,
    offlineTargetMs: 120,
  },
  deep: {
    id: 'deep',
    badge: '2 · 🎮 ~8–15s',
    label: 'Polished Game / Upgrade',
    durationLabel: '~8–15 seconds',
    desc: 'Fast Helium-powered build with crisp graphics, screen shake, particles, audio & waves.',
    thinkingLevel: 'medium',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 2200,
  },
  openworld: {
    id: 'openworld',
    badge: '3 · 🌍 30–60s',
    label: 'Full Open World (2-Pass)',
    durationLabel: '30–60 seconds',
    desc: 'High-thinking 2-pass build that checks & polishes a working open world with biomes, NPCs, quests & minimap.',
    thinkingLevel: 'high',
    passes: 2,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 6500,
  },
};

export interface EngineXTierConfigItem {
  id: EngineXTierId;
  badge: string;
  label: string;
  durationLabel: string;
  desc: string;
  thinkingLevel: 'medium' | 'high';
  passes: number;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  offlineTargetMs: number;
  readyLabel: string;
}

export const ENGINE_X_TIER_ORDER: EngineXTierId[] = ['slice', 'openworld_rpg', 'epic_saga'];

export const ENGINE_X_TIER_CONFIG: Record<EngineXTierId, EngineXTierConfigItem> = {
  slice: {
    id: 'slice',
    badge: '1 · 🧊 Fast 3D',
    label: '3D Vertical Slice',
    durationLabel: '~8–15 seconds',
    desc: 'AI designs your custom 3D world, companion, smart NPCs, enemies & quests, then compiles straight into our verified Canvas 3D engine (zero broken GUI).',
    thinkingLevel: 'medium',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 1800,
    readyLabel: '3D Vertical Slice playable & verified!',
  },
  openworld_rpg: {
    id: 'openworld_rpg',
    badge: '2 · 🗺️ 2-Pass',
    label: 'Open World RPG Ultra',
    durationLabel: '~18–30 seconds',
    desc: '2-pass AI World & Story Director + verified 4-biome Canvas 3D engine: roads, water, ally companion AI, squad tactics, cross-NPC memory, world map & save/load.',
    thinkingLevel: 'high',
    passes: 2,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 3200,
    readyLabel: 'Open World 3D RPG playable & verified!',
  },
  epic_saga: {
    id: 'epic_saga',
    badge: '3 · 👑 3-Pass',
    label: 'Epic World & Saga Ultra',
    durationLabel: '~30–55 seconds',
    desc: '3-pass AI Architect, Dialogue Writer & Balance Director compiled into the full 4-biome Canvas 3D engine with 3-phase boss, stealth, shrines, codex & 3 endings.',
    thinkingLevel: 'high',
    passes: 3,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 4600,
    readyLabel: 'Epic 3D Saga playable & verified!',
  },
};

export interface ModelCategoryTab {
  id: ModelCategoryId;
  label: string;
  shortLabel: string;
  desc: string;
}

export const MODEL_CATEGORY_TABS: ModelCategoryTab[] = [
  { id: 'chat', label: 'Chat Models', shortLabel: 'Chat', desc: 'Everyday Q&A, research, and fast answers' },
  { id: 'coding', label: 'Coding Models', shortLabel: 'Coding', desc: 'Apps, 2D games, heavy 3D worlds, AI & storylines' },
  { id: 'gaming', label: 'Gaming AI', shortLabel: 'Gaming', desc: 'Every video game ever online + full wikis, walkthroughs, lore & builds' },
  { id: 'image', label: 'Image Models', shortLabel: 'Images', desc: 'Still artwork (360p–8K) and animated GIFs' },
  { id: 'video', label: 'Video Models', shortLabel: 'Video', desc: 'AI videos (5s–5m) with GIF-matching modes, 4K/8K & Phone/PC presets' },
  { id: 'audio', label: 'Audio Models', shortLabel: 'Audio', desc: 'Compose 5s–2h audio tracks with Standard, Studio HD & Master Hi-Fi DSP quality' },
];

export interface AIModelEntry {
  id: string;
  category: ModelCategoryId;
  label: string;
  shortLabel: string;
  icon: string;
  desc: string;
  badge?: string;
  accent?: 'default' | 'coder' | 'enginex' | 'gaming' | 'imager' | 'video' | 'audio' | 'ultra' | 'gifultra';
}

export const AI_MODEL_CATALOG: AIModelEntry[] = [
  {
    id: 'gemini-helium',
    category: 'chat',
    label: 'Helium 4 Genius (100x Deep Think)',
    shortLabel: 'Helium Genius',
    icon: '🧠',
    desc: 'Flagship high-thinking reasoning model with smart live Google Search & 2-pass logic, math, and code self-verification.',
    badge: 'Genius 100x',
    accent: 'ultra',
  },
  {
    id: ULTRA_MODEL_ID,
    category: 'chat',
    label: '2.4 Ultra (All Databases & Web)',
    shortLabel: '2.4 Ultra',
    icon: '🌐',
    desc: 'Sweeps up to 60 major public websites, encyclopedias, journals, code registries, archives, laws & live web search into one cited report.',
    badge: '60 Sources',
    accent: 'ultra',
  },
  {
    id: 'gemini-3.5-flash-lite',
    category: 'chat',
    label: 'Gemini 3.5 Flash Lite (1–2s)',
    shortLabel: 'Fast',
    icon: '✨',
    desc: 'Lowest latency for everyday questions, follow-ups, and summaries.',
    badge: '1–2s',
    accent: 'default',
  },
  {
    id: 'gemini-3-flash-preview',
    category: 'chat',
    label: 'Gemini 3 Flash (Smart)',
    shortLabel: 'Flash',
    icon: '⚡',
    desc: 'Balanced reasoning and crisp structured answers for harder questions.',
    badge: 'Smart',
    accent: 'default',
  },
  {
    id: 'gemini-4-hydrogen',
    category: 'chat',
    label: 'Gemini 4 Hydrogen',
    shortLabel: 'Hydrogen',
    icon: '💠',
    desc: 'Deep synthesis for longer explanations, comparisons, and analysis.',
    badge: 'Deep',
    accent: 'default',
  },
  {
    id: CODING_MODEL_ID,
    category: 'coding',
    label: 'DDG Code 27 (Coding Pro)',
    shortLabel: 'Code 27',
    icon: '🧑‍💻',
    desc: 'General coding, debugging, Python/TS/SQL, web tools, and fast 2D arcade prototypes.',
    badge: 'General & 2D',
    accent: 'coder',
  },
  {
    id: ENGINE_X_MODEL_ID,
    category: 'coding',
    label: 'DDG Engine X Ultra (3D Worlds & AI)',
    shortLabel: 'Engine X',
    icon: '🧊',
    desc: 'Flagship multi-pass 3D studio with near-plane clipping, articulated rigs, companion & tactical squad AI, 3-phase bosses, cross-NPC memory, 3 endings & JS auto-repair.',
    badge: 'Ultra 3D',
    accent: 'enginex',
  },
  {
    id: GAMING_MODEL_ID,
    category: 'gaming',
    label: 'DDG Gaming AI (All Games & Wikis)',
    shortLabel: 'Gaming AI',
    icon: '🎮',
    desc: 'Encyclopedia & guide for every video game ever released online — sweeps Wikipedia, Fandom, Wiki.gg, PCGamingWiki, Steam, Speedrun.com & live Google Search wikis.',
    badge: 'All Wikis',
    accent: 'gaming',
  },
  {
    id: IMAGE_MODEL_ID,
    category: 'image',
    label: 'DDG Image 27 (Studio)',
    shortLabel: 'Image 27',
    icon: '🎨',
    desc: 'Generate still images (360p–8K) and 24 fps animated GIF loops with art-direction passes.',
    badge: 'Studio',
    accent: 'imager',
  },
  {
    id: GIF_ULTRA_MODEL_ID,
    category: 'image',
    label: 'GIF Ultra 1080p (Extreme Quality)',
    shortLabel: 'GIF Ultra',
    icon: '🎞️',
    desc: 'GIF-only studio for 1080p Phone (9:16) & PC (16:9), 0.5s–20s loops, 24–120 fps, multi-layer AI motion & high-bit dithering.',
    badge: '1080p GIF',
    accent: 'gifultra',
  },
  {
    id: VIDEO_MODEL_ID,
    category: 'video',
    label: 'DDG Video 27 (Cinema)',
    shortLabel: 'Video 27',
    icon: '🎬',
    desc: 'Create 5s–5m multi-scene videos with Fast 720p, HD 1440p, or Big Project 4K/8K, Phone/PC framing, ambient audio, captions & WebM export.',
    badge: '5s–5m',
    accent: 'video',
  },
  {
    id: AUDIO_MODEL_ID,
    category: 'audio',
    label: 'DDG Audio 27 (Studio)',
    shortLabel: 'Audio 27',
    icon: '🎧',
    desc: 'Create 5s–2h music, ambient soundscapes, sleep drones & podcast beds with 44.1/48/96 kHz quality tiers, Spatial 3D, reverb, bass warmth & WAV/WebM export.',
    badge: '5s–2h',
    accent: 'audio',
  },
];

export const AI_MODEL_OPTIONS: Array<[string, string]> = AI_MODEL_CATALOG.map((m) => [m.id, `${m.icon} ${m.label}`]);

export function getModelEntry(modelId: string): AIModelEntry {
  return AI_MODEL_CATALOG.find((m) => m.id === modelId) || AI_MODEL_CATALOG[0];
}

export function getModelsByCategory(cat: ModelCategoryId): AIModelEntry[] {
  return AI_MODEL_CATALOG.filter((m) => m.category === cat);
}

export interface DepthConfigItem {
  label: string;
  version: string;
  isBlitz: boolean;
  isAstro: boolean;
  warnUnchecked: boolean;
  maxSources: number;
  maxPassages: number;
  targetMs?: number;
  noAbort?: boolean;
}

export const AI_DEPTH_CONFIG: Record<string, DepthConfigItem> = {
  blitz: { label: '⚡ 2.0 Blitz', version: '2.0', isBlitz: true, isAstro: false, warnUnchecked: false, maxSources: 4, maxPassages: 4 },
  quick: { label: 'Quick 1.0', version: '1.0', isBlitz: false, isAstro: false, warnUnchecked: true, maxSources: 2, maxPassages: 2 },
  medium: { label: 'Medium 1.2', version: '1.2', isBlitz: false, isAstro: false, warnUnchecked: false, maxSources: 5, maxPassages: 5 },
  full: { label: 'Long & Full', version: '2.0', isBlitz: false, isAstro: false, warnUnchecked: false, maxSources: 8, maxPassages: 8 },
  astro: { label: '🚀 2.1 Astro', version: '2.1', isBlitz: false, isAstro: true, warnUnchecked: false, maxSources: 16, maxPassages: 12, targetMs: 10000, noAbort: true },
  ultra: { label: '🌐 2.4 Ultra', version: '2.4', isBlitz: false, isAstro: false, warnUnchecked: false, maxSources: 60, maxPassages: 24, targetMs: 25000, noAbort: true },
};

export const AI_DEPTH_OPTIONS = Object.entries(AI_DEPTH_CONFIG).map(([k, v]) => [k, v.label] as [string, string]);
export const ASTRO_TARGET_MS = 10000;
export const ASTRO_DEPTH_KEYS = ['blitz', 'quick', 'medium', 'full', 'astro', 'ultra'];
export const QUICK_WARNING_TEXT = 'Quick 1.0 mode skips extra fact-checks. Switch to Blitz 2.0 or Medium 1.2 for verified answers.';

export const COUNTRIES: Record<string, [string, string, string, string]> = {
  france: ['Paris', 'Euro', 'French', '~68M'],
  japan: ['Tokyo', 'Yen', 'Japanese', '~124M'],
  germany: ['Berlin', 'Euro', 'German', '~84M'],
  italy: ['Rome', 'Euro', 'Italian', '~59M'],
  spain: ['Madrid', 'Euro', 'Spanish', '~48M'],
  uk: ['London', 'Pound Sterling', 'English', '~68M'],
  'united kingdom': ['London', 'Pound Sterling', 'English', '~68M'],
  canada: ['Ottawa', 'Canadian Dollar', 'English & French', '~40M'],
  usa: ['Washington, D.C.', 'US Dollar', 'English', '~335M'],
  'united states': ['Washington, D.C.', 'US Dollar', 'English', '~335M'],
  mexico: ['Mexico City', 'Mexican Peso', 'Spanish', '~129M'],
  brazil: ['Brasília', 'Brazilian Real', 'Portuguese', '~216M'],
  china: ['Beijing', 'Yuan', 'Mandarin', '~1.4B'],
  india: ['New Delhi', 'Indian Rupee', 'Hindi & English', '~1.43B'],
  australia: ['Canberra', 'Australian Dollar', 'English', '~26M'],
  egypt: ['Cairo', 'Egyptian Pound', 'Arabic', '~112M'],
  korea: ['Seoul', 'South Korean Won', 'Korean', '~52M'],
  'south korea': ['Seoul', 'South Korean Won', 'Korean', '~52M'],
  russia: ['Moscow', 'Ruble', 'Russian', '~144M'],
  turkey: ['Ankara', 'Turkish Lira', 'Turkish', '~85M'],
  greece: ['Athens', 'Euro', 'Greek', '~10.4M'],
  portugal: ['Lisbon', 'Euro', 'Portuguese', '~10.4M'],
  ireland: ['Dublin', 'Euro', 'English & Irish', '~5.3M'],
  norway: ['Oslo', 'Norwegian Krone', 'Norwegian', '~5.5M'],
  sweden: ['Stockholm', 'Swedish Krona', 'Swedish', '~10.5M'],
  switzerland: ['Bern', 'Swiss Franc', 'German/French/Italian', '~8.9M'],
  netherlands: ['Amsterdam', 'Euro', 'Dutch', '~17.9M'],
  poland: ['Warsaw', 'Złoty', 'Polish', '~38M'],
  argentina: ['Buenos Aires', 'Argentine Peso', 'Spanish', '~46M'],
  'south africa': ['Pretoria', 'Rand', '11+ official', '~60M'],
  thailand: ['Bangkok', 'Baht', 'Thai', '~71M'],
  vietnam: ['Hanoi', 'Dong', 'Vietnamese', '~99M'],
  indonesia: ['Jakarta', 'Rupiah', 'Indonesian', '~277M'],
  philippines: ['Manila', 'Peso', 'Filipino & English', '~117M'],
  'new zealand': ['Wellington', 'NZ Dollar', 'English & Māori', '~5.2M'],
};

export const US_STATES: Record<string, string> = {
  alabama: 'Montgomery', alaska: 'Juneau', arizona: 'Phoenix', arkansas: 'Little Rock', california: 'Sacramento', colorado: 'Denver',
  connecticut: 'Hartford', delaware: 'Dover', florida: 'Tallahassee', georgia: 'Atlanta', hawaii: 'Honolulu', idaho: 'Boise',
  illinois: 'Springfield', indiana: 'Indianapolis', iowa: 'Des Moines', kansas: 'Topeka', kentucky: 'Frankfort', louisiana: 'Baton Rouge',
  maine: 'Augusta', maryland: 'Annapolis', massachusetts: 'Boston', michigan: 'Lansing', minnesota: 'Saint Paul', mississippi: 'Jackson',
  missouri: 'Jefferson City', montana: 'Helena', nebraska: 'Lincoln', nevada: 'Carson City', 'new hampshire': 'Concord',
  'new jersey': 'Trenton', 'new mexico': 'Santa Fe', 'new york': 'Albany', 'north carolina': 'Raleigh', 'north dakota': 'Bismarck',
  ohio: 'Columbus', oklahoma: 'Oklahoma City', oregon: 'Salem', pennsylvania: 'Harrisburg', 'rhode island': 'Providence',
  'south carolina': 'Columbia', 'south dakota': 'Pierre', tennessee: 'Nashville', texas: 'Austin', utah: 'Salt Lake City',
  vermont: 'Montpelier', virginia: 'Richmond', washington: 'Olympia', 'west virginia': 'Charleston', wisconsin: 'Madison', wyoming: 'Cheyenne',
};

export const ELEMENTS: Array<[number, string, string, string, string]> = [
  [1, 'H', 'Hydrogen', '1.008', 'Nonmetal'], [2, 'He', 'Helium', '4.0026', 'Noble Gas'], [6, 'C', 'Carbon', '12.011', 'Nonmetal'],
  [7, 'N', 'Nitrogen', '14.007', 'Nonmetal'], [8, 'O', 'Oxygen', '15.999', 'Nonmetal'], [10, 'Ne', 'Neon', '20.180', 'Noble Gas'],
  [11, 'Na', 'Sodium', '22.990', 'Alkali Metal'], [12, 'Mg', 'Magnesium', '24.305', 'Alkaline Earth'], [13, 'Al', 'Aluminum', '26.982', 'Post-transition'],
  [14, 'Si', 'Silicon', '28.085', 'Metalloid'], [16, 'S', 'Sulfur', '32.06', 'Nonmetal'], [17, 'Cl', 'Chlorine', '35.45', 'Halogen'],
  [19, 'K', 'Potassium', '39.098', 'Alkali Metal'], [20, 'Ca', 'Calcium', '40.078', 'Alkaline Earth'], [26, 'Fe', 'Iron', '55.845', 'Transition Metal'],
  [29, 'Cu', 'Copper', '63.546', 'Transition Metal'], [30, 'Zn', 'Zinc', '65.38', 'Transition Metal'], [47, 'Ag', 'Silver', '107.87', 'Transition Metal'],
  [79, 'Au', 'Gold', '196.97', 'Transition Metal'], [80, 'Hg', 'Mercury', '200.59', 'Transition Metal'], [82, 'Pb', 'Lead', '207.2', 'Post-transition'],
  [92, 'U', 'Uranium', '238.03', 'Actinide'], [118, 'Og', 'Oganesson', '294', 'Noble Gas'],
];

export const PLANETS: Record<string, string> = {
  mercury: 'Smallest planet & closest to the Sun. ~88-day orbit, no moons.',
  venus: 'Hottest planet (~867°F / 464°C) due to thick CO₂ atmosphere; rotates backwards.',
  earth: 'Our home planet; 71% water, 1 moon, 365.25-day orbit.',
  mars: 'The Red Planet; iron oxide dust, Olympus Mons (tallest volcano), 2 moons (Phobos & Deimos).',
  jupiter: 'Largest planet; gas giant with the Great Red Spot and 95+ moons.',
  saturn: 'Gas giant famous for bright icy rings; 140+ moons including Titan.',
  uranus: 'Ice giant tilted ~98° on its side; pale cyan from methane.',
  neptune: 'Farthest major planet; deep blue ice giant with supersonic winds.',
  pluto: 'Dwarf planet in the Kuiper Belt with heart-shaped Tombaugh Regio.',
};

export const HTTP_CODES: Record<string, string> = {
  200: 'OK — Request succeeded.', 301: 'Moved Permanently.', 304: 'Not Modified (cached).',
  400: 'Bad Request — Invalid syntax.', 401: 'Unauthorized — Auth required.', 403: 'Forbidden — Access denied.',
  404: 'Not Found — Resource missing.', 429: 'Too Many Requests — Rate limit hit.', 500: 'Internal Server Error.', 503: 'Service Unavailable.',
};

export const WORLD_ZONES: Record<string, string> = {
  tokyo: 'Asia/Tokyo', london: 'Europe/London', paris: 'Europe/Paris', 'new york': 'America/New_York', nyc: 'America/New_York',
  'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', chicago: 'America/Chicago', 'st louis': 'America/Chicago',
  'sunset hills': 'America/Chicago', sydney: 'Australia/Sydney', berlin: 'Europe/Berlin', dubai: 'Asia/Dubai', singapore: 'Asia/Singapore',
};

export interface RecOption {
  name: string;
  reason: string;
  tags: string;
  wikiTitle?: string;
}

export interface CuratedRec {
  key: string;
  title: string;
  pattern: RegExp;
  exclude?: RegExp;
  wikiRef: string;
  wikiRefTitle: string;
  intro: string;
  defaultPickIndex: number;
  simpleAnalogy: string;
  options: RecOption[];
}

export const CURATED_RECS: CuratedRec[] = [
  {
    key: 'video games',
    title: 'best video games',
    pattern: /\b(video\s*games?|games?|gaming)\b/i,
    exclude: /\b(board\s*games?|card\s*games?|video\s*game\s*consoles?|olympic\s*games?|hunger\s*games?|game\s*of\s*thrones|squid\s*game)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/List_of_video_games_considered_the_best',
    wikiRefTitle: 'Wikipedia: Games Considered the Best',
    intro: 'There is no single official winner because it depends on what genre you enjoy, but the top consensus picks are:',
    defaultPickIndex: 0,
    simpleAnalogy: 'Think of games like snacks: **Breath of the Wild** is a giant mix where you can try anything, **Minecraft** is a box of infinite LEGO bricks, and **Red Dead Redemption 2** is like playing inside an awesome movie.',
    options: [
      { name: 'The Legend of Zelda: Breath of the Wild', reason: 'unmatched open-world exploration, physics puzzles, and freedom', tags: 'switch nintendo singleplayer adventure open world exploration kids cozy fantasy', wikiTitle: 'The Legend of Zelda: Breath of the Wild' },
      { name: 'Minecraft', reason: 'endless sandbox creativity, survival, mods, and playing with friends', tags: 'pc console mobile switch ps5 xbox multiplayer coop friends kids creative building sandbox indie', wikiTitle: 'Minecraft' },
      { name: 'Red Dead Redemption 2', reason: 'one of the best stories and most lifelike open worlds ever built', tags: 'pc ps5 xbox console story realistic open world western singleplayer action', wikiTitle: 'Red Dead Redemption 2' },
      { name: 'Elden Ring', reason: 'massive dark-fantasy world with rewarding action-RPG combat and bosses', tags: 'pc ps5 xbox hard rpg action fantasy combat bosses singleplayer', wikiTitle: 'Elden Ring' },
      { name: "Baldur's Gate 3", reason: 'deep player choice, unforgettable characters, and co-op story RPG gameplay', tags: 'pc ps5 xbox rpg story coop multiplayer strategy fantasy', wikiTitle: "Baldur's Gate 3" },
    ],
  },
  {
    key: 'movies',
    title: 'best movies',
    pattern: /\b(movies?|films?|cinema)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/List_of_films_considered_the_best',
    wikiRefTitle: 'Wikipedia: Films Considered the Best',
    intro: "Critics and audiences don't agree on just one, so here are the highest-rated consensus picks:",
    defaultPickIndex: 0,
    simpleAnalogy: 'Each movie nails a different mood: **The Shawshank Redemption** feels hopeful, **The Dark Knight** delivers nonstop excitement, and **Spirited Away** feels like stepping into a vivid dream.',
    options: [
      { name: 'The Shawshank Redemption', reason: 'widely ranked #1 by viewers for its unforgettable story about hope and friendship', tags: 'drama classic hopeful emotional', wikiTitle: 'The Shawshank Redemption' },
      { name: 'The Godfather', reason: 'landmark crime drama with iconic acting and directing', tags: 'crime classic drama mafia', wikiTitle: 'The Godfather' },
      { name: 'The Dark Knight', reason: 'gripping superhero thriller featuring a legendary Joker performance', tags: 'action superhero thriller batman', wikiTitle: 'The Dark Knight' },
      { name: 'Spirited Away', reason: 'breathtaking animated fantasy adventure from Studio Ghibli', tags: 'animated anime fantasy kids family adventure', wikiTitle: 'Spirited Away' },
      { name: 'Interstellar', reason: 'epic sci-fi adventure mixing real physics, visuals, and emotion', tags: 'scifi sci-fi space adventure drama', wikiTitle: 'Interstellar (film)' },
    ],
  },
  {
    key: 'programming languages',
    title: 'best programming languages',
    pattern: /\b(programming\s*languages?|coding\s*languages?|languages?\s+to\s+learn|language\s+for\s+coding)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/Programming_language',
    wikiRefTitle: 'Wikipedia: Programming Languages',
    intro: 'The best language depends on what you want to build — here are the top picks:',
    defaultPickIndex: 0,
    simpleAnalogy: 'Think of coding languages like tools: **Python** is a Swiss Army knife for beginners and AI, **JavaScript** builds websites, and **C++ / Rust** are race-car engines for raw speed.',
    options: [
      { name: 'Python', reason: 'easiest to learn with huge ecosystems for AI, data science, automation, and web backends', tags: 'beginners beginner easy ai data science ml automation school web backend scripting', wikiTitle: 'Python (programming language)' },
      { name: 'JavaScript', reason: 'runs everywhere on the web — essential for interactive websites, web apps, and Node backends', tags: 'web frontend backend websites apps beginners browser node', wikiTitle: 'JavaScript' },
      { name: 'TypeScript', reason: 'adds type safety on top of JavaScript for large, maintainable web applications', tags: 'web frontend backend scalable safe apps enterprise', wikiTitle: 'TypeScript' },
      { name: 'Rust', reason: 'memory-safe systems language built for maximum speed and reliability', tags: 'fast performance systems engines cli backend hard', wikiTitle: 'Rust (programming language)' },
      { name: 'Swift', reason: 'clean, modern language for building iPhone, iPad, and macOS apps', tags: 'apple ios ipad macos mobile apps beginners', wikiTitle: 'Swift (programming language)' },
    ],
  },
];

export const _STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might',
  'what', 'whats', 'who', 'whos', 'where', 'wheres', 'when', 'why', 'how', 'which', 'that', 'this', 'these', 'those', 'it', 'its',
  'they', 'their', 'them', 'you', 'your', 'me', 'my', 'mine', 'we', 'our', 'us', 'about', 'into', 'over', 'after', 'tell', 'give',
  'show', 'find', 'search', 'explain', 'describe', 'define', 'list', 'best', 'top', 'good', 'great', 'most', 'more', 'very', 'really',
  'some', 'any', 'much', 'many', 'just', 'like', 'know', 'want', 'need', 'please', 'vs', 'versus',
]);

export const AIC_README_URL = 'https://raw.githubusercontent.com/Z-X-X-Z/AI-Catalog/main/README.md';

export interface CatalogTool {
  name: string;
  url: string;
  desc: string;
  category: string;
  price: string;
  isNew: boolean;
}

export const AIC_FALLBACK: CatalogTool[] = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/', desc: 'General conversational assistant, coding, writing, and study help.', category: 'Chatbots', price: 'freemium', isNew: false },
  { name: 'Claude', url: 'https://claude.ai/', desc: 'Thoughtful assistant known for long-context writing and coding.', category: 'Chatbots', price: 'freemium', isNew: false },
  { name: 'Gemini', url: 'https://gemini.google.com/', desc: 'Google multimodal assistant with search, coding, and reasoning.', category: 'Chatbots', price: 'freemium', isNew: true },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', desc: 'Real-time AI answer engine with inline source citations.', category: 'Search', price: 'freemium', isNew: false },
  { name: 'DuckDuckGo AI', url: 'https://duckduckgo.com/aichat', desc: 'Private multi-model AI chat with zero tracking.', category: 'Search', price: 'free', isNew: false },
  { name: 'NotebookLM', url: 'https://notebooklm.google/', desc: 'Source-grounded study and research notebooks.', category: 'Productivity', price: 'free', isNew: true },
  { name: 'Cursor', url: 'https://cursor.com/', desc: 'AI-native code editor built for rapid software iteration.', category: 'Coding', price: 'freemium', isNew: false },
  { name: 'v0', url: 'https://v0.dev/', desc: 'Generate clean UI components from natural language prompts.', category: 'Coding', price: 'freemium', isNew: false },
];

export const AIC_AVATAR_GRADS = [
  'linear-gradient(135deg,#0ea5e9,#6366f1)',
  'linear-gradient(135deg,#f97316,#ec4899)',
  'linear-gradient(135deg,#10b981,#0ea5e9)',
  'linear-gradient(135deg,#a855f7,#ec4899)',
];

export const EDU_PHRASE_RULES = [
  { re: /\bin today['’]s fast[- ]paced world,?\s*/gi, replace: '', label: 'Cliché opener', note: 'Start directly with your topic or hook.' },
  { re: /\bin today['’]s ever[- ]evolving (?:world|landscape),?\s*/gi, replace: '', label: 'Cliché opener', note: 'Replace vague intro phrasing with a concrete detail.' },
  { re: /\bit is (?:important|worth|crucial|essential) to (?:note|remember) that\s+/gi, replace: '', label: 'Wordy filler', note: 'Cut lead-in fluff and state the point directly.' },
  { re: /\bneedless to say,?\s*/gi, replace: '', label: 'Filler', note: 'State the claim without saying it is obvious.' },
  { re: /\bin conclusion,?\s*it is clear that\s+/gi, replace: 'Overall, ', label: 'Formulaic wrap-up', note: 'Summarize your actual argument in fresh words.' },
  { re: /\bin summary,?\s*/gi, replace: 'Overall, ', label: 'Repetitive transition', note: 'Try tying back directly to your thesis.' },
  { re: /\bfurthermore,?\s*/gi, replace: 'Also, ', label: 'Stiff transition', note: 'Simple transitions read more naturally.' },
  { re: /\bmoreover,?\s*/gi, replace: 'Also, ', label: 'Stiff transition', note: 'Consider linking ideas with a specific phrase instead.' },
  { re: /\badditionally,?\s*/gi, replace: 'Next, ', label: 'Stiff transition', note: 'Show how the new point connects to the last one.' },
  { re: /\bconsequently,?\s*/gi, replace: 'As a result, ', label: 'Stiff transition', note: 'Clear cause-and-effect reads more smoothly.' },
  { re: /\bdelve(?:s|d)? into\b/gi, replace: 'explore', label: 'Overused buzzword', note: 'Swap for a simpler action verb.' },
  { re: /\bembark(?:s|ed|ing)? on a journey\b/gi, replace: 'begin', label: 'Cliché metaphor', note: 'Say what actually happens.' },
  { re: /\ba rich tapestry of\b/gi, replace: 'a mix of', label: 'Cliché metaphor', note: 'Be concrete about what is included.' },
  { re: /\btapestry of\b/gi, replace: 'mix of', label: 'Cliché metaphor', note: 'Name the actual parts instead.' },
  { re: /\ba testament to\b/gi, replace: 'evidence of', label: 'Cliché phrase', note: 'Point straight to the evidence.' },
  { re: /\bplays a (?:pivotal|crucial|vital) role in\b/gi, replace: 'shapes', label: 'Overused phrase', note: 'Say specifically how it matters.' },
  { re: /\bstands as a beacon of\b/gi, replace: 'represents', label: 'Cliché metaphor', note: 'Use a grounded description.' },
  { re: /\butilize(?:s|d)?\b/gi, replace: 'use', label: 'Inflated diction', note: '"Use" is cleaner and stronger than "utilize".' },
  { re: /\butilizing\b/gi, replace: 'using', label: 'Inflated diction', note: '"Using" reads more naturally.' },
  { re: /\bfacilitate(?:s|d)?\b/gi, replace: 'help', label: 'Inflated diction', note: 'Plain verbs keep essays crisp.' },
  { re: /\bcommence(?:s|d)?\b/gi, replace: 'start', label: 'Inflated diction', note: 'Everyday phrasing works better in most essays.' },
  { re: /\bmultifaceted\b/gi, replace: 'complex', label: 'Buzzword', note: 'Better yet, name the specific sides of the issue.' },
  { re: /\ba (?:myriad|plethora) of\b/gi, replace: 'many', label: 'Inflated diction', note: 'Give an exact number if you have one.' },
  { re: /\bgame[- ]changer\b/gi, replace: 'major shift', label: 'Buzzword', note: 'Explain what changed and why it matters.' },
  { re: /\bunlock(?:ing)? the (?:full )?potential of\b/gi, replace: 'improve', label: 'Buzzword', note: 'Be specific about the outcome.' },
  { re: /\bin the realm of\b/gi, replace: 'in', label: 'Wordy phrase', note: 'Trim unnecessary prepositions.' },
  { re: /\bserves as a\b/gi, replace: 'is a', label: 'Wordy verb', note: 'Active, direct verbs read better.' },
  { re: /\bdue to the fact that\b/gi, replace: 'because', label: 'Wordy phrase', note: 'Replace 5 words with 1.' },
  { re: /\bin order to\b/gi, replace: 'to', label: 'Wordy phrase', note: 'Tighten sentence flow.' },
  { re: /\bat this point in time\b/gi, replace: 'now', label: 'Wordy phrase', note: 'Use "now" or a real date.' },
  { re: /\bhas the ability to\b/gi, replace: 'can', label: 'Wordy phrase', note: 'Shorter verbs sharpen arguments.' },
  { re: /\bvery unique\b/gi, replace: 'unique', label: 'Redundant modifier', note: '"Unique" already means one of a kind.' },
];

export const SKETCH_COLORS = ['#38bdf8', '#f8fafc', '#0f172a', '#fb7185', '#30d158', '#ffd60a', '#a855f7', '#de5833'];

export const TRACKS = [
  { name: 'Golden Hour Chill', notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63] },
  { name: 'Sunset Synth', notes: [220.0, 261.63, 329.63, 440.0, 329.63, 293.66] },
];
