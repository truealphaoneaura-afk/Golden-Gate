import { GifUltraLoopMode } from './constants';
import { GifUltraSceneSpec } from './state';

function makeRng(seed: number) {
  let s = (seed || 1337) >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((ch) => ch + ch).join('') : c.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}

interface ParticleSeed {
  x: number;
  y: number;
  r: number;
  s: number;
  p: number;
  w: number;
}

const particleCache = new Map<number, ParticleSeed[]>();
function getParticles(seed: number, count: number): ParticleSeed[] {
  const key = seed * 313 + count;
  const existing = particleCache.get(key);
  if (existing) return existing;
  const rng = makeRng(seed ^ 0x9e3779b9);
  const arr: ParticleSeed[] = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      x: rng(),
      y: rng(),
      r: 0.4 + rng() * 1.4,
      s: 0.5 + rng() * 1.4,
      p: rng() * Math.PI * 2,
      w: 0.25 + rng() * 0.75,
    });
  }
  if (particleCache.size > 24) particleCache.clear();
  particleCache.set(key, arr);
  return arr;
}

function computeLoopPhase(
  frameIdx: number,
  totalFrames: number,
  loopMode: GifUltraLoopMode,
  seamlessLoop: boolean,
  speed: number
): number {
  const denom = Math.max(1, totalFrames);
  let u = (frameIdx % denom) / denom;
  if (loopMode === 'pingpong') {
    u = u <= 0.5 ? u * 2 : 2 - u * 2;
  }
  const turns = seamlessLoop ? Math.max(1, Math.round(speed)) : speed;
  return u * Math.PI * 2 * turns;
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, s: GifUltraSceneSpec, horizonY: number) {
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(h * 0.9, horizonY + 180));
  grad.addColorStop(0, s.skyTop);
  grad.addColorStop(0.54, s.skyMid);
  grad.addColorStop(1, s.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawGodRays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ox: number,
  oy: number,
  color: string,
  phase: number,
  alpha: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 0.9 + Math.PI * 0.05 + Math.sin(phase + i * 1.3) * 0.06;
    const spread = 0.08 + (i % 2) * 0.04;
    const len = Math.max(w, h) * 1.15;
    const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len);
    g.addColorStop(0, hexToRgba(color, alpha * (0.7 + 0.3 * Math.sin(phase * 2 + i))));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(a - spread) * len, oy + Math.sin(a - spread) * len);
    ctx.lineTo(ox + Math.cos(a + spread) * len, oy + Math.sin(a + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  core: string,
  halo: string,
  strength: number
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexToRgba(core, Math.min(1, 0.95 * strength)));
  g.addColorStop(0.28, hexToRgba(halo, 0.45 * strength));
  g.addColorStop(0.65, hexToRgba(halo, 0.14 * strength));
  g.addColorStop(1, hexToRgba(halo, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawWaterReflection(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  horizonY: number,
  waterColor: string,
  phase: number,
  glowColor: string,
  bloom: number
) {
  const waterH = h - horizonY;
  if (waterH <= 8) return;

  ctx.save();
  const wg = ctx.createLinearGradient(0, horizonY, 0, h);
  wg.addColorStop(0, hexToRgba(waterColor, 0.88));
  wg.addColorStop(1, hexToRgba('#02040a', 0.96));
  ctx.fillStyle = wg;
  ctx.fillRect(0, horizonY, w, waterH);

  // Rippled mirror strips sampled from the sky/scene just above horizon
  const strips = 42;
  const stripH = Math.ceil(waterH / strips);
  ctx.globalAlpha = 0.42;
  for (let i = 0; i < strips; i++) {
    const t = i / strips;
    const sy = Math.max(0, horizonY - t * Math.min(horizonY * 0.72, waterH * 0.95) - stripH);
    const dy = horizonY + i * stripH;
    const waveX = Math.sin(phase * 2 + i * 0.55) * (6 + t * 28);
    ctx.drawImage(srcCanvas, 0, sy, w, Math.max(2, stripH + 2), waveX, dy, w, stripH + 2);
  }

  // Shimmering specular water streaks
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    const y = horizonY + t * t * waterH * 0.96 + 4;
    const lw = (0.1 + t * 0.34) * w * (0.6 + 0.4 * Math.sin(phase * 3 + i * 1.9));
    const lx = w * 0.5 + Math.sin(phase + i * 2.3) * (w * 0.14) - lw * 0.5;
    ctx.fillStyle = hexToRgba(glowColor, (0.04 + 0.14 * (1 - t)) * bloom);
    ctx.fillRect(lx, y, lw, 1.5 + t * 3.5);
  }
  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, phase: number, maxY: number) {
  const pts = getParticles(seed + 11, 130);
  ctx.save();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const x = p.x * w;
    const y = p.y * maxY;
    const twinkle = 0.42 + 0.58 * Math.sin(phase * (1 + Math.round(p.s)) + p.p);
    ctx.globalAlpha = twinkle * (0.55 + p.w * 0.45);
    ctx.fillStyle = i % 7 === 0 ? '#bae6fd' : i % 11 === 0 ? '#fde68a' : '#f8fafc';
    const sz = p.r * (h / 1080) * 1.65;
    ctx.beginPath();
    ctx.arc(x, y, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: GifUltraSceneSpec,
  u: number
) {
  const pts = getParticles(s.seed, s.particleCount);
  const scale = Math.min(w, h) / 1080;
  ctx.save();
  const kind = s.particleKind;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const sp = Math.max(1, Math.round(p.s * s.speedMultiplier));
    const t = (u * sp + p.p / (Math.PI * 2)) % 1;
    let x = p.x * w;
    let y = p.y * h;

    if (kind === 'rain') {
      const rx = (p.x * w + t * w * 0.16) % w;
      const ry = (t * (h + 180)) - 90;
      ctx.strokeStyle = hexToRgba(s.particleColor, 0.22 + p.w * 0.35);
      ctx.lineWidth = (1.1 + p.r * 0.8) * scale;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 14 * scale, ry + (48 + p.s * 34) * scale);
      ctx.stroke();
    } else if (kind === 'snow') {
      x = (p.x * w + Math.sin(u * Math.PI * 2 + p.p) * 34 * scale + w) % w;
      y = (t * (h + 60)) - 30;
      ctx.fillStyle = hexToRgba(s.particleColor, 0.35 + p.w * 0.52);
      ctx.beginPath();
      ctx.arc(x, y, (2.2 + p.r * 3.1) * scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'embers' || kind === 'sparks') {
      x = (p.x * w + Math.sin(u * Math.PI * 2 * 2 + p.p) * 52 * scale + w) % w;
      y = h + 40 - t * (h + 80);
      const glow = 0.5 + 0.5 * Math.sin(u * Math.PI * 4 + p.p);
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? s.glowColor : s.accentPrimary, (0.45 + 0.5 * glow));
      ctx.beginPath();
      ctx.arc(x, y, (1.8 + p.r * 2.5) * scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'sakura') {
      x = (p.x * w + t * w * 0.35 + Math.sin(u * Math.PI * 2 + p.p) * 40 * scale) % w;
      y = (t * (h + 80)) - 40;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * Math.PI * 2 * sp + p.p);
      ctx.fillStyle = hexToRgba(i % 3 === 0 ? '#ffd6e7' : s.particleColor, 0.72);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5 * p.r * scale, 4.2 * p.r * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'fireflies' || kind === 'plankton') {
      x = p.x * w + Math.sin(u * Math.PI * 2 + p.p) * 58 * scale;
      y = p.y * h + Math.cos(u * Math.PI * 2 + p.p * 1.4) * 38 * scale;
      const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(u * Math.PI * 2 * sp + p.p), 2);
      drawGlowOrb(ctx, x, y, (12 + p.r * 16) * scale, '#ffffff', i % 2 === 0 ? s.glowColor : s.accentSecondary, pulse * 0.85);
    } else if (kind === 'steam') {
      x = p.x * w + Math.sin(u * Math.PI * 2 + p.p) * 45 * scale;
      y = h - t * h * 0.72;
      const fade = Math.sin(t * Math.PI) * 0.14;
      drawGlowOrb(ctx, x, y, (68 + p.r * 58) * scale, s.particleColor, s.skyHorizon, fade);
    } else {
      // stars drifting
      const twinkle = 0.4 + 0.6 * Math.sin(u * Math.PI * 2 * sp + p.p);
      ctx.fillStyle = hexToRgba(s.particleColor, twinkle * 0.78);
      ctx.beginPath();
      ctx.arc(x, y, (1.4 + p.r * 2.1) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawArchetypeScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: GifUltraSceneSpec,
  phase: number,
  u: number
) {
  const rng = makeRng(s.seed);
  const horizonY = s.waterReflection ? h * 0.6 : h * 0.74;
  const cx = w * 0.5;
  const scale = Math.min(w, h) / 1080;

  drawSky(ctx, w, h, s, horizonY);

  if (s.archetype === 'neon_city') {
    drawStars(ctx, w, h, s.seed, phase, horizonY * 0.6);
    drawGlowOrb(ctx, cx, horizonY * 0.88, w * 0.48, s.accentPrimary, s.accentSecondary, s.bloomIntensity * 0.72);
    // Distant skyscrapers
    const bCount = Math.round(w / (68 * scale));
    for (let layer = 0; layer < 2; layer++) {
      const baseAlpha = layer === 0 ? 0.55 : 0.94;
      ctx.fillStyle = layer === 0 ? hexToRgba(s.skyMid, 0.88) : s.groundColor;
      for (let i = 0; i < bCount; i++) {
        const bw = (48 + rng() * 92) * scale;
        const bh = (layer === 0 ? 0.24 + rng() * 0.28 : 0.14 + rng() * 0.34) * h;
        const bx = (i / bCount) * w - 20 * scale;
        const by = horizonY - bh;
        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = layer === 0 ? '#11162c' : '#080b14';
        ctx.fillRect(bx, by, bw, bh + 6);
        // Illuminated neon windows
        if (layer === 1) {
          const cols = Math.max(2, Math.floor(bw / (18 * scale)));
          const rows = Math.max(3, Math.floor(bh / (24 * scale)));
          for (let r = 1; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if (rng() > 0.52) continue;
              const blink = 0.65 + 0.35 * Math.sin(phase * 2 + i + r * 0.7 + c);
              ctx.globalAlpha = blink * 0.9;
              ctx.fillStyle = (i + r) % 3 === 0 ? s.accentPrimary : (r + c) % 4 === 0 ? s.accentSecondary : s.glowColor;
              ctx.fillRect(bx + 8 * scale + c * 16 * scale, by + r * 22 * scale, 8 * scale, 10 * scale);
            }
          }
          // Rooftop glowing neon signs
          if (i % 3 === 0) {
            ctx.globalAlpha = 0.8 + 0.2 * Math.sin(phase * 3 + i);
            ctx.fillStyle = i % 2 === 0 ? s.accentPrimary : s.accentSecondary;
            ctx.fillRect(bx + bw * 0.18, by - 12 * scale, bw * 0.64, 5 * scale);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
    // Light streaks across boulevard horizon
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const lx = ((u * (1 + (i % 3)) * dir * w * 1.4) + i * 240) % (w + 300) - 150;
      const ly = horizonY - 6 * scale - (i % 3) * 14 * scale;
      const g = ctx.createLinearGradient(lx - 160 * dir, ly, lx + 40 * dir, ly);
      g.addColorStop(0, hexToRgba(dir > 0 ? s.accentSecondary : s.accentPrimary, 0));
      g.addColorStop(1, hexToRgba(dir > 0 ? '#ffffff' : s.accentPrimary, 0.92));
      ctx.strokeStyle = g;
      ctx.lineWidth = (3 + (i % 2) * 2.5) * scale;
      ctx.beginPath();
      ctx.moveTo(lx - 160 * dir, ly);
      ctx.lineTo(lx + 40 * dir, ly);
      ctx.stroke();
    }
  } else if (s.archetype === 'bridge_ocean') {
    const sunY = horizonY - h * 0.08 + Math.sin(phase) * 10 * scale;
    drawGlowOrb(ctx, cx, sunY, w * 0.42, '#fff7ed', s.glowColor, s.bloomIntensity);
    ctx.fillStyle = hexToRgba('#fff3c4', 0.92);
    ctx.beginPath();
    ctx.arc(cx, sunY, 92 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (s.lightingRays) drawGodRays(ctx, w, h, cx, sunY, s.glowColor, phase, 0.16 * s.bloomIntensity);
    // Distant hills
    ctx.fillStyle = hexToRgba(s.groundColor, 0.85);
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= w; x += 60) {
      ctx.lineTo(x, horizonY - 65 * scale - Math.sin(x * 0.0045 + s.seed) * 48 * scale - Math.cos(x * 0.009) * 20 * scale);
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
    // Suspension bridge towers & cables
    const t1 = w * 0.28;
    const t2 = w * 0.72;
    const towerH = Math.min(h * 0.4, 430 * scale);
    const deckY = horizonY - 72 * scale;
    ctx.strokeStyle = s.accentPrimary;
    ctx.lineWidth = 10 * scale;
    // Main parabolic cables
    ctx.beginPath();
    ctx.moveTo(0, deckY + 8 * scale);
    ctx.quadraticCurveTo(t1 * 0.55, deckY - 12 * scale, t1, deckY - towerH + 34 * scale);
    ctx.quadraticCurveTo(cx, deckY + 42 * scale, t2, deckY - towerH + 34 * scale);
    ctx.quadraticCurveTo(w - (w - t2) * 0.55, deckY - 12 * scale, w, deckY + 8 * scale);
    ctx.stroke();
    // Vertical suspender cables
    ctx.lineWidth = 2.2 * scale;
    ctx.strokeStyle = hexToRgba(s.accentPrimary, 0.78);
    for (let x = 32 * scale; x < w; x += 36 * scale) {
      let cy = deckY;
      if (x < t1) {
        const k = x / t1;
        cy = deckY - towerH * (k * k) * 0.92;
      } else if (x <= t2) {
        const k = (x - cx) / (t2 - cx);
        cy = deckY - 18 * scale - (towerH - 65 * scale) * (k * k);
      } else {
        const k = (w - x) / (w - t2);
        cy = deckY - towerH * (k * k) * 0.92;
      }
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.lineTo(x, deckY);
      ctx.stroke();
    }
    // Towers
    for (const tx of [t1, t2]) {
      ctx.fillStyle = s.accentPrimary;
      ctx.fillRect(tx - 16 * scale, deckY - towerH, 10 * scale, towerH + 74 * scale);
      ctx.fillRect(tx + 6 * scale, deckY - towerH, 10 * scale, towerH + 74 * scale);
      for (let b = 0; b < 4; b++) {
        ctx.fillRect(tx - 16 * scale, deckY - towerH + 26 * scale + b * (towerH * 0.21), 32 * scale, 10 * scale);
      }
      // Flashing aviation beacons
      const bPulse = 0.5 + 0.5 * Math.sin(phase * 3 + tx);
      drawGlowOrb(ctx, tx, deckY - towerH - 8 * scale, 26 * scale, '#ffffff', '#ff3b30', bPulse);
    }
    // Deck + moving headlights
    ctx.fillStyle = '#1b1116';
    ctx.fillRect(0, deckY - 4 * scale, w, 16 * scale);
    for (let i = 0; i < 12; i++) {
      const lx = ((u + i / 12) % 1) * w;
      drawGlowOrb(ctx, lx, deckY + 2 * scale, 12 * scale, '#fff7d6', s.glowColor, 0.78);
    }
    // Rolling fog banks
    for (let i = 0; i < 5; i++) {
      const fx = ((u * 0.5 + i * 0.24) % 1.4 - 0.2) * w;
      const fy = horizonY - 38 * scale + Math.sin(phase + i) * 18 * scale;
      drawGlowOrb(ctx, fx, fy, 260 * scale, s.skyHorizon, s.accentSecondary, 0.16 * s.fogDensity * 2);
    }
  } else if (s.archetype === 'jellyfish_deep') {
    if (s.lightingRays) drawGodRays(ctx, w, h, cx, -40, s.accentSecondary, phase, 0.22 * s.bloomIntensity);
    const jCount = 3;
    for (let j = 0; j < jCount; j++) {
      const jx = w * (j === 0 ? 0.5 : j === 1 ? 0.24 : 0.76) + Math.sin(phase + j * 2.1) * 38 * scale;
      const jy = h * (j === 0 ? 0.44 : j === 1 ? 0.3 : 0.62) + Math.cos(phase + j * 1.6) * 46 * scale;
      const jr = (j === 0 ? 150 : j === 1 ? 86 : 102) * scale;
      const pulse = 1 + 0.14 * Math.sin(phase * 2 + j * 1.7);
      const col = j % 2 === 0 ? s.accentPrimary : s.accentSecondary;

      drawGlowOrb(ctx, jx, jy, jr * 2.4, col, s.glowColor, s.bloomIntensity * 0.65);

      // Undulating bioluminescent tentacles
      ctx.save();
      for (let t = -4; t <= 4; t++) {
        ctx.strokeStyle = hexToRgba(t % 2 === 0 ? col : s.glowColor, 0.42 + (1 - Math.abs(t) / 5) * 0.35);
        ctx.lineWidth = (t === 0 ? 4.5 : 2.5) * scale;
        ctx.beginPath();
        const startX = jx + t * (jr * 0.16) * pulse;
        const startY = jy + jr * 0.16;
        ctx.moveTo(startX, startY);
        const segs = 12;
        const len = jr * (2.6 + (Math.abs(t) % 2) * 0.5);
        for (let k = 1; k <= segs; k++) {
          const f = k / segs;
          const wx = startX + Math.sin(phase * 2 + t * 0.7 - f * 4.4) * (24 + f * 32) * scale;
          const wy = startY + f * len;
          ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
      // Translucent bell dome
      const bg = ctx.createRadialGradient(jx, jy - jr * 0.2, jr * 0.1, jx, jy, jr * pulse);
      bg.addColorStop(0, hexToRgba('#ffffff', 0.85));
      bg.addColorStop(0.45, hexToRgba(col, 0.72));
      bg.addColorStop(1, hexToRgba(s.accentSecondary, 0.08));
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(jx, jy, jr * pulse, jr * 0.74 * (2 - pulse), 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(jx, jy + jr * 0.24, jx - jr * pulse, jy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (s.archetype === 'aurora_lake') {
    drawStars(ctx, w, h, s.seed, phase, horizonY);
    // Sweeping Aurora Borealis ribbons
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let r = 0; r < 4; r++) {
      const col = r % 2 === 0 ? s.accentPrimary : s.accentSecondary;
      for (let x = 0; x <= w; x += 22) {
        const nx = x / w;
        const wave = Math.sin(nx * 5.2 + phase + r * 1.4) * 85 * scale + Math.cos(nx * 3.1 - phase) * 34 * scale;
        const baseY = horizonY * (0.28 + r * 0.12) + wave;
        const ribbonH = (120 + 60 * Math.sin(nx * 4.5 - phase * 2 + r)) * scale;
        const g = ctx.createLinearGradient(x, baseY - ribbonH, x, baseY + 35 * scale);
        g.addColorStop(0, hexToRgba(col, 0));
        g.addColorStop(0.45, hexToRgba(col, 0.14 * s.bloomIntensity));
        g.addColorStop(0.85, hexToRgba(r === 1 ? s.glowColor : col, 0.34 * s.bloomIntensity));
        g.addColorStop(1, hexToRgba(col, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x, baseY - ribbonH, 24, ribbonH + 35 * scale);
      }
    }
    ctx.restore();
    // Periodic shooting star
    const mt = (u * 2) % 1;
    if (mt < 0.38) {
      const p = mt / 0.38;
      const sx = w * (0.18 + p * 0.45);
      const sy = h * (0.08 + p * 0.18);
      const mg = ctx.createLinearGradient(sx, sy, sx - 130 * scale, sy - 50 * scale);
      mg.addColorStop(0, hexToRgba('#ffffff', (1 - p) * 0.95));
      mg.addColorStop(1, hexToRgba('#ffffff', 0));
      ctx.strokeStyle = mg;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 130 * scale, sy - 50 * scale);
      ctx.stroke();
    }
    // Pine mountain shoreline
    ctx.fillStyle = s.groundColor;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= w; x += 28 * scale) {
      const peak = Math.sin(x * 0.005 + s.seed) * 90 * scale + Math.cos(x * 0.013) * 34 * scale;
      ctx.lineTo(x, horizonY - 58 * scale - Math.abs(peak));
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
  } else if (s.archetype === 'cabin_snow') {
    drawStars(ctx, w, h, s.seed, phase, horizonY * 0.8);
    drawGlowOrb(ctx, w * 0.72, h * 0.22, 160 * scale, '#f8fafc', s.accentSecondary, 0.55);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.22, 46 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Snowy peaks
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? hexToRgba(s.skyMid, 0.95) : s.groundColor;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 55) {
        const mh = (layer === 0 ? 0.36 : 0.24) * h + Math.sin(x * 0.004 + layer * 2.1 + s.seed) * 90 * scale;
        ctx.lineTo(x, h - mh);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
    // Cozy cabin centered
    const cabX = cx;
    const cabY = h * 0.73;
    const cw = 210 * scale;
    const ch = 128 * scale;
    // Chimney smoke puffs
    for (let i = 0; i < 6; i++) {
      const st = (u + i / 6) % 1;
      const px = cabX + cw * 0.26 + Math.sin(st * 5 + phase) * 28 * scale + st * 48 * scale;
      const py = cabY - ch - 30 * scale - st * 180 * scale;
      drawGlowOrb(ctx, px, py, (22 + st * 50) * scale, '#cbd5e1', s.skyHorizon, (1 - st) * 0.28);
    }
    // Warm aura radiating from cabin windows
    const flick = 0.85 + 0.15 * Math.sin(phase * 4);
    drawGlowOrb(ctx, cabX, cabY - ch * 0.35, 290 * scale, s.glowColor, s.accentPrimary, s.bloomIntensity * 0.6 * flick);
    // Cabin body & roof
    ctx.fillStyle = '#1c120e';
    ctx.fillRect(cabX - cw * 0.5, cabY - ch, cw, ch);
    ctx.fillRect(cabX + cw * 0.2, cabY - ch - 68 * scale, 28 * scale, 68 * scale);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(cabX - cw * 0.62, cabY - ch + 8 * scale);
    ctx.lineTo(cabX, cabY - ch - 78 * scale);
    ctx.lineTo(cabX + cw * 0.62, cabY - ch + 8 * scale);
    ctx.closePath();
    ctx.fill();
    // Glowing golden windows
    ctx.fillStyle = s.glowColor;
    ctx.globalAlpha = flick;
    ctx.fillRect(cabX - cw * 0.3, cabY - ch * 0.68, 42 * scale, 38 * scale);
    ctx.fillRect(cabX + cw * 0.1, cabY - ch * 0.68, 42 * scale, 38 * scale);
    ctx.globalAlpha = 1;
    // Snow ground hill
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.96, w * 0.85, h * 0.27, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (s.archetype === 'cosmos_planet') {
    drawStars(ctx, w, h, s.seed, phase, h);
    drawGlowOrb(ctx, w * 0.25, h * 0.28, w * 0.55, s.accentPrimary, s.skyHorizon, 0.35 * s.bloomIntensity);
    drawGlowOrb(ctx, w * 0.78, h * 0.72, w * 0.5, s.accentSecondary, s.skyMid, 0.3 * s.bloomIntensity);
    const pr = Math.min(w, h) * 0.24;
    const px = cx + Math.sin(phase) * 14 * scale;
    const py = h * 0.48 + Math.cos(phase) * 10 * scale;
    // Back ring half
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.34);
    ctx.strokeStyle = hexToRgba(s.glowColor, 0.5);
    ctx.lineWidth = 22 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 2.15, pr * 0.44, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Planet sphere
    drawGlowOrb(ctx, px, py, pr * 1.9, s.accentSecondary, s.accentPrimary, s.bloomIntensity * 0.62);
    const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.12, px, py, pr);
    pg.addColorStop(0, '#fff7ed');
    pg.addColorStop(0.28, s.accentSecondary);
    pg.addColorStop(0.75, s.accentPrimary);
    pg.addColorStop(1, '#05070e');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    // Front ring half
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.34);
    ctx.strokeStyle = hexToRgba(s.glowColor, 0.78);
    ctx.lineWidth = 22 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 2.15, pr * 0.44, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba('#ffffff', 0.48);
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.85, pr * 0.36, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    // Orbiting moon
    const mx = px + Math.cos(phase) * pr * 2.4;
    const my = py + Math.sin(phase) * pr * 0.68;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(mx, my, 20 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.archetype === 'mountain_waterfall') {
    drawGlowOrb(ctx, cx, h * 0.25, w * 0.5, '#fffbeb', s.glowColor, s.bloomIntensity * 0.72);
    if (s.lightingRays) drawGodRays(ctx, w, h, cx, h * 0.22, s.glowColor, phase, 0.14);
    // Layered mountain ridges
    ctx.fillStyle = '#141e30';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w * 0.24, h * 0.22);
    ctx.lineTo(w * 0.46, h * 0.42);
    ctx.lineTo(w * 0.72, h * 0.2);
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
    // Cliff walls flanking waterfall
    ctx.fillStyle = s.groundColor;
    ctx.fillRect(0, h * 0.38, w * 0.42, horizonY - h * 0.38 + 40);
    ctx.fillRect(w * 0.58, h * 0.36, w * 0.42, horizonY - h * 0.36 + 40);
    // Cascading animated waterfall ribbons
    const wfX = w * 0.42;
    const wfW = w * 0.16;
    const wfY = h * 0.38;
    const wfH = horizonY - wfY + 10;
    const wg = ctx.createLinearGradient(wfX, wfY, wfX, wfY + wfH);
    wg.addColorStop(0, '#ffffff');
    wg.addColorStop(0.5, s.accentSecondary);
    wg.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = wg;
    ctx.fillRect(wfX, wfY, wfW, wfH);
    for (let i = 0; i < 18; i++) {
      const rx = wfX + (i / 18) * wfW;
      const ry = wfY + ((u * 3 + i * 0.17) % 1) * wfH;
      ctx.fillStyle = hexToRgba('#ffffff', 0.6);
      ctx.fillRect(rx, ry, 4 * scale, 48 * scale);
    }
    // Mist plume at base
    for (let i = 0; i < 6; i++) {
      const mx = cx + Math.sin(phase + i * 1.1) * wfW * 0.8;
      drawGlowOrb(ctx, mx, horizonY, (120 + Math.sin(phase * 2 + i) * 30) * scale, '#f8fafc', s.accentSecondary, 0.35);
    }
  } else if (s.archetype === 'desert_sunset') {
    const sy = horizonY - 40 * scale + Math.sin(phase) * 14 * scale;
    drawGlowOrb(ctx, cx, sy, w * 0.52, '#fff7ed', s.glowColor, s.bloomIntensity);
    ctx.fillStyle = s.glowColor;
    ctx.beginPath();
    ctx.arc(cx, sy, 128 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (s.lightingRays) drawGodRays(ctx, w, h, cx, sy, s.glowColor, phase, 0.18);
    // Layered desert dunes
    for (let i = 0; i < 4; i++) {
      const dy = h * (0.58 + i * 0.095);
      ctx.fillStyle = i === 0 ? s.accentPrimary : i === 1 ? '#7c2d12' : i === 2 ? '#431407' : s.groundColor;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 40) {
        ctx.lineTo(x, dy + Math.sin(x * (0.003 + i * 0.001) + i * 1.9 + s.seed) * (58 - i * 8) * scale);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.archetype === 'sakura_temple') {
    drawGlowOrb(ctx, cx, h * 0.32, 260 * scale, '#fff1f2', s.accentPrimary, s.bloomIntensity * 0.72);
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.arc(cx, h * 0.32, 92 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Traditional pagoda silhouette
    const px = cx;
    const py = horizonY;
    ctx.fillStyle = s.groundColor;
    for (let tier = 0; tier < 4; tier++) {
      const tw = (220 - tier * 38) * scale;
      const th = 56 * scale;
      const ty = py - (tier + 1) * th - 10 * scale;
      ctx.fillRect(px - tw * 0.3, ty, tw * 0.6, th);
      ctx.beginPath();
      ctx.moveTo(px - tw * 0.62, ty + 14 * scale);
      ctx.quadraticCurveTo(px, ty - 18 * scale, px + tw * 0.62, ty + 14 * scale);
      ctx.lineTo(px + tw * 0.45, ty + 24 * scale);
      ctx.lineTo(px - tw * 0.45, ty + 24 * scale);
      ctx.closePath();
      ctx.fill();
      // Warm shoji window
      ctx.fillStyle = hexToRgba(s.glowColor, 0.8 + 0.2 * Math.sin(phase * 2 + tier));
      ctx.fillRect(px - tw * 0.14, ty + 22 * scale, tw * 0.28, 18 * scale);
      ctx.fillStyle = s.groundColor;
    }
    // Spire
    ctx.fillRect(px - 4 * scale, py - 290 * scale, 8 * scale, 60 * scale);
    // Blossom clusters framing corners
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? 0 : 1;
      const bx = side === 0 ? (i * 55) * scale : w - ((i - 4) * 55) * scale;
      const by = (65 + (i % 3) * 48) * scale + Math.sin(phase + i) * 8 * scale;
      drawGlowOrb(ctx, bx, by, 130 * scale, '#fbcfe8', s.accentPrimary, 0.42);
    }
  } else if (s.archetype === 'lantern_sky') {
    drawStars(ctx, w, h, s.seed, phase, horizonY);
    // Distant ridge
    ctx.fillStyle = s.groundColor;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= w; x += 60) {
      ctx.lineTo(x, horizonY - 40 * scale - Math.abs(Math.sin(x * 0.004 + s.seed)) * 75 * scale);
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
    // Rising floating sky lanterns
    const lPts = getParticles(s.seed + 77, 28);
    for (let i = 0; i < lPts.length; i++) {
      const p = lPts[i];
      const sp = Math.max(1, Math.round(p.s));
      const t = (u * sp + p.p / (Math.PI * 2)) % 1;
      const lx = p.x * w + Math.sin(phase * 2 + p.p) * 32 * scale;
      const ly = horizonY - t * (horizonY + 120 * scale);
      const sz = (14 + p.r * 22) * scale * (0.65 + (1 - t) * 0.55);
      drawGlowOrb(ctx, lx, ly, sz * 2.8, '#fff7ed', s.glowColor, 0.72 * s.bloomIntensity);
      ctx.fillStyle = s.glowColor;
      ctx.beginPath();
      ctx.roundRect(lx - sz * 0.42, ly - sz * 0.55, sz * 0.84, sz * 1.1, 6 * scale);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lx, ly + sz * 0.16, sz * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s.archetype === 'fire_phoenix') {
    drawGlowOrb(ctx, cx, h * 0.48, w * 0.52, s.glowColor, s.accentPrimary, s.bloomIntensity * 0.85);
    const py = h * 0.48 + Math.sin(phase) * 30 * scale;
    const flap = Math.sin(phase * 2) * 0.48;
    ctx.save();
    ctx.translate(cx, py);
    // Flowing flame tail ribbons
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = hexToRgba(i === 0 ? '#ffffff' : i % 2 === 0 ? s.glowColor : s.accentPrimary, 0.75);
      ctx.lineWidth = (16 - Math.abs(i) * 3) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 22 * scale);
      ctx.quadraticCurveTo(
        Math.sin(phase * 2 + i) * 90 * scale + i * 32 * scale,
        170 * scale,
        Math.cos(phase * 2 + i) * 60 * scale + i * 48 * scale,
        320 * scale
      );
      ctx.stroke();
    }
    // Sweeping wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-0.18 + flap);
      const wg = ctx.createLinearGradient(0, 0, 320 * scale, -140 * scale);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(0.42, s.glowColor);
      wg.addColorStop(1, s.accentPrimary);
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(140 * scale, -165 * scale, 330 * scale, -85 * scale);
      ctx.quadraticCurveTo(220 * scale, 18 * scale, 0, 48 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Body core
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(0, -10 * scale, 32 * scale, 64 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // cyber_prism (and fallback)
    drawGlowOrb(ctx, cx, h * 0.45, w * 0.48, s.accentPrimary, s.accentSecondary, s.bloomIntensity * 0.8);
    // Perspective obsidian grid floor
    ctx.strokeStyle = hexToRgba(s.accentSecondary, 0.35);
    ctx.lineWidth = 2 * scale;
    const gridY = horizonY;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 65 * scale, gridY);
      ctx.lineTo(cx + i * 260 * scale, h);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const t = (i + (u * 2) % 1) / 10;
      const y = gridY + t * t * (h - gridY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Rotating floating luminous prism
    const pr = Math.min(w, h) * 0.24;
    const py = h * 0.44 + Math.sin(phase) * 28 * scale;
    ctx.save();
    ctx.translate(cx, py);
    ctx.rotate(Math.sin(phase) * 0.16);
    const pg = ctx.createLinearGradient(-pr, -pr, pr, pr);
    pg.addColorStop(0, hexToRgba(s.accentPrimary, 0.92));
    pg.addColorStop(0.5, hexToRgba('#ffffff', 0.88));
    pg.addColorStop(1, hexToRgba(s.accentSecondary, 0.92));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(0, -pr * 1.15);
    ctx.lineTo(pr * 0.85, 0);
    ctx.lineTo(0, pr * 1.15);
    ctx.lineTo(-pr * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * scale;
    ctx.stroke();
    // Orbiting rings
    ctx.strokeStyle = hexToRgba(s.glowColor, 0.82);
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.45, pr * 0.36, phase * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

let scratchCanvas: HTMLCanvasElement | null = null;
function getScratch(w: number, h: number): HTMLCanvasElement {
  if (!scratchCanvas || scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return scratchCanvas;
}

export function renderGifUltraFrame(
  ctx: CanvasRenderingContext2D,
  scene: GifUltraSceneSpec,
  width: number,
  height: number,
  frameIdx: number,
  totalFrames: number,
  loopMode: GifUltraLoopMode,
  seamlessLoop: boolean,
  refImg?: HTMLImageElement | null
): void {
  const denom = Math.max(1, totalFrames);
  let u = (frameIdx % denom) / denom;
  if (loopMode === 'pingpong') {
    u = u <= 0.5 ? u * 2 : 2 - u * 2;
  }
  const phase = computeLoopPhase(frameIdx, totalFrames, loopMode, seamlessLoop, scene.speedMultiplier);

  // Subtle camera motion strictly transformed smoothly
  const strength = scene.cameraStrength * 0.032;
  let camX = 0;
  let camY = 0;
  let camScale = 1 + strength;
  if (scene.cameraMove === 'zoom_breathe') {
    camScale = 1 + strength * (1.2 + 0.8 * Math.sin(phase));
  } else if (scene.cameraMove === 'pan_sway') {
    camX = Math.sin(phase) * width * strength * 0.65;
  } else if (scene.cameraMove === 'orbit') {
    camX = Math.cos(phase) * width * strength * 0.45;
    camY = Math.sin(phase) * height * strength * 0.32;
  } else if (scene.cameraMove === 'tilt_rise') {
    camY = Math.sin(phase) * height * strength * 0.5;
  } else {
    camX = Math.sin(phase) * width * strength * 0.35;
    camY = Math.cos(phase) * height * strength * 0.22;
  }

  // Render scene into scratch canvas so mirror reflections & camera crop cleanly at exact 1080p
  const scratch = getScratch(width, height);
  const sctx = scratch.getContext('2d');
  if (!sctx) return;

  if (refImg && refImg.complete && refImg.naturalWidth > 0) {
    // Cover-crop reference photo seamlessly into exact 1080×1920 or 1920×1080
    const ir = refImg.naturalWidth / refImg.naturalHeight;
    const cr = width / height;
    let dw = width;
    let dh = height;
    if (ir > cr) {
      dh = height;
      dw = dh * ir;
    } else {
      dw = width;
      dh = dw / ir;
    }
    sctx.clearRect(0, 0, width, height);
    sctx.drawImage(refImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
    // Atmospheric color-grade tint + animated light sweep
    sctx.save();
    sctx.globalCompositeOperation = 'screen';
    const sweepX = ((u * 1.6) - 0.3) * width;
    drawGlowOrb(sctx, sweepX, height * 0.35, width * 0.55, scene.glowColor, scene.accentPrimary, scene.bloomIntensity * 0.36);
    sctx.restore();
    if (scene.lightingRays) drawGodRays(sctx, width, height, width * 0.5, 0, scene.glowColor, phase, 0.14);
  } else {
    drawArchetypeScene(sctx, width, height, scene, phase, u);
  }

  const horizonY = scene.waterReflection ? height * 0.6 : height * 0.74;
  ctx.save();
  ctx.fillStyle = scene.skyTop;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width * 0.5 + camX, height * 0.5 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-width * 0.5, -height * 0.5);
  ctx.drawImage(scratch, 0, 0);

  if (scene.waterReflection && !refImg) {
    drawWaterReflection(ctx, scratch, width, height, horizonY, scene.waterColor, phase, scene.glowColor, scene.bloomIntensity);
  }

  drawParticles(ctx, width, height, scene, u);
  ctx.restore();

  // Subtle cinema vignette
  if (scene.vignette > 0.02) {
    const vg = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.34,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.74
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.78, scene.vignette)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }
}

export function buildFallbackSceneLocally(prompt: string): GifUltraSceneSpec {
  const ql = prompt.toLowerCase();
  const isCity = /\b(city|tokyo|neon|cyber|street|night|rain|alley)\b/.test(ql);
  const isBridge = /\b(bridge|golden gate|san francisco|bay|ocean|sea)\b/.test(ql);
  const isJelly = /\b(jellyfish|deep|ocean|underwater|biolum|coral|whale)\b/.test(ql);
  const isAurora = /\b(aurora|northern lights|borealis|lake|pine|arctic)\b/.test(ql);
  const isCabin = /\b(cabin|snow|winter|cozy|fireplace|lodge)\b/.test(ql);
  const isSpace = /\b(space|planet|ring|saturn|galaxy|cosmos|nebula|moon)\b/.test(ql);
  const isWaterfall = /\b(waterfall|mountain|cliff|river|mist|valley)\b/.test(ql);
  const isDesert = /\b(desert|dune|sand|canyon|sunset|mars)\b/.test(ql);
  const isSakura = /\b(sakura|cherry|blossom|temple|pagoda|japan|kyoto)\b/.test(ql);
  const isLantern = /\b(lantern|festival|sky|glow|float)\b/.test(ql);
  const isFire = /\b(phoenix|fire|flame|dragon|ember|lava)\b/.test(ql);

  let h = 2166136261;
  for (let i = 0; i < prompt.length; i++) {
    h ^= prompt.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = (h >>> 0) % 1000000;

  if (isBridge) {
    return {
      title: prompt.slice(0, 60), mood: 'Golden Hour Fog', archetype: 'bridge_ocean', seed,
      skyTop: '#16213e', skyMid: '#6b3e5b', skyHorizon: '#f4a261', groundColor: '#1b1b2f', waterColor: '#0e2a47',
      accentPrimary: '#c0362c', accentSecondary: '#38bdf8', glowColor: '#ffd166', particleColor: '#fde68a',
      particleKind: 'steam', particleCount: 90, cameraMove: 'drift', cameraStrength: 0.55,
      lightingRays: true, waterReflection: true, bloomIntensity: 0.72, filmGrain: 0.1, vignette: 0.35,
      speedMultiplier: 1.0, fogDensity: 0.55, directorNote: 'Golden Gate silhouette with rolling bay fog & ocean reflections.',
      layerHints: ['Sunset sky', 'Bridge cables', 'Fog layers', 'Water ripples'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isJelly) {
    return {
      title: prompt.slice(0, 60), mood: 'Abyssal Bioluminescence', archetype: 'jellyfish_deep', seed,
      skyTop: '#020617', skyMid: '#041c32', skyHorizon: '#064663', groundColor: '#020617', waterColor: '#041c32',
      accentPrimary: '#e879f9', accentSecondary: '#22d3ee', glowColor: '#67e8f9', particleColor: '#a5f3fc',
      particleKind: 'plankton', particleCount: 150, cameraMove: 'tilt_rise', cameraStrength: 0.65,
      lightingRays: true, waterReflection: false, bloomIntensity: 0.85, filmGrain: 0.08, vignette: 0.45,
      speedMultiplier: 1.0, fogDensity: 0.3, directorNote: 'Pulsing translucent bells drifting through sunlit marine snow.',
      layerHints: ['God rays', 'Tentacles', 'Plankton glow'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isAurora) {
    return {
      title: prompt.slice(0, 60), mood: 'Nordic Night', archetype: 'aurora_lake', seed,
      skyTop: '#030712', skyMid: '#06283d', skyHorizon: '#134e4a', groundColor: '#07111a', waterColor: '#061a26',
      accentPrimary: '#34d399', accentSecondary: '#a78bfa', glowColor: '#6ee7b7', particleColor: '#f8fafc',
      particleKind: 'stars', particleCount: 140, cameraMove: 'pan_sway', cameraStrength: 0.55,
      lightingRays: false, waterReflection: true, bloomIntensity: 0.8, filmGrain: 0.08, vignette: 0.36,
      speedMultiplier: 1.0, fogDensity: 0.25, directorNote: 'Shimmering green-violet aurora ribbons mirrored on alpine water.',
      layerHints: ['Stars', 'Aurora ribbons', 'Pine ridge', 'Lake mirror'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isCabin) {
    return {
      title: prompt.slice(0, 60), mood: 'Twilight Hearth', archetype: 'cabin_snow', seed,
      skyTop: '#0b132b', skyMid: '#1c2541', skyHorizon: '#3a506b', groundColor: '#111827', waterColor: '#0f172a',
      accentPrimary: '#f97316', accentSecondary: '#93c5fd', glowColor: '#fbbf24', particleColor: '#f8fafc',
      particleKind: 'snow', particleCount: 180, cameraMove: 'zoom_breathe', cameraStrength: 0.5,
      lightingRays: false, waterReflection: false, bloomIntensity: 0.72, filmGrain: 0.1, vignette: 0.38,
      speedMultiplier: 0.9, fogDensity: 0.35, directorNote: 'Warm glowing timber cabin beneath drifting snow and rising smoke.',
      layerHints: ['Moonlit peaks', 'Chimney smoke', 'Glowing hearth', 'Snowfall'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isSpace) {
    return {
      title: prompt.slice(0, 60), mood: 'Orbital Cinema', archetype: 'cosmos_planet', seed,
      skyTop: '#020208', skyMid: '#0d0c22', skyHorizon: '#2a1647', groundColor: '#020208', waterColor: '#020208',
      accentPrimary: '#a855f7', accentSecondary: '#38bdf8', glowColor: '#fde68a', particleColor: '#f8fafc',
      particleKind: 'stars', particleCount: 160, cameraMove: 'orbit', cameraStrength: 0.6,
      lightingRays: false, waterReflection: false, bloomIntensity: 0.85, filmGrain: 0.08, vignette: 0.35,
      speedMultiplier: 1.0, fogDensity: 0.2, directorNote: 'Ringed gas giant slowly drifting through deep nebula light.',
      layerHints: ['Starfield', 'Nebula glow', 'Ringed planet', 'Orbiting moon'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isWaterfall) {
    return {
      title: prompt.slice(0, 60), mood: 'Misty Valley', archetype: 'mountain_waterfall', seed,
      skyTop: '#0f172a', skyMid: '#1e3a5f', skyHorizon: '#fbbf24', groundColor: '#0b1420', waterColor: '#0c2d48',
      accentPrimary: '#38bdf8', accentSecondary: '#7dd3fc', glowColor: '#fde68a', particleColor: '#e0f2fe',
      particleKind: 'steam', particleCount: 120, cameraMove: 'zoom_breathe', cameraStrength: 0.5,
      lightingRays: true, waterReflection: true, bloomIntensity: 0.7, filmGrain: 0.08, vignette: 0.32,
      speedMultiplier: 1.1, fogDensity: 0.45, directorNote: 'Cascading sunlit waterfall rising into glowing valley mist.',
      layerHints: ['Sun shafts', 'Cliff peaks', 'Water ribbons', 'Mist base'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isDesert) {
    return {
      title: prompt.slice(0, 60), mood: 'Amber Mirage', archetype: 'desert_sunset', seed,
      skyTop: '#1f102e', skyMid: '#9a3412', skyHorizon: '#fbbf24', groundColor: '#1c0a04', waterColor: '#1c0a04',
      accentPrimary: '#ea580c', accentSecondary: '#facc15', glowColor: '#fef08a', particleColor: '#fed7aa',
      particleKind: 'dust' as 'steam', particleCount: 110, cameraMove: 'pan_sway', cameraStrength: 0.55,
      lightingRays: true, waterReflection: false, bloomIntensity: 0.76, filmGrain: 0.14, vignette: 0.38,
      speedMultiplier: 0.9, fogDensity: 0.35, directorNote: 'Sculptural golden sand dunes lit by a glowing desert horizon.',
      layerHints: ['Sunset orb', 'God rays', 'Dune ridges'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isSakura) {
    return {
      title: prompt.slice(0, 60), mood: 'Spring Moon', archetype: 'sakura_temple', seed,
      skyTop: '#1a1033', skyMid: '#4c1d5e', skyHorizon: '#f472b6', groundColor: '#110a1c', waterColor: '#1e1033',
      accentPrimary: '#f472b6', accentSecondary: '#fda4af', glowColor: '#fde68a', particleColor: '#fce7f3',
      particleKind: 'sakura', particleCount: 150, cameraMove: 'drift', cameraStrength: 0.5,
      lightingRays: false, waterReflection: true, bloomIntensity: 0.74, filmGrain: 0.08, vignette: 0.35,
      speedMultiplier: 0.95, fogDensity: 0.3, directorNote: 'Pagoda silhouette beneath a glowing moon and drifting cherry blossoms.',
      layerHints: ['Full moon', 'Pagoda tiers', 'Blossom canopy', 'Falling petals'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isLantern) {
    return {
      title: prompt.slice(0, 60), mood: 'Festival Night', archetype: 'lantern_sky', seed,
      skyTop: '#050816', skyMid: '#1e1b4b', skyHorizon: '#7c2d12', groundColor: '#090714', waterColor: '#14112e',
      accentPrimary: '#f97316', accentSecondary: '#fbbf24', glowColor: '#fed7aa', particleColor: '#fef3c7',
      particleKind: 'embers', particleCount: 95, cameraMove: 'tilt_rise', cameraStrength: 0.55,
      lightingRays: false, waterReflection: true, bloomIntensity: 0.85, filmGrain: 0.08, vignette: 0.4,
      speedMultiplier: 1.0, fogDensity: 0.25, directorNote: 'Warm glowing lanterns ascending over a tranquil reflecting bay.',
      layerHints: ['Star sky', 'Rising lanterns', 'Lake reflection'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isFire) {
    return {
      title: prompt.slice(0, 60), mood: 'Solar Rebirth', archetype: 'fire_phoenix', seed,
      skyTop: '#0a0404', skyMid: '#3b0c0c', skyHorizon: '#b91c1c', groundColor: '#0a0404', waterColor: '#1a0606',
      accentPrimary: '#f97316', accentSecondary: '#ef4444', glowColor: '#fde047', particleColor: '#fdba74',
      particleKind: 'embers', particleCount: 200, cameraMove: 'zoom_breathe', cameraStrength: 0.72,
      lightingRays: true, waterReflection: false, bloomIntensity: 0.92, filmGrain: 0.12, vignette: 0.45,
      speedMultiplier: 1.2, fogDensity: 0.28, directorNote: 'Articulated radiant phoenix soaring upward through golden embers.',
      layerHints: ['Solar halo', 'Wing motion', 'Flame trails', 'Rising embers'], modelUsed: 'local', aiDirected: false,
    };
  }
  if (isCity) {
    return {
      title: prompt.slice(0, 60), mood: 'Midnight Neon', archetype: 'neon_city', seed,
      skyTop: '#060718', skyMid: '#181038', skyHorizon: '#581c87', groundColor: '#070812', waterColor: '#0d0c24',
      accentPrimary: '#ff2e88', accentSecondary: '#22d3ee', glowColor: '#ffd166', particleColor: '#bae6fd',
      particleKind: 'rain', particleCount: 190, cameraMove: 'drift', cameraStrength: 0.65,
      lightingRays: false, waterReflection: true, bloomIntensity: 0.85, filmGrain: 0.1, vignette: 0.4,
      speedMultiplier: 1.15, fogDensity: 0.35, directorNote: 'Rain-slicked midnight skyline with neon reflections & passing traffic trails.',
      layerHints: ['Skyline depth', 'Traffic trails', 'Rain streaks', 'Wet reflections'], modelUsed: 'local', aiDirected: false,
    };
  }
  return {
    title: prompt.slice(0, 60), mood: 'Luminous Glass', archetype: 'cyber_prism', seed,
    skyTop: '#050816', skyMid: '#151236', skyHorizon: '#312e81', groundColor: '#060914', waterColor: '#0b1120',
    accentPrimary: '#f43f5e', accentSecondary: '#38bdf8', glowColor: '#fcd34d', particleColor: '#e2e8f0',
    particleKind: 'sparks', particleCount: 130, cameraMove: 'orbit', cameraStrength: 0.62,
    lightingRays: true, waterReflection: false, bloomIntensity: 0.85, filmGrain: 0.08, vignette: 0.36,
    speedMultiplier: 1.0, fogDensity: 0.25, directorNote: 'Floating crystalline prism orbiting over a luminous perspective horizon.',
    layerHints: ['Obsidian grid', 'Rotating prism', 'Orbital rings', 'Sparks'], modelUsed: 'local', aiDirected: false,
  };
}
