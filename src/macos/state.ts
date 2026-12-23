import {
  AIC_FALLBACK,
  AI_DEPTH_CONFIG,
  AI_MODEL_OPTIONS,
  CODING_MODEL_ID,
  ENGINE_X_MODEL_ID,
  EngineXTierId,
  CatalogTool,
  GifBigResId,
  GifPresetId,
  GifTierId,
  IMAGE_MODEL_ID,
  VIDEO_MODEL_ID,
  AUDIO_MODEL_ID,
  AudioChannelId,
  AudioFormatId,
  AudioStyleId,
  AudioTierId,
  ImageAspectId,
  ImageOutputKind,
  ImageResolutionId,
  ImageTierId,
  VideoBigResId,
  VideoPresetId,
  VideoTierId,
  MAX_STORED_CODE_CHARS,
  RecOption,
  ULTRA_MODEL_ID,
  UltraDepthId,
  UltraDomainId,
  GIF_ULTRA_MODEL_ID,
  GAMING_MODEL_ID,
  GifUltraDitherId,
  GifUltraFormatId,
  GifUltraFps,
  GifUltraLoopMode,
  GifUltraPaletteId,
} from './constants';
import { uid } from './utils';

export interface AISource {
  title: string;
  uri: string;
}

export interface AIStats {
  depth?: string;
  depthLabel?: string;
  version?: string;
  isAstro?: boolean;
  indexesChecked?: number;
  indexesSucceeded?: number;
  indexedMatches?: number;
  sourcesCount?: number;
  elapsedMs?: number;
  ttfpMs?: number;
  targetMs?: number;
  noAbort?: boolean;
  cacheHit?: boolean;
  verified?: boolean;
  thinkingLevel?: string;
}

export interface ConvMemory {
  facts: Record<string, string>;
  likes: string[];
  rememberedNotes: string[];
  topics: string[];
  activeTopic: string;
  lastAspect: string;
  lastUserQuery: string;
  lastAnswer: string;
  lastOptions: RecOption[];
  lastPick: string;
  lastPickIndex: number;
  lastRecKey: string;
  lastCode?: string;
  lastCodeLang?: string;
}

export interface GeneratedImageItem {
  id: string;
  dataUrl: string;
  svg?: string;
  mimeType: string;
  width: number;
  height: number;
  label: string;
  refinedPrompt?: string;
}

export interface GeneratedImageMeta {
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
  prompt: string;
  modelUsed: string;
  elapsedMs: number;
}

export type VideoBackdropKind =
  | 'city'
  | 'mountains'
  | 'ocean'
  | 'space'
  | 'forest'
  | 'castle'
  | 'desert'
  | 'neon'
  | 'abstract';

export type VideoParticleKind =
  | 'stars'
  | 'rain'
  | 'snow'
  | 'embers'
  | 'sakura'
  | 'dust'
  | 'fireflies'
  | 'sparkles';

export type VideoCameraKind =
  | 'pan-right'
  | 'pan-left'
  | 'zoom-in'
  | 'pull-back'
  | 'orbit'
  | 'drift';

export interface VideoSceneSpec {
  title: string;
  caption: string;
  backdrop: VideoBackdropKind;
  particles: VideoParticleKind;
  camera: VideoCameraKind;
  skyTop: [number, number, number];
  skyMid: [number, number, number];
  skyHor: [number, number, number];
  groundRgb: [number, number, number];
  accent: string;
  timeOfDay: number;
  chordHz: number;
  durationSec: number;
}

export type VideoResearchSourceCategory =
  | 'wiki'
  | 'web'
  | 'research'
  | 'community'
  | 'media';

export interface VideoResearchSource {
  title: string;
  url: string;
  domain: string;
  sourceIndex: string;
  category: VideoResearchSourceCategory;
  excerpt: string;
  status: 'read' | 'snippet';
}

export interface VideoResearchMeta {
  targetPages: number;
  totalCandidates: number;
  pagesAttempted: number;
  pagesRead: number;
  pagesSkipped: number;
  indexesHit: string[];
  elapsedMs: number;
  skippedEarly?: boolean;
  offlineFallback?: boolean;
  dossierSummary: string;
  keyFacts: string[];
  visualCues: string[];
  sources: VideoResearchSource[];
}

export interface GeneratedVideoMeta {
  videoTier: VideoTierId;
  videoBigRes?: VideoBigResId;
  videoPreset: VideoPresetId;
  durationSec: number;
  aspectRatio: '9:16' | '16:9';
  width: number;
  height: number;
  resLabel: string;
  title: string;
  subtitle: string;
  prompt: string;
  modelUsed: string;
  elapsedMs: number;
  scenes: VideoSceneSpec[];
  aiDirected?: boolean;
  researchMeta?: VideoResearchMeta;
}

export interface AudioChapterSpec {
  title: string;
  description: string;
  startSec: number;
  endSec: number;
  rootMidi: number;
  scale: 'minor' | 'major' | 'pentatonic' | 'dorian' | 'lydian' | 'phrygian';
  energy: number; // 0.15 - 1.0
  tempoBpm: number;
  texture: 'pad' | 'arp' | 'keys' | 'drone' | 'rain' | 'surf' | 'wind' | 'pulse' | 'strings';
  accentColor: string;
}

export interface GeneratedAudioMeta {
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
  title: string;
  subtitle: string;
  prompt: string;
  modelUsed: string;
  elapsedMs: number;
  chapters: AudioChapterSpec[];
  aiComposed?: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  topic?: string;
  sources?: AISource[];
  engineLabel?: string;
  stats?: AIStats | null;
  warnUnchecked?: boolean;
  queryForDepth?: string;
  depthKey?: string;
  coderTier?: import('./constants').CoderTierId;
  engineXTier?: EngineXTierId;
  imageTier?: ImageTierId;
  images?: GeneratedImageItem[];
  imageMeta?: GeneratedImageMeta;
  videoMeta?: GeneratedVideoMeta;
  audioMeta?: GeneratedAudioMeta;
  ultraMeta?: UltraSearchMeta;
  gifUltraMeta?: GifUltraMeta;
  selectedImageIdx?: number;
  isError?: boolean;
  isInstant?: boolean;
  pending?: boolean;
  interim?: boolean;
  progress?: string;
  _progEl?: HTMLElement;
  _onPercent?: (pct: number, stage?: string) => void;
}

export interface UltraResultItem {
  citeId: number;
  title: string;
  url: string;
  domainHost: string;
  snippet: string;
  source: string;
  sourceId: string;
  domain: UltraDomainId;
  meta: string[];
  thumb?: string;
  doi?: string;
}

export interface UltraSourceStatus {
  id: string;
  name: string;
  domain: UltraDomainId;
  state: 'pending' | 'done' | 'empty' | 'unavailable';
  count: number;
  elapsedMs: number;
}

export interface UltraSearchMeta {
  query: string;
  depth: UltraDepthId;
  totalSources: number;
  succeededSources: number;
  totalItems: number;
  elapsedMs: number;
  model: string;
  reportText: string;
  sources: UltraSourceStatus[];
  items: UltraResultItem[];
  done?: boolean;
  aborted?: boolean;
  error?: string;
}

export type GifUltraArchetype =
  | 'neon_city'
  | 'bridge_ocean'
  | 'jellyfish_deep'
  | 'aurora_lake'
  | 'cabin_snow'
  | 'cosmos_planet'
  | 'mountain_waterfall'
  | 'desert_sunset'
  | 'sakura_temple'
  | 'lantern_sky'
  | 'cyber_prism'
  | 'fire_phoenix';

export interface GifUltraSceneSpec {
  title: string;
  mood: string;
  archetype: GifUltraArchetype;
  seed: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  groundColor: string;
  waterColor: string;
  accentPrimary: string;
  accentSecondary: string;
  glowColor: string;
  particleColor: string;
  particleKind: 'rain' | 'snow' | 'embers' | 'fireflies' | 'sakura' | 'plankton' | 'stars' | 'sparks' | 'steam';
  particleCount: number;
  cameraMove: 'drift' | 'zoom_breathe' | 'pan_sway' | 'orbit' | 'tilt_rise';
  cameraStrength: number;
  lightingRays: boolean;
  waterReflection: boolean;
  bloomIntensity: number;
  filmGrain: number;
  vignette: number;
  speedMultiplier: number;
  fogDensity: number;
  directorNote: string;
  layerHints: string[];
  modelUsed: string;
  aiDirected: boolean;
}

export interface GifUltraMeta {
  prompt: string;
  format: GifUltraFormatId;
  width: number;
  height: number;
  durationSec: number;
  fps: GifUltraFps;
  dither: GifUltraDitherId;
  palette: GifUltraPaletteId;
  loopMode: GifUltraLoopMode;
  seamlessLoop: boolean;
  status: 'directing' | 'rendering' | 'encoding' | 'ready' | 'error' | 'cancelled';
  stageLabel: string;
  progress: number;
  frameCount: number;
  renderedFrames: number;
  fileSizeBytes: number;
  effectiveGifFps: number;
  elapsedMs: number;
  scene: GifUltraSceneSpec | null;
  error?: string;
  hasRefImage?: boolean;
  gifUrl?: string;
  webmUrl?: string;
  posterUrl?: string;
}

export interface AssistFollowUp {
  user: string;
  reply: string;
  sources: AISource[];
  engineLabel: string;
  stats?: AIStats | null;
  warnUnchecked?: boolean;
  depthKey?: string;
}

export interface AssistCardSnapshot {
  latestText: string;
  sources: AISource[];
  engineLabel: string;
  stats?: AIStats | null;
  warnUnchecked: boolean;
  depthKey: string;
  followUps: AssistFollowUp[];
}

export interface DDGTab {
  id: string;
  url: string;
  title: string;
  stack: string[];
  idx: number;
  aiThread: ChatMessage[];
  aiLastTopic: string;
  aiResearchCorpus: unknown;
  aiMemory: ConvMemory;
  aiAssistCards: Record<string, AssistCardSnapshot>;
  aiWorkspaceTab?: 'chat' | 'gaming';
}

export interface VfsNode {
  type: 'dir' | 'file';
  name: string;
  children?: string[];
  content?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
}

export interface SketchPoint {
  x: number;
  y: number;
  p: number;
  tx: number;
  ty: number;
  type: string;
}

export interface SketchStroke {
  tool: 'pen' | 'marker' | 'eraser';
  color: string;
  size: number;
  pts: SketchPoint[];
}

export interface EduSource {
  title: string;
  url: string;
  snippet: string;
  author: string;
  year: string;
  kind: string;
  selected: boolean;
}

export const CONV_SESSION_DDG_KEY = 'gg27_session_ddg_tabs';
export const CONV_SESSION_MAI_KEY = 'gg27_session_mai';

export const settings = {
  theme: 'dark' as 'dark' | 'light',
  wallpaper: 'golden',
  glassBlur: 24,
  iconStyle: 'default',
  dockSize: 50,
  dockMag: true,
  showWidgets: true,
  touchMode: 'auto' as 'auto' | 'on' | 'off',
  pencilOnly: false,
  pencilSensitivity: 1.0,
  aiModel: 'gemini-helium',
  aiMode: 'auto' as 'auto' | 'web' | 'gemini',
  aiDepth: 'blitz',
  askDepthEachTime: false,
  aiStyle: 'concise',
  aiGrounding: true,
  aiDeepThink: true,
  ultraDepth: 'deep' as UltraDepthId,
};

export const serverAiState = {
  configured: false,
  checked: false,
};

export function normalizeDepthKey(k: unknown): string {
  return typeof k === 'string' && AI_DEPTH_CONFIG[k] ? k : 'blitz';
}

export function ddgDepthLabel(): string {
  return AI_DEPTH_CONFIG[normalizeDepthKey(settings.aiDepth)].label;
}

export function isCodingModelSelected(): boolean {
  return settings.aiModel === CODING_MODEL_ID;
}

export function isEngineXModelSelected(): boolean {
  return settings.aiModel === ENGINE_X_MODEL_ID;
}

export function isAnyCodingModelSelected(): boolean {
  return settings.aiModel === CODING_MODEL_ID || settings.aiModel === ENGINE_X_MODEL_ID;
}

export function isImageModelSelected(): boolean {
  return settings.aiModel === IMAGE_MODEL_ID;
}

export function isVideoModelSelected(): boolean {
  return settings.aiModel === VIDEO_MODEL_ID;
}

export function isAudioModelSelected(): boolean {
  return settings.aiModel === AUDIO_MODEL_ID;
}

export function isUltraModelSelected(): boolean {
  return settings.aiModel === ULTRA_MODEL_ID;
}

export function isGifUltraModelSelected(): boolean {
  return settings.aiModel === GIF_ULTRA_MODEL_ID;
}

export function isGamingModelSelected(): boolean {
  return settings.aiModel === GAMING_MODEL_ID;
}

export function ddgModelLabel(modelId = settings.aiModel): string {
  const found = AI_MODEL_OPTIONS.find(([id]) => id === modelId);
  return found ? found[1] : AI_MODEL_OPTIONS[0][1];
}

export const vfs: Record<string, VfsNode> = {
  '/Desktop': { type: 'dir', name: 'Desktop', children: ['Welcome.txt', 'Tips.txt'] },
  '/Documents': { type: 'dir', name: 'Documents', children: ['Notes_Intro.txt'] },
  '/Downloads': { type: 'dir', name: 'Downloads', children: [] },
  '/Trash': { type: 'dir', name: 'Trash', children: [] },
  '/Desktop/Welcome.txt': {
    type: 'file',
    name: 'Welcome.txt',
    content:
      'Welcome to macOS 27 Golden Gate!\nOpen DuckDuckGo Browser for AI Chat & Web Search, EDU Essay Studio for research & editing, or Mini AI Turbo 2.0 for instant lookups.',
  },
  '/Desktop/Tips.txt': {
    type: 'file',
    name: 'Tips.txt',
    content:
      'AI Memory stays active per tab until you click New Chat or close the tab.\nTry asking: "What is the best video game" then "so which one" or "why?"',
  },
  '/Documents/Notes_Intro.txt': {
    type: 'file',
    name: 'Notes_Intro.txt',
    content: 'Use Notes to save AI answers or sketch ideas.',
  },
};

export const notesState = {
  data: [
    { id: uid(), title: 'Welcome Note', body: 'Save AI answers here anytime using "Save to Notes".' },
  ] as NoteItem[],
  activeNote: '' as string | null,
  sketchMode: false,
  sketches: new Map<string, { strokes: SketchStroke[] }>(),
  toolState: { tool: 'pen' as 'pen' | 'marker' | 'eraser', color: '#38bdf8', size: 4, paper: false },
};
notesState.activeNote = notesState.data[0]?.id || null;

export const calEvents: Record<string, string> = {};
export const calState = {
  viewDate: new Date(),
};

export const finderState = {
  curPath: '/Desktop',
};

export const termState = {
  theme: 'dark' as 'dark' | 'brew' | 'ocean',
};

export const calcState = {
  buf: '0',
  prev: null as number | null,
  op: null as string | null,
  fresh: true,
};

export const settingsUIState = {
  curTab: 'appearance',
};

export const catalogState = {
  tools: AIC_FALLBACK.slice() as CatalogTool[],
  saved: new Set<string>(),
  sourceStatus: 'fallback' as 'fallback' | 'live',
  pendingQuery: '',
};

export const eduState = {
  step: 'research' as 'research' | 'ai' | 'cleaner',
  topic: '',
  essayType: 'Argumentative',
  length: 'Standard (~500w)',
  citeStyle: 'MLA' as 'MLA' | 'APA',
  sources: [] as EduSource[],
  outline: '',
  draft: '',
  cleanerText: '',
  undoStack: [] as string[],
  lastChanges: [] as Array<{ label: string; count: number; replacement: string; note: string }>,
  busy: false,
};

export const inputState = {
  hwTouch:
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    (typeof window !== 'undefined' &&
      ('ontouchstart' in window || Boolean(window.matchMedia?.('(pointer: coarse)').matches))),
  touchedOnce: false,
  pencilSeen: false,
  lastPointerType: 'mouse',
  lastPressure: 0,
  lastTiltX: 0,
  lastTiltY: 0,
  lastTwist: 0,
};

export function isTouchActive(): boolean {
  if (settings.touchMode === 'on') return true;
  if (settings.touchMode === 'off') return false;
  return Boolean(inputState.touchedOnce || inputState.pencilSeen || inputState.hwTouch);
}

export function getChromeMetrics(): { topBar: number; bottomDock: number } {
  const touch = isTouchActive();
  return { topBar: touch ? 40 : 30, bottomDock: touch ? 108 : 96 };
}

export const openWindows: Record<string, { el: HTMLElement; body: HTMLElement }> = {};
export const windowZ = { topZ: 120 };

export function createEmptyConvMemory(): ConvMemory {
  return {
    facts: {},
    likes: [],
    rememberedNotes: [],
    topics: [],
    activeTopic: '',
    lastAspect: '',
    lastUserQuery: '',
    lastAnswer: '',
    lastOptions: [],
    lastPick: '',
    lastPickIndex: -1,
    lastRecKey: '',
    lastCode: '',
    lastCodeLang: '',
  };
}

export function normalizeConvMemory(m: unknown): ConvMemory {
  const base = createEmptyConvMemory();
  if (!m || typeof m !== 'object') return base;
  const obj = m as Record<string, unknown>;
  if (obj.facts && typeof obj.facts === 'object') {
    base.facts = Object.assign({}, obj.facts as Record<string, string>);
  }
  if (Array.isArray(obj.likes)) {
    base.likes = obj.likes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(-30);
  }
  if (Array.isArray(obj.rememberedNotes)) {
    base.rememberedNotes = obj.rememberedNotes
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(-40);
  }
  if (Array.isArray(obj.topics)) {
    base.topics = obj.topics.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(-40);
  }
  base.activeTopic = typeof obj.activeTopic === 'string' ? obj.activeTopic : '';
  base.lastAspect = typeof obj.lastAspect === 'string' ? obj.lastAspect : '';
  base.lastUserQuery = typeof obj.lastUserQuery === 'string' ? obj.lastUserQuery : '';
  base.lastAnswer = typeof obj.lastAnswer === 'string' ? obj.lastAnswer : '';
  base.lastOptions = Array.isArray(obj.lastOptions)
    ? (obj.lastOptions as RecOption[]).filter((o) => o && o.name).slice(0, 10)
    : [];
  base.lastPick = typeof obj.lastPick === 'string' ? obj.lastPick : '';
  base.lastPickIndex = typeof obj.lastPickIndex === 'number' ? obj.lastPickIndex : -1;
  base.lastRecKey = typeof obj.lastRecKey === 'string' ? obj.lastRecKey : '';
  base.lastCode = typeof obj.lastCode === 'string' ? obj.lastCode.slice(0, MAX_STORED_CODE_CHARS) : '';
  base.lastCodeLang = typeof obj.lastCodeLang === 'string' ? obj.lastCodeLang : '';
  return base;
}

export function convMemoryCount(mem: ConvMemory | null | undefined): number {
  if (!mem) return 0;
  return (
    Object.keys(mem.facts || {}).length +
    (mem.likes?.length || 0) +
    (mem.rememberedNotes?.length || 0) +
    (mem.activeTopic ? 1 : 0)
  );
}

export function serializeThreadForSession(thread: ChatMessage[] | undefined): ChatMessage[] {
  return (Array.isArray(thread) ? thread : [])
    .filter((m) => m && !m.pending)
    .slice(-100)
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: String(m.text || '').slice(0, 48000),
      topic: m.topic || '',
      sources: Array.isArray(m.sources) ? m.sources.slice(0, 8) : [],
      engineLabel: m.engineLabel || '',
      stats: m.stats || null,
      warnUnchecked: Boolean(m.warnUnchecked),
      queryForDepth: m.queryForDepth || '',
      depthKey: m.depthKey || '',
      coderTier: m.coderTier,
      engineXTier: m.engineXTier,
      imageTier: m.imageTier,
      imageMeta: m.imageMeta,
      audioMeta: m.audioMeta,
      ultraMeta: m.ultraMeta
        ? {
            ...m.ultraMeta,
            items: (m.ultraMeta.items || []).slice(0, 60),
            reportText: String(m.ultraMeta.reportText || '').slice(0, 24000),
          }
        : undefined,
      gifUltraMeta: m.gifUltraMeta
        ? {
            ...m.gifUltraMeta,
            gifUrl: undefined,
            webmUrl: undefined,
            posterUrl:
              m.gifUltraMeta.posterUrl && !m.gifUltraMeta.posterUrl.startsWith('blob:') && m.gifUltraMeta.posterUrl.length <= 120000
                ? m.gifUltraMeta.posterUrl
                : undefined,
          }
        : undefined,
      selectedImageIdx: typeof m.selectedImageIdx === 'number' ? m.selectedImageIdx : undefined,
      images: Array.isArray(m.images)
        ? m.images.slice(0, 2).map((im) => ({
            id: im.id,
            dataUrl: im.dataUrl && !im.dataUrl.startsWith('blob:') && im.dataUrl.length <= 160000 ? im.dataUrl : '',
            svg: im.svg && im.svg.length <= 120000 ? im.svg : undefined,
            mimeType: im.mimeType || 'image/png',
            width: im.width,
            height: im.height,
            label: im.label,
            refinedPrompt: im.refinedPrompt ? String(im.refinedPrompt).slice(0, 600) : undefined,
          }))
        : undefined,
      isError: Boolean(m.isError),
    }));
}

export const ddgState = {
  tabs: [] as DDGTab[],
  activeId: null as string | null,
  sidebarOpen: false,
  inspectorOpen: false,
  homeMode: 'ai' as 'ai' | 'search' | 'ultra',
  trackersBlocked: 14,
  bookmarks: [
    { title: 'AI Chat', url: 'ddg://ai' },
    { title: 'Gaming AI', url: 'ddg://ai?tab=gaming' },
    { title: 'EDU Studio', url: 'ddg://edu' },
    { title: 'AI Catalog', url: 'ddg://catalog' },
    { title: 'Weather', url: 'ddg://weather' },
    { title: 'Breakout', url: 'ddg://breakout' },
    { title: 'AI Settings', url: 'ddg://settings' },
  ],
  history: [] as Array<{ title: string; url: string }>,
};

export function ddgCreateTab(url = 'ddg://home', title = 'New Tab'): DDGTab {
  return {
    id: uid(),
    url,
    title,
    stack: [url],
    idx: 0,
    aiThread: [],
    aiLastTopic: '',
    aiResearchCorpus: null,
    aiMemory: createEmptyConvMemory(),
    aiAssistCards: {},
  };
}

export function loadDDGSessionRaw(): { activeId?: string; tabs: Partial<DDGTab>[] } | null {
  try {
    const raw = sessionStorage.getItem(CONV_SESSION_DDG_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && Array.isArray(data.tabs) && data.tabs.length ? data : null;
  } catch {
    return null;
  }
}

export function saveDDGSession(): void {
  try {
    const payload = {
      activeId: ddgState.activeId,
      tabs: ddgState.tabs.map((t) => {
        const cardsOut: Record<string, AssistCardSnapshot> = {};
        if (t.aiAssistCards && typeof t.aiAssistCards === 'object') {
          Object.entries(t.aiAssistCards)
            .slice(-10)
            .forEach(([k, c]) => {
              if (!c || !c.latestText) return;
              cardsOut[k] = {
                latestText: String(c.latestText).slice(0, 4000),
                sources: Array.isArray(c.sources) ? c.sources.slice(0, 8) : [],
                engineLabel: c.engineLabel || '',
                stats: c.stats || null,
                warnUnchecked: Boolean(c.warnUnchecked),
                depthKey: c.depthKey || '',
                followUps: Array.isArray(c.followUps) ? c.followUps.slice(-20) : [],
              };
            });
        }
        return {
          id: t.id,
          url: t.url,
          title: t.title,
          stack: Array.isArray(t.stack) ? t.stack.slice(-30) : [t.url],
          idx: typeof t.idx === 'number' ? t.idx : 0,
          aiLastTopic: t.aiLastTopic || '',
          aiMemory: normalizeConvMemory(t.aiMemory),
          aiThread: serializeThreadForSession(t.aiThread),
          aiAssistCards: cardsOut,
        };
      }),
    };
    sessionStorage.setItem(CONV_SESSION_DDG_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

(function restoreDDGSessionTabs() {
  const saved = loadDDGSessionRaw();
  if (!saved) {
    const t = ddgCreateTab('ddg://home', 'DuckDuckGo');
    ddgState.tabs = [t];
    ddgState.activeId = t.id;
    return;
  }
  ddgState.tabs = saved.tabs.map((raw) => {
    const t = ddgCreateTab(raw.url || 'ddg://home', raw.title || 'New Tab');
    t.id = raw.id || t.id;
    t.stack = Array.isArray(raw.stack) && raw.stack.length ? raw.stack : [t.url];
    t.idx = Math.max(0, Math.min(t.stack.length - 1, Number(raw.idx) || 0));
    t.aiThread = Array.isArray(raw.aiThread) ? raw.aiThread.filter((m) => m && !m.pending) : [];
    t.aiLastTopic = raw.aiLastTopic || '';
    t.aiMemory = normalizeConvMemory(raw.aiMemory);
    t.aiAssistCards = raw.aiAssistCards && typeof raw.aiAssistCards === 'object' ? raw.aiAssistCards : {};
    return t;
  });
  ddgState.activeId = ddgState.tabs.some((t) => t.id === saved.activeId)
    ? (saved.activeId as string)
    : ddgState.tabs[0]?.id || null;
})();

export function loadMiniAISession(): {
  thread: ChatMessage[];
  memory: ConvMemory;
  lastTopic: string;
  corpus: unknown;
} {
  try {
    const raw = sessionStorage.getItem(CONV_SESSION_MAI_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return {
        thread: Array.isArray(d?.thread) ? d.thread : [],
        memory: normalizeConvMemory(d?.memory),
        lastTopic: typeof d?.lastTopic === 'string' ? d.lastTopic : '',
        corpus: null,
      };
    }
  } catch {
    // ignore
  }
  return { thread: [], memory: createEmptyConvMemory(), lastTopic: '', corpus: null };
}

export const maiSession = loadMiniAISession();

export function saveMiniAISession(): void {
  try {
    sessionStorage.setItem(
      CONV_SESSION_MAI_KEY,
      JSON.stringify({
        thread: serializeThreadForSession(maiSession.thread),
        memory: normalizeConvMemory(maiSession.memory),
        lastTopic: maiSession.lastTopic || '',
      })
    );
  } catch {
    // ignore
  }
}

export function clearMiniAISession(): void {
  try {
    sessionStorage.removeItem(CONV_SESSION_MAI_KEY);
  } catch {
    // ignore
  }
  maiSession.thread = [];
  maiSession.memory = createEmptyConvMemory();
  maiSession.lastTopic = '';
  maiSession.corpus = null;
}

export const maiCache = new Map<string, string>([
  ['golden gate bridge', '**Golden Gate Bridge** — Suspension bridge in San Francisco opened in **1937**, painted International Orange.'],
  ['photosynthesis', '**Photosynthesis** — Plants convert sunlight, water, and CO₂ into glucose and oxygen.'],
  ['speed of light', 'Speed of light in vacuum: **299,792,458 m/s** (~186,282 mi/s).'],
  ['dna', '**DNA** (deoxyribonucleic acid) carries genetic instructions in a double-helix molecule.'],
]);

export const maiStats = {
  hits: 0,
  misses: 0,
  lastBars: [] as Array<{ label: string; ms: number; isFast: boolean }>,
};

export interface OSHooks {
  applySettings: () => void;
  syncAllInlineLevelBars: () => void;
  openApp: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  maximizeWindow: (id: string) => void;
  closeWindow: (id: string, opts?: { preserveSession?: boolean }) => void;
  clampAllWindowsToViewport: () => void;
  renderDock: () => void;
  renderDesktopIcons: () => void;
  updateClocks: () => void;
  openDDG: (url?: string) => void;
  openMiniAIQuery: (q: string) => void;
  openEDU: (q?: string) => void;
  openAICatalog: (q?: string) => void;
  openAstral: (task?: string) => void;
  renderSettingsTab: (tab: string) => void;
  ddgRenderChrome: () => void;
  eduRefreshAllViews: () => void;
  eduImportWebSource: (opts: Record<string, string>) => void;
  eduImportDraft: (opts: { topic?: string; draft?: string; step?: string }) => void;
  openResumeModal: (pre?: unknown) => void;
  resumeFromCode: (digits: string) => Promise<{ summary: string; resumeMs: number }>;
  generateResumeCode: (opts?: { includeAI?: boolean; includeWindows?: boolean }) => {
    code: string;
    digits: number;
    rawBytes: number;
    encodedBytes: number;
    compressed: boolean;
    fmtDigit: string;
    genMs: number;
    withinTarget: boolean;
  };
  mountResumeUI: (container: HTMLElement, opts?: { onDone?: (info: unknown) => void; initialResult?: unknown }) => void;
}

export const osHooks: Partial<OSHooks> = {};
