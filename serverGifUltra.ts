import type { Request, Response } from "express";
import type { GoogleGenAI } from "@google/genai";

export type GifUltraArchetype =
  | "neon_city"
  | "bridge_ocean"
  | "jellyfish_deep"
  | "aurora_lake"
  | "cabin_snow"
  | "cosmos_planet"
  | "mountain_waterfall"
  | "desert_sunset"
  | "sakura_temple"
  | "lantern_sky"
  | "cyber_prism"
  | "fire_phoenix";

export type GifUltraParticleKind =
  | "rain"
  | "snow"
  | "embers"
  | "fireflies"
  | "sakura"
  | "plankton"
  | "stars"
  | "sparks"
  | "steam";

export type GifUltraCameraMove = "drift" | "zoom_breathe" | "pan_sway" | "orbit" | "tilt_rise";

export interface GifUltraSceneSpec {
  title: string;
  mood: string;
  archetype: GifUltraArchetype;
  seed: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  groundColor: string;
  waterColor: string;
  accentPrimary: string;
  accentSecondary: string;
  glowColor: string;
  particleColor: string;
  particleKind: GifUltraParticleKind;
  particleCount: number;
  cameraMove: GifUltraCameraMove;
  cameraStrength: number;
  lightingRays: boolean;
  waterReflection: boolean;
  bloomIntensity: number;
  filmGrain: number;
  vignette: number;
  speedMultiplier: number;
  fogDensity: number;
  directorNote: string;
  layerHints: string[];
  modelUsed: string;
  aiDirected: boolean;
}

const ARCHETYPES: GifUltraArchetype[] = [
  "neon_city",
  "bridge_ocean",
  "jellyfish_deep",
  "aurora_lake",
  "cabin_snow",
  "cosmos_planet",
  "mountain_waterfall",
  "desert_sunset",
  "sakura_temple",
  "lantern_sky",
  "cyber_prism",
  "fire_phoenix",
];

const PARTICLES: GifUltraParticleKind[] = [
  "rain",
  "snow",
  "embers",
  "fireflies",
  "sakura",
  "plankton",
  "stars",
  "sparks",
  "steam",
];

const CAMERAS: GifUltraCameraMove[] = ["drift", "zoom_breathe", "pan_sway", "orbit", "tilt_rise"];

function safeHex(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function hashPrompt(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000000;
}

function sanitizeSceneSpec(raw: Record<string, unknown>, prompt: string, modelUsed: string): GifUltraSceneSpec {
  const archRaw = String(raw.archetype || "");
  const archetype: GifUltraArchetype = ARCHETYPES.includes(archRaw as GifUltraArchetype)
    ? (archRaw as GifUltraArchetype)
    : "cyber_prism";

  const partRaw = String(raw.particleKind || "");
  const particleKind: GifUltraParticleKind = PARTICLES.includes(partRaw as GifUltraParticleKind)
    ? (partRaw as GifUltraParticleKind)
    : "stars";

  const camRaw = String(raw.cameraMove || "");
  const cameraMove: GifUltraCameraMove = CAMERAS.includes(camRaw as GifUltraCameraMove)
    ? (camRaw as GifUltraCameraMove)
    : "drift";

  const layerHints = Array.isArray(raw.layerHints)
    ? raw.layerHints.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 6)
    : ["Volumetric sky gradient", "Parallax horizon depth", "Hero animated focal layer", "Atmospheric particles"];

  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 72) : prompt.slice(0, 64),
    mood: typeof raw.mood === "string" && raw.mood.trim() ? raw.mood.trim().slice(0, 48) : "Cinematic Atmospheric",
    archetype,
    seed: Number.isFinite(Number(raw.seed)) ? Math.abs(Math.round(Number(raw.seed))) % 1000000 : hashPrompt(prompt),
    skyTop: safeHex(raw.skyTop, "#070b18"),
    skyMid: safeHex(raw.skyMid, "#181f3d"),
    skyHorizon: safeHex(raw.skyHorizon, "#4c2a62"),
    groundColor: safeHex(raw.groundColor, "#0a0f1c"),
    waterColor: safeHex(raw.waterColor, "#0c1d33"),
    accentPrimary: safeHex(raw.accentPrimary, "#ff4f8b"),
    accentSecondary: safeHex(raw.accentSecondary, "#38bdf8"),
    glowColor: safeHex(raw.glowColor, "#ffd166"),
    particleColor: safeHex(raw.particleColor, "#f8fafc"),
    particleKind,
    particleCount: Math.round(clampNum(raw.particleCount, 40, 260, 140)),
    cameraMove,
    cameraStrength: clampNum(raw.cameraStrength, 0.2, 1.2, 0.65),
    lightingRays: typeof raw.lightingRays === "boolean" ? raw.lightingRays : true,
    waterReflection: typeof raw.waterReflection === "boolean" ? raw.waterReflection : true,
    bloomIntensity: clampNum(raw.bloomIntensity, 0.15, 1.0, 0.62),
    filmGrain: clampNum(raw.filmGrain, 0, 0.45, 0.12),
    vignette: clampNum(raw.vignette, 0.1, 0.75, 0.36),
    speedMultiplier: clampNum(raw.speedMultiplier, 0.45, 1.9, 1.0),
    fogDensity: clampNum(raw.fogDensity, 0.05, 0.85, 0.32),
    directorNote:
      typeof raw.directorNote === "string" && raw.directorNote.trim()
        ? raw.directorNote.trim().slice(0, 220)
        : "Layered 1080p looping composition with balanced highlights and clean dither tonal ramps.",
    layerHints,
    modelUsed,
    aiDirected: true,
  };
}

export async function handleGifUltraDirect(
  req: Request,
  res: Response,
  getAiClient: () => GoogleGenAI | null
): Promise<void> {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Secrets to direct GIF Ultra 1080p scenes.",
    });
    return;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body = (req.body ?? {}) as Record<string, any>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    res.status(400).json({ error: "Missing GIF prompt." });
    return;
  }

  const format = body.format === "16:9" ? "16:9" : "9:16";
  const width = format === "16:9" ? 1920 : 1080;
  const height = format === "16:9" ? 1080 : 1920;
  const durationSec = clampNum(body.durationSec, 0.5, 20, 6);
  const fps = [24, 30, 60, 120].includes(Number(body.fps)) ? Number(body.fps) : 30;
  const dither = body.dither === "bayer8" || body.dither === "atkinson" ? body.dither : "floyd";

  const refRaw = typeof body.referenceImage?.data === "string" ? body.referenceImage.data.trim() : "";
  const refMime =
    typeof body.referenceImage?.mimeType === "string" && /^image\/(png|jpeg|webp)$/i.test(body.referenceImage.mimeType)
      ? body.referenceImage.mimeType
      : "image/png";
  const hasRef = refRaw.length > 32 && refRaw.length < 8_000_000;

  const systemInstruction = `You are GIF Ultra 1080p Art Director — a cinematic lighting, color-grading, and motion choreographer designing seamless looping ${width}×${height} (${format}) animations for high-bit-dithered GIF encoding.
Pick the single best visual archetype from: ${ARCHETYPES.join(", ")}.
Pick the best atmospheric particle kind from: ${PARTICLES.join(", ")}.
Pick the best camera motion from: ${CAMERAS.join(", ")}.
Design a cohesive, rich, cinema-grade hex color palette tailored specifically to the user's prompt (avoid muddy low-contrast grays; create smooth tonal sky ramps ideal for ${dither} dithering and crisp rim highlights).
Return strictly valid JSON matching the requested schema.`;

  const textPrompt = `Prompt: "${prompt}"
Target Format: ${format} (${width}×${height}, strictly 1080p)
Duration: ${durationSec}s at ${fps} fps
Dither Mode: ${dither}
${hasRef ? "A reference image is attached — match its exact color harmony, lighting mood, contrast, and atmosphere." : ""}
Design the complete scene specification now.`;

  const schema = {
    type: "object" as const,
    properties: {
      title: { type: "string" as const },
      mood: { type: "string" as const },
      archetype: { type: "string" as const, enum: ARCHETYPES },
      seed: { type: "integer" as const },
      skyTop: { type: "string" as const },
      skyMid: { type: "string" as const },
      skyHorizon: { type: "string" as const },
      groundColor: { type: "string" as const },
      waterColor: { type: "string" as const },
      accentPrimary: { type: "string" as const },
      accentSecondary: { type: "string" as const },
      glowColor: { type: "string" as const },
      particleColor: { type: "string" as const },
      particleKind: { type: "string" as const, enum: PARTICLES },
      particleCount: { type: "integer" as const },
      cameraMove: { type: "string" as const, enum: CAMERAS },
      cameraStrength: { type: "number" as const },
      lightingRays: { type: "boolean" as const },
      waterReflection: { type: "boolean" as const },
      bloomIntensity: { type: "number" as const },
      filmGrain: { type: "number" as const },
      vignette: { type: "number" as const },
      speedMultiplier: { type: "number" as const },
      fogDensity: { type: "number" as const },
      directorNote: { type: "string" as const },
      layerHints: { type: "array" as const, items: { type: "string" as const } },
    },
    required: [
      "title",
      "mood",
      "archetype",
      "skyTop",
      "skyMid",
      "skyHorizon",
      "groundColor",
      "waterColor",
      "accentPrimary",
      "accentSecondary",
      "glowColor",
      "particleColor",
      "particleKind",
      "particleCount",
      "cameraMove",
      "lightingRays",
      "waterReflection",
      "directorNote",
      "layerHints",
    ],
  };

  const input = hasRef
    ? [
        { type: "image" as const, mime_type: refMime, data: refRaw },
        { type: "text" as const, text: textPrompt },
      ]
    : textPrompt;

  const tryModel = async (model: string, thinking: "low" | "minimal", timeoutMs: number) => {
    const interaction = await ai.interactions.create(
      {
        model,
        input,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: thinking },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        store: false,
      },
      { maxRetries: 0, timeout: timeoutMs }
    );
    const jsonText = interaction.output_text?.trim() || "";
    if (!jsonText) throw new Error("Model returned an empty scene specification.");
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    return sanitizeSceneSpec(parsed, prompt, model);
  };

  try {
    const scene = await tryModel("gemini-helium", "low", 25000);
    res.json({ ok: true, scene });
  } catch (err1) {
    try {
      const scene = await tryModel("gemini-3.5-flash-lite", "minimal", 15000);
      res.json({ ok: true, scene });
    } catch (err2) {
      const msg =
        err2 instanceof Error
          ? err2.message
          : err1 instanceof Error
          ? err1.message
          : "AI scene direction failed.";
      res.status(502).json({ error: msg });
    }
  }
}
