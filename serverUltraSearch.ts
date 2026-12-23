import type { Request, Response } from "express";
import type { GoogleGenAI } from "@google/genai";

export type UltraDepthId = "fast" | "deep" | "exhaustive";
export type UltraDomainId =
  | "web"
  | "knowledge"
  | "science"
  | "code"
  | "books"
  | "data"
  | "community"
  | "media";

export interface UltraResultItem {
  citeId: number;
  title: string;
  url: string;
  domainHost: string;
  snippet: string;
  source: string;
  sourceId: string;
  domain: UltraDomainId;
  meta: string[];
  thumb?: string;
  doi?: string;
}

// Skip Google Search grounding briefly after quota exhaustion (429) so sweeps don't stall.
let groundingCooldownUntil = 0;

export interface UltraSourceStatus {
  id: string;
  name: string;
  domain: UltraDomainId;
  state: "pending" | "done" | "empty" | "unavailable";
  count: number;
  elapsedMs: number;
}

interface RawUltraItem {
  title: string;
  url: string;
  snippet: string;
  source: string;
  sourceId: string;
  domain: UltraDomainId;
  meta?: string[];
  thumb?: string;
  doi?: string;
}

interface ConnectorDef {
  id: string;
  name: string;
  domain: UltraDomainId;
  minTier: UltraDepthId;
  run: (ctx: {
    q: string;
    enc: string;
    slug: string;
    limitScale: number;
    timeoutMs: number;
  }) => Promise<RawUltraItem[]>;
}

const UA = "DDG-2.4-Ultra-Research/1.0 (https://example.org; contact@example.org)";
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function tierRank(tier: UltraDepthId): number {
  return tier === "fast" ? 1 : tier === "deep" ? 2 : 3;
}

function cleanText(raw: unknown, max = 320): string {
  const s = String(raw ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function safeHttpUrl(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!/^https?:\/\//i.test(s)) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.toString();
  } catch {
    return "";
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function canonicalUrlKey(url: string): string {
  try {
    const u = new URL(url);
    const tracking = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "fbclid",
      "gclid",
      "mc_cid",
      "mc_eid",
    ];
    for (const k of tracking) u.searchParams.delete(k);
    u.hash = "";
    let out = `${u.hostname.replace(/^www\./i, "").toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
    const qs = u.searchParams.toString();
    if (qs) out += `?${qs}`;
    return out;
  } catch {
    return url.toLowerCase();
  }
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 90);
}

function fmtCompactNum(n: unknown): string {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return "";
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return String(Math.round(v));
}

function reconstructOpenAlexAbstract(inv: unknown): string {
  if (!inv || typeof inv !== "object") return "";
  const pairs: Array<[number, string]> = [];
  for (const [word, idxs] of Object.entries(inv as Record<string, unknown>)) {
    if (!Array.isArray(idxs)) continue;
    for (const idx of idxs) {
      if (typeof idx === "number" && idx >= 0 && idx < 400) pairs.push([idx, word]);
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  return cleanText(pairs.map((p) => p[1]).join(" "), 320);
}

async function fetchJson(
  url: string,
  timeoutMs: number,
  headers: Record<string, string> = {}
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "application/json", ...headers },
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(
  url: string,
  timeoutMs: number,
  headers: Record<string, string> = {}
): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": UA, ...headers },
    });
    if (!r.ok) return null;
    return await r.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function scaled(base: number, scale: number, maxCap = 12): number {
  return Math.max(2, Math.min(maxCap, Math.round(base * scale)));
}

function makeWikiConnector(
  id: string,
  name: string,
  host: string,
  minTier: UltraDepthId,
  baseLimit: number
): ConnectorDef {
  return {
    id,
    name,
    domain: "knowledge",
    minTier,
    run: async ({ enc, limitScale, timeoutMs }) => {
      const lim = scaled(baseLimit, limitScale, 10);
      const data = await fetchJson(
        `https://${host}/w/api.php?action=query&list=search&srsearch=${enc}&srlimit=${lim}&format=json&origin=*`,
        timeoutMs
      );
      const items = (data?.query?.search || []) as Array<Record<string, unknown>>;
      return items
        .map((it): RawUltraItem | null => {
          const title = cleanText(it.title, 140);
          if (!title) return null;
          const url = `https://${host}/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
          const snippet = cleanText(it.snippet, 300) || `${name} entry for ${title}`;
          const ts = typeof it.timestamp === "string" ? it.timestamp.slice(0, 4) : "";
          return {
            title,
            url,
            snippet,
            source: name,
            sourceId: id,
            domain: "knowledge",
            meta: [name, ts].filter(Boolean),
          };
        })
        .filter((x): x is RawUltraItem => Boolean(x));
    },
  };
}

// Cached World Bank indicator list for fast keyword search
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedWorldBankIndicators: Array<any> | null = null;
let cachedWorldBankTs = 0;

function buildConnectors(): ConnectorDef[] {
  return [
    // ── 1. WEB & INSTANT ───────────────────────────────────────────────
    {
      id: "duckduckgo",
      name: "DuckDuckGo",
      domain: "web",
      minTier: "fast",
      run: async ({ enc, timeoutMs }) => {
        const d = await fetchJson(
          `https://api.duckduckgo.com/?q=${enc}&format=json&no_html=1&skip_disambig=1`,
          timeoutMs
        );
        if (!d) return [];
        const out: RawUltraItem[] = [];
        if (d.AbstractText && d.AbstractURL) {
          const url = safeHttpUrl(d.AbstractURL);
          if (url) {
            out.push({
              title: cleanText(d.Heading || d.AbstractSource || "Summary", 140),
              url,
              snippet: cleanText(d.AbstractText, 320),
              source: "DuckDuckGo",
              sourceId: "duckduckgo",
              domain: "web",
              meta: [cleanText(d.AbstractSource || "Instant Answer", 40)],
            });
          }
        }
        const related = Array.isArray(d.RelatedTopics) ? d.RelatedTopics : [];
        for (const rt of related) {
          if (out.length >= 6) break;
          const entries = Array.isArray(rt?.Topics) ? rt.Topics : [rt];
          for (const e of entries) {
            if (out.length >= 6) break;
            const url = safeHttpUrl(e?.FirstURL);
            const txt = cleanText(e?.Text, 280);
            if (!url || !txt) continue;
            out.push({
              title: txt.split(" - ")[0].slice(0, 120),
              url,
              snippet: txt,
              source: "DuckDuckGo",
              sourceId: "duckduckgo",
              domain: "web",
              meta: ["Related Topic"],
            });
          }
        }
        return out;
      },
    },

    // ── 2. ENCYCLOPEDIAS & KNOWLEDGE GRAPHS ────────────────────────────
    makeWikiConnector("wikipedia", "Wikipedia", "en.wikipedia.org", "fast", 6),
    {
      id: "wikidata",
      name: "Wikidata",
      domain: "knowledge",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${enc}&language=en&limit=${lim}&format=json&origin=*`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.search || []) as any[])
          .map((it): RawUltraItem | null => {
            const url = safeHttpUrl(it?.concepturi || (it?.id ? `https://www.wikidata.org/wiki/${it.id}` : ""));
            const title = cleanText(it?.label, 140);
            if (!url || !title) return null;
            return {
              title,
              url: url.replace(/^http:\/\//i, "https://"),
              snippet: cleanText(it?.description || `Wikidata knowledge graph entity ${it?.id || ""}`, 280),
              source: "Wikidata",
              sourceId: "wikidata",
              domain: "knowledge",
              meta: [it?.id ? String(it.id) : "Entity"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    makeWikiConnector("wiktionary", "Wiktionary", "en.wiktionary.org", "deep", 4),
    makeWikiConnector("wikinews", "Wikinews", "en.wikinews.org", "deep", 4),
    makeWikiConnector("wikibooks", "Wikibooks", "en.wikibooks.org", "deep", 4),
    makeWikiConnector("wikiquote", "Wikiquote", "en.wikiquote.org", "exhaustive", 4),
    makeWikiConnector("wikivoyage", "Wikivoyage", "en.wikivoyage.org", "exhaustive", 4),
    makeWikiConnector("wikiversity", "Wikiversity", "en.wikiversity.org", "exhaustive", 4),

    // ── 3. SCIENCE, MEDICINE & RESEARCH ────────────────────────────────
    {
      id: "arxiv",
      name: "arXiv",
      domain: "science",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 10);
        const xml = await fetchText(
          `https://export.arxiv.org/api/query?search_query=all:${enc}&start=0&max_results=${lim}`,
          timeoutMs
        );
        if (!xml) return [];
        const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
        return entries
          .map((e): RawUltraItem | null => {
            const idMatch = e.match(/<id>([\s\S]*?)<\/id>/);
            const titleMatch = e.match(/<title>([\s\S]*?)<\/title>/);
            const sumMatch = e.match(/<summary>([\s\S]*?)<\/summary>/);
            const pubMatch = e.match(/<published>(\d{4})/);
            const authorMatch = e.match(/<author>\s*<name>([\s\S]*?)<\/name>/);
            const url = safeHttpUrl(idMatch?.[1]);
            const title = cleanText(titleMatch?.[1], 160);
            if (!url || !title) return null;
            return {
              title,
              url: url.replace(/^http:\/\//i, "https://"),
              snippet: cleanText(sumMatch?.[1], 320),
              source: "arXiv",
              sourceId: "arxiv",
              domain: "science",
              meta: [cleanText(authorMatch?.[1], 40), pubMatch?.[1] || "", "Preprint"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "openalex",
      name: "OpenAlex",
      domain: "science",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(6, limitScale, 10);
        const d = await fetchJson(
          `https://api.openalex.org/works?search=${enc}&per-page=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((w): RawUltraItem | null => {
            const doi = typeof w?.doi === "string" ? w.doi.replace(/^https?:\/\/doi\.org\//i, "") : "";
            const url = safeHttpUrl(
              w?.primary_location?.landing_page_url || w?.doi || w?.id
            );
            const title = cleanText(w?.title, 160);
            if (!url || !title) return null;
            const cites = fmtCompactNum(w?.cited_by_count);
            const yr = w?.publication_year ? String(w.publication_year) : "";
            const venue = cleanText(w?.primary_location?.source?.display_name, 48);
            const abs = reconstructOpenAlexAbstract(w?.abstract_inverted_index);
            return {
              title,
              url,
              snippet: abs || `Scholarly work${yr ? ` (${yr})` : ""}${venue ? ` in ${venue}` : ""}.`,
              source: "OpenAlex",
              sourceId: "openalex",
              domain: "science",
              doi: doi || undefined,
              meta: [yr, venue, cites ? `${cites} citations` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "pubmed",
      name: "PubMed",
      domain: "science",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 8);
        const s = await fetchJson(
          `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${enc}&retmax=${lim}&retmode=json`,
          timeoutMs
        );
        const ids: string[] = Array.isArray(s?.esearchresult?.idlist) ? s.esearchresult.idlist : [];
        if (!ids.length) return [];
        const sum = await fetchJson(
          `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json`,
          timeoutMs
        );
        const res = sum?.result || {};
        return ids
          .map((pid): RawUltraItem | null => {
            const row = res[pid];
            if (!row) return null;
            const title = cleanText(row.title, 160);
            if (!title) return null;
            const yr = String(row.pubdate || "").slice(0, 4);
            const journal = cleanText(row.fulljournalname || row.source, 50);
            const firstAuthor = cleanText(row.authors?.[0]?.name, 40);
            return {
              title,
              url: `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(pid)}/`,
              snippet: `${firstAuthor ? `${firstAuthor} et al. · ` : ""}${journal ? `Published in ${journal}` : "Indexed biomedical literature"}${yr ? ` (${yr})` : ""}.`,
              source: "PubMed",
              sourceId: "pubmed",
              domain: "science",
              meta: [yr, journal, `PMID ${pid}`].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "crossref",
      name: "Crossref",
      domain: "science",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://api.crossref.org/works?query=${enc}&rows=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.message?.items || []) as any[])
          .map((it): RawUltraItem | null => {
            const title = cleanText(Array.isArray(it?.title) ? it.title[0] : it?.title, 160);
            const doi = typeof it?.DOI === "string" ? it.DOI : "";
            const url = safeHttpUrl(it?.URL || (doi ? `https://doi.org/${doi}` : ""));
            if (!title || !url) return null;
            const yr = String(it?.issued?.["date-parts"]?.[0]?.[0] || "");
            const container = cleanText(Array.isArray(it?.["container-title"]) ? it["container-title"][0] : "", 48);
            const cites = fmtCompactNum(it?.["is-referenced-by-count"]);
            return {
              title,
              url,
              snippet: cleanText(it?.abstract, 300) || `${container || "Academic publication"}${yr ? ` (${yr})` : ""}${doi ? ` · DOI ${doi}` : ""}.`,
              source: "Crossref",
              sourceId: "crossref",
              domain: "science",
              doi: doi || undefined,
              meta: [yr, container, cites ? `${cites} citations` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "europepmc",
      name: "Europe PMC",
      domain: "science",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${enc}&format=json&pageSize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.resultList?.result || []) as any[])
          .map((r): RawUltraItem | null => {
            const title = cleanText(r?.title, 160);
            const doi = typeof r?.doi === "string" ? r.doi : "";
            const url = safeHttpUrl(
              doi
                ? `https://doi.org/${doi}`
                : r?.id
                ? `https://europepmc.org/article/${r.source || "MED"}/${r.id}`
                : ""
            );
            if (!title || !url) return null;
            const cites = fmtCompactNum(r?.citedByCount);
            return {
              title,
              url,
              snippet: cleanText(r?.abstractText || `${r?.authorString || ""} ${r?.journalTitle || ""}`, 300),
              source: "Europe PMC",
              sourceId: "europepmc",
              domain: "science",
              doi: doi || undefined,
              meta: [String(r?.pubYear || ""), cleanText(r?.journalTitle, 44), cites ? `${cites} citations` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "semanticscholar",
      name: "Semantic Scholar",
      domain: "science",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 8);
        const d = await fetchJson(
          `https://api.semanticscholar.org/graph/v1/paper/search?query=${enc}&limit=${lim}&fields=title,url,abstract,year,citationCount,venue,externalIds`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.data || []) as any[])
          .map((p): RawUltraItem | null => {
            const title = cleanText(p?.title, 160);
            const doi = typeof p?.externalIds?.DOI === "string" ? p.externalIds.DOI : "";
            const url = safeHttpUrl(p?.url || (doi ? `https://doi.org/${doi}` : ""));
            if (!title || !url) return null;
            const cites = fmtCompactNum(p?.citationCount);
            return {
              title,
              url,
              snippet: cleanText(p?.abstract || `${p?.venue || "Peer-reviewed paper"} (${p?.year || ""})`, 300),
              source: "Semantic Scholar",
              sourceId: "semanticscholar",
              domain: "science",
              doi: doi || undefined,
              meta: [p?.year ? String(p.year) : "", cleanText(p?.venue, 44), cites ? `${cites} citations` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "doaj",
      name: "DOAJ",
      domain: "science",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://doaj.org/api/search/articles/${enc}?pageSize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const b = r?.bibjson || {};
            const title = cleanText(b.title, 160);
            const link = Array.isArray(b.link) ? b.link[0]?.url : "";
            const url = safeHttpUrl(link || (r?.id ? `https://doaj.org/article/${r.id}` : ""));
            if (!title || !url) return null;
            return {
              title,
              url,
              snippet: cleanText(b.abstract || b.journal?.title || "Open access journal article", 300),
              source: "DOAJ",
              sourceId: "doaj",
              domain: "science",
              meta: [String(b.year || ""), cleanText(b.journal?.title, 44), "Open Access"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "clinicaltrials",
      name: "ClinicalTrials.gov",
      domain: "science",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://clinicaltrials.gov/api/v2/studies?query.term=${enc}&pageSize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.studies || []) as any[])
          .map((st): RawUltraItem | null => {
            const p = st?.protocolSection || {};
            const nct = String(p?.identificationModule?.nctId || "");
            const title = cleanText(p?.identificationModule?.briefTitle || p?.identificationModule?.officialTitle, 160);
            if (!nct || !title) return null;
            const status = cleanText(p?.statusModule?.overallStatus, 32);
            const summary = cleanText(p?.descriptionModule?.briefSummary, 280);
            return {
              title,
              url: `https://clinicaltrials.gov/study/${encodeURIComponent(nct)}`,
              snippet: summary || `Registered clinical study ${nct}.`,
              source: "ClinicalTrials.gov",
              sourceId: "clinicaltrials",
              domain: "science",
              meta: [nct, status].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "nasa",
      name: "NASA Library",
      domain: "science",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://images-api.nasa.gov/search?q=${enc}&page_size=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.collection?.items || []) as any[])
          .slice(0, lim)
          .map((it): RawUltraItem | null => {
            const data = it?.data?.[0];
            const nasaId = String(data?.nasa_id || "");
            const title = cleanText(data?.title, 150);
            if (!nasaId || !title) return null;
            const thumb = safeHttpUrl(it?.links?.[0]?.href);
            const yr = String(data?.date_created || "").slice(0, 4);
            return {
              title,
              url: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
              snippet: cleanText(data?.description || `NASA ${data?.media_type || "media"} archive item.`, 280),
              source: "NASA Library",
              sourceId: "nasa",
              domain: "science",
              thumb: thumb || undefined,
              meta: [yr, cleanText(data?.center || "NASA", 24), cleanText(data?.media_type, 16)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "gbif",
      name: "GBIF Biodiversity",
      domain: "science",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 6);
        const d = await fetchJson(
          `https://api.gbif.org/v1/species/search?q=${enc}&limit=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const key = r?.key;
            const title = cleanText(r?.scientificName || r?.canonicalName, 140);
            if (!key || !title) return null;
            const rank = cleanText(r?.rank, 20);
            const desc = [r?.kingdom, r?.phylum, r?.class, r?.order, r?.family].filter(Boolean).join(" › ");
            return {
              title,
              url: `https://www.gbif.org/species/${encodeURIComponent(String(key))}`,
              snippet: cleanText(desc || `Global biodiversity taxon record (${r?.taxonomicStatus || ""})`, 260),
              source: "GBIF",
              sourceId: "gbif",
              domain: "science",
              meta: [rank, cleanText(r?.kingdom, 24)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },

    // ── 4. CODE, PACKAGES & AI ─────────────────────────────────────────
    {
      id: "github",
      name: "GitHub",
      domain: "code",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 10);
        const d = await fetchJson(
          `https://api.github.com/search/repositories?q=${enc}&sort=stars&per_page=${lim}`,
          timeoutMs,
          { Accept: "application/vnd.github+json" }
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.items || []) as any[])
          .map((r): RawUltraItem | null => {
            const url = safeHttpUrl(r?.html_url);
            const title = cleanText(r?.full_name || r?.name, 140);
            if (!url || !title) return null;
            const stars = fmtCompactNum(r?.stargazers_count);
            return {
              title,
              url,
              snippet: cleanText(r?.description || `Open-source repository on GitHub.`, 280),
              source: "GitHub",
              sourceId: "github",
              domain: "code",
              meta: [cleanText(r?.language, 24), stars ? `${stars} stars` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "stackoverflow",
      name: "Stack Overflow",
      domain: "code",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${enc}&site=stackoverflow&pagesize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.items || []) as any[])
          .map((it): RawUltraItem | null => {
            const url = safeHttpUrl(it?.link);
            const title = cleanText(it?.title, 150);
            if (!url || !title) return null;
            const tags = Array.isArray(it?.tags) ? it.tags.slice(0, 3).join(", ") : "";
            return {
              title,
              url,
              snippet: `${it?.answer_count || 0} answers · ${it?.score || 0} votes${tags ? ` · Tags: ${tags}` : ""}`,
              source: "Stack Overflow",
              sourceId: "stackoverflow",
              domain: "code",
              meta: [
                `${it?.answer_count || 0} answers`,
                it?.is_answered ? "Answered" : "",
                it?.score ? `${it.score} votes` : "",
              ].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "hackernews",
      name: "Hacker News",
      domain: "community",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(6, limitScale, 10);
        const d = await fetchJson(
          `https://hn.algolia.com/api/v1/search?query=${enc}&hitsPerPage=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.hits || []) as any[])
          .map((h): RawUltraItem | null => {
            const title = cleanText(h?.title || h?.story_title, 150);
            const url = safeHttpUrl(
              h?.url || (h?.objectID ? `https://news.ycombinator.com/item?id=${h.objectID}` : "")
            );
            if (!title || !url) return null;
            const yr = typeof h?.created_at === "string" ? h.created_at.slice(0, 4) : "";
            return {
              title,
              url,
              snippet: cleanText(
                h?.story_text || `Hacker News discussion (${h?.points || 0} pts, ${h?.num_comments || 0} comments).`,
                280
              ),
              source: "Hacker News",
              sourceId: "hackernews",
              domain: "community",
              meta: [yr, `${h?.points || 0} pts`, `${h?.num_comments || 0} comments`].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "huggingface_models",
      name: "Hugging Face Models",
      domain: "code",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://huggingface.co/api/models?search=${enc}&sort=downloads&direction=-1&limit=${lim}`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .map((m): RawUltraItem | null => {
            const id = String(m?.id || m?.modelId || "");
            if (!id) return null;
            const dl = fmtCompactNum(m?.downloads);
            const likes = fmtCompactNum(m?.likes);
            return {
              title: id,
              url: `https://huggingface.co/${id}`,
              snippet: `Open AI model on Hugging Face${m?.pipeline_tag ? ` for ${m.pipeline_tag}` : ""}${dl ? ` · ${dl} downloads` : ""}.`,
              source: "Hugging Face",
              sourceId: "huggingface_models",
              domain: "code",
              meta: [cleanText(m?.pipeline_tag, 28), dl ? `${dl} downloads` : "", likes ? `${likes} likes` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "huggingface_datasets",
      name: "Hugging Face Datasets",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://huggingface.co/api/datasets?search=${enc}&sort=downloads&direction=-1&limit=${lim}`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .map((ds): RawUltraItem | null => {
            const id = String(ds?.id || "");
            if (!id) return null;
            const dl = fmtCompactNum(ds?.downloads);
            return {
              title: id,
              url: `https://huggingface.co/datasets/${id}`,
              snippet: `Open dataset on Hugging Face${dl ? ` · ${dl} downloads` : ""}.`,
              source: "HF Datasets",
              sourceId: "huggingface_datasets",
              domain: "code",
              meta: ["Dataset", dl ? `${dl} downloads` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "npm",
      name: "npm Registry",
      domain: "code",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://registry.npmjs.org/-/v1/search?text=${enc}&size=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.objects || []) as any[])
          .map((o): RawUltraItem | null => {
            const p = o?.package;
            const name = cleanText(p?.name, 100);
            const url = safeHttpUrl(p?.links?.npm || (name ? `https://www.npmjs.com/package/${name}` : ""));
            if (!name || !url) return null;
            return {
              title: name,
              url,
              snippet: cleanText(p?.description || `JavaScript/TypeScript package v${p?.version || ""}`, 260),
              source: "npm",
              sourceId: "npm",
              domain: "code",
              meta: [p?.version ? `v${p.version}` : "", "JavaScript"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "crates",
      name: "Crates.io",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 6);
        const d = await fetchJson(
          `https://crates.io/api/v1/crates?q=${enc}&per_page=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.crates || []) as any[])
          .map((c): RawUltraItem | null => {
            const name = cleanText(c?.name, 100);
            if (!name) return null;
            const dl = fmtCompactNum(c?.downloads);
            return {
              title: name,
              url: `https://crates.io/crates/${encodeURIComponent(name)}`,
              snippet: cleanText(c?.description || `Rust crate on Crates.io`, 260),
              source: "Crates.io",
              sourceId: "crates",
              domain: "code",
              meta: [c?.max_version ? `v${c.max_version}` : "", dl ? `${dl} downloads` : "", "Rust"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "pypi",
      name: "PyPI",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ slug, timeoutMs }) => {
        if (!slug || slug.length < 2) return [];
        const d = await fetchJson(`https://pypi.org/pypi/${encodeURIComponent(slug)}/json`, timeoutMs);
        const info = d?.info;
        if (!info?.name) return [];
        return [
          {
            title: cleanText(info.name, 100),
            url: safeHttpUrl(info.package_url || `https://pypi.org/project/${info.name}/`),
            snippet: cleanText(info.summary || "Python package indexed on PyPI.", 260),
            source: "PyPI",
            sourceId: "pypi",
            domain: "code",
            meta: [info.version ? `v${info.version}` : "", "Python"].filter(Boolean),
          },
        ];
      },
    },
    {
      id: "mdn",
      name: "MDN Web Docs",
      domain: "code",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://developer.mozilla.org/api/v1/search?q=${enc}&locale=en-US&size=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.documents || []) as any[])
          .map((doc): RawUltraItem | null => {
            const title = cleanText(doc?.title, 140);
            const path = typeof doc?.mdn_url === "string" ? doc.mdn_url : "";
            if (!title || !path) return null;
            return {
              title,
              url: `https://developer.mozilla.org${path}`,
              snippet: cleanText(doc?.summary || "MDN web platform reference documentation.", 280),
              source: "MDN",
              sourceId: "mdn",
              domain: "code",
              meta: ["Web Docs"],
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "packagist",
      name: "Packagist",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://packagist.org/search.json?q=${enc}&per_page=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const url = safeHttpUrl(r?.url);
            const title = cleanText(r?.name, 100);
            if (!url || !title) return null;
            const dl = fmtCompactNum(r?.downloads);
            return {
              title,
              url,
              snippet: cleanText(r?.description || "PHP Composer package.", 240),
              source: "Packagist",
              sourceId: "packagist",
              domain: "code",
              meta: ["PHP", dl ? `${dl} downloads` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "rubygems",
      name: "RubyGems",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://rubygems.org/api/v1/search.json?query=${enc}`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .slice(0, lim)
          .map((g): RawUltraItem | null => {
            const url = safeHttpUrl(g?.project_uri);
            const title = cleanText(g?.name, 100);
            if (!url || !title) return null;
            const dl = fmtCompactNum(g?.downloads);
            return {
              title,
              url,
              snippet: cleanText(g?.info || "Ruby package on RubyGems.", 240),
              source: "RubyGems",
              sourceId: "rubygems",
              domain: "code",
              meta: [g?.version ? `v${g.version}` : "", dl ? `${dl} downloads` : "", "Ruby"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "dockerhub",
      name: "Docker Hub",
      domain: "code",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://hub.docker.com/v2/search/repositories/?query=${enc}&page_size=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const name = cleanText(r?.repo_name, 120);
            if (!name) return null;
            const url = name.includes("/")
              ? `https://hub.docker.com/r/${name}`
              : `https://hub.docker.com/_/${name}`;
            const pulls = fmtCompactNum(r?.pull_count);
            return {
              title: name,
              url,
              snippet: cleanText(r?.short_description || "Container image on Docker Hub.", 240),
              source: "Docker Hub",
              sourceId: "dockerhub",
              domain: "code",
              meta: [r?.is_official ? "Official" : "", pulls ? `${pulls} pulls` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },

    // ── 5. BOOKS & DIGITAL ARCHIVES ────────────────────────────────────
    {
      id: "openlibrary",
      name: "Open Library",
      domain: "books",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://openlibrary.org/search.json?q=${enc}&limit=${lim}&fields=title,author_name,first_publish_year,key,cover_i,edition_count`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.docs || []) as any[])
          .map((b): RawUltraItem | null => {
            const title = cleanText(b?.title, 150);
            const key = typeof b?.key === "string" ? b.key : "";
            if (!title || !key) return null;
            const author = Array.isArray(b?.author_name) ? cleanText(b.author_name[0], 50) : "";
            const yr = b?.first_publish_year ? String(b.first_publish_year) : "";
            return {
              title,
              url: `https://openlibrary.org${key}`,
              snippet: `Book${author ? ` by ${author}` : ""}${yr ? ` (${yr})` : ""}${b?.edition_count ? ` · ${b.edition_count} editions` : ""}.`,
              source: "Open Library",
              sourceId: "openlibrary",
              domain: "books",
              thumb: b?.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : undefined,
              meta: [author, yr, "Book"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "gutendex",
      name: "Project Gutenberg",
      domain: "books",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(`https://gutendex.com/books/?search=${enc}`, timeoutMs);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .slice(0, lim)
          .map((b): RawUltraItem | null => {
            const title = cleanText(b?.title, 150);
            const id = b?.id;
            if (!title || !id) return null;
            const author = cleanText(b?.authors?.[0]?.name, 50);
            const dl = fmtCompactNum(b?.download_count);
            return {
              title,
              url: `https://www.gutenberg.org/ebooks/${encodeURIComponent(String(id))}`,
              snippet: `Public-domain ebook${author ? ` by ${author}` : ""}${dl ? ` · ${dl} downloads` : ""}.`,
              source: "Project Gutenberg",
              sourceId: "gutendex",
              domain: "books",
              thumb: safeHttpUrl(b?.formats?.["image/jpeg"]) || undefined,
              meta: [author, "Public Domain", dl ? `${dl} downloads` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "googlebooks",
      name: "Google Books",
      domain: "books",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://www.googleapis.com/books/v1/volumes?q=${enc}&maxResults=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.items || []) as any[])
          .map((it): RawUltraItem | null => {
            const vi = it?.volumeInfo || {};
            const title = cleanText(vi.title, 150);
            const url = safeHttpUrl(vi.infoLink || vi.canonicalVolumeLink);
            if (!title || !url) return null;
            const author = Array.isArray(vi.authors) ? cleanText(vi.authors[0], 50) : "";
            const yr = String(vi.publishedDate || "").slice(0, 4);
            const thumb = safeHttpUrl(String(vi.imageLinks?.thumbnail || "").replace(/^http:\/\//i, "https://"));
            return {
              title,
              url,
              snippet: cleanText(vi.description || `Published by ${vi.publisher || "Google Books"}`, 280),
              source: "Google Books",
              sourceId: "googlebooks",
              domain: "books",
              thumb: thumb || undefined,
              meta: [author, yr, vi.pageCount ? `${vi.pageCount}p` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "ia_texts",
      name: "Internet Archive Texts",
      domain: "books",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 9);
        const d = await fetchJson(
          `https://archive.org/advancedsearch.php?q=${enc}%20AND%20mediatype:texts&fl[]=identifier,title,description,creator,downloads,year&rows=${lim}&output=json`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.response?.docs || []) as any[])
          .map((doc): RawUltraItem | null => {
            const id = String(doc?.identifier || "");
            const title = cleanText(doc?.title, 150);
            if (!id || !title) return null;
            const dl = fmtCompactNum(doc?.downloads);
            return {
              title,
              url: `https://archive.org/details/${encodeURIComponent(id)}`,
              snippet: cleanText(doc?.description || `Archived text by ${doc?.creator || "Internet Archive"}.`, 280),
              source: "Internet Archive",
              sourceId: "ia_texts",
              domain: "books",
              meta: [String(doc?.year || ""), dl ? `${dl} downloads` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "wayback",
      name: "Wayback Machine",
      domain: "books",
      minTier: "exhaustive",
      run: async ({ q, enc, timeoutMs }) => {
        const domainLike = q.trim().match(/^(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)/i)?.[1];
        if (domainLike) {
          const d = await fetchJson(
            `https://archive.org/wayback/available?url=${encodeURIComponent(domainLike)}`,
            timeoutMs
          );
          const snap = d?.archived_snapshots?.closest;
          if (!snap?.url) return [];
          return [
            {
              title: `Archived snapshot: ${domainLike}`,
              url: safeHttpUrl(snap.url),
              snippet: `Closest archived capture from ${String(snap.timestamp || "").slice(0, 8)} on the Wayback Machine.`,
              source: "Wayback Machine",
              sourceId: "wayback",
              domain: "books",
              meta: [String(snap.timestamp || "").slice(0, 4), "Snapshot"].filter(Boolean),
            },
          ];
        }
        const d = await fetchJson(
          `https://archive.org/advancedsearch.php?q=${enc}&fl[]=identifier,title,description,mediatype,downloads,year&rows=4&output=json`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.response?.docs || []) as any[])
          .map((doc): RawUltraItem | null => {
            const id = String(doc?.identifier || "");
            const title = cleanText(doc?.title, 150);
            if (!id || !title) return null;
            return {
              title,
              url: `https://archive.org/details/${encodeURIComponent(id)}`,
              snippet: cleanText(doc?.description || `Internet Archive ${doc?.mediatype || "record"}.`, 260),
              source: "Internet Archive",
              sourceId: "wayback",
              domain: "books",
              meta: [String(doc?.year || ""), cleanText(doc?.mediatype, 16)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },

    // ── 6. NEWS, LAWS & PUBLIC DATA ────────────────────────────────────
    {
      id: "gdelt",
      name: "GDELT Global News",
      domain: "data",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(5, limitScale, 10);
        const d = await fetchJson(
          `https://api.gdeltproject.org/api/v2/doc/doc?query=${enc}&mode=artlist&maxrecords=${lim}&format=json`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.articles || []) as any[])
          .map((a): RawUltraItem | null => {
            const url = safeHttpUrl(a?.url);
            const title = cleanText(a?.title, 160);
            if (!url || !title) return null;
            const dt = typeof a?.seendate === "string" ? a.seendate.slice(0, 8) : "";
            const fmtDate = dt.length === 8 ? `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}` : "";
            return {
              title,
              url,
              snippet: `${cleanText(a?.domain || hostOf(url), 48)}${fmtDate ? ` · ${fmtDate}` : ""}${a?.sourcecountry ? ` · ${a.sourcecountry}` : ""}`,
              source: "GDELT News",
              sourceId: "gdelt",
              domain: "data",
              thumb: safeHttpUrl(a?.socialimage) || undefined,
              meta: [fmtDate, cleanText(a?.sourcecountry, 24)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "federalregister",
      name: "Federal Register",
      domain: "data",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://www.federalregister.gov/api/v1/documents.json?conditions[term]=${enc}&per_page=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const url = safeHttpUrl(r?.html_url);
            const title = cleanText(r?.title, 160);
            if (!url || !title) return null;
            const agency = cleanText(r?.agencies?.[0]?.name, 44);
            return {
              title,
              url,
              snippet: cleanText(r?.abstract || `U.S. Federal Register ${r?.type || "document"}.`, 300),
              source: "Federal Register",
              sourceId: "federalregister",
              domain: "data",
              meta: [String(r?.publication_date || ""), agency, cleanText(r?.type, 24)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "sec_edgar",
      name: "SEC EDGAR",
      domain: "data",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://efts.sec.gov/LATEST/search-index?q=${enc}&forms=10-K,10-Q,8-K`,
          timeoutMs,
          { "User-Agent": UA }
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.hits?.hits || []) as any[])
          .slice(0, lim)
          .map((h): RawUltraItem | null => {
            const src = h?._source || {};
            const adsh = String(src?.adsh || "").replace(/-/g, "");
            const cik = String(src?.ciks?.[0] || "").replace(/^0+/, "");
            const name = cleanText(src?.display_names?.[0] || src?.entity, 100);
            const form = cleanText(src?.form, 16);
            const fdate = cleanText(src?.file_date, 16);
            if (!adsh && !name) return null;
            const url =
              cik && adsh
                ? `https://www.sec.gov/Archives/edgar/data/${cik}/${adsh}/`
                : `https://www.sec.gov/edgar/search/#/q=${enc}`;
            return {
              title: `${name || "Company Filing"} (${form || "SEC"})`,
              url,
              snippet: `Public SEC ${form || "filing"} submitted ${fdate || "recently"}.`,
              source: "SEC EDGAR",
              sourceId: "sec_edgar",
              domain: "data",
              meta: [form, fdate].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "worldbank",
      name: "World Bank Data",
      domain: "data",
      minTier: "deep",
      run: async ({ q, timeoutMs }) => {
        const now = Date.now();
        if (!cachedWorldBankIndicators || now - cachedWorldBankTs > 3600_000) {
          const d = await fetchJson(
            `https://api.worldbank.org/v2/indicator?format=json&per_page=250&source=2`,
            timeoutMs
          );
          if (Array.isArray(d) && Array.isArray(d[1])) {
            cachedWorldBankIndicators = d[1];
            cachedWorldBankTs = now;
          }
        }
        if (!cachedWorldBankIndicators) return [];
        const terms = q
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 3);
        if (!terms.length) return [];
        return cachedWorldBankIndicators
          .map((ind) => {
            const hay = `${ind.name || ""} ${ind.sourceNote || ""}`.toLowerCase();
            let score = 0;
            for (const t of terms) if (hay.includes(t)) score++;
            return { ind, score };
          })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map(({ ind }): RawUltraItem => ({
            title: cleanText(ind.name, 140),
            url: `https://data.worldbank.org/indicator/${encodeURIComponent(String(ind.id || ""))}`,
            snippet: cleanText(ind.sourceNote || "World Bank Open Development Indicator.", 280),
            source: "World Bank",
            sourceId: "worldbank",
            domain: "data",
            meta: [String(ind.id || ""), "Open Data"].filter(Boolean),
          }));
      },
    },
    {
      id: "restcountries",
      name: "REST Countries",
      domain: "data",
      minTier: "deep",
      run: async ({ q, timeoutMs }) => {
        const candidate = q.trim();
        if (candidate.length < 3 || candidate.split(/\s+/).length > 4) return [];
        const d = await fetchJson(
          `https://restcountries.com/v3.1/name/${encodeURIComponent(candidate)}?fields=name,capital,population,region,cca3,maps,flags`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d.slice(0, 3).map((c): RawUltraItem => {
          const name = cleanText(c?.name?.common || candidate, 100);
          const cap = Array.isArray(c?.capital) ? c.capital[0] : "";
          const pop = fmtCompactNum(c?.population);
          return {
            title: name,
            url: safeHttpUrl(c?.maps?.googleMaps || `https://en.wikipedia.org/wiki/${encodeURIComponent(name)}`),
            snippet: `${cleanText(c?.name?.official, 90)}${cap ? ` · Capital: ${cap}` : ""}${pop ? ` · Population: ${pop}` : ""}${c?.region ? ` · Region: ${c.region}` : ""}`,
            source: "REST Countries",
            sourceId: "restcountries",
            domain: "data",
            thumb: safeHttpUrl(c?.flags?.png) || undefined,
            meta: [cleanText(c?.region, 24), pop ? `${pop} pop.` : ""].filter(Boolean),
          };
        });
      },
    },
    {
      id: "nominatim",
      name: "OpenStreetMap",
      domain: "data",
      minTier: "exhaustive",
      run: async ({ enc, timeoutMs }) => {
        const d = await fetchJson(
          `https://nominatim.openstreetmap.org/search?q=${enc}&format=json&limit=3`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .map((p): RawUltraItem | null => {
            const name = cleanText(p?.display_name, 140);
            if (!name || !p?.lat || !p?.lon) return null;
            return {
              title: name.split(",")[0].trim() || name,
              url: `https://www.openstreetmap.org/?mlat=${encodeURIComponent(p.lat)}&mlon=${encodeURIComponent(p.lon)}#map=12/${encodeURIComponent(p.lat)}/${encodeURIComponent(p.lon)}`,
              snippet: `${name} (${Number(p.lat).toFixed(3)}, ${Number(p.lon).toFixed(3)})`,
              source: "OpenStreetMap",
              sourceId: "nominatim",
              domain: "data",
              meta: [cleanText(p?.type, 24), "Place"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "coingecko",
      name: "CoinGecko",
      domain: "data",
      minTier: "exhaustive",
      run: async ({ enc, timeoutMs }) => {
        const d = await fetchJson(
          `https://api.coingecko.com/api/v3/search?query=${enc}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.coins || []) as any[])
          .slice(0, 3)
          .map((c): RawUltraItem | null => {
            const id = String(c?.id || "");
            const name = cleanText(c?.name, 80);
            if (!id || !name) return null;
            return {
              title: `${name} (${String(c?.symbol || "").toUpperCase()})`,
              url: `https://www.coingecko.com/en/coins/${encodeURIComponent(id)}`,
              snippet: `Cryptocurrency market listing${c?.market_cap_rank ? ` · Market cap rank #${c.market_cap_rank}` : ""}.`,
              source: "CoinGecko",
              sourceId: "coingecko",
              domain: "data",
              thumb: safeHttpUrl(c?.large || c?.thumb) || undefined,
              meta: [c?.market_cap_rank ? `Rank #${c.market_cap_rank}` : "", "Market"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "openmeteo",
      name: "Open-Meteo",
      domain: "data",
      minTier: "exhaustive",
      run: async ({ q, timeoutMs }) => {
        const clean = q.trim();
        if (clean.length < 3 || clean.split(/\s+/).length > 4) return [];
        const d = await fetchJson(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=2&format=json`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hit = ((d?.results || []) as any[])[0];
        if (!hit?.latitude || !hit?.longitude) return [];
        const wx = await fetchJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m&temperature_unit=fahrenheit`,
          timeoutMs
        );
        const cur = wx?.current;
        return [
          {
            title: `${hit.name}${hit.country ? `, ${hit.country}` : ""} — Live Weather`,
            url: `https://open-meteo.com/en/docs`,
            snippet: cur
              ? `Current temperature ${cur.temperature_2m}°F · Humidity ${cur.relative_humidity_2m}% · Wind ${cur.wind_speed_10m} mph.`
              : `Coordinates ${Number(hit.latitude).toFixed(2)}, ${Number(hit.longitude).toFixed(2)} · Elevation ${hit.elevation || 0}m.`,
            source: "Open-Meteo",
            sourceId: "openmeteo",
            domain: "data",
            meta: [cur ? `${cur.temperature_2m}°F` : "", "Live Data"].filter(Boolean),
          },
        ];
      },
    },
    {
      id: "openfda",
      name: "OpenFDA",
      domain: "data",
      minTier: "exhaustive",
      run: async ({ enc, timeoutMs }) => {
        const d = await fetchJson(
          `https://api.fda.gov/drug/label.json?search=${enc}&limit=3`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((r): RawUltraItem | null => {
            const name = cleanText(r?.openfda?.brand_name?.[0] || r?.openfda?.generic_name?.[0], 100);
            if (!name) return null;
            return {
              title: `${name} — FDA Label`,
              url: `https://open.fda.gov/apis/drug/label/`,
              snippet: cleanText(r?.purpose?.[0] || r?.indications_and_usage?.[0] || "FDA drug label record.", 280),
              source: "OpenFDA",
              sourceId: "openfda",
              domain: "data",
              meta: [cleanText(r?.openfda?.manufacturer_name?.[0], 40), "FDA"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },

    // ── 7. DISCUSSIONS & COMMUNITIES ───────────────────────────────────
    {
      id: "reddit",
      name: "Reddit",
      domain: "community",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(6, limitScale, 10);
        const d = await fetchJson(
          `https://www.reddit.com/search.json?q=${enc}&limit=${lim}&sort=relevance`,
          timeoutMs,
          { "User-Agent": BROWSER_UA }
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.data?.children || []) as any[])
          .map((ch): RawUltraItem | null => {
            const p = ch?.data;
            if (!p?.title) return null;
            const url = safeHttpUrl(p.permalink ? `https://www.reddit.com${p.permalink}` : p.url);
            if (!url) return null;
            const score = fmtCompactNum(p.score);
            return {
              title: cleanText(p.title, 150),
              url,
              snippet: cleanText(p.selftext || `Discussion in r/${p.subreddit || "reddit"}`, 280),
              source: "Reddit",
              sourceId: "reddit",
              domain: "community",
              meta: [p.subreddit ? `r/${p.subreddit}` : "", score ? `${score} upvotes` : "", `${p.num_comments || 0} comments`].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "se_superuser",
      name: "Super User",
      domain: "community",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${enc}&site=superuser&pagesize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.items || []) as any[])
          .map((it): RawUltraItem | null => {
            const url = safeHttpUrl(it?.link);
            const title = cleanText(it?.title, 150);
            if (!url || !title) return null;
            return {
              title,
              url,
              snippet: `Super User Q&A · ${it?.answer_count || 0} answers · ${it?.score || 0} votes.`,
              source: "Super User",
              sourceId: "se_superuser",
              domain: "community",
              meta: [`${it?.answer_count || 0} answers`, it?.is_answered ? "Answered" : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "se_science",
      name: "StackExchange Science",
      domain: "community",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${enc}&site=physics&pagesize=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.items || []) as any[])
          .map((it): RawUltraItem | null => {
            const url = safeHttpUrl(it?.link);
            const title = cleanText(it?.title, 150);
            if (!url || !title) return null;
            return {
              title,
              url,
              snippet: `Physics StackExchange · ${it?.answer_count || 0} answers · ${it?.score || 0} votes.`,
              source: "Physics SE",
              sourceId: "se_science",
              domain: "community",
              meta: [`${it?.answer_count || 0} answers`].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "devto",
      name: "DEV Community",
      domain: "community",
      minTier: "deep",
      run: async ({ slug, timeoutMs }) => {
        if (!slug) return [];
        const d = await fetchJson(
          `https://dev.to/api/articles?tag=${encodeURIComponent(slug.replace(/[^a-z0-9]/g, ""))}&per_page=4`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .map((a): RawUltraItem | null => {
            const url = safeHttpUrl(a?.url);
            const title = cleanText(a?.title, 140);
            if (!url || !title) return null;
            return {
              title,
              url,
              snippet: cleanText(a?.description || `Article by ${a?.user?.name || "DEV author"}.`, 260),
              source: "DEV.to",
              sourceId: "devto",
              domain: "community",
              meta: [a?.positive_reactions_count ? `${a.positive_reactions_count} reactions` : "", a?.reading_time_minutes ? `${a.reading_time_minutes} min` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },

    // ── 8. VIDEO, AUDIO, ART & MEDIA ───────────────────────────────────
    {
      id: "youtube",
      name: "YouTube",
      domain: "media",
      minTier: "fast",
      run: async ({ q, limitScale, timeoutMs }) => {
        const lim = scaled(6, limitScale, 10);
        const html = await fetchText(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
          timeoutMs,
          { "User-Agent": BROWSER_UA, "Accept-Language": "en-US,en;q=0.9" }
        );
        if (!html) return [];
        const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
        if (!m) return [];
        try {
          const data = JSON.parse(m[1]);
          const sections =
            data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
          const out: RawUltraItem[] = [];
          const seen = new Set<string>();
          for (const sec of sections) {
            for (const item of sec?.itemSectionRenderer?.contents || []) {
              const vr = item?.videoRenderer;
              const id = String(vr?.videoId || "");
              if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) continue;
              seen.add(id);
              const title = cleanText(
                vr?.title?.runs?.map((x: { text?: string }) => x?.text || "").join("") || "YouTube Video",
                140
              );
              const channel = cleanText(
                vr?.ownerText?.runs?.[0]?.text || vr?.longBylineText?.runs?.[0]?.text || "",
                48
              );
              const dur = cleanText(vr?.lengthText?.simpleText, 16);
              const views = cleanText(vr?.shortViewCountText?.simpleText || vr?.viewCountText?.simpleText, 24);
              out.push({
                title,
                url: `https://www.youtube.com/watch?v=${id}`,
                snippet: `${channel ? `${channel} · ` : ""}${views || "YouTube video"}${dur ? ` · ${dur}` : ""}`,
                source: "YouTube",
                sourceId: "youtube",
                domain: "media",
                thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
                meta: [channel, views, dur].filter(Boolean),
              });
              if (out.length >= lim) return out;
            }
          }
          return out;
        } catch {
          return [];
        }
      },
    },
    {
      id: "commons",
      name: "Wikimedia Commons",
      domain: "media",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&prop=imageinfo&iiprop=url&iiurlwidth=420&format=json&origin=*&gsrsearch=${enc}&gsrlimit=${lim}`,
          timeoutMs
        );
        const pages = Object.values(d?.query?.pages || {}) as Array<Record<string, unknown>>;
        return pages
          .map((p): RawUltraItem | null => {
            const title = cleanText(String(p?.title || "").replace(/^File:/i, ""), 140);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const ii = (p?.imageinfo as any[])?.[0];
            const url = safeHttpUrl(ii?.descriptionurl || ii?.url);
            if (!title || !url) return null;
            return {
              title,
              url,
              snippet: `Open-license media file on Wikimedia Commons.`,
              source: "Wikimedia Commons",
              sourceId: "commons",
              domain: "media",
              thumb: safeHttpUrl(ii?.thumburl || ii?.url) || undefined,
              meta: ["Media"],
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "ia_movies",
      name: "Internet Archive Video",
      domain: "media",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 7);
        const d = await fetchJson(
          `https://archive.org/advancedsearch.php?q=${enc}%20AND%20mediatype:movies&fl[]=identifier,title,description,downloads,year&rows=${lim}&output=json`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.response?.docs || []) as any[])
          .map((doc): RawUltraItem | null => {
            const id = String(doc?.identifier || "");
            const title = cleanText(doc?.title, 150);
            if (!id || !title) return null;
            const dl = fmtCompactNum(doc?.downloads);
            return {
              title,
              url: `https://archive.org/details/${encodeURIComponent(id)}`,
              snippet: cleanText(doc?.description || "Archived video on Internet Archive.", 260),
              source: "Archive Video",
              sourceId: "ia_movies",
              domain: "media",
              meta: [String(doc?.year || ""), dl ? `${dl} views` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "itunes_podcasts",
      name: "Apple Podcasts",
      domain: "media",
      minTier: "fast",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 8);
        const d = await fetchJson(
          `https://itunes.apple.com/search?term=${enc}&media=podcast&limit=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((p): RawUltraItem | null => {
            const title = cleanText(p?.collectionName || p?.trackName, 140);
            const url = safeHttpUrl(p?.collectionViewUrl || p?.trackViewUrl);
            if (!title || !url) return null;
            return {
              title,
              url,
              snippet: `Podcast by ${cleanText(p?.artistName || "Creator", 60)}${p?.primaryGenreName ? ` · ${p.primaryGenreName}` : ""}${p?.trackCount ? ` · ${p.trackCount} episodes` : ""}.`,
              source: "Podcasts",
              sourceId: "itunes_podcasts",
              domain: "media",
              thumb: safeHttpUrl(p?.artworkUrl100) || undefined,
              meta: [cleanText(p?.primaryGenreName, 24), p?.trackCount ? `${p.trackCount} eps` : ""].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "itunes_music",
      name: "Apple Music",
      domain: "media",
      minTier: "deep",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(4, limitScale, 6);
        const d = await fetchJson(
          `https://itunes.apple.com/search?term=${enc}&media=music&limit=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((t): RawUltraItem | null => {
            const title = cleanText(t?.trackName || t?.collectionName, 140);
            const url = safeHttpUrl(t?.trackViewUrl || t?.collectionViewUrl);
            if (!title || !url) return null;
            const yr = String(t?.releaseDate || "").slice(0, 4);
            return {
              title: `${title}${t?.artistName ? ` — ${cleanText(t.artistName, 40)}` : ""}`,
              url,
              snippet: `Album: ${cleanText(t?.collectionName || "Single", 60)}${t?.primaryGenreName ? ` · ${t.primaryGenreName}` : ""}${yr ? ` (${yr})` : ""}`,
              source: "Music",
              sourceId: "itunes_music",
              domain: "media",
              thumb: safeHttpUrl(t?.artworkUrl100) || undefined,
              meta: [yr, cleanText(t?.primaryGenreName, 24)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "musicbrainz",
      name: "MusicBrainz",
      domain: "media",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://musicbrainz.org/ws/2/recording/?query=${enc}&fmt=json&limit=${lim}`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.recordings || []) as any[])
          .map((r): RawUltraItem | null => {
            const id = String(r?.id || "");
            const title = cleanText(r?.title, 140);
            if (!id || !title) return null;
            const artist = cleanText(r?.["artist-credit"]?.[0]?.name, 48);
            const rel = cleanText(r?.releases?.[0]?.title, 60);
            return {
              title: `${title}${artist ? ` — ${artist}` : ""}`,
              url: `https://musicbrainz.org/recording/${encodeURIComponent(id)}`,
              snippet: `Open music encyclopedia record${rel ? ` · Release: ${rel}` : ""}.`,
              source: "MusicBrainz",
              sourceId: "musicbrainz",
              domain: "media",
              meta: [String(r?.["first-release-date"] || "").slice(0, 4), artist].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "tvmaze",
      name: "TVMaze",
      domain: "media",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://api.tvmaze.com/search/shows?q=${enc}`,
          timeoutMs
        );
        if (!Array.isArray(d)) return [];
        return d
          .slice(0, lim)
          .map((row): RawUltraItem | null => {
            const sh = row?.show;
            const url = safeHttpUrl(sh?.url);
            const title = cleanText(sh?.name, 120);
            if (!url || !title) return null;
            const yr = String(sh?.premiered || "").slice(0, 4);
            return {
              title,
              url,
              snippet: cleanText(sh?.summary || `TV series (${sh?.language || ""}).`, 260),
              source: "TVMaze",
              sourceId: "tvmaze",
              domain: "media",
              thumb: safeHttpUrl(sh?.image?.medium) || undefined,
              meta: [yr, sh?.rating?.average ? `${sh.rating.average}/10` : "", cleanText(sh?.status, 18)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "met_museum",
      name: "The Met Museum",
      domain: "media",
      minTier: "exhaustive",
      run: async ({ enc, timeoutMs }) => {
        const s = await fetchJson(
          `https://collectionapi.metmuseum.org/public/collection/v1/search?q=${enc}`,
          timeoutMs
        );
        const ids: number[] = Array.isArray(s?.objectIDs) ? s.objectIDs.slice(0, 3) : [];
        if (!ids.length) return [];
        const objs = await Promise.all(
          ids.map((id) =>
            fetchJson(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, timeoutMs)
          )
        );
        return objs
          .map((o): RawUltraItem | null => {
            if (!o?.objectID || !o?.title) return null;
            const url = safeHttpUrl(o.objectURL || `https://www.metmuseum.org/art/collection/search/${o.objectID}`);
            if (!url) return null;
            return {
              title: cleanText(o.title, 140),
              url,
              snippet: `${cleanText(o.artistDisplayName || "Unknown artist", 60)}${o.objectDate ? ` · ${o.objectDate}` : ""}${o.department ? ` · ${o.department}` : ""}`,
              source: "The Met",
              sourceId: "met_museum",
              domain: "media",
              thumb: safeHttpUrl(o.primaryImageSmall) || undefined,
              meta: [cleanText(o.objectDate, 24), cleanText(o.department, 28)].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "artic",
      name: "Art Institute of Chicago",
      domain: "media",
      minTier: "exhaustive",
      run: async ({ enc, limitScale, timeoutMs }) => {
        const lim = scaled(3, limitScale, 6);
        const d = await fetchJson(
          `https://api.artic.edu/api/v1/artworks/search?q=${enc}&limit=${lim}&fields=id,title,artist_display,date_display,image_id`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.data || []) as any[])
          .map((a): RawUltraItem | null => {
            if (!a?.id || !a?.title) return null;
            return {
              title: cleanText(a.title, 140),
              url: `https://www.artic.edu/artworks/${encodeURIComponent(String(a.id))}`,
              snippet: cleanText(`${a.artist_display || ""} ${a.date_display || ""}`, 240),
              source: "Art Institute",
              sourceId: "artic",
              domain: "media",
              thumb: a.image_id ? `https://www.artic.edu/iiif/2/${a.image_id}/full/400,/0/default.jpg` : undefined,
              meta: [cleanText(a.date_display, 24), "Artwork"].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
    {
      id: "itunes_apps",
      name: "App Store Index",
      domain: "media",
      minTier: "exhaustive",
      run: async ({ enc, timeoutMs }) => {
        const d = await fetchJson(
          `https://itunes.apple.com/search?term=${enc}&media=software&limit=3`,
          timeoutMs
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return ((d?.results || []) as any[])
          .map((a): RawUltraItem | null => {
            const title = cleanText(a?.trackName, 120);
            const url = safeHttpUrl(a?.trackViewUrl);
            if (!title || !url) return null;
            return {
              title,
              url,
              snippet: cleanText(a?.description || `App by ${a?.artistName || ""}`, 260),
              source: "App Store",
              sourceId: "itunes_apps",
              domain: "media",
              thumb: safeHttpUrl(a?.artworkUrl100) || undefined,
              meta: [
                cleanText(a?.primaryGenreName, 24),
                a?.averageUserRating ? `${Number(a.averageUserRating).toFixed(1)}/5` : "",
              ].filter(Boolean),
            };
          })
          .filter((x): x is RawUltraItem => Boolean(x));
      },
    },
  ];
}

function extractGroundingCitations(steps: unknown): Array<{ title: string; url: string }> {
  const out: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return out;
  for (const step of steps) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const block of step.content) {
      if (block?.type !== "text" || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === "url_citation" && ann.url) {
          const url = safeHttpUrl(ann.url);
          if (!url || seen.has(url)) continue;
          seen.add(url);
          out.push({ title: cleanText(ann.title || hostOf(url), 140), url });
        }
      }
    }
  }
  return out;
}

export async function handleUltraSearch(
  req: Request,
  res: Response,
  getAiClient: () => GoogleGenAI | null
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body = (req.body ?? {}) as Record<string, any>;
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const depthRaw = body.depth;
  const depth: UltraDepthId =
    depthRaw === "fast" || depthRaw === "deep" || depthRaw === "exhaustive"
      ? depthRaw
      : "deep";

  if (!query) {
    res.status(400).json({ error: "Missing search query." });
    return;
  }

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

  const writeEvent = (payload: Record<string, unknown>) => {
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
        /* ignore */
      }
    }
  }, 10000);
  res.on("close", () => clearInterval(keepalive));

  const t0 = Date.now();
  const maxRank = tierRank(depth);
  const timeoutMs = depth === "fast" ? 3800 : depth === "deep" ? 5500 : 8000;
  const limitScale = depth === "fast" ? 0.65 : depth === "deep" ? 1.0 : 1.4;
  const enc = encodeURIComponent(query);
  const slug = query
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  const activeConnectors = buildConnectors().filter((c) => tierRank(c.minTier) <= maxRank);

  // Add Google Search Grounding as a visible source in the ledger
  const ai = getAiClient();
  const totalSources = activeConnectors.length + (ai ? 1 : 0);

  writeEvent({
    type: "meta",
    query,
    depth,
    totalSources,
    sources: [
      ...(ai
        ? [{ id: "google_grounding", name: "Google Search Grounding", domain: "web", state: "pending", count: 0, elapsedMs: 0 }]
        : []),
      ...activeConnectors.map((c) => ({
        id: c.id,
        name: c.name,
        domain: c.domain,
        state: "pending",
        count: 0,
        elapsedMs: 0,
      })),
    ],
  });

  const seenUrls = new Set<string>();
  const seenDois = new Set<string>();
  const seenTitles = new Set<string>();
  const masterItems: UltraResultItem[] = [];
  let succeededSources = 0;

  const registerItems = (rawItems: RawUltraItem[]): UltraResultItem[] => {
    const added: UltraResultItem[] = [];
    for (const r of rawItems) {
      const url = safeHttpUrl(r.url);
      if (!url) continue;
      const uKey = canonicalUrlKey(url);
      const dKey = r.doi ? r.doi.toLowerCase().trim() : "";
      const tKey = normalizeTitleKey(r.title);
      if (seenUrls.has(uKey)) continue;
      if (dKey && seenDois.has(dKey)) continue;
      if (tKey && r.domain === "science" && seenTitles.has(tKey)) continue;
      seenUrls.add(uKey);
      if (dKey) seenDois.add(dKey);
      if (tKey && r.domain === "science") seenTitles.add(tKey);
      const item: UltraResultItem = {
        citeId: masterItems.length + 1,
        title: r.title,
        url,
        domainHost: hostOf(url),
        snippet: r.snippet,
        source: r.source,
        sourceId: r.sourceId,
        domain: r.domain,
        meta: r.meta || [],
        thumb: r.thumb,
        doi: r.doi,
      };
      masterItems.push(item);
      added.push(item);
    }
    return added;
  };

  // Run connectors with a bounded concurrency pool so we stay fast and polite
  const CONCURRENCY = depth === "fast" ? 10 : 12;
  let nextIdx = 0;

  const runWorker = async () => {
    while (nextIdx < activeConnectors.length && !aborted) {
      const conn = activeConnectors[nextIdx++];
      const st = Date.now();
      try {
        const rows = await conn.run({ q: query, enc, slug, limitScale, timeoutMs });
        if (aborted) return;
        const added = registerItems(rows);
        const dt = Date.now() - st;
        if (added.length > 0) {
          succeededSources++;
          writeEvent({
            type: "source_status",
            id: conn.id,
            name: conn.name,
            domain: conn.domain,
            state: "done",
            count: added.length,
            elapsedMs: dt,
          });
          writeEvent({ type: "items", items: added });
        } else {
          writeEvent({
            type: "source_status",
            id: conn.id,
            name: conn.name,
            domain: conn.domain,
            state: rows.length > 0 ? "done" : "empty",
            count: rows.length,
            elapsedMs: dt,
          });
        }
      } catch {
        if (!aborted) {
          writeEvent({
            type: "source_status",
            id: conn.id,
            name: conn.name,
            domain: conn.domain,
            state: "unavailable",
            count: 0,
            elapsedMs: Date.now() - st,
          });
        }
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, activeConnectors.length) }, () => runWorker()));

  if (aborted) {
    clearInterval(keepalive);
    if (!res.writableEnded) res.end();
    return;
  }

  // Synthesize a crisp, cited research report using gemini-helium (with Google Search Grounding when available)
  let reportText = "";
  const synthModel = "gemini-helium";
  let usedModel = synthModel;
  const heliumThinkingLevel: "low" | "medium" | "high" =
    depth === "exhaustive" ? "high" : depth === "deep" ? "medium" : "low";

  if (!ai) {
    reportText =
      `Collected **${masterItems.length} live results** across **${succeededSources} public databases** for **${query}**. ` +
      `AI synthesis is unavailable right now because the Gemini API key is not configured on the server — you can browse and filter every live database result below.`;
    writeEvent({ type: "synthesis_start", model: synthModel });
    writeEvent({ type: "synthesis_delta", text: reportText });
  } else {
    const synthStart = Date.now();
    writeEvent({ type: "synthesis_start", model: synthModel });

    // Pick diverse top evidence across all domains to keep the prompt crisp and balanced
    const maxContextItems = depth === "fast" ? 26 : depth === "deep" ? 44 : 60;
    const byDomain = new Map<string, UltraResultItem[]>();
    for (const it of masterItems) {
      const list = byDomain.get(it.domain) || [];
      list.push(it);
      byDomain.set(it.domain, list);
    }
    const chosen: UltraResultItem[] = [];
    let round = 0;
    while (chosen.length < maxContextItems && round < 20) {
      let addedAny = false;
      for (const list of byDomain.values()) {
        if (round < list.length && chosen.length < maxContextItems) {
          chosen.push(list[round]);
          addedAny = true;
        }
      }
      if (!addedAny) break;
      round++;
    }

    const evidenceBlock = chosen
      .map(
        (it) =>
          `[${it.citeId}] (${it.source} · ${it.domain}) ${it.title} — ${it.snippet.slice(0, 320)}${it.meta.length ? ` [${it.meta.join(", ")}]` : ""}`
      )
      .join("\n");

    const systemInstruction =
      depth === "fast"
        ? `You are Model 2.4 Ultra, a fast universal research engine. Think carefully to resolve the core question, then write a crisp, scannable Markdown report citing live database evidence inline using exact bracketed numbers like [1], [4], [9]. Structure with: a direct **Executive Answer**, 3–5 high-signal **Key Findings**, and a brief **Source Coverage** note. Never invent facts or citation numbers.`
        : depth === "deep"
        ? `You are Model 2.4 Ultra, an elite cross-database research synthesis engine. Cross-check encyclopedias, peer-reviewed research, code/AI ecosystems, books, public data, news, discussions, and media, actively spotting agreements, contradictions, dates, and exact figures. Cite database evidence inline using exact bracketed numbers like [1], [7], [14]. Use clean sections: **Executive Summary**, **Key Findings Across Sources**, **Consensus, Nuances & Trade-Offs**, and **Notable References**. Never invent citation numbers.`
        : `You are Model 2.4 Ultra (Exhaustive Deep-Reasoning Mode). Rigorously synthesize and verify every returned domain (live web, encyclopedias, academic/medical papers, code/packages/AI, books/archives, news/law/economics, communities, and media), weighing primary evidence over secondary commentary and highlighting contradictions or limitations explicitly. Cite evidence inline with exact bracketed numbers like [2], [11], [23]. Include: **Executive Summary**, **Core Evidence by Domain**, **Cross-Source Synthesis & Disagreements**, **Key Dates, Figures & Milestones** (strictly evidence-backed), and **Recommended Next Steps**. Never fabricate facts or citation numbers.`;

    const userPrompt = `User Query: ${query}\nDepth Mode: ${depth.toUpperCase()} (${succeededSources} live databases returned ${masterItems.length} unique results)\n\nLive Database Evidence:\n${evidenceBlock || "(No direct database matches — rely on Google Search grounding.)"}\n\nWrite the cited research report now.`;

    const isQuotaError = (e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e || "");
      return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
    };

    const runSynthPass = async (
      useModel: string,
      withSearchTool: boolean,
      timeoutMsPass: number,
      thinkingPass: "minimal" | "low" | "medium" | "high"
    ) => {
      usedModel = useModel;
      const reqPromise = ai.interactions.create(
        {
          model: useModel,
          input: userPrompt,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: thinkingPass,
          },
          ...(withSearchTool ? { tools: [{ type: "google_search" as const }] } : {}),
          stream: true,
          store: false,
        },
        { maxRetries: 0, timeout: timeoutMsPass }
      );
      const stream = await reqPromise;
      let groundCitations: Array<{ title: string; url: string }> = [];
      for await (const event of stream) {
        if (aborted) break;
        if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
          reportText += event.delta.text;
          writeEvent({ type: "synthesis_delta", text: event.delta.text });
        } else if (event.event_type === "interaction.completed" && event.interaction) {
          groundCitations = extractGroundingCitations(event.interaction.steps);
        }
      }
      return groundCitations;
    };

    let lastErr: unknown = null;
    let groundingDone = false;

    if (Date.now() >= groundingCooldownUntil) {
      const groundTimeout = depth === "fast" ? 10000 : depth === "deep" ? 15000 : 22000;
      try {
        const groundCitations = await runSynthPass(synthModel, true, groundTimeout, heliumThinkingLevel);
        groundingDone = true;
        const groundRaw: RawUltraItem[] = groundCitations.map((c) => ({
          title: c.title,
          url: c.url,
          snippet: `Grounded live web source verified during synthesis for "${query}".`,
          source: "Google Search",
          sourceId: "google_grounding",
          domain: "web",
          meta: ["Live Web"],
        }));
        const addedGround = registerItems(groundRaw);
        if (addedGround.length > 0) {
          succeededSources++;
          writeEvent({
            type: "source_status",
            id: "google_grounding",
            name: "Google Search Grounding",
            domain: "web",
            state: "done",
            count: addedGround.length,
            elapsedMs: Date.now() - synthStart,
          });
          writeEvent({ type: "grounding_sources", items: addedGround });
        } else {
          writeEvent({
            type: "source_status",
            id: "google_grounding",
            name: "Google Search Grounding",
            domain: "web",
            state: groundCitations.length > 0 ? "done" : "empty",
            count: groundCitations.length,
            elapsedMs: Date.now() - synthStart,
          });
        }
      } catch (err) {
        lastErr = err;
        if (isQuotaError(err)) {
          groundingCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
        writeEvent({
          type: "source_status",
          id: "google_grounding",
          name: "Google Search Grounding",
          domain: "web",
          state: "unavailable",
          count: 0,
          elapsedMs: Date.now() - synthStart,
        });
      }
    } else {
      writeEvent({
        type: "source_status",
        id: "google_grounding",
        name: "Google Search Grounding",
        domain: "web",
        state: "unavailable",
        count: 0,
        elapsedMs: 0,
      });
    }

    // Fallback cleanly to synthesis strictly over live database results already gathered
    if (!groundingDone && !reportText.trim() && !aborted && masterItems.length > 0) {
      const fbModel = depth === "fast" ? "gemini-3.5-flash-lite" : "gemini-helium";
      const fbTimeout = depth === "fast" ? 25000 : depth === "deep" ? 45000 : 60000;
      const fbThinking: "minimal" | "low" | "medium" | "high" =
        fbModel === "gemini-3.5-flash-lite" ? "minimal" : heliumThinkingLevel;

      writeEvent({ type: "synthesis_start", model: fbModel });
      try {
        await runSynthPass(fbModel, false, fbTimeout, fbThinking);
      } catch (err2) {
        lastErr = err2;
        // Final fast safety net if gemini-helium timed out or hit a transient limit with no text emitted yet
        if (!reportText.trim() && !aborted && fbModel !== "gemini-3.5-flash-lite") {
          writeEvent({ type: "synthesis_start", model: "gemini-3.5-flash-lite" });
          try {
            await runSynthPass("gemini-3.5-flash-lite", false, 30000, "minimal");
          } catch (err3) {
            lastErr = err3;
          }
        }
      }
    }

    if (!reportText.trim() && !aborted) {
      const msg = lastErr instanceof Error ? lastErr.message : "Synthesis failed.";
      reportText = `Live database sweep completed (**${masterItems.length} results** across **${succeededSources} databases**), but AI synthesis encountered an error: ${msg}`;
      writeEvent({ type: "synthesis_delta", text: reportText });
    }
  }

  writeEvent({
    type: "done",
    totalSources,
    succeededSources,
    totalItems: masterItems.length,
    elapsedMs: Date.now() - t0,
    model: usedModel,
    reportText,
  });

  clearInterval(keepalive);
  if (!res.writableEnded) res.end();
}
