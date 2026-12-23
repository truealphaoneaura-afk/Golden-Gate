import {
  AI_DEPTH_CONFIG,
  AI_DEPTH_OPTIONS,
  AI_MODEL_OPTIONS,
  AIC_AVATAR_GRADS,
  AIC_FALLBACK,
  AIC_README_URL,
  ASTRO_DEPTH_KEYS,
  CODER_TIER_CONFIG,
  CoderTierId,
  CODING_MODEL_ID,
  GAMING_MODEL_ID,
  ENGINE_X_TIER_CONFIG,
  EngineXTierId,
  CatalogTool,
  EDU_PHRASE_RULES,
  GIF_TIER_CONFIG,
  IMAGE_MODEL_ID,
  IMAGE_TIER_CONFIG,
  MAX_STORED_CODE_CHARS,
  MODEL_CATEGORY_TABS,
  SKETCH_COLORS,
  TRACKS,
  VIDEO_TIER_CONFIG,
  AUDIO_TIER_CONFIG,
  formatAudioDuration,
  ULTRA_STARTER_PROMPTS,
  UltraDepthId,
  GIF_ULTRA_STARTER_PROMPTS,
  WALLPAPERS,
  getModelEntry,
  getModelsByCategory,
} from './constants';
import { CODING_STARTER_PROMPTS } from './coder';
import { ENGINE_X_STARTER_PROMPTS } from './engineX';
import {
  IMAGE_STARTER_PROMPTS,
  ImageReferencePayload,
  ImageStudioSelection,
  mountImageStudioPrompt,
  renderImageResultBlock,
  runImageStudioGeneration,
  shouldPromptImageStudio,
  snapshotImageItemToPng,
} from './imager';
import {
  VIDEO_STARTER_PROMPTS,
  VideoStudioSelection,
  createVideoResearchPanel,
  mountVideoStudioPrompt,
  renderVideoResultBlock,
  runVideoStudioGeneration,
  shouldPromptVideoStudio,
} from './video';
import {
  AUDIO_STARTER_PROMPTS,
  AudioStudioSelection,
  enablePlaybackAudioSession,
  mountAudioStudioPrompt,
  renderAudioResultBlock,
  runAudioStudioGeneration,
  shouldPromptAudioStudio,
  synthesizeAmbientLoopWav,
} from './audio';
import {
  UltraStreamHandle,
  UltraWorkspaceController,
  createEmptyUltraMeta,
  getSavedUltraDepth,
  getUltraHistory,
  mountUltraDepthBar,
  renderUltraWorkspace,
  runUltraSearchStream,
  setSavedUltraDepth,
} from './ultra';
import {
  cancelGifUltraJob,
  createInitialGifUltraMeta,
  getGifUltraPrefs,
  mountGifUltraControlStrip,
  renderGifUltraCard,
  runGifUltraPipeline,
} from './gifUltra';
import {
  BuildLoungeController,
  ResponseWaitPanelController,
  createBuildLounge,
  createResponseWaitPanel,
  mountCoderTierPrompt,
  mountEngineXTierPrompt,
  openModelPickerPopover,
  playArcadeTone,
} from './arcade';
import { mountGamingWorkspace } from './gamingAi';
import {
  blitzCacheClear,
  blitzLookupInstantPack,
  buildSmartFallbackReply,
  createInlineLevelBar,
  ddgAppendSources,
  ddgBuildQuickWarningBanner,
  ddgBuildRecheckBar,
  ddgBuildTelemetryBar,
  describeConvMemoryUI,
  extractWebTopic,
  fetchBestWikiMatch,
  maiSafeMath,
  maiUnitConvert,
  normalizeQuestionTypos,
  runUnifiedAI,
  saveAIToNotes,
  shouldPromptCoderTier,
  shouldPromptEngineXTier,
  syncAllInlineLevelBars,
  WikiSummary,
} from './ai';
import {
  getBooksSciencePage,
  getForumsPodcastsPage,
  getImageResultsPage,
  getIndexedPageFallback,
  getNewsResultsPage,
  getShoppingResultsPage,
  getSurpriseVideo,
  getVideoResultsPage,
  getWebResultsPage,
  INDEX_COUNTS,
  LiveSearchPayload,
  VideoFilterKind,
} from './searchIndex';
import {
  fetchLiveShorts,
  formatShortViews,
  getCachedRealShorts,
  LiveShortItem,
  mountYtShortsFeed,
  TOTAL_SHORTS_COUNT,
  YtShortsController,
} from './shorts';
import { generateResumeCode, mountResumeUI, openResumeModal, resumeFromCode } from './resume';
import {
  calcState,
  calEvents,
  calState,
  catalogState,
  ChatMessage,
  clearMiniAISession,
  CONV_SESSION_DDG_KEY,
  convMemoryCount,
  createEmptyConvMemory,
  ddgCreateTab,
  ddgDepthLabel,
  ddgModelLabel,
  ddgState,
  DDGTab,
  eduState,
  EduSource,
  finderState,
  GeneratedImageItem,
  inputState,
  isCodingModelSelected,
  isEngineXModelSelected,
  isImageModelSelected,
  isVideoModelSelected,
  isAudioModelSelected,
  isUltraModelSelected,
  isGifUltraModelSelected,
  isGamingModelSelected,
  isTouchActive,
  maiSession,
  maiStats,
  normalizeDepthKey,
  notesState,
  osHooks,
  saveDDGSession,
  saveMiniAISession,
  serverAiState,
  settings,
  settingsUIState,
  SketchStroke,
  termState,
  vfs,
} from './state';
import {
  aicHostOf,
  aicSafeHttpUrl,
  copyText,
  countWordsFast,
  enterGameFullscreen,
  esc,
  exitGameFullscreen,
  makeFallbackSvgData,
  mk,
  renderSafeMarkdown,
  safeUrl,
  saveLS,
  stripApiSnippet,
  toast,
  uid,
  wmoInfo,
} from './utils';

/* ============================================
   DUCKDUCKGO AI BROWSER
   ============================================ */
export function ddgActive(): DDGTab | null {
  return ddgState.tabs.find((t) => t.id === ddgState.activeId) || ddgState.tabs[0] || null;
}

export function mountDDG(body: HTMLElement): void {
  body.innerHTML = `<div class="ddg-shell">
    <div class="ddg-tabs-bar" id="ddg-tabs"></div>
    <div class="ddg-toolbar">
      <button class="btn" id="ddg-back" style="padding:4px 8px;">‹</button>
      <button class="btn" id="ddg-fwd" style="padding:4px 8px;">›</button>
      <button class="btn" id="ddg-reload" style="padding:4px 8px;" title="Reload">↻</button>
      <button class="btn" id="ddg-sb-btn" style="padding:4px 8px;" title="Sidebar">◧</button>
      <div class="ddg-url-wrap">
        <span style="font-size:12px;">🛡️</span>
        <input id="ddg-url" placeholder="Search, ask AI, or enter ddg:// / URL…">
      </div>
      <button class="btn btn-ddg" id="ddg-go" style="padding:4px 10px;">Go</button>
      <button class="btn" id="ddg-bm-btn" style="padding:4px 8px;" title="Bookmark">☆</button>
      <button class="btn" id="ddg-insp-btn" style="padding:4px 8px;" title="Inspector">ⓘ</button>
      <button class="btn" id="ddg-burn-btn" style="padding:4px 8px;" title="Burn tabs & conversation memory">🔥</button>
    </div>
    <div class="ddg-prog" id="ddg-prog"></div>
    <div class="ddg-main">
      <aside class="ddg-sidebar${ddgState.sidebarOpen ? ' open' : ''}" id="ddg-sidebar"></aside>
      <div class="ddg-vp" id="ddg-vp"></div>
      <aside class="ddg-insp${ddgState.inspectorOpen ? ' open' : ''}" id="ddg-insp"><div style="font-weight:800;margin-bottom:8px;">Tab Inspector</div><div id="ddg-insp-body"></div></aside>
    </div>
  </div>`;

  const urlEl = body.querySelector<HTMLInputElement>('#ddg-url');
  body.querySelector<HTMLButtonElement>('#ddg-back')!.onclick = ddgBack;
  body.querySelector<HTMLButtonElement>('#ddg-fwd')!.onclick = ddgFwd;
  body.querySelector<HTMLButtonElement>('#ddg-reload')!.onclick = ddgRender;
  body.querySelector<HTMLButtonElement>('#ddg-sb-btn')!.onclick = ddgToggleSidebar;
  body.querySelector<HTMLButtonElement>('#ddg-go')!.onclick = () => ddgNav(urlEl?.value || '');
  body.querySelector<HTMLButtonElement>('#ddg-bm-btn')!.onclick = ddgBookmark;
  body.querySelector<HTMLButtonElement>('#ddg-insp-btn')!.onclick = ddgToggleInsp;
  body.querySelector<HTMLButtonElement>('#ddg-burn-btn')!.onclick = ddgBurn;
  if (urlEl) {
    urlEl.onkeydown = (e) => {
      if (e.key === 'Enter') ddgNav(urlEl.value);
    };
  }

  ddgRenderChrome();
  ddgRender();
}

export function openDDG(url = 'ddg://home'): void {
  osHooks.openApp?.('ddg');
  if (!ddgState.tabs.length) {
    const t = ddgCreateTab(url, 'DuckDuckGo');
    ddgState.tabs.push(t);
    ddgState.activeId = t.id;
  } else {
    ddgNav(url, true);
  }
  saveDDGSession();
  ddgRenderChrome();
  ddgRender();
}

export function ddgNewTab(url = 'ddg://home'): void {
  const t = ddgCreateTab(url, 'New Tab');
  ddgState.tabs.push(t);
  ddgState.activeId = t.id;
  saveDDGSession();
  ddgRenderChrome();
  ddgRender();
}

export function ddgCloseTab(id: string, e?: Event): void {
  if (e) e.stopPropagation();
  if (ddgState.tabs.length <= 1) {
    const fresh = ddgCreateTab('ddg://home', 'DuckDuckGo');
    ddgState.tabs = [fresh];
    ddgState.activeId = fresh.id;
    saveDDGSession();
    ddgRenderChrome();
    ddgRender();
    toast('Tab Closed', 'Conversation memory cleared for that tab', '🧠');
    return;
  }
  ddgState.tabs = ddgState.tabs.filter((t) => t.id !== id);
  if (ddgState.activeId === id) ddgState.activeId = ddgState.tabs[ddgState.tabs.length - 1].id;
  saveDDGSession();
  ddgRenderChrome();
  ddgRender();
}

export function ddgToggleSidebar(): void {
  ddgState.sidebarOpen = !ddgState.sidebarOpen;
  document.getElementById('ddg-sidebar')?.classList.toggle('open', ddgState.sidebarOpen);
  ddgRenderChrome();
}

export function ddgToggleInsp(): void {
  ddgState.inspectorOpen = !ddgState.inspectorOpen;
  document.getElementById('ddg-insp')?.classList.toggle('open', ddgState.inspectorOpen);
  ddgRenderChrome();
}

export function ddgBookmark(): void {
  const t = ddgActive();
  if (!t) return;
  if (!ddgState.bookmarks.some((b) => b.url === t.url)) {
    ddgState.bookmarks.unshift({ title: t.title || t.url, url: t.url });
    toast('Bookmarked', t.title || t.url, '★');
  }
  ddgRenderChrome();
}

export function ddgBurn(): void {
  ddgState.tabs = [ddgCreateTab('ddg://home', 'DuckDuckGo')];
  ddgState.activeId = ddgState.tabs[0].id;
  ddgState.history = [];
  ddgState.trackersBlocked = 0;
  saveLS('ddg_hist', []);
  try {
    sessionStorage.removeItem(CONV_SESSION_DDG_KEY);
  } catch {
    // ignore
  }
  ddgRenderChrome();
  ddgRender();
  toast('Fire Button', 'Tabs, history & conversation memory burned', '🔥');
}

export function ddgProg(pct: number): void {
  const p = document.getElementById('ddg-prog');
  if (!p) return;
  p.style.width = pct + '%';
  if (pct >= 100) {
    setTimeout(() => {
      if (p) p.style.width = '0%';
    }, 260);
  }
}

export function ddgResolveInput(raw: string): string {
  const v = String(raw || '').trim();
  if (!v) return 'ddg://home';
  if (/^ddg:\/\//i.test(v)) return v;
  if (/^!w\s+/i.test(v)) return 'ddg://search?q=' + encodeURIComponent(v.slice(3).trim());
  if (/^!(?:img|images)\s+/i.test(v)) return 'ddg://search?cat=images&q=' + encodeURIComponent(v.replace(/^!(?:img|images)\s+/i, '').trim());
  if (/^!(?:hn|news)\s+/i.test(v)) return 'ddg://search?cat=news&q=' + encodeURIComponent(v.replace(/^!(?:hn|news)\s+/i, '').trim());
  if (/^!(?:vid|videos|yt|youtube)\s+/i.test(v))
    return 'ddg://search?cat=videos&q=' + encodeURIComponent(v.replace(/^!(?:vid|videos|yt|youtube)\s+/i, '').trim());
  if (/^!shop\s+/i.test(v)) return 'ddg://search?cat=shopping&q=' + encodeURIComponent(v.slice(6).trim());
  if (/^!books\s+/i.test(v)) return 'ddg://search?cat=books&q=' + encodeURIComponent(v.slice(7).trim());
  if (/^!forums\s+/i.test(v)) return 'ddg://search?cat=forums&q=' + encodeURIComponent(v.slice(8).trim());
  if (/^!gh\s+/i.test(v)) return 'ddg://search?cat=code&q=' + encodeURIComponent(v.slice(4).trim());
  if (/^!map\s+/i.test(v)) return 'ddg://search?cat=maps&q=' + encodeURIComponent(v.slice(5).trim());
  if (/^!ai\s+/i.test(v)) return 'ddg://ai?q=' + encodeURIComponent(v.slice(4).trim());
  if (/^!gaming(?:\s+|$)/i.test(v)) return 'ddg://ai?tab=gaming' + (v.replace(/^!gaming/i, '').trim() ? '&q=' + encodeURIComponent(v.replace(/^!gaming/i, '').trim()) : '');
  if (/^!shorts$/i.test(v)) return 'ddg://shorts';
  if (/^!edu(?:\s+|$)/i.test(v)) return 'ddg://edu?q=' + encodeURIComponent(v.replace(/^!edu/i, '').trim());
  if (/^!catalog(?:\s+|$)/i.test(v)) return 'ddg://catalog?q=' + encodeURIComponent(v.replace(/^!catalog/i, '').trim());
  if (/^!weather$/i.test(v)) return 'ddg://weather';
  if (/^!breakout$/i.test(v)) return 'ddg://breakout';
  if (/^!settings$/i.test(v)) return 'ddg://settings';
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(v) && !v.includes(' ')) return 'https://' + v;
  return 'ddg://search?q=' + encodeURIComponent(v);
}

export function ddgNav(raw: string, replaceTop = false): void {
  const t = ddgActive();
  if (!t) return;
  const url = ddgResolveInput(raw);
  if (replaceTop) {
    t.stack = [url];
    t.idx = 0;
  } else if (t.url !== url) {
    t.stack = t.stack.slice(0, t.idx + 1);
    t.stack.push(url);
    t.idx = t.stack.length - 1;
  }
  t.url = url;
  t.title = url.startsWith('ddg://home')
    ? 'DuckDuckGo'
    : url.startsWith('ddg://gaming') || (url.startsWith('ddg://ai') && url.includes('tab=gaming'))
    ? 'Gaming AI'
    : url.startsWith('ddg://ai')
    ? 'AI Chat'
    : url.startsWith('ddg://edu')
    ? 'EDU Studio'
    : url.startsWith('ddg://search')
    ? new URLSearchParams(url.split('?')[1] || '').get('q') || 'Search'
    : url.replace(/^ddg:\/\/|^https?:\/\//, '').slice(0, 22);
  if (!url.startsWith('ddg://home')) {
    ddgState.history = [{ url, title: t.title }, ...ddgState.history.filter((h) => h.url !== url)].slice(0, 25);
    saveLS('ddg_hist', ddgState.history);
    ddgState.trackersBlocked += Math.floor(Math.random() * 3) + 1;
  }
  saveDDGSession();
  ddgRenderChrome();
  ddgRender();
}

export function ddgBack(): void {
  const t = ddgActive();
  if (t && t.idx > 0) {
    t.idx--;
    t.url = t.stack[t.idx];
    saveDDGSession();
    ddgRenderChrome();
    ddgRender();
  }
}

export function ddgFwd(): void {
  const t = ddgActive();
  if (t && t.idx < t.stack.length - 1) {
    t.idx++;
    t.url = t.stack[t.idx];
    saveDDGSession();
    ddgRenderChrome();
    ddgRender();
  }
}

export function ddgRenderChrome(): void {
  const t = ddgActive();
  if (!t) return;
  const urlIn = document.getElementById('ddg-url') as HTMLInputElement | null;
  if (urlIn) urlIn.value = t.url;
  const bBtn = document.getElementById('ddg-back') as HTMLButtonElement | null;
  const fBtn = document.getElementById('ddg-fwd') as HTMLButtonElement | null;
  if (bBtn) bBtn.disabled = t.idx <= 0;
  if (fBtn) fBtn.disabled = t.idx >= t.stack.length - 1;
  const ht = document.getElementById('ddg-tabs');
  if (ht) {
    ht.innerHTML = '';
    ddgState.tabs.forEach((tab) => {
      const el = mk('div', 'ddg-tab' + (tab.id === ddgState.activeId ? ' active' : ''));
      el.appendChild(mk('span', 'ddg-tab-title', tab.title || 'Tab'));
      const cl = mk('span', 'ddg-tab-close', '×');
      cl.onclick = (e) => ddgCloseTab(tab.id, e);
      el.appendChild(cl);
      el.onclick = () => {
        ddgState.activeId = tab.id;
        saveDDGSession();
        ddgRenderChrome();
        ddgRender();
      };
      ht.appendChild(el);
    });
    const addBtn = mk('button', 'btn', '+');
    addBtn.style.cssText = 'padding:3px 9px;margin-bottom:3px;border-radius:8px;';
    addBtn.onclick = () => ddgNewTab('ddg://home');
    ht.appendChild(addBtn);
  }
  const sb = document.getElementById('ddg-sidebar');
  if (sb && ddgState.sidebarOpen) {
    sb.innerHTML = '';
    const mkSec = (label: string) => sb.appendChild(mk('div', 'ddg-sb-sec', label));
    mkSec('Tabs');
    ddgState.tabs.forEach((tab) => {
      const r = mk('div', 'ddg-sb-row' + (tab.id === ddgState.activeId ? ' active' : ''), '• ' + (tab.title || 'Tab'));
      r.onclick = () => {
        ddgState.activeId = tab.id;
        saveDDGSession();
        ddgRenderChrome();
        ddgRender();
      };
      sb.appendChild(r);
    });
    mkSec('Bookmarks');
    ddgState.bookmarks.forEach((b) => {
      const r = mk('div', 'ddg-sb-row', '★ ' + b.title);
      r.onclick = () => ddgNav(b.url);
      sb.appendChild(r);
    });
    mkSec('History');
    ddgState.history.slice(0, 8).forEach((h) => {
      const r = mk('div', 'ddg-sb-row', '↺ ' + h.title);
      r.onclick = () => ddgNav(h.url);
      sb.appendChild(r);
    });
  }
  const ib = document.getElementById('ddg-insp-body');
  if (ib) {
    ib.textContent = `URL: ${t.url}\nHistory Stack: ${t.idx + 1}/${t.stack.length}\nTrackers Blocked: ${ddgState.trackersBlocked}\nAI Model: ${ddgModelLabel()}\nAI Engine: ${settings.aiMode || 'auto'} (${serverAiState.configured ? 'Gemini server AI ready' : 'zero-key web AI'})\nActive Topic: ${t.aiMemory?.activeTopic || '(none)'}\nTop Pick: ${t.aiMemory?.lastPick || '(none)'}\nTab Memory: ${(t.aiThread || []).length} msgs · ${convMemoryCount(t.aiMemory)} items\nCheck Depth: ${ddgDepthLabel()}`;
  }
}

let activeDdgShortsCtrl: ReturnType<typeof mountYtShortsFeed> | null = null;
const LIVE_SEARCH_CACHE = new Map<string, LiveSearchPayload & { wiki: WikiSummary | null }>();

let activeDdgUltraStream: UltraStreamHandle | null = null;
const activeUltraControllers = new WeakMap<ChatMessage, UltraWorkspaceController>();
const activeGifUltraAborts = new WeakMap<ChatMessage, AbortController>();
const activeUltraStreams = new WeakMap<ChatMessage, UltraStreamHandle>();

export function ddgRender(): void {
  const vp = document.getElementById('ddg-vp');
  const t = ddgActive();
  if (!vp || !t) return;
  activeDdgShortsCtrl?.destroy();
  activeDdgShortsCtrl = null;
  activeDdgUltraStream?.abort();
  activeDdgUltraStream = null;

  const url = t.url || 'ddg://home';
  const [base, qs = ''] = url.split('?');
  const params = new URLSearchParams(qs);
  if (base === 'ddg://home') ddgRenderHome(vp);
  else if (base === 'ddg://ultra') {
    const dRaw = params.get('depth');
    const depth: UltraDepthId =
      dRaw === 'fast' || dRaw === 'deep' || dRaw === 'exhaustive' ? dRaw : getSavedUltraDepth();
    ddgRenderUltraSearch(vp, params.get('q') || '', depth);
  } else if (base === 'ddg://search') {
    const pageNum = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
    const filter = params.get('filter') || 'all';
    const cat = params.get('cat') || 'all';
    if (cat === 'ultra') {
      const dRaw = params.get('depth');
      const depth: UltraDepthId =
        dRaw === 'fast' || dRaw === 'deep' || dRaw === 'exhaustive' ? dRaw : getSavedUltraDepth();
      ddgRenderUltraSearch(vp, params.get('q') || '', depth);
    } else {
      void ddgRenderSearch(vp, params.get('q') || '', cat, pageNum, filter);
    }
  } else if (base === 'ddg://ai' || base === 'ddg://gaming') {
    const forcedTab = base === 'ddg://gaming' ? 'gaming' : params.get('tab');
    ddgRenderAIChat(vp, params.get('q') || '', forcedTab === 'gaming' ? 'gaming' : forcedTab === 'chat' ? 'chat' : undefined);
  } else if (base === 'ddg://shorts') {
    vp.innerHTML = '';
    const box = mk('div', 'ddg-sr-wrap ddg-shorts-page');
    const hdr = mk('div', 'ddg-live-topbar');
    hdr.append(mk('span', 'ddg-live-host', '▶ 5,000,000,000 YT Shorts Feed'));
    const homeB = mk('button', 'btn', '← Home');
    homeB.style.cssText = 'padding:2px 8px;font-size:11px;';
    homeB.onclick = () => ddgNav('ddg://home');
    hdr.appendChild(homeB);
    const host = mk('div', 'ddg-shorts-host');
    box.append(hdr, host);
    vp.appendChild(box);
    const initialPos = Math.max(0, parseInt(params.get('pos') || '0', 10) || 0);
    const initialQuery = params.get('q') || '';
    const initialYoutubeId = params.get('yt') || '';
    activeDdgShortsCtrl = mountYtShortsFeed({ host, initialPos, initialQuery, initialYoutubeId });
  } else if (base === 'ddg://weather') void ddgRenderWeather(vp);
  else if (base === 'ddg://breakout') ddgRenderBreakout(vp);
  else if (base === 'ddg://settings') ddgRenderSettings(vp);
  else if (base === 'ddg://edu') eduMountUI(vp, params.get('q') || '');
  else if (base === 'ddg://catalog') aicMountUI(vp, params.get('q') || '');
  else void ddgRenderLivePage(vp, url);
}

interface ProxiedSiteResponse {
  ok: boolean;
  status?: number;
  finalUrl?: string;
  title?: string;
  description?: string;
  sanitizedHtml?: string;
  readerText?: string;
  links?: Array<{ title: string; url: string }>;
  fallbackMode?: boolean;
  error?: string;
}

function extractYouTubeId(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch {
    // ignore
  }
  return '';
}

function extractArchiveId(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'archive.org') {
      const m = u.pathname.match(/^\/(?:details|embed)\/([^/?#]+)/);
      if (m && /^[a-zA-Z0-9._-]{2,120}$/.test(decodeURIComponent(m[1]))) return decodeURIComponent(m[1]);
    }
  } catch {
    // ignore
  }
  return '';
}

async function ddgRenderLivePage(vp: HTMLElement, rawUrl: string): Promise<void> {
  const safeTarget = aicSafeHttpUrl(rawUrl) || rawUrl;

  // Handle YouTube watch/shorts/search/home URLs natively inside the browser tab (avoid YouTube SSR skeleton shell)
  const ytId = extractYouTubeId(safeTarget);
  const archId = extractArchiveId(safeTarget);
  try {
    const parsedU = new URL(safeTarget);
    const hName = parsedU.hostname.replace(/^www\./, '').toLowerCase();
    const isYtHost = hName === 'youtube.com' || hName === 'm.youtube.com' || hName === 'youtu.be' || hName === 'youtube-nocookie.com';
    if (isYtHost && !ytId) {
      if (parsedU.pathname === '/results') {
        const sq = parsedU.searchParams.get('search_query') || 'all topics';
        await ddgRenderSearch(vp, sq, 'videos', 1, 'all');
        return;
      }
      const cleanPath = parsedU.pathname.replace(/\/+$/, '').toLowerCase();
      let initialTab: 'home' | 'shorts' | 'search' = 'home';
      let initialTopicId = 'all_topics';
      let initialQuery = 'all topics';
      if (cleanPath.startsWith('/shorts')) {
        initialTab = 'shorts';
      } else if (cleanPath.includes('trending')) {
        initialTopicId = 'trending';
      } else if (cleanPath === '/gaming') {
        initialTopicId = 'gaming';
      } else if (cleanPath === '/music') {
        initialTopicId = 'music';
      } else if (/^\/(@|c\/|user\/|channel\/)/.test(parsedU.pathname)) {
        const seg = decodeURIComponent(parsedU.pathname.replace(/^\/(@|c\/|user\/|channel\/)?/, '').split('/')[0] || '').trim();
        if (seg) {
          initialTab = 'search';
          initialQuery = seg.replace(/[-_]+/g, ' ');
        }
      }
      const t = ddgActive();
      if (t) {
        t.title = initialTab === 'shorts' ? 'YouTube Shorts' : 'YouTube';
        ddgRenderChrome();
      }
      ddgProg(100);
      mountYouTube(vp, {
        initialTab,
        initialTopicId,
        initialQuery,
        externalUrl: safeTarget,
      });
      return;
    }
  } catch {
    // ignore
  }

  // Handle YouTube Watch / Shorts / Embed & Internet Archive Video URLs natively inside the browser tab
  if (ytId || archId) {
    ddgProg(65);
    const fallbackMeta = getIndexedPageFallback(safeTarget);
    const host = ytId ? 'youtube.com' : 'archive.org';
    const initialTitle = fallbackMeta?.title || (ytId ? `YouTube Video (${ytId})` : `Archive Video (${archId})`);

    const t = ddgActive();
    if (t) {
      t.title = initialTitle.slice(0, 24);
      ddgRenderChrome();
    }

    vp.innerHTML = '';
    const shell = mk('div', 'ddg-live-shell');
    const bar = mk('div', 'ddg-live-bar');
    const leftInfo = mk('div', 'ddg-live-info');
    const titleSpan = mk('span', 'ddg-live-title-txt', initialTitle);
    leftInfo.append(mk('span', 'ddg-live-shield', '▶️'), mk('span', 'ddg-live-host', host), titleSpan);

    const acts = mk('div', 'ddg-live-acts');
    const extLink = mk('a', 'btn btn-ddg', 'Open External ↗');
    extLink.href = safeTarget;
    extLink.target = '_blank';
    extLink.rel = 'noopener noreferrer';
    extLink.style.cssText = 'padding:3px 9px;font-size:11px;text-decoration:none;';
    const shortsB = mk('button', 'btn', '▶ 5B Shorts');
    shortsB.style.cssText = 'padding:3px 9px;font-size:11px;';
    shortsB.onclick = () => ddgNav('ddg://shorts');
    acts.append(shortsB, extLink);
    bar.append(leftInfo, acts);

    const contentArea = mk('div', 'ddg-live-content');
    const playerWrap = mk('div', 'ddg-tab-vid-wrap');
    const stage = mk('div', 'ddg-tab-vid-stage');
    stage.innerHTML = `<div class="ddg-tab-vid-loading">Loading MP4 video stream…</div>`;
    const metaBox = mk('div', 'ddg-tab-vid-meta');
    metaBox.innerHTML = `<h3>${esc(initialTitle)}</h3><p>${esc(fallbackMeta?.summary || 'Streaming live video inside DuckDuckGo browser tab.')}</p>`;
    playerWrap.append(stage, metaBox);
    contentArea.appendChild(playerWrap);
    shell.append(bar, contentArea);
    vp.appendChild(shell);

    const mountYtFrame = (embedSrc: string) => {
      if (!stage.isConnected) return;
      stage.innerHTML = '';
      const ifr = document.createElement('iframe');
      ifr.src = embedSrc;
      ifr.className = 'ddg-real-iframe';
      ifr.allowFullscreen = true;
      ifr.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      stage.appendChild(ifr);
    };

    try {
      const qsParts: string[] = [];
      if (ytId) qsParts.push(`youtubeId=${encodeURIComponent(ytId)}`);
      if (archId) qsParts.push(`archiveId=${encodeURIComponent(archId)}`);
      if (fallbackMeta?.title) qsParts.push(`q=${encodeURIComponent(fallbackMeta.title)}`);
      const r = await fetch(`/api/video/resolve?${qsParts.join('&')}`);
      const info = (await r.json()) as {
        ok?: boolean;
        streamUrl?: string;
        mp4Url?: string;
        embedUrl?: string;
        thumbnailUrl?: string;
        title?: string;
        channel?: string;
      };
      ddgProg(100);
      if (!stage.isConnected) return;

      if (info.title) {
        titleSpan.textContent = info.title;
        metaBox.querySelector('h3')!.textContent = info.title;
        if (info.channel) {
          metaBox.querySelector('p')!.textContent = `${info.channel} · ${fallbackMeta?.summary || 'Streaming real MP4 video in browser tab.'}`;
        }
      }

      if (ytId && info.embedUrl) {
        const ytBtn = mk('button', 'btn', '▶ YT Frame');
        ytBtn.style.cssText = 'padding:3px 9px;font-size:11px;';
        ytBtn.onclick = () => mountYtFrame(info.embedUrl!);
        acts.prepend(ytBtn);
      }

      stage.innerHTML = '';
      const primarySrc = info.streamUrl || info.mp4Url || '';
      if (primarySrc) {
        const vid = document.createElement('video');
        vid.preload = 'auto';
        if (info.thumbnailUrl || ytId) {
          vid.poster = info.thumbnailUrl || `/api/video/thumb?youtubeId=${encodeURIComponent(ytId)}`;
        }
        vid.src = primarySrc;
        vid.controls = true;
        vid.autoplay = true;
        vid.playsInline = true;
        vid.className = 'ddg-real-video';
        let triedAlt = false;
        vid.onerror = () => {
          if (!triedAlt && info.mp4Url && vid.src !== info.mp4Url) {
            triedAlt = true;
            vid.src = info.mp4Url;
            return;
          }
          if (!stage.isConnected) return;
          stage.innerHTML = `<div class="ddg-tab-vid-loading">Video stream unavailable on this network. Use Open External ↗ or 5B Shorts.</div>`;
        };
        stage.appendChild(vid);
      } else if (archId) {
        mountYtFrame(`https://archive.org/embed/${encodeURIComponent(archId)}`);
      } else {
        stage.innerHTML = `<div class="ddg-tab-vid-loading">No direct video stream found for this clip. Try another search result or 5B Shorts.</div>`;
      }
    } catch {
      ddgProg(100);
      if (!stage.isConnected) return;
      stage.innerHTML = `<div class="ddg-tab-vid-loading">Video stream could not load right now. Try 5B Shorts or another video.</div>`;
    }
    return;
  }

  ddgProg(35);
  vp.innerHTML = `<div class="ddg-live-shell"><div class="ddg-live-bar"><span>🌐 Loading ${esc(aicHostOf(safeTarget) || safeTarget)}…</span></div><div class="ddg-home" style="padding:18px;"><div class="skel" style="height:28px;width:48%;"></div><div class="skel"></div><div class="skel" style="width:88%;"></div><div class="skel" style="width:74%;"></div></div></div>`;

  let fetched: ProxiedSiteResponse | null = null;
  try {
    const r = await fetch(`/api/browser/fetch?url=${encodeURIComponent(safeTarget)}`);
    fetched = (await r.json()) as ProxiedSiteResponse;
  } catch {
    fetched = null;
  }
  ddgProg(100);
  if (!vp.isConnected) return;

  const fallbackMeta = getIndexedPageFallback(safeTarget);
  const resolvedUrl = fetched?.finalUrl || safeTarget;
  const host = aicHostOf(resolvedUrl) || resolvedUrl;
  const pageTitle = fetched?.title || fallbackMeta?.title || host;

  const t = ddgActive();
  if (t && pageTitle) {
    t.title = pageTitle.slice(0, 24);
    ddgRenderChrome();
  }

  vp.innerHTML = '';
  const shell = mk('div', 'ddg-live-shell');
  const bar = mk('div', 'ddg-live-bar');

  const leftInfo = mk('div', 'ddg-live-info');
  leftInfo.append(
    mk('span', 'ddg-live-shield', '🛡️'),
    mk('span', 'ddg-live-host', host),
    mk('span', 'ddg-live-title-txt', pageTitle)
  );

  const acts = mk('div', 'ddg-live-acts');
  const hasLiveHtml = Boolean(fetched?.ok && fetched.sanitizedHtml && !fetched.fallbackMode);
  const linksList = fetched?.links || [];

  let activeView: 'live' | 'reader' | 'links' = hasLiveHtml ? 'live' : 'reader';
  const liveBtn = mk('button', 'ddg-mini-tab' + (activeView === 'live' ? ' active' : ''), 'Live Page');
  const readerBtn = mk('button', 'ddg-mini-tab' + (activeView === 'reader' ? ' active' : ''), 'Reader Mode');
  const linksBtn = mk('button', 'ddg-mini-tab', `Links (${linksList.length})`);
  const eduBtn = mk('button', 'btn', '🎓 EDU');
  eduBtn.style.cssText = 'padding:3px 8px;font-size:11px;';
  const extLink = mk('a', 'btn btn-ddg', 'Open External ↗');
  extLink.href = aicSafeHttpUrl(resolvedUrl) || '#';
  extLink.target = '_blank';
  extLink.rel = 'noopener noreferrer';
  extLink.style.cssText = 'padding:3px 9px;font-size:11px;text-decoration:none;';

  if (hasLiveHtml) acts.append(liveBtn, readerBtn, linksBtn, eduBtn, extLink);
  else acts.append(readerBtn, linksBtn, eduBtn, extLink);

  bar.append(leftInfo, acts);
  shell.appendChild(bar);

  const contentArea = mk('div', 'ddg-live-content');
  shell.appendChild(contentArea);
  vp.appendChild(shell);

  const readerMarkdown = (() => {
    if (fetched?.ok && fetched.readerText) return fetched.readerText;
    if (fallbackMeta) {
      const secs = fallbackMeta.sections.map((s) => `## ${s.heading}\n\n${s.body}`).join('\n\n');
      return `# ${fallbackMeta.title}\n\n*Source: ${fallbackMeta.domain}*\n\n${fallbackMeta.summary}\n\n${secs}`;
    }
    return `### Could not extract full live HTML for ${host}\n\n${fetched?.error || 'This website restricts automated server previews.'}\n\nUse **Open External ↗** above to open the live site directly in a browser tab.`;
  })();

  eduBtn.onclick = () => {
    eduImportWebSource({
      topic: pageTitle,
      title: pageTitle,
      url: resolvedUrl,
      snippet: readerMarkdown.slice(0, 360),
      kind: 'Web',
    });
  };

  const renderMode = (mode: 'live' | 'reader' | 'links') => {
    activeView = mode;
    liveBtn.classList.toggle('active', mode === 'live');
    readerBtn.classList.toggle('active', mode === 'reader');
    linksBtn.classList.toggle('active', mode === 'links');
    contentArea.innerHTML = '';

    if (mode === 'live' && fetched?.sanitizedHtml) {
      const frame = document.createElement('iframe');
      frame.className = 'ddg-live-frame';
      frame.setAttribute('sandbox', 'allow-same-origin');
      frame.setAttribute('referrerpolicy', 'no-referrer');
      frame.srcdoc = fetched.sanitizedHtml;
      frame.onload = () => {
        try {
          const doc = frame.contentDocument;
          if (!doc) return;
          doc.addEventListener('click', (ev) => {
            const target = ev.target as HTMLElement | null;
            const anchor = target?.closest('a') as HTMLAnchorElement | null;
            if (!anchor) return;
            const href = anchor.getAttribute('href') || '';
            if (!href || href.startsWith('#')) return;
            ev.preventDefault();
            const safe = aicSafeHttpUrl(href);
            if (safe) ddgNav(safe);
          });
        } catch {
          // ignore cross-origin guard
        }
      };
      contentArea.appendChild(frame);
      return;
    }

    if (mode === 'links') {
      const box = mk('div', 'ddg-home');
      const allLinks = linksList.length
        ? linksList
        : fallbackMeta?.relatedUrls.map((r) => ({ title: r.label, url: r.url })) || [];
      if (!allLinks.length) {
        box.appendChild(mk('div', 'ddg-res-card', 'No outbound hyperlinks extracted from this page.'));
      } else {
        allLinks.forEach((lk) => {
          const card = mk('div', 'ddg-res-card');
          const a = mk('a', 'ddg-res-title', lk.title);
          a.onclick = () => ddgNav(lk.url);
          card.append(mk('div', 'ddg-res-domain', aicHostOf(lk.url) || lk.url), a);
          box.appendChild(card);
        });
      }
      contentArea.appendChild(box);
      return;
    }

    const sh = mk('div', 'reader-shell');
    if (fetched?.fallbackMode || !hasLiveHtml) {
      const note = mk('div', 'ddg-live-note', hasLiveHtml ? 'Reader Mode view' : `Live Reader View (${host})`);
      sh.appendChild(note);
    }
    const art = mk('div', 'reader-article');
    art.appendChild(renderSafeMarkdown(readerMarkdown));
    if (fallbackMeta?.relatedUrls?.length) {
      const relWrap = mk('div');
      relWrap.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:10px;border-top:0.5px solid var(--border-subtle);';
      fallbackMeta.relatedUrls.forEach((ru) => {
        const b = mk('button', 'btn btn-accent', ru.label + ' →');
        b.style.cssText = 'padding:5px 11px;font-size:11.5px;';
        b.onclick = () => ddgNav(ru.url);
        relWrap.appendChild(b);
      });
      art.appendChild(relWrap);
    }
    sh.appendChild(art);
    contentArea.appendChild(sh);
  };

  liveBtn.onclick = () => renderMode('live');
  readerBtn.onclick = () => renderMode('reader');
  linksBtn.onclick = () => renderMode('links');
  renderMode(activeView);
}

const HOME_FEED_TOPICS: Array<{ id: string; label: string; query: string; liveQuery?: string }> = [
  { id: 'all_topics', label: 'All Topics', query: 'all topics', liveQuery: 'science nature music gaming' },
  { id: 'trending', label: 'Trending', query: 'trending', liveQuery: 'science nature documentary' },
  { id: 'space', label: 'Science & Space', query: 'solar eclipse nasa space' },
  { id: 'gaming', label: 'Gaming', query: 'minecraft speedrun gaming' },
  { id: 'tech', label: 'Tech & Coding', query: 'computer programming engineering' },
  { id: 'music', label: 'Music & Live', query: 'instrumental music concert' },
  { id: 'nature', label: 'Nature & Wildlife', query: 'ocean wildlife nature' },
  { id: 'cooking', label: 'Cooking & Food', query: 'cooking street food recipe' },
  { id: 'cars', label: 'Cars & Sports', query: 'motorsport racing extreme sports' },
  { id: 'history', label: 'History & Art', query: 'ancient history filmmaking art' },
];

const HOME_LIVE_VIDEOS_CACHE = new Map<string, LiveSearchPayload['videos']>();

function buildMediaDiscoverySections({
  onOpenShorts,
  onOpenAllVideos,
  initialTopicId = 'all_topics',
}: {
  onOpenShorts: (pos: number, youtubeId?: string) => void;
  onOpenAllVideos: (topicQuery: string) => void;
  initialTopicId?: string;
}): HTMLElement {
  const wrap = mk('div', 'ddg-media-hub');

  // 1. Featured Real YouTube Shorts Strip (zero fake/synthetic cards)
  const shortsSec = mk('section', 'ddg-hub-sec');
  const shortsHdr = mk('div', 'ddg-hub-hdr');
  const shortsTitle = mk('div', 'ddg-hub-title', `▶ Real YouTube Shorts (${TOTAL_SHORTS_COUNT.toLocaleString()} Feed)`);
  const allShortsBtn = mk('button', 'ddg-link-btn', 'Watch All 5,000,000,000 Real Shorts →');
  allShortsBtn.type = 'button';
  allShortsBtn.onclick = () => onOpenShorts(0);
  shortsHdr.append(shortsTitle, allShortsBtn);
  shortsSec.appendChild(shortsHdr);

  const shortsStrip = mk('div', 'ddg-home-shorts-strip');
  const renderRealShortsStrip = (items: LiveShortItem[]) => {
    shortsStrip.innerHTML = '';
    if (!items.length) {
      for (let i = 0; i < 8; i++) {
        const sk = mk('div', 'ddg-home-short-card ddg-home-short-skel');
        sk.append(mk('div', 'ddg-home-short-stage skel'), mk('div', 'skel', ''));
        shortsStrip.appendChild(sk);
      }
      return;
    }
    items.slice(0, 14).forEach((live, idx) => {
      const card = mk('button', 'ddg-home-short-card') as HTMLButtonElement;
      card.type = 'button';
      const creatorLabel =
        live.creator && live.creator !== 'YouTube Creator' && live.creator !== 'YouTube Short'
          ? live.creator
          : '@YouTube';
      card.title = `${live.title} — ${creatorLabel}`;

      const stage = mk('div', 'ddg-home-short-stage');
      const img = document.createElement('img');
      img.className = 'ddg-home-short-img';
      img.src = live.thumb;
      img.alt = live.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.style.display = 'none';
      };
      const scrim = mk('div', 'ddg-home-short-scrim');
      const playMark = mk('span', 'ddg-home-short-play', '▶');
      stage.append(img, scrim, playMark);

      const meta = mk('div', 'ddg-home-short-meta');
      meta.append(
        mk('div', 'ddg-home-short-t', live.title),
        mk('div', 'ddg-home-short-m', `${creatorLabel} · ${formatShortViews(live.views)}`)
      );
      card.append(stage, meta);
      card.onclick = () => onOpenShorts(idx, live.youtubeId);
      shortsStrip.appendChild(card);
    });
  };

  const cachedShorts = getCachedRealShorts('all', '');
  renderRealShortsStrip(cachedShorts);
  if (!cachedShorts.length) {
    void fetchLiveShorts({ category: 'all', batch: 0 }).then((items) => {
      if (!shortsStrip.isConnected) return;
      if (items.length) renderRealShortsStrip(items);
      else {
        shortsStrip.innerHTML = '';
        shortsStrip.appendChild(mk('div', 'ddg-count-meta', 'Real YouTube Shorts are loading — tap Watch All above to open the feed.'));
      }
    });
  }
  shortsSec.appendChild(shortsStrip);
  wrap.appendChild(shortsSec);

  // 2. Trending & Playable Videos Grid
  let activeTopic = HOME_FEED_TOPICS.find((t) => t.id === initialTopicId) || HOME_FEED_TOPICS[0];
  const vidSec = mk('section', 'ddg-hub-sec');
  const vidHdr = mk('div', 'ddg-hub-hdr');
  const vidTitle = mk('div', 'ddg-hub-title', `🎬 Playable Videos (${INDEX_COUNTS.videos.toLocaleString()}+ · All Topics)`);
  const vidHdrActs = mk('div', 'ddg-hub-acts');
  const surpriseBtn = mk('button', 'btn btn-accent', '🎲 Surprise Video');
  surpriseBtn.type = 'button';
  surpriseBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;';
  surpriseBtn.onclick = () => ddgOpenVideoPlayer(getSurpriseVideo(activeTopic.query));
  const allVidBtn = mk('button', 'ddg-link-btn', 'See All 10,000,000,000+ Videos →');
  allVidBtn.type = 'button';
  allVidBtn.onclick = () => onOpenAllVideos(activeTopic.query);
  vidHdrActs.append(surpriseBtn, allVidBtn);
  vidHdr.append(vidTitle, vidHdrActs);
  vidSec.appendChild(vidHdr);

  const catRow = mk('div', 'ddg-subfilters');
  catRow.style.marginBottom = '10px';
  const grid = mk('div', 'ddg-vid-grid');
  const catBtns: Record<string, HTMLButtonElement> = {};

  const renderGrid = () => {
    grid.innerHTML = '';
    const liveVids = HOME_LIVE_VIDEOS_CACHE.get(activeTopic.query) || [];
    const pageData = getVideoResultsPage(activeTopic.query, 1, liveVids, 'all');
    pageData.items.slice(0, 12).forEach((v) => {
      const card = mk('div', 'ddg-vid-card');
      const thumbWrap = mk('div', 'ddg-vid-thumb');
      const im = mk('img');
      im.src = v.thumb;
      im.alt = v.title;
      im.loading = 'lazy';
      im.referrerPolicy = 'no-referrer';
      im.onerror = () => {
        im.src = makeFallbackSvgData(`▶ ${v.title.slice(0, 22)}`, '#1e293b', '#ef4444');
      };
      thumbWrap.append(im, mk('span', 'ddg-vid-dur', v.duration));
      const info = mk('div', 'ddg-vid-info');
      info.append(
        mk('div', 'ddg-vid-t', v.title),
        mk('div', 'ddg-vid-m', `${v.channel} · ${v.viewsLabel} · ${v.qualityLabel}`)
      );
      card.append(thumbWrap, info);
      card.onclick = () => ddgOpenVideoPlayer(v);
      grid.appendChild(card);
    });
  };

  const hydrateTopic = async (topic: { query: string; liveQuery?: string }) => {
    if (HOME_LIVE_VIDEOS_CACHE.has(topic.query)) return;
    try {
      const fetchQ = topic.liveQuery || topic.query;
      const r = await fetch(`/api/search/live?q=${encodeURIComponent(fetchQ)}`);
      const j = (await r.json()) as Partial<LiveSearchPayload>;
      if (Array.isArray(j?.videos) && j.videos.length) {
        HOME_LIVE_VIDEOS_CACHE.set(topic.query, j.videos);
        if (grid.isConnected && activeTopic.query === topic.query) renderGrid();
      }
    } catch {
      // keep deterministic cards visible
    }
  };

  HOME_FEED_TOPICS.forEach((topic) => {
    const b = mk('button', 'ddg-mini-tab' + (topic.id === activeTopic.id ? ' active' : ''), topic.label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => {
      activeTopic = topic;
      Object.entries(catBtns).forEach(([id, btn]) => btn.classList.toggle('active', id === topic.id));
      renderGrid();
      void hydrateTopic(topic);
    };
    catBtns[topic.id] = b;
    catRow.appendChild(b);
  });

  vidSec.append(catRow, grid);
  wrap.appendChild(vidSec);

  renderGrid();
  void hydrateTopic(activeTopic);
  return wrap;
}

export function ddgRenderHome(vp: HTMLElement): void {
  vp.innerHTML = '';
  const home = mk('div', 'ddg-home');
  const hero = mk('div', 'ddg-hero');
  hero.appendChild(mk('div', 'ddg-logo', '🦆 DuckDuckGo Web & AI'));
  const toggle = mk('div', 'ddg-mode-toggle');
  const mSearch = mk('button', 'ddg-mode-btn' + (ddgState.homeMode === 'search' ? ' active' : ''), 'Search Web');
  const mUltra = mk('button', 'ddg-mode-btn ultra' + (ddgState.homeMode === 'ultra' ? ' active' : ''), '2.4 Ultra');
  const mAI = mk('button', 'ddg-mode-btn' + (ddgState.homeMode === 'ai' ? ' active' : ''), 'AI Chat');
  mSearch.onclick = () => {
    ddgState.homeMode = 'search';
    ddgRenderHome(vp);
  };
  mUltra.onclick = () => {
    ddgState.homeMode = 'ultra';
    ddgRenderHome(vp);
  };
  mAI.onclick = () => {
    ddgState.homeMode = 'ai';
    ddgRenderHome(vp);
  };
  toggle.append(mSearch, mUltra, mAI);
  hero.appendChild(toggle);
  home.appendChild(hero);

  const sBox = mk('div', 'ddg-search-box');
  const inp = mk('input');
  inp.id = 'ddg-home-in';
  inp.placeholder =
    ddgState.homeMode === 'ultra'
      ? 'Search 60 major databases, papers, code, archives, news & live web…'
      : ddgState.homeMode === 'ai'
      ? isUltraModelSelected()
        ? 'Ask 2.4 Ultra to sweep 60 databases & write a cited report…'
        : isEngineXModelSelected()
        ? "Describe a massive 3D game, open world, faction AI & storyline for DDG Engine X…"
        : isGamingModelSelected()
        ? "Ask Gaming AI about any video game ever released, bosses, lore, builds & full wikis…"
        : isCodingModelSelected()
        ? "Ask DDG Code 27 to write, debug, or build apps (e.g. 'HTML snake game')…"
        : isImageModelSelected()
        ? "Describe an image or GIF for DDG Image 27 (e.g. 'Cyberpunk Tokyo street in neon rain')…"
        : isVideoModelSelected()
        ? "Describe a 5s–5m video for DDG Video 27 (e.g. '30s cyberpunk rain city short film')…"
        : isAudioModelSelected()
        ? "Describe 5s–2h audio for DDG Audio 27 (e.g. '1h warm rain & ambient piano')…"
        : 'Ask anything (remembered until tab is closed)…'
      : 'Search 1.24M+ links, 10B+ YouTube videos (40% of YouTube), 5B Shorts, 128K+ images…';
  inp.onkeydown = (e) => {
    if (e.key === 'Enter') ddgHomeGo();
  };
  const goBtn = mk(
    'button',
    'btn btn-ddg',
    ddgState.homeMode === 'ultra' ? 'Ultra Search' : ddgState.homeMode === 'ai' ? 'Ask' : 'Search'
  );
  goBtn.style.borderRadius = '99px';
  goBtn.onclick = ddgHomeGo;
  sBox.append(inp, goBtn);
  home.appendChild(sBox);

  if (ddgState.homeMode === 'ultra') {
    const dBar = mountUltraDepthBar({ initial: getSavedUltraDepth() });
    dBar.style.justifyContent = 'center';
    home.appendChild(dBar);
    const chipRow = mk('div', 'ultra-home-chips');
    const hist = getUltraHistory();
    const seeds = [...hist.slice(0, 3), ...ULTRA_STARTER_PROMPTS.filter((p) => !hist.includes(p))].slice(0, 5);
    seeds.forEach((p) => {
      const b = mk('button', 'ddg-fu-chip ultra', p) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(p)}&depth=${encodeURIComponent(getSavedUltraDepth())}`);
      chipRow.appendChild(b);
    });
    home.appendChild(chipRow);
  } else {
    const lvlBar = createInlineLevelBar({ compact: true, focusInput: inp, labelText: 'Check level:' });
    lvlBar.style.justifyContent = 'center';
    home.appendChild(lvlBar);
  }

  const modelBar = mk('div', 'ddg-level-bar');
  modelBar.style.justifyContent = 'center';
  const mLbl = mk('span', '', 'Model:');
  mLbl.style.opacity = '0.72';
  const curModelEntry = getModelEntry(settings.aiModel);
  const homeModelBtn = mk(
    'button',
    'ddg-chat-model-sel' +
      (isUltraModelSelected()
        ? ' ultra'
        : isGifUltraModelSelected()
        ? ' gifultra'
        : isEngineXModelSelected()
        ? ' enginex'
        : isGamingModelSelected()
        ? ' gaming'
        : isCodingModelSelected()
        ? ' coder'
        : isImageModelSelected()
        ? ' imager'
        : isVideoModelSelected()
        ? ' video'
        : isAudioModelSelected()
        ? ' audio'
        : ''),
    `${curModelEntry.icon} ${curModelEntry.label} ▾`
  );
  homeModelBtn.id = 'ddg-home-model-btn';
  homeModelBtn.type = 'button';
  homeModelBtn.title = 'Choose AI model (Chat, Coding, Gaming, Images, Video, or Audio Models)';
  homeModelBtn.onclick = () => {
    openModelPickerPopover(homeModelBtn, (modelId) => {
      settings.aiModel = modelId;
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      ddgRenderHome(vp);
      const nextEntry = getModelEntry(modelId);
      toast('AI Model', nextEntry.label, nextEntry.icon);
    });
  };
  modelBar.append(mLbl, homeModelBtn);
  home.appendChild(modelBar);

  const grid = mk('div', 'ddg-shortcuts');
  [
    ['▶️', '5B Shorts', 'ddg://shorts'],
    ['🎬', '10B Videos', 'ddg://search?cat=videos&q=all+topics'],
    ['✨', 'AI Chat', 'ddg://ai'],
    ['🎮', 'Gaming AI', 'ddg://ai?tab=gaming'],
    ['🎓', 'EDU Studio', 'ddg://edu'],
    ['⛅', 'Weather', 'ddg://weather'],
    ['⚙️', 'Settings', 'ddg://settings'],
  ].forEach(([ic, lbl, url]) => {
    const c = mk('div', 'ddg-sc');
    c.append(mk('span', '', ic), mk('span', '', lbl));
    c.onclick = () => ddgNav(url);
    grid.appendChild(c);
  });
  home.appendChild(grid);

  const pBar = mk('div', 'ddg-privacy-bar');
  pBar.innerHTML = `<div>🛡️ <b>1.24M+ Web Links · 10B+ YouTube Videos · 5B YT Shorts · 128K+ Images</b> — ${ddgState.trackersBlocked} trackers blocked</div><div style="opacity:0.8;">Bangs: <b>!yt</b> Videos • <b>!shorts</b> 5B Shorts • <b>!img</b> Images • <b>!news</b> News • <b>!shop</b> Shop • <b>!books</b> Science • <b>!ai</b> Chat</div>`;
  home.appendChild(pBar);

  home.appendChild(
    buildMediaDiscoverySections({
      onOpenShorts: (pos, youtubeId) =>
        ddgNav(`ddg://shorts?pos=${pos}${youtubeId ? `&yt=${encodeURIComponent(youtubeId)}` : ''}`),
      onOpenAllVideos: (topicQ) => ddgNav(`ddg://search?cat=videos&q=${encodeURIComponent(topicQ)}`),
    })
  );

  vp.appendChild(home);
  setTimeout(() => {
    if (!isTouchActive()) inp.focus();
  }, 40);
}

export function ddgHomeGo(): void {
  const v = ((document.getElementById('ddg-home-in') as HTMLInputElement | null)?.value || '').trim();
  if (!v) return;
  if (ddgState.homeMode === 'ultra' || (ddgState.homeMode === 'ai' && settings.aiDepth === 'ultra')) {
    ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(v)}&depth=${encodeURIComponent(getSavedUltraDepth())}`);
  } else if (ddgState.homeMode === 'ai' && isGamingModelSelected()) {
    ddgNav('ddg://ai?tab=gaming&q=' + encodeURIComponent(v));
  } else {
    ddgNav(ddgState.homeMode === 'ai' ? 'ddg://ai?q=' + encodeURIComponent(v) : v);
  }
}

function parseDurationSeconds(dur: string): number {
  const m = dur.match(/(\d+):(\d+)/);
  if (!m) return 240;
  return Math.max(15, parseInt(m[1], 10) * 60 + parseInt(m[2], 10));
}

function fmtSecClock(s: number): string {
  const tot = Math.max(0, Math.floor(s));
  const m = Math.floor(tot / 60);
  const rem = tot % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function ddgOpenVideoPlayer(item: {
  title: string;
  url: string;
  channel: string;
  duration: string;
  viewsLabel: string;
  qualityLabel?: string;
  youtubeId?: string;
  archiveId?: string;
  searchQuery?: string;
}): void {
  const overlay = mk('div', 'ddg-vid-modal');
  const box = mk('div', 'ddg-vid-box');
  const hdr = mk('div', 'ddg-vid-hdr');
  hdr.append(mk('div', 'ddg-vid-title', item.title));

  const ytId = item.youtubeId || extractYouTubeId(item.url);
  const archId = item.archiveId || extractArchiveId(item.url);
  let playerMode: 'stream' | 'canvas' | 'embed' = 'stream';

  const hdrActs = mk('div');
  hdrActs.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0;';
  const modeToggleBtn = mk('button', 'btn', '🎬 Visual Player');
  modeToggleBtn.type = 'button';
  modeToggleBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;';

  const ytEmbedBtn = mk('button', 'btn', '▶ YT Frame');
  ytEmbedBtn.type = 'button';
  ytEmbedBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
  if (!ytId) ytEmbedBtn.style.display = 'none';

  const closeBtn = mk('button', 'btn', '✕ Close');
  closeBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;';
  hdrActs.append(modeToggleBtn, ytEmbedBtn, closeBtn);
  hdr.appendChild(hdrActs);

  const stage = mk('div', 'ddg-vid-stage');
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 360;
  cv.className = 'ddg-vid-canvas';

  const totalSec = parseDurationSeconds(item.duration);
  let playing = true;
  let playbackSec = 0;
  let lastTs = performance.now();
  let liked = false;
  let subbed = false;

  const controls = mk('div', 'ddg-vid-controls');
  const playBtn = mk('button', 'btn btn-accent', '⏸ Pause');
  playBtn.type = 'button';
  playBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;min-width:78px;';

  const scrub = document.createElement('input');
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = String(totalSec);
  scrub.value = '0';
  scrub.className = 'ddg-vid-scrub';

  const timeEl = mk('span', 'ddg-vid-time', `0:00 / ${fmtSecClock(totalSec)}`);
  const chimeBtn = mk('button', 'btn', '🔊 Chime');
  chimeBtn.type = 'button';
  chimeBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
  chimeBtn.onclick = () => playArcadeTone(523, 0.14, 'triangle');

  playBtn.onclick = () => {
    playing = !playing;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
  };
  scrub.oninput = () => {
    playbackSec = Number(scrub.value) || 0;
    timeEl.textContent = `${fmtSecClock(playbackSec)} / ${fmtSecClock(totalSec)}`;
  };
  controls.append(playBtn, scrub, timeEl, chimeBtn);

  let raf = 0;
  const startCanvasLoop = () => {
    cancelAnimationFrame(raf);
    lastTs = performance.now();
    const drawFrame = (now: number) => {
      if (!overlay.isConnected || playerMode !== 'canvas') return;
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      if (playing) {
        playbackSec = (playbackSec + dt) % totalSec;
        scrub.value = String(Math.floor(playbackSec));
        timeEl.textContent = `${fmtSecClock(playbackSec)} / ${fmtSecClock(totalSec)}`;
      }
      const t = playbackSec;
      const ctx = cv.getContext('2d');
      if (ctx) {
        const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
        g.addColorStop(0, '#090d16');
        g.addColorStop(0.55, '#131c31');
        g.addColorStop(1, '#04070d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cv.width, cv.height);

        for (let i = 0; i < 22; i++) {
          const x = ((i * 67 + t * (45 + i * 2.5)) % (cv.width + 60)) - 30;
          const y = cv.height * 0.45 + Math.sin(t * 2.1 + i * 0.65) * 92;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.36)' : 'rgba(239,68,68,0.34)';
          ctx.beginPath();
          ctx.arc(x, y, 7 + (i % 5) * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(248,250,252,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let px = 0; px <= cv.width; px += 12) {
          const py = cv.height * 0.5 + Math.sin(px * 0.02 + t * 4) * 28 * Math.cos(t * 0.9);
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.title.slice(0, 48), cv.width / 2, cv.height * 0.46);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 13.5px system-ui, sans-serif';
        ctx.fillText(`${item.channel} · ${item.viewsLabel} · ${item.qualityLabel || 'HD'}`, cv.width / 2, cv.height * 0.57);
      }
      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);
  };

  const renderStage = async () => {
    stage.innerHTML = '';
    if (playerMode === 'canvas') {
      modeToggleBtn.textContent = '📺 Real Video';
      controls.style.display = 'flex';
      stage.appendChild(cv);
      startCanvasLoop();
      return;
    }

    cancelAnimationFrame(raf);
    controls.style.display = 'none';
    modeToggleBtn.textContent = '🎬 Visual Player';

    if (playerMode === 'embed' && ytId) {
      const ifr = document.createElement('iframe');
      ifr.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0&modestbranding=1`;
      ifr.className = 'ddg-real-iframe';
      ifr.allowFullscreen = true;
      ifr.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      stage.appendChild(ifr);
      return;
    }

    stage.innerHTML = '<div class="ddg-tab-vid-loading">Loading MP4 video stream…</div>';
    try {
      const qsParts: string[] = [];
      if (archId) qsParts.push(`archiveId=${encodeURIComponent(archId)}`);
      if (ytId) qsParts.push(`youtubeId=${encodeURIComponent(ytId)}`);
      qsParts.push(`q=${encodeURIComponent(item.searchQuery || item.title)}`);
      const r = await fetch(`/api/video/resolve?${qsParts.join('&')}`);
      const data = (await r.json()) as { streamUrl?: string; mp4Url?: string; thumbnailUrl?: string };
      if (!stage.isConnected || playerMode !== 'stream') return;
      const primarySrc = data.streamUrl || data.mp4Url || '';
      if (primarySrc) {
        stage.innerHTML = '';
        const vid = document.createElement('video');
        vid.preload = 'auto';
        if (data.thumbnailUrl || ytId) {
          vid.poster = data.thumbnailUrl || `/api/video/thumb?youtubeId=${encodeURIComponent(ytId)}`;
        }
        vid.src = primarySrc;
        vid.controls = true;
        vid.autoplay = true;
        vid.playsInline = true;
        vid.className = 'ddg-real-video';
        let triedAlt = false;
        const stallTimer = window.setTimeout(() => {
          if (stage.isConnected && playerMode === 'stream' && vid.readyState < 2) {
            playerMode = 'canvas';
            void renderStage();
          }
        }, 7000);
        vid.onloadeddata = () => window.clearTimeout(stallTimer);
        vid.oncanplay = () => window.clearTimeout(stallTimer);
        vid.onerror = () => {
          window.clearTimeout(stallTimer);
          if (!triedAlt && data.mp4Url && vid.src !== data.mp4Url) {
            triedAlt = true;
            vid.src = data.mp4Url;
            return;
          }
          if (!stage.isConnected) return;
          playerMode = 'canvas';
          void renderStage();
        };
        stage.appendChild(vid);
        return;
      }
    } catch {
      // fallback cleanly to built-in visual player
    }
    if (!stage.isConnected || playerMode !== 'stream') return;
    playerMode = 'canvas';
    void renderStage();
  };

  modeToggleBtn.onclick = () => {
    playerMode = playerMode === 'canvas' ? 'stream' : 'canvas';
    void renderStage();
  };

  ytEmbedBtn.onclick = () => {
    if (!ytId) return;
    playerMode = playerMode === 'embed' ? 'stream' : 'embed';
    ytEmbedBtn.textContent = playerMode === 'embed' ? '📺 MP4 Stream' : '▶ YT Frame';
    void renderStage();
  };

  const infoStrip = mk('div', 'ddg-vid-meta-strip');
  infoStrip.textContent = `${item.channel} · ${item.viewsLabel} · ${item.duration}`;

  const foot = mk('div', 'ddg-vid-foot');
  const likeBtn = mk('button', 'btn', '👍 Like');
  likeBtn.onclick = () => {
    liked = !liked;
    likeBtn.textContent = liked ? '👍 Liked' : '👍 Like';
  };
  const subBtn = mk('button', 'btn', 'Subscribe');
  subBtn.onclick = () => {
    subbed = !subbed;
    subBtn.textContent = subbed ? '✓ Subscribed' : 'Subscribe';
  };
  const visitBtn = mk('button', 'btn btn-accent', '🌐 Open in Browser Tab');
  visitBtn.onclick = () => {
    cancelAnimationFrame(raf);
    overlay.remove();
    ddgNav(item.url);
  };
  const shortsBtn = mk('button', 'btn btn-ddg', '▶ Scroll 5,000,000,000 Shorts');
  shortsBtn.onclick = () => {
    cancelAnimationFrame(raf);
    overlay.remove();
    ddgNav('ddg://shorts');
  };
  foot.append(likeBtn, subBtn, visitBtn, shortsBtn);

  box.append(hdr, stage, infoStrip, controls, foot);
  overlay.appendChild(box);
  closeBtn.onclick = () => {
    cancelAnimationFrame(raf);
    overlay.remove();
  };
  overlay.onclick = (e) => {
    if (e.target === overlay) {
      cancelAnimationFrame(raf);
      overlay.remove();
    }
  };
  document.body.appendChild(overlay);
  void renderStage();
}

function buildPaginationBar(
  currentPage: number,
  totalPages: number,
  onGoPage: (nextPage: number) => void,
  options?: { onSurpriseVideo?: () => void }
): HTMLElement {
  const bar = mk('div', 'ddg-page-bar');
  const prevBtn = mk('button', 'btn', '← Prev');
  prevBtn.type = 'button';
  prevBtn.disabled = currentPage <= 1;
  prevBtn.onclick = () => onGoPage(currentPage - 1);

  const nums = mk('div', 'ddg-page-nums');
  const candidates = new Set<number>([1, Math.max(1, currentPage - 1), currentPage, Math.min(totalPages, currentPage + 1), Math.min(totalPages, currentPage + 2)]);
  Array.from(candidates)
    .sort((a, b) => a - b)
    .forEach((p) => {
      const b = mk('button', 'ddg-page-btn' + (p === currentPage ? ' active' : ''), p.toLocaleString());
      b.type = 'button';
      b.onclick = () => onGoPage(p);
      nums.appendChild(b);
    });

  const info = mk('span', 'ddg-page-info', `of ${totalPages.toLocaleString()}`);
  const nextBtn = mk('button', 'btn btn-accent', 'Next 20 →');
  nextBtn.type = 'button';
  nextBtn.disabled = currentPage >= totalPages;
  nextBtn.onclick = () => onGoPage(currentPage + 1);

  const jumpForm = mk('form', 'ddg-page-jump') as HTMLFormElement;
  const jumpInp = mk('input', 'ddg-page-jump-in') as HTMLInputElement;
  jumpInp.type = 'text';
  jumpInp.inputMode = 'numeric';
  jumpInp.placeholder = 'Go to page…';
  jumpInp.setAttribute('aria-label', 'Go to page number');
  const jumpGo = mk('button', 'btn ddg-page-jump-btn', 'Go') as HTMLButtonElement;
  jumpGo.type = 'submit';
  jumpForm.append(jumpInp, jumpGo);
  jumpForm.onsubmit = (e) => {
    e.preventDefault();
    const cleaned = jumpInp.value.replace(/[^0-9]/g, '');
    const parsed = parseInt(cleaned, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const clamped = Math.max(1, Math.min(totalPages, parsed));
    jumpInp.value = '';
    onGoPage(clamped);
  };

  const randPageBtn = mk('button', 'btn ddg-page-rand-btn', 'Random Page') as HTMLButtonElement;
  randPageBtn.type = 'button';
  randPageBtn.title = `Jump to a random page (1 – ${totalPages.toLocaleString()})`;
  randPageBtn.onclick = () => {
    const rp = Math.floor(Math.random() * totalPages) + 1;
    onGoPage(rp);
  };

  bar.append(prevBtn, nums, info, nextBtn, jumpForm, randPageBtn);

  if (options?.onSurpriseVideo) {
    const surpBtn = mk('button', 'btn btn-ddg ddg-page-rand-btn', '🎲 Surprise Video') as HTMLButtonElement;
    surpBtn.type = 'button';
    surpBtn.onclick = options.onSurpriseVideo;
    bar.appendChild(surpBtn);
  }
  return bar;
}

function ddgRenderUltraSearch(vp: HTMLElement, q: string, depth: UltraDepthId): void {
  activeDdgUltraStream?.abort();
  activeDdgUltraStream = null;
  setSavedUltraDepth(depth);
  vp.innerHTML = '';

  const wrap = mk('div', 'ddg-sr-wrap ultra-page-wrap');
  const cats: Array<[string, string]> = [
    ['all', 'All'],
    ['ultra', '2.4 Ultra'],
    ['images', 'Images'],
    ['news', 'News'],
    ['videos', 'Videos'],
    ['shopping', 'Shopping'],
    ['books', 'Books & Science'],
    ['forums', 'Forums & Podcasts'],
    ['maps', 'Maps'],
    ['code', 'Code'],
    ['ai', 'AI Chat'],
  ];
  const catRow = mk('div', 'ddg-cats');
  cats.forEach(([k, l]) => {
    const b = mk('button', 'ddg-cat' + (k === 'ultra' ? ' active ultra' : ''), l);
    b.onclick = () => {
      if (k === 'ultra') ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=${encodeURIComponent(depth)}`);
      else ddgNav(`ddg://search?q=${encodeURIComponent(q)}&cat=${k}`);
    };
    catRow.appendChild(b);
  });

  const bar = mk('div', 'ultra-page-toolbar');
  const inp = mk('input', 'ultra-page-input') as HTMLInputElement;
  inp.value = q;
  inp.placeholder = 'Search 60 major databases, papers, code, archives, news & live web…';
  const submit = () => {
    const nextQ = inp.value.trim();
    if (!nextQ) return;
    ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(nextQ)}&depth=${encodeURIComponent(getSavedUltraDepth())}`);
  };
  inp.onkeydown = (e) => {
    if (e.key === 'Enter') submit();
  };
  const goBtn = mk('button', 'btn btn-ddg', 'Ultra Search') as HTMLButtonElement;
  goBtn.type = 'button';
  goBtn.onclick = submit;
  const depthBar = mountUltraDepthBar({
    initial: depth,
    compact: true,
    onChange: (nextD) => {
      if (q.trim()) {
        ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=${encodeURIComponent(nextD)}`);
      }
    },
  });
  bar.append(inp, goBtn, depthBar);

  wrap.append(catRow, bar);

  if (!q.trim()) {
    const emptyWrap = mk('div', 'ultra-page-empty');
    emptyWrap.appendChild(mk('h2', '', 'Model 2.4 Ultra'));
    emptyWrap.appendChild(
      mk(
        'p',
        '',
        'Search 60 major public websites, encyclopedias, scientific journals, code & AI registries, books, government filings, forums, and media archives at once — synthesized into a single cited report.'
      )
    );
    const chipRow = mk('div', 'ultra-home-chips');
    ULTRA_STARTER_PROMPTS.forEach((p) => {
      const b = mk('button', 'ddg-fu-chip ultra', p) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(p)}&depth=${encodeURIComponent(getSavedUltraDepth())}`);
      chipRow.appendChild(b);
    });
    emptyWrap.appendChild(chipRow);
    wrap.appendChild(emptyWrap);
    vp.appendChild(wrap);
    return;
  }

  const meta = createEmptyUltraMeta(q, depth);
  const ctrl = renderUltraWorkspace({
    meta,
    inChat: false,
    onOpenUrl: (url) => ddgNav(url),
    onRerunDepth: (nextD) =>
      ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=${encodeURIComponent(nextD)}`),
  });
  wrap.appendChild(ctrl.root);
  vp.appendChild(wrap);

  const handle = runUltraSearchStream({
    query: q,
    depth,
    meta,
    onUpdate: (phase) => {
      if (!ctrl.root.isConnected) return;
      ctrl.update(phase);
      if (phase === 'done' || phase === 'error') ddgProg(100);
    },
  });
  ctrl.setHandle(handle);
  activeDdgUltraStream = handle;
  ddgProg(30);
}

async function ddgRenderSearch(vp: HTMLElement, q: string, cat = 'all', page = 1, filter = 'all'): Promise<void> {
  const t0 = performance.now();
  ddgProg(35);
  const t = ddgActive();
  const cleanQ = normalizeQuestionTypos(q);
  const searchTopic = extractWebTopic(cleanQ) || cleanQ;
  const cats: Array<[string, string]> = [
    ['all', 'All'],
    ['ultra', '2.4 Ultra'],
    ['images', 'Images'],
    ['news', 'News'],
    ['videos', 'Videos'],
    ['shopping', 'Shopping'],
    ['books', 'Books & Science'],
    ['forums', 'Forums & Podcasts'],
    ['maps', 'Maps'],
    ['code', 'Code'],
    ['ai', 'AI Chat'],
  ];

  vp.innerHTML = '';
  const wrap = mk('div', 'ddg-sr-wrap');
  const catRow = mk('div', 'ddg-cats');
  cats.forEach(([k, l]) => {
    const b = mk('button', 'ddg-cat' + (cat === k ? ' active' : '') + (k === 'ultra' ? ' ultra' : ''), l);
    b.onclick = () =>
      ddgNav(
        k === 'ultra'
          ? `ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=${encodeURIComponent(getSavedUltraDepth())}`
          : 'ddg://search?q=' + encodeURIComponent(q) + '&cat=' + k
      );
    catRow.appendChild(b);
  });
  const body = mk('div');
  body.id = 'ddg-sr-body';
  body.innerHTML = `<div class="skel" style="height:26px;width:55%;"></div><div class="skel"></div><div class="skel" style="width:82%;"></div>`;
  wrap.append(catRow, body);
  vp.appendChild(wrap);

  if (cat === 'ai') {
    ddgRenderAIChat(vp, q);
    ddgProg(100);
    return;
  }

  const cacheKey = searchTopic.toLowerCase();
  let cached = LIVE_SEARCH_CACHE.get(cacheKey);
  if (!cached) {
    const [liveRes, wikiRes] = await Promise.allSettled([
      fetch(`/api/search/live?q=${encodeURIComponent(searchTopic)}`).then((r) => (r.ok ? (r.json() as Promise<LiveSearchPayload>) : null)),
      fetchBestWikiMatch(searchTopic, cleanQ),
    ]);
    const liveVal: LiveSearchPayload =
      liveRes.status === 'fulfilled' && liveRes.value
        ? liveRes.value
        : { instant: null, web: [], images: [], news: [], videos: [], books: [], forums: [], podcasts: [], code: [] };
    cached = {
      ...liveVal,
      wiki: wikiRes.status === 'fulfilled' ? wikiRes.value : null,
    };
    LIVE_SEARCH_CACHE.set(cacheKey, cached);
  }

  ddgProg(100);
  if (!body.isConnected) return;
  body.innerHTML = '';

  const wiki = cached.wiki;
  const elapsedSec = Math.max(0.05, (performance.now() - t0) / 1000).toFixed(2);
  const navPage = (nextPage: number, nextFilter = filter) => {
    ddgNav(`ddg://search?q=${encodeURIComponent(q)}&cat=${encodeURIComponent(cat)}&page=${nextPage}&filter=${encodeURIComponent(nextFilter)}`);
  };

  if (cat === 'images') {
    const fKind = (['all', 'photo', 'diagram', 'illustration'].includes(filter) ? filter : 'all') as
      | 'all'
      | 'photo'
      | 'diagram'
      | 'illustration';
    const resPage = getImageResultsPage(searchTopic, page, cached.images, fKind);
    const bar = mk('div', 'ddg-subbar');
    bar.append(mk('span', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} images (${elapsedSec}s) · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));
    const fRow = mk('div', 'ddg-subfilters');
    (
      [
        ['all', 'All'],
        ['photo', 'Photos'],
        ['diagram', 'Diagrams'],
        ['illustration', 'Illustrations'],
      ] as const
    ).forEach(([fk, fl]) => {
      const fb = mk('button', 'ddg-mini-tab' + (fKind === fk ? ' active' : ''), fl);
      fb.onclick = () => navPage(1, fk);
      fRow.appendChild(fb);
    });
    bar.appendChild(fRow);
    body.appendChild(bar);

    const grid = mk('div', 'ddg-img-grid');
    resPage.items.forEach((p) => {
      const c = mk('div', 'ddg-img-card');
      const im = mk('img');
      im.src = p.thumb;
      im.alt = p.title;
      im.loading = 'lazy';
      im.referrerPolicy = 'no-referrer';
      im.onerror = () => {
        im.src = makeFallbackSvgData(p.title, '#1e293b', '#de5833');
      };
      const meta = mk('div', 'ddg-img-meta');
      meta.append(mk('div', 'ddg-img-t', p.title), mk('div', 'ddg-img-sub', `${p.source} · ${p.dims}`));
      c.append(im, meta);
      c.onclick = () => ddgLightbox(p.url, `${p.title} (${p.source})`, p.sourceUrl);
      grid.appendChild(c);
    });
    body.appendChild(grid);
    body.appendChild(buildPaginationBar(page, resPage.totalPages, (np) => navPage(np)));
    return;
  }

  if (cat === 'news') {
    const resPage = getNewsResultsPage(searchTopic, page, cached.news);
    body.appendChild(mk('div', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} news stories (${elapsedSec}s) · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));
    resPage.items.forEach((n) => {
      const c = mk('div', 'ddg-res-card');
      const dom = mk('div', 'ddg-res-domain');
      dom.append(
        mk('span', 'ddg-res-fav', n.publisher[0]?.toUpperCase() || 'N'),
        document.createTextNode(`${n.publisher} · ${n.domain} · ${n.timeAgo}`)
      );
      const a = mk('a', 'ddg-res-title', n.title);
      a.onclick = () => ddgNav(n.url);
      c.append(dom, a, mk('div', 'ddg-snippet', `${n.snippet} · ▲ ${n.points.toLocaleString()} · ${n.comments} comments`));
      body.appendChild(c);
    });
    body.appendChild(buildPaginationBar(page, resPage.totalPages, (np) => navPage(np)));
    return;
  }

  if (cat === 'videos') {
    const vf = (['all', 'hd', 'tutorial', 'doc', 'shorts'].includes(filter) ? filter : 'all') as VideoFilterKind;
    const resPage = getVideoResultsPage(searchTopic, page, cached.videos, vf);
    const bar = mk('div', 'ddg-subbar');
    const unitLabel = vf === 'shorts' ? 'YouTube Shorts' : 'YouTube videos';
    bar.append(mk('span', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} ${unitLabel} (${elapsedSec}s) · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));

    const fRow = mk('div', 'ddg-subfilters');
    (
      [
        ['all', 'All 10B Videos'],
        ['hd', '4K / 1440p'],
        ['tutorial', 'Tutorials'],
        ['doc', 'Documentaries'],
        ['shorts', 'Shorts (5B)'],
      ] as const
    ).forEach(([fk, fl]) => {
      const fb = mk('button', 'ddg-mini-tab' + (vf === fk ? ' active' : ''), fl);
      fb.onclick = () => navPage(1, fk);
      fRow.appendChild(fb);
    });
    const randPageTop = mk('button', 'btn', 'Random Page');
    randPageTop.type = 'button';
    randPageTop.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    randPageTop.onclick = () => navPage(Math.floor(Math.random() * resPage.totalPages) + 1);
    const surpriseTop = mk('button', 'btn btn-accent', '🎲 Surprise Video');
    surpriseTop.type = 'button';
    surpriseTop.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    surpriseTop.onclick = () => ddgOpenVideoPlayer(getSurpriseVideo(searchTopic));
    const shortsBtn = mk('button', 'btn btn-ddg', '▶ Watch 5B YT Shorts');
    shortsBtn.style.cssText = 'padding:4px 11px;font-size:11.5px;';
    shortsBtn.onclick = () => ddgNav('ddg://shorts');
    fRow.append(randPageTop, surpriseTop, shortsBtn);
    bar.appendChild(fRow);
    body.appendChild(bar);

    const vGrid = mk('div', 'ddg-vid-grid');
    resPage.items.forEach((v) => {
      const card = mk('div', 'ddg-vid-card');
      const thumbWrap = mk('div', 'ddg-vid-thumb');
      const im = mk('img');
      im.src = v.thumb;
      im.alt = v.title;
      im.loading = 'lazy';
      im.referrerPolicy = 'no-referrer';
      im.onerror = () => {
        im.src = makeFallbackSvgData(`▶ ${v.title.slice(0, 22)}`, '#1e293b', '#ef4444');
      };
      thumbWrap.append(im, mk('span', 'ddg-vid-dur', v.duration));
      const info = mk('div', 'ddg-vid-info');
      info.append(
        mk('div', 'ddg-vid-t', v.title),
        mk('div', 'ddg-vid-m', `${v.channel} · ${v.viewsLabel} · ${v.qualityLabel}`),
        mk('div', 'ddg-snippet', v.snippet)
      );
      card.append(thumbWrap, info);
      card.onclick = () => {
        if (v.kind === 'short' && typeof v.shortPos === 'number') ddgNav(`ddg://shorts?pos=${v.shortPos}`);
        else ddgOpenVideoPlayer(v);
      };
      vGrid.appendChild(card);
    });
    body.appendChild(vGrid);
    body.appendChild(
      buildPaginationBar(page, resPage.totalPages, (np) => navPage(np), {
        onSurpriseVideo: () => ddgOpenVideoPlayer(getSurpriseVideo(searchTopic)),
      })
    );
    return;
  }

  if (cat === 'shopping') {
    const pf = (['all', 'under50', '50to200', 'toprated'].includes(filter) ? filter : 'all') as
      | 'all'
      | 'under50'
      | '50to200'
      | 'toprated';
    const resPage = getShoppingResultsPage(searchTopic, page, pf);
    const bar = mk('div', 'ddg-subbar');
    bar.append(mk('span', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} product offers · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));
    const fRow = mk('div', 'ddg-subfilters');
    (
      [
        ['all', 'All Prices'],
        ['under50', 'Under $50'],
        ['50to200', '$50–$200'],
        ['toprated', 'Top Rated (4.6★+)'],
      ] as const
    ).forEach(([fk, fl]) => {
      const fb = mk('button', 'ddg-mini-tab' + (pf === fk ? ' active' : ''), fl);
      fb.onclick = () => navPage(1, fk);
      fRow.appendChild(fb);
    });
    bar.appendChild(fRow);
    body.appendChild(bar);

    const sGrid = mk('div', 'ddg-shop-grid');
    resPage.items.forEach((p) => {
      const card = mk('div', 'ddg-shop-card');
      const im = mk('img');
      im.src = p.thumb;
      im.alt = p.title;
      im.loading = 'lazy';
      im.referrerPolicy = 'no-referrer';
      const bd = mk('div', 'ddg-shop-body');
      bd.append(
        mk('div', 'ddg-shop-price', p.priceLabel),
        mk('div', 'ddg-shop-title', p.title),
        mk('div', 'ddg-shop-meta', `★ ${p.rating} (${p.reviews.toLocaleString()}) · ${p.merchant}`),
        mk('div', 'ddg-shop-ship', p.shipping)
      );
      card.append(im, bd);
      card.onclick = () => ddgNav(p.url);
      sGrid.appendChild(card);
    });
    body.appendChild(sGrid);
    body.appendChild(buildPaginationBar(page, resPage.totalPages, (np) => navPage(np)));
    return;
  }

  if (cat === 'books') {
    const resPage = getBooksSciencePage(searchTopic, page, cached.books);
    body.appendChild(mk('div', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} books, scholarly works & encyclopedias · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));
    resPage.items.forEach((b) => {
      const c = mk('div', 'ddg-res-card');
      const dom = mk('div', 'ddg-res-domain');
      dom.append(
        mk('span', 'ddg-res-fav', b.source[0]?.toUpperCase() || 'B'),
        document.createTextNode(`${b.source} · ${b.author} · ${b.year}${b.cites > 0 ? ` · ${b.cites.toLocaleString()} citations` : ''}`)
      );
      const a = mk('a', 'ddg-res-title', b.title);
      a.onclick = () => ddgNav(b.url);
      const acts = mk('div');
      acts.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;';
      const eduB = mk('button', 'btn', '🎓 Use in EDU Studio');
      eduB.style.cssText = 'padding:3px 9px;font-size:11px;';
      eduB.onclick = () =>
        eduImportWebSource({
          topic: b.title,
          title: b.title,
          url: b.url,
          snippet: b.abstract,
          kind: b.kind === 'paper' ? 'Research' : 'Book',
        });
      acts.appendChild(eduB);
      c.append(dom, a, mk('div', 'ddg-snippet', b.abstract), acts);
      body.appendChild(c);
    });
    body.appendChild(buildPaginationBar(page, resPage.totalPages, (np) => navPage(np)));
    return;
  }

  if (cat === 'forums') {
    const resPage = getForumsPodcastsPage(searchTopic, page, cached.forums, cached.podcasts);
    body.appendChild(mk('div', 'ddg-count-meta', `About ${resPage.totalCount.toLocaleString()} discussions, Q&A & podcasts · Page ${page.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`));
    resPage.items.forEach((f) => {
      const c = mk('div', 'ddg-res-card');
      const dom = mk('div', 'ddg-res-domain');
      dom.append(
        mk('span', 'ddg-res-fav', f.kind === 'podcast' ? '🎙' : '💬'),
        document.createTextNode(`${f.community} · ${f.duration || `${f.score.toLocaleString()} votes · ${f.comments} replies`}`)
      );
      const a = mk('a', 'ddg-res-title', f.title);
      a.onclick = () => ddgNav(f.url);
      c.append(dom, a, mk('div', 'ddg-snippet', f.snippet));
      if (f.kind === 'podcast') {
        const playRow = mk('div');
        playRow.style.cssText = 'display:flex;gap:8px;margin-top:8px;';
        const pBtn = mk('button', 'btn btn-accent', '▶ Preview Audio Chime');
        pBtn.style.cssText = 'padding:3px 10px;font-size:11px;';
        pBtn.onclick = () => {
          playArcadeTone(523, 0.14, 'triangle');
          toast('Podcast Preview', f.title, '🎙️');
        };
        const openB = mk('button', 'btn', 'Open Podcast Page');
        openB.style.cssText = 'padding:3px 10px;font-size:11px;';
        openB.onclick = () => ddgNav(f.url);
        playRow.append(pBtn, openB);
        c.appendChild(playRow);
      }
      body.appendChild(c);
    });
    body.appendChild(buildPaginationBar(page, resPage.totalPages, (np) => navPage(np)));
    return;
  }

  if (cat === 'maps') {
    const mc = mk('div', 'ddg-res-card');
    mc.style.cssText = 'padding:0;overflow:hidden;height:420px;';
    const mf = mk('iframe');
    mf.style.cssText = 'width:100%;height:100%;border:none;';
    mf.src = 'https://www.openstreetmap.org/export/embed.html?bbox=-122.52,37.70,-122.35,37.82&layer=mapnik';
    mc.appendChild(mf);
    body.appendChild(mc);
    fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchTopic)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.[0]) {
          const lat = parseFloat(d[0].lat);
          const lon = parseFloat(d[0].lon);
          mf.src = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.08},${lat - 0.06},${lon + 0.08},${lat + 0.06}&layer=mapnik&marker=${lat},${lon}`;
        }
      })
      .catch(() => {});
    return;
  }

  if (cat === 'code') {
    if (!cached.code.length) {
      body.appendChild(mk('div', 'ddg-res-card', 'No repositories matched directly on GitHub for this query.'));
      return;
    }
    cached.code.forEach((g) => {
      const c = mk('div', 'ddg-res-card');
      const a = mk('a', 'ddg-res-title', '🐙 ' + g.fullName);
      a.onclick = () => ddgNav(g.url);
      c.append(
        mk('div', 'ddg-res-domain', `★ ${(g.stars || 0).toLocaleString()} · ${g.language || 'Code'}`),
        a,
        mk('div', 'ddg-snippet', g.description || '')
      );
      body.appendChild(c);
    });
    return;
  }

  // ALL TAB: Like Google — AI Overview at top, then 1,240,000+ Web Links, Images/News/More strips, Knowledge Panel & Pagination
  const webPage = getWebResultsPage(searchTopic, page, cached.web);
  const imgPage1 = getImageResultsPage(searchTopic, 1, cached.images);
  const newsPage1 = getNewsResultsPage(searchTopic, 1, cached.news);

  const statsLine = mk(
    'div',
    'ddg-count-meta',
    `About ${webPage.totalCount.toLocaleString()} results (${elapsedSec}s) · 128K+ images · 114K+ news · Page ${page.toLocaleString()} of ${webPage.totalPages.toLocaleString()}`
  );
  body.appendChild(statsLine);

  // Google-style AI Overview right at the top on Page 1
  if (page === 1 && t) {
    const contextBlob = [wiki?.extract || '', cached.instant?.abstract || ''].filter(Boolean).join('\n');
    const aiCard = ddgBuildAIAssistCard(t, q, contextBlob);
    body.appendChild(aiCard);
  }

  const two = mk('div', 'ddg-2col');
  const left = mk('div');
  const right = mk('div');

  const renderWebCard = (item: (typeof webPage.items)[number]) => {
    const card = mk('div', 'ddg-res-card');
    const dom = mk('div', 'ddg-res-domain');
    dom.append(
      mk('span', 'ddg-res-fav', (item.domain[0] || 'W').toUpperCase()),
      document.createTextNode(`${item.domain} · ${item.source}`)
    );
    const a = mk('a', 'ddg-res-title', item.title);
    a.onclick = () => ddgNav(item.url);
    const acts = mk('div');
    acts.style.cssText = 'display:flex;gap:6px;margin-top:7px;flex-wrap:wrap;';
    const openB = mk('button', 'btn', '🌐 Open in Tab');
    openB.style.cssText = 'padding:2px 8px;font-size:10.5px;';
    openB.onclick = () => ddgNav(item.url);
    const rdB = mk('button', 'btn', '📖 Reader');
    rdB.style.cssText = 'padding:2px 8px;font-size:10.5px;';
    rdB.onclick = () => void ddgOpenReader(item.url);
    acts.append(openB, rdB);
    card.append(dom, a, mk('div', 'ddg-snippet', item.snippet), acts);
    return card;
  };

  webPage.items.slice(0, 4).forEach((it) => left.appendChild(renderWebCard(it)));

  if (page === 1) {
    const imgSecHdr = mk('div', 'ddg-inline-sec-hdr');
    imgSecHdr.append(mk('span', '', `Images for "${searchTopic}"`));
    const allImgB = mk('button', 'ddg-link-btn', 'See all 128,000+ images →');
    allImgB.onclick = () => ddgNav(`ddg://search?q=${encodeURIComponent(q)}&cat=images`);
    imgSecHdr.appendChild(allImgB);
    left.appendChild(imgSecHdr);

    const strip = mk('div', 'ddg-img-strip');
    imgPage1.items.slice(0, 6).forEach((p) => {
      const th = mk('div', 'ddg-img-thumb');
      const im = mk('img');
      im.src = p.thumb;
      im.alt = p.title;
      im.loading = 'lazy';
      im.referrerPolicy = 'no-referrer';
      im.onerror = () => {
        im.src = makeFallbackSvgData(p.title, '#1e293b', '#de5833');
      };
      th.append(im, mk('span', '', p.title));
      th.onclick = () => ddgLightbox(p.url, `${p.title} (${p.source})`, p.sourceUrl);
      strip.appendChild(th);
    });
    left.appendChild(strip);
  }

  webPage.items.slice(4, 9).forEach((it) => left.appendChild(renderWebCard(it)));

  if (page === 1 && newsPage1.items.length) {
    const newsHdr = mk('div', 'ddg-inline-sec-hdr');
    newsHdr.append(mk('span', '', `Top News & Discussions`));
    const allNewsB = mk('button', 'ddg-link-btn', 'See all 114,000+ news →');
    allNewsB.onclick = () => ddgNav(`ddg://search?q=${encodeURIComponent(q)}&cat=news`);
    newsHdr.appendChild(allNewsB);
    left.appendChild(newsHdr);

    const newsStrip = mk('div', 'ddg-more-grid');
    newsPage1.items.slice(0, 3).forEach((n) => {
      const nc = mk('div', 'ddg-more-card');
      nc.append(
        mk('div', 'ddg-more-kicker', `${n.publisher} · ${n.timeAgo}`),
        mk('div', 'ddg-more-title', n.title)
      );
      nc.onclick = () => ddgNav(n.url);
      newsStrip.appendChild(nc);
    });
    left.appendChild(newsStrip);
  }

  webPage.items.slice(9).forEach((it) => left.appendChild(renderWebCard(it)));

  if (page === 1) {
    const vidPage1 = getVideoResultsPage(searchTopic, 1, cached.videos, 'all');
    const vidHdr = mk('div', 'ddg-inline-sec-hdr');
    vidHdr.append(mk('span', '', `YouTube Videos for "${searchTopic}"`));
    const vidActs = mk('div');
    vidActs.style.cssText = 'display:flex;gap:12px;align-items:center;';
    const allVidB = mk('button', 'ddg-link-btn', 'See all 10,000,000,000+ videos →');
    allVidB.onclick = () => ddgNav(`ddg://search?q=${encodeURIComponent(q)}&cat=videos`);
    const allShB = mk('button', 'ddg-link-btn', 'Watch 5,000,000,000 Shorts →');
    allShB.onclick = () => ddgNav('ddg://shorts');
    vidActs.append(allVidB, allShB);
    vidHdr.appendChild(vidActs);
    left.appendChild(vidHdr);

    const vidStrip = mk('div', 'ddg-more-grid');
    vidPage1.items.slice(0, 4).forEach((v) => {
      const vc = mk('div', 'ddg-more-card');
      vc.append(
        mk('div', 'ddg-more-kicker', `${v.channel} · ${v.duration} · ${v.viewsLabel}`),
        mk('div', 'ddg-more-title', v.title)
      );
      vc.onclick = () => ddgOpenVideoPlayer(v);
      vidStrip.appendChild(vc);
    });
    left.appendChild(vidStrip);
  }

  // "More Things" vertical jump strip
  const moreHdr = mk('div', 'ddg-inline-sec-hdr');
  moreHdr.append(mk('span', '', 'Explore More Things'));
  left.appendChild(moreHdr);
  const moreGrid = mk('div', 'ddg-more-grid');
  (
    [
      [`ddg://search?q=${encodeURIComponent(q)}&cat=videos`, '10,000,000,000+ YouTube Videos', 'All topics · 40% of YouTube indexed'],
      ['ddg://shorts', '5,000,000,000+ YT Shorts', 'Swipe vertical 9:16 Shorts feed'],
      [`ddg://search?q=${encodeURIComponent(q)}&cat=shopping`, '84,000+ Shopping', 'Compare prices & ratings'],
      [`ddg://search?q=${encodeURIComponent(q)}&cat=books`, '96,000+ Books & Science', 'Research papers & archives'],
      [`ddg://search?q=${encodeURIComponent(q)}&cat=forums`, '92,000+ Forums & Podcasts', 'Community Q&A & audio'],
    ] as const
  ).forEach(([targetUrl, title, sub]) => {
    const mc = mk('div', 'ddg-more-card');
    mc.append(mk('div', 'ddg-more-title', title), mk('div', 'ddg-more-kicker', sub));
    mc.onclick = () => ddgNav(targetUrl);
    moreGrid.appendChild(mc);
  });
  left.appendChild(moreGrid);

  left.appendChild(buildPaginationBar(page, webPage.totalPages, (np) => navPage(np)));

  // Right Knowledge Panel
  const kg = mk('div', 'ddg-kg');
  const kgImg = mk('img');
  kgImg.src =
    (wiki?.thumbnail?.source && safeUrl(wiki.thumbnail.source)) ||
    (cached.instant?.image && safeUrl(cached.instant.image)) ||
    imgPage1.items[0]?.thumb ||
    makeFallbackSvgData(searchTopic, '#1e293b', '#0a84ff');
  kgImg.alt = wiki?.title || searchTopic;
  kgImg.referrerPolicy = 'no-referrer';
  kgImg.onerror = () => {
    kgImg.src = makeFallbackSvgData(wiki?.title || searchTopic, '#1e293b', '#0a84ff');
  };
  const kgB = mk('div', 'ddg-kg-body');
  kgB.append(
    mk('h3', '', wiki?.title || cached.instant?.heading || searchTopic),
    mk('div', '', wiki?.description || cached.instant?.source || 'Web & Encyclopedia Overview')
  );
  if (wiki?.extract || cached.instant?.abstract) {
    const ex = (wiki?.extract || cached.instant?.abstract || '').slice(0, 220);
    const exEl = mk('div', 'ddg-snippet', ex + (ex.length >= 220 ? '…' : ''));
    exEl.style.marginTop = '8px';
    kgB.appendChild(exEl);
  }
  const facts = mk('div', 'ddg-kg-facts');
  facts.innerHTML = `<div><b>Web Links:</b> ${INDEX_COUNTS.web.toLocaleString()}+</div><div><b>YouTube:</b> ${INDEX_COUNTS.videos.toLocaleString()}+ Videos · ${INDEX_COUNTS.shorts.toLocaleString()} Shorts</div><div><b>Images & News:</b> ${INDEX_COUNTS.images.toLocaleString()}+ · ${INDEX_COUNTS.news.toLocaleString()}+</div>`;
  kgB.appendChild(facts);
  if (wiki?.content_urls?.desktop?.page || cached.instant?.url) {
    const visitKg = mk('button', 'btn btn-accent', 'Open Reference Page →');
    visitKg.style.cssText = 'margin-top:9px;width:100%;font-size:11.5px;padding:5px 10px;';
    visitKg.onclick = () => ddgNav(wiki?.content_urls?.desktop?.page || cached.instant?.url || '');
    kgB.appendChild(visitKg);
  }
  kg.append(kgImg, kgB);
  right.appendChild(kg);

  two.append(left, right);
  body.appendChild(two);
}

function ddgBuildAIAssistCard(tab: DDGTab, q: string, contextText: string): HTMLElement {
  if (!tab.aiMemory) tab.aiMemory = createEmptyConvMemory();
  if (!tab.aiAssistCards) tab.aiAssistCards = {};
  const qKey = String(q || '').trim().toLowerCase();
  const cleanTopicLabel = extractWebTopic(normalizeQuestionTypos(q)) || normalizeQuestionTypos(q);
  const card = mk('div', 'ddg-ai-card');
  const hdr = mk('div', 'ddg-ai-hdr');
  const badge = mk('div', 'ddg-ai-badge');
  badge.innerHTML = '✨ <span>DuckDuckGo AI Assist</span>';
  const statusPill = mk('span', 'ddg-status-pill', `Scanning (${ddgDepthLabel()})…`);
  const memPill = mk('button', 'ddg-mem-pill', '🧠 0 msgs');
  memPill.title = 'Click to inspect what this tab remembers';
  const memDrawer = mk('div', 'ddg-mem-drawer ddg-ai-body');
  memPill.onclick = () => {
    const opening = !memDrawer.classList.contains('open');
    if (opening) {
      memDrawer.innerHTML = '';
      memDrawer.appendChild(
        renderSafeMarkdown(describeConvMemoryUI(tab.aiMemory, (tab.aiThread || []).filter((m) => !m.pending).length))
      );
    }
    memDrawer.classList.toggle('open', opening);
  };
  const acts = mk('div', 'ddg-ai-badge');
  acts.append(memPill, statusPill);
  hdr.append(badge, acts);
  card.append(hdr, memDrawer);

  const refreshMemPill = () => {
    const fc = convMemoryCount(tab.aiMemory);
    const msgs = (tab.aiThread || []).filter((m) => !m.pending).length;
    memPill.textContent = `🧠 ${msgs} msg${msgs === 1 ? '' : 's'}${fc ? ` · ${fc}★` : ''}`;
    if (memDrawer.classList.contains('open')) {
      memDrawer.innerHTML = '';
      memDrawer.appendChild(renderSafeMarkdown(describeConvMemoryUI(tab.aiMemory, msgs)));
    }
  };

  const warnSlot = mk('div');
  const statsSlot = mk('div');
  const ansBox = mk('div', 'ddg-ai-body');
  const recheckSlot = mk('div');
  const citeRow = mk('div', 'ddg-cite-row');
  card.append(warnSlot, statsSlot, ansBox, recheckSlot, citeRow);

  const actionRow = mk('div', 'ddg-ai-actions');
  const cpBtn = mk('button', 'btn', 'Copy');
  const noteBtn = mk('button', 'btn', 'Save to Notes');
  const simpBtn = mk('button', 'btn', 'Simpler');
  const eduBtn = mk('button', 'btn', '🎓 Send to EDU');
  const chatBtn = mk('button', 'btn', 'Open Chat ↗');
  [cpBtn, noteBtn, simpBtn, eduBtn, chatBtn].forEach((b) => {
    b.style.cssText = 'padding:3px 9px;font-size:11px;';
    actionRow.appendChild(b);
  });
  card.appendChild(actionRow);

  const threadBox = mk('div');
  threadBox.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
  card.appendChild(threadBox);
  const chips = mk('div', 'ddg-fu-chips');
  ['So which one?', 'Key facts', 'Explain simply', `Quiz me on ${cleanTopicLabel.slice(0, 26)}`, 'What do you remember?'].forEach(
    (cText) => {
      const ch = mk('button', 'ddg-fu-chip', cText);
      ch.onclick = () => void sendFollowUp(cText);
      chips.appendChild(ch);
    }
  );
  card.appendChild(chips);

  const fuRow = mk('div', 'ddg-fu-row');
  const fuIn = mk('input');
  fuIn.placeholder = 'Ask a follow-up (e.g. "so which one", "why?", "number 2")…';
  const fuBtn = mk('button', 'btn btn-ddg', 'Ask ↵');
  fuBtn.style.borderRadius = '99px';
  fuIn.onkeydown = (e) => {
    if (e.key === 'Enter') void sendFollowUp(fuIn.value);
  };
  fuBtn.onclick = () => void sendFollowUp(fuIn.value);
  fuRow.append(fuIn, fuBtn);
  card.append(createInlineLevelBar({ compact: true, focusInput: fuIn, labelText: 'Level:' }), fuRow);

  let latestText = '';
  cpBtn.onclick = () => {
    copyText(latestText);
    toast('Copied', 'AI response copied', '📋');
  };
  noteBtn.onclick = () => saveAIToNotes(cleanTopicLabel, latestText);
  simpBtn.onclick = () => void sendFollowUp('Explain simpler');
  eduBtn.onclick = () => eduImportDraft({ topic: cleanTopicLabel, draft: latestText, step: 'cleaner' });
  chatBtn.onclick = () => ddgNav('ddg://ai');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const drawFollowUpItem = (fItem: any, chosenDepth: string) => {
    const uTurn = mk('div', 'ddg-ai-turn user', fItem.user);
    const aTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
    if (fItem.warnUnchecked) aTurn.appendChild(ddgBuildQuickWarningBanner((nextD) => void sendFollowUp(fItem.user, nextD)));
    const fuBar = ddgBuildTelemetryBar(fItem.stats);
    if (fuBar) aTurn.appendChild(fuBar);
    aTurn.appendChild(renderSafeMarkdown(fItem.reply || 'Done.'));
    if (fItem.engineLabel) aTurn.appendChild(mk('div', 'ddg-engine-tag', fItem.engineLabel));
    aTurn.appendChild(
      ddgBuildRecheckBar(fItem.depthKey || chosenDepth, (nextD) => {
        settings.aiDepth = nextD;
        osHooks.applySettings?.();
        syncAllInlineLevelBars();
        void sendFollowUp(fItem.user, nextD);
      })
    );
    if (fItem.sources?.length) {
      const sRow = mk('div', 'ddg-cite-row');
      ddgAppendSources(sRow, fItem.sources);
      aTurn.appendChild(sRow);
    }
    threadBox.append(uTurn, aTurn);
  };

  let activePrimaryLounge: BuildLoungeController | null = null;
  let activePrimaryWaitPanel: ResponseWaitPanelController | null = null;

  card.addEventListener('ddg-code-update', (ev: Event) => {
    const detail = (ev as CustomEvent<{ prompt?: string; code?: string }>).detail;
    if (!detail?.prompt) return;
    if (!tab.aiMemory) tab.aiMemory = createEmptyConvMemory();
    if (detail.code) {
      tab.aiMemory.lastCode = detail.code.slice(0, MAX_STORED_CODE_CHARS);
      tab.aiMemory.lastCodeLang = 'html';
    }
    void sendFollowUp(detail.prompt, null, undefined, detail.code);
  });

  async function executePrimaryImage(sel: ImageStudioSelection): Promise<void> {
    activePrimaryLounge?.destroy();
    activePrimaryLounge = null;
    const tierCfg = IMAGE_TIER_CONFIG[sel.mode];
    const isGif = sel.outputKind === 'gif';
    const gifCfg = GIF_TIER_CONFIG[sel.gifTier || 'fast'];
    const gifLabelText =
      isGif && sel.gifTier === 'big'
        ? `${gifCfg.label} (${(sel.gifBigRes || '4k').toUpperCase()})`
        : gifCfg.label;
    activePrimaryLounge = createBuildLounge({
      tierId: isGif && sel.gifTier === 'big' ? 'openworld' : isGif && sel.gifTier === 'hd' ? 'deep' : 'quick',
      customConfig: isGif
        ? {
            badge: gifCfg.badge,
            label: gifLabelText,
            usesArcadeLounge: gifCfg.usesArcadeLounge,
            autoOpenArcade: gifCfg.autoOpenArcade,
            readyLabel: gifCfg.readyLabel,
          }
        : {
            badge: tierCfg.badge,
            label: tierCfg.label,
            usesArcadeLounge: tierCfg.usesArcadeLounge,
            autoOpenArcade: tierCfg.autoOpenArcade,
            readyLabel: tierCfg.id === 'compare' ? '2 variations ready!' : tierCfg.id === 'ultra' ? 'Masterpiece ready!' : 'Draft ready!',
          },
    });
    warnSlot.innerHTML = '';
    statsSlot.innerHTML = '';
    recheckSlot.innerHTML = '';
    citeRow.innerHTML = '';
    ansBox.innerHTML = '';
    ansBox.appendChild(activePrimaryLounge.element);
    statusPill.textContent = isGif ? gifCfg.badge : tierCfg.badge;
    statusPill.classList.remove('warn');

    const renderPrimaryImg = (imgRes: Awaited<ReturnType<typeof runImageStudioGeneration>>) => {
      if (!card.isConnected) {
        activePrimaryLounge?.destroy();
        activePrimaryLounge = null;
        return;
      }
      activePrimaryLounge?.destroy();
      activePrimaryLounge = null;
      statusPill.textContent = imgRes.engineLabel;
      const modelMsg: ChatMessage = {
        role: 'model',
        text: `Generated ${isGif ? 'GIF ' : ''}**${imgRes.meta.width} × ${imgRes.meta.height}** (${imgRes.meta.aspectRatio})`,
        topic: cleanTopicLabel,
        engineLabel: imgRes.engineLabel,
        queryForDepth: q,
        imageTier: sel.mode,
        images: imgRes.images,
        imageMeta: imgRes.meta,
        selectedImageIdx: imgRes.images.length > 1 ? 0 : undefined,
      };
      ansBox.innerHTML = '';
      ansBox.appendChild(
        renderImageResultBlock(modelMsg, {
          onSelectCompare: (idx) => {
            modelMsg.selectedImageIdx = idx;
            saveDDGSession();
            renderPrimaryImg(imgRes);
          },
          onRerun: () => void executePrimary(settings.aiDepth, undefined, true),
        })
      );
      if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
      tab.aiThread.push({ role: 'user', text: q, topic: cleanTopicLabel }, modelMsg);
      refreshMemPill();
      saveDDGSession();
      ddgRenderChrome();
    };

    try {
      const imgRes = await runImageStudioGeneration(q, sel, {
        onPercent: (pct, st) => activePrimaryLounge?.setProgress(pct, st),
      });
      if (activePrimaryLounge && activePrimaryLounge.hasUserInteracted()) {
        statusPill.textContent = '✓ Ready (Play Game)';
        activePrimaryLounge.markReady(() => renderPrimaryImg(imgRes));
      } else {
        renderPrimaryImg(imgRes);
      }
    } catch (e: unknown) {
      activePrimaryLounge?.destroy();
      activePrimaryLounge = null;
      statusPill.textContent = 'Image Error';
      statusPill.classList.add('warn');
      ansBox.innerHTML = '';
      ansBox.appendChild(renderSafeMarkdown(`Could not generate image: ${e instanceof Error ? e.message : 'Network error'}`));
      const retry = mk('button', 'btn btn-accent', '↻ Retry Image');
      retry.type = 'button';
      retry.style.marginTop = '6px';
      retry.onclick = () => void executePrimaryImage(sel);
      ansBox.appendChild(retry);
    }
  }

  async function executePrimaryVideo(sel: VideoStudioSelection): Promise<void> {
    activePrimaryLounge?.destroy();
    activePrimaryLounge = null;
    const vidCfg = VIDEO_TIER_CONFIG[sel.videoTier];
    const vidLabelText =
      sel.videoTier === 'big'
        ? `${vidCfg.label} (${(sel.videoBigRes || '4k').toUpperCase()})`
        : vidCfg.label;
    activePrimaryLounge = createBuildLounge({
      tierId: sel.videoTier === 'big' ? 'openworld' : sel.videoTier === 'hd' ? 'deep' : 'quick',
      customConfig: {
        badge: vidCfg.badge,
        label: vidLabelText,
        usesArcadeLounge: vidCfg.usesArcadeLounge,
        autoOpenArcade: vidCfg.autoOpenArcade,
        readyLabel: vidCfg.readyLabel,
      },
    });
    const researchPanel = createVideoResearchPanel({ compact: false });
    const skipResearchCtrl = new AbortController();
    researchPanel.setSkipHandler(() => skipResearchCtrl.abort());
    const loungeTrack = activePrimaryLounge.element.querySelector('.lounge-track');
    if (loungeTrack && loungeTrack.parentElement) {
      loungeTrack.after(researchPanel.element);
    } else {
      activePrimaryLounge.element.appendChild(researchPanel.element);
    }
    warnSlot.innerHTML = '';
    statsSlot.innerHTML = '';
    recheckSlot.innerHTML = '';
    citeRow.innerHTML = '';
    ansBox.innerHTML = '';
    ansBox.appendChild(activePrimaryLounge.element);
    statusPill.textContent = vidCfg.badge;
    statusPill.classList.remove('warn');

    const renderPrimaryVid = (vidRes: Awaited<ReturnType<typeof runVideoStudioGeneration>>) => {
      if (!card.isConnected) {
        activePrimaryLounge?.destroy();
        activePrimaryLounge = null;
        return;
      }
      activePrimaryLounge?.destroy();
      activePrimaryLounge = null;
      statusPill.textContent = vidRes.engineLabel;
      const modelMsg: ChatMessage = {
        role: 'model',
        text: `Directed video **${vidRes.meta.title}** (${vidRes.meta.resLabel}, ${vidRes.meta.durationSec}s)`,
        topic: cleanTopicLabel,
        engineLabel: vidRes.engineLabel,
        queryForDepth: q,
        videoMeta: vidRes.meta,
      };
      ansBox.innerHTML = '';
      ansBox.appendChild(
        renderVideoResultBlock(modelMsg, {
          onRerun: () => void executePrimary(settings.aiDepth, undefined, false, undefined, true),
          onOpenSource: (url) => ddgNav(url),
        })
      );
      if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
      tab.aiThread.push({ role: 'user', text: q, topic: cleanTopicLabel }, modelMsg);
      refreshMemPill();
      saveDDGSession();
      ddgRenderChrome();
    };

    try {
      const vidRes = await runVideoStudioGeneration(q, sel, {
        onPercent: (pct, st) => activePrimaryLounge?.setProgress(pct, st),
        onResearchEvent: (evt) => researchPanel.update(evt),
        onResearchComplete: (meta) => researchPanel.markDone(meta),
        skipResearchSignal: skipResearchCtrl.signal,
        targetResearchPages: 100,
      });
      if (activePrimaryLounge && activePrimaryLounge.hasUserInteracted()) {
        statusPill.textContent = '✓ Ready (Play Game)';
        activePrimaryLounge.markReady(() => renderPrimaryVid(vidRes));
      } else {
        renderPrimaryVid(vidRes);
      }
    } catch (e: unknown) {
      activePrimaryLounge?.destroy();
      activePrimaryLounge = null;
      statusPill.textContent = 'Video Error';
      statusPill.classList.add('warn');
      ansBox.innerHTML = '';
      ansBox.appendChild(renderSafeMarkdown(`Could not generate video: ${e instanceof Error ? e.message : 'Network error'}`));
      const retry = mk('button', 'btn btn-accent', '↻ Retry Video');
      retry.type = 'button';
      retry.style.marginTop = '6px';
      retry.onclick = () => void executePrimaryVideo(sel);
      ansBox.appendChild(retry);
    }
  }

  async function executePrimaryAudio(sel: AudioStudioSelection): Promise<void> {
    activePrimaryLounge?.destroy();
    activePrimaryLounge = null;
    const audCfg = AUDIO_TIER_CONFIG[sel.audioTier];
    warnSlot.innerHTML = '';
    statsSlot.innerHTML = '';
    recheckSlot.innerHTML = '';
    citeRow.innerHTML = '';
    ansBox.innerHTML = '';
    const progNote = mk('div', 'ddg-progress-note', `Composing ${audCfg.label} (${audCfg.qualityLabel})…`);
    ansBox.append(progNote, mk('div', 'skel'));
    statusPill.textContent = audCfg.badge;
    statusPill.classList.remove('warn');
    try {
      const meta = await runAudioStudioGeneration(q, sel, {
        onProgress: (stage, pct) => {
          progNote.textContent = `${stage} (${pct}%)`;
        },
      });
      if (!card.isConnected) return;
      statusPill.textContent = `${audCfg.label} · ${formatAudioDuration(meta.durationSec)}`;
      const modelMsg: ChatMessage = {
        role: 'model',
        text: `Composed audio **${meta.title}** (${meta.qualityLabel}, ${formatAudioDuration(meta.durationSec)})`,
        topic: cleanTopicLabel,
        engineLabel: `DDG Audio 27 · ${audCfg.label} (${meta.qualityLabel})`,
        queryForDepth: q,
        audioMeta: meta,
      };
      ansBox.innerHTML = '';
      ansBox.appendChild(
        renderAudioResultBlock(modelMsg, {
          onRerun: () => void executePrimary(settings.aiDepth, undefined, false, undefined, false, true),
        })
      );
      if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
      tab.aiThread.push({ role: 'user', text: q, topic: cleanTopicLabel }, modelMsg);
      refreshMemPill();
      saveDDGSession();
      ddgRenderChrome();
    } catch (e: unknown) {
      statusPill.textContent = 'Audio Error';
      statusPill.classList.add('warn');
      ansBox.innerHTML = '';
      ansBox.appendChild(renderSafeMarkdown(`Could not generate audio: ${e instanceof Error ? e.message : 'Error'}`));
      const retry = mk('button', 'btn btn-accent', '↻ Retry Audio');
      retry.type = 'button';
      retry.style.marginTop = '6px';
      retry.onclick = () => void executePrimaryAudio(sel);
      ansBox.appendChild(retry);
    }
  }

  async function executePrimary(
    depthKey: string,
    forcedTier?: CoderTierId,
    forceImageChooser = false,
    forcedEngineXTier?: EngineXTierId,
    forceVideoChooser = false,
    forceAudioChooser = false
  ): Promise<void> {
    const chosen = normalizeDepthKey(depthKey);
    if (
      !forcedTier &&
      !forcedEngineXTier &&
      !forceImageChooser &&
      !forceVideoChooser &&
      !forceAudioChooser &&
      isUltraModelSelected()
    ) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = '2.4 Ultra Ready';
      statusPill.classList.remove('warn');
      const note = mk('p', '', `Run a full 60-database sweep for "${q}" with Model 2.4 Ultra.`);
      note.style.cssText = 'margin:0 0 10px;font-size:13px;color:var(--text-secondary);';
      const launchBtn = mk('button', 'btn btn-ddg', 'Open 2.4 Ultra Sweep') as HTMLButtonElement;
      launchBtn.type = 'button';
      launchBtn.onclick = () =>
        ddgNav(`ddg://search?cat=ultra&q=${encodeURIComponent(q)}&depth=${encodeURIComponent(getSavedUltraDepth())}`);
      ansBox.append(note, launchBtn);
      return;
    }
    if (
      forceAudioChooser ||
      (!forcedTier &&
        !forcedEngineXTier &&
        !forceImageChooser &&
        !forceVideoChooser &&
        (isAudioModelSelected() ||
          (!isVideoModelSelected() &&
            !isImageModelSelected() &&
            !isCodingModelSelected() &&
            !isEngineXModelSelected() &&
            shouldPromptAudioStudio(q))))
    ) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = 'Audio Options';
      statusPill.classList.remove('warn');
      mountAudioStudioPrompt({
        container: ansBox,
        query: q,
        onChoose: (sel) => void executePrimaryAudio(sel),
        onCancel: () => {
          ansBox.innerHTML = '';
          statusPill.textContent = 'Web Results';
          ansBox.appendChild(
            renderSafeMarkdown(
              contextText
                ? contextText.slice(0, 340) + (contextText.length > 340 ? '…' : '')
                : 'Audio generation skipped — open **AI Chat** anytime to compose 5s–2h audio.'
            )
          );
        },
      });
      return;
    }

    if (forceVideoChooser || (!forcedTier && !forcedEngineXTier && !forceImageChooser && (isVideoModelSelected() || (!isAudioModelSelected() && !isImageModelSelected() && !isCodingModelSelected() && !isEngineXModelSelected() && shouldPromptVideoStudio(q))))) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = 'Video Options';
      statusPill.classList.remove('warn');
      mountVideoStudioPrompt({
        host: ansBox,
        query: q,
        compact: false,
        onPick: (sel) => void executePrimaryVideo(sel),
        onCancel: () => {
          ansBox.innerHTML = '';
          statusPill.textContent = 'Web Results';
          ansBox.appendChild(
            renderSafeMarkdown(
              contextText
                ? contextText.slice(0, 340) + (contextText.length > 340 ? '…' : '')
                : 'Video generation skipped — open **AI Chat** anytime to direct videos.'
            )
          );
        },
      });
      return;
    }

    if (forceImageChooser || (!forcedTier && !forcedEngineXTier && !isVideoModelSelected() && !isAudioModelSelected() && shouldPromptImageStudio(q))) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = 'Image Options';
      statusPill.classList.remove('warn');
      mountImageStudioPrompt({
        host: ansBox,
        query: q,
        compact: false,
        onPick: (sel) => void executePrimaryImage(sel),
        onCancel: () => {
          ansBox.innerHTML = '';
          statusPill.textContent = 'Web Results';
          ansBox.appendChild(
            renderSafeMarkdown(
              contextText
                ? contextText.slice(0, 340) + (contextText.length > 340 ? '…' : '')
                : 'Image generation skipped — open **AI Chat** anytime to generate images.'
            )
          );
        },
      });
      return;
    }

    if (!forcedTier && !forcedEngineXTier && shouldPromptEngineXTier(q)) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = 'Engine X Build Depth';
      statusPill.classList.remove('warn');
      mountEngineXTierPrompt({
        host: ansBox,
        query: q,
        compact: false,
        onPick: (exTier) => void executePrimary(chosen, undefined, false, exTier),
        onCancel: () => {
          ansBox.innerHTML = '';
          statusPill.textContent = 'Web Results';
          ansBox.appendChild(renderSafeMarkdown('Engine X 3D build skipped — open **AI Chat** to launch anytime.'));
        },
      });
      return;
    }

    if (!forcedTier && !forcedEngineXTier && shouldPromptCoderTier(q, Boolean(tab.aiMemory?.lastCode))) {
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      citeRow.innerHTML = '';
      ansBox.innerHTML = '';
      statusPill.textContent = 'Choose Coder Setting';
      statusPill.classList.remove('warn');
      mountCoderTierPrompt({
        host: ansBox,
        query: q,
        compact: false,
        onPick: (tier) => void executePrimary(chosen, tier),
        onCancel: () => {
          ansBox.innerHTML = '';
          statusPill.textContent = 'Web Results';
          ansBox.appendChild(
            renderSafeMarkdown(
              contextText
                ? contextText.slice(0, 340) + (contextText.length > 340 ? '…' : '')
                : 'Coding build skipped — pick a level below or open **AI Chat** to start anytime.'
            )
          );
        },
      });
      return;
    }

    activePrimaryLounge?.destroy();
    activePrimaryLounge = null;
    activePrimaryWaitPanel?.destroy();
    activePrimaryWaitPanel = null;
    const coderTier = forcedTier;
    const engineXTier = forcedEngineXTier;
    const useLounge = Boolean(engineXTier || (coderTier && CODER_TIER_CONFIG[coderTier].usesArcadeLounge));
    const initialStage = `Preparing ${AI_DEPTH_CONFIG[chosen].label}…`;
    warnSlot.innerHTML = '';
    statsSlot.innerHTML = '';
    recheckSlot.innerHTML = '';
    citeRow.innerHTML = '';
    ansBox.innerHTML = '';
    if (useLounge && engineXTier) {
      const exCfg = ENGINE_X_TIER_CONFIG[engineXTier];
      activePrimaryLounge = createBuildLounge({
        tierId: engineXTier === 'slice' ? 'deep' : 'openworld',
        customConfig: {
          badge: exCfg.badge,
          label: exCfg.label,
          usesArcadeLounge: exCfg.usesArcadeLounge,
          autoOpenArcade: exCfg.autoOpenArcade,
          readyLabel: exCfg.readyLabel,
        },
      });
      ansBox.appendChild(activePrimaryLounge.element);
      statusPill.textContent = exCfg.badge;
    } else if (useLounge && coderTier) {
      activePrimaryLounge = createBuildLounge({ tierId: coderTier });
      ansBox.appendChild(activePrimaryLounge.element);
      statusPill.textContent = CODER_TIER_CONFIG[coderTier].badge;
    } else {
      activePrimaryWaitPanel = createResponseWaitPanel({ initialStage });
      ansBox.appendChild(activePrimaryWaitPanel.element);
      statusPill.textContent = 'Scanning…';
    }
    statusPill.classList.remove('warn');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const renderPayload = (res: any, isInterim = false) => {
      if (!card.isConnected) {
        activePrimaryLounge?.destroy();
        activePrimaryLounge = null;
        activePrimaryWaitPanel?.destroy();
        activePrimaryWaitPanel = null;
        return;
      }
      if (!isInterim) {
        activePrimaryLounge?.destroy();
        activePrimaryLounge = null;
        activePrimaryWaitPanel?.destroy();
        activePrimaryWaitPanel = null;
      }
      latestText = res.text || contextText?.slice(0, 260) || `Overview for ${cleanTopicLabel}.`;
      statusPill.textContent = res.engineLabel;
      statusPill.classList.toggle('warn', Boolean(res.fallbackFrom) || Boolean(res.warnUnchecked));
      warnSlot.innerHTML = '';
      statsSlot.innerHTML = '';
      recheckSlot.innerHTML = '';
      if (res.warnUnchecked) warnSlot.appendChild(ddgBuildQuickWarningBanner((nextDepth) => void executePrimary(nextDepth, coderTier)));
      const tBar = ddgBuildTelemetryBar(res.stats);
      if (tBar) statsSlot.appendChild(tBar);
      ansBox.innerHTML = '';
      ansBox.appendChild(renderSafeMarkdown(latestText));
      if (!isInterim) {
        recheckSlot.appendChild(
          ddgBuildRecheckBar(chosen, (nextDepth) => {
            settings.aiDepth = nextDepth;
            osHooks.applySettings?.();
            syncAllInlineLevelBars();
            void executePrimary(nextDepth, coderTier);
          })
        );
        tab.aiLastTopic = res.topic || cleanTopicLabel;
        if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
        const alreadyLast = tab.aiThread.length >= 2 && tab.aiThread[tab.aiThread.length - 2].text === q;
        const modelMsg: ChatMessage = {
          role: 'model',
          text: latestText,
          topic: tab.aiLastTopic,
          sources: res.sources || [],
          engineLabel: res.engineLabel,
          stats: res.stats,
          warnUnchecked: Boolean(res.warnUnchecked),
          queryForDepth: q,
          depthKey: chosen,
          coderTier,
        };
        if (alreadyLast) tab.aiThread[tab.aiThread.length - 1] = modelMsg;
        else tab.aiThread.push({ role: 'user', text: q, topic: tab.aiLastTopic }, modelMsg);
        tab.aiAssistCards[qKey] = {
          latestText,
          sources: res.sources || [],
          engineLabel: res.engineLabel,
          stats: res.stats,
          warnUnchecked: Boolean(res.warnUnchecked),
          depthKey: chosen,
          followUps: tab.aiAssistCards[qKey]?.followUps || [],
        };
        refreshMemPill();
        saveDDGSession();
        ddgRenderChrome();
      }
      ddgAppendSources(citeRow, res.sources || []);
    };

    try {
      const res = await runUnifiedAI(q, tab.aiThread || [], {
        liveContext: contextText ? `Wikipedia Summary:\n${contextText.slice(0, 500)}` : '',
        topic: tab.aiLastTopic || cleanTopicLabel,
        depth: chosen,
        coderTier,
        engineXTier,
        convMemory: tab.aiMemory,
        onProgress: (msg) => {
          activePrimaryWaitPanel?.setStage(msg);
        },
        onPercent: (pct, st) => {
          activePrimaryLounge?.setProgress(pct, st);
        },
        onInstant: (fastRes) => {
          if (!useLounge && !activePrimaryWaitPanel?.hasUserInteracted()) {
            activePrimaryWaitPanel?.destroy();
            activePrimaryWaitPanel = null;
            renderPayload(fastRes, true);
          }
        },
      });
      if (activePrimaryLounge && activePrimaryLounge.hasUserInteracted()) {
        statusPill.textContent = '✓ Ready (Waiting Lounge)';
        activePrimaryLounge.markReady(() => renderPayload(res, false));
      } else if (activePrimaryWaitPanel && activePrimaryWaitPanel.hasUserInteracted()) {
        statusPill.textContent = '✓ Ready (Shorts Open)';
        activePrimaryWaitPanel.markReady(() => renderPayload(res, false));
      } else {
        renderPayload(res, false);
      }
    } catch (e: unknown) {
      activePrimaryLounge?.destroy();
      activePrimaryLounge = null;
      activePrimaryWaitPanel?.destroy();
      activePrimaryWaitPanel = null;
      statusPill.textContent = 'Fallback';
      statusPill.classList.add('warn');
      latestText = buildSmartFallbackReply(q, e instanceof Error ? e : undefined);
      ansBox.innerHTML = '';
      ansBox.appendChild(renderSafeMarkdown(latestText));
      refreshMemPill();
      saveDDGSession();
    }
  }

  const savedCard = tab.aiAssistCards[qKey];
  if (savedCard?.latestText) {
    latestText = savedCard.latestText;
    statusPill.textContent = `${savedCard.engineLabel || 'Saved'}`;
    if (savedCard.warnUnchecked) warnSlot.appendChild(ddgBuildQuickWarningBanner((nextDepth) => void executePrimary(nextDepth)));
    const tBar = ddgBuildTelemetryBar(savedCard.stats);
    if (tBar) statsSlot.appendChild(tBar);
    ansBox.appendChild(renderSafeMarkdown(latestText));
    recheckSlot.appendChild(
      ddgBuildRecheckBar(savedCard.depthKey || settings.aiDepth, (nextDepth) => {
        settings.aiDepth = nextDepth;
        osHooks.applySettings?.();
        syncAllInlineLevelBars();
        void executePrimary(nextDepth);
      })
    );
    ddgAppendSources(citeRow, savedCard.sources || []);
    (savedCard.followUps || []).forEach((fi) => drawFollowUpItem(fi, settings.aiDepth));
    refreshMemPill();
  } else {
    void executePrimary(settings.aiDepth);
  }

  async function sendFollowUp(text: string, forcedDepth: string | null = null, forcedTier?: CoderTierId, baseCode?: string): Promise<void> {
    const fq = (text || '').trim();
    if (!fq) return;
    fuIn.value = '';
    const uTurn = mk('div', 'ddg-ai-turn user', fq);
    const aTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
    threadBox.append(uTurn, aTurn);
    const chosen = normalizeDepthKey(forcedDepth || settings.aiDepth);

    const runFollowUpImage = async (sel: ImageStudioSelection) => {
      const tierCfg = IMAGE_TIER_CONFIG[sel.mode];
      const isGif = sel.outputKind === 'gif';
      const gifCfg = GIF_TIER_CONFIG[sel.gifTier || 'fast'];
      const gifLabelText =
        isGif && sel.gifTier === 'big'
          ? `${gifCfg.label} (${(sel.gifBigRes || '4k').toUpperCase()})`
          : gifCfg.label;
      const fuLounge = createBuildLounge({
        tierId: isGif && sel.gifTier === 'big' ? 'openworld' : isGif && sel.gifTier === 'hd' ? 'deep' : 'quick',
        compact: true,
        customConfig: isGif
          ? {
              badge: gifCfg.badge,
              label: gifLabelText,
              usesArcadeLounge: gifCfg.usesArcadeLounge,
              autoOpenArcade: gifCfg.autoOpenArcade,
              readyLabel: gifCfg.readyLabel,
            }
          : {
              badge: tierCfg.badge,
              label: tierCfg.label,
              usesArcadeLounge: tierCfg.usesArcadeLounge,
              autoOpenArcade: tierCfg.autoOpenArcade,
              readyLabel: tierCfg.id === 'compare' ? '2 variations ready!' : tierCfg.id === 'ultra' ? 'Masterpiece ready!' : 'Draft ready!',
            },
      });
      aTurn.innerHTML = '';
      aTurn.appendChild(fuLounge.element);

      const renderFuImg = (imgRes: Awaited<ReturnType<typeof runImageStudioGeneration>>) => {
        fuLounge.destroy();
        const modelMsg: ChatMessage = {
          role: 'model',
          text: `Generated ${isGif ? 'GIF ' : ''}**${imgRes.meta.width} × ${imgRes.meta.height}** (${imgRes.meta.aspectRatio})`,
          topic: tab.aiLastTopic || fq,
          engineLabel: imgRes.engineLabel,
          queryForDepth: fq,
          imageTier: sel.mode,
          images: imgRes.images,
          imageMeta: imgRes.meta,
          selectedImageIdx: imgRes.images.length > 1 ? 0 : undefined,
        };
        aTurn.innerHTML = '';
        aTurn.appendChild(
          renderImageResultBlock(modelMsg, {
            compact: true,
            onSelectCompare: (idx) => {
              modelMsg.selectedImageIdx = idx;
              saveDDGSession();
              renderFuImg(imgRes);
            },
            onRerun: () => {
              mountImageStudioPrompt({
                host: aTurn,
                query: fq,
                compact: true,
                initialOutputKind: sel.outputKind === 'gif' ? 'gif' : undefined,
                initialGifTier: sel.gifTier,
                initialGifBigRes: sel.gifBigRes,
                initialGifDurationSec: sel.gifDurationSec,
                initialMode: sel.mode,
                initialResolution: sel.resolution,
                onPick: (nextSel) => void runFollowUpImage(nextSel),
              });
            },
          })
        );
        if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
        tab.aiThread.push({ role: 'user', text: fq, topic: tab.aiLastTopic }, modelMsg);
        refreshMemPill();
        saveDDGSession();
        ddgRenderChrome();
      };

      try {
        const imgRes = await runImageStudioGeneration(fq, sel, {
          onPercent: (pct, st) => fuLounge.setProgress(pct, st),
        });
        if (fuLounge.hasUserInteracted()) {
          fuLounge.markReady(() => renderFuImg(imgRes));
        } else {
          renderFuImg(imgRes);
        }
      } catch (e: unknown) {
        fuLounge.destroy();
        aTurn.innerHTML = '';
        aTurn.appendChild(renderSafeMarkdown(`Could not generate image: ${e instanceof Error ? e.message : 'Network error'}`));
        const retry = mk('button', 'btn btn-accent', '↻ Retry Image');
        retry.type = 'button';
        retry.style.marginTop = '6px';
        retry.onclick = () => void runFollowUpImage(sel);
        aTurn.appendChild(retry);
      }
    };

    const runFollowUp = async (coderTier?: CoderTierId, engineXTier?: EngineXTierId) => {
      let fuLounge: BuildLoungeController | null = null;
      let fuWaitPanel: ResponseWaitPanelController | null = null;
      const useLounge = Boolean(engineXTier || (coderTier && CODER_TIER_CONFIG[coderTier].usesArcadeLounge));
      const initialStage = `Running ${AI_DEPTH_CONFIG[chosen].label}…`;
      aTurn.innerHTML = '';
      if (useLounge && engineXTier) {
        const exCfg = ENGINE_X_TIER_CONFIG[engineXTier];
        fuLounge = createBuildLounge({
          tierId: engineXTier === 'slice' ? 'deep' : 'openworld',
          compact: true,
          customConfig: {
            badge: exCfg.badge,
            label: exCfg.label,
            usesArcadeLounge: exCfg.usesArcadeLounge,
            autoOpenArcade: exCfg.autoOpenArcade,
            readyLabel: exCfg.readyLabel,
          },
        });
        aTurn.appendChild(fuLounge.element);
      } else if (useLounge && coderTier) {
        fuLounge = createBuildLounge({ tierId: coderTier, compact: true });
        aTurn.appendChild(fuLounge.element);
      } else {
        fuWaitPanel = createResponseWaitPanel({ initialStage, compact: true });
        aTurn.appendChild(fuWaitPanel.element);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const renderFuResult = (res: any) => {
        fuLounge?.destroy();
        fuLounge = null;
        fuWaitPanel?.destroy();
        fuWaitPanel = null;
        const reply = res.text || 'Done.';
        aTurn.innerHTML = '';
        if (res.warnUnchecked) aTurn.appendChild(ddgBuildQuickWarningBanner((nextD) => void sendFollowUp(fq, nextD, coderTier)));
        const fuBar = ddgBuildTelemetryBar(res.stats);
        if (fuBar) aTurn.appendChild(fuBar);
        aTurn.appendChild(renderSafeMarkdown(reply));
        if (res.engineLabel) aTurn.appendChild(mk('div', 'ddg-engine-tag', res.engineLabel));
        aTurn.appendChild(
          ddgBuildRecheckBar(res.depthKey || chosen, (nextD) => {
            settings.aiDepth = nextD;
            osHooks.applySettings?.();
            syncAllInlineLevelBars();
            void sendFollowUp(fq, nextD, coderTier);
          })
        );
        if (res.sources?.length) {
          const sRow = mk('div', 'ddg-cite-row');
          ddgAppendSources(sRow, res.sources);
          aTurn.appendChild(sRow);
        }
        tab.aiLastTopic = res.topic || tab.aiLastTopic;
        if (!Array.isArray(tab.aiThread)) tab.aiThread = [];
        tab.aiThread.push(
          { role: 'user', text: fq, topic: tab.aiLastTopic },
          {
            role: 'model',
            text: reply,
            topic: tab.aiLastTopic,
            sources: res.sources || [],
            engineLabel: res.engineLabel,
            stats: res.stats,
            warnUnchecked: Boolean(res.warnUnchecked),
            queryForDepth: fq,
            depthKey: chosen,
            coderTier,
          }
        );
        if (!tab.aiAssistCards[qKey]) {
          tab.aiAssistCards[qKey] = {
            latestText,
            sources: [],
            engineLabel: '',
            stats: null,
            warnUnchecked: false,
            depthKey: chosen,
            followUps: [],
          };
        }
        tab.aiAssistCards[qKey].followUps.push({
          user: fq,
          reply,
          sources: res.sources || [],
          engineLabel: res.engineLabel,
          stats: res.stats,
          warnUnchecked: Boolean(res.warnUnchecked),
          depthKey: chosen,
        });
        refreshMemPill();
        saveDDGSession();
        ddgRenderChrome();
      };

      try {
        const res = await runUnifiedAI(fq, tab.aiThread || [], {
          topic: tab.aiLastTopic,
          depth: chosen,
          coderTier,
          engineXTier,
          baseCode,
          convMemory: tab.aiMemory,
          onProgress: (msg) => {
            fuWaitPanel?.setStage(msg);
          },
          onPercent: (pct, st) => {
            fuLounge?.setProgress(pct, st);
          },
        });
        if (fuLounge && fuLounge.hasUserInteracted()) {
          fuLounge.markReady(() => renderFuResult(res));
        } else if (fuWaitPanel && fuWaitPanel.hasUserInteracted()) {
          fuWaitPanel.markReady(() => renderFuResult(res));
        } else {
          renderFuResult(res);
        }
      } catch (e: unknown) {
        fuLounge?.destroy();
        fuWaitPanel?.destroy();
        aTurn.innerHTML = '';
        aTurn.appendChild(renderSafeMarkdown(buildSmartFallbackReply(fq, e instanceof Error ? e : undefined)));
      }
    };

    if (!forcedTier && !baseCode && shouldPromptImageStudio(fq)) {
      mountImageStudioPrompt({
        host: aTurn,
        query: fq,
        compact: true,
        onPick: (sel) => void runFollowUpImage(sel),
        onCancel: () => {
          uTurn.remove();
          aTurn.remove();
        },
      });
    } else if (!forcedTier && shouldPromptEngineXTier(fq)) {
      mountEngineXTierPrompt({
        host: aTurn,
        query: fq,
        compact: true,
        onPick: (exTier) => void runFollowUp(undefined, exTier),
        onCancel: () => {
          uTurn.remove();
          aTurn.remove();
        },
      });
    } else if (!forcedTier && shouldPromptCoderTier(fq, Boolean(baseCode || tab.aiMemory?.lastCode))) {
      mountCoderTierPrompt({
        host: aTurn,
        query: fq,
        compact: true,
        onPick: (tier) => void runFollowUp(tier),
        onCancel: () => {
          uTurn.remove();
          aTurn.remove();
        },
      });
    } else {
      void runFollowUp(forcedTier);
    }
  }
  return card;
}

export function ddgRenderAIChat(vp: HTMLElement, initialQ = '', requestedTab?: 'chat' | 'gaming'): void {
  const t = ddgActive();
  if (!t) return;
  if (!t.aiMemory) t.aiMemory = createEmptyConvMemory();
  if (requestedTab) t.aiWorkspaceTab = requestedTab;
  else if (!t.aiWorkspaceTab) t.aiWorkspaceTab = isGamingModelSelected() ? 'gaming' : 'chat';
  const activeWorkspaceTab: 'chat' | 'gaming' = t.aiWorkspaceTab === 'gaming' ? 'gaming' : 'chat';

  const modeLabel = () =>
    settings.aiMode === 'web'
      ? '🌐 Web AI'
      : settings.aiMode === 'gemini'
      ? '✨ Gemini'
      : serverAiState.configured
      ? '⚡ Auto (Gemini)'
      : '🌐 Auto (Web)';
  const curEntry = getModelEntry(settings.aiModel);
  const modelBtnCls = isUltraModelSelected()
    ? ' ultra'
    : isGifUltraModelSelected()
    ? ' gifultra'
    : isEngineXModelSelected()
    ? ' enginex'
    : isGamingModelSelected()
    ? ' gaming'
    : isCodingModelSelected()
    ? ' coder'
    : isImageModelSelected()
    ? ' imager'
    : isVideoModelSelected()
    ? ' video'
    : isAudioModelSelected()
    ? ' audio'
    : '';
  vp.innerHTML = `<div class="ddg-sr-wrap" style="max-width:980px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
      <div class="ddg-ai-place-tabs" role="tablist" aria-label="AI Workspace Tabs">
        <button type="button" class="ddg-ai-place-tab${activeWorkspaceTab === 'chat' ? ' active' : ''}" id="ddg-ai-tab-chat" role="tab" aria-selected="${activeWorkspaceTab === 'chat'}">✨ AI Chat</button>
        <button type="button" class="ddg-ai-place-tab gaming${activeWorkspaceTab === 'gaming' ? ' active' : ''}" id="ddg-ai-tab-gaming" role="tab" aria-selected="${activeWorkspaceTab === 'gaming'}">🎮 Gaming <span class="ddg-ai-place-sub">All Games &amp; Wikis</span></button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="ddg-chat-model-sel${modelBtnCls}" id="ddg-chat-model-btn" title="Choose AI model (Chat, Coding, Gaming, Images, Video, or Audio Models)">${esc(`${curEntry.icon} ${curEntry.shortLabel} ▾`)}</button>
        ${activeWorkspaceTab === 'chat' ? `<button class="ddg-mem-pill" id="ddg-chat-mem">🧠 Memory</button>
        <button type="button" class="btn ddg-genius-btn${settings.aiDeepThink ? ' active' : ''}" id="ddg-chat-genius" title="2-Pass Genius Verification & High Thinking">${settings.aiDeepThink ? '🧠 Genius ON' : '🧠 Genius OFF'}</button>
        <button class="btn" id="ddg-chat-depth">🔬 ${esc(ddgDepthLabel())}</button>
        <button class="btn" id="ddg-chat-mode">${esc(modeLabel())}</button>
        <button class="btn" id="ddg-chat-settings">⚙️ AI</button>
        <button class="btn" id="ddg-chat-edu">🎓 EDU</button>
        <button class="btn" id="ddg-chat-save">Save</button>
        <button class="btn" id="ddg-chat-clear">New Chat</button>` : `<button class="btn" id="ddg-chat-settings">⚙️ AI</button>`}
      </div>
    </div>
    <div id="ddg-ai-gaming-host" style="display:${activeWorkspaceTab === 'gaming' ? 'block' : 'none'};"></div>
    <div id="ddg-ai-chat-host" style="display:${activeWorkspaceTab === 'chat' ? 'block' : 'none'};">
      <div id="ddg-chat-log" style="display:flex;flex-direction:column;gap:10px;min-height:220px;"></div>
      <div id="ddg-chat-chips" class="ddg-fu-chips" style="margin-top:2px;"></div>
      <div id="ddg-chat-level-slot"></div>
      <div id="ddg-chat-ref-slot"></div>
      <div class="ddg-fu-row" style="margin-top:4px;">
        <input id="ddg-chat-in" placeholder="${isUltraModelSelected() ? 'Ask 2.4 Ultra to sweep 60 databases & write a cited report…' : isGifUltraModelSelected() ? 'Describe a 1080p looping GIF for Phone (9:16) or PC (16:9)…' : isEngineXModelSelected() ? "Describe a 3D game, open world, faction AI & storyline for DDG Engine X…" : isCodingModelSelected() ? "Ask DDG Code 27 to write, debug, or explain code (HTML runs live in ▶ Preview)…" : isImageModelSelected() ? "Describe an image or animated GIF for DDG Image 27 (e.g. 'Golden Gate Bridge at neon sunset')…" : isVideoModelSelected() ? "Describe a 5s–5m video for DDG Video 27 (e.g. '30s cyberpunk rain city short film')…" : isAudioModelSelected() ? "Describe 5s–2h audio for DDG Audio 27 (e.g. '1h warm rain & ambient piano')…" : "Ask anything — e.g. 'best video game' then 'so which one'…"}">
        <button class="btn btn-ddg" style="border-radius:99px;padding:0 16px;" id="ddg-chat-go">Send</button>
      </div>
    </div>
  </div>`;

  const tabChatBtn = document.getElementById('ddg-ai-tab-chat');
  const tabGamingBtn = document.getElementById('ddg-ai-tab-gaming');
  if (tabChatBtn) {
    tabChatBtn.onclick = () => {
      t.aiWorkspaceTab = 'chat';
      if (isGamingModelSelected()) settings.aiModel = 'gemini-helium';
      t.url = 'ddg://ai';
      t.title = 'AI Chat';
      saveDDGSession();
      ddgRenderChrome();
      ddgRenderAIChat(vp, '', 'chat');
    };
  }
  if (tabGamingBtn) {
    tabGamingBtn.onclick = () => {
      t.aiWorkspaceTab = 'gaming';
      settings.aiModel = GAMING_MODEL_ID;
      t.url = 'ddg://ai?tab=gaming';
      t.title = 'Gaming AI';
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      saveDDGSession();
      ddgRenderChrome();
      ddgRenderAIChat(vp, '', 'gaming');
    };
  }

  if (activeWorkspaceTab === 'gaming') {
    const gHost = document.getElementById('ddg-ai-gaming-host')!;
    const gModelBtn = document.getElementById('ddg-chat-model-btn') as HTMLButtonElement | null;
    if (gModelBtn) {
      gModelBtn.onclick = () => {
        openModelPickerPopover(gModelBtn, (modelId) => {
          settings.aiModel = modelId;
          osHooks.applySettings?.();
          syncAllInlineLevelBars();
          const next = getModelEntry(modelId);
          toast('AI Model', next.label, next.icon);
          if (modelId !== GAMING_MODEL_ID) {
            t.aiWorkspaceTab = 'chat';
            t.url = 'ddg://ai';
            t.title = 'AI Chat';
            saveDDGSession();
            ddgRenderChrome();
            ddgRenderAIChat(vp, '', 'chat');
          }
        });
      };
    }
    const gSetBtn = document.getElementById('ddg-chat-settings');
    if (gSetBtn) gSetBtn.onclick = () => ddgNav('ddg://settings');
    if (initialQ && t.url.includes('tab=gaming')) {
      t.url = 'ddg://ai?tab=gaming';
      saveDDGSession();
      ddgRenderChrome();
    }
    mountGamingWorkspace({
      host: gHost,
      initialQuery: initialQ,
      onOpenUrl: (u) => ddgNav(u),
    });
    return;
  }

  const log = document.getElementById('ddg-chat-log')!;
  const inp = document.getElementById('ddg-chat-in') as HTMLInputElement;
  const lvlSlot = document.getElementById('ddg-chat-level-slot')!;
  const refSlot = document.getElementById('ddg-chat-ref-slot')!;
  const chatChips = document.getElementById('ddg-chat-chips')!;
  const modelBtn = document.getElementById('ddg-chat-model-btn') as HTMLButtonElement;
  const depthBtn = document.getElementById('ddg-chat-depth')!;
  const modeBtn = document.getElementById('ddg-chat-mode')!;
  const memBtn = document.getElementById('ddg-chat-mem');

  let pendingImageRef: ImageReferencePayload | null = null;

  const renderRefStrip = () => {
    refSlot.innerHTML = '';
    if (!pendingImageRef) return;
    const strip = mk('div', 'img-ref-strip');
    const thumb = mk('img', 'img-ref-thumb');
    thumb.src = pendingImageRef.dataUrl;
    thumb.alt = pendingImageRef.label || 'Reference';
    const txt = mk('span', 'img-ref-txt', `Editing reference: ${pendingImageRef.label || 'Selected Image'}`);
    const clr = mk('button', 'btn', 'Clear');
    clr.type = 'button';
    clr.style.cssText = 'padding:2px 9px;font-size:11px;';
    clr.onclick = () => {
      pendingImageRef = null;
      renderRefStrip();
      syncModelUI();
    };
    strip.append(thumb, txt, clr);
    refSlot.appendChild(strip);
  };

  const syncModelUI = () => {
    const isUltra = isUltraModelSelected();
    const isGifUltra = isGifUltraModelSelected();
    const isEx = isEngineXModelSelected();
    const isCoder = isCodingModelSelected();
    const isImage = isImageModelSelected();
    const isVideo = isVideoModelSelected();
    const isAudio = isAudioModelSelected();
    const mEntry = getModelEntry(settings.aiModel);
    modelBtn.textContent = `${mEntry.icon} ${mEntry.shortLabel} ▾`;
    modelBtn.classList.toggle('ultra', isUltra);
    modelBtn.classList.toggle('gifultra', isGifUltra);
    modelBtn.classList.toggle('enginex', isEx);
    modelBtn.classList.toggle('coder', isCoder);
    modelBtn.classList.toggle('imager', isImage);
    modelBtn.classList.toggle('video', isVideo);
    modelBtn.classList.toggle('audio', isAudio);
    inp.placeholder = pendingImageRef
      ? isGifUltra
        ? 'Describe motion & mood to animate this reference image as a 1080p GIF…'
        : 'Describe what to change or add to the selected image…'
      : isUltra
      ? 'Ask 2.4 Ultra to sweep 60 databases & write a cited report…'
      : isGifUltra
      ? 'Describe a 1080p looping GIF for Phone (9:16) or PC (16:9)…'
      : isEx
      ? "Describe a 3D game, open world, faction AI & storyline for DDG Engine X…"
      : isCoder
      ? "Ask DDG Code 27 to write, debug, or explain code (HTML runs live in ▶ Preview)…"
      : isImage
      ? "Describe an image or animated GIF for DDG Image 27 (e.g. 'Golden Gate Bridge at neon sunset')…"
      : isVideo
      ? "Describe a 5s–5m video for DDG Video 27 (e.g. '30s cyberpunk rain city short film')…"
      : isAudio
      ? "Describe 5s–2h audio for DDG Audio 27 (e.g. '1h warm rain & ambient piano')…"
      : "Ask anything — e.g. 'best video game' then 'so which one'…";
    lvlSlot.innerHTML = '';
    if (isUltra) {
      lvlSlot.appendChild(mountUltraDepthBar({ initial: getSavedUltraDepth(), compact: false }));
    } else if (isGifUltra) {
      mountGifUltraControlStrip(lvlSlot);
    } else {
      lvlSlot.appendChild(createInlineLevelBar({ compact: false, focusInput: inp, labelText: 'Check level:' }));
    }
    chatChips.innerHTML = '';
    if (isUltra) {
      ULTRA_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip ultra', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isGifUltra) {
      GIF_ULTRA_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip gifultra', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isEx) {
      ENGINE_X_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip enginex', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isCoder) {
      CODING_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isImage) {
      IMAGE_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isVideo) {
      VIDEO_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    } else if (isAudio) {
      AUDIO_STARTER_PROMPTS.forEach((p) => {
        const b = mk('button', 'ddg-fu-chip audio', p);
        b.onclick = () => send(p);
        chatChips.appendChild(b);
      });
    }
  };
  modelBtn.onclick = () => {
    openModelPickerPopover(modelBtn, (modelId) => {
      settings.aiModel = modelId;
      osHooks.applySettings?.();
      ddgRenderChrome();
      syncAllInlineLevelBars();
      const next = getModelEntry(modelId);
      toast('AI Model', next.label, next.icon);
      if (modelId === GAMING_MODEL_ID) {
        t.aiWorkspaceTab = 'gaming';
        t.url = 'ddg://ai?tab=gaming';
        t.title = 'Gaming AI';
        saveDDGSession();
        ddgRenderChrome();
        ddgRenderAIChat(vp, '', 'gaming');
        return;
      }
      syncModelUI();
      if (!t.aiThread.length) draw();
    });
  };

  const updateMemBadge = () => {
    const msgs = (t.aiThread || []).filter((m) => !m.pending).length;
    const facts = convMemoryCount(t.aiMemory);
    if (memBtn) memBtn.textContent = `🧠 ${msgs} msg${msgs === 1 ? '' : 's'}${facts ? ` · ${facts}★` : ''}`;
  };
  if (memBtn) {
    memBtn.onclick = () => {
      const card = mk('div', 'ddg-ai-turn ddg-ai-body');
      card.appendChild(
        renderSafeMarkdown(`### 🧠 Tab Memory\n${describeConvMemoryUI(t.aiMemory, (t.aiThread || []).filter((m) => !m.pending).length)}`)
      );
      log.appendChild(card);
      card.scrollIntoView({ behavior: 'smooth', block: 'end' });
    };
  }
  // level/depth bar managed inside syncModelUI()
  document.getElementById('ddg-chat-settings')!.onclick = () => ddgNav('ddg://settings');
  const geniusBtn = document.getElementById('ddg-chat-genius');
  if (geniusBtn) {
    geniusBtn.onclick = () => {
      settings.aiDeepThink = !settings.aiDeepThink;
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      toast(
        'Genius Reasoning',
        settings.aiDeepThink ? '2-Pass Deep Verification & High Thinking ON' : 'Fast Single-Pass Mode ON',
        '🧠'
      );
    };
  }
  depthBtn.onclick = () => {
    settings.aiDepth = ASTRO_DEPTH_KEYS[(ASTRO_DEPTH_KEYS.indexOf(normalizeDepthKey(settings.aiDepth)) + 1) % ASTRO_DEPTH_KEYS.length];
    osHooks.applySettings?.();
    syncAllInlineLevelBars();
  };
  modeBtn.onclick = () => {
    const order: Array<'auto' | 'web' | 'gemini'> = ['auto', 'web', 'gemini'];
    settings.aiMode = order[(order.indexOf(settings.aiMode || 'auto') + 1) % order.length];
    osHooks.applySettings?.();
    ddgRenderChrome();
    modeBtn.textContent = modeLabel();
  };

  const activeLounges = new Map<ChatMessage, BuildLoungeController>();
  const activeWaitPanels = new Map<ChatMessage, ResponseWaitPanelController>();
  let pendingTierCancel: (() => void) | null = null;

  const activateEditReference = async (item: GeneratedImageItem) => {
    pendingImageRef = await snapshotImageItemToPng(item);
    if (!isImageModelSelected()) {
      settings.aiModel = IMAGE_MODEL_ID;
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      ddgRenderChrome();
    }
    renderRefStrip();
    syncModelUI();
    inp.focus();
    toast('Edit Mode', 'Describe your changes and press Send', '🎨');
  };

  const openImageRerunChooser = (msg: ChatMessage) => {
    const prompt = msg.queryForDepth || msg.imageMeta?.prompt || 'Generated artwork';
    pendingTierCancel?.();
    const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
    log.appendChild(chooserTurn);
    const cancelChooser = () => {
      pendingTierCancel = null;
      chooserTurn.remove();
    };
    pendingTierCancel = cancelChooser;
    mountImageStudioPrompt({
      host: chooserTurn,
      query: prompt,
      compact: false,
      hasReferenceImage: Boolean(pendingImageRef),
      initialOutputKind: msg.imageMeta?.outputKind === 'gif' ? 'gif' : undefined,
      initialGifTier: msg.imageMeta?.gifTier,
      initialGifBigRes: msg.imageMeta?.gifBigRes,
      initialGifDurationSec: msg.imageMeta?.gifDurationSec,
      initialMode: msg.imageMeta?.mode,
      initialResolution: msg.imageMeta?.resolution,
      onPick: (sel) => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const refSnap = pendingImageRef;
        pendingImageRef = null;
        renderRefStrip();
        syncModelUI();
        t.aiThread.push({ role: 'user', text: prompt });
        const pendingMsg: ChatMessage = {
          role: 'model',
          text: '',
          queryForDepth: prompt,
          pending: true,
          imageTier: sel.mode,
        };
        t.aiThread.push(pendingMsg);
        saveDDGSession();
        void executeImageMsg(pendingMsg, prompt, sel, refSnap);
      },
      onCancel: cancelChooser,
    });
    chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const openVideoRerunChooser = (msg: ChatMessage) => {
    const prompt = msg.queryForDepth || msg.videoMeta?.prompt || 'Generated video';
    pendingTierCancel?.();
    const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
    log.appendChild(chooserTurn);
    const cancelChooser = () => {
      pendingTierCancel = null;
      chooserTurn.remove();
    };
    pendingTierCancel = cancelChooser;
    mountVideoStudioPrompt({
      host: chooserTurn,
      query: prompt,
      compact: false,
      initialTier: msg.videoMeta?.videoTier,
      initialBigRes: msg.videoMeta?.videoBigRes,
      initialDurationSec: msg.videoMeta?.durationSec,
      onPick: (sel) => {
        pendingTierCancel = null;
        chooserTurn.remove();
        t.aiThread.push({ role: 'user', text: prompt });
        const pendingMsg: ChatMessage = {
          role: 'model',
          text: '',
          queryForDepth: prompt,
          pending: true,
        };
        t.aiThread.push(pendingMsg);
        saveDDGSession();
        void executeVideoMsg(pendingMsg, prompt, sel);
      },
      onCancel: cancelChooser,
    });
    chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const openAudioRerunChooser = (msg: ChatMessage) => {
    const prompt = msg.queryForDepth || msg.audioMeta?.prompt || 'Ambient audio';
    pendingTierCancel?.();
    const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
    log.appendChild(chooserTurn);
    const cancelChooser = () => {
      pendingTierCancel = null;
      chooserTurn.remove();
    };
    pendingTierCancel = cancelChooser;
    mountAudioStudioPrompt({
      container: chooserTurn,
      query: prompt,
      initialTier: msg.audioMeta?.audioTier,
      initialDurationSec: msg.audioMeta?.durationSec,
      initialStyle: msg.audioMeta?.style,
      initialChannels: msg.audioMeta?.channels,
      initialFormat: msg.audioMeta?.format,
      initialReverb: msg.audioMeta?.reverb,
      initialWarmth: msg.audioMeta?.warmth,
      initialAutoFade: msg.audioMeta?.autoFade,
      onChoose: (sel) => {
        pendingTierCancel = null;
        chooserTurn.remove();
        t.aiThread.push({ role: 'user', text: prompt });
        const pendingMsg: ChatMessage = {
          role: 'model',
          text: '',
          queryForDepth: prompt,
          pending: true,
        };
        t.aiThread.push(pendingMsg);
        saveDDGSession();
        void executeAudioMsg(pendingMsg, prompt, sel);
      },
      onCancel: cancelChooser,
    });
    chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const draw = () => {
    log.innerHTML = '';
    updateMemBadge();
    if (!t.aiThread.length) {
      log.appendChild(
        mk(
          'div',
          'ddg-ai-turn',
          isUltraModelSelected()
            ? '🌐 Model 2.4 Ultra is active — pick Fast (15 sources), Deep (35 sources), or Exhaustive (60 sources) to search encyclopedias, scientific journals, code & AI registries, books, archives, news, laws, public data, communities & media with one cited report.'
            : isGifUltraModelSelected()
            ? '🎞️ GIF Ultra 1080p is active — GIF-only studio for Phone 9:16 (1080×1920) & PC 16:9 (1920×1080), 0.5s–20s loops, 24 / 30 / 60 / 120 fps, Gemini-directed multi-layer motion, and off-thread Floyd-Steinberg / Ordered 8×8 / Atkinson dithering with instant re-encode and 100% pixel loupe.'
            : isEngineXModelSelected()
            ? '🧊 DDG Engine X (3D Worlds & AI) is active — choose 2-Pass Vertical Slice, 3-Pass Open World RPG, or 4-Pass Epic World & Saga. Outputs self-contained HTML5 Canvas 3D worlds with faction AI, NPC memory & branching endings.'
            : isCodingModelSelected()
            ? '🧑‍💻 DDG Code 27 (Coding Pro) is active — choose ⚡ 1–2s (fast retro prototype), 🎮 ~8s, or 🌍 ~15s before every coding build (and click 🔧 Update on any game to modify or upgrade it!).'
            : isImageModelSelected()
            ? '🎨 DDG Image 27 (Studio) is active — choose Still Image (360p–8K) or 24 fps Animated GIF (1 Fast 720p, 2 HD 1440p, or 3 Big Project ~5m 4K/8K).'
            : isVideoModelSelected()
            ? '🎬 DDG Video 27 (Cinema) is active — direct 5s to 5m multi-scene videos with captions, ambient soundtrack, chapter scrubbing, fullscreen cinema & downloadable WebM export (1 Fast 720p, 2 HD 1440p, or 3 Big Project ~5m 4K/8K).'
            : isAudioModelSelected()
            ? '🎧 DDG Audio 27 (Studio) is active — compose 5s to 2h audio with Standard (44.1 kHz/16-bit), Studio HD (48 kHz/24-bit), or Master Hi-Fi (96 kHz/32-bit float), Spatial 3D, reverb, bass warmth, sleep timer & WAV/WebM export.'
            : '🧠 Memory is on for this tab — I remember facts, options, topics, and follow-ups like "so which one" or "why?" until you click "New Chat" or close this tab.'
        )
      );
      return;
    }
    t.aiThread.forEach((m) => {
      const d = mk('div', 'ddg-ai-turn ' + (m.role === 'user' ? 'user' : 'ddg-ai-body'));
      if (m.pending) {
        const lounge = activeLounges.get(m);
        const waitPanel = activeWaitPanels.get(m);
        if (lounge) {
          d.appendChild(lounge.element);
        } else if (waitPanel) {
          d.appendChild(waitPanel.element);
        } else {
          const pn = mk('div', 'ddg-progress-note', m.progress || 'Scanning…');
          m._progEl = pn;
          d.append(pn, mk('div', 'skel'));
        }
      } else if (m.role === 'user') {
        d.textContent = m.text;
      } else {
        if (m.warnUnchecked && m.queryForDepth) {
          d.appendChild(ddgBuildQuickWarningBanner((nextD) => void executeMsg(m, m.queryForDepth!, nextD, m.coderTier)));
        }
        const tBar = ddgBuildTelemetryBar(m.stats);
        if (tBar) d.appendChild(tBar);
        if (m.images?.length) {
          d.appendChild(
            renderImageResultBlock(m, {
              onSelectCompare: (idx) => {
                m.selectedImageIdx = idx;
                saveDDGSession();
                draw();
              },
              onEditImage: (item) => void activateEditReference(item),
              onRerun: () => openImageRerunChooser(m),
            })
          );
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
        } else if (m.videoMeta && !m.isError) {
          d.appendChild(
            renderVideoResultBlock(m, {
              onRerun: () => openVideoRerunChooser(m),
              onOpenSource: (url) => ddgNav(url),
            })
          );
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
        } else if (m.ultraMeta) {
          let ctrl = activeUltraControllers.get(m);
          if (!ctrl) {
            const um = m.ultraMeta;
            ctrl = renderUltraWorkspace({
              meta: um,
              inChat: true,
              onOpenUrl: (url) => ddgNav(url),
              onRerunDepth: (nextD) => {
                setSavedUltraDepth(nextD);
                startUltraChatTurn(um.query, nextD, m);
              },
            });
            const sh = activeUltraStreams.get(m);
            if (sh) ctrl.setHandle(sh);
            activeUltraControllers.set(m, ctrl);
          }
          d.appendChild(ctrl.root);
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
        } else if (m.gifUltraMeta) {
          d.appendChild(
            renderGifUltraCard(m, {
              onCancel: () => {
                activeGifUltraAborts.get(m)?.abort();
                activeGifUltraAborts.delete(m);
                saveDDGSession();
                draw();
              },
              onRetry: () => {
                startGifUltraTurn(m.gifUltraMeta!.prompt, m);
              },
              onRefresh: () => {
                saveDDGSession();
                draw();
              },
            })
          );
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
        } else if (m.audioMeta && !m.isError) {
          d.appendChild(
            renderAudioResultBlock(m, {
              onRerun: () => openAudioRerunChooser(m),
            })
          );
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
        } else {
          d.appendChild(renderSafeMarkdown(m.text));
          if (m.isError && m.imageMeta) {
            const retryRow = mk('div');
            retryRow.style.cssText = 'display:flex;gap:8px;margin-top:8px;';
            const retryBtn = mk('button', 'btn btn-accent', m.imageMeta.outputKind === 'gif' ? '↻ Retry GIF' : '↻ Retry Image');
            retryBtn.type = 'button';
            retryBtn.onclick = () => {
              const meta = m.imageMeta!;
              void executeImageMsg(
                m,
                m.queryForDepth || meta.prompt,
                {
                  outputKind: meta.outputKind,
                  gifTier: meta.gifTier,
                  gifBigRes: meta.gifBigRes,
                  gifPreset: meta.gifPreset,
                  gifDurationSec: meta.gifDurationSec,
                  mode: meta.mode,
                  resolution: meta.resolution,
                  aspectRatio: meta.aspectRatio,
                  width: meta.width,
                  height: meta.height,
                  nativeSize: meta.nativeSize,
                },
                null
              );
            };
            const optBtn = mk('button', 'btn', 'Change Options');
            optBtn.type = 'button';
            optBtn.onclick = () => openImageRerunChooser(m);
            retryRow.append(retryBtn, optBtn);
            d.appendChild(retryRow);
          }
          if (m.engineLabel) d.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
          if (!m.interim && m.queryForDepth && !m.imageMeta) {
            d.appendChild(
              ddgBuildRecheckBar(m.depthKey || settings.aiDepth, (nextD) => {
                settings.aiDepth = nextD;
                osHooks.applySettings?.();
                syncAllInlineLevelBars();
                if (nextD === 'ultra' && !m.coderTier) {
                  startUltraChatTurn(m.queryForDepth!, getSavedUltraDepth(), m);
                } else {
                  void executeMsg(m, m.queryForDepth!, nextD, m.coderTier);
                }
              })
            );
          }
          if (m.sources?.length) {
            const sRow = mk('div', 'ddg-cite-row');
            ddgAppendSources(sRow, m.sources);
            d.appendChild(sRow);
          }
        }
      }
      log.appendChild(d);
    });
  };

  async function executeAudioMsg(
    msgObj: ChatMessage,
    q: string,
    sel: AudioStudioSelection
  ): Promise<void> {
    if (!t) return;
    const msgIdx = t.aiThread.indexOf(msgObj);
    if (msgIdx < 0) return;
    const audCfg = AUDIO_TIER_CONFIG[sel.audioTier];
    Object.assign(msgObj, {
      pending: true,
      interim: false,
      isError: false,
      audioMeta: undefined,
      progress: `Composing ${audCfg.label} (${audCfg.qualityLabel})…`,
      queryForDepth: q,
    });
    draw();
    try {
      const meta = await runAudioStudioGeneration(q, sel, {
        onProgress: (stage, pct) => {
          msgObj.progress = `${stage} (${pct}%)`;
          if (msgObj._progEl) msgObj._progEl.textContent = msgObj.progress;
        },
      });
      Object.assign(msgObj, {
        pending: false,
        interim: false,
        isError: false,
        text: `Composed audio **${meta.title}** (${meta.qualityLabel}, ${formatAudioDuration(meta.durationSec)})`,
        engineLabel: `DDG Audio 27 · ${audCfg.label} (${meta.qualityLabel})`,
        queryForDepth: q,
        audioMeta: meta,
      });
      saveDDGSession();
      ddgRenderChrome();
      draw();
    } catch (e: unknown) {
      Object.assign(msgObj, {
        pending: false,
        isError: true,
        audioMeta: undefined,
        text: `Audio generation failed: ${e instanceof Error ? e.message : 'Error'}`,
        queryForDepth: q,
      });
      saveDDGSession();
      draw();
    }
  }

  async function executeVideoMsg(
    msgObj: ChatMessage,
    q: string,
    sel: VideoStudioSelection
  ): Promise<void> {
    if (!t) return;
    const msgIdx = t.aiThread.indexOf(msgObj);
    if (msgIdx < 0) return;
    activeLounges.get(msgObj)?.destroy();
    activeLounges.delete(msgObj);

    const vidCfg = VIDEO_TIER_CONFIG[sel.videoTier];
    const vidLabelText =
      sel.videoTier === 'big'
        ? `${vidCfg.label} (${(sel.videoBigRes || '4k').toUpperCase()})`
        : vidCfg.label;
    const lounge = createBuildLounge({
      tierId: sel.videoTier === 'big' ? 'openworld' : sel.videoTier === 'hd' ? 'deep' : 'quick',
      customConfig: {
        badge: vidCfg.badge,
        label: vidLabelText,
        usesArcadeLounge: vidCfg.usesArcadeLounge,
        autoOpenArcade: vidCfg.autoOpenArcade,
        readyLabel: vidCfg.readyLabel,
      },
    });
    const researchPanel = createVideoResearchPanel({ compact: false });
    const skipResearchCtrl = new AbortController();
    researchPanel.setSkipHandler(() => skipResearchCtrl.abort());
    const loungeTrack = lounge.element.querySelector('.lounge-track');
    if (loungeTrack && loungeTrack.parentElement) {
      loungeTrack.after(researchPanel.element);
    } else {
      lounge.element.appendChild(researchPanel.element);
    }
    activeLounges.set(msgObj, lounge);

    Object.assign(msgObj, {
      pending: true,
      interim: false,
      isError: false,
      videoMeta: undefined,
      progress: `Starting ${vidLabelText}…`,
      queryForDepth: q,
    });
    draw();

    try {
      const res = await runVideoStudioGeneration(q, sel, {
        onPercent: (pct, st) => lounge.setProgress(pct, st),
        onResearchEvent: (evt) => researchPanel.update(evt),
        onResearchComplete: (meta) => researchPanel.markDone(meta),
        skipResearchSignal: skipResearchCtrl.signal,
        targetResearchPages: 100,
      });
      const finalize = () => {
        activeLounges.get(msgObj)?.destroy();
        activeLounges.delete(msgObj);
        Object.assign(msgObj, {
          pending: false,
          interim: false,
          isError: false,
          text: `Directed video **${res.meta.title}** (${res.meta.resLabel}, ${res.meta.durationSec}s)`,
          engineLabel: res.engineLabel,
          queryForDepth: q,
          videoMeta: res.meta,
        });
        saveDDGSession();
        ddgRenderChrome();
        draw();
      };
      if (lounge.hasUserInteracted()) {
        lounge.markReady(finalize);
        return;
      }
      finalize();
    } catch (e: unknown) {
      activeLounges.get(msgObj)?.destroy();
      activeLounges.delete(msgObj);
      Object.assign(msgObj, {
        pending: false,
        interim: false,
        isError: true,
        videoMeta: undefined,
        text: `### Video Generation Failed\n${e instanceof Error ? e.message : 'Unable to reach video studio.'}`,
        queryForDepth: q,
      });
      saveDDGSession();
      ddgRenderChrome();
      draw();
    }
  }

  async function executeImageMsg(
    msgObj: ChatMessage,
    q: string,
    sel: ImageStudioSelection,
    refImg: ImageReferencePayload | null
  ): Promise<void> {
    if (!t) return;
    const msgIdx = t.aiThread.indexOf(msgObj);
    if (msgIdx < 0) return;
    activeLounges.get(msgObj)?.destroy();
    activeLounges.delete(msgObj);

    const tierCfg = IMAGE_TIER_CONFIG[sel.mode];
    const isGif = sel.outputKind === 'gif';
    const gifCfg = GIF_TIER_CONFIG[sel.gifTier || 'fast'];
    const gifLabelText =
      isGif && sel.gifTier === 'big'
        ? `${gifCfg.label} (${(sel.gifBigRes || '4k').toUpperCase()})`
        : gifCfg.label;
    const lounge = createBuildLounge({
      tierId: isGif && sel.gifTier === 'big' ? 'openworld' : isGif && sel.gifTier === 'hd' ? 'deep' : 'quick',
      customConfig: isGif
        ? {
            badge: gifCfg.badge,
            label: gifLabelText,
            usesArcadeLounge: gifCfg.usesArcadeLounge,
            autoOpenArcade: gifCfg.autoOpenArcade,
            readyLabel: gifCfg.readyLabel,
          }
        : {
            badge: tierCfg.badge,
            label: tierCfg.label,
            usesArcadeLounge: tierCfg.usesArcadeLounge,
            autoOpenArcade: tierCfg.autoOpenArcade,
            readyLabel: tierCfg.id === 'compare' ? '2 variations ready!' : tierCfg.id === 'ultra' ? 'Masterpiece ready!' : 'Draft ready!',
          },
    });
    activeLounges.set(msgObj, lounge);

    Object.assign(msgObj, {
      pending: true,
      interim: false,
      isError: false,
      images: undefined,
      imageTier: sel.mode,
      imageMeta: {
        outputKind: sel.outputKind,
        gifTier: sel.gifTier,
        gifBigRes: sel.gifBigRes,
        gifPreset: sel.gifPreset,
        gifDurationSec: sel.gifDurationSec,
        mode: sel.mode,
        resolution: sel.resolution,
        aspectRatio: sel.aspectRatio,
        width: sel.width,
        height: sel.height,
        nativeSize: sel.nativeSize,
        prompt: q,
        modelUsed: isGif ? `DDG Image 27 · ${gifLabelText}` : 'DDG Image 27',
        elapsedMs: 0,
      },
      progress: isGif ? `Starting ${gifLabelText}…` : `Starting ${tierCfg.label}…`,
      queryForDepth: q,
    });
    draw();

    try {
      const res = await runImageStudioGeneration(q, sel, {
        referenceImage: refImg,
        onPercent: (pct, st) => lounge.setProgress(pct, st),
      });
      const finalize = () => {
        activeLounges.get(msgObj)?.destroy();
        activeLounges.delete(msgObj);
        Object.assign(msgObj, {
          pending: false,
          interim: false,
          isError: false,
          text: `Generated ${isGif ? 'GIF ' : ''}**${res.meta.width} × ${res.meta.height}** (${res.meta.aspectRatio})`,
          engineLabel: res.engineLabel,
          queryForDepth: q,
          imageTier: sel.mode,
          images: res.images,
          imageMeta: res.meta,
          selectedImageIdx: res.images.length > 1 ? 0 : undefined,
        });
        saveDDGSession();
        ddgRenderChrome();
        draw();
      };
      if (lounge.hasUserInteracted()) {
        lounge.markReady(finalize);
        return;
      }
      finalize();
    } catch (e: unknown) {
      activeLounges.get(msgObj)?.destroy();
      activeLounges.delete(msgObj);
      Object.assign(msgObj, {
        pending: false,
        interim: false,
        isError: true,
        images: undefined,
        text: `### Image Generation Failed\n${e instanceof Error ? e.message : 'Unable to reach image studio.'}`,
        queryForDepth: q,
      });
      saveDDGSession();
      ddgRenderChrome();
      draw();
    }
  }

  async function executeMsg(
    msgObj: ChatMessage,
    q: string,
    depthKey: string,
    coderTier?: CoderTierId,
    baseCode?: string,
    engineXTier?: EngineXTierId
  ): Promise<void> {
    if (!t) return;
    const chosen = normalizeDepthKey(depthKey);
    const msgIdx = t.aiThread.indexOf(msgObj);
    const historySnap = t.aiThread.filter((m, idx) => m !== msgObj && !m.pending && (msgIdx < 0 || idx < msgIdx - 1));
    activeLounges.get(msgObj)?.destroy();
    activeLounges.delete(msgObj);
    activeWaitPanels.get(msgObj)?.destroy();
    activeWaitPanels.delete(msgObj);
    const useLounge = Boolean(engineXTier || (coderTier && CODER_TIER_CONFIG[coderTier].usesArcadeLounge));
    let lounge: BuildLoungeController | null = null;
    let waitPanel: ResponseWaitPanelController | null = null;
    const initProgress = engineXTier
      ? `Starting ${ENGINE_X_TIER_CONFIG[engineXTier].badge}…`
      : coderTier
      ? `Starting ${CODER_TIER_CONFIG[coderTier].badge}…`
      : `Starting ${AI_DEPTH_CONFIG[chosen].label}…`;
    if (useLounge && engineXTier) {
      const exCfg = ENGINE_X_TIER_CONFIG[engineXTier];
      lounge = createBuildLounge({
        tierId: engineXTier === 'slice' ? 'deep' : 'openworld',
        customConfig: {
          badge: exCfg.badge,
          label: exCfg.label,
          usesArcadeLounge: exCfg.usesArcadeLounge,
          autoOpenArcade: exCfg.autoOpenArcade,
          readyLabel: exCfg.readyLabel,
        },
      });
      activeLounges.set(msgObj, lounge);
    } else if (useLounge && coderTier) {
      lounge = createBuildLounge({ tierId: coderTier });
      activeLounges.set(msgObj, lounge);
    } else {
      waitPanel = createResponseWaitPanel({ initialStage: initProgress });
      activeWaitPanels.set(msgObj, waitPanel);
    }
    Object.assign(msgObj, {
      pending: true,
      interim: false,
      progress: initProgress,
      warnUnchecked: false,
      depthKey: chosen,
      coderTier,
      engineXTier,
    });
    draw();
    try {
      const res = await runUnifiedAI(q, historySnap, {
        topic: t.aiLastTopic,
        depth: chosen,
        coderTier,
        engineXTier,
        baseCode,
        convMemory: t.aiMemory,
        onProgress: (txt) => {
          msgObj.progress = txt;
          if (msgObj._progEl) msgObj._progEl.textContent = txt;
          waitPanel?.setStage(txt);
        },
        onPercent: (pct, st) => {
          lounge?.setProgress(pct, st);
        },
        onInstant: (fastRes) => {
          if (useLounge || waitPanel?.hasUserInteracted()) return;
          Object.assign(msgObj, {
            pending: false,
            interim: true,
            text: fastRes.text || '',
            sources: fastRes.sources || [],
            engineLabel: fastRes.engineLabel,
            stats: fastRes.stats,
            queryForDepth: q,
            depthKey: chosen,
            coderTier,
          });
          draw();
        },
      });
      const finalize = () => {
        activeLounges.get(msgObj)?.destroy();
        activeLounges.delete(msgObj);
        activeWaitPanels.get(msgObj)?.destroy();
        activeWaitPanels.delete(msgObj);
        t.aiLastTopic = res.topic || t.aiLastTopic;
        Object.assign(msgObj, {
          pending: false,
          interim: false,
          text: res.text || 'Done.',
          sources: res.sources || [],
          topic: t.aiLastTopic,
          engineLabel: res.engineLabel,
          stats: res.stats,
          warnUnchecked: Boolean(res.warnUnchecked),
          queryForDepth: q,
          depthKey: chosen,
          coderTier,
        });
        saveDDGSession();
        ddgRenderChrome();
        draw();
      };
      if (lounge && lounge.hasUserInteracted()) {
        lounge.markReady(finalize);
        return;
      }
      if (waitPanel && waitPanel.hasUserInteracted()) {
        waitPanel.markReady(finalize);
        return;
      }
      finalize();
    } catch (e: unknown) {
      activeLounges.get(msgObj)?.destroy();
      activeLounges.delete(msgObj);
      activeWaitPanels.get(msgObj)?.destroy();
      activeWaitPanels.delete(msgObj);
      Object.assign(msgObj, {
        pending: false,
        interim: false,
        text: buildSmartFallbackReply(q, e instanceof Error ? e : undefined),
        isError: true,
        queryForDepth: q,
        depthKey: chosen,
        coderTier,
      });
      saveDDGSession();
      ddgRenderChrome();
      draw();
    }
  }

  renderRefStrip();
  syncModelUI();
  draw();
  document.getElementById('ddg-chat-clear')!.onclick = () => {
    pendingTierCancel?.();
    pendingTierCancel = null;
    pendingImageRef = null;
    renderRefStrip();
    syncModelUI();
    activeLounges.forEach((l) => l.destroy());
    activeLounges.clear();
    activeWaitPanels.forEach((w) => w.destroy());
    activeWaitPanels.clear();
    t.aiThread = [];
    t.aiLastTopic = '';
    t.aiResearchCorpus = null;
    t.aiMemory = createEmptyConvMemory();
    t.aiAssistCards = {};
    saveDDGSession();
    ddgRenderChrome();
    draw();
    toast('New Chat', 'Started a fresh conversation', '✨');
  };
  document.getElementById('ddg-chat-save')!.onclick = () =>
    saveAIToNotes(
      'DDG AI Chat',
      t.aiThread
        .filter((m) => m.text)
        .map((m) => `${m.role === 'user' ? 'You' : 'AI'}: ${m.text}`)
        .join('\n\n')
    );
  document.getElementById('ddg-chat-edu')!.onclick = () => {
    const lastModel = [...t.aiThread].reverse().find((m) => m.role !== 'user' && !m.pending && m.text);
    if (lastModel) eduImportDraft({ topic: t.aiLastTopic || lastModel.topic || '', draft: lastModel.text, step: 'cleaner' });
    else osHooks.openApp?.('edu');
  };

  log.addEventListener('ddg-code-update', (ev: Event) => {
    const detail = (ev as CustomEvent<{ prompt?: string; code?: string }>).detail;
    if (!detail?.prompt) return;
    if (detail.code && t) {
      t.aiMemory.lastCode = detail.code.slice(0, MAX_STORED_CODE_CHARS);
      t.aiMemory.lastCodeLang = 'html';
    }
    send(detail.prompt, detail.code);
  });

  const startUltraChatTurn = (queryText: string, depth: UltraDepthId, existingMsg?: ChatMessage) => {
    if (!t) return;
    const meta = createEmptyUltraMeta(queryText, depth);
    const msg: ChatMessage = existingMsg || {
      role: 'model',
      text: '',
      queryForDepth: queryText,
      engineLabel: `2.4 Ultra · ${depth === 'fast' ? 'Fast' : depth === 'deep' ? 'Deep' : 'Exhaustive'}`,
      ultraMeta: meta,
    };
    if (existingMsg) {
      activeUltraStreams.get(existingMsg)?.abort();
      existingMsg.ultraMeta = meta;
      existingMsg.engineLabel = `2.4 Ultra · ${depth === 'fast' ? 'Fast' : depth === 'deep' ? 'Deep' : 'Exhaustive'}`;
      activeUltraControllers.delete(existingMsg);
    } else {
      t.aiThread.push(msg);
    }
    const ctrl = renderUltraWorkspace({
      meta,
      inChat: true,
      onOpenUrl: (url) => ddgNav(url),
      onRerunDepth: (nextD) => {
        setSavedUltraDepth(nextD);
        startUltraChatTurn(queryText, nextD, msg);
      },
    });
    activeUltraControllers.set(msg, ctrl);
    saveDDGSession();
    draw();
    ctrl.root.scrollIntoView({ behavior: 'smooth', block: 'end' });
    const handle = runUltraSearchStream({
      query: queryText,
      depth,
      meta,
      onUpdate: (phase) => {
        const cur = activeUltraControllers.get(msg);
        cur?.update(phase);
        if (phase === 'done' || phase === 'error') {
          msg.text = meta.reportText;
          saveDDGSession();
        }
      },
    });
    activeUltraStreams.set(msg, handle);
    ctrl.setHandle(handle);
  };

  const startGifUltraTurn = (promptText: string, existingMsg?: ChatMessage) => {
    if (!t) return;
    const prefs = getGifUltraPrefs();
    const rawRefUrl = pendingImageRef?.dataUrl || '';
    const refB64 = rawRefUrl.includes(',') ? rawRefUrl.split(',')[1] : '';
    const refPayload = refB64 ? { data: refB64, mimeType: pendingImageRef!.mimeType } : null;
    if (pendingImageRef) {
      pendingImageRef = null;
      renderRefStrip();
    }
    const meta = createInitialGifUltraMeta(promptText, prefs, Boolean(refPayload));
    const msg: ChatMessage = existingMsg || {
      role: 'model',
      text: '',
      queryForDepth: promptText,
      engineLabel: `GIF Ultra 1080p · ${meta.format} (${meta.width}×${meta.height}) · ${meta.fps} fps`,
      gifUltraMeta: meta,
    };
    if (existingMsg) {
      activeGifUltraAborts.get(existingMsg)?.abort();
      if (existingMsg.gifUltraMeta) cancelGifUltraJob(existingMsg.gifUltraMeta);
      existingMsg.gifUltraMeta = meta;
      existingMsg.engineLabel = `GIF Ultra 1080p · ${meta.format} (${meta.width}×${meta.height}) · ${meta.fps} fps`;
    } else {
      t.aiThread.push(msg);
    }
    const abortCtrl = new AbortController();
    activeGifUltraAborts.set(msg, abortCtrl);
    saveDDGSession();
    draw();
    let lastDrawAt = 0;
    void runGifUltraPipeline(meta, refPayload, abortCtrl.signal, () => {
      const now = performance.now();
      const terminal = meta.status === 'ready' || meta.status === 'error' || meta.status === 'cancelled';
      if (terminal || now - lastDrawAt > 180) {
        lastDrawAt = now;
        if (terminal) {
          activeGifUltraAborts.delete(msg);
          saveDDGSession();
        }
        draw();
      }
    });
  };

  function send(msg: string, baseCode?: string): void {
    if (!t) return;
    const q = (msg || '').trim();
    if (!q) return;
    inp.value = '';
    pendingTierCancel?.();
    pendingTierCancel = null;
    const userMsg: ChatMessage = { role: 'user', text: q };
    t.aiThread.push(userMsg);

    if (
      !baseCode &&
      !pendingImageRef &&
      (isUltraModelSelected() ||
        (settings.aiDepth === 'ultra' &&
          !isGifUltraModelSelected() &&
          !isCodingModelSelected() &&
          !isEngineXModelSelected() &&
          !isImageModelSelected() &&
          !isVideoModelSelected() &&
          !isAudioModelSelected()))
    ) {
      startUltraChatTurn(q, getSavedUltraDepth());
      return;
    }

    if (!baseCode && isGifUltraModelSelected()) {
      startGifUltraTurn(q);
      return;
    }

    const wantAudio =
      !baseCode &&
      !pendingImageRef &&
      (isAudioModelSelected() ||
        (!isCodingModelSelected() && !isEngineXModelSelected() && !isImageModelSelected() && !isVideoModelSelected() && shouldPromptAudioStudio(q)));

    if (wantAudio) {
      draw();
      const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
      log.appendChild(chooserTurn);
      const cancelChooser = () => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const idx = t.aiThread.indexOf(userMsg);
        if (idx >= 0) t.aiThread.splice(idx, 1);
        saveDDGSession();
        draw();
      };
      pendingTierCancel = cancelChooser;
      mountAudioStudioPrompt({
        container: chooserTurn,
        query: q,
        onChoose: (sel) => {
          pendingTierCancel = null;
          chooserTurn.remove();
          const pendingMsg: ChatMessage = {
            role: 'model',
            text: '',
            queryForDepth: q,
            pending: true,
          };
          t.aiThread.push(pendingMsg);
          saveDDGSession();
          void executeAudioMsg(pendingMsg, q, sel);
        },
        onCancel: cancelChooser,
      });
      chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return;
    }

    const wantVideo =
      !baseCode &&
      !pendingImageRef &&
      (isVideoModelSelected() ||
        (!isCodingModelSelected() && !isEngineXModelSelected() && !isImageModelSelected() && !isAudioModelSelected() && shouldPromptVideoStudio(q)));

    if (wantVideo) {
      draw();
      const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
      log.appendChild(chooserTurn);
      const cancelChooser = () => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const idx = t.aiThread.indexOf(userMsg);
        if (idx >= 0) t.aiThread.splice(idx, 1);
        saveDDGSession();
        draw();
      };
      pendingTierCancel = cancelChooser;
      mountVideoStudioPrompt({
        host: chooserTurn,
        query: q,
        compact: false,
        onPick: (sel) => {
          pendingTierCancel = null;
          chooserTurn.remove();
          const pendingMsg: ChatMessage = {
            role: 'model',
            text: '',
            queryForDepth: q,
            pending: true,
          };
          t.aiThread.push(pendingMsg);
          saveDDGSession();
          void executeVideoMsg(pendingMsg, q, sel);
        },
        onCancel: cancelChooser,
      });
      chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return;
    }

    const wantImage =
      !baseCode &&
      (Boolean(pendingImageRef) ||
        isImageModelSelected() ||
        (!isCodingModelSelected() && !isEngineXModelSelected() && !isVideoModelSelected() && !isAudioModelSelected() && shouldPromptImageStudio(q, false)));

    if (wantImage) {
      draw();
      const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
      log.appendChild(chooserTurn);
      const cancelChooser = () => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const idx = t.aiThread.indexOf(userMsg);
        if (idx >= 0) t.aiThread.splice(idx, 1);
        saveDDGSession();
        draw();
      };
      pendingTierCancel = cancelChooser;
      mountImageStudioPrompt({
        host: chooserTurn,
        query: q,
        compact: false,
        hasReferenceImage: Boolean(pendingImageRef),
        onPick: (sel) => {
          pendingTierCancel = null;
          chooserTurn.remove();
          const refSnap = pendingImageRef;
          pendingImageRef = null;
          renderRefStrip();
          syncModelUI();
          const pendingMsg: ChatMessage = {
            role: 'model',
            text: '',
            queryForDepth: q,
            pending: true,
            imageTier: sel.mode,
          };
          t.aiThread.push(pendingMsg);
          saveDDGSession();
          void executeImageMsg(pendingMsg, q, sel, refSnap);
        },
        onCancel: cancelChooser,
      });
      chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return;
    }

    if (shouldPromptEngineXTier(q)) {
      draw();
      const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
      log.appendChild(chooserTurn);
      const cancelChooser = () => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const idx = t.aiThread.indexOf(userMsg);
        if (idx >= 0) t.aiThread.splice(idx, 1);
        saveDDGSession();
        draw();
      };
      pendingTierCancel = cancelChooser;
      mountEngineXTierPrompt({
        host: chooserTurn,
        query: q,
        compact: false,
        onPick: (exTier) => {
          pendingTierCancel = null;
          chooserTurn.remove();
          const pendingMsg: ChatMessage = {
            role: 'model',
            text: '',
            queryForDepth: q,
            pending: true,
            depthKey: settings.aiDepth,
            engineXTier: exTier,
          };
          t.aiThread.push(pendingMsg);
          saveDDGSession();
          void executeMsg(pendingMsg, q, settings.aiDepth, undefined, baseCode, exTier);
        },
        onCancel: cancelChooser,
      });
      chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return;
    }

    if (baseCode || shouldPromptCoderTier(q, Boolean(t.aiMemory?.lastCode))) {
      draw();
      const chooserTurn = mk('div', 'ddg-ai-turn ddg-ai-body');
      log.appendChild(chooserTurn);
      const cancelChooser = () => {
        pendingTierCancel = null;
        chooserTurn.remove();
        const idx = t.aiThread.indexOf(userMsg);
        if (idx >= 0) t.aiThread.splice(idx, 1);
        saveDDGSession();
        draw();
      };
      pendingTierCancel = cancelChooser;
      mountCoderTierPrompt({
        host: chooserTurn,
        query: q,
        compact: false,
        onPick: (tier) => {
          pendingTierCancel = null;
          chooserTurn.remove();
          const pendingMsg: ChatMessage = {
            role: 'model',
            text: '',
            queryForDepth: q,
            pending: true,
            depthKey: settings.aiDepth,
            coderTier: tier,
          };
          t.aiThread.push(pendingMsg);
          saveDDGSession();
          void executeMsg(pendingMsg, q, settings.aiDepth, tier, baseCode);
        },
        onCancel: cancelChooser,
      });
      chooserTurn.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return;
    }

    const pendingMsg: ChatMessage = { role: 'model', text: '', queryForDepth: q, pending: true, depthKey: settings.aiDepth };
    t.aiThread.push(pendingMsg);
    saveDDGSession();
    void executeMsg(pendingMsg, q, settings.aiDepth, undefined, baseCode);
  }
  document.getElementById('ddg-chat-go')!.onclick = () => send(inp.value);
  inp.onkeydown = (e) => {
    if (e.key === 'Enter') send(inp.value);
  };
  if (initialQ) {
    t.url = 'ddg://ai';
    if (Array.isArray(t.stack) && t.stack[t.idx]?.startsWith('ddg://ai?')) t.stack[t.idx] = 'ddg://ai';
    saveDDGSession();
    ddgRenderChrome();
    send(initialQ);
  }
}

export function ddgLightbox(url: string, title: string, sourceUrl?: string): void {
  const lb = mk('div', 'ddg-lightbox');
  lb.onclick = () => lb.remove();
  const im = mk('img');
  im.src = url;
  im.alt = title;
  im.referrerPolicy = 'no-referrer';
  im.onerror = () => {
    im.src = makeFallbackSvgData(title, '#0f172a', '#38bdf8');
  };
  const cap = mk('div', '', title + '  (click outside to close)');
  cap.style.cssText = 'color:#fff;font-size:13px;font-weight:700;text-align:center;';
  const acts = mk('div');
  acts.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center;';
  acts.onclick = (e) => e.stopPropagation();
  if (sourceUrl) {
    const visitB = mk('button', 'btn btn-accent', '🌐 Open Source Page in Tab');
    visitB.onclick = () => {
      lb.remove();
      ddgNav(sourceUrl);
    };
    acts.appendChild(visitB);
  }
  const closeB = mk('button', 'btn', '✕ Close');
  closeB.onclick = () => lb.remove();
  acts.appendChild(closeB);
  lb.append(im, cap, acts);
  document.body.appendChild(lb);
}

export async function ddgOpenReader(url: string): Promise<void> {
  const vp = document.getElementById('ddg-vp');
  if (!vp) return;
  vp.innerHTML = `<div class="reader-shell"><div class="reader-article"><div class="skel"></div><div class="skel"></div></div></div>`;
  const fb = getIndexedPageFallback(url);
  try {
    const resp = (await (await fetch(`/api/browser/fetch?url=${encodeURIComponent(url)}`)).json()) as ProxiedSiteResponse;
    const txt =
      resp?.readerText ||
      (fb ? `# ${fb.title}\n\n${fb.summary}\n\n${fb.sections.map((s) => `## ${s.heading}\n\n${s.body}`).join('\n\n')}` : '');
    const sh = mk('div', 'reader-shell');
    const topAct = mk('div');
    topAct.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;';
    const liveB = mk('button', 'btn btn-accent', '🌐 Switch to Live Site View');
    liveB.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    liveB.onclick = () => ddgNav(url);
    topAct.append(mk('span', 'ddg-res-domain', aicHostOf(url) || url), liveB);
    const art = mk('div', 'reader-article');
    art.appendChild(renderSafeMarkdown(txt.slice(0, 10000) || `Could not extract text for ${url}.`));
    sh.append(topAct, art);
    vp.innerHTML = '';
    vp.appendChild(sh);
  } catch {
    if (fb) {
      const sh = mk('div', 'reader-shell');
      const art = mk('div', 'reader-article');
      art.appendChild(renderSafeMarkdown(`# ${fb.title}\n\n${fb.summary}\n\n${fb.sections.map((s) => `## ${s.heading}\n\n${s.body}`).join('\n\n')}`));
      sh.appendChild(art);
      vp.innerHTML = '';
      vp.appendChild(sh);
    } else {
      vp.innerHTML = `<div class="ddg-home"><div class="ddg-res-card">Could not extract reader view for ${esc(url)}.</div></div>`;
    }
  }
}

export async function ddgRenderWeather(vp: HTMLElement): Promise<void> {
  vp.innerHTML = `<div class="ddg-home"><div class="ddg-res-card" id="ddg-wx-card"><div class="skel" style="height:60px;"></div></div></div>`;
  try {
    const r = await (
      await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=38.5284&longitude=-90.4068&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto'
      )
    ).json();
    const [desc, ic] = wmoInfo(r.current.weather_code);
    const card = document.getElementById('ddg-wx-card');
    if (card) {
      card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;"><div><h2>Sunset Hills, MO</h2><div style="font-size:44px;font-weight:300;">${Math.round(r.current.temperature_2m)}°F</div><div>${desc} • Humidity ${r.current.relative_humidity_2m}% • Wind ${Math.round(r.current.wind_speed_10m)} mph</div></div><div style="font-size:64px;">${ic}</div></div>`;
    }
  } catch {
    const card = document.getElementById('ddg-wx-card');
    if (card) card.textContent = 'Sunset Hills, MO — offline forecast unavailable.';
  }
}

export function ddgSaveSettings(): void {
  const modelSel = document.getElementById('ddg-model-sel') as HTMLSelectElement | null;
  const modeSel = document.getElementById('ddg-mode-sel') as HTMLSelectElement | null;
  const depthSel = document.getElementById('ddg-depth-sel') as HTMLSelectElement | null;
  const styleSel = document.getElementById('ddg-style-sel') as HTMLSelectElement | null;
  const grdChk = document.getElementById('ddg-grd-chk') as HTMLInputElement | null;
  const deepChk = document.getElementById('ddg-deepthink-chk') as HTMLInputElement | null;
  if (modelSel) settings.aiModel = modelSel.value;
  if (modeSel) settings.aiMode = (modeSel.value as 'auto' | 'web' | 'gemini') || 'auto';
  if (depthSel) settings.aiDepth = normalizeDepthKey(depthSel.value);
  if (styleSel) settings.aiStyle = styleSel.value;
  if (grdChk) settings.aiGrounding = grdChk.checked;
  if (deepChk) settings.aiDeepThink = deepChk.checked;
  osHooks.applySettings?.();
  ddgRenderChrome();
  toast('Saved', 'AI settings saved for this session', '⚙️');
}

export function ddgRenderSettings(vp: HTMLElement): void {
  const curModel = settings.aiModel || AI_MODEL_OPTIONS[0][0];
  const curDepth = normalizeDepthKey(settings.aiDepth);
  vp.innerHTML = `<div class="ddg-home">
    <h2>DuckDuckGo &amp; AI Settings</h2>
    <div class="ddg-res-card" style="display:flex;flex-direction:column;gap:10px;">
      <div class="ddg-snippet" style="padding:8px 10px;border-radius:10px;background:var(--glass-bg-subtle);">
        <b>Server AI Status:</b> ${serverAiState.configured ? '✅ Connected via secure server proxy' : '🌐 Zero-Key Web AI active (server Gemini unavailable)'}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
        <div><div style="font-weight:700;margin-bottom:4px;font-size:12px;">AI Engine</div><select class="input-glass" id="ddg-mode-sel" style="width:100%;">
          <option value="auto" ${(settings.aiMode || 'auto') === 'auto' ? 'selected' : ''}>Auto (Gemini or Zero-Key Web AI)</option>
          <option value="web" ${settings.aiMode === 'web' ? 'selected' : ''}>Zero-Key Web AI</option>
          <option value="gemini" ${settings.aiMode === 'gemini' ? 'selected' : ''}>Gemini API Only</option>
        </select></div>
        <div><div style="font-weight:700;margin-bottom:4px;font-size:12px;">Default Check Depth</div><select class="input-glass" id="ddg-depth-sel" style="width:100%;">
          ${AI_DEPTH_OPTIONS.map(([v, l]) => `<option value="${esc(v)}" ${curDepth === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
        </select><div class="ddg-astro-note" style="margin-top:5px;"><b>🚀 2.1 Astro:</b> Sweeps 7 live public web, academic, book &amp; code indexes (~1M+ indexed coverage) with a 10s soft target and never aborts.</div></div>
        <div><div style="font-weight:700;margin-bottom:4px;font-size:12px;">Model</div><div style="display:flex;gap:6px;align-items:center;"><select class="input-glass" id="ddg-model-sel" style="flex:1;min-width:0;">
          ${MODEL_CATEGORY_TABS.map(
            (cat) =>
              `<optgroup label="${esc(cat.label)}">${getModelsByCategory(cat.id)
                .map((m) => `<option value="${esc(m.id)}" ${curModel === m.id ? 'selected' : ''}>${esc(`${m.icon} ${m.label}`)}</option>`)
                .join('')}</optgroup>`
          ).join('')}
        </select><button type="button" class="btn" id="ddg-set-model-pop" style="white-space:nowrap;padding:5px 9px;font-size:11px;">Browse</button></div></div>
        <div><div style="font-weight:700;margin-bottom:4px;font-size:12px;">Answer Style</div><select class="input-glass" id="ddg-style-sel" style="width:100%;">
          <option value="concise" ${settings.aiStyle === 'concise' ? 'selected' : ''}>Concise</option>
          <option value="balanced" ${settings.aiStyle === 'balanced' ? 'selected' : ''}>Balanced</option>
          <option value="detailed" ${settings.aiStyle === 'detailed' ? 'selected' : ''}>Detailed</option>
          <option value="simple" ${settings.aiStyle === 'simple' ? 'selected' : ''}>Simple (ELI5)</option>
        </select></div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer;">
        <input type="checkbox" id="ddg-deepthink-chk" ${settings.aiDeepThink ? 'checked' : ''}> Enable 2-Pass Genius Verification &amp; High Thinking (Deep Think)
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer;">
        <input type="checkbox" id="ddg-grd-chk" ${settings.aiGrounding ? 'checked' : ''}> Enable Google Search Grounding (Gemini mode)
      </label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-ddg" id="ddg-set-save">Save Settings</button>
        <button class="btn" id="ddg-set-test">Test AI</button>
        <button class="btn" id="ddg-set-cache">Clear Cache</button>
      </div>
      <div id="ddg-ai-test-out" class="ddg-snippet"></div>
    </div>
  </div>`;
  vp.querySelector<HTMLButtonElement>('#ddg-set-save')!.onclick = ddgSaveSettings;
  vp.querySelector<HTMLButtonElement>('#ddg-set-test')!.onclick = () => void ddgTestAI();
  const setPopBtn = vp.querySelector<HTMLButtonElement>('#ddg-set-model-pop');
  if (setPopBtn) {
    setPopBtn.onclick = () => {
      openModelPickerPopover(setPopBtn, (modelId) => {
        settings.aiModel = modelId;
        const mSel = document.getElementById('ddg-model-sel') as HTMLSelectElement | null;
        if (mSel) mSel.value = modelId;
        osHooks.applySettings?.();
        syncAllInlineLevelBars();
        const entry = getModelEntry(modelId);
        toast('AI Model', entry.label, entry.icon);
      });
    };
  }
  vp.querySelector<HTMLButtonElement>('#ddg-set-cache')!.onclick = () => {
    blitzCacheClear();
    toast('Blitz Cache', 'Cleared cache', '⚡');
  };
}

export async function ddgTestAI(): Promise<void> {
  ddgSaveSettings();
  const out = document.getElementById('ddg-ai-test-out');
  if (out) out.textContent = 'Testing…';
  try {
    const res = await runUnifiedAI('What is the capital of France?', [], { depth: settings.aiDepth });
    if (out) out.textContent = `✅ ${res.engineLabel}: ${res.text.slice(0, 120)}`;
  } catch (e: unknown) {
    if (out) out.textContent = `❌ Failed: ${(e instanceof Error ? e.message : '') || 'error'}`;
  }
}

/* ============================================
   9. PLAYABLE BREAKOUT ARCADE GAME
   ============================================ */
export function ddgRenderBreakout(vp: HTMLElement): void {
  vp.innerHTML = `<div class="ddg-home" style="max-width:580px;align-items:center;" id="brk-host">
    <div class="brk-stage" id="brk-stage">
      <div class="brk-hdr"><h2>🕹️ Golden Gate Breakout</h2><div id="brk-hud" class="brk-hud">Score: 0 · Best: 0 · Wave 1 · ❤️ 3</div></div>
      <canvas id="brk-cv" class="brk-canvas"></canvas>
      <div class="brk-controls">
        <button class="brk-pad-btn" id="brk-left" type="button">◀</button>
        <button class="btn btn-ddg" id="brk-rst" type="button" style="border-radius:14px;padding:0 16px;">Restart</button>
        <button class="btn" id="brk-snd" type="button" style="border-radius:14px;padding:0 12px;" title="Toggle Arcade Sound">🔊</button>
        <button class="btn" id="brk-fs" type="button" style="border-radius:14px;padding:0 14px;" title="Play on the entire screen">⛶ Full Screen</button>
        <button class="brk-pad-btn" id="brk-right" type="button">▶</button>
      </div>
    </div>
  </div>`;
  const host = document.getElementById('brk-host')!;
  const stage = document.getElementById('brk-stage')!;
  const cv = document.getElementById('brk-cv') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  const hud = document.getElementById('brk-hud');
  const fsBtn = document.getElementById('brk-fs') as HTMLButtonElement | null;
  const sndBtn = document.getElementById('brk-snd') as HTMLButtonElement | null;

  const fit = () => {
    cv.width = cv.clientWidth || 520;
    cv.height = cv.clientHeight || 320;
  };
  fit();

  interface Brick {
    x: number;
    y: number;
    w: number;
    h: number;
    alive: boolean;
    col: string;
    hi: string;
  }
  interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    col: string;
  }

  let score = 0;
  let best = Number(localStorage.getItem('ddg_brk_best') || '0') || 0;
  let wave = 1;
  let lives = 3;
  let gameOver = false;
  let isFs = false;
  let soundOn = true;
  let paddleGlow = 0;
  const calcPw = () => Math.max(90, Math.min(184, Math.round((cv.width || 520) * 0.175)));
  let pw = calcPw();
  const ph = 13;
  const br = 7.5;
  let px = cv.width / 2 - pw / 2;
  let bx = cv.width / 2;
  let by = cv.height - 60;
  let vx = 3.2;
  let vy = -3.4;
  let bricks: Brick[] = [];
  const trail: Array<{ x: number; y: number }> = [];
  const sparks: Spark[] = [];
  const stars = Array.from({ length: 34 }, (_, i) => ({
    rx: ((i * 73) % 100) / 100,
    ry: ((i * 41) % 88) / 100,
    r: 0.8 + (i % 3) * 0.55,
    ph: i * 0.7,
  }));

  if (sndBtn) {
    sndBtn.onclick = () => {
      soundOn = !soundOn;
      sndBtn.textContent = soundOn ? '🔊' : '🔇';
    };
  }

  const updateHud = () => {
    if (score > best) {
      best = score;
      try {
        localStorage.setItem('ddg_brk_best', String(best));
      } catch {
        // ignore
      }
    }
    if (hud) {
      hud.textContent = gameOver
        ? `Game Over · Score: ${score} · Best: ${best}`
        : `Score: ${score} · Best: ${best} · Wave ${wave} · ❤️ ${lives}`;
    }
  };

  const spawnSparks = (x: number, y: number, col: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1, col });
    }
  };

  const initBricks = () => {
    bricks = [];
    const rows = 4;
    const cols = 8;
    const gap = Math.max(5, Math.round(cv.width * 0.01));
    const padX = Math.max(18, Math.round(cv.width * 0.035));
    const topY = Math.max(28, Math.round(cv.height * 0.1));
    const bh = Math.max(17, Math.min(26, Math.round(cv.height * 0.045)));
    const rowStep = bh + Math.max(6, Math.round(cv.height * 0.02));
    const bw = (cv.width - padX * 2 - gap * (cols - 1)) / cols;
    const palette: Array<[string, string]> = [
      ['#f43f5e', '#fda4af'],
      ['#f97316', '#fdba74'],
      ['#eab308', '#fde047'],
      ['#0ea5e9', '#7dd3fc'],
    ];
    for (let r = 0; r < rows; r++) {
      const [col, hi] = palette[r % palette.length];
      for (let c = 0; c < cols; c++) {
        bricks.push({ x: padX + c * (bw + gap), y: topY + r * rowStep, w: bw, h: bh, alive: true, col, hi });
      }
    }
  };
  initBricks();
  updateHud();

  let moveL = false;
  let moveR = false;
  let raf = 0;
  const setHold = (el: HTMLElement | null, dir: number) => {
    if (!el) return;
    el.onpointerdown = () => {
      if (dir < 0) moveL = true;
      else moveR = true;
    };
    el.onpointerup =
      el.onpointerleave =
      el.onpointercancel =
        () => {
          if (dir < 0) moveL = false;
          else moveR = false;
        };
  };
  setHold(document.getElementById('brk-left'), -1);
  setHold(document.getElementById('brk-right'), 1);

  const movePaddle = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    px = Math.max(4, Math.min(cv.width - pw - 4, (e.clientX - r.left) * (cv.width / Math.max(1, r.width)) - pw / 2));
  };
  cv.addEventListener('pointerdown', (e) => {
    try {
      cv.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    if (gameOver) {
      resetGame();
      return;
    }
    movePaddle(e);
  });
  cv.addEventListener('pointermove', movePaddle);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!cv.isConnected) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }
    if (e.key === 'ArrowLeft') moveL = true;
    else if (e.key === 'ArrowRight') moveR = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') moveL = false;
    else if (e.key === 'ArrowRight') moveR = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const rescaleToCanvas = () => {
    const oldW = cv.width || 520;
    const oldH = cv.height || 320;
    const nw = cv.clientWidth || 520;
    const nh = cv.clientHeight || 320;
    if (Math.abs(nw - oldW) < 4 && Math.abs(nh - oldH) < 4) return;
    const rx = nw / Math.max(1, oldW);
    const ry = nh / Math.max(1, oldH);
    cv.width = nw;
    cv.height = nh;
    pw = calcPw();
    px = Math.max(4, Math.min(cv.width - pw - 4, px * rx));
    bx = Math.max(br, Math.min(cv.width - br, bx * rx));
    by = Math.max(br, Math.min(cv.height - 40, by * ry));
    bricks.forEach((b) => {
      b.x *= rx;
      b.w *= rx;
      b.y *= ry;
      b.h = Math.max(17, Math.min(26, Math.round(nh * 0.045)));
    });
  };

  const brkRO =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          if (!cv.isConnected) {
            brkRO?.disconnect();
            return;
          }
          rescaleToCanvas();
        })
      : null;
  brkRO?.observe(cv);

  let fsNotice: HTMLElement | null = null;
  if (fsBtn) {
    fsBtn.onclick = () => {
      if (isFs) return;
      isFs = true;
      stage.classList.add('is-fullscreen');
      fsNotice = mk('div', 'ddg-res-card', '🕹️ Golden Gate Breakout is running in Full Screen — press Esc or tap ✕ Exit in the top-left corner to return.');
      host.appendChild(fsNotice);
      enterGameFullscreen({
        content: stage,
        onExit: () => {
          isFs = false;
          stage.classList.remove('is-fullscreen');
          fsNotice?.remove();
          fsNotice = null;
          if (host.isConnected) host.appendChild(stage);
          requestAnimationFrame(rescaleToCanvas);
        },
      });
      requestAnimationFrame(rescaleToCanvas);
    };
  }

  const resetGame = () => {
    score = 0;
    wave = 1;
    lives = 3;
    gameOver = false;
    paddleGlow = 0;
    trail.length = 0;
    sparks.length = 0;
    pw = calcPw();
    px = cv.width / 2 - pw / 2;
    bx = cv.width / 2;
    by = cv.height - 60;
    vx = 3.2 * (Math.random() < 0.5 ? 1 : -1);
    vy = -3.4;
    initBricks();
    updateHud();
  };

  document.getElementById('brk-rst')!.onclick = resetGame;

  function step(now: number): void {
    if (!host.isConnected) {
      if (isFs) exitGameFullscreen();
      cancelAnimationFrame(raf);
      brkRO?.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      return;
    }

    if (!gameOver) {
      const moveStep = Math.max(6.8, (cv.width || 520) * 0.0115);
      if (moveL) px = Math.max(4, px - moveStep);
      if (moveR) px = Math.min(cv.width - pw - 4, px + moveStep);

      trail.push({ x: bx, y: by });
      if (trail.length > 9) trail.shift();

      bx += vx;
      by += vy;
      if (paddleGlow > 0) paddleGlow = Math.max(0, paddleGlow - 0.07);

      if (bx - br <= 0) {
        bx = br;
        vx = Math.abs(vx);
        if (soundOn) playArcadeTone(280, 0.04, 'sine', 0.025);
      } else if (bx + br >= cv.width) {
        bx = cv.width - br;
        vx = -Math.abs(vx);
        if (soundOn) playArcadeTone(280, 0.04, 'sine', 0.025);
      }
      if (by - br <= 0) {
        by = br;
        vy = Math.abs(vy);
        if (soundOn) playArcadeTone(320, 0.04, 'sine', 0.025);
      }

      const py = cv.height - 26;
      if (vy > 0 && by + br >= py && by - br <= py + ph && bx >= px - 4 && bx <= px + pw + 4) {
        const hitPos = (bx - (px + pw / 2)) / (pw / 2);
        const speed = Math.min(Math.max(6.6, cv.width * 0.0088), Math.hypot(vx, vy) * 1.015);
        const angle = hitPos * (Math.PI / 3);
        vx = speed * Math.sin(angle);
        vy = -Math.abs(speed * Math.cos(angle));
        by = py - br;
        paddleGlow = 1;
        spawnSparks(bx, py, '#38bdf8', 7);
        if (soundOn) playArcadeTone(430, 0.06, 'triangle', 0.04);
      }

      for (const b of bricks) {
        if (!b.alive) continue;
        if (bx + br > b.x && bx - br < b.x + b.w && by + br > b.y && by - br < b.y + b.h) {
          b.alive = false;
          score += 10 * wave;
          const overlapL = bx + br - b.x;
          const overlapR = b.x + b.w - (bx - br);
          const overlapT = by + br - b.y;
          const overlapB = b.y + b.h - (by - br);
          const minOverlap = Math.min(overlapL, overlapR, overlapT, overlapB);
          if (minOverlap === overlapL || minOverlap === overlapR) vx = -vx;
          else vy = -vy;
          spawnSparks(b.x + b.w / 2, b.y + b.h / 2, b.hi, 12);
          if (soundOn) playArcadeTone(520 + (score % 240), 0.07, 'triangle', 0.04);
          updateHud();
          break;
        }
      }

      if (bricks.every((b) => !b.alive)) {
        wave++;
        initBricks();
        trail.length = 0;
        bx = cv.width / 2;
        by = cv.height - 60;
        const base = Math.min(5.2, 3.3 + wave * 0.28);
        vx = base * (Math.random() < 0.5 ? 1 : -1);
        vy = -(base + 0.2);
        if (soundOn) playArcadeTone(740, 0.14, 'triangle', 0.05);
        updateHud();
        toast(`Wave ${wave - 1} Cleared!`, `Wave ${wave} spawned`, '🕹️');
      }

      if (by - br > cv.height) {
        lives--;
        trail.length = 0;
        if (soundOn) playArcadeTone(170, 0.18, 'sawtooth', 0.035);
        if (lives <= 0) {
          lives = 0;
          gameOver = true;
        } else {
          bx = cv.width / 2;
          by = cv.height - 60;
          vx = 3.2 * (Math.random() < 0.5 ? 1 : -1);
          vy = -3.4;
        }
        updateHud();
      }
    }

    ctx.clearRect(0, 0, cv.width, cv.height);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cv.height);
    bgGrad.addColorStop(0, '#070c18');
    bgGrad.addColorStop(0.55, '#0f172a');
    bgGrad.addColorStop(1, '#111827');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Subtle ambient starfield
    stars.forEach((s) => {
      const a = 0.18 + Math.sin(now * 0.002 + s.ph) * 0.14;
      ctx.fillStyle = `rgba(226,232,240,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.rx * cv.width, s.ry * cv.height, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Beveled glossy bricks
    bricks.forEach((b) => {
      if (!b.alive) return;
      const bGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      bGrad.addColorStop(0, b.hi);
      bGrad.addColorStop(0.35, b.col);
      bGrad.addColorStop(1, b.col);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.beginPath();
      ctx.roundRect(b.x + 2, b.y + 1.5, b.w - 4, Math.max(3, b.h * 0.28), 4);
      ctx.fill();
    });

    // Particle bursts
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.06;
      sp.life -= 0.045;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = sp.life;
      ctx.fillStyle = sp.col;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.6 * sp.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Comet ball trail
    trail.forEach((pt, idx) => {
      const ratio = (idx + 1) / trail.length;
      ctx.fillStyle = `rgba(56,189,248,${(ratio * 0.28).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, br * (0.4 + ratio * 0.52), 0, Math.PI * 2);
      ctx.fill();
    });

    // Paddle with hit glow & top sheen
    const py = cv.height - 26;
    const pGrad = ctx.createLinearGradient(px, py, px + pw, py);
    pGrad.addColorStop(0, '#38bdf8');
    pGrad.addColorStop(0.5, '#60a5fa');
    pGrad.addColorStop(1, '#0a84ff');
    ctx.save();
    ctx.shadowColor = paddleGlow > 0.05 ? '#7dd3fc' : 'rgba(56,189,248,0.45)';
    ctx.shadowBlur = 8 + paddleGlow * 14;
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 6.5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.roundRect(px + 4, py + 2, pw - 8, 3, 3);
    ctx.fill();

    // Glowing ball
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (gameOver) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.76)';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText('Game Over', cv.width / 2, cv.height / 2 - 14);
      ctx.font = '500 13px system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Final Score: ${score} · Best: ${best} — Click canvas or Restart to play again`, cv.width / 2, cv.height / 2 + 14);
    }

    raf = requestAnimationFrame(step);
  }
  raf = requestAnimationFrame(step);
}

/* ============================================
   10. MINI AI TURBO 2.0
   ============================================ */
export function restoreMiniAIPill(): void {
  document.getElementById('miniai-pill')?.classList.remove('open');
  osHooks.openApp?.('miniai');
}

export function openMiniAIQuery(q: string): void {
  osHooks.openApp?.('miniai');
  setTimeout(() => void maiRun(q), 40);
}

let _maiPendingImageRef: ImageReferencePayload | null = null;

function maiRenderRefStrip(): void {
  const slot = document.getElementById('mai-ref-slot');
  if (!slot) return;
  slot.innerHTML = '';
  if (!_maiPendingImageRef) return;
  const strip = mk('div', 'img-ref-strip compact');
  const thumb = mk('img', 'img-ref-thumb');
  thumb.src = _maiPendingImageRef.dataUrl;
  thumb.alt = _maiPendingImageRef.label || 'Reference';
  const txt = mk('span', 'img-ref-txt', `Editing: ${_maiPendingImageRef.label || 'Image'}`);
  const clr = mk('button', 'btn', 'Clear');
  clr.type = 'button';
  clr.style.cssText = 'padding:1px 7px;font-size:10px;';
  clr.onclick = () => {
    _maiPendingImageRef = null;
    maiRenderRefStrip();
    maiSyncModelUI();
  };
  strip.append(thumb, txt, clr);
  slot.appendChild(strip);
}

function maiSyncModelUI(): void {
  const mBtn = document.getElementById('mai-model-btn');
  const entry = getModelEntry(settings.aiModel);
  if (mBtn) {
    mBtn.textContent = `${entry.icon} ${entry.shortLabel} ▾`;
    mBtn.classList.toggle('ultra', isUltraModelSelected());
    mBtn.classList.toggle('gifultra', isGifUltraModelSelected());
    mBtn.classList.toggle('coder', isCodingModelSelected());
    mBtn.classList.toggle('enginex', isEngineXModelSelected());
    mBtn.classList.toggle('imager', isImageModelSelected());
    mBtn.classList.toggle('video', isVideoModelSelected());
    mBtn.classList.toggle('audio', isAudioModelSelected());
  }
  const maiIn = document.getElementById('mai-in') as HTMLInputElement | null;
  if (maiIn) {
    maiIn.placeholder = _maiPendingImageRef
      ? 'Describe edits to apply to this image…'
      : isUltraModelSelected()
      ? 'Search 60 databases with 2.4 Ultra…'
      : isGifUltraModelSelected()
      ? 'Describe a 1080p looping GIF (9:16 or 16:9)…'
      : isEngineXModelSelected()
      ? 'Describe a 3D world, AI & storyline for Engine X…'
      : isCodingModelSelected()
      ? 'Ask DDG Code 27 (e.g. HTML snake game)…'
      : isImageModelSelected()
      ? 'Describe an image or GIF for DDG Image 27…'
      : isVideoModelSelected()
      ? 'Describe a 5s–5m video for DDG Video 27…'
      : isAudioModelSelected()
      ? 'Describe 5s–2h audio for DDG Audio 27…'
      : 'Ask anything (remembered until closed)…';
  }
  const chips = document.getElementById('mai-chips');
  if (chips) {
    chips.innerHTML = '';
    const list = isUltraModelSelected()
      ? ULTRA_STARTER_PROMPTS.slice(0, 4)
      : isGifUltraModelSelected()
      ? GIF_ULTRA_STARTER_PROMPTS.slice(0, 4)
      : isAudioModelSelected()
      ? AUDIO_STARTER_PROMPTS.slice(0, 4)
      : isVideoModelSelected()
      ? VIDEO_STARTER_PROMPTS.slice(0, 4)
      : isImageModelSelected()
      ? IMAGE_STARTER_PROMPTS.slice(0, 4)
      : isEngineXModelSelected()
      ? ENGINE_X_STARTER_PROMPTS.slice(0, 3)
      : isCodingModelSelected()
      ? CODING_STARTER_PROMPTS.slice(0, 4)
      : ['Best video game', 'So which one?', 'Capital of France', 'Element 79', 'Time in Tokyo', '255 to binary', 'What do you remember?'];
    list.forEach((c) => {
      const b = mk('button', 'mai-chip', c);
      b.onclick = () => void maiRun(c);
      chips.appendChild(b);
    });
  }
}

export function mountMiniAI(body: HTMLElement): void {
  const curEntry = getModelEntry(settings.aiModel);
  const curModelLabel = `${curEntry.icon} ${curEntry.shortLabel} ▾`;
  body.innerHTML = `<div class="miniai-root">
    <div class="mai-header">
      <div style="display:flex;align-items:center;gap:7px;font-weight:700;font-size:13px;"><span>✨ Mini AI Turbo 2.0</span><span class="mai-lat-pill turbo" id="mai-lat">Ready</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        <button class="ddg-mem-pill" id="mai-mem-pill">🧠 0</button>
        <button class="btn" id="mai-new-btn" style="padding:2px 7px;font-size:10.5px;">New</button>
        <button class="btn" id="mai-bench-btn" style="padding:2px 7px;font-size:10.5px;">⚡ Bench</button>
        <button class="btn ddg-chat-model-sel${isUltraModelSelected() ? ' ultra' : isGifUltraModelSelected() ? ' gifultra' : isEngineXModelSelected() ? ' enginex' : isCodingModelSelected() ? ' coder' : isImageModelSelected() ? ' imager' : isVideoModelSelected() ? ' video' : isAudioModelSelected() ? ' audio' : ''}" id="mai-model-btn" style="padding:2px 7px;font-size:10.5px;" title="Select AI model (Chat, Coding, Images, Video, or Audio Models)">${esc(curModelLabel)}</button>
        <button class="btn" id="mai-depth-btn" style="padding:2px 7px;font-size:10.5px;">🔬 ${esc(ddgDepthLabel())}</button>
        <button class="btn" id="mai-set-btn" style="padding:2px 7px;font-size:10.5px;" title="AI Settings">⚙️</button>
        <button class="btn" id="mai-pill-btn" style="padding:2px 7px;font-size:10.5px;">Pill</button>
      </div>
    </div>
    <div class="mai-search-area">
      <div id="mai-level-slot"></div>
      <div id="mai-ref-slot"></div>
      <div style="display:flex;gap:6px;">
        <input class="input-glass" id="mai-in" style="flex:1;" placeholder="Ask anything (remembered until closed)…">
        <button class="btn btn-accent" id="mai-go-btn">Go</button>
      </div>
      <div class="mai-chips" id="mai-chips"></div>
    </div>
    <div class="mai-body" id="mai-body"></div>
    <div class="mai-speedlab">
      <div style="display:flex;justify-content:space-between;"><b>Speed Lab</b><span id="mai-hit-rate">Cache Hits: 0 / 0</span></div>
      <div id="mai-bars"></div>
    </div>
  </div>`;

  const maiIn = document.getElementById('mai-in') as HTMLInputElement | null;
  const maiLvlSlot = document.getElementById('mai-level-slot');
  if (maiLvlSlot) maiLvlSlot.appendChild(createInlineLevelBar({ compact: true, focusInput: maiIn, labelText: 'Level:' }));

  body.querySelector<HTMLButtonElement>('#mai-new-btn')!.onclick = maiResetChat;
  body.querySelector<HTMLButtonElement>('#mai-bench-btn')!.onclick = maiRunBlitzBench;
  body.querySelector<HTMLButtonElement>('#mai-set-btn')!.onclick = () => openDDG('ddg://settings');
  body.querySelector<HTMLButtonElement>('#mai-pill-btn')!.onclick = () => {
    osHooks.minimizeWindow?.('miniai');
    document.getElementById('miniai-pill')?.classList.add('open');
  };
  const maiBody = document.getElementById('mai-body');
  if (maiBody) {
    maiBody.addEventListener('ddg-code-update', (ev: Event) => {
      const detail = (ev as CustomEvent<{ prompt?: string; code?: string }>).detail;
      if (!detail?.prompt) return;
      if (detail.code) {
        maiSession.memory.lastCode = detail.code.slice(0, MAX_STORED_CODE_CHARS);
        maiSession.memory.lastCodeLang = 'html';
      }
      void maiRun(detail.prompt, null, detail.code);
    });
  }

  body.querySelector<HTMLButtonElement>('#mai-go-btn')!.onclick = () => void maiRun(maiIn?.value || '');
  if (maiIn) {
    maiIn.onkeydown = (e) => {
      if (e.key === 'Enter') void maiRun(maiIn.value);
    };
  }

  const mp = document.getElementById('mai-mem-pill');
  if (mp) {
    mp.onclick = () =>
      toast('Mini AI Memory', `${maiSession.thread.length} msgs · topic: ${maiSession.memory?.activeTopic || 'none'}`, '🧠');
  }
  const dBtn = document.getElementById('mai-depth-btn');
  if (dBtn) {
    dBtn.onclick = () => {
      settings.aiDepth = ASTRO_DEPTH_KEYS[(ASTRO_DEPTH_KEYS.indexOf(normalizeDepthKey(settings.aiDepth)) + 1) % ASTRO_DEPTH_KEYS.length];
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
    };
  }
  const mBtn = document.getElementById('mai-model-btn');
  if (mBtn) {
    mBtn.onclick = () => {
      openModelPickerPopover(mBtn, (modelId) => {
        settings.aiModel = modelId;
        osHooks.applySettings?.();
        syncAllInlineLevelBars();
        maiSyncModelUI();
        const entry = getModelEntry(modelId);
        toast('Mini AI Model', entry.label, entry.icon);
      });
    };
  }
  maiRenderRefStrip();
  maiSyncModelUI();
  maiRenderHistory();
  setTimeout(() => {
    if (!isTouchActive()) maiIn?.focus();
  }, 40);
}

export function maiUpdateMemPill(): void {
  const mp = document.getElementById('mai-mem-pill');
  if (!mp) return;
  const f = convMemoryCount(maiSession.memory);
  mp.textContent = `🧠 ${maiSession.thread.length}${f ? ` · ${f}★` : ''}`;
}

const _maiActiveLounges = new Map<ChatMessage, BuildLoungeController>();
const _maiActiveWaitPanels = new Map<ChatMessage, ResponseWaitPanelController>();

export function maiResetChat(): void {
  _maiActiveLounges.forEach((l) => l.destroy());
  _maiActiveLounges.clear();
  _maiActiveWaitPanels.forEach((w) => w.destroy());
  _maiActiveWaitPanels.clear();
  _maiPendingImageRef = null;
  maiRenderRefStrip();
  maiSyncModelUI();
  clearMiniAISession();
  maiRenderHistory();
  toast('Mini AI', 'Started a fresh conversation', '✨');
}

async function maiActivateEditRef(item: GeneratedImageItem): Promise<void> {
  _maiPendingImageRef = await snapshotImageItemToPng(item);
  if (!isImageModelSelected()) {
    settings.aiModel = IMAGE_MODEL_ID;
    osHooks.applySettings?.();
    syncAllInlineLevelBars();
  }
  maiRenderRefStrip();
  maiSyncModelUI();
  document.getElementById('mai-in')?.focus();
  toast('Edit Mode', 'Describe edits and press Go', '🎨');
}

async function maiExecuteImageSlot(
  replySlot: ChatMessage,
  q: string,
  sel: ImageStudioSelection,
  refImg: ImageReferencePayload | null
): Promise<void> {
  const lat = document.getElementById('mai-lat');
  const tierCfg = IMAGE_TIER_CONFIG[sel.mode];
  const isGif = sel.outputKind === 'gif';
  const gifCfg = GIF_TIER_CONFIG[sel.gifTier || 'fast'];
  const gifLabelText =
    isGif && sel.gifTier === 'big'
      ? `${gifCfg.label} (${(sel.gifBigRes || '4k').toUpperCase()})`
      : gifCfg.label;
  const t0 = performance.now();

  _maiActiveLounges.get(replySlot)?.destroy();
  _maiActiveLounges.delete(replySlot);

  const lounge = createBuildLounge({
    tierId: isGif && sel.gifTier === 'big' ? 'openworld' : isGif && sel.gifTier === 'hd' ? 'deep' : 'quick',
    compact: true,
    customConfig: isGif
      ? {
          badge: gifCfg.badge,
          label: gifLabelText,
          usesArcadeLounge: gifCfg.usesArcadeLounge,
          autoOpenArcade: gifCfg.autoOpenArcade,
          readyLabel: gifCfg.readyLabel,
        }
      : {
          badge: tierCfg.badge,
          label: tierCfg.label,
          usesArcadeLounge: tierCfg.usesArcadeLounge,
          autoOpenArcade: tierCfg.autoOpenArcade,
          readyLabel: tierCfg.id === 'compare' ? '2 variations ready!' : tierCfg.id === 'ultra' ? 'Masterpiece ready!' : 'Draft ready!',
        },
  });
  _maiActiveLounges.set(replySlot, lounge);

  Object.assign(replySlot, {
    pending: true,
    isError: false,
    images: undefined,
    imageTier: sel.mode,
    imageMeta: {
      outputKind: sel.outputKind,
      gifTier: sel.gifTier,
      gifBigRes: sel.gifBigRes,
      gifPreset: sel.gifPreset,
      gifDurationSec: sel.gifDurationSec,
      mode: sel.mode,
      resolution: sel.resolution,
      aspectRatio: sel.aspectRatio,
      width: sel.width,
      height: sel.height,
      nativeSize: sel.nativeSize,
      prompt: q,
      modelUsed: isGif ? `DDG Image 27 · ${gifLabelText}` : 'DDG Image 27',
      elapsedMs: 0,
    },
    progress: isGif ? `Starting ${gifLabelText}…` : `Starting ${tierCfg.label}…`,
    queryForDepth: q,
  });
  maiRenderHistory();

  try {
    const res = await runImageStudioGeneration(q, sel, {
      referenceImage: refImg,
      onPercent: (pct, st) => lounge.setProgress(pct, st),
    });
    const finalize = () => {
      _maiActiveLounges.get(replySlot)?.destroy();
      _maiActiveLounges.delete(replySlot);
      const ms = res.meta.elapsedMs || performance.now() - t0;
      Object.assign(replySlot, {
        pending: false,
        isError: false,
        text: `Generated ${isGif ? 'GIF ' : ''}**${res.meta.width} × ${res.meta.height}** (${res.meta.aspectRatio})`,
        engineLabel: res.engineLabel,
        images: res.images,
        imageMeta: res.meta,
        imageTier: sel.mode,
        selectedImageIdx: res.images.length > 1 ? 0 : undefined,
        queryForDepth: q,
      });
      if (lat) {
        lat.textContent = `${(ms / 1000).toFixed(1)}s · ${isGif ? 'GIF' : 'Image'}`;
        lat.classList.toggle('turbo', ms <= 4000);
      }
      maiStats.misses++;
      saveMiniAISession();
      maiRenderHistory();
      maiUpdateSpeedLab(isGif ? `GIF ${gifCfg.resLabel}` : 'Image 27', ms, ms <= 4000);
    };
    if (lounge.hasUserInteracted()) {
      lounge.markReady(finalize);
      return;
    }
    finalize();
  } catch (e: unknown) {
    _maiActiveLounges.get(replySlot)?.destroy();
    _maiActiveLounges.delete(replySlot);
    Object.assign(replySlot, {
      pending: false,
      isError: true,
      images: undefined,
      text: `Image generation failed: ${e instanceof Error ? e.message : 'Network error'}`,
      queryForDepth: q,
    });
    saveMiniAISession();
    maiRenderHistory();
  }
}

function maiOpenRerunChooser(msg: ChatMessage): void {
  const b = document.getElementById('mai-body');
  if (!b) return;
  const prompt = msg.queryForDepth || msg.imageMeta?.prompt || 'Image';
  const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
  b.appendChild(tierSlot);
  mountImageStudioPrompt({
    host: tierSlot,
    query: prompt,
    compact: true,
    hasReferenceImage: Boolean(_maiPendingImageRef),
    initialOutputKind: msg.imageMeta?.outputKind === 'gif' ? 'gif' : undefined,
    initialGifTier: msg.imageMeta?.gifTier,
    initialGifBigRes: msg.imageMeta?.gifBigRes,
    initialGifDurationSec: msg.imageMeta?.gifDurationSec,
    initialMode: msg.imageMeta?.mode,
    initialResolution: msg.imageMeta?.resolution,
    onPick: (sel) => {
      tierSlot.remove();
      const refSnap = _maiPendingImageRef;
      _maiPendingImageRef = null;
      maiRenderRefStrip();
      maiSyncModelUI();
      maiSession.thread.push({ role: 'user', text: prompt });
      const slot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: prompt, imageTier: sel.mode };
      maiSession.thread.push(slot);
      void maiExecuteImageSlot(slot, prompt, sel, refSnap);
    },
    onCancel: () => tierSlot.remove(),
  });
  b.scrollTop = b.scrollHeight;
}

async function maiExecuteVideoSlot(
  replySlot: ChatMessage,
  q: string,
  sel: VideoStudioSelection
): Promise<void> {
  const lat = document.getElementById('mai-lat');
  const vidCfg = VIDEO_TIER_CONFIG[sel.videoTier];
  const vidLabelText =
    sel.videoTier === 'big'
      ? `${vidCfg.label} (${(sel.videoBigRes || '4k').toUpperCase()})`
      : vidCfg.label;
  const t0 = performance.now();

  _maiActiveLounges.get(replySlot)?.destroy();
  _maiActiveLounges.delete(replySlot);

  const lounge = createBuildLounge({
    tierId: sel.videoTier === 'big' ? 'openworld' : sel.videoTier === 'hd' ? 'deep' : 'quick',
    compact: true,
    customConfig: {
      badge: vidCfg.badge,
      label: vidLabelText,
      usesArcadeLounge: vidCfg.usesArcadeLounge,
      autoOpenArcade: vidCfg.autoOpenArcade,
      readyLabel: vidCfg.readyLabel,
    },
  });
  const researchPanel = createVideoResearchPanel({ compact: true });
  const skipResearchCtrl = new AbortController();
  researchPanel.setSkipHandler(() => skipResearchCtrl.abort());
  const loungeTrack = lounge.element.querySelector('.lounge-track');
  if (loungeTrack && loungeTrack.parentElement) {
    loungeTrack.after(researchPanel.element);
  } else {
    lounge.element.appendChild(researchPanel.element);
  }
  _maiActiveLounges.set(replySlot, lounge);

  Object.assign(replySlot, {
    pending: true,
    isError: false,
    videoMeta: undefined,
    progress: `Starting ${vidLabelText}…`,
    queryForDepth: q,
  });
  maiRenderHistory();

  try {
    const res = await runVideoStudioGeneration(q, sel, {
      onPercent: (pct, st) => lounge.setProgress(pct, st),
      onResearchEvent: (evt) => researchPanel.update(evt),
      onResearchComplete: (meta) => researchPanel.markDone(meta),
      skipResearchSignal: skipResearchCtrl.signal,
      targetResearchPages: 100,
    });
    const finalize = () => {
      _maiActiveLounges.get(replySlot)?.destroy();
      _maiActiveLounges.delete(replySlot);
      const ms = res.meta.elapsedMs || performance.now() - t0;
      Object.assign(replySlot, {
        pending: false,
        isError: false,
        text: `Directed video **${res.meta.title}** (${res.meta.resLabel}, ${res.meta.durationSec}s)`,
        engineLabel: res.engineLabel,
        videoMeta: res.meta,
        queryForDepth: q,
      });
      if (lat) {
        lat.textContent = `${(ms / 1000).toFixed(1)}s · Video`;
        lat.classList.toggle('turbo', ms <= 4000);
      }
      maiStats.misses++;
      saveMiniAISession();
      maiRenderHistory();
      maiUpdateSpeedLab(`Video ${vidCfg.resLabel}`, ms, ms <= 4000);
    };
    if (lounge.hasUserInteracted()) {
      lounge.markReady(finalize);
      return;
    }
    finalize();
  } catch (e: unknown) {
    _maiActiveLounges.get(replySlot)?.destroy();
    _maiActiveLounges.delete(replySlot);
    Object.assign(replySlot, {
      pending: false,
      isError: true,
      videoMeta: undefined,
      text: `Video generation failed: ${e instanceof Error ? e.message : 'Network error'}`,
      queryForDepth: q,
    });
    saveMiniAISession();
    maiRenderHistory();
  }
}

function maiOpenVideoRerunChooser(msg: ChatMessage): void {
  const b = document.getElementById('mai-body');
  if (!b) return;
  const prompt = msg.queryForDepth || msg.videoMeta?.prompt || 'Video';
  const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
  b.appendChild(tierSlot);
  mountVideoStudioPrompt({
    host: tierSlot,
    query: prompt,
    compact: true,
    initialTier: msg.videoMeta?.videoTier,
    initialBigRes: msg.videoMeta?.videoBigRes,
    initialDurationSec: msg.videoMeta?.durationSec,
    onPick: (sel) => {
      tierSlot.remove();
      maiSession.thread.push({ role: 'user', text: prompt });
      const slot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: prompt };
      maiSession.thread.push(slot);
      void maiExecuteVideoSlot(slot, prompt, sel);
    },
    onCancel: () => tierSlot.remove(),
  });
  b.scrollTop = b.scrollHeight;
}

async function maiExecuteAudioSlot(
  replySlot: ChatMessage,
  q: string,
  sel: AudioStudioSelection
): Promise<void> {
  const lat = document.getElementById('mai-lat');
  const audCfg = AUDIO_TIER_CONFIG[sel.audioTier];
  const t0 = performance.now();
  Object.assign(replySlot, {
    pending: true,
    isError: false,
    audioMeta: undefined,
    progress: `Composing ${audCfg.label} (${audCfg.qualityLabel})…`,
    queryForDepth: q,
  });
  maiRenderHistory();
  try {
    const meta = await runAudioStudioGeneration(q, sel, {
      onProgress: (stage, pct) => {
        replySlot.progress = `${stage} (${pct}%)`;
        if (replySlot._progEl) replySlot._progEl.textContent = replySlot.progress;
      },
    });
    const ms = meta.elapsedMs || performance.now() - t0;
    Object.assign(replySlot, {
      pending: false,
      isError: false,
      text: `Composed audio **${meta.title}** (${meta.qualityLabel}, ${formatAudioDuration(meta.durationSec)})`,
      engineLabel: `DDG Audio 27 · ${audCfg.label} (${meta.qualityLabel})`,
      audioMeta: meta,
      queryForDepth: q,
    });
    if (lat) {
      lat.textContent = `${(ms / 1000).toFixed(1)}s · Audio`;
      lat.classList.toggle('turbo', ms <= 4000);
    }
    maiStats.misses++;
    saveMiniAISession();
    maiRenderHistory();
    maiUpdateSpeedLab(`Audio ${audCfg.label}`, ms, ms <= 4000);
  } catch (e: unknown) {
    Object.assign(replySlot, {
      pending: false,
      isError: true,
      audioMeta: undefined,
      text: `Audio generation failed: ${e instanceof Error ? e.message : 'Error'}`,
      queryForDepth: q,
    });
    saveMiniAISession();
    maiRenderHistory();
  }
}

function maiOpenAudioRerunChooser(msg: ChatMessage): void {
  const b = document.getElementById('mai-body');
  if (!b) return;
  const prompt = msg.queryForDepth || msg.audioMeta?.prompt || 'Ambient audio';
  const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
  b.appendChild(tierSlot);
  mountAudioStudioPrompt({
    container: tierSlot,
    query: prompt,
    initialTier: msg.audioMeta?.audioTier,
    initialDurationSec: msg.audioMeta?.durationSec,
    initialStyle: msg.audioMeta?.style,
    initialChannels: msg.audioMeta?.channels,
    initialFormat: msg.audioMeta?.format,
    initialReverb: msg.audioMeta?.reverb,
    initialWarmth: msg.audioMeta?.warmth,
    initialAutoFade: msg.audioMeta?.autoFade,
    onChoose: (sel) => {
      tierSlot.remove();
      maiSession.thread.push({ role: 'user', text: prompt });
      const slot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: prompt };
      maiSession.thread.push(slot);
      void maiExecuteAudioSlot(slot, prompt, sel);
    },
    onCancel: () => tierSlot.remove(),
  });
  b.scrollTop = b.scrollHeight;
}

export function maiRenderHistory(): void {
  const b = document.getElementById('mai-body');
  if (!b) return;
  maiUpdateMemPill();
  b.innerHTML = '';
  if (!maiSession.thread.length) {
    b.innerHTML = `<div class="mai-card instant"><b>⚡ Blitz Ready + 🧠 Tab Memory</b><br>Ask facts, math, <i>"best video game"</i> → <i>"so which one"</i>, <b>🎨 Image 27</b> for Images &amp; GIFs, <b>🎬 Video 27</b> for 5s–5m videos, or <b>🎧 Audio 27</b> for 5s–2h audio with 44.1/48/96 kHz DSP quality.</div>`;
    return;
  }
  maiSession.thread.forEach((m) => {
    if (m.role === 'user') {
      b.appendChild(mk('div', 'mai-turn-user', m.text));
      return;
    }
    const c = mk('div', 'mai-card ' + (m.isInstant ? 'instant ' : 'ai ') + 'ddg-ai-body');
    if (m.pending) {
      const lounge = _maiActiveLounges.get(m);
      const waitPanel = _maiActiveWaitPanels.get(m);
      if (lounge) {
        c.appendChild(lounge.element);
      } else if (waitPanel) {
        c.appendChild(waitPanel.element);
      } else {
        const pn = mk('div', 'ddg-progress-note', m.progress || 'Scanning…');
        m._progEl = pn;
        c.append(pn, mk('div', 'skel'));
      }
    } else if (m.images?.length) {
      c.appendChild(
        renderImageResultBlock(m, {
          compact: true,
          onSelectCompare: (idx) => {
            m.selectedImageIdx = idx;
            saveMiniAISession();
            maiRenderHistory();
          },
          onEditImage: (item) => void maiActivateEditRef(item),
          onRerun: () => maiOpenRerunChooser(m),
        })
      );
      if (m.engineLabel) c.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
    } else if (m.videoMeta && !m.isError) {
      c.appendChild(
        renderVideoResultBlock(m, {
          compact: true,
          onRerun: () => maiOpenVideoRerunChooser(m),
          onOpenSource: (url) => {
            osHooks.openApp?.('ddg');
            ddgNav(url);
          },
        })
      );
      if (m.engineLabel) c.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
    } else if (m.audioMeta && !m.isError) {
      c.appendChild(
        renderAudioResultBlock(m, {
          onRerun: () => maiOpenAudioRerunChooser(m),
        })
      );
      if (m.engineLabel) c.appendChild(mk('div', 'ddg-engine-tag', m.engineLabel));
    } else {
      const tBar = ddgBuildTelemetryBar(m.stats);
      if (tBar) c.appendChild(tBar);
      c.appendChild(renderSafeMarkdown(m.text || ''));
      if (m.isError && m.imageMeta) {
        const retryBtn = mk('button', 'btn btn-accent', m.imageMeta.outputKind === 'gif' ? '↻ Retry GIF' : '↻ Retry Image');
        retryBtn.type = 'button';
        retryBtn.style.marginTop = '6px';
        retryBtn.onclick = () => {
          const meta = m.imageMeta!;
          void maiExecuteImageSlot(
            m,
            m.queryForDepth || meta.prompt,
            {
              outputKind: meta.outputKind,
              gifTier: meta.gifTier,
              gifBigRes: meta.gifBigRes,
              gifPreset: meta.gifPreset,
              gifDurationSec: meta.gifDurationSec,
              mode: meta.mode,
              resolution: meta.resolution,
              aspectRatio: meta.aspectRatio,
              width: meta.width,
              height: meta.height,
              nativeSize: meta.nativeSize,
            },
            null
          );
        };
        c.appendChild(retryBtn);
      }
      if (m.sources?.length) {
        const sr = mk('div', 'ddg-cite-row');
        ddgAppendSources(sr, m.sources);
        c.appendChild(sr);
      }
    }
    b.appendChild(c);
  });
  b.scrollTop = b.scrollHeight;
}

export function maiUpdateSpeedLab(label: string, ms: number, isFast: boolean): void {
  maiStats.lastBars.unshift({ label, ms, isFast });
  if (maiStats.lastBars.length > 3) maiStats.lastBars.pop();
  const hr = document.getElementById('mai-hit-rate');
  if (hr) hr.textContent = `Cache Hits: ${maiStats.hits} / ${maiStats.hits + maiStats.misses}`;
  const pillMs = document.getElementById('mai-pill-ms');
  if (pillMs) pillMs.textContent = ms < 10 ? ms.toFixed(1) + 'ms' : Math.round(ms) + 'ms';
  const bars = document.getElementById('mai-bars');
  if (!bars) return;
  bars.innerHTML = '';
  maiStats.lastBars.forEach((x) => {
    const row = mk('div', 'mai-bar-row');
    const track = mk('div', 'mai-bar-track');
    const fill = mk('div', 'mai-bar-fill' + (x.isFast ? ' fast' : ''));
    fill.style.width = Math.min(100, Math.max(4, (x.ms / 500) * 100)) + '%';
    track.appendChild(fill);
    row.append(mk('span', '', x.label.slice(0, 12)), track, mk('span', '', x.ms < 10 ? x.ms.toFixed(1) + 'ms' : Math.round(x.ms) + 'ms'));
    bars.appendChild(row);
  });
}

export function maiRunBlitzBench(): void {
  const queries = ['Capital of France', 'Element 79', '255 to binary', 'Time in Tokyo', 'HTTP 429'];
  const times = queries.map((q) => {
    const t0 = performance.now();
    blitzLookupInstantPack(q);
    return Math.max(0.02, performance.now() - t0);
  });
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const rows = queries.map((q, i) => `- **${q}**: ${times[i].toFixed(2)} ms`).join('\n');
  maiSession.thread.push({ role: 'model', text: `### ⚡ Blitz Benchmark\n${rows}\n\nAverage: **${avg.toFixed(2)} ms**`, isInstant: true });
  saveMiniAISession();
  maiRenderHistory();
  maiUpdateSpeedLab('Blitz Bench', avg, true);
}

export async function maiRun(rawQuery: string, forcedDepth: string | null = null, baseCode?: string): Promise<void> {
  const q = String(rawQuery || '').trim();
  const b = document.getElementById('mai-body');
  const lat = document.getElementById('mai-lat');
  if (!q || !b) return;
  const maiIn = document.getElementById('mai-in') as HTMLInputElement | null;
  if (maiIn) maiIn.value = '';
  const historySnap = maiSession.thread.filter((m) => m && !m.pending);
  const userTurn: ChatMessage = { role: 'user', text: q };
  maiSession.thread.push(userTurn);
  const isMemorySensitive =
    /\b(my|mine|me|i|remember|forget|conversation|chat|history|first|previous|last|recap|summarize|its|it|their|they|what about|which one|why|more|else|simpler|number \d|1st|2nd|3rd|and )\b/i.test(
      q
    );
  const mathVal = maiSafeMath(q);
  if (mathVal !== null && !isMemorySensitive && !isImageModelSelected() && !isVideoModelSelected() && !isAudioModelSelected()) {
    const t0 = performance.now();
    maiStats.hits++;
    const ms = performance.now() - t0;
    if (lat) {
      lat.textContent = `${ms.toFixed(2)}ms · Math`;
      lat.classList.add('turbo');
    }
    maiSession.thread.push({
      role: 'model',
      text: `**${q}** = **${mathVal}**`,
      isInstant: true,
      queryForDepth: q,
      stats: { depthLabel: 'Instant Math', elapsedMs: ms },
    });
    saveMiniAISession();
    maiRenderHistory();
    maiUpdateSpeedLab('Math', ms, true);
    return;
  }
  const conv = maiUnitConvert(q);
  if (conv && !isMemorySensitive && !isImageModelSelected() && !isVideoModelSelected() && !isAudioModelSelected()) {
    const t0 = performance.now();
    maiStats.hits++;
    const ms = performance.now() - t0;
    if (lat) {
      lat.textContent = `${ms.toFixed(2)}ms · Units`;
      lat.classList.add('turbo');
    }
    maiSession.thread.push({
      role: 'model',
      text: conv,
      isInstant: true,
      queryForDepth: q,
      stats: { depthLabel: 'Unit Engine', elapsedMs: ms },
    });
    saveMiniAISession();
    maiRenderHistory();
    maiUpdateSpeedLab('Units', ms, true);
    return;
  }

  const executeMiniAI = async (coderTier?: CoderTierId, engineXTier?: EngineXTierId) => {
    const depthKey = normalizeDepthKey(forcedDepth || settings.aiDepth);
    const t0 = performance.now();
    const useLounge = Boolean(engineXTier || (coderTier && CODER_TIER_CONFIG[coderTier].usesArcadeLounge));
    const initProgress = engineXTier
      ? `Starting ${ENGINE_X_TIER_CONFIG[engineXTier].badge}…`
      : coderTier
      ? `Starting ${CODER_TIER_CONFIG[coderTier].badge}…`
      : `Starting ${AI_DEPTH_CONFIG[depthKey].label}…`;
    const replySlot: ChatMessage = {
      role: 'model',
      text: '',
      pending: true,
      progress: initProgress,
      queryForDepth: q,
      depthKey,
      coderTier,
      engineXTier,
    };
    let lounge: BuildLoungeController | null = null;
    let waitPanel: ResponseWaitPanelController | null = null;
    if (useLounge && engineXTier) {
      const exCfg = ENGINE_X_TIER_CONFIG[engineXTier];
      lounge = createBuildLounge({
        tierId: engineXTier === 'slice' ? 'deep' : 'openworld',
        compact: true,
        customConfig: {
          badge: exCfg.badge,
          label: exCfg.label,
          usesArcadeLounge: exCfg.usesArcadeLounge,
          autoOpenArcade: exCfg.autoOpenArcade,
          readyLabel: exCfg.readyLabel,
        },
      });
      _maiActiveLounges.set(replySlot, lounge);
    } else if (useLounge && coderTier) {
      lounge = createBuildLounge({ tierId: coderTier, compact: true });
      _maiActiveLounges.set(replySlot, lounge);
    } else {
      waitPanel = createResponseWaitPanel({ initialStage: initProgress, compact: true });
      _maiActiveWaitPanels.set(replySlot, waitPanel);
    }
    maiSession.thread.push(replySlot);
    maiRenderHistory();
    try {
      const res = await runUnifiedAI(q, historySnap, {
        depth: depthKey,
        coderTier,
        engineXTier,
        baseCode,
        topic: maiSession.lastTopic,
        convMemory: maiSession.memory,
        onProgress: (txt) => {
          replySlot.progress = txt;
          if (replySlot._progEl) replySlot._progEl.textContent = txt;
          waitPanel?.setStage(txt);
        },
        onPercent: (pct, st) => {
          lounge?.setProgress(pct, st);
        },
      });
      const finalize = () => {
        _maiActiveLounges.get(replySlot)?.destroy();
        _maiActiveLounges.delete(replySlot);
        _maiActiveWaitPanels.get(replySlot)?.destroy();
        _maiActiveWaitPanels.delete(replySlot);
        const ms = typeof res.stats?.ttfpMs === 'number' ? res.stats.ttfpMs : performance.now() - t0;
        Object.assign(replySlot, {
          pending: false,
          text: res.text || 'Done.',
          sources: res.sources || [],
          stats: res.stats || null,
          isInstant: res.engine === 'pack' || res.engine === 'memory',
          topic: res.topic || maiSession.lastTopic,
          coderTier,
        });
        maiSession.lastTopic = res.topic || maiSession.lastTopic;
        if (lat) {
          const fmt = ms < 10 ? ms.toFixed(1) + 'ms' : ms < 1000 ? Math.round(ms) + 'ms' : (ms / 1000).toFixed(2) + 's';
          lat.textContent = res.engine === 'astro' ? `🚀 ${fmt}` : fmt;
          lat.classList.toggle('turbo', ms <= 100);
        }
        maiStats.misses++;
        saveMiniAISession();
        maiRenderHistory();
        maiUpdateSpeedLab(
          res.engine === 'memory' ? 'Memory' : res.engine === 'pack' ? 'Blitz Pack' : res.engine === 'astro' ? '2.1 Astro' : 'AI',
          ms,
          ms <= 100
        );
      };
      if (lounge && lounge.hasUserInteracted()) {
        lounge.markReady(finalize);
        return;
      }
      if (waitPanel && waitPanel.hasUserInteracted()) {
        waitPanel.markReady(finalize);
        return;
      }
      finalize();
    } catch {
      _maiActiveLounges.get(replySlot)?.destroy();
      _maiActiveLounges.delete(replySlot);
      _maiActiveWaitPanels.get(replySlot)?.destroy();
      _maiActiveWaitPanels.delete(replySlot);
      Object.assign(replySlot, { pending: false, text: 'Could not reach sources right now.', isError: true });
      saveMiniAISession();
      maiRenderHistory();
    }
  };

  const wantAudio =
    !forcedDepth &&
    !baseCode &&
    !_maiPendingImageRef &&
    (isAudioModelSelected() ||
      (!isCodingModelSelected() && !isEngineXModelSelected() && !isImageModelSelected() && !isVideoModelSelected() && shouldPromptAudioStudio(q)));

  if (wantAudio) {
    maiRenderHistory();
    const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
    b.appendChild(tierSlot);
    mountAudioStudioPrompt({
      container: tierSlot,
      query: q,
      onChoose: (sel) => {
        tierSlot.remove();
        const replySlot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: q };
        maiSession.thread.push(replySlot);
        void maiExecuteAudioSlot(replySlot, q, sel);
      },
      onCancel: () => {
        tierSlot.remove();
        const idx = maiSession.thread.indexOf(userTurn);
        if (idx >= 0) maiSession.thread.splice(idx, 1);
        saveMiniAISession();
        maiRenderHistory();
      },
    });
    b.scrollTop = b.scrollHeight;
    return;
  }

  const wantVideo =
    !forcedDepth &&
    !baseCode &&
    !_maiPendingImageRef &&
    (isVideoModelSelected() ||
      (!isCodingModelSelected() && !isEngineXModelSelected() && !isImageModelSelected() && !isAudioModelSelected() && shouldPromptVideoStudio(q)));

  if (wantVideo) {
    maiRenderHistory();
    const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
    b.appendChild(tierSlot);
    mountVideoStudioPrompt({
      host: tierSlot,
      query: q,
      compact: true,
      onPick: (sel) => {
        tierSlot.remove();
        const replySlot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: q };
        maiSession.thread.push(replySlot);
        void maiExecuteVideoSlot(replySlot, q, sel);
      },
      onCancel: () => {
        tierSlot.remove();
        const idx = maiSession.thread.indexOf(userTurn);
        if (idx >= 0) maiSession.thread.splice(idx, 1);
        saveMiniAISession();
        maiRenderHistory();
      },
    });
    b.scrollTop = b.scrollHeight;
    return;
  }

  const wantImage =
    !forcedDepth &&
    !baseCode &&
    (Boolean(_maiPendingImageRef) ||
      isImageModelSelected() ||
      (!isCodingModelSelected() && !isEngineXModelSelected() && !isVideoModelSelected() && !isAudioModelSelected() && shouldPromptImageStudio(q, false)));

  if (wantImage) {
    maiRenderHistory();
    const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
    b.appendChild(tierSlot);
    mountImageStudioPrompt({
      host: tierSlot,
      query: q,
      compact: true,
      hasReferenceImage: Boolean(_maiPendingImageRef),
      onPick: (sel) => {
        tierSlot.remove();
        const refSnap = _maiPendingImageRef;
        _maiPendingImageRef = null;
        maiRenderRefStrip();
        maiSyncModelUI();
        const replySlot: ChatMessage = { role: 'model', text: '', pending: true, queryForDepth: q, imageTier: sel.mode };
        maiSession.thread.push(replySlot);
        void maiExecuteImageSlot(replySlot, q, sel, refSnap);
      },
      onCancel: () => {
        tierSlot.remove();
        const idx = maiSession.thread.indexOf(userTurn);
        if (idx >= 0) maiSession.thread.splice(idx, 1);
        saveMiniAISession();
        maiRenderHistory();
      },
    });
    b.scrollTop = b.scrollHeight;
    return;
  }

  if (!forcedDepth && shouldPromptEngineXTier(q)) {
    maiRenderHistory();
    const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
    b.appendChild(tierSlot);
    mountEngineXTierPrompt({
      host: tierSlot,
      query: q,
      compact: true,
      onPick: (exTier) => {
        tierSlot.remove();
        void executeMiniAI(undefined, exTier);
      },
      onCancel: () => {
        tierSlot.remove();
        const idx = maiSession.thread.indexOf(userTurn);
        if (idx >= 0) maiSession.thread.splice(idx, 1);
        saveMiniAISession();
        maiRenderHistory();
      },
    });
    b.scrollTop = b.scrollHeight;
    return;
  }

  if (!forcedDepth && (baseCode || shouldPromptCoderTier(q, Boolean(maiSession.memory?.lastCode)))) {
    maiRenderHistory();
    const tierSlot = mk('div', 'mai-card ai ddg-ai-body');
    b.appendChild(tierSlot);
    mountCoderTierPrompt({
      host: tierSlot,
      query: q,
      compact: true,
      onPick: (tier) => {
        tierSlot.remove();
        void executeMiniAI(tier);
      },
      onCancel: () => {
        tierSlot.remove();
        const idx = maiSession.thread.indexOf(userTurn);
        if (idx >= 0) maiSession.thread.splice(idx, 1);
        saveMiniAISession();
        maiRenderHistory();
      },
    });
    b.scrollTop = b.scrollHeight;
    return;
  }

  void executeMiniAI();
}

/* ============================================
   11. FINDER
   ============================================ */
export function finderNav(p: string): void {
  finderState.curPath = p;
  renderFinder();
}

export function mountFinder(body: HTMLElement): void {
  body.innerHTML = `<div class="app-sidebar" id="finder-sb">
    <div class="sb-item active" data-fp="/Desktop">🖥️ Desktop</div>
    <div class="sb-item" data-fp="/Documents">📄 Documents</div>
    <div class="sb-item" data-fp="/Downloads">⬇️ Downloads</div>
    <div class="sb-item" data-fp="/Trash">🗑️ Trash</div>
  </div>
  <div style="flex:1;display:flex;flex-direction:column;min-width:0;">
    <div style="padding:9px 14px;border-bottom:0.5px solid var(--border-subtle);display:flex;justify-content:space-between;align-items:center;"><b id="finder-path">/Desktop</b><button class="btn" id="finder-new-btn">+ New File</button></div>
    <div class="finder-grid" id="finder-grid"></div>
  </div>`;
  body.querySelectorAll<HTMLElement>('[data-fp]').forEach((item) => {
    item.onclick = () => finderNav(item.dataset.fp || '/Desktop');
  });
  document.getElementById('finder-new-btn')!.onclick = () => {
    const name = 'Note_' + (Math.floor(Math.random() * 900) + 100) + '.txt';
    vfs[finderState.curPath].children = vfs[finderState.curPath].children || [];
    vfs[finderState.curPath].children!.push(name);
    vfs[finderState.curPath + '/' + name] = { type: 'file', name, content: 'Created in macOS 27 Golden Gate.' };
    renderFinder();
    osHooks.renderDesktopIcons?.();
    toast('File Created', name, '📄');
  };
  renderFinder();
}

export function renderFinder(): void {
  const pathEl = document.getElementById('finder-path');
  const grid = document.getElementById('finder-grid');
  if (!pathEl || !grid) return;
  document.querySelectorAll<HTMLElement>('[data-fp]').forEach((el) => {
    el.classList.toggle('active', el.dataset.fp === finderState.curPath);
  });
  pathEl.textContent = finderState.curPath;
  grid.innerHTML = '';
  const items = vfs[finderState.curPath]?.children || [];
  if (!items.length) {
    grid.innerHTML = '<div style="opacity:0.6;font-size:12px;">Folder is empty</div>';
    return;
  }
  items.forEach((name) => {
    const full = finderState.curPath + '/' + name;
    const item = mk('div', 'f-item');
    const ic = mk('div', '', '📄');
    ic.style.fontSize = '30px';
    item.append(ic, mk('div', '', name));
    item.onclick = () => openFileModal(full);
    grid.appendChild(item);
  });
}

export function openFileModal(path: string): void {
  const f = vfs[path];
  if (!f) return;
  const ov = mk('div', 'ddg-lightbox');
  ov.onclick = (e) => {
    if (e.target === ov) ov.remove();
  };
  const box = mk('div', 'ddg-res-card');
  box.style.cssText = 'width:min(460px,92vw);padding:16px;display:flex;flex-direction:column;gap:8px;cursor:default;';
  box.appendChild(mk('h3', '', f.name));
  const ta = mk('textarea', 'input-glass');
  ta.style.cssText = 'width:100%;height:150px;resize:vertical;';
  ta.value = f.content || '';
  const row = mk('div');
  row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
  const save = mk('button', 'btn btn-accent', 'Save');
  save.onclick = () => {
    f.content = ta.value;
    ov.remove();
    toast('Saved', f.name, '💾');
  };
  const close = mk('button', 'btn', 'Close');
  close.onclick = () => ov.remove();
  row.append(close, save);
  box.append(ta, row);
  ov.appendChild(box);
  document.body.appendChild(ov);
}

/* ============================================
   12. NOTES (WITH APPLE PENCIL SKETCHPAD)
   ============================================ */
export function createNote(): void {
  const n = { id: uid(), title: 'Untitled Note', body: '' };
  notesState.data.unshift(n);
  notesState.activeNote = n.id;
  renderNotesUI();
}

export function getSketchData(noteId: string | null | undefined): { strokes: SketchStroke[] } {
  const k = noteId || '_default';
  if (!notesState.sketches.has(k)) notesState.sketches.set(k, { strokes: [] });
  return notesState.sketches.get(k)!;
}

export function drawSingleSketchStroke(ctx: CanvasRenderingContext2D, stroke: SketchStroke): void {
  const pts = stroke?.pts;
  if (!pts || !pts.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const sens = Math.max(0.5, Math.min(2, Number(settings.pencilSensitivity) || 1));
  const widthFor = (pt: SketchStroke['pts'][number]) => {
    const base = stroke.tool === 'marker' ? stroke.size * 3.1 : stroke.tool === 'eraser' ? stroke.size * 3.4 : stroke.size;
    if (stroke.tool === 'eraser') return base;
    if (pt.type === 'pen') {
      const p = Math.max(0.05, Math.min(1, pt.p || 0.5));
      const tiltBoost = stroke.tool === 'marker' ? 1 + Math.min(0.9, Math.hypot(pt.tx || 0, pt.ty || 0) / 55) : 1;
      return Math.max(1, base * (0.28 + Math.pow(p, 1 / sens) * 1.45) * tiltBoost);
    }
    return base;
  };
  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.globalAlpha = 1;
  } else if (stroke.tool === 'marker') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = widthFor(pts[0]);
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) * 0.5, (pts[i].y + pts[i + 1].y) * 0.5);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.globalAlpha = 1;
  }
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, widthFor(pts[0]) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    ctx.beginPath();
    ctx.lineWidth = (widthFor(a) + widthFor(b)) * 0.5;
    if (i > 1) {
      const prev = pts[i - 2];
      ctx.moveTo((prev.x + a.x) * 0.5, (prev.y + a.y) * 0.5);
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    } else {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  ctx.beginPath();
  ctx.lineWidth = widthFor(last);
  ctx.moveTo((prev.x + last.x) * 0.5, (prev.y + last.y) * 0.5);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export function mountNotes(body: HTMLElement): void {
  body.innerHTML = `<div class="app-sidebar" id="notes-list"></div>
    <div style="flex:1;display:flex;flex-direction:column;padding:12px;gap:8px;min-width:0;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-accent" id="notes-new-btn">+ New Note</button>
        <button class="btn" id="notes-sketch-btn">✏️ Toggle Sketch</button>
      </div>
      <div id="notes-editor-slot" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0;"></div>
    </div>`;
  body.querySelector<HTMLButtonElement>('#notes-new-btn')!.onclick = createNote;
  body.querySelector<HTMLButtonElement>('#notes-sketch-btn')!.onclick = () => {
    notesState.sketchMode = !notesState.sketchMode;
    renderNotesUI();
  };
  renderNotesUI();
}

export function renderNotesUI(): void {
  const list = document.getElementById('notes-list');
  const slot = document.getElementById('notes-editor-slot');
  if (!list || !slot) return;
  list.innerHTML = '';
  notesState.data.forEach((n) => {
    const item = mk('div', 'sb-item' + (n.id === notesState.activeNote ? ' active' : ''), n.title || 'Untitled');
    item.onclick = () => {
      notesState.activeNote = n.id;
      renderNotesUI();
    };
    list.appendChild(item);
  });
  slot.innerHTML = '';
  if (notesState.sketchMode) {
    const curNote = notesState.data.find((n) => n.id === notesState.activeNote) || notesState.data[0];
    const sketch = getSketchData(curNote?.id);

    const toolbar = mk('div', 'sketch-toolbar');
    const mkToolBtn = (key: 'pen' | 'marker' | 'eraser', label: string) => {
      const b = mk('button', 'btn' + (notesState.toolState.tool === key ? ' btn-accent' : ''), label);
      b.style.cssText = 'padding:4px 9px;font-size:11.5px;';
      b.onclick = () => {
        notesState.toolState.tool = key;
        renderNotesUI();
      };
      return b;
    };
    toolbar.append(mkToolBtn('pen', '🖊 Pen'), mkToolBtn('marker', '🖍 Highlight'), mkToolBtn('eraser', '◻ Eraser'));

    SKETCH_COLORS.forEach((col) => {
      const sw = mk('button', 'sketch-swatch' + (notesState.toolState.color === col ? ' active' : ''));
      sw.style.background = col;
      sw.title = col;
      sw.onclick = () => {
        notesState.toolState.color = col;
        if (notesState.toolState.tool === 'eraser') notesState.toolState.tool = 'pen';
        renderNotesUI();
      };
      toolbar.appendChild(sw);
    });

    const szWrap = mk('div');
    szWrap.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:11px;';
    const szLbl = mk('span', '', `${notesState.toolState.size}px`);
    const szIn = mk('input', 'glass-slider');
    szIn.type = 'range';
    szIn.min = '2';
    szIn.max = '18';
    szIn.value = String(notesState.toolState.size);
    szIn.style.width = '70px';
    szIn.oninput = () => {
      notesState.toolState.size = Number(szIn.value);
      szLbl.textContent = `${notesState.toolState.size}px`;
    };
    szWrap.append(szIn, szLbl);
    toolbar.appendChild(szWrap);

    const palmBtn = mk(
      'button',
      'btn' + (settings.pencilOnly ? ' btn-accent' : ''),
      settings.pencilOnly ? '✏️ Pencil Only' : '✋ Touch+Pen'
    );
    palmBtn.style.cssText = 'padding:4px 9px;font-size:11.5px;';
    palmBtn.title = 'Palm rejection: ignore finger touches while drawing with Apple Pencil';
    palmBtn.onclick = () => {
      settings.pencilOnly = !settings.pencilOnly;
      osHooks.applySettings?.();
      renderNotesUI();
    };

    const paperBtn = mk('button', 'btn', notesState.toolState.paper ? '🌙 Dark' : '📄 Paper');
    paperBtn.style.cssText = 'padding:4px 9px;font-size:11.5px;';
    paperBtn.onclick = () => {
      notesState.toolState.paper = !notesState.toolState.paper;
      renderNotesUI();
    };

    const undoBtn = mk('button', 'btn', '↶ Undo');
    undoBtn.style.cssText = 'padding:4px 9px;font-size:11.5px;';

    const clearBtn = mk('button', 'btn', 'Clear');
    clearBtn.style.cssText = 'padding:4px 9px;font-size:11.5px;';

    const exportBtn = mk('button', 'btn', '↓ PNG');
    exportBtn.style.cssText = 'padding:4px 9px;font-size:11.5px;';

    toolbar.append(palmBtn, paperBtn, undoBtn, clearBtn, exportBtn);

    const wrap = mk('div', 'sketch-canvas-wrap' + (notesState.toolState.paper ? ' paper' : ''));
    const cv = mk('canvas', 'sketch-canvas');
    const hud = mk('div', 'pen-hud-pill', settings.pencilOnly ? '✏️ Ready (Pencil Only)' : '✏️ Pen / Touch Ready');
    wrap.append(cv, hud);
    slot.append(toolbar, wrap);

    const ctx = cv.getContext('2d')!;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    const redrawAll = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sketch.strokes.forEach((s) => drawSingleSketchStroke(ctx, s));
    };
    const resizeAndRedraw = () => {
      if (!wrap.isConnected) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = wrap.getBoundingClientRect();
      const cw = Math.max(120, Math.round(r.width));
      const ch = Math.max(120, Math.round(r.height));
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
      redrawAll();
    };

    undoBtn.onclick = () => {
      sketch.strokes.pop();
      redrawAll();
    };
    clearBtn.onclick = () => {
      sketch.strokes = [];
      redrawAll();
    };
    exportBtn.onclick = () => {
      const off = document.createElement('canvas');
      off.width = cv.width;
      off.height = cv.height;
      const octx = off.getContext('2d')!;
      octx.fillStyle = notesState.toolState.paper ? '#f8fafc' : '#0f172a';
      octx.fillRect(0, 0, off.width, off.height);
      octx.drawImage(cv, 0, 0);
      const a = document.createElement('a');
      a.download = (curNote?.title || 'sketch').replace(/[^a-z0-9_-]+/gi, '_') + '.png';
      a.href = off.toDataURL('image/png');
      a.click();
      toast('Sketch Exported', a.download, '🖼️');
    };

    let activePointerId: number | null = null;
    let curStroke: SketchStroke | null = null;
    const samplePt = (ev: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return {
        x: ev.clientX - r.left,
        y: ev.clientY - r.top,
        p: typeof ev.pressure === 'number' ? ev.pressure : 0.5,
        tx: typeof ev.tiltX === 'number' ? ev.tiltX : 0,
        ty: typeof ev.tiltY === 'number' ? ev.tiltY : 0,
        type: ev.pointerType || 'mouse',
      };
    };
    const updateHud = (ev: PointerEvent) => {
      const pt = ev.pointerType || 'mouse';
      if (pt === 'pen') {
        const pct = Math.round(Math.max(0, Math.min(1, ev.pressure || 0)) * 100);
        hud.textContent = `✏️ Pencil · ${pct}% · Tilt ${Math.round(ev.tiltX || 0)}°/${Math.round(ev.tiltY || 0)}°`;
      } else if (pt === 'touch') {
        hud.textContent = settings.pencilOnly ? '✋ Palm ignored' : '👆 Touch Drawing';
      } else {
        hud.textContent = '🖱️ Mouse Drawing';
      }
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (settings.pencilOnly && e.pointerType === 'touch') {
        updateHud(e);
        return;
      }
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        cv.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      curStroke = { tool: notesState.toolState.tool, color: notesState.toolState.color, size: notesState.toolState.size, pts: [samplePt(e)] };
      sketch.strokes.push(curStroke);
      updateHud(e);
      redrawAll();
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'pen' && activePointerId === null) {
        hud.textContent = `✏️ Pencil Hover · ${Math.round(Math.abs(e.tiltX || 0))}°`;
        return;
      }
      if (activePointerId !== e.pointerId || !curStroke) return;
      e.preventDefault();
      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      events.forEach((ev) => curStroke!.pts.push(samplePt(ev)));
      updateHud(e);
      redrawAll();
    });
    const endStroke = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      try {
        cv.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      activePointerId = null;
      curStroke = null;
    };
    cv.addEventListener('pointerup', endStroke);
    cv.addEventListener('pointercancel', endStroke);

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (!cv.isConnected) {
          ro.disconnect();
          return;
        }
        resizeAndRedraw();
      });
      ro.observe(wrap);
    }
    setTimeout(resizeAndRedraw, 0);
    return;
  }

  const cur = notesState.data.find((n) => n.id === notesState.activeNote) || notesState.data[0];
  if (!cur) return;
  const tIn = mk('input', 'input-glass');
  tIn.value = cur.title;
  tIn.placeholder = 'Title';
  tIn.oninput = () => {
    cur.title = tIn.value;
    renderNotesListOnly();
  };
  const bIn = mk('textarea', 'input-glass');
  bIn.style.cssText = 'flex:1;resize:none;line-height:1.5;';
  bIn.value = cur.body;
  bIn.placeholder = 'Write your note…';
  bIn.oninput = () => {
    cur.body = bIn.value;
  };
  slot.append(tIn, bIn);
}

function renderNotesListOnly(): void {
  const list = document.getElementById('notes-list');
  if (!list) return;
  list.innerHTML = '';
  notesState.data.forEach((n) => {
    const item = mk('div', 'sb-item' + (n.id === notesState.activeNote ? ' active' : ''), n.title || 'Untitled');
    item.onclick = () => {
      notesState.activeNote = n.id;
      renderNotesUI();
    };
    list.appendChild(item);
  });
}

/* ============================================
   13. TERMINAL
   ============================================ */
export function setTermTheme(t: 'dark' | 'brew' | 'ocean'): void {
  termState.theme = t;
  const w = document.getElementById('term-wrap');
  if (w) w.className = 'term-wrap ' + t;
}

export function mountTerminal(body: HTMLElement): void {
  body.innerHTML = `<div class="term-wrap ${termState.theme}" id="term-wrap">
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <button class="btn" data-tt="dark" style="padding:2px 8px;font-size:10.5px;">Dark</button>
      <button class="btn" data-tt="brew" style="padding:2px 8px;font-size:10.5px;">Homebrew</button>
      <button class="btn" data-tt="ocean" style="padding:2px 8px;font-size:10.5px;">Ocean</button>
    </div>
    <div id="term-out" style="flex:1;overflow-y:auto;white-space:pre-wrap;line-height:1.5;">macOS 27 Golden Gate zsh — type "help" for commands.\n</div>
    <div style="display:flex;gap:6px;align-items:center;margin-top:6px;">
      <span style="opacity:0.7;">guest@goldengate ~ %</span>
      <input id="term-in" style="flex:1;background:transparent;border:none;outline:none;color:inherit;font-family:inherit;" autocomplete="off">
    </div>
  </div>`;
  body.querySelectorAll<HTMLButtonElement>('[data-tt]').forEach((b) => {
    b.onclick = () => setTermTheme((b.dataset.tt as 'dark' | 'brew' | 'ocean') || 'dark');
  });
  const inp = document.getElementById('term-in') as HTMLInputElement | null;
  if (inp) {
    inp.onkeydown = (e) => {
      if (e.key === 'Enter') {
        runTermCmd(inp.value);
        inp.value = '';
      }
    };
  }
}

export function runTermCmd(raw: string): void {
  const out = document.getElementById('term-out');
  if (!out) return;
  const cmd = raw.trim();
  out.textContent += `\nguest@goldengate ~ % ${cmd}\n`;
  if (cmd === 'help') out.textContent += 'Commands: help, ls, date, whoami, uname, clear, edu, ai <question>, savecode, resume <digits>\n';
  else if (cmd === 'ls') out.textContent += (vfs['/Desktop']?.children || []).join('  ') + '\n';
  else if (cmd === 'date') out.textContent += new Date().toString() + '\n';
  else if (cmd === 'whoami') out.textContent += 'guest\n';
  else if (cmd === 'uname') out.textContent += 'Darwin GoldenGate 27.0.0 WebOS\n';
  else if (cmd === 'clear') out.textContent = '';
  else if (cmd === 'edu') {
    osHooks.openApp?.('edu');
    out.textContent += 'Opened EDU Essay Studio.\n';
  } else if (cmd === 'savecode') {
    try {
      const res = generateResumeCode();
      out.textContent += `⚡ Generated ${res.digits.toLocaleString()} digits in ${res.genMs.toFixed(2)}ms (target ≤100ms).\n`;
      openResumeModal(res);
    } catch (err: unknown) {
      out.textContent += `❌ ${err instanceof Error ? err.message : 'Error'}\n`;
    }
  } else if (cmd.startsWith('resume ')) {
    const code = cmd.slice(7).trim();
    out.textContent += 'Resuming state from numeric code…\n';
    resumeFromCode(code)
      .then((info) => {
        const o = document.getElementById('term-out');
        if (o) {
          o.textContent += `✅ Resumed: ${info.summary}\n`;
          o.scrollTop = o.scrollHeight;
        }
      })
      .catch((err: unknown) => {
        const o = document.getElementById('term-out');
        if (o) {
          o.textContent += `❌ ${err instanceof Error ? err.message : 'Invalid code'}\n`;
          o.scrollTop = o.scrollHeight;
        }
      });
  } else if (cmd.startsWith('ai ')) {
    openMiniAIQuery(cmd.slice(3));
  } else if (cmd) {
    out.textContent += `zsh: command not found: ${cmd}\n`;
  }
  out.scrollTop = out.scrollHeight;
}

/* ============================================
   14. CALCULATOR
   ============================================ */
export function mountCalculator(body: HTMLElement): void {
  body.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;padding:12px;gap:10px;">
    <div id="calc-disp" style="text-align:right;font-size:38px;font-weight:300;padding:8px 10px;border-radius:12px;background:var(--input-bg);overflow:hidden;">${esc(calcState.buf)}</div>
    <div class="calc-grid">
      <button class="calc-btn fn" data-ck="C">AC</button>
      <button class="calc-btn fn" data-ck="±">±</button>
      <button class="calc-btn fn" data-ck="%">%</button>
      <button class="calc-btn op" data-ck="/">÷</button>
      <button class="calc-btn" data-ck="7">7</button><button class="calc-btn" data-ck="8">8</button><button class="calc-btn" data-ck="9">9</button><button class="calc-btn op" data-ck="*">×</button>
      <button class="calc-btn" data-ck="4">4</button><button class="calc-btn" data-ck="5">5</button><button class="calc-btn" data-ck="6">6</button><button class="calc-btn op" data-ck="-">−</button>
      <button class="calc-btn" data-ck="1">1</button><button class="calc-btn" data-ck="2">2</button><button class="calc-btn" data-ck="3">3</button><button class="calc-btn op" data-ck="+">+</button>
      <button class="calc-btn zero" data-ck="0">0</button><button class="calc-btn" data-ck=".">.</button><button class="calc-btn op" data-ck="=">=</button>
    </div>
  </div>`;
  body.querySelectorAll<HTMLButtonElement>('[data-ck]').forEach((b) => {
    b.onclick = () => calcKey(b.dataset.ck || '');
  });
}

export function calcKey(k: string): void {
  if (k === 'C') {
    calcState.buf = '0';
    calcState.prev = null;
    calcState.op = null;
    calcState.fresh = true;
  } else if (k === '±') {
    calcState.buf = String(-parseFloat(calcState.buf || '0'));
  } else if (k === '%') {
    calcState.buf = String(parseFloat(calcState.buf || '0') / 100);
  } else if ('+-*/'.includes(k)) {
    calcState.prev = parseFloat(calcState.buf);
    calcState.op = k;
    calcState.fresh = true;
  } else if (k === '=') {
    if (calcState.op && calcState.prev !== null) {
      const cur = parseFloat(calcState.buf);
      const res =
        calcState.op === '+'
          ? calcState.prev + cur
          : calcState.op === '-'
          ? calcState.prev - cur
          : calcState.op === '*'
          ? calcState.prev * cur
          : cur === 0
          ? 0
          : calcState.prev / cur;
      calcState.buf = String(Number(res.toFixed(8)));
      calcState.op = null;
      calcState.prev = null;
      calcState.fresh = true;
    }
  } else {
    if (calcState.fresh) {
      calcState.buf = k === '.' ? '0.' : k;
      calcState.fresh = false;
    } else if (!(k === '.' && calcState.buf.includes('.'))) {
      calcState.buf += k;
    }
  }
  const d = document.getElementById('calc-disp');
  if (d) d.textContent = calcState.buf;
}

/* ============================================
   15. MUSIC SYNTH
   ============================================ */
let audioCtx: AudioContext | null = null;
let synthTimer: ReturnType<typeof setInterval> | null = null;
let musicPlaying = false;
let musicTrack = 0;
let musicVol = 0.72;
let musicRaf = 0;
let musicAudioEl: HTMLAudioElement | null = null;
let musicAudioUrl = '';
let musicLoadedTrack = -1;

function ensureMusicAudioEl(): HTMLAudioElement {
  if (!musicAudioEl) {
    musicAudioEl = document.createElement('audio');
    musicAudioEl.loop = true;
    musicAudioEl.preload = 'auto';
    musicAudioEl.setAttribute('playsinline', '');
    musicAudioEl.setAttribute('webkit-playsinline', '');
  }
  if (musicLoadedTrack !== musicTrack || !musicAudioUrl) {
    const prev = musicAudioUrl;
    const blob = synthesizeAmbientLoopWav({
      notes: TRACKS[musicTrack].notes,
      durationSec: 8,
      sampleRate: 22050,
      warmth: true,
      arp: true,
    });
    musicAudioUrl = URL.createObjectURL(blob);
    musicLoadedTrack = musicTrack;
    musicAudioEl.src = musicAudioUrl;
    musicAudioEl.load();
    if (prev) {
      try {
        URL.revokeObjectURL(prev);
      } catch {
        // ignore
      }
    }
  }
  musicAudioEl.volume = Math.max(0, Math.min(1, musicVol));
  return musicAudioEl;
}

export function mountMusic(body: HTMLElement): void {
  body.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:16px;gap:12px;">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div><h3 id="mus-title">${TRACKS[musicTrack].name}</h3><div style="font-size:11.5px;opacity:0.7;">Ambient WAV Synth</div></div>
      <button class="btn" id="mus-next">Next Track</button>
    </div>
    <canvas id="mus-cv" style="width:100%;height:110px;border-radius:14px;background:rgba(0,0,0,0.28);"></canvas>
    <div style="display:flex;align-items:center;gap:12px;">
      <button class="btn btn-accent" id="mus-play">${musicPlaying ? '⏸ Pause' : '▶ Play'}</button>
      <input type="range" class="glass-slider" id="mus-vol" min="0" max="1" step="0.02" value="${musicVol}">
    </div>
  </div>`;
  body.querySelector<HTMLButtonElement>('#mus-next')!.onclick = () => {
    musicTrack = (musicTrack + 1) % TRACKS.length;
    const tEl = document.getElementById('mus-title');
    if (tEl) tEl.textContent = TRACKS[musicTrack].name;
    if (musicPlaying) {
      enablePlaybackAudioSession();
      const el = ensureMusicAudioEl();
      el.play().catch(() => {});
    }
  };
  body.querySelector<HTMLButtonElement>('#mus-play')!.onclick = toggleMusicPlay;
  const volIn = body.querySelector<HTMLInputElement>('#mus-vol');
  if (volIn) {
    volIn.oninput = () => {
      musicVol = Number(volIn.value);
      if (musicAudioEl) musicAudioEl.volume = Math.max(0, Math.min(1, musicVol));
    };
  }
  drawMusicVis();
}

export function toggleMusicPlay(): void {
  musicPlaying = !musicPlaying;
  const b = document.getElementById('mus-play');
  if (b) b.textContent = musicPlaying ? '⏸ Pause' : '▶ Play';
  if (musicPlaying) {
    enablePlaybackAudioSession();
    try {
      const el = ensureMusicAudioEl();
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Fallback to WebAudio synth if <audio> playback is blocked
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if ((!audioCtx || audioCtx.state === 'closed') && Ctx) audioCtx = new Ctx();
            if (audioCtx && audioCtx.state !== 'running' && audioCtx.state !== 'closed') audioCtx.resume().catch(() => {});
          } catch {
            audioCtx = null;
          }
          let step = 0;
          if (synthTimer) clearInterval(synthTimer);
          synthTimer = setInterval(() => {
            if (!musicPlaying || !audioCtx || audioCtx.state === 'closed') return;
            try {
              const osc = audioCtx.createOscillator();
              const gain = audioCtx.createGain();
              osc.type = 'sine';
              osc.frequency.value = TRACKS[musicTrack].notes[step++ % TRACKS[musicTrack].notes.length];
              const peak = Math.max(0.0002, musicVol * 0.32);
              gain.gain.setValueAtTime(peak, audioCtx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.55);
              osc.connect(gain);
              gain.connect(audioCtx.destination);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.56);
            } catch {
              // ignore transient WebAudio scheduling errors
            }
          }, 580);
        });
      }
    } catch {
      // ignore
    }
    cancelAnimationFrame(musicRaf);
    drawMusicVis();
  } else {
    try {
      musicAudioEl?.pause();
    } catch {
      // ignore
    }
    if (synthTimer) clearInterval(synthTimer);
    synthTimer = null;
    cancelAnimationFrame(musicRaf);
    drawMusicVis();
  }
}

export function controlMusicDirect(action: 'play' | 'pause' | 'toggle' | 'next' | 'track', trackIndex?: number): string {
  if (action === 'track' && typeof trackIndex === 'number' && TRACKS[trackIndex]) {
    musicTrack = trackIndex;
    const tEl = document.getElementById('mus-title');
    if (tEl) tEl.textContent = TRACKS[musicTrack].name;
    if (!musicPlaying) toggleMusicPlay();
    else {
      enablePlaybackAudioSession();
      const el = ensureMusicAudioEl();
      el.play().catch(() => {});
    }
    return `Playing ${TRACKS[musicTrack].name}`;
  }
  if (action === 'next') {
    musicTrack = (musicTrack + 1) % TRACKS.length;
    const tEl = document.getElementById('mus-title');
    if (tEl) tEl.textContent = TRACKS[musicTrack].name;
    if (musicPlaying) {
      enablePlaybackAudioSession();
      const el = ensureMusicAudioEl();
      el.play().catch(() => {});
    }
    return `Switched to ${TRACKS[musicTrack].name}`;
  }
  if (action === 'play') {
    if (!musicPlaying) toggleMusicPlay();
    return `Playing ${TRACKS[musicTrack].name}`;
  }
  if (action === 'pause') {
    if (musicPlaying) toggleMusicPlay();
    return `Paused ${TRACKS[musicTrack].name}`;
  }
  toggleMusicPlay();
  return `${musicPlaying ? 'Playing' : 'Paused'} ${TRACKS[musicTrack].name}`;
}

export function drawMusicVis(): void {
  const cv = document.getElementById('mus-cv') as HTMLCanvasElement | null;
  if (!cv || !cv.isConnected) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = cv.clientWidth || 380;
  const ch = cv.clientHeight || 110;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
  }
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const t = Date.now() * 0.004;
  for (let i = 0; i < 28; i++) {
    const h = musicPlaying ? 18 + Math.abs(Math.sin(t + i * 0.45)) * 70 : 10;
    ctx.fillStyle = i % 2 ? '#a855f7' : '#38bdf8';
    ctx.fillRect(10 + i * ((cw - 20) / 28), ch - h - 8, 8, h);
  }
  if (musicPlaying) musicRaf = requestAnimationFrame(drawMusicVis);
}

/* ============================================
   16. CALENDAR
   ============================================ */
export function mountCalendar(body: HTMLElement): void {
  body.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;padding:14px;gap:10px;">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <button class="btn" id="cal-prev">‹</button>
      <h3 id="cal-title"></h3>
      <button class="btn" id="cal-next">›</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:11px;opacity:0.65;font-weight:700;"><div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div></div>
    <div class="cal-grid" id="cal-grid"></div>
  </div>`;
  body.querySelector<HTMLButtonElement>('#cal-prev')!.onclick = () => {
    calState.viewDate.setMonth(calState.viewDate.getMonth() - 1);
    renderCal();
  };
  body.querySelector<HTMLButtonElement>('#cal-next')!.onclick = () => {
    calState.viewDate.setMonth(calState.viewDate.getMonth() + 1);
    renderCal();
  };
  renderCal();
}

export function renderCal(): void {
  const title = document.getElementById('cal-title');
  const grid = document.getElementById('cal-grid');
  if (!title || !grid) return;
  const y = calState.viewDate.getFullYear();
  const m = calState.viewDate.getMonth();
  title.textContent = calState.viewDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const now = new Date();
  grid.innerHTML = '';
  for (let i = 0; i < first; i++) grid.appendChild(mk('div'));
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${m + 1}-${d}`;
    const c = mk('div', 'cal-cell' + (d === now.getDate() && m === now.getMonth() && y === now.getFullYear() ? ' today' : ''), String(d));
    if (calEvents[key]) {
      const dot = mk('div', '', '• ' + calEvents[key]);
      dot.style.cssText = 'font-size:9.5px;color:#38bdf8;';
      c.appendChild(dot);
    }
    c.onclick = () => {
      const ov = mk('div', 'ddg-lightbox');
      ov.onclick = (e) => {
        if (e.target === ov) ov.remove();
      };
      const box = mk('div', 'ddg-res-card');
      box.style.cssText = 'width:min(320px,90vw);padding:16px;display:flex;flex-direction:column;gap:8px;cursor:default;';
      box.appendChild(mk('h3', '', `Event for ${key}`));
      const inp = mk('input', 'input-glass');
      inp.placeholder = 'Event title';
      inp.value = calEvents[key] || '';
      const row = mk('div');
      row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
      const save = mk('button', 'btn btn-accent', 'Save');
      save.onclick = () => {
        if (inp.value.trim()) calEvents[key] = inp.value.trim();
        else delete calEvents[key];
        ov.remove();
        renderCal();
      };
      const cancel = mk('button', 'btn', 'Cancel');
      cancel.onclick = () => ov.remove();
      row.append(cancel, save);
      box.append(inp, row);
      ov.appendChild(box);
      document.body.appendChild(ov);
    };
    grid.appendChild(c);
  }
}

/* ============================================
   17. SYSTEM SETTINGS
   ============================================ */
export function mountSettings(body: HTMLElement): void {
  body.innerHTML = `<div class="app-sidebar">
    <div class="sb-item" data-st="appearance">🎨 Appearance</div>
    <div class="sb-item" data-st="wallpaper">🖼️ Wallpaper</div>
    <div class="sb-item" data-st="dock">▬ Dock &amp; Widgets</div>
    <div class="sb-item" data-st="touch">✋ Touch &amp; Pencil</div>
    <div class="sb-item" data-st="resume">💾 Save &amp; Resume</div>
    <div class="sb-item" data-st="about"> About</div>
  </div><div style="flex:1;padding:18px;overflow-y:auto;" id="settings-content"></div>`;
  body.querySelectorAll<HTMLElement>('[data-st]').forEach((item) => {
    item.onclick = () => renderSettingsTab(item.dataset.st || 'appearance');
  });
  renderSettingsTab(settingsUIState.curTab);
}

export function renderSettingsTab(tab: string): void {
  settingsUIState.curTab = tab;
  document.querySelectorAll<HTMLElement>('[data-st]').forEach((el) => el.classList.toggle('active', el.dataset.st === tab));
  const c = document.getElementById('settings-content');
  if (!c) return;
  if (tab === 'appearance') {
    c.innerHTML = `<h2>Appearance</h2><br>
      <div style="display:flex;gap:8px;margin-bottom:16px;">
        <button class="btn ${settings.theme === 'dark' ? 'btn-accent' : ''}" id="set-th-dark">Dark Mode</button>
        <button class="btn ${settings.theme === 'light' ? 'btn-accent' : ''}" id="set-th-light">Light Mode</button>
      </div>
      <div style="margin-bottom:16px;"><b>Glass Blur (${settings.glassBlur}px)</b><input type="range" class="glass-slider" id="set-blur-sl" min="6" max="46" value="${settings.glassBlur}"></div>
      <div><b>Icon Style</b><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        ${['default', 'dark', 'clear', 'tinted']
          .map((s) => `<button class="btn ${settings.iconStyle === s ? 'btn-accent' : ''}" data-ic="${s}">${s}</button>`)
          .join('')}
      </div></div>`;
    c.querySelector<HTMLButtonElement>('#set-th-dark')!.onclick = () => {
      settings.theme = 'dark';
      osHooks.applySettings?.();
      renderSettingsTab('appearance');
    };
    c.querySelector<HTMLButtonElement>('#set-th-light')!.onclick = () => {
      settings.theme = 'light';
      osHooks.applySettings?.();
      renderSettingsTab('appearance');
    };
    const blurSl = c.querySelector<HTMLInputElement>('#set-blur-sl')!;
    blurSl.oninput = () => {
      settings.glassBlur = Number(blurSl.value);
      osHooks.applySettings?.();
    };
    c.querySelectorAll<HTMLButtonElement>('[data-ic]').forEach((b) => {
      b.onclick = () => {
        settings.iconStyle = b.dataset.ic || 'default';
        osHooks.applySettings?.();
        renderSettingsTab('appearance');
      };
    });
  } else if (tab === 'wallpaper') {
    c.innerHTML = `<h2>Wallpaper</h2><br><div class="wp-thumbs">${Object.entries(WALLPAPERS)
      .map(([k, v]) => `<div class="wp-thumb ${v.cls} ${settings.wallpaper === k ? 'active' : ''}" data-wp="${k}">${v.name}</div>`)
      .join('')}</div>`;
    c.querySelectorAll<HTMLElement>('[data-wp]').forEach((el) => {
      el.onclick = () => {
        settings.wallpaper = el.dataset.wp || 'golden';
        osHooks.applySettings?.();
        renderSettingsTab('wallpaper');
      };
    });
  } else if (tab === 'dock') {
    c.innerHTML = `<h2>Dock &amp; Widgets</h2><br>
      <div style="margin-bottom:14px;"><b>Dock Size (${settings.dockSize}px)</b><input type="range" class="glass-slider" id="set-dock-sl" min="38" max="68" value="${settings.dockSize}"></div>
      <label style="display:flex;align-items:center;gap:8px;margin-bottom:10px;cursor:pointer;"><input type="checkbox" id="set-mag-chk" ${settings.dockMag ? 'checked' : ''}> Dock Magnification</label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input type="checkbox" id="set-wid-chk" ${settings.showWidgets ? 'checked' : ''}> Show Desktop Widgets</label>`;
    const dockSl = c.querySelector<HTMLInputElement>('#set-dock-sl')!;
    dockSl.oninput = () => {
      settings.dockSize = Number(dockSl.value);
      osHooks.applySettings?.();
    };
    const magChk = c.querySelector<HTMLInputElement>('#set-mag-chk')!;
    magChk.onchange = () => {
      settings.dockMag = magChk.checked;
      osHooks.applySettings?.();
    };
    const widChk = c.querySelector<HTMLInputElement>('#set-wid-chk')!;
    widChk.onchange = () => {
      settings.showWidgets = widChk.checked;
      osHooks.applySettings?.();
    };
  } else if (tab === 'touch') {
    c.innerHTML = '';
    const hdr = mk('h2', '', '✋ Touch & Apple Pencil');
    hdr.style.marginBottom = '12px';
    c.appendChild(hdr);

    const card = mk('div', 'ddg-res-card');
    card.style.cssText = 'display:flex;flex-direction:column;gap:12px;';
    const hwLine = `Touch hardware: <b>${inputState.hwTouch ? 'Yes' : 'No'}</b> (${navigator.maxTouchPoints || 0} pts) · Last input: <b>${esc(inputState.lastPointerType)}</b> · Pencil seen: <b>${inputState.pencilSeen ? 'Yes' : 'Not yet'}</b> · DPR: <b>${(window.devicePixelRatio || 1).toFixed(2)}×</b>`;
    const hwEl = mk('div', 'ddg-snippet');
    hwEl.innerHTML = hwLine;
    card.appendChild(hwEl);

    const modeBlock = mk('div');
    const mbLbl = mk('div', '', 'Touch Mode');
    mbLbl.style.cssText = 'font-size:12px;font-weight:700;margin-bottom:6px;';
    modeBlock.appendChild(mbLbl);
    const modeRow = mk('div');
    modeRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    (
      [
        ['auto', 'Auto (when touched)'],
        ['on', 'Always On'],
        ['off', 'Desktop (Mouse)'],
      ] as Array<['auto' | 'on' | 'off', string]>
    ).forEach(([k, lbl]) => {
      const b = mk('button', 'btn' + ((settings.touchMode || 'auto') === k ? ' btn-accent' : ''), lbl);
      b.onclick = () => {
        settings.touchMode = k;
        osHooks.applySettings?.();
        osHooks.clampAllWindowsToViewport?.();
        renderSettingsTab('touch');
      };
      modeRow.appendChild(b);
    });
    modeBlock.appendChild(modeRow);
    card.appendChild(modeBlock);

    const palmLbl = mk('label');
    palmLbl.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;';
    const palmChk = mk('input');
    palmChk.type = 'checkbox';
    palmChk.checked = Boolean(settings.pencilOnly);
    palmChk.onchange = () => {
      settings.pencilOnly = palmChk.checked;
      osHooks.applySettings?.();
    };
    palmLbl.append(palmChk, document.createTextNode('Palm Rejection (Apple Pencil only draws in Notes Sketchpad)'));
    card.appendChild(palmLbl);

    const sensWrap = mk('div');
    const sensLbl = mk('div', '', `Pencil Pressure Sensitivity (${Number(settings.pencilSensitivity || 1).toFixed(2)}×)`);
    sensLbl.style.cssText = 'font-size:12px;font-weight:700;margin-bottom:4px;';
    const sensIn = mk('input', 'glass-slider');
    sensIn.type = 'range';
    sensIn.min = '0.5';
    sensIn.max = '2.0';
    sensIn.step = '0.05';
    sensIn.value = String(settings.pencilSensitivity || 1);
    sensIn.oninput = () => {
      settings.pencilSensitivity = Number(sensIn.value);
      sensLbl.textContent = `Pencil Pressure Sensitivity (${settings.pencilSensitivity.toFixed(2)}×)`;
    };
    sensWrap.append(sensLbl, sensIn);
    card.appendChild(sensWrap);

    const tips = mk(
      'div',
      'ddg-snippet',
      'Tips: Drag window headers & corner grips with touch or Pencil. Double-tap a header to maximize. Long-press the desktop for quick actions.'
    );
    card.appendChild(tips);

    const padTitle = mk('div', '', 'Interactive Pencil & Touch Test Pad');
    padTitle.style.cssText = 'font-size:12px;font-weight:700;margin-top:4px;';
    const padWrap = mk('div', 'pencil-test-wrap');
    const padCv = mk('canvas', 'pencil-test-cv');
    const padHud = mk('div', 'pen-hud-pill', 'Touch or draw here with Apple Pencil…');
    padWrap.append(padCv, padHud);
    const clrPad = mk('button', 'btn', 'Clear Test Pad');
    clrPad.style.alignSelf = 'flex-start';

    card.append(padTitle, padWrap, clrPad);
    c.appendChild(card);

    const pctx = padCv.getContext('2d')!;
    const sizePad = () => {
      if (!padWrap.isConnected) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = padWrap.getBoundingClientRect();
      padCv.width = Math.max(120, Math.round(r.width * dpr));
      padCv.height = Math.max(100, Math.round(r.height * dpr));
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    setTimeout(sizePad, 0);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (!padCv.isConnected) ro.disconnect();
        else sizePad();
      });
      ro.observe(padWrap);
    }
    clrPad.onclick = sizePad;
    let pDown = false;
    let lx = 0;
    let ly = 0;
    let hue = 200;
    const drawPt = (e: PointerEvent) => {
      const r = padCv.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const p = e.pointerType === 'pen' ? Math.max(0.05, Math.min(1, e.pressure || 0.5)) : 0.45;
      const sens = Math.max(0.5, Math.min(2, Number(settings.pencilSensitivity) || 1));
      const lw = 2 + Math.pow(p, 1 / sens) * 14;
      hue = (hue + 2) % 360;
      pctx.strokeStyle = `hsl(${hue}, 90%, 62%)`;
      pctx.lineWidth = lw;
      pctx.lineCap = 'round';
      pctx.beginPath();
      pctx.moveTo(lx, ly);
      pctx.lineTo(x, y);
      pctx.stroke();
      lx = x;
      ly = y;
      padHud.textContent = `${e.pointerType === 'pen' ? '✏️ Pencil' : e.pointerType === 'touch' ? '👆 Touch' : '🖱️ Mouse'} · Pressure ${Math.round(p * 100)}% · Tilt ${Math.round(e.tiltX || 0)}°/${Math.round(e.tiltY || 0)}°`;
    };
    padCv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pDown = true;
      try {
        padCv.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      const r = padCv.getBoundingClientRect();
      lx = e.clientX - r.left;
      ly = e.clientY - r.top;
      drawPt(e);
    });
    padCv.addEventListener('pointermove', (e) => {
      if (!pDown) {
        if (e.pointerType === 'pen') padHud.textContent = `✏️ Pencil Hover · Tilt ${Math.round(e.tiltX || 0)}°/${Math.round(e.tiltY || 0)}°`;
        return;
      }
      e.preventDefault();
      const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      evs.forEach(drawPt);
    });
    padCv.addEventListener('pointerup', () => {
      pDown = false;
    });
    padCv.addEventListener('pointercancel', () => {
      pDown = false;
    });
  } else if (tab === 'resume') {
    c.innerHTML = '';
    const hdr = mk('h2', '', '💾 Save & Resume Code');
    hdr.style.marginBottom = '12px';
    c.appendChild(hdr);
    mountResumeUI(c);
  } else {
    c.innerHTML = `<h2>macOS 27 Golden Gate</h2><p style="margin-top:8px;opacity:0.8;line-height:1.6;">Liquid Glass Web OS featuring DuckDuckGo AI Browser, per-tab conversation memory with ranked recommendations &amp; follow-up reasoning, EDU Essay Studio, Mini AI Turbo 2.0, AI Catalog, Breakout, Finder, Notes, Terminal, Calculator, Music, Calendar &amp; numeric Save/Resume codes.</p>`;
  }
}

/* ============================================
   18. AI CATALOG
   ============================================ */
export function aicParseReadme(md: string): CatalogTool[] {
  const out: CatalogTool[] = [];
  let cat = 'General';
  String(md || '')
    .split(/\r?\n/)
    .forEach((line) => {
      const hm = line.match(/^#{2,3}\s+(.+)$/);
      if (hm) {
        cat = hm[1].replace(/[^\w\s&/-]/g, '').trim() || 'General';
        return;
      }
      const lm = line.match(/^\|\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\s*\|\s*([^|]*)\|\s*([^|]*)/);
      if (lm) {
        const priceRaw = (lm[4] || '').toLowerCase();
        const price = priceRaw.includes('free') && !priceRaw.includes('freemium') ? 'free' : priceRaw.includes('paid') ? 'paid' : 'freemium';
        out.push({ name: lm[1].trim(), url: lm[2].trim(), desc: lm[3].trim(), category: cat, price, isNew: /new/i.test(line) });
      }
    });
  return out;
}

export async function aicLoadCatalog(): Promise<void> {
  try {
    const r = await fetch(AIC_README_URL);
    if (r.ok) {
      const parsed = aicParseReadme(await r.text());
      if (parsed.length >= 6) {
        catalogState.tools = parsed;
        catalogState.sourceStatus = 'live';
      }
    }
  } catch {
    // ignore
  }
}

export function openAICatalog(q = ''): void {
  catalogState.pendingQuery = q;
  osHooks.openApp?.('catalog');
}

export function mountAICatalog(body: HTMLElement): void {
  aicMountUI(body, catalogState.pendingQuery);
  catalogState.pendingQuery = '';
}

export function aicMountUI(container: HTMLElement, initialQ = ''): void {
  let activeCat = 'All';
  let priceFilter = 'all';
  let q = initialQ;
  container.innerHTML = `<div class="aic-root">
    <div class="aic-top">
      <div class="aic-hdr"><div><div class="aic-title">📚 AI Catalog</div><div class="aic-sub" id="aic-sub">Curated directory of AI tools</div></div><div class="aic-stats" id="aic-stats"></div></div>
      <div class="aic-controls">
        <input class="input-glass" id="aic-search" style="flex:1;min-width:160px;" placeholder="Filter tools…" value="${esc(q)}">
        <div class="aic-filters" id="aic-price-row">
          ${[
            ['all', 'All'],
            ['free', 'Free'],
            ['freemium', 'Freemium'],
            ['paid', 'Paid'],
            ['saved', '★ Saved'],
          ]
            .map(([k, l]) => `<button class="aic-chip ${priceFilter === k ? 'active' : ''}" data-p="${k}">${l}</button>`)
            .join('')}
        </div>
      </div>
    </div>
    <div class="aic-body"><aside class="aic-cats" id="aic-cats"></aside><div class="aic-main"><div class="aic-grid" id="aic-grid"></div></div></div>
  </div>`;
  const render = () => {
    const catsMap: Record<string, number> = { All: catalogState.tools.length };
    catalogState.tools.forEach((t) => {
      catsMap[t.category] = (catsMap[t.category] || 0) + 1;
    });
    const catsEl = container.querySelector('#aic-cats');
    if (catsEl) {
      catsEl.innerHTML = '';
      Object.entries(catsMap)
        .slice(0, 18)
        .forEach(([cName, cnt]) => {
          const b = mk('button', 'aic-cat-btn' + (activeCat === cName ? ' active' : ''));
          b.append(mk('span', '', cName), mk('span', 'aic-cat-cnt', String(cnt)));
          b.onclick = () => {
            activeCat = cName;
            render();
          };
          catsEl.appendChild(b);
        });
    }
    const filtered = catalogState.tools.filter((t) => {
      if (activeCat !== 'All' && t.category !== activeCat) return false;
      if (priceFilter === 'saved' && !catalogState.saved.has(t.url)) return false;
      if (priceFilter !== 'all' && priceFilter !== 'saved' && t.price !== priceFilter) return false;
      if (q && !(t.name + ' ' + t.desc + ' ' + t.category).toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    const grid = container.querySelector('#aic-grid');
    if (grid) {
      grid.innerHTML = '';
      filtered.slice(0, 80).forEach((t, i) => {
        const card = mk('div', 'aic-card');
        const top = mk('div', 'aic-card-top');
        const av = mk('div', 'aic-avatar', (t.name || 'A')[0].toUpperCase());
        av.style.background = AIC_AVATAR_GRADS[i % AIC_AVATAR_GRADS.length];
        const info = mk('div');
        info.style.minWidth = '0';
        info.append(mk('div', 'aic-card-name', t.name), mk('div', 'aic-card-domain', aicHostOf(t.url)));
        top.append(av, info);
        const badges = mk('div', 'aic-badges');
        badges.append(mk('span', 'aic-badge ' + t.price, t.price), mk('span', 'aic-badge', t.category));
        if (t.isNew) badges.appendChild(mk('span', 'aic-badge new', 'NEW'));
        const acts = mk('div', 'aic-card-acts');
        const openA = mk('a', 'btn btn-accent', 'Open ↗');
        openA.href = aicSafeHttpUrl(t.url) || '#';
        openA.target = '_blank';
        openA.rel = 'noopener noreferrer';
        openA.style.cssText = 'padding:3px 9px;font-size:11px;text-decoration:none;';
        const star = mk('button', 'btn', catalogState.saved.has(t.url) ? '★' : '☆');
        star.style.cssText = 'padding:3px 8px;font-size:11px;';
        star.onclick = () => {
          if (catalogState.saved.has(t.url)) catalogState.saved.delete(t.url);
          else catalogState.saved.add(t.url);
          render();
        };
        acts.append(openA, star);
        card.append(top, mk('div', 'aic-card-desc', t.desc || ''), badges, acts);
        grid.appendChild(card);
      });
    }
    const stats = container.querySelector('#aic-stats');
    if (stats) {
      stats.innerHTML = `<span class="aic-stat">${filtered.length} shown</span><span class="aic-stat">${catalogState.sourceStatus === 'live' ? 'Live GitHub' : 'Built-in'}</span>`;
    }
  };
  container.querySelector('#aic-search')?.addEventListener('input', (e) => {
    q = (e.target as HTMLInputElement).value;
    render();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) => {
    b.onclick = () => {
      priceFilter = b.dataset.p || 'all';
      container.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((x) => x.classList.toggle('active', x === b));
      render();
    };
  });
  render();
  if (catalogState.sourceStatus === 'fallback') {
    void aicLoadCatalog().then(() => {
      if (container.isConnected) render();
    });
  }
}

/* ============================================
   18c. EDU ESSAY STUDIO
   ============================================ */
const _eduViews = new Set<() => void>();

export function eduStripMarkdownNoise(md: string): string {
  return String(md || '')
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function eduFormatCitation(src: EduSource, style: 'MLA' | 'APA' = 'MLA'): string {
  const title = String(src?.title || 'Untitled Source').replace(/\.$/, '').trim();
  const host = aicHostOf(src?.url) || 'Web';
  const author = String(src?.author || '').trim();
  const year = String(src?.year || '').trim();
  const today = new Date();
  const mlaDate = `${today.getDate()} ${today.toLocaleString('en-US', { month: 'short' })}. ${today.getFullYear()}`;
  const url = aicSafeHttpUrl(src?.url);
  if (style === 'APA') {
    const authPart = author ? `${author}. ` : `${host}. `;
    const yrPart = year ? `(${year}). ` : '(n.d.). ';
    return `${authPart}${yrPart}${title}. ${host}. ${url}`;
  }
  const authPart = author ? `${author}. ` : '';
  const yrPart = year ? `${year}, ` : '';
  return `${authPart}"${title}." ${host}, ${yrPart}${url}. Accessed ${mlaDate}.`;
}

export function eduBuildReferencesBlock(style: 'MLA' | 'APA' = 'MLA'): string {
  const picked = (eduState.sources || []).filter((s) => s.selected && aicSafeHttpUrl(s.url));
  if (!picked.length) return '';
  const heading = style === 'APA' ? 'References' : 'Works Cited';
  return `${heading}\n` + picked.map((s) => eduFormatCitation(s, style)).join('\n');
}

export function eduImportWebSource({
  topic = '',
  title = '',
  url = '',
  snippet = '',
  author = '',
  year = '',
  kind = 'Web',
}: Record<string, string> = {}): void {
  const cleanUrl = aicSafeHttpUrl(url);
  if (topic) eduState.topic = String(topic).trim();
  if (cleanUrl && !eduState.sources.some((s) => s.url === cleanUrl)) {
    eduState.sources.unshift({
      title: String(title || aicHostOf(cleanUrl) || 'Web Source').slice(0, 120),
      url: cleanUrl,
      snippet: String(snippet || '').slice(0, 400),
      author: String(author || '').slice(0, 80),
      year: String(year || '').slice(0, 12),
      kind: String(kind || 'Web').slice(0, 24),
      selected: true,
    });
    if (eduState.sources.length > 12) eduState.sources = eduState.sources.slice(0, 12);
  }
  eduState.step = 'research';
  osHooks.openApp?.('edu');
  eduRefreshAllViews();
  toast('Added to EDU Studio', title || topic || 'Web source saved', '🎓');
}

export function eduImportDraft({ topic = '', draft = '', step = 'cleaner' }: { topic?: string; draft?: string; step?: string } = {}): void {
  if (topic) eduState.topic = String(topic).trim();
  const plain = eduStripMarkdownNoise(draft);
  if (plain) {
    eduState.draft = String(draft || '').trim();
    eduState.cleanerText = plain;
  }
  eduState.step = step === 'ai' ? 'ai' : step === 'research' ? 'research' : 'cleaner';
  osHooks.openApp?.('edu');
  eduRefreshAllViews();
  toast('Sent to EDU Studio', step === 'cleaner' ? 'Ready for Clarity & Voice Cleaner' : 'Loaded into Draft Coach', '🎓');
}

export async function eduFetchWebSources(rawTopic: string): Promise<EduSource[]> {
  const q = normalizeQuestionTypos(rawTopic || '').trim();
  if (!q) return [];
  const safeJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [wikiR, wsR, oaR, olR] = await Promise.allSettled([
    fetchBestWikiMatch(q, q),
    safeJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json&origin=*`),
    safeJson(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=4`),
    safeJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=3&fields=title,author_name,first_publish_year,key`),
  ]);
  const out: EduSource[] = [];
  const seen = new Set<string>();
  const push = (item: Omit<EduSource, 'selected'>) => {
    const u = aicSafeHttpUrl(item.url);
    if (!u || seen.has(u) || out.length >= 10) return;
    seen.add(u);
    out.push(Object.assign({}, item, { url: u, selected: out.length < 4 }));
  };
  const wiki = wikiR.status === 'fulfilled' ? wikiR.value : null;
  if (wiki?.extract && wiki.content_urls?.desktop?.page) {
    push({
      title: wiki.title + ' — Wikipedia',
      url: wiki.content_urls.desktop.page,
      snippet: wiki.extract.replace(/\s+/g, ' ').trim().slice(0, 320),
      author: 'Wikipedia Contributors',
      year: String(new Date().getFullYear()),
      kind: 'Encyclopedia',
    });
  }
  const wsItems = wsR.status === 'fulfilled' ? wsR.value?.query?.search || [] : [];
  wsItems.forEach((it: { title?: string; snippet?: string }) => {
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(it.title || '').replace(/\s+/g, '_'))}`;
    push({
      title: (it.title || '') + ' — Wikipedia',
      url,
      snippet: stripApiSnippet(it.snippet || '').slice(0, 260),
      author: 'Wikipedia Contributors',
      year: String(new Date().getFullYear()),
      kind: 'Encyclopedia',
    });
  });
  const oaItems = oaR.status === 'fulfilled' ? oaR.value?.results || [] : [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  oaItems.forEach((w: any) => {
    if (!w?.title) return;
    const url = w.doi || w.primary_location?.landing_page_url || w.id || '';
    const firstAuthor = w.authorships?.[0]?.author?.display_name || '';
    push({
      title: w.title,
      url,
      snippet: `Scholarly paper${w.publication_year ? ` (${w.publication_year})` : ''}${typeof w.cited_by_count === 'number' ? ` · ${w.cited_by_count.toLocaleString()} citations` : ''}.`,
      author: firstAuthor,
      year: w.publication_year ? String(w.publication_year) : '',
      kind: 'Academic',
    });
  });
  const olItems = olR.status === 'fulfilled' ? olR.value?.docs || [] : [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  olItems.forEach((d: any) => {
    if (!d?.title || !d.key) return;
    push({
      title: d.title,
      url: `https://openlibrary.org${d.key}`,
      snippet: `Book${Array.isArray(d.author_name) && d.author_name[0] ? ` by ${d.author_name[0]}` : ''}${d.first_publish_year ? ` (${d.first_publish_year})` : ''}.`,
      author: Array.isArray(d.author_name) ? d.author_name[0] || '' : '',
      year: d.first_publish_year ? String(d.first_publish_year) : '',
      kind: 'Book',
    });
  });
  return out;
}

export function eduBuildLocalOutline(topic: string, essayType: string, lengthLabel: string, selectedSources: EduSource[]): string {
  const t = String(topic || 'Your Essay Topic').trim();
  const srcNotes = selectedSources.slice(0, 4).map((s, i) => `  - [Source ${i + 1}] ${s.title}: ${s.snippet || 'Add a key fact or quote from this source.'}`);
  const hookNote =
    essayType === 'Argumentative'
      ? 'Introduce a debatable question and state your clear claim.'
      : essayType === 'Compare & Contrast'
      ? 'Name the two subjects, why comparing them matters, and the main takeaway.'
      : essayType === 'Personal Narrative'
      ? 'Open with a concrete moment and connect it to the main lesson.'
      : 'Give brief background context and state your main thesis sentence.';
  return [
    `Title Idea: Exploring ${t}`,
    `Format: ${essayType} • Target: ${lengthLabel}`,
    ``,
    `1. Introduction`,
    `  - Hook: ${hookNote}`,
    `  - Context: Briefly explain why ${t} matters today (in your own words).`,
    `  - Thesis Statement: State your main point in 1 clear sentence.`,
    ``,
    `2. Body Paragraph 1 — Background & Core Concept`,
    `  - Topic sentence explaining the main idea behind ${t}.`,
    ...(srcNotes[0] ? [srcNotes[0]] : ['  - Add evidence or a specific example from your research.']),
    `  - Explain in your own words how this supports your thesis.`,
    ``,
    `3. Body Paragraph 2 — Evidence & Key Perspectives`,
    `  - Topic sentence presenting a second angle or supporting reason.`,
    ...(srcNotes[1] ? [srcNotes[1]] : ['  - Add another cited source or real-world detail.']),
    `  - Connect back to your thesis.`,
    ``,
    essayType === 'Argumentative' ? `4. Body Paragraph 3 — Counterargument & Response` : `4. Body Paragraph 3 — Deeper Impact / Examples`,
    essayType === 'Argumentative'
      ? `  - Fairly mention an opposing view, then respond with evidence.`
      : `  - Show a specific example, limitation, or real-world consequence.`,
    ...(srcNotes[2] ? [srcNotes[2]] : []),
    ``,
    `5. Conclusion`,
    `  - Restate your thesis using different words (do not copy your intro).`,
    `  - Wrap up with one final takeaway for the reader.`,
    `  - Remember to attach your Works Cited / References list.`,
  ].join('\n');
}

export function eduRunPhraseCleaner(rawText: string) {
  let text = String(rawText || '').replace(/\r\n/g, '\n');
  const changes: Array<{ label: string; count: number; replacement: string; note: string }> = [];
  EDU_PHRASE_RULES.forEach((rule) => {
    let count = 0;
    text = text.replace(rule.re, () => {
      count++;
      return rule.replace;
    });
    if (count > 0) {
      changes.push({ label: rule.label, count, replacement: rule.replace ? `"${rule.replace.trim()}"` : 'removed', note: rule.note });
    }
  });
  text = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/(^|\n)[ \t]*[,;]\s*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(^|[.!?]\s+|\n\s*)([a-z])/g, (_, pre: string, ch: string) => pre + ch.toUpperCase())
    .trim();
  return { text, changes };
}

export function eduAnalyzeDraft(text: string, sources: EduSource[] = []) {
  const clean = String(text || '').trim();
  const words = countWordsFast(clean);
  const sentences = clean
    ? clean
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => s.split(/\s+/).length >= 3)
    : [];
  const avgLen = sentences.length ? words / sentences.length : 0;

  const lens = sentences.map((s) => countWordsFast(s));
  let variance = 0;
  if (lens.length >= 3) {
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    variance = Math.sqrt(lens.reduce((sum, x) => sum + Math.pow(x - mean, 2), 0) / lens.length);
  }

  const openers: Record<string, number> = {};
  sentences.forEach((s) => {
    const first = (s.match(/^[A-Za-z']+/) || [''])[0].toLowerCase();
    if (first && first.length >= 2) openers[first] = (openers[first] || 0) + 1;
  });
  const repeatedOpeners = Object.entries(openers).filter(([, c]) => c >= 3);

  const fillerHits: Array<{ label: string; sample: string; count: number; note: string }> = [];
  EDU_PHRASE_RULES.forEach((rule) => {
    const matches = clean.match(new RegExp(rule.re.source, 'gi'));
    if (matches && matches.length) fillerHits.push({ label: rule.label, sample: matches[0].trim(), count: matches.length, note: rule.note });
  });

  const passiveMatches = clean.match(/\b(?:is|are|was|were|be|been|being)\s+[a-z]{3,}ed\b/gi) || [];

  const selectedSources = (sources || []).filter((s) => s.selected);
  const hasInlineCite = /\[(?:Source\s*)?\d+\]|\([A-Z][a-zA-Z]+(?:\s+\d{4})?\)|Works Cited|References/i.test(clean);
  const missingCite = selectedSources.length > 0 && words >= 40 && !hasInlineCite;

  let score = 100;
  score -= Math.min(35, fillerHits.reduce((s, h) => s + h.count * 5, 0));
  score -= Math.min(18, repeatedOpeners.length * 6);
  score -= Math.min(12, Math.max(0, passiveMatches.length - 2) * 3);
  if (lens.length >= 4 && variance < 3.5) score -= 12;
  if (missingCite) score -= 10;
  score = Math.max(15, Math.min(100, Math.round(score)));

  return {
    words,
    sentences: sentences.length,
    avgLen,
    variance,
    repeatedOpeners,
    fillerHits,
    passiveCount: passiveMatches.length,
    missingCite,
    score,
  };
}

export function eduDownloadTxt(filename: string, content: string): void {
  try {
    const blob = new Blob([String(content || '')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e: unknown) {
    toast('Download Failed', (e instanceof Error ? e.message : '') || 'Could not save file', '⚠️');
  }
}

export function eduRefreshAllViews(): void {
  for (const fn of Array.from(_eduViews)) {
    if (typeof fn === 'function') fn();
  }
}

export function openEDU(initialQ = ''): void {
  if (initialQ) {
    eduState.topic = String(initialQ).trim();
    eduState.step = 'research';
  }
  osHooks.openApp?.('edu');
  eduRefreshAllViews();
}

export function mountEDU(body: HTMLElement): void {
  eduMountUI(body, '');
}

export function eduMountUI(container: HTMLElement, initialQ = ''): void {
  if (initialQ && initialQ.trim()) {
    eduState.topic = initialQ.trim();
    eduState.step = 'research';
  }
  container.innerHTML = '';
  const root = mk('div', 'edu-root');
  const top = mk('div', 'edu-top');
  const hdr = mk('div', 'edu-hdr');
  const leftHdr = mk('div');
  leftHdr.append(
    mk('div', 'edu-title', '🎓 EDU Essay Studio'),
    mk('div', 'edu-sub', '1. Web Research & Outline → 2. AI Draft Coach → 3. Clarity & Voice Cleaner')
  );
  const rightHdr = mk('div');
  rightHdr.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  const saveCodeBtn = mk('button', 'btn', '💾 Save Code');
  saveCodeBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
  saveCodeBtn.onclick = () => openResumeModal();
  const aiSetBtn = mk('button', 'btn', '⚙️ AI Settings');
  aiSetBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
  aiSetBtn.onclick = () => openDDG('ddg://settings');
  rightHdr.append(aiSetBtn, saveCodeBtn);
  hdr.append(leftHdr, rightHdr);

  const stepBar = mk('div', 'edu-steps');
  const steps: Array<['research' | 'ai' | 'cleaner', string]> = [
    ['research', '1. 🌐 Research & Outline'],
    ['ai', '2. ✨ AI Draft Coach'],
    ['cleaner', '3. 🧹 Clarity & Voice Cleaner'],
  ];
  const stepBtns: Record<string, HTMLButtonElement> = {};
  steps.forEach(([k, label]) => {
    const b = mk('button', 'edu-step', label);
    b.onclick = () => {
      eduState.step = k;
      eduRefreshAllViews();
    };
    stepBtns[k] = b;
    stepBar.appendChild(b);
  });
  top.append(hdr, stepBar);

  const body = mk('div', 'edu-body');
  root.append(top, body);
  container.appendChild(root);

  const render = () => {
    if (!root.isConnected) {
      _eduViews.delete(render);
      return;
    }
    Object.entries(stepBtns).forEach(([k, b]) => b.classList.toggle('active', eduState.step === k));
    body.innerHTML = '';

    // -------- STEP 1: WEB RESEARCH & OUTLINE --------
    if (eduState.step === 'research') {
      const flow = mk('div', 'edu-flow-note');
      flow.appendChild(
        mk(
          'span',
          '',
          'Workflow: Pull verified web sources here, build a thesis & outline, send it to the AI Draft Coach (Step 2), then polish in your own voice with the Clarity Cleaner (Step 3).'
        )
      );
      body.appendChild(flow);

      const searchCard = mk('div', 'edu-card');
      const topicIn = mk('input', 'input-glass');
      topicIn.style.cssText = 'flex:1;min-width:190px;';
      topicIn.placeholder = 'Enter essay topic or question (e.g., Renewable energy in cities)…';
      topicIn.value = eduState.topic;
      topicIn.oninput = () => {
        eduState.topic = topicIn.value;
      };

      const typeSel = mk('select', 'input-glass');
      ['Argumentative', 'Informative', 'Compare & Contrast', 'Personal Narrative', 'Book / Lab Summary'].forEach((t) => {
        const opt = mk('option', '', t);
        opt.value = t;
        opt.selected = eduState.essayType === t;
        typeSel.appendChild(opt);
      });
      typeSel.onchange = () => {
        eduState.essayType = typeSel.value;
      };

      const lenSel = mk('select', 'input-glass');
      ['Short (~250w)', 'Standard (~500w)', 'Long (~800w)'].forEach((l) => {
        const opt = mk('option', '', l);
        opt.value = l;
        opt.selected = eduState.length === l;
        lenSel.appendChild(opt);
      });
      lenSel.onchange = () => {
        eduState.length = lenSel.value;
      };

      const pullBtn = mk('button', 'btn btn-accent', eduState.busy ? 'Searching…' : '🌐 Pull Web Sources');
      pullBtn.disabled = eduState.busy;
      const runPull = async () => {
        const q = topicIn.value.trim();
        if (!q) {
          toast('Enter a topic', 'Type your essay topic first', '🎓');
          topicIn.focus();
          return;
        }
        eduState.topic = q;
        eduState.busy = true;
        render();
        try {
          const found = await eduFetchWebSources(q);
          if (found.length) {
            eduState.sources = found;
            eduState.outline = eduBuildLocalOutline(
              q,
              eduState.essayType,
              eduState.length,
              found.filter((s) => s.selected)
            );
            toast('Sources Ready', `Found ${found.length} cited web/academic source(s)`, '🌐');
          } else {
            eduState.outline = eduBuildLocalOutline(q, eduState.essayType, eduState.length, []);
            toast('No Direct Hits', 'Generated a starter outline — try broader keywords', 'ℹ️');
          }
        } catch {
          toast('Offline Mode', 'Created a local starter outline', '⚠️');
          eduState.outline = eduBuildLocalOutline(q, eduState.essayType, eduState.length, []);
        } finally {
          eduState.busy = false;
          eduRefreshAllViews();
        }
      };
      pullBtn.onclick = () => void runPull();
      topicIn.onkeydown = (e) => {
        if (e.key === 'Enter') void runPull();
      };

      const row = mk('div', 'edu-form-row');
      row.append(topicIn, typeSel, lenSel, pullBtn);
      searchCard.appendChild(row);
      body.appendChild(searchCard);

      const grid = mk('div', 'edu-grid-2');

      const srcCard = mk('div', 'edu-card');
      const srcHdr = mk('div', 'edu-form-row');
      srcHdr.style.justifyContent = 'space-between';
      const citeSel = mk('select', 'input-glass');
      citeSel.style.cssText = 'padding:3px 8px;font-size:11px;';
      (['MLA', 'APA'] as const).forEach((st) => {
        const o = mk('option', '', st);
        o.value = st;
        o.selected = eduState.citeStyle === st;
        citeSel.appendChild(o);
      });
      citeSel.onchange = () => {
        eduState.citeStyle = (citeSel.value as 'MLA' | 'APA') || 'MLA';
        render();
      };
      srcHdr.append(mk('h3', '', `📚 Web Sources (${eduState.sources.filter((s) => s.selected).length} selected)`), citeSel);
      srcCard.appendChild(srcHdr);

      const srcList = mk('div', 'edu-src-list');
      if (!eduState.sources.length) {
        srcList.appendChild(
          mk(
            'div',
            'ddg-snippet',
            'No sources yet. Enter a topic above and click "Pull Web Sources" — or click "🎓 Use in EDU Studio" on any Wikipedia result in DuckDuckGo Browser.'
          )
        );
      } else {
        eduState.sources.forEach((s) => {
          const item = mk('div', 'edu-src-item' + (s.selected ? ' selected' : ''));
          const topRow = mk('div', 'edu-src-top');
          const chk = mk('input');
          chk.type = 'checkbox';
          chk.checked = Boolean(s.selected);
          chk.onchange = () => {
            s.selected = chk.checked;
            render();
          };
          const info = mk('div');
          info.style.minWidth = '0';
          const a = mk('a', 'edu-src-title', s.title);
          a.href = aicSafeHttpUrl(s.url) || '#';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const meta = mk('div');
          meta.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;align-items:center;';
          meta.append(mk('span', 'edu-badge', s.kind || 'Web'));
          if (aicHostOf(s.url)) meta.append(mk('span', 'ddg-snippet', aicHostOf(s.url)));
          info.append(a, meta);
          topRow.append(chk, info);
          item.append(topRow, mk('div', 'ddg-snippet', s.snippet || ''));
          srcList.appendChild(item);
        });
      }
      srcCard.appendChild(srcList);

      const citeBlock = eduBuildReferencesBlock(eduState.citeStyle);
      if (citeBlock) {
        srcCard.appendChild(mk('div', 'edu-cite-box', citeBlock));
        const cpCite = mk('button', 'btn', `📋 Copy ${eduState.citeStyle} Citations`);
        cpCite.onclick = () => {
          copyText(citeBlock);
          toast('Copied', `${eduState.citeStyle} citations copied`, '📋');
        };
        srcCard.appendChild(cpCite);
      }

      const outCard = mk('div', 'edu-card');
      const outHdr = mk('div', 'edu-form-row');
      outHdr.style.justifyContent = 'space-between';
      const genOutBtn = mk('button', 'btn', '⚡ Build Outline');
      genOutBtn.style.cssText = 'padding:4px 9px;font-size:11px;';
      genOutBtn.onclick = () => {
        eduState.outline = eduBuildLocalOutline(
          eduState.topic || 'Your Topic',
          eduState.essayType,
          eduState.length,
          eduState.sources.filter((s) => s.selected)
        );
        render();
      };
      outHdr.append(mk('h3', '', '🧭 Thesis & Essay Outline'), genOutBtn);

      const outTa = mk('textarea', 'input-glass edu-ta tall');
      outTa.placeholder = 'Your structured essay outline appears here. Edit it before sending to Step 2…';
      outTa.value = eduState.outline;
      outTa.oninput = () => {
        eduState.outline = outTa.value;
      };

      const nextRow = mk('div', 'edu-form-row');
      const toAIBtn = mk('button', 'btn btn-accent', 'Send Research & Outline → Step 2 (AI Coach)');
      toAIBtn.style.flex = '1';
      toAIBtn.onclick = () => {
        if (!eduState.outline.trim() && eduState.topic.trim()) {
          eduState.outline = eduBuildLocalOutline(
            eduState.topic,
            eduState.essayType,
            eduState.length,
            eduState.sources.filter((s) => s.selected)
          );
        }
        eduState.step = 'ai';
        eduRefreshAllViews();
      };
      const saveOutNote = mk('button', 'btn', 'Save Note');
      saveOutNote.onclick = () => saveAIToNotes(`EDU Outline: ${eduState.topic || 'Essay'}`, eduState.outline);
      nextRow.append(toAIBtn, saveOutNote);
      outCard.append(outHdr, outTa, nextRow);

      grid.append(srcCard, outCard);
      body.appendChild(grid);
      return;
    }

    // -------- STEP 2: AI DRAFT COACH --------
    if (eduState.step === 'ai') {
      const flow = mk('div', 'edu-flow-note');
      flow.appendChild(
        mk(
          'span',
          '',
          'Step 2: Use AI to brainstorm ideas, hooks, or a model study draft grounded in your selected web sources — then click "Send Draft → Step 3" to run the Clarity & Voice Cleaner and rewrite in your own words.'
        )
      );
      body.appendChild(flow);

      const ctrlCard = mk('div', 'edu-card');
      const selSources = eduState.sources.filter((s) => s.selected);
      ctrlCard.appendChild(
        mk(
          'div',
          'ddg-snippet',
          `Topic: ${eduState.topic || '(not set — go back to Step 1 or type below)'} • Format: ${eduState.essayType} • Length: ${eduState.length} • ${selSources.length} source(s) attached • Engine: ${serverAiState.configured ? 'Gemini Server AI' : 'Zero-Key Web AI'} (${ddgDepthLabel()})`
        )
      );
      ctrlCard.appendChild(createInlineLevelBar({ compact: true, labelText: 'Check level:' }));

      const promptIn = mk('textarea', 'input-glass edu-ta');
      promptIn.style.minHeight = '90px';
      promptIn.placeholder = 'Optional custom instructions for AI (e.g., focus on pros and cons, middle-school level, strong hook)…';

      const statusLine = mk('div', 'ddg-progress-note', '');
      const runAIAction = async (taskKind: 'draft' | 'outline' | 'hooks') => {
        const topic = (eduState.topic || promptIn.value || '').trim();
        if (!topic) {
          toast('Add a topic', 'Enter a topic in Step 1 or instructions here', '✨');
          return;
        }
        eduState.busy = true;
        statusLine.textContent = `Running ${taskKind}…`;
        const srcContext = selSources.map((s, i) => `[Source ${i + 1}] ${s.title} (${s.url}): ${s.snippet}`).join('\n');
        const extra = promptIn.value.trim();
        const promptMap = {
          draft: `Write a clear ${eduState.length} ${eduState.essayType.toLowerCase()} study draft about "${topic}". Cite provided sources inline as [Source 1], [Source 2], etc., and follow this outline:\n${eduState.outline || '(Create a clean intro, 3 body paragraphs, conclusion.)'}\n${extra ? '\nExtra instructions: ' + extra : ''}`,
          outline: `Create a detailed thesis statement and paragraph-by-paragraph essay outline for a ${eduState.essayType.toLowerCase()} essay on "${topic}" (${eduState.length}). Cite sources as [Source 1], etc.\n${extra}`,
          hooks: `Suggest 3 strong essay opening hooks, 2 clear thesis options, and 1 counterargument + rebuttal for a ${eduState.essayType.toLowerCase()} essay on "${topic}".\n${extra}`,
        };
        try {
          const res = await runUnifiedAI(promptMap[taskKind] || promptMap.draft, [], {
            liveContext: srcContext,
            topic,
            depth: settings.aiDepth,
            onProgress: (msg) => {
              statusLine.textContent = msg;
            },
          });
          let outText = res.text || '';
          if (res.engine !== 'gemini' && taskKind === 'draft' && outText.length < 280) {
            const localBlocks = selSources
              .slice(0, 3)
              .map(
                (s, i) =>
                  `According to [Source ${i + 1}] (${s.title}), ${s.snippet || 'review this source for supporting evidence.'} In your own words, explain how this connects to ${topic}.`
              );
            outText = [
              `${topic} is a topic worth examining closely from multiple angles.`,
              localBlocks.join('\n\n') || outText,
              `Overall, the evidence above highlights why ${topic} deserves careful thought. Rewrite these starter notes in your own voice and verify every claim against your cited sources.`,
            ].join('\n\n');
          }
          eduState.draft = outText;
          eduState.cleanerText = eduStripMarkdownNoise(outText);
          toast('Draft Ready', 'Review it, then send to Step 3 (Clarity Cleaner)', '✨');
        } catch (err: unknown) {
          eduState.draft = eduBuildLocalOutline(topic, eduState.essayType, eduState.length, selSources);
          eduState.cleanerText = eduStripMarkdownNoise(eduState.draft);
          toast('Fallback Used', (err instanceof Error ? err.message : '') || 'Generated an offline scaffold', '⚠️');
        } finally {
          eduState.busy = false;
          eduRefreshAllViews();
        }
      };

      const actRow = mk('div', 'edu-form-row');
      const bDraft = mk('button', 'btn btn-accent', eduState.busy ? 'Working…' : '✨ Generate Study Draft');
      const bOutline = mk('button', 'btn', '🧭 AI Outline & Thesis');
      const bHooks = mk('button', 'btn', '🪝 Hooks & Counterargument');
      const bOpenDDG = mk('button', 'btn', '🦆 Ask in DDG AI Chat ↗');
      [bDraft, bOutline, bHooks].forEach((b) => {
        b.disabled = eduState.busy;
      });
      bDraft.onclick = () => void runAIAction('draft');
      bOutline.onclick = () => void runAIAction('outline');
      bHooks.onclick = () => void runAIAction('hooks');
      bOpenDDG.onclick = () =>
        openDDG(
          'ddg://ai?q=' +
            encodeURIComponent(`Help me outline a ${eduState.essayType} essay about ${eduState.topic || 'my topic'} (${eduState.length}).`)
        );
      actRow.append(bDraft, bOutline, bHooks, bOpenDDG);
      ctrlCard.append(promptIn, actRow, statusLine);
      body.appendChild(ctrlCard);

      const draftCard = mk('div', 'edu-card');
      const dHdr = mk('div', 'edu-form-row');
      dHdr.style.justifyContent = 'space-between';
      dHdr.append(mk('h3', '', '📄 AI Response / Study Draft'));
      const dTa = mk('textarea', 'input-glass edu-ta tall');
      dTa.placeholder = 'Generated draft or outline appears here — or paste text from DuckDuckGo AI / another tool…';
      dTa.value = eduState.draft;
      dTa.oninput = () => {
        eduState.draft = dTa.value;
      };

      const sendRow = mk('div', 'edu-form-row');
      const toCleanerBtn = mk('button', 'btn btn-ddg', '🧹 Send Draft → Step 3 (Clarity & Voice Cleaner)');
      toCleanerBtn.style.flex = '1';
      toCleanerBtn.onclick = () => {
        if (!eduState.draft.trim()) {
          toast('Nothing to clean', 'Generate or paste a draft first', '🧹');
          return;
        }
        eduState.cleanerText = eduStripMarkdownNoise(eduState.draft);
        eduState.step = 'cleaner';
        eduRefreshAllViews();
      };
      const cpBtn = mk('button', 'btn', '📋 Copy');
      cpBtn.onclick = () => {
        copyText(eduState.draft);
        toast('Copied', 'Draft copied', '📋');
      };
      const svBtn = mk('button', 'btn', 'Save Note');
      svBtn.onclick = () => saveAIToNotes(`EDU Draft: ${eduState.topic || 'Essay'}`, eduState.draft);
      sendRow.append(toCleanerBtn, cpBtn, svBtn);
      draftCard.append(dHdr, dTa, sendRow);
      body.appendChild(draftCard);
      return;
    }

    // -------- STEP 3: CLARITY & VOICE CLEANER --------
    const disclaimer = mk('div', 'edu-flow-note warn');
    disclaimer.appendChild(
      mk(
        'span',
        '',
        '🧹 Clarity & Voice Cleaner: Strips stiff, robotic filler phrases & markdown clutter, checks sentence rhythm and missing citations, and flags spots to revise in your own words. (Built for honest editing & readability — not for bypassing AI detectors.)'
      )
    );
    body.appendChild(disclaimer);

    const grid = mk('div', 'edu-grid-2');

    const edCard = mk('div', 'edu-card');
    const edHdr = mk('div', 'edu-form-row');
    edHdr.style.justifyContent = 'space-between';
    edHdr.append(mk('h3', '', '✍️ Your Final Draft Editor'));
    const clearBtn = mk('button', 'btn', 'Clear');
    clearBtn.style.cssText = 'padding:3px 9px;font-size:11px;';
    clearBtn.onclick = () => {
      if (eduState.cleanerText) eduState.undoStack.push(eduState.cleanerText);
      eduState.cleanerText = '';
      eduState.lastChanges = [];
      render();
    };
    edHdr.appendChild(clearBtn);

    const cleanTa = mk('textarea', 'input-glass edu-ta tall');
    cleanTa.style.minHeight = '290px';
    cleanTa.placeholder =
      'Paste your AI draft or web notes here, then click "Clean Stiff Phrases" to tighten robotic wording and edit into your own voice…';
    cleanTa.value = eduState.cleanerText;

    const metricsSlot = mk('div');
    const flagsSlot = mk('div');
    const undoBtn = mk('button', 'btn', '↶ Undo');

    const updateAnalysis = () => {
      undoBtn.disabled = !eduState.undoStack.length;
      const stats = eduAnalyzeDraft(eduState.cleanerText, eduState.sources);
      metricsSlot.innerHTML = '';
      const mGrid = mk('div', 'edu-metrics');
      const scoreKind = stats.score >= 82 ? 'good' : stats.score >= 60 ? 'warn' : 'bad';
      [
        [String(stats.words), 'Words', ''],
        [String(stats.sentences), 'Sentences', ''],
        [stats.avgLen ? stats.avgLen.toFixed(1) : '0', 'Avg words/sent', ''],
        [String(stats.fillerHits.reduce((s, h) => s + h.count, 0)), 'Filler phrases', stats.fillerHits.length ? 'warn' : 'good'],
        [`${stats.score}/100`, 'Clarity Score', scoreKind],
      ].forEach(([val, lbl, kind]) => {
        const m = mk('div', 'edu-metric');
        const vEl = mk('div', 'edu-metric-val', val);
        if (kind === 'good') vEl.style.color = '#30d158';
        else if (kind === 'warn') vEl.style.color = '#facc15';
        else if (kind === 'bad') vEl.style.color = '#ff453a';
        m.append(vEl, mk('div', 'edu-metric-lbl', lbl));
        mGrid.appendChild(m);
      });
      metricsSlot.appendChild(mGrid);

      flagsSlot.innerHTML = '';
      const list = mk('div', 'edu-flag-list');
      if (eduState.lastChanges.length) {
        eduState.lastChanges.forEach((ch) => {
          const it = mk('div', 'edu-flag-item fixed');
          it.textContent = `✓ Cleaned ${ch.count}× ${ch.label} → ${ch.replacement} (${ch.note})`;
          list.appendChild(it);
        });
      }
      stats.fillerHits.forEach((h) => {
        const it = mk('div', 'edu-flag-item hint');
        it.textContent = `• Rewrite "${h.sample}" (${h.label}, ${h.count}×) — ${h.note}`;
        list.appendChild(it);
      });
      stats.repeatedOpeners.forEach(([word, c]) => {
        const it = mk('div', 'edu-flag-item hint');
        it.textContent = `• Variety: ${c} sentences start with "${word}". Try changing a couple openings.`;
        list.appendChild(it);
      });
      if (stats.sentences >= 4 && stats.variance < 3.5) {
        const it = mk('div', 'edu-flag-item hint');
        it.textContent = '• Rhythm: Sentences are very similar in length — mix in a short punchy sentence with longer ones.';
        list.appendChild(it);
      }
      if (stats.passiveCount >= 3) {
        const it = mk('div', 'edu-flag-item hint');
        it.textContent = `• Active voice: Found ~${stats.passiveCount} passive phrases (e.g., "was created"). Try naming who did the action.`;
        list.appendChild(it);
      }
      if (stats.missingCite) {
        const it = mk('div', 'edu-flag-item hint');
        it.textContent = '• Citations missing: You selected web sources in Step 1 — add inline [Source 1] credits or click "Append Citations".';
        list.appendChild(it);
      }
      if (!list.children.length) {
        list.appendChild(
          mk('div', 'edu-flag-item fixed', '✓ Looking crisp! Read it aloud once to make sure every claim sounds like you and matches your sources.')
        );
      }
      flagsSlot.appendChild(list);
    };

    cleanTa.oninput = () => {
      eduState.cleanerText = cleanTa.value;
      updateAnalysis();
    };

    const toolRow = mk('div', 'edu-form-row');
    const cleanBtn = mk('button', 'btn btn-accent', '🧹 Clean Stiff Phrases');
    cleanBtn.onclick = () => {
      const before = eduState.cleanerText;
      if (!before.trim()) {
        toast('Nothing to clean', 'Paste or generate a draft first', '🧹');
        return;
      }
      eduState.undoStack.push(before);
      if (eduState.undoStack.length > 20) eduState.undoStack.shift();
      const stripFirst = eduStripMarkdownNoise(before);
      const res = eduRunPhraseCleaner(stripFirst);
      eduState.cleanerText = res.text;
      eduState.lastChanges = res.changes;
      cleanTa.value = res.text;
      const total = res.changes.reduce((s, c) => s + c.count, 0);
      toast('Clarity Pass Done', total ? `Simplified ${total} stiff/filler phrase(s)` : 'Stripped formatting — review hints on right', '🧹');
      updateAnalysis();
    };
    undoBtn.disabled = !eduState.undoStack.length;
    undoBtn.onclick = () => {
      if (!eduState.undoStack.length) return;
      eduState.cleanerText = eduState.undoStack.pop() || '';
      eduState.lastChanges = [];
      render();
    };
    const appendCiteBtn = mk('button', 'btn', `📎 Append ${eduState.citeStyle} Citations`);
    appendCiteBtn.onclick = () => {
      const block = eduBuildReferencesBlock(eduState.citeStyle);
      if (!block) {
        toast('No Sources Selected', 'Pick sources in Step 1 first', '📚');
        return;
      }
      if (!eduState.cleanerText.includes(eduState.citeStyle === 'APA' ? 'References' : 'Works Cited')) {
        eduState.undoStack.push(eduState.cleanerText);
        eduState.cleanerText = (eduState.cleanerText.trim() ? eduState.cleanerText.trim() + '\n\n' : '') + block;
        cleanTa.value = eduState.cleanerText;
        updateAnalysis();
        toast('Citations Added', `${eduState.citeStyle} block appended`, '📎');
      } else {
        toast('Already Added', 'Citations block is already at the bottom', '✓');
      }
    };
    toolRow.append(cleanBtn, undoBtn, appendCiteBtn);

    const exportRow = mk('div', 'edu-form-row');
    const cpBtn = mk('button', 'btn', '📋 Copy Essay');
    cpBtn.onclick = () => {
      copyText(eduState.cleanerText);
      toast('Copied', 'Final draft copied to clipboard', '📋');
    };
    const noteBtn = mk('button', 'btn', '📝 Save to Notes');
    noteBtn.onclick = () => saveAIToNotes(`EDU Essay: ${eduState.topic || 'Final Draft'}`, eduState.cleanerText);
    const dlBtn = mk('button', 'btn', '↓ Download .txt');
    dlBtn.onclick = () =>
      eduDownloadTxt((eduState.topic || 'edu_essay').replace(/[^a-z0-9_-]+/gi, '_') + '.txt', eduState.cleanerText);
    exportRow.append(cpBtn, noteBtn, dlBtn);

    edCard.append(edHdr, cleanTa, toolRow, exportRow);

    const diagCard = mk('div', 'edu-card');
    diagCard.append(mk('h3', '', '📊 Voice, Readability & Originality Check'), metricsSlot, flagsSlot);
    const citePreview = eduBuildReferencesBlock(eduState.citeStyle);
    if (citePreview) {
      diagCard.append(mk('div', 'ddg-snippet', `Selected ${eduState.citeStyle} Sources:`), mk('div', 'edu-cite-box', citePreview));
    }

    grid.append(edCard, diagCard);
    body.appendChild(grid);
    updateAnalysis();
  };

  _eduViews.add(render);
  render();
}

/* ============================================
   DEDICATED YOUTUBE & 5M SHORTS APP
   ============================================ */
export interface YouTubeMountOptions {
  initialTab?: 'home' | 'shorts' | 'search';
  initialTopicId?: string;
  initialQuery?: string;
  externalUrl?: string;
}

export function mountYouTube(body: HTMLElement, options: YouTubeMountOptions = {}): void {
  body.innerHTML = '';
  const shell = mk('div', 'yt-app-shell');

  let activeTab: 'home' | 'shorts' | 'search' = options.initialTab || 'home';
  let activeTopicId = options.initialTopicId || 'all_topics';
  let activeQuery = options.initialQuery || 'all topics';
  let activePage = 1;
  let activeFilter: VideoFilterKind = 'all';
  let shortsPos = 0;
  let shortsTargetYtId = '';
  let shortsCtrl: YtShortsController | null = null;

  const topBar = mk('div', 'yt-app-bar');
  const brand = mk('div', 'yt-app-brand');
  brand.append(mk('span', 'yt-app-logo-mark', '▶'), mk('span', 'yt-app-brand-txt', 'YouTube'));

  const searchForm = mk('form', 'yt-app-search') as HTMLFormElement;
  const searchInp = mk('input', 'yt-app-search-in') as HTMLInputElement;
  searchInp.type = 'text';
  searchInp.placeholder = 'Search 10,000,000,000+ YouTube videos across all topics…';
  if (options.initialQuery && options.initialQuery !== 'all topics') {
    searchInp.value = options.initialQuery;
  }
  const searchGo = mk('button', 'btn btn-accent', 'Search');
  searchGo.type = 'submit';
  searchGo.style.cssText = 'padding:5px 12px;font-size:12px;';
  searchForm.append(searchInp, searchGo);

  const navTabs = mk('div', 'yt-app-tabs');
  const tabBtns: Record<'home' | 'shorts' | 'search', HTMLButtonElement> = {
    home: mk('button', 'ddg-mini-tab active', 'Home Feed') as HTMLButtonElement,
    shorts: mk('button', 'ddg-mini-tab', '5B Shorts') as HTMLButtonElement,
    search: mk('button', 'ddg-mini-tab', '10B+ Videos') as HTMLButtonElement,
  };
  (['home', 'shorts', 'search'] as const).forEach((id) => {
    tabBtns[id].type = 'button';
    navTabs.appendChild(tabBtns[id]);
  });
  if (options.externalUrl) {
    const extA = mk('a', 'btn', 'External ↗');
    extA.href = aicSafeHttpUrl(options.externalUrl) || 'https://www.youtube.com/';
    extA.target = '_blank';
    extA.rel = 'noopener noreferrer';
    extA.style.cssText = 'padding:4px 9px;font-size:11px;text-decoration:none;';
    navTabs.appendChild(extA);
  }

  topBar.append(brand, searchForm, navTabs);

  const viewport = mk('div', 'yt-app-body');
  shell.append(topBar, viewport);
  body.appendChild(shell);

  const destroyShorts = () => {
    if (shortsCtrl) {
      shortsCtrl.destroy();
      shortsCtrl = null;
    }
  };

  const syncTabs = () => {
    (['home', 'shorts', 'search'] as const).forEach((id) => {
      tabBtns[id].classList.toggle('active', activeTab === id);
    });
  };

  const renderView = () => {
    destroyShorts();
    syncTabs();
    viewport.innerHTML = '';

    if (activeTab === 'shorts') {
      const shortsWrap = mk('div', 'yt-app-shorts-wrap');
      shortsCtrl = mountYtShortsFeed({
        host: shortsWrap,
        compact: false,
        initialPos: shortsPos,
        initialYoutubeId: shortsTargetYtId,
        isSoundOn: () => true,
      });
      viewport.appendChild(shortsWrap);
      return;
    }

    if (activeTab === 'home') {
      const pad = mk('div', 'yt-app-pad');
      pad.appendChild(
        buildMediaDiscoverySections({
          initialTopicId: activeTopicId,
          onOpenShorts: (pos, youtubeId) => {
            shortsPos = pos;
            shortsTargetYtId = youtubeId || '';
            activeTab = 'shorts';
            renderView();
          },
          onOpenAllVideos: (topicQ) => {
            activeQuery = topicQ;
            activePage = 1;
            activeFilter = 'all';
            searchInp.value = topicQ;
            activeTab = 'search';
            renderView();
          },
        })
      );
      viewport.appendChild(pad);
      return;
    }

    // Search 10,000,000,000+ Videos view
    const pad = mk('div', 'yt-app-pad');
    const subBar = mk('div', 'ddg-subbar');
    const fRow = mk('div', 'ddg-subfilters');
    (
      [
        ['all', 'All 10B Videos'],
        ['hd', '4K / 1440p'],
        ['tutorial', 'Tutorials'],
        ['doc', 'Documentaries'],
        ['shorts', 'Shorts (5B)'],
      ] as const
    ).forEach(([fk, fl]) => {
      const fb = mk('button', 'ddg-mini-tab' + (activeFilter === fk ? ' active' : ''), fl) as HTMLButtonElement;
      fb.type = 'button';
      fb.onclick = () => {
        activeFilter = fk;
        activePage = 1;
        renderView();
      };
      fRow.appendChild(fb);
    });
    const randPageBtn = mk('button', 'btn', 'Random Page') as HTMLButtonElement;
    randPageBtn.type = 'button';
    randPageBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    const surpriseVidBtn = mk('button', 'btn btn-accent', '🎲 Surprise Video') as HTMLButtonElement;
    surpriseVidBtn.type = 'button';
    surpriseVidBtn.style.cssText = 'padding:4px 10px;font-size:11.5px;';
    surpriseVidBtn.onclick = () => ddgOpenVideoPlayer(getSurpriseVideo(activeQuery));
    fRow.append(randPageBtn, surpriseVidBtn);

    const countEl = mk('span', 'ddg-count-meta', '');
    subBar.append(countEl, fRow);
    const grid = mk('div', 'ddg-vid-grid');
    const pageWrap = mk('div');
    pad.append(subBar, grid, pageWrap);
    viewport.appendChild(pad);

    const drawResults = () => {
      const cached = HOME_LIVE_VIDEOS_CACHE.get(activeQuery) || [];
      const resPage = getVideoResultsPage(activeQuery, activePage, cached, activeFilter);
      const unitLabel = activeFilter === 'shorts' ? 'YouTube Shorts' : 'YouTube videos';
      countEl.textContent = `About ${resPage.totalCount.toLocaleString()} ${unitLabel} for "${activeQuery}" · Page ${activePage.toLocaleString()} of ${resPage.totalPages.toLocaleString()}`;
      randPageBtn.onclick = () => {
        activePage = Math.floor(Math.random() * resPage.totalPages) + 1;
        drawResults();
        viewport.scrollTop = 0;
      };
      grid.innerHTML = '';
      resPage.items.forEach((v) => {
        const card = mk('div', 'ddg-vid-card');
        const thumbWrap = mk('div', 'ddg-vid-thumb');
        const im = mk('img');
        im.src = v.thumb;
        im.alt = v.title;
        im.loading = 'lazy';
        im.referrerPolicy = 'no-referrer';
        im.onerror = () => {
          im.src = makeFallbackSvgData(`▶ ${v.title.slice(0, 22)}`, '#1e293b', '#ef4444');
        };
        thumbWrap.append(im, mk('span', 'ddg-vid-dur', v.duration));
        const info = mk('div', 'ddg-vid-info');
        info.append(
          mk('div', 'ddg-vid-t', v.title),
          mk('div', 'ddg-vid-m', `${v.channel} · ${v.viewsLabel} · ${v.qualityLabel}`),
          mk('div', 'ddg-snippet', v.snippet)
        );
        card.append(thumbWrap, info);
        card.onclick = () => {
          if (v.kind === 'short' && typeof v.shortPos === 'number') {
            shortsPos = v.shortPos;
            activeTab = 'shorts';
            renderView();
          } else {
            ddgOpenVideoPlayer(v);
          }
        };
        grid.appendChild(card);
      });
      pageWrap.innerHTML = '';
      pageWrap.appendChild(
        buildPaginationBar(
          activePage,
          resPage.totalPages,
          (np) => {
            activePage = np;
            drawResults();
            viewport.scrollTop = 0;
          },
          {
            onSurpriseVideo: () => ddgOpenVideoPlayer(getSurpriseVideo(activeQuery)),
          }
        )
      );
    };

    drawResults();
    if (!HOME_LIVE_VIDEOS_CACHE.has(activeQuery)) {
      const targetQ = activeQuery;
      const fetchQ = targetQ === 'all topics' ? 'science nature music gaming' : targetQ;
      void fetch(`/api/search/live?q=${encodeURIComponent(fetchQ)}`)
        .then((r) => r.json())
        .then((j: Partial<LiveSearchPayload>) => {
          if (Array.isArray(j?.videos) && j.videos.length) {
            HOME_LIVE_VIDEOS_CACHE.set(targetQ, j.videos);
            if (grid.isConnected && activeTab === 'search' && activeQuery === targetQ) drawResults();
          }
        })
        .catch(() => {
          // keep deterministic catalog
        });
    }
  };

  tabBtns.home.onclick = () => {
    activeTab = 'home';
    renderView();
  };
  tabBtns.shorts.onclick = () => {
    activeTab = 'shorts';
    renderView();
  };
  tabBtns.search.onclick = () => {
    activeTab = 'search';
    renderView();
  };

  searchForm.onsubmit = (e) => {
    e.preventDefault();
    const val = searchInp.value.trim();
    activeQuery = val || 'all topics';
    activePage = 1;
    activeTab = 'search';
    renderView();
  };

  renderView();
}
