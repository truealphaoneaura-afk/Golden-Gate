import {
  AI_DEPTH_CONFIG,
  AI_MODEL_OPTIONS,
  ASTRO_DEPTH_KEYS,
  ASTRO_TARGET_MS,
  CODER_TIER_CONFIG,
  CoderTierId,
  CODING_MODEL_ID,
  ENGINE_X_MODEL_ID,
  ENGINE_X_TIER_CONFIG,
  EngineXTierId,
  COUNTRIES,
  CURATED_RECS,
  CuratedRec,
  ELEMENTS,
  HTTP_CODES,
  IMAGE_MODEL_ID,
  MAX_STORED_CODE_CHARS,
  PLANETS,
  QUICK_WARNING_TEXT,
  US_STATES,
  WORLD_ZONES,
  _STOP_WORDS,
  getModelEntry,
} from './constants';
import { extractLastCodeBlock, isCodeUpdateQuery, isCodingQuery, runCodingModelZeroKey } from './coder';
import {
  buildEngineXBlueprintPrompt,
  buildEngineXPassPrompt,
  buildEngineXRepairPrompt,
  buildEngineXSystemInstruction,
  compileEngineXWorldHtml,
  formatEngineXVerificationBadge,
  getEngineXPassSpecs,
  parseAndMergeEngineXBlueprint,
  runEngineXZeroKey,
  validateEngineXRuntime,
} from './engineX';
import {
  AISource,
  AIStats,
  ChatMessage,
  ConvMemory,
  convMemoryCount,
  createEmptyConvMemory,
  ddgDepthLabel,
  ddgState,
  isCodingModelSelected,
  isEngineXModelSelected,
  isImageModelSelected,
  isVideoModelSelected,
  isAudioModelSelected,
  isUltraModelSelected,
  isGifUltraModelSelected,
  isGamingModelSelected,
  maiCache,
  maiSession,
  normalizeConvMemory,
  normalizeDepthKey,
  notesState,
  osHooks,
  serverAiState,
  settings,
} from './state';
import { createEmptyUltraMeta, getSavedUltraDepth, runUltraSearchStream } from './ultra';
import {
  aicHostOf,
  aicSafeHttpUrl,
  fmtCompactCount,
  mk,
  renderSafeMarkdown,
  saveLS,
  stripApiSnippet,
  toast,
  uid,
} from './utils';

export interface UnifiedAIResponse {
  text: string;
  sources: AISource[];
  topic: string;
  engine: string;
  engineLabel: string;
  model?: string;
  isLocalOnly?: boolean;
  needsLiveVerify?: boolean;
  skipCache?: boolean;
  warnUnchecked?: boolean;
  depthKey?: string;
  convMemory?: ConvMemory;
  fallbackFrom?: string;
  stats?: AIStats;
}

export interface UnifiedAIOptions {
  depth?: string;
  topic?: string;
  liveContext?: string;
  convMemory?: ConvMemory;
  skipCache?: boolean;
  coderTier?: CoderTierId;
  engineXTier?: EngineXTierId;
  baseCode?: string;
  preExtractedMemory?: { updates: string[]; pureStatement: boolean };
  onProgress?: (msg: string) => void;
  onPercent?: (pct: number, stage?: string) => void;
  onInstant?: (res: UnifiedAIResponse) => void;
}

export function shouldPromptEngineXTier(rawQuery: string): boolean {
  const q = String(rawQuery || '').trim();
  if (!q) return false;
  return isEngineXModelSelected();
}

export function shouldPromptCoderTier(rawQuery: string, hasExistingCode = false): boolean {
  const q = String(rawQuery || '').trim();
  if (!q) return false;
  if (isImageModelSelected() || isVideoModelSelected() || isAudioModelSelected() || isEngineXModelSelected()) return false;
  return isCodingModelSelected() || isCodingQuery(q) || isCodeUpdateQuery(q, hasExistingCode);
}

export async function checkServerGeminiStatus(): Promise<boolean> {
  try {
    const r = await fetch('/api/gemini/status');
    if (r.ok) {
      const d = (await r.json()) as { configured?: boolean };
      serverAiState.configured = Boolean(d?.configured);
      serverAiState.checked = true;
      return serverAiState.configured;
    }
  } catch {
    // ignore
  }
  serverAiState.configured = false;
  serverAiState.checked = true;
  return false;
}

export function saveAIToNotes(title: string, body: string): void {
  const n = { id: uid(), title: String(title || 'AI Note').slice(0, 60), body: String(body || '') };
  notesState.data.unshift(n);
  notesState.activeNote = n.id;
  saveLS('notes', notesState.data);
  toast('Saved to Notes', n.title, '📝');
}

export function buildSmartFallbackReply(q: string, err?: { message?: string }): string {
  return `### Offline Fallback\nCouldn't reach live web sources for **${q}** (${err?.message || 'network unavailable'}).\n- Built-in facts like **Capital of France**, **Element 79**, **Time in Tokyo**, **255 to binary**, and **Roll 2d6** still work instantly.`;
}

interface LevelBarElement extends HTMLDivElement {
  _sync?: () => void;
  _bindInput?: () => void;
}

const _inlineLevelBars = new Set<LevelBarElement>();

export function createInlineLevelBar({
  focusInput = null as HTMLInputElement | null,
  labelText = 'Check level:',
}: { compact?: boolean; focusInput?: HTMLInputElement | null; labelText?: string } = {}): HTMLDivElement {
  const bar = mk('div', 'ddg-level-bar') as LevelBarElement;
  const lbl = mk('span', '', labelText);
  lbl.style.opacity = '0.72';
  bar.appendChild(lbl);
  const btns: Record<string, HTMLButtonElement> = {};
  ASTRO_DEPTH_KEYS.forEach((k) => {
    const b = mk(
      'button',
      'ddg-level-btn' + (k === 'astro' ? ' astro-btn' : '') + (k === 'ultra' ? ' ultra-btn' : ''),
      AI_DEPTH_CONFIG[k].label
    );
    b.type = 'button';
    if (k === 'astro') b.title = '2.1 Astro: deep multi-index sweep (~1M+ indexed coverage), 10s soft target, never aborts';
    if (k === 'ultra') b.title = '2.4 Ultra: sweeps up to 60 public databases & live web search into one cited report';
    b.onclick = () => {
      settings.aiDepth = k;
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      focusInput?.focus();
    };
    btns[k] = b;
    bar.appendChild(b);
  });
  bar._sync = () => {
    const cur = normalizeDepthKey(settings.aiDepth);
    Object.entries(btns).forEach(([k, b]) => b.classList.toggle('active', k === cur));
  };
  bar._bindInput = () => {};
  bar._sync();
  _inlineLevelBars.add(bar);
  return bar;
}

export function syncAllInlineLevelBars(): void {
  for (const bar of Array.from(_inlineLevelBars)) {
    if (!bar.isConnected) {
      _inlineLevelBars.delete(bar);
      continue;
    }
    bar._sync?.();
  }
  const lbl = `🔬 ${ddgDepthLabel()}`;
  const chatDepth = document.getElementById('ddg-chat-depth');
  if (chatDepth) chatDepth.textContent = lbl;
  const maiDepth = document.getElementById('mai-depth-btn');
  if (maiDepth) maiDepth.textContent = lbl;
  const chatGenius = document.getElementById('ddg-chat-genius');
  if (chatGenius) {
    chatGenius.textContent = settings.aiDeepThink ? '🧠 Genius ON' : '🧠 Genius OFF';
    chatGenius.classList.toggle('active', Boolean(settings.aiDeepThink));
  }
  const entry = getModelEntry(settings.aiModel);
  const chatModel = document.getElementById('ddg-chat-model') as HTMLSelectElement | null;
  if (chatModel) {
    if (chatModel.value !== settings.aiModel) chatModel.value = settings.aiModel;
    chatModel.classList.toggle('coder', isCodingModelSelected());
    chatModel.classList.toggle('enginex', isEngineXModelSelected());
    chatModel.classList.toggle('imager', isImageModelSelected());
    chatModel.classList.toggle('video', isVideoModelSelected());
    chatModel.classList.toggle('audio', isAudioModelSelected());
    chatModel.classList.toggle('ultra', isUltraModelSelected());
    chatModel.classList.toggle('gifultra', isGifUltraModelSelected());
    chatModel.classList.toggle('gaming', isGamingModelSelected());
  }
  const chatModelBtn = document.getElementById('ddg-chat-model-btn');
  if (chatModelBtn) {
    chatModelBtn.textContent = `${entry.icon} ${entry.shortLabel} ▾`;
    chatModelBtn.classList.toggle('coder', isCodingModelSelected());
    chatModelBtn.classList.toggle('enginex', isEngineXModelSelected());
    chatModelBtn.classList.toggle('imager', isImageModelSelected());
    chatModelBtn.classList.toggle('video', isVideoModelSelected());
    chatModelBtn.classList.toggle('audio', isAudioModelSelected());
    chatModelBtn.classList.toggle('ultra', isUltraModelSelected());
    chatModelBtn.classList.toggle('gifultra', isGifUltraModelSelected());
    chatModelBtn.classList.toggle('gaming', isGamingModelSelected());
  }
  const homeModelBtn = document.getElementById('ddg-home-model-btn');
  if (homeModelBtn) {
    homeModelBtn.textContent = `${entry.icon} ${entry.label} ▾`;
    homeModelBtn.classList.toggle('coder', isCodingModelSelected());
    homeModelBtn.classList.toggle('enginex', isEngineXModelSelected());
    homeModelBtn.classList.toggle('imager', isImageModelSelected());
    homeModelBtn.classList.toggle('video', isVideoModelSelected());
    homeModelBtn.classList.toggle('audio', isAudioModelSelected());
    homeModelBtn.classList.toggle('ultra', isUltraModelSelected());
    homeModelBtn.classList.toggle('gifultra', isGifUltraModelSelected());
    homeModelBtn.classList.toggle('gaming', isGamingModelSelected());
  }
  const maiModel = document.getElementById('mai-model-btn');
  if (maiModel) {
    maiModel.textContent = `${entry.icon} ${entry.shortLabel} ▾`;
    maiModel.classList.toggle('coder', isCodingModelSelected());
    maiModel.classList.toggle('enginex', isEngineXModelSelected());
    maiModel.classList.toggle('imager', isImageModelSelected());
    maiModel.classList.toggle('video', isVideoModelSelected());
    maiModel.classList.toggle('audio', isAudioModelSelected());
    maiModel.classList.toggle('ultra', isUltraModelSelected());
    maiModel.classList.toggle('gifultra', isGifUltraModelSelected());
    maiModel.classList.toggle('gaming', isGamingModelSelected());
  }
}

export function ddgBuildQuickWarningBanner(onSwitch?: (depthKey: string) => void): HTMLElement {
  const banner = mk('div', 'ddg-warn-banner');
  banner.appendChild(mk('span', '', `⚠️ ${QUICK_WARNING_TEXT}`));
  const acts = mk('div');
  acts.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';
  [
    ['blitz', '⚡ 2.0 Blitz'],
    ['medium', 'Medium 1.2'],
  ].forEach(([k, label]) => {
    const b = mk('button', 'btn', label);
    b.style.cssText = 'padding:2px 8px;font-size:10.5px;';
    b.onclick = () => {
      settings.aiDepth = k;
      osHooks.applySettings?.();
      syncAllInlineLevelBars();
      onSwitch?.(k);
    };
    acts.appendChild(b);
  });
  banner.appendChild(acts);
  return banner;
}

export function ddgBuildTelemetryBar(stats: AIStats | null | undefined): HTMLElement | null {
  if (!stats) return null;
  const bar = mk('div', 'ddg-telemetry-bar');
  const isAstro = Boolean(stats.isAstro || stats.depth === 'astro');
  const isUltra = stats.depth === 'ultra';
  if (stats.depthLabel) bar.appendChild(mk('span', 'ddg-tele-chip' + (isUltra ? ' ultra' : isAstro ? ' astro' : ''), stats.depthLabel));
  if (typeof stats.indexesChecked === 'number' && stats.indexesChecked > 0) {
    bar.appendChild(mk('span', 'ddg-tele-chip astro', `${stats.indexesSucceeded ?? stats.indexesChecked}/${stats.indexesChecked} indexes`));
  }
  if (typeof stats.indexedMatches === 'number' && stats.indexedMatches > 0) {
    bar.appendChild(mk('span', 'ddg-tele-chip astro', `~${fmtCompactCount(stats.indexedMatches)} matches indexed`));
  }
  if (typeof stats.sourcesCount === 'number' && stats.sourcesCount > 0) {
    bar.appendChild(mk('span', 'ddg-tele-chip', `${stats.sourcesCount} source${stats.sourcesCount === 1 ? '' : 's'}`));
  }
  if (typeof stats.elapsedMs === 'number') {
    const t =
      stats.elapsedMs < 1000
        ? `${stats.elapsedMs < 10 ? stats.elapsedMs.toFixed(1) : Math.round(stats.elapsedMs)}ms`
        : `${(stats.elapsedMs / 1000).toFixed(2)}s`;
    bar.appendChild(mk('span', 'ddg-tele-chip', t));
    if (stats.noAbort && stats.targetMs) {
      const targetSec = Math.round(stats.targetMs / 1000);
      const within = stats.elapsedMs <= stats.targetMs;
      bar.appendChild(
        mk('span', 'ddg-tele-chip ' + (within ? 'ok' : 'over'), within ? `≤${targetSec}s target` : `>${targetSec}s · waited (no abort)`)
      );
    }
  }
  if (stats.cacheHit) bar.appendChild(mk('span', 'ddg-tele-chip', 'Cache Hit'));
  if (stats.verified) bar.appendChild(mk('span', 'ddg-tele-chip ok', '✓ 2-Pass Verified'));
  else if (stats.thinkingLevel === 'high') bar.appendChild(mk('span', 'ddg-tele-chip astro', '🧠 High Thinking'));
  return bar.children.length ? bar : null;
}

export function ddgBuildRecheckBar(curKey: string, onSelect?: (depthKey: string) => void): HTMLElement {
  const bar = mk('div', 'ddg-recheck-bar');
  bar.appendChild(mk('span', '', 'Re-run:'));
  ASTRO_DEPTH_KEYS.forEach((k) => {
    const b = mk(
      'button',
      'ddg-level-btn' + (k === 'astro' ? ' astro-btn' : '') + (k === 'ultra' ? ' ultra-btn' : '') + (normalizeDepthKey(curKey) === k ? ' active' : ''),
      AI_DEPTH_CONFIG[k].label
    );
    if (k === 'astro') b.title = '2.1 Astro: deep multi-index sweep (10s soft target, never aborts)';
    if (k === 'ultra') b.title = '2.4 Ultra: sweeps up to 60 public databases & live web search into one cited report';
    b.onclick = () => onSelect?.(k);
    bar.appendChild(b);
  });
  return bar;
}

export function ddgAppendSources(container: HTMLElement | null, sources: AISource[] = []): void {
  if (!container) return;
  container.innerHTML = '';
  const seen = new Set<string>();
  (sources || []).slice(0, 10).forEach((s) => {
    const href = aicSafeHttpUrl(s?.uri);
    if (!href || seen.has(href)) return;
    seen.add(href);
    const a = mk('a', 'ddg-cite-pill', '↗ ' + String(s.title || aicHostOf(href) || 'Source').slice(0, 36));
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    container.appendChild(a);
  });
}

/* ============================================
   BLITZ 2.0 LOCAL CACHE, PACK & CURATED PICKS
   ============================================ */
const _blitzL1 = new Map<string, UnifiedAIResponse>();

export function blitzCacheGet(tier: string, q: string): UnifiedAIResponse | null {
  return _blitzL1.get(tier + '::' + String(q || '').toLowerCase().trim()) || null;
}

export function blitzCacheSet(tier: string, q: string, val: UnifiedAIResponse): void {
  const k = tier + '::' + String(q || '').toLowerCase().trim();
  if (_blitzL1.size > 200) {
    const firstKey = _blitzL1.keys().next().value;
    if (firstKey !== undefined) _blitzL1.delete(firstKey);
  }
  _blitzL1.set(k, val);
}

export function blitzCacheClear(): void {
  _blitzL1.clear();
}

export function blitzCacheCount(): number {
  return _blitzL1.size;
}

export function normalizeQuestionTypos(raw: string): string {
  let s = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  const fixes: Array<[RegExp, string]> = [
    [/\bwhta\b/gi, 'what'],
    [/\bwat\b/gi, 'what'],
    [/\bteh\b/gi, 'the'],
    [/\babotu\b/gi, 'about'],
    [/\blangauge\b/gi, 'language'],
    [/\blangauges\b/gi, 'languages'],
    [/\bfavoite\b/gi, 'favorite'],
    [/\bbezt\b/gi, 'best'],
    [/\bwhihc\b/gi, 'which'],
    [/\bwich\b/gi, 'which'],
    [/\bbecuase\b/gi, 'because'],
    [/\bexpain\b/gi, 'explain'],
    [/\brecomended\b/gi, 'recommended'],
    [/\bcapitol\b/gi, 'capital'],
  ];
  fixes.forEach(([re, rep]) => {
    s = s.replace(re, rep);
  });
  return s;
}

export function extractContentKeywords(text: string): string[] {
  const words = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    if (w.length < 2 || _STOP_WORDS.has(w) || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out;
}

export function maiSafeMath(raw: string): number | null {
  const s = String(raw || '').trim().replace(/^calculate\s+/i, '').replace(/[=?]+$/g, '');
  if (!/^[\d\s+\-*/().^%]+$/.test(s) || !/\d/.test(s)) return null;
  if (!/[+\-*/^%]/.test(s)) return null;
  try {
    const val = Function('"use strict";return (' + s.replace(/\^/g, '**') + ')')() as unknown;
    return typeof val === 'number' && Number.isFinite(val) ? Number(val.toFixed(8)) : null;
  } catch {
    return null;
  }
}

export function maiUnitConvert(raw: string): string | null {
  const m = String(raw || '')
    .trim()
    .toLowerCase()
    .match(/^(-?\d+(?:\.\d+)?)\s*(c|f|mi|km|lb|kg|ft|m)\s+(?:to|in)\s+(c|f|mi|km|lb|kg|ft|m)$/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const a = m[2];
  const b = m[3];
  if (a === 'c' && b === 'f') return `${v}°C = **${((v * 9) / 5 + 32).toFixed(2)}°F**`;
  if (a === 'f' && b === 'c') return `${v}°F = **${(((v - 32) * 5) / 9).toFixed(2)}°C**`;
  if (a === 'mi' && b === 'km') return `${v} mi = **${(v * 1.60934).toFixed(2)} km**`;
  if (a === 'km' && b === 'mi') return `${v} km = **${(v / 1.60934).toFixed(2)} mi**`;
  if (a === 'lb' && b === 'kg') return `${v} lb = **${(v * 0.453592).toFixed(2)} kg**`;
  if (a === 'kg' && b === 'lb') return `${v} kg = **${(v / 0.453592).toFixed(2)} lb**`;
  if (a === 'ft' && b === 'm') return `${v} ft = **${(v * 0.3048).toFixed(2)} m**`;
  if (a === 'm' && b === 'ft') return `${v} m = **${(v / 0.3048).toFixed(2)} ft**`;
  return null;
}

export function isInstantUtilityQuery(raw: string): boolean {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return false;
  if (maiSafeMath(s) !== null) return true;
  if (maiUnitConvert(s) !== null) return true;
  if (/^(?:roll\s+(?:\d*d\d+|a\s+die|dice)|flip\s+(?:a\s+)?coin|coin\s+flip)$/i.test(s)) return true;
  if (/^\d+\s+(?:to|in)\s+(?:binary|bin|hex|hexadecimal|oct|octal)$/i.test(s)) return true;
  if (/^0x[0-9a-f]+\s+(?:to|in)\s+(?:dec|decimal|binary|bin)$/i.test(s)) return true;
  if (/^[01]{2,}\s+(?:binary\s+)?(?:to|in)\s+(?:dec|decimal|hex)$/i.test(s)) return true;
  if (/^(?:time\s+in|what\s+time\s+is\s+it\s+in)\s+[a-z\s.]+$/i.test(s)) return true;
  if (/^http\s+\d{3}$/i.test(s)) return true;
  return false;
}

export function detectFactIntent(raw: string): { aspect: string; subject: string } | null {
  const q = String(raw || '').trim().replace(/[?!.]+$/g, '');
  let m: RegExpMatchArray | null;
  if ((m = q.match(/^(?:what(?:'s| is)\s+(?:the\s+)?)?(capital|population|currency|language|area|location)\s+(?:of|in)\s+(.+)$/i))) {
    return { aspect: m[1].toLowerCase(), subject: m[2].trim() };
  }
  if ((m = q.match(/^(?:what(?:'s| is)\s+(?:the\s+)?)?element\s+(\d{1,3})$/i))) {
    return { aspect: 'element', subject: m[1] };
  }
  return null;
}

export function extractWebTopic(rawQ: string): string {
  let s = normalizeQuestionTypos(rawQ).replace(/[?!]+$/g, '').trim();
  if (!s) return '';
  const fi = detectFactIntent(s);
  if (fi?.subject) return fi.subject;
  s = s
    .replace(
      /^(?:can you |could you |please )?(?:tell me about|explain|describe|define|search(?: for)?|look up|find info on|what(?:'s| is| are| was| were)(?: the)?|who(?:'s| is| was| were)|where(?:'s| is| are)|when(?:'s| is| was| did)|how (?:does|do|did|is|are)|history of|facts about|info on)\s+/i,
      ''
    )
    .trim();
  s = s.replace(/\s+(?:work|works|mean|means|located|invented|founded|created|discovered)$/i, '').trim();
  s = s.replace(/^(?:the|a|an)\s+/i, '').trim();
  return s.slice(0, 80);
}

export interface HNHit {
  objectID?: string;
  title?: string;
  story_title?: string;
  url?: string;
  points?: number;
  author?: string;
  num_comments?: number;
}

export function filterRelevantHNHits(hits: HNHit[], kws: string[] = []): HNHit[] {
  if (!Array.isArray(hits) || !hits.length) return [];
  const kwList = Array.isArray(kws) ? kws.filter(Boolean) : [];
  if (!kwList.length) return hits.filter((h) => h && (h.title || h.story_title));
  return hits.filter((h) => {
    if (!h) return false;
    const hay = `${h.title || ''} ${h.story_title || ''} ${h.url || ''}`.toLowerCase();
    return kwList.some((k) => hay.includes(k));
  });
}

export function isBestRecommendationQuery(rawQ: string): boolean {
  const s = normalizeQuestionTypos(rawQ);
  if (!s) return false;
  return /\b(?:best|greatest|top|favorite|favourite|recommend(?:ed|ations?)?|what\s+(?:video\s+game|game|movie|film|programming\s+language|coding\s+language)\s+should\s+i)\b/i.test(
    s
  );
}

export function findCuratedRecommendation(rawQ: string): CuratedRec | null {
  const s = normalizeQuestionTypos(rawQ);
  if (!s) return null;
  for (const rec of CURATED_RECS) {
    if (rec.exclude && rec.exclude.test(s)) continue;
    if (rec.pattern && rec.pattern.test(s)) return rec;
  }
  return null;
}

export function matchTaggedOption(options: Array<{ name: string; reason: string; tags: string }>, queryText: string): number {
  if (!Array.isArray(options) || !options.length) return -1;
  const words = String(queryText || '').toLowerCase().match(/[a-z0-9#+]+/g) || [];
  if (!words.length) return -1;
  let bestIdx = -1;
  let bestScore = 0;
  options.forEach((opt, idx) => {
    const hay = `${opt.name || ''} ${opt.tags || ''} ${opt.reason || ''}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (w.length < 2 || _STOP_WORDS.has(w)) continue;
      if (hay.includes(w)) score += (opt.tags || '').toLowerCase().includes(w) ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return bestScore > 0 ? bestIdx : -1;
}

export function formatRecResponse(rec: CuratedRec, rawQ = ''): { text: string; sources: AISource[]; pickIdx: number } {
  const pickIdx = matchTaggedOption(rec.options, rawQ);
  const lines = [rec.intro, ''];
  rec.options.forEach((opt, i) => {
    const star = i === pickIdx ? ' ⭐' : '';
    lines.push(`${i + 1}. **${opt.name}**${star} — ${opt.reason}.`);
  });
  if (pickIdx >= 0) {
    lines.push('', `**Best match for your prompt:** **${rec.options[pickIdx].name}**.`);
  }
  lines.push('', '*Ask **"so which one"**, **"why?"**, **"number 2"**, or **"explain simpler"** to narrow it down!*');
  const sources: AISource[] = [];
  if (rec.wikiRef) sources.push({ title: rec.wikiRefTitle || rec.title, uri: rec.wikiRef });
  return { text: lines.join('\n'), sources, pickIdx };
}

export function parseOptionsFromMarkdown(md: string): Array<{ name: string; reason: string; tags: string }> {
  const out: Array<{ name: string; reason: string; tags: string }> = [];
  const lines = String(md || '').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*(?:\d+\.|[-*])\s+\*\*([^*]{2,60})\*\*(?:\s*[—–:\-]\s*(.+))?$/);
    if (m) {
      out.push({ name: m[1].trim(), reason: String(m[2] || '').replace(/\.$/, '').trim(), tags: '' });
      if (out.length >= 8) break;
    }
  }
  return out;
}

export function blitzExtraUtility(rawQ: string): UnifiedAIResponse | null {
  const t0 = performance.now();
  const s = String(rawQ || '').trim();
  const sl = s.toLowerCase();
  const wrap = (title: string, text: string, label = '⚡ 2.0 Blitz · Utility'): UnifiedAIResponse => {
    const ms = Math.max(0.05, Number((performance.now() - t0).toFixed(2)));
    return {
      text,
      sources: [],
      topic: title,
      engine: 'pack',
      engineLabel: label,
      isLocalOnly: true,
      needsLiveVerify: false,
      stats: { depth: 'blitz', depthLabel: '⚡ 2.0 Blitz', elapsedMs: ms, ttfpMs: ms },
    };
  };
  let m: RegExpMatchArray | null;
  if ((m = sl.match(/^roll\s+(?:(\d{1,2})d(\d{1,4})|d(\d{1,4})|(?:a\s+)?dice|a\s+die)$/i))) {
    const count = m[1] ? Math.max(1, Math.min(20, parseInt(m[1], 10))) : m[3] ? 1 : /dice/.test(sl) ? 2 : 1;
    const sides = m[2] ? Math.max(2, Math.min(1000, parseInt(m[2], 10))) : m[3] ? Math.max(2, Math.min(1000, parseInt(m[3], 10))) : 6;
    const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
    const total = rolls.reduce((a, b) => a + b, 0);
    return wrap('Dice Roll', `🎲 Rolled **${count}d${sides}**: [${rolls.join(', ')}] → Total: **${total}**`);
  }
  if (/^(?:flip\s+(?:a\s+)?coin|coin\s+flip)$/i.test(sl)) {
    return wrap('Coin Flip', `🪙 **${Math.random() < 0.5 ? 'Heads' : 'Tails'}**!`);
  }
  if ((m = sl.match(/^(\d+)\s+(?:to|in)\s+(binary|bin|hex|hexadecimal|oct|octal)$/i))) {
    const n = parseInt(m[1], 10);
    const base = /bin/.test(m[2]) ? 2 : /hex/.test(m[2]) ? 16 : 8;
    const label = base === 2 ? 'Binary' : base === 16 ? 'Hex' : 'Octal';
    const val = base === 16 ? '0x' + n.toString(16).toUpperCase() : n.toString(base);
    return wrap('Base Conversion', `**${n}** in ${label} = **\`${val}\`**`);
  }
  if ((m = sl.match(/^0x([0-9a-f]+)\s+(?:to|in)\s+(dec|decimal|binary|bin)$/i))) {
    const n = parseInt(m[1], 16);
    const val = /bin/.test(m[2]) ? n.toString(2) : String(n);
    return wrap('Base Conversion', `**\`0x${m[1].toUpperCase()}\`** = **\`${val}\`**`);
  }
  if ((m = sl.match(/^([01]{2,})\s+(?:binary\s+)?(?:to|in)\s+(dec|decimal|hex)$/i))) {
    const n = parseInt(m[1], 2);
    const val = /hex/.test(m[2]) ? '0x' + n.toString(16).toUpperCase() : String(n);
    return wrap('Base Conversion', `**\`${m[1]}\`** (binary) = **\`${val}\`**`);
  }
  if ((m = sl.match(/^(?:time\s+in|what\s+time\s+is\s+it\s+in)\s+([a-z\s.]+?)\??$/i))) {
    const city = m[1].trim().toLowerCase().replace(/\./g, '');
    const tz = WORLD_ZONES[city];
    if (tz) {
      const fmt = new Intl.DateTimeFormat(undefined, {
        timeZone: tz,
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(new Date());
      return wrap(`Time in ${m[1].trim()}`, `🕒 Current time in **${m[1].trim()}**: **${fmt}**`);
    }
  }
  if ((m = sl.match(/^http\s+(\d{3})$/i))) {
    const code = m[1];
    if (HTTP_CODES[code]) return wrap(`HTTP ${code}`, `**HTTP ${code}**: ${HTTP_CODES[code]}`);
  }
  return null;
}

export function blitzLookupInstantPack(rawQ: string): UnifiedAIResponse | null {
  const t0 = performance.now();
  const s = normalizeQuestionTypos(rawQ).replace(/[?!]+$/g, '').trim();
  const sl = s.toLowerCase();
  if (!s) return null;

  const uHit = blitzExtraUtility(s);
  if (uHit) return uHit;

  const wrap = (topic: string, text: string, sources: AISource[] = []): UnifiedAIResponse => {
    const ms = Math.max(0.05, Number((performance.now() - t0).toFixed(2)));
    return {
      text,
      sources,
      topic,
      engine: 'pack',
      engineLabel: '⚡ 2.0 Blitz · Instant Pack',
      isLocalOnly: true,
      needsLiveVerify: false,
      stats: { depth: 'blitz', depthLabel: '⚡ 2.0 Blitz', sourcesCount: Math.max(1, sources.length), elapsedMs: ms, ttfpMs: ms },
    };
  };

  let m: RegExpMatchArray | null;
  if ((m = sl.match(/^(?:what(?:'s| is)\s+(?:the\s+)?)?(capital|currency|language|population)\s+(?:of|in)\s+(.+)$/i))) {
    const field = m[1].toLowerCase();
    const place = m[2].replace(/^the\s+/, '').trim();
    const c = COUNTRIES[place];
    if (c) {
      const disp = place.replace(/\b\w/g, (ch) => ch.toUpperCase());
      const idx = field === 'capital' ? 0 : field === 'currency' ? 1 : field === 'language' ? 2 : 3;
      return wrap(disp, `The **${field}** of **${disp}** is **${c[idx]}**.`);
    }
    if (field === 'capital' && US_STATES[place]) {
      const disp = place.replace(/\b\w/g, (ch) => ch.toUpperCase());
      return wrap(disp, `The **capital** of **${disp}** is **${US_STATES[place]}**.`);
    }
  }
  if ((m = sl.match(/^(?:element|atomic number)\s+(\d{1,3})$/i))) {
    const num = parseInt(m[1], 10);
    const el = ELEMENTS.find((e) => e[0] === num);
    if (el) return wrap(el[2], `**Element ${el[0]}: ${el[2]} (${el[1]})**\n- Atomic mass: **${el[3]}**\n- Category: **${el[4]}**`);
  }
  if ((m = sl.match(/^(?:symbol|element)\s+([a-z]{1,14})$/i))) {
    const tok = m[1].toLowerCase();
    const el = ELEMENTS.find((e) => e[1].toLowerCase() === tok || e[2].toLowerCase() === tok);
    if (el) return wrap(el[2], `**${el[2]} (${el[1]})** — Atomic #**${el[0]}** · Mass **${el[3]}** · ${el[4]}`);
  }
  const planetKey = Object.keys(PLANETS).find((p) => sl === p || sl === `what is ${p}` || sl === `planet ${p}`);
  if (planetKey) {
    const disp = planetKey[0].toUpperCase() + planetKey.slice(1);
    return wrap(disp, `🪐 **${disp}:** ${PLANETS[planetKey]}`);
  }
  if (maiCache.has(sl)) {
    return wrap(s, maiCache.get(sl) || '');
  }
  return null;
}

export interface WikiSummary {
  title: string;
  extract?: string;
  description?: string;
  type?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

export async function fetchBestWikiMatch(topic: string, rawQ = '', opts: { noAbort?: boolean } = {}): Promise<WikiSummary | null> {
  const cleanT = String(topic || '').trim();
  if (!cleanT || cleanT.length < 2) return null;
  const useTimeout = !opts.noAbort;
  const kws = extractContentKeywords(cleanT + ' ' + rawQ);
  const scoreTitle = (title: string, snippet = '') => {
    const hay = `${title} ${snippet}`.toLowerCase();
    let hits = 0;
    for (const k of kws) {
      if (title.toLowerCase().includes(k)) hits += 3;
      else if (hay.includes(k)) hits += 1;
    }
    return hits;
  };
  try {
    const ctrl = useTimeout ? new AbortController() : null;
    const timer = useTimeout ? setTimeout(() => ctrl?.abort(), 3500) : null;
    const r = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanT)}?redirect=true`,
      ctrl ? { signal: ctrl.signal } : undefined
    );
    if (timer) clearTimeout(timer);
    if (r.ok) {
      const d = (await r.json()) as WikiSummary;
      if (d?.extract && d.type !== 'disambiguation') return d;
    }
  } catch {
    // ignore
  }
  try {
    const ctrl = useTimeout ? new AbortController() : null;
    const timer = useTimeout ? setTimeout(() => ctrl?.abort(), 3500) : null;
    const sUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanT)}&srlimit=4&format=json&origin=*`;
    const sr = await fetch(sUrl, ctrl ? { signal: ctrl.signal } : undefined).then((r) => (r.ok ? r.json() : null));
    if (timer) clearTimeout(timer);
    const results = (sr?.query?.search || []) as Array<{ title: string; snippet?: string }>;
    if (!results.length) return null;
    const ranked = results
      .map((item) => ({ item, score: scoreTitle(item.title, item.snippet || '') }))
      .sort((a, b) => b.score - a.score);
    const best = ranked[0];
    if (!best || (kws.length > 0 && best.score < 2)) return null;
    const sumR = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(best.item.title)}?redirect=true`
    )
      .then((r) => (r.ok ? (r.json() as Promise<WikiSummary>) : null))
      .catch(() => null);
    if (sumR?.extract) return sumR;
  } catch {
    // ignore
  }
  return null;
}

export async function runAstroWebSweep(
  rawQ: string,
  opts: { onProgress?: (msg: string) => void; curatedRec?: CuratedRec | null } = {}
): Promise<{
  text: string;
  sources: AISource[];
  topic: string;
  contextText: string;
  stats: AIStats;
}> {
  const t0 = performance.now();
  const q = normalizeQuestionTypos(rawQ);
  const topic = extractWebTopic(q) || q.trim();
  const kws = extractContentKeywords(topic + ' ' + q);
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
  const curatedRec = opts.curatedRec || null;
  const totalIndexes = 7;

  if (!topic || topic.length < 2) {
    return {
      text: 'Enter a topic or question so **2.1 Astro** can sweep live web indexes.',
      sources: [],
      topic: '',
      contextText: '',
      stats: {
        depth: 'astro',
        depthLabel: '🚀 2.1 Astro',
        isAstro: true,
        indexesChecked: 0,
        indexesSucceeded: 0,
        indexedMatches: 0,
        sourcesCount: 0,
        elapsedMs: 0.2,
        ttfpMs: 0.2,
        targetMs: ASTRO_TARGET_MS,
        noAbort: true,
      },
    };
  }

  let settledCount = 0;
  const emitTick = () => {
    const elSec = ((performance.now() - t0) / 1000).toFixed(1);
    const over = performance.now() - t0 > ASTRO_TARGET_MS;
    if (over) {
      onProgress(`🚀 2.1 Astro · Past 10.0s target — still waiting (no abort) · ${settledCount}/${totalIndexes} indexes · ${elSec}s`);
    } else {
      onProgress(`🚀 2.1 Astro · Deep sweeping ${totalIndexes} live web indexes (${settledCount}/${totalIndexes} done) · ${elSec}s / 10.0s target (no abort)`);
    }
  };
  emitTick();
  const ticker = setInterval(emitTick, 200);

  const track = <T>(promise: Promise<T>) =>
    promise
      .then((v) => {
        settledCount++;
        emitTick();
        return { ok: v !== null && v !== undefined, value: v as T | null };
      })
      .catch(() => {
        settledCount++;
        emitTick();
        return { ok: false, value: null as T | null };
      });

  const safeJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  let results: Array<{ ok: boolean; value: unknown }>;
  try {
    results = await Promise.all([
      track(fetchBestWikiMatch(topic, q, { noAbort: true })),
      track(safeJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=8&format=json&origin=*`)),
      track(safeJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(topic)}&language=en&limit=4&format=json&origin=*`)),
      track(safeJson(`https://api.openalex.org/works?search=${encodeURIComponent(topic)}&per-page=5`)),
      track(safeJson(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&hitsPerPage=10`)),
      track(safeJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(topic)}&limit=4&fields=title,author_name,first_publish_year,key`)),
      track(safeJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(topic)}&sort=stars&per_page=4`)),
    ]);
  } finally {
    clearInterval(ticker);
  }

  const [wikiSumR, wikiSearchR, wdR, oaR, hnR, olR, ghR] = results;
  const sources: AISource[] = [];
  const seenUrls = new Set<string>();
  const addSource = (title: string, rawUrl: string) => {
    const u = aicSafeHttpUrl(rawUrl);
    if (!u || seenUrls.has(u) || sources.length >= 16) return;
    seenUrls.add(u);
    sources.push({ title: String(title || aicHostOf(u) || 'Source').slice(0, 56), uri: u });
  };

  let indexedMatches = 0;
  let indexesSucceeded = 0;
  const sections: string[] = [];
  const ctxLines: string[] = [];
  let primaryTitle = topic;

  const wikiSum = wikiSumR.value as WikiSummary | null;
  if (wikiSum?.extract) {
    indexesSucceeded++;
    primaryTitle = wikiSum.title || topic;
    const body = wikiSum.extract.replace(/\s+/g, ' ').trim();
    const trimmed = body.length > 760 ? body.slice(0, 760).replace(/\s\S*$/, '') + '…' : body;
    sections.push(`### Primary Reference — ${primaryTitle}\n${trimmed}`);
    ctxLines.push(`Wikipedia (${primaryTitle}): ${body.slice(0, 650)}`);
    if (wikiSum.content_urls?.desktop?.page) addSource('Wikipedia: ' + primaryTitle, wikiSum.content_urls.desktop.page);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wsData = wikiSearchR.value as any;
  if (wsData?.query?.search?.length) {
    indexesSucceeded++;
    const wsTotal = Number(wsData.query.searchinfo?.totalhits) || wsData.query.search.length;
    indexedMatches += wsTotal;
    const extraBullets: string[] = [];
    wsData.query.search.forEach((item: { title: string; snippet?: string }) => {
      const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(item.title || '').replace(/\s+/g, '_'))}`;
      addSource('Wiki: ' + item.title, url);
      if (item.title.toLowerCase() !== primaryTitle.toLowerCase() && extraBullets.length < 4) {
        const sn = stripApiSnippet(item.snippet || '');
        if (sn) {
          extraBullets.push(`- **${item.title}:** ${sn.slice(0, 170)}${sn.length > 170 ? '…' : ''}`);
          ctxLines.push(`Wiki [${item.title}]: ${sn.slice(0, 180)}`);
        }
      }
    });
    if (extraBullets.length) {
      sections.push(`### Related Articles (${wsTotal.toLocaleString()} indexed wiki hits)\n${extraBullets.join('\n')}`);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wdItems = (wdR.value as any)?.search as Array<{ id?: string; label?: string; description?: string }> | undefined;
  if (Array.isArray(wdItems) && wdItems.length) {
    indexesSucceeded++;
    indexedMatches += wdItems.length;
    const wdBullets = wdItems.slice(0, 3).map((it) => {
      const desc = it.description ? ` — ${it.description}` : '';
      if (it.id) addSource(`Wikidata: ${it.label || it.id}`, `https://www.wikidata.org/wiki/${encodeURIComponent(it.id)}`);
      return `- **${it.label || it.id}** (${it.id || 'entity'})${desc}`;
    });
    sections.push(`### Knowledge Graph Matches\n${wdBullets.join('\n')}`);
    ctxLines.push(`Wikidata: ${wdItems.slice(0, 3).map((it) => `${it.label} (${it.description || ''})`).join('; ')}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const oaData = oaR.value as any;
  if (oaData && Array.isArray(oaData.results)) {
    indexesSucceeded++;
    const oaCount = Number(oaData.meta?.count) || 0;
    indexedMatches += oaCount;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const papers = (oaData.results as any[]).filter((w) => w?.title).slice(0, 3);
    if (papers.length) {
      const pBullets = papers.map((w) => {
        const yr = w.publication_year ? ` (${w.publication_year})` : '';
        const cites = typeof w.cited_by_count === 'number' ? ` · ${w.cited_by_count.toLocaleString()} cites` : '';
        const url = w.doi || w.primary_location?.landing_page_url || w.id || '';
        addSource('Research: ' + w.title.slice(0, 38), url);
        ctxLines.push(`Paper: ${w.title}${yr}${cites}`);
        return `- **${w.title}**${yr}${cites}`;
      });
      sections.push(`### Research & Scholarly Sources (${oaCount.toLocaleString()} indexed works)\n${pBullets.join('\n')}`);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hnData = hnR.value as any;
  if (hnData && Array.isArray(hnData.hits)) {
    indexesSucceeded++;
    const hnTotal = Number(hnData.nbHits) || 0;
    indexedMatches += hnTotal;
    const relevant = filterRelevantHNHits(hnData.hits, kws).slice(0, 4);
    if (relevant.length) {
      const hBullets = relevant.map((h) => {
        const title = h.title || h.story_title || 'Web Discussion';
        const u = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
        addSource(title.slice(0, 42), u);
        ctxLines.push(`Web/HN: ${title} (${h.points || 0} pts)`);
        return `- ${title} (${h.points || 0} pts · ${h.num_comments || 0} comments)`;
      });
      sections.push(`### Web Discussions & Links (${hnTotal.toLocaleString()} matching records)\n${hBullets.join('\n')}`);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const olData = olR.value as any;
  if (olData && Array.isArray(olData.docs)) {
    indexesSucceeded++;
    const olCount = Number(olData.numFound) || 0;
    indexedMatches += olCount;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const books = (olData.docs as any[]).filter((d) => d?.title).slice(0, 3);
    if (books.length) {
      const bBullets = books.map((d) => {
        const author = Array.isArray(d.author_name) && d.author_name[0] ? ` — ${d.author_name[0]}` : '';
        const yr = d.first_publish_year ? ` (${d.first_publish_year})` : '';
        if (d.key) addSource('Book: ' + d.title.slice(0, 36), `https://openlibrary.org${d.key}`);
        return `- *${d.title}*${author}${yr}`;
      });
      sections.push(`### Books & Publications (${olCount.toLocaleString()} indexed titles)\n${bBullets.join('\n')}`);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ghData = ghR.value as any;
  if (ghData && Array.isArray(ghData.items)) {
    indexesSucceeded++;
    const ghCount = Number(ghData.total_count) || 0;
    indexedMatches += ghCount;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const repos = (ghData.items as any[]).filter((r) => r?.full_name).slice(0, 2);
    if (
      repos.length &&
      (/\b(code|programming|language|python|javascript|rust|swift|app|os|web|ai|llm|api|software|game|engine|tool|framework|library|git|linux|mac)\b/i.test(q) ||
        !wikiSum?.extract)
    ) {
      const gBullets = repos.map((r) => {
        addSource('GitHub: ' + r.full_name, r.html_url);
        const desc = r.description ? ` — ${r.description.slice(0, 120)}` : '';
        return `- **${r.full_name}** (★ ${(r.stargazers_count || 0).toLocaleString()})${desc}`;
      });
      sections.push(`### Open-Source Repositories (${ghCount.toLocaleString()} matches)\n${gBullets.join('\n')}`);
    }
  }

  if (curatedRec) {
    const recOut = formatRecResponse(curatedRec, q);
    sections.unshift(`### Consensus Picks — ${curatedRec.title}\n${recOut.text}`);
    (recOut.sources || []).forEach((s) => addSource(s.title, s.uri));
    ctxLines.unshift(`Consensus picks (${curatedRec.title}): ${curatedRec.options.map((o) => o.name).join(', ')}`);
  }

  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
  const overBudget = elapsedMs > ASTRO_TARGET_MS;
  const footerNote = `> **🚀 2.1 Astro Sweep:** Checked **${indexesSucceeded}/${totalIndexes}** live public indexes (${indexedMatches.toLocaleString()} total indexed matches across reference, scholarly, book, code & web databases) in **${(elapsedMs / 1000).toFixed(2)}s**${overBudget ? ' — ran past 10s target without aborting' : ' (within 10s target)'}. *Browsers cannot directly crawl 1M raw pages via CORS, so Astro sweeps high-scale indexes in parallel.*`;

  const finalBody = sections.length
    ? sections.join('\n\n') + '\n\n' + footerNote
    : `**2.1 Astro** completed a non-aborting sweep across **${indexesSucceeded}/${totalIndexes}** live indexes for **${q}** in **${(elapsedMs / 1000).toFixed(2)}s**, but no direct high-confidence entries matched. Try simpler keywords or switch AI Engine to Server Gemini in **ddg://settings**.\n\n${footerNote}`;

  return {
    text: finalBody,
    sources,
    topic: primaryTitle,
    contextText: ctxLines.join('\n').slice(0, 2600),
    stats: {
      depth: 'astro',
      depthLabel: '🚀 2.1 Astro',
      version: '2.1',
      isAstro: true,
      indexesChecked: totalIndexes,
      indexesSucceeded,
      indexedMatches,
      sourcesCount: sources.length,
      elapsedMs,
      ttfpMs: elapsedMs,
      targetMs: ASTRO_TARGET_MS,
      noAbort: true,
    },
  };
}

export async function gatherLiveContext(
  q: string,
  depthKey = '',
  opts: { onProgress?: (msg: string) => void } = {}
): Promise<string | { text: string; stats: AIStats; sources: AISource[] }> {
  if (depthKey === 'astro') {
    const rec = isBestRecommendationQuery(q) ? findCuratedRecommendation(q) : null;
    const sweep = await runAstroWebSweep(q, { onProgress: opts.onProgress, curatedRec: rec });
    return { text: sweep.contextText, stats: sweep.stats, sources: sweep.sources };
  }
  const rec = isBestRecommendationQuery(q) ? findCuratedRecommendation(q) : null;
  if (rec) return `Topic: ${rec.title}. Consensus options: ${rec.options.map((o) => o.name).join(', ')}.`;
  const topic = extractWebTopic(q);
  if (!topic) return '';
  const d = await fetchBestWikiMatch(topic, q);
  if (d?.extract) return `Wikipedia (${d.title}): ${d.extract.slice(0, 520)}`;
  return '';
}

export function recordTopicInMemory(mem: ConvMemory | null | undefined, topic: string, aspect = ''): void {
  if (!mem) return;
  const clean = String(topic || '').trim();
  if (clean && clean.length >= 2 && clean.length <= 64 && !/^(weather|unit conversion|instant math|memory|conversation|recap)$/i.test(clean)) {
    mem.activeTopic = clean;
    mem.topics = (mem.topics || []).filter((t) => t.toLowerCase() !== clean.toLowerCase());
    mem.topics.push(clean);
    if (mem.topics.length > 40) mem.topics = mem.topics.slice(-40);
  }
  if (aspect) mem.lastAspect = aspect;
}

export function formatConvMemoryForPrompt(mem: ConvMemory | null | undefined): string {
  if (!mem) return '';
  const lines: string[] = [];
  const fKeys = Object.keys(mem.facts || {});
  if (fKeys.length) lines.push('User facts: ' + fKeys.map((k) => `${k} = ${mem.facts[k]}`).join('; '));
  if (mem.likes?.length) lines.push('User likes/interests: ' + mem.likes.join(', '));
  if (mem.rememberedNotes?.length) lines.push('Remembered notes: ' + mem.rememberedNotes.map((n) => `"${n}"`).join('; '));
  if (mem.topics?.length) lines.push('Topics discussed: ' + mem.topics.slice(-15).join(' -> '));
  if (mem.activeTopic) lines.push('Active topic: ' + mem.activeTopic);
  if (mem.lastOptions?.length) lines.push('Last options listed: ' + mem.lastOptions.map((o, i) => `${i + 1}. ${o.name}`).join(', '));
  if (mem.lastPick) lines.push('Current picked option: ' + mem.lastPick);
  return lines.join('\n');
}

export function describeConvMemoryUI(mem: ConvMemory | null | undefined, turnCount = 0): string {
  const lines = [`**Active for this tab only** — clears on **New Chat** or tab close.`, `- **Messages remembered:** ${turnCount}`];
  if (mem?.activeTopic) lines.push(`- **Active topic:** **${mem.activeTopic}**`);
  if (mem?.lastPick) lines.push(`- **Top pick chosen:** **${mem.lastPick}**`);
  if (mem?.lastOptions?.length) lines.push(`- **Options remembered:** ${mem.lastOptions.map((o) => o.name).join(' · ')}`);
  const fKeys = Object.keys(mem?.facts || {});
  if (fKeys.length) lines.push(`- **Facts:** ${fKeys.map((k) => `${k}: **${mem!.facts[k]}**`).join(' · ')}`);
  if (mem?.likes?.length) lines.push(`- **Likes:** ${mem.likes.join(', ')}`);
  if (mem?.rememberedNotes?.length) lines.push(`- **Notes:** ${mem.rememberedNotes.map((n) => `"${n}"`).join(' · ')}`);
  if (mem?.topics?.length) lines.push(`- **Topic trail:** ${mem.topics.join(' → ')}`);
  if (!mem?.activeTopic && !fKeys.length && !mem?.likes?.length && !mem?.rememberedNotes?.length) {
    lines.push(`- Try **"What is the best video game"** → **"so which one"**, or **"My name is Alex"**.`);
  }
  return lines.join('\n');
}

function isQuestionClause(str: string): boolean {
  const s = String(str || '').trim();
  if (!s) return false;
  if (/\?$/.test(s)) return true;
  return /^(?:what|what's|whats|who|who's|whos|where|where's|when|why|how|is|are|was|were|do|does|did|can|could|would|should|will|tell me|explain|describe|define|compare|summarize|recap|quiz|give me|find|search|show|list|repeat|calculate|compute|solve|roll|flip|convert)\b/i.test(
    s
  );
}

export function extractMemoryFromMessage(rawText: string, mem: ConvMemory | null): { updates: string[]; pureStatement: boolean } {
  const store = mem || createEmptyConvMemory();
  Object.assign(store, normalizeConvMemory(store));
  const full = String(rawText || '').trim();
  const updates: string[] = [];
  if (!full) return { updates, pureStatement: false };

  const roughParts = full
    .split(/(?:[.!;\n]+|,\s*(?=(?:what|what's|who|where|when|why|how|can|could|tell|explain|describe|do you|summarize|recap|compare)\b))/i)
    .map((p) => p.trim())
    .filter(Boolean);

  let nonFactParts = 0;
  const addFact = (key: string, val: string, label?: string) => {
    const k = String(key || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const v = String(val || '').replace(/[.!?]+$/g, '').trim();
    if (!k || !v || v.length > 100) return false;
    store.facts[k] = v;
    updates.push(label || `your **${k}** is **${v}**`);
    return true;
  };
  for (const part of roughParts) {
    let matched = false;
    let m: RegExpMatchArray | null;
    if ((m = part.match(/^(?:please\s+)?(?:remember|keep in mind|note)(?:\s+that)?\s+(.+)$/i))) {
      const note = m[1].replace(/[.!]+$/g, '').trim();
      if (note.length >= 2 && note.length <= 220) {
        if (!store.rememberedNotes.some((n) => n.toLowerCase() === note.toLowerCase())) store.rememberedNotes.push(note);
        const fm = note.match(/^my\s+([a-z][a-z\s']{0,28}?)\s+is\s+(.+)$/i);
        if (fm) addFact(fm[1], fm[2]);
        else updates.push(`"${note}"`);
        matched = true;
      }
      continue;
    }
    if (isQuestionClause(part)) {
      nonFactParts++;
      continue;
    }
    if ((m = part.match(/^(?:hi[,! ]+|hey[,! ]+|hello[,! ]+)?(?:my name is|my name's|i go by|call me)\s+([A-Za-z][A-Za-z\s'-]{0,36})$/i))) {
      matched = addFact('name', m[1], `your **name** is **${m[1].trim()}**`);
    } else if ((m = part.match(/^(?:i am|i'm)\s+(\d{1,3})(?:\s+years?\s+old)?$/i))) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 125) matched = addFact('age', String(n), `your **age** is **${n}**`);
    } else if ((m = part.match(/^(?:i live in|i'm from|i am from|i'm based in|i am based in)\s+([A-Za-z][A-Za-z\s.,'-]{1,48})$/i))) {
      matched = addFact('location', m[1], `you live in **${m[1].trim()}**`);
    } else if ((m = part.match(/^my favo(?:u)?rite\s+([a-z][a-z\s]{0,24}?)\s+is\s+(.+)$/i))) {
      const cat = m[1].trim().toLowerCase();
      matched = addFact(`favorite ${cat}`, m[2], `your favorite **${cat}** is **${m[2].trim()}**`);
    } else if ((m = part.match(/^my\s+([a-z][a-z']{1,20})\s+is named\s+([A-Za-z0-9][A-Za-z0-9\s'-]{0,36})$/i))) {
      matched = addFact(`${m[1].toLowerCase()}'s name`, m[2], `your **${m[1].toLowerCase()}** is named **${m[2].trim()}**`);
    } else if ((m = part.match(/^my\s+([a-z][a-z\s']{1,26}?)\s+is\s+([^?.!]{1,64})$/i))) {
      const k = m[1].trim().toLowerCase();
      if (!/^(question|problem|issue|answer|guess|idea|goal|point|turn|first|next|last|only|browser|computer|screen|internet|wifi|phone|app|code|error)$/.test(k)) {
        matched = addFact(k, m[2], `your **${k}** is **${m[2].trim()}**`);
      }
    } else if ((m = part.match(/^(?:i am|i'm)\s+(working on|studying|building|learning|making|researching|writing|preparing for)\s+(.+)$/i))) {
      const phrase = `${m[1].toLowerCase()} ${m[2].trim()}`;
      matched = addFact('current project', phrase, `you are **${phrase}**`);
    } else if (
      (m = part.match(/^i\s+(?:really\s+)?(?:like|love|enjoy|prefer)\s+([A-Za-z0-9][^?.!]{1,50})$/i)) &&
      !/^to\s+(?:know|ask|find|see|learn\s+about|check|search)\b/i.test(m[1])
    ) {
      const item = m[1].replace(/[.!]+$/g, '').trim();
      if (!store.likes.some((x) => x.toLowerCase() === item.toLowerCase())) store.likes.push(item);
      updates.push(`you like **${item}**`);
      matched = true;
    }
    if (!matched) nonFactParts++;
  }
  return { updates, pureStatement: updates.length > 0 && nonFactParts === 0 };
}

export function resolvePronounsWithMemory(rawQ: string, mem: ConvMemory | null): string {
  const q = normalizeQuestionTypos(rawQ);
  const topic = String(mem?.lastPick || mem?.activeTopic || '').trim();
  if (!topic || isInstantUtilityQuery(q)) return q;
  if (/\b(?:my|mine|i|me|we|our|you|your|remember|forget|conversation|chat|history)\b/i.test(q)) return q;
  if (q.toLowerCase().includes(topic.toLowerCase())) return q;
  const waM = q.match(/^(?:what about|how about|and what about|and)\s+([^?.!]+)[?.!]*$/i);
  if (waM) {
    const subj = waM[1].trim();
    if (subj && subj.length >= 2 && subj.length <= 45 && !/\b(?:the\s+(?:first|second|third|fourth|fifth|last|\d+))\b/i.test(subj)) {
      if (mem?.lastAspect && ['capital', 'population', 'currency', 'language', 'area', 'location'].includes(mem.lastAspect)) {
        return `${mem.lastAspect} of ${subj}`;
      }
      return subj;
    }
  }
  if (/\btime is it\b|\bis it working\b|\bdoes it work\b/i.test(q)) return q;
  let out = q;
  if (/\bits\b/i.test(out)) out = out.replace(/\bits\b/gi, `${topic}'s`);
  else if (/\btheir\b/i.test(out) && /\b(population|capital|moons|size|area|currency|language|color|mass|orbit|history|name)\b/i.test(out)) {
    out = out.replace(/\btheir\b/gi, `${topic}'s`);
  } else if (/\b(?:how (?:big|large|tall|high|long|deep|old|far|fast|heavy)|where|when|who)\b/i.test(out) && /\b(it|they|he|she)\b/i.test(out)) {
    out = out.replace(/\b(it|they|he|she)\b/gi, topic);
  } else if (/\bhow many .+\b(?:does|do|did|has|have)\s+(it|they)\b/i.test(out)) {
    out = out.replace(/\b(it|they)\b(?=\s+(?:have|get|hold|contain|orbit|speak|use)\b|\s*[?.!]*$)/gi, topic);
  } else if (/\b(?:of|about|in|for|from|invented|discovered|created|built|wrote|founded|made|directed|uses|use)\s+it\b/i.test(out)) {
    out = out.replace(/\bit\b/gi, topic);
  }
  return out;
}

export function answerFromConvMemory(rawQ: string, history: ChatMessage[] = [], mem: ConvMemory | null = null): UnifiedAIResponse | null {
  const q = normalizeQuestionTypos(rawQ).replace(/[?!.]+$/g, '').trim();
  const ql = q.toLowerCase();
  const store = mem || createEmptyConvMemory();
  const priorTurns = (history || []).filter((h) => h && !h.pending && !h.isError && String(h.text || '').trim());
  const userTurns = priorTurns.filter((h) => h.role === 'user');
  const aiTurns = priorTurns.filter((h) => h.role !== 'user');
  const mkResp = (title: string, body: string, label = '🧠 Session Memory · This Tab'): UnifiedAIResponse => ({
    text: body,
    sources: [],
    topic: title,
    engine: 'memory',
    engineLabel: label,
    isLocalOnly: true,
    skipCache: true,
    convMemory: store,
    stats: { depth: 'memory', depthLabel: 'Tab Memory', version: '2.0', sourcesCount: 1, elapsedMs: 0.2, ttfpMs: 0.2 },
  });
  if (/^(?:please\s+)?(?:forget everything|clear (?:your )?memory|reset (?:your )?memory)$/i.test(ql)) {
    Object.assign(store, createEmptyConvMemory());
    return mkResp('Memory Cleared', `Cleared remembered facts, options, and topics for this tab.`);
  }
  let m: RegExpMatchArray | null;
  if ((m = q.match(/^(?:please\s+)?forget\s+(?:my\s+|that\s+)?(.+)$/i))) {
    const target = m[1].trim().toLowerCase();
    const removed: string[] = [];
    for (const k of Object.keys(store.facts)) {
      if (k.includes(target) || String(store.facts[k]).toLowerCase().includes(target)) {
        delete store.facts[k];
        removed.push(k);
      }
    }
    const bn = store.rememberedNotes.length;
    store.rememberedNotes = store.rememberedNotes.filter((n) => !n.toLowerCase().includes(target));
    if (store.rememberedNotes.length < bn) removed.push('note');
    const bl = store.likes.length;
    store.likes = store.likes.filter((n) => !n.toLowerCase().includes(target));
    if (store.likes.length < bl) removed.push('like');
    return mkResp('Memory Updated', removed.length ? `Forgot **${removed.join(', ')}**.` : `Nothing saved matching **"${m[1].trim()}"**.`);
  }
  if (/^(?:what(?:'s| is) my name|who am i|do you (?:know|remember) my name)$/i.test(ql)) {
    return mkResp('Memory', store.facts.name ? `Your name is **${store.facts.name}**.` : `Tell me **"My name is ..."** and I'll remember it for this tab.`);
  }
  if (/^(?:where do i live|what city do i live in|where am i from|what(?:'s| is) my (?:location|city))$/i.test(ql)) {
    return mkResp('Memory', store.facts.location ? `You told me you live in **${store.facts.location}**.` : `You haven't shared where you live yet.`);
  }
  if (/^(?:how old am i|what(?:'s| is) my age)$/i.test(ql)) {
    return mkResp('Memory', store.facts.age ? `You told me you are **${store.facts.age}**.` : `You haven't shared your age yet.`);
  }
  if (/^(?:what do i like|what are my (?:likes|hobbies|interests)|what do i enjoy)$/i.test(ql)) {
    return mkResp('Memory', store.likes.length ? `You like: **${store.likes.join(', ')}**.` : `You haven't shared any likes yet.`);
  }
  if (/^(?:what am i (?:working on|studying|building|learning|making|researching)|what(?:'s| is) my (?:project|focus))$/i.test(ql)) {
    return mkResp('Memory', store.facts['current project'] ? `You are **${store.facts['current project']}**.` : `You haven't mentioned a project yet.`);
  }
  if ((m = q.match(/^(?:what(?:'s| is| was| are)|do you remember|tell me)\s+my\s+(.+)$/i))) {
    const askKey = m[1].trim().toLowerCase().replace(/[?.!]+$/g, '');
    if (store.facts[askKey]) return mkResp('Memory', `Your **${askKey}** is **${store.facts[askKey]}**.`);
    const pk = Object.keys(store.facts).find((k) => k.includes(askKey) || askKey.includes(k) || k.replace(/'s name$/, '') === askKey);
    if (pk) return mkResp('Memory', `Your **${pk}** is **${store.facts[pk]}**.`);
    const nh = store.rememberedNotes.find((n) => n.toLowerCase().includes(askKey));
    if (nh) return mkResp('Memory', `You asked me to remember: **"${nh}"**.`);
  }
  if (/^(?:what (?:was|is) (?:the )?(?:first|1st) (?:thing|question)(?: i (?:asked|said))?|what did i ask first|what was my first (?:question|message))$/i.test(ql)) {
    return mkResp('Memory', userTurns.length ? `Your first message was:\n> **${userTurns[0].text}**` : `This is your first message in this tab!`);
  }
  if (/^(?:what did i (?:just|last|previously) (?:ask|say)|what was my (?:last|previous) (?:question|message))$/i.test(ql)) {
    return mkResp('Memory', userTurns.length ? `Your previous message was:\n> **${userTurns[userTurns.length - 1].text}**` : `Nothing before this yet!`);
  }
  if (/^(?:what (?:was|were) your (?:last|previous) (?:answer|reply|message)|repeat your last answer)$/i.test(ql)) {
    return mkResp('Memory', aiTurns.length ? aiTurns[aiTurns.length - 1].text : `I haven't replied before this yet!`);
  }
  if (
    /\b(?:what do you remember|what did i tell you to remember|what have i told you|do you remember (?:me|our conversation|our chat|anything))\b/i.test(ql) ||
    /\b(?:summarize|recap|review|show)\s+(?:our|this|the)\s+(?:conversation|chat|discussion|history)\b/i.test(ql)
  ) {
    const lines = [`### 🧠 Conversation Memory`, describeConvMemoryUI(store, userTurns.length + aiTurns.length)];
    if (userTurns.length) {
      lines.push('**Recent prompts:**');
      userTurns.slice(-8).forEach((u, i) => lines.push(`${i + 1}. ${u.text.slice(0, 120)}`));
    }
    return mkResp('Recap', lines.join('\n'));
  }
  return null;
}

export async function resolveFollowUpFromMemory(
  rawQ: string,
  _history: ChatMessage[] = [],
  mem: ConvMemory | null = null
): Promise<UnifiedAIResponse | null> {
  const q = normalizeQuestionTypos(rawQ).replace(/[?!.]+$/g, '').trim();
  const ql = q.toLowerCase();
  const store = mem || createEmptyConvMemory();
  const opts = Array.isArray(store.lastOptions) ? store.lastOptions : [];
  const rec = store.lastRecKey ? CURATED_RECS.find((r) => r.key === store.lastRecKey) : null;
  const active = store.lastPick || store.activeTopic || '';
  const mkResp = (topic: string, body: string, sources: AISource[] = [], label = '🧠 Context Follow-Up'): UnifiedAIResponse => ({
    text: body,
    sources,
    topic: topic || active,
    engine: 'memory',
    engineLabel: label,
    isLocalOnly: true,
    skipCache: true,
    convMemory: store,
    stats: { depth: 'context', depthLabel: '🧠 Context', version: '2.0', sourcesCount: Math.max(1, sources.length), elapsedMs: 1, ttfpMs: 1 },
  });

  const isPick =
    /^(?:so\s+|ok(?:ay)?\s+|well\s+|then\s+|alright\s+)?(?:which\s+one|which\s+is\s+(?:the\s+)?best|which\s+(?:should|would)\s+i\s+(?:pick|choose|play|watch|read|buy|try|use|learn)|pick\s+(?:one|for\s+me)|choose\s+one|just\s+(?:tell\s+me\s+)?one|your\s+pick|if\s+you\s+had\s+to\s+(?:pick|choose)|the\s+best\s+one|so\s+what\s+should\s+i\s+(?:play|watch|read|buy|try|use|learn))(?:\s+(?:for|on|with|if|is)\s+.+)?$/i.test(
      ql
    );
  const isConstraintOnly =
    opts.length > 0 &&
    /^(?:for|on|with)\s+(?:pc|mac|ps5|xbox|switch|nintendo|mobile|phone|kids|family|beginners?|free|multiplayer|co-?op|friends|story|action|comedy|fantasy|scifi|sci-fi|web|ai|school|coding|games?)\b/i.test(
      ql
    );
  if (isPick || isConstraintOnly) {
    if (!opts.length) {
      if (active) {
        return mkResp(
          active,
          `There's only one main answer on the table right now: **${active}** — ask me to compare options or ask a *"best …"* question if you want a shortlist to choose from!`
        );
      }
      return mkResp('Context', `Which topic or options are you choosing between? Ask something like **"best video game"** or **"best movie"** first, then ask **"so which one"**!`);
    }
    const userPrefs = (store.likes || []).join(' ');
    const matchedConstraint = matchTaggedOption(opts, q);
    const matchedLikes = matchedConstraint < 0 && userPrefs ? matchTaggedOption(opts, userPrefs) : -1;
    let pickIdx = matchedConstraint >= 0 ? matchedConstraint : matchedLikes >= 0 ? matchedLikes : rec ? rec.defaultPickIndex : 0;
    if (pickIdx < 0 || pickIdx >= opts.length) pickIdx = 0;
    const chosen = opts[pickIdx];
    const runnerUp = opts[(pickIdx + 1) % opts.length];
    store.lastPick = chosen.name;
    store.lastPickIndex = pickIdx;
    recordTopicInMemory(store, chosen.name);
    const reasonLine = chosen.reason ? ` — ${chosen.reason}` : '';
    let whyPref = '';
    if (matchedConstraint >= 0) whyPref = ` (best fit for **"${q}"**)`;
    else if (matchedLikes >= 0) whyPref = ` (matched what you told me you like!)`;
    const body = [
      `If I had to pick just **one**, I'd go with **${chosen.name}**${whyPref}${reasonLine}.`,
      runnerUp && runnerUp.name !== chosen.name ? `\nRunner-up: **${runnerUp.name}**${runnerUp.reason ? ` — ${runnerUp.reason}` : ''}.` : '',
      `\nAsk **"why?"**, **"tell me more"**, **"what else"**, or **"number 3"**!`,
    ]
      .filter(Boolean)
      .join('\n');
    store.lastAnswer = body;
    return mkResp(chosen.name, body);
  }

  const ordMatch = ql.match(
    /^(?:tell me about |what about |about |pick |choose |explain |info on )?(?:the\s+)?(?:(first|1st|one|#1|number 1)|(second|2nd|two|#2|number 2)|(third|3rd|three|#3|number 3)|(fourth|4th|four|#4|number 4)|(fifth|5th|five|#5|number 5)|(last))(?:\s+one)?$/i
  );
  if (ordMatch && opts.length) {
    let idx = ordMatch[1] ? 0 : ordMatch[2] ? 1 : ordMatch[3] ? 2 : ordMatch[4] ? 3 : ordMatch[5] ? 4 : opts.length - 1;
    idx = Math.max(0, Math.min(opts.length - 1, idx));
    const chosen = opts[idx];
    store.lastPick = chosen.name;
    store.lastPickIndex = idx;
    recordTopicInMemory(store, chosen.name);
    const wiki = await fetchBestWikiMatch(chosen.wikiTitle || chosen.name, chosen.name);
    const sources: AISource[] = wiki?.content_urls?.desktop?.page ? [{ title: 'Wikipedia: ' + wiki.title, uri: wiki.content_urls.desktop.page }] : [];
    const summary = wiki?.extract ? wiki.extract.replace(/\s+/g, ' ').trim().slice(0, 320).replace(/\s\S*$/, '') + '…' : '';
    const body = `**${idx + 1}. ${chosen.name}**${chosen.reason ? ` — ${chosen.reason}.` : ''}${summary ? `\n\n${summary}` : ''}`;
    store.lastAnswer = body;
    return mkResp(chosen.name, body, sources);
  }

  if (/^(?:what else|any others?|other options?|another one|something else|give me more|next one|more options?)$/i.test(ql)) {
    if (!opts.length) {
      return mkResp(
        active,
        active ? `Try asking a specific comparison or switching to Gemini in **ddg://settings** for more options about **${active}**.` : `Ask a topic first so I can suggest alternatives!`
      );
    }
    const nextIdx = (store.lastPickIndex + 1) % opts.length;
    const alt = opts[nextIdx];
    const remaining = opts
      .filter((_, i) => i !== store.lastPickIndex)
      .map((o, i) => `${i + 1}. **${o.name}**${o.reason ? ` — ${o.reason}` : ''}`)
      .join('\n');
    store.lastPick = alt.name;
    store.lastPickIndex = nextIdx;
    recordTopicInMemory(store, alt.name);
    const body = `Another top pick is **${alt.name}**${alt.reason ? ` — ${alt.reason}.` : '.'}\n\n**Other options from this list:**\n${remaining}`;
    store.lastAnswer = body;
    return mkResp(alt.name, body);
  }

  if (/^(?:why|why\??|why that one|why did you pick that|how come|what makes it (?:good|great|the best|special)|explain why)$/i.test(ql)) {
    if (!active) return mkResp('Context', `Ask a question first so I know what you want explained!`);
    const chosenObj = opts.find((o) => o.name.toLowerCase() === active.toLowerCase());
    const wiki = await fetchBestWikiMatch(chosenObj?.wikiTitle || active, active);
    const sources: AISource[] = wiki?.content_urls?.desktop?.page ? [{ title: 'Wikipedia: ' + wiki.title, uri: wiki.content_urls.desktop.page }] : [];
    const intro = wiki?.extract ? wiki.extract.replace(/\s+/g, ' ').trim().slice(0, 320).replace(/\s\S*$/, '') + '…' : '';
    const lines = [`**Why ${active}:**`];
    if (chosenObj?.reason) lines.push(`- It stands out for **${chosenObj.reason}**.`);
    if (intro) lines.push(`\n${intro}`);
    if (lines.length === 1) lines.push(`It was the top match from the conversation context we discussed.`);
    const body = lines.join('\n');
    store.lastAnswer = body;
    return mkResp(active, body, sources);
  }

  if (/^(?:explain (?:that |it )?(?:much )?more simply.*|simpler|eli5|in simple terms|dumb it down|like i'?m 5|too long|shorter|tldr|tl;dr)$/i.test(ql)) {
    if (rec?.simpleAnalogy) {
      return mkResp(active, `### Simple Version\n${rec.simpleAnalogy}`);
    }
    if (store.lastAnswer) {
      const plain = store.lastAnswer.replace(/\*\*|###?\s*/g, '').replace(/\s+/g, ' ').trim();
      const firstTwo = plain.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
      return mkResp(active, `### Simple Version\nIn plain English: ${firstTwo || plain.slice(0, 220)}`);
    }
    return mkResp('Context', `Ask a topic first and I'll break it down simply!`);
  }

  if (/^(?:key facts|facts|main points|highlights|bullet points|summary|takeaways)$/i.test(ql)) {
    if (opts.length) {
      const lines = [`### Key Takeaways${rec ? ` — ${rec.title}` : ''}`];
      opts.forEach((o) => lines.push(`- **${o.name}**: ${o.reason || 'top consensus pick'}`));
      return mkResp(active, lines.join('\n'));
    }
    if (active) {
      const wiki = await fetchBestWikiMatch(active, active);
      const sources: AISource[] = wiki?.content_urls?.desktop?.page ? [{ title: 'Wikipedia: ' + wiki.title, uri: wiki.content_urls.desktop.page }] : [];
      if (wiki?.extract) {
        const sents = wiki.extract.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).slice(0, 4);
        return mkResp(wiki.title || active, `### Key Facts: ${wiki.title || active}\n` + sents.map((s) => `- ${s}`).join('\n'), sources);
      }
    }
    if (store.lastAnswer) return mkResp(active, store.lastAnswer);
    return mkResp('Context', `Ask about a topic first so I can pull its key facts!`);
  }

  if (/^quiz me(?:\s+on\s+.+)?$/i.test(ql)) {
    const target = opts.length ? opts[Math.max(0, store.lastPickIndex)] || opts[0] : null;
    if (target && opts.length >= 2) {
      const alt = opts[(opts.indexOf(target) + 1) % opts.length];
      return mkResp(
        target.name,
        `### Quick Quiz 🧠\nWhich pick is best known for **${target.reason}**?\n\n1. ${alt.name}\n2. ${target.name}\n\n*(Reply with **1** or **2**, or ask **"tell me more"**!)*`
      );
    }
    if (active) {
      return mkResp(active, `### Quick Quiz 🧠\nIn your own words, what is **${active}** best known for? Reply and I'll check the key facts with you!`);
    }
    return mkResp('Context', `Pick a topic first, then hit **Quiz me**!`);
  }

  if (/^(?:tell me more|more info|more details?|elaborate|go deeper|explain more|keep going|continue)$/i.test(ql)) {
    if (!active) return mkResp('Context', `What topic would you like more details on?`);
    const chosenObj = opts.find((o) => o.name.toLowerCase() === active.toLowerCase());
    const wiki = await fetchBestWikiMatch(chosenObj?.wikiTitle || active, active);
    const sources: AISource[] = wiki?.content_urls?.desktop?.page ? [{ title: 'Wikipedia: ' + wiki.title, uri: wiki.content_urls.desktop.page }] : [];
    if (wiki?.extract) {
      const body = `### More on ${wiki.title || active}\n${wiki.extract.slice(0, 620)}${wiki.extract.length > 620 ? '…' : ''}`;
      store.lastAnswer = body;
      return mkResp(wiki.title || active, body, sources);
    }
    return mkResp(active, `I don't have deeper web details cached for **${active}** right now. Switch AI Engine to Gemini in **ddg://settings** for full deep-dives.`);
  }

  if (/^(?:compare(?: them| those| these)?|what(?:'s| is) the difference|how do they compare)$/i.test(ql)) {
    if (opts.length >= 2) {
      const lines = [`### Quick Comparison`];
      opts.slice(0, 4).forEach((o) => lines.push(`- **${o.name}** → ${o.reason || 'strong option'}`));
      return mkResp(active, lines.join('\n'));
    }
    if (store.topics?.length >= 2) {
      const a = store.topics[store.topics.length - 2];
      const b = store.topics[store.topics.length - 1];
      const [wa, wb] = await Promise.all([fetchBestWikiMatch(a, a), fetchBestWikiMatch(b, b)]);
      const lines = [`### ${a} vs ${b}`];
      if (wa?.extract) lines.push(`- **${wa.title}:** ${wa.extract.split(/(?<=[.!?])\s+/)[0]}`);
      if (wb?.extract) lines.push(`- **${wb.title}:** ${wb.extract.split(/(?<=[.!?])\s+/)[0]}`);
      return mkResp(`${a} vs ${b}`, lines.join('\n'));
    }
    return mkResp(active, `Give me two topics or ask a *"best …"* question first so I can compare them!`);
  }

  return null;
}

export function buildAISystemInstruction(
  liveContext = '',
  convMemory: ConvMemory | null = null,
  depthKey = '',
  coderTier?: CoderTierId
): string {
  const nowStr = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date());
  const styleGuide =
    {
      balanced: 'Be clear, well-structured, friendly, and concise with helpful formatting.',
      concise: 'Be brief, direct, and to the point using tight bullet points (no walls of text).',
      detailed: 'Provide a thorough, comprehensive explanation with examples and nuances.',
      simple: 'Explain in very simple, beginner-friendly language (ELI5 style) with analogies.',
    }[settings.aiStyle] || 'Be brief, clear, and well-structured.';
  const astroGuide =
    depthKey === 'astro'
      ? 'Mode: 2.1 Astro deep research — cross-check every claim carefully across the provided multi-index sources, note key nuances or differing perspectives, and present a thorough, verified synthesis.'
      : '';
  const isCoder = isCodingModelSelected() || Boolean(coderTier);
  const tierCfg = coderTier ? CODER_TIER_CONFIG[coderTier] : null;
  const isQuickPrototype = coderTier === 'quick';
  const coderGuide = isCoder
    ? [
        `Model Identity: You are **DDG Code 27 (Coding Pro)** inside DuckDuckGo AI${tierCfg ? ` — active setting: ${tierCfg.badge} (${tierCfg.label})` : ''}.`,
        'Code Output Rules: Write complete, runnable, bug-free code in labeled fenced markdown blocks (e.g. ```html, ```python, ```typescript, ```javascript, ```css, ```sql).',
        'For interactive web UI, tools, or browser games, ALWAYS output ONE self-contained ```html file with inline CSS and JavaScript so it runs immediately in ▶ Preview.',
        isQuickPrototype
          ? 'Quick 1–2s Prototype (Setting 1): Output 1 brief sentence + ONE ultra-tight, bug-free runnable ```html game (~45–80 lines total, zero comments). Keep graphics intentionally barebones/retro (plain flat background, crisp solid-color geometric shapes/pixels, raw Score & Reset button — NO heavy gradients, shadows, particles, or WebAudio), BUT make the GAMEPLAY genuinely fun and complete: smooth 60fps requestAnimationFrame loop, responsive keyboard (WASD/Arrows/Space) + mouse/touch controls, progressive speed/difficulty scaling, and instant Space/Click restart on Game Over.'
          : 'Visual & Graphics Standard: Match any visual style the user explicitly requests (if they ask to look bad/ugly, use crisp flat programmer art; otherwise craft genuinely great visuals with layered gradients, custom shapes/entities, smooth animation, particles, and clean HUD).',
        'Game Updating Rule: Whenever updating or modifying an existing HTML game/app from conversation history or provided source code, preserve all existing working gameplay, controls, and mechanics unless asked to change them, apply the user edits cleanly, and output ONE complete updated ```html file.',
        coderTier === 'deep'
          ? 'Polished Arcade Setting (Setting 2 — ~8–15s): Create a high-craft, addictive single-pass HTML5 game: delta-time 60fps loop, title/start overlay + instant Space/button retry, custom-drawn entities, combo multiplier, screen shake, particle bursts, escalating waves/powerups, synthesized WebAudio SFX with mute toggle, and keyboard + touch controls.'
          : '',
        coderTier === 'openworld'
          ? 'Open World Setting (Setting 3 — 30–60s, 2-Pass): Build a rich, cohesive, zero-bug open-world game tailored to the user’s exact idea. Prefer pure self-contained HTML5 Canvas 2D with smooth camera follow, layered shading, shadows, parallax/biomes, and procedural terrain so it ALWAYS loads offline/sandboxed with zero broken imports (only use Three.js WebGL via `https://esm.sh/three@0.174.0` if the user explicitly asks for 3D, and include a `webglcontextlost` fallback). Include procedural terrain/water/landmarks, interactive NPCs/quests or enemies/bosses, collectibles/upgrades, day/night & weather particles, corner minimap HUD, WebAudio SFX mute toggle, start/pause/reset UI, and WASD/Arrow + E interact + touch D-pad controls.'
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';
  const memText = convMemory ? formatConvMemoryForPrompt(convMemory) : '';
  const reasoningProtocol = !isQuickPrototype
    ? [
        'Analytical Reasoning Standard:',
        '- Solve from first principles: identify exact constraints, edge cases, units, and hidden assumptions before answering.',
        '- Double-check all arithmetic, logic chains, dates, API signatures, and code behavior internally.',
        '- Lead with the sharpest direct conclusion, then back it up cleanly. Never pad with filler, hedging, or guessed facts.',
        '- If Live Web & Local Context is provided, synthesize and cross-check conflicting details explicitly.',
      ].join('\n')
    : '';
  return [
    isCoder ? `You are DDG Code 27 inside DuckDuckGo AI on macOS 27 Golden Gate.` : `You are DuckDuckGo AI Assist (Helium Genius Engine) inside macOS 27 Golden Gate.`,
    `Current local date/time: ${nowStr}.`,
    `Answer the user's actual question directly, including subjective recommendations and follow-ups like "so which one".`,
    `Conversation Memory: Remember the entire conversation, every topic discussed, options listed, and any details or preferences the user shares until the conversation is ended/cleared or this tab is closed.`,
    `Style: ${styleGuide}`,
    reasoningProtocol,
    coderGuide,
    astroGuide,
    memText ? `\nSession Conversation Memory:\n${memText}` : '',
    liveContext ? `\nLive Web & Local Context:\n${liveContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildGeminiPayload(
  prompt: string,
  history: ChatMessage[] = [],
  liveContext = '',
  convMemory: ConvMemory | null = null,
  depthKey = '',
  coderTier?: CoderTierId
) {
  const ALLOWED_MODELS = AI_MODEL_OPTIONS.map((m) => m[0]);
  const rawModel = ALLOWED_MODELS.includes(settings.aiModel) ? settings.aiModel : 'gemini-helium';
  const selectedModel = rawModel === IMAGE_MODEL_ID ? 'gemini-helium' : rawModel;
  let cleanHistory = (history || [])
    .filter((h) => h && !h.isError && !h.pending && String(h.text || '').trim())
    .map((h) => ({ role: h.role === 'user' ? 'user' : 'model', text: String(h.text || '').trim() }));
  if (coderTier === 'quick') {
    cleanHistory = cleanHistory.slice(-4).map((h) => ({
      role: h.role,
      text: h.text.length > 6000 ? h.text.slice(-6000) : h.text,
    }));
  }

  return {
    selectedModel,
    body: JSON.stringify({
      prompt: String(prompt || '').trim(),
      history: cleanHistory,
      model: selectedModel,
      codingMode: selectedModel === CODING_MODEL_ID || Boolean(coderTier),
      codingTier: coderTier,
      deepThink: Boolean(settings.aiDeepThink),
      thinkingLevel: coderTier ? CODER_TIER_CONFIG[coderTier].thinkingLevel : undefined,
      systemInstruction: buildAISystemInstruction(liveContext, convMemory, depthKey, coderTier),
      useGrounding: Boolean(settings.aiGrounding || depthKey === 'astro' || depthKey === 'full') && !coderTier,
    }),
  };
}

export async function callGeminiAPI(
  prompt: string,
  history: ChatMessage[] = [],
  liveContext = '',
  convMemory: ConvMemory | null = null,
  depthKey = '',
  coderTier?: CoderTierId
): Promise<{ text: string; sources: AISource[]; model: string }> {
  const { selectedModel, body } = buildGeminiPayload(prompt, history, liveContext, convMemory, depthKey, coderTier);
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

  const data = (await res.json().catch(() => ({}))) as {
    text?: string;
    sources?: AISource[];
    model?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  const text = String(data.text || '').trim();
  if (!text) throw new Error('Empty AI response');
  return {
    text,
    sources: Array.isArray(data.sources) ? data.sources : [],
    model: data.model || selectedModel,
  };
}

export async function callGeminiAPIStream(
  prompt: string,
  history: ChatMessage[] = [],
  liveContext = '',
  convMemory: ConvMemory | null = null,
  depthKey = '',
  coderTier?: CoderTierId,
  onDelta?: (accumulatedText: string, chunk: string) => void,
  onStatus?: (stage: string) => void
): Promise<{ text: string; sources: AISource[]; model: string; verified?: boolean; thinkingLevel?: string }> {
  const { selectedModel, body } = buildGeminiPayload(prompt, history, liveContext, convMemory, depthKey, coderTier);
  const timeoutMs = coderTier === 'quick' ? 18000 : coderTier === 'deep' ? 60000 : coderTier === 'openworld' ? 150000 : 75000;
  const ctrl = new AbortController();
  const abortTimer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch('/api/gemini/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: ctrl.signal,
    });
  } catch (err) {
    clearTimeout(abortTimer);
    throw err;
  }

  if (!res.ok || !res.body) {
    clearTimeout(abortTimer);
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 404) {
      return callGeminiAPI(prompt, history, liveContext, convMemory, depthKey, coderTier);
    }
    throw new Error(errData.error || `HTTP ${res.status}`);
  }

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/event-stream')) {
    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      sources?: AISource[];
      model?: string;
      verified?: boolean;
      thinkingLevel?: string;
      error?: string;
    };
    const text = String(data.text || '').trim();
    if (!text) throw new Error(data.error || 'Empty AI response');
    return {
      text,
      sources: Array.isArray(data.sources) ? data.sources : [],
      model: data.model || selectedModel,
      verified: Boolean(data.verified),
      thinkingLevel: data.thinkingLevel,
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let accum = '';
  let finalText = '';
  let finalSources: AISource[] = [];
  let finalModel = selectedModel;
  let finalVerified = false;
  let finalThinkingLevel: string | undefined;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let splitIdx = buf.indexOf('\n\n');
    while (splitIdx !== -1) {
      const frame = buf.slice(0, splitIdx);
      buf = buf.slice(splitIdx + 2);
      for (const line of frame.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const evt = JSON.parse(jsonStr) as {
            type?: string;
            stage?: string;
            text?: string;
            sources?: AISource[];
            model?: string;
            verified?: boolean;
            thinkingLevel?: string;
            error?: string;
          };
          if (evt.type === 'status' && evt.stage) {
            onStatus?.(evt.stage);
          } else if (evt.type === 'delta' && evt.text) {
            accum += evt.text;
            onDelta?.(accum, evt.text);
          } else if (evt.type === 'done') {
            finalText = String(evt.text || accum).trim();
            finalSources = Array.isArray(evt.sources) ? evt.sources : [];
            if (evt.model) finalModel = evt.model;
            finalVerified = Boolean(evt.verified);
            if (evt.thinkingLevel) finalThinkingLevel = evt.thinkingLevel;
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'Gemini stream error');
          }
        } catch (err) {
          if (err instanceof Error && err.message && !err.message.includes('JSON')) throw err;
        }
      }
      splitIdx = buf.indexOf('\n\n');
    }
  }

  clearTimeout(abortTimer);
  const outText = (finalText || accum).trim();
  if (!outText) throw new Error('Empty AI response');
  return {
    text: outText,
    sources: finalSources,
    model: finalModel,
    verified: finalVerified,
    thinkingLevel: finalThinkingLevel,
  };
}

async function callEngineXStream(
  prompt: string,
  history: ChatMessage[],
  tier: EngineXTierId,
  passNum: number,
  thinkingLevel: 'medium' | 'high',
  isUpdating: boolean,
  onDelta?: (accumulatedText: string) => void,
  timeoutMs = 85000,
  systemInstructionOverride?: string
): Promise<{ text: string; sources: AISource[]; model: string }> {
  const cleanHistory = (history || [])
    .filter((h) => h && !h.isError && !h.pending && String(h.text || '').trim())
    .slice(-12)
    .map((h) => ({ role: h.role === 'user' ? 'user' : 'model', text: String(h.text || '').trim() }));

  const body = JSON.stringify({
    prompt: String(prompt || '').trim(),
    history: cleanHistory,
    model: ENGINE_X_MODEL_ID,
    engineXMode: true,
    engineXTier: tier,
    thinkingLevel,
    systemInstruction: systemInstructionOverride || buildEngineXSystemInstruction(tier, passNum, isUpdating),
    useGrounding: false,
  });

  const runAttempt = async (): Promise<{ text: string; sources: AISource[]; model: string }> => {
    const ctrl = new AbortController();
    const abortTimer = window.setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch('/api/gemini/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: ctrl.signal,
      });
    } catch (err) {
      clearTimeout(abortTimer);
      throw err;
    }

  if (!res.ok || !res.body) {
    clearTimeout(abortTimer);
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let accum = '';
  let finalText = '';
  let finalSources: AISource[] = [];

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let splitIdx = buf.indexOf('\n\n');
    while (splitIdx !== -1) {
      const frame = buf.slice(0, splitIdx);
      buf = buf.slice(splitIdx + 2);
      for (const line of frame.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const evt = JSON.parse(jsonStr) as { type?: string; text?: string; sources?: AISource[]; error?: string };
          if (evt.type === 'delta' && evt.text) {
            accum += evt.text;
            onDelta?.(accum);
          } else if (evt.type === 'done') {
            finalText = String(evt.text || accum).trim();
            finalSources = Array.isArray(evt.sources) ? evt.sources : [];
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'Engine X stream error');
          }
        } catch (err) {
          if (err instanceof Error && err.message && !err.message.includes('JSON')) throw err;
        }
      }
      splitIdx = buf.indexOf('\n\n');
    }
  }

    clearTimeout(abortTimer);
    const outText = (finalText || accum).trim();
    if (!outText) throw new Error('Empty Engine X response');
    return { text: outText, sources: finalSources, model: ENGINE_X_MODEL_ID };
  };

  try {
    return await runAttempt();
  } catch (firstErr) {
    const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    if (/network|failed to fetch|empty engine x/i.test(msg)) {
      await new Promise((r) => setTimeout(r, 900));
      return await runAttempt();
    }
    throw firstErr;
  }
}

export async function buildZeroKeyWebAnswer(
  rawQuery: string,
  history: ChatMessage[] = [],
  opts: UnifiedAIOptions = {}
): Promise<UnifiedAIResponse> {
  const qRaw = String(rawQuery || '').trim();
  const qNorm = normalizeQuestionTypos(qRaw);
  const memRef = opts.convMemory && typeof opts.convMemory === 'object' ? opts.convMemory : createEmptyConvMemory();
  Object.assign(memRef, normalizeConvMemory(memRef));

  const memExtract = opts.preExtractedMemory || extractMemoryFromMessage(qRaw, memRef);
  const memAckPrefix =
    memExtract.updates.length && !memExtract.pureStatement ? `*(Remembered: ${memExtract.updates.join(', ')}.)*\n\n` : '';
  if (memExtract.pureStatement) {
    const text = `Got it — I'll remember ${memExtract.updates.join(', ')} until this chat ends or you close this tab.`;
    return {
      text,
      sources: [],
      topic: memRef.activeTopic || '',
      engine: 'memory',
      engineLabel: '🧠 Session Memory · Saved',
      isLocalOnly: true,
      skipCache: true,
      convMemory: memRef,
      stats: { depth: 'memory', depthLabel: 'Tab Memory', elapsedMs: 0.2, ttfpMs: 0.2 },
    };
  }
  const memReply = answerFromConvMemory(qRaw, history, memRef);
  if (memReply) return memReply;

  const followUpReply = await resolveFollowUpFromMemory(qRaw, history, memRef);
  if (followUpReply) {
    if (memAckPrefix) followUpReply.text = memAckPrefix + followUpReply.text;
    return followUpReply;
  }

  const resolvedRaw = resolvePronounsWithMemory(qNorm, memRef);
  const q = normalizeQuestionTypos(resolvedRaw);
  const isMemoryAdjusted = resolvedRaw.toLowerCase() !== qNorm.toLowerCase();
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
  const onInstant = typeof opts.onInstant === 'function' ? opts.onInstant : null;
  const depthKey = normalizeDepthKey(opts.depth || settings.aiDepth);
  const cfg = AI_DEPTH_CONFIG[depthKey];
  const isBlitz = Boolean(cfg.isBlitz);
  const isQuick = Boolean(cfg.warnUnchecked);
  const isAstro = Boolean(cfg.isAstro);
  const tStart = performance.now();

  const mathVal = maiSafeMath(qRaw);
  if (mathVal !== null) {
    const ms = Math.max(0.1, Number((performance.now() - tStart).toFixed(2)));
    return {
      text: memAckPrefix + `**${qRaw}** = **${mathVal}**`,
      sources: [],
      topic: memRef.activeTopic || qRaw,
      engine: 'local',
      engineLabel: 'Instant Math',
      convMemory: memRef,
      stats: { depth: depthKey, depthLabel: 'Instant Math', elapsedMs: ms, ttfpMs: ms },
    };
  }
  const conv = maiUnitConvert(qRaw);
  if (conv) {
    const ms = Math.max(0.1, Number((performance.now() - tStart).toFixed(2)));
    return {
      text: memAckPrefix + conv,
      sources: [],
      topic: memRef.activeTopic || qRaw,
      engine: 'local',
      engineLabel: 'Unit Converter',
      convMemory: memRef,
      stats: { depth: depthKey, depthLabel: 'Unit Converter', elapsedMs: ms, ttfpMs: ms },
    };
  }

  if (opts.baseCode) {
    memRef.lastCode = opts.baseCode.slice(0, MAX_STORED_CODE_CHARS);
    memRef.lastCodeLang = 'html';
  }
  if (opts.engineXTier || isEngineXModelSelected()) {
    const exTier: EngineXTierId = opts.engineXTier || 'openworld_rpg';
    const exRes = await runEngineXZeroKey(qRaw, exTier, {
      onProgress,
      onPercent: opts.onPercent,
    });
    recordTopicInMemory(memRef, exRes.topic || '3D Open World');
    memRef.lastUserQuery = qRaw;
    memRef.lastAnswer = memAckPrefix + exRes.text;
    const extracted = extractLastCodeBlock(exRes.text);
    if (extracted) {
      memRef.lastCode = extracted.code.slice(0, MAX_STORED_CODE_CHARS);
      memRef.lastCodeLang = extracted.lang || 'html';
    }
    return {
      text: memAckPrefix + exRes.text,
      sources: exRes.sources,
      topic: exRes.topic,
      engine: exRes.engine,
      engineLabel: exRes.engineLabel,
      model: exRes.model,
      skipCache: true,
      depthKey: exRes.depthKey,
      convMemory: memRef,
      stats: exRes.stats,
    };
  }
  const hasExistingCode = Boolean(memRef.lastCode || extractLastCodeBlock(memRef.lastAnswer || '')?.code);
  if (
    opts.coderTier ||
    (!isImageModelSelected() && !isVideoModelSelected() && !isAudioModelSelected() && (isCodingModelSelected() || isCodingQuery(qRaw) || isCodeUpdateQuery(qRaw, hasExistingCode)))
  ) {
    const codeRes = await runCodingModelZeroKey(qRaw, memRef, {
      coderTier: opts.coderTier,
      onProgress,
      onPercent: opts.onPercent,
    });
    if (codeRes) {
      recordTopicInMemory(memRef, codeRes.topic || 'Coding');
      memRef.lastUserQuery = qRaw;
      memRef.lastAnswer = memAckPrefix + codeRes.text;
      const extracted = extractLastCodeBlock(codeRes.text);
      if (extracted) {
        memRef.lastCode = extracted.code.slice(0, MAX_STORED_CODE_CHARS);
        memRef.lastCodeLang = extracted.lang || 'html';
      }
      return {
        text: memAckPrefix + codeRes.text,
        sources: codeRes.sources,
        topic: codeRes.topic,
        engine: codeRes.engine,
        engineLabel: codeRes.engineLabel,
        model: codeRes.model,
        skipCache: true,
        depthKey: codeRes.depthKey,
        convMemory: memRef,
        stats: codeRes.stats,
      };
    }
  }

  if (depthKey === 'ultra') {
    const ultraDepth = getSavedUltraDepth();
    const uMeta = createEmptyUltraMeta(qRaw, ultraDepth);
    onProgress(`🌐 2.4 Ultra: sweeping ${uMeta.totalSources} public databases…`);
    opts.onPercent?.(8, `Sweeping ${uMeta.totalSources} databases`);
    await new Promise<void>((resolve) => {
      runUltraSearchStream({
        query: qRaw,
        depth: ultraDepth,
        meta: uMeta,
        onUpdate: (phase) => {
          const checked = uMeta.sources.filter((s) => s.state !== 'pending').length;
          const total = Math.max(1, uMeta.totalSources);
          if (phase === 'source' || phase === 'items') {
            const pct = Math.min(72, Math.round((checked / total) * 70) + 5);
            opts.onPercent?.(pct, `${checked}/${total} databases · ${uMeta.totalItems} results`);
            onProgress(`🌐 2.4 Ultra: ${checked}/${total} checked · ${uMeta.succeededSources} matched · ${uMeta.totalItems} results`);
          } else if (phase === 'synth') {
            opts.onPercent?.(86, 'Synthesizing cited report…');
            onProgress(`🌐 2.4 Ultra: synthesizing report from ${uMeta.totalItems} results…`);
          } else if (phase === 'done' || phase === 'error') {
            opts.onPercent?.(100, 'Complete');
            resolve();
          }
        },
      });
    });
    const topSources: AISource[] = [];
    const seenUri = new Set<string>();
    for (const it of uMeta.items) {
      const safe = aicSafeHttpUrl(it.url);
      if (!safe || seenUri.has(safe)) continue;
      seenUri.add(safe);
      topSources.push({ title: it.title || it.source || aicHostOf(safe), uri: safe });
      if (topSources.length >= 10) break;
    }
    const reportBody = uMeta.reportText?.trim()
      ? uMeta.reportText.trim()
      : uMeta.error
        ? `⚠️ 2.4 Ultra could not complete the report: ${uMeta.error}`
        : `Swept **${uMeta.totalSources}** databases and indexed **${uMeta.totalItems}** results, but no synthesis text was returned.`;
    const finalText = memAckPrefix + reportBody;
    recordTopicInMemory(memRef, topicFallbackName(q));
    memRef.lastUserQuery = qRaw;
    memRef.lastAnswer = finalText;
    return {
      text: finalText,
      sources: topSources,
      topic: topicFallbackName(q),
      engine: 'ultra',
      engineLabel: `🌐 2.4 Ultra · ${uMeta.succeededSources}/${uMeta.totalSources} databases · ${uMeta.totalItems} results`,
      model: uMeta.model,
      skipCache: true,
      depthKey: 'ultra',
      convMemory: memRef,
      stats: {
        depth: 'ultra',
        depthLabel: '🌐 2.4 Ultra',
        indexesChecked: uMeta.totalSources,
        indexesSucceeded: uMeta.succeededSources,
        sourcesCount: uMeta.totalItems,
        elapsedMs: uMeta.elapsedMs || Math.round(performance.now() - tStart),
        targetMs: 25000,
        noAbort: true,
      },
    };
  }

  if (isAstro) {
    const curatedRec = isBestRecommendationQuery(q) ? findCuratedRecommendation(q) : null;
    const sweep = await runAstroWebSweep(q, { onProgress, curatedRec });
    if (curatedRec) {
      const recOut = formatRecResponse(curatedRec, q);
      memRef.lastRecKey = curatedRec.key;
      memRef.lastOptions = curatedRec.options.map((o) => Object.assign({}, o));
      memRef.lastPick = recOut.pickIdx >= 0 ? curatedRec.options[recOut.pickIdx].name : '';
      memRef.lastPickIndex = recOut.pickIdx;
    } else if (sweep.sources.length) {
      memRef.lastOptions = [];
      memRef.lastRecKey = '';
      memRef.lastPick = '';
      memRef.lastPickIndex = -1;
    }
    if (sweep.topic) recordTopicInMemory(memRef, sweep.topic, detectFactIntent(q)?.aspect || '');
    const finalText = memAckPrefix + sweep.text;
    memRef.lastUserQuery = q;
    memRef.lastAnswer = finalText;
    return {
      text: finalText,
      sources: sweep.sources,
      topic: sweep.topic || topicFallbackName(q),
      engine: 'astro',
      engineLabel: `🚀 2.1 Astro · ${sweep.stats.indexesSucceeded}/${sweep.stats.indexesChecked} indexes`,
      skipCache: true,
      depthKey: 'astro',
      convMemory: memRef,
      stats: sweep.stats,
    };
  }

  if (isBestRecommendationQuery(q)) {
    const rec = findCuratedRecommendation(q);
    if (rec) {
      const recOut = formatRecResponse(rec, q);
      memRef.lastRecKey = rec.key;
      memRef.lastOptions = rec.options.map((o) => Object.assign({}, o));
      memRef.lastPick = recOut.pickIdx >= 0 ? rec.options[recOut.pickIdx].name : '';
      memRef.lastPickIndex = recOut.pickIdx;
      memRef.lastUserQuery = q;
      memRef.lastAnswer = recOut.text;
      recordTopicInMemory(memRef, rec.title);
      const ms = Math.max(0.2, Number((performance.now() - tStart).toFixed(2)));
      return {
        text: memAckPrefix + recOut.text,
        sources: recOut.sources,
        topic: rec.title,
        engine: 'pack',
        engineLabel: `⚡ ${cfg.label} · Ranked Picks`,
        skipCache: true,
        depthKey,
        convMemory: memRef,
        stats: { depth: depthKey, depthLabel: cfg.label, sourcesCount: recOut.sources.length || 1, elapsedMs: ms, ttfpMs: ms },
      };
    }
  }

  let instantPackHit: UnifiedAIResponse | null = null;
  if (isBlitz && !opts.skipCache) {
    const cached = blitzCacheGet('blitz', q);
    if (cached?.text) {
      const ms = Math.max(0.1, Number((performance.now() - tStart).toFixed(2)));
      recordTopicInMemory(memRef, cached.topic || '', detectFactIntent(q)?.aspect || '');
      memRef.lastUserQuery = q;
      memRef.lastAnswer = cached.text;
      return Object.assign({}, cached, {
        text: memAckPrefix + cached.text,
        stats: Object.assign({}, cached.stats, { cacheHit: true, ttfpMs: ms, elapsedMs: ms }),
        depthKey: 'blitz',
        convMemory: memRef,
      });
    }
    instantPackHit = blitzLookupInstantPack(resolvedRaw);
    if (instantPackHit) {
      recordTopicInMemory(memRef, instantPackHit.topic || '', detectFactIntent(q)?.aspect || '');
      memRef.lastUserQuery = q;
      memRef.lastAnswer = instantPackHit.text;
      memRef.lastOptions = [];
      memRef.lastRecKey = '';
      memRef.lastPick = '';
      memRef.lastPickIndex = -1;
      if (instantPackHit.isLocalOnly || !instantPackHit.needsLiveVerify) {
        return Object.assign({}, instantPackHit, { text: memAckPrefix + instantPackHit.text, convMemory: memRef });
      }
      if (onInstant) onInstant(Object.assign({}, instantPackHit, { text: memAckPrefix + instantPackHit.text, convMemory: memRef }));
    }
  } else if (blitzExtraUtility(resolvedRaw)) {
    const uHit = blitzLookupInstantPack(resolvedRaw);
    if (uHit) return Object.assign({}, uHit, { text: memAckPrefix + uHit.text, convMemory: memRef });
  }

  onProgress(`Checking live sources (${cfg.label})…`);
  const topic = extractWebTopic(q) || q;
  const kws = extractContentKeywords(topic);
  const sources: AISource[] = [];
  const bullets: string[] = [];
  let wikiTitle = topic;

  const [wikiR, hnR] = await Promise.allSettled([
    fetchBestWikiMatch(topic, q),
    kws.length
      ? fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&hitsPerPage=6`).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);
  const wiki = wikiR.status === 'fulfilled' ? wikiR.value : null;
  if (wiki?.extract) {
    wikiTitle = wiki.title || topic;
    const maxLen = depthKey === 'full' ? 680 : depthKey === 'medium' ? 440 : 300;
    const sents = wiki.extract.replace(/\s+/g, ' ').trim();
    bullets.push(`**${wikiTitle}:** ${sents.length > maxLen ? sents.slice(0, maxLen).replace(/\s\S*$/, '') + '…' : sents}`);
    if (wiki.content_urls?.desktop?.page) sources.push({ title: 'Wikipedia: ' + wikiTitle, uri: wiki.content_urls.desktop.page });
  }
  const rawHits = hnR.status === 'fulfilled' ? ((hnR.value?.hits || []) as HNHit[]) : [];
  const relevantHits = filterRelevantHNHits(rawHits, kws);
  if (relevantHits.length && (depthKey === 'medium' || depthKey === 'full' || !wiki?.extract)) {
    relevantHits.slice(0, depthKey === 'full' ? 3 : 2).forEach((h) => {
      const u = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
      sources.push({ title: (h.title || h.story_title || 'Discussion').slice(0, 48), uri: u });
      if (!wiki?.extract) bullets.push(`- ${h.title || h.story_title || 'Story'} (${h.points || 0} pts)`);
    });
  }

  const ms = Math.max(1, Math.round(performance.now() - tStart));
  const finalBody = bullets.length
    ? memAckPrefix + bullets.join('\n\n')
    : instantPackHit?.text
    ? memAckPrefix + instantPackHit.text
    : memAckPrefix +
      `I couldn't find a direct, reliable web summary for **${q}** in Zero-Key Web AI mode. Try simpler keywords or switch AI Engine to **Gemini** in **ddg://settings** (powered by Settings > Secrets).`;

  if (wiki?.title || topic) recordTopicInMemory(memRef, wiki?.title || topic, detectFactIntent(q)?.aspect || '');
  memRef.lastUserQuery = q;
  memRef.lastAnswer = finalBody;
  if (bullets.length && !isBestRecommendationQuery(q)) {
    memRef.lastOptions = [];
    memRef.lastRecKey = '';
    memRef.lastPick = '';
    memRef.lastPickIndex = -1;
  }

  const out: UnifiedAIResponse = {
    text: finalBody,
    sources,
    topic: wiki?.title || topic,
    engine: 'web',
    engineLabel: `${cfg.label}${isMemoryAdjusted ? ' · context: ' + memRef.activeTopic : ''}`,
    warnUnchecked: isQuick,
    depthKey,
    convMemory: memRef,
    stats: {
      depth: depthKey,
      depthLabel: cfg.label,
      sourcesCount: sources.length,
      elapsedMs: ms,
      ttfpMs: instantPackHit?.stats?.ttfpMs || ms,
    },
  };
  if (isBlitz && !memAckPrefix && wiki?.extract) blitzCacheSet('blitz', q, out);
  return out;
}

export async function runUnifiedAI(prompt: string, history: ChatMessage[] = [], opts: UnifiedAIOptions = {}): Promise<UnifiedAIResponse> {
  const mode = settings.aiMode || 'auto';
  const depthKey = normalizeDepthKey(opts.depth || settings.aiDepth);
  const isAstro = depthKey === 'astro';
  const convMemory = opts.convMemory && typeof opts.convMemory === 'object' ? opts.convMemory : createEmptyConvMemory();
  Object.assign(convMemory, normalizeConvMemory(convMemory));

  if (!serverAiState.checked) {
    await checkServerGeminiStatus();
  }
  const hasServerAI = serverAiState.configured;

  if (mode === 'web' || (mode === 'auto' && !hasServerAI)) {
    return await buildZeroKeyWebAnswer(prompt, history, Object.assign({}, opts, { depth: depthKey, convMemory }));
  }

  const tStart = performance.now();
  const preMem = extractMemoryFromMessage(prompt, convMemory);
  if (opts.baseCode) {
    convMemory.lastCode = opts.baseCode.slice(0, MAX_STORED_CODE_CHARS);
    convMemory.lastCodeLang = 'html';
  }
  const activeCode = opts.baseCode || convMemory.lastCode || extractLastCodeBlock(convMemory.lastAnswer || '')?.code || '';
  const engineXTier = opts.engineXTier;
  const coderTier = opts.coderTier;
  const isUpdatingGame = Boolean(activeCode && (opts.baseCode || isCodeUpdateQuery(prompt, true)));
  const lastHistText = history.length ? String(history[history.length - 1]?.text || '') : '';
  const effectivePrompt =
    isUpdatingGame && !lastHistText.includes(activeCode.slice(0, 120))
      ? `Update this existing ${convMemory.lastCodeLang || 'html'} game/code according to this request: "${prompt}"\n\nExisting code:\n\`\`\`${convMemory.lastCodeLang || 'html'}\n${activeCode}\n\`\`\``
      : prompt;
  const skipWebSweep = (Boolean(coderTier) || Boolean(engineXTier)) && !isAstro;
  const liveCtxRaw = opts.liveContext
    ? opts.liveContext
    : skipWebSweep
    ? ''
    : await gatherLiveContext(resolvePronounsWithMemory(prompt, convMemory), depthKey, { onProgress: opts.onProgress });
  const liveCtx = typeof liveCtxRaw === 'string' ? liveCtxRaw : liveCtxRaw?.text || '';
  const astroStats = typeof liveCtxRaw === 'object' ? liveCtxRaw?.stats : null;
  const astroSources = typeof liveCtxRaw === 'object' ? liveCtxRaw?.sources || [] : [];

  try {
    if (engineXTier) {
      const cfg = ENGINE_X_TIER_CONFIG[engineXTier];
      const passes = getEngineXPassSpecs(engineXTier);
      const onPercent = typeof opts.onPercent === 'function' ? opts.onPercent : () => {};
      let latestHtmlCode = isUpdatingGame ? activeCode : '';
      let finalTextWithDiag = '';
      let finalSources: AISource[] = [];
      let finalTopic = '';

      if (!isUpdatingGame) {
        // FAST HYBRID BLUEPRINT-TO-3D-ENGINE COMPILER:
        // Gemini acts as World / AI / Narrative Director emitting structured JSON,
        // then we compile it directly into our runtime-verified Canvas 3D engine.
        let blueprintJson = '';
        let customizedAny = false;
        const directorSys =
          'You are DDG Engine X Ultra World Director. Output ONLY valid JSON matching the requested schema. No markdown prose, no HTML, no code commentary.';

        for (const p of passes) {
          opts.onProgress?.(`🧊 DDG Engine X Ultra · ${p.label}`);
          onPercent(p.pctStart, p.label);
          const bpPrompt = buildEngineXBlueprintPrompt(prompt, engineXTier, p.passNum, blueprintJson);
          try {
            const span = Math.max(6, p.pctEnd - p.pctStart);
            const expectedChars = p.passNum === 1 ? 2600 : 3400;
            const passRes = await callEngineXStream(
              bpPrompt,
              [],
              engineXTier,
              p.passNum,
              p.thinkingLevel,
              false,
              (acc) => {
                const pct = Math.min(p.pctEnd, p.pctStart + Math.round((acc.length / expectedChars) * span));
                onPercent(pct, p.label);
              },
              85000,
              directorSys
            );
            const parsed = parseAndMergeEngineXBlueprint(passRes.text, prompt);
            if (parsed.customized) {
              blueprintJson = JSON.stringify(parsed.theme);
              customizedAny = true;
            }
          } catch {
            // Keep the best valid blueprint so far (or genre base preset if Pass 1 failed).
            if (p.passNum > 1 && customizedAny) break;
          }
        }

        const { theme, customized } = parseAndMergeEngineXBlueprint(blueprintJson, prompt);
        const built = compileEngineXWorldHtml(theme, engineXTier, customized);
        const rtCheck = validateEngineXRuntime(built.code);
        const tag = customized ? 'AI-Directed Custom Blueprint' : 'Curated Genre 3D Engine';
        const diagBadge = formatEngineXVerificationBadge(built.code, false, tag);
        const warnNote = rtCheck.ok ? '' : `\n> **Runtime Notice:** ${rtCheck.errors.join('; ')}`;
        latestHtmlCode = built.code;
        finalTopic = built.title;
        finalTextWithDiag = `### ${built.title}\n${built.summary}\n\n${diagBadge}${warnNote}\n\n\`\`\`html\n${built.code}\n\`\`\``;
      } else {
        // LIVE HTML UPDATE MODE: Patch existing game code with real headless runtime validation
        let latestHtmlResult: { text: string; sources: AISource[]; model: string } | null = null;
        let latestValid = false;
        let repairUsed = false;

        opts.onProgress?.('🔧 DDG Engine X Ultra · Patching live 3D game & verifying runtime…');
        onPercent(18, 'Patching live 3D world code…');

        const patchPrompt = buildEngineXPassPrompt({
          passNum: 2,
          prompt,
          isUpdatingGame: true,
          blueprint: '',
          activeCode,
          latestHtmlCode: activeCode,
        });

        try {
          const expectedChars = Math.max(12000, activeCode.length || 16000);
          const passRes = await callEngineXStream(
            patchPrompt,
            history.slice(-4),
            engineXTier,
            2,
            'high',
            true,
            (acc) => {
              const pct = Math.min(82, 18 + Math.round((acc.length / expectedChars) * 64));
              onPercent(pct, 'Streaming updated 3D game code…');
            },
            120000
          );

          const block = extractLastCodeBlock(passRes.text);
          if (block && block.lang === 'html' && block.code.length >= Math.max(1200, Math.round(activeCode.length * 0.55))) {
            let candidateRes = passRes;
            let candidateCode = block.code;
            let check = validateEngineXRuntime(candidateCode);

            // Auto-repair once if the patched HTML crashes or draws 0 frames
            if (!check.ok) {
              opts.onProgress?.(`🛠️ DDG Engine X Ultra · Auto-repairing ${check.errors[0] || 'runtime issue'}…`);
              onPercent(86, 'Auto-repairing detected runtime/canvas issue…');
              try {
                const repRes = await callEngineXStream(
                  buildEngineXRepairPrompt(prompt, candidateCode, check.errors),
                  [],
                  engineXTier,
                  4,
                  'high',
                  true,
                  undefined,
                  120000
                );
                const repBlock = extractLastCodeBlock(repRes.text);
                if (repBlock && repBlock.lang === 'html' && repBlock.code.length >= 1200) {
                  const repCheck = validateEngineXRuntime(repBlock.code);
                  if (repCheck.ok) {
                    candidateRes = repRes;
                    candidateCode = repBlock.code;
                    check = repCheck;
                    repairUsed = true;
                  }
                }
              } catch {
                // Fall through to zero-regression safeguard below
              }
            }

            if (check.ok) {
              latestHtmlResult = candidateRes;
              latestHtmlCode = candidateCode;
              latestValid = true;
            }
          }
        } catch {
          // Preserve working activeCode below if patch stream failed
        }

        if (latestHtmlResult && latestValid) {
          const diagBadge = formatEngineXVerificationBadge(latestHtmlCode, repairUsed, 'Runtime-Verified Update');
          finalSources = latestHtmlResult.sources;
          finalTextWithDiag = latestHtmlResult.text.includes('```html')
            ? latestHtmlResult.text.replace('```html', `${diagBadge}\n\n\`\`\`html`)
            : `${diagBadge}\n\n${latestHtmlResult.text}`;
        } else {
          // Zero-regression safeguard: never overwrite a working game with broken GUI-only HTML
          const diagBadge = formatEngineXVerificationBadge(activeCode, false, 'Preserved Working Build');
          latestHtmlCode = activeCode;
          finalTextWithDiag = `### Update Safeguard — Working Build Preserved\nThe live patch failed the automated runtime canvas check, so your working 3D game was kept intact instead of being replaced with a broken build. Try a smaller, more specific tweak.\n\n${diagBadge}\n\n\`\`\`html\n${activeCode}\n\`\`\``;
        }
      }

      onPercent(100, cfg.readyLabel);
      const elapsedMs = Math.max(1, Math.round(performance.now() - tStart));
      const topic = finalTopic || extractWebTopic(resolvePronounsWithMemory(prompt, convMemory)) || opts.topic || '3D Open World';
      recordTopicInMemory(convMemory, topic);
      convMemory.lastUserQuery = prompt;
      convMemory.lastAnswer = finalTextWithDiag;
      if (latestHtmlCode) {
        convMemory.lastCode = latestHtmlCode.slice(0, MAX_STORED_CODE_CHARS);
        convMemory.lastCodeLang = 'html';
      }
      return {
        text: finalTextWithDiag,
        sources: finalSources,
        model: ENGINE_X_MODEL_ID,
        engine: 'enginex',
        engineLabel: `🧊 DDG Engine X Ultra · ${cfg.badge}`,
        topic,
        depthKey: 'enginex',
        convMemory,
        stats: {
          depth: engineXTier,
          depthLabel: `🧊 ${cfg.badge}`,
          sourcesCount: 0,
          elapsedMs,
          ttfpMs: elapsedMs,
        },
      };
    }

    if (isAstro && typeof opts.onProgress === 'function') {
      opts.onProgress(`🚀 2.1 Astro · Synthesizing ${astroStats?.indexesSucceeded || 0} live indexes with Gemini (no abort)…`);
    }
    const onPercent = typeof opts.onPercent === 'function' ? opts.onPercent : () => {};
    let res: { text: string; sources: AISource[]; model: string; verified?: boolean; thinkingLevel?: string };

    if (coderTier === 'openworld') {
      onPercent(8, isUpdatingGame ? 'Pass 1/2 · Updating open-world build…' : 'Pass 1/2 · Designing open-world biome, engine & entities…');
      opts.onProgress?.('🌍 Setting 3 · Pass 1/2 building open world…');
      const pass1 = await callGeminiAPIStream(effectivePrompt, history, liveCtx, convMemory, depthKey, coderTier, (acc) => {
        const pct = Math.min(54, 8 + Math.round((acc.length / 7500) * 46));
        onPercent(pct, 'Pass 1/2 · Building terrain, entities, HUD & controls…');
      });

      const pass1Block = extractLastCodeBlock(pass1.text);
      if (pass1Block && pass1Block.lang === 'html' && pass1Block.code.length > 400) {
        onPercent(58, 'Pass 2/2 · Bug-checking, fixing controls & polishing graphics…');
        opts.onProgress?.('🛠️ Setting 3 · Pass 2/2 verifying & polishing open world…');
        const qaPrompt = [
          `You are running Pass 2 (QA, bug-fix, and visual polish) on this open-world HTML game built for: "${prompt}".`,
          `Inspect EVERY line of JavaScript and HTML carefully:`,
          `1. Fix any syntax errors, undefined variables, broken event listeners, NaN physics, or stuck states.`,
          `2. Ensure smooth 60fps requestAnimationFrame loop, responsive canvas sizing, working WASD/Arrow + E interact + touch D-pad controls, and instant reset.`,
          `3. Keep and deepen the biomes, landmarks, NPCs/quests or enemies, collectibles, minimap, day/night cycle, weather particles, shadows, and WebAudio SFX with mute toggle.`,
          `4. Ensure it is self-contained and playable right away inside a sandboxed iframe.`,
          `Output a brief 1-2 line summary of what you verified/improved, followed by ONE complete, runnable \`\`\`html file.`,
          '',
          '```html',
          pass1Block.code,
          '```',
        ].join('\n');

        try {
          const pass2 = await callGeminiAPIStream(qaPrompt, [], '', convMemory, depthKey, coderTier, (acc) => {
            const pct = Math.min(97, 58 + Math.round((acc.length / Math.max(5000, pass1Block.code.length)) * 39));
            onPercent(pct, 'Pass 2/2 · Verifying gameplay, lighting & polish…');
          });
          const pass2Block = extractLastCodeBlock(pass2.text);
          if (pass2Block && pass2Block.lang === 'html' && pass2Block.code.length >= pass1Block.code.length * 0.55) {
            res = pass2;
          } else {
            res = pass1;
          }
        } catch {
          res = pass1;
        }
      } else {
        res = pass1;
      }
      onPercent(100, 'Open world verified & ready!');
    } else if (coderTier === 'deep') {
      onPercent(10, isUpdatingGame ? 'Setting 2 · Streaming upgraded game build…' : 'Setting 2 · Streaming polished arcade game…');
      opts.onProgress?.('🎮 Setting 2 · Streaming interactive build…');
      res = await callGeminiAPIStream(effectivePrompt, history, liveCtx, convMemory, depthKey, coderTier, (acc) => {
        const pct = Math.min(97, 10 + Math.round((acc.length / 4500) * 87));
        onPercent(pct, isUpdatingGame ? 'Setting 2 · Streaming updated graphics & gameplay…' : 'Setting 2 · Streaming graphics, particles & controls…');
      });
      onPercent(100, 'Deep build ready!');
    } else if (coderTier === 'quick') {
      onPercent(20, isUpdatingGame ? 'Setting 1 · Streaming quick game update…' : 'Setting 1 · Streaming 1–2s 2D prototype…');
      opts.onProgress?.('⚡ Setting 1 · Streaming fast prototype…');
      res = await callGeminiAPIStream(effectivePrompt, history, liveCtx, convMemory, depthKey, coderTier, (acc) => {
        const pct = Math.min(97, 20 + Math.round((acc.length / 1500) * 77));
        onPercent(pct, isUpdatingGame ? 'Setting 1 · Streaming updated prototype…' : 'Setting 1 · Streaming playable game code…');
      });
      onPercent(100, 'Quick game ready!');
    } else {
      opts.onProgress?.(settings.aiDeepThink ? '🧠 Reasoning with Helium Genius…' : '⚡ Thinking…');
      let streamedNotified = false;
      res = await callGeminiAPIStream(
        effectivePrompt,
        history,
        liveCtx,
        convMemory,
        depthKey,
        coderTier,
        (acc) => {
          if (!streamedNotified && acc.length > 24) {
            streamedNotified = true;
            opts.onProgress?.('🧠 Streaming verified answer…');
          }
        },
        (stage) => {
          opts.onProgress?.(stage);
        }
      );
    }

    const parsedOpts = parseOptionsFromMarkdown(res.text);
    const topic = extractWebTopic(resolvePronounsWithMemory(prompt, convMemory)) || opts.topic || convMemory.activeTopic || '';
    if (topic) recordTopicInMemory(convMemory, topic, detectFactIntent(resolvePronounsWithMemory(prompt, convMemory))?.aspect || '');
    convMemory.lastUserQuery = prompt;
    convMemory.lastAnswer = res.text;
    const extracted = extractLastCodeBlock(res.text);
    if (extracted) {
      convMemory.lastCode = extracted.code.slice(0, MAX_STORED_CODE_CHARS);
      convMemory.lastCodeLang = extracted.lang || 'html';
    }
    if (parsedOpts.length >= 2) {
      convMemory.lastOptions = parsedOpts;
      convMemory.lastPickIndex = -1;
      convMemory.lastPick = '';
      convMemory.lastRecKey = '';
    }
    const mergedSources = (res.sources || []).slice();
    const seen = new Set(mergedSources.map((s) => s.uri));
    astroSources.forEach((s) => {
      if (s?.uri && !seen.has(s.uri)) {
        seen.add(s.uri);
        mergedSources.push(s);
      }
    });
    const elapsedMs = Math.max(1, Math.round(performance.now() - tStart));
    const tierBadge = coderTier ? CODER_TIER_CONFIG[coderTier].badge : '';
    const statsOut: AIStats | undefined = isAstro
      ? {
          depth: 'astro',
          depthLabel: '🚀 2.1 Astro',
          version: '2.1',
          isAstro: true,
          indexesChecked: astroStats?.indexesChecked || 0,
          indexesSucceeded: astroStats?.indexesSucceeded || 0,
          indexedMatches: astroStats?.indexedMatches || 0,
          sourcesCount: mergedSources.length,
          elapsedMs,
          ttfpMs: elapsedMs,
          targetMs: ASTRO_TARGET_MS,
          noAbort: true,
          verified: res.verified,
          thinkingLevel: res.thinkingLevel,
        }
      : {
          depth: coderTier || depthKey,
          depthLabel: tierBadge ? `🧑‍💻 ${tierBadge}` : AI_DEPTH_CONFIG[depthKey]?.label,
          sourcesCount: mergedSources.length,
          elapsedMs,
          ttfpMs: elapsedMs,
          verified: res.verified,
          thinkingLevel: res.thinkingLevel,
        };
    const isCoderResp = res.model === CODING_MODEL_ID || Boolean(coderTier);
    const dispModelName = res.model === 'gemini-helium' ? 'Helium Genius' : res.model;
    const modelDisp = isCoderResp
      ? `🧑‍💻 DDG Code 27${tierBadge ? ` · ${tierBadge}` : ''}`
      : res.verified
      ? `🧠 ${dispModelName} · ✓ Verified`
      : `Gemini · ${dispModelName}`;
    return {
      text: res.text,
      sources: mergedSources,
      model: res.model,
      engine: 'gemini',
      engineLabel: isAstro ? `🚀 2.1 Astro · ${modelDisp}` : modelDisp,
      topic,
      depthKey,
      convMemory,
      stats: statsOut,
    };
  } catch (e: unknown) {
    if (mode === 'gemini') throw e;
    const errMsg = e instanceof Error ? e.message : 'API error';
    const webRes = await buildZeroKeyWebAnswer(
      prompt,
      history,
      Object.assign({}, opts, { depth: depthKey, convMemory, preExtractedMemory: preMem })
    );
    return Object.assign({}, webRes, { fallbackFrom: errMsg, engineLabel: `${webRes.engineLabel} (fallback)` });
  }
}

export function topicFallbackName(q: string): string {
  return extractWebTopic(normalizeQuestionTypos(q)) || String(q || '').trim().slice(0, 48);
}

// Re-export renderSafeMarkdown & ddgState usage for convenience in UI modules
export { renderSafeMarkdown, ddgState, maiSession, maiCache };
