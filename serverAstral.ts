import type { Request, Response } from "express";
import type { GoogleGenAI } from "@google/genai";

export interface AstralActionSpec {
  type:
    | "open_app"
    | "close_app"
    | "minimize_app"
    | "maximize_app"
    | "focus_app"
    | "close_all_windows"
    | "arrange_windows"
    | "set_appearance"
    | "create_note"
    | "update_note"
    | "delete_note"
    | "create_file"
    | "move_file"
    | "rename_file"
    | "delete_file"
    | "open_file"
    | "organize_desktop"
    | "run_terminal"
    | "calculate"
    | "add_calendar_event"
    | "delete_calendar_event"
    | "browser_navigate"
    | "browser_new_tab"
    | "browser_search"
    | "browser_ai_ask"
    | "browser_ultra_search"
    | "browser_breakout"
    | "youtube_open"
    | "edu_setup"
    | "music_control"
    | "save_resume_code"
    | "wait";
  label: string;
  appId?: string;
  layout?: "tile" | "cascade" | "center";
  theme?: "dark" | "light";
  wallpaper?: "golden" | "aurora" | "sunset" | "ocean" | "daylight";
  glassBlur?: number;
  dockSize?: number;
  showWidgets?: boolean;
  iconStyle?: "default" | "dark" | "clear" | "tinted";
  dockMag?: boolean;
  title?: string;
  body?: string;
  targetTitle?: string;
  folder?: "/Desktop" | "/Documents" | "/Downloads" | "/Trash";
  fromFolder?: "/Desktop" | "/Documents" | "/Downloads" | "/Trash";
  toFolder?: "/Desktop" | "/Documents" | "/Downloads" | "/Trash";
  fileName?: string;
  newFileName?: string;
  content?: string;
  command?: string;
  expression?: string;
  dateKey?: string;
  eventTitle?: string;
  url?: string;
  query?: string;
  essayType?: string;
  citeStyle?: "MLA" | "APA";
  draft?: string;
  musicAction?: "play" | "pause" | "toggle" | "next" | "track";
  trackIndex?: number;
  durationMs?: number;
}

const VALID_TYPES = new Set<string>([
  "open_app",
  "close_app",
  "minimize_app",
  "maximize_app",
  "focus_app",
  "close_all_windows",
  "arrange_windows",
  "set_appearance",
  "create_note",
  "update_note",
  "delete_note",
  "create_file",
  "move_file",
  "rename_file",
  "delete_file",
  "open_file",
  "organize_desktop",
  "run_terminal",
  "calculate",
  "add_calendar_event",
  "delete_calendar_event",
  "browser_navigate",
  "browser_new_tab",
  "browser_search",
  "browser_ai_ask",
  "browser_ultra_search",
  "browser_breakout",
  "youtube_open",
  "edu_setup",
  "music_control",
  "save_resume_code",
  "wait",
]);

const VALID_APPS = new Set([
  "ddg",
  "youtube",
  "miniai",
  "edu",
  "catalog",
  "finder",
  "notes",
  "terminal",
  "calculator",
  "music",
  "calendar",
  "settings",
  "astral",
  "appstore",
  "drivemad",
  "slope",
  "pomodoro",
  "todos",
  "game2048",
  "snake",
  "paint",
  "colors",
]);

const VALID_FOLDERS = new Set(["/Desktop", "/Documents", "/Downloads", "/Trash"]);
const VALID_WALLPAPERS = new Set(["golden", "aurora", "sunset", "ocean", "daylight"]);
const VALID_ICONS = new Set(["default", "dark", "clear", "tinted"]);

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "One crisp sentence describing what Control Astral 0.9 beta will do on the desktop.",
    },
    completionNote: {
      type: "string",
      description: "One crisp sentence confirming the completed result once steps finish.",
    },
    actions: {
      type: "array",
      description: "Ordered list of 1 to 18 concrete desktop actions to perform sequentially.",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: Array.from(VALID_TYPES),
          },
          label: {
            type: "string",
            description: "Short plain-English step label shown next to the live cursor (3-8 words).",
          },
          appId: { type: "string" },
          layout: { type: "string", enum: ["tile", "cascade", "center"] },
          theme: { type: "string", enum: ["dark", "light"] },
          wallpaper: { type: "string", enum: ["golden", "aurora", "sunset", "ocean", "daylight"] },
          glassBlur: { type: "number" },
          dockSize: { type: "number" },
          showWidgets: { type: "boolean" },
          iconStyle: { type: "string", enum: ["default", "dark", "clear", "tinted"] },
          dockMag: { type: "boolean" },
          title: { type: "string" },
          body: { type: "string" },
          targetTitle: { type: "string" },
          folder: { type: "string", enum: ["/Desktop", "/Documents", "/Downloads", "/Trash"] },
          fromFolder: { type: "string", enum: ["/Desktop", "/Documents", "/Downloads", "/Trash"] },
          toFolder: { type: "string", enum: ["/Desktop", "/Documents", "/Downloads", "/Trash"] },
          fileName: { type: "string" },
          newFileName: { type: "string" },
          content: { type: "string" },
          command: { type: "string" },
          expression: { type: "string" },
          dateKey: { type: "string", description: "Date formatted as YYYY-M-D with no zero padding, e.g. 2026-12-25." },
          eventTitle: { type: "string" },
          url: { type: "string" },
          query: { type: "string" },
          essayType: { type: "string" },
          citeStyle: { type: "string", enum: ["MLA", "APA"] },
          draft: { type: "string" },
          musicAction: { type: "string", enum: ["play", "pause", "toggle", "next", "track"] },
          trackIndex: { type: "number" },
          durationMs: { type: "number" },
        },
        required: ["type", "label"],
      },
    },
  },
  required: ["summary", "completionNote", "actions"],
};

function sanitizeActions(raw: unknown): AstralActionSpec[] {
  if (!Array.isArray(raw)) return [];
  const out: AstralActionSpec[] = [];
  for (const item of raw.slice(0, 18)) {
    if (!item || typeof item !== "object") continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const a = item as Record<string, any>;
    const type = String(a.type || "").trim();
    if (!VALID_TYPES.has(type)) continue;
    const label = String(a.label || type.replace(/_/g, " ")).trim().slice(0, 72);
    const clean: AstralActionSpec = {
      type: type as AstralActionSpec["type"],
      label: label || "Perform desktop action",
    };

    if (typeof a.appId === "string" && VALID_APPS.has(a.appId.trim())) clean.appId = a.appId.trim();
    if (a.layout === "tile" || a.layout === "cascade" || a.layout === "center") clean.layout = a.layout;
    if (a.theme === "dark" || a.theme === "light") clean.theme = a.theme;
    if (typeof a.wallpaper === "string" && VALID_WALLPAPERS.has(a.wallpaper)) {
      clean.wallpaper = a.wallpaper as AstralActionSpec["wallpaper"];
    }
    if (typeof a.glassBlur === "number" && Number.isFinite(a.glassBlur)) {
      clean.glassBlur = Math.max(6, Math.min(46, Math.round(a.glassBlur)));
    }
    if (typeof a.dockSize === "number" && Number.isFinite(a.dockSize)) {
      clean.dockSize = Math.max(38, Math.min(68, Math.round(a.dockSize)));
    }
    if (typeof a.showWidgets === "boolean") clean.showWidgets = a.showWidgets;
    if (typeof a.iconStyle === "string" && VALID_ICONS.has(a.iconStyle)) {
      clean.iconStyle = a.iconStyle as AstralActionSpec["iconStyle"];
    }
    if (typeof a.dockMag === "boolean") clean.dockMag = a.dockMag;

    if (typeof a.title === "string") clean.title = a.title.slice(0, 120);
    if (typeof a.body === "string") clean.body = a.body.slice(0, 8000);
    if (typeof a.targetTitle === "string") clean.targetTitle = a.targetTitle.slice(0, 120);

    if (typeof a.folder === "string" && VALID_FOLDERS.has(a.folder)) clean.folder = a.folder as AstralActionSpec["folder"];
    if (typeof a.fromFolder === "string" && VALID_FOLDERS.has(a.fromFolder)) clean.fromFolder = a.fromFolder as AstralActionSpec["fromFolder"];
    if (typeof a.toFolder === "string" && VALID_FOLDERS.has(a.toFolder)) clean.toFolder = a.toFolder as AstralActionSpec["toFolder"];
    if (typeof a.fileName === "string") clean.fileName = a.fileName.replace(/[\\/]+/g, "").trim().slice(0, 80);
    if (typeof a.newFileName === "string") clean.newFileName = a.newFileName.replace(/[\\/]+/g, "").trim().slice(0, 80);
    if (typeof a.content === "string") clean.content = a.content.slice(0, 8000);

    if (typeof a.command === "string") clean.command = a.command.trim().slice(0, 200);
    if (typeof a.expression === "string") clean.expression = a.expression.replace(/[^0-9+\-*/().%\s]/g, "").trim().slice(0, 80);
    if (typeof a.dateKey === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(a.dateKey.trim())) {
      clean.dateKey = a.dateKey.trim();
    }
    if (typeof a.eventTitle === "string") clean.eventTitle = a.eventTitle.trim().slice(0, 120);

    if (typeof a.url === "string") clean.url = a.url.trim().slice(0, 400);
    if (typeof a.query === "string") clean.query = a.query.trim().slice(0, 300);
    if (typeof a.essayType === "string") clean.essayType = a.essayType.trim().slice(0, 40);
    if (a.citeStyle === "MLA" || a.citeStyle === "APA") clean.citeStyle = a.citeStyle;
    if (typeof a.draft === "string") clean.draft = a.draft.slice(0, 8000);

    if (
      a.musicAction === "play" ||
      a.musicAction === "pause" ||
      a.musicAction === "toggle" ||
      a.musicAction === "next" ||
      a.musicAction === "track"
    ) {
      clean.musicAction = a.musicAction;
    }
    if (typeof a.trackIndex === "number" && Number.isFinite(a.trackIndex)) {
      clean.trackIndex = Math.max(0, Math.min(1, Math.round(a.trackIndex)));
    }
    if (typeof a.durationMs === "number" && Number.isFinite(a.durationMs)) {
      clean.durationMs = Math.max(150, Math.min(1500, Math.round(a.durationMs)));
    }

    out.push(clean);
  }
  return out;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

export async function handleAstralPlan(
  req: Request,
  res: Response,
  getAiClient: () => GoogleGenAI | null
): Promise<void> {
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
  const task = typeof body.task === "string" ? body.task.trim() : "";
  const mode = body.mode === "1.0a" ? "1.0a" : "0.9b";
  const desktopState = body.desktopState && typeof body.desktopState === "object" ? body.desktopState : {};
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const ultraContext = body.ultraContext && typeof body.ultraContext === "object" ? body.ultraContext : null;

  if (!task) {
    res.status(400).json({ error: "Please tell Control Astral what you want done on the desktop." });
    return;
  }

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  const weekday = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  const systemInstruction = [
    mode === "1.0a"
      ? `You are Control Astral 1.0 alpha — an AI-verified autonomous desktop action agent inside the macOS 27 Golden Gate web OS, paired with 2.4 AI research.`
      : `You are Control Astral 0.9 beta — an autonomous desktop action agent inside the macOS 27 Golden Gate web OS.`,
    `The user delegates tasks they don't want to do themselves. Plan the EXACT sequence of real desktop tool actions to complete the task end-to-end.`,
    ``,
    `AVAILABLE APPS (appId):`,
    `- ddg (DuckDuckGo Browser & AI Chat)`,
    `- youtube (YouTube & Shorts)`,
    `- miniai (Mini AI Turbo 2.0)`,
    `- edu (EDU Essay Studio — research, outline, draft essays)`,
    `- catalog (AI Catalog)`,
    `- finder (Files across /Desktop, /Documents, /Downloads, /Trash)`,
    `- notes (Notes app with title + body text notes)`,
    `- terminal (macOS Terminal: supports help, ls, date, whoami, uname, clear, edu, savecode, ai <q>)`,
    `- calculator (Visual keypad calculator)`,
    `- music (Ambient WAV Synth: trackIndex 0 = "Golden Hour Chill", trackIndex 1 = "Sunset Synth")`,
    `- calendar (Monthly calendar keyed as YYYY-M-D with NO zero padding, e.g. "${todayIso}")`,
    `- settings (System Settings: dark/light theme, wallpaper golden/aurora/sunset/ocean/daylight, glassBlur 6-46, dockSize 38-68, showWidgets, iconStyle default/dark/clear/tinted, dockMag)`,
    `- appstore, drivemad, slope, pomodoro, todos, game2048, snake, paint, colors`,
    ``,
    `ACTION RULES:`,
    `1. Write real, genuinely useful content for notes, files, essays, emails, checklists, outlines, itineraries, or code files — NEVER leave placeholders like "[insert text]".`,
    mode === "1.0a"
      ? `1b. Ground facts, dates, metrics, and written notes directly in the provided 2.4 AI pre-check briefing when present.`
      : ``,
    `2. For "organize_desktop", files on /Desktop are moved into /Documents automatically (if the user asks to tidy a specific file, use "move_file" with exact fromFolder/fileName/toFolder).`,
    `3. For "calculate", pass a clean arithmetic expression using only digits, decimals, +, -, *, /, (, ) — e.g. "126.50 * 0.18" or "(126.50 * 1.18)".`,
    `4. For "add_calendar_event", compute the exact YYYY-M-D dateKey relative to today (${weekday}, key "${todayIso}").`,
    `5. For DuckDuckGo actions:`,
    `   - Use "browser_ultra_search" with query for deep cited research across 60 databases.`,
    `   - Use "browser_ai_ask" with query for AI Chat questions.`,
    `   - Use "browser_search" with query for standard web search.`,
    `   - Use "browser_navigate" with url (e.g. "ddg://weather", "ddg://breakout", "https://wikipedia.org").`,
    `6. If the user asks to tidy windows or show two apps side by side, open them first and end with "arrange_windows" (layout: "tile", "cascade", or "center").`,
    `7. Don't include "close_all_windows" or closing "astral" unless requested — Control Astral automatically tucks itself into a compact bar while running.`,
    `8. Keep labels short, plain English, human-readable (3-8 words), e.g. "Opening Notes", "Writing grocery list", "Switching to Ocean wallpaper".`,
    `9. Return ONLY valid JSON matching the required schema.`,
  ]
    .filter(Boolean)
    .join("\n");

  const ultraSnippet = ultraContext
    ? [
        `2.4 AI Pre-Check Briefing (depth: ${String(ultraContext.depth || "deep")}, sources: ${Number(ultraContext.succeededSources || 0)}/${Number(ultraContext.totalSources || 35)}):`,
        typeof ultraContext.reportText === "string" && ultraContext.reportText.trim()
          ? ultraContext.reportText.trim().slice(0, 3500)
          : "No synthesis text returned.",
        Array.isArray(ultraContext.items) && ultraContext.items.length
          ? `Top 2.4 AI Sources:\n${ultraContext.items
              .slice(0, 6)
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .map((it: any, idx: number) => `${idx + 1}. ${String(it?.title || "")} (${String(it?.source || "")}) ${String(it?.snippet || "").slice(0, 140)}`)
              .join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const promptText = [
    `Current date: ${weekday} (today's dateKey is "${todayIso}")`,
    `Current Desktop State:`,
    JSON.stringify(desktopState, null, 2).slice(0, 6000),
    ultraSnippet,
    history.length ? `Recent Control Astral tasks:\n${JSON.stringify(history).slice(0, 1200)}` : "",
    `User request to execute on the desktop: "${task}"`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const parseResult = (rawText: string) => {
    const trimmed = rawText.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(trimmed);
    const actions = sanitizeActions(parsed?.actions);
    if (!actions.length) {
      throw new Error("Planner did not produce any executable desktop actions.");
    }
    return {
      summary: typeof parsed?.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 240)
        : `Executing ${actions.length} action${actions.length === 1 ? "" : "s"} on your desktop.`,
      completionNote: typeof parsed?.completionNote === "string" && parsed.completionNote.trim()
        ? parsed.completionNote.trim().slice(0, 240)
        : `Finished ${actions.length} desktop action${actions.length === 1 ? "" : "s"}.`,
      actions,
    };
  };

  try {
    const primary = await withTimeout(
      ai.interactions.create({
        model: "gemini-helium",
        input: promptText,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "medium" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: RESPONSE_SCHEMA,
        },
        store: false,
      }),
      25000,
      "Control Astral planner"
    );
    const result = parseResult(primary.output_text ?? "");
    res.json({ ...result, modelUsed: "gemini-helium" });
    return;
  } catch (primaryErr) {
    try {
      const fallback = await withTimeout(
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: promptText,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: RESPONSE_SCHEMA,
          },
          store: false,
        }),
        18000,
        "Control Astral fallback planner"
      );
      const result = parseResult(fallback.output_text ?? "");
      res.json({ ...result, modelUsed: "gemini-3.5-flash-lite" });
      return;
    } catch (fallbackErr) {
      const errObj = (fallbackErr || primaryErr) as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 502;
      res.status(status).json({
        error: errObj?.message || "Control Astral could not plan that task right now.",
      });
    }
  }
}

const VERIFY_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: ["verified", "partial", "mismatch"],
      description: "Overall outcome of auditing the post-execution desktop state against the task and 2.4 AI findings.",
    },
    headline: {
      type: "string",
      description: "One crisp, factual sentence summarizing what 2.4 AI verified on the desktop.",
    },
    checks: {
      type: "array",
      description: "1 to 6 concrete verification checks citing real desktop state and 2.4 AI facts.",
      items: {
        type: "object",
        properties: {
          check: { type: "string", description: "Short plain-English requirement checked." },
          status: { type: "string", enum: ["pass", "warn", "fail"] },
          evidence: { type: "string", description: "Concrete evidence observed in post-run desktop state or 2.4 AI data." },
        },
        required: ["check", "status", "evidence"],
      },
    },
    correctionSummary: {
      type: "string",
      description: "Optional 1-sentence description of what fixActions will repair if verdict is partial or mismatch.",
    },
    fixActions: {
      ...RESPONSE_SCHEMA.properties.actions,
      description: "Optional list of corrective desktop actions to fix any failed or missing requirement. Empty array if verified.",
    },
  },
  required: ["verdict", "headline", "checks"],
};

export async function handleAstralVerify(
  req: Request,
  res: Response,
  getAiClient: () => GoogleGenAI | null
): Promise<void> {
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
  const task = typeof body.task === "string" ? body.task.trim() : "";
  if (!task) {
    res.status(400).json({ error: "Missing task for 2.4 AI verification." });
    return;
  }

  const preState = body.preState && typeof body.preState === "object" ? body.preState : {};
  const postState = body.postState && typeof body.postState === "object" ? body.postState : {};
  const steps = Array.isArray(body.steps) ? body.steps.slice(0, 18) : [];
  const ultraContext = body.ultraContext && typeof body.ultraContext === "object" ? body.ultraContext : {};

  const systemInstruction = [
    `You are the 2.4 AI Verification Auditor for Control Astral 1.0 alpha inside the macOS 27 Golden Gate web OS.`,
    `Audit whether the executed desktop actions and the resulting post-execution desktop state genuinely fulfilled the user's request and stayed accurate to the 2.4 AI pre-check briefing.`,
    `VERIFICATION RULES:`,
    `1. Compare Pre-Run State vs Post-Run State and executed step outcomes honestly — never rubber-stamp failed, skipped, or missing deliverables.`,
    `2. Verdict meanings:`,
    `   - "verified": All requested desktop actions succeeded and Post-Run State clearly reflects the desired result.`,
    `   - "partial": Main intent succeeded, or 1 minor/optional detail is incomplete or unconfirmed.`,
    `   - "mismatch": Core goal failed, a key file/note/event/calculation is missing or wrong, or critical steps failed.`,
    `3. Write 2 to 6 concise, grounded checks citing concrete observed state (e.g. "Note 'Budget' exists in Notes", "Calculator display reads 22.77", "Tips.txt moved to /Documents").`,
    `4. If verdict is "partial" or "mismatch", provide concrete corrective actions in "fixActions" (using the exact same desktop action schema) and explain them in "correctionSummary". If "verified", return an empty array for "fixActions".`,
    `5. Return ONLY valid JSON matching the schema.`,
  ].join("\n");

  const promptText = [
    `Original User Task: "${task}"`,
    `2.4 AI Pre-Check Summary (depth: ${String(ultraContext.depth || "deep")}, sources: ${Number(ultraContext.succeededSources || 0)}/${Number(ultraContext.totalSources || 35)}):`,
    String(ultraContext.reportText || "No synthesis text.").slice(0, 2800),
    `Executed Steps:`,
    JSON.stringify(steps, null, 2).slice(0, 3000),
    `Desktop State BEFORE Run:`,
    JSON.stringify(preState, null, 2).slice(0, 2500),
    `Desktop State AFTER Run:`,
    JSON.stringify(postState, null, 2).slice(0, 3500),
  ].join("\n\n");

  const parseVerify = (rawText: string) => {
    const trimmed = rawText.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(trimmed);
    const verdict =
      parsed?.verdict === "verified" || parsed?.verdict === "partial" || parsed?.verdict === "mismatch"
        ? parsed.verdict
        : "partial";
    const headline =
      typeof parsed?.headline === "string" && parsed.headline.trim()
        ? parsed.headline.trim().slice(0, 260)
        : "2.4 AI finished inspecting the desktop changes.";
    const checks = Array.isArray(parsed?.checks)
      ? parsed.checks
          .slice(0, 6)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((c: any) => ({
            check: String(c?.check || "Requirement check").trim().slice(0, 120),
            status: c?.status === "pass" || c?.status === "warn" || c?.status === "fail" ? c.status : "warn",
            evidence: String(c?.evidence || "Checked against post-run desktop state.").trim().slice(0, 220),
          }))
      : [];
    const fixActions = verdict === "verified" ? [] : sanitizeActions(parsed?.fixActions).slice(0, 8);
    const correctionSummary =
      typeof parsed?.correctionSummary === "string" && parsed.correctionSummary.trim()
        ? parsed.correctionSummary.trim().slice(0, 220)
        : undefined;
    return { verdict, headline, checks, correctionSummary, fixActions };
  };

  try {
    const primary = await withTimeout(
      ai.interactions.create({
        model: "gemini-helium",
        input: promptText,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "medium" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: VERIFY_SCHEMA,
        },
        store: false,
      }),
      22000,
      "Control Astral 2.4 AI verifier"
    );
    res.json({ ...parseVerify(primary.output_text ?? ""), modelUsed: "gemini-helium" });
    return;
  } catch (primaryErr) {
    try {
      const fallback = await withTimeout(
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: promptText,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: VERIFY_SCHEMA,
          },
          store: false,
        }),
        16000,
        "Control Astral 2.4 AI fallback verifier"
      );
      res.json({ ...parseVerify(fallback.output_text ?? ""), modelUsed: "gemini-3.5-flash-lite" });
      return;
    } catch (fallbackErr) {
      const errObj = (fallbackErr || primaryErr) as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 502;
      res.status(status).json({
        error: errObj?.message || "2.4 AI verification failed right now.",
      });
    }
  }
}

