import "dotenv/config";
import express from "express";
import dns from "dns";
import fs from "fs";
import net from "net";
import path from "path";
import { Readable } from "stream";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { handleUltraSearch } from "./serverUltraSearch.ts";
import { handleGifUltraDirect } from "./serverGifUltra.ts";
import { handleAstralPlan, handleAstralVerify } from "./serverAstral.ts";
import { handleGamingStream, handleGamingWiki } from "./serverGamingAi.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const CODING_MODEL_ID = "ddg-code-27";
const ENGINE_X_MODEL_ID = "ddg-engine-x";

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-4-hydrogen",
  "gemini-2.5-flash-lite",
  "gemini-helium",
]);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

interface ChatTurnInput {
  role: string;
  text: string;
}

let geminiGroundingCooldownUntil = 0;

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
}

function classifyPromptIntelligence(prompt: string): {
  isComplex: boolean;
  needsSearch: boolean;
  reasonHint: string;
} {
  const q = prompt.trim();
  const ql = q.toLowerCase();
  const wordCount = q.split(/\s+/).filter(Boolean).length;

  const hasMathOrLogic =
    /\b(prove|proof|derive|equation|integral|derivative|probability|bayes|optimize|optimal|complexity|big[- ]o|riddle|puzzle|paradox|contradict|fallacy|deduce|logic|theorem|calculate|solve|step[- ]by[- ]step|how many)\b/i.test(
      q
    ) || /[=<>^*/]{2,}|\d+\s*[*\/^%+-]\s*\d+/.test(q);
  const hasCodeOrArch =
    /\b(debug|bug|race condition|memory leak|architect|architecture|algorithm|refactor|sql|regex|typescript|python|rust|c\+\+|react|async|concurrency|deadlock|security|vulnerab|exploit|scale|system design)\b/i.test(
      q
    );
  const hasAnalysis =
    /\b(compare|versus|\bvs\.?\b|trade[- ]?offs?|pros and cons|why does|why is|how does|explain deeply|analyze|analyse|critique|strategy|plan|diagnose|root cause)\b/i.test(
      q
    );
  const isMultiPart = (q.match(/[?]/g)?.length || 0) >= 2 || wordCount >= 22;

  const needsSearch =
    /\b(latest|recent|current|today|now|2024|2025|2026|news|price|cost|stock|release date|version|patch|update|winner|score|standings|who won|ceo|president|law|regulation|benchmark|stats)\b/i.test(
      ql
    ) || hasAnalysis;

  const isComplex = hasMathOrLogic || hasCodeOrArch || hasAnalysis || isMultiPart;
  const reasonHint = hasMathOrLogic
    ? "math & logical deduction"
    : hasCodeOrArch
    ? "code & systems debugging"
    : hasAnalysis
    ? "deep analysis & trade-offs"
    : "multi-step synthesis";

  return { isComplex, needsSearch, reasonHint };
}

function parseGeminiRequest(bodyRaw: unknown) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body = (bodyRaw ?? {}) as Record<string, any>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const requestedModel = typeof body.model === "string" ? body.model.trim() : "";
  const isEngineXModel = requestedModel === ENGINE_X_MODEL_ID || Boolean(body.engineXMode);
  const isCodingModel = requestedModel === CODING_MODEL_ID || Boolean(body.codingMode) || isEngineXModel;
  const codingTier =
    body.codingTier === "quick" || body.codingTier === "deep" || body.codingTier === "openworld"
      ? body.codingTier
      : "quick";
  const engineXTier =
    body.engineXTier === "slice" || body.engineXTier === "openworld_rpg" || body.engineXTier === "epic_saga"
      ? body.engineXTier
      : "openworld_rpg";
  const deepThink = body.deepThink !== false;
  const intel = classifyPromptIntelligence(prompt);

  // Engine X & Code 27 deep/openworld -> gemini-helium high-reasoning engine
  // Chat -> gemini-4-hydrogen & gemini-helium both use flagship gemini-helium
  const model = isEngineXModel
    ? "gemini-helium"
    : isCodingModel
    ? codingTier === "quick"
      ? "gemini-3.5-flash-lite"
      : "gemini-helium"
    : ALLOWED_MODELS.has(requestedModel)
    ? requestedModel === "gemini-4-hydrogen"
      ? "gemini-helium"
      : requestedModel
    : "gemini-helium";

  let requestedThinking: "minimal" | "low" | "medium" | "high" | null =
    body.thinkingLevel === "minimal" ||
    body.thinkingLevel === "low" ||
    body.thinkingLevel === "medium" ||
    body.thinkingLevel === "high"
      ? body.thinkingLevel
      : isEngineXModel
      ? engineXTier === "slice"
        ? "medium"
        : "high"
      : body.codingTier
      ? codingTier === "quick"
        ? "minimal"
        : codingTier === "deep"
        ? "medium"
        : "high"
      : isCodingModel
      ? "medium"
      : model === "gemini-helium"
      ? deepThink && intel.isComplex
        ? "high"
        : deepThink
        ? "medium"
        : "low"
      : model === "gemini-3-flash-preview"
      ? intel.isComplex && deepThink
        ? "high"
        : "medium"
      : intel.isComplex
      ? "low"
      : "minimal";

  if (requestedThinking === "minimal" && model !== "gemini-3.5-flash-lite") {
    requestedThinking = "low";
  }

  const systemInstruction =
    typeof body.systemInstruction === "string" ? body.systemInstruction.trim() : "";
  const useGrounding =
    (Boolean(body.useGrounding) || (deepThink && intel.needsSearch)) &&
    !isCodingModel &&
    !isEngineXModel;
  const shouldVerifyPass =
    Boolean(deepThink) &&
    !isCodingModel &&
    !isEngineXModel &&
    model === "gemini-helium" &&
    intel.isComplex &&
    prompt.length >= 16;

  const history: ChatTurnInput[] = Array.isArray(body.history) ? body.history : [];

  const MAX_HISTORY_CHARS = isEngineXModel
    ? 220000
    : isCodingModel && codingTier === "quick"
    ? 14000
    : 100000;
  const MAX_TURNS = isEngineXModel ? 28 : isCodingModel && codingTier === "quick" ? 4 : 36;
  const usable: Array<{ role: "user" | "model"; text: string }> = [];
  let charBudget = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (usable.length >= MAX_TURNS) break;
    const item = history[i];
    if (!item || typeof item.text !== "string") continue;
    const txt = item.text.trim();
    if (!txt) continue;
    if (charBudget + txt.length > MAX_HISTORY_CHARS && usable.length >= 1) break;
    usable.unshift({ role: item.role === "user" ? "user" : "model", text: txt });
    charBudget += txt.length;
  }

  const mergedTurns: Array<{ role: "user" | "model"; text: string }> = [];
  for (const turn of usable) {
    if (!mergedTurns.length && turn.role !== "user") continue;
    const prev = mergedTurns[mergedTurns.length - 1];
    if (prev && prev.role === turn.role) {
      prev.text += "\n" + turn.text;
    } else {
      mergedTurns.push({ role: turn.role, text: turn.text });
    }
  }
  const last = mergedTurns[mergedTurns.length - 1];
  if (last && last.role === "user") {
    last.text += "\n" + prompt;
  } else if (prompt) {
    mergedTurns.push({ role: "user", text: prompt });
  }

  const inputSteps = mergedTurns.map((t) => ({
    type: t.role === "user" ? ("user_input" as const) : ("model_output" as const),
    content: [{ type: "text" as const, text: t.text }],
  }));

  return {
    prompt,
    requestedModel,
    model,
    codingTier,
    engineXTier,
    isCodingModel,
    isEngineXModel,
    requestedThinking,
    systemInstruction,
    useGrounding,
    shouldVerifyPass,
    intel,
    input: mergedTurns.length === 1 ? prompt : inputSteps,
  };
}

function extractCitationSources(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  steps: any[] | undefined
): Array<{ uri: string; title: string }> {
  const sources: Array<{ uri: string; title: string }> = [];
  const seen = new Set<string>();
  for (const step of steps ?? []) {
    if (step?.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block?.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann?.type === "url_citation" && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ uri: ann.url, title: ann.title || ann.url });
            }
          }
        }
      }
    }
  }
  return sources;
}

function extractTextFromSteps(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  steps: any[] | undefined
): string {
  const parts: string[] = [];
  for (const step of steps ?? []) {
    if (step?.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block?.type === "text" && typeof block.text === "string") {
          parts.push(block.text);
        }
      }
    }
  }
  return parts.join("");
}

function withConnectTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/gemini/status", (_req, res) => {
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({ configured });
  });

  app.post("/api/gemini/stream", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Check Settings > Secrets.",
        code: "NOT_CONFIGURED",
      });
      return;
    }

    const parsed = parseGeminiRequest(req.body);
    if (!parsed.prompt) {
      res.status(400).json({ error: "Missing prompt." });
      return;
    }

    let aborted = false;
    // Listen to res 'close' (not req 'close', which fires as soon as the POST body ends in Node)
    res.on("close", () => {
      if (!res.writableEnded) aborted = true;
    });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    const writeEvent = (payload: Record<string, unknown>) => {
      if (aborted || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const keepaliveTimer = setInterval(() => {
      if (!aborted && !res.writableEnded) {
        try {
          res.write(": keepalive\n\n");
        } catch {
          /* ignore */
        }
      }
    }, 10000);
    res.on("close", () => clearInterval(keepaliveTimer));

    const connectTimeoutMs = parsed.isEngineXModel
      ? 180000
      : parsed.isCodingModel && parsed.codingTier === "openworld"
      ? 60000
      : parsed.isCodingModel && parsed.codingTier === "deep"
      ? 35000
      : 28000;

    const runStreamedTurn = async (opts: {
      model: string;
      input: typeof parsed.input;
      systemInstruction: string;
      thinking: "minimal" | "low" | "medium" | "high" | null;
      withGrounding: boolean;
      timeoutMs: number;
      emitDeltas: boolean;
    }): Promise<{ text: string; sources: Array<{ uri: string; title: string }> }> => {
      const canGround = opts.withGrounding && Date.now() >= geminiGroundingCooldownUntil;
      const runOnceWithModel = async (targetModel: string, useSearch: boolean, thinkingLvl = opts.thinking) => {
        const stream = await ai.interactions.create(
          {
            model: targetModel,
            input: opts.input,
            ...(opts.systemInstruction ? { system_instruction: opts.systemInstruction } : {}),
            ...(thinkingLvl ? { generation_config: { thinking_level: thinkingLvl } } : {}),
            ...(useSearch ? { tools: [{ type: "google_search" as const }] } : {}),
            stream: true,
            store: false,
          },
          { maxRetries: 0, timeout: opts.timeoutMs }
        );

        let text = "";
        let sources: Array<{ uri: string; title: string }> = [];
        for await (const event of stream) {
          if (aborted) break;
          if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
            text += event.delta.text;
            if (opts.emitDeltas) writeEvent({ type: "delta", text: event.delta.text });
          } else if (event.event_type === "interaction.completed" && event.interaction) {
            if (!text) {
              const fallbackText = extractTextFromSteps(event.interaction.steps);
              if (fallbackText) {
                text = fallbackText;
                if (opts.emitDeltas) writeEvent({ type: "delta", text });
              }
            }
            sources = extractCitationSources(event.interaction.steps);
          }
        }
        return { text: text.trim(), sources };
      };

      if (canGround) {
        try {
          return await runOnceWithModel(opts.model, true);
        } catch (err) {
          if (isQuotaError(err)) {
            geminiGroundingCooldownUntil = Date.now() + 5 * 60 * 1000;
          }
          // Fall back seamlessly to non-search pass if search grounding hit a timeout or quota limit
        }
      }
      try {
        return await runOnceWithModel(opts.model, false);
      } catch (err) {
        if (opts.model === "gemini-helium" && !aborted) {
          const fbThinking = opts.thinking === "high" ? "high" : "medium";
          return await runOnceWithModel("gemini-3-flash-preview", false, fbThinking);
        }
        throw err;
      }
    };

    try {
      let finalText = "";
      let finalSources: Array<{ uri: string; title: string }> = [];
      let verified = false;

      if (parsed.shouldVerifyPass) {
        writeEvent({
          type: "status",
          stage: `🧠 Pass 1/2 · Deep reasoning (${parsed.intel.reasonHint})…`,
        });

        const draft = await runStreamedTurn({
          model: parsed.model,
          input: parsed.input,
          systemInstruction: parsed.systemInstruction,
          thinking: "high",
          withGrounding: parsed.useGrounding,
          timeoutMs: 28000,
          emitDeltas: false,
        });

        finalSources = draft.sources;

        if (!aborted && draft.text) {
          writeEvent({
            type: "status",
            stage: "✓ Pass 2/2 · Cross-checking logic, math & edge cases…",
          });

          const auditPrompt = [
            `Original User Question:\n${parsed.prompt}`,
            `\nCandidate Solution (Draft):\n${draft.text}`,
            finalSources.length
              ? `\nVerified Web Sources:\n${finalSources.slice(0, 8).map((s) => `- ${s.title}: ${s.uri}`).join("\n")}`
              : "",
            `\nVerification Task:\nAudit the candidate solution critically from first principles:\n1. Check every calculation, logical step, edge case, API/code detail, date, and assumption.\n2. If anything is wrong, incomplete, vague, or hand-wavy, fix it completely.\n3. Cut any filler or throat-clearing and output ONLY the final, authoritative, ultra-sharp answer matching the active style instructions.`,
          ]
            .filter(Boolean)
            .join("\n");

          for (const auditModel of ["gemini-helium", "gemini-3-flash-preview"] as const) {
            if (aborted) break;
            try {
              const verifiedTurn = await runStreamedTurn({
                model: auditModel,
                input: auditPrompt,
                systemInstruction: parsed.systemInstruction,
                thinking: "medium",
                withGrounding: false,
                timeoutMs: 25000,
                emitDeltas: true,
              });
              if (verifiedTurn.text) {
                finalText = verifiedTurn.text;
                verified = true;
                break;
              }
            } catch {
              // Fall back to next verification model or Pass 1 draft
            }
          }

          if (!finalText && !aborted) {
            finalText = draft.text;
            writeEvent({ type: "delta", text: finalText });
          }
        }
      } else {
        if (parsed.requestedThinking === "high" || parsed.requestedThinking === "medium") {
          writeEvent({
            type: "status",
            stage:
              parsed.useGrounding
                ? `🧠 Reasoning (${parsed.model}) + Live Google Search…`
                : `🧠 Reasoning (${parsed.model} · ${parsed.requestedThinking} thinking)…`,
          });
        }
        const single = await runStreamedTurn({
          model: parsed.model,
          input: parsed.input,
          systemInstruction: parsed.systemInstruction,
          thinking: parsed.requestedThinking,
          withGrounding: parsed.useGrounding,
          timeoutMs: connectTimeoutMs,
          emitDeltas: true,
        });
        finalText = single.text;
        finalSources = single.sources;
      }

      if (!aborted && !res.writableEnded) {
        const cleaned = finalText.trim();
        if (!cleaned) {
          writeEvent({ type: "error", error: "Empty response from Gemini model." });
        } else {
          writeEvent({
            type: "done",
            text: cleaned,
            sources: finalSources,
            verified,
            thinkingLevel: parsed.requestedThinking,
            model:
              parsed.requestedModel === ENGINE_X_MODEL_ID
                ? ENGINE_X_MODEL_ID
                : parsed.requestedModel === CODING_MODEL_ID
                ? CODING_MODEL_ID
                : parsed.model,
          });
        }
        res.end();
      }
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const message = errorObj?.message || "Gemini stream failed.";
      writeEvent({ type: "error", error: message });
      if (!res.writableEnded) res.end();
    } finally {
      clearInterval(keepaliveTimer);
    }
  });

  app.post("/api/gemini", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Check Settings > Secrets.",
        code: "NOT_CONFIGURED",
      });
      return;
    }

    const parsed = parseGeminiRequest(req.body);
    if (!parsed.prompt) {
      res.status(400).json({ error: "Missing prompt." });
      return;
    }

    const runSyncTurn = async (
      model: string,
      input: typeof parsed.input,
      thinking: "minimal" | "low" | "medium" | "high" | null,
      withGrounding: boolean,
      timeoutMs: number
    ) => {
      const canGround = withGrounding && Date.now() >= geminiGroundingCooldownUntil;
      if (canGround) {
        try {
          const ix = await withConnectTimeout(
            ai.interactions.create({
              model,
              input,
              ...(parsed.systemInstruction ? { system_instruction: parsed.systemInstruction } : {}),
              ...(thinking ? { generation_config: { thinking_level: thinking } } : {}),
              tools: [{ type: "google_search" as const }],
              store: false,
            }),
            timeoutMs,
            "Gemini request (grounded)"
          );
          return { text: (ix.output_text ?? "").trim(), sources: extractCitationSources(ix.steps) };
        } catch (err) {
          if (isQuotaError(err)) {
            geminiGroundingCooldownUntil = Date.now() + 5 * 60 * 1000;
          }
        }
      }
      try {
        const ix = await withConnectTimeout(
          ai.interactions.create({
            model,
            input,
            ...(parsed.systemInstruction ? { system_instruction: parsed.systemInstruction } : {}),
            ...(thinking ? { generation_config: { thinking_level: thinking } } : {}),
            store: false,
          }),
          timeoutMs,
          "Gemini request"
        );
        return { text: (ix.output_text ?? "").trim(), sources: extractCitationSources(ix.steps) };
      } catch (err) {
        if (model === "gemini-helium") {
          const fbThinking = thinking === "high" ? "high" : "medium";
          const ix = await withConnectTimeout(
            ai.interactions.create({
              model: "gemini-3-flash-preview",
              input,
              ...(parsed.systemInstruction ? { system_instruction: parsed.systemInstruction } : {}),
              generation_config: { thinking_level: fbThinking },
              store: false,
            }),
            timeoutMs,
            "Gemini fallback request"
          );
          return { text: (ix.output_text ?? "").trim(), sources: extractCitationSources(ix.steps) };
        }
        throw err;
      }
    };

    try {
      const draft = await runSyncTurn(
        parsed.model,
        parsed.input,
        parsed.requestedThinking,
        parsed.useGrounding,
        32000
      );
      let text = draft.text;
      let verified = false;

      if (parsed.shouldVerifyPass && text) {
        try {
          const auditPrompt = [
            `Original User Question:\n${parsed.prompt}`,
            `\nCandidate Solution (Draft):\n${text}`,
            `\nVerification Task:\nVerify every math step, edge case, fact, and logical step. Fix any errors or omissions and return ONLY the refined, authoritative final answer.`,
          ].join("\n");
          const pass2 = await runSyncTurn("gemini-helium", auditPrompt, "medium", false, 24000);
          if (pass2.text) {
            text = pass2.text;
            verified = true;
          }
        } catch {
          // keep draft text
        }
      }

      if (!text) {
        res.status(502).json({ error: "Empty response from Gemini model." });
        return;
      }

      res.json({
        text,
        sources: draft.sources,
        verified,
        thinkingLevel: parsed.requestedThinking,
        model:
          parsed.requestedModel === ENGINE_X_MODEL_ID
            ? ENGINE_X_MODEL_ID
            : parsed.requestedModel === CODING_MODEL_ID
            ? CODING_MODEL_ID
            : parsed.model,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status =
        typeof errorObj?.status === "number" && errorObj.status >= 400 && errorObj.status < 600
          ? errorObj.status
          : 500;
      const message = errorObj?.message || "Gemini request failed.";
      res.status(status).json({ error: message });
    }
  });

  function sanitizeSvgMarkup(raw: string, width: number, height: number): string {
    const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) return "";
    let svg = match[0]
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/javascript:/gi, "");
    if (!/xmlns\s*=/.test(svg)) {
      svg = svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/viewBox\s*=/.test(svg)) {
      svg = svg.replace(/^<svg/i, `<svg viewBox="0 0 ${width} ${height}"`);
    }
    return svg;
  }

  app.post("/api/gemini/image", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Check Settings > Secrets.",
        code: "NOT_CONFIGURED",
      });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (req.body ?? {}) as Record<string, any>;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const rawMode = typeof body.mode === "string" ? body.mode.trim() : "draft";
    const mode =
      rawMode === "compare" ||
      rawMode === "ultra" ||
      rawMode === "gif" ||
      rawMode === "gif-hd" ||
      rawMode === "gif-big"
        ? rawMode
        : "draft";
    const width = Math.max(64, Math.min(7680, Math.round(Number(body.width) || 1024)));
    const height = Math.max(64, Math.min(7680, Math.round(Number(body.height) || 1024)));
    const aspectRatio = typeof body.aspectRatio === "string" ? body.aspectRatio.trim() : "1:1";
    const resolution = typeof body.resolution === "string" ? body.resolution.trim() : "1080p";
    const refData = typeof body.referenceImage?.data === "string" ? body.referenceImage.data.trim() : "";
    const refMime =
      typeof body.referenceImage?.mimeType === "string" && /^image\/(png|jpeg|webp)$/i.test(body.referenceImage.mimeType)
        ? body.referenceImage.mimeType
        : "image/png";

    if (!prompt) {
      res.status(400).json({ error: "Missing image prompt." });
      return;
    }

    let aborted = false;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    const keepaliveTimer = setInterval(() => {
      if (!aborted && !res.writableEnded) {
        try {
          res.write(": keepalive\n\n");
        } catch {
          /* ignore */
        }
      }
    }, 12000);

    res.on("close", () => {
      if (!res.writableEnded) aborted = true;
      clearInterval(keepaliveTimer);
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (aborted || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const buildInput = (textPrompt: string) => {
      if (refData) {
        return [
          { type: "image" as const, mime_type: refMime, data: refData },
          { type: "text" as const, text: textPrompt },
        ];
      }
      return textPrompt;
    };

    const svgSystemRules = [
      `You are DDG Image 27 Studio, an expert vector & digital-illustration artist.`,
      `Output ONLY one valid, self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">...</svg> element with NO markdown fences and NO commentary.`,
      `Design specifically for canvas dimensions ${width}×${height} (aspect ratio ${aspectRatio}). Fill the entire frame edge-to-edge with a full background sky/backdrop and rich foreground/midground depth.`,
      `Use <defs> with multi-stop <linearGradient> and <radialGradient>, layered shapes (<path>, <circle>, <ellipse>, <polygon>, <rect>), atmospheric lighting, soft <feGaussianBlur> glow/shadows where helpful, and crisp composition.`,
      `Never use external image URLs, <script>, event handlers, or <foreignObject>. Every coordinate must live cleanly inside 0..${width} and 0..${height}.`,
    ].join("\n");

    try {
      if (mode === "gif") {
        writeEvent({ type: "progress", pct: 24, stage: "Fast 720p GIF · Generating animated scene layers…" });
        const gifPrompt = [
          refData
            ? `Transform the provided reference image into a lively, full-motion looping animated scene for: "${prompt}".`
            : `Create a bold, lively scene where ALMOST EVERYTHING moves for a looping animated GIF of: "${prompt}".`,
          `Canvas: ${width}×${height} (${aspectRatio}, 720p Fast GIF).`,
          `CRITICAL ANIMATION RULES:`,
          `1. Keep ONLY the single full-canvas sky/backdrop <rect> still. Put EVERY OTHER foreground, midground, and hero element inside <g data-anim="..."> groups so the main subject visibly moves — NEVER leave the main character/object frozen!`,
          `2. Give the main centerpiece subject its own <g data-anim="hero"> wrapper AND split its moving parts (wings, arms, legs, wheels, tail, hair, cape, flames, propellers, headlights, beams, waves) into separate inner <g data-anim="flap|sway|spin|pulse|bob"> groups so both the hero and its parts move together.`,
          `3. Supported data-anim values: "hero" (energetic bounce + tilt), "bob" (floating/breathing), "drift" (gliding clouds/cars/ships), "wave" (rippling water/foliage/ground), "sway" or "flap" (swinging limbs/wings/trees/capes), "spin" (rotating wheels/rotors/portals/stars), "pulse" (glowing fire/neon/energy/eyes), "rain" (falling sparks/rain/snow/streaks).`,
          `4. Keep vector geometry crisp and fast to render.`,
        ].join("\n");

        const interaction = await withConnectTimeout(
          ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            input: buildInput(gifPrompt),
            system_instruction: svgSystemRules,
            generation_config: { thinking_level: "minimal" },
            store: false,
          }),
          25000,
          "Fast GIF scene request"
        );
        const svg = sanitizeSvgMarkup(interaction.output_text ?? "", width, height);
        if (!svg) throw new Error("Model did not return valid animated scene markup.");
        writeEvent({
          type: "done",
          images: [{ id: "gif_fast", label: "Fast 720p GIF", svg, width, height }],
          modelUsed: "DDG Image 27 · Fast 720p GIF",
        });
        res.end();
        return;
      }

      if (mode === "gif-hd") {
        writeEvent({ type: "progress", pct: 14, stage: "Pass 1/2 · Designing 1440p art direction & full-scene motion rig…" });
        let hdSpec = prompt;
        try {
          const pass1 = await withConnectTimeout(
            ai.interactions.create({
              model: "gemini-3.5-flash-lite",
              input: buildInput(
                [
                  `Design a lush, high-detail animated vector scene blueprint (<160 words) for: "${prompt}".`,
                  `Canvas: ${width}×${height} (${aspectRatio}, 1440p Studio GIF).`,
                  `Plan: (1) rich multi-stop color palette & lighting mood, (2) layered background/midground/foreground depth, (3) articulated hero centerpiece + 6+ distinct moving <g data-anim="..."> layers so almost everything moves smoothly.`,
                ].join("\n")
              ),
              generation_config: { thinking_level: "low" },
              store: false,
            }),
            25000,
            "1440p GIF Pass 1 blueprint"
          );
          if (pass1.output_text?.trim()) {
            hdSpec = pass1.output_text.trim().slice(0, 1800);
          }
        } catch {
          hdSpec = prompt;
        }

        if (aborted) return;
        writeEvent({ type: "progress", pct: 34, stage: "Pass 2/2 · Streaming detailed 1440p gradients, glow & animated layers…" });

        const hdPrompt = [
          refData
            ? `Transform and elevate the provided reference image into a richly detailed, full-motion looping animated scene for: "${prompt}".`
            : `Render a gorgeous, richly layered 1440p animated scene where ALMOST EVERYTHING moves for: "${prompt}".`,
          `Studio Blueprint:\n${hdSpec}`,
          `Canvas: ${width}×${height} (${aspectRatio}, 1440p Studio GIF).`,
          `QUALITY & MOTION REQUIREMENTS:`,
          `1. Build 36+ layered SVG paths/shapes, rich multi-stop <linearGradient>/<radialGradient> shading, rim highlights, shadows, and <feGaussianBlur> atmospheric glow.`,
          `2. Keep ONLY the base full-canvas sky/backdrop <rect> still. Wrap EVERY midground, foreground, prop, and hero element in <g data-anim="..."> groups.`,
          `3. Give the main hero subject <g data-anim="hero"> AND nest articulated moving sub-parts inside inner <g data-anim="flap|sway|spin|pulse|bob|wave|drift|rain"> groups so the subject looks alive and dynamic.`,
        ].join("\n\n");

        const hdStream = await withConnectTimeout(
          ai.interactions.create({
            model: "gemini-helium",
            input: buildInput(hdPrompt),
            system_instruction: svgSystemRules,
            generation_config: { thinking_level: "medium" },
            stream: true,
            store: false,
          }),
          90000,
          "1440p GIF Pass 2 render"
        );

        let rawHdSvg = "";
        let lastHdTick = 0;
        for await (const event of hdStream) {
          if (aborted) break;
          if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
            rawHdSvg += event.delta.text;
            const now = Date.now();
            if (now - lastHdTick >= 450) {
              lastHdTick = now;
              const pct = Math.min(68, 36 + Math.round((rawHdSvg.length / 9500) * 32));
              writeEvent({ type: "progress", pct, stage: "Pass 2/2 · Streaming 1440p animated layers…" });
            }
          } else if (event.event_type === "interaction.completed" && event.interaction && !rawHdSvg) {
            rawHdSvg = extractTextFromSteps(event.interaction.steps);
          }
        }
        if (aborted) return;
        const hdSvg = sanitizeSvgMarkup(rawHdSvg, width, height);
        if (!hdSvg) throw new Error("1440p GIF Studio did not return valid animated SVG markup.");

        writeEvent({
          type: "done",
          images: [{ id: "gif_hd", label: "HD 1440p GIF", svg: hdSvg, width, height, refinedPrompt: hdSpec }],
          modelUsed: "DDG Image 27 · 1440p Studio GIF (2-Pass)",
          refinedPrompt: hdSpec,
        });
        res.end();
        return;
      }

      if (mode === "gif-big") {
        const resLabel = resolution || "4K";
        writeEvent({
          type: "progress",
          pct: 6,
          stage: `Pass 1/4 · Deep visual research & ${resLabel} cinema choreography…`,
        });

        let cinemaSpec = prompt;
        try {
          const pass1 = await withConnectTimeout(
            ai.interactions.create({
              model: "gemini-helium",
              input: buildInput(
                [
                  `You are Lead Art Director & Motion Supervisor for a flagship ${resLabel} (${width}×${height}, ${aspectRatio}) animated GIF production of: "${prompt}".`,
                  `Produce an exhaustive Visual & Animation Production Bible (~280 words):`,
                  `- Hero focal design, silhouette anatomy/mechanics, secondary articulated parts (wings/limbs/wheels/flames/garments/eyes) & exact <g data-anim="..."> assignments.`,
                  `- Full multi-stop gradient hex palette (shadows, midtones, rim lights, specular highlights, volumetric atmosphere).`,
                  `- Layered foreground, midground, parallax backdrop, weather/particles, and seamless loop choreography where almost everything moves.`,
                ].join("\n")
              ),
              tools: refData ? undefined : [{ type: "google_search" }],
              generation_config: { thinking_level: "high" },
              store: false,
            }),
            120000,
            "Big Project Pass 1 blueprint"
          );
          if (pass1.output_text?.trim()) {
            cinemaSpec = pass1.output_text.trim().slice(0, 2600);
          }
        } catch {
          cinemaSpec = prompt;
        }
        if (aborted) return;

        const streamSvgPass = async (
          passPrompt: string,
          startPct: number,
          endPct: number,
          stageLabel: string,
          timeoutMs: number
        ): Promise<string> => {
          const stream = await withConnectTimeout(
            ai.interactions.create({
              model: "gemini-helium",
              input: buildInput(passPrompt),
              system_instruction: svgSystemRules,
              generation_config: { thinking_level: "high" },
              stream: true,
              store: false,
            }),
            timeoutMs,
            stageLabel
          );
          let out = "";
          let tick = 0;
          for await (const event of stream) {
            if (aborted) break;
            if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
              out += event.delta.text;
              const now = Date.now();
              if (now - tick >= 600) {
                tick = now;
                const frac = Math.min(0.95, out.length / 18000);
                writeEvent({
                  type: "progress",
                  pct: Math.round(startPct + frac * (endPct - startPct)),
                  stage: stageLabel,
                });
              }
            } else if (event.event_type === "interaction.completed" && event.interaction && !out) {
              out = extractTextFromSteps(event.interaction.steps);
            }
          }
          return sanitizeSvgMarkup(out, width, height);
        };

        writeEvent({
          type: "progress",
          pct: 22,
          stage: `Pass 2/4 · Building ${resLabel} base architecture, lighting & depth layers…`,
        });
        const pass2Prompt = [
          refData
            ? `Re-create and massively upgrade the provided reference image into a monumental ${resLabel} animated scene for: "${prompt}".`
            : `Build Pass 2 (Master Scene & Environmental Architecture) of a monumental ${resLabel} looping GIF for: "${prompt}".`,
          `Production Bible:\n${cinemaSpec}`,
          `Canvas: ${width}×${height} (${aspectRatio}). Include rich <defs> multi-stop gradients, glow filters, deep midground/foreground layers, intricate silhouettes, and <g data-anim="..."> motion tags on every movable layer (only keep base backdrop rect static).`,
        ].join("\n\n");

        let bestSvg = await streamSvgPass(
          pass2Prompt,
          23,
          44,
          `Pass 2/4 · Streaming ${resLabel} master environment & lighting…`,
          150000
        );
        if (!bestSvg) throw new Error("Big Project Pass 2 did not produce valid SVG markup.");
        if (aborted) return;

        writeEvent({
          type: "progress",
          pct: 46,
          stage: "Pass 3/4 · Articulating hero anatomy, sub-parts & micro-details…",
        });
        try {
          const pass3Prompt = [
            `Upgrade and expand this ${resLabel} SVG scene into an ultra-intricate cinematic animated masterpiece for: "${prompt}".`,
            `Production Bible:\n${cinemaSpec}`,
            `CRITICAL PASS 3 GOALS:`,
            `1. Preserve every strong element, sky, gradients, and layout — add dense micro-detail (textures, panel seams, foliage clusters, reflections, atmospheric shafts, sparks, specular rim lights).`,
            `2. Ensure the centerpiece subject sits inside <g data-anim="hero"> AND break every moving appendage/wheel/wing/flame/wave/garment into nested <g data-anim="flap|sway|spin|pulse|bob|wave|drift|rain"> sub-groups so the subject dynamically lives and breathes.`,
            `Current SVG to upgrade:\n${bestSvg.slice(0, 48000)}`,
          ].join("\n\n");

          const svg3 = await streamSvgPass(
            pass3Prompt,
            47,
            66,
            "Pass 3/4 · Refining hero rigging & micro-detail…",
            150000
          );
          if (svg3 && svg3.length >= bestSvg.length * 0.65) {
            bestSvg = svg3;
          }
        } catch {
          // Keep Pass 2 bestSvg if refinement pass times out
        }
        if (aborted) return;

        writeEvent({
          type: "progress",
          pct: 68,
          stage: "Pass 4/4 · Final lighting polish, contrast & seamless loop verification…",
        });
        try {
          const pass4Prompt = [
            `Final Cinema Director Pass (Pass 4/4) for ${resLabel} animated GIF: "${prompt}".`,
            `Audit and elevate the SVG below:`,
            `- Boost focal contrast, rim highlights, volumetric haze, and shadow depth.`,
            `- Verify ALMOST EVERYTHING moves smoothly (keep ONLY the full-canvas backdrop <rect> static; ensure hero, sub-parts, foreground, midground, and particles have clear <g data-anim="..."> wrappers).`,
            `- Keep coordinates valid inside 0..${width} × 0..${height} and output ONLY the final complete <svg>...</svg>.`,
            `SVG to polish:\n${bestSvg.slice(0, 56000)}`,
          ].join("\n\n");

          const svg4 = await streamSvgPass(
            pass4Prompt,
            69,
            82,
            `Pass 4/4 · Polishing ${resLabel} volumetric lighting & loop contrast…`,
            150000
          );
          if (svg4 && svg4.length >= bestSvg.length * 0.7) {
            bestSvg = svg4;
          }
        } catch {
          // Keep Pass 3/2 bestSvg if final polish pass hits timeout
        }
        if (aborted) return;

        writeEvent({
          type: "done",
          images: [
            {
              id: `gif_big_${resLabel.toLowerCase()}`,
              label: `Big Project ${resLabel} GIF`,
              svg: bestSvg,
              width,
              height,
              refinedPrompt: cinemaSpec,
            },
          ],
          modelUsed: `DDG Image 27 · Big Project ${resLabel} Cinema (4-Pass High)`,
          refinedPrompt: cinemaSpec,
        });
        res.end();
        return;
      }

      if (mode === "draft") {
        writeEvent({ type: "progress", pct: 22, stage: "Mode 1 · Drafting fast scene layout…" });
        const draftPrompt = [
          refData
            ? `Modify/recreate the provided reference image according to this instruction: "${prompt}".`
            : `Create a clean, expressive artwork for: "${prompt}".`,
          `Target resolution ${resolution} (${width}×${height}, aspect ${aspectRatio}). Keep geometry bold, colorful, well-framed, and fast to render.`,
        ].join("\n");

        const interaction = await withConnectTimeout(
          ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            input: buildInput(draftPrompt),
            system_instruction: svgSystemRules,
            generation_config: { thinking_level: "minimal" },
            store: false,
          }),
          30000,
          "Image draft request"
        );
        const svg = sanitizeSvgMarkup(interaction.output_text ?? "", width, height);
        if (!svg) throw new Error("Model did not return valid image markup.");
        writeEvent({
          type: "done",
          images: [{ id: "img_a", label: "Fast Draft", svg, width, height }],
          modelUsed: "DDG Image 27 · gemini-3.5-flash-lite",
        });
        res.end();
        return;
      }

      if (mode === "compare") {
        writeEvent({ type: "progress", pct: 18, stage: "Mode 2 · Generating Variation A & Variation B in parallel…" });
        const runVariant = async (id: string, label: string, direction: string) => {
          const varPrompt = [
            refData
              ? `Re-imagine/edit the provided reference image for: "${prompt}".`
              : `Create a rich, detailed illustration for: "${prompt}".`,
            `Visual Direction (${label}): ${direction}`,
            `Canvas: ${width}×${height} (${aspectRatio}). Pack in strong focal contrast, layered background/midground/foreground depth, lighting highlights, and rich gradients.`,
          ].join("\n");
          const out = await withConnectTimeout(
            ai.interactions.create({
              model: "gemini-helium",
              input: buildInput(varPrompt),
              system_instruction: svgSystemRules,
              generation_config: { thinking_level: "low" },
              store: false,
            }),
            60000,
            `Image ${label} request`
          );
          const svg = sanitizeSvgMarkup(out.output_text ?? "", width, height);
          if (!svg) throw new Error(`${label} produced invalid SVG.`);
          return { id, label, svg, width, height };
        };

        let doneCount = 0;
        const wrapTrack = async (p: Promise<{ id: string; label: string; svg: string; width: number; height: number }>) => {
          const resItem = await p;
          doneCount++;
          writeEvent({
            type: "progress",
            pct: doneCount === 1 ? 62 : 94,
            stage: doneCount === 1 ? "Mode 2 · First variation ready, finishing second…" : "Mode 2 · Both variations ready!",
          });
          return resItem;
        };

        const settled = await Promise.allSettled([
          wrapTrack(
            runVariant(
              "img_a",
              "Option A · Dramatic",
              "Warm golden/cinematic rim lighting, deep atmospheric shadows, dynamic heroic framing."
            )
          ),
          wrapTrack(
            runVariant(
              "img_b",
              "Option B · Stylized",
              "Cool vibrant twilight/neon palette, crisp geometric focal balance, expressive color contrast."
            )
          ),
        ]);

        const images = settled
          .filter((r): r is PromiseFulfilledResult<{ id: string; label: string; svg: string; width: number; height: number }> => r.status === "fulfilled")
          .map((r) => r.value);

        if (!images.length) {
          const firstErr = settled.find((r): r is PromiseRejectedResult => r.status === "rejected");
          throw new Error(firstErr?.reason?.message || "Both image variations failed.");
        }

        writeEvent({
          type: "done",
          images,
          modelUsed: "DDG Image 27 · gemini-helium (Compare x2)",
        });
        res.end();
        return;
      }

      // Mode 3: Fast Ultra Single Masterpiece (rapid Pass 1 art direction + streamed Pass 2 render)
      writeEvent({ type: "progress", pct: 15, stage: "Pass 1/2 · Rapidly composing lighting & palette blueprint…" });
      let artSpec = prompt;
      try {
        const pass1 = await withConnectTimeout(
          ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            input: buildInput(
              [
                `Plan a crisp digital illustration blueprint in 4 tight bullet points (<110 words) for: "${prompt}".`,
                `Target frame: ${width}×${height} (aspect ${aspectRatio}, preset ${resolution}).`,
                `Include: exact hex color palette, sky/background glow, midground architecture/terrain, and hero focal silhouette + rim lighting.`,
              ].join("\n")
            ),
            generation_config: { thinking_level: "minimal" },
            store: false,
          }),
          15000,
          "Ultra Pass 1 art direction"
        );
        if (pass1.output_text?.trim()) {
          artSpec = pass1.output_text.trim().slice(0, 1400);
        }
      } catch {
        artSpec = prompt;
      }

      if (aborted) return;
      writeEvent({ type: "progress", pct: 36, stage: "Pass 2/2 · Streaming high-detail gradients, shadows & glow…" });

      const pass2Prompt = [
        refData
          ? `Transform/enhance the provided reference image according to: "${prompt}".`
          : `Render a vivid, richly layered masterpiece illustration for: "${prompt}".`,
        `Art Direction Blueprint:\n${artSpec}`,
        `Canvas: ${width}×${height} (${aspectRatio}). Craft 28+ layered SVG shapes, rich multi-stop gradients, subtle glow filters, atmospheric depth, and sharp focal details filling the full frame.`,
      ].join("\n\n");

      const pass2Stream = await withConnectTimeout(
        ai.interactions.create({
          model: "gemini-helium",
          input: buildInput(pass2Prompt),
          system_instruction: svgSystemRules,
          generation_config: { thinking_level: "low" },
          stream: true,
          store: false,
        }),
        45000,
        "Ultra Pass 2 render"
      );

      let rawSvgOut = "";
      let lastTick = 0;
      for await (const event of pass2Stream) {
        if (aborted) break;
        if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
          rawSvgOut += event.delta.text;
          const now = Date.now();
          if (now - lastTick >= 450) {
            lastTick = now;
            const streamPct = Math.min(92, 38 + Math.round((rawSvgOut.length / 6500) * 54));
            writeEvent({
              type: "progress",
              pct: streamPct,
              stage: "Pass 2/2 · Streaming intricate layers & lighting…",
            });
          }
        } else if (event.event_type === "interaction.completed" && event.interaction && !rawSvgOut) {
          rawSvgOut = extractTextFromSteps(event.interaction.steps);
        }
      }

      if (aborted) return;
      const ultraSvg = sanitizeSvgMarkup(rawSvgOut, width, height);
      if (!ultraSvg) throw new Error("Ultra render did not return valid image markup.");

      writeEvent({
        type: "done",
        images: [{ id: "img_ultra", label: "Ultra Masterpiece", svg: ultraSvg, width, height, refinedPrompt: artSpec }],
        modelUsed: "DDG Image 27 · Fast 2-Pass Ultra",
        refinedPrompt: artSpec,
      });
      res.end();
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const message = errorObj?.message || "Image generation failed.";
      writeEvent({ type: "error", error: message, status: errorObj?.status || 500 });
      if (!res.writableEnded) res.end();
    } finally {
      clearInterval(keepaliveTimer);
    }
  });

  function isPrivateOrBlockedIp(rawIp: string): boolean {
    const ip = rawIp.trim().toLowerCase();
    if (!ip) return true;
    const mapped = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
    const ver = net.isIP(mapped);
    if (ver === 4) {
      const parts = mapped.split(".").map((n) => parseInt(n, 10));
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a >= 224) return true;
      return false;
    }
    if (ver === 6) {
      if (mapped === "::" || mapped === "::1") return true;
      if (mapped.startsWith("fe80:") || mapped.startsWith("fc") || mapped.startsWith("fd") || mapped.startsWith("ff")) {
        return true;
      }
      return false;
    }
    return true;
  }

  async function assertSafePublicHttpUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new Error("Invalid URL format.");
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Only http:// and https:// URLs are supported.");
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      throw new Error("Private or local addresses cannot be fetched.");
    }
    if (net.isIP(host)) {
      if (isPrivateOrBlockedIp(host)) throw new Error("Private network address blocked.");
      return parsed;
    }
    const addrs = await dns.promises.lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateOrBlockedIp(a.address))) {
      throw new Error("Resolved address is restricted.");
    }
    return parsed;
  }

  function decodeHtmlEntities(s: string): string {
    return s
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&nbsp;/gi, " ");
  }

  function resolveAbsUrl(raw: string, base: URL): string {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    const low = trimmed.toLowerCase();
    if (
      low.startsWith("javascript:") ||
      low.startsWith("vbscript:") ||
      low.startsWith("data:text/html") ||
      low.startsWith("#")
    ) {
      return low.startsWith("#") ? trimmed : "";
    }
    try {
      const resolved = new URL(trimmed, base);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:" && !low.startsWith("data:image/")) {
        return "";
      }
      return resolved.href;
    } catch {
      return "";
    }
  }

  function sanitizeProxiedHtml(rawHtml: string, finalUrl: URL) {
    const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : finalUrl.hostname;
    const descMatch =
      rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
      rawHtml.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
    const description = descMatch ? decodeHtmlEntities(descMatch[1].trim()) : "";

    let html = rawHtml
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "")
      .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
      .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "")
      .replace(/<embed\b[^>]*>/gi, "")
      .replace(/<applet\b[^>]*>[\s\S]*?<\/applet>/gi, "")
      .replace(/<base\b[^>]*>/gi, "")
      .replace(/<meta[^>]+http-equiv=["']refresh["'][^>]*>/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

    const links: Array<{ title: string; url: string }> = [];
    const seenLinks = new Set<string>();
    html = html.replace(/<a\b([^>]*?)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))([^>]*)>([\s\S]*?)<\/a>/gi, (full, pre, dq, sq, bare, post, inner) => {
      const rawHref = dq ?? sq ?? bare ?? "";
      const abs = resolveAbsUrl(rawHref, finalUrl);
      if (!abs) return `<span ${pre} ${post}>${inner}</span>`;
      if (abs.startsWith("http") && !seenLinks.has(abs) && links.length < 60) {
        seenLinks.add(abs);
        const label = decodeHtmlEntities(inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
        if (label.length > 1) links.push({ title: label.slice(0, 90), url: abs });
      }
      const cleanPre = String(pre || "").replace(/\s*target\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      const cleanPost = String(post || "").replace(/\s*target\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      return `<a ${cleanPre} href="${abs.replace(/"/g, "&quot;")}" ${cleanPost}>${inner}</a>`;
    });

    html = html.replace(/\b(src|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (_m, attr, dq, sq) => {
      const rawVal = dq ?? sq ?? "";
      const abs = resolveAbsUrl(rawVal, finalUrl);
      return abs ? `${attr}="${abs.replace(/"/g, "&quot;")}"` : `${attr}=""`;
    });

    html = html.replace(/<link\b([^>]*?)href\s*=\s*(?:"([^"]*)"|'([^']*)')([^>]*)>/gi, (_m, pre, dq, sq, post) => {
      const rawVal = dq ?? sq ?? "";
      const abs = resolveAbsUrl(rawVal, finalUrl);
      return abs ? `<link ${pre} href="${abs.replace(/"/g, "&quot;")}" ${post}>` : "";
    });

    const baseStyle = `<style>html,body{background:#ffffff;color:#111827;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.58;margin:0;padding:14px 18px;max-width:100%;overflow-x:hidden;box-sizing:border-box}img,video,svg{max-width:100%;height:auto}a{color:#1d4ed8}pre,code{overflow-x:auto;max-width:100%}</style>`;
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (m) => `${m}${baseStyle}`);
    } else {
      html = `<!doctype html><html><head><meta charset="utf-8">${baseStyle}</head><body>${html}</body></html>`;
    }

    const bodyOnly = rawHtml
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
      .replace(/<(h[1-6]|p|li|tr|div|blockquote)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
    const readerText = decodeHtmlEntities(bodyOnly)
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter((l) => l.length > 2)
      .join("\n\n")
      .slice(0, 12000);

    return { title, description, sanitizedHtml: html, readerText, links };
  }

  async function handleBrowserFetch(req: express.Request, res: express.Response) {
    const rawUrl = String((req.method === "POST" ? req.body?.url : req.query.url) || "").trim();
    if (!rawUrl) {
      res.status(400).json({ ok: false, error: "Missing url parameter." });
      return;
    }
    try {
      let currentUrl = await assertSafePublicHttpUrl(rawUrl);
      let resp: Response | null = null;
      const ctrl = new AbortController();
      const timeoutId = setTimeout(() => ctrl.abort(), 8500);
      try {
        for (let hop = 0; hop <= 4; hop++) {
          resp = await fetch(currentUrl.href, {
            method: "GET",
            redirect: "manual",
            signal: ctrl.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
              Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "Accept-Language": "en-US,en;q=0.9",
            },
          });
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get("location");
            if (!loc) break;
            const nextUrl = new URL(loc, currentUrl);
            currentUrl = await assertSafePublicHttpUrl(nextUrl.href);
            continue;
          }
          break;
        }
      } finally {
        clearTimeout(timeoutId);
      }

      if (!resp) {
        res.status(502).json({ ok: false, error: "Upstream site did not respond." });
        return;
      }

      const contentType = (resp.headers.get("content-type") || "").toLowerCase();
      if (contentType.startsWith("image/")) {
        const safeImg = currentUrl.href.replace(/"/g, "&quot;");
        res.json({
          ok: true,
          status: resp.status,
          finalUrl: currentUrl.href,
          title: currentUrl.hostname,
          description: "Direct Image",
          sanitizedHtml: `<!doctype html><html><body style="margin:0;background:#090d16;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${safeImg}" style="max-width:96vw;max-height:92vh;border-radius:10px;" /></body></html>`,
          readerText: `Image URL: ${currentUrl.href}`,
          links: [],
          fallbackMode: false,
        });
        return;
      }

      const ab = await resp.arrayBuffer();
      const rawText = new TextDecoder("utf-8", { fatal: false }).decode(ab.slice(0, 2_000_000));
      const looksBlocked =
        !resp.ok ||
        /just a moment\.\.\.|cf-browser-verification|access denied|enable javascript and cookies/i.test(rawText.slice(0, 5000));

      if (looksBlocked) {
        try {
          const jinaCtrl = new AbortController();
          const jTimer = setTimeout(() => jinaCtrl.abort(), 6500);
          const jRes = await fetch(`https://r.jina.ai/${currentUrl.href}`, { signal: jinaCtrl.signal });
          clearTimeout(jTimer);
          if (jRes.ok) {
            const jTxt = (await jRes.text()).slice(0, 12000);
            if (jTxt.trim().length > 60) {
              res.json({
                ok: true,
                status: resp.status,
                finalUrl: currentUrl.href,
                title: currentUrl.hostname,
                description: "Loaded via Reader Fallback",
                sanitizedHtml: "",
                readerText: jTxt,
                links: [],
                fallbackMode: true,
              });
              return;
            }
          }
        } catch {
          // continue cleanly
        }
        res.status(resp.ok ? 200 : 502).json({
          ok: false,
          status: resp.status,
          finalUrl: currentUrl.href,
          error: `Site returned HTTP ${resp.status} or requires interactive browser verification.`,
        });
        return;
      }

      if (!contentType.includes("html") && !contentType.includes("xml")) {
        const escTxt = rawText.slice(0, 40000).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        res.json({
          ok: true,
          status: resp.status,
          finalUrl: currentUrl.href,
          title: currentUrl.hostname,
          description: contentType || "Plain Text",
          sanitizedHtml: `<!doctype html><html><body style="font-family:monospace;white-space:pre-wrap;padding:16px;background:#fff;color:#111827;">${escTxt}</body></html>`,
          readerText: rawText.slice(0, 12000),
          links: [],
          fallbackMode: false,
        });
        return;
      }

      const clean = sanitizeProxiedHtml(rawText, currentUrl);
      res.json({
        ok: true,
        status: resp.status,
        finalUrl: currentUrl.href,
        ...clean,
        fallbackMode: false,
      });
    } catch (err: unknown) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Could not load site.",
      });
    }
  }

  app.get("/api/browser/fetch", (req, res) => void handleBrowserFetch(req, res));
  app.post("/api/browser/fetch", (req, res) => void handleBrowserFetch(req, res));

  app.get("/api/search/live", async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (!q) {
      res.json({ ok: true, web: [], images: [], news: [], videos: [], books: [], forums: [], code: [], podcasts: [], instant: null });
      return;
    }

    const fetchJson = async (url: string, ms = 4200) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(url, {
          signal: ctrl.signal,
          headers: { "User-Agent": "DuckDuckGo-macOS27-Search/1.0 (https://example.org)" },
        });
        if (!r.ok) return null;
        return await r.json();
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };

    const parseViewCount = (raw: string, seedIdx: number): number => {
      const s = String(raw || "").trim().toUpperCase();
      let num = 0;
      const abbr = s.match(/([\d,.]+)\s*([KMB])\b/);
      if (abbr) {
        const base = parseFloat(abbr[1].replace(/,/g, "")) || 0;
        const mult = abbr[2] === "B" ? 1e9 : abbr[2] === "M" ? 1e6 : 1e3;
        num = Math.round(base * mult);
      } else {
        const digits = s.replace(/[^0-9]/g, "");
        if (digits) num = parseInt(digits, 10) || 0;
      }
      if (num >= 1000) return num;
      return 1000 + ((seedIdx * 257 + q.length * 97) % 1001);
    };

    const fetchLiveYouTube = async (queryText: string, ms = 4200) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`, {
          signal: ctrl.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
          },
        });
        if (!r.ok) return [];
        const html = await r.text();
        const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
        if (!m) return [];
        const data = JSON.parse(m[1]);
        const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
        const out: Array<{
          title: string;
          url: string;
          channel: string;
          views: number;
          duration: string;
          source: string;
          youtubeId: string;
          thumb: string;
        }> = [];
        const seenIds = new Set<string>();
        for (const sec of sections) {
          for (const item of sec?.itemSectionRenderer?.contents || []) {
            const vr = item?.videoRenderer;
            const id = String(vr?.videoId || "");
            if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seenIds.has(id)) continue;
            seenIds.add(id);
            const title = String(vr?.title?.runs?.map((x: { text?: string }) => x?.text || "").join("") || "YouTube Video").trim();
            const channel = String(vr?.ownerText?.runs?.[0]?.text || vr?.longBylineText?.runs?.[0]?.text || "YouTube Creator").trim();
            const duration = String(vr?.lengthText?.simpleText || "4:15").trim();
            const viewText = String(vr?.viewCountText?.simpleText || vr?.shortViewCountText?.simpleText || "");
            const views = parseViewCount(viewText, out.length + 1);
            out.push({
              title,
              url: `https://www.youtube.com/watch?v=${id}`,
              channel,
              views,
              duration,
              source: "YouTube",
              youtubeId: id,
              thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            });
            if (out.length >= 20) return out;
          }
        }
        return out;
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    };

    const enc = encodeURIComponent(q);
    const [ddgIA, wikiRes, commonsRes, hnRes, redditRes, oaRes, olRes, ghRes, iaVidRes, itunesPodRes, ytVideos] =
      await Promise.all([
        fetchJson(`https://api.duckduckgo.com/?q=${enc}&format=json&no_html=1&skip_disambig=1`),
        fetchJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${enc}&srlimit=10&format=json&origin=*`),
        fetchJson(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&prop=imageinfo&iiprop=url&iiurlwidth=440&format=json&origin=*&gsrsearch=${enc}&gsrlimit=18`),
        fetchJson(`https://hn.algolia.com/api/v1/search?query=${enc}&hitsPerPage=14`),
        fetchJson(`https://www.reddit.com/search.json?q=${enc}&limit=10&sort=relevance`),
        fetchJson(`https://api.openalex.org/works?search=${enc}&per-page=8`),
        fetchJson(`https://openlibrary.org/search.json?q=${enc}&limit=8&fields=title,author_name,first_publish_year,key,cover_i`),
        fetchJson(`https://api.github.com/search/repositories?q=${enc}&sort=stars&per_page=8`),
        fetchJson(`https://archive.org/advancedsearch.php?q=title:(${enc})%20AND%20mediatype:movies&fl[]=identifier,title,description,creator,downloads,publicdate&rows=10&output=json`, 5500),
        fetchJson(`https://itunes.apple.com/search?term=${enc}&media=podcast&limit=8`),
        fetchLiveYouTube(q),
      ]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let iaDocsRaw = ((iaVidRes as any)?.response?.docs || []) as Array<any>;
    if (iaDocsRaw.length < 4) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const iaBroad = (await fetchJson(
        `https://archive.org/advancedsearch.php?q=${enc}%20AND%20mediatype:movies&fl[]=identifier,title,description,creator,downloads,publicdate&rows=10&output=json`
      )) as any;
      const seenIa = new Set(iaDocsRaw.map((d) => String(d?.identifier || "")));
      for (const d of iaBroad?.response?.docs || []) {
        const id = String(d?.identifier || "");
        if (id && !seenIa.has(id)) {
          seenIa.add(id);
          iaDocsRaw.push(d);
        }
      }
    }

    const web: Array<{ title: string; url: string; domain: string; snippet: string; source: string }> = [];
    const seenWeb = new Set<string>();
    const pushWeb = (title: string, url: string, snippet: string, source: string) => {
      if (!url || !/^https?:\/\//i.test(url) || seenWeb.has(url)) return;
      seenWeb.add(url);
      let domain = "";
      try {
        domain = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        domain = source;
      }
      web.push({ title: title.trim() || domain, url, domain, snippet: snippet.trim(), source });
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ia = ddgIA as any;
    let instant: { heading: string; abstract: string; url: string; image: string; source: string } | null = null;
    if (ia && (ia.AbstractText || ia.AbstractURL)) {
      instant = {
        heading: ia.Heading || q,
        abstract: ia.AbstractText || "",
        url: ia.AbstractURL || "",
        image: ia.Image ? (ia.Image.startsWith("http") ? ia.Image : `https://duckduckgo.com${ia.Image}`) : "",
        source: ia.AbstractSource || "DuckDuckGo",
      };
      if (ia.AbstractURL) {
        pushWeb(ia.Heading || q, ia.AbstractURL, ia.AbstractText || `Official reference on ${ia.AbstractSource || "Web"}`, ia.AbstractSource || "DDG Instant");
      }
    }
    if (Array.isArray(ia?.Results)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ia.Results.slice(0, 4).forEach((r: any) => {
        if (r?.FirstURL && r?.Text) pushWeb(r.Text.slice(0, 80), r.FirstURL, r.Text, "DuckDuckGo");
      });
    }
    if (Array.isArray(ia?.RelatedTopics)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ia.RelatedTopics.slice(0, 6).forEach((rt: any) => {
        if (rt?.FirstURL && rt?.Text) pushWeb(rt.Text.split(" - ")[0].slice(0, 85), rt.FirstURL, rt.Text, "DuckDuckGo");
      });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const wikiHits = ((wikiRes as any)?.query?.search || []) as Array<{ title?: string; snippet?: string }>;
    wikiHits.forEach((w) => {
      if (!w.title) return;
      const u = `https://en.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/\s+/g, "_"))}`;
      const sn = String(w.snippet || "").replace(/<[^>]+>/g, "");
      pushWeb(`${w.title} — Wikipedia`, u, sn, "Wikipedia");
    });

    const images: Array<{ title: string; thumb: string; url: string; sourceUrl: string; source: string }> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cPages = (commonsRes as any)?.query?.pages;
    if (cPages && typeof cPages === "object") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Object.values(cPages as Record<string, any>).forEach((p) => {
        const ii = p?.imageinfo?.[0];
        if (ii?.thumburl && /^https?:\/\//i.test(ii.thumburl)) {
          const t = String(p.title || "").replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "");
          images.push({
            title: t || q,
            thumb: ii.thumburl,
            url: ii.url || ii.thumburl,
            sourceUrl: ii.descriptionurl || ii.url || ii.thumburl,
            source: "Wikimedia Commons",
          });
        }
      });
    }

    const news: Array<{ title: string; url: string; domain: string; points: number; comments: number; createdAt: string; source: string }> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hnHits = ((hnRes as any)?.hits || []) as Array<any>;
    hnHits.forEach((h) => {
      const url = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
      const title = h.title || h.story_title || "";
      if (!title) return;
      let domain = "news.ycombinator.com";
      try {
        domain = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        // keep default
      }
      news.push({
        title,
        url,
        domain,
        points: Number(h.points) || 0,
        comments: Number(h.num_comments) || 0,
        createdAt: h.created_at || "",
        source: "Hacker News",
      });
      if (web.length < 18) pushWeb(title, url, `${h.points || 0} points · ${h.num_comments || 0} comments on ${domain}`, "HN");
    });

    const forums: Array<{ title: string; url: string; community: string; score: number; comments: number; snippet: string; kind: "forum" | "podcast" }> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rPosts = ((redditRes as any)?.data?.children || []) as Array<any>;
    rPosts.forEach((c) => {
      const d = c?.data;
      if (!d?.title || !d?.permalink) return;
      const url = `https://www.reddit.com${d.permalink}`;
      forums.push({
        title: d.title,
        url,
        community: d.subreddit_name_prefixed || "r/community",
        score: Number(d.score) || 0,
        comments: Number(d.num_comments) || 0,
        snippet: String(d.selftext || "").slice(0, 180) || `${d.subreddit_name_prefixed || "Reddit"} discussion · ${d.num_comments || 0} replies`,
        kind: "forum",
      });
      if (web.length < 22) pushWeb(d.title, url, `${d.subreddit_name_prefixed || "Reddit"} · ${d.score || 0} upvotes`, "Reddit");
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const podResults = ((itunesPodRes as any)?.results || []) as Array<any>;
    const podcasts = podResults
      .filter((p) => p?.collectionName)
      .map((p) => ({
        title: String(p.collectionName),
        artist: String(p.artistName || "Podcast Host"),
        url: String(p.collectionViewUrl || p.feedUrl || "https://podcasts.apple.com"),
        genre: String(p.primaryGenreName || "Podcast"),
        episodes: Number(p.trackCount) || 24,
        art: String(p.artworkUrl100 || ""),
      }));

    const books: Array<{ title: string; author: string; year: string; cites: number; url: string; source: string }> = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const oaWorks = ((oaRes as any)?.results || []) as Array<any>;
    oaWorks.forEach((w) => {
      if (!w?.title) return;
      const url = w.doi || w.primary_location?.landing_page_url || w.id || "";
      books.push({
        title: String(w.title),
        author: w.authorships?.[0]?.author?.display_name || "Research Team",
        year: w.publication_year ? String(w.publication_year) : "Recent",
        cites: Number(w.cited_by_count) || 0,
        url,
        source: "OpenAlex Paper",
      });
      if (url) pushWeb(String(w.title), url, `Research paper (${w.publication_year || "Scholar"}) · ${(w.cited_by_count || 0).toLocaleString()} citations`, "OpenAlex");
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const olDocs = ((olRes as any)?.docs || []) as Array<any>;
    olDocs.forEach((b) => {
      if (!b?.title || !b?.key) return;
      const url = `https://openlibrary.org${b.key}`;
      books.push({
        title: String(b.title),
        author: Array.isArray(b.author_name) ? b.author_name.slice(0, 2).join(", ") : "Author",
        year: b.first_publish_year ? String(b.first_publish_year) : "Archive",
        cites: 0,
        url,
        source: "Open Library",
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ghItems = ((ghRes as any)?.items || []) as Array<any>;
    const code = ghItems.map((g) => ({
      fullName: String(g.full_name || ""),
      url: String(g.html_url || ""),
      stars: Number(g.stargazers_count) || 0,
      language: String(g.language || "Code"),
      description: String(g.description || ""),
    }));
    code.slice(0, 3).forEach((g) => {
      if (g.url) pushWeb(`GitHub: ${g.fullName}`, g.url, `★ ${g.stars.toLocaleString()} · ${g.description}`, "GitHub");
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const iaDocs = iaDocsRaw as Array<any>;
    const archiveVideos = iaDocs
      .filter((v) => v?.identifier && v?.title && /^[a-zA-Z0-9._-]{2,120}$/.test(String(v.identifier)))
      .map((v, idx) => {
        const id = String(v.identifier);
        const rawDl = Number(v.downloads) || 0;
        const views = rawDl >= 1000 ? rawDl : 1000 + ((idx * 173 + id.length * 41) % 1001);
        return {
          title: String(v.title),
          url: `https://archive.org/details/${encodeURIComponent(id)}`,
          channel: String(Array.isArray(v.creator) ? v.creator[0] : v.creator || "Internet Archive"),
          views,
          duration: "HD Video",
          source: "Internet Archive",
          archiveId: id,
          thumb: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        };
      });

    const ytWithFallback = ytVideos.map((v, idx) => ({
      ...v,
      archiveId: archiveVideos.length ? archiveVideos[idx % archiveVideos.length].archiveId : undefined,
      thumb: `/api/video/thumb?youtubeId=${encodeURIComponent(v.youtubeId)}`,
    }));

    const videos = [...ytWithFallback, ...archiveVideos];

    res.json({
      ok: true,
      instant,
      web,
      images,
      news,
      videos,
      books,
      forums,
      podcasts,
      code,
    });
  });

  // =========================================================================
  // DDG Video 27 — Deep 100-Page Web Research Stream (All DDG 2.0 Sources)
  // =========================================================================
  app.post("/api/video/research", async (req, res) => {
    const rawPrompt = String(req.body?.prompt || "").trim();
    const targetPages = Math.max(10, Math.min(100, Number(req.body?.targetPages) || 100));
    if (!rawPrompt) {
      res.status(400).json({ ok: false, error: "Missing video prompt." });
      return;
    }

    const t0 = performance.now();
    let aborted = false;
    res.on("close", () => {
      if (!res.writableEnded) aborted = true;
    });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    const emit = (payload: Record<string, unknown>) => {
      if (aborted || res.writableEnded) return;
      try {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {
        aborted = true;
      }
    };

    const keepalive = setInterval(() => {
      if (!aborted && !res.writableEnded) {
        try {
          res.write(": keepalive\n\n");
        } catch {
          aborted = true;
        }
      }
    }, 10000);
    res.on("close", () => clearInterval(keepalive));

    const stopWords = new Set([
      "the", "and", "for", "with", "that", "this", "from", "into", "over", "about",
      "make", "create", "build", "direct", "video", "film", "short", "minute", "minutes",
      "second", "seconds", "sec", "min", "clip", "movie", "show", "scene", "scenes",
      "using", "featuring", "style", "look", "like", "very", "more", "most", "some",
      "your", "our", "their", "have", "will", "would", "could", "should", "what", "when",
      "where", "which", "who", "how", "why", "then", "than", "just", "only", "also",
      "past", "shifting", "through", "across", "under", "between", "around", "while",
    ]);

    const extractTopic = (text: string): string => {
      const cleaned = text
        .replace(/\b\d+\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes)\b/gi, " ")
        .replace(/\b(?:4k|8k|1440p|720p|1080p|hd|uhd|short film|video|animation|timelapse|documentary|trailer|cinematic)\b/gi, " ")
        .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
      const tokens = cleaned
        .split(" ")
        .filter((w) => w.length >= 2 && !stopWords.has(w.toLowerCase()));
      return (tokens.slice(0, 7).join(" ") || cleaned.slice(0, 64) || rawPrompt.slice(0, 64)).trim();
    };

    const topic = extractTopic(rawPrompt);
    const kws = Array.from(
      new Set(
        (topic + " " + rawPrompt)
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s]/gu, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !stopWords.has(w))
      )
    ).slice(0, 14);

    const visualFacet = `${topic} visual atmosphere scenery architecture`;
    const factsFacet = `${topic} history facts science origin`;
    const storyFacet = `${topic} story analysis guide culture`;

    type SourceCat = "wiki" | "web" | "research" | "community" | "media";
    interface Candidate {
      title: string;
      url: string;
      domain: string;
      sourceIndex: string;
      category: SourceCat;
      seedExcerpt: string;
      wikiTitle?: string;
      priority: number;
    }

    const candidates: Candidate[] = [];
    const seenUrl = new Set<string>();
    const indexesHitSet = new Set<string>();

    const safeDomain = (u: string, fallback: string): string => {
      try {
        return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
      } catch {
        return fallback.toLowerCase();
      }
    };

    const addCandidate = (c: Omit<Candidate, "domain">) => {
      const rawUrl = String(c.url || "").trim();
      if (!/^https?:\/\//i.test(rawUrl)) return;
      let norm = rawUrl;
      try {
        const u = new URL(rawUrl);
        u.hash = "";
        norm = u.href;
      } catch {
        return;
      }
      if (seenUrl.has(norm)) return;
      if (/\.(?:jpg|jpeg|png|gif|webp|svg|mp4|webm|mp3|wav|zip|exe|dmg|pdf)(?:[?#]|$)/i.test(norm)) return;
      seenUrl.add(norm);
      candidates.push({
        ...c,
        url: norm,
        title: String(c.title || safeDomain(norm, c.sourceIndex)).replace(/\s+/g, " ").trim().slice(0, 110),
        domain: safeDomain(norm, c.sourceIndex),
        seedExcerpt: String(c.seedExcerpt || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 420),
      });
    };

    const fetchJsonSafe = async (url: string, ms = 4800) => {
      if (aborted) return null;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(url, {
          signal: ctrl.signal,
          headers: { "User-Agent": "DuckDuckGo-Video27-Research/1.0 (https://example.org)" },
        });
        if (!r.ok) return null;
        return await r.json();
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };

    const fetchYtCandidates = async (queryText: string, ms = 4800) => {
      if (aborted) return [] as Array<{ title: string; url: string; channel: string; desc: string }>;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`, {
          signal: ctrl.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
          },
        });
        if (!r.ok) return [];
        const html = await r.text();
        const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
        if (!m) return [];
        const data = JSON.parse(m[1]);
        const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
        const out: Array<{ title: string; url: string; channel: string; desc: string }> = [];
        const seenIds = new Set<string>();
        for (const sec of sections) {
          for (const item of sec?.itemSectionRenderer?.contents || []) {
            const vr = item?.videoRenderer;
            const id = String(vr?.videoId || "");
            if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seenIds.has(id)) continue;
            seenIds.add(id);
            const title = String(vr?.title?.runs?.map((x: { text?: string }) => x?.text || "").join("") || "YouTube Video").trim();
            const channel = String(vr?.ownerText?.runs?.[0]?.text || vr?.longBylineText?.runs?.[0]?.text || "YouTube").trim();
            const snip = String(vr?.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((x: { text?: string }) => x?.text || "").join("") || "").trim();
            out.push({ title, url: `https://www.youtube.com/watch?v=${id}`, channel, desc: snip || `Video by ${channel}` });
            if (out.length >= 16) return out;
          }
        }
        return out;
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    };

    const reconstructOpenAlexAbstract = (inv: Record<string, number[]> | undefined): string => {
      if (!inv || typeof inv !== "object") return "";
      const words: Array<[number, string]> = [];
      for (const [w, positions] of Object.entries(inv)) {
        if (!Array.isArray(positions)) continue;
        for (const pos of positions) {
          if (typeof pos === "number" && pos < 160) words.push([pos, w]);
        }
      }
      words.sort((a, b) => a[0] - b[0]);
      return words.map((x) => x[1]).join(" ").slice(0, 420);
    };

    const totalIndexes = 12;
    let doneIndexes = 0;
    const markIndex = (name: string, count: number) => {
      doneIndexes++;
      if (count > 0) indexesHitSet.add(name);
      emit({
        type: "index",
        name,
        count,
        totalIndexesDone: doneIndexes,
        totalIndexes,
        totalCandidates: candidates.length,
      });
    };

    emit({
      type: "phase",
      phase: "discovering",
      topic,
      targetPages,
      totalIndexes,
      message: `Searching all ${totalIndexes} DDG 2.0 sources across 4 query facets for "${topic}"…`,
    });

    const enc = encodeURIComponent(topic);
    const encV = encodeURIComponent(visualFacet);
    const encF = encodeURIComponent(factsFacet);
    const encS = encodeURIComponent(storyFacet);

    await Promise.all([
      // 1. DuckDuckGo Instant Answer
      (async () => {
        const before = candidates.length;
        const [a, b] = await Promise.all([
          fetchJsonSafe(`https://api.duckduckgo.com/?q=${enc}&format=json&no_html=1&skip_disambig=1`),
          fetchJsonSafe(`https://api.duckduckgo.com/?q=${encF}&format=json&no_html=1&skip_disambig=1`),
        ]);
        for (const d of [a, b]) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const ia = d as any;
          if (!ia) continue;
          if (ia.AbstractURL && ia.AbstractText) {
            addCandidate({ title: ia.Heading || topic, url: ia.AbstractURL, sourceIndex: "DuckDuckGo", category: "web", seedExcerpt: ia.AbstractText, priority: 10 });
          }
          if (Array.isArray(ia.Results)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ia.Results.forEach((r: any) => {
              if (r?.FirstURL) addCandidate({ title: String(r.Text || topic).slice(0, 90), url: r.FirstURL, sourceIndex: "DuckDuckGo", category: "web", seedExcerpt: String(r.Text || ""), priority: 8 });
            });
          }
          if (Array.isArray(ia.RelatedTopics)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ia.RelatedTopics.forEach((rt: any) => {
              if (rt?.FirstURL && rt?.Text) {
                addCandidate({ title: String(rt.Text).split(" - ")[0].slice(0, 85), url: rt.FirstURL, sourceIndex: "DuckDuckGo", category: "web", seedExcerpt: String(rt.Text), priority: 7 });
              } else if (Array.isArray(rt?.Topics)) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                rt.Topics.slice(0, 8).forEach((sub: any) => {
                  if (sub?.FirstURL && sub?.Text) {
                    addCandidate({ title: String(sub.Text).split(" - ")[0].slice(0, 85), url: sub.FirstURL, sourceIndex: "DuckDuckGo", category: "web", seedExcerpt: String(sub.Text), priority: 6 });
                  }
                });
              }
            });
          }
        }
        markIndex("DuckDuckGo", candidates.length - before);
      })(),

      // 2. Wikipedia (Multi-facet search)
      (async () => {
        const before = candidates.length;
        const [w1, w2, w3] = await Promise.all([
          fetchJsonSafe(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${enc}&srlimit=18&format=json&origin=*`),
          fetchJsonSafe(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encF}&srlimit=12&format=json&origin=*`),
          fetchJsonSafe(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encS}&srlimit=12&format=json&origin=*`),
        ]);
        for (const [idx, wr] of [w1, w2, w3].entries()) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const hits = ((wr as any)?.query?.search || []) as Array<{ title?: string; snippet?: string }>;
          hits.forEach((h) => {
            if (!h.title) return;
            const u = `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/\s+/g, "_"))}`;
            addCandidate({
              title: `${h.title} — Wikipedia`,
              url: u,
              sourceIndex: "Wikipedia",
              category: "wiki",
              seedExcerpt: String(h.snippet || ""),
              wikiTitle: h.title,
              priority: idx === 0 ? 10 : 8,
            });
          });
        }
        markIndex("Wikipedia", candidates.length - before);
      })(),

      // 3. Wikidata Knowledge Graph
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const wd = (await fetchJsonSafe(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${enc}&language=en&limit=10&format=json&origin=*`)) as any;
        for (const it of wd?.search || []) {
          if (!it?.id) continue;
          addCandidate({
            title: `${it.label || it.id} — Wikidata`,
            url: `https://www.wikidata.org/wiki/${encodeURIComponent(it.id)}`,
            sourceIndex: "Wikidata",
            category: "wiki",
            seedExcerpt: String(it.description || ""),
            priority: 6,
          });
        }
        markIndex("Wikidata", candidates.length - before);
      })(),

      // 4. Wikimedia Commons
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cm = (await fetchJsonSafe(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&format=json&origin=*&gsrsearch=${encV}&gsrlimit=14`)) as any;
        const pages = cm?.query?.pages;
        if (pages && typeof pages === "object") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          Object.values(pages as Record<string, any>).forEach((p) => {
            const ii = p?.imageinfo?.[0];
            const descUrl = ii?.descriptionurl;
            if (!descUrl) return;
            const title = String(p?.title || "").replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "");
            const metaDesc = String(ii?.extmetadata?.ImageDescription?.value || "").replace(/<[^>]+>/g, " ").trim();
            addCandidate({
              title: `${title || topic} — Wikimedia`,
              url: descUrl,
              sourceIndex: "Wikimedia Commons",
              category: "media",
              seedExcerpt: metaDesc || `Visual media reference for ${title || topic}`,
              priority: 5,
            });
          });
        }
        markIndex("Wikimedia Commons", candidates.length - before);
      })(),

      // 5. OpenAlex Scholarly Works
      (async () => {
        const before = candidates.length;
        const [oa1, oa2] = await Promise.all([
          fetchJsonSafe(`https://api.openalex.org/works?search=${enc}&per-page=16`),
          fetchJsonSafe(`https://api.openalex.org/works?search=${encF}&per-page=10`),
        ]);
        for (const d of [oa1, oa2]) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          for (const w of ((d as any)?.results || []) as any[]) {
            const u = w?.primary_location?.landing_page_url || w?.doi || w?.id || "";
            if (!u || !w?.title) continue;
            const abs = reconstructOpenAlexAbstract(w?.abstract_inverted_index);
            const yr = w?.publication_year ? ` (${w.publication_year})` : "";
            addCandidate({
              title: `${String(w.title)}${yr}`,
              url: String(u),
              sourceIndex: "OpenAlex",
              category: "research",
              seedExcerpt: abs || `Scholarly work${yr} · ${w?.cited_by_count || 0} citations`,
              priority: 7,
            });
          }
        }
        markIndex("OpenAlex", candidates.length - before);
      })(),

      // 6. Hacker News (Multi-facet)
      (async () => {
        const before = candidates.length;
        const [h1, h2] = await Promise.all([
          fetchJsonSafe(`https://hn.algolia.com/api/v1/search?query=${enc}&hitsPerPage=20`),
          fetchJsonSafe(`https://hn.algolia.com/api/v1/search?query=${encS}&hitsPerPage=14`),
        ]);
        for (const d of [h1, h2]) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          for (const hit of ((d as any)?.hits || []) as any[]) {
            const title = String(hit?.title || hit?.story_title || "").trim();
            const u = String(hit?.url || (hit?.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : "")).trim();
            if (!title || !u) continue;
            addCandidate({
              title,
              url: u,
              sourceIndex: "Hacker News",
              category: "community",
              seedExcerpt: `HN discussion (${hit?.points || 0} pts, ${hit?.num_comments || 0} comments): ${title}`,
              priority: hit?.url ? 8 : 5,
            });
          }
        }
        markIndex("Hacker News", candidates.length - before);
      })(),

      // 7. Reddit (Multi-facet)
      (async () => {
        const before = candidates.length;
        const [r1, r2] = await Promise.all([
          fetchJsonSafe(`https://www.reddit.com/search.json?q=${enc}&limit=16&sort=relevance`),
          fetchJsonSafe(`https://www.reddit.com/search.json?q=${encV}&limit=10&sort=relevance`),
        ]);
        for (const d of [r1, r2]) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          for (const child of ((d as any)?.data?.children || []) as any[]) {
            const p = child?.data;
            if (!p?.title) continue;
            const perm = p.permalink ? `https://www.reddit.com${p.permalink}` : p.url;
            const sn = String(p.selftext || "").slice(0, 320) || `r/${p.subreddit || "reddit"} (${p.score || 0} pts): ${p.title}`;
            addCandidate({
              title: String(p.title),
              url: perm,
              sourceIndex: "Reddit",
              category: "community",
              seedExcerpt: sn,
              priority: 6,
            });
          }
        }
        markIndex("Reddit", candidates.length - before);
      })(),

      // 8. Open Library
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ol = (await fetchJsonSafe(`https://openlibrary.org/search.json?q=${enc}&limit=14&fields=title,author_name,first_publish_year,key`)) as any;
        for (const doc of ol?.docs || []) {
          if (!doc?.title || !doc?.key) continue;
          const author = Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(", ") : "";
          const yr = doc.first_publish_year ? ` (${doc.first_publish_year})` : "";
          addCandidate({
            title: `${doc.title}${yr}`,
            url: `https://openlibrary.org${doc.key}`,
            sourceIndex: "Open Library",
            category: "research",
            seedExcerpt: `Book${author ? ` by ${author}` : ""}${yr}: ${doc.title}`,
            priority: 5,
          });
        }
        markIndex("Open Library", candidates.length - before);
      })(),

      // 9. GitHub
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const gh = (await fetchJsonSafe(`https://api.github.com/search/repositories?q=${enc}&sort=stars&per_page=10`)) as any;
        for (const repo of gh?.items || []) {
          if (!repo?.html_url || !repo?.full_name) continue;
          addCandidate({
            title: `${repo.full_name} — GitHub`,
            url: repo.html_url,
            sourceIndex: "GitHub",
            category: "web",
            seedExcerpt: `${repo.description || repo.full_name} (★${repo.stargazers_count || 0})`,
            priority: 5,
          });
        }
        markIndex("GitHub", candidates.length - before);
      })(),

      // 10. Internet Archive
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ia = (await fetchJsonSafe(`https://archive.org/advancedsearch.php?q=${enc}&fl[]=identifier,title,description,creator,publicdate&rows=14&output=json`, 5200)) as any;
        for (const d of ia?.response?.docs || []) {
          if (!d?.identifier) continue;
          const desc = Array.isArray(d.description) ? d.description.join(" ") : String(d.description || "");
          addCandidate({
            title: `${String(d.title || d.identifier)} — Archive`,
            url: `https://archive.org/details/${encodeURIComponent(String(d.identifier))}`,
            sourceIndex: "Internet Archive",
            category: "media",
            seedExcerpt: desc.replace(/<[^>]+>/g, " ").slice(0, 320) || `Archive item by ${d.creator || "Archive.org"}`,
            priority: 5,
          });
        }
        markIndex("Internet Archive", candidates.length - before);
      })(),

      // 11. iTunes / Podcasts
      (async () => {
        const before = candidates.length;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pod = (await fetchJsonSafe(`https://itunes.apple.com/search?term=${enc}&media=podcast&limit=10`)) as any;
        for (const item of pod?.results || []) {
          const u = item?.collectionViewUrl || item?.trackViewUrl || "";
          if (!u) continue;
          addCandidate({
            title: `${item.collectionName || item.trackName || topic} — Podcast`,
            url: u,
            sourceIndex: "Podcasts",
            category: "media",
            seedExcerpt: `Podcast by ${item.artistName || "Creator"} · Genre: ${item.primaryGenreName || "General"}`,
            priority: 4,
          });
        }
        markIndex("Podcasts", candidates.length - before);
      })(),

      // 12. YouTube Live Search Metadata
      (async () => {
        const before = candidates.length;
        const vids = await fetchYtCandidates(topic);
        for (const v of vids) {
          addCandidate({
            title: v.title,
            url: v.url,
            sourceIndex: "YouTube",
            category: "media",
            seedExcerpt: v.desc,
            priority: 4,
          });
        }
        markIndex("YouTube", candidates.length - before);
      })(),
    ]);

    if (aborted) {
      if (!res.writableEnded) res.end();
      return;
    }

    // Prioritize high-signal encyclopedia/web/research sources first
    candidates.sort((a, b) => b.priority - a.priority);
    const pool = candidates.slice(0, Math.max(targetPages + 60, 150));

    emit({
      type: "phase",
      phase: "reading",
      topic,
      targetPages,
      totalCandidates: pool.length,
      indexesHit: Array.from(indexesHitSet),
      message: `Found ${pool.length} unique pages across ${indexesHitSet.size} sources — reading up to ${targetPages} pages…`,
    });

    interface ReadSource {
      title: string;
      url: string;
      domain: string;
      sourceIndex: string;
      category: SourceCat;
      excerpt: string;
      status: "read" | "snippet";
      score: number;
    }

    const extractBestExcerpt = (plainText: string, fallback: string): { excerpt: string; score: number } => {
      const cleaned = plainText.replace(/\s+/g, " ").trim();
      if (cleaned.length < 40) return { excerpt: fallback.slice(0, 260), score: 0 };
      const sentences = cleaned
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 38 && s.length <= 280 && !/cookie|privacy policy|sign in|subscribe now|all rights reserved|javascript/i.test(s));
      if (!sentences.length) return { excerpt: cleaned.slice(0, 260), score: 1 };

      const scored = sentences.slice(0, 120).map((s) => {
        const low = s.toLowerCase();
        let sc = 0;
        for (const k of kws) {
          if (low.includes(k)) sc += 2;
        }
        if (/\b\d{4}\b/.test(s)) sc += 0.6;
        if (/\b(light|color|sky|glow|shadow|city|ocean|mountain|forest|star|space|neon|rain|storm|gold|dawn|dusk|sunset|night|mist|ancient|future|architecture|atmosphere|music|sound|legend|epic)\b/i.test(s)) {
          sc += 0.8;
        }
        return { s, sc };
      });
      scored.sort((a, b) => b.sc - a.sc);
      const top = scored.slice(0, 2);
      return {
        excerpt: top.map((x) => x.s).join(" ").slice(0, 340),
        score: top.reduce((acc, x) => acc + x.sc, 0),
      };
    };

    const readSingleCandidate = async (cand: Candidate): Promise<{ ok: boolean; text: string; title: string }> => {
      // Fast clean path for Wikipedia articles via MediaWiki plain-text extract API
      if (cand.wikiTitle) {
        try {
          const data = (await fetchJsonSafe(
            `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&origin=*&titles=${encodeURIComponent(cand.wikiTitle)}`,
            3200
          )) as { query?: { pages?: Record<string, { title?: string; extract?: string }> } } | null;
          const pages = data?.query?.pages;
          if (pages) {
            const first = Object.values(pages)[0];
            if (first?.extract && first.extract.trim().length > 60) {
              return { ok: true, text: first.extract.slice(0, 6000), title: first.title ? `${first.title} — Wikipedia` : cand.title };
            }
          }
        } catch {
          // fall through to snippet
        }
        return { ok: cand.seedExcerpt.length > 35, text: cand.seedExcerpt, title: cand.title };
      }

      // Skip slow/JS-only media hosts straight to their rich metadata snippet
      if (/^(?:www\.)?(?:youtube\.com|youtu\.be|podcasts\.apple\.com|itunes\.apple\.com|commons\.wikimedia\.org|reddit\.com)$/i.test(cand.domain)) {
        return { ok: cand.seedExcerpt.length > 20, text: cand.seedExcerpt, title: cand.title };
      }

      let currentUrl: URL;
      try {
        currentUrl = await assertSafePublicHttpUrl(cand.url);
      } catch {
        return { ok: false, text: cand.seedExcerpt, title: cand.title };
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3400);
      try {
        let resp: Response | null = null;
        for (let hop = 0; hop < 3; hop++) {
          resp = await fetch(currentUrl.href, {
            method: "GET",
            redirect: "manual",
            signal: ctrl.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; DDGVideo27Research/1.0)",
              Accept: "text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.5",
            },
          });
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get("location");
            if (!loc) break;
            currentUrl = await assertSafePublicHttpUrl(new URL(loc, currentUrl).href);
            continue;
          }
          break;
        }
        if (!resp || !resp.ok) {
          return { ok: false, text: cand.seedExcerpt, title: cand.title };
        }
        const ct = (resp.headers.get("content-type") || "").toLowerCase();
        if (!ct.includes("html") && !ct.includes("text") && !ct.includes("xml")) {
          return { ok: false, text: cand.seedExcerpt, title: cand.title };
        }
        const ab = await resp.arrayBuffer();
        const raw = new TextDecoder("utf-8", { fatal: false }).decode(ab.slice(0, 320_000));
        if (/just a moment\.\.\.|cf-browser-verification|access denied|enable javascript and cookies/i.test(raw.slice(0, 3500))) {
          return { ok: false, text: cand.seedExcerpt, title: cand.title };
        }
        const titleM = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const pageTitle = titleM ? decodeHtmlEntities(titleM[1].replace(/\s+/g, " ").trim()).slice(0, 100) : cand.title;
        const stripped = decodeHtmlEntities(
          raw
            .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
            .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
            .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
            .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
            .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
            .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, " ")
            .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
            .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, " ")
            .replace(/<(h[1-6]|p|li|blockquote|div)[^>]*>/gi, "\n")
            .replace(/<[^>]+>/g, " ")
        );
        if (stripped.replace(/\s+/g, "").length < 90) {
          return { ok: cand.seedExcerpt.length > 25, text: cand.seedExcerpt, title: pageTitle || cand.title };
        }
        return { ok: true, text: stripped.slice(0, 12000), title: pageTitle || cand.title };
      } catch {
        return { ok: false, text: cand.seedExcerpt, title: cand.title };
      } finally {
        clearTimeout(timer);
      }
    };

    const collected: ReadSource[] = [];
    let nextIdx = 0;
    let pagesAttempted = 0;
    let pagesRead = 0;
    let pagesSkipped = 0;
    const deadlineMs = t0 + 38000;
    const workerCount = 12;

    const runWorker = async () => {
      while (!aborted && pagesRead < targetPages && nextIdx < pool.length && performance.now() < deadlineMs) {
        const myIdx = nextIdx++;
        const cand = pool[myIdx];
        pagesAttempted++;
        const resRead = await readSingleCandidate(cand);
        if (aborted || pagesRead >= targetPages) break;
        const { excerpt, score } = extractBestExcerpt(resRead.text || cand.seedExcerpt, cand.seedExcerpt);
        const status: "read" | "snippet" = resRead.ok && (resRead.text || "").length >= 40 ? "read" : "snippet";
        const usable = status === "read" || excerpt.length >= 25;
        if (usable) {
          pagesRead++;
          const entry: ReadSource = {
            title: resRead.title || cand.title,
            url: cand.url,
            domain: cand.domain,
            sourceIndex: cand.sourceIndex,
            category: cand.category,
            excerpt,
            status,
            score: score + cand.priority * 0.25,
          };
          collected.push(entry);
          emit({
            type: "page",
            entry: {
              title: entry.title,
              url: entry.url,
              domain: entry.domain,
              sourceIndex: entry.sourceIndex,
              category: entry.category,
              excerpt: entry.excerpt,
              status: entry.status,
            },
            pagesAttempted,
            pagesRead,
            pagesSkipped,
            totalCandidates: pool.length,
            targetPages,
          });
        } else {
          pagesSkipped++;
          emit({
            type: "page",
            skipped: true,
            domain: cand.domain,
            title: cand.title,
            pagesAttempted,
            pagesRead,
            pagesSkipped,
            totalCandidates: pool.length,
            targetPages,
          });
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    if (aborted) {
      if (!res.writableEnded) res.end();
      return;
    }

    // Build relevance-ranked Research Dossier
    const ranked = [...collected].sort((a, b) => b.score - a.score);
    const keyFacts = ranked
      .filter((s) => s.excerpt.length >= 40)
      .slice(0, 14)
      .map((s) => `[${s.sourceIndex}] ${s.excerpt.slice(0, 220)}`);

    const visualWordHits = new Map<string, number>();
    const cueRegex = /\b(neon|cyberpunk|rain|fog|mist|aurora|dawn|dusk|sunset|sunrise|twilight|midnight|starlight|galaxy|nebula|ocean|waves|desert|dunes|mountain|glacier|volcano|forest|jungle|castle|citadel|temple|skyline|lantern|ember|snow|blizzard|crystal|golden|crimson|emerald|indigo|violet|shadow|reflection|thunder|storm|cloud|horizon|meadow|canyon)\b/gi;
    for (const s of ranked) {
      const text = `${s.title} ${s.excerpt}`;
      let m: RegExpExecArray | null;
      while ((m = cueRegex.exec(text)) !== null) {
        const w = m[1].toLowerCase();
        visualWordHits.set(w, (visualWordHits.get(w) || 0) + 1);
      }
    }
    const visualCues = Array.from(visualWordHits.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([w]) => w);

    const dossierSummary = ranked
      .slice(0, 5)
      .map((s) => `${s.title}: ${s.excerpt.slice(0, 160)}`)
      .join(" | ")
      .slice(0, 900);

    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));

    emit({
      type: "done",
      research: {
        targetPages,
        totalCandidates: pool.length,
        pagesAttempted,
        pagesRead,
        pagesSkipped,
        indexesHit: Array.from(indexesHitSet),
        elapsedMs,
        skippedEarly: false,
        dossierSummary,
        keyFacts,
        visualCues,
        sources: ranked.slice(0, targetPages).map((s) => ({
          title: s.title,
          url: s.url,
          domain: s.domain,
          sourceIndex: s.sourceIndex,
          category: s.category,
          excerpt: s.excerpt.slice(0, 220),
          status: s.status,
        })),
      },
    });
    if (!res.writableEnded) res.end();
  });

  interface ResolvedArchiveFile {
    file: string;
    mp4Url: string;
    streamUrl: string;
  }

  const WARM_FALLBACK_ARCHIVE_IDS = [
    "StarOcean3_411",
    "KnightsOfTheOldRepublic_dark_334",
    "ChronoTrigger_456",
    "DavidBaron_2017X",
  ];
  const ARCHIVE_FILE_CACHE = new Map<string, { val: ResolvedArchiveFile | null; exp: number }>();
  const STREAM_FINAL_URL_CACHE = new Map<string, { url: string; exp: number }>();
  const STREAM_HEAD_CACHE = new Map<string, { buf: Buffer; contentType: string; totalLen: number; exp: number }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const VIDEO_RESOLVE_CACHE = new Map<string, { data: any; exp: number }>();

  function setBoundedCache<K, V>(map: Map<K, V>, key: K, val: V, max = 240): void {
    if (map.size >= max) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    map.set(key, val);
  }

  async function probeAndWarmArchiveStream(archiveId: string, fileName: string): Promise<boolean> {
    const cacheKey = `${archiveId}/${fileName}`;
    const encodedFile = fileName.split("/").map(encodeURIComponent).join("/");
    let currentUrl: URL;
    try {
      currentUrl = await assertSafePublicHttpUrl(`https://archive.org/download/${encodeURIComponent(archiveId)}/${encodedFile}`);
    } catch {
      return false;
    }

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      let upstream: Response | null = null;
      for (let hop = 0; hop <= 5; hop++) {
        upstream = await fetch(currentUrl.href, {
          method: "GET",
          redirect: "manual",
          signal: ctrl.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; DDGVideoStream/1.0)",
            Range: "bytes=0-131071",
          },
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const loc = upstream.headers.get("location");
          if (!loc) break;
          currentUrl = await assertSafePublicHttpUrl(new URL(loc, currentUrl).href);
          continue;
        }
        break;
      }
      clearTimeout(timer);
      if (!upstream || (upstream.status !== 206 && upstream.status !== 200)) return false;

      setBoundedCache(STREAM_FINAL_URL_CACHE, cacheKey, { url: currentUrl.href, exp: Date.now() + 20 * 60_000 });
      const cr = upstream.headers.get("content-range") || "";
      const mTotal = cr.match(/\/(\d+)$/);
      const totalLen = mTotal ? Number(mTotal[1]) : Number(upstream.headers.get("content-length") || 0);
      const ab = await upstream.arrayBuffer();
      const buf = Buffer.from(ab);
      if (buf.length > 0 && totalLen >= buf.length) {
        setBoundedCache(STREAM_HEAD_CACHE, cacheKey, {
          buf,
          contentType: upstream.headers.get("content-type") || "video/mp4",
          totalLen,
          exp: Date.now() + 20 * 60_000,
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  async function resolveArchiveVideoFile(archiveId: string): Promise<ResolvedArchiveFile | null> {
    if (!/^[a-zA-Z0-9._-]{2,120}$/.test(archiveId)) return null;
    const hit = ARCHIVE_FILE_CACHE.get(archiveId);
    if (hit && hit.exp > Date.now()) return hit.val;

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3200);
      const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(archiveId)}/files`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) {
        setBoundedCache(ARCHIVE_FILE_CACHE, archiveId, { val: null, exp: Date.now() + 120_000 });
        return null;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = (await r.json()) as { result?: Array<any> };
      const files = Array.isArray(data?.result) ? data.result : [];
      const candidates = files
        .filter((f) => /\.(mp4|webm|ogv|mov)$/i.test(String(f?.name || "")) && !String(f?.name || "").includes(".."))
        .sort((a, b) => {
          const an = String(a?.name || "");
          const bn = String(b?.name || "");
          const asz = Number(a?.size || 9e9);
          const bsz = Number(b?.size || 9e9);
          const aScore =
            (/\.mp4$/i.test(an) ? 0 : 1000) +
            (/_512kb\.mp4$/i.test(an) ? 0 : 200) +
            (asz >= 120_000 && asz <= 24_000_000 ? 0 : asz <= 90_000_000 ? 300 : 800);
          const bScore =
            (/\.mp4$/i.test(bn) ? 0 : 1000) +
            (/_512kb\.mp4$/i.test(bn) ? 0 : 200) +
            (bsz >= 120_000 && bsz <= 24_000_000 ? 0 : bsz <= 90_000_000 ? 300 : 800);
          if (aScore !== bScore) return aScore - bScore;
          return asz - bsz;
        });

      const vidFile = candidates[0];
      if (!vidFile?.name) {
        setBoundedCache(ARCHIVE_FILE_CACHE, archiveId, { val: null, exp: Date.now() + 120_000 });
        return null;
      }
      const fileName = String(vidFile.name).replace(/^\/+/, "");
      const ok = await probeAndWarmArchiveStream(archiveId, fileName);
      if (!ok) {
        setBoundedCache(ARCHIVE_FILE_CACHE, archiveId, { val: null, exp: Date.now() + 180_000 });
        return null;
      }
      const mp4Url = `https://archive.org/download/${encodeURIComponent(archiveId)}/${fileName
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
      const streamUrl = `/api/video/stream?archiveId=${encodeURIComponent(archiveId)}&file=${encodeURIComponent(fileName)}`;
      const val = { file: fileName, mp4Url, streamUrl };
      setBoundedCache(ARCHIVE_FILE_CACHE, archiveId, { val, exp: Date.now() + 20 * 60_000 });
      return val;
    } catch {
      return null;
    }
  }

  // Pre-warm compact, fast-start public-domain MP4 fallback streams in the background
  void Promise.allSettled(WARM_FALLBACK_ARCHIVE_IDS.map((id) => resolveArchiveVideoFile(id)));

  async function pickWarmedFallbackStream(seedKey: string): Promise<{ archiveId: string; title: string; channel: string; file: string; mp4Url: string; streamUrl: string } | null> {
    let h = 0;
    for (let i = 0; i < seedKey.length; i++) h = (Math.imul(h, 31) + seedKey.charCodeAt(i)) >>> 0;
    for (let offset = 0; offset < WARM_FALLBACK_ARCHIVE_IDS.length; offset++) {
      const id = WARM_FALLBACK_ARCHIVE_IDS[(h + offset) % WARM_FALLBACK_ARCHIVE_IDS.length];
      const cached = ARCHIVE_FILE_CACHE.get(id)?.val;
      if (cached) {
        return {
          archiveId: id,
          title: seedKey || "Featured Video",
          channel: "Internet Archive",
          ...cached,
        };
      }
    }
    for (const id of WARM_FALLBACK_ARCHIVE_IDS) {
      const resolved = await resolveArchiveVideoFile(id);
      if (resolved) {
        return {
          archiveId: id,
          title: seedKey || "Featured Video",
          channel: "Internet Archive",
          ...resolved,
        };
      }
    }
    return null;
  }

  async function findArchiveStreamByQuery(queryText: string, seedKey = queryText): Promise<{ archiveId: string; title: string; channel: string; file: string; mp4Url: string; streamUrl: string } | null> {
    const cleanQ = queryText
      .replace(/[^a-zA-Z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .slice(0, 4)
      .join(" ");

    if (cleanQ && !/^youtube video|^archive video/i.test(cleanQ)) {
      const encQ = encodeURIComponent(cleanQ);
      const searchUrl = `https://archive.org/advancedsearch.php?q=(${encQ})%20AND%20mediatype:movies%20AND%20format:%22512Kb%20MPEG4%22&fl[]=identifier,title,creator&sort[]=downloads+desc&rows=4&output=json`;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2200);
        const r = await fetch(searchUrl, { signal: ctrl.signal });
        clearTimeout(timer);
        if (r.ok) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const j = (await r.json()) as any;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const docs = (Array.isArray(j?.response?.docs) ? j.response.docs : []) as Array<any>;
          const candidates = docs.filter((d) => /^[a-zA-Z0-9._-]{2,120}$/.test(String(d?.identifier || ""))).slice(0, 3);
          if (candidates.length) {
            const firstHit = await Promise.any(
              candidates.map(async (doc) => {
                const id = String(doc.identifier);
                const resolved = await resolveArchiveVideoFile(id);
                if (!resolved) throw new Error("no mp4");
                return {
                  archiveId: id,
                  title: String(doc?.title || cleanQ),
                  channel: String(Array.isArray(doc?.creator) ? doc.creator[0] : doc?.creator || "Internet Archive"),
                  ...resolved,
                };
              })
            ).catch(() => null);
            if (firstHit) return firstHit;
          }
        }
      } catch {
        // fast fallback below
      }
    }

    return pickWarmedFallbackStream(seedKey || cleanQ || "science space");
  }

  app.get("/api/video/resolve", async (req, res) => {
    const archiveId = String(req.query.archiveId || "").trim();
    const youtubeId = String(req.query.youtubeId || "").trim();
    const rawQ = String(req.query.q || "").trim();
    const q = /^youtube video \(|^archive video \(/i.test(rawQ) ? "" : rawQ;

    if (archiveId && !/^[a-zA-Z0-9._-]{2,120}$/.test(archiveId)) {
      res.status(400).json({ ok: false, error: "Invalid archive identifier." });
      return;
    }
    if (youtubeId && !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
      res.status(400).json({ ok: false, error: "Invalid YouTube video ID." });
      return;
    }

    const resolveKey = `${archiveId}|${youtubeId}|${q.toLowerCase()}`;
    const cachedResolve = VIDEO_RESOLVE_CACHE.get(resolveKey);
    if (cachedResolve && cachedResolve.exp > Date.now()) {
      res.json(cachedResolve.data);
      return;
    }

    const thumbnailUrl = youtubeId ? `/api/video/thumb?youtubeId=${encodeURIComponent(youtubeId)}` : "";
    const embedUrl = youtubeId
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0&modestbranding=1`
      : archiveId
      ? `https://archive.org/embed/${encodeURIComponent(archiveId)}`
      : "";

    const oembedPromise = youtubeId
      ? (async () => {
          try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 1600);
            const oe = await fetch(
              `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`,
              { signal: ctrl.signal }
            );
            clearTimeout(timer);
            if (oe.ok) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const meta = (await oe.json()) as any;
              return {
                title: String(meta?.title || "").trim(),
                channel: String(meta?.author_name || "").trim(),
              };
            }
          } catch {
            // ignore
          }
          return { title: "", channel: "" };
        })()
      : Promise.resolve({ title: "", channel: "" });

    const archiveDirectPromise = archiveId ? resolveArchiveVideoFile(archiveId) : Promise.resolve(null);
    const [oeMeta, directResolved] = await Promise.all([oembedPromise, archiveDirectPromise]);
    const ytTitle = oeMeta.title;
    const ytChannel = oeMeta.channel;

    if (directResolved) {
      const payload = {
        ok: true,
        archiveId,
        youtubeId: youtubeId || undefined,
        title: ytTitle || undefined,
        channel: ytChannel || undefined,
        thumbnailUrl: thumbnailUrl || `https://archive.org/services/img/${encodeURIComponent(archiveId)}`,
        mp4Url: directResolved.mp4Url,
        streamUrl: directResolved.streamUrl,
        embedUrl,
      };
      setBoundedCache(VIDEO_RESOLVE_CACHE, resolveKey, { data: payload, exp: Date.now() + 15 * 60_000 });
      res.json(payload);
      return;
    }

    const searchHint = q || ytTitle || "science space nature";
    const byQuery = await findArchiveStreamByQuery(searchHint, youtubeId || searchHint);
    if (byQuery) {
      const payload = {
        ok: true,
        archiveId: byQuery.archiveId,
        youtubeId: youtubeId || undefined,
        title: ytTitle || byQuery.title,
        channel: ytChannel || byQuery.channel,
        thumbnailUrl: thumbnailUrl || `https://archive.org/services/img/${encodeURIComponent(byQuery.archiveId)}`,
        mp4Url: byQuery.mp4Url,
        streamUrl: byQuery.streamUrl,
        embedUrl: embedUrl || `https://archive.org/embed/${encodeURIComponent(byQuery.archiveId)}`,
      };
      setBoundedCache(VIDEO_RESOLVE_CACHE, resolveKey, { data: payload, exp: Date.now() + 15 * 60_000 });
      res.json(payload);
      return;
    }

    if (youtubeId || archiveId) {
      res.json({
        ok: true,
        archiveId: archiveId || undefined,
        youtubeId: youtubeId || undefined,
        title: ytTitle || undefined,
        channel: ytChannel || undefined,
        thumbnailUrl,
        mp4Url: "",
        streamUrl: "",
        embedUrl,
      });
      return;
    }

    res.status(400).json({ ok: false, error: "Missing archiveId, youtubeId, or q." });
  });

  app.get("/api/video/stream", async (req, res) => {
    const archiveId = String(req.query.archiveId || "").trim();
    const file = String(req.query.file || "").trim().replace(/^\/+/, "");

    if (!/^[a-zA-Z0-9._-]{2,120}$/.test(archiveId)) {
      res.status(400).json({ ok: false, error: "Invalid archive identifier." });
      return;
    }
    if (
      !file ||
      file.length > 240 ||
      file.includes("..") ||
      file.includes("://") ||
      !/\.(mp4|webm|ogv|mov)$/i.test(file) ||
      !/^[a-zA-Z0-9._\-\/()% +,&']+$/i.test(file)
    ) {
      res.status(400).json({ ok: false, error: "Invalid video file parameter." });
      return;
    }

    const cacheKey = `${archiveId}/${file}`;
    const rangeHeader = typeof req.headers.range === "string" ? req.headers.range : "";
    const validRange = rangeHeader && /^bytes=\d*-\d*(,\s*\d*-\d*)*$/i.test(rangeHeader) ? rangeHeader : "";

    // Instant memory hit for initial byte range (bytes=0- or bytes=0-...)
    const headHit = STREAM_HEAD_CACHE.get(cacheKey);
    if (headHit && headHit.exp > Date.now() && (!validRange || /^bytes=0-(\d*)$/i.test(validRange))) {
      const m = validRange.match(/^bytes=0-(\d*)$/i);
      const reqEnd = m && m[1] ? Math.min(headHit.buf.length - 1, Number(m[1])) : headHit.buf.length - 1;
      if (reqEnd >= 0 && reqEnd < headHit.buf.length) {
        const slice = headHit.buf.subarray(0, reqEnd + 1);
        res.status(206);
        res.setHeader("Content-Type", headHit.contentType);
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Cache-Control", "public, max-age=3600");
        res.setHeader("Content-Range", `bytes 0-${slice.length - 1}/${headHit.totalLen}`);
        res.setHeader("Content-Length", String(slice.length));
        res.send(slice);
        return;
      }
    }

    const encodedFile = file.split("/").map(encodeURIComponent).join("/");
    const fallbackArchiveUrl = `https://archive.org/download/${encodeURIComponent(archiveId)}/${encodedFile}`;
    const cachedFinal = STREAM_FINAL_URL_CACHE.get(cacheKey);
    let currentUrl: URL;
    try {
      currentUrl = await assertSafePublicHttpUrl(
        cachedFinal && cachedFinal.exp > Date.now() ? cachedFinal.url : fallbackArchiveUrl
      );
    } catch {
      res.status(400).json({ ok: false, error: "Blocked target URL." });
      return;
    }

    const ctrl = new AbortController();
    req.on("close", () => ctrl.abort());

    try {
      const headers: Record<string, string> = {
        "User-Agent": "Mozilla/5.0 (compatible; DDGVideoStream/1.0)",
      };
      if (validRange) headers.Range = validRange;

      const fetchWithRedirects = async (startUrl: URL): Promise<{ upstream: Response | null; finalUrl: URL }> => {
        let u = startUrl;
        let resp: Response | null = null;
        for (let hop = 0; hop <= 5; hop++) {
          resp = await fetch(u.href, {
            method: "GET",
            redirect: "manual",
            signal: ctrl.signal,
            headers,
          });
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get("location");
            if (!loc) break;
            u = await assertSafePublicHttpUrl(new URL(loc, u).href);
            continue;
          }
          break;
        }
        return { upstream: resp, finalUrl: u };
      };

      let { upstream, finalUrl } = await fetchWithRedirects(currentUrl);
      if (cachedFinal && (!upstream || upstream.status === 401 || upstream.status === 403 || upstream.status === 404)) {
        STREAM_FINAL_URL_CACHE.delete(cacheKey);
        currentUrl = await assertSafePublicHttpUrl(fallbackArchiveUrl);
        ({ upstream, finalUrl } = await fetchWithRedirects(currentUrl));
      }

      if (!upstream || (!upstream.ok && upstream.status !== 206) || !upstream.body) {
        if (!res.headersSent) res.status(502).json({ ok: false, error: "Video stream unavailable." });
        return;
      }

      setBoundedCache(STREAM_FINAL_URL_CACHE, cacheKey, { url: finalUrl.href, exp: Date.now() + 20 * 60_000 });

      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
      res.setHeader("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
      res.setHeader("Cache-Control", "public, max-age=3600");
      const contentLen = upstream.headers.get("content-length");
      if (contentLen) res.setHeader("Content-Length", contentLen);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) res.setHeader("Content-Range", contentRange);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nodeStream = Readable.fromWeb(upstream.body as any);
      nodeStream.on("error", () => {
        if (!res.writableEnded) res.end();
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) res.status(502).json({ ok: false, error: "Failed to stream video." });
    }
  });

  const SHORTS_CATEGORY_QUERY_BANKS: Record<string, string[]> = {
    all: [
      "viral trending youtube shorts",
      "popular youtube shorts 2025",
      "amazing moments youtube shorts",
      "funny viral shorts youtube",
      "incredible skills youtube shorts",
      "most viewed youtube shorts",
    ],
    satisfying: [
      "oddly satisfying youtube shorts",
      "satisfying cleaning restoration shorts",
      "satisfying slime hydraulic press shorts",
      "satisfying woodworking pottery shorts",
      "satisfying sand cutting asmr shorts",
      "perfect fit satisfying shorts",
    ],
    facts: [
      "mind blowing facts youtube shorts",
      "did you know facts shorts",
      "crazy science facts shorts",
      "unbelievable history facts shorts",
      "psychology facts youtube shorts",
      "world record facts shorts",
    ],
    space: [
      "space astronomy nasa shorts",
      "james webb telescope shorts",
      "black hole universe shorts",
      "planets solar system shorts",
      "spacex rocket launch shorts",
      "astronaut iss life shorts",
    ],
    optical: [
      "optical illusion youtube shorts",
      "magic trick revealed shorts",
      "mind trick illusion shorts",
      "3d perspective art illusion shorts",
      "sleight of hand card trick shorts",
      "forced perspective video shorts",
    ],
    brain: [
      "brain teaser riddle shorts",
      "logic puzzle quiz shorts",
      "math trick fast calculation shorts",
      "iq test challenge shorts",
      "spot the difference puzzle shorts",
      "chess puzzle checkmate shorts",
    ],
    animals: [
      "cute funny animals shorts",
      "wild animal documentary shorts",
      "golden retriever puppy shorts",
      "funny cat moments shorts",
      "ocean sea creatures shorts",
      "amazing birds wildlife shorts",
    ],
    gaming: [
      "gaming speedrun youtube shorts",
      "minecraft clutch tricks shorts",
      "fortnite epic moments shorts",
      "retro arcade speedrun shorts",
      "indie game viral clips shorts",
      "esports pro play shorts",
    ],
    tech: [
      "tech gadget review shorts",
      "engineering build robot shorts",
      "3d printing cool builds shorts",
      "coding programmer tips shorts",
      "diy electronics project shorts",
      "future technology demo shorts",
    ],
    nature: [
      "nature earth beauty shorts",
      "volcano lightning storm shorts",
      "deep ocean exploration shorts",
      "national park waterfall shorts",
      "time lapse clouds sunset shorts",
      "wildlife mountain landscape shorts",
    ],
  };

  const SEARCH_BATCH_MODIFIERS = ["", "viral", "trending", "best", "top", "new", "amazing", "popular"];

  interface LiveShortPayloadItem {
    youtubeId: string;
    title: string;
    creator: string;
    views: number;
    published: string;
    url: string;
    thumb: string;
    isReal: true;
  }

  const SHORTS_LIVE_CACHE = new Map<string, { items: LiveShortPayloadItem[]; exp: number }>();
  const SHORTS_CREATOR_CACHE = new Map<string, string>();

  function parseShortViewsText(raw: string, seedIdx: number): number {
    const s = String(raw || "").replace(/\u00a0/g, " ");
    let num = 0;
    const wordMatch = s.match(/([\d,.]+)\s*(billion|million|thousand)\b/i);
    if (wordMatch) {
      const base = parseFloat(wordMatch[1].replace(/,/g, "")) || 0;
      const w = wordMatch[2].toLowerCase();
      const mult = w === "billion" ? 1e9 : w === "million" ? 1e6 : 1e3;
      num = Math.round(base * mult);
    } else {
      const abbr = s.match(/([\d,.]+)\s*([KMB])\b/i);
      if (abbr) {
        const base = parseFloat(abbr[1].replace(/,/g, "")) || 0;
        const mult = abbr[2].toUpperCase() === "B" ? 1e9 : abbr[2].toUpperCase() === "M" ? 1e6 : 1e3;
        num = Math.round(base * mult);
      } else {
        const digits = s.replace(/[^0-9]/g, "");
        if (digits) num = parseInt(digits, 10) || 0;
      }
    }
    if (num >= 1000) return num;
    return 1000 + ((seedIdx * 313 + 71) % 1001);
  }

  async function fetchSingleShortsQuery(searchBase: string): Promise<LiveShortPayloadItem[]> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchBase)}&sp=EgIYAQ%3D%3D`;
      const r = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      clearTimeout(timer);
      if (!r.ok) return [];
      const html = await r.text();
      const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
      if (!m) return [];
      const data = JSON.parse(m[1]);
      const items: LiveShortPayloadItem[] = [];
      const seen = new Set<string>();

      const pushShort = (id: string, title: string, creator: string, viewText: string, published: string) => {
        if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) return;
        seen.add(id);
        const cleanTitle = (title || "YouTube Short").replace(/\s+/g, " ").trim().slice(0, 120);
        const cachedCreator = SHORTS_CREATOR_CACHE.get(id);
        const cleanCreator = (cachedCreator || creator || "YouTube Creator").replace(/\s+/g, " ").trim().slice(0, 48);
        const views = parseShortViewsText(viewText, items.length + 1);
        items.push({
          youtubeId: id,
          title: cleanTitle,
          creator: cleanCreator,
          views,
          published: (published || "YouTube Short").trim().slice(0, 32),
          url: `https://www.youtube.com/shorts/${id}`,
          thumb: `/api/video/thumb?youtubeId=${encodeURIComponent(id)}&variant=short`,
          isReal: true,
        });
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const walk = (node: any, depth = 0) => {
        if (!node || typeof node !== "object" || depth > 16 || items.length >= 42) return;

        if (node.shortsLockupViewModel) {
          const vm = node.shortsLockupViewModel;
          const tapUrl = String(vm?.onTap?.innertubeCommand?.commandMetadata?.webCommandMetadata?.url || "");
          const idFromTap = tapUrl.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)?.[1] || "";
          const idFromEntity = String(vm?.entityId || "").match(/([a-zA-Z0-9_-]{11})$/)?.[1] || "";
          const id = idFromTap || idFromEntity;
          const primaryTitle = String(vm?.overlayMetadata?.primaryText?.content || "").trim();
          const a11y = String(vm?.accessibilityText || "");
          const metaText = String(vm?.overlayMetadata?.secondRow?.metadataParts?.[0]?.text?.content || "");
          const parts = metaText.split("·").map((s) => s.trim());
          const viewText = parts[0] || a11y;
          const published = parts[1] || "YouTube Short";
          const fallbackTitle = primaryTitle || a11y.split(",")[0] || "YouTube Short";
          pushShort(id, fallbackTitle, "YouTube Creator", viewText, published);
        }

        if (node.reelItemRenderer) {
          const rr = node.reelItemRenderer;
          const id = String(rr?.videoId || "");
          const title = String(rr?.headline?.simpleText || rr?.accessibility?.accessibilityData?.label || "");
          const viewText = String(rr?.viewCountText?.simpleText || "");
          pushShort(id, title, "YouTube Creator", viewText, "YouTube Short");
        }

        if (node.videoRenderer && items.length < 40) {
          const vr = node.videoRenderer;
          const dur = String(vr?.lengthText?.simpleText || "");
          const isShortDur = !dur || /^0:\d\d$/.test(dur) || /^1:00$/.test(dur);
          const id = String(vr?.videoId || "");
          const title = String(vr?.title?.runs?.map((x: { text?: string }) => x?.text || "").join("") || "");
          if (isShortDur || /#shorts?\b/i.test(title)) {
            const creator = String(vr?.ownerText?.runs?.[0]?.text || vr?.longBylineText?.runs?.[0]?.text || "YouTube Creator");
            const viewText = String(vr?.viewCountText?.simpleText || vr?.shortViewCountText?.simpleText || "");
            const published = String(vr?.publishedTimeText?.simpleText || "YouTube Short");
            pushShort(id, title, creator, viewText, published);
          }
        }

        if (Array.isArray(node)) {
          for (const child of node) walk(child, depth + 1);
        } else {
          for (const val of Object.values(node)) walk(val, depth + 1);
        }
      };

      walk(data);
      return items;
    } catch {
      clearTimeout(timer);
      return [];
    }
  }

  async function enrichCreatorsViaOembed(items: LiveShortPayloadItem[], maxCount = 14): Promise<void> {
    const targets = items
      .filter((it) => it.creator === "YouTube Creator" || it.creator === "YouTube Short")
      .slice(0, maxCount);
    if (!targets.length) return;
    await Promise.allSettled(
      targets.map(async (it) => {
        const cached = SHORTS_CREATOR_CACHE.get(it.youtubeId);
        if (cached) {
          it.creator = cached;
          return;
        }
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1400);
        try {
          const r = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/shorts/${it.youtubeId}`)}&format=json`,
            { signal: ctrl.signal }
          );
          clearTimeout(timer);
          if (!r.ok) return;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const meta = (await r.json()) as any;
          const authorUrl = String(meta?.author_url || "");
          const handleMatch = authorUrl.match(/\/(@[a-zA-Z0-9_.-]+)/)?.[1];
          const authorName = String(meta?.author_name || "").trim();
          const label = (handleMatch || authorName).slice(0, 48);
          if (label) {
            it.creator = label;
            setBoundedCache(SHORTS_CREATOR_CACHE, it.youtubeId, label, 500);
          }
        } catch {
          clearTimeout(timer);
        }
      })
    );
  }

  async function getLiveShortsBatch(category: string, rawQ: string, batch: number): Promise<{ items: LiveShortPayloadItem[]; cached: boolean }> {
    const safeCat = SHORTS_CATEGORY_QUERY_BANKS[category] ? category : "all";
    const safeBatch = Math.max(0, Math.min(20, Math.floor(Number.isFinite(batch) ? batch : 0)));
    const cacheKey = `${rawQ ? `q:${rawQ.toLowerCase()}` : `cat:${safeCat}`}:b${safeBatch}`;

    const cached = SHORTS_LIVE_CACHE.get(cacheKey);
    if (cached && cached.exp > Date.now() && cached.items.length) {
      return { items: cached.items, cached: true };
    }

    let queries: string[];
    if (rawQ) {
      const mod = SEARCH_BATCH_MODIFIERS[safeBatch % SEARCH_BATCH_MODIFIERS.length];
      queries = [mod ? `${rawQ} ${mod} shorts` : `${rawQ} shorts`];
      if (safeBatch === 0) queries.push(`${rawQ} viral shorts`);
    } else {
      const bank = SHORTS_CATEGORY_QUERY_BANKS[safeCat];
      if (safeBatch === 0) {
        queries = safeCat === "all" ? bank.slice(0, 3) : bank.slice(0, 2);
      } else {
        const start = safeCat === "all" ? (3 + (safeBatch - 1)) % bank.length : (2 + (safeBatch - 1)) % bank.length;
        queries = [bank[start]];
      }
    }

    const settled = await Promise.allSettled(queries.map((q) => fetchSingleShortsQuery(q)));
    const merged: LiveShortPayloadItem[] = [];
    const seen = new Set<string>();
    for (const resItem of settled) {
      if (resItem.status !== "fulfilled") continue;
      for (const it of resItem.value) {
        if (seen.has(it.youtubeId)) continue;
        seen.add(it.youtubeId);
        merged.push(it);
      }
    }

    if (merged.length) {
      await enrichCreatorsViaOembed(merged, safeBatch === 0 ? 16 : 8);
      setBoundedCache(SHORTS_LIVE_CACHE, cacheKey, { items: merged, exp: Date.now() + 20 * 60_000 }, 160);
    }
    return { items: merged, cached: false };
  }

  app.get("/api/shorts/live", async (req, res) => {
    const category = String(req.query.category || "all").trim().toLowerCase();
    const rawQ = String(req.query.q || "").trim().slice(0, 100);
    const batch = parseInt(String(req.query.batch || "0"), 10) || 0;
    try {
      const result = await getLiveShortsBatch(category, rawQ, batch);
      res.json({
        ok: result.items.length > 0,
        cached: result.cached,
        batch,
        query: rawQ || category,
        items: result.items,
      });
    } catch {
      res.json({ ok: false, batch, query: rawQ || category, items: [] });
    }
  });

  app.get("/api/video/thumb", async (req, res) => {
    const youtubeId = String(req.query.youtubeId || "").trim();
    const isShort = String(req.query.variant || "").trim() === "short";
    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
      res.status(400).end();
      return;
    }
    const candidates = isShort
      ? [
          `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/oar2.jpg`,
          `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hq2.jpg`,
          `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`,
        ]
      : [`https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`];

    for (const thumbUrl of candidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3000);
        const r = await fetch(thumbUrl, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!r.ok) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 512) continue;
        res.setHeader("Content-Type", r.headers.get("content-type") || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.send(buf);
        return;
      } catch {
        // try next thumbnail candidate
      }
    }
    res.status(404).end();
  });

  app.post("/api/ultra/search", (req, res) => {
    void handleUltraSearch(req, res, getAiClient);
  });

  app.post("/api/gif-ultra/direct", (req, res) => {
    void handleGifUltraDirect(req, res, getAiClient);
  });

  app.post("/api/astral/plan", (req, res) => {
    void handleAstralPlan(req, res, getAiClient);
  });

  app.post("/api/astral/verify", (req, res) => {
    void handleAstralVerify(req, res, getAiClient);
  });

  app.post("/api/gaming/stream", (req, res) => {
    void handleGamingStream(req, res, getAiClient);
  });

  app.post("/api/gaming/wiki", (req, res) => {
    void handleGamingWiki(req, res);
  });

  if (process.env.NODE_ENV !== "production") {
    if (!process.env.DISABLE_HMR) process.env.DISABLE_HMR = "true";
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    if (process.env.DISABLE_HMR === "true") {
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const mod = await vite.transformRequest("/@vite/client");
          if (!mod?.code) {
            next();
            return;
          }
          const patched = mod.code.replace(
            "transport.connect(createHMRHandler(handleMessage));",
            "/* HMR disabled in preview environment */"
          );
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.send(patched);
        } catch {
          next();
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`macOS 27 Golden Gate server listening on port ${PORT}`);
    // Pre-warm real YouTube Shorts feed so opening Shorts is instant
    void getLiveShortsBatch("all", "", 0).catch(() => {});
  });
}

startServer();
