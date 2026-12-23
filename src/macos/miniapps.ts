import { mk, toast } from './utils';

/* ============================================
   HELPERS
   ============================================ */
function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function isTopWindow(body: HTMLElement): boolean {
  const mine = body.closest('.window') as HTMLElement | null;
  if (!mine || mine.classList.contains('minimized')) return false;
  const myZ = Number(mine.style.zIndex || 0);
  const all = document.querySelectorAll<HTMLElement>('#windows-layer .window');
  let maxZ = -1;
  all.forEach((el) => {
    if (el.classList.contains('minimized')) return;
    const z = Number(el.style.zIndex || 0);
    if (z > maxZ) maxZ = z;
  });
  return myZ >= maxZ;
}

function readJsonLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonLS(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota/private-mode errors
  }
}

function playSoftChime(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1100);
  } catch {
    // ignore blocked audio
  }
}

/* ============================================
   1. FOCUS TIMER (POMODORO)
   ============================================ */
type PomoMode = 'focus' | 'short' | 'long';
const POMO_MODES: Record<PomoMode, { label: string; secs: number; color: string }> = {
  focus: { label: 'Focus', secs: 25 * 60, color: '#ef4444' },
  short: { label: 'Short Break', secs: 5 * 60, color: '#10b981' },
  long: { label: 'Long Break', secs: 15 * 60, color: '#3b82f6' },
};
const POMO_LS_KEY = 'gg27_pomo_v1';

export function mountPomodoro(body: HTMLElement): void {
  body.innerHTML = '';
  const saved = readJsonLS<{ sessions: number; sound: boolean }>(POMO_LS_KEY, { sessions: 0, sound: true });

  let mode: PomoMode = 'focus';
  let totalSecs = POMO_MODES.focus.secs;
  let remaining = totalSecs;
  let running = false;
  let sessions = typeof saved.sessions === 'number' ? saved.sessions : 0;
  let soundOn = saved.sound !== false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const wrap = mk('div', 'ma-shell ma-pomo');

  const modeBar = mk('div', 'ma-seg-bar');
  const modeBtns: Record<PomoMode, HTMLButtonElement> = {} as Record<PomoMode, HTMLButtonElement>;
  (Object.keys(POMO_MODES) as PomoMode[]).forEach((m) => {
    const b = mk('button', `ma-seg-btn${m === mode ? ' active' : ''}`, POMO_MODES[m].label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => {
      stopTimer();
      mode = m;
      totalSecs = POMO_MODES[m].secs;
      remaining = totalSecs;
      syncUI();
    };
    modeBtns[m] = b;
    modeBar.appendChild(b);
  });

  const ringWrap = mk('div', 'ma-pomo-ring-wrap');
  const svgNS = 'http://www.w3.org/2000/svg';
  const radius = 84;
  const circ = 2 * Math.PI * radius;
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'ma-pomo-svg');
  const track = document.createElementNS(svgNS, 'circle');
  track.setAttribute('cx', '100');
  track.setAttribute('cy', '100');
  track.setAttribute('r', String(radius));
  track.setAttribute('class', 'ma-pomo-track');
  const prog = document.createElementNS(svgNS, 'circle');
  prog.setAttribute('cx', '100');
  prog.setAttribute('cy', '100');
  prog.setAttribute('r', String(radius));
  prog.setAttribute('class', 'ma-pomo-prog');
  prog.setAttribute('stroke-dasharray', String(circ));
  svg.append(track, prog);

  const timeOverlay = mk('div', 'ma-pomo-center');
  const timeEl = mk('div', 'ma-pomo-time', '25:00');
  const subEl = mk('div', 'ma-pomo-sub', 'Ready to focus');
  timeOverlay.append(timeEl, subEl);
  ringWrap.append(svg, timeOverlay);

  const ctrlRow = mk('div', 'ma-btn-row');
  const toggleBtn = mk('button', 'ma-btn primary', 'Start') as HTMLButtonElement;
  toggleBtn.type = 'button';
  const resetBtn = mk('button', 'ma-btn', 'Reset') as HTMLButtonElement;
  resetBtn.type = 'button';
  const plusBtn = mk('button', 'ma-btn', '+1 min') as HTMLButtonElement;
  plusBtn.type = 'button';
  ctrlRow.append(toggleBtn, resetBtn, plusBtn);

  const foot = mk('div', 'ma-pomo-foot');
  const countEl = mk('div', 'ma-muted', '');
  const soundBtn = mk('button', 'ma-chip-btn', '') as HTMLButtonElement;
  soundBtn.type = 'button';
  soundBtn.onclick = () => {
    soundOn = !soundOn;
    writeJsonLS(POMO_LS_KEY, { sessions, sound: soundOn });
    syncUI();
  };
  foot.append(countEl, soundBtn);

  function stopTimer(): void {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function syncUI(): void {
    (Object.keys(POMO_MODES) as PomoMode[]).forEach((m) => {
      modeBtns[m].classList.toggle('active', m === mode);
    });
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timeEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const frac = totalSecs > 0 ? Math.max(0, Math.min(1, remaining / totalSecs)) : 0;
    prog.setAttribute('stroke-dashoffset', String(circ * (1 - frac)));
    prog.style.stroke = POMO_MODES[mode].color;
    subEl.textContent = running ? `${POMO_MODES[mode].label} running` : remaining === 0 ? 'Complete!' : `Ready · ${POMO_MODES[mode].label}`;
    toggleBtn.textContent = running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start';
    toggleBtn.style.background = running ? '' : POMO_MODES[mode].color;
    countEl.textContent = `Completed focus sessions: ${sessions}`;
    soundBtn.textContent = soundOn ? 'Chime: On' : 'Chime: Off';
    soundBtn.classList.toggle('on', soundOn);
  }

  toggleBtn.onclick = () => {
    if (running) {
      stopTimer();
      syncUI();
      return;
    }
    if (remaining <= 0) remaining = totalSecs;
    running = true;
    syncUI();
    timer = setInterval(() => {
      if (!body.isConnected) {
        stopTimer();
        return;
      }
      remaining = Math.max(0, remaining - 1);
      if (remaining === 0) {
        stopTimer();
        if (mode === 'focus') {
          sessions += 1;
          writeJsonLS(POMO_LS_KEY, { sessions, sound: soundOn });
        }
        if (soundOn) playSoftChime();
        toast('Focus Timer', `${POMO_MODES[mode].label} finished!`, '⏱️');
      }
      syncUI();
    }, 1000);
  };

  resetBtn.onclick = () => {
    stopTimer();
    remaining = totalSecs;
    syncUI();
  };

  plusBtn.onclick = () => {
    totalSecs += 60;
    remaining += 60;
    syncUI();
  };

  wrap.append(modeBar, ringWrap, ctrlRow, foot);
  body.appendChild(wrap);
  syncUI();
}

/* ============================================
   2. TASKS (TO-DO LIST)
   ============================================ */
interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  high: boolean;
}
const TODOS_LS_KEY = 'gg27_todos_v1';

export function mountTodos(body: HTMLElement): void {
  body.innerHTML = '';
  const initial: TodoItem[] = readJsonLS<TodoItem[]>(TODOS_LS_KEY, [
    { id: 't1', text: 'Try out Drive Mad or Slope in the App Store', done: false, high: false },
    { id: 't2', text: 'Finish today’s focus block', done: false, high: true },
  ]);
  let items = Array.isArray(initial) ? initial : [];
  let filter: 'all' | 'active' | 'done' = 'all';
  let highPri = false;

  const wrap = mk('div', 'ma-shell ma-todos');

  const form = mk('form', 'ma-todo-form') as HTMLFormElement;
  const input = mk('input', 'ma-input') as HTMLInputElement;
  input.type = 'text';
  input.placeholder = 'Add a task…';
  input.maxLength = 120;
  const priBtn = mk('button', 'ma-chip-btn', 'Priority') as HTMLButtonElement;
  priBtn.type = 'button';
  priBtn.title = 'Toggle high priority';
  priBtn.onclick = () => {
    highPri = !highPri;
    priBtn.classList.toggle('on-red', highPri);
    priBtn.textContent = highPri ? 'High' : 'Priority';
  };
  const addBtn = mk('button', 'ma-btn primary', 'Add') as HTMLButtonElement;
  addBtn.type = 'submit';
  form.append(input, priBtn, addBtn);

  const filterBar = mk('div', 'ma-todo-bar');
  const seg = mk('div', 'ma-seg-bar compact');
  const filterBtns: Record<'all' | 'active' | 'done', HTMLButtonElement> = {} as Record<'all' | 'active' | 'done', HTMLButtonElement>;
  (['all', 'active', 'done'] as const).forEach((f) => {
    const b = mk('button', `ma-seg-btn${f === filter ? ' active' : ''}`, f[0].toUpperCase() + f.slice(1)) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => {
      filter = f;
      render();
    };
    filterBtns[f] = b;
    seg.appendChild(b);
  });
  const clearDoneBtn = mk('button', 'ma-link-btn', 'Clear done') as HTMLButtonElement;
  clearDoneBtn.type = 'button';
  clearDoneBtn.onclick = () => {
    items = items.filter((i) => !i.done);
    save();
    render();
  };
  filterBar.append(seg, clearDoneBtn);

  const list = mk('div', 'ma-todo-list');
  const foot = mk('div', 'ma-muted ma-todo-foot');

  function save(): void {
    writeJsonLS(TODOS_LS_KEY, items);
  }

  function render(): void {
    (['all', 'active', 'done'] as const).forEach((f) => filterBtns[f].classList.toggle('active', f === filter));
    const shown = items.filter((i) => (filter === 'active' ? !i.done : filter === 'done' ? i.done : true));
    list.innerHTML = '';
    if (!shown.length) {
      list.appendChild(
        mk('div', 'ma-empty', filter === 'done' ? 'No completed tasks yet.' : 'All clear! Add a task above.')
      );
    } else {
      shown.forEach((item) => {
        const row = mk('div', `ma-todo-row${item.done ? ' done' : ''}`);
        const check = mk('button', `ma-check${item.done ? ' checked' : ''}`, item.done ? '✓' : '') as HTMLButtonElement;
        check.type = 'button';
        check.setAttribute('aria-label', item.done ? 'Mark active' : 'Mark complete');
        check.onclick = () => {
          item.done = !item.done;
          save();
          render();
        };
        const txt = mk('span', 'ma-todo-text', item.text);
        if (item.high && !item.done) {
          txt.prepend(mk('span', 'ma-pri-dot'));
        }
        const del = mk('button', 'ma-del-btn', '×') as HTMLButtonElement;
        del.type = 'button';
        del.setAttribute('aria-label', 'Delete task');
        del.onclick = () => {
          items = items.filter((t) => t.id !== item.id);
          save();
          render();
        };
        row.append(check, txt, del);
        list.appendChild(row);
      });
    }
    const left = items.filter((i) => !i.done).length;
    const doneCount = items.length - left;
    foot.textContent = `${left} remaining · ${doneCount} completed`;
    clearDoneBtn.style.visibility = doneCount > 0 ? 'visible' : 'hidden';
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    items.unshift({ id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text: val, done: false, high: highPri });
    input.value = '';
    save();
    render();
  };

  wrap.append(form, filterBar, list, foot);
  body.appendChild(wrap);
  render();
}

/* ============================================
   3. 2048 PUZZLE GAME
   ============================================ */
const BEST_2048_LS = 'gg27_2048_best_v1';
const TILE_COLORS: Record<number, [string, string]> = {
  2: ['#eee4da', '#776e65'],
  4: ['#ede0c8', '#776e65'],
  8: ['#f2b179', '#ffffff'],
  16: ['#f59563', '#ffffff'],
  32: ['#f67c5f', '#ffffff'],
  64: ['#f65e3b', '#ffffff'],
  128: ['#edcf72', '#ffffff'],
  256: ['#edcc61', '#ffffff'],
  512: ['#edc850', '#ffffff'],
  1024: ['#edc53f', '#ffffff'],
  2048: ['#edc22e', '#ffffff'],
};

export function mountGame2048(body: HTMLElement): void {
  body.innerHTML = '';
  let board: number[][] = [];
  let score = 0;
  let best = readJsonLS<number>(BEST_2048_LS, 0);
  let won = false;
  let keepGoing = false;
  let gameOver = false;

  const wrap = mk('div', 'ma-shell ma-2048');
  wrap.tabIndex = 0;

  const top = mk('div', 'ma-game-top');
  const scoreRow = mk('div', 'ma-score-row');
  const scoreVal = mk('span', 'ma-score-val', '0');
  const bestVal = mk('span', 'ma-score-val', String(best));
  const sBox = mk('div', 'ma-score-box');
  sBox.append(mk('span', 'ma-score-lbl', 'Score'), scoreVal);
  const bBox = mk('div', 'ma-score-box');
  bBox.append(mk('span', 'ma-score-lbl', 'Best'), bestVal);
  scoreRow.append(sBox, bBox);

  const newBtn = mk('button', 'ma-btn primary', 'New Game') as HTMLButtonElement;
  newBtn.type = 'button';
  top.append(scoreRow, newBtn);

  const boardWrap = mk('div', 'ma-2048-wrap');
  const grid = mk('div', 'ma-2048-grid');
  const overlay = mk('div', 'ma-game-overlay');
  overlay.hidden = true;
  boardWrap.append(grid, overlay);

  const hint = mk('div', 'ma-muted ma-center', 'Use Arrow keys, WASD, or swipe to merge tiles to 2048');

  const pad = mk('div', 'ma-dpad');
  const padUp = mk('button', 'ma-dpad-btn up', '↑') as HTMLButtonElement;
  const padLeft = mk('button', 'ma-dpad-btn left', '←') as HTMLButtonElement;
  const padDown = mk('button', 'ma-dpad-btn down', '↓') as HTMLButtonElement;
  const padRight = mk('button', 'ma-dpad-btn right', '→') as HTMLButtonElement;
  [padUp, padLeft, padDown, padRight].forEach((b) => (b.type = 'button'));
  padUp.onclick = () => move('up');
  padLeft.onclick = () => move('left');
  padDown.onclick = () => move('down');
  padRight.onclick = () => move('right');
  pad.append(padUp, padLeft, padDown, padRight);

  function addRandomTile(): void {
    const empty: Array<[number, number]> = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (board[r][c] === 0) empty.push([r, c]);
      }
    }
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    board[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function slideLine(line: number[]): { out: number[]; gained: number } {
    const nz = line.filter((n) => n !== 0);
    const out: number[] = [];
    let gained = 0;
    for (let i = 0; i < nz.length; i++) {
      if (nz[i] === nz[i + 1]) {
        const merged = nz[i] * 2;
        out.push(merged);
        gained += merged;
        if (merged === 2048) won = true;
        i++;
      } else {
        out.push(nz[i]);
      }
    }
    while (out.length < 4) out.push(0);
    return { out, gained };
  }

  function canMove(): boolean {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (board[r][c] === 0) return true;
        if (r < 3 && board[r][c] === board[r + 1][c]) return true;
        if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      }
    }
    return false;
  }

  function move(dir: 'left' | 'right' | 'up' | 'down'): void {
    if (gameOver || (won && !keepGoing)) return;
    let moved = false;
    let gained = 0;
    const next = board.map((r) => [...r]);

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < 4; r++) {
        const src = dir === 'left' ? next[r] : [...next[r]].reverse();
        const res = slideLine(src);
        const finalLine = dir === 'left' ? res.out : res.out.reverse();
        if (finalLine.some((v, idx) => v !== board[r][idx])) moved = true;
        next[r] = finalLine;
        gained += res.gained;
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
        const src = dir === 'up' ? col : [...col].reverse();
        const res = slideLine(src);
        const finalCol = dir === 'up' ? res.out : res.out.reverse();
        for (let r = 0; r < 4; r++) {
          if (finalCol[r] !== board[r][c]) moved = true;
          next[r][c] = finalCol[r];
        }
        gained += res.gained;
      }
    }

    if (!moved) return;
    board = next;
    score += gained;
    if (score > best) {
      best = score;
      writeJsonLS(BEST_2048_LS, best);
    }
    addRandomTile();
    if (!canMove()) gameOver = true;
    render();
  }

  function render(): void {
    scoreVal.textContent = String(score);
    bestVal.textContent = String(best);
    grid.innerHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = board[r][c];
        const cell = mk('div', `ma-2048-cell${val ? ' filled' : ''}`, val ? String(val) : '');
        if (val) {
          const [bg, fg] = TILE_COLORS[val] || ['#0f172a', '#ffffff'];
          cell.style.background = bg;
          cell.style.color = fg;
          cell.style.fontSize = val >= 1024 ? '18px' : val >= 128 ? '22px' : '26px';
        }
        grid.appendChild(cell);
      }
    }

    if (won && !keepGoing) {
      overlay.hidden = false;
      overlay.innerHTML = '';
      overlay.append(mk('div', 'ma-overlay-title', 'You reached 2048!'));
      const btns = mk('div', 'ma-btn-row');
      const cont = mk('button', 'ma-btn primary', 'Keep Going') as HTMLButtonElement;
      cont.type = 'button';
      cont.onclick = () => {
        keepGoing = true;
        render();
      };
      const restart = mk('button', 'ma-btn', 'Restart') as HTMLButtonElement;
      restart.type = 'button';
      restart.onclick = reset;
      btns.append(cont, restart);
      overlay.appendChild(btns);
    } else if (gameOver) {
      overlay.hidden = false;
      overlay.innerHTML = '';
      overlay.append(mk('div', 'ma-overlay-title', 'No moves left'));
      const restart = mk('button', 'ma-btn primary', 'Play Again') as HTMLButtonElement;
      restart.type = 'button';
      restart.onclick = reset;
      overlay.appendChild(restart);
    } else {
      overlay.hidden = true;
    }
  }

  function reset(): void {
    board = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    score = 0;
    won = false;
    keepGoing = false;
    gameOver = false;
    addRandomTile();
    addRandomTile();
    render();
    wrap.focus();
  }

  newBtn.onclick = reset;

  // Touch swipe
  let sx = 0;
  let sy = 0;
  boardWrap.ontouchstart = (e) => {
    const t = e.touches[0];
    sx = t.clientX;
    sy = t.clientY;
  };
  boardWrap.ontouchend = (e) => {
    const t = e.changedTouches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };

  const onKey = (e: KeyboardEvent) => {
    if (!body.isConnected) {
      window.removeEventListener('keydown', onKey);
      return;
    }
    if (isTypingTarget(e.target)) return;
    if (!isTopWindow(body) && document.activeElement !== wrap) return;
    const map: Record<string, 'left' | 'right' | 'up' | 'down'> = {
      ArrowLeft: 'left',
      a: 'left',
      A: 'left',
      ArrowRight: 'right',
      d: 'right',
      D: 'right',
      ArrowUp: 'up',
      w: 'up',
      W: 'up',
      ArrowDown: 'down',
      s: 'down',
      S: 'down',
    };
    const dir = map[e.key];
    if (dir) {
      e.preventDefault();
      move(dir);
    }
  };
  window.addEventListener('keydown', onKey);

  wrap.append(top, boardWrap, hint, pad);
  body.appendChild(wrap);
  reset();
}

/* ============================================
   4. SNAKE ARCADE
   ============================================ */
const BEST_SNAKE_LS = 'gg27_snake_best_v1';

export function mountSnake(body: HTMLElement): void {
  body.innerHTML = '';
  const GRID = 18;
  const CELL = 18;
  const SIZE = GRID * CELL;

  type Pt = { x: number; y: number };
  let snake: Pt[] = [];
  let dir: Pt = { x: 1, y: 0 };
  let nextDir: Pt = { x: 1, y: 0 };
  let food: Pt = { x: 12, y: 9 };
  let score = 0;
  let best = readJsonLS<number>(BEST_SNAKE_LS, 0);
  let speedMs = 120;
  let state: 'idle' | 'playing' | 'paused' | 'over' = 'idle';
  let timer: ReturnType<typeof setInterval> | null = null;

  const wrap = mk('div', 'ma-shell ma-snake');
  wrap.tabIndex = 0;

  const top = mk('div', 'ma-game-top');
  const scoreRow = mk('div', 'ma-score-row');
  const sVal = mk('span', 'ma-score-val', '0');
  const bVal = mk('span', 'ma-score-val', String(best));
  const sBox = mk('div', 'ma-score-box');
  sBox.append(mk('span', 'ma-score-lbl', 'Score'), sVal);
  const bBox = mk('div', 'ma-score-box');
  bBox.append(mk('span', 'ma-score-lbl', 'Best'), bVal);
  scoreRow.append(sBox, bBox);

  const speedSeg = mk('div', 'ma-seg-bar compact');
  const speeds: Array<[string, number]> = [
    ['Relaxed', 170],
    ['Classic', 120],
    ['Fast', 80],
  ];
  const speedBtns: HTMLButtonElement[] = [];
  speeds.forEach(([label, ms]) => {
    const b = mk('button', `ma-seg-btn${ms === speedMs ? ' active' : ''}`, label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => {
      speedMs = ms;
      speedBtns.forEach((sb, idx) => sb.classList.toggle('active', speeds[idx][1] === speedMs));
      if (state === 'playing') {
        stopLoop();
        startLoop();
      }
    };
    speedBtns.push(b);
    speedSeg.appendChild(b);
  });
  top.append(scoreRow, speedSeg);

  const stage = mk('div', 'ma-snake-stage');
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.className = 'ma-snake-canvas';
  const ctx = canvas.getContext('2d')!;
  const overlay = mk('div', 'ma-game-overlay');
  stage.append(canvas, overlay);

  const ctrls = mk('div', 'ma-btn-row');
  const startBtn = mk('button', 'ma-btn primary', 'Play') as HTMLButtonElement;
  startBtn.type = 'button';
  const restartBtn = mk('button', 'ma-btn', 'Restart') as HTMLButtonElement;
  restartBtn.type = 'button';
  ctrls.append(startBtn, restartBtn);

  const pad = mk('div', 'ma-dpad');
  const pUp = mk('button', 'ma-dpad-btn up', '↑') as HTMLButtonElement;
  const pLeft = mk('button', 'ma-dpad-btn left', '←') as HTMLButtonElement;
  const pDown = mk('button', 'ma-dpad-btn down', '↓') as HTMLButtonElement;
  const pRight = mk('button', 'ma-dpad-btn right', '→') as HTMLButtonElement;
  [pUp, pLeft, pDown, pRight].forEach((b) => (b.type = 'button'));
  pUp.onclick = () => setDir(0, -1);
  pLeft.onclick = () => setDir(-1, 0);
  pDown.onclick = () => setDir(0, 1);
  pRight.onclick = () => setDir(1, 0);
  pad.append(pUp, pLeft, pDown, pRight);

  function spawnFood(): void {
    const taken = new Set(snake.map((p) => `${p.x},${p.y}`));
    const empty: Pt[] = [];
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (!taken.has(`${x},${y}`)) empty.push({ x, y });
      }
    }
    if (empty.length) food = empty[Math.floor(Math.random() * empty.length)];
  }

  function resetGame(): void {
    stopLoop();
    snake = [
      { x: 6, y: 9 },
      { x: 5, y: 9 },
      { x: 4, y: 9 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    state = 'idle';
    spawnFood();
    sVal.textContent = '0';
    draw();
    syncOverlay();
  }

  function setDir(x: number, y: number): void {
    if (state === 'idle') {
      state = 'playing';
      startLoop();
      syncOverlay();
    }
    if (state !== 'playing') return;
    if (x === -dir.x && y === -dir.y) return;
    nextDir = { x, y };
  }

  function stopLoop(): void {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function startLoop(): void {
    stopLoop();
    timer = setInterval(tick, speedMs);
  }

  function tick(): void {
    if (!body.isConnected) {
      stopLoop();
      return;
    }
    if (state !== 'playing') return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
    const hitSelf = snake.some((p) => p.x === head.x && p.y === head.y);
    if (hitWall || hitSelf) {
      state = 'over';
      stopLoop();
      draw();
      syncOverlay();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 1;
      sVal.textContent = String(score);
      if (score > best) {
        best = score;
        bVal.textContent = String(best);
        writeJsonLS(BEST_SNAKE_LS, best);
      }
      spawnFood();
    } else {
      snake.pop();
    }
    draw();
  }

  function draw(): void {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // subtle checkerboard
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // food
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();

    // snake
    snake.forEach((p, idx) => {
      const padPx = idx === 0 ? 1 : 2;
      ctx.fillStyle = idx === 0 ? '#4ade80' : '#16a34a';
      ctx.beginPath();
      ctx.roundRect(p.x * CELL + padPx, p.y * CELL + padPx, CELL - padPx * 2, CELL - padPx * 2, 5);
      ctx.fill();
    });
  }

  function syncOverlay(): void {
    if (state === 'playing') {
      overlay.hidden = true;
      startBtn.textContent = 'Pause';
      return;
    }
    overlay.hidden = false;
    overlay.innerHTML = '';
    if (state === 'idle') {
      overlay.append(mk('div', 'ma-overlay-title', 'Press Play or Arrows'));
      startBtn.textContent = 'Play';
    } else if (state === 'paused') {
      overlay.append(mk('div', 'ma-overlay-title', 'Paused'));
      startBtn.textContent = 'Resume';
    } else {
      overlay.append(mk('div', 'ma-overlay-title', `Game Over · Score ${score}`));
      const retry = mk('button', 'ma-btn primary', 'Play Again') as HTMLButtonElement;
      retry.type = 'button';
      retry.onclick = () => {
        resetGame();
        state = 'playing';
        startLoop();
        syncOverlay();
      };
      overlay.appendChild(retry);
      startBtn.textContent = 'Play';
    }
  }

  startBtn.onclick = () => {
    if (state === 'playing') {
      state = 'paused';
      stopLoop();
    } else if (state === 'paused' || state === 'idle') {
      state = 'playing';
      startLoop();
    } else {
      resetGame();
      state = 'playing';
      startLoop();
    }
    syncOverlay();
    wrap.focus();
  };

  restartBtn.onclick = () => {
    resetGame();
    state = 'playing';
    startLoop();
    syncOverlay();
    wrap.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (!body.isConnected) {
      stopLoop();
      window.removeEventListener('keydown', onKey);
      return;
    }
    if (isTypingTarget(e.target)) return;
    if (!isTopWindow(body) && document.activeElement !== wrap) return;
    if (e.key === ' ') {
      e.preventDefault();
      startBtn.click();
      return;
    }
    const map: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      w: [0, -1],
      W: [0, -1],
      ArrowDown: [0, 1],
      s: [0, 1],
      S: [0, 1],
      ArrowLeft: [-1, 0],
      a: [-1, 0],
      A: [-1, 0],
      ArrowRight: [1, 0],
      d: [1, 0],
      D: [1, 0],
    };
    const d = map[e.key];
    if (d) {
      e.preventDefault();
      setDir(d[0], d[1]);
    }
  };
  window.addEventListener('keydown', onKey);

  wrap.append(top, stage, ctrls, pad);
  body.appendChild(wrap);
  resetGame();
}

/* ============================================
   5. PIXEL STUDIO
   ============================================ */
const PIXEL_LS_KEY = 'gg27_pixel_v1';
const PIXEL_SIZE = 16;
const PIXEL_PALETTE = [
  '#0f172a',
  '#475569',
  '#f8fafc',
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#92400e',
];

export function mountPixelPaint(body: HTMLElement): void {
  body.innerHTML = '';
  const blank = (): string[] => Array(PIXEL_SIZE * PIXEL_SIZE).fill('');
  const saved = readJsonLS<string[]>(PIXEL_LS_KEY, blank());
  let pixels = Array.isArray(saved) && saved.length === PIXEL_SIZE * PIXEL_SIZE ? saved : blank();
  let history: string[][] = [];
  let tool: 'brush' | 'fill' | 'eraser' = 'brush';
  let color = '#3b82f6';
  let showGrid = true;
  let painting = false;

  const wrap = mk('div', 'ma-shell ma-pixel');

  const toolBar = mk('div', 'ma-pixel-tools');
  const toolBtns: Record<'brush' | 'fill' | 'eraser', HTMLButtonElement> = {} as Record<'brush' | 'fill' | 'eraser', HTMLButtonElement>;
  (
    [
      ['brush', 'Brush'],
      ['fill', 'Fill'],
      ['eraser', 'Erase'],
    ] as const
  ).forEach(([t, label]) => {
    const b = mk('button', `ma-chip-btn${tool === t ? ' on' : ''}`, label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => {
      tool = t;
      (Object.keys(toolBtns) as Array<'brush' | 'fill' | 'eraser'>).forEach((k) =>
        toolBtns[k].classList.toggle('on', k === tool)
      );
    };
    toolBtns[t] = b;
    toolBar.appendChild(b);
  });

  const gridBtn = mk('button', 'ma-chip-btn on', 'Grid') as HTMLButtonElement;
  gridBtn.type = 'button';
  gridBtn.onclick = () => {
    showGrid = !showGrid;
    gridBtn.classList.toggle('on', showGrid);
    board.classList.toggle('no-grid', !showGrid);
  };
  const undoBtn = mk('button', 'ma-chip-btn', 'Undo') as HTMLButtonElement;
  undoBtn.type = 'button';
  undoBtn.onclick = () => {
    const prev = history.pop();
    if (!prev) return;
    pixels = prev;
    persist();
    syncBoard();
  };
  const clearBtn = mk('button', 'ma-chip-btn', 'Clear') as HTMLButtonElement;
  clearBtn.type = 'button';
  clearBtn.onclick = () => {
    pushUndo();
    pixels = blank();
    persist();
    syncBoard();
  };
  const exportBtn = mk('button', 'ma-btn primary compact', 'Export PNG') as HTMLButtonElement;
  exportBtn.type = 'button';
  exportBtn.onclick = () => {
    const out = document.createElement('canvas');
    const scale = 32;
    out.width = PIXEL_SIZE * scale;
    out.height = PIXEL_SIZE * scale;
    const octx = out.getContext('2d')!;
    pixels.forEach((c, idx) => {
      if (!c) return;
      const x = idx % PIXEL_SIZE;
      const y = Math.floor(idx / PIXEL_SIZE);
      octx.fillStyle = c;
      octx.fillRect(x * scale, y * scale, scale, scale);
    });
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `pixel-art-${Date.now()}.png`;
    a.click();
    toast('Pixel Studio', 'Exported 512×512 PNG artwork', '🎨');
  };
  toolBar.append(gridBtn, undoBtn, clearBtn, exportBtn);

  const board = mk('div', 'ma-pixel-grid');
  const cells: HTMLElement[] = [];

  function pushUndo(): void {
    history.push([...pixels]);
    if (history.length > 25) history.shift();
  }

  function persist(): void {
    writeJsonLS(PIXEL_LS_KEY, pixels);
  }

  function floodFill(startIdx: number, replacement: string): void {
    const target = pixels[startIdx];
    if (target === replacement) return;
    const stack = [startIdx];
    while (stack.length) {
      const i = stack.pop()!;
      if (pixels[i] !== target) continue;
      pixels[i] = replacement;
      const x = i % PIXEL_SIZE;
      const y = Math.floor(i / PIXEL_SIZE);
      if (x > 0) stack.push(i - 1);
      if (x < PIXEL_SIZE - 1) stack.push(i + 1);
      if (y > 0) stack.push(i - PIXEL_SIZE);
      if (y < PIXEL_SIZE - 1) stack.push(i + PIXEL_SIZE);
    }
  }

  function applyAt(idx: number): void {
    if (tool === 'fill') {
      floodFill(idx, color);
      syncBoard();
    } else if (tool === 'eraser') {
      pixels[idx] = '';
      cells[idx].style.background = '';
    } else {
      pixels[idx] = color;
      cells[idx].style.background = color;
    }
    persist();
  }

  function syncBoard(): void {
    pixels.forEach((c, idx) => {
      cells[idx].style.background = c || '';
    });
  }

  for (let i = 0; i < PIXEL_SIZE * PIXEL_SIZE; i++) {
    const cell = mk('div', 'ma-pixel-cell');
    cell.onpointerdown = (e) => {
      e.preventDefault();
      pushUndo();
      painting = tool !== 'fill';
      applyAt(i);
    };
    cell.onpointerenter = () => {
      if (painting && tool !== 'fill') applyAt(i);
    };
    cells.push(cell);
    board.appendChild(cell);
  }

  const endPaint = () => {
    painting = false;
    if (!body.isConnected) {
      window.removeEventListener('pointerup', endPaint);
    }
  };
  window.addEventListener('pointerup', endPaint);

  const palBar = mk('div', 'ma-pixel-pal');
  const swatchEls: HTMLButtonElement[] = [];
  PIXEL_PALETTE.forEach((hex) => {
    const s = mk('button', `ma-swatch${hex === color ? ' active' : ''}`) as HTMLButtonElement;
    s.type = 'button';
    s.style.background = hex;
    s.title = hex;
    s.onclick = () => {
      color = hex;
      customIn.value = hex;
      swatchEls.forEach((el) => el.classList.toggle('active', el === s));
      if (tool === 'eraser') toolBtns.brush.click();
    };
    swatchEls.push(s);
    palBar.appendChild(s);
  });

  const customIn = mk('input', 'ma-color-input') as HTMLInputElement;
  customIn.type = 'color';
  customIn.value = color;
  customIn.title = 'Custom color';
  customIn.oninput = () => {
    color = customIn.value;
    swatchEls.forEach((el) => el.classList.remove('active'));
    if (tool === 'eraser') toolBtns.brush.click();
  };
  palBar.appendChild(customIn);

  wrap.append(toolBar, board, palBar);
  body.appendChild(wrap);
  syncBoard();
}

/* ============================================
   6. COLOR LAB (PICKER & CONTRAST)
   ============================================ */
const SWATCHES_LS_KEY = 'gg27_swatches_v1';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function luminance([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function mountColorPicker(body: HTMLElement): void {
  body.innerHTML = '';
  let hex = '#0a84ff';
  let saved = readJsonLS<string[]>(SWATCHES_LS_KEY, ['#0a84ff', '#10b981', '#f97316', '#8b5cf6', '#ef4444', '#0f172a']);

  const wrap = mk('div', 'ma-shell ma-colors');

  const top = mk('div', 'ma-color-top');
  const preview = mk('label', 'ma-color-hero');
  const nativeIn = mk('input', 'ma-color-hidden') as HTMLInputElement;
  nativeIn.type = 'color';
  nativeIn.value = hex;
  preview.append(nativeIn, mk('span', 'ma-color-hero-hint', 'Pick color'));

  const hexCol = mk('div', 'ma-color-controls');
  const hexIn = mk('input', 'ma-input mono') as HTMLInputElement;
  hexIn.value = hex;
  hexIn.maxLength = 7;
  const actRow = mk('div', 'ma-btn-row');
  const saveBtn = mk('button', 'ma-btn primary compact', 'Save Swatch') as HTMLButtonElement;
  saveBtn.type = 'button';
  const randBtn = mk('button', 'ma-btn compact', 'Random') as HTMLButtonElement;
  randBtn.type = 'button';
  actRow.append(saveBtn, randBtn);
  hexCol.append(hexIn, actRow);
  top.append(preview, hexCol);

  const fmtGrid = mk('div', 'ma-fmt-grid');
  const makeFmt = (label: string) => {
    const card = mk('button', 'ma-fmt-card') as HTMLButtonElement;
    card.type = 'button';
    const val = mk('span', 'ma-fmt-val', '');
    card.append(mk('span', 'ma-fmt-lbl', label), val);
    card.onclick = () => {
      navigator.clipboard?.writeText(val.textContent || '').then(
        () => toast('Color Lab', `Copied ${val.textContent}`, '🎨'),
        () => toast('Color Lab', 'Copy blocked by browser permissions', '⚠️')
      );
    };
    return { card, val };
  };
  const fHex = makeFmt('HEX');
  const fRgb = makeFmt('RGB');
  const fHsl = makeFmt('HSL');
  fmtGrid.append(fHex.card, fRgb.card, fHsl.card);

  const contrastRow = mk('div', 'ma-contrast-row');
  const onWhite = mk('div', 'ma-contrast-card');
  const onDark = mk('div', 'ma-contrast-card');
  contrastRow.append(onWhite, onDark);

  const swTitle = mk('div', 'ma-sec-label', 'Saved Swatches');
  const swGrid = mk('div', 'ma-swatch-list');

  function badge(ratio: number): string {
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return 'AA Large';
    return 'Low';
  }

  function render(): void {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    preview.style.background = hex;
    nativeIn.value = hex;
    if (document.activeElement !== hexIn) hexIn.value = hex.toUpperCase();
    fHex.val.textContent = hex.toUpperCase();
    fRgb.val.textContent = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    fHsl.val.textContent = `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`;

    const cWhite = contrastRatio(rgb, [255, 255, 255]);
    const cDark = contrastRatio(rgb, [15, 23, 42]);
    onWhite.style.background = hex;
    onWhite.style.color = '#ffffff';
    onWhite.innerHTML = '';
    onWhite.append(mk('span', 'ma-c-sample', 'Light text'), mk('span', 'ma-c-ratio', `${cWhite.toFixed(2)}:1 · ${badge(cWhite)}`));

    onDark.style.background = hex;
    onDark.style.color = '#0f172a';
    onDark.innerHTML = '';
    onDark.append(mk('span', 'ma-c-sample', 'Dark text'), mk('span', 'ma-c-ratio', `${cDark.toFixed(2)}:1 · ${badge(cDark)}`));

    swGrid.innerHTML = '';
    saved.forEach((sHex, idx) => {
      const chip = mk('div', 'ma-saved-swatch');
      const dot = mk('button', 'ma-saved-dot') as HTMLButtonElement;
      dot.type = 'button';
      dot.style.background = sHex;
      dot.title = `Select ${sHex}`;
      dot.onclick = () => {
        hex = sHex;
        render();
      };
      const lbl = mk('span', 'ma-saved-hex', sHex.toUpperCase());
      const rm = mk('button', 'ma-del-btn small', '×') as HTMLButtonElement;
      rm.type = 'button';
      rm.title = 'Remove swatch';
      rm.onclick = () => {
        saved = saved.filter((_, i) => i !== idx);
        writeJsonLS(SWATCHES_LS_KEY, saved);
        render();
      };
      chip.append(dot, lbl, rm);
      swGrid.appendChild(chip);
    });
  }

  nativeIn.oninput = () => {
    hex = nativeIn.value;
    render();
  };
  hexIn.oninput = () => {
    const v = hexIn.value.trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
      hex = v.startsWith('#') ? v : `#${v}`;
      render();
    }
  };
  saveBtn.onclick = () => {
    const norm = hex.toLowerCase();
    if (!saved.includes(norm)) {
      saved.unshift(norm);
      if (saved.length > 12) saved.pop();
      writeJsonLS(SWATCHES_LS_KEY, saved);
      toast('Color Lab', `Saved ${norm.toUpperCase()}`, '🎨');
      render();
    }
  };
  randBtn.onclick = () => {
    hex = `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`;
    render();
  };

  wrap.append(top, fmtGrid, contrastRow, swTitle, swGrid);
  body.appendChild(wrap);
  render();
}
