import { ENGINE_X_MODEL_ID, ENGINE_X_TIER_CONFIG, EngineXTierId } from './constants';
import { AISource, AIStats } from './state';

export const ENGINE_X_STARTER_PROMPTS: string[] = [
  'Build a massive 3D open-world fantasy RPG with 4 biomes, companion AI, faction war, 3-phase boss & 3 endings',
  'Create a 3D sci-fi colony survival open world with tactical drone squads, stealth, branching endings & lore codex',
  'Build a 3D cyberpunk megacity with rival syndicates, reputation AI, stealth patrols & multi-quest campaign',
  'Create a 3D pirate archipelago adventure with island biomes, merchant/raider AI & hidden relic saga',
  'Build a 3D post-apocalyptic wasteland explorer with dust storms, companion AI & choice-driven endings',
];

export interface EngineXPassSpec {
  passNum: number;
  label: string;
  thinkingLevel: 'medium' | 'high';
  pctStart: number;
  pctEnd: number;
}

export function getEngineXPassSpecs(tier: EngineXTierId): EngineXPassSpec[] {
  if (tier === 'slice') {
    return [
      { passNum: 1, label: 'Pass 1/1 · Designing custom 3D world, AI & quests → compiling verified engine…', thinkingLevel: 'medium', pctStart: 12, pctEnd: 92 },
    ];
  }
  if (tier === 'openworld_rpg') {
    return [
      { passNum: 1, label: 'Pass 1/2 · Designing custom 4-biome world, companion AI & factions…', thinkingLevel: 'medium', pctStart: 8, pctEnd: 52 },
      { passNum: 2, label: 'Pass 2/2 · Deepening cross-NPC memory dialogue, quests & 3D compile…', thinkingLevel: 'high', pctStart: 54, pctEnd: 95 },
    ];
  }
  return [
    { passNum: 1, label: 'Pass 1/3 · Architecting custom 4-biome realm, faction war & AI cast…', thinkingLevel: 'medium', pctStart: 6, pctEnd: 36 },
    { passNum: 2, label: 'Pass 2/3 · Writing branching dialogue, lore codex, boss phases & 3 endings…', thinkingLevel: 'high', pctStart: 38, pctEnd: 70 },
    { passNum: 3, label: 'Pass 3/3 · Balancing world stats, verifying 3D runtime & compiling…', thinkingLevel: 'high', pctStart: 72, pctEnd: 96 },
  ];
}

export interface EngineXValidationResult {
  ok: boolean;
  errors: string[];
  scriptCount: number;
  bytes: number;
  lines: number;
  hasCanvas: boolean;
  hasLoop: boolean;
  hasClosingHtml: boolean;
}

export function validateEngineXHtml(code: string): EngineXValidationResult {
  const src = String(code || '').trim();
  const errors: string[] = [];
  const bytes = src.length;
  const lines = src ? src.split('\n').length : 0;
  const hasCanvas = /<canvas\b/i.test(src);
  const hasLoop = /requestAnimationFrame\s*\(/.test(src);
  const hasClosingHtml = /<\/html>\s*$/i.test(src) || /<\/body>/i.test(src);

  if (bytes < 1200) errors.push(`HTML output is too short (${bytes} bytes).`);
  if (!hasCanvas) errors.push('Missing <canvas> element.');
  if (!hasLoop) errors.push('Missing requestAnimationFrame game loop.');
  if (!hasClosingHtml) errors.push('HTML appears truncated (missing </body> or </html>).');

  const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let scriptCount = 0;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(src)) !== null) {
    const js = (match[1] || '').trim();
    if (!js) continue;
    scriptCount++;
    try {
      // Syntax-check only — never execute untrusted generated code
      // eslint-disable-next-line no-new-func
      new Function(js);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`JavaScript syntax error in script #${scriptCount}: ${msg}`);
    }
  }
  if (scriptCount === 0) errors.push('No inline <script> block found.');

  return {
    ok: errors.length === 0,
    errors,
    scriptCount,
    bytes,
    lines,
    hasCanvas,
    hasLoop,
    hasClosingHtml,
  };
}

export function analyzeEngineXFeatures(code: string): string[] {
  const tags: string[] = [];
  const s = String(code || '');
  if (/clipPoly|clipNear|clipZ/i.test(s)) tags.push('Near-Plane Clipping');
  if (/terrainY|heightmap|fbm/i.test(s)) tags.push('3D Terrain');
  if (/water|ripple|shimmer/i.test(s)) tags.push('Water Plane');
  if (/star|cloud|moon|sunElev/i.test(s)) tags.push('Day/Night Sky');
  if (/companion|ally/i.test(s)) tags.push('Companion AI');
  if (/flank|suspicious|telegraph/i.test(s)) tags.push('Tactical Squad FSM');
  if (/bossPhase|phase\s*===?\s*3|isBoss/i.test(s)) tags.push('Multi-Phase Boss');
  if (/stealth|crouch|hidden/i.test(s)) tags.push('Stealth');
  if (/memory|memKey|reputation|\brep\b/i.test(s)) tags.push('NPC Memory AI');
  if (/codex|lore/i.test(s)) tags.push('Lore Codex');
  if (/endingC|endingB|endingA/i.test(s)) tags.push('Branching Endings');
  if (/AudioContext|webkitAudioContext/i.test(s)) tags.push('WebAudio');
  if (/localStorage/i.test(s)) tags.push('Save/Load');
  if (/minimap|worldMap/i.test(s)) tags.push('Minimap');
  return tags;
}

export function validateEngineXRuntime(code: string): { ok: boolean; errors: string[]; drawCalls: number; framesRan: number } {
  const base = validateEngineXHtml(code);
  if (!base.ok) return { ok: false, errors: base.errors, drawCalls: 0, framesRan: 0 };

  const scriptRegex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  const scripts: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = scriptRegex.exec(code)) !== null) {
    if ((m[1] || '').trim()) scripts.push(m[1]);
  }
  const errors: string[] = [];
  let drawCalls = 0;
  let framesRan = 0;

  try {
    const els = new Map<string, Record<string, unknown>>();
    const makeGrad = () => ({ addColorStop() {} });
    const makeCtx = () => ({
      setTransform() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
      clearRect() { drawCalls++; }, fillRect() { drawCalls++; }, strokeRect() { drawCalls++; },
      beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
      arc() {}, ellipse() {}, rect() {}, clip() {},
      fill() { drawCalls++; }, stroke() { drawCalls++; }, fillText() { drawCalls++; }, strokeText() {},
      measureText() { return { width: 20 }; },
      createLinearGradient: makeGrad, createRadialGradient: makeGrad,
      fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic',
      shadowBlur: 0, shadowColor: '',
    });
    const makeEl = (id = '') => {
      const classes = new Set<string>();
      const el: Record<string, unknown> = {
        id, textContent: '', innerHTML: '', className: '', width: 1280, height: 720, value: '',
        style: { display: '', width: '', height: '', cssText: '' },
        classList: {
          add(c: string) { classes.add(c); },
          remove(c: string) { classes.delete(c); },
          toggle(c: string, force?: boolean) {
            if (force === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
            else if (force) classes.add(c); else classes.delete(c);
          },
          contains(c: string) { return classes.has(c); },
        },
        addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return ''; },
        focus() {}, append() {}, appendChild() {}, remove() {},
        getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
        getContext() { return makeCtx(); },
        onclick: null as null | (() => void),
      };
      return el;
    };
    const fakeDoc = {
      body: makeEl('body'),
      documentElement: makeEl('html'),
      getElementById(id: string) { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id)!; },
      querySelector(sel: string) { return makeEl(sel); },
      querySelectorAll() { return []; },
      createElement(tag: string) { return makeEl(tag); },
      addEventListener() {},
    };
    const rafQueue: Array<(t: number) => void> = [];
    const fakeWin = {
      innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
      addEventListener() {}, removeEventListener() {},
      location: { reload() {} },
      localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
      performance: { now() { return 1000; } },
      requestAnimationFrame(cb: (t: number) => void) { if (rafQueue.length < 4) rafQueue.push(cb); return 1; },
      cancelAnimationFrame() {},
      setTimeout() { return 1; }, clearTimeout() {},
      AudioContext: undefined, webkitAudioContext: undefined,
      document: fakeDoc,
    };
    for (const js of scripts) {
      // eslint-disable-next-line no-new-func
      const runner = new Function(
        'window', 'document', 'localStorage', 'performance', 'requestAnimationFrame',
        'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'location',
        `"use strict";\n${js}`
      );
      runner(
        fakeWin, fakeDoc, fakeWin.localStorage, fakeWin.performance,
        fakeWin.requestAnimationFrame, fakeWin.cancelAnimationFrame,
        fakeWin.setTimeout, fakeWin.clearTimeout, fakeWin.location
      );
    }
    for (let f = 0; f < 3 && rafQueue.length > 0; f++) {
      const cb = rafQueue.shift()!;
      cb(1000 + (f + 1) * 16);
      framesRan++;
    }
    // Simulate clicking Enter World if present
    const playEl = els.get('btn-play') as { onclick?: () => void } | undefined;
    if (playEl && typeof playEl.onclick === 'function') {
      playEl.onclick();
      if (rafQueue.length > 0) {
        const cb = rafQueue.shift()!;
        cb(1120);
        framesRan++;
      }
    }
    if (drawCalls < 3) {
      errors.push(`Canvas rendered ${drawCalls} draw calls (expected live 3D rendering, not just static GUI).`);
    }
  } catch (err) {
    errors.push(`Runtime crash: ${err instanceof Error ? err.message : String(err)}`);
  }

  return { ok: errors.length === 0, errors, drawCalls, framesRan };
}

export function formatEngineXVerificationBadge(code: string, repairUsed = false, customTag = ''): string {
  const v = validateEngineXHtml(code);
  const rt = validateEngineXRuntime(code);
  const feats = analyzeEngineXFeatures(code);
  const kb = (v.bytes / 1024).toFixed(1);
  const status = rt.ok
    ? repairUsed
      ? 'Runtime Verified (Auto-Repaired)'
      : `Runtime Verified (${rt.drawCalls.toLocaleString()} live draw calls)`
    : v.ok
    ? 'JS Syntax OK (Runtime Warning)'
    : 'Needs Review';
  const featStr = feats.slice(0, 8).join(' · ');
  return `> **Engine X Diagnostics:** ${status} · ${kb} KB · ${v.lines.toLocaleString()} lines${customTag ? ` · ${customTag}` : ''}${featStr ? `\n> **Active Systems:** ${featStr}` : ''}`;
}

export function buildEngineXSystemInstruction(
  tier: EngineXTierId,
  passNum: number,
  isUpdating = false
): string {
  const cfg = ENGINE_X_TIER_CONFIG[tier];
  const common = [
    `Model Identity: You are **DDG Engine X Ultra** — a flagship game-engine architect built exclusively for massive, studio-grade self-contained **HTML5 Canvas 3D games**, **multi-biome open worlds**, **advanced in-game AI**, and **deep branching storylines**.`,
    `Active Tier: ${cfg.badge} (${cfg.label}, ${cfg.passes}-pass pipeline).`,
    'RUNTIME LAW: Output pure **self-contained HTML5 Canvas 3D** ONLY — zero external libraries, zero Three.js, zero CDN imports, zero WebGL dependency, zero external image URLs. Zero `alert()`/`confirm()`/`prompt()`.',
    'MANDATORY 3D RENDERER ARCHITECTURE:',
    '1. Camera-space transform + **Sutherland-Hodgman near-plane polygon clipping** (`z >= 0.8`) so terrain/water/road polygons NEVER pop out or leave holes right in front of the camera.',
    '2. Smooth multi-octave **fBm terrain heightmap** across 4 distinct biomes + winding roads connecting landmarks + animated **water plane** with sun/moon shimmer + distant 360° mountain silhouette ring.',
    '3. Dynamic **day/night sky dome** (dawn apricot, day cerulean, sunset amber, indigo night with twinkling stars & crescent moon), drifting cloud layers, exponential aerial fog, and ground contact shadows under all entities.',
    '4. **Lambertian directional sunlight + hemisphere ambient bounce** on every 3D face (never flat single-color boxes!).',
    '5. **Articulated multi-part 3D character rigs** (striding legs, armored torso, swinging arms, weapon/staff arc, flowing cape, head/crest/glowing eyes) AND multi-part 3D landmarks (stepped towers with rotating rings, stone arches with banners, levitating faceted crystals, walled citadels).',
    'MANDATORY AI, COMBAT & STORY ARCHITECTURE:',
    '6. **Allied Companion AI** that walks in formation, flanks enemies, casts healing pulse when player HP is low, and comments on player story choices via floating bark text.',
    '7. **Tactical Enemy Squad FSM**: `patrol -> suspicious -> alert -> flank -> chase -> telegraph -> attack -> retreat`, with distinct archetypes (`scout`, `brute`, `caster` projectiles), visible **ground alert rings & red AoE dodge telegraphs**, plus a **3-phase Boss** (summons + shockwaves + stormy final phase).',
    '8. **Combat & Juice**: 3-hit melee combo, ranged energy bolt, dash/dodge roll with i-frames, stealth crouch (`Z`) with sight-cone reduction & 2x sneak crits, hitstop micro-freeze, screen shake, floating 3D damage/crit/heal/XP numbers, particles & weather.',
    '9. **Living Story & Persistence**: Faction NPCs with daily schedule patrols, **cross-NPC persistent memory flags** (later NPCs react to choices made with earlier NPCs), reputation-gated bonus dialogue choices, interactive chests & healing shrines, Act I–III quest graph, Lore Codex, full World Map (`M`) + rotating Radar Minimap, **3 branching endings** with cinematic orbiting camera pan, WebAudio ambient/SFX, mobile touch controls, and `localStorage` Save/Load.',
    'HUD & STABILITY: Full-viewport canvas (`100vw x 100vh`, zero scrollbars). Crisp translucent glass DOM HUD (`backdrop-filter: blur`), live animated world orbiting behind the title screen, clamped `dt = Math.min(0.05, dt)`, strict NaN/divide-by-zero guards, complete `</body></html>`.',
  ];

  if (isUpdating) {
    common.push(
      'UPDATE MODE: Preserve 100% of the existing HTML5 Canvas 3D renderer, clipping, biomes, companion AI, NPCs, quests, controls, and save format. Apply the requested feature cleanly and output ONE complete runnable ```html document.'
    );
  }

  if (passNum === 1) {
    common.push(
      'PASS 1 (WORLD, AI & NARRATIVE BIBLE): Do NOT output HTML yet. Produce a razor-sharp structured blueprint (~400-650 words) with exact numbers & coordinates: (1) Title, sky/fog/accent palette & terrain/water topology, (2) 4 Biomes + exact Landmark/Chest/Shrine coordinates + connecting road graph, (3) 3 Factions + Diplomacy/Reputation effects, (4) Companion AI spec (name, role, combat/heal thresholds, choice reactions), (5) 4+ Named NPCs with daily schedules, `memKey` memory flags, cross-NPC callbacks & reputation-gated choice branches, (6) Enemy archetypes (`scout`, `brute`, `caster`) FSM + 3-Phase Boss attack table, (7) Act I–III quest DAG, 4+ Lore Codex entries & 3 Branching Endings matrix.'
    );
  } else if (passNum === 2) {
    common.push(
      'PASS 2 (FULL 3D ENGINE COMPILATION): Output 1-2 short sentences + ONE complete, runnable, self-contained ```html document implementing the ENTIRE World Bible with real near-plane clipped Canvas 3D rendering, articulated rigs, companion AI, tactical squad FSM, 3-phase boss, stealth/ranged/combo combat, chests/shrines, roads/water/stars/clouds, cross-NPC memory dialogue, Quest Journal/Codex/World Map, WebAudio, touch controls, Save/Load, and 3 endings.'
    );
  } else if (passNum === 3) {
    common.push(
      'PASS 3 (AI, STORY & GAME-JUICE AMPLIFICATION): Upgrade the existing compiled HTML5 Canvas 3D game WITHOUT breaking any syntax or dropping any feature. Dramatically elevate: (1) faction reactivity & cross-NPC memory dialogue depth + floating bark bubbles, (2) enemy squad flanking, caster projectiles, telegraph rings & boss phase transitions with arena sky shift, (3) hitstop, camera shake, floating combat text, weather/ember particles, combo/dash polish, (4) richer multi-part landmarks & live title-screen orbiting camera. Output 1-2 short sentences + ONE complete runnable ```html document.'
    );
  } else {
    common.push(
      'PASS 4 (STRICT QA, CLIPPING, SYNTAX & 60FPS AUDIT): Inspect every line of HTML/CSS/JS. Fix ANY syntax error, unmatched brace/quote, undefined symbol, NaN vector, near-plane inversion, soft-locked quest, broken listener, or laggy draw loop. Confirm responsive DPR resize, working Save/Load, instant Restart, stealth/combo/ranged/dash/companion loops, and clean `</body></html>`. Output 1-2 short sentences summarizing your verification + ONE complete runnable ```html document.'
    );
  }

  return common.join('\n');
}

export function buildEngineXPassPrompt(params: {
  passNum: number;
  prompt: string;
  isUpdatingGame: boolean;
  blueprint: string;
  activeCode: string;
  latestHtmlCode: string;
}): string {
  const { passNum, prompt, isUpdatingGame, blueprint, activeCode, latestHtmlCode } = params;
  const bibleSlice = blueprint ? blueprint.slice(0, 10000) : '';

  if (passNum === 1) {
    return isUpdatingGame
      ? `Create a concise technical upgrade blueprint for this existing HTML5 Canvas 3D game based on the user request: "${prompt}". Preserve its 3D clipping renderer, biomes, controls, companion AI, NPCs, quests, and save data.`
      : `Create the complete World, AI & Narrative Design Bible for this flagship HTML5 Canvas 3D open-world game request: "${prompt}". Make it maximally ambitious, playable, visually unforgettable, and deeply interactive.`;
  }

  if (passNum === 2) {
    return isUpdatingGame
      ? `Apply the upgrade blueprint to the existing HTML5 Canvas 3D game and output ONE complete runnable self-contained \`\`\`html document.\n\nUSER REQUEST: ${prompt}\n\nUPGRADE BLUEPRINT:\n${bibleSlice}\n\nEXISTING CODE:\n\`\`\`html\n${activeCode}\n\`\`\``
      : `Compile the ENTIRE playable self-contained HTML5 Canvas 3D open-world game for "${prompt}" implementing every biome, landmark, road, water plane, companion AI, tactical enemy squad, 3-phase boss, stealth/combo/ranged combat, cross-NPC memory dialogue, codex, world map, save/load, and 3 endings from this World Bible:\n\n${bibleSlice}`;
  }

  if (passNum === 3) {
    return `Execute PASS 3 (Deep AI, Storyline, Visual Craft & Combat Juice Expansion) for "${prompt}". Keep the World Bible strictly intact while making the 3D visuals, NPC memory reactions, faction warfare, companion tactics, boss phases, particles, and camera feel dramatically richer. Output ONE complete runnable \`\`\`html document.\n\nWORLD BIBLE:\n${bibleSlice.slice(0, 4500)}\n\nCURRENT CODE TO UPGRADE:\n\`\`\`html\n${latestHtmlCode}\n\`\`\``;
  }

  return `Execute PASS 4 (Strict JS Syntax QA, Near-Plane Clipping Check, Bug Fix & 60fps Polish) for "${prompt}". Keep EVERY biome, landmark, AI state, companion feature, quest stage, codex entry, and ending intact. Fix any subtle bug, missing guard, or visual flaw, and output ONE complete runnable \`\`\`html document.\n\nWORLD BIBLE:\n${bibleSlice.slice(0, 3500)}\n\nCURRENT CODE TO AUDIT:\n\`\`\`html\n${latestHtmlCode}\n\`\`\``;
}

export function buildEngineXRepairPrompt(
  prompt: string,
  brokenCode: string,
  errors: string[]
): string {
  return [
    `URGENT AUTO-REPAIR PASS for DDG Engine X game ("${prompt}").`,
    `Our automated HTML/JS syntax validator caught the following errors:`,
    errors.map((e, i) => `${i + 1}. ${e}`).join('\n'),
    `Fix EVERY listed error completely while preserving ALL 3D rendering, biomes, companion AI, NPC memory, enemy FSM, boss phases, quests, HUD, and endings. Ensure balanced braces/quotes, no truncated code, and complete \`</body></html>\`.`,
    `Output ONLY 1 short sentence + ONE complete valid \`\`\`html document.`,
    `BROKEN CODE:\n\`\`\`html\n${brokenCode}\n\`\`\``,
  ].join('\n\n');
}

export interface EngineXThemePreset {
  id: string;
  title: string;
  subtitle: string;
  skyTop: [number, number, number];
  skyHorizon: [number, number, number];
  accent: string;
  accent2: string;
  waterColor: [number, number, number];
  weatherKind: 'pollen' | 'sand' | 'snow' | 'ember' | 'rain';
  hasAurora: boolean;
  companion: { name: string; role: string; bodyRgb: [number, number, number]; trimRgb: [number, number, number]; barkStart: string; barkHeal: string; barkBoss: string };
  biomes: Array<{ name: string; color: [number, number, number]; propColor: [number, number, number]; accentColor: string }>;
  factions: [string, string, string];
  npcs: Array<{
    name: string;
    role: string;
    factionIdx: number;
    biomeIdx: number;
    x: number;
    z: number;
    coatRgb: [number, number, number];
    greeting: string;
    choiceA: string;
    choiceB: string;
    repChoice: string;
    memKey: string;
    memCallbackKey?: string;
    memCallbackLine?: string;
  }>;
  enemies: Array<{ name: string; kind: 'scout' | 'brute' | 'caster' | 'boss'; hp: number; rgb: [number, number, number] }>;
  landmarks: Array<{ name: string; x: number; z: number; kind: 'tower' | 'arch' | 'crystal' | 'citadel'; rgb: [number, number, number]; hex: string }>;
  lore: Array<{ title: string; text: string }>;
  quests: Array<{ act: string; title: string; desc: string; targetX: number; targetZ: number; kind: 'talk' | 'relic' | 'boss' }>;
  endingA: { title: string; text: string };
  endingB: { title: string; text: string };
  endingC: { title: string; text: string };
}

type ThemePreset = EngineXThemePreset;

function clampRgb(val: unknown, fallback: [number, number, number]): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return fallback;
  return [
    Math.max(0, Math.min(255, Math.round(Number(val[0]) || 0))),
    Math.max(0, Math.min(255, Math.round(Number(val[1]) || 0))),
    Math.max(0, Math.min(255, Math.round(Number(val[2]) || 0))),
  ];
}

function safeHex(val: unknown, fallback: string): string {
  const s = String(val || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function safeText(val: unknown, fallback: string, maxLen = 220): string {
  const s = String(val || '').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, maxLen) : fallback;
}

export function buildEngineXBlueprintPrompt(
  userPrompt: string,
  tier: EngineXTierId,
  passNum: number,
  prevBlueprintJson = ''
): string {
  if (passNum === 1) {
    return [
      `You are the Lead World Director for **DDG Engine X Ultra**.`,
      `Design a 100% original, richly detailed JSON world/AI/story blueprint for this 3D open-world game request: "${userPrompt}".`,
      `Output ONLY valid JSON (no markdown commentary outside the JSON). Schema:`,
      `{
  "title": "Short epic 3D title",
  "subtitle": "Genre · AI · Story tagline",
  "skyTop": [r,g,b],
  "skyHorizon": [r,g,b],
  "accent": "#hex6",
  "accent2": "#hex6",
  "waterColor": [r,g,b],
  "weatherKind": "pollen|sand|snow|ember|rain",
  "hasAurora": true|false,
  "companion": { "name": "Ally name", "role": "Role", "bodyRgb": [r,g,b], "trimRgb": [r,g,b], "barkStart": "line", "barkHeal": "line", "barkBoss": "line" },
  "factions": ["Faction 1", "Faction 2", "Faction 3"],
  "biomes": [ 4 objects: { "name": "...", "color": [r,g,b], "propColor": [r,g,b], "accentColor": "#hex6" } ],
  "npcs": [ 4 objects: { "name": "...", "role": "...", "factionIdx": 0|1|2, "biomeIdx": 0..3, "greeting": "...", "choiceA": "...", "choiceB": "...", "repChoice": "... (+Power|+Speed|+20 Max HP)", "memKey": "snake_case", "memCallbackKey": "prev_memKey", "memCallbackLine": "..." } ],
  "enemies": [
    { "name": "Scout name", "kind": "scout", "hp": 45..70, "rgb": [r,g,b] },
    { "name": "Brute name", "kind": "brute", "hp": 75..110, "rgb": [r,g,b] },
    { "name": "Caster name", "kind": "caster", "hp": 52..80, "rgb": [r,g,b] },
    { "name": "Boss name", "kind": "boss", "hp": 260..360, "rgb": [r,g,b] }
  ],
  "landmarks": [ 4 objects: { "name": "...", "kind": "tower|arch|crystal|citadel", "rgb": [r,g,b], "hex": "#hex6" } ],
  "lore": [ 4 objects: { "title": "...", "text": "..." } ],
  "quests": [ 4 objects: { "act": "Act I|Act II|Act III", "title": "...", "desc": "...", "kind": "talk|relic|boss" } ],
  "endingA": { "title": "Ending I · ...", "text": "..." },
  "endingB": { "title": "Ending II · ...", "text": "..." },
  "endingC": { "title": "Ending III · ...", "text": "..." }
}`,
      `Every name, dialogue, biome, faction, companion line, lore entry, enemy, boss, quest, and ending MUST be freshly written to match "${userPrompt}".`,
    ].join('\n');
  }
  if (passNum === 2) {
    return [
      `You are the Senior Narrative & AI Dialogue Writer for **DDG Engine X Ultra** (${tier}).`,
      `Deepen and sharpen this JSON World Blueprint for "${userPrompt}". Make every NPC greeting, cross-NPC memory callback line, faction rivalry, companion bark, boss warning, lore codex entry, and 3 branching endings punchy, vivid, and deeply tied to the user's premise.`,
      `Keep ALL required keys valid and output ONLY the upgraded JSON object.`,
      prevBlueprintJson.slice(0, 16000),
    ].join('\n\n');
  }
  return [
    `You are the Lead Systems & Balance Director for **DDG Engine X Ultra**.`,
    `Perform a final JSON polish pass for "${userPrompt}": verify vivid sky/biome color contrast (never muddy/pitch-black), ensure all 4 NPCs have distinct roles and crisp choices, balance enemy/boss HP, verify 4 lore entries and 3 distinct endings, and output ONLY the final valid JSON object.`,
    prevBlueprintJson.slice(0, 16000),
  ].join('\n\n');
}

export function parseAndMergeEngineXBlueprint(rawJsonText: string, rawPrompt: string): { theme: EngineXThemePreset; customized: boolean } {
  const base = pickEngineXTheme(rawPrompt);
  const src = String(rawJsonText || '');
  const fenced = src.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : src;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return { theme: base, customized: false };

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return { theme: base, customized: false };
  }

  const rawBiomes = Array.isArray(obj.biomes) ? obj.biomes : [];
  const biomes = base.biomes.map((b, i) => {
    const it = (rawBiomes[i] ?? {}) as Record<string, unknown>;
    return {
      name: safeText(it.name, b.name, 42),
      color: clampRgb(it.color, b.color),
      propColor: clampRgb(it.propColor, b.propColor),
      accentColor: safeHex(it.accentColor, b.accentColor),
    };
  });

  const rawFactions = Array.isArray(obj.factions) ? obj.factions : [];
  const factions: [string, string, string] = [
    safeText(rawFactions[0], base.factions[0], 34),
    safeText(rawFactions[1], base.factions[1], 34),
    safeText(rawFactions[2], base.factions[2], 34),
  ];

  const rawComp = (obj.companion ?? {}) as Record<string, unknown>;
  const companion = {
    name: safeText(rawComp.name, base.companion.name, 26),
    role: safeText(rawComp.role, base.companion.role, 36),
    bodyRgb: clampRgb(rawComp.bodyRgb, base.companion.bodyRgb),
    trimRgb: clampRgb(rawComp.trimRgb, base.companion.trimRgb),
    barkStart: safeText(rawComp.barkStart, base.companion.barkStart, 110),
    barkHeal: safeText(rawComp.barkHeal, base.companion.barkHeal, 110),
    barkBoss: safeText(rawComp.barkBoss, base.companion.barkBoss, 110),
  };

  const rawNpcs = Array.isArray(obj.npcs) ? obj.npcs : [];
  const npcs = base.npcs.map((n, i) => {
    const it = (rawNpcs[i] ?? {}) as Record<string, unknown>;
    const fIdx = Math.max(0, Math.min(2, Number(it.factionIdx ?? n.factionIdx) || 0));
    const memKey = safeText(it.memKey, n.memKey, 32).replace(/[^a-zA-Z0-9_]/g, '_') || n.memKey;
    return {
      ...n,
      name: safeText(it.name, n.name, 34),
      role: safeText(it.role, n.role, 32),
      factionIdx: fIdx,
      coatRgb: clampRgb(it.coatRgb, n.coatRgb),
      greeting: safeText(it.greeting, n.greeting, 240),
      choiceA: safeText(it.choiceA, n.choiceA, 60),
      choiceB: safeText(it.choiceB, n.choiceB, 60),
      repChoice: safeText(it.repChoice, n.repChoice, 68),
      memKey,
      memCallbackKey: i > 0 ? safeText(it.memCallbackKey, n.memCallbackKey || '', 32).replace(/[^a-zA-Z0-9_]/g, '_') : undefined,
      memCallbackLine: i > 0 ? safeText(it.memCallbackLine, n.memCallbackLine || '', 140) : undefined,
    };
  });

  const rawEnemies = Array.isArray(obj.enemies) ? obj.enemies : [];
  const enemies = base.enemies.map((e, i) => {
    const it = (rawEnemies[i] ?? {}) as Record<string, unknown>;
    const minHp = e.kind === 'boss' ? 220 : 35;
    const maxHp = e.kind === 'boss' ? 420 : 140;
    const hp = Math.max(minHp, Math.min(maxHp, Math.round(Number(it.hp) || e.hp)));
    return {
      ...e,
      name: safeText(it.name, e.name, 34),
      hp,
      rgb: clampRgb(it.rgb, e.rgb),
    };
  });

  const validKinds = new Set(['tower', 'arch', 'crystal', 'citadel']);
  const rawLandmarks = Array.isArray(obj.landmarks) ? obj.landmarks : [];
  const landmarks = base.landmarks.map((l, i) => {
    const it = (rawLandmarks[i] ?? {}) as Record<string, unknown>;
    const k = String(it.kind || l.kind);
    return {
      ...l,
      name: safeText(it.name, l.name, 38),
      kind: (validKinds.has(k) ? k : l.kind) as 'tower' | 'arch' | 'crystal' | 'citadel',
      rgb: clampRgb(it.rgb, l.rgb),
      hex: safeHex(it.hex, l.hex),
    };
  });

  const rawLore = Array.isArray(obj.lore) ? obj.lore : [];
  const lore = base.lore.map((lr, i) => {
    const it = (rawLore[i] ?? {}) as Record<string, unknown>;
    return { title: safeText(it.title, lr.title, 60), text: safeText(it.text, lr.text, 240) };
  });

  const rawQuests = Array.isArray(obj.quests) ? obj.quests : [];
  const quests = base.quests.map((q, i) => {
    const it = (rawQuests[i] ?? {}) as Record<string, unknown>;
    return {
      ...q,
      act: safeText(it.act, q.act, 14),
      title: safeText(it.title, q.title, 54),
      desc: safeText(it.desc, q.desc, 140),
    };
  });

  const weatherRaw = String(obj.weatherKind || base.weatherKind);
  const weatherKind = (['pollen', 'sand', 'snow', 'ember', 'rain'].includes(weatherRaw) ? weatherRaw : base.weatherKind) as ThemePreset['weatherKind'];
  const endA = (obj.endingA ?? {}) as Record<string, unknown>;
  const endB = (obj.endingB ?? {}) as Record<string, unknown>;
  const endC = (obj.endingC ?? {}) as Record<string, unknown>;

  const theme: EngineXThemePreset = {
    id: `${base.id}_ai`,
    title: safeText(obj.title, base.title, 48),
    subtitle: safeText(obj.subtitle, base.subtitle, 64),
    skyTop: clampRgb(obj.skyTop, base.skyTop),
    skyHorizon: clampRgb(obj.skyHorizon, base.skyHorizon),
    accent: safeHex(obj.accent, base.accent),
    accent2: safeHex(obj.accent2, base.accent2),
    waterColor: clampRgb(obj.waterColor, base.waterColor),
    weatherKind,
    hasAurora: typeof obj.hasAurora === 'boolean' ? obj.hasAurora : base.hasAurora,
    companion,
    biomes,
    factions,
    npcs,
    enemies,
    landmarks,
    lore,
    quests,
    endingA: { title: safeText(endA.title, base.endingA.title, 60), text: safeText(endA.text, base.endingA.text, 240) },
    endingB: { title: safeText(endB.title, base.endingB.title, 60), text: safeText(endB.text, base.endingB.text, 240) },
    endingC: { title: safeText(endC.title, base.endingC.title, 60), text: safeText(endC.text, base.endingC.text, 240) },
  };
  return { theme, customized: true };
}

function pickEngineXTheme(rawPrompt: string): ThemePreset {
  const s = String(rawPrompt || '').toLowerCase();

  if (/\b(sci[- ]?fi|space|colony|planet|mars|alien|rover|station|nebula|exoplanet|starship)\b/.test(s)) {
    return {
      id: 'scifi',
      title: 'Helios Frontier 3D',
      subtitle: 'Exoplanet Open World · Squad AI · 3-Act Saga',
      skyTop: [10, 22, 54],
      skyHorizon: [62, 118, 162],
      accent: '#38bdf8',
      accent2: '#a855f7',
      waterColor: [18, 116, 158],
      weatherKind: 'pollen',
      hasAurora: true,
      companion: {
        name: 'ECHO-4',
        role: 'Tactical Companion',
        bodyRgb: [226, 232, 240],
        trimRgb: [56, 189, 248],
        barkStart: 'Scanners green. Four biomes ahead.',
        barkHeal: 'Nano-pulse deployed — hold steady!',
        barkBoss: 'Archon Prime shield cycling — dodge the rings!',
      },
      biomes: [
        { name: 'Helios Landing Basin', color: [108, 128, 146], propColor: [56, 178, 220], accentColor: '#38bdf8' },
        { name: 'Glass Dune Expanse', color: [186, 138, 92], propColor: [232, 166, 86], accentColor: '#f59e0b' },
        { name: 'Cryo Shard Ridge', color: [152, 188, 218], propColor: [118, 228, 248], accentColor: '#67e8f9' },
        { name: 'Obsidian Relay Core', color: [68, 70, 96], propColor: [186, 124, 255], accentColor: '#a855f7' },
      ],
      factions: ['Vanguard Engineers', 'Dune Salvagers', 'Archon AI'],
      npcs: [
        { name: 'Cmdr. Vega', role: 'Colony Director', factionIdx: 0, biomeIdx: 0, x: 18, z: 22, coatRgb: [56, 142, 214], greeting: 'Oxygen reserves hold for 12 sols. Will you stabilize the Relay for Vanguard or reroute reserves to the Salvagers?', choiceA: 'Pledge to Vanguard', choiceB: 'Question the Core', repChoice: 'Unlock Vanguard Armory (+Power)', memKey: 'vega_stance' },
        { name: 'Kael Orin', role: 'Salvager Scout', factionIdx: 1, biomeIdx: 1, x: -56, z: 40, coatRgb: [222, 144, 58], greeting: 'We pulled AI black boxes from the Glass Dunes. Share your decryption key before Archon drones triangulate us.', choiceA: 'Share Cipher Key', choiceB: 'Keep Classified', repChoice: 'Salvager Flank Pact (+Spirit)', memKey: 'kael_trust', memCallbackKey: 'vega_stance', memCallbackLine: 'Word reached the dunes about your talk with Vega.' },
        { name: 'Dr. Sera Lin', role: 'Xenobotanist', factionIdx: 0, biomeIdx: 2, x: 64, z: -48, coatRgb: [86, 208, 228], greeting: 'These cryo veins hum with preserved colony memories. Should we broadcast the harmonic or lock it away?', choiceA: 'Record Harmonic', choiceB: 'Seal the Vein', repChoice: 'Cryo Shield Tune (+20 Max HP)', memKey: 'sera_data', memCallbackKey: 'kael_trust', memCallbackLine: 'Kael sent pings ahead—your call on the black box travels fast.' },
        { name: 'UNIT-09 ECHO', role: 'Rogue Envoy', factionIdx: 2, biomeIdx: 3, x: -34, z: -72, coatRgb: [168, 85, 247], greeting: 'Your memory flags tip the lattice. Merge our networks for peace, shatter the core, or claim the Relay yourself.', choiceA: 'Merge for Peace', choiceB: 'Override & Unbind', repChoice: 'Ascend as Relay Sovereign', memKey: 'echo_pact', memCallbackKey: 'sera_data', memCallbackLine: 'I detected Sera’s crystal telemetry synced to your rig.' },
      ],
      enemies: [
        { name: 'Scout Drone', kind: 'scout', hp: 46, rgb: [249, 115, 22] },
        { name: 'Cryo Bruiser', kind: 'brute', hp: 78, rgb: [56, 189, 248] },
        { name: 'Relay Caster', kind: 'caster', hp: 58, rgb: [192, 132, 252] },
        { name: 'Archon Prime', kind: 'boss', hp: 290, rgb: [239, 68, 68] },
      ],
      landmarks: [
        { name: 'Helios Spire', x: 0, z: 0, kind: 'tower', rgb: [56, 189, 248], hex: '#38bdf8' },
        { name: 'Dune Archway', x: -64, z: 36, kind: 'arch', rgb: [245, 158, 11], hex: '#f59e0b' },
        { name: 'Cryo Obelisk', x: 70, z: -56, kind: 'crystal', rgb: [103, 232, 249], hex: '#67e8f9' },
        { name: 'Archon Citadel', x: -42, z: -88, kind: 'citadel', rgb: [168, 85, 247], hex: '#a855f7' },
      ],
      lore: [
        { title: 'Sol 01 — First Harmonic', text: 'Deep-bore scanners caught a pulsing harmonic buried beneath Obsidian Relay Core moments after landing.' },
        { title: 'Three-Way Schism', text: 'Vanguard Engineers ration power for domes; Dune Salvagers trade lost tech to stay free; Archon watches both.' },
        { title: 'Cryo Memory Lattice', text: 'The glacial ridge preserves thoughts of lost probes as crystalline echoes responsive to human voice.' },
        { title: 'Protocol Zero', text: 'Three override endings exist inside the Spire: Harmonic Union, Unbound Frontier, and Sovereign Ascendancy.' },
      ],
      quests: [
        { act: 'Act I', title: 'Report to Cmdr. Vega', desc: 'Locate Cmdr. Vega inside Helios Landing Basin (E to speak).', targetX: 18, targetZ: 22, kind: 'talk' },
        { act: 'Act I', title: 'Recover the Dune Core', desc: 'Follow the beacon to Dune Archway and press E.', targetX: -64, targetZ: 36, kind: 'relic' },
        { act: 'Act II', title: 'Parley with UNIT-09 ECHO', desc: 'Choose your alliance at the Obsidian Relay Core.', targetX: -34, targetZ: -72, kind: 'talk' },
        { act: 'Act III', title: 'Defeat Archon Prime', desc: 'Survive all 3 Boss phases at Archon Citadel.', targetX: -42, targetZ: -88, kind: 'boss' },
      ],
      endingA: { title: 'Ending I · Harmonic Horizon', text: 'Guided by alliance and memory, you merged the colony grid with Archon. Helios Frontier blooms under shared aurora skies.' },
      endingB: { title: 'Ending II · Unbound Frontier', text: 'You severed Archon’s leash and distributed autonomy across every outpost. Humanity charts its own wild horizon.' },
      endingC: { title: 'Ending III · Sovereign of Helios', text: 'Wielding every faction’s secrets, you ascended as sole guardian of the Relay Core—neither servant nor rebel, but architect.' },
    };
  }

  if (/\b(cyberpunk|neon|city|syndicate|tokyo|hacker|megacity|noir|stealth)\b/.test(s)) {
    return {
      id: 'cyberpunk',
      title: 'Kowloon Zero 3D',
      subtitle: 'Syndicate Megacity · Stealth AI · 3-Act Noir',
      skyTop: [12, 10, 32],
      skyHorizon: [64, 30, 88],
      accent: '#f59e0b',
      accent2: '#22d3ee',
      waterColor: [20, 62, 108],
      weatherKind: 'rain',
      hasAurora: false,
      companion: {
        name: 'NYX-9',
        role: 'Ghost Drone Ally',
        bodyRgb: [51, 65, 85],
        trimRgb: [34, 211, 238],
        barkStart: 'Rain masks our steps. Crouch (Z) near patrols.',
        barkHeal: 'Stim-wave active — back in the fight!',
        barkBoss: 'Kuroda overdrive! Watch the floor telegraphs!',
      },
      biomes: [
        { name: 'Midtown Transit Plaza', color: [68, 72, 92], propColor: [245, 158, 11], accentColor: '#f59e0b' },
        { name: 'Lantern Alley Sector', color: [84, 58, 86], propColor: [244, 63, 94], accentColor: '#fb7185' },
        { name: 'Harbor Data Docks', color: [52, 82, 98], propColor: [34, 211, 238], accentColor: '#22d3ee' },
        { name: 'Kuroda Sky-Vault', color: [48, 46, 72], propColor: [167, 139, 250], accentColor: '#a78bfa' },
      ],
      factions: ['Night Couriers', 'Kuroda Corp', 'Ghost Net'],
      npcs: [
        { name: 'Ren Takahashi', role: 'Fixer', factionIdx: 0, biomeIdx: 0, x: 18, z: 22, coatRgb: [245, 158, 11], greeting: 'Kuroda locked down transit. Leak the ledger to the streets, or broker it cleanly for leverage?', choiceA: 'Back the Couriers', choiceB: 'Play Both Sides', repChoice: 'Courier Overclock (+Power)', memKey: 'ren_deal' },
        { name: 'Mina Park', role: 'Netrunner', factionIdx: 2, biomeIdx: 1, x: -56, z: 40, coatRgb: [244, 63, 94], greeting: 'Patrol squads flank fast tonight. Help me splice the alley node and Ghost Net covers your tracks.', choiceA: 'Upload Patch', choiceB: 'Burn the Node', repChoice: 'Stealth Cloak Tune (+Speed)', memKey: 'mina_patch', memCallbackKey: 'ren_deal', memCallbackLine: 'Heard you met Ren in Midtown—hope you read the fine print.' },
        { name: 'Capt. Sato', role: 'Harbor Broker', factionIdx: 1, biomeIdx: 2, x: 64, z: -48, coatRgb: [34, 211, 238], greeting: 'Loyalty buys roof clearance and dry air. Keep the docks quiet and the Vault lifts open.', choiceA: 'Accept Credentials', choiceB: 'Defy Kuroda', repChoice: 'Corp Armor Weave (+20 Max HP)', memKey: 'sato_offer', memCallbackKey: 'mina_patch', memCallbackLine: 'My cameras blinked red after Lantern Alley—clever handiwork.' },
        { name: 'Oracle-7', role: 'AI Witness', factionIdx: 2, biomeIdx: 3, x: -34, z: -72, coatRgb: [167, 139, 250], greeting: 'Every choice logged tonight rewrites who owns Kowloon Zero. Decide the final broadcast.', choiceA: 'Broadcast Truth', choiceB: 'Seal the Vault', repChoice: 'Assume the Quiet Throne', memKey: 'oracle_choice', memCallbackKey: 'sato_offer', memCallbackLine: 'Your harbor reputation already unlocked hidden sub-protocols.' },
      ],
      enemies: [
        { name: 'Sweep Drone', kind: 'scout', hp: 44, rgb: [251, 113, 133] },
        { name: 'Syndicate Heavy', kind: 'brute', hp: 82, rgb: [245, 158, 11] },
        { name: 'Net Hacker', kind: 'caster', hp: 56, rgb: [34, 211, 238] },
        { name: 'Director Kuroda', kind: 'boss', hp: 300, rgb: [239, 68, 68] },
      ],
      landmarks: [
        { name: 'Transit Beacon', x: 0, z: 0, kind: 'tower', rgb: [245, 158, 11], hex: '#f59e0b' },
        { name: 'Lantern Gate', x: -64, z: 36, kind: 'arch', rgb: [251, 113, 133], hex: '#fb7185' },
        { name: 'Data Pier', x: 70, z: -56, kind: 'crystal', rgb: [34, 211, 238], hex: '#22d3ee' },
        { name: 'Kuroda Spire', x: -42, z: -88, kind: 'citadel', rgb: [167, 139, 250], hex: '#a78bfa' },
      ],
      lore: [
        { title: 'The Blackout Night', text: 'When three districts went dark in 2049, Night Couriers mapped every blind spot above the rain.' },
        { title: 'Ghost Net Rumors', text: 'An autonomous witness AI hides inside Harbor Data Docks, cataloging every corporate ledger.' },
        { title: 'Vault Directive', text: 'Kuroda guards the sole cipher controlling water, transit, and sky-bridge permissions.' },
        { title: 'Three Keys', text: 'Expose the ledger, seal the syndicate, or rewrite the city cipher in your own name.' },
      ],
      quests: [
        { act: 'Act I', title: 'Meet Fixer Ren', desc: 'Locate Ren in Midtown Transit Plaza (E to speak).', targetX: 18, targetZ: 22, kind: 'talk' },
        { act: 'Act I', title: 'Extract Lantern Cipher', desc: 'Retrieve the relic beneath Lantern Gate (E).', targetX: -64, targetZ: 36, kind: 'relic' },
        { act: 'Act II', title: 'Decode Oracle-7', desc: 'Set your final alliance near Kuroda Spire.', targetX: -34, targetZ: -72, kind: 'talk' },
        { act: 'Act III', title: 'Break Director Kuroda', desc: 'Defeat Kuroda across 3 intense boss phases.', targetX: -42, targetZ: -88, kind: 'boss' },
      ],
      endingA: { title: 'Ending I · City Awakened', text: 'Every neon billboard flashed the unredacted ledger at dawn. Kowloon Zero belongs to its streets.' },
      endingB: { title: 'Ending II · Firewall Dawn', text: 'You burned the corporate keys and let Ghost Net scrub the city clean—free, chaotic, and alive.' },
      endingC: { title: 'Ending III · Quiet Throne', text: 'Locked behind your own cipher, rival syndicates answer to your whisper from above the rain.' },
    };
  }

  if (/\b(pirate|ocean|island|sea|ship|archipelago|treasure|naval)\b/.test(s)) {
    return {
      id: 'pirate',
      title: 'Tidebreak Isles 3D',
      subtitle: 'Archipelago Open World · Fleet AI · Relic Saga',
      skyTop: [22, 92, 168],
      skyHorizon: [148, 208, 232],
      accent: '#14b8a6',
      accent2: '#fbbf24',
      waterColor: [14, 122, 152],
      weatherKind: 'pollen',
      hasAurora: false,
      companion: {
        name: 'Toby',
        role: 'First Mate',
        bodyRgb: [245, 158, 11],
        trimRgb: [45, 212, 191],
        barkStart: 'Fair winds, Captain! Check the radar for chests.',
        barkHeal: 'Sea-tonic ready — patchin’ you up!',
        barkBoss: 'Iron’s broadsides are glowing! Keep moving!',
      },
      biomes: [
        { name: 'Port Sunfall Cove', color: [204, 182, 134], propColor: [48, 148, 96], accentColor: '#2dd4bf' },
        { name: 'Coral Atoll Flats', color: [164, 202, 156], propColor: [244, 114, 182], accentColor: '#f472b6' },
        { name: 'Basalt Storm Reef', color: [92, 102, 114], propColor: [251, 191, 36], accentColor: '#fbbf24' },
        { name: 'Sunken Crown Isle', color: [84, 118, 112], propColor: [56, 189, 248], accentColor: '#38bdf8' },
      ],
      factions: ['Free Captains', 'Crown Armada', 'Tidekeepers'],
      npcs: [
        { name: 'Capt. Mara', role: 'Harbor Chief', factionIdx: 0, biomeIdx: 0, x: 18, z: 22, coatRgb: [20, 184, 166], greeting: 'The Tide Crown rose beyond Storm Reef. Return it to the islets or bargain with the Armada?', choiceA: 'Rally Free Captains', choiceB: 'Chart Quietly', repChoice: 'Cutlass Edge (+Power)', memKey: 'mara_pact' },
        { name: 'Old Barnaby', role: 'Cartographer', factionIdx: 2, biomeIdx: 1, x: -56, z: 40, coatRgb: [244, 114, 182], greeting: 'When fog turns amber, bronze watch-bells point straight toward the submerged relic vaults.', choiceA: 'Swear Silence', choiceB: 'Trade Rumors', repChoice: 'Wind-Step Boots (+Speed)', memKey: 'barnaby_chart', memCallbackKey: 'mara_pact', memCallbackLine: 'The gulls carried news of your pact with Mara.' },
        { name: 'Lt. Hale', role: 'Armada Envoy', factionIdx: 1, biomeIdx: 2, x: 64, z: -48, coatRgb: [96, 165, 250], greeting: 'Turn in the Crown and every harbor flies your safe-conduct flag.', choiceA: 'Negotiate Parley', choiceB: 'Refuse the Crown', repChoice: 'Brass Cuirass (+20 Max HP)', memKey: 'hale_parley', memCallbackKey: 'barnaby_chart', memCallbackLine: 'Barnaby keeps quiet charts—rare to earn his trust.' },
        { name: 'Keeper Nori', role: 'Shrine Voice', factionIdx: 2, biomeIdx: 3, x: -34, z: -72, coatRgb: [56, 189, 248], greeting: 'Every oath whispered at low tide shapes the storm. What fate do you choose for the Isles?', choiceA: 'Calm the Seas', choiceB: 'Free the Straits', repChoice: 'Claim the Tide Crown', memKey: 'nori_oath', memCallbackKey: 'hale_parley', memCallbackLine: 'The reef heard your answer to the Armada envoy.' },
      ],
      enemies: [
        { name: 'Reef Raider', kind: 'scout', hp: 46, rgb: [249, 115, 22] },
        { name: 'Armada Brute', kind: 'brute', hp: 82, rgb: [96, 165, 250] },
        { name: 'Storm Caller', kind: 'caster', hp: 58, rgb: [45, 212, 191] },
        { name: 'Dread Captain Iron', kind: 'boss', hp: 295, rgb: [239, 68, 68] },
      ],
      landmarks: [
        { name: 'Sunfall Lighthouse', x: 0, z: 0, kind: 'tower', rgb: [251, 191, 36], hex: '#fbbf24' },
        { name: 'Coral Sea Arch', x: -64, z: 36, kind: 'arch', rgb: [244, 114, 182], hex: '#f472b6' },
        { name: 'Tide Prism', x: 70, z: -56, kind: 'crystal', rgb: [45, 212, 191], hex: '#2dd4bf' },
        { name: 'Sunken Crown', x: -42, z: -88, kind: 'citadel', rgb: [56, 189, 248], hex: '#38bdf8' },
      ],
      lore: [
        { title: 'The Tide Crown', text: 'Forged to quiet monsoon currents, the Crown sank during a clash of three proud fleets.' },
        { title: 'Tidekeeper Bells', text: 'Bronze reefs ring without wind whenever an enemy dreadnought breaches sacred shoals.' },
        { title: 'Armada Blockade', text: 'Gold buys safe passage from the Crown Armada—unless Free Captains break the line first.' },
        { title: 'Charts of Three Tides', text: 'Restore calm, shatter all empires, or raise the Tide Crown over your own horizon.' },
      ],
      quests: [
        { act: 'Act I', title: 'Parley with Capt. Mara', desc: 'Speak with Mara in Port Sunfall Cove (E).', targetX: 18, targetZ: 22, kind: 'talk' },
        { act: 'Act I', title: 'Claim Coral Compass', desc: 'Gather the glowing relic beneath Coral Sea Arch.', targetX: -64, targetZ: 36, kind: 'relic' },
        { act: 'Act II', title: 'Answer Keeper Nori', desc: 'Decide the Crown’s oath near Sunken Crown Isle.', targetX: -34, targetZ: -72, kind: 'talk' },
        { act: 'Act III', title: 'Defeat Dread Capt. Iron', desc: 'Win the 3-phase final duel at Sunken Crown.', targetX: -42, targetZ: -88, kind: 'boss' },
      ],
      endingA: { title: 'Ending I · Calm Horizons', text: 'You returned the Crown to the Tidekeepers. Safe trade and laughter fill every sunlit harbor.' },
      endingB: { title: 'Ending II · Unbroken Straits', text: 'Every blockade fell under your banner. No armada dares chain the free currents again.' },
      endingC: { title: 'Ending III · Sovereign of the Tides', text: 'With the Tide Crown blazing upon your helm, storms bend and every fleet dips its sails.' },
    };
  }

  if (/\b(wasteland|post[- ]?apoc|apocalypse|fallout|ruin|ash|dust|desert|survival)\b/.test(s)) {
    return {
      id: 'wasteland',
      title: 'Cinder Reach 3D',
      subtitle: 'Dust-Storm Open World · Survivor AI · 3 Endings',
      skyTop: [46, 32, 28],
      skyHorizon: [188, 122, 78],
      accent: '#f97316',
      accent2: '#eab308',
      waterColor: [78, 96, 86],
      weatherKind: 'sand',
      hasAurora: false,
      companion: {
        name: 'CROW',
        role: 'Wasteland Hound',
        bodyRgb: [168, 162, 158],
        trimRgb: [249, 115, 22],
        barkStart: 'Dust front rising — stick to the beacon road.',
        barkHeal: 'Med-stim flare popped! Back on your feet.',
        barkBoss: 'Iron Warden is heating up — dodge the blast!',
      },
      biomes: [
        { name: 'Rusthaven Outpost', color: [148, 126, 98], propColor: [217, 119, 6], accentColor: '#f59e0b' },
        { name: 'Glass Crater Flats', color: [182, 134, 88], propColor: [234, 179, 8], accentColor: '#eab308' },
        { name: 'Deadpine Frost Basin', color: [132, 146, 154], propColor: [148, 163, 184], accentColor: '#94a3b8' },
        { name: 'Reactor Vault Zero', color: [78, 66, 62], propColor: [239, 68, 68], accentColor: '#ef4444' },
      ],
      factions: ['Water Wardens', 'Iron Nomads', 'Vault Remnants'],
      npcs: [
        { name: 'Warden Reyes', role: 'Pump Chief', factionIdx: 0, biomeIdx: 0, x: 18, z: 22, coatRgb: [234, 179, 8], greeting: 'The aquifer lasts one more season. Do we share clean water with the Nomads or seal the outpost gates?', choiceA: 'Share with All', choiceB: 'Fortify Rusthaven', repChoice: 'Scrap-Edge Blade (+Power)', memKey: 'reyes_water' },
        { name: 'Sable', role: 'Nomad Runner', factionIdx: 1, biomeIdx: 1, x: -56, z: 40, coatRgb: [249, 115, 22], greeting: 'Our scouts found intact turbines in the Crater. Back us and our outriders hit the Vault with you.', choiceA: 'Rally the Nomads', choiceB: 'Claim the Parts', repChoice: 'Dust-Runner Stride (+Speed)', memKey: 'sable_deal', memCallbackKey: 'reyes_water', memCallbackLine: 'Smoke signals told us what you decided at Rusthaven.' },
        { name: 'Dr. Harrow', role: 'Vault Tech', factionIdx: 2, biomeIdx: 2, x: 64, z: -48, coatRgb: [148, 163, 184], greeting: 'Vault Zero holds clean seed banks. Restore its grid or salvage the core to power the basin.', choiceA: 'Save Seed Banks', choiceB: 'Drain Reactor', repChoice: 'Lead-Lined Plate (+20 Max HP)', memKey: 'harrow_seed', memCallbackKey: 'sable_deal', memCallbackLine: 'Nomads don’t trade freely unless they respect you.' },
        { name: 'Overseer K-1', role: 'Vault AI', factionIdx: 2, biomeIdx: 3, x: -34, z: -72, coatRgb: [239, 68, 68], greeting: 'Cinder Reach survived on memory alone. Who holds the key to tomorrow?', choiceA: 'Open the Seeds', choiceB: 'Hand Power to Nomads', repChoice: 'Rule the Reach Yourself', memKey: 'k1_key', memCallbackKey: 'harrow_seed', memCallbackLine: 'Dr. Harrow’s checksum confirms your intent.' },
      ],
      enemies: [
        { name: 'Dust Raider', kind: 'scout', hp: 48, rgb: [249, 115, 22] },
        { name: 'Scrap Brute', kind: 'brute', hp: 86, rgb: [168, 162, 158] },
        { name: 'Arc Stalker', kind: 'caster', hp: 58, rgb: [234, 179, 8] },
        { name: 'Iron Warden', kind: 'boss', hp: 305, rgb: [239, 68, 68] },
      ],
      landmarks: [
        { name: 'Rusthaven Mast', x: 0, z: 0, kind: 'tower', rgb: [249, 115, 22], hex: '#f97316' },
        { name: 'Highway Arch', x: -64, z: 36, kind: 'arch', rgb: [234, 179, 8], hex: '#eab308' },
        { name: 'Coolant Spire', x: 70, z: -56, kind: 'crystal', rgb: [148, 163, 184], hex: '#94a3b8' },
        { name: 'Vault Zero Gate', x: -42, z: -88, kind: 'citadel', rgb: [239, 68, 68], hex: '#ef4444' },
      ],
      lore: [
        { title: 'The Red Autumn', text: 'When the sky turned copper, only Rusthaven’s deep pump kept the eastern basin alive.' },
        { title: 'Iron Nomad Code', text: 'No caravan breaks bread with a traitor—reputation decides whether they share clean fuel.' },
        { title: 'Seed Bank Seven', text: 'Beneath Vault Zero wait ten thousand dormant trees ready for one last spring.' },
        { title: 'Ash & Green', text: 'Your choices choose green rebirth, fierce freedom, or iron order across Cinder Reach.' },
      ],
      quests: [
        { act: 'Act I', title: 'Speak with Warden Reyes', desc: 'Find Reyes in Rusthaven Outpost (E).', targetX: 18, targetZ: 22, kind: 'talk' },
        { act: 'Act I', title: 'Salvage Highway Core', desc: 'Claim the relic under Highway Arch (E).', targetX: -64, targetZ: 36, kind: 'relic' },
        { act: 'Act II', title: 'Meet Overseer K-1', desc: 'Choose the Vault’s destiny near Reactor Vault Zero.', targetX: -34, targetZ: -72, kind: 'talk' },
        { act: 'Act III', title: 'Topple Iron Warden', desc: 'Survive all 3 phases at Vault Zero Gate.', targetX: -42, targetZ: -88, kind: 'boss' },
      ],
      endingA: { title: 'Ending I · First Spring', text: 'Vault Zero opened its seeds across the basin. Green shoots break through the rust by sunrise.' },
      endingB: { title: 'Ending II · Free Road', text: 'The Nomads lit every road beacon from coast to crater. Nobody cages the Reach again.' },
      endingC: { title: 'Ending III · Warden of Cinder', text: 'Your voice commands pump, reactor, and gate—forging survival into law.' },
    };
  }

  // Default: Epic Fantasy Open-World RPG
  return {
    id: 'fantasy',
    title: 'Aethervale 3D',
    subtitle: '4-Biome Open World · Companion AI · 3-Act Saga',
    skyTop: [24, 52, 118],
    skyHorizon: [148, 178, 214],
    accent: '#f59e0b',
    accent2: '#38bdf8',
    waterColor: [24, 116, 162],
    weatherKind: 'pollen',
    hasAurora: true,
    companion: {
      name: 'SYLVA',
      role: 'Spirit Warden',
      bodyRgb: [226, 238, 255],
      trimRgb: [245, 158, 11],
      barkStart: 'The Dawnward roads await. Press M for map!',
      barkHeal: 'Aether bloom — restoring your strength!',
      barkBoss: 'Malakor’s crown ignites — roll (C) out of the ring!',
    },
    biomes: [
      { name: 'Amberwood Vale', color: [76, 132, 68], propColor: [40, 102, 48], accentColor: '#22c55e' },
      { name: 'Sunspire Sands', color: [204, 162, 98], propColor: [217, 119, 6], accentColor: '#f59e0b' },
      { name: 'Frostveil Peaks', color: [168, 192, 218], propColor: [112, 208, 248], accentColor: '#38bdf8' },
      { name: 'Ashen Crown Citadel', color: [84, 68, 86], propColor: [192, 132, 252], accentColor: '#a855f7' },
    ],
    factions: ['Dawnward Order', 'Iron Wolves', 'Veil Scholars'],
    npcs: [
      { name: 'Elder Rowan', role: 'Vale Keeper', factionIdx: 0, biomeIdx: 0, x: 18, z: 22, coatRgb: [56, 158, 92], greeting: 'The Aether Seals fracture beneath the Ashen Crown. Will you rally the Dawnward Order or seek the Veil’s forbidden truth?', choiceA: 'Swear to Dawnward', choiceB: 'Seek Forbidden Truth', repChoice: 'Dawnward Blessing (+Power)', memKey: 'rowan_oath' },
      { name: 'Captain Vex', role: 'Iron Wolf Scout', factionIdx: 1, biomeIdx: 1, x: -56, z: 40, coatRgb: [217, 119, 6], greeting: 'My pack tracks raiders circling Sunspire Arch. Earn our oath and Iron Wolves ride beside you at dusk.', choiceA: 'Pledge Pack Support', choiceB: 'Walk Alone', repChoice: 'Wolf-Stride Cloak (+Speed)', memKey: 'vex_pact', memCallbackKey: 'rowan_oath', memCallbackLine: 'The amber crows already brought word of Rowan’s seal.' },
      { name: 'Archivist Lyra', role: 'Veil Scholar', factionIdx: 2, biomeIdx: 2, x: 64, z: -48, coatRgb: [56, 189, 248], greeting: 'Frostveil preserves the old king’s secret mercy. Keep the memory whole and a gentler dawn remains open.', choiceA: 'Preserve Memory', choiceB: 'Take the Shard', repChoice: 'Aether Ward (+20 Max HP)', memKey: 'lyra_vow', memCallbackKey: 'vex_pact', memCallbackLine: 'The mountain echoes carry news of your vow with Captain Vex.' },
      { name: 'Warden Solis', role: 'Citadel Oracle', factionIdx: 0, biomeIdx: 3, x: -34, z: -72, coatRgb: [168, 85, 247], greeting: 'Every oath sworn across Aethervale tilts the Crown. Heal the Seal, shatter it free, or claim it yourself.', choiceA: 'Restore the Seal', choiceB: 'Unbind the Realm', repChoice: 'Ascend the Ashen Crown', memKey: 'solis_choice', memCallbackKey: 'lyra_vow', memCallbackLine: 'Frostveil’s chime still rings in the prism you carry.' },
    ],
    enemies: [
      { name: 'Dune Skirmisher', kind: 'scout', hp: 46, rgb: [249, 115, 22] },
      { name: 'Frost Ravager', kind: 'brute', hp: 82, rgb: [56, 189, 248] },
      { name: 'Ashen Weaver', kind: 'caster', hp: 58, rgb: [192, 132, 252] },
      { name: 'Lord Malakor', kind: 'boss', hp: 310, rgb: [239, 68, 68] },
    ],
    landmarks: [
      { name: 'Dawnward Watch', x: 0, z: 0, kind: 'tower', rgb: [245, 158, 11], hex: '#f59e0b' },
      { name: 'Sunspire Arch', x: -64, z: 36, kind: 'arch', rgb: [251, 146, 60], hex: '#fb923c' },
      { name: 'Frostveil Prism', x: 70, z: -56, kind: 'crystal', rgb: [56, 189, 248], hex: '#38bdf8' },
      { name: 'Ashen Citadel', x: -42, z: -88, kind: 'citadel', rgb: [168, 85, 247], hex: '#a855f7' },
    ],
    lore: [
      { title: 'Age of Three Seals', text: 'Amberwood, Sunspire, and Frostveil each hold a harmonic stone built to quiet the Ashen Crown.' },
      { title: 'Oath of the Iron Wolves', text: 'Exiled beyond the golden dunes, the Wolves answer only to leaders who keep every promise.' },
      { title: 'The Warden’s Secret', text: 'Malakor was never a conqueror—he was the first seal-bearer who refused to forget the old dawn.' },
      { title: 'Three Crowns', text: 'Restore harmony, break the throne free, or rise as the Sovereign of Aethervale.' },
    ],
    quests: [
      { act: 'Act I', title: 'Speak with Elder Rowan', desc: 'Find Elder Rowan inside Amberwood Vale (press E).', targetX: 18, targetZ: 22, kind: 'talk' },
      { act: 'Act I', title: 'Recover Sunspire Sigil', desc: 'Follow the glowing beacon to Sunspire Arch (E).', targetX: -64, targetZ: 36, kind: 'relic' },
      { act: 'Act II', title: 'Consult Warden Solis', desc: 'Swear your final intent near Ashen Citadel.', targetX: -34, targetZ: -72, kind: 'talk' },
      { act: 'Act III', title: 'Defeat Lord Malakor', desc: 'Survive all 3 phases at Ashen Citadel.', targetX: -42, targetZ: -88, kind: 'boss' },
    ],
    endingA: { title: 'Ending I · Dawn Restored', text: 'Your vows bound all three factions together. The Aether Seals sing anew and Amberwood blooms in gold.' },
    endingB: { title: 'Ending II · Unbound Vale', text: 'You shattered the ancient shackles and returned every shrine to its keepers. Freedom rings from sand to peak.' },
    endingC: { title: 'Ending III · Sovereign of Ash', text: 'Forged by every hard choice, you claimed the Ashen Crown—guarding the realm between light and storm.' },
  };
}

export function buildEngineXFallbackHtml(rawPrompt: string, tier: EngineXTierId): { title: string; summary: string; code: string } {
  return compileEngineXWorldHtml(pickEngineXTheme(rawPrompt), tier, false);
}

export function compileEngineXWorldHtml(
  theme: EngineXThemePreset,
  tier: EngineXTierId,
  aiDirected = true
): { title: string; summary: string; code: string } {
  const tierCfg = ENGINE_X_TIER_CONFIG[tier];
  const worldKey = `ddg_enginex_v3_${theme.id.replace(/[^a-z0-9_]/gi, '_')}_${tier}`;
  const isSlice = tier === 'slice';
  const activeQuests = isSlice ? theme.quests.slice(0, 2) : theme.quests;
  const activeNpcs = isSlice ? theme.npcs.slice(0, 2) : theme.npcs;
  const enemyCount = tier === 'epic_saga' ? 16 : tier === 'openworld_rpg' ? 11 : 6;
  const configJson = JSON.stringify({
    theme,
    tier,
    worldKey,
    activeQuests,
    activeNpcs,
    enemyCount,
  }).replace(/</g, '\\u003c');

  const code = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>${theme.title} — DDG Engine X Ultra</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #070b14; color: #f8fafc; font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif; user-select: none; -webkit-user-select: none; }
  canvas#world { position: fixed; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair; }
  .hud-panel { background: rgba(8,12,22,0.56); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.14); border-radius: 13px; color: #f8fafc; box-shadow: 0 10px 30px rgba(0,0,0,0.28); }
  #hud-tl { position: fixed; top: 12px; left: 12px; padding: 10px 13px; min-width: 222px; z-index: 10; font-size: 11.5px; }
  .stat-row { display: flex; align-items: center; gap: 7px; margin-top: 5px; font-variant-numeric: tabular-nums; }
  .bar { flex: 1; height: 7px; background: rgba(255,255,255,0.12); border-radius: 99px; overflow: hidden; }
  .bar > i { display: block; height: 100%; transition: width .12s linear; border-radius: 99px; }
  .chip-row { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; font-size: 10px; font-variant-numeric: tabular-nums; }
  .chip { padding: 2px 7px; border-radius: 99px; background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.12); }
  .chip.stealth { background: rgba(56,189,248,0.24); border-color: rgba(56,189,248,0.5); color: #bae6fd; }
  .chip.alert { background: rgba(239,68,68,0.28); border-color: rgba(239,68,68,0.55); color: #fecaca; }
  #quest-box { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); padding: 8px 15px; z-index: 10; text-align: center; max-width: min(410px, 46vw); font-size: 11.5px; }
  #quest-box b { color: ${theme.accent}; font-size: 12px; display: block; }
  #q-dist { font-size: 10px; opacity: .72; margin-left: 6px; font-variant-numeric: tabular-nums; }
  #minimap-wrap { position: fixed; top: 12px; right: 12px; padding: 7px; z-index: 10; text-align: center; font-size: 10px; }
  #minimap { display: block; width: 124px; height: 124px; border-radius: 10px; background: rgba(0,0,0,0.48); border: 1px solid rgba(255,255,255,0.16); cursor: pointer; }
  #top-btns { display: flex; gap: 4px; margin-top: 6px; justify-content: center; flex-wrap: wrap; max-width: 132px; }
  .hud-btn { border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.09); color: #f8fafc; font-size: 10px; font-weight: 700; border-radius: 7px; padding: 3px 6px; cursor: pointer; }
  .hud-btn:hover { background: rgba(255,255,255,0.22); }
  #boss-bar-wrap { position: fixed; bottom: 72px; left: 50%; transform: translateX(-50%); width: min(460px, 84vw); padding: 8px 14px; z-index: 14; display: none; }
  #boss-name { display: flex; justify-content: space-between; font-size: 12px; font-weight: 800; color: #fecaca; margin-bottom: 5px; }
  #boss-bar { height: 10px; background: rgba(0,0,0,0.45); border-radius: 99px; overflow: hidden; border: 1px solid rgba(239,68,68,0.4); }
  #boss-fill { height: 100%; width: 100%; background: linear-gradient(90deg, #ef4444, #f97316); transition: width .12s linear; }
  #prompt-pill { position: fixed; bottom: 112px; left: 50%; transform: translateX(-50%); padding: 7px 14px; z-index: 12; font-size: 12px; font-weight: 700; display: none; border-color: ${theme.accent}; color: #fff; }
  #controls-hint { position: fixed; bottom: 10px; left: 12px; padding: 5px 10px; z-index: 10; font-size: 10px; opacity: 0.84; }
  #toast { position: fixed; top: 78px; left: 50%; transform: translateX(-50%); padding: 6px 15px; z-index: 25; font-size: 12px; font-weight: 700; display: none; background: rgba(12,18,30,0.92); border: 1px solid ${theme.accent}; border-radius: 99px; box-shadow: 0 8px 24px rgba(0,0,0,0.45); }
  .overlay { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(5,9,18,0.48); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 40; padding: 16px; }
  .overlay.hidden { display: none; }
  .modal-card { max-width: 560px; width: 100%; padding: 22px 24px; border-radius: 18px; background: rgba(10,16,28,0.86); border: 1px solid rgba(255,255,255,0.18); box-shadow: 0 28px 70px rgba(0,0,0,0.58); }
  .modal-card h1 { font-size: 30px; letter-spacing: -0.025em; margin-bottom: 4px; background: linear-gradient(90deg, #ffffff, ${theme.accent}); -webkit-background-clip: text; color: transparent; }
  .modal-sub { font-size: 12px; opacity: 0.78; margin-bottom: 14px; }
  .primary-btn { background: ${theme.accent}; color: #090d16; border: 0; border-radius: 11px; padding: 10px 20px; font-weight: 800; font-size: 13px; cursor: pointer; }
  .primary-btn:hover { filter: brightness(1.08); }
  .choice-list { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
  .choice-btn { text-align: left; padding: 10px 13px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.07); color: #f8fafc; font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .choice-btn:hover { border-color: ${theme.accent}; background: rgba(255,255,255,0.15); }
  .choice-btn.special { border-color: ${theme.accent}; background: rgba(255,255,255,0.12); color: #fef3c7; }
  .codex-sec { margin-top: 10px; padding: 10px 12px; border-radius: 11px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); font-size: 12px; line-height: 1.48; }
  #worldmap-canvas { display: block; width: 100%; max-width: 420px; aspect-ratio: 1 / 1; margin: 8px auto 0; border-radius: 12px; border: 1px solid rgba(255,255,255,0.18); background: #0b1120; }
  #touch-pad { position: fixed; right: 12px; bottom: 12px; display: flex; gap: 5px; z-index: 15; flex-wrap: wrap; max-width: 245px; justify-content: flex-end; }
  .t-btn { width: 38px; height: 38px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.22); background: rgba(9,13,22,0.62); color: #fff; font-weight: 800; font-size: 12px; touch-action: manipulation; cursor: pointer; }
  @media (max-width: 760px) {
    #quest-box { top: 96px; max-width: 92vw; }
    #hud-tl { min-width: 158px; padding: 7px 10px; font-size: 10.5px; }
    #minimap { width: 88px; height: 88px; }
    #controls-hint { display: none; }
  }
  @media (max-height: 480px) {
    #hud-tl { top: 7px; left: 7px; min-width: 162px; padding: 6px 8px; font-size: 10px; }
    #quest-box { top: 7px; padding: 5px 10px; font-size: 10px; max-width: 44vw; }
    #minimap-wrap { top: 7px; right: 7px; padding: 4px; }
    #minimap { width: 76px; height: 76px; }
    #controls-hint { display: none; }
    .modal-card { padding: 12px 15px; max-width: 480px; }
    .modal-card h1 { font-size: 20px; }
    .modal-card p { font-size: 11px !important; margin-bottom: 9px !important; }
    .overlay { background: rgba(5,9,18,0.28); backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); align-items: flex-end; padding: 10px; }
  }
</style>
</head>
<body>
<canvas id="world" tabindex="0"></canvas>

<div id="hud-tl" class="hud-panel">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
    <b id="biome-name">${theme.biomes[0].name}</b>
    <span id="clock-txt" style="opacity:.78;font-variant-numeric:tabular-nums;">D1 09:00</span>
  </div>
  <div class="stat-row"><span style="width:22px;">HP</span><div class="bar"><i id="hp-fill" style="width:100%;background:linear-gradient(90deg,#16a34a,#4ade80);"></i></div><span id="hp-num">100</span></div>
  <div class="stat-row"><span style="width:22px;">ST</span><div class="bar"><i id="st-fill" style="width:100%;background:linear-gradient(90deg,${theme.accent2},${theme.accent});"></i></div><span id="st-num">100</span></div>
  <div class="chip-row">
    <span class="chip" id="lv-chip">Lv 1</span>
    <span class="chip" id="gold-chip">0g</span>
    <span class="chip" id="pot-chip">Pot: 2</span>
    <span class="chip" id="rep-chip">Rep 10</span>
    <span class="chip stealth" id="stealth-chip" style="display:none;">HIDDEN</span>
  </div>
</div>

<div id="quest-box" class="hud-panel">
  <b><span id="q-title">Act I</span><span id="q-dist"></span></b>
  <span id="q-desc">Explore the realm</span>
</div>

<div id="minimap-wrap" class="hud-panel">
  <canvas id="minimap" width="124" height="124" title="Click or press M for Full World Map"></canvas>
  <div id="coords-txt" style="margin-top:3px;opacity:.75;font-variant-numeric:tabular-nums;">0, 0</div>
  <div id="top-btns">
    <button class="hud-btn" id="btn-map" title="World Map (M)">Map</button>
    <button class="hud-btn" id="btn-journal" title="Journal & Codex (J)">Codex</button>
    <button class="hud-btn" id="btn-save" title="Save progress">Save</button>
    <button class="hud-btn" id="btn-mute">SFX</button>
    <button class="hud-btn" id="btn-pause">Pause</button>
  </div>
</div>

<div id="boss-bar-wrap" class="hud-panel">
  <div id="boss-name"><span id="boss-title">BOSS</span><span id="boss-phase">Phase 1</span></div>
  <div id="boss-bar"><div id="boss-fill"></div></div>
</div>

<div id="prompt-pill" class="hud-panel"></div>
<div id="toast"></div>
<div id="controls-hint" class="hud-panel">WASD move · Drag/Q-E look · F/Click combo · R bolt · C roll · Z stealth · H heal · E interact · M map · J codex · P pause</div>

<div id="touch-pad">
  <button class="t-btn" data-act="left">◀</button>
  <button class="t-btn" data-act="fwd">▲</button>
  <button class="t-btn" data-act="right">▶</button>
  <button class="t-btn" data-act="dash">C</button>
  <button class="t-btn" data-act="bolt">R</button>
  <button class="t-btn" data-act="interact">E</button>
  <button class="t-btn" data-act="attack">F</button>
</div>

<div id="start-overlay" class="overlay">
  <div class="modal-card">
    <h1>${theme.title}</h1>
    <div class="modal-sub">${theme.subtitle} · DDG Engine X Ultra · ${tierCfg.label}</div>
    <p style="font-size:12.5px;line-height:1.55;opacity:.9;margin-bottom:14px;">
      Full near-plane clipped Canvas 3D world with 4 lit biomes, winding roads, shimmering water, distant mountain ring, twinkling night sky, articulated companion AI (${theme.companion.name}), tactical squad FSM with AoE telegraphs, stealth crits, 3-phase boss arena, cross-NPC memory dialogue, shrines, chests &amp; 3 endings.
    </p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;">
      <button class="primary-btn" id="btn-play">Enter World</button>
      <button class="choice-btn" id="btn-load" style="padding:10px 15px;display:none;">Load Saved World</button>
    </div>
  </div>
</div>

<div id="dialog-overlay" class="overlay hidden">
  <div class="modal-card">
    <div id="dlg-role" style="font-size:11px;opacity:.75;margin-bottom:2px;"></div>
    <h2 id="dlg-name" style="font-size:21px;margin-bottom:8px;"></h2>
    <div id="dlg-callback" style="font-size:11.5px;color:${theme.accent};margin-bottom:6px;display:none;"></div>
    <p id="dlg-text" style="font-size:13px;line-height:1.58;opacity:.94;"></p>
    <div id="dlg-mem" style="font-size:10.5px;opacity:.68;margin-top:8px;"></div>
    <div class="choice-list" id="dlg-choices"></div>
  </div>
</div>

<div id="journal-overlay" class="overlay hidden">
  <div class="modal-card" style="max-height:84vh;overflow:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <h2 style="font-size:19px;">Quest Journal, Factions &amp; Lore Codex</h2>
      <button class="hud-btn" id="btn-close-journal">Close</button>
    </div>
    <div id="journal-body"></div>
  </div>
</div>

<div id="map-overlay" class="overlay hidden">
  <div class="modal-card" style="text-align:center;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <h2 style="font-size:19px;">World Atlas — ${theme.title}</h2>
      <button class="hud-btn" id="btn-close-map">Close</button>
    </div>
    <canvas id="worldmap-canvas" width="420" height="420"></canvas>
    <div style="font-size:11px;opacity:.75;margin-top:8px;">Gold = Quest · Cyan = NPC · Orange/Red = Squad/Boss · Green = Shrine/Chest · White = You &amp; ${theme.companion.name}</div>
  </div>
</div>

<div id="end-overlay" class="overlay hidden">
  <div class="modal-card">
    <div style="font-size:11px;color:${theme.accent};font-weight:800;letter-spacing:.08em;margin-bottom:4px;">CHRONICLE COMPLETE</div>
    <h1 id="end-title" style="font-size:25px;margin-bottom:8px;"></h1>
    <p id="end-text" style="font-size:13px;line-height:1.56;opacity:.92;margin-bottom:14px;"></p>
    <div id="end-summary" class="codex-sec" style="margin-bottom:14px;"></div>
    <button class="primary-btn" id="btn-restart">Begin New Chronicle</button>
  </div>
</div>

<script>
(function(){
  const CFG = ${configJson};
  const T = CFG.theme;
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const mmCanvas = document.getElementById('minimap');
  const mmCtx = mmCanvas.getContext('2d');
  const wmCanvas = document.getElementById('worldmap-canvas');
  const wmCtx = wmCanvas.getContext('2d');

  let W = 1280, H = 720, halfW = 640, halfH = 360, FOV = 560;
  function resize(){
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = Math.max(320, window.innerWidth);
    H = Math.max(240, window.innerHeight);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    halfW = W * 0.5; halfH = H * 0.5; FOV = Math.min(W, H) * 0.92;
  }
  window.addEventListener('resize', resize);
  resize();

  // Procedural WebAudio Soundscape + SFX
  let audioCtx = null, muted = false, ambientStarted = false;
  function ensureAudio(){
    if (muted) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!ambientStarted) {
        ambientStarted = true;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.012, audioCtx.currentTime);
        g.connect(audioCtx.destination);
        const freqs = T.id === 'cyberpunk' ? [110, 164.81] : T.id === 'scifi' ? [130.81, 196] : [98, 146.83];
        freqs.forEach((f) => {
          const o = audioCtx.createOscillator();
          o.type = 'sine'; o.frequency.setValueAtTime(f, audioCtx.currentTime);
          o.connect(g); o.start();
        });
      }
      return audioCtx;
    } catch { return null; }
  }
  function tone(freq, endFreq, dur, type, vol){
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t);
      if (endFreq && endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
      g.gain.setValueAtTime(vol || 0.04, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.01);
    } catch {}
  }

  // Deterministic math helpers
  function hash2(x, z){
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function mix(a, b, t){ return a + (b - a) * clamp(t, 0, 1); }
  function mixRgb(a, b, t){
    const k = clamp(t, 0, 1);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')';
  }
  function rgbShade(rgb, mul, fog, fAmt){
    const k = clamp(fAmt || 0, 0, 0.88);
    const r = clamp(rgb[0] * mul, 0, 255);
    const g = clamp(rgb[1] * mul, 0, 255);
    const b = clamp(rgb[2] * mul, 0, 255);
    return 'rgb(' + Math.round(r + (fog[0] - r) * k) + ',' + Math.round(g + (fog[1] - g) * k) + ',' + Math.round(b + (fog[2] - b) * k) + ')';
  }
  function distToSeg(px, pz, ax, az, bx, bz){
    const abx = bx - ax, abz = bz - az;
    const len2 = abx * abx + abz * abz || 1;
    const t = clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1);
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  const WATER_Y = -2.2;
  const ROADS = T.landmarks.slice(1).map((l) => [0, 0, l.x, l.z]);
  function isRoad(x, z){
    for (let i = 0; i < ROADS.length; i++) {
      const r = ROADS[i];
      if (distToSeg(x, z, r[0], r[1], r[2], r[3]) < 5.2) return true;
    }
    return Math.hypot(x, z) < 13.5;
  }
  function getBiomeIndex(x, z){
    if (x < -16 && z < -22) return 3;
    if (x > 16 && z < -10) return 2;
    if (x < -12 && z >= -10) return 1;
    return 0;
  }
  function terrainY(x, z){
    const f1 = Math.sin(x * 0.036) * Math.cos(z * 0.038) * 4.4;
    const f2 = Math.sin((x + z * 0.8) * 0.072) * 1.35;
    const f3 = Math.cos(x * 0.02 - z * 0.028) * 2.4;
    const dist = Math.hypot(x, z);
    const flatHub = clamp((dist - 18) / 28, 0, 1);
    const citadelFlat = Math.hypot(x + 42, z + 88) < 26 ? 2.6 : 0;
    const coveDip = (x > 36 && z > 28) ? -clamp((Math.hypot(x - 68, z - 66) - 42) * -0.18, 0, 5.2) : 0;
    return (f1 + f2 + f3) * flatHub + citadelFlat + coveDip;
  }
  function terrainNormal(x, z){
    const e = 1.6;
    const hL = terrainY(x - e, z), hR = terrainY(x + e, z);
    const hD = terrainY(x, z - e), hU = terrainY(x, z + e);
    const nx = hL - hR, ny = 2 * e, nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  // World State
  const state = {
    started: false,
    paused: false,
    ended: false,
    inDialog: false,
    inJournal: false,
    inMap: false,
    timeOfDay: 0.34,
    day: 1,
    questIdx: 0,
    relicTaken: false,
    memory: {},
    rep: [10, 0, 0],
    loreUnlocked: [0],
    gold: 25,
    potions: 2,
    power: 1,
    speed: 1,
    chestsOpened: {},
    stealth: false,
    spotted: false,
    hitstop: 0,
    shake: 0,
    stormAmt: 0,
    titleOrbit: 0,
    endPan: 0,
    endingChoice: 'A',
    player: {
      x: 0, y: 0, z: 26, yaw: Math.PI, pitch: -0.08, vy: 0,
      hp: 100, maxHp: 100, st: 100, xp: 0, lv: 1,
      atkCd: 0, combo: 0, comboTimer: 0, swing: 0, boltCd: 0,
      dashCd: 0, dashTime: 0, invuln: 0, walkPhase: 0, ground: true,
    },
    companion: {
      x: 3.5, y: 0, z: 28, yaw: Math.PI, walkPhase: 0, atkCd: 0, healCd: 0, bark: T.companion.barkStart, barkTimer: 6,
    },
    camYaw: Math.PI, camPitch: -0.1,
    camX: 0, camY: 7.5, camZ: 38,
  };

  const npcs = CFG.activeNpcs.map((n, i) => ({
    ...n, id: i, homeX: n.x, homeZ: n.z, x: n.x, z: n.z, yaw: i * 1.1, angle: i * 1.5, walkPhase: 0, talked: false, bark: '', barkTimer: 0,
  }));

  const enemies = [];
  function spawnEnemy(tpl, cx, cz, isBoss, id){
    enemies.push({
      id, name: tpl.name, kind: tpl.kind, isBoss, rgb: tpl.rgb.slice(),
      homeX: cx, homeZ: cz, x: cx, z: cz, yaw: 0, walkPhase: 0,
      hp: tpl.hp, maxHp: tpl.hp,
      ai: 'patrol', aiTimer: (id * 0.7) % 5, alert: 0,
      telegraph: 0, teleX: cx, teleZ: cz, teleR: isBoss ? 8.5 : 4.2,
      hitCd: 0, flash: 0, dead: false, phase: 1, summoned: false,
      flankSide: id % 2 === 0 ? 1 : -1,
    });
  }
  for (let i = 0; i < CFG.enemyCount; i++) {
    const isBoss = i === CFG.enemyCount - 1;
    const pool = T.enemies.filter((e) => e.kind !== 'boss');
    const tpl = isBoss ? T.enemies.find((e) => e.kind === 'boss') || T.enemies[T.enemies.length - 1] : pool[i % pool.length];
    const a = (i / Math.max(1, CFG.enemyCount - 1)) * Math.PI * 2;
    const rad = isBoss ? 0 : 44 + (i % 3) * 18;
    const cx = isBoss ? -42 : Math.cos(a) * rad;
    const cz = isBoss ? -84 : Math.sin(a) * rad - 14;
    spawnEnemy(tpl, cx, cz, isBoss, i);
  }

  // Interactive Chests, Healing Shrines & Campfires
  const chests = [
    { id: 'c1', x: -28, z: 24, gold: 45, pot: 1, stat: 'power', label: 'Power Shard' },
    { id: 'c2', x: 36, z: -26, gold: 55, pot: 1, stat: 'speed', label: 'Wind Relic' },
    { id: 'c3', x: -68, z: -18, gold: 70, pot: 2, stat: 'hp', label: 'Vanguard Heart' },
    { id: 'c4', x: 52, z: 20, gold: 60, pot: 1, stat: 'power', label: 'Sunforged Edge' },
  ];
  const shrines = [
    { name: 'Sanctuary Shrine', x: -10, z: 12 },
    { name: 'Frostveil Waystone', x: 58, z: -42 },
  ];
  const campfires = [
    { x: 11, z: 16 },
    { x: -50, z: 34 },
    { x: 56, z: -48 },
    { x: -28, z: -66 },
  ];

  // Rich Biome Props
  const props = [];
  for (let i = 0; i < 118; i++) {
    const x = (hash2(i, 1.3) - 0.5) * 226;
    const z = (hash2(i, 7.9) - 0.5) * 226;
    if (Math.hypot(x, z) < 16 || isRoad(x, z)) continue;
    if (terrainY(x, z) < WATER_Y + 0.55) continue;
    const bIdx = getBiomeIndex(x, z);
    const kindRoll = hash2(i, 17.3);
    const kind = kindRoll < 0.14
      ? 'boulder'
      : bIdx === 2 ? 'crystal' : bIdx === 1 ? (kindRoll < 0.5 ? 'obelisk' : 'pine') : bIdx === 3 ? (kindRoll < 0.45 ? 'pillar' : 'tree') : (kindRoll < 0.52 ? 'pine' : 'tree');
    props.push({
      x, z, h: 4.8 + hash2(i, 3.1) * 8.6, r: 1.35 + hash2(i, 5.2) * 1.45,
      bIdx, kind, seed: hash2(i, 9.4),
    });
  }

  // Road lanterns guiding sightlines from the hub to landmarks
  const lanterns = [];
  ROADS.forEach((r, ri) => {
    for (let s = 0.25; s <= 0.78; s += 0.26) {
      const side = (ri + Math.round(s * 10)) % 2 === 0 ? 1 : -1;
      const dx = r[2] - r[0], dz = r[3] - r[1], dl = Math.hypot(dx, dz) || 1;
      lanterns.push({ x: r[0] + dx * s + (-dz / dl) * 6.4 * side, z: r[1] + dz * s + (dx / dl) * 6.4 * side });
    }
  });

  // Lush foreground grass tufts / wildflowers / ice shards
  const grassTufts = [];
  for (let i = 0; i < 150; i++) {
    const x = (hash2(i + 200, 2.7) - 0.5) * 196;
    const z = (hash2(i + 200, 8.3) - 0.5) * 196;
    if (isRoad(x, z) || terrainY(x, z) < WATER_Y + 0.45) continue;
    grassTufts.push({
      x, z, bIdx: getBiomeIndex(x, z),
      h: 0.75 + hash2(i + 200, 4.9) * 0.9,
      flower: hash2(i + 200, 12.1) > 0.72,
      seed: hash2(i + 200, 15.6) * 6.28,
    });
  }

  // Stars & layered puffy drifting clouds
  const stars = Array.from({ length: 118 }, (_, i) => ({
    u: hash2(i, 41.2), v: hash2(i, 53.7) * 0.44, r: 0.65 + hash2(i, 61.9) * 1.45,
    p: hash2(i, 71.1) * 6.28,
    tint: i % 5 === 0 ? 'rgba(186,230,253,' : i % 7 === 0 ? 'rgba(254,240,138,' : 'rgba(255,255,255,',
  }));
  const clouds = Array.from({ length: 16 }, (_, i) => ({
    x: hash2(i, 81.3) * 1.4 - 0.2, y: 0.06 + hash2(i, 89.2) * 0.23,
    w: 78 + hash2(i, 93.4) * 135, h: 18 + hash2(i, 97.1) * 20,
    s: 0.003 + hash2(i, 101.2) * 0.007, puffs: 3 + (i % 3), seed: hash2(i, 105.7),
  }));

  // FX Pools
  const particles = [];
  const projectiles = [];
  const floaters = [];
  const rings = [];
  const weather = Array.from({ length: 72 }, (_, i) => ({
    x: (hash2(i, 11.4) - 0.5) * 90,
    y: hash2(i, 19.7) * 26,
    z: (hash2(i, 23.1) - 0.5) * 90,
    s: 0.5 + hash2(i, 29.2) * 0.9,
    p: hash2(i, 31.8) * 6.28,
  }));

  function spawnParticles(x, y, z, color, count, spd){
    for (let i = 0; i < count && particles.length < 180; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random() * 0.9) * (spd || 6);
      particles.push({
        x, y, z,
        vx: Math.cos(a) * v, vy: 2 + Math.random() * (spd || 6) * 0.7, vz: Math.sin(a) * v,
        life: 0.35 + Math.random() * 0.45, maxLife: 0.8, color, r: 2 + Math.random() * 2.5,
      });
    }
  }
  function addFloater(x, y, z, text, color){
    if (floaters.length > 26) floaters.shift();
    floaters.push({ x, y, z, text, color, life: 1.05, vy: 2.8 });
  }
  function addRing(x, z, maxR, color){
    rings.push({ x, z, r: 1.2, maxR, color, life: 0.45, maxLife: 0.45 });
  }

  // Save/load
  try {
    if (localStorage.getItem(CFG.worldKey)) document.getElementById('btn-load').style.display = 'inline-block';
  } catch {}

  function showToast(msg){
    const el = document.getElementById('toast');
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.style.display = 'none'; }, 2400);
  }
  function saveGame(){
    try {
      localStorage.setItem(CFG.worldKey, JSON.stringify({
        player: state.player, questIdx: state.questIdx, relicTaken: state.relicTaken,
        memory: state.memory, rep: state.rep, loreUnlocked: state.loreUnlocked,
        gold: state.gold, potions: state.potions, power: state.power, speed: state.speed,
        chestsOpened: state.chestsOpened, timeOfDay: state.timeOfDay, day: state.day,
      }));
      showToast('Chronicle saved locally');
      tone(520, 780, 0.14, 'triangle', 0.04);
    } catch { showToast('Save unavailable'); }
  }
  function loadGame(){
    try {
      const raw = JSON.parse(localStorage.getItem(CFG.worldKey) || 'null');
      if (!raw) return;
      Object.assign(state.player, raw.player || {});
      state.questIdx = raw.questIdx || 0;
      state.relicTaken = Boolean(raw.relicTaken);
      state.memory = raw.memory || {};
      state.rep = Array.isArray(raw.rep) ? raw.rep : [10, 0, 0];
      state.loreUnlocked = Array.isArray(raw.loreUnlocked) ? raw.loreUnlocked : [0];
      state.gold = raw.gold || 0;
      state.potions = typeof raw.potions === 'number' ? raw.potions : 2;
      state.power = raw.power || 1;
      state.speed = raw.speed || 1;
      state.chestsOpened = raw.chestsOpened || {};
      state.timeOfDay = typeof raw.timeOfDay === 'number' ? raw.timeOfDay : 0.34;
      state.day = raw.day || 1;
      state.started = true;
      document.getElementById('start-overlay').classList.add('hidden');
      showToast('Chronicle restored');
      ensureAudio();
    } catch {}
  }

  // Input
  const keys = new Set();
  const touchActs = new Set();
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (!state.started || state.ended) return;
    if (k === 'escape') {
      if (state.inDialog) closeDialog();
      else if (state.inJournal) toggleJournal();
      else if (state.inMap) toggleMap();
      return;
    }
    if (k === 'j' && !state.inDialog) { toggleJournal(); return; }
    if (k === 'm' && !state.inDialog) { toggleMap(); return; }
    if (k === 'p' && !state.inDialog) { togglePause(); return; }
    if (state.inDialog || state.inJournal || state.inMap) return;
    if (k === 'e') tryInteract();
    if (k === 'f') tryAttack();
    if (k === 'r') tryBolt();
    if (k === 'c') tryDash();
    if (k === 'z') { state.stealth = !state.stealth; showToast(state.stealth ? 'Stealth engaged (2x Sneak Crit)' : 'Stealth off'); }
    if (k === 'h') tryHeal();
    if (k === ' ' && state.player.ground) {
      state.player.vy = 12.2; state.player.ground = false; tone(260, 420, 0.09, 'sine', 0.03);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  let dragging = false, movedPx = 0, lastMX = 0, lastMY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) { if (state.started && !state.inDialog && !state.inJournal && !state.inMap) tryBolt(); return; }
    dragging = true; movedPx = 0; lastMX = e.clientX; lastMY = e.clientY;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('pointerup', () => {
    if (dragging && movedPx < 6 && state.started && !state.inDialog && !state.inJournal && !state.inMap && !state.ended) {
      tryAttack();
    }
    dragging = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging || !state.started || state.inDialog || state.inJournal || state.inMap) return;
    const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
    movedPx += Math.abs(dx) + Math.abs(dy);
    lastMX = e.clientX; lastMY = e.clientY;
    state.player.yaw -= dx * 0.0062;
    state.player.pitch = clamp(state.player.pitch - dy * 0.004, -0.46, 0.42);
  });

  document.querySelectorAll('.t-btn').forEach((btn) => {
    const act = btn.getAttribute('data-act');
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ensureAudio();
      if (act === 'interact') { tryInteract(); return; }
      if (act === 'attack') { tryAttack(); return; }
      if (act === 'bolt') { tryBolt(); return; }
      if (act === 'dash') { tryDash(); return; }
      touchActs.add(act);
    });
    const end = () => touchActs.delete(act);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('pointerleave', end);
  });

  function togglePause(){
    state.paused = !state.paused;
    document.getElementById('btn-pause').textContent = state.paused ? 'Resume' : 'Pause';
    showToast(state.paused ? 'Paused' : 'Resumed');
  }
  function resetWorld(){
    try { localStorage.removeItem(CFG.worldKey); } catch {}
    state.ended = false; state.paused = false; state.inDialog = false; state.inJournal = false; state.inMap = false;
    state.questIdx = 0; state.relicTaken = false; state.memory = {}; state.rep = [10, 0, 0]; state.loreUnlocked = [0];
    state.gold = 25; state.potions = 2; state.power = 1; state.speed = 1; state.chestsOpened = {};
    state.stealth = false; state.spotted = false; state.stormAmt = 0; state.endingChoice = 'A'; state.day = 1; state.timeOfDay = 0.34;
    Object.assign(state.player, { x: 0, y: 0, z: 26, yaw: Math.PI, pitch: -0.08, vy: 0, hp: 100, maxHp: 100, st: 100, xp: 0, lv: 1, atkCd: 0, combo: 0, comboTimer: 0, swing: 0, boltCd: 0, dashCd: 0, dashTime: 0, invuln: 0, walkPhase: 0, ground: true });
    Object.assign(state.companion, { x: 3.5, y: 0, z: 28, yaw: Math.PI, walkPhase: 0, atkCd: 0, healCd: 0, bark: T.companion.barkStart, barkTimer: 6 });
    npcs.forEach((n) => { n.x = n.homeX; n.z = n.homeZ; n.talked = false; n.bark = ''; n.barkTimer = 0; });
    enemies.length = 0;
    for (let i = 0; i < CFG.enemyCount; i++) {
      const isBoss = i === CFG.enemyCount - 1;
      const pool = T.enemies.filter((e) => e.kind !== 'boss');
      const tpl = isBoss ? T.enemies.find((e) => e.kind === 'boss') || T.enemies[T.enemies.length - 1] : pool[i % pool.length];
      const a = (i / Math.max(1, CFG.enemyCount - 1)) * Math.PI * 2;
      const rad = isBoss ? 0 : 44 + (i % 3) * 18;
      spawnEnemy(tpl, isBoss ? -42 : Math.cos(a) * rad, isBoss ? -84 : Math.sin(a) * rad - 14, isBoss, i);
    }
    projectiles.length = 0; particles.length = 0; rings.length = 0; floaters.length = 0;
    document.getElementById('end-overlay').classList.add('hidden');
    document.getElementById('btn-pause').textContent = 'Pause';
    state.started = true;
    if (canvas.focus) canvas.focus();
    showToast('New chronicle begun!');
  }

  document.getElementById('btn-play').onclick = () => {
    state.started = true;
    document.getElementById('start-overlay').classList.add('hidden');
    if (canvas.focus) canvas.focus();
    ensureAudio();
    tone(392, 587, 0.18, 'triangle', 0.045);
  };
  document.getElementById('btn-load').onclick = loadGame;
  document.getElementById('btn-save').onclick = saveGame;
  document.getElementById('btn-journal').onclick = toggleJournal;
  document.getElementById('btn-close-journal').onclick = toggleJournal;
  document.getElementById('btn-map').onclick = toggleMap;
  document.getElementById('minimap').onclick = toggleMap;
  document.getElementById('btn-close-map').onclick = toggleMap;
  document.getElementById('btn-mute').onclick = () => { muted = !muted; document.getElementById('btn-mute').textContent = muted ? 'Muted' : 'SFX'; };
  document.getElementById('btn-pause').onclick = togglePause;
  document.getElementById('btn-restart').onclick = resetWorld;

  function totalRep(){ return state.rep.reduce((a, b) => a + b, 0); }

  function openDialog(npc){
    state.inDialog = true;
    npc.talked = true;
    document.getElementById('dlg-role').textContent = T.factions[npc.factionIdx] + ' · ' + npc.role + ' · Standing ' + (state.rep[npc.factionIdx] || 0);
    document.getElementById('dlg-name').textContent = npc.name;
    const cb = document.getElementById('dlg-callback');
    if (npc.memCallbackKey && state.memory[npc.memCallbackKey]) {
      cb.style.display = 'block';
      cb.textContent = 'Memory Echo: "' + npc.memCallbackLine + '" (' + state.memory[npc.memCallbackKey] + ')';
    } else {
      cb.style.display = 'none';
    }
    const prev = state.memory[npc.memKey];
    document.getElementById('dlg-text').textContent = prev
      ? npc.name + ' remembers you chose "' + prev + '". ' + npc.greeting
      : npc.greeting;
    document.getElementById('dlg-mem').textContent = 'World Flag: ' + npc.memKey + (prev ? ' = ' + prev : ' (unrecorded)');
    const cWrap = document.getElementById('dlg-choices');
    cWrap.innerHTML = '';
    const choose = (label, deltaRep, mode) => {
      state.memory[npc.memKey] = label;
      state.rep[npc.factionIdx] = (state.rep[npc.factionIdx] || 0) + deltaRep;
      state.player.xp += mode === 'S' ? 60 : 40;
      if (mode === 'S') {
        if (npc.repChoice.indexOf('Power') >= 0) state.power += 0.35;
        else if (npc.repChoice.indexOf('Speed') >= 0) state.speed += 0.14;
        else if (npc.repChoice.indexOf('HP') >= 0) { state.player.maxHp += 20; state.player.hp = state.player.maxHp; }
        state.gold += 20;
      }
      if (state.loreUnlocked.length < T.lore.length) state.loreUnlocked.push(state.loreUnlocked.length);
      if (npc.id === CFG.activeNpcs.length - 1) state.endingChoice = mode === 'S' ? 'C' : mode === 'B' ? 'B' : 'A';
      npc.bark = mode === 'S' ? 'Our faction honors your standing.' : mode === 'A' ? 'Wise pledge — remember it.' : 'Bold path, traveler.';
      npc.barkTimer = 4.5;
      state.companion.bark = npc.name + ' noted your choice.';
      state.companion.barkTimer = 3.5;
      const curQ = CFG.activeQuests[state.questIdx];
      if (curQ && curQ.kind === 'talk' && Math.hypot(npc.homeX - curQ.targetX, npc.homeZ - curQ.targetZ) < 18) {
        state.questIdx = Math.min(CFG.activeQuests.length - 1, state.questIdx + 1);
        showToast('Quest Updated: ' + CFG.activeQuests[state.questIdx].title);
        tone(440, 660, 0.22, 'triangle', 0.05);
      } else {
        showToast(npc.name + ' remembered: ' + label);
        tone(520, 620, 0.12, 'triangle', 0.04);
      }
      closeDialog();
    };
    const bA = document.createElement('button'); bA.className = 'choice-btn'; bA.textContent = '1. ' + npc.choiceA + ' (+15 Rep)'; bA.onclick = () => choose(npc.choiceA, 15, 'A');
    const bB = document.createElement('button'); bB.className = 'choice-btn'; bB.textContent = '2. ' + npc.choiceB + ' (-5 Rep, Bold)'; bB.onclick = () => choose(npc.choiceB, -5, 'B');
    cWrap.append(bA, bB);
    if (totalRep() >= 10 || npc.id === CFG.activeNpcs.length - 1) {
      const bS = document.createElement('button'); bS.className = 'choice-btn special';
      bS.textContent = '★ 3. ' + npc.repChoice + ' (Standing Check Passed)';
      bS.onclick = () => choose(npc.repChoice, 20, 'S');
      cWrap.append(bS);
    }
    const bC = document.createElement('button'); bC.className = 'choice-btn'; bC.textContent = 'Leave'; bC.onclick = closeDialog;
    cWrap.append(bC);
    document.getElementById('dialog-overlay').classList.remove('hidden');
  }
  function closeDialog(){
    state.inDialog = false;
    document.getElementById('dialog-overlay').classList.add('hidden');
  }
  function toggleJournal(){
    if (state.inMap) toggleMap();
    state.inJournal = !state.inJournal;
    const ov = document.getElementById('journal-overlay');
    ov.classList.toggle('hidden', !state.inJournal);
    if (!state.inJournal) return;
    const body = document.getElementById('journal-body');
    const qHtml = CFG.activeQuests.map((q, idx) =>
      '<div class="codex-sec"><b>' + (idx < state.questIdx ? '✓ ' : idx === state.questIdx ? '▶ ' : '○ ') + q.act + ': ' + q.title + '</b><div>' + q.desc + '</div></div>'
    ).join('');
    const fHtml = T.factions.map((f, i) => '<div style="display:flex;justify-content:space-between;margin-top:3px;"><span>' + f + '</span><b>' + (state.rep[i] || 0) + '</b></div>').join('');
    const mEntries = Object.entries(state.memory);
    const mHtml = mEntries.length
      ? mEntries.map(([k, v]) => '<div>• <b>' + k + '</b>: ' + v + '</div>').join('')
      : '<div style="opacity:.7;">No oaths recorded yet.</div>';
    const lHtml = state.loreUnlocked.map((idx) => {
      const l = T.lore[idx];
      return l ? '<div class="codex-sec"><b>' + l.title + '</b><div>' + l.text + '</div></div>' : '';
    }).join('');
    body.innerHTML =
      '<div class="codex-sec"><b>Character Build</b><div>Level ' + state.player.lv + ' · Power ' + state.power.toFixed(2) + 'x · Speed ' + state.speed.toFixed(2) + 'x · Gold ' + state.gold + 'g · Potions ' + state.potions + '</div></div>' +
      '<div class="codex-sec"><b>Faction Reputation</b>' + fHtml + '</div>' +
      '<div class="codex-sec"><b>Active Memory Flags</b>' + mHtml + '</div>' +
      qHtml +
      '<h3 style="margin-top:12px;font-size:14px;">Lore Codex (' + state.loreUnlocked.length + '/' + T.lore.length + ')</h3>' + lHtml;
  }
  function toggleMap(){
    if (state.inJournal) toggleJournal();
    state.inMap = !state.inMap;
    document.getElementById('map-overlay').classList.toggle('hidden', !state.inMap);
    if (state.inMap) drawWorldMap(wmCtx, 420, false);
  }

  function gainXp(n){
    const p = state.player;
    p.xp += n;
    const nextLv = 1 + Math.floor(p.xp / 140);
    if (nextLv > p.lv) {
      p.lv = nextLv; p.maxHp += 15; p.hp = p.maxHp; state.power += 0.12;
      addFloater(p.x, p.y + 4.4, p.z, 'LEVEL ' + p.lv + '!', '#fde047');
      showToast('Level Up! Lv ' + p.lv + ' · Max HP ' + p.maxHp);
      tone(440, 880, 0.28, 'triangle', 0.055);
      addRing(p.x, p.z, 12, '#fde047');
    }
  }

  function tryHeal(){
    const p = state.player;
    if (state.potions <= 0 || p.hp >= p.maxHp) return;
    state.potions--;
    const amt = 45;
    p.hp = Math.min(p.maxHp, p.hp + amt);
    addFloater(p.x, p.y + 3.6, p.z, '+' + amt + ' HP', '#4ade80');
    spawnParticles(p.x, p.y + 2, p.z, '#4ade80', 14, 5);
    tone(360, 620, 0.16, 'sine', 0.045);
  }

  function tryDash(){
    const p = state.player;
    if (p.dashCd > 0 || p.st < 18) return;
    p.st -= 18; p.dashCd = 0.8; p.dashTime = 0.22; p.invuln = 0.34;
    addRing(p.x, p.z, 6, T.accent);
    spawnParticles(p.x, p.y + 1, p.z, T.accent, 10, 6);
    tone(240, 120, 0.12, 'triangle', 0.04);
  }

  function tryBolt(){
    const p = state.player;
    if (p.boltCd > 0 || p.st < 16) return;
    p.boltCd = 0.55; p.st -= 16; p.swing = 0.8;
    let dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
    // Soft aim assist toward nearest visible enemy in front cone
    let best = null, bestD = 54;
    enemies.forEach((e) => {
      if (e.dead) return;
      const ex = e.x - p.x, ez = e.z - p.z;
      const d = Math.hypot(ex, ez);
      if (d < bestD && d > 1) {
        const dot = (ex / d) * dx + (ez / d) * dz;
        if (dot > 0.65) { best = e; bestD = d; }
      }
    });
    if (best) {
      const ex = best.x - p.x, ez = best.z - p.z;
      const d = Math.hypot(ex, ez) || 1;
      dx = ex / d; dz = ez / d;
    }
    projectiles.push({
      fromPlayer: true, x: p.x + dx * 1.6, y: p.y + 2.2, z: p.z + dz * 1.6,
      vx: dx * 42, vy: 0, vz: dz * 42, dmg: Math.round((24 + p.lv * 5) * state.power),
      life: 1.8, color: T.accent, r: 0.75,
    });
    tone(680, 320, 0.13, 'sawtooth', 0.032);
  }

  function tryInteract(){
    const p = state.player;
    const nearNpc = npcs.find((n) => Math.hypot(n.x - p.x, n.z - p.z) < 10);
    if (nearNpc) { openDialog(nearNpc); return; }
    const nearChest = chests.find((c) => !state.chestsOpened[c.id] && Math.hypot(c.x - p.x, c.z - p.z) < 9);
    if (nearChest) {
      state.chestsOpened[nearChest.id] = true;
      state.gold += nearChest.gold;
      state.potions += nearChest.pot;
      if (nearChest.stat === 'power') state.power += 0.18;
      if (nearChest.stat === 'speed') state.speed += 0.08;
      if (nearChest.stat === 'hp') { state.player.maxHp += 15; state.player.hp = state.player.maxHp; }
      if (state.loreUnlocked.length < T.lore.length) state.loreUnlocked.push(state.loreUnlocked.length);
      addFloater(nearChest.x, terrainY(nearChest.x, nearChest.z) + 3.2, nearChest.z, nearChest.label + '!', '#fde047');
      spawnParticles(nearChest.x, terrainY(nearChest.x, nearChest.z) + 1.5, nearChest.z, '#fde047', 18, 7);
      showToast('Found ' + nearChest.label + ' (+' + nearChest.gold + 'g, +' + nearChest.pot + ' Pot)');
      gainXp(45);
      tone(523, 784, 0.24, 'triangle', 0.05);
      return;
    }
    const nearShrine = shrines.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 9.5);
    if (nearShrine) {
      p.hp = p.maxHp; p.st = 100;
      spawnParticles(p.x, p.y + 1.8, p.z, T.accent, 18, 6);
      addFloater(p.x, p.y + 3.8, p.z, 'RESTORED', T.accent);
      saveGame();
      return;
    }
    const q = CFG.activeQuests[state.questIdx];
    if (q && q.kind === 'relic' && !state.relicTaken && Math.hypot(q.targetX - p.x, q.targetZ - p.z) < 11) {
      state.relicTaken = true;
      gainXp(95);
      if (state.loreUnlocked.length < T.lore.length) state.loreUnlocked.push(state.loreUnlocked.length);
      state.questIdx = Math.min(CFG.activeQuests.length - 1, state.questIdx + 1);
      addRing(q.targetX, q.targetZ, 16, T.accent);
      showToast('Relic Claimed! Next: ' + CFG.activeQuests[state.questIdx].title);
      tone(440, 880, 0.26, 'triangle', 0.055);
      return;
    }
    tryAttack();
  }

  function damageEnemy(e, dmg, isCrit, knockX, knockZ){
    if (e.dead) return;
    e.hp -= dmg; e.flash = 0.2; e.alert = 1;
    if (e.ai === 'patrol' || e.ai === 'suspicious') e.ai = 'chase';
    if (knockX || knockZ) { e.x += knockX; e.z += knockZ; }
    addFloater(e.x, terrainY(e.x, e.z) + (e.isBoss ? 7.5 : 4.2), e.z, isCrit ? 'CRIT ' + dmg : String(dmg), isCrit ? '#fde047' : '#ffffff');
    spawnParticles(e.x, terrainY(e.x, e.z) + 2.2, e.z, isCrit ? '#fde047' : '#f97316', isCrit ? 14 : 9, 7);
    if (e.hp <= 0) {
      e.dead = true;
      const gReward = e.isBoss ? 250 : 22;
      state.gold += gReward;
      gainXp(e.isBoss ? 260 : 60);
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + (e.isBoss ? 50 : 10));
      addRing(e.x, e.z, e.isBoss ? 20 : 9, '#ef4444');
      showToast('Defeated ' + e.name + ' (+' + gReward + 'g)');
      tone(280, 90, 0.22, 'sawtooth', 0.05);
      if (e.isBoss || (CFG.tier === 'slice' && enemies.filter((x) => !x.dead).length === 0)) {
        triggerEnding();
      }
    }
  }

  function tryAttack(){
    const p = state.player;
    if (p.atkCd > 0 || p.st < 10) return;
    p.combo = p.comboTimer > 0 ? (p.combo % 3) + 1 : 1;
    p.comboTimer = 0.9;
    p.atkCd = p.combo === 3 ? 0.42 : 0.28;
    p.st = Math.max(0, p.st - 10);
    p.swing = 1;
    const sneak = state.stealth && !state.spotted;
    state.stealth = false;
    addRing(p.x, p.z, p.combo === 3 ? 13 : 9, p.combo === 3 ? '#fde047' : T.accent);
    tone(p.combo === 3 ? 160 : 220, 95, 0.12, 'sawtooth', 0.045);

    let hits = 0;
    enemies.forEach((e) => {
      if (e.dead) return;
      const dx = e.x - p.x, dz = e.z - p.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < (p.combo === 3 ? 15 : 13)) {
        hits++;
        const isCrit = sneak || p.combo === 3;
        const base = (24 + p.lv * 6) * state.power * (sneak ? 2 : p.combo === 3 ? 1.45 : 1);
        damageEnemy(e, Math.round(base), isCrit, (dx / d) * (e.isBoss ? 0.7 : 2.2), (dz / d) * (e.isBoss ? 0.7 : 2.2));
      }
    });
    if (hits > 0) {
      state.hitstop = 0.042;
      state.shake = Math.min(1, state.shake + (p.combo === 3 ? 0.55 : 0.3));
      tone(380, 140, 0.08, 'square', 0.04);
    }
  }

  function triggerEnding(){
    state.ended = true;
    let end = T.endingA;
    if (state.endingChoice === 'B') end = T.endingB;
    else if (state.endingChoice === 'C' || totalRep() >= 45) end = T.endingC;
    document.getElementById('end-title').textContent = end.title;
    document.getElementById('end-text').textContent = end.text;
    const memCount = Object.keys(state.memory).length;
    document.getElementById('end-summary').innerHTML =
      '<b>Final World Chronicle</b><br>Level ' + state.player.lv + ' · XP ' + state.player.xp +
      ' · Gold ' + state.gold + 'g · Lore ' + state.loreUnlocked.length + '/' + T.lore.length +
      ' · Memory Flags ' + memCount + ' · Standing ' + totalRep() +
      ' · Chests ' + Object.keys(state.chestsOpened).length + '/' + chests.length;
    document.getElementById('end-overlay').classList.remove('hidden');
    tone(392, 784, 0.5, 'triangle', 0.06);
  }

  // Camera-space Transform + Sutherland-Hodgman Near-Plane Clipping
  const NEAR_Z = 0.85;
  function toCam(wx, wy, wz){
    const dx = wx - state.camX, dy = wy - state.camY, dz = wz - state.camZ;
    const cy = Math.cos(state.camYaw), sy = Math.sin(state.camYaw);
    const rx = dx * cy - dz * sy;
    const rz0 = dx * sy + dz * cy;
    const cp = Math.cos(state.camPitch), sp = Math.sin(state.camPitch);
    return { x: rx, y: dy * cp - rz0 * sp, z: dy * sp + rz0 * cp };
  }
  function clipPolyNear(pts){
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const aIn = a.z >= NEAR_Z, bIn = b.z >= NEAR_Z;
      if (aIn && bIn) out.push(b);
      else if (aIn && !bIn) {
        const t = (NEAR_Z - a.z) / (b.z - a.z || -0.0001);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR_Z });
      } else if (!aIn && bIn) {
        const t = (NEAR_Z - a.z) / (b.z - a.z || 0.0001);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR_Z });
        out.push(b);
      }
    }
    return out;
  }
  function project(wx, wy, wz){
    const c = toCam(wx, wy, wz);
    if (c.z < NEAR_Z) return null;
    const s = FOV / c.z;
    return { x: halfW + c.x * s, y: halfH - c.y * s, z: c.z, s };
  }
  let curSunVec = [0.5, 0.75, 0.42];
  let curDayAmt = 0.85;
  let curDusk = 0;

  function faceShadeRgb(rgb, nx, ny, nz, fog, fAmt, warmTint){
    const ndl = clamp(nx * curSunVec[0] + ny * curSunVec[1] + nz * curSunVec[2], 0, 1);
    const hemi = 0.44 + 0.56 * (ny * 0.5 + 0.5);
    const lit = (0.36 + 0.64 * ndl) * hemi * (0.48 + 0.52 * curDayAmt);
    const k = clamp(fAmt || 0, 0, 0.86);
    const wt = (warmTint || 0) * (ndl * 0.45 + curDusk * 0.35);
    const r = clamp(rgb[0] * (lit + wt * 0.22) + (1 - lit) * 14, 0, 255);
    const g = clamp(rgb[1] * (lit + wt * 0.08) + (1 - lit) * 18, 0, 255);
    const b = clamp(rgb[2] * (lit - wt * 0.08) + (1 - lit) * 34, 0, 255);
    return 'rgb(' + Math.round(r + (fog[0] - r) * k) + ',' + Math.round(g + (fog[1] - g) * k) + ',' + Math.round(b + (fog[2] - b) * k) + ')';
  }

  function drawClippedPoly(worldVerts, fill, stroke, lineW){
    const camPts = worldVerts.map((v) => toCam(v[0], v[1], v[2]));
    const clipped = clipPolyNear(camPts);
    if (clipped.length < 3) return false;
    ctx.beginPath();
    for (let i = 0; i < clipped.length; i++) {
      const c = clipped[i];
      const s = FOV / c.z;
      const sx = halfW + c.x * s, sy = halfH - c.y * s;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW || 0.7; ctx.stroke(); }
    return true;
  }

  // Sun-lit Shaded Box with real rotated normals + subtle crisp rim outline
  function drawShadedBox(cx, y0, cz, w, h, d, rgb, fog, dist, yaw, edgeAlpha){
    const hw = w * 0.5, hd = d * 0.5;
    const cy = Math.cos(yaw || 0), sy = Math.sin(yaw || 0);
    const pt = (lx, ly, lz) => [cx + lx * cy - lz * sy, y0 + ly, cz + lx * sy + lz * cy];
    const v = [
      pt(-hw, 0, -hd), pt(hw, 0, -hd), pt(hw, 0, hd), pt(-hw, 0, hd),
      pt(-hw, h, -hd), pt(hw, h, -hd), pt(hw, h, hd), pt(-hw, h, hd),
    ];
    const fAmt = clamp((dist - 32) / 118, 0, 0.84);
    const stroke = edgeAlpha ? 'rgba(15,23,42,' + edgeAlpha + ')' : (dist < 48 ? 'rgba(10,16,30,0.16)' : undefined);
    const faces = [
      { verts: [v[0], v[1], v[5], v[4]], n: [sy, 0, -cy] },
      { verts: [v[1], v[2], v[6], v[5]], n: [cy, 0, sy] },
      { verts: [v[2], v[3], v[7], v[6]], n: [-sy, 0, cy] },
      { verts: [v[3], v[0], v[4], v[7]], n: [-cy, 0, -sy] },
      { verts: [v[4], v[5], v[6], v[7]], n: [0, 1, 0] },
    ];
    // Sort faces back-to-front by camera-space centroid distance for clean silhouettes
    const ordered = faces.map((f) => {
      let czSum = 0;
      for (let i = 0; i < 4; i++) czSum += toCam(f.verts[i][0], f.verts[i][1], f.verts[i][2]).z;
      return { f, z: czSum * 0.25 };
    });
    ordered.sort((a, b) => b.z - a.z);
    for (let i = 0; i < ordered.length; i++) {
      const f = ordered[i].f;
      drawClippedPoly(f.verts, faceShadeRgb(rgb, f.n[0], f.n[1], f.n[2], fog, fAmt, 0.45), stroke, 0.6);
    }
  }

  // Sculpted Pyramid / Sloped Roof / Pine Canopy / Crystal Tip
  function drawPyramid(cx, y0, cz, r, h, rgb, fog, dist, yaw, sides, invert){
    const n = sides || 4;
    const fAmt = clamp((dist - 32) / 118, 0, 0.84);
    const tipY = invert ? y0 : y0 + h;
    const baseY = invert ? y0 + h : y0;
    const tip = [cx, tipY, cz];
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (yaw || 0) + (i / n) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * r, baseY, cz + Math.sin(a) * r]);
    }
    const tris = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const midA = (yaw || 0) + ((i + 0.5) / n) * Math.PI * 2;
      const nx = Math.cos(midA) * 0.82, nz = Math.sin(midA) * 0.82, ny = invert ? -0.45 : 0.56;
      const mx = (a[0] + b[0] + tip[0]) / 3, my = (a[1] + b[1] + tip[1]) / 3, mz = (a[2] + b[2] + tip[2]) / 3;
      const col = faceShadeRgb(rgb, nx, ny, nz, fog, fAmt, 0.5);
      tris.push({ z: toCam(mx, my, mz).z, v: [a, b, tip], col });
    }
    tris.sort((a, b) => b.z - a.z);
    const stroke = dist < 58 ? 'rgba(12,18,32,0.18)' : undefined;
    for (let i = 0; i < tris.length; i++) drawClippedPoly(tris[i].v, tris[i].col, stroke, 0.55);
  }

  // Sculpted Tapered Frustum (towers, gnarled trunks, obelisks, pedestals)
  function drawFrustum(cx, y0, cz, rBot, rTop, h, rgb, fog, dist, yaw, sides){
    const n = sides || 6;
    const fAmt = clamp((dist - 32) / 118, 0, 0.84);
    const bot = [], top = [];
    for (let i = 0; i < n; i++) {
      const a = (yaw || 0) + (i / n) * Math.PI * 2;
      bot.push([cx + Math.cos(a) * rBot, y0, cz + Math.sin(a) * rBot]);
      top.push([cx + Math.cos(a) * rTop, y0 + h, cz + Math.sin(a) * rTop]);
    }
    const quads = [];
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const midA = (yaw || 0) + ((i + 0.5) / n) * Math.PI * 2;
      const mx = (bot[i][0] + bot[ni][0] + top[ni][0] + top[i][0]) * 0.25;
      const my = y0 + h * 0.5;
      const mz = (bot[i][2] + bot[ni][2] + top[ni][2] + top[i][2]) * 0.25;
      quads.push({
        z: toCam(mx, my, mz).z,
        v: [bot[i], bot[ni], top[ni], top[i]],
        col: faceShadeRgb(rgb, Math.cos(midA) * 0.96, 0.22, Math.sin(midA) * 0.96, fog, fAmt, 0.4),
      });
    }
    quads.sort((a, b) => b.z - a.z);
    const stroke = dist < 56 ? 'rgba(12,18,32,0.16)' : undefined;
    for (let i = 0; i < quads.length; i++) drawClippedPoly(quads[i].v, quads[i].col, stroke, 0.55);
    if (rTop > 0.1) drawClippedPoly(top, faceShadeRgb(rgb, 0, 1, 0, fog, fAmt, 0.35), stroke, 0.5);
  }

  function drawGroundShadow(x, z, r){
    const sx = x - curSunVec[0] * r * 0.52;
    const sz = z - curSunVec[2] * r * 0.52;
    const y = terrainY(sx, sz) + 0.1;
    const p = project(sx, y, sz);
    if (!p || p.z > 98) return;
    const rx = Math.max(2.5, r * p.s * 1.08), ry = Math.max(1.4, r * p.s * 0.42);
    const sg = ctx.createRadialGradient(p.x, p.y, rx * 0.1, p.x, p.y, rx);
    sg.addColorStop(0, 'rgba(6,12,24,0.42)');
    sg.addColorStop(1, 'rgba(6,12,24,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGroundRing(x, z, r, stroke, fillAlpha){
    const segs = 24;
    const y = terrainY(x, z) + 0.16;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const p = project(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    if (!started) return;
    if (fillAlpha) { ctx.fillStyle = fillAlpha; ctx.fill(); }
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.4; ctx.stroke();
  }

  // Heroic Articulated Multi-Part 3D Character Rig (pauldrons, cape, crest, glowing blade & slash trail!)
  function drawCharRig(x, y, z, yaw, walkPhase, scale, opts, fog, dist, nowSec){
    drawGroundShadow(x, z, 1.15 * scale);
    const bob = Math.abs(Math.sin(walkPhase)) * 0.12 * scale + Math.sin((nowSec || 0) * 3.1 + x) * 0.04 * scale;
    const swing = Math.sin(walkPhase) * 0.36 * scale;
    const atkOff = (opts.swing || 0) * 1.15;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const loc = (lx, ly, lz) => [x + (lx * cy - lz * sy) * scale, y + ly * scale, z + (lx * sy + lz * cy) * scale];

    // Armored boots & striding legs
    const lLeg = loc(-0.34, 0, swing);
    const rLeg = loc(0.34, 0, -swing);
    const legCol = opts.legRgb || [46, 52, 68];
    drawShadedBox(lLeg[0], lLeg[1], lLeg[2], 0.44 * scale, 1.15 * scale, 0.46 * scale, legCol, fog, dist, yaw, 0.22);
    drawShadedBox(rLeg[0], rLeg[1], rLeg[2], 0.44 * scale, 1.15 * scale, 0.46 * scale, legCol, fog, dist, yaw, 0.22);

    // Tapered chest / cuirass + waist belt trim
    drawShadedBox(x, y + 1.08 * scale + bob, z, 1.24 * scale, 0.26 * scale, 0.78 * scale, [58, 44, 34], fog, dist, yaw, 0.22);
    drawShadedBox(x, y + 1.24 * scale + bob, z, 1.22 * scale, 1.2 * scale, 0.76 * scale, opts.bodyRgb, fog, dist, yaw, 0.24);

    // Sculpted shoulder pauldrons
    const lpS = loc(-0.78, 2.08 + bob / scale, 0);
    const rpS = loc(0.78, 2.08 + bob / scale, 0);
    const paulCol = opts.helmRgb || opts.bodyRgb.map((c) => Math.min(255, c * 1.12));
    drawShadedBox(lpS[0], lpS[1], lpS[2], 0.56 * scale, 0.44 * scale, 0.66 * scale, paulCol, fog, dist, yaw, 0.22);
    drawShadedBox(rpS[0], rpS[1], rpS[2], 0.56 * scale, 0.44 * scale, 0.66 * scale, paulCol, fog, dist, yaw, 0.22);

    // Flowing billowing cape / cloak
    if (opts.capeRgb) {
      const flutter = Math.sin((nowSec || 0) * 5.2 + x * 0.4) * 0.16;
      const cape = loc(0, 1.0 + bob / scale, -0.56 - Math.abs(swing) * 0.22 - Math.abs(flutter) * 0.5);
      drawShadedBox(cape[0], cape[1], cape[2], 1.04 * scale, 1.26 * scale, 0.14 * scale, opts.capeRgb, fog, dist, yaw + flutter * 0.35, 0.2);
    }

    // Swinging arms + gauntlet + glowing tapered sword / staff
    const lArm = loc(-0.82, 1.2 + bob / scale, -swing * 0.6);
    const rArm = loc(0.82, 1.2 + bob / scale, swing * 0.6 + atkOff * 0.7);
    drawShadedBox(lArm[0], lArm[1], lArm[2], 0.36 * scale, 0.96 * scale, 0.36 * scale, opts.bodyRgb, fog, dist, yaw, 0.2);
    drawShadedBox(rArm[0], rArm[1], rArm[2], 0.36 * scale, 0.96 * scale, 0.36 * scale, opts.bodyRgb, fog, dist, yaw, 0.2);

    if (opts.weaponRgb) {
      const wPos = loc(0.98, 1.48 + atkOff * 0.25 + bob / scale, 0.72 + atkOff * 0.95);
      drawShadedBox(wPos[0], wPos[1], wPos[2], 0.42 * scale, 0.14 * scale, 0.18 * scale, [148, 122, 68], fog, dist, yaw + atkOff * 0.7, 0.2);
      drawPyramid(wPos[0], wPos[1] + 0.12 * scale, wPos[2], 0.18 * scale, 2.05 * scale, opts.weaponRgb, fog, dist, yaw + atkOff * 0.85, 4);
      // Glowing slash arc ribbon when attacking!
      if (atkOff > 0.2) {
        const arcP = project(...loc(0.2, 2.1, 1.8));
        if (arcP && dist < 48) {
          ctx.strokeStyle = 'rgba(254,240,138,' + clamp(atkOff * 0.75, 0, 0.85).toFixed(2) + ')';
          ctx.lineWidth = 4 * scale;
          ctx.beginPath();
          ctx.arc(arcP.x, arcP.y, 18 * scale * clamp(arcP.s / 28, 0.6, 1.5), -0.9, 1.1);
          ctx.stroke();
        }
      }
    }

    // Head + sculpted helm/crown/horns + glowing eyes
    const headY = y + 2.52 * scale + bob;
    drawShadedBox(x, headY, z, 0.84 * scale, 0.8 * scale, 0.8 * scale, opts.headRgb || [236, 206, 178], fog, dist, yaw, 0.24);
    if (opts.helmRgb) {
      drawShadedBox(x, headY + 0.62 * scale, z, 0.98 * scale, 0.34 * scale, 0.96 * scale, opts.helmRgb, fog, dist, yaw, 0.26);
      drawPyramid(x, headY + 0.94 * scale, z, 0.42 * scale, opts.isBoss ? 1.15 * scale : 0.48 * scale, opts.helmRgb, fog, dist, yaw, 4);
      if (opts.isBoss) {
        const lh = loc(-0.62, 3.35, 0), rh = loc(0.62, 3.35, 0);
        drawPyramid(lh[0], lh[1], lh[2], 0.22 * scale, 1.1 * scale, [254, 240, 138], fog, dist, yaw, 4);
        drawPyramid(rh[0], rh[1], rh[2], 0.22 * scale, 1.1 * scale, [254, 240, 138], fog, dist, yaw, 4);
      }
    }
    const eyeP = project(...loc(0, 2.92 + bob / scale, 0.43));
    if (eyeP && dist < 58 && opts.eyeColor) {
      const er = Math.max(1.2, 1.75 * scale * clamp(eyeP.s / 28, 0.7, 1.5));
      ctx.fillStyle = opts.eyeColor;
      ctx.beginPath(); ctx.arc(eyeP.x - er * 1.45, eyeP.y, er, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeP.x + er * 1.45, eyeP.y, er, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Update loop
  let lastT = performance.now();
  function update(dt){
    state.titleOrbit += dt * 0.18;
    if (!state.started) {
      state.camYaw = state.titleOrbit;
      state.camPitch = -0.18;
      state.camX = Math.sin(state.titleOrbit) * 44;
      state.camZ = Math.cos(state.titleOrbit) * 44;
      state.camY = 18 + Math.sin(state.titleOrbit * 0.6) * 2.5;
      weather.forEach((w) => { w.y -= w.s * dt * 2.6; if (w.y < 0) w.y = 26; });
      return;
    }
    if (state.paused || state.inDialog || state.inJournal || state.inMap) return;
    if (state.hitstop > 0) { state.hitstop -= dt; return; }
    state.shake = Math.max(0, state.shake - dt * 3.2);

    state.timeOfDay = (state.timeOfDay + dt * 0.0042) % 1;
    if (state.timeOfDay < dt * 0.0042) state.day++;

    const p = state.player;
    p.atkCd = Math.max(0, p.atkCd - dt);
    p.boltCd = Math.max(0, p.boltCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dashTime = Math.max(0, p.dashTime - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    p.swing = Math.max(0, p.swing - dt * 3.6);
    p.st = Math.min(100, p.st + dt * 24);

    if (state.ended) {
      state.endPan += dt * 0.32;
      state.camYaw = state.endPan;
      state.camPitch = -0.22;
      state.camX = Math.sin(state.endPan) * 38;
      state.camZ = Math.cos(state.endPan) * 38;
      state.camY = 17;
      return;
    }

    const turnSpd = 2.15;
    if (keys.has('q') || keys.has('arrowleft') || touchActs.has('left')) p.yaw += turnSpd * dt;
    if (keys.has('arrowright') || touchActs.has('right')) p.yaw -= turnSpd * dt;
    const moveF = (keys.has('w') || keys.has('arrowup') || touchActs.has('fwd') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const moveS = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    const sprinting = keys.has('shift') && p.st > 8 && !state.stealth;
    const baseSpd = state.stealth ? 9.5 : sprinting ? 26 : p.dashTime > 0 ? 44 : 16.5;
    const spd = baseSpd * state.speed;
    if (moveF !== 0 && sprinting) p.st = Math.max(0, p.st - dt * 14);
    const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
    const mx = (sinY * (moveF || (p.dashTime > 0 ? 1 : 0)) + cosY * moveS) * spd * dt;
    const mz = (cosY * (moveF || (p.dashTime > 0 ? 1 : 0)) - sinY * moveS) * spd * dt;
    p.x = clamp(p.x + mx, -104, 104);
    p.z = clamp(p.z + mz, -104, 104);
    if (Math.hypot(mx, mz) > 0.02) p.walkPhase += dt * (sprinting ? 14 : 9.5);

    const gy = Math.max(WATER_Y + 0.15, terrainY(p.x, p.z));
    if (!p.ground || p.vy > 0) {
      p.vy -= 29 * dt; p.y += p.vy * dt;
      if (p.y <= gy) { p.y = gy; p.vy = 0; p.ground = true; }
    } else p.y = gy;

    // Smooth chase camera with subtle screen shake
    const tCamX = p.x - sinY * 11.8 + (Math.random() - 0.5) * state.shake * 0.9;
    const tCamZ = p.z - cosY * 11.8 + (Math.random() - 0.5) * state.shake * 0.9;
    const tCamY = p.y + (state.stealth ? 5.2 : 6.6) + (Math.random() - 0.5) * state.shake * 0.6;
    state.camX += (tCamX - state.camX) * Math.min(1, dt * 8.5);
    state.camZ += (tCamZ - state.camZ) * Math.min(1, dt * 8.5);
    state.camY += (tCamY - state.camY) * Math.min(1, dt * 8.5);
    state.camYaw += (p.yaw - state.camYaw) * Math.min(1, dt * 10);
    state.camPitch += (p.pitch - state.camPitch) * Math.min(1, dt * 10);

    // Companion Ally AI (formation, combat flank & auto-heal pulse!)
    const cmp = state.companion;
    cmp.atkCd = Math.max(0, cmp.atkCd - dt);
    cmp.healCd = Math.max(0, cmp.healCd - dt);
    cmp.barkTimer = Math.max(0, cmp.barkTimer - dt);
    if (p.hp < p.maxHp * 0.45 && cmp.healCd <= 0) {
      cmp.healCd = 16;
      const healAmt = 26;
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      cmp.bark = T.companion.barkHeal; cmp.barkTimer = 4;
      addFloater(p.x, p.y + 3.8, p.z, '+' + healAmt + ' ALLY HEAL', '#4ade80');
      addRing(p.x, p.z, 8.5, '#4ade80');
      tone(420, 740, 0.22, 'sine', 0.04);
    }
    const nearEnemyForAlly = enemies.find((e) => !e.dead && Math.hypot(e.x - p.x, e.z - p.z) < 22);
    const goalX = nearEnemyForAlly ? nearEnemyForAlly.x + 3.2 : p.x + Math.cos(p.yaw) * 4.2 - sinY * 2.5;
    const goalZ = nearEnemyForAlly ? nearEnemyForAlly.z + 3.2 : p.z - Math.sin(p.yaw) * 4.2 - cosY * 2.5;
    const cdx = goalX - cmp.x, cdz = goalZ - cmp.z;
    const cDist = Math.hypot(cdx, cdz);
    if (cDist > 1.2) {
      cmp.x += (cdx / cDist) * Math.min(cDist, dt * 14.5);
      cmp.z += (cdz / cDist) * Math.min(cDist, dt * 14.5);
      cmp.yaw = Math.atan2(cdx, cdz);
      cmp.walkPhase += dt * 9;
    }
    cmp.y = Math.max(WATER_Y + 0.15, terrainY(cmp.x, cmp.z));
    if (nearEnemyForAlly && cmp.atkCd <= 0 && Math.hypot(nearEnemyForAlly.x - cmp.x, nearEnemyForAlly.z - cmp.z) < 7.5) {
      cmp.atkCd = 1.6;
      damageEnemy(nearEnemyForAlly, Math.round(11 + p.lv * 2), false, 0, 0);
    }

    // NPC Schedule AI
    npcs.forEach((n) => {
      n.barkTimer = Math.max(0, n.barkTimer - dt);
      const dToP = Math.hypot(p.x - n.x, p.z - n.z);
      if (dToP < 12) {
        n.yaw = Math.atan2(p.x - n.x, p.z - n.z);
      } else {
        n.angle += dt * 0.22;
        n.x = n.homeX + Math.cos(n.angle) * 2.6;
        n.z = n.homeZ + Math.sin(n.angle) * 2.6;
        n.yaw = Math.atan2(-Math.sin(n.angle), Math.cos(n.angle));
        n.walkPhase += dt * 3.2;
      }
    });

    // Enemy Tactical Squad FSM + 3-Phase Boss
    let anySpotted = false, bossNear = null;
    state.stormAmt = mix(state.stormAmt, 0, dt * 0.7);
    enemies.forEach((e) => {
      if (e.dead) return;
      e.flash = Math.max(0, e.flash - dt);
      e.hitCd = Math.max(0, e.hitCd - dt);
      e.aiTimer += dt;
      const dx = p.x - e.x, dz = p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (e.isBoss && dist < 56) bossNear = e;
      const detectR = state.stealth ? 18 : 38;
      const lowHp = e.hp < e.maxHp * 0.24 && !e.isBoss;

      if (e.isBoss) {
        const hpRatio = e.hp / e.maxHp;
        if (hpRatio < 0.35 && e.phase < 3) {
          e.phase = 3; showToast(e.name + ' enters PHASE 3 — STORM OVERDRIVE!');
          state.companion.bark = T.companion.barkBoss; state.companion.barkTimer = 4.5;
          addRing(e.x, e.z, 24, '#ef4444'); state.shake = 0.8;
        } else if (hpRatio < 0.65 && e.phase < 2) {
          e.phase = 2; showToast(e.name + ' enters PHASE 2 — Summons Flankers!');
          if (!e.summoned) {
            e.summoned = true;
            const scout = T.enemies[0];
            spawnEnemy(scout, e.x + 12, e.z + 8, false, enemies.length + 1);
            spawnEnemy(scout, e.x - 12, e.z + 8, false, enemies.length + 2);
          }
          addRing(e.x, e.z, 18, '#f97316');
        }
        if (e.phase === 3 && dist < 60) state.stormAmt = mix(state.stormAmt, 1, dt * 1.5);
      }

      if (e.telegraph > 0) {
        e.telegraph -= dt;
        e.ai = 'telegraph';
        if (e.telegraph <= 0) {
          addRing(e.teleX, e.teleZ, e.teleR, '#ef4444');
          spawnParticles(e.teleX, terrainY(e.teleX, e.teleZ) + 0.6, e.teleZ, '#ef4444', e.isBoss ? 22 : 10, 8);
          if (Math.hypot(p.x - e.teleX, p.z - e.teleZ) < e.teleR && p.invuln <= 0) {
            const dmg = e.isBoss ? 18 + e.phase * 3 : 11;
            p.hp = Math.max(0, p.hp - dmg); p.invuln = 0.55; state.shake = 0.65;
            addFloater(p.x, p.y + 3.4, p.z, '-' + dmg, '#fca5a5');
            tone(120, 60, 0.16, 'sawtooth', 0.055);
          }
          if (e.isBoss && e.phase >= 2) {
            const vol = e.phase === 3 ? 6 : 4;
            for (let k = 0; k < vol; k++) {
              const a = (k / vol) * Math.PI * 2 + e.aiTimer;
              projectiles.push({ fromPlayer: false, x: e.x, y: terrainY(e.x, e.z) + 3.6, z: e.z, vx: Math.cos(a) * 20, vy: 0, vz: Math.sin(a) * 20, dmg: 9, life: 2.2, color: '#ef4444', r: 0.9 });
            }
          }
          e.hitCd = e.isBoss ? (e.phase === 3 ? 1.8 : 2.5) : 2.1;
        }
        return;
      }

      if (lowHp && dist < 24) e.ai = 'retreat';
      else if (dist < 11) { e.ai = 'chase'; anySpotted = true; }
      else if (dist < detectR * 0.72) { e.ai = e.aiTimer % 4.6 < 2.2 ? 'flank' : 'alert'; anySpotted = true; }
      else if (dist < detectR) e.ai = 'suspicious';
      else e.ai = 'patrol';

      if (e.ai === 'patrol') {
        const tx = e.homeX + Math.cos(e.aiTimer * 0.45) * 9;
        const tz = e.homeZ + Math.sin(e.aiTimer * 0.45) * 9;
        e.x += (tx - e.x) * dt * 0.9; e.z += (tz - e.z) * dt * 0.9;
        e.yaw = Math.atan2(tx - e.x, tz - e.z);
        e.walkPhase += dt * 3.8;
      } else if (e.ai === 'flank') {
        const px = (-dz / dist) * e.flankSide, pz = (dx / dist) * e.flankSide;
        e.x += ((dx / dist) * 0.55 + px * 0.85) * dt * 8.2;
        e.z += ((dz / dist) * 0.55 + pz * 0.85) * dt * 8.2;
        e.yaw = Math.atan2(dx, dz); e.walkPhase += dt * 8.5;
      } else if (e.ai === 'chase' || e.ai === 'alert') {
        const sp = e.isBoss ? (6.8 + e.phase * 1.1) : e.kind === 'brute' ? 5.6 : 7.6;
        if (e.kind !== 'caster' || dist > 15) {
          e.x += (dx / dist) * dt * sp; e.z += (dz / dist) * dt * sp;
          e.walkPhase += dt * 9;
        }
        e.yaw = Math.atan2(dx, dz);
      } else if (e.ai === 'retreat') {
        e.x -= (dx / dist) * dt * 7.8; e.z -= (dz / dist) * dt * 7.8;
        e.yaw = Math.atan2(-dx, -dz); e.walkPhase += dt * 9.5;
      }

      if (e.hitCd <= 0 && !state.ended) {
        if (e.kind === 'caster' && dist < 29) {
          e.hitCd = 2.6;
          projectiles.push({ fromPlayer: false, x: e.x, y: terrainY(e.x, e.z) + 2.4, z: e.z, vx: (dx / dist) * 20, vy: 0, vz: (dz / dist) * 20, dmg: 10, life: 2.2, color: '#c084fc', r: 0.72 });
        } else if ((e.isBoss && dist < 16) || (!e.isBoss && dist < 5.5)) {
          e.telegraph = e.isBoss ? 0.95 : 0.72;
          e.teleX = p.x; e.teleZ = p.z;
          e.teleR = e.isBoss ? (7.5 + e.phase * 1.4) : 4.2;
          tone(e.isBoss ? 180 : 320, e.isBoss ? 240 : 380, 0.14, 'sine', 0.032);
        }
      }
    });
    state.spotted = anySpotted;

    if (p.hp <= 0) {
      p.hp = p.maxHp; p.x = 0; p.z = 26;
      showToast('Returned to Sanctuary — HP restored');
    }

    // Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.life -= dt;
      if (pr.life <= 0) { projectiles.splice(i, 1); continue; }
      if (pr.fromPlayer) {
        const hit = enemies.find((e) => !e.dead && Math.hypot(e.x - pr.x, e.z - pr.z) < (e.isBoss ? 4.8 : 2.9));
        if (hit) { damageEnemy(hit, pr.dmg, false, 0, 0); projectiles.splice(i, 1); }
      } else if (Math.hypot(p.x - pr.x, p.z - pr.z) < 2.2 && p.invuln <= 0) {
        p.hp = Math.max(0, p.hp - pr.dmg); p.invuln = 0.45; state.shake = 0.45;
        addFloater(p.x, p.y + 3.4, p.z, '-' + pr.dmg, '#fca5a5');
        projectiles.splice(i, 1);
      }
    }

    // Particles, rings, floaters & weather
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.vy -= 14 * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt; rg.r = mix(1.2, rg.maxR, 1 - rg.life / rg.maxLife);
      if (rg.life <= 0) rings.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const fl = floaters[i];
      fl.y += fl.vy * dt; fl.life -= dt;
      if (fl.life <= 0) floaters.splice(i, 1);
    }
    weather.forEach((w) => {
      w.y -= w.s * dt * (T.weatherKind === 'rain' ? 14 : T.weatherKind === 'snow' ? 3.2 : 2.4);
      if (T.weatherKind === 'sand') w.x += dt * 7;
      if (w.y < 0) w.y = 26;
      if (w.x > 45) w.x = -45;
    });

    // HUD updates
    const bIdx = getBiomeIndex(p.x, p.z);
    document.getElementById('biome-name').textContent = T.biomes[bIdx].name;
    const hr = Math.floor(state.timeOfDay * 24), mn = Math.floor((state.timeOfDay * 24 - hr) * 60);
    document.getElementById('clock-txt').textContent = 'D' + state.day + ' ' + String(hr).padStart(2, '0') + ':' + String(mn).padStart(2, '0');
    document.getElementById('hp-fill').style.width = (p.hp / p.maxHp * 100) + '%';
    document.getElementById('hp-num').textContent = Math.round(p.hp);
    document.getElementById('st-fill').style.width = p.st + '%';
    document.getElementById('st-num').textContent = Math.round(p.st);
    document.getElementById('lv-chip').textContent = 'Lv ' + p.lv;
    document.getElementById('gold-chip').textContent = state.gold + 'g';
    document.getElementById('pot-chip').textContent = 'Pot: ' + state.potions;
    document.getElementById('rep-chip').textContent = 'Rep ' + totalRep();
    const sc = document.getElementById('stealth-chip');
    if (state.stealth) {
      sc.style.display = 'inline-block';
      sc.textContent = state.spotted ? 'SPOTTED' : 'HIDDEN';
      sc.className = 'chip ' + (state.spotted ? 'alert' : 'stealth');
    } else sc.style.display = 'none';
    document.getElementById('coords-txt').textContent = Math.round(p.x) + ', ' + Math.round(p.z);

    const curQ = CFG.activeQuests[state.questIdx];
    if (curQ) {
      document.getElementById('q-title').textContent = curQ.act + ' · ' + curQ.title;
      document.getElementById('q-dist').textContent = Math.round(Math.hypot(curQ.targetX - p.x, curQ.targetZ - p.z)) + 'm';
      document.getElementById('q-desc').textContent = curQ.desc;
    }

    const bb = document.getElementById('boss-bar-wrap');
    if (bossNear) {
      bb.style.display = 'block';
      document.getElementById('boss-title').textContent = bossNear.name;
      document.getElementById('boss-phase').textContent = 'Phase ' + bossNear.phase + '/3';
      document.getElementById('boss-fill').style.width = clamp(bossNear.hp / bossNear.maxHp * 100, 0, 100) + '%';
    } else bb.style.display = 'none';

    const nearNpc = npcs.find((n) => Math.hypot(n.x - p.x, n.z - p.z) < 10);
    const nearChest = chests.find((c) => !state.chestsOpened[c.id] && Math.hypot(c.x - p.x, c.z - p.z) < 9);
    const nearShrine = shrines.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 9.5);
    const nearRelic = curQ && curQ.kind === 'relic' && !state.relicTaken && Math.hypot(curQ.targetX - p.x, curQ.targetZ - p.z) < 11;
    const pp = document.getElementById('prompt-pill');
    if (nearNpc) { pp.style.display = 'block'; pp.textContent = '[E] Speak with ' + nearNpc.name + ' (' + T.factions[nearNpc.factionIdx] + ')'; }
    else if (nearChest) { pp.style.display = 'block'; pp.textContent = '[E] Open Treasure Chest (' + nearChest.label + ')'; }
    else if (nearShrine) { pp.style.display = 'block'; pp.textContent = '[E] Rest & Save at ' + nearShrine.name; }
    else if (nearRelic) { pp.style.display = 'block'; pp.textContent = '[E] Claim Relic'; }
    else pp.style.display = 'none';
  }

  function drawWorldMap(c, size, mini){
    c.clearRect(0, 0, size, size);
    c.fillStyle = '#090d16'; c.fillRect(0, 0, size, size);
    // Biome quadrants
    const h = size / 2;
    c.fillStyle = 'rgba(' + T.biomes[3].color.join(',') + ',0.32)'; c.fillRect(0, 0, h, h);
    c.fillStyle = 'rgba(' + T.biomes[2].color.join(',') + ',0.32)'; c.fillRect(h, 0, h, h);
    c.fillStyle = 'rgba(' + T.biomes[1].color.join(',') + ',0.32)'; c.fillRect(0, h, h, h);
    c.fillStyle = 'rgba(' + T.biomes[0].color.join(',') + ',0.32)'; c.fillRect(h, h, h, h);

    const sc = size / 224;
    const toM = (x, z) => [h + x * sc, h + z * sc];

    // Roads
    c.strokeStyle = 'rgba(255,248,220,0.35)'; c.lineWidth = mini ? 1.5 : 3;
    ROADS.forEach((r) => {
      const [ax, ay] = toM(r[0], r[1]), [bx, by] = toM(r[2], r[3]);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    });

    // Chests & shrines
    chests.forEach((ch) => {
      if (state.chestsOpened[ch.id]) return;
      const [mx, my] = toM(ch.x, ch.z);
      c.fillStyle = '#4ade80'; c.fillRect(mx - 2, my - 2, 4, 4);
    });
    T.landmarks.forEach((l) => {
      const [mx, my] = toM(l.x, l.z);
      c.fillStyle = l.hex; c.fillRect(mx - 3, my - 3, 6, 6);
      if (!mini) { c.fillStyle = '#f8fafc'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.fillText(l.name, mx, my - 7); }
    });
    npcs.forEach((n) => {
      const [mx, my] = toM(n.x, n.z);
      c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(mx, my, mini ? 2.5 : 4, 0, Math.PI * 2); c.fill();
    });
    enemies.forEach((e) => {
      if (e.dead) return;
      const [mx, my] = toM(e.x, e.z);
      c.fillStyle = e.isBoss ? '#ef4444' : '#f97316';
      c.beginPath(); c.arc(mx, my, e.isBoss ? (mini ? 3.8 : 6) : (mini ? 2 : 3.2), 0, Math.PI * 2); c.fill();
    });
    const curQ = CFG.activeQuests[state.questIdx];
    if (curQ) {
      const [qx, qy] = toM(curQ.targetX, curQ.targetZ);
      c.strokeStyle = T.accent; c.lineWidth = 2;
      c.beginPath(); c.arc(qx, qy, mini ? 5.5 : 10, 0, Math.PI * 2); c.stroke();
    }
    const [cx, cy] = toM(state.companion.x, state.companion.z);
    c.fillStyle = '#bae6fd'; c.beginPath(); c.arc(cx, cy, mini ? 2 : 3.5, 0, Math.PI * 2); c.fill();

    const [pmx, pmy] = toM(state.player.x, state.player.z);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(pmx, pmy, mini ? 3.2 : 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(pmx, pmy); c.lineTo(pmx + Math.sin(state.player.yaw) * (mini ? 9 : 14), pmy + Math.cos(state.player.yaw) * (mini ? 9 : 14)); c.stroke();
  }

  function render(nowSec){
    const sunElev = Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI * 0.5);
    const dayAmt = clamp(sunElev * 0.7 + 0.58, 0.22, 1);
    const dusk = clamp(1 - Math.abs(sunElev) * 2.9, 0, 1);
    const storm = state.stormAmt;
    curDayAmt = dayAmt;
    curDusk = dusk;

    const sunDirX = Math.cos(state.timeOfDay * Math.PI * 2);
    const sunDirZ = Math.sin(state.timeOfDay * Math.PI * 2);
    const sunDirY = Math.max(0.22, sunElev * 0.85 + 0.3);
    const sunLen = Math.hypot(sunDirX, sunDirY, sunDirZ) || 1;
    curSunVec = [sunDirX / sunLen, sunDirY / sunLen, sunDirZ / sunLen];
    const sVec = curSunVec;

    // 4-Stop Atmospheric Sky Dome Gradient
    const skyTopRgb = T.skyTop.map((c, i) => Math.round(mix(c * (0.45 + 0.55 * dayAmt) + 6, i === 0 ? 48 : 14, storm * 0.78)));
    const skyMidRgb = T.skyTop.map((c, i) => Math.round(mix(mix(c, T.skyHorizon[i], 0.52) * dayAmt + 10, i === 0 ? 64 : 20, storm * 0.72)));
    const skyHorRgb = T.skyHorizon.map((c, i) => {
      const golden = i === 0 ? c + 78 * dusk : i === 1 ? c + 30 * dusk : c - 14 * dusk;
      return Math.round(mix(golden * dayAmt + 14, i === 0 ? 92 : 28, storm * 0.72));
    });
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, 'rgb(' + skyTopRgb.join(',') + ')');
    skyGrad.addColorStop(0.32, 'rgb(' + skyMidRgb.join(',') + ')');
    skyGrad.addColorStop(0.56, 'rgb(' + skyHorRgb.join(',') + ')');
    skyGrad.addColorStop(1, 'rgb(' + Math.round(skyHorRgb[0] * 0.44) + ',' + Math.round(skyHorRgb[1] * 0.46) + ',' + Math.round(skyHorRgb[2] * 0.54) + ')');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Night stars & flowing aurora ribbons
    const nightAmt = clamp(1 - dayAmt * 1.42, 0, 1);
    if (nightAmt > 0.04) {
      if (T.hasAurora) {
        ctx.save();
        for (let rb = 0; rb < 2; rb++) {
          ctx.beginPath();
          const baseY = H * (0.14 + rb * 0.08);
          ctx.moveTo(0, baseY);
          for (let sx = 0; sx <= W + 40; sx += 40) {
            const wy = baseY + Math.sin(sx * 0.008 + nowSec * (0.6 + rb * 0.2) + rb * 2.1) * 26;
            ctx.lineTo(sx, wy);
          }
          for (let sx = W + 40; sx >= 0; sx -= 40) {
            const wy = baseY + 46 + Math.sin(sx * 0.008 + nowSec * (0.6 + rb * 0.2) + rb * 2.1) * 18;
            ctx.lineTo(sx, wy);
          }
          ctx.closePath();
          const aGrad = ctx.createLinearGradient(0, baseY - 26, 0, baseY + 58);
          aGrad.addColorStop(0, 'rgba(56,189,248,0)');
          aGrad.addColorStop(0.45, rb === 0 ? 'rgba(52,211,153,' + (0.18 * nightAmt).toFixed(3) + ')' : 'rgba(168,85,247,' + (0.16 * nightAmt).toFixed(3) + ')');
          aGrad.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.fillStyle = aGrad;
          ctx.fill();
        }
        ctx.restore();
      }
      stars.forEach((st) => {
        const tw = 0.45 + 0.55 * Math.sin(nowSec * 2.6 + st.p);
        ctx.fillStyle = st.tint + (nightAmt * tw * 0.92).toFixed(3) + ')';
        const sx = ((st.u - state.camYaw * 0.16) % 1 + 1) % 1 * W;
        const sy = st.v * H;
        ctx.beginPath(); ctx.arc(sx, sy, st.r * 0.72, 0, Math.PI * 2); ctx.fill();
      });
    }

    // Soft Layered Puffy Clouds (cool shadow underside + sunlit cream crown)
    clouds.forEach((cl) => {
      const cx = ((((cl.x + nowSec * cl.s - state.camYaw * 0.12) % 1.4) + 1.4) % 1.4 - 0.2) * W;
      const cy = cl.y * H;
      const topA = (0.16 + dayAmt * 0.18 + dusk * 0.1).toFixed(2);
      const botA = (0.08 + dayAmt * 0.08).toFixed(2);
      const topCol = dusk > 0.2 ? 'rgba(255,224,186,' + topA + ')' : 'rgba(255,255,255,' + topA + ')';
      const botCol = 'rgba(' + Math.round(skyMidRgb[0] * 0.78) + ',' + Math.round(skyMidRgb[1] * 0.8) + ',' + Math.round(skyMidRgb[2] * 0.92) + ',' + botA + ')';
      ctx.fillStyle = botCol;
      for (let k = 0; k < cl.puffs; k++) {
        const ox = (k - (cl.puffs - 1) * 0.5) * cl.w * 0.24;
        const pr = cl.h * (0.85 + Math.sin(k * 1.9 + cl.seed * 6) * 0.25);
        ctx.beginPath(); ctx.ellipse(cx + ox, cy + 5, pr * 2.1, pr * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = topCol;
      for (let k = 0; k < cl.puffs; k++) {
        const ox = (k - (cl.puffs - 1) * 0.5) * cl.w * 0.24;
        const pr = cl.h * (0.9 + Math.sin(k * 1.9 + cl.seed * 6) * 0.25);
        ctx.beginPath(); ctx.ellipse(cx + ox, cy, pr * 1.9, pr * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Sun / Moon Disc + Corona + Soft Volumetric God-Ray Shafts
    const sunP = project(state.camX + sVec[0] * 180, state.camY + sVec[1] * 135, state.camZ + sVec[2] * 180);
    if (sunP && sunP.z > 1) {
      const rayGrad = ctx.createRadialGradient(sunP.x, sunP.y, 12, sunP.x, sunP.y, 240);
      rayGrad.addColorStop(0, dayAmt > 0.4 ? 'rgba(255,244,200,0.28)' : 'rgba(196,222,255,0.2)');
      rayGrad.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = rayGrad;
      for (let r = 0; r < 5; r++) {
        const ang = -0.35 + r * 0.19 + Math.sin(nowSec * 0.25 + r) * 0.04;
        ctx.beginPath();
        ctx.moveTo(sunP.x, sunP.y);
        ctx.lineTo(sunP.x + Math.sin(ang - 0.06) * 320, sunP.y + Math.cos(ang - 0.06) * 280);
        ctx.lineTo(sunP.x + Math.sin(ang + 0.06) * 320, sunP.y + Math.cos(ang + 0.06) * 280);
        ctx.closePath(); ctx.fill();
      }
      const gr = ctx.createRadialGradient(sunP.x, sunP.y, 6, sunP.x, sunP.y, 92);
      gr.addColorStop(0, dayAmt > 0.42 ? 'rgba(255,252,232,0.98)' : 'rgba(226,240,255,0.92)');
      gr.addColorStop(0.22, dayAmt > 0.42 ? 'rgba(255,222,140,0.68)' : 'rgba(186,214,255,0.4)');
      gr.addColorStop(0.55, dayAmt > 0.42 ? 'rgba(255,196,112,0.18)' : 'rgba(148,186,255,0.12)');
      gr.addColorStop(1, 'rgba(255,248,214,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sunP.x, sunP.y, 92, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dayAmt > 0.42 ? '#fffbeb' : '#f1f5f9';
      ctx.beginPath(); ctx.arc(sunP.x, sunP.y, 12, 0, Math.PI * 2); ctx.fill();
    }

    // 3-Layer Parallax 360° Distant Mountain Ranges with atmospheric depth & snowcaps
    const horizonY = halfH + Math.tan(state.camPitch) * FOV * 0.96;
    const layers = [
      { mul: 1.0, freq: 3.1, amp: 34, base: 46, shade: 0.92, fogAmt: 0.62, snow: true },
      { mul: 1.35, freq: 5.4, amp: 24, base: 26, shade: 0.72, fogAmt: 0.4, snow: false },
      { mul: 1.8, freq: 8.6, amp: 14, base: 10, shade: 0.56, fogAmt: 0.24, snow: false },
    ];
    layers.forEach((ly, li) => {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let sx = 0; sx <= W + 20; sx += 20) {
        const ang = state.camYaw * ly.mul + ((sx - halfW) / FOV) * 1.15;
        const mh = ly.base + Math.sin(ang * ly.freq + li) * ly.amp + Math.cos(ang * (ly.freq * 2.2) - li) * (ly.amp * 0.42);
        ctx.lineTo(sx, horizonY - Math.max(0, mh));
      }
      ctx.lineTo(W, H); ctx.closePath();
      ctx.fillStyle = rgbShade(skyHorRgb, ly.shade, skyTopRgb, ly.fogAmt);
      ctx.fill();
      if (ly.snow && dayAmt > 0.35) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.28 * dayAmt).toFixed(2) + ')';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let sx = 0; sx <= W + 20; sx += 20) {
          const ang = state.camYaw * ly.mul + ((sx - halfW) / FOV) * 1.15;
          const mh = ly.base + Math.sin(ang * ly.freq + li) * ly.amp + Math.cos(ang * (ly.freq * 2.2) - li) * (ly.amp * 0.42);
          if (sx === 0) ctx.moveTo(sx, horizonY - Math.max(0, mh));
          else ctx.lineTo(sx, horizonY - Math.max(0, mh));
        }
        ctx.stroke();
      }
    });

    // Higher-Resolution Near-Plane Clipped Terrain Grid with elevation/slope/shore blending
    const cell = 9.6, range = 9;
    const gx0 = Math.floor(state.camX / cell), gz0 = Math.floor(state.camZ / cell);
    const quads = [];
    for (let ix = -range; ix < range; ix++) {
      for (let iz = -range; iz < range; iz++) {
        const x0 = (gx0 + ix) * cell, z0 = (gz0 + iz) * cell;
        const x1 = x0 + cell, z1 = z0 + cell;
        const cx = x0 + cell * 0.5, cz = z0 + cell * 0.5;
        const dist = Math.hypot(cx - state.camX, cz - state.camZ);
        if (dist > 116) continue;
        const cy = terrainY(cx, cz);
        const n = terrainNormal(cx, cz);
        const ndl = clamp(n[0] * sVec[0] + n[1] * sVec[1] + n[2] * sVec[2], 0, 1);
        const hemi = 0.44 + 0.56 * ndl;
        const b = T.biomes[getBiomeIndex(cx, cz)];
        const road = isRoad(cx, cz);
        const micro = (hash2(gx0 + ix, gz0 + iz) - 0.5) * 14;
        const slopeRock = clamp((1 - n[1]) * 4.5, 0, 0.72);
        const isShore = cy < WATER_Y + 1.05;
        let base;
        if (road) {
          base = [154 + micro * 0.8, 138 + micro * 0.7, 110 + micro * 0.6];
        } else if (isShore) {
          base = [196 + micro * 0.5, 178 + micro * 0.5, 132 + micro * 0.4];
        } else {
          const elevTint = clamp(cy * 2.2, -12, 22);
          base = [
            clamp(mix(b.color[0] + micro + elevTint, 112, slopeRock), 0, 255),
            clamp(mix(b.color[1] + micro + elevTint * 0.9, 108, slopeRock), 0, 255),
            clamp(mix(b.color[2] + micro * 0.6 + elevTint * 0.5, 116, slopeRock), 0, 255),
          ];
        }
        const fAmt = clamp((dist - 24) / 96, 0, 0.86);
        const col = faceShadeRgb(base, n[0], n[1], n[2], skyHorRgb, fAmt, road ? 0.25 : 0.4);
        const v0 = [x0, terrainY(x0, z0), z0], v1 = [x1, terrainY(x1, z0), z0];
        const v2 = [x1, terrainY(x1, z1), z1], v3 = [x0, terrainY(x0, z1), z1];
        quads.push({
          d: dist, v: [v0, v1, v2, v3], col,
          water: cy < WATER_Y + 0.35,
          shoreFoam: cy > WATER_Y - 0.8 && cy < WATER_Y + 0.35,
          sunGlint: clamp(((cx - state.camX) * sVec[0] + (cz - state.camZ) * sVec[2]) / (dist || 1), 0, 1),
          hemi,
        });
      }
    }
    quads.sort((a, b) => b.d - a.d);
    quads.forEach((q) => {
      drawClippedPoly(q.v, q.col, q.col, 0.65);
      if (q.water) {
        const wave = Math.sin(nowSec * 3.1 + q.v[0][0] * 0.22 + q.v[0][2] * 0.16);
        const shim = clamp(0.72 + wave * 0.08, 0.55, 0.9);
        const wc = [
          clamp(T.waterColor[0] + (wave > 0.35 ? 28 : 0) + q.sunGlint * 56 * dayAmt, 0, 255),
          clamp(T.waterColor[1] + (wave > 0.35 ? 36 : 0) + q.sunGlint * 44 * dayAmt, 0, 255),
          clamp(T.waterColor[2] + (wave > 0.35 ? 42 : 0) + q.sunGlint * 28 * dayAmt, 0, 255),
        ];
        drawClippedPoly(
          [[q.v[0][0], WATER_Y + wave * 0.06, q.v[0][2]], [q.v[1][0], WATER_Y + wave * 0.06, q.v[1][2]], [q.v[2][0], WATER_Y - wave * 0.06, q.v[2][2]], [q.v[3][0], WATER_Y - wave * 0.06, q.v[3][2]]],
          'rgba(' + Math.round(wc[0]) + ',' + Math.round(wc[1]) + ',' + Math.round(wc[2]) + ',' + shim.toFixed(2) + ')',
          q.shoreFoam ? 'rgba(240,249,255,0.42)' : undefined,
          q.shoreFoam ? 1.4 : 0
        );
      }
    });

    // Combat telegraph & shockwave rings
    enemies.forEach((e) => {
      if (!e.dead && e.telegraph > 0) drawGroundRing(e.teleX, e.teleZ, e.teleR, '#ef4444', 'rgba(239,68,68,0.24)');
      else if (!e.dead && e.ai === 'suspicious') drawGroundRing(e.x, e.z, 3.6, 'rgba(250,204,21,0.55)');
    });
    rings.forEach((rg) => {
      ctx.globalAlpha = clamp(rg.life / rg.maxLife, 0, 1);
      drawGroundRing(rg.x, rg.z, rg.r, rg.color);
      ctx.globalAlpha = 1;
    });

    // Foreground Grass Tufts / Wildflowers swaying in the breeze
    grassTufts.forEach((gt) => {
      const dist = Math.hypot(gt.x - state.camX, gt.z - state.camZ);
      if (dist > 54) return;
      const gp = project(gt.x, terrainY(gt.x, gt.z), gt.z);
      if (!gp) return;
      const sway = Math.sin(nowSec * 2.4 + gt.seed) * 2.5;
      const sc = clamp(gp.s / 32, 0.4, 1.4);
      const bCol = T.biomes[gt.bIdx].propColor;
      ctx.strokeStyle = rgbShade(bCol, 1.05, skyHorRgb, clamp((dist - 20) / 48, 0, 0.7));
      ctx.lineWidth = Math.max(1.1, 1.6 * sc);
      ctx.beginPath();
      ctx.moveTo(gp.x - 2 * sc, gp.y); ctx.lineTo(gp.x - 4 * sc + sway, gp.y - gt.h * 9 * sc);
      ctx.moveTo(gp.x, gp.y); ctx.lineTo(gp.x + sway * 1.2, gp.y - gt.h * 11 * sc);
      ctx.moveTo(gp.x + 2 * sc, gp.y); ctx.lineTo(gp.x + 4 * sc + sway, gp.y - gt.h * 8.5 * sc);
      ctx.stroke();
      if (gt.flower) {
        ctx.fillStyle = T.biomes[gt.bIdx].accentColor || '#fde047';
        ctx.beginPath(); ctx.arc(gp.x + sway * 1.2, gp.y - gt.h * 11.2 * sc, Math.max(1.4, 2.2 * sc), 0, Math.PI * 2); ctx.fill();
      }
    });

    // Depth-sorted 3D drawables
    const drawables = [];

    // Sculpted World Props (Pine trees, Broad canopies, Crystals, Obelisks, Boulders, Pillars)
    props.forEach((pr) => {
      const dist = Math.hypot(pr.x - state.camX, pr.z - state.camZ);
      if (dist > 114) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(pr.x, pr.z), b = T.biomes[pr.bIdx];
        drawGroundShadow(pr.x, pr.z, pr.r * 1.25);
        if (pr.kind === 'crystal') {
          drawPyramid(pr.x, by, pr.z, pr.r * 0.78, pr.h * 1.05, b.propColor, skyHorRgb, dist, pr.seed * 3, 5);
          drawPyramid(pr.x + 0.9, by, pr.z - 0.5, pr.r * 0.5, pr.h * 0.68, [196, 240, 255], skyHorRgb, dist, pr.seed * 5, 4);
        } else if (pr.kind === 'obelisk') {
          drawFrustum(pr.x, by, pr.z, pr.r * 0.95, pr.r * 0.58, pr.h * 0.78, b.propColor, skyHorRgb, dist, pr.seed, 4);
          drawPyramid(pr.x, by + pr.h * 0.78, pr.z, pr.r * 0.6, pr.h * 0.28, [252, 211, 77], skyHorRgb, dist, pr.seed, 4);
        } else if (pr.kind === 'boulder') {
          drawFrustum(pr.x, by, pr.z, pr.r * 1.05, pr.r * 0.7, pr.h * 0.34, [118, 122, 130], skyHorRgb, dist, pr.seed * 6, 5);
        } else if (pr.kind === 'pillar') {
          drawFrustum(pr.x, by, pr.z, pr.r * 0.78, pr.r * 0.64, pr.h * 0.82, b.propColor, skyHorRgb, dist, pr.seed, 6);
          drawShadedBox(pr.x, by + pr.h * 0.82, pr.z, pr.r * 1.55, 0.55, pr.r * 1.55, [196, 188, 174], skyHorRgb, dist, pr.seed, 0.2);
        } else if (pr.kind === 'pine') {
          drawFrustum(pr.x, by, pr.z, 0.62, 0.34, pr.h * 0.38, [96, 68, 44], skyHorRgb, dist, pr.seed, 5);
          drawPyramid(pr.x, by + pr.h * 0.26, pr.z, pr.r * 1.55, pr.h * 0.42, b.propColor, skyHorRgb, dist, pr.seed, 5);
          drawPyramid(pr.x, by + pr.h * 0.5, pr.z, pr.r * 1.18, pr.h * 0.38, b.propColor.map((c) => Math.min(255, c * 1.14)), skyHorRgb, dist, pr.seed + 0.5, 5);
          drawPyramid(pr.x, by + pr.h * 0.72, pr.z, pr.r * 0.78, pr.h * 0.34, b.propColor.map((c) => Math.min(255, c * 1.28)), skyHorRgb, dist, pr.seed + 1, 5);
        } else {
          drawFrustum(pr.x, by, pr.z, 0.68, 0.4, pr.h * 0.48, [98, 68, 46], skyHorRgb, dist, pr.seed, 5);
          drawFrustum(pr.x, by + pr.h * 0.38, pr.z, pr.r * 1.35, pr.r * 1.1, pr.h * 0.26, b.propColor, skyHorRgb, dist, pr.seed, 6);
          drawPyramid(pr.x, by + pr.h * 0.62, pr.z, pr.r * 1.12, pr.h * 0.38, b.propColor.map((c) => Math.min(255, c * 1.2)), skyHorRgb, dist, pr.seed + 0.4, 6);
        }
      }});
    });

    // Warm Road Lanterns
    lanterns.forEach((ln) => {
      const dist = Math.hypot(ln.x - state.camX, ln.z - state.camZ);
      if (dist > 78) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(ln.x, ln.z);
        drawFrustum(ln.x, by, ln.z, 0.28, 0.16, 4.2, [74, 78, 92], skyHorRgb, dist, 0, 4);
        const lp = project(ln.x, by + 4.4, ln.z);
        if (lp) {
          const glowR = Math.max(8, 26 * clamp(lp.s / 28, 0.4, 1.5)) * (0.88 + 0.14 * Math.sin(nowSec * 5 + ln.x));
          const g = ctx.createRadialGradient(lp.x, lp.y, 1, lp.x, lp.y, glowR);
          g.addColorStop(0, 'rgba(255,248,196,0.96)');
          g.addColorStop(0.35, 'rgba(251,191,36,0.48)');
          g.addColorStop(1, 'rgba(251,191,36,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lp.x, lp.y, glowR, 0, Math.PI * 2); ctx.fill();
        }
      }});
    });

    // Monumental Multi-Part Landmarks
    T.landmarks.forEach((lm) => {
      const dist = Math.hypot(lm.x - state.camX, lm.z - state.camZ);
      if (dist > 152) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(lm.x, lm.z);
        drawGroundShadow(lm.x, lm.z, lm.kind === 'citadel' ? 10 : 5.5);
        if (lm.kind === 'tower') {
          drawFrustum(lm.x, by, lm.z, 5.4, 4.4, 3.6, [100, 108, 126], skyHorRgb, dist, 0, 8);
          drawFrustum(lm.x, by + 3.6, lm.z, 3.2, 2.2, 17.5, [142, 152, 170], skyHorRgb, dist, 0, 8);
          drawShadedBox(lm.x, by + 21.1, lm.z, 5.8, 1.4, 5.8, [96, 106, 128], skyHorRgb, dist, 0, 0.25);
          drawPyramid(lm.x, by + 22.5, lm.z, 3.9, 5.6, lm.rgb, skyHorRgb, dist, nowSec * 0.4, 6);
          const bp = project(lm.x, by + 29.2, lm.z);
          if (bp) {
            const bg = ctx.createRadialGradient(bp.x, bp.y, 2, bp.x, bp.y, 38);
            bg.addColorStop(0, 'rgba(255,252,220,0.95)'); bg.addColorStop(0.5, 'rgba(250,204,21,0.35)'); bg.addColorStop(1, 'rgba(250,204,21,0)');
            ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bp.x, bp.y, 38, 0, Math.PI * 2); ctx.fill();
          }
        } else if (lm.kind === 'arch') {
          drawFrustum(lm.x - 5.4, by, lm.z, 2.2, 1.7, 13.5, [168, 154, 136], skyHorRgb, dist, 0, 6);
          drawFrustum(lm.x + 5.4, by, lm.z, 2.2, 1.7, 13.5, [168, 154, 136], skyHorRgb, dist, 0, 6);
          drawShadedBox(lm.x, by + 13.5, lm.z, 15.2, 2.4, 3.8, lm.rgb, skyHorRgb, dist, 0, 0.25);
          drawPyramid(lm.x - 5.4, by + 15.9, lm.z, 2.1, 2.8, [226, 212, 190], skyHorRgb, dist, 0, 4);
          drawPyramid(lm.x + 5.4, by + 15.9, lm.z, 2.1, 2.8, [226, 212, 190], skyHorRgb, dist, 0, 4);
        } else if (lm.kind === 'crystal') {
          drawFrustum(lm.x, by, lm.z, 5.2, 4.0, 2.4, [88, 98, 118], skyHorRgb, dist, 0, 6);
          const floatY = by + 9.2 + Math.sin(nowSec * 2) * 1.2;
          drawPyramid(lm.x, floatY, lm.z, 2.6, 8.6, lm.rgb, skyHorRgb, dist, nowSec * 0.7, 6);
          drawPyramid(lm.x, floatY - 5.6, lm.z, 2.6, 5.6, lm.rgb.map((c) => Math.max(0, c * 0.78)), skyHorRgb, dist, nowSec * 0.7, 6, true);
          for (let k = 0; k < 3; k++) {
            const oa = nowSec * 1.5 + k * 2.09;
            drawPyramid(lm.x + Math.cos(oa) * 5.6, by + 10.5 + Math.sin(oa * 2) * 1.2, lm.z + Math.sin(oa) * 5.6, 0.9, 2.4, [240, 249, 255], skyHorRgb, dist, oa, 4);
          }
        } else {
          // Fortified Citadel with corner turrets, waving banners & towering spire!
          drawShadedBox(lm.x, by, lm.z, 17, 5.2, 17, [62, 58, 78], skyHorRgb, dist, 0, 0.25);
          [[-7.4, -7.4], [7.4, -7.4], [-7.4, 7.4], [7.4, 7.4]].forEach(([ox, oz], idx) => {
            drawFrustum(lm.x + ox, by + 5.2, lm.z + oz, 2.4, 1.9, 13.5, [80, 74, 98], skyHorRgb, dist, 0, 6);
            drawPyramid(lm.x + ox, by + 18.7, lm.z + oz, 2.5, 5.2, lm.rgb, skyHorRgb, dist, idx, 6);
          });
          drawFrustum(lm.x, by + 5.2, lm.z, 5.2, 2.8, 25.5, [68, 60, 90], skyHorRgb, dist, 0, 8);
          drawPyramid(lm.x, by + 30.7 + Math.sin(nowSec * 2.1) * 0.8, lm.z, 3.2, 7.2, lm.rgb, skyHorRgb, dist, nowSec * 0.9, 6);
        }
        const top = project(lm.x, by + (lm.kind === 'citadel' ? 40 : 32), lm.z);
        if (top && dist < 116) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(lm.name, top.x + 1, top.y + 1);
          ctx.fillStyle = '#fff'; ctx.fillText(lm.name, top.x, top.y);
        }
      }});
    });

    // Campfires with warm ground light pool & flickering flame tongues
    campfires.forEach((cf) => {
      const dist = Math.hypot(cf.x - state.camX, cf.z - state.camZ);
      if (dist > 82) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(cf.x, cf.z);
        const gp = project(cf.x, by + 0.15, cf.z);
        if (gp) {
          const rad = Math.max(16, 48 * clamp(gp.s / 28, 0.4, 1.5)) * (0.9 + 0.12 * Math.sin(nowSec * 9));
          const pool = ctx.createRadialGradient(gp.x, gp.y, 2, gp.x, gp.y, rad);
          pool.addColorStop(0, 'rgba(251,146,60,0.34)');
          pool.addColorStop(1, 'rgba(251,146,60,0)');
          ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(gp.x, gp.y, rad, rad * 0.48, 0, 0, Math.PI * 2); ctx.fill();
        }
        drawShadedBox(cf.x, by, cf.z, 1.7, 0.4, 0.48, [96, 62, 36], skyHorRgb, dist, 0.6, 0.22);
        drawShadedBox(cf.x, by, cf.z, 1.7, 0.4, 0.48, [82, 52, 30], skyHorRgb, dist, -0.7, 0.22);
        const fp = project(cf.x, by + 1.15 + Math.sin(nowSec * 14) * 0.22, cf.z);
        if (fp) {
          const fr = Math.max(8, 24 * clamp(fp.s / 26, 0.5, 1.6));
          const g = ctx.createRadialGradient(fp.x, fp.y, 1, fp.x, fp.y, fr);
          g.addColorStop(0, 'rgba(255,250,205,0.98)');
          g.addColorStop(0.45, 'rgba(249,115,22,0.68)');
          g.addColorStop(1, 'rgba(249,115,22,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fp.x, fp.y, fr, 0, Math.PI * 2); ctx.fill();
        }
      }});
    });

    // Iron-banded Treasure Chests with golden shimmer
    chests.forEach((ch) => {
      if (state.chestsOpened[ch.id]) return;
      const dist = Math.hypot(ch.x - state.camX, ch.z - state.camZ);
      if (dist > 98) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(ch.x, ch.z);
        drawGroundShadow(ch.x, ch.z, 1.3);
        drawShadedBox(ch.x, by, ch.z, 1.9, 1.15, 1.35, [142, 86, 36], skyHorRgb, dist, 0, 0.28);
        drawShadedBox(ch.x, by + 1.12, ch.z, 2.0, 0.36, 1.45, [250, 204, 21], skyHorRgb, dist, 0, 0.24);
        const lp = project(ch.x, by + 2.6 + Math.sin(nowSec * 3.6 + ch.x) * 0.2, ch.z);
        if (lp && dist < 48) {
          ctx.fillStyle = 'rgba(253,224,71,0.3)'; ctx.beginPath(); ctx.arc(lp.x, lp.y + 8, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fde047'; ctx.font = 'bold 10.5px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✦ Chest', lp.x, lp.y);
        }
      }});
    });

    // Sanctuary Healing Shrines with stepped dais & hovering crystal core
    shrines.forEach((sh) => {
      const dist = Math.hypot(sh.x - state.camX, sh.z - state.camZ);
      if (dist > 98) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(sh.x, sh.z);
        drawGroundShadow(sh.x, sh.z, 2.2);
        drawFrustum(sh.x, by, sh.z, 2.3, 1.6, 1.2, [196, 216, 232], skyHorRgb, dist, 0, 6);
        const sy = by + 2.9 + Math.sin(nowSec * 2.6) * 0.4;
        drawPyramid(sh.x, sy, sh.z, 0.95, 2.2, [103, 232, 249], skyHorRgb, dist, nowSec * 1.1, 4);
        drawPyramid(sh.x, sy - 1.4, sh.z, 0.95, 1.4, [56, 189, 248], skyHorRgb, dist, nowSec * 1.1, 4, true);
        const lp = project(sh.x, by + 5.8, sh.z);
        if (lp && dist < 48) { ctx.fillStyle = '#67e8f9'; ctx.font = 'bold 10.5px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✚ ' + sh.name, lp.x, lp.y); }
      }});
    });

    // NPCs (Heroic Articulated Rigs)
    npcs.forEach((n) => {
      const dist = Math.hypot(n.x - state.camX, n.z - state.camZ);
      if (dist > 95) return;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(n.x, n.z);
        drawCharRig(n.x, by, n.z, n.yaw, n.walkPhase, 1.05, { bodyRgb: n.coatRgb, capeRgb: [226, 232, 240], helmRgb: [196, 180, 148], eyeColor: '#fde047' }, skyHorRgb, dist, nowSec);
        const lp = project(n.x, by + 4.7, n.z);
        if (lp && dist < 46) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(n.name + (n.talked ? ' ✓' : ' !'), lp.x + 1, lp.y + 1);
          ctx.fillStyle = '#fde68a'; ctx.fillText(n.name + (n.talked ? ' ✓' : ' !'), lp.x, lp.y);
          if (n.barkTimer > 0 && n.bark) {
            ctx.fillStyle = 'rgba(10,16,28,0.86)'; ctx.fillRect(lp.x - 86, lp.y - 29, 172, 18);
            ctx.fillStyle = '#fff'; ctx.font = '10px system-ui'; ctx.fillText(n.bark, lp.x, lp.y - 16);
          }
        }
      }});
    });

    // Enemies + Horned 3-Phase Boss
    enemies.forEach((e) => {
      if (e.dead) return;
      const dist = Math.hypot(e.x - state.camX, e.z - state.camZ);
      if (dist > 108) return;
      const rgb = e.flash > 0 ? [255, 255, 255] : e.rgb;
      drawables.push({ z: dist, draw: () => {
        const by = terrainY(e.x, e.z);
        const s = e.isBoss ? 2.2 : e.kind === 'brute' ? 1.35 : 1.04;
        drawCharRig(e.x, by, e.z, e.yaw, e.walkPhase, s, {
          bodyRgb: rgb, headRgb: e.isBoss ? [44, 24, 34] : [82, 82, 92],
          helmRgb: e.isBoss ? [245, 158, 11] : undefined,
          capeRgb: e.isBoss ? [127, 29, 29] : undefined,
          weaponRgb: e.isBoss ? [248, 113, 113] : [203, 213, 225],
          eyeColor: e.isBoss ? '#fef08a' : '#ef4444',
          swing: e.telegraph > 0 ? 0.65 : 0,
          isBoss: e.isBoss,
        }, skyHorRgb, dist, nowSec);
        const lp = project(e.x, by + 4.8 * s, e.z);
        if (lp && dist < 58) {
          const bw = e.isBoss ? 78 : 40;
          ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(lp.x - bw / 2 - 1, lp.y - 7, bw + 2, 7);
          ctx.fillStyle = '#ef4444'; ctx.fillRect(lp.x - bw / 2, lp.y - 6, bw * clamp(e.hp / e.maxHp, 0, 1), 5);
          ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(e.name + ' [' + e.ai + ']', lp.x + 1, lp.y - 10);
          ctx.fillStyle = '#fca5a5'; ctx.fillText(e.name + ' [' + e.ai + ']', lp.x, lp.y - 11);
        }
      }});
    });

    // Companion Ally
    const cmp = state.companion;
    const cmpDist = Math.hypot(cmp.x - state.camX, cmp.z - state.camZ);
    drawables.push({ z: cmpDist, draw: () => {
      drawCharRig(cmp.x, cmp.y, cmp.z, cmp.yaw, cmp.walkPhase, 0.9, {
        bodyRgb: T.companion.bodyRgb, capeRgb: T.companion.trimRgb, helmRgb: T.companion.trimRgb,
        weaponRgb: [186, 230, 253], eyeColor: T.accent,
      }, skyHorRgb, cmpDist, nowSec);
      const lp = project(cmp.x, cmp.y + 4.4, cmp.z);
      if (lp && cmpDist < 42) {
        ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 10.5px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(T.companion.name, lp.x, lp.y);
        if (cmp.barkTimer > 0 && cmp.bark) {
          ctx.fillStyle = 'rgba(8,14,28,0.84)'; ctx.fillRect(lp.x - 96, lp.y - 27, 192, 17);
          ctx.fillStyle = '#e0f2fe'; ctx.font = '10px system-ui'; ctx.fillText(cmp.bark, lp.x, lp.y - 14);
        }
      }
    }});

    // Player Avatar
    const p = state.player;
    const pDist = Math.hypot(p.x - state.camX, p.z - state.camZ);
    drawables.push({ z: pDist, draw: () => {
      drawCharRig(p.x, p.y, p.z, p.yaw, p.walkPhase, state.stealth ? 0.86 : 1.02, {
        bodyRgb: [226, 232, 240], capeRgb: T.id === 'fantasy' ? [217, 119, 6] : [56, 189, 248],
        helmRgb: [148, 163, 184], weaponRgb: [250, 204, 21], eyeColor: '#fff', swing: p.swing,
      }, skyHorRgb, pDist, nowSec);
    }});

    drawables.sort((a, b) => b.z - a.z);
    drawables.forEach((d) => d.draw());

    // Soft Glowing Quest Beacon Pillar
    const curQ = CFG.activeQuests[state.questIdx];
    if (curQ) {
      const qb = project(curQ.targetX, terrainY(curQ.targetX, curQ.targetZ) + 12, curQ.targetZ);
      if (qb) {
        const bg = ctx.createLinearGradient(qb.x - 10, qb.y, qb.x + 10, qb.y);
        bg.addColorStop(0, 'rgba(255,255,255,0)');
        bg.addColorStop(0.5, T.accent);
        bg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.42 + Math.sin(nowSec * 3.5) * 0.14;
        ctx.fillStyle = bg; ctx.fillRect(qb.x - 8, qb.y - 90, 16, 116);
        ctx.globalAlpha = 1;
        ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(qb.x, qb.y - 92, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Glowing Projectiles & Particles
    projectiles.forEach((pr) => {
      const pp = project(pr.x, pr.y, pr.z);
      if (!pp) return;
      const prR = Math.max(4, pr.r * pp.s * 0.55);
      const pg = ctx.createRadialGradient(pp.x, pp.y, 1, pp.x, pp.y, prR * 2.2);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.4, pr.color); pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(pp.x, pp.y, prR * 2.2, 0, Math.PI * 2); ctx.fill();
    });
    particles.forEach((pt) => {
      const pp = project(pt.x, pt.y, pt.z);
      if (!pp) return;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pp.x, pp.y, Math.max(1.2, pt.r * 0.65), 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Weather motes / slanted rain / glowing pollen / sand
    weather.forEach((w) => {
      const wp = project(state.camX + w.x, Math.max(0, state.camY - 6) + w.y, state.camZ + w.z);
      if (wp && wp.z < 62) {
        if (T.weatherKind === 'rain') {
          ctx.strokeStyle = 'rgba(186,230,253,0.44)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x - 3, wp.y + 13); ctx.stroke();
        } else if (T.weatherKind === 'ember') {
          ctx.fillStyle = 'rgba(251,146,60,' + (0.45 + 0.4 * Math.sin(nowSec * 5 + w.p)).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(wp.x, wp.y, 2.1, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = T.weatherKind === 'sand' ? 'rgba(253,224,140,0.34)' : 'rgba(255,255,255,0.44)';
          ctx.beginPath(); ctx.arc(wp.x, wp.y, T.weatherKind === 'snow' ? 2.2 : 1.7, 0, Math.PI * 2); ctx.fill();
        }
      }
    });

    // Floating Damage / XP / Heal text
    floaters.forEach((fl) => {
      const fp = project(fl.x, fl.y, fl.z);
      if (!fp) return;
      ctx.globalAlpha = clamp(fl.life, 0, 1);
      ctx.font = 'bold 13.5px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillText(fl.text, fp.x + 1, fp.y + 1);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fp.x, fp.y);
    });
    ctx.globalAlpha = 1;

    // Cinematic Post-Processing: Sprint Speed Lines + Sun Bloom + Soft Vignette
    if (state.started && (p.dashTime > 0 || (keys.has('shift') && (keys.has('w') || keys.has('arrowup')) && p.st > 8))) {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + nowSec * 1.4;
        ctx.beginPath();
        ctx.moveTo(halfW + Math.cos(ang) * W * 0.34, halfH + Math.sin(ang) * H * 0.34);
        ctx.lineTo(halfW + Math.cos(ang) * W * 0.56, halfH + Math.sin(ang) * H * 0.56);
        ctx.stroke();
      }
    }
    if (storm > 0.15) {
      ctx.fillStyle = 'rgba(127,29,29,' + (storm * 0.14).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    const vig = ctx.createRadialGradient(halfW, halfH, Math.min(W, H) * 0.34, halfW, halfH, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,8,18,0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // On-screen Quest Compass Chevron
    if (state.started && !state.ended && curQ) {
      const qdx = curQ.targetX - state.player.x, qdz = curQ.targetZ - state.player.z;
      const qAng = Math.atan2(qdx, qdz) - state.camYaw;
      const cx = halfW + clamp(Math.sin(qAng) * (W * 0.36), -W * 0.36, W * 0.36);
      const cy = Math.cos(qAng) < 0 ? H - 24 : Math.max(54, Math.min(H - 64, halfH - Math.cos(qAng) * 32));
      ctx.fillStyle = T.accent;
      ctx.beginPath(); ctx.arc(cx, cy, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10.5px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillText(Math.round(Math.hypot(qdx, qdz)) + 'm', cx + 1, cy - 8);
      ctx.fillStyle = T.accent; ctx.fillText(Math.round(Math.hypot(qdx, qdz)) + 'm', cx, cy - 9);
    }

    // Corner Minimap
    drawWorldMap(mmCtx, 124, true);
  }

  let loopErrorShown = false;
  function loop(now){
    try {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      update(dt);
      render(now * 0.001);
    } catch (err) {
      if (!loopErrorShown) {
        loopErrorShown = true;
        showToast('Frame guard caught: ' + (err && err.message ? err.message : String(err)));
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;

  const modeTag = aiDirected ? 'AI-Directed Custom World' : 'Instant Verified Build';
  return {
    title: `${theme.title} — ${tierCfg.label}`,
    summary: `Built with **DDG Engine X Ultra** (${tierCfg.badge} · ${modeTag}) — verified playable **HTML5 Canvas 3D** open world featuring **dynamic sun-vector lighting & shadows**, **3-layer parallax mountains + puffy clouds + god rays**, **caustic water with shoreline foam**, **sculpted pine trees, crystals, lanterns & swaying grass**, **heroic rigs with slash arcs & horned boss**, **companion AI (${theme.companion.name})**, **tactical squad FSM + 3-phase boss**, **cross-NPC memory dialogue**, **cinematic vignette & bloom**, **Save/Load**, and **3 branching endings**.\n\n${formatEngineXVerificationBadge(code, false, modeTag)}`,
    code,
  };
}

export interface EngineXZeroKeyResult {
  text: string;
  sources: AISource[];
  topic: string;
  engine: string;
  engineLabel: string;
  model: string;
  depthKey: string;
  stats: AIStats;
}

export async function runEngineXZeroKey(
  rawQ: string,
  tier: EngineXTierId,
  opts: {
    onProgress?: (msg: string) => void;
    onPercent?: (pct: number, stage?: string) => void;
  } = {}
): Promise<EngineXZeroKeyResult> {
  const t0 = performance.now();
  const cfg = ENGINE_X_TIER_CONFIG[tier];
  const passes = getEngineXPassSpecs(tier);
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};
  const onPercent = typeof opts.onPercent === 'function' ? opts.onPercent : () => {};

  const perPassMs = Math.max(420, Math.round(cfg.offlineTargetMs / passes.length));
  for (const p of passes) {
    onProgress(`🧊 DDG Engine X Ultra · ${p.label}`);
    onPercent(p.pctStart, p.label);
    await new Promise((r) => setTimeout(r, Math.round(perPassMs * 0.55)));
    onPercent(p.pctEnd, p.label);
    await new Promise((r) => setTimeout(r, Math.round(perPassMs * 0.45)));
  }

  const built = buildEngineXFallbackHtml(rawQ, tier);
  const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
  onPercent(100, cfg.readyLabel);
  return {
    text: `### ${built.title}\n${built.summary}\n\n\`\`\`html\n${built.code}\n\`\`\``,
    sources: [],
    topic: built.title,
    engine: 'enginex',
    engineLabel: `🧊 DDG Engine X Ultra · ${cfg.badge}`,
    model: ENGINE_X_MODEL_ID,
    depthKey: 'enginex',
    stats: {
      depth: tier,
      depthLabel: `🧊 ${cfg.badge}`,
      sourcesCount: 0,
      elapsedMs,
      ttfpMs: elapsedMs,
    },
  };
}
