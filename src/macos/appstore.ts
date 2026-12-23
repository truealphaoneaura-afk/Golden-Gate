import driveMadHero from '../assets/images/appstore_drivemad_hero_1797954325025.jpg';
import driveMadIcon from '../assets/images/appstore_drivemad_icon_1797954325133.jpg';
import slopeHero from '../assets/images/appstore_slope_hero_1798028857530.jpg';
import slopeIcon from '../assets/images/appstore_slope_icon_1798028857073.jpg';
import breakoutCard from '../assets/images/appstore_breakout_card_1797954325001.jpg';
import astralCard from '../assets/images/appstore_astral_card_1797954326019.jpg';
import { APP_META } from './constants';
import { openWindows, osHooks } from './state';
import { mk, toast } from './utils';
import { PACK_APP_IDS, PACK_APPS, type PackCategory } from './storepack';

type StoreCategory =
  | 'discover'
  | 'games'
  | 'utilities'
  | 'converters'
  | 'calculators'
  | 'devtools'
  | 'ai'
  | 'productivity'
  | 'installed';

interface StoreAppItem {
  id: string;
  name: string;
  subtitle: string;
  developer: string;
  category: PackCategory;
  version: string;
  sizeLabel: string;
  description: string;
  highlights: string[];
  controls?: string[];
  image?: string;
  iconImg?: string;
  iconEmoji: string;
  iconGrad: string;
  builtIn: boolean;
  sourceUrl?: string;
  sourcePath?: string;
  launchAction: () => void;
}

const INSTALLED_LS_KEY = 'gg27_store_installed_v1';
const OPTIONAL_STORE_APPS = new Set([
  'drivemad',
  'slope',
  'pomodoro',
  'todos',
  'game2048',
  'snake',
  'paint',
  'colors',
  ...PACK_APP_IDS,
]);
const DRIVE_MAD_URL = '/games/drive-mad/index.html';
const DRIVE_MAD_GITHUB = 'https://github.com/Arham43-ops/Drive-Mad-Game/blob/main/index.html';
const SLOPE_URL = '/games/slope/index.html';
const SLOPE_GITHUB = 'https://github.com/ReznorsRevenge1/slope/blob/main/index.html';
const SOURCE_PREVIEW_CAP = 40000;

function loadInstalled(): Set<string> {
  try {
    const raw = localStorage.getItem(INSTALLED_LS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveInstalled(set: Set<string>): void {
  try {
    localStorage.setItem(INSTALLED_LS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

const installedOptional = loadInstalled();

export function isStoreAppInstalled(appId: string): boolean {
  if (OPTIONAL_STORE_APPS.has(appId)) return installedOptional.has(appId);
  return true;
}

const STORE_CATALOG: StoreAppItem[] = [
  {
    id: 'drivemad',
    name: 'Drive Mad',
    subtitle: 'Physics-driven 3D obstacle driving game',
    developer: 'Martin Magni · Ported by Arham43-ops',
    category: 'games',
    version: '1.0 WebGL',
    sizeLabel: '356 KB + WASM',
    description:
      'Drive a chunky 4×4 across collapsing bridges, steep ramps, spinning obstacles, and floating voxel tracks without flipping your truck. Runs the real Drive Mad WebAssembly build from the Arham43-ops GitHub repository directly inside a macOS window or full screen.',
    highlights: [
      'Real index.html code fetched directly from Arham43-ops/Drive-Mad-Game',
      '100+ escalating physics bridge and stunt levels',
      'Full keyboard & touch-friendly steering with instant restart',
      'Built-in Source Code inspector with one-click copy and download',
    ],
    controls: [
      'W / Up Arrow / Right Arrow — Accelerate forward',
      'S / Down Arrow / Left Arrow — Brake & reverse',
      'A / D or Left / Right — Balance truck pitch mid-air',
      'R — Restart current level instantly',
    ],
    image: driveMadHero,
    iconImg: driveMadIcon,
    iconEmoji: '🚙',
    iconGrad: 'linear-gradient(135deg,#f97316,#ea580c)',
    builtIn: false,
    sourceUrl: DRIVE_MAD_GITHUB,
    sourcePath: DRIVE_MAD_URL,
    launchAction: () => osHooks.openApp?.('drivemad'),
  },
  {
    id: 'slope',
    name: 'Slope',
    subtitle: 'High-speed neon 3D downhill endless runner',
    developer: 'Rob Kay · Ported by ReznorsRevenge1',
    category: 'games',
    version: '1.0 WebGL',
    sizeLabel: '25.5 MB',
    description:
      'Race a sleek rolling sphere down a steep neon-lined 3D city track, dodging red obstacle blocks and tight drops as speed ramps relentlessly upward. Runs the complete self-contained Unity WebGL build from the ReznorsRevenge1/slope GitHub repository with zero external asset calls.',
    highlights: [
      'Real self-contained index.html from ReznorsRevenge1/slope',
      '100% offline-capable embedded Unity WebGL data & WASM',
      'Instant restart and fullscreen mode inside its own window',
      'Fast streamed Source Code preview with full HTML download',
    ],
    controls: [
      'Left / Right Arrow or A / D — Steer the ball left & right',
      'Avoid red blocks and stay on the track as speed rises',
      'Use Restart in the toolbar for a quick fresh run',
    ],
    image: slopeHero,
    iconImg: slopeIcon,
    iconEmoji: '🟢',
    iconGrad: 'linear-gradient(135deg,#10b981,#047857)',
    builtIn: false,
    sourceUrl: SLOPE_GITHUB,
    sourcePath: SLOPE_URL,
    launchAction: () => osHooks.openApp?.('slope'),
  },
  {
    id: 'breakout',
    name: 'Breakout Arcade',
    subtitle: 'Classic brick-breaker built into DuckDuckGo',
    developer: 'Golden Gate Arcade',
    category: 'games',
    version: '2.0',
    sizeLabel: 'Built-in',
    description:
      'Fast, touch-ready arcade brick breaker featuring smooth paddle control, multi-row ceramic bricks, and instant restart right inside your desktop.',
    highlights: ['Touch & mouse paddle support', 'Full-speed 60fps canvas engine', 'Zero loading time'],
    image: breakoutCard,
    iconEmoji: '🧱',
    iconGrad: 'linear-gradient(135deg,#334155,#0f172a)',
    builtIn: true,
    launchAction: () => osHooks.openDDG?.('ddg://breakout'),
  },
  {
    id: 'game2048',
    name: '2048',
    subtitle: 'Classic sliding number merge puzzle',
    developer: 'Golden Gate Arcade',
    category: 'games',
    version: '1.0',
    sizeLabel: '18 KB',
    description:
      'Slide matching numbered tiles together to climb from 2 to 2048 and beyond. Includes keyboard arrows, WASD, touch swipes, on-screen controls, and persistent best score.',
    highlights: [
      'Smooth 4×4 merge puzzle with classic tile colors',
      'Swipe, Arrow keys, WASD, and touch D-pad support',
      'Saves your high score locally between sessions',
    ],
    controls: ['Arrow Keys / WASD / Swipe — Slide tiles', 'Keep Going after 2048 to chase higher scores'],
    iconEmoji: '🔢',
    iconGrad: 'linear-gradient(135deg,#f59e0b,#d97706)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('game2048'),
  },
  {
    id: 'snake',
    name: 'Snake',
    subtitle: 'Fast retro arcade runner with 3 speeds',
    developer: 'Golden Gate Arcade',
    category: 'games',
    version: '1.0',
    sizeLabel: '16 KB',
    description:
      'Eat glowing apples, grow longer, and avoid walls or your own tail across Relaxed, Classic, and Fast arcade speeds with saved high scores.',
    highlights: [
      'Three selectable speeds (Relaxed, Classic, Fast)',
      'Crisp canvas grid with instant Pause & Restart',
      'Touch D-pad plus Arrow / WASD / Spacebar controls',
    ],
    controls: ['Arrow Keys / WASD — Steer snake', 'Spacebar — Pause or Resume'],
    iconEmoji: '🐍',
    iconGrad: 'linear-gradient(135deg,#22c55e,#15803d)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('snake'),
  },
  {
    id: 'pomodoro',
    name: 'Focus Timer',
    subtitle: 'Pomodoro countdown with progress ring & chime',
    developer: 'Golden Gate Utilities',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '14 KB',
    description:
      'Stay locked in with 25-minute Focus blocks, 5-minute Short Breaks, and 15-minute Long Breaks. Features an animated circular ring, +1 minute quick-add, optional chime, and saved session counter.',
    highlights: [
      'Focus, Short Break, and Long Break presets',
      'Clean SVG progress ring with tabular countdown',
      'Optional Web Audio chime and persistent session tally',
    ],
    iconEmoji: '⏱️',
    iconGrad: 'linear-gradient(135deg,#ef4444,#dc2626)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('pomodoro'),
  },
  {
    id: 'todos',
    name: 'Tasks',
    subtitle: 'Lightweight checklist with priorities & filters',
    developer: 'Golden Gate Utilities',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '15 KB',
    description:
      'Capture quick to-dos, mark high-priority items, filter between All, Active, and Done, and keep your list saved directly in your browser.',
    highlights: [
      'One-click completion, deletion, and Clear Done',
      'High-priority markers and status filter tabs',
      'Automatically persisted across reloads',
    ],
    iconEmoji: '☑️',
    iconGrad: 'linear-gradient(135deg,#3b82f6,#1d4ed8)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('todos'),
  },
  {
    id: 'paint',
    name: 'Pixel Studio',
    subtitle: '16×16 pixel editor with fill tool & PNG export',
    developer: 'Golden Gate Creative',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '20 KB',
    description:
      'Sketch crisp 16×16 retro sprites and icons with click-and-drag painting, flood fill, eraser, undo stack, custom color picker, and 512×512 PNG export.',
    highlights: [
      'Brush, Flood Fill, Eraser, Undo & Grid toggle',
      'Curated palette plus custom color selector',
      'Auto-saves canvas and exports clean PNG files',
    ],
    iconEmoji: '🎨',
    iconGrad: 'linear-gradient(135deg,#ec4899,#a855f7)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('paint'),
  },
  {
    id: 'colors',
    name: 'Color Lab',
    subtitle: 'Picker, HEX/RGB/HSL converter & contrast check',
    developer: 'Golden Gate Utilities',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '14 KB',
    description:
      'Pick any color, instantly copy HEX, RGB, or HSL values, check live WCAG contrast ratios on light and dark text, and build a saved swatch library.',
    highlights: [
      'One-click copy for HEX, RGB, and HSL codes',
      'Real-time AAA / AA text contrast preview cards',
      'Save and manage reusable custom swatches',
    ],
    iconEmoji: '💧',
    iconGrad: 'linear-gradient(135deg,#06b6d4,#2563eb)',
    builtIn: false,
    launchAction: () => osHooks.openApp?.('colors'),
  },
  {
    id: 'astral',
    name: 'Control Astral 1.0 alpha',
    subtitle: '2.4 AI-checked desktop agent with 0.9 beta switcher',
    developer: 'Golden Gate Labs',
    category: 'ai',
    version: '1.0 alpha · 0.9 beta',
    sizeLabel: 'Built-in',
    description:
      'Delegate desktop tasks to an animated AI cursor. Switch freely between 1.0 alpha (2.4 AI pre-check matched to your DuckDuckGo depth plus post-run verification and auto-fix steps) and classic 0.9 beta.',
    highlights: [
      'Two-stage 2.4 AI check before acting and after finishing',
      'Matches your DuckDuckGo 2.4 Ultra depth (Fast, Deep, Exhaustive)',
      'Instant in-app switcher between 1.0 alpha and 0.9 beta',
    ],
    image: astralCard,
    iconEmoji: '◎',
    iconGrad: 'linear-gradient(135deg,#1d4ed8,#0f172a)',
    builtIn: true,
    launchAction: () => osHooks.openAstral?.(),
  },
  {
    id: 'ddg',
    name: 'DuckDuckGo Browser',
    subtitle: 'Private search, 2.4 Ultra research & AI Studios',
    developer: 'Golden Gate',
    category: 'ai',
    version: '27.0',
    sizeLabel: 'Built-in',
    description:
      'Tabbed browser featuring 2.4 Ultra 60-database research, AI Chat, GIF Ultra 1080p Studio, DDG Image/Video/Audio/Code 27, and privacy-first web search.',
    highlights: ['2.4 Ultra 60-database live synthesis', 'GIF Ultra 1080p Studio in Image Models', 'Tabbed browsing with bookmarks'],
    iconEmoji: '🦆',
    iconGrad: 'linear-gradient(135deg,#de5833,#ea580c)',
    builtIn: true,
    launchAction: () => osHooks.openDDG?.('ddg://home'),
  },
  {
    id: 'miniai',
    name: 'Mini AI Turbo 2.0',
    subtitle: 'Fast floating lookup & instant answers',
    developer: 'Golden Gate Labs',
    category: 'ai',
    version: '2.0',
    sizeLabel: 'Built-in',
    description:
      'Lightweight companion window for rapid Q&A, math checks, unit conversions, and quick 2.4 Ultra sweeps without interrupting your workflow.',
    highlights: ['Compact collapsible pill', 'Supports 2.4 Ultra & 2.1 Astro buttons', 'Instant math and conversions'],
    iconEmoji: '✨',
    iconGrad: 'linear-gradient(135deg,#9333ea,#2563eb)',
    builtIn: true,
    launchAction: () => osHooks.openApp?.('miniai'),
  },
  {
    id: 'edu',
    name: 'EDU Essay Studio',
    subtitle: 'Research, outline, draft & polish essays',
    developer: 'Golden Gate Education',
    category: 'ai',
    version: '1.8',
    sizeLabel: 'Built-in',
    description:
      'Structured academic studio for pulling sources, building MLA/APA outlines, drafting essays, and tightening wordy phrasing.',
    highlights: ['MLA & APA citation helpers', 'One-click phrase cleaner', 'Web source importer'],
    iconEmoji: '🎓',
    iconGrad: 'linear-gradient(135deg,#10b981,#0ea5e9)',
    builtIn: true,
    launchAction: () => osHooks.openEDU?.(),
  },
  {
    id: 'youtube',
    name: 'YouTube & Shorts',
    subtitle: 'Videos and live Shorts feed',
    developer: 'Golden Gate Media',
    category: 'games',
    version: '1.5',
    sizeLabel: 'Built-in',
    description: 'Browse videos and swipe through live Shorts directly inside your desktop workspace.',
    highlights: ['Integrated Shorts viewer', 'Clean widescreen player', 'Quick search'],
    iconEmoji: '▶️',
    iconGrad: 'linear-gradient(135deg,#ef4444,#b91c1c)',
    builtIn: true,
    launchAction: () => osHooks.openApp?.('youtube'),
  },
  {
    id: 'notes',
    name: 'Notes',
    subtitle: 'Rich text notes with Apple Pencil sketchpad',
    developer: 'Golden Gate',
    category: 'productivity',
    version: '2.0',
    sizeLabel: 'Built-in',
    description: 'Capture notes, drafts, and sketches with pressure-sensitive drawing support.',
    highlights: ['Pen, marker & eraser sketchpad', 'Instant note switching', 'Works with Control Astral'],
    iconEmoji: '📝',
    iconGrad: 'linear-gradient(135deg,#fbbf24,#d97706)',
    builtIn: true,
    launchAction: () => osHooks.openApp?.('notes'),
  },
  {
    id: 'finder',
    name: 'Finder',
    subtitle: 'Manage Desktop, Documents, Downloads & Trash',
    developer: 'Golden Gate',
    category: 'productivity',
    version: '27.0',
    sizeLabel: 'Built-in',
    description: 'Browse, create, and edit files across your simulated desktop folders.',
    highlights: ['Live Desktop icon sync', 'Quick file editor modal', 'Full VFS folder navigation'],
    iconEmoji: '📁',
    iconGrad: 'linear-gradient(135deg,#38bdf8,#0284c7)',
    builtIn: true,
    launchAction: () => osHooks.openApp?.('finder'),
  },
  {
    id: 'terminal',
    name: 'Terminal',
    subtitle: 'Command shell with save codes & AI shortcuts',
    developer: 'Golden Gate',
    category: 'productivity',
    version: '27.0',
    sizeLabel: 'Built-in',
    description: 'Run desktop commands, list files, trigger EDU Studio, or generate resume save codes.',
    highlights: ['Three terminal themes', 'Save/Resume code CLI', 'Quick AI queries'],
    iconEmoji: '⌘',
    iconGrad: 'linear-gradient(135deg,#1e293b,#0f172a)',
    builtIn: true,
    launchAction: () => osHooks.openApp?.('terminal'),
  },
  ...PACK_APPS.map((p): StoreAppItem => ({
    id: p.id,
    name: p.name,
    subtitle: p.subtitle,
    developer: p.developer,
    category: p.category,
    version: '1.0',
    sizeLabel: p.sizeLabel,
    description: p.description,
    highlights: p.highlights,
    iconEmoji: p.iconEmoji,
    iconGrad: p.iconGrad,
    builtIn: false,
    launchAction: () => osHooks.openApp?.(p.id),
  })),
];

interface SourceCacheEntry {
  text: string;
  loading: boolean;
  err: string;
  totalBytes: number;
  truncated: boolean;
}

const storeUI = {
  category: 'discover' as StoreCategory,
  search: '',
  selectedAppId: null as string | null,
  detailTab: 'overview' as 'overview' | 'source',
  installingId: null as string | null,
  installPct: 0,
  sources: {} as Record<string, SourceCacheEntry>,
};

let storeBodyRef: HTMLElement | null = null;

async function ensureSourceLoaded(item: StoreAppItem): Promise<void> {
  if (!item.sourcePath) return;
  const existing = storeUI.sources[item.id];
  if (existing && (existing.text || existing.loading)) return;
  storeUI.sources[item.id] = { text: '', loading: true, err: '', totalBytes: 0, truncated: false };
  renderAppStore();

  try {
    const resp = await fetch(item.sourcePath);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${item.name} source`);
    const contentLen = Number(resp.headers.get('content-length') || 0);

    // Stream only the preview window for very large self-contained WebGL HTML builds
    if (resp.body && contentLen > SOURCE_PREVIEW_CAP * 2) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let acc = '';
      let readBytes = 0;
      while (acc.length < SOURCE_PREVIEW_CAP) {
        const { value, done } = await reader.read();
        if (done) break;
        readBytes += value.byteLength;
        acc += decoder.decode(value, { stream: true });
      }
      acc += decoder.decode();
      await reader.cancel().catch(() => {});
      storeUI.sources[item.id] = {
        text: acc.slice(0, SOURCE_PREVIEW_CAP),
        loading: false,
        err: '',
        totalBytes: contentLen || readBytes,
        truncated: true,
      };
    } else {
      const full = await resp.text();
      storeUI.sources[item.id] = {
        text: full,
        loading: false,
        err: '',
        totalBytes: contentLen || full.length,
        truncated: full.length > SOURCE_PREVIEW_CAP,
      };
    }
  } catch (err: unknown) {
    storeUI.sources[item.id] = {
      text: '',
      loading: false,
      err: err instanceof Error ? err.message : 'Unable to load source file.',
      totalBytes: 0,
      truncated: false,
    };
  } finally {
    renderAppStore();
  }
}

function installStoreApp(appId: string, openAfter = false): void {
  if (storeUI.installingId) return;
  const item = STORE_CATALOG.find((a) => a.id === appId);
  if (!item) return;
  if (isStoreAppInstalled(appId)) {
    item.launchAction();
    return;
  }
  storeUI.installingId = appId;
  storeUI.installPct = 12;
  renderAppStore();

  const steps = [38, 66, 89, 100];
  let idx = 0;
  const timer = setInterval(() => {
    storeUI.installPct = steps[idx++];
    if (idx >= steps.length) {
      clearInterval(timer);
      installedOptional.add(appId);
      saveInstalled(installedOptional);
      storeUI.installingId = null;
      storeUI.installPct = 0;
      osHooks.renderDock?.();
      toast('App Store', `${item.name} installed and added to your Dock`, item.iconEmoji);
      renderAppStore();
      if (openAfter) {
        setTimeout(() => item.launchAction(), 120);
      }
    } else {
      renderAppStore();
    }
  }, 180);
}

function uninstallStoreApp(appId: string): void {
  if (!OPTIONAL_STORE_APPS.has(appId)) return;
  const item = STORE_CATALOG.find((a) => a.id === appId);
  installedOptional.delete(appId);
  saveInstalled(installedOptional);
  if (openWindows[appId]) osHooks.closeWindow?.(appId);
  osHooks.renderDock?.();
  toast('App Store', `${item?.name || appId} was removed from your Dock`, '🗑️');
  renderAppStore();
}

function makeAppIconNode(item: StoreAppItem, sizePx: number): HTMLElement {
  const wrap = mk('div', 'as-icon');
  wrap.style.width = `${sizePx}px`;
  wrap.style.height = `${sizePx}px`;
  if (item.iconImg) {
    const img = mk('img', 'as-icon-img') as HTMLImageElement;
    img.src = item.iconImg;
    img.alt = `${item.name} icon`;
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => {
      wrap.innerHTML = '';
      wrap.style.background = item.iconGrad;
      wrap.textContent = item.iconEmoji;
    };
    wrap.appendChild(img);
  } else {
    wrap.style.background = item.iconGrad;
    wrap.style.fontSize = `${Math.round(sizePx * 0.46)}px`;
    wrap.textContent = item.iconEmoji;
  }
  return wrap;
}

function makeActionButton(item: StoreAppItem, primary = false, openOnGet = false): HTMLButtonElement {
  const isInstalling = storeUI.installingId === item.id;
  const installed = isStoreAppInstalled(item.id);
  const label = isInstalling
    ? `Installing ${storeUI.installPct}%`
    : installed
      ? 'Open'
      : openOnGet
        ? 'Get & Play'
        : 'Get';
  const btn = mk('button', `as-act-btn${primary ? ' primary' : ''}${installed ? ' installed' : ''}`, label) as HTMLButtonElement;
  btn.type = 'button';
  btn.disabled = isInstalling;
  btn.onclick = (e) => {
    e.stopPropagation();
    if (installed) item.launchAction();
    else installStoreApp(item.id, openOnGet);
  };
  return btn;
}

function renderDetailView(main: HTMLElement, item: StoreAppItem): void {
  const backRow = mk('div', 'as-detail-nav');
  const backBtn = mk('button', 'as-back-btn', '‹ Back to Store') as HTMLButtonElement;
  backBtn.type = 'button';
  backBtn.onclick = () => {
    storeUI.selectedAppId = null;
    storeUI.detailTab = 'overview';
    renderAppStore();
  };
  backRow.appendChild(backBtn);
  main.appendChild(backRow);

  const head = mk('div', 'as-detail-head');
  const icon = makeAppIconNode(item, 84);
  const info = mk('div', 'as-detail-info');
  info.append(
    mk('h2', 'as-detail-title', item.name),
    mk('div', 'as-detail-sub', item.subtitle),
    mk('div', 'as-detail-meta', `${item.developer} · Version ${item.version} · ${item.sizeLabel}`)
  );
  const actions = mk('div', 'as-detail-acts');
  actions.appendChild(makeActionButton(item, true, OPTIONAL_STORE_APPS.has(item.id)));
  if (!item.builtIn && isStoreAppInstalled(item.id)) {
    const rmBtn = mk('button', 'as-act-btn subtle', 'Remove') as HTMLButtonElement;
    rmBtn.type = 'button';
    rmBtn.onclick = () => uninstallStoreApp(item.id);
    actions.appendChild(rmBtn);
  }
  info.appendChild(actions);
  head.append(icon, info);
  main.appendChild(head);

  if (item.sourcePath) {
    const tabs = mk('div', 'as-tabs');
    const ovTab = mk('button', `as-tab-btn${storeUI.detailTab === 'overview' ? ' active' : ''}`, 'Overview') as HTMLButtonElement;
    ovTab.type = 'button';
    ovTab.onclick = () => {
      storeUI.detailTab = 'overview';
      renderAppStore();
    };
    const srcTab = mk('button', `as-tab-btn${storeUI.detailTab === 'source' ? ' active' : ''}`, 'Source Code') as HTMLButtonElement;
    srcTab.type = 'button';
    srcTab.onclick = () => {
      storeUI.detailTab = 'source';
      void ensureSourceLoaded(item);
      renderAppStore();
    };
    tabs.append(ovTab, srcTab);
    main.appendChild(tabs);
  }

  if (storeUI.detailTab === 'source' && item.sourcePath) {
    const srcWrap = mk('div', 'as-source-wrap');
    const srcBar = mk('div', 'as-source-bar');
    const srcEntry = storeUI.sources[item.id] || { text: '', loading: false, err: '', totalBytes: 0, truncated: false };
    const raw = srcEntry.text;
    const totalLabel = srcEntry.totalBytes >= 1024 * 1024
      ? `${(srcEntry.totalBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(srcEntry.totalBytes / 1024).toFixed(1)} KB`;
    const metaTxt = srcEntry.loading
      ? `Loading ${item.name} index.html…`
      : srcEntry.err
        ? srcEntry.err
        : srcEntry.truncated
          ? `index.html · ${totalLabel} (showing first ${(SOURCE_PREVIEW_CAP / 1024).toFixed(0)} KB)`
          : `index.html · ${totalLabel} · ${raw ? raw.split('\n').length.toLocaleString() : 0} lines`;
    srcBar.appendChild(mk('span', 'as-source-meta', metaTxt));

    const srcBtns = mk('div', 'as-source-btns');
    if (raw) {
      const copyBtn = mk('button', 'as-act-btn subtle', srcEntry.truncated ? 'Copy Preview' : 'Copy Code') as HTMLButtonElement;
      copyBtn.type = 'button';
      copyBtn.onclick = () => {
        navigator.clipboard?.writeText(raw).then(
          () => toast('App Store', `Copied ${item.name} index.html${srcEntry.truncated ? ' preview' : ''} to clipboard`, '📋'),
          () => toast('App Store', 'Copy blocked by browser permissions', '⚠️')
        );
      };
      const dlBtn = mk('a', 'as-act-btn subtle', 'Download HTML') as HTMLAnchorElement;
      dlBtn.href = item.sourcePath;
      dlBtn.download = `${item.id}-index.html`;
      srcBtns.append(copyBtn, dlBtn);
    }
    if (item.sourceUrl) {
      const gh = mk('a', 'as-act-btn subtle', 'Open on GitHub') as HTMLAnchorElement;
      gh.href = item.sourceUrl;
      gh.target = '_blank';
      gh.rel = 'noopener noreferrer';
      srcBtns.appendChild(gh);
    }
    srcBar.appendChild(srcBtns);
    srcWrap.appendChild(srcBar);

    const pre = mk('pre', 'as-source-pre');
    if (srcEntry.loading) {
      pre.textContent = `Loading ${item.sourcePath}…`;
    } else if (srcEntry.err) {
      pre.textContent = `Could not load source code: ${srcEntry.err}`;
    } else {
      const shown = raw.length > SOURCE_PREVIEW_CAP
        ? `${raw.slice(0, SOURCE_PREVIEW_CAP)}\n\n… (use Download HTML for the complete file)`
        : srcEntry.truncated
          ? `${raw}\n\n… (preview truncated at ${(SOURCE_PREVIEW_CAP / 1024).toFixed(0)} KB — use Download HTML for the complete ${totalLabel} file)`
          : raw;
      pre.textContent = shown;
    }
    srcWrap.appendChild(pre);
    main.appendChild(srcWrap);
    return;
  }

  if (item.image) {
    const heroBox = mk('div', 'as-detail-banner');
    const img = mk('img', 'as-detail-banner-img') as HTMLImageElement;
    img.src = item.image;
    img.alt = `${item.name} preview`;
    img.referrerPolicy = 'no-referrer';
    heroBox.appendChild(img);
    main.appendChild(heroBox);
  }

  const descSec = mk('div', 'as-detail-sec');
  descSec.append(mk('h3', 'as-sec-title', 'About'), mk('p', 'as-detail-p', item.description));
  if (item.sourceUrl) {
    const link = mk('a', 'as-ext-link', 'View original repository file on GitHub ↗') as HTMLAnchorElement;
    link.href = item.sourceUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    descSec.appendChild(link);
  }
  main.appendChild(descSec);

  const hlSec = mk('div', 'as-detail-sec');
  hlSec.appendChild(mk('h3', 'as-sec-title', 'Highlights'));
  const ul = mk('ul', 'as-detail-list');
  item.highlights.forEach((h) => ul.appendChild(mk('li', '', h)));
  hlSec.appendChild(ul);
  main.appendChild(hlSec);

  if (item.controls?.length) {
    const ctSec = mk('div', 'as-detail-sec');
    ctSec.appendChild(mk('h3', 'as-sec-title', 'Controls'));
    const cul = mk('ul', 'as-detail-list');
    item.controls.forEach((c) => cul.appendChild(mk('li', '', c)));
    ctSec.appendChild(cul);
    main.appendChild(ctSec);
  }
}

export function renderAppStore(): void {
  const root = storeBodyRef;
  if (!root || !root.isConnected) return;

  const prevSearch = root.querySelector<HTMLInputElement>('#as-search-in');
  const focusSearch = document.activeElement === prevSearch;
  const selStart = prevSearch?.selectionStart ?? null;

  root.innerHTML = '';
  const layout = mk('div', 'as-layout');

  // Sidebar
  const sb = mk('aside', 'app-sidebar as-sidebar');
  const navItems: Array<[StoreCategory, string]> = [
    ['discover', 'Discover'],
    ['games', 'Games'],
    ['converters', 'Converters'],
    ['calculators', 'Calculators'],
    ['devtools', 'Dev Tools'],
    ['utilities', 'Utilities'],
    ['ai', 'AI & Automation'],
    ['productivity', 'Productivity'],
    ['installed', 'Installed'],
  ];
  const countFor = (cat: StoreCategory): number => {
    if (cat === 'discover') return STORE_CATALOG.length;
    if (cat === 'installed') return STORE_CATALOG.filter((a) => isStoreAppInstalled(a.id)).length;
    return STORE_CATALOG.filter((a) => a.category === cat).length;
  };
  navItems.forEach(([cat, label]) => {
    const b = mk('button', `sb-item as-nav-btn${storeUI.category === cat && !storeUI.selectedAppId ? ' active' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.append(mk('span', 'as-nav-lbl', label), mk('span', 'as-nav-count', String(countFor(cat))));
    b.onclick = () => {
      storeUI.category = cat;
      storeUI.selectedAppId = null;
      storeUI.detailTab = 'overview';
      renderAppStore();
    };
    sb.appendChild(b);
  });
  layout.appendChild(sb);

  // Main viewport
  const main = mk('div', 'as-main');
  const selected = storeUI.selectedAppId ? STORE_CATALOG.find((a) => a.id === storeUI.selectedAppId) : null;

  if (selected) {
    renderDetailView(main, selected);
  } else {
    // Top bar with heading & live search
    const top = mk('div', 'as-topbar');
    const titleMap: Record<StoreCategory, string> = {
      discover: 'Discover',
      games: 'Games',
      utilities: 'Utilities',
      converters: 'Converters',
      calculators: 'Calculators',
      devtools: 'Dev Tools',
      ai: 'AI & Automation',
      productivity: 'Productivity',
      installed: 'Installed Apps',
    };
    top.appendChild(mk('h2', 'as-page-title', titleMap[storeUI.category]));

    const search = mk('input', 'as-search') as HTMLInputElement;
    search.id = 'as-search-in';
    search.type = 'search';
    search.placeholder = `Search ${STORE_CATALOG.length} apps & games…`;
    search.value = storeUI.search;
    search.oninput = () => {
      storeUI.search = search.value;
      renderAppStore();
    };
    top.appendChild(search);
    main.appendChild(top);

    const q = storeUI.search.trim().toLowerCase();
    const filtered = STORE_CATALOG.filter((item) => {
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.developer.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      if (storeUI.category === 'discover') return true;
      if (storeUI.category === 'installed') return isStoreAppInstalled(item.id);
      return item.category === storeUI.category;
    });

    // Featured Hero Banner on Discover (when not actively searching)
    const driveMad = STORE_CATALOG[0];
    if (storeUI.category === 'discover' && !q) {
      const hero = mk('div', 'as-hero');
      const img = mk('img', 'as-hero-img') as HTMLImageElement;
      img.src = driveMadHero;
      img.alt = 'Drive Mad featured gameplay';
      img.referrerPolicy = 'no-referrer';
      const scrim = mk('div', 'as-hero-scrim');
      const copy = mk('div', 'as-hero-copy');
      copy.append(
        mk('div', 'as-hero-kicker', 'Featured Game · WebGL'),
        mk('h3', 'as-hero-title', 'Drive Mad'),
        mk('div', 'as-hero-sub', 'Cross wild bridges & ramps using the full Arham43-ops GitHub build.')
      );
      const heroBtns = mk('div', 'as-hero-btns');
      heroBtns.appendChild(makeActionButton(driveMad, true, true));
      const srcBtn = mk('button', 'as-hero-ghost', 'View Source') as HTMLButtonElement;
      srcBtn.type = 'button';
      srcBtn.onclick = (e) => {
        e.stopPropagation();
        storeUI.selectedAppId = 'drivemad';
        storeUI.detailTab = 'source';
        void ensureSourceLoaded(driveMad);
        renderAppStore();
      };
      heroBtns.appendChild(srcBtn);
      copy.appendChild(heroBtns);
      hero.append(img, scrim, copy);
      hero.onclick = () => {
        storeUI.selectedAppId = 'drivemad';
        storeUI.detailTab = 'overview';
        renderAppStore();
      };
      main.appendChild(hero);
    }

    const secTitle = mk('div', 'as-sec-title', q ? `Results for "${storeUI.search.trim()}" (${filtered.length})` : `${storeUI.category === 'discover' ? 'All Apps & Games' : 'Available'} (${filtered.length})`);
    main.appendChild(secTitle);

    if (!filtered.length) {
      main.appendChild(mk('div', 'as-empty', 'No apps match your search. Try "Slope", "JSON", "Tip", "Mines", or "Piano".'));
    } else {
      const grid = mk('div', 'as-grid');
      filtered.forEach((item) => {
        const row = mk('div', 'as-card');
        const ic = makeAppIconNode(item, 48);
        const body = mk('div', 'as-card-body');
        body.append(
          mk('div', 'as-card-name', item.name),
          mk('div', 'as-card-sub', item.subtitle),
          mk('div', 'as-card-meta', `${item.sizeLabel} · ${item.version}`)
        );
        row.append(ic, body, makeActionButton(item, false, OPTIONAL_STORE_APPS.has(item.id)));
        row.onclick = () => {
          storeUI.selectedAppId = item.id;
          storeUI.detailTab = 'overview';
          renderAppStore();
        };
        grid.appendChild(row);
      });
      main.appendChild(grid);
    }
  }

  layout.appendChild(main);
  root.appendChild(layout);

  if (focusSearch) {
    const nextSearch = root.querySelector<HTMLInputElement>('#as-search-in');
    if (nextSearch) {
      nextSearch.focus();
      if (selStart !== null) nextSearch.setSelectionRange(selStart, selStart);
    }
  }
}

export function mountAppStore(body: HTMLElement): void {
  storeBodyRef = body;
  renderAppStore();
}

export function openAppStore(appId?: string, tab: 'overview' | 'source' = 'overview'): void {
  if (appId) {
    storeUI.selectedAppId = appId;
    storeUI.detailTab = tab;
    const item = STORE_CATALOG.find((a) => a.id === appId);
    if (item && tab === 'source') {
      void ensureSourceLoaded(item);
    }
  }
  osHooks.openApp?.('appstore');
  renderAppStore();
}

/* ============================================
   PLAYABLE HOSTED WEBGL GAME WINDOWS
   ============================================ */
function mountHostedGame(
  body: HTMLElement,
  opts: { appId: string; title: string; hint: string; url: string }
): void {
  body.innerHTML = '';
  const wrap = mk('div', 'dm-shell');

  const bar = mk('div', 'dm-toolbar');
  const titleSide = mk('div', 'dm-toolbar-title');
  titleSide.append(
    mk('span', 'dm-title-txt', opts.title),
    mk('span', 'dm-sep', '·'),
    mk('span', 'dm-sub-txt', opts.hint)
  );

  const btnSide = mk('div', 'dm-toolbar-btns');
  const reloadBtn = mk('button', 'as-act-btn subtle', 'Restart') as HTMLButtonElement;
  reloadBtn.type = 'button';

  const fsBtn = mk('button', 'as-act-btn subtle', 'Fullscreen') as HTMLButtonElement;
  fsBtn.type = 'button';

  const srcBtn = mk('button', 'as-act-btn subtle', 'Source Code') as HTMLButtonElement;
  srcBtn.type = 'button';
  srcBtn.onclick = () => openAppStore(opts.appId, 'source');

  btnSide.append(reloadBtn, fsBtn, srcBtn);
  bar.append(titleSide, btnSide);

  const frameWrap = mk('div', 'dm-frame-wrap');
  const frame = mk('iframe', 'dm-iframe') as HTMLIFrameElement;
  frame.src = opts.url;
  frame.title = opts.title;
  frame.setAttribute('allow', 'autoplay; fullscreen; gamepad; clipboard-read; clipboard-write');
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-downloads');

  reloadBtn.onclick = () => {
    frame.src = `${opts.url}?r=${Date.now()}`;
  };

  fsBtn.onclick = () => {
    if (document.fullscreenElement === frameWrap) {
      document.exitFullscreen?.().catch(() => {});
    } else if (frameWrap.requestFullscreen) {
      frameWrap.requestFullscreen().catch(() => {
        osHooks.maximizeWindow?.(opts.appId);
      });
    } else {
      osHooks.maximizeWindow?.(opts.appId);
    }
  };

  frameWrap.appendChild(frame);
  wrap.append(bar, frameWrap);
  body.appendChild(wrap);

  setTimeout(() => {
    frame.focus();
  }, 120);
}

export function mountDriveMad(body: HTMLElement): void {
  mountHostedGame(body, {
    appId: 'drivemad',
    title: 'Drive Mad',
    hint: 'Arrow keys / WASD to drive · R to restart',
    url: DRIVE_MAD_URL,
  });
}

export function mountSlope(body: HTMLElement): void {
  mountHostedGame(body, {
    appId: 'slope',
    title: 'Slope',
    hint: 'Left / Right or A / D to steer',
    url: SLOPE_URL,
  });
}

export function getStoreDockMeta(): string[] {
  return Object.keys(APP_META);
}
