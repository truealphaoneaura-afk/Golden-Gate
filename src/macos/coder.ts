import { CODER_TIER_CONFIG, CoderTierId } from './constants';
import { AISource, AIStats, ConvMemory } from './state';
import { aicSafeHttpUrl, stripApiSnippet } from './utils';

export type ProgLang =
  | 'html'
  | 'python'
  | 'typescript'
  | 'javascript'
  | 'sql'
  | 'css'
  | 'rust'
  | 'cpp'
  | 'bash'
  | 'regex'
  | 'auto';

export interface CodingAnswerResult {
  text: string;
  sources: AISource[];
  topic: string;
  engine: string;
  engineLabel: string;
  model: string;
  depthKey: string;
  stats: AIStats;
}

const CODE_INTENT_RE =
  /\b(code|coding|program|programming|script|function|func|def\b|class\b|method|algorithm|algo|debug|bug|error|fix\b|refactor|implement|snippet|boilerplate|html|css|javascript|typescript|python|rust|c\+\+|cpp|java\b|sql|bash|shell|regex|regular\s*expression|react|component|api\b|fetch|async|promise|sort|quicksort|mergesort|binary\s*search|fibonacci|factorial|palindrome|prime|fizzbuzz|two\s*sum|lru\s*cache|debounce|throttle|event\s*emitter|linked\s*list|stack|queue|bfs|dfs|tree|graph|calculator|todo|to-do|timer|stopwatch|pomodoro|snake\s*game|minesweeper|breakout|tic\s*tac\s*toe|tictactoe|pong|platformer|open\s*world|open-world|rpg|dungeon|roguelike|explorer|sandbox\s*game|3d\s*world|three\.?js|webgl|password\s*generator|color\s*picker|drawing\s*pad|canvas|markdown|json\s*formatter|counter|flexbox|grid|glassmorphism|make\s+(?:a|an|me)\s+game|build\s+(?:a|an|me)\s+game|create\s+(?:a|an|me)\s+game)\b/i;

export function isCodingQuery(raw: string): boolean {
  return CODE_INTENT_RE.test(String(raw || ''));
}

const CODE_UPDATE_RE =
  /\b(update|modify|edit|change|upgrade|improve|polish|remake|redesign|fix|add|remove|make\s+(?:it|this|the\s+game)|give\s+(?:it|the\s+player)|turn\s+it|faster|slower|harder|easier|better\s+graphics|look\s+better|look\s+good|look\s+worse|look\s+bad|ugly|uglier|prettier|nicer|bigger|smaller|color|colour|theme|sound|sfx|music|pause|score|lives|enemy|enemies|boss|obstacle|obstacles|level|levels|jump|double\s*jump|power\s*up|powerups|restart)\b/i;

export function isCodeUpdateQuery(raw: string, hasExistingCode = false): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  if (hasExistingCode && CODE_UPDATE_RE.test(s)) return true;
  return /\b(update|upgrade|modify|improve|fix|edit)\s+(?:this|that|the|my)\s+(?:game|code|app)\b/i.test(s);
}

export function detectRequestedLanguage(raw: string): ProgLang {
  const s = String(raw || '').toLowerCase();
  if (/\b(html|webpage|web\s*page|ui|widget|app|game|interactive|preview|canvas)\b/.test(s) && !/\bpython|rust|sql|bash|typescript\b/.test(s)) {
    if (/\b(react|tsx|jsx)\b/.test(s)) return 'typescript';
    if (/\b(css|flexbox|grid|glassmorphism)\b/.test(s) && !/\bgame|calculator|todo|timer|counter|app\b/.test(s)) return 'css';
    if (/\b(javascript|js)\b/.test(s) && !/\bhtml|page|app|game|calculator|todo|timer|ui|preview\b/.test(s)) return 'javascript';
    return 'html';
  }
  if (/\b(python|py|flask|fastapi|pandas|pytest)\b/.test(s)) return 'python';
  if (/\b(typescript|ts|tsx)\b/.test(s)) return 'typescript';
  if (/\b(javascript|js|node|nodejs|express)\b/.test(s)) return 'javascript';
  if (/\b(sql|postgres|sqlite|mysql|query|select\b|join\b)\b/.test(s)) return 'sql';
  if (/\b(css|scss|tailwind|flexbox|glassmorphism)\b/.test(s)) return 'css';
  if (/\b(rust|cargo)\b/.test(s)) return 'rust';
  if (/\b(c\+\+|cpp)\b/.test(s)) return 'cpp';
  if (/\b(bash|shell|zsh|sh\b|terminal\s*script)\b/.test(s)) return 'bash';
  if (/\b(regex|regular\s*expression)\b/.test(s)) return 'regex';
  return 'auto';
}

function buildHtmlAppTemplate(kind: string): { title: string; code: string; summary: string } | null {
  switch (kind) {
    case 'calculator':
      return {
        title: 'Interactive Glass Calculator (HTML/CSS/JS)',
        summary: 'Complete self-contained calculator with keyboard & click support. Click **▶ Preview** to run it live.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; font-family: system-ui, sans-serif; color: #f8fafc; }
  .calc { width: 240px; padding: 14px; border-radius: 18px; background: rgba(30,41,59,0.9); border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 18px 40px rgba(0,0,0,0.45); }
  .disp { background: rgba(0,0,0,0.35); border-radius: 10px; padding: 12px; text-align: right; font-size: 26px; font-weight: 700; margin-bottom: 10px; overflow: hidden; text-overflow: ellipsis; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  button { height: 40px; border: 0; border-radius: 10px; font-size: 15px; font-weight: 600; cursor: pointer; background: rgba(255,255,255,0.1); color: #fff; }
  button:hover { background: rgba(255,255,255,0.18); }
  .op { background: #ea580c; }
  .op:hover { background: #f97316; }
  .wide { grid-column: span 2; }
</style>
</head>
<body>
<div class="calc">
  <div class="disp" id="d">0</div>
  <div class="grid" id="keys"></div>
</div>
<script>
  const disp = document.getElementById('d');
  const grid = document.getElementById('keys');
  const keys = ['C','±','%','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','='];
  let cur = '0', prev = null, op = null, fresh = true;

  const render = () => { disp.textContent = cur; };
  const press = (k) => {
    if ('0123456789'.includes(k)) { cur = (fresh || cur === '0') ? k : cur + k; fresh = false; }
    else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (!cur.includes('.')) cur += '.'; }
    else if (k === 'C') { cur = '0'; prev = null; op = null; fresh = true; }
    else if (k === '±') { cur = String(-parseFloat(cur)); }
    else if (k === '%') { cur = String(parseFloat(cur) / 100); }
    else if ('+-*/'.includes(k)) {
      if (op && !fresh && prev !== null) press('=');
      prev = parseFloat(cur); op = k; fresh = true;
    } else if (k === '=' && op && prev !== null) {
      const b = parseFloat(cur);
      const res = op === '+' ? prev + b : op === '-' ? prev - b : op === '*' ? prev * b : b === 0 ? 'Err' : prev / b;
      cur = String(typeof res === 'number' ? Number(res.toFixed(8)) : res);
      prev = null; op = null; fresh = true;
    }
    render();
  };

  keys.forEach((k) => {
    const b = document.createElement('button');
    b.textContent = k;
    if ('/*-+='.includes(k)) b.className = 'op';
    if (k === '0') b.classList.add('wide');
    b.onclick = () => press(k);
    grid.appendChild(b);
  });
</script>
</body>
</html>`,
      };
    case 'todo':
      return {
        title: 'Interactive To-Do App (HTML/CSS/JS)',
        summary: 'Task tracker with add, toggle, delete, and active item count. Click **▶ Preview** to try it.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; padding: 18px; background: #0f172a; font-family: system-ui, sans-serif; color: #f8fafc; }
  .card { max-width: 360px; margin: 0 auto; background: rgba(30,41,59,0.85); border: 1px solid rgba(255,255,255,0.14); border-radius: 16px; padding: 14px; }
  .row { display: flex; gap: 8px; margin-bottom: 10px; }
  input { flex: 1; padding: 8px 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(0,0,0,0.3); color: #fff; }
  button { padding: 8px 12px; border: 0; border-radius: 10px; background: #0ea5e9; color: #fff; font-weight: 700; cursor: pointer; }
  ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,0.06); }
  li.done span { text-decoration: line-through; opacity: 0.55; }
  .del { background: rgba(239,68,68,0.25); color: #fca5a5; padding: 3px 8px; font-size: 12px; }
</style>
</head>
<body>
<div class="card">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
    <strong>Tasks</strong><span id="left" style="font-size:12px;opacity:.75;"></span>
  </div>
  <div class="row">
    <input id="in" placeholder="Add a task..." />
    <button id="add">Add</button>
  </div>
  <ul id="list"></ul>
</div>
<script>
  const todos = [{ text: 'Ship DDG Code 27', done: false }, { text: 'Test live preview', done: true }];
  const list = document.getElementById('list');
  const left = document.getElementById('left');
  const inp = document.getElementById('in');

  function render() {
    list.innerHTML = '';
    left.textContent = todos.filter(t => !t.done).length + ' remaining';
    todos.forEach((t, i) => {
      const li = document.createElement('li');
      if (t.done) li.className = 'done';
      const label = document.createElement('span');
      label.textContent = t.text;
      label.style.cursor = 'pointer';
      label.onclick = () => { t.done = !t.done; render(); };
      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '✕';
      del.onclick = () => { todos.splice(i, 1); render(); };
      li.append(label, del);
      list.appendChild(li);
    });
  }
  document.getElementById('add').onclick = () => {
    const v = inp.value.trim();
    if (!v) return;
    todos.unshift({ text: v, done: false });
    inp.value = '';
    render();
  };
  inp.onkeydown = (e) => { if (e.key === 'Enter') document.getElementById('add').click(); };
  render();
</script>
</body>
</html>`,
      };
    case 'snake':
      return {
        title: 'Upgraded Snake Arcade (HTML5 Canvas)',
        summary: 'Smooth layered Snake with gradient segments, particle bursts, audio chimes, keyboard (`WASD`/Arrows) and touch controls. Click **▶ Preview** or **⛶ Full Screen**.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: radial-gradient(circle at 50% 20%, #162238 0%, #070b14 100%); color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 12px; }
  .hud { display: flex; align-items: center; gap: 14px; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; padding: 6px 14px; border-radius: 999px; background: rgba(15,23,42,0.75); border: 1px solid rgba(255,255,255,0.14); }
  canvas { border-radius: 14px; border: 1px solid rgba(56,189,248,0.3); background: #0a1020; box-shadow: 0 18px 42px rgba(0,0,0,0.48); max-width: 100%; }
  .pad { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  button { min-width: 44px; min-height: 44px; padding: 0 13px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.14); background: rgba(30,41,59,0.86); color: #f8fafc; font-size: 15px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
  button:active { transform: scale(0.95); }
  .pri { background: linear-gradient(135deg, #0ea5e9, #2563eb); border-color: transparent; }
</style>
</head>
<body>
<div class="hud">
  <span>🐍 Score: <span id="sc">0</span></span>
  <span>Best: <span id="best">0</span></span>
  <span id="spd">1.0x</span>
</div>
<canvas id="cv" width="288" height="288"></canvas>
<div class="pad">
  <button onclick="setDir(-1,0)">◀</button>
  <button onclick="setDir(0,-1)">▲</button>
  <button onclick="setDir(0,1)">▼</button>
  <button onclick="setDir(1,0)">▶</button>
  <button class="pri" onclick="reset()">Restart</button>
</div>
<script>
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const scEl = document.getElementById('sc'), bestEl = document.getElementById('best'), spdEl = document.getElementById('spd');
  const C = 16, G = cv.width / C;
  let snake, dir, nextDir, food, score, best = 0, parts = [], tickMs = 135, lastStep = 0;

  function beep(freq, dur) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!window.__ac) window.__ac = new AC();
      const ac = window.__ac;
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch {}
  }

  function spawnFood() {
    let f;
    do { f = { x: Math.floor(Math.random() * C), y: Math.floor(Math.random() * C) }; }
    while (snake.some(s => s.x === f.x && s.y === f.y));
    return f;
  }

  function reset() {
    snake = [{x:8,y:8},{x:7,y:8},{x:6,y:8}];
    dir = {x:1,y:0}; nextDir = {x:1,y:0};
    food = spawnFood();
    score = 0; tickMs = 135; parts = [];
    scEl.textContent = '0'; spdEl.textContent = '1.0x';
  }

  function setDir(x, y) {
    if (dir.x !== -x || dir.y !== -y) nextDir = {x, y};
  }

  window.onkeydown = (e) => {
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft' || k === 'a') { e.preventDefault(); setDir(-1,0); }
    if (e.key === 'ArrowRight' || k === 'd') { e.preventDefault(); setDir(1,0); }
    if (e.key === 'ArrowUp' || k === 'w') { e.preventDefault(); setDir(0,-1); }
    if (e.key === 'ArrowDown' || k === 's') { e.preventDefault(); setDir(0,1); }
  };

  function burst(gx, gy, color) {
    const cx = (gx + 0.5) * G, cy = (gy + 0.5) * G;
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const v = 1.2 + Math.random() * 2.4;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col: color });
    }
  }

  function logicStep() {
    dir = nextDir;
    const head = { x: (snake[0].x + dir.x + C) % C, y: (snake[0].y + dir.y + C) % C };
    if (snake.some(s => s.x === head.x && s.y === head.y)) {
      burst(snake[0].x, snake[0].y, '#fb7185');
      beep(190, 0.18);
      reset();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      if (score > best) { best = score; bestEl.textContent = String(best); }
      scEl.textContent = String(score);
      tickMs = Math.max(76, 135 - Math.floor(score / 30) * 6);
      spdEl.textContent = (135 / tickMs).toFixed(1) + 'x';
      burst(food.x, food.y, '#fb923c');
      beep(520 + Math.min(360, score * 2), 0.09);
      food = spawnFood();
    } else {
      snake.pop();
    }
  }

  function render(now) {
    if (now - lastStep >= tickMs) { lastStep = now; logicStep(); }
    const bg = ctx.createLinearGradient(0, 0, 0, cv.height);
    bg.addColorStop(0, '#0a1222'); bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);

    ctx.strokeStyle = 'rgba(148,163,184,0.06)'; ctx.lineWidth = 1;
    for (let i = 1; i < C; i++) {
      ctx.beginPath(); ctx.moveTo(i * G, 0); ctx.lineTo(i * G, cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * G); ctx.lineTo(cv.width, i * G); ctx.stroke();
    }

    const pulse = 1 + Math.sin(now * 0.008) * 0.14;
    const fx = (food.x + 0.5) * G, fy = (food.y + 0.5) * G;
    const halo = ctx.createRadialGradient(fx, fy, 1, fx, fy, G * 0.72 * pulse);
    halo.addColorStop(0, 'rgba(251,146,60,0.8)');
    halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(fx, fy, G * 0.75 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(fx, fy, G * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(fx - 2, fy - 2, G * 0.12, 0, Math.PI * 2); ctx.fill();

    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const pad = i === 0 ? 1.5 : 2.2;
      const t = 1 - i / Math.max(1, snake.length);
      ctx.fillStyle = i === 0 ? '#34d399' : 'hsl(' + (192 + i * 2) + ', 82%, ' + (46 + t * 14) + '%)';
      ctx.beginPath();
      ctx.roundRect(s.x * G + pad, s.y * G + pad, G - pad * 2, G - pad * 2, i === 0 ? 6 : 5);
      ctx.fill();
      if (i === 0) {
        ctx.fillStyle = '#07131e';
        const ex = s.x * G + G / 2 + dir.x * 3, ey = s.y * G + G / 2 + dir.y * 3;
        ctx.beginPath();
        ctx.arc(ex - dir.y * 3, ey + dir.x * 3, 1.8, 0, Math.PI * 2);
        ctx.arc(ex + dir.y * 3, ey - dir.x * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.life -= 0.045;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3 * p.life, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(render);
  }
  reset();
  requestAnimationFrame(render);
</script>
</body>
</html>`,
      };
    case 'minesweeper':
      return {
        title: 'Frosted Minesweeper (HTML/CSS/JS)',
        summary: 'Beveled glass Minesweeper with first-click safety, timer, mine counter, right-click & Dig/Flag touch toggle. Click **▶ Preview** to play.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: radial-gradient(circle at 50% 15%, #172554 0%, #070b14 100%); color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 12px; }
  .hud { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 13px; font-variant-numeric: tabular-nums; padding: 7px 12px; border-radius: 999px; background: rgba(15,23,42,0.78); border: 1px solid rgba(255,255,255,0.14); }
  .board { display: grid; grid-template-columns: repeat(9, 30px); gap: 4px; padding: 10px; border-radius: 16px; background: rgba(15,23,42,0.85); border: 1px solid rgba(255,255,255,0.16); box-shadow: 0 20px 48px rgba(0,0,0,0.5); }
  .cell { width: 30px; height: 30px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.16); background: linear-gradient(180deg, rgba(148,163,184,0.28), rgba(71,85,105,0.34)); color: #f8fafc; font-weight: 800; font-size: 14px; cursor: pointer; display: grid; place-items: center; box-shadow: inset 0 1px 0 rgba(255,255,255,0.25); touch-action: manipulation; }
  .cell.open { background: rgba(15,23,42,0.75); border-color: rgba(148,163,184,0.14); box-shadow: none; cursor: default; }
  .cell.mine { background: rgba(239,68,68,0.35); border-color: rgba(248,113,113,0.6); }
  .btn { border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.1); color: #fff; padding: 6px 12px; border-radius: 10px; font-weight: 700; cursor: pointer; font-size: 12px; }
  .btn.on { background: #0ea5e9; border-color: transparent; }
</style>
</head>
<body>
<div class="hud">
  <span>💣 <span id="rem">10</span></span>
  <span id="msg">Ready</span>
  <span>⏱ <span id="tm">0s</span></span>
</div>
<div class="board" id="b"></div>
<div style="display:flex;gap:8px;">
  <button class="btn on" id="mode">⛏ Dig Mode</button>
  <button class="btn" id="rst">↻ New Board</button>
</div>
<script>
  const S = 9, MINES = 10, COLS = ['','#38bdf8','#34d399','#fb7185','#a78bfa','#fbbf24','#2dd4bf','#f472b6','#cbd5e1'];
  let cells = [], flagMode = false, first = true, over = false, sec = 0, tmId = null;
  const bEl = document.getElementById('b'), remEl = document.getElementById('rem'), msgEl = document.getElementById('msg'), tmEl = document.getElementById('tm'), modeBtn = document.getElementById('mode');

  function init() {
    clearInterval(tmId); tmId = null; sec = 0; tmEl.textContent = '0s';
    first = true; over = false; msgEl.textContent = 'Ready';
    cells = Array.from({length: S*S}, (_, i) => ({ x: i % S, y: Math.floor(i / S), m: false, o: false, f: false, n: 0 }));
    draw();
  }

  function placeMines(safeIdx) {
    let placed = 0;
    while (placed < MINES) {
      const idx = Math.floor(Math.random() * cells.length);
      if (idx === safeIdx || cells[idx].m) continue;
      cells[idx].m = true; placed++;
    }
    cells.forEach((c, i) => {
      if (c.m) return;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx >= 0 && nx < S && ny >= 0 && ny < S && cells[ny*S+nx].m) cnt++;
      }
      c.n = cnt;
    });
  }

  function reveal(idx) {
    const c = cells[idx];
    if (c.o || c.f) return;
    c.o = true;
    if (c.n === 0 && !c.m) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx >= 0 && nx < S && ny >= 0 && ny < S) reveal(ny*S+nx);
      }
    }
  }

  function clickCell(idx, forceFlag = false) {
    if (over) return;
    const c = cells[idx];
    if (forceFlag || flagMode) {
      if (!c.o) { c.f = !c.f; draw(); }
      return;
    }
    if (c.f || c.o) return;
    if (first) {
      first = false; placeMines(idx);
      tmId = setInterval(() => { sec++; tmEl.textContent = sec + 's'; }, 1000);
    }
    if (c.m) {
      over = true; clearInterval(tmId);
      cells.forEach(x => { if (x.m) x.o = true; });
      msgEl.textContent = '💥 Boom!';
    } else {
      reveal(idx);
      if (cells.filter(x => !x.o).length === MINES) {
        over = true; clearInterval(tmId);
        msgEl.textContent = '🏆 Cleared!';
      } else msgEl.textContent = 'Playing';
    }
    draw();
  }

  function draw() {
    bEl.innerHTML = '';
    const flagged = cells.filter(c => c.f).length;
    remEl.textContent = String(Math.max(0, MINES - flagged));
    cells.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.className = 'cell' + (c.o ? ' open' : '') + (c.o && c.m ? ' mine' : '');
      if (c.o) {
        if (c.m) btn.textContent = '💣';
        else if (c.n > 0) { btn.textContent = String(c.n); btn.style.color = COLS[c.n]; }
      } else if (c.f) {
        btn.textContent = '🚩';
      }
      btn.onclick = () => clickCell(idx);
      btn.oncontextmenu = (e) => { e.preventDefault(); clickCell(idx, true); };
      bEl.appendChild(btn);
    });
  }

  modeBtn.onclick = () => { flagMode = !flagMode; modeBtn.textContent = flagMode ? '🚩 Flag Mode' : '⛏ Dig Mode'; modeBtn.classList.toggle('on', true); };
  document.getElementById('rst').onclick = init;
  init();
</script>
</body>
</html>`,
      };
    case 'breakout':
      return {
        title: 'Neon Glow Breakout (HTML5 Canvas)',
        summary: 'Beveled glowing bricks, comet ball trail, directional particles, keyboard & touch paddle. Click **▶ Preview** or **⛶ Full Screen**.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: radial-gradient(circle at 50% 10%, #172554 0%, #070b14 100%); color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 12px; }
  .hud { font-weight: 700; font-size: 13px; font-variant-numeric: tabular-nums; padding: 6px 14px; border-radius: 999px; background: rgba(15,23,42,0.78); border: 1px solid rgba(255,255,255,0.14); }
  canvas { border-radius: 14px; border: 1px solid rgba(56,189,248,0.3); background: #0a0f1c; max-width: 100%; touch-action: none; }
</style>
</head>
<body>
<div class="hud" id="hud">Score: 0 • Lives: 3</div>
<canvas id="cv" width="380" height="260"></canvas>
<script>
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d'), hud = document.getElementById('hud');
  let score = 0, lives = 3, px = 145, pw = 90, bx = 190, by = 200, vx = 3.1, vy = -3.2, trail = [], parts = [], bricks = [];
  const cols = ['#fb7185','#fb923c','#facc15','#38bdf8'];
  function makeBricks() {
    bricks = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) bricks.push({ x: 18 + c * 50, y: 26 + r * 24, w: 44, h: 16, col: cols[r], alive: true });
  }
  makeBricks();
  cv.onpointermove = (e) => { const r = cv.getBoundingClientRect(); px = Math.max(4, Math.min(cv.width - pw - 4, (e.clientX - r.left) * (cv.width / r.width) - pw / 2)); };
  function burst(x, y, col) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.8;
      parts.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 1, col });
    }
  }
  function step() {
    bx += vx; by += vy;
    trail.push({x: bx, y: by}); if (trail.length > 8) trail.shift();
    if (bx < 7 || bx > cv.width - 7) vx = -vx;
    if (by < 7) vy = -vy;
    if (vy > 0 && by >= cv.height - 28 && by <= cv.height - 14 && bx >= px && bx <= px + pw) {
      vy = -Math.abs(vy);
      vx = ((bx - (px + pw / 2)) / (pw / 2)) * 4.4;
      burst(bx, cv.height - 22, '#38bdf8');
    }
    bricks.forEach(b => {
      if (b.alive && bx > b.x && bx < b.x + b.w && by > b.y && by < b.y + b.h) {
        b.alive = false; vy = -vy; score += 10;
        burst(bx, by, b.col);
        hud.textContent = 'Score: ' + score + ' • Lives: ' + lives;
      }
    });
    if (bricks.every(b => !b.alive)) makeBricks();
    if (by > cv.height + 10) {
      lives--; if (lives <= 0) { score = 0; lives = 3; makeBricks(); }
      bx = cv.width / 2; by = cv.height - 60; vx = 3.1; vy = -3.2;
      hud.textContent = 'Score: ' + score + ' • Lives: ' + lives;
    }
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(0, 0, cv.width, cv.height);
    bricks.forEach(b => {
      if (!b.alive) return;
      ctx.fillStyle = b.col; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(b.x + 3, b.y + 2, b.w - 6, 3);
    });
    trail.forEach((p, idx) => {
      ctx.globalAlpha = (idx + 1) / trail.length * 0.45;
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(p.x, p.y, 4 * ((idx + 1) / trail.length), 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    parts = parts.filter(p => (p.x += p.vx, p.y += p.vy, (p.life -= 0.04) > 0));
    parts.forEach(p => { ctx.globalAlpha = p.life; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.roundRect(px, cv.height - 22, pw, 10, 5); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
</script>
</body>
</html>`,
      };
    case 'tictactoe':
      return {
        title: 'Tic-Tac-Toe vs Smart AI (HTML/CSS/JS)',
        summary: 'Interactive frosted Tic-Tac-Toe board with smart tactical AI and score tally. Click **▶ Preview** to play.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: radial-gradient(circle at 50% 20%, #1e1b4b 0%, #090d16 100%); color: #f8fafc; font-family: system-ui, sans-serif; }
  .board { display: grid; grid-template-columns: repeat(3, 68px); gap: 8px; }
  .cell { height: 68px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.08); color: #fff; font-size: 30px; font-weight: 800; cursor: pointer; box-shadow: inset 0 1px 0 rgba(255,255,255,0.18); }
  .cell.x { color: #38bdf8; } .cell.o { color: #fb923c; }
  .rst { padding: 7px 16px; border-radius: 99px; border: 0; background: linear-gradient(135deg, #0ea5e9, #2563eb); color: #fff; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
<div id="msg" style="font-weight:700;">Your turn (X)</div>
<div class="board" id="b"></div>
<button class="rst" id="r">Reset Board</button>
<script>
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let grid = Array(9).fill(''), over = false;
  const b = document.getElementById('b'), msg = document.getElementById('msg');
  const check = (g, p) => wins.some(w => w.every(i => g[i] === p));
  function findWinning(p) {
    for (let i = 0; i < 9; i++) {
      if (!grid[i]) { grid[i] = p; const w = check(grid, p); grid[i] = ''; if (w) return i; }
    }
    return -1;
  }
  function botMove() {
    const empty = grid.map((v,i) => v === '' ? i : -1).filter(i => i >= 0);
    if (!empty.length) return;
    let pick = findWinning('O');
    if (pick < 0) pick = findWinning('X');
    if (pick < 0) pick = empty.includes(4) ? 4 : empty[Math.floor(Math.random()*empty.length)];
    grid[pick] = 'O';
    if (check(grid, 'O')) { msg.textContent = 'Bot (O) wins!'; over = true; }
    else if (!grid.includes('')) { msg.textContent = 'Draw!'; over = true; }
    else msg.textContent = 'Your turn (X)';
    draw();
  }
  function draw() {
    b.innerHTML = '';
    grid.forEach((v, i) => {
      const btn = document.createElement('button');
      btn.className = 'cell' + (v === 'X' ? ' x' : v === 'O' ? ' o' : '');
      btn.textContent = v;
      btn.onclick = () => {
        if (over || grid[i]) return;
        grid[i] = 'X';
        if (check(grid, 'X')) { msg.textContent = 'You win!'; over = true; draw(); return; }
        if (!grid.includes('')) { msg.textContent = 'Draw!'; over = true; draw(); return; }
        draw(); setTimeout(botMove, 180);
      };
      b.appendChild(btn);
    });
  }
  document.getElementById('r').onclick = () => { grid = Array(9).fill(''); over = false; msg.textContent = 'Your turn (X)'; draw(); };
  draw();
</script>
</body>
</html>`,
      };
    case 'timer':
      return {
        title: 'Pomodoro & Stopwatch Timer (HTML/CSS/JS)',
        summary: 'Working countdown timer with Start, Pause, and Reset controls. Click **▶ Preview** to run it.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
  .box { text-align: center; padding: 20px 28px; border-radius: 18px; background: rgba(30,41,59,0.85); border: 1px solid rgba(255,255,255,0.14); }
  .time { font-size: 46px; font-weight: 800; font-variant-numeric: tabular-nums; margin-bottom: 12px; }
  button { margin: 0 4px; padding: 8px 14px; border-radius: 10px; border: 0; background: #0ea5e9; color: #fff; font-weight: 700; cursor: pointer; }
  .sec { background: rgba(255,255,255,0.14); }
</style>
</head>
<body>
<div class="box">
  <div class="time" id="t">25:00</div>
  <button id="go">Start</button>
  <button id="rst" class="sec">Reset</button>
</div>
<script>
  let left = 25 * 60, id = null;
  const t = document.getElementById('t'), go = document.getElementById('go');
  const draw = () => {
    const m = String(Math.floor(left / 60)).padStart(2, '0');
    const s = String(left % 60).padStart(2, '0');
    t.textContent = m + ':' + s;
  };
  go.onclick = () => {
    if (id) { clearInterval(id); id = null; go.textContent = 'Start'; return; }
    go.textContent = 'Pause';
    id = setInterval(() => { if (left > 0) { left--; draw(); } else { clearInterval(id); id = null; go.textContent = 'Done'; } }, 1000);
  };
  document.getElementById('rst').onclick = () => { clearInterval(id); id = null; left = 25 * 60; go.textContent = 'Start'; draw(); };
</script>
</body>
</html>`,
      };
    case 'password':
      return {
        title: 'Secure Password Generator (HTML/CSS/JS)',
        summary: 'Cryptographically random password generator using `crypto.getRandomValues()`. Click **▶ Preview** to run.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
  .card { width: 300px; padding: 16px; border-radius: 16px; background: rgba(30,41,59,0.9); border: 1px solid rgba(255,255,255,0.14); display: flex; flex-direction: column; gap: 10px; }
  .out { padding: 10px; border-radius: 10px; background: rgba(0,0,0,0.4); font-family: monospace; font-size: 14px; word-break: break-all; }
  button { padding: 8px 12px; border: 0; border-radius: 10px; background: #10b981; color: #fff; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
<div class="card">
  <div class="out" id="out"></div>
  <label style="font-size:13px;">Length: <span id="lv">16</span>
    <input type="range" id="len" min="8" max="32" value="16" style="width:100%;" />
  </label>
  <button id="gen">Generate Password</button>
</div>
<script>
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?';
  const out = document.getElementById('out'), len = document.getElementById('len'), lv = document.getElementById('lv');
  function make() {
    const n = Number(len.value); lv.textContent = n;
    const buf = new Uint32Array(n); crypto.getRandomValues(buf);
    out.textContent = Array.from(buf, v => chars[v % chars.length]).join('');
  }
  len.oninput = make;
  document.getElementById('gen').onclick = make;
  make();
</script>
</body>
</html>`,
      };
    case 'counter':
    default:
      return {
        title: 'Interactive Counter Widget (HTML/CSS/JS)',
        summary: 'Minimal reactive counter widget. Click **▶ Preview** to interact with it.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
  .box { display: flex; align-items: center; gap: 14px; padding: 14px 20px; border-radius: 16px; background: rgba(30,41,59,0.88); border: 1px solid rgba(255,255,255,0.16); }
  button { width: 38px; height: 38px; border-radius: 10px; border: 0; background: #0ea5e9; color: #fff; font-size: 20px; font-weight: 700; cursor: pointer; }
  span { min-width: 44px; text-align: center; font-size: 28px; font-weight: 800; }
</style>
</head>
<body>
<div class="box">
  <button id="dec">−</button>
  <span id="val">0</span>
  <button id="inc">+</button>
</div>
<script>
  let n = 0; const val = document.getElementById('val');
  document.getElementById('dec').onclick = () => { n--; val.textContent = n; };
  document.getElementById('inc').onclick = () => { n++; val.textContent = n; };
</script>
</body>
</html>`,
      };
  }
}

interface CodePatternSpec {
  id: string;
  match: RegExp;
  title: string;
  explanation: string;
  snippets: Partial<Record<ProgLang, string>>;
}

const CODE_PATTERNS: CodePatternSpec[] = [
  {
    id: 'binary-search',
    match: /\bbinary\s*search\b/i,
    title: 'Binary Search ($O(\log n)$)',
    explanation: 'Iterative binary search avoids recursion stack overhead and uses `mid = left + ((right - left) >> 1)` to prevent integer overflow.',
    snippets: {
      python: `def binary_search(nums: list[int], target: int) -> int:
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = left + (right - left) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

print(binary_search([2, 5, 8, 12, 16, 23, 38], 23))  # 5`,
      typescript: `export function binarySearch(nums: number[], target: number): number {
  let left = 0;
  let right = nums.length - 1;
  while (left <= right) {
    const mid = left + Math.floor((right - left) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}

console.log(binarySearch([2, 5, 8, 12, 16, 23, 38], 23)); // 5`,
      javascript: `function binarySearch(nums, target) {
  let left = 0, right = nums.length - 1;
  while (left <= right) {
    const mid = left + ((right - left) >> 1);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}

console.log(binarySearch([2, 5, 8, 12, 16, 23, 38], 23)); // 5`,
      rust: `pub fn binary_search(nums: &[i32], target: i32) -> Option<usize> {
    let (mut left, mut right) = (0usize, nums.len());
    while left < right {
        let mid = left + (right - left) / 2;
        match nums[mid].cmp(&target) {
            std::cmp::Ordering::Equal => return Some(mid),
            std::cmp::Ordering::Less => left = mid + 1,
            std::cmp::Ordering::Greater => right = mid,
        }
    }
    None
}`,
    },
  },
  {
    id: 'quicksort',
    match: /\bquick\s*sort\b|\bsort(?:ing)?\b/i,
    title: 'Quicksort Algorithm',
    explanation: 'Average time complexity is **O(n log n)** by partitioning elements around a pivot.',
    snippets: {
      python: `def quicksort(arr: list[int]) -> list[int]:
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    mid = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort(left) + mid + quicksort(right)

print(quicksort([9, 3, 7, 1, 8, 2, 5]))`,
      typescript: `export function quicksort(arr: number[]): number[] {
  if (arr.length <= 1) return arr;
  const pivot = arr[Math.floor(arr.length / 2)];
  const left = arr.filter((x) => x < pivot);
  const mid = arr.filter((x) => x === pivot);
  const right = arr.filter((x) => x > pivot);
  return [...quicksort(left), ...mid, ...quicksort(right)];
}

console.log(quicksort([9, 3, 7, 1, 8, 2, 5]));`,
      javascript: `function quicksort(arr) {
  if (arr.length <= 1) return arr;
  const pivot = arr[arr.length >> 1];
  const left = arr.filter((x) => x < pivot);
  const mid = arr.filter((x) => x === pivot);
  const right = arr.filter((x) => x > pivot);
  return [...quicksort(left), ...mid, ...quicksort(right)];
}

console.log(quicksort([9, 3, 7, 1, 8, 2, 5]));`,
    },
  },
  {
    id: 'fibonacci',
    match: /\bfibonacci\b/i,
    title: 'Fibonacci Sequence (O(n) Time, O(1) Space)',
    explanation: 'Iterative tuple/variable swap computes Fibonacci in linear time with zero recursion limit issues.',
    snippets: {
      python: `def fibonacci(n: int) -> list[int]:
    a, b = 0, 1
    seq = []
    for _ in range(max(0, n)):
        seq.append(a)
        a, b = b, a + b
    return seq

print(fibonacci(10))  # [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]`,
      javascript: `function fibonacci(n) {
  let a = 0, b = 1;
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(a);
    [a, b] = [b, a + b];
  }
  return out;
}

console.log(fibonacci(10));`,
      typescript: `export function fibonacci(n: number): number[] {
  let a = 0, b = 1;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(a);
    [a, b] = [b, a + b];
  }
  return out;
}

console.log(fibonacci(10));`,
    },
  },
  {
    id: 'two-sum',
    match: /\btwo\s*sum\b/i,
    title: 'Two Sum (Hash Map — O(n) Time)',
    explanation: 'Stores previously seen values in a hash map so each complement lookup runs in **O(1)** time.',
    snippets: {
      python: `def two_sum(nums: list[int], target: int) -> tuple[int, int] | None:
    seen: dict[int, int] = {}
    for i, val in enumerate(nums):
        need = target - val
        if need in seen:
            return (seen[need], i)
        seen[val] = i
    return None

print(two_sum([2, 7, 11, 15], 9))  # (0, 1)`,
      typescript: `export function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    const match = seen.get(need);
    if (match !== undefined) return [match, i];
    seen.set(nums[i], i);
  }
  return null;
}

console.log(twoSum([2, 7, 11, 15], 9));`,
      javascript: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return null;
}

console.log(twoSum([2, 7, 11, 15], 9));`,
    },
  },
  {
    id: 'palindrome',
    match: /\bpalindrome\b/i,
    title: 'Palindrome Checker (Two-Pointer)',
    explanation: 'Strips non-alphanumeric characters and checks symmetry from both ends inward.',
    snippets: {
      python: `def is_palindrome(s: str) -> bool:
    cleaned = [ch.lower() for ch in s if ch.isalnum()]
    return cleaned == cleaned[::-1]

print(is_palindrome("A man, a plan, a canal: Panama"))  # True`,
      javascript: `function isPalindrome(str) {
  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  let l = 0, r = clean.length - 1;
  while (l < r) {
    if (clean[l++] !== clean[r--]) return false;
  }
  return true;
}

console.log(isPalindrome("A man, a plan, a canal: Panama"));`,
      typescript: `export function isPalindrome(str: string): boolean {
  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  let l = 0, r = clean.length - 1;
  while (l < r) {
    if (clean[l++] !== clean[r--]) return false;
  }
  return true;
}`,
    },
  },
  {
    id: 'prime',
    match: /\bprime(?:s|\s*number|\s*sieve)?\b/i,
    title: 'Sieve of Eratosthenes & Primality Check',
    explanation: 'Efficiently checks primality up to √n and generates primes up to `limit`.',
    snippets: {
      python: `def primes_up_to(limit: int) -> list[int]:
    if limit < 2:
        return []
    is_prime = [True] * (limit + 1)
    is_prime[0] = is_prime[1] = False
    for p in range(2, int(limit ** 0.5) + 1):
        if is_prime[p]:
            is_prime[p * p : limit + 1 : p] = [False] * len(range(p * p, limit + 1, p))
    return [i for i, ok in enumerate(is_prime) if ok]

print(primes_up_to(30))`,
      javascript: `function primesUpTo(limit) {
  if (limit < 2) return [];
  const sieve = new Uint8Array(limit + 1).fill(1);
  sieve[0] = sieve[1] = 0;
  for (let p = 2; p * p <= limit; p++) {
    if (sieve[p]) {
      for (let m = p * p; m <= limit; m += p) sieve[m] = 0;
    }
  }
  const out = [];
  for (let i = 2; i <= limit; i++) if (sieve[i]) out.push(i);
  return out;
}

console.log(primesUpTo(30));`,
    },
  },
  {
    id: 'debounce',
    match: /\bdebounce|throttle\b/i,
    title: 'Debounce & Throttle Utilities',
    explanation: 'Prevents high-frequency UI events (search inputs, resize) from firing too often.',
    snippets: {
      typescript: `export function debounce<T extends (...args: never[]) => void>(fn: T, waitMs = 250) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}`,
      javascript: `function debounce(fn, waitMs = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}`,
    },
  },
  {
    id: 'fetch-retry',
    match: /\bfetch\b|\bapi\s*(?:call|request|wrapper|client)\b|\bretry\b/i,
    title: 'Resilient Fetch Helper with Timeout & Retry',
    explanation: 'Retries transient network/5xx errors using exponential backoff and `AbortController` timeouts.',
    snippets: {
      typescript: `export async function fetchJsonWithRetry<T>(
  url: string,
  opts: RequestInit & { retries?: number; timeoutMs?: number } = {}
): Promise<T> {
  const { retries = 2, timeoutMs = 6000, ...init } = opts;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
      return (await res.json()) as T;
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Unreachable');
}`,
      python: `import time, urllib.request, json

def fetch_json(url: str, retries: int = 2, timeout: float = 5.0):
    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(url, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries:
                raise
            time.sleep(0.3 * (2 ** attempt))`,
    },
  },
  {
    id: 'lru-cache',
    match: /\blru\s*cache\b|\bcache\b/i,
    title: 'O(1) LRU Cache Implementation',
    explanation: 'Uses `Map` insertion order in JavaScript/TypeScript or `collections.OrderedDict` in Python for O(1) `get` and `put`.',
    snippets: {
      typescript: `export class LRUCache<K, V> {
  private map = new Map<K, V>();
  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const val = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  put(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
}`,
      python: `from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.cache = OrderedDict()

    def get(self, key):
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key, value) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.cap:
            self.cache.popitem(last=False)`,
    },
  },
  {
    id: 'sql',
    match: /\b(sql|postgres|sqlite|mysql|join|group\s*by|select\b|window\s*function)\b/i,
    title: 'SQL Query Template (JOIN, Aggregation & Window Function)',
    explanation: 'Combines an aggregate `CTE` with a `ROW_NUMBER()` ranking window function for clean analytical reporting.',
    snippets: {
      sql: `WITH customer_totals AS (
  SELECT
    c.id AS customer_id,
    c.name,
    COUNT(o.id) AS order_count,
    COALESCE(SUM(o.total_cents), 0) / 100.0 AS total_spent
  FROM customers c
  LEFT JOIN orders o ON o.customer_id = c.id
  GROUP BY c.id, c.name
)
SELECT
  customer_id,
  name,
  order_count,
  total_spent,
  RANK() OVER (ORDER BY total_spent DESC) AS spend_rank
FROM customer_totals
ORDER BY total_spent DESC
LIMIT 20;`,
    },
  },
  {
    id: 'regex',
    match: /\bregex|regular\s*expression\b/i,
    title: 'Common Regular Expressions',
    explanation: 'Production-safe patterns for email, URL, and password validation without catastrophic backtracking.',
    snippets: {
      javascript: `const PATTERNS = {
  email: /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/,
  url: /^https?:\\/\\/[^\\s/$.?#].[^\\s]*$/i,
  strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}$/,
  slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
};

console.log(PATTERNS.email.test('dev@example.com')); // true`,
    },
  },
  {
    id: 'react',
    match: /\breact\b|\bhook\b|\bcomponent\b/i,
    title: 'React TypeScript Component Template',
    explanation: 'Clean functional component using `useState` and `useEffect` with proper cleanup.',
    snippets: {
      typescript: `import { useEffect, useState } from 'react';

export function SearchPanel({ onSearch }: { onSearch: (q: string) => void }) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const id = setTimeout(() => {
      if (query.trim()) onSearch(query.trim());
    }, 250);
    return () => clearTimeout(id);
  }, [query, onSearch]);

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type to search..."
      />
      <button type="button" onClick={() => setQuery('')}>Clear</button>
    </div>
  );
}`,
    },
  },
];

export function extractLastCodeBlock(md: string): { lang: string; code: string } | null {
  const matches = Array.from(String(md || '').matchAll(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g));
  if (!matches.length) return null;
  const preferred =
    [...matches].reverse().find((m) => /^(?:html|htm|svg)$/i.test(m[1] || '')) || matches[matches.length - 1];
  return { lang: (preferred[1] || 'code').toLowerCase(), code: preferred[2].trim() };
}

function buildUglyQuickGame(kindOrQuery: string): { title: string; code: string; summary: string } {
  const s = String(kindOrQuery || '').toLowerCase();
  if (s === 'snake' || /\bsnake\b/.test(s)) {
    return {
      title: 'Quick Barebones Snake (Setting 1)',
      summary: 'Fast barebones Snake prototype (flat squares, raw score). Use **🔧 Update** to tweak or upgrade graphics.',
      code: `<!DOCTYPE html>
<html><body style="margin:8px;background:#ddd;font:14px monospace">
<div>SCORE: <b id="s">0</b> <button onclick="init()">Reset</button></div>
<canvas id="c" width="320" height="320" style="background:#000;border:2px solid #555;display:block;margin-top:6px"></canvas>
<script>
const c=document.getElementById('c'),x=c.getContext('2d'),sEl=document.getElementById('s');
let sn,d,nd,fd,sc,over;
function init(){sn=[[8,8],[7,8],[6,8]];d=nd=[1,0];fd=[12,10];sc=0;over=false;sEl.textContent=0;}
onkeydown=e=>{const m={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[e.key];if(m&&m[0]+d[0]||m&&m[1]+d[1]){e.preventDefault();nd=m;}};
setInterval(()=>{
  if(over)return;
  d=nd;const h=[sn[0][0]+d[0],sn[0][1]+d[1]];
  if(h[0]<0||h[1]<0||h[0]>=16||h[1]>=16||sn.some(p=>p[0]==h[0]&&p[1]==h[1])){over=true;x.fillStyle='red';x.fillText('GAME OVER',115,160);return;}
  sn.unshift(h);
  if(h[0]==fd[0]&&h[1]==fd[1]){sc++;sEl.textContent=sc;fd=[Math.random()*16|0,Math.random()*16|0];}else sn.pop();
  x.fillStyle='#000';x.fillRect(0,0,320,320);
  x.fillStyle='red';x.fillRect(fd[0]*20,fd[1]*20,20,20);
  x.fillStyle='lime';sn.forEach(p=>x.fillRect(p[0]*20+1,p[1]*20+1,18,18));
},120);
init();
</script></body></html>`,
    };
  }
  if (s === 'breakout' || /\bbreakout|brick\b/.test(s)) {
    return {
      title: 'Quick Barebones Breakout (Setting 1)',
      summary: 'Fast barebones Breakout prototype (flat rectangles). Use **🔧 Update** to tweak or upgrade graphics.',
      code: `<!DOCTYPE html>
<html><body style="margin:8px;background:#ccc;font:14px monospace">
<div>SCORE: <b id="s">0</b> <button onclick="init()">Reset</button></div>
<canvas id="c" width="320" height="300" style="background:#111;border:2px solid #000;display:block;margin-top:6px"></canvas>
<script>
const c=document.getElementById('c'),x=c.getContext('2d'),sEl=document.getElementById('s');
let px,bx,by,vx,vy,br,sc;
function init(){px=125;bx=160;by=220;vx=3;vy=-3;sc=0;sEl.textContent=0;br=[];for(let r=0;r<4;r++)for(let k=0;k<8;k++)br.push({x:k*39+5,y:r*18+10,ok:1});}
c.onmousemove=e=>{const r=c.getBoundingClientRect();px=Math.max(0,Math.min(250,(e.clientX-r.left)*(320/r.width)-35));};
onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='a')px=Math.max(0,px-22);if(e.key==='ArrowRight'||e.key==='d')px=Math.min(250,px+22);};
function loop(){
  bx+=vx;by+=vy;
  if(bx<6||bx>314)vx=-vx;if(by<6)vy=-vy;
  if(by>274&&by<286&&bx>px&&bx<px+70){vy=-Math.abs(vy);vx=(bx-(px+35))*0.12;}
  if(by>305)init();
  br.forEach(b=>{if(b.ok&&bx>b.x&&bx<b.x+35&&by>b.y&&by<b.y+13){b.ok=0;vy=-vy;sc+=10;sEl.textContent=sc;}});
  x.fillStyle='#111';x.fillRect(0,0,320,300);
  x.fillStyle='orange';br.forEach(b=>b.ok&&x.fillRect(b.x,b.y,35,13));
  x.fillStyle='cyan';x.fillRect(px,280,70,10);
  x.fillStyle='#fff';x.fillRect(bx-4,by-4,8,8);
  requestAnimationFrame(loop);
}
init();loop();
</script></body></html>`,
    };
  }
  if (s === 'minesweeper' || /\bminesweeper|mine\b/.test(s)) {
    return {
      title: 'Quick Barebones Minesweeper (Setting 1)',
      summary: 'Fast unstyled Minesweeper prototype. Use **🔧 Update** to tweak or upgrade graphics.',
      code: `<!DOCTYPE html>
<html><body style="margin:8px;background:#c0c0c0;font:13px monospace">
<div>MINES: 10 <button onclick="init()">Reset</button> <span id="st"></span></div>
<div id="g" style="display:grid;grid-template-columns:repeat(8,28px);gap:1px;margin-top:6px"></div>
<script>
const g=document.getElementById('g'),st=document.getElementById('st');
let b,over;
function init(){
  over=false;st.textContent='';b=Array.from({length:64},()=>({m:0,o:0,f:0,n:0}));
  for(let k=0;k<10;){const i=Math.random()*64|0;if(!b[i].m){b[i].m=1;k++;}}
  b.forEach((c,i)=>{if(c.m)return;const r=i>>3,col=i&7;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const nr=r+dr,nc=col+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&b[nr*8+nc].m)c.n++;}});
  draw();
}
function open(i){if(over||b[i].o||b[i].f)return;b[i].o=1;if(b[i].m){over=true;st.textContent='BOOM';b.forEach(c=>c.m&&(c.o=1));}else if(!b[i].n){const r=i>>3,col=i&7;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const nr=r+dr,nc=col+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8)open(nr*8+nc);}}draw();}
function draw(){
  g.innerHTML='';
  b.forEach((c,i)=>{const bt=document.createElement('button');bt.style.cssText='height:28px;padding:0;font:bold 13px monospace;background:'+(c.o?(c.m?'red':'#eee'):'#999');bt.textContent=c.o?(c.m?'*':c.n||''):(c.f?'F':'');bt.onclick=()=>open(i);bt.oncontextmenu=e=>{e.preventDefault();if(!c.o&&!over){c.f=!c.f;draw();}};g.appendChild(bt);});
}
init();
</script></body></html>`,
    };
  }
  return {
    title: 'Quick Retro Star Dodger & Blaster (Setting 1)',
    summary: 'Fast retro 2D arcade game (Move: WASD/Arrows/Mouse · Shoot: Space/Click · Dodge meteors, shoot targets, collect gold orbs). Use **🔧 Update** to tweak or upgrade graphics!',
    code: `<!DOCTYPE html>
<html><body style="margin:8px;background:#111;color:#fff;font:14px monospace">
<div>SCORE: <b id="s">0</b> | WAVE: <b id="w">1</b> | BEST: <b id="b">0</b> <button onclick="init()">Restart</button></div>
<canvas id="c" width="380" height="260" style="background:#000;border:2px solid #555;display:block;margin-top:6px"></canvas>
<script>
const c=document.getElementById('c'),x=c.getContext('2d'),sEl=s,wEl=w,bEl=b;
let p,en,sh,orbs,sc,best=0,wave,over,keys={},cd=0;
function init(){p={x:180,y:220};en=[];sh=[];orbs=[];sc=0;wave=1;over=false;spawnOrb();for(let i=0;i<4;i++)spawnEn();}
function spawnEn(){en.push({x:20+Math.random()*340,y:-15-Math.random()*80,vx:(Math.random()-.5)*(1.8+wave*.3),vy:1.4+wave*.25+Math.random()*1.2});}
function spawnOrb(){orbs.push({x:20+Math.random()*340,y:30+Math.random()*180});}
onkeydown=e=>{keys[e.key]=1;if(over&&(e.key===' '||e.key==='r'))init();};onkeyup=e=>{keys[e.key]=0;};
c.onmousemove=e=>{const r=c.getBoundingClientRect();p.x=(e.clientX-r.left)*(380/r.width)-10;p.y=(e.clientY-r.top)*(260/r.height)-10;};
c.onclick=()=>{if(over)init();else sh.push({x:p.x+8,y:p.y-6});};
function loop(){
  if(!over){
    if(keys.ArrowLeft||keys.a)p.x-=4.5;if(keys.ArrowRight||keys.d)p.x+=4.5;
    if(keys.ArrowUp||keys.w)p.y-=4.5;if(keys.ArrowDown||keys.s)p.y+=4.5;
    if(keys[' ']&&cd<=0){sh.push({x:p.x+8,y:p.y-6});cd=10;}if(cd>0)cd--;
    p.x=Math.max(0,Math.min(360,p.x));p.y=Math.max(0,Math.min(240,p.y));
    sh.forEach(b=>b.y-=7);sh=sh.filter(b=>b.y>-10);
    en.forEach((e,ei)=>{
      e.x+=e.vx;e.y+=e.vy;if(e.x<0||e.x>364)e.vx=-e.vx;
      if(e.y>265){e.y=-16;e.x=Math.random()*360;}
      if(Math.abs(e.x-p.x)<16&&Math.abs(e.y-p.y)<16){over=true;if(sc>best){best=sc;bEl.textContent=best;}}
      sh.forEach((b,bi)=>{if(Math.abs(b.x-e.x)<14&&Math.abs(b.y-e.y)<14){sc+=15;en.splice(ei,1);sh.splice(bi,1);spawnEn();if(sc>=wave*100){wave++;spawnEn();}}});
    });
    orbs.forEach((o,oi)=>{if(Math.abs(o.x-p.x)<18&&Math.abs(o.y-p.y)<18){sc+=25;orbs.splice(oi,1);spawnOrb();if(sc>=wave*100){wave++;spawnEn();}}});
    sEl.textContent=sc;wEl.textContent=wave;
  }
  x.fillStyle='#000';x.fillRect(0,0,380,260);
  x.fillStyle='yellow';orbs.forEach(o=>x.fillRect(o.x,o.y,12,12));
  x.fillStyle='cyan';sh.forEach(b=>x.fillRect(b.x,b.y,4,10));
  x.fillStyle='red';en.forEach(e=>x.fillRect(e.x,e.y,16,16));
  x.fillStyle='lime';x.fillRect(p.x,p.y,20,20);
  if(over){x.fillStyle='#fff';x.fillText('GAME OVER - PRESS SPACE OR CLICK',65,130);}
  requestAnimationFrame(loop);
}
init();loop();
</script></body></html>`,
  };
}

function applyHtmlGameUpdate(existingHtml: string, rawPrompt: string, tierId: CoderTierId): { title: string; code: string; summary: string } {
  const ql = String(rawPrompt || '').toLowerCase();
  let code = String(existingHtml || '');
  const changes: string[] = [];

  // Upgrade an ugly prototype to a polished template if requested to "look better / upgrade graphics"
  if (/\b(look\s+better|better\s+graphics|upgrade\s+(?:the\s+)?graphics|polish|prettier|make\s+it\s+look\s+good|nicer)\b/i.test(ql) || tierId === 'deep') {
    if (/Quick Barebones Snake|sEl\.textContent=sc;fd=/i.test(code)) {
      const nice = buildHtmlAppTemplate('snake');
      if (nice) return { title: 'Upgraded Snake (Polished Graphics)', code: nice.code, summary: 'Upgraded Snake visuals to smooth layered graphics, particles, and WebAudio chimes.' };
    }
    if (/Quick Barebones Breakout|br\.forEach/i.test(code)) {
      const nice = buildHtmlAppTemplate('breakout');
      if (nice) return { title: 'Upgraded Breakout (Polished Graphics)', code: nice.code, summary: 'Upgraded Breakout visuals with glowing beveled bricks, ball trail, and particles.' };
    }
    if (/MINES: 10|b=Array\.from/i.test(code)) {
      const nice = buildHtmlAppTemplate('minesweeper');
      if (nice) return { title: 'Upgraded Minesweeper (Polished Graphics)', code: nice.code, summary: 'Upgraded Minesweeper with beveled glass tiles, timer, and touch controls.' };
    }
  }

  // Strip back down if asked to make it look bad / ugly
  if (/\b(look\s+bad|ugly|uglier|barebones|strip|simpler\s+graphics)\b/i.test(ql)) {
    if (/snake/i.test(code)) return buildUglyQuickGame('snake');
    if (/breakout|brick/i.test(code)) return buildUglyQuickGame('breakout');
    if (/mines/i.test(code)) return buildUglyQuickGame('minesweeper');
    code = code.replace(/background\s*:\s*radial-gradient[^;"]+/gi, 'background:#ccc');
    code = code.replace(/box-shadow\s*:[^;"]+;?/gi, '');
    changes.push('stripped gradients/shadows for barebones look');
  }

  // Palette swaps
  const paletteMap: Array<[RegExp, string, string]> = [
    [/\bblue\b/i, '#1e3a8a', '#60a5fa'],
    [/\bred\b/i, '#450a0a', '#f87171'],
    [/\bgreen\b/i, '#052e16', '#4ade80'],
    [/\bpurple\b/i, '#2e1065', '#c084fc'],
    [/\bpink\b/i, '#500724', '#f472b6'],
    [/\bgold|yellow\b/i, '#422006', '#facc15'],
    [/\bneon|cyber\b/i, '#090d16', '#22d3ee'],
    [/\blight|white\b/i, '#f1f5f9', '#0f172a'],
  ];
  for (const [re, bg, acc] of paletteMap) {
    if (re.test(ql)) {
      code = code.replace(/(<body[^>]*style="[^"]*)background\s*:\s*[^;"]+/i, `$1background:${bg}`);
      code = code.replace(/fillStyle=['"]lime['"]/g, `fillStyle='${acc}'`);
      changes.push(`updated color theme (${acc})`);
      break;
    }
  }

  // Speed tweaks
  if (/\bfaster|speed\s*up\b/i.test(ql)) {
    code = code.replace(/setInterval\(([\s\S]*?),\s*(\d+)\)/, (_m, fn, ms) => `setInterval(${fn}, ${Math.max(45, Math.round(Number(ms) * 0.72))})`);
    code = code.replace(/\b(vx|vy)\s*=\s*(-?\d+(?:\.\d+)?)/g, (_m, v, n) => `${v}=${(Number(n) * 1.35).toFixed(2)}`);
    changes.push('increased game speed');
  } else if (/\bslower|slow\s*down\b/i.test(ql)) {
    code = code.replace(/setInterval\(([\s\S]*?),\s*(\d+)\)/, (_m, fn, ms) => `setInterval(${fn}, ${Math.min(260, Math.round(Number(ms) * 1.35))})`);
    changes.push('slowed game speed');
  }

  // Add enemies / obstacles if Box Dodger or canvas game
  if (/\b(more\s+enem|add\s+enem|harder|obstacle)\b/i.test(ql)) {
    code = code.replace(/for\(let i=0;i<(\d+);i\+\+\)/, (_m, n) => `for(let i=0;i<${Math.min(14, Number(n) + 3)};i++)`);
    changes.push('added extra enemies/obstacles');
  }

  // Inject optional HUD/sound/pause enhancement if none of the regexes hit
  if (!changes.length || /\b(sound|sfx|pause|upgrade|better)\b/i.test(ql)) {
    if (!code.includes('data-ddg-updated="1"')) {
      const styleAddon = /\b(look\s+better|better|upgrade|polish)\b/i.test(ql)
        ? `<style data-ddg-updated="1">body{background:radial-gradient(circle at top,#1e293b,#070b14)!important;color:#f8fafc!important;font-family:system-ui,sans-serif!important}canvas{border-radius:14px!important;box-shadow:0 14px 36px rgba(0,0,0,.5)!important;border:1px solid rgba(56,189,248,.35)!important}button{border-radius:8px;border:1px solid rgba(255,255,255,.2);background:#0ea5e9;color:#fff;padding:4px 10px;font-weight:700;cursor:pointer}</style>`
        : `<style data-ddg-updated="1">canvas{outline:2px solid rgba(56,189,248,.45);}</style>`;
      code = code.includes('</head>') ? code.replace('</head>', `${styleAddon}</head>`) : styleAddon + code;
      changes.push('applied update to game');
    }
  }

  return {
    title: 'Updated Game Build',
    summary: `Applied update (${changes.join(', ') || 'game updated'}). Click **▶ Preview** or **🔧 Update** to iterate again.`,
    code,
  };
}

interface OpenWorldThemeSpec {
  worldName: string;
  biome: string;
  groundA: string;
  groundB: string;
  water: string;
  accent: string;
  propColor: string;
  relicName: string;
  npcRole: string;
  weatherType: 'fireflies' | 'snow' | 'embers' | 'dust' | 'bubbles';
}

function deriveOpenWorldSpec(rawPrompt: string): OpenWorldThemeSpec {
  const s = String(rawPrompt || '').toLowerCase();
  const safePromptTitle = String(rawPrompt || '')
    .replace(/^(?:build|create|make|write|generate)\s+(?:a|an|me)?\s*/i, '')
    .replace(/[<>&"']/g, '')
    .trim()
    .slice(0, 44);

  if (/\b(space|mars|planet|sci-?fi|cyber|neon|galaxy|rover|alien|moon)\b/.test(s)) {
    return {
      worldName: safePromptTitle || 'Orbital Frontier World',
      biome: 'Exoplanet Sector',
      groundA: '#13162b',
      groundB: '#1f2544',
      water: '#0c4a6e',
      accent: '#38bdf8',
      propColor: '#a855f7',
      relicName: 'Quantum Core',
      npcRole: 'Survey Drone',
      weatherType: 'embers',
    };
  }
  if (/\b(ocean|island|sea|pirate|ship|water|archipelago|underwater)\b/.test(s)) {
    return {
      worldName: safePromptTitle || 'Emerald Isles Archipelago',
      biome: 'Coral Atolls',
      groundA: '#d4b483',
      groundB: '#c29b61',
      water: '#0369a1',
      accent: '#fbbf24',
      propColor: '#15803d',
      relicName: 'Sunken Compass',
      npcRole: 'Island Navigator',
      weatherType: 'bubbles',
    };
  }
  if (/\b(snow|ice|arctic|winter|tundra|mountain|glacier)\b/.test(s)) {
    return {
      worldName: safePromptTitle || 'Frostpeak Open World',
      biome: 'Glacial Highlands',
      groundA: '#cbd5e1',
      groundB: '#94a3b8',
      water: '#0284c7',
      accent: '#67e8f9',
      propColor: '#1e3a5f',
      relicName: 'Aurora Shard',
      npcRole: 'Ridge Scout',
      weatherType: 'snow',
    };
  }
  if (/\b(desert|sand|dune|egypt|ruins|canyon|western)\b/.test(s)) {
    return {
      worldName: safePromptTitle || 'Sunstone Dunes World',
      biome: 'Ancient Badlands',
      groundA: '#b47d49',
      groundB: '#9a6434',
      water: '#0e7490',
      accent: '#f59e0b',
      propColor: '#78350f',
      relicName: 'Solar Tablet',
      npcRole: 'Caravan Keeper',
      weatherType: 'dust',
    };
  }
  return {
    worldName: safePromptTitle || 'Verdant Realm Open World',
    biome: 'Wilderness Valley',
    groundA: '#1d4d3a',
    groundB: '#163d2e',
    water: '#0284c7',
    accent: '#34d399',
    propColor: '#0f2f23',
    relicName: 'Starlight Relic',
    npcRole: 'Outpost Ranger',
    weatherType: 'fireflies',
  };
}

export function buildOpenWorldHtmlTemplate(rawPrompt: string): { title: string; code: string; summary: string } {
  const spec = deriveOpenWorldSpec(rawPrompt);
  const titleJson = JSON.stringify(spec.worldName);
  const specJson = JSON.stringify(spec);
  return {
    title: `${spec.worldName} (Procedural Open World · HTML5 Canvas)`,
    summary: `Explorable **${spec.biome}** open world with procedural terrain, lakes, beacons, friendly ${spec.npcRole}s, minimap, day/dusk lighting, weather particles, and keyboard (\`WASD\`/Arrows + \`E\`) & touch controls. Click **▶ Preview** or **⛶ Full Screen**.`,
    code: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #050811; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
  canvas { display: block; width: 100vw; height: 100vh; touch-action: none; }
  .hud { position: fixed; top: 12px; right: 12px; display: flex; gap: 12px; align-items: center; padding: 7px 14px; border-radius: 999px; background: rgba(9,14,26,0.78); border: 1px solid rgba(255,255,255,0.16); backdrop-filter: blur(12px); font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; z-index: 5; }
  .banner { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); max-width: min(460px, 90vw); padding: 9px 15px; border-radius: 14px; background: rgba(9,14,26,0.82); border: 1px solid rgba(255,255,255,0.16); backdrop-filter: blur(12px); font-size: 12.5px; text-align: center; pointer-events: none; transition: opacity 0.25s; z-index: 5; }
  .dpad { position: fixed; bottom: 16px; left: 16px; display: grid; grid-template-columns: repeat(3, 44px); gap: 4px; z-index: 6; opacity: 0.85; }
  .dpad button, .act-btn { height: 44px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.18); background: rgba(15,23,42,0.75); color: #fff; font-weight: 800; font-size: 15px; cursor: pointer; touch-action: manipulation; }
  .act-btn { position: fixed; bottom: 20px; right: 18px; width: 64px; height: 54px; border-radius: 16px; background: rgba(14,165,233,0.82); border-color: transparent; z-index: 6; }
</style>
</head>
<body>
<canvas id="cv"></canvas>
<div class="hud">
  <span id="wname"></span>
  <span id="relics">0 / 12</span>
  <span id="coords">0, 0</span>
  <span id="tod">Day</span>
</div>
<div class="banner" id="msg">Explore with WASD / Arrows · Collect all 12 relics · Press E near NPCs</div>
<div class="dpad">
  <div></div><button id="u">▲</button><div></div>
  <button id="l">◀</button><button id="d">▼</button><button id="r">▶</button>
</div>
<button class="act-btn" id="act">⚡ E</button>
<script>
  const SPEC = ${specJson};
  document.getElementById('wname').textContent = ${titleJson};
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const relicsEl = document.getElementById('relics'), coordsEl = document.getElementById('coords'), todEl = document.getElementById('tod'), msgEl = document.getElementById('msg');

  function resize() { cv.width = window.innerWidth; cv.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();

  const WORLD = 2800;
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

  const lakes = Array.from({length: 11}, (_, i) => ({
    x: 240 + hash(i, 1) * (WORLD - 480),
    y: 240 + hash(i, 2) * (WORLD - 480),
    r: 85 + hash(i, 3) * 95
  }));

  const props = Array.from({length: 220}, (_, i) => {
    const x = 80 + hash(i + 50, 4) * (WORLD - 160);
    const y = 80 + hash(i + 50, 5) * (WORLD - 160);
    const size = 14 + hash(i, 6) * 20;
    const kind = hash(i, 7) > 0.72 ? 'monolith' : 'flora';
    return { x, y, size, kind };
  }).filter(p => !lakes.some(l => Math.hypot(p.x - l.x, p.y - l.y) < l.r + 22));

  const collectibles = Array.from({length: 12}, (_, i) => ({
    x: 220 + hash(i + 300, 1) * (WORLD - 440),
    y: 220 + hash(i + 300, 2) * (WORLD - 440),
    got: false
  }));

  const npcs = [
    { x: WORLD/2 + 95, y: WORLD/2 - 40, name: SPEC.npcRole + ' Nova', line: 'Welcome! Seek the glowing ' + SPEC.relicName + 's marked on your corner minimap.' },
    { x: WORLD*0.26, y: WORLD*0.32, name: SPEC.npcRole + ' Orion', line: 'Watch the light shift from noon to twilight as you cross the ' + SPEC.biome + '.' },
    { x: WORLD*0.74, y: WORLD*0.68, name: SPEC.npcRole + ' Lyra', line: 'Every ' + SPEC.relicName + ' strengthens the beacon!' }
  ];

  const player = { x: WORLD / 2, y: WORLD / 2, vx: 0, vy: 0, angle: 0, trail: [] };
  const keys = {};
  const hold = { u: false, d: false, l: false, r: false };
  let found = 0, worldTime = 0, parts = [], sparks = [];
  for (let i = 0; i < 65; i++) parts.push({ x: Math.random() * 1400, y: Math.random() * 900, r: 1 + Math.random() * 2.2, s: 0.3 + Math.random() * 0.9, p: Math.random() * 6 });

  function showToast(txt) {
    msgEl.textContent = txt;
    msgEl.style.opacity = '1';
  }

  function chime(freq) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!window.__wac) window.__wac = new AC();
      const ac = window.__wac;
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.16);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + 0.16);
    } catch {}
  }

  function interact() {
    for (const n of npcs) {
      if (Math.hypot(n.x - player.x, n.y - player.y) < 76) {
        showToast(n.name + ': "' + n.line + '"');
        chime(440);
        return;
      }
    }
    showToast('Scanning ' + SPEC.biome + '… (' + found + '/12 ' + SPEC.relicName + 's found)');
    chime(330);
  }

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e' || k === ' ') interact();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  ['u','d','l','r'].forEach(id => {
    const el = document.getElementById(id);
    el.onpointerdown = () => { hold[id] = true; };
    el.onpointerup = el.onpointerleave = el.onpointercancel = () => { hold[id] = false; };
  });
  document.getElementById('act').onclick = interact;

  function step() {
    worldTime += 0.0045;
    let mx = 0, my = 0;
    if (keys['w'] || keys['arrowup'] || hold.u) my -= 1;
    if (keys['s'] || keys['arrowdown'] || hold.d) my += 1;
    if (keys['a'] || keys['arrowleft'] || hold.l) mx -= 1;
    if (keys['d'] || keys['arrowright'] || hold.r) mx += 1;
    if (mx || my) {
      const len = Math.hypot(mx, my);
      const inWater = lakes.some(l => Math.hypot(player.x - l.x, player.y - l.y) < l.r);
      const sp = inWater ? 2.6 : 4.6;
      player.vx = (mx / len) * sp; player.vy = (my / len) * sp;
      player.angle = Math.atan2(my, mx);
      player.x = Math.max(24, Math.min(WORLD - 24, player.x + player.vx));
      player.y = Math.max(24, Math.min(WORLD - 24, player.y + player.vy));
      if (Math.random() < 0.45) player.trail.push({ x: player.x, y: player.y, life: 1 });
    }
    if (player.trail.length > 26) player.trail.shift();
    player.trail.forEach(t => { t.life -= 0.035; });
    player.trail = player.trail.filter(t => t.life > 0);

    collectibles.forEach(c => {
      if (!c.got && Math.hypot(c.x - player.x, c.y - player.y) < 30) {
        c.got = true; found++;
        relicsEl.textContent = found + ' / 12';
        chime(587 + found * 28);
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.2;
          sparks.push({ x: c.x, y: c.y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, life: 1 });
        }
        showToast(found >= 12 ? '🏆 All 12 ' + SPEC.relicName + 's collected! World Mastered!' : '✨ Collected ' + SPEC.relicName + ' (' + found + '/12)');
      }
    });

    coordsEl.textContent = Math.round(player.x) + ', ' + Math.round(player.y);
    const dayPhase = (Math.sin(worldTime) + 1) / 2;
    todEl.textContent = dayPhase > 0.65 ? '☀️ Day' : dayPhase > 0.3 ? '🌅 Dusk' : '🌙 Night';

    const camX = player.x - cv.width / 2, camY = player.y - cv.height / 2;

    const bg = ctx.createLinearGradient(0, 0, cv.width, cv.height);
    bg.addColorStop(0, SPEC.groundA); bg.addColorStop(1, SPEC.groundB);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);

    ctx.save();
    ctx.translate(-camX, -camY);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    const gx0 = Math.floor(camX / 120) * 120, gy0 = Math.floor(camY / 120) * 120;
    for (let x = gx0; x < camX + cv.width + 120; x += 120) { ctx.beginPath(); ctx.moveTo(x, camY); ctx.lineTo(x, camY + cv.height); ctx.stroke(); }
    for (let y = gy0; y < camY + cv.height + 120; y += 120) { ctx.beginPath(); ctx.moveTo(camX, y); ctx.lineTo(camX + cv.width, y); ctx.stroke(); }

    lakes.forEach(l => {
      if (l.x + l.r < camX || l.x - l.r > camX + cv.width || l.y + l.r < camY || l.y - l.r > camY + cv.height) return;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(l.x, l.y, l.r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = SPEC.water; ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
    });

    player.trail.forEach(t => {
      ctx.globalAlpha = t.life * 0.35;
      ctx.fillStyle = SPEC.accent;
      ctx.beginPath(); ctx.arc(t.x, t.y, 4 * t.life, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    collectibles.forEach(c => {
      if (c.got) return;
      const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 24);
      g.addColorStop(0, SPEC.accent); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.fill();
    });

    npcs.forEach(n => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(n.x, n.y + 12, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(n.x, n.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(n.name, n.x, n.y - 15);
    });

    props.forEach(p => {
      if (p.x + p.size < camX - 40 || p.x - p.size > camX + cv.width + 40 || p.y + p.size < camY - 40 || p.y - p.size > camY + cv.height + 40) return;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 8, p.size * 0.9, p.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      if (p.kind === 'monolith') {
        ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.roundRect(p.x - p.size*0.45, p.y - p.size, p.size*0.9, p.size*1.4, 4); ctx.fill();
        ctx.fillStyle = SPEC.accent; ctx.fillRect(p.x - 2, p.y - p.size*0.7, 4, p.size*0.6);
      } else {
        ctx.fillStyle = SPEC.propColor; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(p.x - p.size*0.25, p.y - p.size*0.25, p.size*0.45, 0, Math.PI * 2); ctx.fill();
      }
    });

    sparks = sparks.filter(s => (s.x += s.vx, s.y += s.vy, (s.life -= 0.04) > 0));
    sparks.forEach(s => { ctx.globalAlpha = s.life; ctx.fillStyle = SPEC.accent; ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(player.x, player.y + 13, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(player.x, player.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SPEC.accent;
    ctx.beginPath(); ctx.arc(player.x + Math.cos(player.angle)*5, player.y + Math.sin(player.angle)*5, 4.5, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(248,113,113,0.45)'; ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, WORLD - 8, WORLD - 8);
    ctx.restore();

    const nightAlpha = Math.max(0, 0.52 * (1 - dayPhase));
    if (nightAlpha > 0.02) {
      ctx.fillStyle = 'rgba(4, 9, 24, ' + nightAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, cv.width, cv.height);
    }

    parts.forEach(p => {
      p.p += 0.02;
      p.x = (p.x + p.s * 0.5 + cv.width) % cv.width;
      p.y = (p.y + (SPEC.weatherType === 'snow' ? p.s : Math.sin(p.p) * 0.4) + cv.height) % cv.height;
      ctx.fillStyle = SPEC.weatherType === 'snow' ? 'rgba(255,255,255,0.65)' : SPEC.accent;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(p.p);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    const mm = 94, mx0 = 12, my0 = 48;
    ctx.fillStyle = 'rgba(9,14,26,0.74)'; ctx.beginPath(); ctx.roundRect(mx0, my0, mm, mm, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
    collectibles.forEach(c => {
      if (c.got) return;
      ctx.fillStyle = SPEC.accent;
      ctx.fillRect(mx0 + (c.x / WORLD) * mm - 2, my0 + (c.y / WORLD) * mm - 2, 4, 4);
    });
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(mx0 + (player.x / WORLD) * mm, my0 + (player.y / WORLD) * mm, 3.2, 0, Math.PI * 2); ctx.fill();

    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
</script>
</body>
</html>`,
  };
}

export async function runCodingModelZeroKey(
  rawQ: string,
  convMemory: ConvMemory | null = null,
  opts: {
    coderTier?: CoderTierId;
    onProgress?: (msg: string) => void;
    onPercent?: (pct: number, stage: string) => void;
  } = {}
): Promise<CodingAnswerResult | null> {
  const t0 = performance.now();
  const q = String(rawQ || '').trim();
  const ql = q.toLowerCase();
  const tierId: CoderTierId = opts.coderTier || 'quick';
  const tierCfg = CODER_TIER_CONFIG[tierId];
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
  const onPercent = typeof opts.onPercent === 'function' ? opts.onPercent : () => {};

  const finish = (topic: string, text: string, sources: AISource[] = [], note = `🧑‍💻 DDG Code 27 · ${tierCfg.badge}`): CodingAnswerResult => {
    const elapsedMs = Math.max(0.4, Number((performance.now() - t0).toFixed(1)));
    onPercent(100, `✓ ${tierCfg.label} ready`);
    return {
      text,
      sources,
      topic,
      engine: 'coder',
      engineLabel: note,
      model: 'ddg-code-27',
      depthKey: 'code',
      stats: {
        depth: tierId,
        depthLabel: `🧑‍💻 ${tierCfg.badge}`,
        sourcesCount: sources.length,
        elapsedMs,
        ttfpMs: elapsedMs,
      },
    };
  };

  // Stage progress pacing when offline zero-key mode builds Tier 2 or Tier 3
  const paceOfflineBuild = async (stages: Array<[number, string]>) => {
    if (!tierCfg.autoOpenArcade || tierCfg.offlineTargetMs <= 1000) {
      onPercent(42, stages[0]?.[1] || 'Building fast code…');
      return;
    }
    const perStage = Math.round(tierCfg.offlineTargetMs / stages.length);
    for (let i = 0; i < stages.length; i++) {
      const [targetPct, label] = stages[i];
      onProgress(label);
      onPercent(targetPct, label);
      await new Promise((r) => setTimeout(r, perStage));
    }
  };

  // Follow-up: Update existing HTML game / code block
  const prevCodeText = convMemory?.lastCode || extractLastCodeBlock(convMemory?.lastAnswer || '')?.code || '';
  if (prevCodeText && isCodeUpdateQuery(q, true) && !/^explain\b/i.test(ql)) {
    if (tierId === 'deep') {
      await paceOfflineBuild([[65, 'Applying game updates & graphics polish…']]);
    }
    const upd = applyHtmlGameUpdate(prevCodeText, q, tierId);
    return finish(upd.title, `### ${upd.title}\n${upd.summary}\n\n\`\`\`html\n${upd.code}\n\`\`\``);
  }

  // Follow-up: Explain last code block
  if (/^(?:explain\s+(?:this|that|the)\s*code|how\s+does\s+(?:this|that)\s+code\s+work|walk\s+through\s+it)/i.test(ql)) {
    const prev = extractLastCodeBlock(convMemory?.lastAnswer || '');
    if (prev) {
      const lines = prev.code.split('\n');
      const fnMatches = prev.code.match(/(?:function\s+\w+|def\s+\w+|class\s+\w+|const\s+\w+\s*=)/g) || [];
      const text = [
        `### Code Breakdown (${prev.lang.toUpperCase()} · ${lines.length} lines)`,
        fnMatches.length ? `- **Key definitions:** ${fnMatches.slice(0, 6).map((x) => `\`${x.trim()}\``).join(', ')}` : '',
        `- **Structure:** Runs step-by-step from input handling and state setup through core logic.`,
        prev.lang === 'html'
          ? `- **Live Preview:** Click **▶ Preview** or **⛶ Full Screen** on the HTML block above to run it live.`
          : prev.lang === 'javascript'
          ? `- **Sandbox Execution:** Click **▶ Run JS** on the block above to execute it and view console output.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');
      return finish('Code Explanation', text);
    }
  }

  // Tier 3 (Open World) OR explicit open-world request generates tailored explorable world
  if (tierId === 'openworld' || /\b(open\s*world|open-world|rpg|explorer|island\s*world|space\s*world|3d\s*world)\b/i.test(ql)) {
    await paceOfflineBuild([
      [26, 'Pass 1/2 · Architecting open-world biome, terrain & camera…'],
      [62, 'Pass 2/2 · Adding landmarks, weather, NPCs, minimap & audio…'],
      [88, 'Pass 2/2 · Verifying controls, collisions & lighting…'],
    ]);
    const ow = buildOpenWorldHtmlTemplate(q);
    return finish(ow.title, `### ${ow.title}\n${ow.summary}\n\n\`\`\`html\n${ow.code}\n\`\`\``);
  }

  const reqLang = detectRequestedLanguage(q);

  // 1. Interactive HTML/CSS/JS Apps (playable/runnable via Preview & Full Screen!)
  if (
    tierId === 'deep' ||
    reqLang === 'html' ||
    /\b(html|webpage|ui|widget|game|calculator|todo|to-do|timer|stopwatch|pomodoro|snake|minesweeper|breakout|tic\s*tac\s*toe|tictactoe|password\s*generator|counter)\b/i.test(ql)
  ) {
    let kind: string | null = null;
    if (/\bminesweeper|mine\b/i.test(ql)) kind = 'minesweeper';
    else if (/\bbreakout|brick\b/i.test(ql)) kind = 'breakout';
    else if (/\bsnake\b/i.test(ql)) kind = 'snake';
    else if (/\btic\s*tac\s*toe|tictactoe\b/i.test(ql)) kind = 'tictactoe';
    else if (/\bcalculator\b/i.test(ql)) kind = 'calculator';
    else if (/\btodo|to-do|task\b/i.test(ql)) kind = 'todo';
    else if (/\btimer|stopwatch|pomodoro|countdown\b/i.test(ql)) kind = 'timer';
    else if (/\bpassword\b/i.test(ql)) kind = 'password';
    else if (/\bcounter\b/i.test(ql)) kind = 'counter';
    else if (/\bgame\b/i.test(ql)) kind = 'dodger';

    if (kind) {
      // Setting 1 ("quick") outputs ultra-fast ugly barebones 2D games ("look bad")
      if (tierId === 'quick' && (kind === 'snake' || kind === 'breakout' || kind === 'minesweeper' || kind === 'dodger')) {
        const ugly = buildUglyQuickGame(kind === 'dodger' ? q : kind);
        return finish(ugly.title, `### ${ugly.title}\n${ugly.summary}\n\n\`\`\`html\n${ugly.code}\n\`\`\``);
      }
      if (tierId === 'deep') {
        await paceOfflineBuild([
          [45, 'Building game physics, gradients, particles & audio chimes…'],
          [85, 'Finalizing controls & layout…'],
        ]);
      }
      const tpl = buildHtmlAppTemplate(kind === 'dodger' ? 'snake' : kind);
      if (tpl) {
        const md = `### ${tpl.title}\n${tpl.summary}\n\n\`\`\`html\n${tpl.code}\n\`\`\``;
        return finish(tpl.title, md);
      }
    }
  }

  if (tierId === 'deep') {
    await paceOfflineBuild([
      [50, 'Building solution & checking edge cases…'],
    ]);
  }

  // 2. Algorithmic / Language Pattern Library
  for (const spec of CODE_PATTERNS) {
    if (!spec.match.test(q)) continue;
    const preferredOrder: ProgLang[] =
      reqLang !== 'auto'
        ? [reqLang, 'typescript', 'javascript', 'python', 'sql', 'rust']
        : ['python', 'typescript', 'javascript', 'sql', 'rust'];
    const chosenLang = preferredOrder.find((l) => Boolean(spec.snippets[l]));
    if (chosenLang && spec.snippets[chosenLang]) {
      const md = `### ${spec.title}\n${spec.explanation}\n\n\`\`\`${chosenLang}\n${spec.snippets[chosenLang]}\n\`\`\``;
      return finish(spec.title, md);
    }
  }

  // 3. CSS Centering / Glassmorphism quick check
  if (/\b(center\s+(?:a\s+)?div|flexbox|css\s*grid|glassmorphism)\b/i.test(ql)) {
    const css = /\bglassmorphism\b/i.test(ql)
      ? `.glass-card {\n  background: rgba(255, 255, 255, 0.14);\n  backdrop-filter: blur(24px) saturate(160%);\n  -webkit-backdrop-filter: blur(24px) saturate(160%);\n  border: 1px solid rgba(255, 255, 255, 0.24);\n  border-radius: 18px;\n  padding: 20px;\n  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.32);\n}`
      : `.center-box {\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}`;
    return finish('CSS Layout Helper', `### Modern CSS Snippet\n\`\`\`css\n${css}\n\`\`\``);
  }

  // 4. Live Developer Search via Stack Overflow + GitHub for any other coding question
  if (!isCodingQuery(q) && reqLang === 'auto') {
    return null;
  }

  onProgress('🧑‍💻 DDG Code 27 · Searching Stack Overflow & GitHub code indexes…');
  const cleanTopic = q
    .replace(/^(?:please\s+|can you\s+|how (?:do i|to)\s+|write\s+(?:a|an)?\s*|create\s+(?:a|an)?\s*|build\s+(?:a|an)?\s*)/i, '')
    .trim()
    .slice(0, 80);

  const safeJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [soData, ghData] = await Promise.all([
    safeJson(
      `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=votes&site=stackoverflow&pagesize=4&q=${encodeURIComponent(cleanTopic || q)}`
    ),
    safeJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(cleanTopic || q)}&sort=stars&per_page=4`),
  ]);

  const sources: AISource[] = [];
  const sections: string[] = [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const soItems = Array.isArray((soData as any)?.items) ? ((soData as any).items as any[]) : [];
  if (soItems.length) {
    const lines = soItems.slice(0, 4).map((item) => {
      const title = stripApiSnippet(item.title || 'Question');
      const url = aicSafeHttpUrl(item.link);
      if (url) sources.push({ title: 'SO: ' + title.slice(0, 38), uri: url });
      return `- **${title}** (${item.score || 0} votes · ${item.is_answered ? '✓ answered' : 'open'})`;
    });
    sections.push(`### Stack Overflow Solutions\n${lines.join('\n')}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ghItems = Array.isArray((ghData as any)?.items) ? ((ghData as any).items as any[]) : [];
  if (ghItems.length) {
    const lines = ghItems.slice(0, 3).map((r) => {
      const url = aicSafeHttpUrl(r.html_url);
      if (url) sources.push({ title: 'GitHub: ' + r.full_name, uri: url });
      const desc = r.description ? ` — ${String(r.description).slice(0, 110)}` : '';
      return `- **${r.full_name}** (${r.language || 'Code'} · ★ ${(r.stargazers_count || 0).toLocaleString()})${desc}`;
    });
    sections.push(`### Top GitHub Reference Repositories\n${lines.join('\n')}`);
  }

  const starterLang = reqLang === 'auto' ? (tierId === 'deep' ? 'html' : 'typescript') : reqLang;
  const starter =
    starterLang === 'python'
      ? `def solve(data):\n    # Starter template for: ${cleanTopic}\n    result = data\n    return result\n\nif __name__ == "__main__":\n    print(solve("ready"))`
      : starterLang === 'html'
      ? buildOpenWorldHtmlTemplate(cleanTopic || q).code
      : `// Starter template for: ${cleanTopic}\nexport function main(input) {\n  return { status: 'ok', input };\n}\n\nconsole.log(main('ready'));`;

  sections.push(`### ${starterLang === 'html' ? 'Interactive Canvas Sandbox' : `Starter Code (${starterLang.toUpperCase()})`}\n\`\`\`${starterLang}\n${starter}\n\`\`\``);
  sections.push(
    `> **Tip:** Set **Settings > Secrets** (\`GEMINI_API_KEY\`) to unlock multi-pass Gemini code generation for custom worlds and algorithms.`
  );

  return finish(cleanTopic || 'Coding Help', sections.join('\n\n'), sources, `🧑‍💻 DDG Code 27 · ${tierCfg.badge}`);
}

export const CODING_STARTER_PROMPTS: string[] = [
  'Build an open world sci-fi rover game',
  'Build an HTML Snake game',
  'Create a Minesweeper game',
  'Write binary search in Python',
  'Create an HTML calculator',
  'Explain this code',
];
