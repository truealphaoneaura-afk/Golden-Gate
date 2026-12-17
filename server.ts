import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const CODING_MODEL_ID = "ddg-code-27";

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-4-hydrogen",
  "gemini-2.5-flash-lite",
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

function parseGeminiRequest(bodyRaw: unknown) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body = (bodyRaw ?? {}) as Record<string, any>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const requestedModel = typeof body.model === "string" ? body.model.trim() : "";
  const isCodingModel = requestedModel === CODING_MODEL_ID || Boolean(body.codingMode);
  const codingTier =
    body.codingTier === "quick" || body.codingTier === "deep" || body.codingTier === "openworld"
      ? body.codingTier
      : "quick";

  // Route Setting 1 -> ultra-fast gemini-3.5-flash-lite (1-2s), Settings 2 & 3 -> gemini-3-flash-preview (~8-15s)
  const model = isCodingModel
    ? codingTier === "quick"
      ? "gemini-3.5-flash-lite"
      : "gemini-3-flash-preview"
    : ALLOWED_MODELS.has(requestedModel)
    ? requestedModel === "gemini-4-hydrogen"
      ? "gemini-3-flash-preview"
      : requestedModel
    : "gemini-3.5-flash-lite";

  let requestedThinking =
    body.thinkingLevel === "minimal" ||
    body.thinkingLevel === "low" ||
    body.thinkingLevel === "medium" ||
    body.thinkingLevel === "high"
      ? body.thinkingLevel
      : body.codingTier
      ? codingTier === "quick"
        ? "minimal"
        : codingTier === "deep"
        ? "low"
        : "medium"
      : isCodingModel
      ? "minimal"
      : null;

  if (requestedThinking === "minimal" && model !== "gemini-3.5-flash-lite") {
    requestedThinking = "low";
  }

  const systemInstruction =
    typeof body.systemInstruction === "string" ? body.systemInstruction.trim() : "";
  const useGrounding = Boolean(body.useGrounding) && !isCodingModel;
  const history: ChatTurnInput[] = Array.isArray(body.history) ? body.history : [];

  const MAX_HISTORY_CHARS = isCodingModel && codingTier === "quick" ? 14000 : 80000;
  const MAX_TURNS = isCodingModel && codingTier === "quick" ? 4 : 32;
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
    requestedThinking,
    systemInstruction,
    useGrounding,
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
  app.use(express.json({ limit: "2mb" }));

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

    try {
      const stream = await withConnectTimeout(
        ai.interactions.create({
          model: parsed.model,
          input: parsed.input,
          ...(parsed.systemInstruction ? { system_instruction: parsed.systemInstruction } : {}),
          ...(parsed.requestedThinking ? { generation_config: { thinking_level: parsed.requestedThinking } } : {}),
          ...(parsed.useGrounding ? { tools: [{ type: "google_search" as const }] } : {}),
          stream: true,
          store: false,
        }),
        15000,
        "Gemini stream connect"
      );

      let fullText = "";
      let sources: Array<{ uri: string; title: string }> = [];

      for await (const event of stream) {
        if (aborted) break;
        if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
          fullText += event.delta.text;
          writeEvent({ type: "delta", text: event.delta.text });
        } else if (event.event_type === "interaction.completed" && event.interaction) {
          if (!fullText) {
            const fallbackText = extractTextFromSteps(event.interaction.steps);
            if (fallbackText) {
              fullText = fallbackText;
              writeEvent({ type: "delta", text: fullText });
            }
          }
          sources = extractCitationSources(event.interaction.steps);
        }
      }

      if (!aborted && !res.writableEnded) {
        const cleaned = fullText.trim();
        if (!cleaned) {
          writeEvent({ type: "error", error: "Empty response from Gemini model." });
        } else {
          writeEvent({
            type: "done",
            text: cleaned,
            sources,
            model: parsed.requestedModel === CODING_MODEL_ID ? CODING_MODEL_ID : parsed.model,
          });
        }
        res.end();
      }
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const message = errorObj?.message || "Gemini stream failed.";
      writeEvent({ type: "error", error: message });
      if (!res.writableEnded) res.end();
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

    try {
      const interaction = await withConnectTimeout(
        ai.interactions.create({
          model: parsed.model,
          input: parsed.input,
          ...(parsed.systemInstruction ? { system_instruction: parsed.systemInstruction } : {}),
          ...(parsed.requestedThinking ? { generation_config: { thinking_level: parsed.requestedThinking } } : {}),
          ...(parsed.useGrounding ? { tools: [{ type: "google_search" as const }] } : {}),
          store: false,
        }),
        30000,
        "Gemini request"
      );

      const text = (interaction.output_text ?? "").trim();
      if (!text) {
        res.status(502).json({ error: "Empty response from Gemini model." });
        return;
      }

      const sources = extractCitationSources(interaction.steps);

      res.json({
        text,
        sources,
        model: parsed.requestedModel === CODING_MODEL_ID ? CODING_MODEL_ID : parsed.model,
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

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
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
  });
}

startServer();
