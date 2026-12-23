import { AI_MODEL_OPTIONS, APP_META, WALLPAPERS } from './constants';
import {
  calEvents,
  calState,
  calcState,
  catalogState,
  createEmptyConvMemory,
  ddgCreateTab,
  ddgState,
  eduState,
  finderState,
  maiSession,
  normalizeConvMemory,
  normalizeDepthKey,
  notesState,
  openWindows,
  osHooks,
  saveDDGSession,
  saveMiniAISession,
  serializeThreadForSession,
  settings,
  settingsUIState,
  termState,
  VfsNode,
  vfs,
} from './state';
import { aicSafeHttpUrl, copyText, mk, safeUrl, toast, uid } from './utils';

const _resumeEncoder = new TextEncoder();
const _resumeDecoder = new TextDecoder();

export function fnv1a32(bytes: Uint8Array): number {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function fastSyncCompress(src: Uint8Array, timeBudgetMs = 45): Uint8Array | null {
  const len = src.length;
  if (len < 32) return null;
  const tStart = performance.now();
  const out = new Uint8Array(len);
  const table = new Int32Array(1024);
  table.fill(-1);
  let outPos = 0;
  let litStart = 0;
  let i = 0;
  let steps = 0;
  const limit = len - 2;

  const flushLiterals = (start: number, end: number): boolean => {
    let cur = start;
    while (cur < end) {
      const chunk = Math.min(128, end - cur);
      if (outPos + 1 + chunk >= len) return false;
      out[outPos++] = chunk - 1;
      out.set(src.subarray(cur, cur + chunk), outPos);
      outPos += chunk;
      cur += chunk;
    }
    return true;
  };

  while (i < limit) {
    if ((++steps & 4095) === 0 && performance.now() - tStart > timeBudgetMs) return null;
    const h = ((src[i] << 10) ^ (src[i + 1] << 5) ^ src[i + 2]) & 1023;
    const prev = table[h];
    table[h] = i;
    const dist = i - prev;
    if (prev >= 0 && dist > 0 && dist <= 2048 && src[prev] === src[i] && src[prev + 1] === src[i + 1] && src[prev + 2] === src[i + 2]) {
      let mLen = 3;
      const maxLen = Math.min(18, len - i);
      while (mLen < maxLen && src[prev + mLen] === src[i + mLen]) mLen++;
      if (!flushLiterals(litStart, i)) return null;
      if (outPos + 2 >= len) return null;
      const distMinus1 = dist - 1;
      out[outPos++] = 0x80 | ((mLen - 3) << 3) | (distMinus1 >> 8);
      out[outPos++] = distMinus1 & 0xff;
      i += mLen;
      litStart = i;
      continue;
    }
    i++;
  }
  if (!flushLiterals(litStart, len)) return null;
  return outPos < len ? out.subarray(0, outPos) : null;
}

export function fastSyncDecompress(src: Uint8Array): Uint8Array {
  const cap = Math.max(256, Math.min(8 * 1024 * 1024, src.length * 3));
  let out = new Uint8Array(cap);
  let outPos = 0;
  const ensure = (need: number) => {
    if (outPos + need <= out.length) return;
    let nextCap = out.length * 2;
    while (nextCap < outPos + need) nextCap *= 2;
    const bigger = new Uint8Array(nextCap);
    bigger.set(out.subarray(0, outPos));
    out = bigger;
  };
  let i = 0;
  const n = src.length;
  while (i < n) {
    const tag = src[i++];
    if ((tag & 0x80) === 0) {
      const litLen = tag + 1;
      if (i + litLen > n) throw new Error('Compressed save code ended unexpectedly.');
      ensure(litLen);
      out.set(src.subarray(i, i + litLen), outPos);
      outPos += litLen;
      i += litLen;
    } else {
      if (i >= n) throw new Error('Compressed save code match truncated.');
      const lo = src[i++];
      const mLen = ((tag >> 3) & 0x0f) + 3;
      const dist = (((tag & 0x07) << 8) | lo) + 1;
      if (dist > outPos) throw new Error('Invalid back-reference in save code.');
      ensure(mLen);
      for (let k = 0; k < mLen; k++) {
        out[outPos] = out[outPos - dist];
        outPos++;
      }
    }
  }
  return out.subarray(0, outPos);
}

export function encodeBytesToDigits(bytes: Uint8Array, fmtDigit = '1'): string {
  const len = bytes.length;
  if (len > 99999999) throw new Error('State is too large to encode into a save code.');
  const hashStr = String(fnv1a32(bytes)).padStart(10, '0');
  const lenStr = String(len).padStart(8, '0');
  const blockCount = Math.ceil(len / 4);
  const chunks = new Array<string>(blockCount + 1);
  chunks[0] = `27${fmtDigit}${lenStr}${hashStr}`;
  for (let c = 0; c < blockCount; c++) {
    const i = c * 4;
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;
    const b3 = i + 3 < len ? bytes[i + 3] : 0;
    const val = b0 * 16777216 + b1 * 65536 + b2 * 256 + b3;
    chunks[c + 1] = String(val).padStart(10, '0');
  }
  return chunks.join('');
}

export function decodeDigitsToBytes(rawInput: string): { bytes: Uint8Array; fmtDigit: string } {
  const digits = String(rawInput || '').replace(/[\s\-_]+/g, '');
  if (!digits) throw new Error('Paste a numeric save code first.');
  if (!/^[0-9]+$/.test(digits)) throw new Error('Save code must contain numbers (0-9) only.');
  if (digits.length < 21 || !digits.startsWith('27')) {
    throw new Error('Unrecognized code. macOS 27 save codes start with "27".');
  }
  const fmtDigit = digits[2];
  if (fmtDigit !== '1' && fmtDigit !== '2' && fmtDigit !== '3') {
    throw new Error('Unsupported save code format version.');
  }
  const byteLen = Number(digits.slice(3, 11));
  const expectedHash = digits.slice(11, 21);
  const payloadStr = digits.slice(21);
  const expectedBlocks = Math.ceil(byteLen / 4);
  if (!Number.isInteger(byteLen) || byteLen < 1 || payloadStr.length !== expectedBlocks * 10) {
    throw new Error('Save code appears truncated or incomplete.');
  }
  const out = new Uint8Array(byteLen);
  let pos = 0;
  for (let c = 0; c < expectedBlocks; c++) {
    const val = Number(payloadStr.slice(c * 10, c * 10 + 10));
    if (!Number.isInteger(val) || val < 0 || val > 4294967295) {
      throw new Error('Corrupted number block found inside save code.');
    }
    const b0 = Math.floor(val / 16777216) & 255;
    const b1 = Math.floor(val / 65536) & 255;
    const b2 = Math.floor(val / 256) & 255;
    const b3 = val & 255;
    if (pos < byteLen) out[pos++] = b0;
    if (pos < byteLen) out[pos++] = b1;
    if (pos < byteLen) out[pos++] = b2;
    if (pos < byteLen) out[pos++] = b3;
  }
  const actualHash = String(fnv1a32(out)).padStart(10, '0');
  if (actualHash !== expectedHash) {
    throw new Error('Checksum mismatch — one or more digits were altered or missing.');
  }
  return { bytes: out, fmtDigit };
}

export async function decompressToUtf8Bytes(bytes: Uint8Array, fmtDigit: string): Promise<Uint8Array> {
  if (fmtDigit === '1') return bytes;
  if (fmtDigit === '3') return fastSyncDecompress(bytes);
  if (typeof DecompressionStream !== 'function') {
    throw new Error('This browser cannot decompress legacy format-2 codes.');
  }
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    throw new Error('Failed to decompress save code. It may be corrupted.');
  }
}

export function collectResumeSnapshot({ includeAI = true, includeWindows = true } = {}) {
  const safeSettings = {
    theme: settings.theme,
    wallpaper: settings.wallpaper,
    glassBlur: settings.glassBlur,
    iconStyle: settings.iconStyle,
    dockSize: settings.dockSize,
    dockMag: Boolean(settings.dockMag),
    showWidgets: Boolean(settings.showWidgets),
    touchMode: ['auto', 'on', 'off'].includes(settings.touchMode) ? settings.touchMode : 'auto',
    pencilOnly: Boolean(settings.pencilOnly),
    pencilSensitivity: Math.max(0.5, Math.min(2, Number(settings.pencilSensitivity) || 1)),
    aiModel: settings.aiModel,
    aiMode: settings.aiMode,
    aiDepth: normalizeDepthKey(settings.aiDepth),
    aiStyle: settings.aiStyle,
    aiGrounding: Boolean(settings.aiGrounding),
    aiDeepThink: Boolean(settings.aiDeepThink),
  };

  const tabsOut = ddgState.tabs.map((t) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cardsOut: Record<string, any> = {};
    if (includeAI && t.aiAssistCards && typeof t.aiAssistCards === 'object') {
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
    const cleanThread = includeAI ? serializeThreadForSession(t.aiThread) : [];
    const safeTabUrl = cleanThread.length && String(t.url || '').startsWith('ddg://ai?') ? 'ddg://ai' : t.url;
    return {
      id: t.id,
      url: safeTabUrl,
      title: t.title,
      stack: Array.isArray(t.stack) ? t.stack.slice(-30) : [safeTabUrl],
      idx: typeof t.idx === 'number' ? t.idx : 0,
      aiLastTopic: includeAI ? t.aiLastTopic || '' : '',
      aiMemory: includeAI ? normalizeConvMemory(t.aiMemory) : createEmptyConvMemory(),
      aiThread: cleanThread,
      aiAssistCards: cardsOut,
    };
  });

  const winsOut = includeWindows
    ? Object.entries(openWindows)
        .map(([id, w]) => ({
          id,
          left: parseInt(w.el.style.left, 10) || 40,
          top: parseInt(w.el.style.top, 10) || 24,
          width: parseInt(w.el.style.width, 10) || APP_META[id]?.w || 640,
          height: parseInt(w.el.style.height, 10) || APP_META[id]?.h || 460,
          z: parseInt(w.el.style.zIndex, 10) || 120,
          minimized: w.el.classList.contains('minimized'),
          maximized: w.el.classList.contains('maximized'),
        }))
        .sort((a, b) => a.z - b.z)
    : [];

  return {
    v: 1,
    ts: Date.now(),
    settings: safeSettings,
    vfs,
    notes: notesState.data.slice(0, 100),
    activeNote: notesState.activeNote,
    calEvents,
    calView: { y: calState.viewDate.getFullYear(), m: calState.viewDate.getMonth() },
    finderPath: finderState.curPath,
    termTheme: termState.theme,
    calc: { buf: calcState.buf, prev: calcState.prev, op: calcState.op, fresh: calcState.fresh },
    aicSaved: Array.from(catalogState.saved),
    ddg: {
      activeId: ddgState.activeId,
      sidebarOpen: Boolean(ddgState.sidebarOpen),
      inspectorOpen: Boolean(ddgState.inspectorOpen),
      homeMode: ddgState.homeMode === 'search' ? 'search' : 'ai',
      trackersBlocked: Number(ddgState.trackersBlocked) || 0,
      bookmarks: (ddgState.bookmarks || []).slice(0, 40),
      history: (ddgState.history || []).slice(0, 30),
      tabs: tabsOut,
    },
    miniai: includeAI
      ? {
          thread: serializeThreadForSession(maiSession.thread),
          memory: normalizeConvMemory(maiSession.memory),
          lastTopic: maiSession.lastTopic || '',
        }
      : null,
    miniaiPillOpen: Boolean(document.getElementById('miniai-pill')?.classList.contains('open')),
    settingsTab: settingsUIState.curTab,
    windows: winsOut,
    edu: {
      step: ['research', 'ai', 'cleaner'].includes(eduState.step) ? eduState.step : 'research',
      topic: String(eduState.topic || '').slice(0, 200),
      essayType: String(eduState.essayType || 'Argumentative').slice(0, 40),
      length: String(eduState.length || 'Standard (~500w)').slice(0, 40),
      citeStyle: eduState.citeStyle === 'APA' ? 'APA' : 'MLA',
      outline: String(eduState.outline || '').slice(0, 8000),
      draft: includeAI ? String(eduState.draft || '').slice(0, 12000) : '',
      cleanerText: String(eduState.cleanerText || '').slice(0, 12000),
      sources: (eduState.sources || [])
        .slice(0, 12)
        .map((s) => ({
          title: String(s.title || '').slice(0, 120),
          url: aicSafeHttpUrl(s.url),
          snippet: String(s.snippet || '').slice(0, 400),
          author: String(s.author || '').slice(0, 80),
          year: String(s.year || '').slice(0, 12),
          kind: String(s.kind || 'Web').slice(0, 24),
          selected: Boolean(s.selected),
        }))
        .filter((s) => s.url),
    },
  };
}

export function generateResumeCode(opts: { includeAI?: boolean; includeWindows?: boolean } = {}) {
  const t0 = performance.now();
  const snap = collectResumeSnapshot(opts);
  const rawBytes = _resumeEncoder.encode(JSON.stringify(snap));
  const compBytes = fastSyncCompress(rawBytes, 45);
  const bytes = compBytes || rawBytes;
  const fmtDigit = compBytes ? '3' : '1';
  const code = encodeBytesToDigits(bytes, fmtDigit);
  const genMs = Math.max(0.05, Number((performance.now() - t0).toFixed(2)));
  return {
    code,
    digits: code.length,
    rawBytes: rawBytes.length,
    encodedBytes: bytes.length,
    compressed: Boolean(compBytes),
    fmtDigit,
    genMs,
    withinTarget: genMs <= 100,
    snapshot: snap,
  };
}

function sanitizeVfsObject(rawVfs: unknown): Record<string, VfsNode> {
  const baseDirs = ['/Desktop', '/Documents', '/Downloads', '/Trash'];
  const clean: Record<string, VfsNode> = {};
  if (rawVfs && typeof rawVfs === 'object') {
    Object.entries(rawVfs as Record<string, Partial<VfsNode>>).forEach(([k, node]) => {
      if (!k.startsWith('/') || !node || typeof node !== 'object') return;
      if (node.type === 'dir') {
        clean[k] = {
          type: 'dir',
          name: String(node.name || k.slice(1)),
          children: Array.isArray(node.children) ? node.children.map(String).slice(0, 200) : [],
        };
      } else if (node.type === 'file') {
        clean[k] = {
          type: 'file',
          name: String(node.name || k.split('/').pop() || 'file.txt'),
          content: String(node.content || ''),
        };
      }
    });
  }
  baseDirs.forEach((d) => {
    if (!clean[d] || clean[d].type !== 'dir') {
      clean[d] = { type: 'dir', name: d.slice(1), children: [] };
    }
  });
  return clean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyResumeSnapshot(snap: any) {
  if (!snap || typeof snap !== 'object' || snap.v !== 1) {
    throw new Error('Save code payload is missing required macOS 27 data.');
  }

  if (snap.settings && typeof snap.settings === 'object') {
    const s = snap.settings;
    settings.theme = s.theme === 'light' ? 'light' : 'dark';
    settings.wallpaper = WALLPAPERS[s.wallpaper] ? s.wallpaper : 'golden';
    settings.glassBlur = Math.max(6, Math.min(46, Number(s.glassBlur) || 24));
    settings.iconStyle = ['default', 'dark', 'clear', 'tinted'].includes(s.iconStyle) ? s.iconStyle : 'default';
    settings.dockSize = Math.max(38, Math.min(68, Number(s.dockSize) || 50));
    settings.dockMag = s.dockMag !== false;
    settings.showWidgets = s.showWidgets !== false;
    if (['auto', 'on', 'off'].includes(s.touchMode)) settings.touchMode = s.touchMode;
    if (typeof s.pencilOnly === 'boolean') settings.pencilOnly = s.pencilOnly;
    if (typeof s.pencilSensitivity === 'number' && Number.isFinite(s.pencilSensitivity)) {
      settings.pencilSensitivity = Math.max(0.5, Math.min(2, s.pencilSensitivity));
    }
    if (AI_MODEL_OPTIONS.some((m) => m[0] === s.aiModel)) settings.aiModel = s.aiModel;
    if (['auto', 'web', 'gemini'].includes(s.aiMode)) settings.aiMode = s.aiMode;
    settings.aiDepth = normalizeDepthKey(s.aiDepth);
    if (['concise', 'balanced', 'detailed', 'simple'].includes(s.aiStyle)) settings.aiStyle = s.aiStyle;
    settings.aiGrounding = Boolean(s.aiGrounding);
    if (typeof s.aiDeepThink === 'boolean') settings.aiDeepThink = s.aiDeepThink;
  }

  const cleanVfs = sanitizeVfsObject(snap.vfs);
  Object.keys(vfs).forEach((k) => delete vfs[k]);
  Object.assign(vfs, cleanVfs);
  finderState.curPath = vfs[snap.finderPath] ? snap.finderPath : '/Desktop';

  if (Array.isArray(snap.notes) && snap.notes.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    notesState.data = snap.notes.map((n: any) => ({
      id: String(n.id || uid()),
      title: String(n.title || 'Untitled Note'),
      body: String(n.body || ''),
    }));
    notesState.activeNote = notesState.data.some((n) => n.id === snap.activeNote) ? snap.activeNote : notesState.data[0].id;
  }

  Object.keys(calEvents).forEach((k) => delete calEvents[k]);
  if (snap.calEvents && typeof snap.calEvents === 'object') {
    Object.entries(snap.calEvents).forEach(([k, v]) => {
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)) calEvents[k] = String(v).slice(0, 120);
    });
  }
  if (snap.calView && Number.isInteger(snap.calView.y) && Number.isInteger(snap.calView.m)) {
    calState.viewDate = new Date(snap.calView.y, Math.max(0, Math.min(11, snap.calView.m)), 1);
  }

  if (['dark', 'brew', 'ocean'].includes(snap.termTheme)) termState.theme = snap.termTheme;
  if (snap.calc && typeof snap.calc === 'object') {
    calcState.buf = String(snap.calc.buf || '0').slice(0, 32);
    calcState.prev = typeof snap.calc.prev === 'number' && Number.isFinite(snap.calc.prev) ? snap.calc.prev : null;
    calcState.op = ['+', '-', '*', '/'].includes(snap.calc.op) ? snap.calc.op : null;
    calcState.fresh = snap.calc.fresh !== false;
  }
  if (['appearance', 'wallpaper', 'dock', 'touch', 'resume', 'about'].includes(snap.settingsTab)) {
    settingsUIState.curTab = snap.settingsTab;
  }

  if (Array.isArray(snap.aicSaved)) {
    catalogState.saved = new Set((snap.aicSaved as unknown[]).map((u) => aicSafeHttpUrl(u)).filter(Boolean));
  }

  if (snap.ddg && typeof snap.ddg === 'object') {
    const d = snap.ddg;
    ddgState.sidebarOpen = Boolean(d.sidebarOpen);
    ddgState.inspectorOpen = Boolean(d.inspectorOpen);
    ddgState.homeMode = d.homeMode === 'search' ? 'search' : 'ai';
    ddgState.trackersBlocked = Math.max(0, Number(d.trackersBlocked) || 0);
    if (Array.isArray(d.bookmarks)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ddgState.bookmarks = d.bookmarks.map((b: any) => ({ title: String(b.title || b.url || 'Bookmark'), url: safeUrl(b.url) || 'ddg://home' })).slice(0, 40);
    }
    if (Array.isArray(d.history)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ddgState.history = d.history.map((h: any) => ({ title: String(h.title || h.url || 'Page'), url: safeUrl(h.url) || 'ddg://home' })).slice(0, 30);
    }
    if (Array.isArray(d.tabs) && d.tabs.length) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ddgState.tabs = d.tabs.map((raw: any) => {
        const cleanUrl = safeUrl(raw.url) || 'ddg://home';
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const thread = Array.isArray(raw.aiThread) ? raw.aiThread.filter((m: any) => m && !m.pending) : [];
        const finalUrl = thread.length && cleanUrl.startsWith('ddg://ai?') ? 'ddg://ai' : cleanUrl;
        const tab = ddgCreateTab(finalUrl, String(raw.title || 'Tab'));
        tab.id = String(raw.id || tab.id);
        tab.stack = Array.isArray(raw.stack) && raw.stack.length ? raw.stack.map((u: unknown) => safeUrl(u) || 'ddg://home') : [finalUrl];
        tab.idx = Math.max(0, Math.min(tab.stack.length - 1, Number(raw.idx) || 0));
        tab.aiThread = thread;
        tab.aiLastTopic = String(raw.aiLastTopic || '');
        tab.aiMemory = normalizeConvMemory(raw.aiMemory);
        tab.aiAssistCards = raw.aiAssistCards && typeof raw.aiAssistCards === 'object' ? raw.aiAssistCards : {};
        return tab;
      });
      ddgState.activeId = ddgState.tabs.some((t) => t.id === d.activeId) ? d.activeId : ddgState.tabs[0].id;
    }
  }

  if (snap.miniai && typeof snap.miniai === 'object') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    maiSession.thread = Array.isArray(snap.miniai.thread) ? snap.miniai.thread.filter((m: any) => m && !m.pending) : [];
    maiSession.memory = normalizeConvMemory(snap.miniai.memory);
    maiSession.lastTopic = String(snap.miniai.lastTopic || '');
  }

  if (snap.edu && typeof snap.edu === 'object') {
    const e = snap.edu;
    eduState.step = ['research', 'ai', 'cleaner'].includes(e.step) ? e.step : 'research';
    eduState.topic = String(e.topic || '').slice(0, 200);
    eduState.essayType = String(e.essayType || 'Argumentative').slice(0, 40);
    eduState.length = String(e.length || 'Standard (~500w)').slice(0, 40);
    eduState.citeStyle = e.citeStyle === 'APA' ? 'APA' : 'MLA';
    eduState.outline = String(e.outline || '').slice(0, 8000);
    eduState.draft = String(e.draft || '').slice(0, 12000);
    eduState.cleanerText = String(e.cleanerText || '').slice(0, 12000);
    eduState.undoStack = [];
    eduState.lastChanges = [];
    eduState.sources = Array.isArray(e.sources)
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        e.sources
          .slice(0, 12)
          .map((s: any) => ({
            title: String(s.title || '').slice(0, 120),
            url: aicSafeHttpUrl(s.url),
            snippet: String(s.snippet || '').slice(0, 400),
            author: String(s.author || '').slice(0, 80),
            year: String(s.year || '').slice(0, 12),
            kind: String(s.kind || 'Web').slice(0, 24),
            selected: Boolean(s.selected),
          }))
          .filter((s: { url: string }) => s.url)
      : [];
    osHooks.eduRefreshAllViews?.();
  }

  osHooks.applySettings?.();
  osHooks.renderDesktopIcons?.();
  osHooks.updateClocks?.();

  Object.keys(openWindows).forEach((id) => osHooks.closeWindow?.(id, { preserveSession: true }));

  const pillEl = document.getElementById('miniai-pill');
  if (pillEl) pillEl.classList.toggle('open', Boolean(snap.miniaiPillOpen));

  const winList = Array.isArray(snap.windows) ? snap.windows : [];
  if (winList.length) {
    let topVisibleId: string | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    winList.forEach((w: any) => {
      if (!w || !APP_META[w.id]) return;
      osHooks.openApp?.(w.id);
      const entry = openWindows[w.id];
      if (!entry) return;
      entry.el.style.left = Math.max(0, Math.min(window.innerWidth - 80, Number(w.left) || 24)) + 'px';
      entry.el.style.top = Math.max(0, Math.min(window.innerHeight - 100, Number(w.top) || 24)) + 'px';
      entry.el.style.width = Math.max(280, Math.min(window.innerWidth - 12, Number(w.width) || APP_META[w.id].w)) + 'px';
      entry.el.style.height = Math.max(220, Math.min(window.innerHeight - 100, Number(w.height) || APP_META[w.id].h)) + 'px';
      if (w.maximized) entry.el.classList.add('maximized');
      if (w.minimized) entry.el.classList.add('minimized');
      else topVisibleId = w.id;
    });
    osHooks.clampAllWindowsToViewport?.();
    if (topVisibleId) osHooks.focusWindow?.(topVisibleId);
  } else {
    osHooks.openDDG?.(ddgState.tabs.find((t) => t.id === ddgState.activeId)?.url || 'ddg://home');
  }

  saveDDGSession();
  saveMiniAISession();
  osHooks.renderDock?.();

  const totalMsgs = ddgState.tabs.reduce((sum, t) => sum + (t.aiThread?.length || 0), 0) + (maiSession.thread?.length || 0);
  const filesCount = Object.values(vfs).filter((n) => n.type === 'file').length;
  return {
    windows: winList.length,
    tabs: ddgState.tabs.length,
    notes: notesState.data.length,
    files: filesCount,
    messages: totalMsgs,
    summary: `${winList.length || 1} window(s), ${ddgState.tabs.length} tab(s), ${notesState.data.length} note(s), ${filesCount} file(s), ${totalMsgs} AI msg(s)`,
  };
}

export async function resumeFromCode(rawDigits: string) {
  const t0 = performance.now();
  const { bytes, fmtDigit } = decodeDigitsToBytes(rawDigits);
  const jsonBytes =
    fmtDigit === '1' || fmtDigit === '3'
      ? fmtDigit === '3'
        ? fastSyncDecompress(bytes)
        : bytes
      : await decompressToUtf8Bytes(bytes, fmtDigit);
  let snap: unknown;
  try {
    snap = JSON.parse(_resumeDecoder.decode(jsonBytes));
  } catch {
    throw new Error('Save code decoded, but its state data was invalid JSON.');
  }
  const info = applyResumeSnapshot(snap);
  const resumeMs = Math.max(0.05, Number((performance.now() - t0).toFixed(2)));
  toast('State Resumed', `${info.summary} (${resumeMs.toFixed(1)}ms)`, '💾');
  return Object.assign(info, { resumeMs });
}

export function mountResumeUI(
  container: HTMLElement,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  { onDone = null as ((info: any) => void) | null, initialResult = null as any } = {}
): void {
  const root = mk('div', 'resume-panel');

  const expCard = mk('div', 'resume-card');
  const expHdr = mk('div');
  expHdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;';
  const speedPill = mk('span', 'resume-speed-pill', '⚡ Ready');
  expHdr.append(mk('h3', '', '1. Generate Number Save Code'), speedPill);
  expCard.appendChild(expHdr);
  expCard.appendChild(
    mk(
      'div',
      'ddg-snippet',
      'Instant synchronous generation (≤100ms target). Produces numbers (0–9 only) capturing your settings, wallpaper, files, notes, calendar, tabs, EDU Essay Studio, and AI memory.'
    )
  );

  const optsRow = mk('div', 'resume-opts');
  const chkAI = mk('input');
  chkAI.type = 'checkbox';
  chkAI.checked = true;
  const lblAI = mk('label');
  lblAI.append(chkAI, document.createTextNode('Include AI chats & memory'));
  const chkWin = mk('input');
  chkWin.type = 'checkbox';
  chkWin.checked = true;
  const lblWin = mk('label');
  lblWin.append(chkWin, document.createTextNode('Include open windows & positions'));
  optsRow.append(lblAI, lblWin);

  const outBox = mk('textarea', 'input-glass resume-code-box');
  outBox.readOnly = true;
  outBox.placeholder = 'Numbers generate instantly (<100ms)…';

  const expMeta = mk('div', 'resume-meta', '');
  const expActs = mk('div');
  expActs.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
  const genBtn = mk('button', 'btn btn-accent', '↻ Refresh Number Code');
  const copyBtn = mk('button', 'btn', '📋 Copy Numbers');
  const expStatus = mk('div', 'resume-status');
  expActs.append(genBtn, copyBtn);
  expCard.append(optsRow, expActs, outBox, expMeta, expStatus);

  const impCard = mk('div', 'resume-card');
  impCard.appendChild(mk('h3', '', '2. Paste Number Code to Resume'));
  impCard.appendChild(
    mk('div', 'ddg-snippet', 'Paste your saved string of numbers below to restore your exact macOS 27 Golden Gate session. Spaces or line breaks are ignored automatically.')
  );
  const inBox = mk('textarea', 'input-glass resume-code-box');
  inBox.placeholder = 'Paste digits starting with 27…';
  const impActs = mk('div');
  impActs.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
  const resumeBtn = mk('button', 'btn btn-ddg', '↻ Resume State');
  const clearInBtn = mk('button', 'btn', 'Clear');
  const impStatus = mk('div', 'resume-status');
  impActs.append(resumeBtn, clearInBtn);
  impCard.append(inBox, impActs, impStatus);

  const showStatus = (el: HTMLElement, text: string, kind = 'ok') => {
    el.textContent = text;
    el.className = 'resume-status open ' + kind;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paintResult = (res: any) => {
    outBox.value = res.code;
    copyBtn.disabled = false;
    speedPill.textContent = `⚡ ${res.genMs.toFixed(2)}ms${res.withinTarget ? ' · ≤100ms' : ''}`;
    speedPill.classList.toggle('slow', !res.withinTarget);
    expMeta.textContent = `${res.digits.toLocaleString()} digits • ${res.rawBytes.toLocaleString()} B JSON → ${res.encodedBytes.toLocaleString()} B ${res.compressed ? '(fast-LZ)' : '(raw)'}`;
    showStatus(expStatus, `Ready in ${res.genMs.toFixed(2)}ms! Copy and keep these numbers to resume anytime.`, 'ok');
  };

  const runGenerate = () => {
    try {
      const res = generateResumeCode({ includeAI: chkAI.checked, includeWindows: chkWin.checked });
      paintResult(res);
    } catch (e: unknown) {
      copyBtn.disabled = true;
      showStatus(expStatus, (e instanceof Error ? e.message : '') || 'Could not generate save code.', 'err');
    }
  };
  genBtn.onclick = runGenerate;
  chkAI.onchange = runGenerate;
  chkWin.onchange = runGenerate;

  copyBtn.onclick = () => {
    if (!outBox.value) return;
    outBox.select();
    copyText(outBox.value);
    showStatus(expStatus, `Copied ${outBox.value.length.toLocaleString()} digits to clipboard!`, 'ok');
    toast('Copied', `${outBox.value.length.toLocaleString()} digits copied`, '📋');
  };

  clearInBtn.onclick = () => {
    inBox.value = '';
    impStatus.className = 'resume-status';
  };

  resumeBtn.onclick = async () => {
    const raw = inBox.value.trim();
    if (!raw) {
      showStatus(impStatus, 'Paste your number code first.', 'err');
      return;
    }
    resumeBtn.disabled = true;
    try {
      const info = await resumeFromCode(raw);
      showStatus(impStatus, `✅ Resumed in ${info.resumeMs.toFixed(1)}ms: ${info.summary}`, 'ok');
      if (typeof onDone === 'function') setTimeout(() => onDone(info), 300);
    } catch (e: unknown) {
      showStatus(impStatus, `❌ ${(e instanceof Error ? e.message : '') || 'Invalid save code.'}`, 'err');
    } finally {
      resumeBtn.disabled = false;
    }
  };

  root.append(expCard, impCard);
  container.appendChild(root);
  if (initialResult && initialResult.code) paintResult(initialResult);
  else runGenerate();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function openResumeModal(precomputed: any = null): void {
  const safePrecomputed = precomputed && typeof precomputed === 'object' && precomputed.code ? precomputed : null;
  document.getElementById('resume-modal-ov')?.remove();
  const ov = mk('div', 'ddg-lightbox');
  ov.id = 'resume-modal-ov';
  ov.style.cssText = 'cursor:default;overflow-y:auto;padding:24px 16px;';
  ov.onclick = (e) => {
    if (e.target === ov) ov.remove();
  };

  const box = mk('div', 'ddg-res-card');
  box.style.cssText = 'width:min(580px,94vw);max-height:88vh;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:12px;';

  const hdr = mk('div');
  hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;';
  const closeBtn = mk('button', 'btn', 'Close');
  closeBtn.onclick = () => ov.remove();
  hdr.append(mk('h3', '', '💾 macOS 27 Save & Resume Code'), closeBtn);
  box.appendChild(hdr);

  mountResumeUI(box, { onDone: () => ov.remove(), initialResult: safePrecomputed });
  ov.appendChild(box);
  document.body.appendChild(ov);
}
