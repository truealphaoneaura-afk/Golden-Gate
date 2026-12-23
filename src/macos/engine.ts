import { APP_META, WALLPAPERS } from './constants';
import { checkServerGeminiStatus, syncAllInlineLevelBars } from './ai';
import {
  createNote,
  ddgNewTab,
  ddgRenderChrome,
  eduImportDraft,
  eduImportWebSource,
  eduRefreshAllViews,
  mountAICatalog,
  mountCalculator,
  mountCalendar,
  mountDDG,
  mountEDU,
  mountFinder,
  mountMiniAI,
  mountMusic,
  mountNotes,
  mountSettings,
  mountTerminal,
  mountYouTube,
  openAICatalog,
  openDDG,
  openEDU,
  openFileModal,
  openMiniAIQuery,
  renderNotesUI,
  renderSettingsTab,
  restoreMiniAIPill,
} from './apps';
import { generateResumeCode, mountResumeUI, openResumeModal, resumeFromCode } from './resume';
import { mountAstral, openAstral, teardownAstral } from './astral';
import { isStoreAppInstalled, mountAppStore, mountDriveMad, mountSlope, openAppStore } from './appstore';
import {
  mountColorPicker,
  mountGame2048,
  mountPixelPaint,
  mountPomodoro,
  mountSnake,
  mountTodos,
} from './miniapps';
import { PACK_APP_IDS, mountPackApp } from './storepack';
import {
  clearMiniAISession,
  getChromeMetrics,
  inputState,
  isTouchActive,
  notesState,
  openWindows,
  osHooks,
  settings,
  vfs,
  windowZ,
} from './state';
import { mk, toast, wmoInfo } from './utils';

/* ============================================
   SETTINGS APPLICATION
   ============================================ */
export function applySettings(): void {
  document.body.classList.toggle('theme-light', settings.theme === 'light');
  document.body.classList.remove('icons-dark', 'icons-clear', 'icons-tinted');
  if (settings.iconStyle && settings.iconStyle !== 'default') {
    document.body.classList.add('icons-' + settings.iconStyle);
  }
  const rawBlur = settings.glassBlur || 24;
  document.documentElement.style.setProperty('--glass-blur', rawBlur + 'px');
  document.documentElement.style.setProperty('--glass-blur-eff', (isTouchActive() ? Math.min(rawBlur, 16) : rawBlur) + 'px');
  document.documentElement.style.setProperty('--dock-size', (settings.dockSize || 50) + 'px');

  const wp = document.getElementById('wallpaper');
  if (wp) wp.className = (WALLPAPERS[settings.wallpaper] || WALLPAPERS.golden).cls;

  const wid = document.getElementById('widgets');
  if (wid) wid.classList.toggle('hidden', !settings.showWidgets);

  const ccTheme = document.getElementById('cc-theme-btn');
  const ccWid = document.getElementById('cc-wid-btn');
  const ccBlur = document.getElementById('cc-blur') as HTMLInputElement | null;
  const ccDock = document.getElementById('cc-dock') as HTMLInputElement | null;
  if (ccTheme) ccTheme.classList.toggle('on', settings.theme === 'light');
  if (ccWid) ccWid.classList.toggle('on', settings.showWidgets);
  if (ccBlur) ccBlur.value = String(rawBlur);
  if (ccDock) ccDock.value = String(settings.dockSize || 50);

  updateInputModeUI();
  renderDock();
  syncAllInlineLevelBars();
}

/* ============================================
   ADAPTIVE TOUCH & APPLE PENCIL ENGINE
   ============================================ */
export function updateInputModeUI(): void {
  const touchOn = isTouchActive();
  const penOn = Boolean(inputState.pencilSeen) && settings.touchMode !== 'off';
  document.body.classList.toggle('is-touch', touchOn);
  document.body.classList.toggle('is-pencil', penOn);
  const rawBlur = settings.glassBlur || 24;
  document.documentElement.style.setProperty('--glass-blur-eff', (touchOn ? Math.min(rawBlur, 16) : rawBlur) + 'px');

  const pill = document.getElementById('mb-input-mode');
  if (pill) {
    if (penOn && inputState.lastPointerType === 'pen') {
      pill.style.display = 'inline-flex';
      pill.textContent = settings.pencilOnly ? '✏️ Pencil Only' : '✏️ Pencil';
      pill.className = 'mb-btn mb-input-pill pen';
    } else if (touchOn) {
      pill.style.display = 'inline-flex';
      pill.textContent = settings.touchMode === 'on' ? '👆 Touch On' : '👆 Touch';
      pill.className = 'mb-btn mb-input-pill';
    } else {
      pill.style.display = 'none';
    }
  }
  const ccTouch = document.getElementById('cc-touch-btn');
  if (ccTouch) {
    const lbl = settings.touchMode === 'on' ? 'Touch: On' : settings.touchMode === 'off' ? 'Touch: Off' : 'Touch: Auto';
    ccTouch.textContent = '👆 ' + lbl;
    ccTouch.classList.toggle('on', touchOn);
  }
  const ccPen = document.getElementById('cc-pencil-btn');
  if (ccPen) {
    ccPen.textContent = settings.pencilOnly ? '✏️ Pencil Only' : '✏️ Touch+Pen';
    ccPen.classList.toggle('on', Boolean(settings.pencilOnly));
  }
}

export function cycleTouchMode(): void {
  const order: Array<'auto' | 'on' | 'off'> = ['auto', 'on', 'off'];
  settings.touchMode = order[(order.indexOf(settings.touchMode || 'auto') + 1) % order.length];
  applySettings();
  clampAllWindowsToViewport();
  toast(
    'Touch Mode',
    settings.touchMode === 'auto' ? 'Auto (activates when touched)' : settings.touchMode === 'on' ? 'Always On' : 'Desktop Mouse Mode',
    '👆'
  );
}

export function clampAllWindowsToViewport(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { bottomDock } = getChromeMetrics();
  Object.values(openWindows).forEach(({ el }) => {
    if (el.classList.contains('maximized')) return;
    const maxW = Math.max(280, vw - 16);
    const maxH = Math.max(220, vh - bottomDock - 16);
    let w = el.offsetWidth;
    let h = el.offsetHeight;
    if (w > maxW) {
      w = maxW;
      el.style.width = w + 'px';
    }
    if (h > maxH) {
      h = maxH;
      el.style.height = h + 'px';
    }
    const l = parseInt(el.style.left, 10) || 10;
    const t = parseInt(el.style.top, 10) || 10;
    el.style.left = Math.max(-w + 100, Math.min(vw - 80, l)) + 'px';
    el.style.top = Math.max(0, Math.min(vh - bottomDock - 44, t)) + 'px';
  });
}

export function openTouchDesktopMenu(x: number, y: number): void {
  closeMenus();
  document.getElementById('touch-ctx-menu')?.remove();
  const menu = mk('div', 'dropdown-panel open touch-ctx-menu');
  menu.id = 'touch-ctx-menu';
  const items: Array<[string, () => void]> = [
    [
      '📝 New Note',
      () => {
        openApp('notes');
        createNote();
      },
    ],
    [
      '✏️ Open Sketchpad',
      () => {
        notesState.sketchMode = true;
        openApp('notes');
        renderNotesUI();
      },
    ],
    ['✨ Ask Mini AI', () => openApp('miniai')],
    ['🎓 Open EDU Studio', () => openApp('edu')],
    [
      '🦆 New Browser Tab',
      () => {
        openApp('ddg');
        ddgNewTab('ddg://home');
      },
    ],
    ['🔍 Spotlight Search', () => toggleSpotlight()],
    ['💾 Save / Resume Code', () => openResumeModal()],
    [
      '✋ Touch & Pencil Settings',
      () => {
        openApp('settings');
        renderSettingsTab('touch');
      },
    ],
  ];
  items.forEach(([label, fn]) => {
    const b = mk('button', 'dd-item', label);
    b.onclick = () => {
      menu.remove();
      fn();
    };
    menu.appendChild(b);
  });
  document.body.appendChild(menu);
  const mw = 228;
  const mh = items.length * 44 + 16;
  menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, x)) + 'px';
  menu.style.top = Math.max(42, Math.min(window.innerHeight - mh - 16, y)) + 'px';
}

function initTouchAndPencilSystem(): () => void {
  const trackPointer = (e: PointerEvent) => {
    const pt = e.pointerType || 'mouse';
    const prevType = inputState.lastPointerType;
    inputState.lastPointerType = pt;
    if (typeof e.pressure === 'number') inputState.lastPressure = e.pressure;
    if (typeof e.tiltX === 'number') inputState.lastTiltX = e.tiltX;
    if (typeof e.tiltY === 'number') inputState.lastTiltY = e.tiltY;
    if (typeof e.twist === 'number') inputState.lastTwist = e.twist;

    let changed = false;
    if (pt === 'touch' && !inputState.touchedOnce) {
      inputState.touchedOnce = true;
      changed = true;
      if (settings.touchMode === 'auto') toast('Touch Mode Active', 'Touch drag, resize & 16px tap targets enabled', '👆');
    } else if (pt === 'pen' && !inputState.pencilSeen) {
      inputState.pencilSeen = true;
      inputState.touchedOnce = true;
      changed = true;
      toast('Apple Pencil / Stylus Active', 'Pressure, tilt & palm rejection ready in Notes', '✏️');
    }
    if (changed || prevType !== pt) updateInputModeUI();
  };

  const onWindowPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'pen' && !inputState.pencilSeen) {
      inputState.pencilSeen = true;
      inputState.touchedOnce = true;
      inputState.lastPointerType = 'pen';
      updateInputModeUI();
      toast('Apple Pencil Detected', 'Pressure & tilt ready in Notes Sketchpad', '✏️');
    }
  };

  const onTouchStart = () => {
    if (!inputState.touchedOnce) {
      inputState.touchedOnce = true;
      inputState.lastPointerType = 'touch';
      updateInputModeUI();
    }
  };

  const onOrientation = () => setTimeout(clampAllWindowsToViewport, 140);

  window.addEventListener('pointerdown', trackPointer, { capture: true, passive: true });
  window.addEventListener('pointermove', onWindowPointerMove, { capture: true, passive: true });
  window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
  window.addEventListener('resize', clampAllWindowsToViewport);
  window.addEventListener('orientationchange', onOrientation);

  const desk = document.getElementById('desktop');
  let lpTimer: ReturnType<typeof setTimeout> | null = null;
  let lpX = 0;
  let lpY = 0;
  const cancelLP = () => {
    if (lpTimer) {
      clearTimeout(lpTimer);
      lpTimer = null;
    }
  };
  const onDeskPD = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target !== desk && target?.id !== 'windows-layer') return;
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    cancelLP();
    lpX = e.clientX;
    lpY = e.clientY;
    lpTimer = setTimeout(() => {
      lpTimer = null;
      openTouchDesktopMenu(lpX, lpY);
    }, 480);
  };
  const onDeskPM = (e: PointerEvent) => {
    if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 12) cancelLP();
  };
  const onDeskCtx = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target === desk || target?.id === 'windows-layer') {
      e.preventDefault();
      openTouchDesktopMenu(e.clientX, e.clientY);
    }
  };

  if (desk) {
    desk.addEventListener('pointerdown', onDeskPD, { passive: true });
    desk.addEventListener('pointermove', onDeskPM, { passive: true });
    desk.addEventListener('pointerup', cancelLP, { passive: true });
    desk.addEventListener('pointercancel', cancelLP, { passive: true });
    desk.addEventListener('contextmenu', onDeskCtx);
  }
  updateInputModeUI();

  return () => {
    cancelLP();
    window.removeEventListener('pointerdown', trackPointer, { capture: true });
    window.removeEventListener('pointermove', onWindowPointerMove, { capture: true });
    window.removeEventListener('touchstart', onTouchStart, { capture: true });
    window.removeEventListener('resize', clampAllWindowsToViewport);
    window.removeEventListener('orientationchange', onOrientation);
    if (desk) {
      desk.removeEventListener('pointerdown', onDeskPD);
      desk.removeEventListener('pointermove', onDeskPM);
      desk.removeEventListener('pointerup', cancelLP);
      desk.removeEventListener('pointercancel', cancelLP);
      desk.removeEventListener('contextmenu', onDeskCtx);
    }
  };
}

/* ============================================
   WINDOW MANAGER
   ============================================ */
export function openApp(id: string): void {
  const meta = APP_META[id];
  if (!meta) return;
  if (openWindows[id]) {
    openWindows[id].el.classList.remove('minimized');
    focusWindow(id);
    if (id === 'miniai') document.getElementById('miniai-pill')?.classList.remove('open');
    return;
  }
  const layer = document.getElementById('windows-layer');
  if (!layer) return;
  const win = mk('section', 'window');
  const offset = (Object.keys(openWindows).length % 6) * 24;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { bottomDock } = getChromeMetrics();
  const w = Math.min(meta.w, vw - 20);
  const h = Math.min(meta.h, vh - bottomDock - 24);
  const left = Math.max(8, Math.min(vw - w - 8, Math.round((vw - w) / 2) + offset - 30));
  const top = Math.max(8, Math.min(vh - h - bottomDock, 16 + offset));
  win.style.cssText = `width:${w}px;height:${h}px;left:${left}px;top:${top}px;z-index:${++windowZ.topZ};`;

  const hdr = mk('div', 'win-hdr');
  const traffic = mk('div', 'traffic');
  const bCl = mk('button', 'tl tl-close');
  bCl.title = 'Close';
  bCl.onclick = (e) => {
    e.stopPropagation();
    closeWindow(id);
  };
  const bMin = mk('button', 'tl tl-min');
  bMin.title = 'Minimize';
  bMin.onclick = (e) => {
    e.stopPropagation();
    minimizeWindow(id);
  };
  const bMax = mk('button', 'tl tl-max');
  bMax.title = 'Zoom';
  bMax.onclick = (e) => {
    e.stopPropagation();
    maximizeWindow(id);
  };
  traffic.append(bCl, bMin, bMax);
  hdr.append(traffic, mk('div', 'win-title', `${meta.icon} ${meta.title}`));

  const body = mk('div', 'win-body');
  const resizer = mk('div', 'win-resize');
  win.append(hdr, body, resizer);
  win.addEventListener('pointerdown', () => focusWindow(id));
  layer.appendChild(win);
  openWindows[id] = { el: win, body };

  makeWindowDraggable(win, hdr);
  makeWindowResizable(win, resizer);

  const mounters: Record<string, (b: HTMLElement) => void> = {
    ddg: mountDDG,
    miniai: mountMiniAI,
    edu: mountEDU,
    catalog: mountAICatalog,
    finder: mountFinder,
    notes: mountNotes,
    terminal: mountTerminal,
    calculator: mountCalculator,
    music: mountMusic,
    calendar: mountCalendar,
    settings: mountSettings,
    youtube: mountYouTube,
    astral: mountAstral,
    appstore: mountAppStore,
    drivemad: mountDriveMad,
    slope: mountSlope,
    pomodoro: mountPomodoro,
    todos: mountTodos,
    game2048: mountGame2048,
    snake: mountSnake,
    paint: mountPixelPaint,
    colors: mountColorPicker,
  };
  try {
    if (PACK_APP_IDS.has(id)) mountPackApp(id, body);
    else mounters[id]?.(body);
  } catch (err: unknown) {
    body.appendChild(mk('div', '', 'Error loading app: ' + (err instanceof Error ? err.message : 'unknown error')));
  }
  focusWindow(id);
  renderDock();
}

export function focusWindow(id: string): void {
  const w = openWindows[id];
  if (!w) return;
  w.el.style.zIndex = String(++windowZ.topZ);
  const nameEl = document.getElementById('mb-app-name');
  if (nameEl && APP_META[id]) nameEl.textContent = APP_META[id].title;
}

export function minimizeWindow(id: string): void {
  const w = openWindows[id];
  if (!w) return;
  w.el.classList.add('minimized');
}

export function maximizeWindow(id: string): void {
  const w = openWindows[id];
  if (!w) return;
  w.el.classList.toggle('maximized');
}

export function closeWindow(id: string, opts: { preserveSession?: boolean } = {}): void {
  const w = openWindows[id];
  if (!w) return;
  w.el.remove();
  delete openWindows[id];
  renderDock();
  if (id === 'miniai' && !opts.preserveSession) {
    document.getElementById('miniai-pill')?.classList.remove('open');
    clearMiniAISession();
  }
}

function makeWindowDraggable(win: HTMLElement, handle: HTMLElement): void {
  let activeId: number | null = null;
  let sx = 0;
  let sy = 0;
  let sl = 0;
  let st = 0;
  let lastTapT = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  handle.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement | null)?.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const now = performance.now();
    if (now - lastTapT < 340 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 26) {
      lastTapT = 0;
      win.classList.toggle('maximized');
      return;
    }
    lastTapT = now;
    lastTapX = e.clientX;
    lastTapY = e.clientY;
    if (win.classList.contains('maximized')) return;

    e.preventDefault();
    activeId = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    sl = win.offsetLeft;
    st = win.offsetTop;
    try {
      handle.setPointerCapture?.(activeId);
    } catch {
      // ignore
    }

    const { bottomDock } = getChromeMetrics();
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== activeId) return;
      win.style.left = Math.max(-win.offsetWidth + 100, Math.min(window.innerWidth - 80, sl + (ev.clientX - sx))) + 'px';
      win.style.top = Math.max(0, Math.min(window.innerHeight - bottomDock - 44, st + (ev.clientY - sy))) + 'px';
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== activeId) return;
      try {
        handle.releasePointerCapture?.(activeId);
      } catch {
        // ignore
      }
      activeId = null;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}

function makeWindowResizable(win: HTMLElement, handle: HTMLElement): void {
  let activeId: number | null = null;
  handle.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (win.classList.contains('maximized')) return;
    e.preventDefault();
    e.stopPropagation();
    activeId = e.pointerId;
    const sx = e.clientX;
    const sy = e.clientY;
    const sw = win.offsetWidth;
    const sh = win.offsetHeight;
    const { bottomDock } = getChromeMetrics();
    try {
      handle.setPointerCapture?.(activeId);
    } catch {
      // ignore
    }

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== activeId) return;
      const maxW = Math.max(300, window.innerWidth - win.offsetLeft - 6);
      const maxH = Math.max(220, window.innerHeight - bottomDock - win.offsetTop);
      win.style.width = Math.max(280, Math.min(maxW, sw + (ev.clientX - sx))) + 'px';
      win.style.height = Math.max(220, Math.min(maxH, sh + (ev.clientY - sy))) + 'px';
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== activeId) return;
      try {
        handle.releasePointerCapture?.(activeId);
      } catch {
        // ignore
      }
      activeId = null;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}

/* ============================================
   DOCK, DESKTOP ICONS, MENUS, CLOCKS & SPOTLIGHT
   ============================================ */
export function renderDock(): void {
  const dock = document.getElementById('dock');
  if (!dock) return;
  dock.innerHTML = '';
  Object.entries(APP_META).forEach(([id, meta]) => {
    const optionalStore = new Set(['drivemad', 'slope', 'pomodoro', 'todos', 'game2048', 'snake', 'paint', 'colors']);
    if ((optionalStore.has(id) || PACK_APP_IDS.has(id)) && !isStoreAppInstalled(id) && !openWindows[id]) return;
    const btn = mk('button', 'dock-item' + (settings.dockMag ? ' mag' : '') + (openWindows[id] ? ' running' : ''));
    btn.style.background = meta.grad;
    btn.title = meta.title;
    if (id === 'calendar') {
      const b = mk('div', 'dock-cal-badge');
      const mon = new Date().toLocaleString(undefined, { month: 'short' }).toUpperCase();
      b.append(mk('span', '', mon));
      const dEl = mk('span', '', String(new Date().getDate()));
      dEl.id = 'cal-icon-day';
      b.appendChild(dEl);
      btn.appendChild(b);
    } else {
      btn.textContent = meta.icon;
    }
    btn.onclick = () => openApp(id);
    dock.appendChild(btn);
  });
}

export function renderDesktopIcons(): void {
  const wrap = document.getElementById('desktop-icons');
  if (!wrap) return;
  wrap.innerHTML = '';

  const storeMeta = APP_META.appstore;
  const storeBtn = mk('button', 'desk-icon desk-app-icon') as HTMLButtonElement;
  storeBtn.type = 'button';
  storeBtn.setAttribute('aria-label', 'Open App Store');
  storeBtn.title = storeMeta.title;
  const storeBadge = mk('div', 'desk-app-badge', storeMeta.icon);
  storeBadge.style.background = storeMeta.grad;
  storeBtn.append(storeBadge, mk('span', 'desk-icon-label', storeMeta.title));
  storeBtn.onclick = () => openAppStore();
  wrap.appendChild(storeBtn);

  (vfs['/Desktop']?.children || []).slice(0, 8).forEach((name) => {
    const full = '/Desktop/' + name;
    const item = mk('div', 'desk-icon');
    item.append(mk('div', 'desk-icon-emoji', '📄'), mk('div', '', name));
    item.onclick = () => openFileModal(full);
    wrap.appendChild(item);
  });
}

export function toggleMenu(id: string, btn?: HTMLElement | null): void {
  const el = document.getElementById(id);
  if (!el) return;
  const wasOpen = el.classList.contains('open');
  closeMenus();
  if (!wasOpen) {
    el.classList.add('open');
    if (btn && id !== 'cc-panel') {
      const r = btn.getBoundingClientRect();
      el.style.left = Math.max(8, Math.min(window.innerWidth - 220, r.left)) + 'px';
    }
  }
}

export function closeMenus(): void {
  document.querySelectorAll('.dropdown-panel.open').forEach((p) => p.classList.remove('open'));
  document.getElementById('touch-ctx-menu')?.remove();
}

export function updateClocks(): void {
  const now = new Date();
  const timeShort = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const dateLong = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const mb = document.getElementById('mb-clock');
  const wt = document.getElementById('w-time');
  const wd = document.getElementById('w-date');
  if (mb) mb.textContent = `${now.toLocaleDateString(undefined, { weekday: 'short' })} ${timeShort}`;
  if (wt) wt.textContent = timeShort;
  if (wd) wd.textContent = dateLong;
}

export async function fetchWidgetWeather(): Promise<void> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const r = await (
      await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=38.5284&longitude=-90.4068&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=auto',
        { signal: ctrl.signal }
      )
    ).json();
    clearTimeout(timer);
    const [desc, ic] = wmoInfo(r.current.weather_code);
    const tEl = document.getElementById('w-wx-temp');
    const dEl = document.getElementById('w-wx-desc');
    const iEl = document.getElementById('w-wx-ic');
    if (tEl) tEl.textContent = Math.round(r.current.temperature_2m) + '°';
    if (dEl) dEl.textContent = desc;
    if (iEl) iEl.textContent = ic;
  } catch {
    // ignore
  }
}

export function toggleSpotlight(): void {
  const bg = document.getElementById('spotlight-bg');
  const inp = document.getElementById('spotlight-in') as HTMLInputElement | null;
  if (!bg || !inp) return;
  const open = !bg.classList.contains('open');
  bg.classList.toggle('open', open);
  if (open) {
    inp.value = '';
    renderSpotlightResults('');
    setTimeout(() => inp.focus(), 30);
  }
}

export function renderSpotlightResults(q: string): void {
  const box = document.getElementById('spotlight-results');
  if (!box) return;
  box.innerHTML = '';
  const ql = q.trim().toLowerCase();
  const apps = Object.entries(APP_META).filter(([id, m]) => !ql || m.title.toLowerCase().includes(ql) || id.includes(ql));
  apps.slice(0, 5).forEach(([id, m]) => {
    const b = mk('button', 'dd-item', `${m.icon} Open ${m.title}`);
    b.onclick = () => {
      toggleSpotlight();
      openApp(id);
    };
    box.appendChild(b);
  });
  if (ql) {
    const yt = mk('button', 'dd-item', `▶️ Search YouTube Videos: "${q.trim()}"`);
    yt.onclick = () => {
      toggleSpotlight();
      openDDG('ddg://search?cat=videos&q=' + encodeURIComponent(q.trim()));
    };
    const ai = mk('button', 'dd-item', `✨ Ask Mini AI: "${q.trim()}"`);
    ai.onclick = () => {
      toggleSpotlight();
      openMiniAIQuery(q.trim());
    };
    const sr = mk('button', 'dd-item', `🦆 Search DuckDuckGo: "${q.trim()}"`);
    sr.onclick = () => {
      toggleSpotlight();
      openDDG('ddg://search?q=' + encodeURIComponent(q.trim()));
    };
    box.append(yt, ai, sr);
  }
}

/* ============================================
   REGISTER CROSS-MODULE HOOKS & BOOT SEQUENCE
   ============================================ */
function registerOSHooks(): void {
  osHooks.applySettings = applySettings;
  osHooks.syncAllInlineLevelBars = syncAllInlineLevelBars;
  osHooks.openApp = openApp;
  osHooks.focusWindow = focusWindow;
  osHooks.minimizeWindow = minimizeWindow;
  osHooks.maximizeWindow = maximizeWindow;
  osHooks.closeWindow = closeWindow;
  osHooks.clampAllWindowsToViewport = clampAllWindowsToViewport;
  osHooks.renderDock = renderDock;
  osHooks.renderDesktopIcons = renderDesktopIcons;
  osHooks.updateClocks = updateClocks;
  osHooks.openDDG = openDDG;
  osHooks.openMiniAIQuery = openMiniAIQuery;
  osHooks.openEDU = openEDU;
  osHooks.openAICatalog = openAICatalog;
  osHooks.openAstral = openAstral;
  osHooks.renderSettingsTab = renderSettingsTab;
  osHooks.ddgRenderChrome = ddgRenderChrome;
  osHooks.eduRefreshAllViews = eduRefreshAllViews;
  osHooks.eduImportWebSource = eduImportWebSource;
  osHooks.eduImportDraft = eduImportDraft;
  osHooks.openResumeModal = openResumeModal;
  osHooks.resumeFromCode = resumeFromCode;
  osHooks.generateResumeCode = generateResumeCode;
  osHooks.mountResumeUI = mountResumeUI;
}

export function bootMacOS(): () => void {
  registerOSHooks();

  const bindClick = (id: string, fn: (el: HTMLElement) => void) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => fn(el);
  };

  bindClick('mb-apple', (el) => toggleMenu('apple-menu', el));
  bindClick('mb-app-name', () => openApp('settings'));
  bindClick('mb-browser', () => openDDG('ddg://home'));
  bindClick('mb-youtube', () => openApp('youtube'));
  bindClick('mb-ai', () => openDDG('ddg://ai'));
  bindClick('mb-edu', () => openApp('edu'));
  bindClick('mb-catalog', () => openAICatalog());
  bindClick('mb-astral', () => openAstral());
  bindClick('mb-input-mode', () => {
    openApp('settings');
    renderSettingsTab('touch');
  });
  bindClick('mb-save', () => openResumeModal());
  bindClick('mb-spotlight', () => toggleSpotlight());
  bindClick('mb-cc', (el) => toggleMenu('cc-panel', el));
  bindClick('mb-clock', () => openApp('calendar'));

  bindClick('am-about', () => {
    closeMenus();
    openApp('settings');
    renderSettingsTab('about');
  });
  bindClick('am-settings', () => {
    closeMenus();
    openApp('settings');
  });
  bindClick('am-ai-settings', () => {
    closeMenus();
    openDDG('ddg://settings');
  });
  bindClick('am-save', () => {
    closeMenus();
    openResumeModal();
  });
  bindClick('am-astral', () => {
    closeMenus();
    openAstral();
  });
  bindClick('am-appstore', () => {
    closeMenus();
    openAppStore();
  });
  bindClick('am-miniai', () => {
    closeMenus();
    openApp('miniai');
  });
  bindClick('am-edu', () => {
    closeMenus();
    openApp('edu');
  });
  bindClick('am-youtube', () => {
    closeMenus();
    openApp('youtube');
  });
  bindClick('am-breakout', () => {
    closeMenus();
    openDDG('ddg://breakout');
  });

  bindClick('cc-theme-btn', () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    applySettings();
  });
  bindClick('cc-wid-btn', () => {
    settings.showWidgets = !settings.showWidgets;
    applySettings();
  });
  bindClick('cc-touch-btn', () => cycleTouchMode());
  bindClick('cc-pencil-btn', () => {
    settings.pencilOnly = !settings.pencilOnly;
    applySettings();
  });

  const ccBlur = document.getElementById('cc-blur') as HTMLInputElement | null;
  if (ccBlur) {
    ccBlur.oninput = () => {
      settings.glassBlur = Number(ccBlur.value);
      applySettings();
    };
  }
  const ccDock = document.getElementById('cc-dock') as HTMLInputElement | null;
  if (ccDock) {
    ccDock.oninput = () => {
      settings.dockSize = Number(ccDock.value);
      applySettings();
    };
  }

  bindClick('cc-ai-btn', () => {
    closeMenus();
    openDDG('ddg://settings');
  });
  bindClick('cc-save-btn', () => {
    closeMenus();
    openResumeModal();
  });

  bindClick('desktop', () => closeMenus());
  bindClick('w-clock-card', () => openApp('calendar'));
  bindClick('w-wx-card', () => openDDG('ddg://weather'));
  bindClick('miniai-pill', () => restoreMiniAIPill());

  const spotBg = document.getElementById('spotlight-bg');
  if (spotBg) {
    spotBg.onclick = (e) => {
      if (e.target === spotBg) toggleSpotlight();
    };
  }
  const spotIn = document.getElementById('spotlight-in') as HTMLInputElement | null;
  const onSpotInput = () => {
    if (spotIn) renderSpotlightResults(spotIn.value);
  };
  const onSpotKey = (e: KeyboardEvent) => {
    if (!spotIn) return;
    if (e.key === 'Enter') {
      const v = spotIn.value.trim();
      if (!v) return;
      toggleSpotlight();
      openMiniAIQuery(v);
    } else if (e.key === 'Escape') {
      toggleSpotlight();
    }
  };
  spotIn?.addEventListener('input', onSpotInput);
  spotIn?.addEventListener('keydown', onSpotKey);

  const onDocKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      toggleSpotlight();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      openAstral();
    }
  };
  document.addEventListener('keydown', onDocKey);

  const teardownTouch = initTouchAndPencilSystem();
  applySettings();
  renderDock();
  renderDesktopIcons();
  updateClocks();
  const clockTimer = setInterval(updateClocks, 15000);
  void fetchWidgetWeather();
  void checkServerGeminiStatus().then(() => {
    ddgRenderChrome();
  });
  openDDG('ddg://home');
  toast('macOS 27 Golden Gate', 'EDU Studio, Smart AI, Touch/Pencil & 💾 Save codes ready', '✨');

  return () => {
    clearInterval(clockTimer);
    teardownTouch();
    spotIn?.removeEventListener('input', onSpotInput);
    spotIn?.removeEventListener('keydown', onSpotKey);
    document.removeEventListener('keydown', onDocKey);
    Object.keys(openWindows).forEach((id) => closeWindow(id, { preserveSession: true }));
    teardownAstral();
    document.getElementById('touch-ctx-menu')?.remove();
    document.getElementById('resume-modal-ov')?.remove();
  };
}
