import { GAMING_STARTER_PROMPTS } from './constants';
import { saveAIToNotes } from './ai';
import { loadLS, mk, renderSafeMarkdown, saveLS, toast } from './utils';

export type GamingFocusId = 'overview' | 'walkthrough' | 'lore' | 'builds' | 'secrets';
export type GamingSubTab = 'chat' | 'wiki';
export type GamingAnswerMode = 'direct' | 'detailed';

export interface GamingWikiLinkClient {
  site: string;
  title: string;
  url: string;
  kind: string;
  apiBase?: string;
  pageTitle?: string;
}

export interface GamingSourceStatusClient {
  id: string;
  name: string;
  state: 'pending' | 'done' | 'empty' | 'unavailable';
  count: number;
  elapsedMs: number;
}

export interface GamingDossierClient {
  detectedGame: string;
  coverImage?: string;
  releaseYear?: string;
  platforms: string[];
  developer?: string;
  publisher?: string;
  genre?: string;
  steamAppId?: number;
  steamPrice?: string;
  summary?: string;
  wikiLinks: GamingWikiLinkClient[];
  sectionHeadings: string[];
}

export interface GamingWikiSectionClient {
  heading: string;
  level: number;
  content: string;
}

export interface GamingWikiArticleClient {
  title: string;
  subtitle: string;
  wikiSite: string;
  url: string;
  summary: string;
  image?: string;
  categories: string[];
  sections: GamingWikiSectionClient[];
  links: Array<{ title: string; url: string; apiBase?: string; pageTitle?: string }>;
  alternateWikis: GamingWikiLinkClient[];
  totalChars: number;
}

export interface GamingChatTurn {
  role: 'user' | 'model';
  text: string;
  focus?: GamingFocusId;
  answerMode?: GamingAnswerMode;
  promptText?: string;
  statusStage?: string;
  verified?: boolean;
  thinkingLevel?: string;
  pending?: boolean;
  isError?: boolean;
  modelUsed?: string;
  elapsedMs?: number;
  dossier?: GamingDossierClient | null;
  sources?: GamingSourceStatusClient[];
  citations?: Array<{ title: string; uri: string }>;
}

interface PersistedGamingState {
  subTab: GamingSubTab;
  focus: GamingFocusId;
  answerMode: GamingAnswerMode;
  geniusMode: boolean;
  activeGame: string;
  wikiSource: 'auto' | 'gamewiki' | 'wikipedia' | 'pcgamingwiki';
  wikiQuery: string;
  turns: GamingChatTurn[];
}

const GAMING_STORE_KEY = 'ddg_gaming_ai_state_v1';

const GAMING_FOCUS_LIST: Array<{ id: GamingFocusId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'walkthrough', label: 'Walkthrough' },
  { id: 'lore', label: 'Lore & Story' },
  { id: 'builds', label: 'Builds & Meta' },
  { id: 'secrets', label: 'Secrets & Speedruns' },
];

const QUICK_WIKI_GAMES = [
  'Minecraft',
  'Elden Ring',
  'Hollow Knight',
  'Terraria',
  'Stardew Valley',
  'Baldur\'s Gate 3',
  'The Legend of Zelda: Tears of the Kingdom',
  'Cyberpunk 2077',
];

const _saved = loadLS<Partial<PersistedGamingState>>(GAMING_STORE_KEY, {});
const gamingState: {
  subTab: GamingSubTab;
  focus: GamingFocusId;
  answerMode: GamingAnswerMode;
  geniusMode: boolean;
  activeGame: string;
  wikiSource: 'auto' | 'gamewiki' | 'wikipedia' | 'pcgamingwiki';
  wikiQuery: string;
  turns: GamingChatTurn[];
  wikiArticle: GamingWikiArticleClient | null;
  wikiBusy: boolean;
  wikiError: string;
  wikiFilter: string;
  activeSectionIdx: number;
} = {
  subTab: _saved.subTab === 'wiki' ? 'wiki' : 'chat',
  focus:
    _saved.focus === 'walkthrough' ||
    _saved.focus === 'lore' ||
    _saved.focus === 'builds' ||
    _saved.focus === 'secrets'
      ? _saved.focus
      : 'overview',
  answerMode: _saved.answerMode === 'detailed' ? 'detailed' : 'direct',
  geniusMode: _saved.geniusMode !== false,
  activeGame: typeof _saved.activeGame === 'string' ? _saved.activeGame : '',
  wikiSource:
    _saved.wikiSource === 'gamewiki' ||
    _saved.wikiSource === 'wikipedia' ||
    _saved.wikiSource === 'pcgamingwiki'
      ? _saved.wikiSource
      : 'auto',
  wikiQuery: typeof _saved.wikiQuery === 'string' ? _saved.wikiQuery : '',
  turns: Array.isArray(_saved.turns)
    ? _saved.turns
        .filter((t) => t && (t.role === 'user' || t.role === 'model') && !t.pending)
        .slice(-24)
    : [],
  wikiArticle: null,
  wikiBusy: false,
  wikiError: '',
  wikiFilter: '',
  activeSectionIdx: 0,
};

function persistGamingState(): void {
  saveLS(GAMING_STORE_KEY, {
    subTab: gamingState.subTab,
    focus: gamingState.focus,
    answerMode: gamingState.answerMode,
    geniusMode: gamingState.geniusMode,
    activeGame: gamingState.activeGame,
    wikiSource: gamingState.wikiSource,
    wikiQuery: gamingState.wikiQuery,
    turns: gamingState.turns.filter((t) => !t.pending).slice(-20),
  } satisfies PersistedGamingState);
}

let activeStreamAbort: AbortController | null = null;

export interface MountGamingWorkspaceOpts {
  host: HTMLElement;
  initialQuery?: string;
  onOpenUrl: (url: string) => void;
}

export function mountGamingWorkspace({ host, initialQuery = '', onOpenUrl }: MountGamingWorkspaceOpts): void {
  host.innerHTML = '';
  const root = mk('div', 'gam-ws');

  // Top Sub-Navigation & Actions
  const topBar = mk('div', 'gam-topbar');
  const subTabs = mk('div', 'gam-subtabs');
  subTabs.setAttribute('role', 'tablist');
  const tabChatBtn = mk('button', 'gam-subtab' + (gamingState.subTab === 'chat' ? ' active' : ''), '🎮 Gaming AI Chat') as HTMLButtonElement;
  tabChatBtn.type = 'button';
  tabChatBtn.setAttribute('role', 'tab');
  const tabWikiBtn = mk('button', 'gam-subtab' + (gamingState.subTab === 'wiki' ? ' active' : ''), '📚 Full Wiki Explorer') as HTMLButtonElement;
  tabWikiBtn.type = 'button';
  tabWikiBtn.setAttribute('role', 'tab');
  subTabs.append(tabChatBtn, tabWikiBtn);

  const actGroup = mk('div', 'gam-top-actions');
  const clearBtn = mk('button', 'btn gam-mini-btn', 'New Gaming Chat') as HTMLButtonElement;
  clearBtn.type = 'button';
  const saveNoteBtn = mk('button', 'btn gam-mini-btn', 'Save to Notes') as HTMLButtonElement;
  saveNoteBtn.type = 'button';
  actGroup.append(saveNoteBtn, clearBtn);

  topBar.append(subTabs, actGroup);
  root.appendChild(topBar);

  const bodyHost = mk('div', 'gam-body');
  root.appendChild(bodyHost);
  host.appendChild(root);

  const openWikiFor = async (opts: {
    query?: string;
    url?: string;
    apiBase?: string;
    pageTitle?: string;
    source?: 'auto' | 'gamewiki' | 'wikipedia' | 'pcgamingwiki';
  }) => {
    gamingState.subTab = 'wiki';
    if (opts.source) gamingState.wikiSource = opts.source;
    if (opts.query) gamingState.wikiQuery = opts.query;
    gamingState.wikiBusy = true;
    gamingState.wikiError = '';
    gamingState.wikiFilter = '';
    gamingState.activeSectionIdx = 0;
    persistGamingState();
    renderWorkspace();

    try {
      const resp = await fetch('/api/gaming/wiki', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: opts.query || gamingState.wikiQuery,
          url: opts.url,
          apiBase: opts.apiBase,
          pageTitle: opts.pageTitle,
          source: opts.source || gamingState.wikiSource,
        }),
      });
      const json = (await resp.json()) as { ok?: boolean; article?: GamingWikiArticleClient; error?: string };
      if (!resp.ok || !json.article) {
        throw new Error(json.error || `Wiki lookup failed (HTTP ${resp.status})`);
      }
      gamingState.wikiArticle = json.article;
      gamingState.wikiQuery = json.article.title;
      gamingState.wikiBusy = false;
      persistGamingState();
      renderWorkspace();
    } catch (err: unknown) {
      gamingState.wikiBusy = false;
      gamingState.wikiError = err instanceof Error ? err.message : 'Unable to load full wiki.';
      renderWorkspace();
    }
  };

  const askGamingAI = async (rawQ: string, gameHint?: string, overrideMode?: GamingAnswerMode) => {
    const q = rawQ.trim();
    if (!q) return;
    const effectiveMode: GamingAnswerMode = overrideMode || gamingState.answerMode;
    const effectiveHint = (gameHint || '').trim();
    gamingState.subTab = 'chat';
    activeStreamAbort?.abort();
    const ac = new AbortController();
    activeStreamAbort = ac;

    const historySnap = gamingState.turns
      .filter((t) => !t.pending && !t.isError && t.text)
      .slice(-8)
      .map((t) => ({ role: t.role, text: t.text }));

    const userTurn: GamingChatTurn = { role: 'user', text: q, focus: gamingState.focus, answerMode: effectiveMode };
    const modelTurn: GamingChatTurn = {
      role: 'model',
      text: '',
      focus: gamingState.focus,
      answerMode: effectiveMode,
      promptText: q,
      statusStage: gamingState.geniusMode
        ? '🧠 Pass 1/2 · Sweeping multi-wiki encyclopedia & grounding facts…'
        : '🎮 Sweeping live game wikis…',
      pending: true,
      sources: [
        { id: 'wikipedia', name: 'Wikipedia Games', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'steam', name: 'Steam Catalog', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'pcgamingwiki', name: 'PCGamingWiki', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'speedrun', name: 'Speedrun.com', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'wikidata', name: 'Wikidata Entities', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'gamewikis', name: 'Fandom / Wiki.gg / Community', state: 'pending', count: 0, elapsedMs: 0 },
        { id: 'googlesearch', name: 'Google Search Live Wikis', state: 'pending', count: 0, elapsedMs: 0 },
      ],
    };

    gamingState.turns.push(userTurn, modelTurn);
    persistGamingState();
    renderWorkspace();

    const liveRefs: {
      answerEl: HTMLElement | null;
      sweepEl: HTMLElement | null;
      dossierEl: HTMLElement | null;
    } = {
      answerEl: null,
      sweepEl: null,
      dossierEl: null,
    };

    const bindLiveRefs = () => {
      const turnNode = bodyHost.querySelector<HTMLElement>('[data-gam-live="1"]');
      if (!turnNode) return;
      liveRefs.sweepEl = turnNode.querySelector('.gam-sweep-row');
      liveRefs.dossierEl = turnNode.querySelector('.gam-dossier-slot');
      liveRefs.answerEl = turnNode.querySelector('.gam-answer-md');
    };
    bindLiveRefs();

    try {
      const resp = await fetch('/api/gaming/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q,
          gameHint: effectiveHint,
          activeGame: gamingState.activeGame || '',
          focus: gamingState.focus,
          answerMode: effectiveMode,
          geniusMode: gamingState.geniusMode,
          history: historySnap,
        }),
        signal: ac.signal,
      });
      if (!resp.ok || !resp.body) {
        throw new Error(`Gaming AI request failed (HTTP ${resp.status})`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let evName = 'message';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (!line) {
            evName = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            evName = line.slice(6).trim();
            continue;
          }
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(payloadStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (evName === 'status') {
            const st = typeof payload.stage === 'string' ? payload.stage : '';
            if (st) {
              modelTurn.statusStage = st;
              if (liveRefs.answerEl && !modelTurn.text) {
                const note = liveRefs.answerEl.querySelector('.gam-streaming-note');
                if (note) note.textContent = st;
              }
            }
          } else if (evName === 'sweep') {
            if (Array.isArray(payload.sources)) {
              modelTurn.sources = payload.sources as GamingSourceStatusClient[];
              if (liveRefs.sweepEl) renderSweepChips(liveRefs.sweepEl, modelTurn.sources);
            }
          } else if (evName === 'dossier') {
            modelTurn.dossier = (payload.dossier as GamingDossierClient) || null;
            if (modelTurn.dossier?.detectedGame) {
              gamingState.activeGame = modelTurn.dossier.detectedGame;
            }
            if (Array.isArray(payload.sources)) modelTurn.sources = payload.sources as GamingSourceStatusClient[];
            if (liveRefs.sweepEl && modelTurn.sources) renderSweepChips(liveRefs.sweepEl, modelTurn.sources);
            if (liveRefs.dossierEl && modelTurn.dossier) {
              renderDossierCard(liveRefs.dossierEl, modelTurn.dossier, openWikiFor, onOpenUrl, effectiveMode !== 'detailed');
            }
          } else if (evName === 'delta') {
            const chunk = typeof payload.text === 'string' ? payload.text : '';
            if (chunk) {
              modelTurn.text += chunk;
              if (liveRefs.answerEl) {
                liveRefs.answerEl.innerHTML = '';
                liveRefs.answerEl.appendChild(renderSafeMarkdown(modelTurn.text));
              }
            }
          } else if (evName === 'done') {
            modelTurn.pending = false;
            modelTurn.text = typeof payload.text === 'string' && payload.text ? payload.text : modelTurn.text;
            modelTurn.citations = Array.isArray(payload.citations)
              ? (payload.citations as Array<{ title: string; uri: string }>)
              : [];
            if (payload.dossier) {
              modelTurn.dossier = payload.dossier as GamingDossierClient;
              if (modelTurn.dossier?.detectedGame) gamingState.activeGame = modelTurn.dossier.detectedGame;
            }
            if (Array.isArray(payload.sources)) modelTurn.sources = payload.sources as GamingSourceStatusClient[];
            if (payload.answerMode === 'detailed' || payload.answerMode === 'direct') {
              modelTurn.answerMode = payload.answerMode;
            }
            modelTurn.verified = Boolean(payload.verified);
            modelTurn.thinkingLevel = typeof payload.thinkingLevel === 'string' ? payload.thinkingLevel : undefined;
            modelTurn.modelUsed = typeof payload.modelUsed === 'string' ? payload.modelUsed : 'Gemini';
            modelTurn.elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : undefined;
            persistGamingState();
            renderWorkspace();
          } else if (evName === 'error') {
            throw new Error(typeof payload.error === 'string' ? payload.error : 'Gaming AI stream error');
          }
        }
      }

      if (modelTurn.pending) {
        modelTurn.pending = false;
        persistGamingState();
        renderWorkspace();
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      modelTurn.pending = false;
      modelTurn.isError = true;
      modelTurn.text = `### Gaming AI Request Error\n${err instanceof Error ? err.message : 'Unable to reach Gaming AI service.'}`;
      persistGamingState();
      renderWorkspace();
    }
  };

  function renderChatView(): void {
    bodyHost.innerHTML = '';
    const chatWrap = mk('div', 'gam-chat-wrap');

    // Focus Strip + Answer Style Toggle
    const focusBar = mk('div', 'gam-focus-bar');
    focusBar.appendChild(mk('span', 'gam-focus-lbl', 'Guide Focus'));
    const focusGroup = mk('div', 'gam-focus-group');
    GAMING_FOCUS_LIST.forEach((f) => {
      const b = mk('button', 'gam-focus-btn' + (gamingState.focus === f.id ? ' active' : ''), f.label) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => {
        gamingState.focus = f.id;
        persistGamingState();
        renderWorkspace();
      };
      focusGroup.appendChild(b);
    });
    focusBar.appendChild(focusGroup);

    const modeSwitch = mk('div', 'gam-mode-switch');
    modeSwitch.setAttribute('role', 'group');
    modeSwitch.setAttribute('aria-label', 'Gaming AI answer style');
    const directBtn = mk(
      'button',
      'gam-mode-btn' + (gamingState.answerMode === 'direct' ? ' active' : ''),
      '⚡ Direct'
    ) as HTMLButtonElement;
    directBtn.type = 'button';
    directBtn.title = 'Direct answer first with brief bullet takeaways';
    directBtn.onclick = () => {
      gamingState.answerMode = 'direct';
      persistGamingState();
      renderWorkspace();
    };
    const guideBtn = mk(
      'button',
      'gam-mode-btn' + (gamingState.answerMode === 'detailed' ? ' active' : ''),
      '📖 Full Guide'
    ) as HTMLButtonElement;
    guideBtn.type = 'button';
    guideBtn.title = 'Complete structured guide with deep breakdown';
    guideBtn.onclick = () => {
      gamingState.answerMode = 'detailed';
      persistGamingState();
      renderWorkspace();
    };
    modeSwitch.append(directBtn, guideBtn);

    const geniusBtn = mk(
      'button',
      'gam-genius-btn' + (gamingState.geniusMode ? ' active' : ''),
      gamingState.geniusMode ? '🧠 1000x Genius ON' : '🧠 Genius OFF'
    ) as HTMLButtonElement;
    geniusBtn.type = 'button';
    geniusBtn.title = 'Toggle 2-Pass Fact Audit & High Thinking across wikis, stats, bosses & builds';
    geniusBtn.onclick = () => {
      gamingState.geniusMode = !gamingState.geniusMode;
      persistGamingState();
      renderWorkspace();
      toast(
        'Gaming AI Brain',
        gamingState.geniusMode ? '1000x Genius 2-Pass Verification ON' : 'Fast Single-Pass Mode ON',
        '🧠'
      );
    };

    focusBar.append(modeSwitch, geniusBtn);

    chatWrap.appendChild(focusBar);

    // Conversation Log
    const log = mk('div', 'gam-log');
    if (!gamingState.turns.length) {
      const empty = mk('div', 'gam-empty');
      empty.appendChild(mk('h3', 'gam-empty-title', 'Gaming AI 1000x — Every Game Ever Made & Full Live Wikis'));
      empty.appendChild(
        mk(
          'p',
          'gam-empty-desc',
          'Understands game acronyms (TotK, BG3, OSRS, Elden Ring), remembers your active game across follow-ups, scrapes specific boss/item/build wiki sub-pages live, checks Speedrun.com WRs & Steam details, and cross-verifies answers in 2 passes.'
        )
      );
      const chipGrid = mk('div', 'gam-starter-grid');
      GAMING_STARTER_PROMPTS.forEach((sp) => {
        const card = mk('button', 'gam-starter-card') as HTMLButtonElement;
        card.type = 'button';
        card.append(mk('span', 'gam-starter-game', sp.label), mk('span', 'gam-starter-txt', sp.prompt));
        card.onclick = () => void askGamingAI(sp.prompt, sp.game);
        chipGrid.appendChild(card);
      });
      empty.appendChild(chipGrid);
      log.appendChild(empty);
    } else {
      gamingState.turns.forEach((turn, idx) => {
        const isLast = idx === gamingState.turns.length - 1;
        if (turn.role === 'user') {
          const u = mk('div', 'gam-turn-user');
          u.textContent = turn.text;
          log.appendChild(u);
          return;
        }
        const m = mk('div', 'gam-turn-model' + (turn.isError ? ' error' : ''));
        if (turn.pending && isLast) m.dataset.gamLive = '1';

        if (turn.sources?.length) {
          const sweepRow = mk('div', 'gam-sweep-row');
          renderSweepChips(sweepRow, turn.sources);
          m.appendChild(sweepRow);
        }

        const dossierSlot = mk('div', 'gam-dossier-slot');
        if (turn.dossier) {
          renderDossierCard(dossierSlot, turn.dossier, openWikiFor, onOpenUrl, turn.answerMode !== 'detailed');
        }
        m.appendChild(dossierSlot);

        const ansMd = mk('div', 'gam-answer-md');
        if (turn.text) {
          ansMd.appendChild(renderSafeMarkdown(turn.text));
        } else if (turn.pending) {
          ansMd.appendChild(
            mk('div', 'gam-streaming-note', turn.statusStage || 'Sweeping live game wikis & grounding facts…')
          );
        }
        m.appendChild(ansMd);

        if (!turn.pending && turn.citations?.length) {
          const citeBox = mk('div', 'gam-cite-box');
          citeBox.appendChild(mk('div', 'gam-cite-hdr', 'Live Wiki & Guide Citations'));
          const citeRow = mk('div', 'gam-cite-list');
          turn.citations.slice(0, 12).forEach((c) => {
            const item = mk('div', 'gam-cite-item');
            const openWikiBtn = mk('button', 'gam-cite-read', `📖 ${c.title.slice(0, 48)}`) as HTMLButtonElement;
            openWikiBtn.type = 'button';
            openWikiBtn.title = `Read ${c.title} inside Full Wiki Explorer`;
            openWikiBtn.onclick = () => void openWikiFor({ query: turn.dossier?.detectedGame || c.title, url: c.uri });
            const extBtn = mk('button', 'gam-cite-ext', '↗') as HTMLButtonElement;
            extBtn.type = 'button';
            extBtn.title = `Open ${c.uri} in browser tab`;
            extBtn.onclick = () => onOpenUrl(c.uri);
            item.append(openWikiBtn, extBtn);
            citeRow.appendChild(item);
          });
          citeBox.appendChild(citeRow);
          m.appendChild(citeBox);
        }

        if (!turn.pending) {
          const footRow = mk('div', 'gam-turn-foot-row');
          const footLeft = mk('div', 'gam-turn-badges');
          if (turn.verified) {
            footLeft.appendChild(mk('span', 'gam-tele-badge verified', '✓ 2-Pass Verified'));
          }
          if (turn.thinkingLevel === 'high') {
            footLeft.appendChild(mk('span', 'gam-tele-badge high', '🧠 High Thinking'));
          }
          const metaParts = [
            turn.answerMode === 'detailed' ? 'Full Guide' : 'Direct',
            turn.modelUsed ? `Engine: ${turn.modelUsed}` : '',
            typeof turn.elapsedMs === 'number' ? `${(turn.elapsedMs / 1000).toFixed(2)}s` : '',
          ].filter(Boolean);
          footLeft.appendChild(mk('span', 'gam-turn-foot', metaParts.join(' · ')));
          footRow.appendChild(footLeft);

          const origPrompt =
            turn.promptText ||
            (idx > 0 && gamingState.turns[idx - 1]?.role === 'user' ? gamingState.turns[idx - 1].text : '');
          if (!turn.isError && turn.answerMode !== 'detailed' && origPrompt) {
            const expandBtn = mk('button', 'gam-expand-btn', '📖 Expand to Full Guide') as HTMLButtonElement;
            expandBtn.type = 'button';
            expandBtn.onclick = () => void askGamingAI(origPrompt, turn.dossier?.detectedGame, 'detailed');
            footRow.appendChild(expandBtn);
          }
          m.appendChild(footRow);

          const gameName = turn.dossier?.detectedGame || gamingState.activeGame;
          if (isLast && !turn.isError && gameName) {
            const fuRow = mk('div', 'gam-followup-row');
            const followUps: Array<{ label: string; q: string; focus?: GamingFocusId }> = [
              { label: '🛠️ Best Meta Build', q: `Best meta build and optimal loadout in ${gameName}`, focus: 'builds' },
              { label: '⚔️ Bosses & Counters', q: `Hardest bosses and exact weaknesses in ${gameName}`, focus: 'walkthrough' },
              { label: '🔐 Secrets & Unlocks', q: `Top hidden secrets, missables and rare unlocks in ${gameName}`, focus: 'secrets' },
            ];
            followUps.forEach((fu) => {
              const fb = mk('button', 'gam-fu-chip', fu.label) as HTMLButtonElement;
              fb.type = 'button';
              fb.onclick = () => {
                if (fu.focus) gamingState.focus = fu.focus;
                void askGamingAI(fu.q, gameName);
              };
              fuRow.appendChild(fb);
            });
            const wikiOpenChip = mk('button', 'gam-fu-chip wiki', `📖 Open ${gameName.slice(0, 22)} Wiki`) as HTMLButtonElement;
            wikiOpenChip.type = 'button';
            wikiOpenChip.onclick = () => void openWikiFor({ query: gameName });
            fuRow.appendChild(wikiOpenChip);
            m.appendChild(fuRow);
          }
        }

        log.appendChild(m);
      });
    }
    chatWrap.appendChild(log);

    if (gamingState.activeGame) {
      const ctxBar = mk('div', 'gam-active-ctx');
      const ctxLbl = mk('span', 'gam-active-ctx-lbl', `🎮 Active Game Context: ${gamingState.activeGame}`);
      const ctxClear = mk('button', 'gam-active-ctx-clr', '✕ Switch Game') as HTMLButtonElement;
      ctxClear.type = 'button';
      ctxClear.onclick = () => {
        gamingState.activeGame = '';
        persistGamingState();
        renderWorkspace();
      };
      ctxBar.append(ctxLbl, ctxClear);
      chatWrap.appendChild(ctxBar);
    }

    // Input composer
    const comp = mk('div', 'gam-composer');
    const inp = mk('input', 'gam-input') as HTMLInputElement;
    inp.placeholder = gamingState.activeGame
      ? gamingState.answerMode === 'direct'
        ? `Ask a follow-up about ${gamingState.activeGame} (or name a new game)…`
        : `Ask for a full detailed guide on ${gamingState.activeGame} (or name a new game)…`
      : gamingState.answerMode === 'direct'
      ? 'Ask any gaming question or acronym (TotK, BG3, Elden Ring, OSRS) for a verified direct answer…'
      : 'Ask for a full detailed walkthrough, lore timeline, boss strategy guide, or complete analysis…';
    inp.onkeydown = (e) => {
      if (e.key === 'Enter' && inp.value.trim()) {
        const val = inp.value;
        inp.value = '';
        void askGamingAI(val);
      }
    };
    const sendBtn = mk('button', 'btn gam-send-btn', 'Ask Gaming AI') as HTMLButtonElement;
    sendBtn.type = 'button';
    sendBtn.onclick = () => {
      if (!inp.value.trim()) return;
      const val = inp.value;
      inp.value = '';
      void askGamingAI(val);
    };
    comp.append(inp, sendBtn);
    chatWrap.appendChild(comp);
    bodyHost.appendChild(chatWrap);

    if (gamingState.turns.length) {
      log.scrollTop = log.scrollHeight;
    }
  }

  function renderWikiView(): void {
    bodyHost.innerHTML = '';
    const wikiWrap = mk('div', 'gam-wiki-wrap');

    // Search + Source Selector bar
    const sBar = mk('div', 'gam-wiki-searchbar');
    const qIn = mk('input', 'gam-input') as HTMLInputElement;
    qIn.placeholder = 'Enter any video game name (e.g. Elden Ring, Hollow Knight, GTA IV) or paste any wiki URL…';
    qIn.value = gamingState.wikiQuery;
    qIn.onkeydown = (e) => {
      if (e.key === 'Enter' && qIn.value.trim()) {
        const val = qIn.value.trim();
        const isUrl = /^https?:\/\//i.test(val);
        void openWikiFor(isUrl ? { url: val } : { query: val });
      }
    };

    const srcSel = mk('select', 'input-glass gam-wiki-src') as HTMLSelectElement;
    [
      ['auto', 'All Wikis (Auto)'],
      ['gamewiki', 'Game Wiki (Fandom / Wiki.gg)'],
      ['wikipedia', 'Wikipedia Full'],
      ['pcgamingwiki', 'PCGamingWiki Specs'],
    ].forEach(([val, lbl]) => {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = lbl;
      if (gamingState.wikiSource === val) o.selected = true;
      srcSel.appendChild(o);
    });
    srcSel.onchange = () => {
      gamingState.wikiSource = srcSel.value as typeof gamingState.wikiSource;
      persistGamingState();
      if (qIn.value.trim() && !/^https?:\/\//i.test(qIn.value.trim())) {
        void openWikiFor({ query: qIn.value.trim(), source: gamingState.wikiSource });
      }
    };

    const goBtn = mk('button', 'btn gam-send-btn', gamingState.wikiBusy ? 'Loading…' : 'Open Full Wiki') as HTMLButtonElement;
    goBtn.type = 'button';
    goBtn.disabled = gamingState.wikiBusy;
    goBtn.onclick = () => {
      const val = qIn.value.trim();
      if (!val) return;
      const isUrl = /^https?:\/\//i.test(val);
      void openWikiFor(isUrl ? { url: val } : { query: val, source: gamingState.wikiSource });
    };
    sBar.append(qIn, srcSel, goBtn);
    wikiWrap.appendChild(sBar);

    // Quick Wiki Bar
    const quickBar = mk('div', 'gam-wiki-quicks');
    QUICK_WIKI_GAMES.forEach((g) => {
      const b = mk('button', 'gam-quick-btn' + (gamingState.wikiQuery.toLowerCase() === g.toLowerCase() ? ' active' : ''), g) as HTMLButtonElement;
      b.type = 'button';
      b.onclick = () => void openWikiFor({ query: g, source: gamingState.wikiSource });
      quickBar.appendChild(b);
    });
    wikiWrap.appendChild(quickBar);

    if (gamingState.wikiBusy) {
      const loading = mk('div', 'gam-wiki-loading', 'Fetching full multi-section wiki encyclopedia…');
      wikiWrap.appendChild(loading);
    } else if (gamingState.wikiError) {
      const errBox = mk('div', 'gam-wiki-err', gamingState.wikiError);
      wikiWrap.appendChild(errBox);
    } else if (!gamingState.wikiArticle) {
      const placeholder = mk('div', 'gam-empty');
      placeholder.appendChild(mk('h3', 'gam-empty-title', 'Full Game Wiki Reader'));
      placeholder.appendChild(
        mk(
          'p',
          'gam-empty-desc',
          'Pick any game above or type any video game title or Fandom / Wiki.gg / Wikipedia / PCGamingWiki URL to read its entire wiki with section navigation, related wiki pages, and instant AI Q&A.'
        )
      );
      wikiWrap.appendChild(placeholder);
    } else {
      const art = gamingState.wikiArticle;
      const reader = mk('div', 'gam-wiki-reader');

      // Left Rail: TOC & Alternate Wikis
      const rail = mk('aside', 'gam-wiki-rail');
      if (art.image) {
        const img = mk('img', 'gam-wiki-cover') as HTMLImageElement;
        img.src = art.image;
        img.alt = art.title;
        img.referrerPolicy = 'no-referrer';
        rail.appendChild(img);
      }

      if (art.alternateWikis.length) {
        const altSec = mk('div', 'gam-rail-block');
        altSec.appendChild(mk('div', 'gam-rail-hdr', 'Available Wikis'));
        art.alternateWikis.forEach((aw) => {
          const btn = mk('button', 'gam-rail-link' + (aw.url === art.url ? ' active' : ''), aw.site) as HTMLButtonElement;
          btn.type = 'button';
          btn.title = aw.title;
          btn.onclick = () =>
            void openWikiFor({
              query: art.title,
              url: aw.url,
              apiBase: aw.apiBase,
              pageTitle: aw.pageTitle,
            });
          altSec.appendChild(btn);
        });
        rail.appendChild(altSec);
      }

      const tocSec = mk('div', 'gam-rail-block');
      tocSec.appendChild(mk('div', 'gam-rail-hdr', `Contents (${art.sections.length})`));
      const tocList = mk('div', 'gam-toc-list');
      art.sections.forEach((sec, sIdx) => {
        const tocBtn = mk(
          'button',
          'gam-toc-btn' + (sec.level > 2 ? ' sub' : '') + (gamingState.activeSectionIdx === sIdx ? ' active' : ''),
          sec.heading
        ) as HTMLButtonElement;
        tocBtn.type = 'button';
        tocBtn.onclick = () => {
          gamingState.activeSectionIdx = sIdx;
          const targetSec = reader.querySelector<HTMLElement>(`[data-wiki-sec="${sIdx}"]`);
          targetSec?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          rail.querySelectorAll('.gam-toc-btn').forEach((n, idx) => n.classList.toggle('active', idx === sIdx));
        };
        tocList.appendChild(tocBtn);
      });
      tocSec.appendChild(tocList);
      rail.appendChild(tocSec);

      // Right Pane: Full Article Content
      const main = mk('article', 'gam-wiki-main');
      const artHdr = mk('div', 'gam-wiki-arthdr');
      const titleCol = mk('div', 'gam-wiki-titlecol');
      titleCol.append(mk('h2', 'gam-wiki-title', art.title), mk('div', 'gam-wiki-sub', art.subtitle));
      const artActs = mk('div', 'gam-wiki-artacts');
      const askAboutBtn = mk('button', 'btn gam-mini-btn', '🎮 Ask Gaming AI') as HTMLButtonElement;
      askAboutBtn.type = 'button';
      askAboutBtn.onclick = () => void askGamingAI(`Explain everything important about ${art.title} — mechanics, progression, and key tips`, art.title);
      const saveWikiBtn = mk('button', 'btn gam-mini-btn', '📝 Save Wiki') as HTMLButtonElement;
      saveWikiBtn.type = 'button';
      saveWikiBtn.onclick = () => {
        const fullTxt = art.sections.map((s) => `## ${s.heading}\n${s.content}`).join('\n\n');
        saveAIToNotes(`Wiki: ${art.title}`, `${art.url}\n\n${fullTxt.slice(0, 30000)}`);
      };
      const extOpenBtn = mk('button', 'btn gam-mini-btn', '🌐 Open Site ↗') as HTMLButtonElement;
      extOpenBtn.type = 'button';
      extOpenBtn.onclick = () => onOpenUrl(art.url);
      artActs.append(askAboutBtn, saveWikiBtn, extOpenBtn);
      artHdr.append(titleCol, artActs);
      main.appendChild(artHdr);

      const filterInput = mk('input', 'gam-input gam-wiki-filter') as HTMLInputElement;
      filterInput.placeholder = 'Filter sections inside this wiki (e.g. Bosses, Crafting, Plot, Controls)…';
      filterInput.value = gamingState.wikiFilter;
      const sectionsHost = mk('div', 'gam-wiki-sections');

      const drawSections = () => {
        sectionsHost.innerHTML = '';
        const f = gamingState.wikiFilter.trim().toLowerCase();
        const filtered = art.sections
          .map((sec, idx) => ({ sec, idx }))
          .filter(({ sec }) => !f || sec.heading.toLowerCase().includes(f) || sec.content.toLowerCase().includes(f));
        if (!filtered.length) {
          sectionsHost.appendChild(mk('div', 'gam-wiki-sub', `No sections matched "${gamingState.wikiFilter}".`));
          return;
        }
        filtered.forEach(({ sec, idx }) => {
          const block = mk('section', 'gam-wiki-sec');
          block.dataset.wikiSec = String(idx);
          const headingRow = mk('div', 'gam-wiki-sec-hdr');
          headingRow.appendChild(mk(sec.level > 2 ? 'h4' : 'h3', 'gam-wiki-sec-title', sec.heading));
          const askSecBtn = mk('button', 'gam-sec-ask', 'Ask AI') as HTMLButtonElement;
          askSecBtn.type = 'button';
          askSecBtn.onclick = () => void askGamingAI(`In ${art.title}, explain the "${sec.heading}" details thoroughly`, art.title);
          headingRow.appendChild(askSecBtn);
          block.appendChild(headingRow);

          const bodyDiv = mk('div', 'gam-wiki-sec-body');
          sec.content.split(/\n{2,}/).forEach((para) => {
            const trimmed = para.trim();
            if (trimmed) bodyDiv.appendChild(mk('p', 'gam-wiki-p', trimmed));
          });
          block.appendChild(bodyDiv);
          sectionsHost.appendChild(block);
        });
      };

      filterInput.oninput = () => {
        gamingState.wikiFilter = filterInput.value;
        drawSections();
      };
      main.append(filterInput, sectionsHost);
      drawSections();

      if (art.links.length) {
        const relBox = mk('div', 'gam-wiki-related');
        relBox.appendChild(mk('div', 'gam-rail-hdr', 'Related Wiki Pages (Click to Read Full Page)'));
        const relGrid = mk('div', 'gam-rel-grid');
        art.links.slice(0, 18).forEach((lnk) => {
          const b = mk('button', 'gam-quick-btn', lnk.title) as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () =>
            void openWikiFor({
              query: lnk.pageTitle || lnk.title,
              url: lnk.url,
              apiBase: lnk.apiBase,
              pageTitle: lnk.pageTitle,
            });
          relGrid.appendChild(b);
        });
        relBox.appendChild(relGrid);
        main.appendChild(relBox);
      }

      if (art.categories.length) {
        main.appendChild(mk('div', 'gam-wiki-cats', `Categories: ${art.categories.join(' · ')}`));
      }

      reader.append(rail, main);
      wikiWrap.appendChild(reader);
    }

    bodyHost.appendChild(wikiWrap);
  }

  function renderWorkspace(): void {
    tabChatBtn.classList.toggle('active', gamingState.subTab === 'chat');
    tabWikiBtn.classList.toggle('active', gamingState.subTab === 'wiki');
    tabChatBtn.setAttribute('aria-selected', String(gamingState.subTab === 'chat'));
    tabWikiBtn.setAttribute('aria-selected', String(gamingState.subTab === 'wiki'));

    if (gamingState.subTab === 'wiki') renderWikiView();
    else renderChatView();
  }

  tabChatBtn.onclick = () => {
    gamingState.subTab = 'chat';
    persistGamingState();
    renderWorkspace();
  };
  tabWikiBtn.onclick = () => {
    gamingState.subTab = 'wiki';
    persistGamingState();
    renderWorkspace();
  };

  clearBtn.onclick = () => {
    activeStreamAbort?.abort();
    gamingState.turns = [];
    gamingState.activeGame = '';
    persistGamingState();
    renderWorkspace();
    toast('Gaming AI', 'Started a fresh Gaming AI session', '🎮');
  };

  saveNoteBtn.onclick = () => {
    if (gamingState.subTab === 'wiki' && gamingState.wikiArticle) {
      const fullTxt = gamingState.wikiArticle.sections.map((s) => `## ${s.heading}\n${s.content}`).join('\n\n');
      saveAIToNotes(`Gaming Wiki: ${gamingState.wikiArticle.title}`, `${gamingState.wikiArticle.url}\n\n${fullTxt.slice(0, 30000)}`);
      return;
    }
    const content = gamingState.turns
      .filter((t) => t.text)
      .map((t) => `${t.role === 'user' ? 'Player' : 'Gaming AI'}: ${t.text}`)
      .join('\n\n');
    if (!content) {
      toast('Notes', 'Ask a gaming question or open a wiki first', '📝');
      return;
    }
    saveAIToNotes('Gaming AI Guide', content);
  };

  renderWorkspace();
  if (initialQuery.trim()) {
    void askGamingAI(initialQuery.trim());
  }
}

function renderSweepChips(container: HTMLElement, sources: GamingSourceStatusClient[]): void {
  container.innerHTML = '';
  sources.forEach((s) => {
    const cls = s.state === 'done' ? ' done' : s.state === 'pending' ? ' pending' : ' empty';
    const icon = s.state === 'done' ? '✓' : s.state === 'pending' ? '⋯' : '·';
    const text = s.state === 'done' && s.count > 0 ? `${icon} ${s.name} (${s.count})` : `${icon} ${s.name}`;
    container.appendChild(mk('span', `gam-sweep-chip${cls}`, text));
  });
}

function renderDossierCard(
  container: HTMLElement,
  dossier: GamingDossierClient,
  openWiki: (opts: { query?: string; url?: string; apiBase?: string; pageTitle?: string }) => Promise<void>,
  onOpenUrl: (url: string) => void,
  compact = false
): void {
  container.innerHTML = '';
  const card = mk('div', compact ? 'gam-dossier-card compact' : 'gam-dossier-card');
  if (dossier.coverImage) {
    const img = mk('img', 'gam-dossier-img') as HTMLImageElement;
    img.src = dossier.coverImage;
    img.alt = dossier.detectedGame;
    img.referrerPolicy = 'no-referrer';
    card.appendChild(img);
  }
  const info = mk('div', 'gam-dossier-info');
  info.appendChild(mk('div', 'gam-dossier-title', dossier.detectedGame));
  const metaParts = [
    dossier.releaseYear,
    dossier.genre,
    dossier.platforms.length ? dossier.platforms.join(', ') : '',
    dossier.steamPrice,
  ].filter(Boolean);
  if (metaParts.length) {
    info.appendChild(mk('div', 'gam-dossier-meta', metaParts.join(' · ')));
  }
  if (dossier.summary) {
    info.appendChild(mk('div', 'gam-dossier-sum', dossier.summary));
  }

  if (dossier.wikiLinks.length) {
    const linkRow = mk('div', 'gam-dossier-links');
    dossier.wikiLinks.slice(0, 6).forEach((wl) => {
      const btn = mk('button', 'gam-dossier-btn', `📖 ${wl.site}`) as HTMLButtonElement;
      btn.type = 'button';
      btn.title = wl.title;
      btn.onclick = () => {
        if (wl.kind === 'steam' || wl.kind === 'speedrun') {
          onOpenUrl(wl.url);
        } else {
          void openWiki({ query: dossier.detectedGame, url: wl.url, apiBase: wl.apiBase, pageTitle: wl.pageTitle });
        }
      };
      linkRow.appendChild(btn);
    });
    info.appendChild(linkRow);
  }

  card.appendChild(info);
  container.appendChild(card);
}
