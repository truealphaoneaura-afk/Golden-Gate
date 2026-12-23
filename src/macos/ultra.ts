import {
  ULTRA_DEPTH_CONFIG,
  ULTRA_DEPTH_ORDER,
  ULTRA_DOMAIN_META,
  ULTRA_DOMAIN_ORDER,
  UltraDepthId,
  UltraDomainId,
} from './constants';
import {
  settings,
  UltraResultItem,
  UltraSearchMeta,
  UltraSourceStatus,
} from './state';
import { mk, renderSafeMarkdown, toast } from './utils';

const ULTRA_DEPTH_LS_KEY = 'ddg_ultra_depth';
const ULTRA_HIST_LS_KEY = 'ddg_ultra_history';

export function getSavedUltraDepth(): UltraDepthId {
  try {
    const raw = localStorage.getItem(ULTRA_DEPTH_LS_KEY);
    if (raw === 'fast' || raw === 'deep' || raw === 'exhaustive') {
      settings.ultraDepth = raw;
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return settings.ultraDepth || 'deep';
}

export function setSavedUltraDepth(depth: UltraDepthId): void {
  settings.ultraDepth = depth;
  try {
    localStorage.setItem(ULTRA_DEPTH_LS_KEY, depth);
  } catch {
    // ignore storage errors
  }
}

export function getUltraHistory(): string[] {
  try {
    const raw = localStorage.getItem(ULTRA_HIST_LS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr)
      ? arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
      : [];
  } catch {
    return [];
  }
}

export function addUltraHistory(query: string): void {
  const q = query.trim();
  if (!q) return;
  try {
    const next = [q, ...getUltraHistory().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 12);
    localStorage.setItem(ULTRA_HIST_LS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function createEmptyUltraMeta(query: string, depth: UltraDepthId): UltraSearchMeta {
  return {
    query,
    depth,
    totalSources: depth === 'fast' ? 15 : depth === 'deep' ? 35 : 60,
    succeededSources: 0,
    totalItems: 0,
    elapsedMs: 0,
    model: 'gemini-helium',
    reportText: '',
    sources: [],
    items: [],
    done: false,
    aborted: false,
  };
}

export function nextUltraDepth(cur: UltraDepthId): UltraDepthId | null {
  if (cur === 'fast') return 'deep';
  if (cur === 'deep') return 'exhaustive';
  return null;
}

export function mountUltraDepthBar(opts: {
  initial?: UltraDepthId;
  compact?: boolean;
  onChange?: (depth: UltraDepthId) => void;
}): HTMLElement {
  let active: UltraDepthId = opts.initial || getSavedUltraDepth();
  const wrap = mk('div', 'ultra-depth-bar' + (opts.compact ? ' compact' : ''));
  const lbl = mk('span', 'ultra-depth-lbl', 'Sweep depth:');
  const seg = mk('div', 'ultra-depth-seg');
  seg.setAttribute('role', 'tablist');
  seg.setAttribute('aria-label', '2.4 Ultra search depth');
  const note = mk('span', 'ultra-depth-note');

  const sync = () => {
    const cfg = ULTRA_DEPTH_CONFIG[active];
    note.textContent = `${cfg.sourcesHint} · ${cfg.timeHint}`;
    Array.from(seg.children).forEach((el) => {
      const btn = el as HTMLButtonElement;
      const isAct = btn.dataset.depth === active;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
  };

  ULTRA_DEPTH_ORDER.forEach((id) => {
    const cfg = ULTRA_DEPTH_CONFIG[id];
    const btn = mk('button', 'ultra-depth-btn', cfg.shortLabel) as HTMLButtonElement;
    btn.type = 'button';
    btn.dataset.depth = id;
    btn.title = `${cfg.label} (${cfg.sourcesHint}, ${cfg.timeHint}) — ${cfg.desc}`;
    btn.setAttribute('role', 'tab');
    btn.onclick = () => {
      active = id;
      setSavedUltraDepth(id);
      sync();
      opts.onChange?.(id);
    };
    seg.appendChild(btn);
  });

  sync();
  wrap.append(lbl, seg);
  if (!opts.compact) wrap.appendChild(note);
  return wrap;
}

export interface UltraStreamHandle {
  abort: () => void;
}

export function runUltraSearchStream(opts: {
  query: string;
  depth: UltraDepthId;
  meta: UltraSearchMeta;
  onUpdate: (phase: 'meta' | 'source' | 'items' | 'synth' | 'done' | 'error') => void;
}): UltraStreamHandle {
  const ctrl = new AbortController();
  const { query, depth, meta, onUpdate } = opts;
  addUltraHistory(query);
  const tStart = performance.now();

  (async () => {
    try {
      const resp = await fetch('/api/ultra/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, depth }),
        signal: ctrl.signal,
      });

      if (!resp.ok || !resp.body) {
        const errJson = await resp.json().catch(() => null);
        meta.error = errJson?.error || `Server returned ${resp.status}.`;
        meta.done = true;
        meta.elapsedMs = Math.round(performance.now() - tStart);
        onUpdate('error');
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let synthPending = false;
      let lastPaint = 0;

      const handleEvent = (raw: string) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let ev: any;
        try {
          ev = JSON.parse(raw);
        } catch {
          return;
        }
        if (!ev || typeof ev.type !== 'string') return;

        if (ev.type === 'meta') {
          meta.totalSources = Number(ev.totalSources) || meta.totalSources;
          meta.sources = Array.isArray(ev.sources) ? (ev.sources as UltraSourceStatus[]) : [];
          meta.elapsedMs = Math.round(performance.now() - tStart);
          onUpdate('meta');
        } else if (ev.type === 'source_status') {
          const idx = meta.sources.findIndex((s) => s.id === ev.id);
          const nextEntry: UltraSourceStatus = {
            id: String(ev.id || ''),
            name: String(ev.name || ev.id || ''),
            domain: (ev.domain || 'web') as UltraDomainId,
            state: ev.state || 'done',
            count: Number(ev.count) || 0,
            elapsedMs: Number(ev.elapsedMs) || 0,
          };
          if (idx >= 0) meta.sources[idx] = nextEntry;
          else meta.sources.push(nextEntry);
          meta.succeededSources = meta.sources.filter((s) => s.state === 'done' && s.count > 0).length;
          meta.elapsedMs = Math.round(performance.now() - tStart);
          onUpdate('source');
        } else if (ev.type === 'items' || ev.type === 'grounding_sources') {
          const incoming = Array.isArray(ev.items) ? (ev.items as UltraResultItem[]) : [];
          if (incoming.length) {
            const existing = new Set(meta.items.map((x) => x.citeId));
            for (const it of incoming) {
              if (!existing.has(it.citeId)) {
                existing.add(it.citeId);
                meta.items.push(it);
              }
            }
            meta.totalItems = meta.items.length;
            meta.elapsedMs = Math.round(performance.now() - tStart);
            onUpdate('items');
          }
        } else if (ev.type === 'synthesis_start') {
          meta.model = String(ev.model || meta.model);
          meta.elapsedMs = Math.round(performance.now() - tStart);
          onUpdate('synth');
        } else if (ev.type === 'synthesis_delta') {
          meta.reportText += String(ev.text || '');
          meta.elapsedMs = Math.round(performance.now() - tStart);
          const now = performance.now();
          if (now - lastPaint > 70) {
            lastPaint = now;
            onUpdate('synth');
          } else {
            synthPending = true;
          }
        } else if (ev.type === 'done') {
          meta.totalSources = Number(ev.totalSources) || meta.totalSources;
          meta.succeededSources = Number(ev.succeededSources) || meta.succeededSources;
          meta.totalItems = Number(ev.totalItems) || meta.items.length;
          meta.elapsedMs = Number(ev.elapsedMs) || Math.round(performance.now() - tStart);
          if (typeof ev.reportText === 'string' && ev.reportText.trim()) {
            meta.reportText = ev.reportText;
          }
          meta.done = true;
          onUpdate('done');
        } else if (ev.type === 'error') {
          meta.error = String(ev.error || 'Search failed.');
          meta.done = true;
          meta.elapsedMs = Math.round(performance.now() - tStart);
          onUpdate('error');
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let sep = buf.indexOf('\n\n');
        while (sep >= 0) {
          const chunk = buf.slice(0, sep);
          buf = buf.slice(sep + 2);
          for (const line of chunk.split('\n')) {
            if (line.startsWith('data: ')) handleEvent(line.slice(6).trim());
          }
          sep = buf.indexOf('\n\n');
        }
        if (synthPending) {
          synthPending = false;
          onUpdate('synth');
        }
      }

      if (!meta.done) {
        meta.done = true;
        meta.elapsedMs = Math.round(performance.now() - tStart);
        onUpdate('done');
      }
    } catch (err) {
      if (ctrl.signal.aborted) {
        meta.aborted = true;
        meta.done = true;
        meta.elapsedMs = Math.round(performance.now() - tStart);
        onUpdate('done');
      } else {
        meta.error = err instanceof Error ? err.message : 'Network error during 2.4 Ultra sweep.';
        meta.done = true;
        meta.elapsedMs = Math.round(performance.now() - tStart);
        onUpdate('error');
      }
    }
  })();

  return {
    abort: () => ctrl.abort(),
  };
}

function linkifyCitations(
  container: Node,
  validIds: Set<number>,
  onJump: (citeId: number) => void
): void {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const t = node as Text;
    if (t.nodeValue && /\[\d{1,3}(?:\s*,\s*\d{1,3})*\]/.test(t.nodeValue)) {
      const parentTag = t.parentElement?.tagName;
      if (parentTag !== 'CODE' && parentTag !== 'PRE' && parentTag !== 'A') {
        targets.push(t);
      }
    }
  }

  for (const textNode of targets) {
    const text = textNode.nodeValue || '';
    const frag = document.createDocumentFragment();
    const re = /\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    let replaced = false;

    while ((match = re.exec(text))) {
      if (match.index > lastIdx) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
      }
      const nums = match[1]
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n));
      const anyValid = nums.some((n) => validIds.has(n));
      if (anyValid) {
        nums.forEach((num, idx) => {
          if (validIds.has(num)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ultra-cite-ref';
            btn.textContent = `[${num}]`;
            btn.title = `Jump to source [${num}]`;
            btn.onclick = (e) => {
              e.preventDefault();
              onJump(num);
            };
            frag.appendChild(btn);
          } else {
            frag.appendChild(document.createTextNode(`[${num}]`));
          }
          if (idx < nums.length - 1) frag.appendChild(document.createTextNode(' '));
        });
        replaced = true;
      } else {
        frag.appendChild(document.createTextNode(match[0]));
      }
      lastIdx = re.lastIndex;
    }

    if (replaced) {
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      textNode.parentNode?.replaceChild(frag, textNode);
    }
  }
}

function buildMarkdownExport(meta: UltraSearchMeta): string {
  const lines: string[] = [];
  lines.push(`# ${meta.query}`);
  lines.push(
    `*Model 2.4 Ultra (${ULTRA_DEPTH_CONFIG[meta.depth].label}) · ${meta.succeededSources}/${meta.totalSources} databases matched · ${meta.items.length} unique sources · ${(meta.elapsedMs / 1000).toFixed(1)}s*`
  );
  lines.push('');
  if (meta.reportText) {
    lines.push(meta.reportText.trim());
    lines.push('');
  }
  lines.push('## Sources');
  for (const it of meta.items) {
    const metaStr = it.meta.length ? ` — ${it.meta.join(' · ')}` : '';
    lines.push(`${it.citeId}. [${it.title}](${it.url}) (${it.source}${metaStr})`);
  }
  return lines.join('\n');
}

export interface UltraWorkspaceController {
  root: HTMLElement;
  update: (phase: 'meta' | 'source' | 'items' | 'synth' | 'done' | 'error') => void;
  setHandle: (handle: UltraStreamHandle) => void;
}

export function renderUltraWorkspace(opts: {
  meta: UltraSearchMeta;
  inChat?: boolean;
  onOpenUrl: (url: string) => void;
  onRerunDepth: (depth: UltraDepthId) => void;
  onStop?: () => void;
}): UltraWorkspaceController {
  const { meta, onOpenUrl, onRerunDepth } = opts;
  let streamHandle: UltraStreamHandle | null = null;
  let activeDomain: UltraDomainId | 'all' = 'all';
  let filterText = '';
  let ledgerExpanded = !meta.done;
  let highlightCiteId = 0;

  const root = mk('div', 'ultra-ws' + (opts.inChat ? ' in-chat' : ''));

  // ── Header / Control Strip ─────────────────────────────────────────
  const hdr = mk('div', 'ultra-hdr');
  const hdrLeft = mk('div', 'ultra-hdr-left');
  const titleLine = mk('div', 'ultra-hdr-title');
  titleLine.textContent = `2.4 Ultra · ${ULTRA_DEPTH_CONFIG[meta.depth].label}`;
  const metricsLine = mk('div', 'ultra-hdr-metrics');
  hdrLeft.append(titleLine, metricsLine);

  const hdrActions = mk('div', 'ultra-hdr-actions');
  const ledgerBtn = mk('button', 'ultra-act-btn') as HTMLButtonElement;
  ledgerBtn.type = 'button';
  ledgerBtn.onclick = () => {
    ledgerExpanded = !ledgerExpanded;
    renderLedger();
    renderHeader();
  };

  const stopBtn = mk('button', 'ultra-act-btn danger', 'Stop') as HTMLButtonElement;
  stopBtn.type = 'button';
  stopBtn.onclick = () => {
    streamHandle?.abort();
    opts.onStop?.();
  };

  const copyBtn = mk('button', 'ultra-act-btn', 'Copy report') as HTMLButtonElement;
  copyBtn.type = 'button';
  copyBtn.onclick = async () => {
    const md = buildMarkdownExport(meta);
    try {
      await navigator.clipboard.writeText(md);
      const prev = copyBtn.textContent;
      copyBtn.textContent = 'Copied';
      toast('Copied', '2.4 Ultra Markdown report copied', '📋');
      setTimeout(() => {
        copyBtn.textContent = prev || 'Copy report';
      }, 1500);
    } catch {
      toast('Copy unavailable', 'Clipboard permission blocked', '⚠️');
    }
  };

  const nextDepth = nextUltraDepth(meta.depth);
  const upgradeBtn = mk('button', 'ultra-act-btn primary') as HTMLButtonElement;
  upgradeBtn.type = 'button';
  if (nextDepth) {
    upgradeBtn.textContent = `Run ${ULTRA_DEPTH_CONFIG[nextDepth].shortLabel}`;
    upgradeBtn.onclick = () => onRerunDepth(nextDepth);
  } else {
    upgradeBtn.textContent = 'Re-run';
    upgradeBtn.onclick = () => onRerunDepth(meta.depth);
  }

  hdrActions.append(ledgerBtn, copyBtn, stopBtn, upgradeBtn);
  hdr.append(hdrLeft, hdrActions);

  // ── Live Source Sweep Ledger ───────────────────────────────────────
  const ledgerWrap = mk('div', 'ultra-ledger-wrap');
  const progressBar = mk('div', 'ultra-progress');
  const progressFill = mk('div', 'ultra-progress-fill');
  progressBar.appendChild(progressFill);
  const ledgerGrid = mk('div', 'ultra-ledger-grid');
  ledgerWrap.append(progressBar, ledgerGrid);

  // ── Cited AI Research Report ───────────────────────────────────────
  const reportCard = mk('section', 'ultra-report-card');
  const reportHdr = mk('div', 'ultra-section-hdr');
  reportHdr.appendChild(mk('h3', 'ultra-section-title', 'Synthesized Research Report'));
  const reportStatus = mk('span', 'ultra-section-meta');
  reportHdr.appendChild(reportStatus);
  const reportBody = mk('div', 'ultra-report-body');
  reportCard.append(reportHdr, reportBody);

  // ── Error Slot ─────────────────────────────────────────────────────
  const errorBox = mk('div', 'ultra-error-box');
  errorBox.style.display = 'none';

  // ── Domain Filter Tabs + Keyword Filter ────────────────────────────
  const filterBar = mk('div', 'ultra-filter-bar');
  const tabRow = mk('div', 'ultra-domain-tabs');
  tabRow.setAttribute('role', 'tablist');
  tabRow.setAttribute('aria-label', 'Filter results by database domain');
  const kwWrap = mk('div', 'ultra-kw-wrap');
  const kwInput = mk('input', 'ultra-kw-input') as HTMLInputElement;
  kwInput.type = 'search';
  kwInput.placeholder = 'Filter matched sources…';
  kwInput.setAttribute('aria-label', 'Filter matched sources');
  kwInput.oninput = () => {
    filterText = kwInput.value.trim().toLowerCase();
    renderCards();
  };
  kwWrap.appendChild(kwInput);
  filterBar.append(tabRow, kwWrap);

  // ── Grouped Database Cards ─────────────────────────────────────────
  const cardsHost = mk('div', 'ultra-cards-host');

  root.append(hdr, ledgerWrap, errorBox, reportCard, filterBar, cardsHost);

  const renderHeader = () => {
    const doneCount = meta.sources.filter((s) => s.state !== 'pending').length;
    const totalCount = meta.totalSources || meta.sources.length;
    const sec = (meta.elapsedMs / 1000).toFixed(1);
    const stateLabel = meta.aborted
      ? 'Stopped'
      : meta.done
      ? 'Complete'
      : 'Sweeping…';
    metricsLine.textContent = `${stateLabel} · ${doneCount}/${totalCount} checked · ${meta.succeededSources} matched · ${meta.items.length} results · ${sec}s`;
    ledgerBtn.textContent = ledgerExpanded ? 'Hide sources' : `Sources (${doneCount}/${totalCount})`;
    stopBtn.style.display = meta.done ? 'none' : '';
    copyBtn.style.display = meta.reportText || meta.items.length ? '' : 'none';
    upgradeBtn.style.display = meta.done ? '' : 'none';

    const pct = totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;
    progressFill.style.width = meta.done ? '100%' : `${Math.max(6, pct)}%`;
    progressBar.style.display = meta.done ? 'none' : '';
  };

  const renderLedger = () => {
    ledgerWrap.classList.toggle('collapsed', !ledgerExpanded && Boolean(meta.done));
    if (!ledgerExpanded && meta.done) return;
    ledgerGrid.innerHTML = '';
    for (const s of meta.sources) {
      const cell = mk('div', `ultra-ledger-item ${s.state}`);
      const name = mk('span', 'ultra-ledger-name', s.name);
      const statText =
        s.state === 'pending'
          ? 'Checking'
          : s.state === 'done'
          ? `${s.count} · ${(s.elapsedMs / 1000).toFixed(1)}s`
          : s.state === 'empty'
          ? '0'
          : 'Unavailable';
      const stat = mk('span', 'ultra-ledger-stat', statText);
      cell.append(name, stat);
      ledgerGrid.appendChild(cell);
    }
  };

  const jumpToCitation = (citeId: number) => {
    const target = meta.items.find((x) => x.citeId === citeId);
    if (!target) return;
    if (activeDomain !== 'all' && activeDomain !== target.domain) {
      activeDomain = 'all';
      renderTabs();
      renderCards();
    }
    if (filterText) {
      filterText = '';
      kwInput.value = '';
      renderCards();
    }
    highlightCiteId = citeId;
    const cardEl = cardsHost.querySelector(`[data-cite-id="${citeId}"]`) as HTMLElement | null;
    if (cardEl) {
      cardsHost.querySelectorAll('.ultra-card.highlight').forEach((el) => el.classList.remove('highlight'));
      cardEl.classList.add('highlight');
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        if (highlightCiteId === citeId) cardEl.classList.remove('highlight');
      }, 2200);
    }
  };

  const renderReport = () => {
    if (meta.error && !meta.reportText) {
      errorBox.style.display = '';
      errorBox.innerHTML = '';
      const msg = mk('span', '', meta.error);
      const retry = mk('button', 'ultra-act-btn primary', 'Retry');
      retry.type = 'button';
      retry.onclick = () => onRerunDepth(meta.depth);
      errorBox.append(msg, retry);
      reportCard.style.display = 'none';
      return;
    }
    errorBox.style.display = 'none';
    reportCard.style.display = '';
    reportStatus.textContent = meta.done
      ? `${meta.items.length} citations indexed`
      : meta.reportText
      ? 'Writing cited report…'
      : 'Gathering cross-database evidence…';

    if (!meta.reportText) {
      reportBody.innerHTML =
        '<div class="skel" style="height:16px;width:92%;"></div>' +
        '<div class="skel" style="height:16px;width:84%;margin-top:8px;"></div>' +
        '<div class="skel" style="height:16px;width:66%;margin-top:8px;"></div>';
      return;
    }

    reportBody.innerHTML = '';
    const mdNode = renderSafeMarkdown(meta.reportText);
    const validIds = new Set(meta.items.map((x) => x.citeId));
    linkifyCitations(mdNode, validIds, jumpToCitation);
    reportBody.appendChild(mdNode);
  };

  const renderTabs = () => {
    tabRow.innerHTML = '';
    const counts = new Map<string, number>();
    counts.set('all', meta.items.length);
    for (const it of meta.items) {
      counts.set(it.domain, (counts.get(it.domain) || 0) + 1);
    }
    ULTRA_DOMAIN_ORDER.forEach((domId) => {
      const c = counts.get(domId) || 0;
      if (domId !== 'all' && c === 0 && meta.done) return;
      const dMeta = ULTRA_DOMAIN_META[domId];
      const btn = mk('button', 'ultra-dom-tab' + (activeDomain === domId ? ' active' : '')) as HTMLButtonElement;
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(activeDomain === domId));
      btn.title = dMeta.desc;
      btn.innerHTML = `<span>${dMeta.shortLabel}</span><span class="ultra-dom-count">${c}</span>`;
      btn.onclick = () => {
        activeDomain = domId;
        renderTabs();
        renderCards();
      };
      tabRow.appendChild(btn);
    });
  };

  const buildCard = (it: UltraResultItem): HTMLElement => {
    const card = mk('article', 'ultra-card' + (highlightCiteId === it.citeId ? ' highlight' : ''));
    card.dataset.citeId = String(it.citeId);

    const main = mk('div', 'ultra-card-main');
    const topMeta = mk('div', 'ultra-card-kicker');
    const parts = [`[${it.citeId}]`, it.source, ...it.meta].filter(Boolean);
    topMeta.textContent = parts.join(' · ');

    const titleBtn = mk('button', 'ultra-card-title', it.title) as HTMLButtonElement;
    titleBtn.type = 'button';
    titleBtn.onclick = () => onOpenUrl(it.url);

    const snippet = mk('p', 'ultra-card-snippet', it.snippet);

    const foot = mk('div', 'ultra-card-foot');
    const hostSpan = mk('span', 'ultra-card-host', it.domainHost || it.source);
    const acts = mk('div', 'ultra-card-acts');
    const openBtn = mk('button', 'ultra-link-btn', 'Open') as HTMLButtonElement;
    openBtn.type = 'button';
    openBtn.onclick = () => onOpenUrl(it.url);
    const extA = document.createElement('a');
    extA.className = 'ultra-link-btn';
    extA.href = it.url;
    extA.target = '_blank';
    extA.rel = 'noopener noreferrer';
    extA.textContent = 'New tab';
    acts.append(openBtn, extA);
    foot.append(hostSpan, acts);

    main.append(topMeta, titleBtn, snippet, foot);
    card.appendChild(main);

    if (it.thumb) {
      const thumbWrap = mk('div', 'ultra-card-thumb');
      const img = document.createElement('img');
      img.src = it.thumb;
      img.alt = it.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        thumbWrap.remove();
      };
      thumbWrap.appendChild(img);
      card.appendChild(thumbWrap);
    }

    return card;
  };

  const renderCards = () => {
    cardsHost.innerHTML = '';
    const filtered = meta.items.filter((it) => {
      if (activeDomain !== 'all' && it.domain !== activeDomain) return false;
      if (filterText) {
        const hay = `${it.title} ${it.snippet} ${it.source} ${it.domainHost} ${it.meta.join(' ')}`.toLowerCase();
        if (!hay.includes(filterText)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      const empty = mk('div', 'ultra-empty');
      empty.textContent = meta.done
        ? filterText
          ? 'No results match that filter. Clear the filter box to see all collected sources.'
          : 'No database results were returned for this query.'
        : 'Scanning public databases and live web sources…';
      cardsHost.appendChild(empty);
      return;
    }

    // Group by domain cleanly when showing All
    if (activeDomain === 'all') {
      const groups = new Map<UltraDomainId, UltraResultItem[]>();
      for (const it of filtered) {
        const list = groups.get(it.domain) || [];
        list.push(it);
        groups.set(it.domain, list);
      }
      for (const domId of ULTRA_DOMAIN_ORDER) {
        if (domId === 'all') continue;
        const list = groups.get(domId);
        if (!list?.length) continue;
        const sec = mk('section', 'ultra-group');
        const gHdr = mk('div', 'ultra-group-hdr');
        gHdr.appendChild(mk('h4', 'ultra-group-title', ULTRA_DOMAIN_META[domId].label));
        gHdr.appendChild(mk('span', 'ultra-group-count', `${list.length}`));
        const grid = mk('div', 'ultra-group-grid');
        list.forEach((it) => grid.appendChild(buildCard(it)));
        sec.append(gHdr, grid);
        cardsHost.appendChild(sec);
      }
    } else {
      const grid = mk('div', 'ultra-group-grid');
      filtered.forEach((it) => grid.appendChild(buildCard(it)));
      cardsHost.appendChild(grid);
    }
  };

  const fullRender = () => {
    renderHeader();
    renderLedger();
    renderReport();
    renderTabs();
    renderCards();
  };

  fullRender();

  return {
    root,
    setHandle: (h) => {
      streamHandle = h;
    },
    update: (phase) => {
      if (phase === 'done' && meta.reportText) {
        ledgerExpanded = false;
      }
      renderHeader();
      renderLedger();
      if (phase === 'synth' || phase === 'done' || phase === 'error') {
        renderReport();
      }
      if (phase === 'items' || phase === 'done') {
        renderTabs();
        renderCards();
      }
    },
  };
}
