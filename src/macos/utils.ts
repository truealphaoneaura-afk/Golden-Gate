const _memStore = new Map<string, unknown>();

export function uid(): string {
  return 'id_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function mk<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  text: string | number | null = null
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch)
  );
}

export function safeUrl(u: unknown): string {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|ddg:\/\/|data:image\/svg\+xml)/i.test(s)) return s;
  return '';
}

export function aicSafeHttpUrl(u: unknown): string {
  const s = String(u || '').trim();
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : '';
}

export function aicHostOf(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function countWordsFast(str: string): number {
  const m = String(str || '').trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function loadLS<T>(key: string, fallback: T): T {
  return _memStore.has(key) ? (_memStore.get(key) as T) : fallback;
}

export function saveLS(key: string, val: unknown): void {
  _memStore.set(key, val);
}

export function copyText(text: string): void {
  const str = String(text || '');
  try {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(str).catch(() => {});
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  } catch {
    // ignore
  }
}

export function toast(title: string, msg = '', icon = '✨'): void {
  const layer = document.getElementById('toast-layer');
  if (!layer) return;
  const el = mk('div', 'toast');
  const body = mk('div');
  const tEl = mk('div', '', title);
  tEl.style.fontWeight = '700';
  const mEl = mk('div', '', msg);
  mEl.style.opacity = '0.8';
  body.append(tEl, mEl);
  const icEl = mk('div', '', icon);
  icEl.style.fontSize = '18px';
  el.append(icEl, body);
  layer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

export function makeFallbackSvgData(label: string, bg = '#1e293b', fg = '#de5833'): string {
  const t = String(label || 'Image').slice(0, 22).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect width="400" height="240" fill="${bg}"/><circle cx="330" cy="46" r="68" fill="${fg}" opacity="0.22"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="20" font-weight="700">${t}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function wmoInfo(code: number): [string, string] {
  const map: Record<number, [string, string]> = {
    0: ['Clear sky', '☀️'], 1: ['Mostly clear', '🌤️'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'],
    45: ['Fog', '🌫️'], 48: ['Rime fog', '🌫️'], 51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'],
    61: ['Light rain', '🌧️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'],
    71: ['Light snow', '🌨️'], 73: ['Snow', '❄️'], 75: ['Heavy snow', '❄️'],
    80: ['Rain showers', '🌦️'], 95: ['Thunderstorm', '⛈️'],
  };
  return map[code] || ['Partly cloudy', '⛅'];
}

export function fmtCompactCount(n: number): string {
  const v = Number(n) || 0;
  if (v >= 1000000) return (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + 'M';
  if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k';
  return String(Math.round(v));
}

export function stripApiSnippet(html: string): string {
  return String(html || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = parseInt(n, 10);
      return Number.isFinite(code) && code > 31 && code < 127 ? String.fromCharCode(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function appendInlineFormat(parent: HTMLElement, text: string): void {
  const src = String(text || '');
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) parent.appendChild(document.createTextNode(src.slice(last, m.index)));
    const tok = m[0];
    if (tok.startsWith('**')) parent.appendChild(mk('strong', '', tok.slice(2, -2)));
    else if (tok.startsWith('`')) parent.appendChild(mk('code', '', tok.slice(1, -1)));
    else if (tok.startsWith('*')) parent.appendChild(mk('em', '', tok.slice(1, -1)));
    else if (tok.startsWith('[')) {
      const lm = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (lm) {
        const a = mk('a', '', lm[1]);
        a.href = lm[2];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.style.color = '#60a5fa';
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(tok));
      }
    }
    last = re.lastIndex;
  }
  if (last < src.length) parent.appendChild(document.createTextNode(src.slice(last)));
}

let _activeGameFs: {
  stage: HTMLElement;
  cleanup: () => void;
} | null = null;

export function exitGameFullscreen(): void {
  if (!_activeGameFs) return;
  const cur = _activeGameFs;
  _activeGameFs = null;
  cur.cleanup();
}

function tryRequestNativeFullscreen(el: HTMLElement): void {
  try {
    if (!document.fullscreenElement && typeof el.requestFullscreen === 'function') {
      const p = el.requestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // ignore if iframe policy disallows native fullscreen
  }
}

function tryExitNativeFullscreen(): void {
  try {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function enterGameFullscreen({
  content,
  onExit,
  listenFrameEsc = null,
}: {
  content: HTMLElement;
  onExit?: () => void;
  listenFrameEsc?: HTMLIFrameElement | null;
}): () => void {
  if (_activeGameFs) exitGameFullscreen();

  const stage = document.createElement('div');
  stage.id = 'game-fullscreen-stage';

  const exitBtn = mk('button', 'game-fs-exit', '✕ Exit');
  exitBtn.type = 'button';
  exitBtn.title = 'Exit Full Screen (Esc)';
  exitBtn.setAttribute('aria-label', 'Exit full screen');

  stage.append(exitBtn, content);
  document.body.classList.add('game-fullscreen-active');
  document.body.appendChild(stage);
  tryRequestNativeFullscreen(stage);

  let closed = false;
  const teardown = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('message', onMsg);
    document.removeEventListener('fullscreenchange', onFsChange);
    document.body.classList.remove('game-fullscreen-active');
    tryExitNativeFullscreen();
    onExit?.();
    stage.remove();
    if (_activeGameFs?.stage === stage) _activeGameFs = null;
  };

  const onFsChange = () => {
    // Keep overlay open unless user pressed Escape or clicked Exit
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      exitGameFullscreen();
    }
  };

  const onMsg = (e: MessageEvent) => {
    if (e.data && e.data.type === 'gg27-game-fs-exit') {
      if (!listenFrameEsc || e.source === listenFrameEsc.contentWindow) {
        exitGameFullscreen();
      }
    }
  };

  exitBtn.onclick = () => exitGameFullscreen();
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('message', onMsg);
  document.addEventListener('fullscreenchange', onFsChange);

  _activeGameFs = { stage, cleanup: teardown };
  return teardown;
}

export function injectGameRuntimeGuard(html: string): string {
  const closeTag = '<' + '/script>';
  const guard = `<script>(function(){var shown=false;function show(msg){if(shown)return;shown=true;var b=document.createElement('div');b.style.cssText='position:fixed;left:10px;right:10px;bottom:10px;z-index:99999;padding:8px 12px;border-radius:10px;background:rgba(127,29,29,0.94);border:1px solid rgba(248,113,113,0.8);color:#fee2e2;font:600 12px/1.4 system-ui,sans-serif;display:flex;justify-content:space-between;align-items:center;gap:10px;';var t=document.createElement('span');t.textContent='Runtime error: '+String(msg||'Script failed').slice(0,220);var x=document.createElement('button');x.textContent='×';x.style.cssText='background:none;border:0;color:#fff;font-size:16px;cursor:pointer;padding:0 4px;';x.onclick=function(){b.remove();};b.appendChild(t);b.appendChild(x);if(document.body)document.body.appendChild(b);else document.documentElement.appendChild(b);}window.addEventListener('error',function(e){if(e&&e.message)show(e.message+(e.lineno?' (line '+e.lineno+')':''));});window.addEventListener('unhandledrejection',function(e){var r=e&&e.reason;show(r&&r.message?r.message:String(r||'Unhandled promise rejection'));});})();${closeTag}`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}${guard}`);
  }
  return guard + html;
}

export function injectEscBridgeToHtml(html: string): string {
  const closeTag = '<' + '/script>';
  const bridge = `<script>(function(){window.addEventListener('keydown',function(e){if(e.key==='Escape'){try{window.parent.postMessage({type:'gg27-game-fs-exit'},'*');}catch(_){}}},true);})();${closeTag}`;
  const guarded = injectGameRuntimeGuard(html);
  if (/<\/body>/i.test(guarded)) {
    return guarded.replace(/<\/body>/i, `${bridge}</body>`);
  }
  return guarded + bridge;
}

export function renderSafeMarkdown(md: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const lines = String(md || '').split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line.trim())) {
      const lang = line.trim().slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      const codeText = codeLines.join('\n');
      const wrap = mk('div', 'ddg-code-wrap');
      const hdr = mk('div', 'ddg-code-hdr');
      hdr.appendChild(mk('span', 'ddg-code-lang', (lang || 'code').toUpperCase()));

      const btns = mk('div', 'ddg-code-btns');
      const copyBtn = mk('button', 'ddg-code-btn', '📋 Copy');
      copyBtn.type = 'button';
      copyBtn.onclick = () => {
        copyText(codeText);
        toast('Copied', 'Code copied to clipboard', '📋');
        copyBtn.textContent = '✓ Copied';
        setTimeout(() => {
          copyBtn.textContent = '📋 Copy';
        }, 1400);
      };
      btns.appendChild(copyBtn);

      const looksHtml = lang === 'html' || lang === 'htm' || lang === 'svg' || (!lang && /<(?:html|div|canvas|style|script)\b/i.test(codeText));
      const looksJs = lang === 'js' || lang === 'javascript';
      let previewFrame: HTMLIFrameElement | null = null;

      if (looksHtml || looksJs) {
        const runLabel = looksHtml ? '▶ Preview' : '▶ Run JS';
        const runBtn = mk('button', 'ddg-code-btn run', runLabel);
        runBtn.type = 'button';
        runBtn.onclick = () => {
          if (previewFrame) {
            previewFrame.remove();
            previewFrame = null;
            runBtn.textContent = runLabel;
            return;
          }
          previewFrame = document.createElement('iframe');
          previewFrame.className = 'ddg-code-preview' + (looksJs ? ' js' : '');
          previewFrame.setAttribute('sandbox', 'allow-scripts');
          if (looksHtml) {
            previewFrame.srcdoc = injectGameRuntimeGuard(codeText);
          } else {
            const safeJs = codeText.replace(/<\/script>/gi, '<\\/script>');
            previewFrame.srcdoc = `<!DOCTYPE html><html><body style="margin:0;padding:10px;background:#090d16;color:#e2e8f0;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;"><div id="out"></div><script>(function(){const out=document.getElementById('out');const write=(k,args)=>{const d=document.createElement('div');if(k==='err')d.style.color='#fca5a5';d.textContent=args.map(a=>{try{return typeof a==='object'?JSON.stringify(a):String(a);}catch{return String(a);}}).join(' ');out.appendChild(d);};console.log=(...a)=>write('log',a);console.info=(...a)=>write('log',a);console.warn=(...a)=>write('log',a);console.error=(...a)=>write('err',a);try{${safeJs}\nif(!out.childNodes.length){write('log',['(Executed with no console output)']);}}catch(e){write('err',['Error:',e&&e.message?e.message:String(e)]);}})();<\\/script></body></html>`;
          }
          wrap.appendChild(previewFrame);
          runBtn.textContent = '✕ Close';
        };
        btns.appendChild(runBtn);

        if (looksHtml) {
          const fsBtn = mk('button', 'ddg-code-btn fs', '⛶ Full Screen');
          fsBtn.type = 'button';
          fsBtn.title = 'Play or run on the entire screen';
          fsBtn.onclick = () => {
            const fsFrame = document.createElement('iframe');
            fsFrame.className = 'game-fs-iframe';
            fsFrame.setAttribute('sandbox', 'allow-scripts');
            fsFrame.srcdoc = injectEscBridgeToHtml(codeText);
            enterGameFullscreen({
              content: fsFrame,
              listenFrameEsc: fsFrame,
            });
            setTimeout(() => fsFrame.focus(), 40);
          };
          btns.appendChild(fsBtn);

          const updBtn = mk('button', 'ddg-code-btn upd', '🔧 Update');
          updBtn.type = 'button';
          updBtn.title = 'Modify, add features, or upgrade graphics on this game';
          let updBar: HTMLElement | null = null;
          updBtn.onclick = () => {
            if (updBar) {
              const show = updBar.style.display === 'none';
              updBar.style.display = show ? 'flex' : 'none';
              if (show) updBar.querySelector<HTMLInputElement>('input')?.focus();
              return;
            }
            updBar = mk('div', 'ddg-code-upd-bar');
            const chips = mk('div', 'ddg-code-upd-chips');
            const submitUpdate = (text: string) => {
              const p = text.trim();
              if (!p) return;
              updBar!.style.display = 'none';
              wrap.dispatchEvent(
                new CustomEvent('ddg-code-update', {
                  bubbles: true,
                  detail: { prompt: p, code: codeText },
                })
              );
            };
            [
              ['✨ Better Graphics', 'Upgrade the graphics, polish visuals, and add particle effects'],
              ['💀 Look Bad', 'Make the graphics look bad and barebones with flat boxes'],
              ['⚡ Faster', 'Make the game faster and more responsive'],
              ['👾 Add Enemies', 'Add more enemies or obstacles and increase difficulty'],
              ['🔊 Add Sound', 'Add retro WebAudio sound effects with a mute toggle'],
            ].forEach(([lbl, promptVal]) => {
              const cb = mk('button', 'ddg-code-upd-chip', lbl);
              cb.type = 'button';
              cb.onclick = () => submitUpdate(promptVal);
              chips.appendChild(cb);
            });
            const row = mk('div', 'ddg-code-upd-row');
            const uIn = document.createElement('input');
            uIn.type = 'text';
            uIn.placeholder = 'Update this game (e.g. "add double jump", "make boss fight")…';
            const go = mk('button', 'ddg-code-btn upd', 'Apply');
            go.type = 'button';
            go.onclick = () => submitUpdate(uIn.value);
            uIn.onkeydown = (ev) => {
              if (ev.key === 'Enter') submitUpdate(uIn.value);
            };
            row.append(uIn, go);
            updBar.append(chips, row);
            hdr.after(updBar);
            uIn.focus();
          };
          btns.appendChild(updBtn);
        }
      }

      hdr.appendChild(btns);
      const pre = mk('pre');
      const code = mk('code', '', codeText);
      pre.appendChild(code);
      wrap.append(hdr, pre);
      frag.appendChild(wrap);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const hm = line.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const h = mk(hm[1].length <= 2 ? 'h3' : 'h4');
      appendInlineFormat(h, hm[2]);
      frag.appendChild(h);
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const bq = mk('blockquote');
      appendInlineFormat(bq, line.replace(/^>\s?/, ''));
      frag.appendChild(bq);
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const ul = mk('ul');
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        const li = mk('li');
        appendInlineFormat(li, lines[i].replace(/^[-*]\s+/, ''));
        ul.appendChild(li);
        i++;
      }
      frag.appendChild(ul);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const ol = mk('ol');
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        const li = mk('li');
        appendInlineFormat(li, lines[i].replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i++;
      }
      frag.appendChild(ol);
      continue;
    }
    const p = mk('p');
    appendInlineFormat(p, line);
    frag.appendChild(p);
    i++;
  }
  return frag;
}
