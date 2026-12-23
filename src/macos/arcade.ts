import {
  CODER_TIER_CONFIG,
  CODER_TIER_ORDER,
  CoderTierId,
  ENGINE_X_TIER_CONFIG,
  ENGINE_X_TIER_ORDER,
  EngineXTierId,
  MODEL_CATEGORY_TABS,
  ModelCategoryId,
  getModelEntry,
  getModelsByCategory,
} from './constants';
import { settings } from './state';
import { enterGameFullscreen, exitGameFullscreen, mk } from './utils';
import { mountYtShortsFeed } from './shorts';

export type MiniGameKind = 'shorts' | 'snake' | 'minesweeper' | 'breakout';

let _preferredLoungeTab: MiniGameKind = 'shorts';
let _sharedAudioCtx: AudioContext | null = null;

export function playArcadeTone(freq: number, duration = 0.08, type: OscillatorType = 'sine', gainPeak = 0.045): void {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!_sharedAudioCtx) _sharedAudioCtx = new AC();
    if (_sharedAudioCtx.state === 'suspended') void _sharedAudioCtx.resume();
    const t = _sharedAudioCtx.currentTime;
    const osc = _sharedAudioCtx.createOscillator();
    const gain = _sharedAudioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainPeak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(_sharedAudioCtx.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch {
    // Audio optional
  }
}

export function mountCoderTierPrompt({
  host,
  query,
  compact = false,
  onPick,
  onCancel,
}: {
  host: HTMLElement;
  query: string;
  compact?: boolean;
  onPick: (tier: CoderTierId) => void;
  onCancel?: () => void;
}): void {
  host.innerHTML = '';
  const card = mk('div', 'coder-tier-card' + (compact ? ' compact' : ''));
  const hdr = mk('div', 'coder-tier-hdr');
  const title = mk('div', 'coder-tier-title', '🧑‍💻 Choose AI Coder Setting');
  const qPreview = mk('div', 'coder-tier-query', `"${query.length > 72 ? query.slice(0, 72) + '…' : query}"`);
  hdr.append(title, qPreview);
  card.appendChild(hdr);

  const grid = mk('div', 'coder-tier-grid');
  CODER_TIER_ORDER.forEach((id) => {
    const cfg = CODER_TIER_CONFIG[id];
    const btn = mk('button', 'coder-tier-opt ' + id);
    btn.type = 'button';
    const top = mk('div', 'coder-tier-opt-top');
    top.append(mk('span', 'coder-tier-badge', cfg.badge), mk('span', 'coder-tier-time', cfg.durationLabel));
    const lbl = mk('div', 'coder-tier-opt-name', cfg.label);
    const desc = mk('div', 'coder-tier-opt-desc', cfg.desc);
    btn.append(top, lbl, desc);
    btn.onclick = () => onPick(id);
    grid.appendChild(btn);
  });
  card.appendChild(grid);

  if (onCancel) {
    const foot = mk('div', 'coder-tier-foot');
    const hint = mk(
      'span',
      '',
      'Play Snake, Minesweeper, or Breakout while waiting (tap Play Mini-Game on Setting 1, auto-opens on 2 & 3).'
    );
    hint.style.opacity = '0.72';
    const cBtn = mk('button', 'btn', 'Cancel');
    cBtn.type = 'button';
    cBtn.style.cssText = 'padding:5px 12px;font-size:11.5px;';
    cBtn.onclick = onCancel;
    foot.append(hint, cBtn);
    card.appendChild(foot);
  }

  host.appendChild(card);
}

export function mountEngineXTierPrompt({
  host,
  query,
  compact = false,
  onPick,
  onCancel,
}: {
  host: HTMLElement;
  query: string;
  compact?: boolean;
  onPick: (tier: EngineXTierId) => void;
  onCancel?: () => void;
}): void {
  host.innerHTML = '';
  const card = mk('div', 'coder-tier-card enginex' + (compact ? ' compact' : ''));
  const hdr = mk('div', 'coder-tier-hdr');
  const title = mk('div', 'coder-tier-title', '🧊 DDG Engine X — Choose 3D Build Depth');
  const qPreview = mk('div', 'coder-tier-query', `"${query.length > 76 ? query.slice(0, 76) + '…' : query}"`);
  hdr.append(title, qPreview);
  card.appendChild(hdr);

  const grid = mk('div', 'coder-tier-grid');
  ENGINE_X_TIER_ORDER.forEach((id) => {
    const cfg = ENGINE_X_TIER_CONFIG[id];
    const btn = mk('button', 'coder-tier-opt enginex ' + id);
    btn.type = 'button';
    const top = mk('div', 'coder-tier-opt-top');
    top.append(mk('span', 'coder-tier-badge', cfg.badge), mk('span', 'coder-tier-time', cfg.durationLabel));
    const lbl = mk('div', 'coder-tier-opt-name', cfg.label);
    const desc = mk('div', 'coder-tier-opt-desc', cfg.desc);
    btn.append(top, lbl, desc);
    btn.onclick = () => onPick(id);
    grid.appendChild(btn);
  });
  card.appendChild(grid);

  if (onCancel) {
    const foot = mk('div', 'coder-tier-foot');
    const hint = mk(
      'span',
      '',
      'Self-contained HTML5 Canvas 3D engine — auto-opens Build Lounge so you can watch Shorts or play mini-games during heavy passes.'
    );
    hint.style.opacity = '0.75';
    const cBtn = mk('button', 'btn', 'Cancel');
    cBtn.type = 'button';
    cBtn.style.cssText = 'padding:5px 12px;font-size:11.5px;';
    cBtn.onclick = onCancel;
    foot.append(hint, cBtn);
    card.appendChild(foot);
  }

  host.appendChild(card);
}

let _activeModelPopoverClose: (() => void) | null = null;

export function closeModelPickerPopover(): void {
  if (_activeModelPopoverClose) {
    const fn = _activeModelPopoverClose;
    _activeModelPopoverClose = null;
    fn();
  }
}

export function openModelPickerPopover(
  anchorEl: HTMLElement,
  onSelect: (modelId: string) => void,
  initialTab?: ModelCategoryId
): void {
  const existing = document.getElementById('ddg-model-picker-pop');
  if (existing && existing.dataset.anchorId === (anchorEl.id || 'default')) {
    closeModelPickerPopover();
    return;
  }
  closeModelPickerPopover();

  const curEntry = getModelEntry(settings.aiModel);
  let activeTab: ModelCategoryId = initialTab || curEntry.category;

  const pop = mk('div', 'model-picker-pop');
  pop.id = 'ddg-model-picker-pop';
  pop.dataset.anchorId = anchorEl.id || 'default';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Select AI Model');

  const hdr = mk('div', 'mp-hdr');
  hdr.appendChild(mk('div', 'mp-title', 'Select AI Model'));
  const closeBtn = mk('button', 'mp-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close model picker');
  hdr.appendChild(closeBtn);

  const tabBar = mk('div', 'mp-tabs');
  tabBar.setAttribute('role', 'tablist');
  const listWrap = mk('div', 'mp-list');
  const foot = mk('div', 'mp-foot');

  const renderTabContent = () => {
    tabBar.innerHTML = '';
    MODEL_CATEGORY_TABS.forEach((tab) => {
      const b = mk('button', 'mp-tab' + (activeTab === tab.id ? ' active' : ''), tab.shortLabel);
      b.title = tab.label;
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(activeTab === tab.id));
      b.onclick = (e) => {
        e.stopPropagation();
        activeTab = tab.id;
        renderTabContent();
      };
      tabBar.appendChild(b);
    });

    const tabMeta = MODEL_CATEGORY_TABS.find((t) => t.id === activeTab);
    foot.textContent = tabMeta ? tabMeta.desc : '';

    listWrap.innerHTML = '';
    getModelsByCategory(activeTab).forEach((m) => {
      const isActive = settings.aiModel === m.id;
      const row = mk('button', `mp-item ${m.accent || 'default'}${isActive ? ' active' : ''}`);
      row.type = 'button';

      const iconBox = mk('span', 'mp-item-icon', m.icon);
      const body = mk('span', 'mp-item-body');
      const topLine = mk('span', 'mp-item-top');
      topLine.appendChild(mk('span', 'mp-item-name', m.label));
      if (m.badge) {
        topLine.appendChild(mk('span', 'mp-item-tag', isActive ? `${m.badge} · Active` : m.badge));
      } else if (isActive) {
        topLine.appendChild(mk('span', 'mp-item-tag', 'Active'));
      }
      body.append(topLine, mk('span', 'mp-item-desc', m.desc));
      row.append(iconBox, body);
      row.onclick = (e) => {
        e.stopPropagation();
        closeModelPickerPopover();
        onSelect(m.id);
      };
      listWrap.appendChild(row);
    });
  };

  renderTabContent();
  pop.append(hdr, tabBar, listWrap, foot);
  document.body.appendChild(pop);

  const rect = anchorEl.getBoundingClientRect();
  const popW = Math.min(492, window.innerWidth - 20);
  pop.style.width = `${popW}px`;
  const estH = 310;
  let left = rect.left;
  if (left + popW > window.innerWidth - 10) left = window.innerWidth - popW - 10;
  if (left < 10) left = 10;
  let top = rect.bottom + 6;
  if (top + estH > window.innerHeight - 10 && rect.top > estH + 12) {
    top = rect.top - estH - 6;
  } else if (top + estH > window.innerHeight - 10) {
    top = Math.max(10, window.innerHeight - estH - 10);
  }
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;

  const onOutside = (e: MouseEvent) => {
    const tgt = e.target as Node | null;
    if (tgt && (pop.contains(tgt) || anchorEl.contains(tgt))) return;
    closeModelPickerPopover();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeModelPickerPopover();
  };
  closeBtn.onclick = () => closeModelPickerPopover();
  setTimeout(() => {
    document.addEventListener('mousedown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
  }, 0);

  _activeModelPopoverClose = () => {
    document.removeEventListener('mousedown', onOutside, true);
    document.removeEventListener('keydown', onKey, true);
    pop.remove();
  };
}

export interface BuildLoungeController {
  element: HTMLElement;
  setProgress: (pct: number, stage?: string) => void;
  markReady: (onOpen: () => void) => void;
  hasUserInteracted: () => boolean;
  destroy: () => void;
}

export interface CustomLoungeConfig {
  badge: string;
  label: string;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  readyLabel?: string;
}

export function createBuildLounge({
  tierId,
  compact = false,
  customConfig,
}: {
  tierId: CoderTierId;
  compact?: boolean;
  customConfig?: CustomLoungeConfig;
}): BuildLoungeController {
  const cfg = customConfig || CODER_TIER_CONFIG[tierId];
  const root = mk('div', 'build-lounge' + (compact ? ' compact' : ''));

  const progHdr = mk('div', 'lounge-prog-hdr');
  const stageEl = mk('div', 'lounge-stage', `Starting ${cfg.badge}…`);
  const rightMeta = mk('div', 'lounge-meta');
  const elapsedEl = mk('span', 'lounge-elapsed', '0:00');
  const sepEl = mk('span', '', '·');
  sepEl.setAttribute('aria-hidden', 'true');
  sepEl.style.opacity = '0.45';
  const pctEl = mk('span', 'lounge-pct', '0%');
  rightMeta.append(elapsedEl, sepEl, pctEl);
  progHdr.append(stageEl, rightMeta);

  const track = mk('div', 'lounge-track');
  const fill = mk('div', 'lounge-fill');
  track.appendChild(fill);

  const readyBanner = mk('div', 'lounge-ready-banner');
  readyBanner.style.display = 'none';
  const readyMsg = customConfig?.readyLabel ? `100% Complete — ${customConfig.readyLabel}` : '100% Complete — Your game is ready.';
  const readyText = mk('span', '', readyMsg);
  const openBtn = mk('button', 'btn btn-accent', customConfig?.readyLabel ? 'Show Image' : 'Show Game / Code');
  openBtn.type = 'button';
  readyBanner.append(readyText, openBtn);

  root.append(progHdr, track, readyBanner);

  let currentPct = 4;
  let targetPct = 10;
  let finished = false;
  let destroyed = false;
  let userPlayed = false;
  let isFs = false;
  let soundOn = true;
  const startMs = performance.now();

  fill.style.width = `${currentPct}%`;
  pctEl.textContent = `${Math.round(currentPct)}%`;

  const progTimer = window.setInterval(() => {
    if (destroyed || !root.isConnected) return;
    const sec = Math.floor((performance.now() - startMs) / 1000);
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    elapsedEl.textContent = `${m}:${s}`;

    if (!finished) {
      if (currentPct < targetPct) {
        currentPct = Math.min(targetPct, currentPct + Math.max(0.6, (targetPct - currentPct) * 0.24));
      } else if (currentPct < 96) {
        const cap = Math.min(96, targetPct + 12);
        if (currentPct < cap) currentPct = Math.min(cap, currentPct + 0.3);
      }
      fill.style.width = `${currentPct.toFixed(1)}%`;
      pctEl.textContent = `${Math.round(currentPct)}%`;
    }
  }, 120);

  let activeCleanup: (() => void) | null = null;
  let stageBox: HTMLElement | null = null;
  let gameCanvasSlot: HTMLElement | null = null;
  let optInRow: HTMLElement | null = null;

  const ensureArcadeMounted = (initialKind?: MiniGameKind) => {
    if (stageBox || destroyed) return;
    stageBox = mk('div', 'lounge-arcade');
    const bar = mk('div', 'lounge-arcade-bar');
    const tabs = mk('div', 'lounge-arcade-tabs');
    const rightBtns = mk('div', 'lounge-arcade-acts');

    const games: Array<[MiniGameKind, string]> = [
      ['shorts', '▶ Shorts (5B)'],
      ['snake', '🐍 Snake'],
      ['minesweeper', '💣 Minesweeper'],
      ['breakout', '🧱 Breakout'],
    ];
    let activeGame: MiniGameKind = initialKind || _preferredLoungeTab;
    const tabBtns: Record<string, HTMLButtonElement> = {};

    const markInteracted = () => {
      userPlayed = true;
    };

    gameCanvasSlot = mk('div', 'lounge-game-slot');

    const mountGame = (kind: MiniGameKind) => {
      activeCleanup?.();
      activeCleanup = null;
      activeGame = kind;
      _preferredLoungeTab = kind;
      Object.entries(tabBtns).forEach(([k, b]) => b.classList.toggle('active', k === kind));
      if (!gameCanvasSlot) return;
      gameCanvasSlot.innerHTML = '';
      if (kind === 'shorts') {
        const ctrl = mountYtShortsFeed({
          host: gameCanvasSlot,
          compact,
          embedded: true,
          onInteract: markInteracted,
          isSoundOn: () => soundOn,
        });
        activeCleanup = () => ctrl.destroy();
      } else if (kind === 'snake') {
        activeCleanup = mountLoungeSnake(gameCanvasSlot, compact, () => soundOn, markInteracted);
      } else if (kind === 'minesweeper') {
        activeCleanup = mountLoungeMinesweeper(gameCanvasSlot, compact, () => soundOn, markInteracted);
      } else {
        activeCleanup = mountLoungeBreakout(gameCanvasSlot, compact, () => soundOn, markInteracted);
      }
    };

    games.forEach(([k, lbl]) => {
      const b = mk('button', 'lounge-tab' + (k === activeGame ? ' active' : ''), lbl);
      b.type = 'button';
      b.onclick = () => {
        markInteracted();
        mountGame(k);
      };
      tabBtns[k] = b;
      tabs.appendChild(b);
    });

    const sndBtn = mk('button', 'btn', '🔊');
    sndBtn.type = 'button';
    sndBtn.title = 'Toggle Sound';
    sndBtn.style.cssText = 'padding:3px 9px;font-size:11px;';
    sndBtn.onclick = () => {
      soundOn = !soundOn;
      sndBtn.textContent = soundOn ? '🔊' : '🔇';
    };

    const fsBtn = mk('button', 'btn', '⛶');
    fsBtn.type = 'button';
    fsBtn.title = 'Full Screen While Waiting';
    fsBtn.style.cssText = 'padding:3px 9px;font-size:11px;';
    const fsHostParent = stageBox;
    fsBtn.onclick = () => {
      if (isFs || !stageBox) return;
      markInteracted();
      isFs = true;
      stageBox.classList.add('is-fullscreen');
      enterGameFullscreen({
        content: stageBox,
        onExit: () => {
          isFs = false;
          stageBox?.classList.remove('is-fullscreen');
          if (root.isConnected && fsHostParent) root.appendChild(fsHostParent);
        },
      });
    };

    rightBtns.append(sndBtn, fsBtn);
    bar.append(tabs, rightBtns);
    stageBox.append(bar, gameCanvasSlot);
    root.appendChild(stageBox);
    mountGame(activeGame);
  };

  if (cfg.usesArcadeLounge) {
    if (cfg.autoOpenArcade) {
      ensureArcadeMounted();
    } else {
      optInRow = mk('div', 'lounge-optin-row');
      const optNote = mk('span', 'lounge-optin-note', 'Pass the time while waiting:');
      const btnGroup = mk('div', 'lounge-optin-btns');

      const shortsOptBtn = mk('button', 'btn lounge-play-optin', '▶ Scroll 5B Shorts');
      shortsOptBtn.type = 'button';
      shortsOptBtn.onclick = () => {
        userPlayed = true;
        optInRow?.remove();
        optInRow = null;
        ensureArcadeMounted('shorts');
      };

      const playOptBtn = mk('button', 'btn lounge-play-optin', '🎮 Mini-Games');
      playOptBtn.type = 'button';
      playOptBtn.onclick = () => {
        userPlayed = true;
        optInRow?.remove();
        optInRow = null;
        ensureArcadeMounted('snake');
      };

      btnGroup.append(shortsOptBtn, playOptBtn);
      optInRow.append(optNote, btnGroup);
      root.appendChild(optInRow);
    }
  }

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    clearInterval(progTimer);
    if (isFs) exitGameFullscreen();
    activeCleanup?.();
    activeCleanup = null;
  };

  return {
    element: root,
    setProgress: (pct: number, stage?: string) => {
      if (destroyed) return;
      targetPct = Math.max(targetPct, Math.min(99, pct));
      if (pct > currentPct) currentPct = Math.min(99, Math.max(currentPct, pct * 0.92));
      fill.style.width = `${currentPct.toFixed(1)}%`;
      pctEl.textContent = `${Math.round(currentPct)}%`;
      if (stage) stageEl.textContent = stage;
    },
    markReady: (onOpen: () => void) => {
      if (destroyed) return;
      finished = true;
      currentPct = 100;
      targetPct = 100;
      fill.style.width = '100%';
      pctEl.textContent = '100%';
      stageEl.textContent = `${cfg.label} complete!`;
      optInRow?.remove();
      optInRow = null;
      if (soundOn) playArcadeTone(660, 0.12, 'triangle');
      openBtn.onclick = () => {
        destroy();
        onOpen();
      };
      readyBanner.style.display = 'flex';
    },
    hasUserInteracted: () => userPlayed,
    destroy,
  };
}

export interface ResponseWaitPanelController {
  element: HTMLElement;
  setStage: (txt: string) => void;
  markReady: (onOpen: () => void) => void;
  hasUserInteracted: () => boolean;
  destroy: () => void;
}

export function createResponseWaitPanel({
  initialStage = 'Scanning…',
  compact = false,
}: {
  initialStage?: string;
  compact?: boolean;
}): ResponseWaitPanelController {
  const root = mk('div', 'wait-shorts-wrap' + (compact ? ' compact' : ''));
  const progEl = mk('div', 'ddg-progress-note', initialStage);
  const skelBox = mk('div', 'wait-shorts-skels');
  skelBox.append(mk('div', 'skel'), mk('div', 'skel'));

  const readyBanner = mk('div', 'lounge-ready-banner');
  readyBanner.style.display = 'none';
  const readyTxt = mk('span', '', '✓ Response ready');
  const openBtn = mk('button', 'btn btn-accent', 'Show Response');
  openBtn.type = 'button';
  readyBanner.append(readyTxt, openBtn);

  const actionRow = mk('div', 'lounge-optin-row');
  const note = mk('span', 'lounge-optin-note', 'Watch 5,000,000,000 YT Shorts while waiting:');
  const openShortsBtn = mk('button', 'btn lounge-play-optin', '▶ Scroll 5B Shorts');
  openShortsBtn.type = 'button';
  actionRow.append(note, openShortsBtn);

  const feedHost = mk('div', 'wait-shorts-host');
  feedHost.style.display = 'none';

  let destroyed = false;
  let userOpened = false;
  let shortsCtrl: ReturnType<typeof mountYtShortsFeed> | null = null;

  openShortsBtn.onclick = () => {
    if (destroyed) return;
    userOpened = true;
    actionRow.style.display = 'none';
    skelBox.style.display = 'none';
    feedHost.style.display = 'block';
    shortsCtrl = mountYtShortsFeed({
      host: feedHost,
      compact,
      onInteract: () => {
        userOpened = true;
      },
    });
  };

  root.append(progEl, skelBox, readyBanner, actionRow, feedHost);

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    shortsCtrl?.destroy();
    shortsCtrl = null;
  };

  return {
    element: root,
    setStage: (txt: string) => {
      if (!destroyed) progEl.textContent = txt;
    },
    markReady: (onOpen: () => void) => {
      if (destroyed) return;
      progEl.textContent = 'Response complete!';
      openBtn.onclick = () => {
        destroy();
        onOpen();
      };
      readyBanner.style.display = 'flex';
    },
    hasUserInteracted: () => userOpened,
    destroy,
  };
}

/* ============================================
   1. LOUNGE SNAKE (Upgraded Medium Graphics)
   ============================================ */
function mountLoungeSnake(
  slot: HTMLElement,
  compact: boolean,
  isSoundOn: () => boolean,
  onInteract: () => void
): () => void {
  const wrap = mk('div', 'lounge-mini-wrap');
  const hud = mk('div', 'lounge-mini-hud', 'Score: 0 · Best: 0');
  const cv = document.createElement('canvas');
  const sz = compact ? 192 : 240;
  cv.width = sz;
  cv.height = sz;
  cv.className = 'lounge-mini-canvas';
  const ctx = cv.getContext('2d')!;

  const pad = mk('div', 'lounge-dpad');
  const dirs: Array<[string, number, number]> = [
    ['◀', -1, 0],
    ['▲', 0, -1],
    ['▼', 0, 1],
    ['▶', 1, 0],
  ];

  const C = 16;
  const G = sz / C;
  let snake: Array<{ x: number; y: number }> = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 12, y: 8 };
  let score = 0;
  let best = 0;
  let tickMs = 135;
  let lastStep = 0;
  let alive = true;
  const parts: Array<{ x: number; y: number; vx: number; vy: number; life: number; col: string }> = [];

  const spawnFood = () => {
    let f = { x: 0, y: 0 };
    do {
      f = { x: Math.floor(Math.random() * C), y: Math.floor(Math.random() * C) };
    } while (snake.some((s) => s.x === f.x && s.y === f.y));
    return f;
  };

  const reset = () => {
    snake = [
      { x: 7, y: 8 },
      { x: 6, y: 8 },
      { x: 5, y: 8 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    food = spawnFood();
    score = 0;
    tickMs = 135;
    parts.length = 0;
    hud.textContent = `Score: 0 · Best: ${best}`;
  };
  reset();

  const setDir = (x: number, y: number) => {
    onInteract();
    if (dir.x !== -x || dir.y !== -y) nextDir = { x, y };
  };

  dirs.forEach(([lbl, x, y]) => {
    const b = mk('button', 'lounge-pad-btn', lbl);
    b.type = 'button';
    b.onclick = () => setDir(x, y);
    pad.appendChild(b);
  });
  const rstBtn = mk('button', 'lounge-pad-btn rst', '↻');
  rstBtn.type = 'button';
  rstBtn.onclick = () => {
    onInteract();
    reset();
  };
  pad.appendChild(rstBtn);

  wrap.append(hud, cv, pad);
  slot.appendChild(wrap);

  const onKey = (e: KeyboardEvent) => {
    if (!cv.isConnected) return;
    if (e.target && (e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setDir(-1, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setDir(1, 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDir(0, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDir(0, 1);
    }
  };
  window.addEventListener('keydown', onKey);

  let raf = 0;
  const frame = (now: number) => {
    if (!alive || !cv.isConnected) return;
    if (now - lastStep >= tickMs) {
      lastStep = now;
      dir = nextDir;
      const head = { x: (snake[0].x + dir.x + C) % C, y: (snake[0].y + dir.y + C) % C };
      if (snake.some((s) => s.x === head.x && s.y === head.y)) {
        if (isSoundOn()) playArcadeTone(180, 0.16);
        reset();
      } else {
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          score += 10;
          if (score > best) best = score;
          tickMs = Math.max(76, 135 - Math.floor(score / 30) * 6);
          hud.textContent = `Score: ${score} · Best: ${best}`;
          if (isSoundOn()) playArcadeTone(520 + Math.min(300, score * 2), 0.08);
          const fx = (food.x + 0.5) * G;
          const fy = (food.y + 0.5) * G;
          for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12;
            const v = 1.1 + Math.random() * 2;
            parts.push({ x: fx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col: '#fb923c' });
          }
          food = spawnFood();
        } else {
          snake.pop();
        }
      }
    }

    const bg = ctx.createLinearGradient(0, 0, 0, sz);
    bg.addColorStop(0, '#0a1222');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, sz, sz);

    ctx.strokeStyle = 'rgba(148,163,184,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < C; i++) {
      ctx.beginPath();
      ctx.moveTo(i * G, 0);
      ctx.lineTo(i * G, sz);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * G);
      ctx.lineTo(sz, i * G);
      ctx.stroke();
    }

    const pulse = 1 + Math.sin(now * 0.008) * 0.14;
    const fx = (food.x + 0.5) * G;
    const fy = (food.y + 0.5) * G;
    const halo = ctx.createRadialGradient(fx, fy, 1, fx, fy, G * 0.72 * pulse);
    halo.addColorStop(0, 'rgba(251,146,60,0.75)');
    halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(fx, fy, G * 0.75 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(fx, fy, G * 0.34, 0, Math.PI * 2);
    ctx.fill();

    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const padPx = i === 0 ? 1.2 : 1.9;
      const t = 1 - i / Math.max(1, snake.length);
      ctx.fillStyle = i === 0 ? '#34d399' : `hsl(${192 + i * 2}, 82%, ${46 + t * 14}%)`;
      ctx.beginPath();
      ctx.roundRect(s.x * G + padPx, s.y * G + padPx, G - padPx * 2, G - padPx * 2, i === 0 ? 5 : 4);
      ctx.fill();
      if (i === 0) {
        ctx.fillStyle = '#07131e';
        const ex = s.x * G + G / 2 + dir.x * 2.5;
        const ey = s.y * G + G / 2 + dir.y * 2.5;
        ctx.beginPath();
        ctx.arc(ex - dir.y * 2.2, ey + dir.x * 2.2, 1.4, 0, Math.PI * 2);
        ctx.arc(ex + dir.y * 2.2, ey - dir.x * 2.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
  };
}

/* ============================================
   2. LOUNGE MINESWEEPER (Frosted Bevel Tiles)
   ============================================ */
function mountLoungeMinesweeper(
  slot: HTMLElement,
  compact: boolean,
  isSoundOn: () => boolean,
  onInteract: () => void
): () => void {
  const S = compact ? 7 : 8;
  const MINES = compact ? 7 : 10;
  const NUM_COLORS = ['', '#38bdf8', '#34d399', '#fb7185', '#a78bfa', '#fbbf24', '#2dd4bf', '#f472b6', '#cbd5e1'];

  const wrap = mk('div', 'lounge-mini-wrap');
  const hud = mk('div', 'lounge-mini-hud', `💣 ${MINES} · ⏱ 0s · Ready`);
  const board = mk('div', 'lounge-ms-board');
  board.style.gridTemplateColumns = `repeat(${S}, ${compact ? 25 : 27}px)`;

  const acts = mk('div', 'lounge-dpad');
  let flagMode = false;
  const modeBtn = mk('button', 'lounge-pad-btn wide active', '⛏ Dig');
  modeBtn.type = 'button';
  const rstBtn = mk('button', 'lounge-pad-btn wide', '↻ New Board');
  rstBtn.type = 'button';
  acts.append(modeBtn, rstBtn);
  wrap.append(hud, board, acts);
  slot.appendChild(wrap);

  interface Cell {
    x: number;
    y: number;
    m: boolean;
    o: boolean;
    f: boolean;
    n: number;
  }
  let cells: Cell[] = [];
  let first = true;
  let over = false;
  let sec = 0;
  let statusTxt = 'Ready';
  let tmId: number | null = null;

  const stopTimer = () => {
    if (tmId !== null) {
      clearInterval(tmId);
      tmId = null;
    }
  };

  const updateHud = () => {
    const flags = cells.filter((c) => c.f).length;
    hud.textContent = `💣 ${Math.max(0, MINES - flags)} · ⏱ ${sec}s · ${statusTxt}`;
  };

  const placeMines = (safeIdx: number) => {
    let placed = 0;
    while (placed < MINES) {
      const idx = Math.floor(Math.random() * cells.length);
      if (idx === safeIdx || cells[idx].m) continue;
      cells[idx].m = true;
      placed++;
    }
    cells.forEach((c) => {
      if (c.m) return;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          if (nx >= 0 && nx < S && ny >= 0 && ny < S && cells[ny * S + nx].m) cnt++;
        }
      }
      c.n = cnt;
    });
  };

  const reveal = (idx: number) => {
    const c = cells[idx];
    if (c.o || c.f) return;
    c.o = true;
    if (c.n === 0 && !c.m) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          if (nx >= 0 && nx < S && ny >= 0 && ny < S) reveal(ny * S + nx);
        }
      }
    }
  };

  const draw = () => {
    board.innerHTML = '';
    cells.forEach((c, idx) => {
      const btn = mk('button', 'lounge-ms-cell' + (c.o ? ' open' : '') + (c.o && c.m ? ' mine' : ''));
      btn.type = 'button';
      if (c.o) {
        if (c.m) btn.textContent = '💣';
        else if (c.n > 0) {
          btn.textContent = String(c.n);
          btn.style.color = NUM_COLORS[c.n];
        }
      } else if (c.f) {
        btn.textContent = '🚩';
      }
      btn.onclick = () => clickCell(idx, false);
      btn.oncontextmenu = (e) => {
        e.preventDefault();
        clickCell(idx, true);
      };
      board.appendChild(btn);
    });
    updateHud();
  };

  const clickCell = (idx: number, forceFlag: boolean) => {
    onInteract();
    if (over) return;
    const c = cells[idx];
    if (forceFlag || flagMode) {
      if (!c.o) {
        c.f = !c.f;
        if (isSoundOn()) playArcadeTone(c.f ? 520 : 390, 0.05);
        draw();
      }
      return;
    }
    if (c.o || c.f) return;
    if (first) {
      first = false;
      placeMines(idx);
      tmId = window.setInterval(() => {
        if (!board.isConnected) {
          stopTimer();
          return;
        }
        sec++;
        updateHud();
      }, 1000);
    }
    if (c.m) {
      over = true;
      stopTimer();
      cells.forEach((x) => {
        if (x.m) x.o = true;
      });
      statusTxt = '💥 Boom!';
      if (isSoundOn()) playArcadeTone(140, 0.22, 'sawtooth');
    } else {
      reveal(idx);
      if (cells.filter((x) => !x.o).length === MINES) {
        over = true;
        stopTimer();
        statusTxt = '🏆 Cleared!';
        if (isSoundOn()) playArcadeTone(740, 0.16, 'triangle');
      } else {
        statusTxt = 'Playing';
        if (isSoundOn()) playArcadeTone(480, 0.045);
      }
    }
    draw();
  };

  const init = () => {
    stopTimer();
    sec = 0;
    first = true;
    over = false;
    statusTxt = 'Ready';
    cells = Array.from({ length: S * S }, (_, i) => ({
      x: i % S,
      y: Math.floor(i / S),
      m: false,
      o: false,
      f: false,
      n: 0,
    }));
    draw();
  };

  modeBtn.onclick = () => {
    onInteract();
    flagMode = !flagMode;
    modeBtn.textContent = flagMode ? '🚩 Flag' : '⛏ Dig';
  };
  rstBtn.onclick = () => {
    onInteract();
    init();
  };
  init();

  return () => stopTimer();
}

/* ============================================
   3. LOUNGE BREAKOUT (Upgraded Glow + Particles)
   ============================================ */
function mountLoungeBreakout(
  slot: HTMLElement,
  compact: boolean,
  isSoundOn: () => boolean,
  onInteract: () => void
): () => void {
  const wrap = mk('div', 'lounge-mini-wrap');
  const hud = mk('div', 'lounge-mini-hud', 'Score: 0 · Lives: 3');
  const cv = document.createElement('canvas');
  cv.width = compact ? 270 : 340;
  cv.height = compact ? 185 : 220;
  cv.className = 'lounge-mini-canvas';
  const ctx = cv.getContext('2d')!;

  const pad = mk('div', 'lounge-dpad');
  const lBtn = mk('button', 'lounge-pad-btn wide', '◀');
  lBtn.type = 'button';
  const rstBtn = mk('button', 'lounge-pad-btn rst', '↻');
  rstBtn.type = 'button';
  const rBtn = mk('button', 'lounge-pad-btn wide', '▶');
  rBtn.type = 'button';
  pad.append(lBtn, rstBtn, rBtn);
  wrap.append(hud, cv, pad);
  slot.appendChild(wrap);

  const pw = Math.round(cv.width * 0.24);
  const ph = 9;
  const br = 5.5;
  let score = 0;
  let lives = 3;
  let px = cv.width / 2 - pw / 2;
  let bx = cv.width / 2;
  let by = cv.height - 46;
  let vx = 2.7;
  let vy = -2.8;
  let moveL = false;
  let moveR = false;
  let alive = true;
  const trail: Array<{ x: number; y: number }> = [];
  const parts: Array<{ x: number; y: number; vx: number; vy: number; life: number; col: string }> = [];

  interface Brick {
    x: number;
    y: number;
    w: number;
    h: number;
    col: string;
    alive: boolean;
  }
  let bricks: Brick[] = [];

  const makeBricks = () => {
    bricks = [];
    const cols = ['#fb7185', '#fb923c', '#facc15', '#38bdf8'];
    const gap = 5;
    const padX = 14;
    const bw = (cv.width - padX * 2 - gap * 6) / 7;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        bricks.push({ x: padX + c * (bw + gap), y: 20 + r * 20, w: bw, h: 13, col: cols[r], alive: true });
      }
    }
  };
  const reset = () => {
    score = 0;
    lives = 3;
    px = cv.width / 2 - pw / 2;
    bx = cv.width / 2;
    by = cv.height - 46;
    vx = 2.7 * (Math.random() < 0.5 ? 1 : -1);
    vy = -2.8;
    trail.length = 0;
    parts.length = 0;
    makeBricks();
    hud.textContent = 'Score: 0 · Lives: 3';
  };
  reset();

  const burst = (x: number, y: number, col: string) => {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 2.4;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, col });
    }
  };

  cv.onpointermove = (e) => {
    onInteract();
    const r = cv.getBoundingClientRect();
    px = Math.max(4, Math.min(cv.width - pw - 4, (e.clientX - r.left) * (cv.width / Math.max(1, r.width)) - pw / 2));
  };
  cv.onpointerdown = (e) => {
    onInteract();
    const r = cv.getBoundingClientRect();
    px = Math.max(4, Math.min(cv.width - pw - 4, (e.clientX - r.left) * (cv.width / Math.max(1, r.width)) - pw / 2));
  };

  const hold = (el: HTMLElement, d: number) => {
    el.onpointerdown = () => {
      onInteract();
      if (d < 0) moveL = true;
      else moveR = true;
    };
    el.onpointerup = el.onpointerleave = el.onpointercancel = () => {
      if (d < 0) moveL = false;
      else moveR = false;
    };
  };
  hold(lBtn, -1);
  hold(rBtn, 1);
  rstBtn.onclick = () => {
    onInteract();
    reset();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!cv.isConnected || (e.target && (e.target as HTMLElement).tagName === 'INPUT')) return;
    if (e.key === 'ArrowLeft') {
      onInteract();
      moveL = true;
    } else if (e.key === 'ArrowRight') {
      onInteract();
      moveR = true;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') moveL = false;
    else if (e.key === 'ArrowRight') moveR = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let raf = 0;
  const frame = () => {
    if (!alive || !cv.isConnected) return;
    if (moveL) px = Math.max(4, px - 5.2);
    if (moveR) px = Math.min(cv.width - pw - 4, px + 5.2);

    bx += vx;
    by += vy;
    trail.push({ x: bx, y: by });
    if (trail.length > 7) trail.shift();

    if (bx - br <= 0) {
      bx = br;
      vx = Math.abs(vx);
    } else if (bx + br >= cv.width) {
      bx = cv.width - br;
      vx = -Math.abs(vx);
    }
    if (by - br <= 0) {
      by = br;
      vy = Math.abs(vy);
    }

    const py = cv.height - 20;
    if (vy > 0 && by + br >= py && by - br <= py + ph && bx >= px - 3 && bx <= px + pw + 3) {
      const hitPos = (bx - (px + pw / 2)) / (pw / 2);
      const sp = Math.min(4.8, Math.hypot(vx, vy) * 1.015);
      const angle = hitPos * (Math.PI / 3);
      vx = sp * Math.sin(angle);
      vy = -Math.abs(sp * Math.cos(angle));
      by = py - br;
      burst(bx, py, '#38bdf8');
      if (isSoundOn()) playArcadeTone(420, 0.05);
    }

    for (const b of bricks) {
      if (!b.alive) continue;
      if (bx + br > b.x && bx - br < b.x + b.w && by + br > b.y && by - br < b.y + b.h) {
        b.alive = false;
        vy = -vy;
        score += 10;
        burst(bx, by, b.col);
        if (isSoundOn()) playArcadeTone(560 + (score % 120), 0.07);
        hud.textContent = `Score: ${score} · Lives: ${lives}`;
        break;
      }
    }

    if (bricks.every((b) => !b.alive)) makeBricks();
    if (by - br > cv.height) {
      lives--;
      if (lives <= 0) reset();
      else {
        bx = cv.width / 2;
        by = cv.height - 46;
        vx = 2.7 * (Math.random() < 0.5 ? 1 : -1);
        vy = -2.8;
        hud.textContent = `Score: ${score} · Lives: ${lives}`;
      }
    }

    const bg = ctx.createLinearGradient(0, 0, 0, cv.height);
    bg.addColorStop(0, '#090e1c');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cv.width, cv.height);

    bricks.forEach((b) => {
      if (!b.alive) return;
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(b.x + 2, b.y + 1.5, b.w - 4, 2.5);
    });

    trail.forEach((pt, idx) => {
      ctx.globalAlpha = ((idx + 1) / trail.length) * 0.42;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, br * 0.72 * ((idx + 1) / trail.length), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const pGrad = ctx.createLinearGradient(px, py, px + pw, py);
    pGrad.addColorStop(0, '#38bdf8');
    pGrad.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 4);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}
