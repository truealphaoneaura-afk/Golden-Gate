import { APP_META, TRACKS, ULTRA_DEPTH_CONFIG, UltraDepthId, WALLPAPERS } from './constants';
import {
  calcKey,
  controlMusicDirect,
  ddgActive,
  finderNav,
  openFileModal,
  renderCal,
  renderFinder,
  renderNotesUI,
  renderSettingsTab,
  runTermCmd,
} from './apps';
import {
  calcState,
  calEvents,
  calState,
  ddgState,
  eduState,
  finderState,
  getChromeMetrics,
  notesState,
  NoteItem,
  openWindows,
  osHooks,
  settings,
  UltraSearchMeta,
  vfs,
  VfsNode,
} from './state';
import {
  createEmptyUltraMeta,
  getSavedUltraDepth,
  runUltraSearchStream,
  UltraStreamHandle,
} from './ultra';
import { mk, toast, uid } from './utils';

export interface AstralActionSpec {
  type: string;
  label: string;
  appId?: string;
  layout?: 'tile' | 'cascade' | 'center';
  theme?: 'dark' | 'light';
  wallpaper?: 'golden' | 'aurora' | 'sunset' | 'ocean' | 'daylight';
  glassBlur?: number;
  dockSize?: number;
  showWidgets?: boolean;
  iconStyle?: 'default' | 'dark' | 'clear' | 'tinted';
  dockMag?: boolean;
  title?: string;
  body?: string;
  targetTitle?: string;
  folder?: '/Desktop' | '/Documents' | '/Downloads' | '/Trash';
  fromFolder?: '/Desktop' | '/Documents' | '/Downloads' | '/Trash';
  toFolder?: '/Desktop' | '/Documents' | '/Downloads' | '/Trash';
  fileName?: string;
  newFileName?: string;
  content?: string;
  command?: string;
  expression?: string;
  dateKey?: string;
  eventTitle?: string;
  url?: string;
  query?: string;
  essayType?: string;
  citeStyle?: 'MLA' | 'APA';
  draft?: string;
  musicAction?: 'play' | 'pause' | 'toggle' | 'next' | 'track';
  trackIndex?: number;
  durationMs?: number;
}

type StepStatus = 'queued' | 'working' | 'done' | 'skipped' | 'failed';

interface AstralRunStep {
  spec: AstralActionSpec;
  status: StepStatus;
  detail?: string;
}

interface AstralUndoSnapshot {
  settings: {
    theme: 'dark' | 'light';
    wallpaper: string;
    glassBlur: number;
    dockSize: number;
    showWidgets: boolean;
    iconStyle: string;
    dockMag: boolean;
  };
  vfs: Record<string, VfsNode>;
  notes: NoteItem[];
  activeNote: string | null;
  calEvents: Record<string, string>;
}

export type AstralVersionMode = '0.9b' | '1.0a';
export type AstralVerdict = 'verified' | 'partial' | 'mismatch';
export type AstralPhase =
  | 'idle'
  | 'precheck'
  | 'planning'
  | 'running'
  | 'paused'
  | 'verifying'
  | 'done'
  | 'error';

export interface AstralVerifyCheck {
  check: string;
  status: 'pass' | 'warn' | 'fail';
  evidence: string;
}

export interface AstralVerification {
  verdict: AstralVerdict;
  headline: string;
  checks: AstralVerifyCheck[];
  correctionSummary?: string;
  fixActions: AstralActionSpec[];
  modelUsed: string;
  sourcesCount: number;
  totalSources: number;
  depthLabel: string;
  verifyError?: string;
}

interface AstralHistoryEntry {
  id: string;
  task: string;
  summary: string;
  completionNote: string;
  modelUsed: string;
  versionMode?: AstralVersionMode;
  verdict?: AstralVerdict;
  stepsDone: number;
  stepsTotal: number;
  timestamp: string;
  error?: string;
}

type SpeedMode = 'normal' | 'fast';

const HISTORY_LS_KEY = 'astral_09b_history_v1';
const VERSION_MODE_LS_KEY = 'astral_version_mode_v1';
const PRECHECK_SOFT_TIMEOUT_MS = 18000;
const STARTER_TASKS = [
  'Tidy my desktop by moving Tips.txt to Documents, then tile Finder and Notes side by side',
  'Write a concise weekend grocery list note and add a Friday reminder to Calendar',
  'Switch to Ocean dark mode, hide desktop widgets, and play Sunset Synth',
  'Open Calculator and compute an 18% tip on $126.50',
  'Run a quick terminal check and launch a 2.4 Ultra search on Mars rovers',
];

function loadVersionMode(): AstralVersionMode {
  try {
    const raw = localStorage.getItem(VERSION_MODE_LS_KEY);
    if (raw === '0.9b' || raw === '1.0a') return raw;
  } catch {
    // ignore storage errors
  }
  return '1.0a';
}

function saveVersionMode(mode: AstralVersionMode): void {
  try {
    localStorage.setItem(VERSION_MODE_LS_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

const astralState = {
  phase: 'idle' as AstralPhase,
  versionMode: loadVersionMode(),
  speed: 'normal' as SpeedMode,
  showHistory: false,
  currentTask: '',
  summary: '',
  completionNote: '',
  modelUsed: '',
  error: '',
  steps: [] as AstralRunStep[],
  activeIndex: -1,
  lastUndo: null as AstralUndoSnapshot | null,
  history: [] as AstralHistoryEntry[],
  precheckDepth: 'deep' as UltraDepthId,
  precheckMeta: null as UltraSearchMeta | null,
  precheckWarning: '',
  lastPreState: null as Record<string, unknown> | null,
  verification: null as AstralVerification | null,
  cursorX: Math.round((typeof window !== 'undefined' ? window.innerWidth : 1200) * 0.5),
  cursorY: Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.5),
};

let activeRunToken = 0;
let pauseResolver: (() => void) | null = null;
let abortPlannerCtrl: AbortController | null = null;
let precheckHandle: UltraStreamHandle | null = null;
let windowBodyRef: HTMLElement | null = null;
let cursorEl: HTMLElement | null = null;
let cursorLblEl: HTMLElement | null = null;
let runBarEl: HTMLElement | null = null;
let pendingPrefillTask = '';

function loadHistory(): AstralHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function saveHistory(): void {
  try {
    localStorage.setItem(HISTORY_LS_KEY, JSON.stringify(astralState.history.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

astralState.history = loadHistory();

function speedMs(normalMs: number): number {
  return astralState.speed === 'fast' ? Math.max(45, Math.round(normalMs * 0.36)) : normalMs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitIfPaused(token: number): Promise<boolean> {
  if (token !== activeRunToken) return false;
  if (astralState.phase === 'paused') {
    await new Promise<void>((resolve) => {
      pauseResolver = resolve;
    });
  }
  return token === activeRunToken;
}

/* ============================================
   DESKTOP STATE SNAPSHOT & UNDO
   ============================================ */
function captureUndoSnapshot(): AstralUndoSnapshot {
  const vfsCopy: Record<string, VfsNode> = {};
  for (const [k, node] of Object.entries(vfs)) {
    vfsCopy[k] = {
      type: node.type,
      name: node.name,
      children: node.children ? node.children.slice() : undefined,
      content: node.content,
    };
  }
  return {
    settings: {
      theme: settings.theme,
      wallpaper: settings.wallpaper,
      glassBlur: settings.glassBlur,
      dockSize: settings.dockSize,
      showWidgets: settings.showWidgets,
      iconStyle: settings.iconStyle,
      dockMag: settings.dockMag,
    },
    vfs: vfsCopy,
    notes: notesState.data.map((n) => ({ ...n })),
    activeNote: notesState.activeNote,
    calEvents: { ...calEvents },
  };
}

function applyUndoLastRun(): void {
  const snap = astralState.lastUndo;
  if (!snap) return;
  settings.theme = snap.settings.theme;
  settings.wallpaper = snap.settings.wallpaper;
  settings.glassBlur = snap.settings.glassBlur;
  settings.dockSize = snap.settings.dockSize;
  settings.showWidgets = snap.settings.showWidgets;
  settings.iconStyle = snap.settings.iconStyle;
  settings.dockMag = snap.settings.dockMag;
  osHooks.applySettings?.();

  for (const k of Object.keys(vfs)) delete vfs[k];
  for (const [k, node] of Object.entries(snap.vfs)) vfs[k] = node;
  renderFinder();
  osHooks.renderDesktopIcons?.();

  notesState.data = snap.notes.map((n) => ({ ...n }));
  notesState.activeNote = snap.activeNote;
  renderNotesUI();

  for (const k of Object.keys(calEvents)) delete calEvents[k];
  Object.assign(calEvents, snap.calEvents);
  renderCal();

  if (openWindows.settings) renderSettingsTab('appearance');
  astralState.lastUndo = null;
  toast('Control Astral', 'Previous desktop changes were undone', '↩');
  renderAstralUI();
  renderRunBar();
}

function snapshotDesktopState() {
  const folderFiles: Record<string, string[]> = {};
  for (const folder of ['/Desktop', '/Documents', '/Downloads', '/Trash']) {
    folderFiles[folder] = [...(vfs[folder]?.children || [])];
  }
  const winIds = Object.keys(openWindows);
  const minimized = winIds.filter((id) => openWindows[id]?.el.classList.contains('minimized'));
  const activeTab = ddgActive();
  return {
    openWindows: winIds,
    minimizedWindows: minimized,
    appearance: {
      theme: settings.theme,
      wallpaper: settings.wallpaper,
      glassBlur: settings.glassBlur,
      dockSize: settings.dockSize,
      showWidgets: settings.showWidgets,
      iconStyle: settings.iconStyle,
      dockMag: settings.dockMag,
    },
    files: folderFiles,
    notes: notesState.data.slice(0, 12).map((n) => ({ title: n.title, preview: n.body.slice(0, 80) })),
    calendarEvents: { ...calEvents },
    calculatorDisplay: calcState.buf,
    browserUrl: activeTab?.url || 'ddg://home',
    browserTabCount: ddgState.tabs.length,
    eduTopic: eduState.topic || '',
    tracks: TRACKS.map((t, i) => ({ index: i, name: t.name })),
  };
}

/* ============================================
   LIVE ANIMATED DESKTOP CURSOR
   ============================================ */
function ensureCursor(): HTMLElement {
  if (cursorEl && cursorEl.isConnected) return cursorEl;
  const wrap = mk('div', 'astral-cursor-layer');
  wrap.id = 'astral-cursor';
  wrap.innerHTML = `
    <svg class="astral-cursor-arrow" width="22" height="26" viewBox="0 0 22 26" fill="none" aria-hidden="true">
      <path d="M2.5 2L19.5 13.5L11.2 14.9L7.2 22.8L2.5 2Z" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="6.2" cy="8.2" r="1.4" fill="#38bdf8"/>
    </svg>
    <div class="astral-cursor-label" id="astral-cursor-label">Control Astral</div>
  `;
  document.body.appendChild(wrap);
  cursorEl = wrap;
  cursorLblEl = wrap.querySelector('#astral-cursor-label');
  wrap.style.transform = `translate3d(${astralState.cursorX}px, ${astralState.cursorY}px, 0)`;
  return wrap;
}

function hideCursor(): void {
  if (cursorEl) {
    cursorEl.classList.remove('visible');
  }
}

function spawnClickRipple(x: number, y: number): void {
  const rip = mk('div', 'astral-click-ripple');
  rip.style.left = `${x}px`;
  rip.style.top = `${y}px`;
  document.body.appendChild(rip);
  setTimeout(() => rip.remove(), 520);
}

async function moveCursorTo(x: number, y: number, label: string, token: number): Promise<boolean> {
  if (!(await waitIfPaused(token))) return false;
  const el = ensureCursor();
  const clampedX = Math.max(12, Math.min(window.innerWidth - 28, Math.round(x)));
  const clampedY = Math.max(12, Math.min(window.innerHeight - 28, Math.round(y)));
  if (cursorLblEl) {
    cursorLblEl.textContent = label;
    cursorLblEl.classList.toggle('flip-left', clampedX > window.innerWidth - 240);
  }
  const dist = Math.hypot(clampedX - astralState.cursorX, clampedY - astralState.cursorY);
  const dur = speedMs(Math.max(200, Math.min(540, Math.round(dist * 0.52))));
  el.style.transitionDuration = `${dur}ms`;
  el.classList.add('visible');
  astralState.cursorX = clampedX;
  astralState.cursorY = clampedY;
  el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
  await sleep(dur + 40);
  return waitIfPaused(token);
}

async function glideToEl(
  target: Element | null,
  label: string,
  token: number,
  clickPulse = true
): Promise<boolean> {
  if (!target) return waitIfPaused(token);
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return waitIfPaused(token);
  const tx = rect.left + rect.width / 2;
  const ty = rect.top + rect.height / 2;
  const ok = await moveCursorTo(tx, ty, label, token);
  if (!ok) return false;
  if (clickPulse) {
    cursorEl?.classList.add('clicking');
    spawnClickRipple(tx, ty);
    await sleep(speedMs(140));
    cursorEl?.classList.remove('clicking');
  }
  return waitIfPaused(token);
}

async function typeIntoInput(
  el: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  token: number,
  replace = true
): Promise<boolean> {
  el.focus();
  if (replace) {
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const stepSize = astralState.speed === 'fast' ? Math.max(4, Math.ceil(text.length / 10)) : Math.max(1, Math.ceil(text.length / 42));
  const delay = speedMs(text.length > 180 ? 18 : 26);
  for (let i = 0; i < text.length; i += stepSize) {
    if (!(await waitIfPaused(token))) return false;
    el.value += text.slice(i, i + stepSize);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    if (el instanceof HTMLTextAreaElement) el.scrollTop = el.scrollHeight;
    await sleep(delay);
  }
  return true;
}

function findDockButton(appId: string): HTMLElement | null {
  const title = APP_META[appId]?.title;
  if (!title) return null;
  const items = Array.from(document.querySelectorAll<HTMLElement>('#dock .dock-item'));
  return items.find((b) => b.title === title) || null;
}

function ensureAppOpen(appId: string): void {
  if (!APP_META[appId]) return;
  osHooks.openApp?.(appId);
}

function ensureFolder(folder: string): string {
  const valid = ['/Desktop', '/Documents', '/Downloads', '/Trash'];
  return valid.includes(folder) ? folder : '/Documents';
}

function uniqueFileName(folder: string, rawName: string): string {
  const existing = new Set(vfs[folder]?.children || []);
  const clean = rawName.replace(/[\\/]+/g, '').trim() || 'Untitled.txt';
  if (!existing.has(clean)) return clean;
  const dot = clean.lastIndexOf('.');
  const base = dot > 0 ? clean.slice(0, dot) : clean;
  const ext = dot > 0 ? clean.slice(dot) : '';
  let n = 2;
  while (existing.has(`${base}_${n}${ext}`)) n++;
  return `${base}_${n}${ext}`;
}

function moveVfsFile(fromFolder: string, fileName: string, toFolder: string): string | null {
  const srcList = vfs[fromFolder]?.children || [];
  const match = srcList.find((n) => n.toLowerCase() === fileName.toLowerCase());
  if (!match) return null;
  const srcKey = `${fromFolder}/${match}`;
  const node = vfs[srcKey];
  if (!node) return null;
  const destName = uniqueFileName(toFolder, match);
  vfs[fromFolder].children = srcList.filter((n) => n !== match);
  vfs[toFolder].children = [...(vfs[toFolder].children || []), destName];
  vfs[`${toFolder}/${destName}`] = { ...node, name: destName };
  if (fromFolder !== toFolder || destName !== match) delete vfs[srcKey];
  return destName;
}

function arrangeWindows(layout: 'tile' | 'cascade' | 'center'): string {
  const ids = Object.keys(openWindows).filter(
    (id) => id !== 'astral' && !openWindows[id].el.classList.contains('minimized')
  );
  if (!ids.length) return 'No open windows to arrange';
  const { topBar, bottomDock } = getChromeMetrics();
  const availW = window.innerWidth - 20;
  const availH = window.innerHeight - topBar - bottomDock - 22;

  if (layout === 'center') {
    const id = ids[ids.length - 1];
    const w = openWindows[id].el;
    w.classList.remove('maximized');
    const ww = Math.min(w.offsetWidth || 640, availW);
    const wh = Math.min(w.offsetHeight || 460, availH);
    w.style.left = `${Math.max(10, Math.round((window.innerWidth - ww) / 2))}px`;
    w.style.top = `${Math.max(topBar + 8, Math.round(topBar + (availH - wh) / 2))}px`;
    osHooks.focusWindow?.(id);
    return `Centered ${APP_META[id]?.title || id}`;
  }

  if (layout === 'cascade') {
    ids.forEach((id, i) => {
      const w = openWindows[id].el;
      w.classList.remove('maximized');
      const ww = Math.min(680, Math.max(320, availW - 60));
      const wh = Math.min(480, Math.max(260, availH - 60));
      w.style.width = `${ww}px`;
      w.style.height = `${wh}px`;
      w.style.left = `${18 + (i % 6) * 28}px`;
      w.style.top = `${topBar + 14 + (i % 6) * 26}px`;
      osHooks.focusWindow?.(id);
    });
    return `Cascaded ${ids.length} windows`;
  }

  const cols = ids.length === 1 ? 1 : ids.length <= 4 ? 2 : 3;
  const rows = Math.ceil(ids.length / cols);
  const gap = 10;
  const cellW = Math.max(260, Math.floor((availW - gap * (cols - 1)) / cols));
  const cellH = Math.max(220, Math.floor((availH - gap * (rows - 1)) / rows));

  ids.forEach((id, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const w = openWindows[id].el;
    w.classList.remove('maximized');
    w.style.width = `${cellW}px`;
    w.style.height = `${cellH}px`;
    w.style.left = `${10 + col * (cellW + gap)}px`;
    w.style.top = `${10 + row * (cellH + gap)}px`;
    osHooks.focusWindow?.(id);
  });
  return `Tiled ${ids.length} window${ids.length === 1 ? '' : 's'}`;
}

function tokenizeCalcExpr(raw: string): string[] {
  const cleaned = raw.replace(/[^0-9+\-*/().]/g, '');
  const tokens: string[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if ('0123456789.'.includes(ch)) {
      let num = ch;
      while (i + 1 < cleaned.length && '0123456789.'.includes(cleaned[i + 1])) num += cleaned[++i];
      tokens.push(num);
    } else if ('+-*/'.includes(ch)) {
      tokens.push(ch);
    }
  }
  return tokens;
}

function evalSimpleMath(expr: string): number | null {
  try {
    const safe = expr.replace(/[^0-9+\-*/().\s]/g, '').trim();
    if (!safe) return null;
    const fn = new Function(`"use strict"; return (${safe});`);
    const v = fn();
    return typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(6)) : null;
  } catch {
    return null;
  }
}

/* ============================================
   REAL DESKTOP ACTION EXECUTOR
   ============================================ */
async function executeAction(action: AstralActionSpec, token: number): Promise<{ status: StepStatus; detail: string }> {
  if (!(await waitIfPaused(token))) return { status: 'skipped', detail: 'Cancelled' };
  const label = action.label || action.type.replace(/_/g, ' ');

  switch (action.type) {
    case 'open_app': {
      const id = action.appId || 'finder';
      if (!APP_META[id]) return { status: 'skipped', detail: `Unknown app: ${id}` };
      await glideToEl(findDockButton(id), label, token);
      ensureAppOpen(id);
      await sleep(speedMs(160));
      return { status: 'done', detail: `Opened ${APP_META[id].title}` };
    }

    case 'focus_app': {
      const id = action.appId || '';
      const w = openWindows[id];
      if (!w) {
        if (APP_META[id]) {
          await glideToEl(findDockButton(id), label, token);
          ensureAppOpen(id);
          return { status: 'done', detail: `Opened ${APP_META[id].title}` };
        }
        return { status: 'skipped', detail: 'Window not open' };
      }
      w.el.classList.remove('minimized');
      await glideToEl(w.el.querySelector('.win-hdr'), label, token);
      osHooks.focusWindow?.(id);
      return { status: 'done', detail: `Focused ${APP_META[id]?.title || id}` };
    }

    case 'minimize_app': {
      const id = action.appId || '';
      const w = openWindows[id];
      if (!w) return { status: 'skipped', detail: 'Window not open' };
      await glideToEl(w.el.querySelector('.tl-min'), label, token);
      osHooks.minimizeWindow?.(id);
      return { status: 'done', detail: `Minimized ${APP_META[id]?.title || id}` };
    }

    case 'maximize_app': {
      const id = action.appId || '';
      const w = openWindows[id];
      if (!w) return { status: 'skipped', detail: 'Window not open' };
      await glideToEl(w.el.querySelector('.tl-max'), label, token);
      osHooks.maximizeWindow?.(id);
      return { status: 'done', detail: `Zoomed ${APP_META[id]?.title || id}` };
    }

    case 'close_app': {
      const id = action.appId || '';
      const w = openWindows[id];
      if (!w) return { status: 'skipped', detail: 'Window not open' };
      await glideToEl(w.el.querySelector('.tl-close'), label, token);
      osHooks.closeWindow?.(id);
      return { status: 'done', detail: `Closed ${APP_META[id]?.title || id}` };
    }

    case 'close_all_windows': {
      const ids = Object.keys(openWindows).filter((id) => id !== 'astral');
      for (const id of ids) {
        if (!(await waitIfPaused(token))) return { status: 'skipped', detail: 'Cancelled' };
        await glideToEl(openWindows[id]?.el.querySelector('.tl-close') || null, `Closing ${APP_META[id]?.title || id}`, token);
        osHooks.closeWindow?.(id);
      }
      return { status: 'done', detail: `Closed ${ids.length} window${ids.length === 1 ? '' : 's'}` };
    }

    case 'arrange_windows': {
      const layout = action.layout || 'tile';
      await moveCursorTo(window.innerWidth * 0.5, window.innerHeight * 0.42, label, token);
      const msg = arrangeWindows(layout);
      await sleep(speedMs(180));
      return { status: 'done', detail: msg };
    }

    case 'set_appearance': {
      const changes: string[] = [];
      if (action.theme === 'dark' || action.theme === 'light') {
        settings.theme = action.theme;
        changes.push(`${action.theme} mode`);
      }
      if (action.wallpaper && WALLPAPERS[action.wallpaper]) {
        settings.wallpaper = action.wallpaper;
        changes.push(`${WALLPAPERS[action.wallpaper].name} wallpaper`);
      }
      if (typeof action.glassBlur === 'number') {
        settings.glassBlur = Math.max(6, Math.min(46, Math.round(action.glassBlur)));
        changes.push(`blur ${settings.glassBlur}px`);
      }
      if (typeof action.dockSize === 'number') {
        settings.dockSize = Math.max(38, Math.min(68, Math.round(action.dockSize)));
        changes.push(`dock ${settings.dockSize}px`);
      }
      if (typeof action.showWidgets === 'boolean') {
        settings.showWidgets = action.showWidgets;
        changes.push(action.showWidgets ? 'widgets shown' : 'widgets hidden');
      }
      if (action.iconStyle && ['default', 'dark', 'clear', 'tinted'].includes(action.iconStyle)) {
        settings.iconStyle = action.iconStyle;
        changes.push(`${action.iconStyle} icons`);
      }
      if (typeof action.dockMag === 'boolean') {
        settings.dockMag = action.dockMag;
        changes.push(action.dockMag ? 'magnification on' : 'magnification off');
      }
      await glideToEl(document.getElementById('mb-cc'), label, token);
      osHooks.applySettings?.();
      if (openWindows.settings) {
        renderSettingsTab(action.wallpaper ? 'wallpaper' : 'appearance');
      }
      await sleep(speedMs(180));
      return { status: 'done', detail: changes.length ? changes.join(' · ') : 'Appearance updated' };
    }

    case 'create_note': {
      await glideToEl(findDockButton('notes'), label, token);
      ensureAppOpen('notes');
      notesState.sketchMode = false;
      const newNote = { id: uid(), title: '', body: '' };
      notesState.data.unshift(newNote);
      notesState.activeNote = newNote.id;
      renderNotesUI();
      await sleep(speedMs(100));

      const slot = document.getElementById('notes-editor-slot');
      const titleIn = slot?.querySelector<HTMLInputElement>('input');
      const bodyIn = slot?.querySelector<HTMLTextAreaElement>('textarea');
      const titleText = (action.title || 'New Note').trim();
      const bodyText = action.body || '';
      if (titleIn) {
        await glideToEl(titleIn, 'Typing note title', token);
        await typeIntoInput(titleIn, titleText, token, true);
      } else {
        newNote.title = titleText;
      }
      if (bodyIn && bodyText) {
        await glideToEl(bodyIn, 'Writing note content', token);
        await typeIntoInput(bodyIn, bodyText, token, true);
      } else {
        newNote.body = bodyText;
      }
      renderNotesUI();
      return { status: 'done', detail: `Created note "${titleText}"` };
    }

    case 'update_note': {
      await glideToEl(findDockButton('notes'), label, token);
      ensureAppOpen('notes');
      notesState.sketchMode = false;
      const needle = (action.targetTitle || action.title || '').toLowerCase();
      const target =
        notesState.data.find((n) => needle && n.title.toLowerCase().includes(needle)) ||
        notesState.data.find((n) => n.id === notesState.activeNote) ||
        notesState.data[0];
      if (!target) return { status: 'skipped', detail: 'No note found to update' };
      notesState.activeNote = target.id;
      renderNotesUI();
      await sleep(speedMs(100));

      const slot = document.getElementById('notes-editor-slot');
      const titleIn = slot?.querySelector<HTMLInputElement>('input');
      const bodyIn = slot?.querySelector<HTMLTextAreaElement>('textarea');
      if (action.title && titleIn) {
        await glideToEl(titleIn, 'Updating note title', token);
        await typeIntoInput(titleIn, action.title, token, true);
      }
      if (typeof action.body === 'string' && bodyIn) {
        await glideToEl(bodyIn, 'Updating note text', token);
        await typeIntoInput(bodyIn, action.body, token, true);
      }
      return { status: 'done', detail: `Updated "${target.title}"` };
    }

    case 'delete_note': {
      const needle = (action.targetTitle || action.title || '').toLowerCase();
      const idx = notesState.data.findIndex((n) => needle && n.title.toLowerCase().includes(needle));
      if (idx < 0) return { status: 'skipped', detail: 'Matching note not found' };
      const removed = notesState.data.splice(idx, 1)[0];
      notesState.activeNote = notesState.data[0]?.id || null;
      if (openWindows.notes) renderNotesUI();
      return { status: 'done', detail: `Deleted note "${removed.title}"` };
    }

    case 'create_file': {
      const folder = ensureFolder(action.folder || '/Documents');
      const name = uniqueFileName(folder, action.fileName || 'New_File.txt');
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav(folder);
      await glideToEl(document.getElementById('finder-new-btn'), label, token);
      vfs[folder].children = [...(vfs[folder].children || []), name];
      vfs[`${folder}/${name}`] = { type: 'file', name, content: action.content || '' };
      renderFinder();
      osHooks.renderDesktopIcons?.();
      return { status: 'done', detail: `Created ${folder}/${name}` };
    }

    case 'move_file': {
      const from = ensureFolder(action.fromFolder || '/Desktop');
      const to = ensureFolder(action.toFolder || '/Documents');
      const fileName = action.fileName || '';
      if (!fileName) return { status: 'skipped', detail: 'Missing file name' };
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav(from);
      await glideToEl(document.getElementById('finder-grid'), label, token);
      const moved = moveVfsFile(from, fileName, to);
      if (!moved) return { status: 'skipped', detail: `Could not find ${fileName} in ${from}` };
      finderNav(to);
      osHooks.renderDesktopIcons?.();
      return { status: 'done', detail: `Moved ${moved} → ${to}` };
    }

    case 'rename_file': {
      const folder = ensureFolder(action.folder || '/Desktop');
      const list = vfs[folder]?.children || [];
      const curName = list.find((n) => n.toLowerCase() === (action.fileName || '').toLowerCase());
      if (!curName || !action.newFileName) return { status: 'skipped', detail: 'File not found' };
      const nextName = uniqueFileName(folder, action.newFileName);
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav(folder);
      const node = vfs[`${folder}/${curName}`];
      vfs[folder].children = list.map((n) => (n === curName ? nextName : n));
      vfs[`${folder}/${nextName}`] = { ...node, name: nextName };
      delete vfs[`${folder}/${curName}`];
      renderFinder();
      osHooks.renderDesktopIcons?.();
      return { status: 'done', detail: `Renamed ${curName} → ${nextName}` };
    }

    case 'delete_file': {
      const folder = ensureFolder(action.folder || '/Desktop');
      const fileName = action.fileName || '';
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav(folder);
      const moved = moveVfsFile(folder, fileName, '/Trash');
      if (!moved) return { status: 'skipped', detail: `Could not find ${fileName}` };
      renderFinder();
      osHooks.renderDesktopIcons?.();
      return { status: 'done', detail: `Moved ${moved} to Trash` };
    }

    case 'open_file': {
      const folder = ensureFolder(action.folder || '/Desktop');
      const match = (vfs[folder]?.children || []).find((n) => n.toLowerCase() === (action.fileName || '').toLowerCase());
      if (!match) return { status: 'skipped', detail: `Could not find ${action.fileName}` };
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav(folder);
      openFileModal(`${folder}/${match}`);
      return { status: 'done', detail: `Opened ${folder}/${match}` };
    }

    case 'organize_desktop': {
      const items = [...(vfs['/Desktop']?.children || [])];
      if (!items.length) return { status: 'done', detail: 'Desktop was already clean' };
      await glideToEl(findDockButton('finder'), label, token);
      ensureAppOpen('finder');
      finderNav('/Desktop');
      await glideToEl(document.getElementById('finder-grid'), 'Moving desktop files to Documents', token);
      const movedNames: string[] = [];
      for (const name of items) {
        const dest = moveVfsFile('/Desktop', name, '/Documents');
        if (dest) movedNames.push(dest);
      }
      finderNav('/Documents');
      osHooks.renderDesktopIcons?.();
      return { status: 'done', detail: `Moved ${movedNames.length} file${movedNames.length === 1 ? '' : 's'} to /Documents` };
    }

    case 'run_terminal': {
      const cmd = (action.command || 'ls').trim();
      await glideToEl(findDockButton('terminal'), label, token);
      ensureAppOpen('terminal');
      await sleep(speedMs(100));
      const inp = document.getElementById('term-in') as HTMLInputElement | null;
      if (inp) {
        await glideToEl(inp, `Typing: ${cmd}`, token);
        await typeIntoInput(inp, cmd, token, true);
        inp.value = '';
      }
      runTermCmd(cmd);
      await sleep(speedMs(180));
      return { status: 'done', detail: `Ran "${cmd}" in Terminal` };
    }

    case 'calculate': {
      const expr = (action.expression || '').trim();
      if (!expr) return { status: 'skipped', detail: 'No math expression given' };
      await glideToEl(findDockButton('calculator'), label, token);
      ensureAppOpen('calculator');
      await sleep(speedMs(100));

      const clearBtn = document.querySelector<HTMLButtonElement>('[data-ck="C"]');
      await glideToEl(clearBtn, 'Clearing calculator', token);
      calcKey('C');

      const tokens = tokenizeCalcExpr(expr);
      const hasParens = expr.includes('(') || expr.includes(')');
      if (!hasParens && tokens.length >= 1 && tokens.length <= 15) {
        for (const tok of tokens) {
          if (!(await waitIfPaused(token))) return { status: 'skipped', detail: 'Cancelled' };
          if ('+-*/'.includes(tok)) {
            const opBtn = document.querySelector<HTMLButtonElement>(`[data-ck="${tok}"]`);
            await glideToEl(opBtn, `Pressing ${tok}`, token);
            calcKey(tok);
          } else {
            for (const ch of tok) {
              const b = document.querySelector<HTMLButtonElement>(`[data-ck="${ch}"]`);
              await glideToEl(b, `Entering ${tok}`, token);
              calcKey(ch);
            }
          }
        }
        const eqBtn = document.querySelector<HTMLButtonElement>('[data-ck="="]');
        await glideToEl(eqBtn, 'Computing result', token);
        calcKey('=');
      } else {
        const val = evalSimpleMath(expr);
        if (val !== null) {
          calcState.buf = String(val);
          calcState.fresh = true;
          const disp = document.getElementById('calc-disp');
          if (disp) disp.textContent = calcState.buf;
        }
      }
      return { status: 'done', detail: `${expr} = ${calcState.buf}` };
    }

    case 'add_calendar_event': {
      const now = new Date();
      const key = action.dateKey || `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
      const title = (action.eventTitle || action.title || 'Scheduled Event').trim();
      const [yStr, mStr] = key.split('-');
      const y = Number(yStr) || now.getFullYear();
      const m = (Number(mStr) || now.getMonth() + 1) - 1;
      await glideToEl(findDockButton('calendar'), label, token);
      ensureAppOpen('calendar');
      calState.viewDate = new Date(y, m, 1);
      calEvents[key] = title;
      renderCal();
      await glideToEl(document.getElementById('cal-grid'), label, token);
      return { status: 'done', detail: `Added "${title}" on ${key}` };
    }

    case 'delete_calendar_event': {
      const key = action.dateKey || '';
      if (!key || !calEvents[key]) return { status: 'skipped', detail: 'No event found on that date' };
      const old = calEvents[key];
      delete calEvents[key];
      if (openWindows.calendar) renderCal();
      return { status: 'done', detail: `Removed "${old}" from ${key}` };
    }

    case 'browser_navigate': {
      const url = action.url || 'ddg://home';
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.(url);
      await sleep(speedMs(180));
      return { status: 'done', detail: `Opened ${url}` };
    }

    case 'browser_new_tab': {
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.(action.url || 'ddg://home');
      return { status: 'done', detail: `Opened new browser tab` };
    }

    case 'browser_search': {
      const q = action.query || '';
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.(`ddg://search?q=${encodeURIComponent(q)}`);
      return { status: 'done', detail: `Searching "${q}"` };
    }

    case 'browser_ai_ask': {
      const q = action.query || '';
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.(`ddg://ai?q=${encodeURIComponent(q)}`);
      return { status: 'done', detail: `Asked AI Chat: "${q}"` };
    }

    case 'browser_ultra_search': {
      const q = action.query || '';
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.(`ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=deep`);
      return { status: 'done', detail: `Launched 2.4 Ultra for "${q}"` };
    }

    case 'browser_breakout': {
      await glideToEl(findDockButton('ddg'), label, token);
      osHooks.openDDG?.('ddg://breakout');
      return { status: 'done', detail: 'Launched Breakout game' };
    }

    case 'youtube_open': {
      await glideToEl(findDockButton('youtube'), label, token);
      ensureAppOpen('youtube');
      return { status: 'done', detail: 'Opened YouTube' };
    }

    case 'edu_setup': {
      await glideToEl(findDockButton('edu'), label, token);
      if (action.essayType) eduState.essayType = action.essayType;
      if (action.citeStyle) eduState.citeStyle = action.citeStyle;
      osHooks.openEDU?.(action.query || action.title || '');
      if (action.draft) {
        osHooks.eduImportDraft?.({
          topic: action.title || action.query || eduState.topic,
          draft: action.draft,
          step: 'cleaner',
        });
      } else {
        osHooks.eduRefreshAllViews?.();
      }
      return { status: 'done', detail: 'Prepared EDU Essay Studio' };
    }

    case 'music_control': {
      await glideToEl(findDockButton('music'), label, token);
      ensureAppOpen('music');
      await sleep(speedMs(120));
      const playBtn = document.getElementById('mus-play');
      if (playBtn) await glideToEl(playBtn, label, token);
      const detail = controlMusicDirect(action.musicAction || 'toggle', action.trackIndex);
      return { status: 'done', detail };
    }

    case 'save_resume_code': {
      await glideToEl(document.getElementById('mb-save'), label, token);
      const res = osHooks.generateResumeCode?.();
      if (res) {
        osHooks.openResumeModal?.(res);
        return { status: 'done', detail: `Generated ${res.digits.toLocaleString()}-digit save code` };
      }
      osHooks.openResumeModal?.();
      return { status: 'done', detail: 'Opened Save / Resume Code dialog' };
    }

    case 'wait': {
      await sleep(speedMs(action.durationMs || 400));
      return { status: 'done', detail: 'Paused briefly' };
    }

    default:
      return { status: 'skipped', detail: `Unsupported action: ${action.type}` };
  }
}

/* ============================================
   FLOATING EXECUTION STRIP (WHEN RUNNING)
   ============================================ */
function isAstralBusy(phase: AstralPhase = astralState.phase): boolean {
  return (
    phase === 'precheck' ||
    phase === 'planning' ||
    phase === 'running' ||
    phase === 'paused' ||
    phase === 'verifying'
  );
}

function renderRunBar(): void {
  const show = isAstralBusy();

  if (!show) {
    runBarEl?.remove();
    runBarEl = null;
    return;
  }

  if (!runBarEl || !runBarEl.isConnected) {
    runBarEl = mk('div', 'astral-run-bar');
    runBarEl.id = 'astral-run-bar';
    document.body.appendChild(runBarEl);
  }

  const total = astralState.steps.length;
  const doneCount = astralState.steps.filter((s) => s.status === 'done' || s.status === 'skipped' || s.status === 'failed').length;
  const curStep = astralState.steps[astralState.activeIndex];
  const preMeta = astralState.precheckMeta;

  let statusText = 'Working…';
  if (astralState.phase === 'precheck') {
    const succ = preMeta?.succeededSources || 0;
    const tot = preMeta?.totalSources || (ULTRA_DEPTH_CONFIG[astralState.precheckDepth]?.id === 'fast' ? 15 : 35);
    statusText = `Checking 2.4 AI… ${succ}/${tot} sources`;
  } else if (astralState.phase === 'planning') {
    statusText = astralState.versionMode === '1.0a' ? 'Planning 2.4 AI-grounded steps…' : 'Planning desktop steps…';
  } else if (astralState.phase === 'verifying') {
    statusText = 'Verifying results via 2.4 AI…';
  } else if (astralState.phase === 'paused') {
    statusText = `Paused · ${doneCount}/${total}`;
  } else if (curStep) {
    statusText = curStep.spec.label;
  }

  const verTag = astralState.versionMode === '1.0a' ? '1.0 alpha' : '0.9 beta';
  const countText =
    astralState.phase === 'running' || astralState.phase === 'paused'
      ? `${Math.min(doneCount + 1, Math.max(1, total))}/${total}`
      : verTag;

  runBarEl.innerHTML = '';
  const lead = mk('div', 'astral-run-lead');
  const mark = mk('span', 'astral-run-mark', '◎');
  const txtWrap = mk('div', 'astral-run-text');
  txtWrap.append(
    mk('span', 'astral-run-title', 'Control Astral'),
    mk('span', 'astral-run-sep', '·'),
    mk('span', 'astral-run-step', statusText)
  );
  lead.append(mark, txtWrap);

  const controls = mk('div', 'astral-run-controls');
  const cnt = mk('span', 'astral-run-count', countText);

  const spdBtn = mk('button', 'astral-bar-btn', astralState.speed === 'fast' ? 'Fast' : 'Normal');
  spdBtn.type = 'button';
  spdBtn.onclick = () => {
    astralState.speed = astralState.speed === 'normal' ? 'fast' : 'normal';
    renderRunBar();
    renderAstralUI();
  };

  const pauseBtn = mk('button', 'astral-bar-btn', astralState.phase === 'paused' ? 'Resume' : 'Pause');
  pauseBtn.type = 'button';
  pauseBtn.disabled = astralState.phase !== 'running' && astralState.phase !== 'paused';
  pauseBtn.onclick = () => {
    if (astralState.phase === 'paused') {
      astralState.phase = 'running';
      pauseResolver?.();
      pauseResolver = null;
    } else if (astralState.phase === 'running') {
      astralState.phase = 'paused';
    }
    renderRunBar();
    renderAstralUI();
  };

  const stopBtn = mk('button', 'astral-bar-btn danger', 'Stop');
  stopBtn.type = 'button';
  stopBtn.onclick = () => stopAstralRun();

  const openBtn = mk('button', 'astral-bar-btn', 'Open');
  openBtn.type = 'button';
  openBtn.onclick = () => openAstral();

  controls.append(cnt, spdBtn, pauseBtn, stopBtn, openBtn);
  runBarEl.append(lead, controls);
}

/* ============================================
   2.4 AI PRE-CHECK & POST-RUN VERIFICATION
   ============================================ */
function buildUltraContextPayload() {
  const meta = astralState.precheckMeta;
  if (!meta) return undefined;
  return {
    depth: astralState.precheckDepth,
    succeededSources: meta.succeededSources,
    totalSources: meta.totalSources,
    reportText: meta.reportText,
    items: meta.items.slice(0, 8).map((it) => ({
      title: it.title,
      source: it.source,
      snippet: it.snippet,
    })),
  };
}

function runUltraPrecheck(
  task: string,
  depth: UltraDepthId,
  token: number
): Promise<{ meta: UltraSearchMeta; warning?: string }> {
  const meta = createEmptyUltraMeta(task, depth);
  astralState.precheckDepth = depth;
  astralState.precheckMeta = meta;
  astralState.precheckWarning = '';
  renderAstralUI();
  renderRunBar();

  return new Promise((resolve, reject) => {
    let settled = false;
    let softTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (warn?: string) => {
      if (settled) return;
      settled = true;
      if (softTimer) clearTimeout(softTimer);
      precheckHandle = null;
      resolve({ meta, warning: warn });
    };

    const fail = (errMsg: string) => {
      if (settled) return;
      settled = true;
      if (softTimer) clearTimeout(softTimer);
      precheckHandle = null;
      reject(new Error(errMsg));
    };

    softTimer = setTimeout(() => {
      if (token !== activeRunToken) {
        finish();
        return;
      }
      if (precheckHandle) {
        precheckHandle.abort();
        precheckHandle = null;
      }
      const depthLabel = ULTRA_DEPTH_CONFIG[depth]?.label || depth;
      finish(
        `2.4 AI (${depthLabel}) reached time cap with ${meta.succeededSources}/${meta.totalSources} sources; proceeding with captured context.`
      );
    }, PRECHECK_SOFT_TIMEOUT_MS);

    precheckHandle = runUltraSearchStream({
      query: task,
      depth,
      meta,
      onUpdate: (phase) => {
        if (token !== activeRunToken) {
          finish();
          return;
        }
        renderAstralUI();
        renderRunBar();

        if (phase === 'done') {
          finish();
        } else if (phase === 'error') {
          const msg = meta.error || '2.4 AI pre-check encountered an error.';
          if (/api key|not configured|503/i.test(msg) && meta.succeededSources === 0 && !meta.reportText.trim()) {
            fail(msg);
          } else {
            finish(msg);
          }
        }
      },
    });
  });
}

async function runPostVerify(opts: {
  task: string;
  preState: Record<string, unknown>;
  postState: Record<string, unknown>;
  token: number;
}): Promise<AstralVerification> {
  const depthCfg = ULTRA_DEPTH_CONFIG[astralState.precheckDepth] || ULTRA_DEPTH_CONFIG.deep;
  const meta = astralState.precheckMeta;
  const ctrl = new AbortController();
  abortPlannerCtrl = ctrl;

  try {
    const resp = await fetch('/api/astral/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task: opts.task,
        preState: opts.preState,
        postState: opts.postState,
        steps: astralState.steps.map((s) => ({
          type: s.spec.type,
          label: s.spec.label,
          status: s.status,
          detail: s.detail || '',
        })),
        ultraContext: buildUltraContextPayload() || {
          depth: astralState.precheckDepth,
          succeededSources: 0,
          totalSources: depthCfg.id === 'fast' ? 15 : depthCfg.id === 'exhaustive' ? 60 : 35,
          reportText: '',
        },
      }),
      signal: ctrl.signal,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Verification failed (${resp.status}).`);
    }
    const verdict: AstralVerdict =
      data.verdict === 'verified' || data.verdict === 'partial' || data.verdict === 'mismatch'
        ? data.verdict
        : 'partial';
    return {
      verdict,
      headline: String(data.headline || '2.4 AI verification complete.'),
      checks: Array.isArray(data.checks) ? data.checks : [],
      correctionSummary: typeof data.correctionSummary === 'string' ? data.correctionSummary : undefined,
      fixActions: Array.isArray(data.fixActions) ? data.fixActions : [],
      modelUsed: String(data.modelUsed || 'gemini-helium'),
      sourcesCount: meta?.succeededSources || 0,
      totalSources: meta?.totalSources || (depthCfg.id === 'fast' ? 15 : depthCfg.id === 'exhaustive' ? 60 : 35),
      depthLabel: depthCfg.label,
    };
  } catch (err: unknown) {
    if (opts.token !== activeRunToken) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : 'Unable to reach 2.4 AI verifier.';
    return {
      verdict: 'partial',
      headline: '2.4 AI post-run check could not finish.',
      checks: [
        {
          check: '2.4 AI verification request',
          status: 'warn',
          evidence: msg,
        },
      ],
      fixActions: [],
      modelUsed: 'gemini-helium',
      sourcesCount: meta?.succeededSources || 0,
      totalSources: meta?.totalSources || (depthCfg.id === 'fast' ? 15 : depthCfg.id === 'exhaustive' ? 60 : 35),
      depthLabel: depthCfg.label,
      verifyError: msg,
    };
  } finally {
    if (abortPlannerCtrl === ctrl) abortPlannerCtrl = null;
  }
}

/* ============================================
   RUN ORCHESTRATION
   ============================================ */
export function stopAstralRun(): void {
  activeRunToken++;
  precheckHandle?.abort();
  precheckHandle = null;
  abortPlannerCtrl?.abort();
  abortPlannerCtrl = null;
  if (pauseResolver) {
    pauseResolver();
    pauseResolver = null;
  }
  astralState.steps.forEach((s) => {
    if (s.status === 'queued' || s.status === 'working') s.status = 'skipped';
  });
  astralState.phase = 'done';
  astralState.completionNote = 'Stopped by user.';
  astralState.activeIndex = -1;
  hideCursor();
  renderRunBar();
  if (openWindows.astral) {
    openWindows.astral.el.classList.remove('minimized');
    osHooks.focusWindow?.('astral');
  }
  renderAstralUI();
}

export async function runAstralTask(rawTask: string): Promise<void> {
  const task = rawTask.trim();
  if (!task) return;

  stopAstralRun();
  const token = ++activeRunToken;
  const runMode = astralState.versionMode;
  const preState = snapshotDesktopState();

  astralState.phase = runMode === '1.0a' ? 'precheck' : 'planning';
  astralState.currentTask = task;
  astralState.summary = '';
  astralState.completionNote = '';
  astralState.modelUsed = '';
  astralState.error = '';
  astralState.steps = [];
  astralState.activeIndex = -1;
  astralState.showHistory = false;
  astralState.precheckMeta = null;
  astralState.precheckWarning = '';
  astralState.verification = null;
  astralState.lastPreState = preState;
  renderAstralUI();
  renderRunBar();

  if (runMode === '1.0a') {
    const depth = getSavedUltraDepth();
    try {
      const preRes = await runUltraPrecheck(task, depth, token);
      if (token !== activeRunToken) return;
      if (preRes.warning) {
        astralState.precheckWarning = preRes.warning;
      }
    } catch (preErr: unknown) {
      if (token !== activeRunToken) return;
      const msg = preErr instanceof Error ? preErr.message : '2.4 AI pre-check failed.';
      astralState.phase = 'error';
      astralState.error = msg;
      renderRunBar();
      renderAstralUI();
      return;
    }
    astralState.phase = 'planning';
    renderAstralUI();
    renderRunBar();
  }

  abortPlannerCtrl = new AbortController();
  let plan: {
    summary: string;
    completionNote: string;
    modelUsed: string;
    actions: AstralActionSpec[];
  };

  try {
    const resp = await fetch('/api/astral/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        task,
        mode: runMode,
        desktopState: preState,
        ultraContext: runMode === '1.0a' ? buildUltraContextPayload() : undefined,
        history: astralState.history.slice(0, 4).map((h) => ({ task: h.task, summary: h.summary })),
      }),
      signal: abortPlannerCtrl.signal,
    });
    const data = await resp.json().catch(() => ({}));
    if (token !== activeRunToken) return;
    if (!resp.ok || !Array.isArray(data.actions) || !data.actions.length) {
      throw new Error(data.error || `Planner failed (${resp.status}).`);
    }
    plan = {
      summary: data.summary || `Executing ${data.actions.length} desktop actions.`,
      completionNote: data.completionNote || 'All desktop steps finished.',
      modelUsed: data.modelUsed || 'gemini-helium',
      actions: data.actions,
    };
  } catch (err: unknown) {
    if (token !== activeRunToken) return;
    const msg = err instanceof Error ? err.message : 'Unable to reach Control Astral planner.';
    astralState.phase = 'error';
    astralState.error = msg;
    renderRunBar();
    renderAstralUI();
    return;
  } finally {
    abortPlannerCtrl = null;
  }

  astralState.lastUndo = captureUndoSnapshot();
  astralState.summary = plan.summary;
  astralState.completionNote = plan.completionNote;
  astralState.modelUsed = plan.modelUsed;
  astralState.steps = plan.actions.map((spec) => ({ spec, status: 'queued' }));
  astralState.phase = 'running';

  // Tuck Control Astral window out of the way so the user can watch the live desktop
  if (openWindows.astral) {
    osHooks.minimizeWindow?.('astral');
  }

  renderAstralUI();
  renderRunBar();

  let doneCount = 0;
  for (let i = 0; i < astralState.steps.length; i++) {
    if (!(await waitIfPaused(token))) break;
    astralState.activeIndex = i;
    astralState.steps[i].status = 'working';
    renderRunBar();
    renderAstralUI();

    try {
      const outcome = await executeAction(astralState.steps[i].spec, token);
      if (token !== activeRunToken) break;
      astralState.steps[i].status = outcome.status;
      astralState.steps[i].detail = outcome.detail;
      if (outcome.status === 'done') doneCount++;
    } catch (stepErr: unknown) {
      astralState.steps[i].status = 'failed';
      astralState.steps[i].detail = stepErr instanceof Error ? stepErr.message : 'Step failed';
    }
    renderRunBar();
    renderAstralUI();
  }

  if (token !== activeRunToken) return;
  astralState.activeIndex = -1;
  hideCursor();

  let verdict: AstralVerdict | undefined;
  if (runMode === '1.0a') {
    astralState.phase = 'verifying';
    renderRunBar();
    renderAstralUI();
    try {
      const verifyRes = await runPostVerify({
        task,
        preState,
        postState: snapshotDesktopState(),
        token,
      });
      if (token !== activeRunToken) return;
      astralState.verification = verifyRes;
      verdict = verifyRes.verdict;
    } catch {
      if (token !== activeRunToken) return;
    }
  }

  astralState.phase = 'done';

  const entry: AstralHistoryEntry = {
    id: uid(),
    task,
    summary: plan.summary,
    completionNote: plan.completionNote,
    modelUsed: plan.modelUsed,
    versionMode: runMode,
    verdict,
    stepsDone: doneCount,
    stepsTotal: astralState.steps.length,
    timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  };
  astralState.history = [entry, ...astralState.history].slice(0, 20);
  saveHistory();

  renderRunBar();
  if (runMode === '1.0a' && astralState.verification) {
    const label =
      astralState.verification.verdict === 'verified'
        ? '2.4 AI Verified'
        : astralState.verification.verdict === 'partial'
          ? '2.4 AI Partial'
          : '2.4 AI Needs Attention';
    toast('Control Astral 1.0 alpha', `${label} · ${doneCount}/${astralState.steps.length} steps`, '◎');
  } else {
    toast('Control Astral 0.9 beta', `${doneCount}/${astralState.steps.length} steps completed`, '◎');
  }
  if (openWindows.astral) {
    openWindows.astral.el.classList.remove('minimized');
    osHooks.focusWindow?.('astral');
  }
  renderAstralUI();
}

async function runVerificationFix(): Promise<void> {
  const ver = astralState.verification;
  if (!ver || !ver.fixActions.length || isAstralBusy()) return;
  const token = ++activeRunToken;

  const baseIdx = astralState.steps.length;
  const addedSteps: AstralRunStep[] = ver.fixActions.map((spec) => ({ spec, status: 'queued' }));
  astralState.steps = [...astralState.steps, ...addedSteps];
  astralState.phase = 'running';

  if (openWindows.astral) {
    osHooks.minimizeWindow?.('astral');
  }
  renderAstralUI();
  renderRunBar();

  for (let offset = 0; offset < addedSteps.length; offset++) {
    const i = baseIdx + offset;
    if (!(await waitIfPaused(token))) break;
    astralState.activeIndex = i;
    astralState.steps[i].status = 'working';
    renderRunBar();
    renderAstralUI();

    try {
      const outcome = await executeAction(astralState.steps[i].spec, token);
      if (token !== activeRunToken) break;
      astralState.steps[i].status = outcome.status;
      astralState.steps[i].detail = outcome.detail;
    } catch (stepErr: unknown) {
      astralState.steps[i].status = 'failed';
      astralState.steps[i].detail = stepErr instanceof Error ? stepErr.message : 'Fix step failed';
    }
    renderRunBar();
    renderAstralUI();
  }

  if (token !== activeRunToken) return;
  astralState.activeIndex = -1;
  hideCursor();

  astralState.phase = 'verifying';
  renderRunBar();
  renderAstralUI();

  try {
    const nextVerify = await runPostVerify({
      task: astralState.currentTask,
      preState: astralState.lastPreState || snapshotDesktopState(),
      postState: snapshotDesktopState(),
      token,
    });
    if (token !== activeRunToken) return;
    astralState.verification = nextVerify;
    toast(
      'Control Astral 1.0 alpha',
      nextVerify.verdict === 'verified' ? 'Fixes applied & verified by 2.4 AI' : 'Re-checked desktop via 2.4 AI',
      '◎'
    );
  } catch {
    if (token !== activeRunToken) return;
  }

  astralState.phase = 'done';
  renderRunBar();
  if (openWindows.astral) {
    openWindows.astral.el.classList.remove('minimized');
    osHooks.focusWindow?.('astral');
  }
  renderAstralUI();
}

async function reverifyCurrentState(): Promise<void> {
  if (!astralState.currentTask || isAstralBusy()) return;
  const token = ++activeRunToken;
  astralState.phase = 'verifying';
  renderRunBar();
  renderAstralUI();

  try {
    const nextVerify = await runPostVerify({
      task: astralState.currentTask,
      preState: astralState.lastPreState || snapshotDesktopState(),
      postState: snapshotDesktopState(),
      token,
    });
    if (token !== activeRunToken) return;
    astralState.verification = nextVerify;
  } catch {
    if (token !== activeRunToken) return;
  }

  astralState.phase = 'done';
  renderRunBar();
  renderAstralUI();
}

/* ============================================
   WINDOW UI
   ============================================ */
function statusLabel(s: StepStatus): string {
  switch (s) {
    case 'queued':
      return 'Queued';
    case 'working':
      return 'Working';
    case 'done':
      return 'Done';
    case 'skipped':
      return 'Skipped';
    case 'failed':
      return 'Failed';
  }
}

function verdictDisplay(v: AstralVerdict): { label: string; cls: string } {
  if (v === 'verified') return { label: 'Verified', cls: 'pass' };
  if (v === 'mismatch') return { label: 'Needs Attention', cls: 'fail' };
  return { label: 'Partial', cls: 'warn' };
}

function buildVerificationCard(ver: AstralVerification): HTMLElement {
  const card = mk('div', 'astral-verify-card');
  const vInfo = verdictDisplay(ver.verdict);

  const head = mk('div', 'astral-verdict-row');
  const badge = mk('span', `astral-verdict-tag ${vInfo.cls}`, `2.4 AI · ${vInfo.label}`);
  const meta = mk(
    'span',
    'astral-verify-meta',
    `${ver.depthLabel} · ${ver.sourcesCount}/${ver.totalSources} sources · ${ver.modelUsed}`
  );
  head.append(badge, meta);
  card.appendChild(head);

  card.appendChild(mk('div', 'astral-verify-headline', ver.headline));

  if (ver.checks.length) {
    const list = mk('div', 'astral-verify-list');
    ver.checks.forEach((chk) => {
      const row = mk('div', 'astral-verify-row');
      const stLabel = chk.status === 'pass' ? 'Pass' : chk.status === 'fail' ? 'Fail' : 'Warn';
      const st = mk('span', `astral-verify-st state-${chk.status}`, stLabel);
      const body = mk('div', 'astral-verify-copy');
      body.append(mk('div', 'astral-verify-chk', chk.check), mk('div', 'astral-verify-ev', chk.evidence));
      row.append(st, body);
      list.appendChild(row);
    });
    card.appendChild(list);
  }

  if (ver.correctionSummary && ver.fixActions.length) {
    card.appendChild(mk('div', 'astral-verify-fix-note', ver.correctionSummary));
  }

  const acts = mk('div', 'astral-verify-acts');
  if (ver.fixActions.length) {
    const fixBtn = mk('button', 'btn astral-primary-btn', `Apply Fix Steps (${ver.fixActions.length})`);
    fixBtn.type = 'button';
    fixBtn.onclick = () => void runVerificationFix();
    acts.appendChild(fixBtn);
  }
  const reBtn = mk('button', 'btn astral-secondary-btn', 'Re-verify via 2.4 AI');
  reBtn.type = 'button';
  reBtn.onclick = () => void reverifyCurrentState();
  acts.appendChild(reBtn);

  card.appendChild(acts);
  return card;
}

export function renderAstralUI(): void {
  const root = windowBodyRef;
  if (!root || !root.isConnected) return;

  const prevInput = root.querySelector<HTMLTextAreaElement>('#astral-task-in');
  const draftVal = pendingPrefillTask || prevInput?.value || '';
  if (pendingPrefillTask) pendingPrefillTask = '';

  const busy = isAstralBusy();
  const depthId = getSavedUltraDepth();
  const depthCfg = ULTRA_DEPTH_CONFIG[depthId] || ULTRA_DEPTH_CONFIG.deep;

  root.innerHTML = '';
  const shell = mk('div', 'astral-shell');

  // Top Header (single row: brand + 0.9 beta / 1.0 alpha switcher + speed + history)
  const top = mk('div', 'astral-top');
  const brand = mk('div', 'astral-brand');
  brand.append(
    mk('span', 'astral-title', 'Control Astral'),
    mk('span', 'astral-sep', '·'),
    mk('span', 'astral-ver', astralState.versionMode === '1.0a' ? '1.0 alpha' : '0.9 beta')
  );

  const topActs = mk('div', 'astral-top-acts');

  const verSeg = mk('div', 'astral-seg');
  verSeg.setAttribute('role', 'tablist');
  verSeg.setAttribute('aria-label', 'Control Astral version');
  (
    [
      { id: '0.9b', label: '0.9 beta' },
      { id: '1.0a', label: '1.0 alpha' },
    ] as const
  ).forEach((v) => {
    const b = mk('button', 'astral-seg-btn' + (astralState.versionMode === v.id ? ' active' : ''), v.label);
    b.type = 'button';
    b.disabled = busy;
    b.onclick = () => {
      if (busy || astralState.versionMode === v.id) return;
      astralState.versionMode = v.id;
      saveVersionMode(v.id);
      renderAstralUI();
      renderRunBar();
    };
    verSeg.appendChild(b);
  });

  const speedSeg = mk('div', 'astral-seg');
  (['normal', 'fast'] as SpeedMode[]).forEach((mode) => {
    const b = mk('button', 'astral-seg-btn' + (astralState.speed === mode ? ' active' : ''), mode === 'normal' ? 'Normal' : 'Fast');
    b.type = 'button';
    b.onclick = () => {
      astralState.speed = mode;
      renderAstralUI();
      renderRunBar();
    };
    speedSeg.appendChild(b);
  });

  const histBtn = mk('button', 'astral-ghost-btn' + (astralState.showHistory ? ' active' : ''), astralState.showHistory ? 'Back' : 'History');
  histBtn.type = 'button';
  histBtn.onclick = () => {
    astralState.showHistory = !astralState.showHistory;
    renderAstralUI();
  };

  topActs.append(verSeg, speedSeg, histBtn);
  top.append(brand, topActs);
  shell.appendChild(top);

  // Composer
  const composer = mk('form', 'astral-composer');
  const ta = mk('textarea', 'astral-input') as HTMLTextAreaElement;
  ta.id = 'astral-task-in';
  ta.rows = 2;
  ta.placeholder =
    astralState.versionMode === '1.0a'
      ? 'Tell Control Astral 1.0 alpha what to verify via 2.4 AI and run on your desktop…'
      : 'Tell Control Astral what you don’t want to do on your desktop…';
  ta.value = draftVal;

  const compFoot = mk('div', 'astral-composer-foot');
  const hint = mk(
    'span',
    'astral-hint' + (astralState.versionMode === '1.0a' ? ' astral-depth-line' : ''),
    astralState.versionMode === '1.0a'
      ? `2.4 AI pre-check & verify · ${depthCfg.label} (${depthCfg.sourcesHint}) matched to DuckDuckGo`
      : 'Runs directly on Finder, Notes, Calendar, Calculator, Terminal, Browser & Settings'
  );
  const btnRow = mk('div', 'astral-btn-row');
  if (astralState.lastUndo && (astralState.phase === 'done' || astralState.phase === 'idle')) {
    const undoBtn = mk('button', 'btn astral-secondary-btn', 'Undo last');
    undoBtn.type = 'button';
    undoBtn.onclick = () => applyUndoLastRun();
    btnRow.appendChild(undoBtn);
  }
  const runBtn = mk(
    'button',
    'btn astral-primary-btn',
    busy ? 'Stop' : astralState.versionMode === '1.0a' ? 'Check & Run' : 'Run on Desktop'
  );
  runBtn.type = busy ? 'button' : 'submit';
  if (busy) {
    runBtn.onclick = () => stopAstralRun();
  }
  btnRow.appendChild(runBtn);
  compFoot.append(hint, btnRow);
  composer.append(ta, compFoot);

  composer.onsubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    const val = ta.value.trim();
    if (!val) return;
    ta.value = '';
    void runAstralTask(val);
  };
  ta.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!busy && ta.value.trim()) {
        const val = ta.value.trim();
        ta.value = '';
        void runAstralTask(val);
      }
    }
  };
  shell.appendChild(composer);

  // Content area
  const content = mk('div', 'astral-content');

  if (astralState.showHistory) {
    const hHead = mk('div', 'astral-section-head');
    hHead.append(mk('span', '', 'Recent delegated runs'));
    if (astralState.history.length) {
      const clr = mk('button', 'astral-text-link', 'Clear history');
      clr.type = 'button';
      clr.onclick = () => {
        astralState.history = [];
        saveHistory();
        renderAstralUI();
      };
      hHead.appendChild(clr);
    }
    content.appendChild(hHead);
    if (!astralState.history.length) {
      content.appendChild(mk('div', 'astral-empty', 'No completed desktop runs yet. Give Control Astral a task above to start.'));
    } else {
      const list = mk('div', 'astral-ledger');
      astralState.history.forEach((h) => {
        const row = mk('div', 'astral-hist-row');
        const info = mk('div', 'astral-hist-info');
        const verLabel = h.versionMode === '1.0a' ? '1.0 alpha' : '0.9 beta';
        const verdictTxt = h.verdict ? ` · 2.4 AI ${verdictDisplay(h.verdict).label}` : '';
        info.append(
          mk('div', 'astral-hist-task', h.task),
          mk('div', 'astral-hist-meta', `${verLabel}${verdictTxt} · ${h.stepsDone}/${h.stepsTotal} steps · ${h.timestamp} · ${h.modelUsed}`)
        );
        const rerun = mk('button', 'astral-ghost-btn', 'Run again');
        rerun.type = 'button';
        rerun.onclick = () => void runAstralTask(h.task);
        row.append(info, rerun);
        list.appendChild(row);
      });
      content.appendChild(list);
    }
  } else if (astralState.phase === 'error') {
    const errBox = mk('div', 'astral-error-box');
    errBox.append(
      mk('div', 'astral-error-title', 'Could not complete this run'),
      mk('div', 'astral-error-msg', astralState.error || 'Please try rephrasing or check your connection.')
    );
    const retry = mk('button', 'btn astral-secondary-btn', 'Try again');
    retry.type = 'button';
    retry.onclick = () => {
      pendingPrefillTask = astralState.currentTask;
      astralState.phase = 'idle';
      astralState.error = '';
      renderAstralUI();
    };
    errBox.appendChild(retry);
    content.appendChild(errBox);
  } else if (astralState.phase === 'precheck') {
    const preMeta = astralState.precheckMeta;
    const preCfg = ULTRA_DEPTH_CONFIG[astralState.precheckDepth] || depthCfg;
    const succ = preMeta?.succeededSources || 0;
    const tot = preMeta?.totalSources || (preCfg.id === 'fast' ? 15 : preCfg.id === 'exhaustive' ? 60 : 35);
    const preBox = mk('div', 'astral-precheck-card');
    const preHead = mk('div', 'astral-precheck-head');
    preHead.append(
      mk('div', 'astral-planning-title', `2.4 AI Pre-Check · ${preCfg.label}`),
      mk('span', 'astral-precheck-tally', `${succ}/${tot} sources · ${preMeta?.totalItems || 0} findings`)
    );
    preBox.appendChild(preHead);
    preBox.appendChild(
      mk(
        'div',
        'astral-planning-sub',
        preMeta?.reportText?.trim()
          ? preMeta.reportText.trim().slice(0, 420)
          : `Sweeping ${preCfg.sourcesHint} before planning desktop actions for "${astralState.currentTask}"…`
      )
    );
    content.appendChild(preBox);
  } else if (astralState.phase === 'planning') {
    const planBox = mk('div', 'astral-planning');
    planBox.append(
      mk('div', 'astral-planning-title', `Planning "${astralState.currentTask}"`),
      mk(
        'div',
        'astral-planning-sub',
        astralState.versionMode === '1.0a' && astralState.precheckMeta
          ? `Grounding steps with ${astralState.precheckMeta.succeededSources}/${astralState.precheckMeta.totalSources} 2.4 AI sources and live desktop state…`
          : 'Inspecting open windows, files, notes, and calendar…'
      )
    );
    if (astralState.precheckWarning) {
      planBox.appendChild(mk('div', 'astral-precheck-warn', astralState.precheckWarning));
    }
    content.appendChild(planBox);
  } else if (astralState.steps.length > 0) {
    if (astralState.phase === 'verifying') {
      const verSpin = mk('div', 'astral-planning');
      verSpin.append(
        mk('div', 'astral-planning-title', 'Verifying desktop outcome via 2.4 AI…'),
        mk('div', 'astral-planning-sub', 'Comparing before/after desktop state and executed steps against your request.')
      );
      content.appendChild(verSpin);
    } else if (astralState.verification) {
      content.appendChild(buildVerificationCard(astralState.verification));
    }

    if (astralState.precheckWarning && !astralState.verification) {
      content.appendChild(mk('div', 'astral-precheck-warn', astralState.precheckWarning));
    }

    const summaryBox = mk('div', 'astral-summary-row');
    const sumLeft = mk('div', 'astral-summary-copy');
    sumLeft.append(
      mk('div', 'astral-summary-task', astralState.currentTask),
      mk('div', 'astral-summary-note', astralState.phase === 'done' ? astralState.completionNote : astralState.summary)
    );
    const sumMeta = mk('div', 'astral-summary-meta');
    const doneCnt = astralState.steps.filter((s) => s.status === 'done').length;
    sumMeta.textContent = `${doneCnt}/${astralState.steps.length} done${astralState.modelUsed ? ` · ${astralState.modelUsed}` : ''}`;
    summaryBox.append(sumLeft, sumMeta);
    content.appendChild(summaryBox);

    const ledger = mk('div', 'astral-ledger');
    astralState.steps.forEach((step, idx) => {
      const row = mk('div', `astral-step-row state-${step.status}`);
      const num = mk('span', 'astral-step-num', String(idx + 1).padStart(2, '0'));
      const main = mk('div', 'astral-step-main');
      main.append(mk('div', 'astral-step-label', step.spec.label));
      if (step.detail) main.append(mk('div', 'astral-step-detail', step.detail));
      const stateEl = mk('span', `astral-step-state state-${step.status}`, statusLabel(step.status));
      row.append(num, main, stateEl);
      ledger.appendChild(row);
    });
    content.appendChild(ledger);
  } else {
    const sHead = mk('div', 'astral-section-head');
    sHead.append(mk('span', '', 'Quick tasks to hand off'));
    content.appendChild(sHead);
    const grid = mk('div', 'astral-starters');
    STARTER_TASKS.forEach((taskText) => {
      const btn = mk('button', 'astral-starter-btn', taskText);
      btn.type = 'button';
      btn.onclick = () => void runAstralTask(taskText);
      grid.appendChild(btn);
    });
    content.appendChild(grid);
  }

  shell.appendChild(content);
  root.appendChild(shell);
}

export function mountAstral(body: HTMLElement): void {
  windowBodyRef = body;
  renderAstralUI();
  setTimeout(() => {
    body.querySelector<HTMLTextAreaElement>('#astral-task-in')?.focus();
  }, 40);
}

export function openAstral(task?: string): void {
  if (task && task.trim()) {
    pendingPrefillTask = task.trim();
  }
  osHooks.openApp?.('astral');
  if (openWindows.astral) {
    openWindows.astral.el.classList.remove('minimized');
    osHooks.focusWindow?.('astral');
  }
  renderAstralUI();
  if (task && task.trim()) {
    void runAstralTask(task.trim());
  }
}

export function teardownAstral(): void {
  activeRunToken++;
  precheckHandle?.abort();
  precheckHandle = null;
  abortPlannerCtrl?.abort();
  abortPlannerCtrl = null;
  if (pauseResolver) {
    pauseResolver();
    pauseResolver = null;
  }
  cursorEl?.remove();
  cursorEl = null;
  cursorLblEl = null;
  runBarEl?.remove();
  runBarEl = null;
  windowBodyRef = null;
}
