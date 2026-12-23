import dns from "node:dns";
import net from "node:net";
import type { Request, Response } from "express";
import type { GoogleGenAI } from "@google/genai";

export interface GamingWikiLink {
  site: string;
  title: string;
  url: string;
  kind: "wikipedia" | "pcgamingwiki" | "fandom" | "wikigg" | "official_wiki" | "steam" | "speedrun" | "web";
  apiBase?: string;
  pageTitle?: string;
}

export interface GamingSourceStatus {
  id: string;
  name: string;
  state: "pending" | "done" | "empty" | "unavailable";
  count: number;
  elapsedMs: number;
}

export interface GamingDossier {
  detectedGame: string;
  coverImage?: string;
  releaseYear?: string;
  platforms: string[];
  developer?: string;
  publisher?: string;
  genre?: string;
  steamAppId?: number;
  steamPrice?: string;
  summary?: string;
  wikiLinks: GamingWikiLink[];
  sectionHeadings: string[];
}

export interface GamingWikiSection {
  heading: string;
  level: number;
  content: string;
}

export interface GamingWikiArticle {
  title: string;
  subtitle: string;
  wikiSite: string;
  url: string;
  summary: string;
  image?: string;
  categories: string[];
  sections: GamingWikiSection[];
  links: Array<{ title: string; url: string; apiBase?: string; pageTitle?: string }>;
  alternateWikis: GamingWikiLink[];
  totalChars: number;
}

const UA = "DDG-GamingAI/2.7 (Video Game & Wiki Encyclopedia)";

// Known flagship & genre-spanning MediaWiki/Fandom/Wiki.gg endpoints for instant high-precision wiki probing.
// For all other games (~every game ever made), dynamic slug probes (<slug>.fandom.com, <slug>.wiki.gg),
// Wikipedia, PCGamingWiki, Speedrun.com, Steam, Wikidata, and Google Search Grounding resolve them live!
const SPECIALTY_WIKI_HOSTS: Array<{ match: RegExp; site: string; apiBase: string; kind: GamingWikiLink["kind"] }> = [
  { match: /\b(minecraft|redstone|nether|ender dragon|creeper|mojang)\b/i, site: "Minecraft Wiki", apiBase: "https://minecraft.wiki/api.php", kind: "official_wiki" },
  { match: /\b(terraria|calamity|moon lord|wall of flesh|zenith)\b/i, site: "Terraria Wiki.gg", apiBase: "https://terraria.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(old school runescape|osrs|runescape)\b/i, site: "RuneScape Wiki", apiBase: "https://oldschool.runescape.wiki/api.php", kind: "official_wiki" },
  { match: /\b(pok[eé]mon|pikachu|charizard|arceus|paldea|kalos|sinnoh|hoenn|kanto|johto|unova)\b/i, site: "Bulbapedia", apiBase: "https://bulbapedia.bulbagarden.net/w/api.php", kind: "official_wiki" },
  { match: /\b(stardew valley|pelican town|junimo|ginger island)\b/i, site: "Stardew Valley Wiki", apiBase: "https://stardewvalleywiki.com/mediawiki/api.php", kind: "official_wiki" },
  { match: /\b(hollow knight|silksong|hallownest|radiance|hornet)\b/i, site: "Hollow Knight Wiki", apiBase: "https://hollowknight.wiki/api.php", kind: "official_wiki" },
  { match: /\b(skyrim|morrowind|oblivion|elder scrolls|tamriel|dovahkiin)\b/i, site: "UESP Elder Scrolls Wiki", apiBase: "https://en.uesp.net/w/api.php", kind: "official_wiki" },
  { match: /\b(factorio|nauvis|gleba|fulgora)\b/i, site: "Factorio Wiki", apiBase: "https://wiki.factorio.com/api.php", kind: "official_wiki" },
  { match: /\b(rimworld)\b/i, site: "RimWorld Wiki", apiBase: "https://rimworldwiki.com/api.php", kind: "official_wiki" },
  { match: /\b(palworld|palpagos)\b/i, site: "Palworld Wiki.gg", apiBase: "https://palworld.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(ark|survival evolved|survival ascended)\b/i, site: "ARK Wiki.gg", apiBase: "https://ark.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(destiny 2|destiny|lightfall|final shape)\b/i, site: "Destiny Wiki.gg", apiBase: "https://destiny.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(helldivers)\b/i, site: "Helldivers Wiki.gg", apiBase: "https://helldivers.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(deep rock galactic|hoxxes)\b/i, site: "Deep Rock Galactic Wiki.gg", apiBase: "https://deeprockgalactic.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(noita)\b/i, site: "Noita Wiki.gg", apiBase: "https://noita.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(fear and hunger|fear & hunger)\b/i, site: "Fear & Hunger Wiki.gg", apiBase: "https://fearandhunger.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(dead by daylight)\b/i, site: "Dead by Daylight Wiki.gg", apiBase: "https://deadbydaylight.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(warframe|tenno|duviri)\b/i, site: "Warframe Wiki", apiBase: "https://warframe.fandom.com/api.php", kind: "fandom" },
  { match: /\b(elden ring|malenia|radahn|radagon|shadow of the erdtree|lands between)\b/i, site: "Elden Ring Fandom Wiki", apiBase: "https://eldenring.fandom.com/api.php", kind: "fandom" },
  { match: /\b(dark souls|lordran|lothric|drangleic)\b/i, site: "Dark Souls Wiki", apiBase: "https://darksouls.fandom.com/api.php", kind: "fandom" },
  { match: /\b(zelda|hyrule|breath of the wild|tears of the kingdom|ocarina of time|majora)\b/i, site: "Zeldapedia / Zelda Wiki", apiBase: "https://zelda.fandom.com/api.php", kind: "fandom" },
  { match: /\b(gta|grand theft auto|san andreas|vice city|los santos)\b/i, site: "GTA Wiki", apiBase: "https://gta.fandom.com/api.php", kind: "fandom" },
  { match: /\b(roblox|blox fruits|adopt me|brookhaven)\b/i, site: "Roblox Wiki", apiBase: "https://roblox.fandom.com/api.php", kind: "fandom" },
  { match: /\b(fortnite|battle bus|tilted towers)\b/i, site: "Fortnite Wiki", apiBase: "https://fortnite.fandom.com/api.php", kind: "fandom" },
  { match: /\b(genshin|teyvat|fontaine|natlan|liyue|inazuma)\b/i, site: "Genshin Impact Wiki", apiBase: "https://genshin-impact.fandom.com/api.php", kind: "fandom" },
  { match: /\b(balatro)\b/i, site: "Balatro Wiki", apiBase: "https://balatrogame.fandom.com/api.php", kind: "fandom" },
  { match: /\b(undertale|deltarune|sans|frisk|spamton)\b/i, site: "Undertale / Deltarune Wiki", apiBase: "https://undertale.fandom.com/api.php", kind: "fandom" },
  { match: /\b(baldur'?s gate|astarion|karlach|shadowheart)\b/i, site: "Baldur's Gate Wiki", apiBase: "https://baldursgate.fandom.com/api.php", kind: "fandom" },
  { match: /\b(cyberpunk 2077|night city|phantom liberty|edgerunners)\b/i, site: "Cyberpunk Wiki", apiBase: "https://cyberpunk.fandom.com/api.php", kind: "fandom" },
  { match: /\b(fallout|vault-tec|new vegas|pip-boy)\b/i, site: "Nukapedia Fallout Wiki", apiBase: "https://fallout.fandom.com/api.php", kind: "fandom" },
  { match: /\b(red dead|arthur morgan|john marston|van der linde)\b/i, site: "Red Dead Wiki", apiBase: "https://reddead.fandom.com/api.php", kind: "fandom" },
  { match: /\b(league of legends|runeterra|summoner'?s rift)\b/i, site: "League of Legends Wiki", apiBase: "https://leagueoflegends.fandom.com/api.php", kind: "fandom" },
  { match: /\b(valorant)\b/i, site: "Valorant Wiki", apiBase: "https://valorant.fandom.com/api.php", kind: "fandom" },
  { match: /\b(overwatch)\b/i, site: "Overwatch Wiki", apiBase: "https://overwatch.fandom.com/api.php", kind: "fandom" },
  { match: /\b(witcher|geralt|ciri)\b/i, site: "Witcher Wiki", apiBase: "https://witcher.fandom.com/api.php", kind: "fandom" },
  { match: /\b(persona 3|persona 4|persona 5|megami tensei)\b/i, site: "Megami Tensei Wiki", apiBase: "https://megamitensei.fandom.com/api.php", kind: "fandom" },
  { match: /\b(mario|luigi|bowser|super mario)\b/i, site: "Super Mario Wiki", apiBase: "https://www.mariowiki.com/api.php", kind: "official_wiki" },
  { match: /\b(sonic the hedgehog|sonic|eggman|chaos emerald)\b/i, site: "Sonic News Network", apiBase: "https://sonic.fandom.com/api.php", kind: "fandom" },
  { match: /\b(subnautica|aurora|seamoth|cyclops|leviathan)\b/i, site: "Subnautica Wiki", apiBase: "https://subnautica.fandom.com/api.php", kind: "fandom" },
  { match: /\b(hades|zagreus|melinoe)\b/i, site: "Hades Wiki", apiBase: "https://hades.fandom.com/api.php", kind: "fandom" },
  { match: /\b(celeste|madeline)\b/i, site: "Celeste Wiki", apiBase: "https://celestegame.fandom.com/api.php", kind: "fandom" },
  { match: /\b(brawl stars|clash royale|clash of clans)\b/i, site: "Supercell Wiki", apiBase: "https://brawlstars.fandom.com/api.php", kind: "fandom" },
  { match: /\b(cs2|counter-strike|dota 2|apex legends|rocket league|ssbm|melee|smash bros|street fighter|tekken)\b/i, site: "Liquipedia", apiBase: "https://liquipedia.net/counterstrike/api.php", kind: "official_wiki" },
  { match: /\b(path of exile|poe|poe2|wraeclast)\b/i, site: "Path of Exile Wiki", apiBase: "https://www.poewiki.net/api.php", kind: "official_wiki" },
  { match: /\b(world of warcraft|wow|azeroth|dragonflight|war within)\b/i, site: "Warcraft Wiki.gg", apiBase: "https://warcraft.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(risk of rain|ror2|petrichor)\b/i, site: "Risk of Rain 2 Wiki.gg", apiBase: "https://riskofrain2.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(binding of isaac|tboi|isaac|mom's knife)\b/i, site: "Binding of Isaac Wiki.gg", apiBase: "https://bindingofisaacrebirth.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(vampire survivors)\b/i, site: "Vampire Survivors Wiki", apiBase: "https://vampire.survivors.wiki/api.php", kind: "official_wiki" },
  { match: /\b(monster hunter|rathalos|mh wilds|mhw|mhgu|mh rise)\b/i, site: "Monster Hunter Wiki", apiBase: "https://monsterhunterwiki.org/api.php", kind: "official_wiki" },
  { match: /\b(final fantasy|ffvii|ff7|ff14|ffxiv|eorzea|sephiroth|cloud strife)\b/i, site: "Final Fantasy Wiki", apiBase: "https://finalfantasy.fandom.com/api.php", kind: "fandom" },
  { match: /\b(resident evil|biohazard|leon kennedy|umbrella corp|re4)\b/i, site: "Resident Evil Wiki", apiBase: "https://residentevil.fandom.com/api.php", kind: "fandom" },
  { match: /\b(diablo|sanctuary|lilith|mephisto)\b/i, site: "Diablo Wiki", apiBase: "https://diablo.fandom.com/api.php", kind: "fandom" },
  { match: /\b(halo|master chief|cortana|covenant|unsc)\b/i, site: "Halopedia", apiBase: "https://www.halopedia.org/api.php", kind: "official_wiki" },
  { match: /\b(god of war|kratos|atreus|ragnarok)\b/i, site: "God of War Wiki", apiBase: "https://godofwar.fandom.com/api.php", kind: "fandom" },
  { match: /\b(sekiro|ashina|wolf)\b/i, site: "Sekiro Wiki", apiBase: "https://sekiro-shadows-die-twice.fandom.com/api.php", kind: "fandom" },
  { match: /\b(bloodborne|yharnam|kos)\b/i, site: "Bloodborne Wiki", apiBase: "https://bloodborne.fandom.com/api.php", kind: "fandom" },
  { match: /\b(slay the spire|neow|ironclad|silent|defect|watcher)\b/i, site: "Slay the Spire Wiki", apiBase: "https://slay-the-spire.fandom.com/api.php", kind: "fandom" },
  { match: /\b(honkai|star rail|penacony|amphoreus)\b/i, site: "Honkai: Star Rail Wiki", apiBase: "https://honkai-star-rail.fandom.com/api.php", kind: "fandom" },
  { match: /\b(don't starve|dont starve|klei)\b/i, site: "Don't Starve Wiki.gg", apiBase: "https://dontstarve.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(project zomboid|knox county)\b/i, site: "PZwiki", apiBase: "https://pzwiki.net/w/api.php", kind: "official_wiki" },
  { match: /\b(satisfactory|ficsit)\b/i, site: "Satisfactory Wiki.gg", apiBase: "https://satisfactory.wiki.gg/api.php", kind: "wikigg" },
  { match: /\b(valheim|ashlands|odin)\b/i, site: "Valheim Wiki", apiBase: "https://valheim.fandom.com/api.php", kind: "fandom" },
  { match: /\b(marvel rivals)\b/i, site: "Marvel Rivals Wiki", apiBase: "https://marvelrivals.fandom.com/api.php", kind: "fandom" },
  { match: /\b(kingdom come|kcd|henry of skalitz)\b/i, site: "Kingdom Come Wiki", apiBase: "https://kingdom-come-deliverance.fandom.com/api.php", kind: "fandom" },
  { match: /\b(super smash bros|ssbu|ultimate)\b/i, site: "SmashWiki", apiBase: "https://www.ssbwiki.com/api.php", kind: "official_wiki" },
];

const GAME_ALIAS_MAP: Array<[RegExp, string]> = [
  [/\btotk\b/i, "The Legend of Zelda: Tears of the Kingdom"],
  [/\bbotw\b/i, "The Legend of Zelda: Breath of the Wild"],
  [/\bmm\b(?=.*\bzelda\b)/i, "The Legend of Zelda: Majora's Mask"],
  [/\boot\b(?=.*\bzelda\b)/i, "The Legend of Zelda: Ocarina of Time"],
  [/\bbg3\b/i, "Baldur's Gate 3"],
  [/\brdr2\b/i, "Red Dead Redemption 2"],
  [/\brdr1\b/i, "Red Dead Redemption"],
  [/\b(?:gta5|gtav|gta 5)\b/i, "Grand Theft Auto V"],
  [/\b(?:gta6|gtavi|gta 6)\b/i, "Grand Theft Auto VI"],
  [/\b(?:gta4|gtaiv|gta 4)\b/i, "Grand Theft Auto IV"],
  [/\bcp2077\b/i, "Cyberpunk 2077"],
  [/\bsote\b/i, "Elden Ring: Shadow of the Erdtree"],
  [/\bosrs\b/i, "Old School RuneScape"],
  [/\brs3\b/i, "RuneScape"],
  [/\bff14|ffxiv\b/i, "Final Fantasy XIV"],
  [/\bff7r\b/i, "Final Fantasy VII Rebirth"],
  [/\bff7\b/i, "Final Fantasy VII"],
  [/\bdmc5\b/i, "Devil May Cry 5"],
  [/\bre4\b/i, "Resident Evil 4"],
  [/\bre2\b/i, "Resident Evil 2"],
  [/\bmh\s*wilds\b/i, "Monster Hunter Wilds"],
  [/\bmhw\b/i, "Monster Hunter: World"],
  [/\bpoe2\b/i, "Path of Exile 2"],
  [/\bkcd2\b/i, "Kingdom Come: Deliverance II"],
  [/\bkcd\b/i, "Kingdom Come: Deliverance"],
  [/\bsm64\b/i, "Super Mario 64"],
  [/\bssbu\b/i, "Super Smash Bros. Ultimate"],
  [/\bssbm\b/i, "Super Smash Bros. Melee"],
  [/\bcs2\b/i, "Counter-Strike 2"],
  [/\btf2\b/i, "Team Fortress 2"],
  [/\bdrg\b/i, "Deep Rock Galactic"],
  [/\bror2\b/i, "Risk of Rain 2"],
  [/\bmk8\b/i, "Mario Kart 8 Deluxe"],
  [/\btboi\b/i, "The Binding of Isaac: Rebirth"],
  [/\bd2r\b/i, "Diablo II: Resurrected"],
  [/\bac6\b/i, "Armored Core VI: Fires of Rubicon"],
  [/\bp5r\b/i, "Persona 5 Royal"],
  [/\bhk\b(?=.*(?:charm|boss|nail|hollow|knight|pantheon|geo|radiance|grimm))/i, "Hollow Knight"],
  [/\ber\b(?=.*(?:build|boss|rune|incantation|talisman|elden|malenia|radahn|ash))/i, "Elden Ring"],
];

async function fetchJsonWithTimeout<T = unknown>(url: string, timeoutMs = 4200): Promise<T | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ac.signal,
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
      },
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 6000): Promise<{ text: string; finalUrl: string; contentType: string } | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ac.signal,
      redirect: "follow",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      },
    });
    if (!r.ok) return null;
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    const raw = await r.text();
    return { text: raw.slice(0, 650000), finalUrl: r.url || url, contentType: ct };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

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
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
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

let gamingGroundingCooldownUntil = 0;

function expandGameAliases(text: string): string {
  for (const [rx, fullName] of GAME_ALIAS_MAP) {
    if (rx.test(text)) return fullName;
  }
  return "";
}

export function extractProbableGameTitle(raw: string): string {
  const input = String(raw || "").trim();
  if (!input) return "";
  const aliasMatch = expandGameAliases(input);
  if (aliasMatch) return aliasMatch;

  // Check explicit "in <Game Name>" / "for <Game Name>" / "from <Game Name>" trailing pattern
  const trailingGame = input.match(/\b(?:in|for|from|about)\s+([A-Z0-9][A-Za-z0-9:'’\-&\s]{2,42}?)(?:[?!.]|$)/);
  if (trailingGame && !/\b(?:the game|this game|game|phase|second phase|act \d|chapter \d|mode)\b/i.test(trailingGame[1])) {
    const cleanTrail = trailingGame[1].trim();
    const trailAlias = expandGameAliases(cleanTrail);
    if (trailAlias) return trailAlias;
    if (cleanTrail.length >= 3) return cleanTrail;
  }

  let s = input
    .replace(/^(?:what(?:'s| is)|who(?:'s| is)|how (?:do (?:you|i)|to)|where (?:do (?:you|i)|to|is)|when (?:do (?:you|i)|did|was)|why (?:is|does)|can (?:you|i)|which)\s+/i, "")
    .replace(/^(?:full\s+)?(?:wiki|fandom|walkthrough|lore|story|guide|tips|secrets|builds?|best\s+build|tier\s+list|bosses|all\s+bosses|controls|mods|ending|achievements|cheats|how\s+to\s+beat|how\s+do\s+i\s+beat|how\s+to\s+unlock|where\s+to\s+find|explain|tell\s+me\s+about|what\s+is|weakness(?:es)?|counter(?:s)?|recipe|crafting|stats?|frame\s+data)\s+(?:of|for|in|on|about|to)?\s*/i, "")
    .replace(/\s+(?:best|top|all|full|complete|how\s+to|where\s+to|charms?|talismans?|rings?|boss(?:es)?|weapons?|items?|armor|builds?|loadouts?|walkthrough|wiki|fandom|guide|lore|story|ending|achievements?|trophies|secrets?|speedrun|tier\s+list|tips|tricks|cheats?|mods?|dlc|patch(?:es)?|controls?|mechanics?|recipes?|crafting|weakness(?:es)?|enchantments?|breeding|combos?)\b.*$/i, "")
    .replace(/[?!.]+$/, "")
    .trim();
  return expandGameAliases(s) || s || input;
}

function extractSpecificWikiSubject(rawPrompt: string, detectedGame: string): string {
  let s = String(rawPrompt || "").trim();
  if (!s) return "";
  if (detectedGame) {
    const escaped = detectedGame.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(escaped, "gi"), " ");
  }
  s = s
    .replace(/\b(?:how to (?:beat|unlock|get|find|craft|breed|defeat|reach|do)|what(?:'s| is) the (?:best|fastest|strongest)|where (?:to find|is)|who is|why is|compare|versus|vs\.?|in|for|from|on|with|and|the|a|an|my|its|their|most|top|all|guide|wiki|walkthrough|video game|game)\b/gi, " ")
    .replace(/[?!.,'":;()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length < 3) return "";
  return s.split(/\s+/).slice(0, 5).join(" ");
}

function inferGameFromHistory(
  rawPrompt: string,
  gameHint: string,
  activeGame: string,
  history: Array<{ role?: string; text?: string }>
): string {
  // 1. Explicit button/starter hint always wins if provided
  const hintAlias = gameHint ? expandGameAliases(gameHint) || gameHint.trim() : "";
  if (hintAlias) return hintAlias;

  // 2. If the new prompt itself explicitly names a game alias, specialty franchise, or "in/for <Title>", switch cleanly to it
  const directAlias = expandGameAliases(rawPrompt);
  if (directAlias) return directAlias;

  const trailingGame = rawPrompt.match(/\b(?:in|for|from|about)\s+([A-Z0-9][A-Za-z0-9:'’\-&\s]{2,42}?)(?:[?!.]|$)/);
  if (trailingGame && !/\b(?:the game|this game|that game|game|phase|second phase|act \d|chapter \d|mode|it|this|that)\b/i.test(trailingGame[1])) {
    const cleanTrail = trailingGame[1].trim();
    return expandGameAliases(cleanTrail) || cleanTrail;
  }

  for (const spec of SPECIALTY_WIKI_HOSTS) {
    if (spec.match.test(rawPrompt)) {
      return extractProbableGameTitle(rawPrompt);
    }
  }

  // 3. Follow-up continuity using activeGame or recent conversation history
  const looksLikeFollowUp =
    !activeGame
      ? rawPrompt.split(/\s+/).length <= 10
      : rawPrompt.split(/\s+/).length <= 12 ||
        /\b(it|its|this|that|they|them|their|her|his|phase|boss|build|weapon|item|recipe|weakness|next|after|more|better|patch|same game)\b/i.test(rawPrompt);

  if (looksLikeFollowUp) {
    if (activeGame.trim()) return expandGameAliases(activeGame) || activeGame.trim();
    if (Array.isArray(history) && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const hTxt = String(history[i]?.text || "");
        if (!hTxt) continue;
        const resolvedLine = hTxt.match(/^Resolved Active Game:\s*([^\n]+)/m);
        if (resolvedLine?.[1]) return resolvedLine[1].trim();
        const aliasH = expandGameAliases(hTxt);
        if (aliasH) return aliasH;
        const titleMatch = hTxt.match(/^###\s+🎮\s+([^\n]+)/m);
        if (titleMatch?.[1]) return titleMatch[1].trim();
        if (history[i]?.role === "user") {
          const histGame = extractProbableGameTitle(hTxt);
          if (histGame && histGame.length >= 3 && !/^(what|how|why|who|where|which|can|is)\b/i.test(histGame)) {
            return histGame;
          }
        }
      }
    }
  }

  return extractProbableGameTitle(rawPrompt) || activeGame.trim();
}

function classifyGamingQuestion(prompt: string, focus: string): {
  isComplex: boolean;
  reasonHint: string;
  needsSearch: boolean;
} {
  const q = prompt.toLowerCase();
  const isBuildOrMath = /\b(build|loadout|dps|damage|scaling|frame|breakpoint|stat|talismans?|charms?|perks?|skill tree|calc|multiplier|drop rate|chance|odds|breeding|recipe|craft|optimal|best|meta|tier)\b/i.test(q);
  const isBossOrMechanics = /\b(boss|phase|weakness|parry|dodge|hitbox|counter|strategy|beat|cheese|honour mode|hardest|glitch|skip|speedrun|route)\b/i.test(q);
  const isLoreOrCompare = /\b(lore|timeline|ending|why did|connected|canon|compare|vs\.?|versus|difference|worth it|should i)\b/i.test(q);
  const isPatchOrRecent = /\b(patch|update|nerf|buff|2024|2025|2026|latest|current|season|dlc|release|price|pc reqs|fps)\b/i.test(q);
  const wordCount = prompt.split(/\s+/).filter(Boolean).length;

  const isComplex =
    isBuildOrMath ||
    isBossOrMechanics ||
    isLoreOrCompare ||
    focus === "builds" ||
    focus === "walkthrough" ||
    focus === "secrets" ||
    wordCount >= 11;

  const reasonHint = isBuildOrMath
    ? "build math, stats & optimal synergies"
    : isBossOrMechanics
    ? "boss mechanics, counters & exact unlock steps"
    : isLoreOrCompare
    ? "canon lore, timeline & deep comparison"
    : "cross-wiki fact & patch verification";

  return {
    isComplex,
    reasonHint,
    needsSearch: true,
  };
}

function gameSlugVariants(gameTitle: string): string[] {
  const clean = gameTitle
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9\s:-]/g, " ")
    .trim();
  const base = clean.split(":")[0]?.trim() || clean;
  const words = base.split(/\s+/).filter(Boolean);
  const compact = words.join("");
  const hyphen = words.join("-");
  const noThe = words[0] === "the" ? words.slice(1).join("") : compact;
  const out = new Set<string>();
  for (const s of [compact, hyphen, noThe]) {
    if (s && s.length >= 3 && s.length <= 36) out.add(s);
  }
  return Array.from(out).slice(0, 3);
}

interface WikiSearchHit {
  title: string;
  pageid?: number;
  snippet?: string;
}

interface MediaWikiFullResult {
  title: string;
  url: string;
  wikiSite: string;
  apiBase: string;
  kind: GamingWikiLink["kind"];
  extract: string;
  image?: string;
  categories: string[];
  sections: GamingWikiSection[];
  links: Array<{ title: string; url: string; apiBase: string; pageTitle: string }>;
}

function splitMediaWikiPlainExtract(fullTitle: string, rawExtract: string): { summary: string; sections: GamingWikiSection[] } {
  const text = String(rawExtract || "").replace(/\r\n/g, "\n").trim();
  if (!text) return { summary: "", sections: [] };
  const lines = text.split("\n");
  const sections: GamingWikiSection[] = [];
  let curHeading = "Overview";
  let curLevel = 2;
  let buf: string[] = [];

  const flush = () => {
    const body = buf.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (body) {
      sections.push({ heading: curHeading, level: curLevel, content: body });
    }
    buf = [];
  };

  for (const line of lines) {
    const headingMatch = line.match(/^(=+)\s*(.+?)\s*\1\s*$/);
    if (headingMatch) {
      flush();
      curLevel = Math.min(4, Math.max(2, headingMatch[1].length));
      curHeading = headingMatch[2].trim();
    } else {
      buf.push(line);
    }
  }
  flush();

  const summary =
    sections[0]?.heading === "Overview"
      ? sections[0].content.split("\n")[0]?.slice(0, 420) || `${fullTitle} wiki article.`
      : (sections[0]?.content.slice(0, 420) || `${fullTitle} wiki article.`);

  return { summary, sections };
}

async function queryMediaWikiFull(
  apiBase: string,
  wikiSite: string,
  kind: GamingWikiLink["kind"],
  queryOrTitle: string,
  exactTitle = false
): Promise<MediaWikiFullResult | null> {
  try {
    let resolvedTitle = queryOrTitle.trim();
    if (!resolvedTitle) return null;

    if (!exactTitle) {
      const searchUrl = `${apiBase}?action=query&list=search&srsearch=${encodeURIComponent(resolvedTitle)}&srlimit=5&format=json&origin=*`;
      const sr = await fetchJsonWithTimeout<{ query?: { search?: WikiSearchHit[] } }>(searchUrl, 4000);
      const hits = sr?.query?.search || [];
      if (hits.length) {
        const cleanReq = resolvedTitle.replace(/\s+video game$/i, "").trim().toLowerCase();
        const seqMatch = cleanReq.match(/\b(\d+|ii|iii|iv|v|vi|vii|viii)\s*$/i);
        const scored = hits.map((h, i) => {
          const tl = h.title.toLowerCase();
          const tlBase = tl.replace(/\s*\([^)]*\)\s*$/, "").trim();
          let score = Math.max(0, 10 - i * 2);
          if (tlBase === cleanReq) score += 100;
          else if (tlBase.startsWith(cleanReq)) score += 35;
          if (seqMatch) {
            const num = seqMatch[1].toLowerCase();
            if (new RegExp(`\\b${num}\\b`, "i").test(tlBase)) score += 60;
            else score -= 50;
          }
          if (/\((?:video game|game|\d{4} video game)\)/i.test(tl)) score += 25;
          return { h, score };
        });
        scored.sort((a, b) => b.score - a.score);
        resolvedTitle = scored[0].h.title;
      } else {
        const osUrl = `${apiBase}?action=opensearch&search=${encodeURIComponent(resolvedTitle)}&limit=5&namespace=0&format=json`;
        const os = await fetchJsonWithTimeout<[string, string[], string[], string[]]>(osUrl, 3600);
        if (os && Array.isArray(os[1]) && os[1][0]) {
          resolvedTitle = os[1][0];
        } else {
          return null;
        }
      }
    }

    const qUrl =
      `${apiBase}?action=query&prop=extracts|info|pageimages|categories|links` +
      `&explaintext=1&exsectionformat=wiki&inprop=url&pithumbsize=640&cllimit=20&pllimit=30&redirects=1` +
      `&titles=${encodeURIComponent(resolvedTitle)}&format=json&origin=*`;
    const data = await fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            missing?: boolean;
            title?: string;
            fullurl?: string;
            extract?: string;
            thumbnail?: { source?: string };
            categories?: Array<{ title?: string }>;
            links?: Array<{ ns?: number; title?: string }>;
          }
        >;
      };
    }>(qUrl, 5000);

    const pages = data?.query?.pages;
    if (!pages) return null;
    const page = Object.values(pages)[0];
    if (!page || page.missing || (!page.extract && !page.fullurl)) return null;

    const finalTitle = page.title || resolvedTitle;
    let extractText = String(page.extract || "").trim();

    // Some MediaWiki installs disable TextExtracts or return short text; fall back to action=parse&prop=text
    if (extractText.length < 180) {
      const parseUrl = `${apiBase}?action=parse&page=${encodeURIComponent(finalTitle)}&prop=text|sections|categories|links&redirects=1&format=json&origin=*`;
      const parsed = await fetchJsonWithTimeout<{
        parse?: {
          title?: string;
          text?: { "*"?: string };
        };
      }>(parseUrl, 4500);
      const html = parsed?.parse?.text?.["*"];
      if (html) {
        extractText = htmlToWikiPlainSections(html);
      }
    }

    if (!extractText) return null;

    const { sections } = splitMediaWikiPlainExtract(finalTitle, extractText);
    const originUrl = new URL(apiBase);
    const pageUrl = page.fullurl || `${originUrl.origin}/wiki/${encodeURIComponent(finalTitle.replace(/\s+/g, "_"))}`;
    const categories = (page.categories || [])
      .map((c) => String(c.title || "").replace(/^Category:/i, "").trim())
      .filter((c) => c && !/articles with|cs1|pages using|short description|wikidata/i.test(c))
      .slice(0, 14);

    const links = (page.links || [])
      .filter((l) => (l.ns === undefined || l.ns === 0) && l.title)
      .slice(0, 24)
      .map((l) => ({
        title: String(l.title),
        url: `${originUrl.origin}/wiki/${encodeURIComponent(String(l.title).replace(/\s+/g, "_"))}`,
        apiBase,
        pageTitle: String(l.title),
      }));

    return {
      title: finalTitle,
      url: pageUrl,
      wikiSite,
      apiBase,
      kind,
      extract: extractText.slice(0, 85000),
      image: page.thumbnail?.source,
      categories,
      sections: sections.length ? sections : [{ heading: "Overview", level: 2, content: extractText.slice(0, 60000) }],
      links,
    };
  } catch {
    return null;
  }
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(parseInt(code, 10) || 32));
}

function htmlToWikiPlainSections(rawHtml: string): string {
  let html = String(rawHtml || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<sup\b[^>]*class=["'][^"']*reference[^"']*["'][^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<span\b[^>]*class=["'][^"']*mw-editsection[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, "")
    .replace(/<(h[1-4])[^>]*>([\s\S]*?)<\/\1>/gi, (_m, tag: string, inner: string) => {
      const lvl = parseInt(tag.slice(1), 10) || 2;
      const eq = "=".repeat(Math.min(4, Math.max(2, lvl)));
      const clean = decodeHtmlEntities(inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      return clean ? `\n\n${eq} ${clean} ${eq}\n` : "\n";
    })
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<tr[^>]*>/gi, "\n")
    .replace(/<(t[dh])[^>]*>/gi, " | ")
    .replace(/<(p|div|blockquote|br)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  html = decodeHtmlEntities(html)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0 && !/^(?:v\s*•\s*t\s*•\s*e|edit|hide|show|advertisement)$/i.test(l))
    .join("\n");
  return html.slice(0, 80000);
}

async function detectGameWikisForTitle(gameTitle: string, fullPrompt: string): Promise<GamingWikiLink[]> {
  const combined = `${gameTitle} ${fullPrompt}`;
  const candidates: Array<{ site: string; apiBase: string; kind: GamingWikiLink["kind"]; searchTerm: string }> = [];
  const seenApi = new Set<string>();

  for (const spec of SPECIALTY_WIKI_HOSTS) {
    if (spec.match.test(combined) && !seenApi.has(spec.apiBase)) {
      seenApi.add(spec.apiBase);
      candidates.push({ site: spec.site, apiBase: spec.apiBase, kind: spec.kind, searchTerm: gameTitle });
    }
  }

  for (const slug of gameSlugVariants(gameTitle)) {
    const fandomApi = `https://${slug}.fandom.com/api.php`;
    if (!seenApi.has(fandomApi)) {
      seenApi.add(fandomApi);
      candidates.push({ site: `${slug}.fandom.com`, apiBase: fandomApi, kind: "fandom", searchTerm: gameTitle });
    }
    const wikiggApi = `https://${slug}.wiki.gg/api.php`;
    if (!seenApi.has(wikiggApi)) {
      seenApi.add(wikiggApi);
      candidates.push({ site: `${slug}.wiki.gg`, apiBase: wikiggApi, kind: "wikigg", searchTerm: gameTitle });
    }
  }

  const probes = await Promise.allSettled(
    candidates.slice(0, 6).map(async (c) => {
      const url = `${c.apiBase}?action=opensearch&search=${encodeURIComponent(c.searchTerm)}&limit=3&namespace=0&format=json`;
      const res = await fetchJsonWithTimeout<[string, string[], string[], string[]]>(url, 2800);
      if (res && Array.isArray(res[1]) && res[1][0] && Array.isArray(res[3]) && res[3][0]) {
        return {
          site: c.site,
          title: `${c.site}: ${res[1][0]}`,
          url: res[3][0],
          kind: c.kind,
          apiBase: c.apiBase,
          pageTitle: res[1][0],
        } as GamingWikiLink;
      }
      return null;
    })
  );

  const out: GamingWikiLink[] = [];
  for (const p of probes) {
    if (p.status === "fulfilled" && p.value) out.push(p.value);
  }
  return out;
}

interface SweepResult {
  dossier: GamingDossier;
  sources: GamingSourceStatus[];
  contextPrompt: string;
}

async function runLiveGamingSweep(
  rawPrompt: string,
  gameHint: string,
  activeGame: string,
  history: Array<{ role?: string; text?: string }>,
  onProgress?: (sources: GamingSourceStatus[], dossier?: GamingDossier) => void
): Promise<SweepResult> {
  const detectedQuery =
    inferGameFromHistory(rawPrompt, gameHint, activeGame, history) || extractProbableGameTitle(rawPrompt) || rawPrompt.trim();
  const specificSubject = extractSpecificWikiSubject(rawPrompt, detectedQuery);

  const statuses: GamingSourceStatus[] = [
    { id: "wikipedia", name: "Wikipedia Games", state: "pending", count: 0, elapsedMs: 0 },
    { id: "steam", name: "Steam Catalog", state: "pending", count: 0, elapsedMs: 0 },
    { id: "pcgamingwiki", name: "PCGamingWiki", state: "pending", count: 0, elapsedMs: 0 },
    { id: "speedrun", name: "Speedrun.com", state: "pending", count: 0, elapsedMs: 0 },
    { id: "wikidata", name: "Wikidata Entities", state: "pending", count: 0, elapsedMs: 0 },
    { id: "gamewikis", name: "Fandom / Wiki.gg / Community", state: "pending", count: 0, elapsedMs: 0 },
    { id: "googlesearch", name: "Google Search Live Wikis", state: "pending", count: 0, elapsedMs: 0 },
  ];
  const mark = (id: string, state: GamingSourceStatus["state"], count: number, t0: number) => {
    const item = statuses.find((s) => s.id === id);
    if (item) {
      item.state = state;
      item.count = count;
      item.elapsedMs = Math.max(1, Date.now() - t0);
    }
    onProgress?.(statuses.map((s) => ({ ...s })));
  };

  const t0 = Date.now();
  const wikiLinks: GamingWikiLink[] = [];
  const platformsSet = new Set<string>();
  let detectedGame = detectedQuery;
  let coverImage: string | undefined;
  let releaseYear: string | undefined;
  let developer: string | undefined;
  let publisher: string | undefined;
  let genre: string | undefined;
  let steamAppId: number | undefined;
  let steamPrice: string | undefined;
  let summaryText = "";
  let wikiExtractForAi = "";
  let pcgwExtractForAi = "";
  let sectionHeadings: string[] = [];

  const [wikiRes, steamRes, pcgwRes, speedrunRes, wikidataRes, gameWikisRes] = await Promise.allSettled([
    // 1. Wikipedia (preferring video game article)
    (async () => {
      const t = Date.now();
      let mw = await queryMediaWikiFull("https://en.wikipedia.org/w/api.php", "Wikipedia", "wikipedia", `${detectedQuery} video game`, false);
      if (!mw || !/video game|game|franchise|character|series|developer|arcade/i.test(`${mw.title} ${mw.extract.slice(0, 600)}`)) {
        const direct = await queryMediaWikiFull("https://en.wikipedia.org/w/api.php", "Wikipedia", "wikipedia", detectedQuery, false);
        if (direct && (!mw || direct.extract.length > mw.extract.length)) mw = direct;
      }
      if (mw) {
        mark("wikipedia", "done", 1, t);
        return mw;
      }
      mark("wikipedia", "empty", 0, t);
      return null;
    })(),

    // 2. Steam Store Catalog
    (async () => {
      const t = Date.now();
      const data = await fetchJsonWithTimeout<{
        items?: Array<{
          id?: number;
          name?: string;
          tiny_image?: string;
          price?: { final_formatted?: string };
          platforms?: { windows?: boolean; mac?: boolean; linux?: boolean };
        }>;
      }>(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(detectedQuery)}&l=english&cc=US`, 3800);
      const item = data?.items?.[0];
      if (item?.id) {
        mark("steam", "done", data?.items?.length || 1, t);
        return item;
      }
      mark("steam", "empty", 0, t);
      return null;
    })(),

    // 3. PCGamingWiki
    (async () => {
      const t = Date.now();
      const mw = await queryMediaWikiFull("https://www.pcgamingwiki.com/w/api.php", "PCGamingWiki", "pcgamingwiki", detectedQuery, false);
      if (mw) {
        mark("pcgamingwiki", "done", 1, t);
        return mw;
      }
      mark("pcgamingwiki", "empty", 0, t);
      return null;
    })(),

    // 4. Speedrun.com
    (async () => {
      const t = Date.now();
      const data = await fetchJsonWithTimeout<{
        data?: Array<{
          id?: string;
          names?: { international?: string };
          released?: number;
          weblink?: string;
          assets?: { "cover-medium"?: { uri?: string } };
        }>;
      }>(`https://www.speedrun.com/api/v1/games?name=${encodeURIComponent(detectedQuery)}&max=3`, 3800);
      const g = data?.data?.[0];
      if (g?.names?.international) {
        mark("speedrun", "done", data?.data?.length || 1, t);
        return g;
      }
      mark("speedrun", "empty", 0, t);
      return null;
    })(),

    // 5. Wikidata entity metadata
    (async () => {
      const t = Date.now();
      const sr = await fetchJsonWithTimeout<{
        search?: Array<{ id?: string; label?: string; description?: string }>;
      }>(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(detectedQuery)}&language=en&limit=6&format=json`,
        3800
      );
      const hit =
        (sr?.search || []).find((x) => /video game|game|franchise|action|rpg|adventure|shooter|platformer/i.test(x.description || "")) ||
        sr?.search?.[0];
      if (hit?.label) {
        mark("wikidata", "done", 1, t);
        return hit;
      }
      mark("wikidata", "empty", 0, t);
      return null;
    })(),

    // 6. Dedicated Game Wikis (Fandom / Wiki.gg / Official Wikis)
    (async () => {
      const t = Date.now();
      const found = await detectGameWikisForTitle(detectedQuery, rawPrompt);
      mark("gamewikis", found.length ? "done" : "empty", found.length, t);
      return found;
    })(),
  ]);

  let steamDevelopers = "";
  let steamPublishers = "";
  let steamGenres = "";
  let steamRelease = "";
  let steamSummary = "";
  let speedrunWrNote = "";

  if (wikiRes.status === "fulfilled" && wikiRes.value) {
    const w = wikiRes.value;
    detectedGame = w.title.replace(/\s*\([^)]*video game[^)]*\)$/i, "").trim() || w.title;
    if (w.image) coverImage = w.image;
    summaryText = w.sections[0]?.content.slice(0, 380) || w.extract.slice(0, 380);
    sectionHeadings = w.sections.map((s) => s.heading).filter(Boolean).slice(0, 18);
    wikiExtractForAi = w.extract.slice(0, 6200);
    wikiLinks.push({
      site: "Wikipedia",
      title: `Wikipedia: ${w.title}`,
      url: w.url,
      kind: "wikipedia",
      apiBase: w.apiBase,
      pageTitle: w.title,
    });
  }

  if (steamRes.status === "fulfilled" && steamRes.value) {
    const s = steamRes.value;
    if (!summaryText && s.name) detectedGame = s.name;
    if (!coverImage && s.tiny_image) coverImage = s.tiny_image;
    if (s.id) {
      steamAppId = s.id;
      wikiLinks.push({
        site: "Steam Store",
        title: `Steam: ${s.name || detectedGame}`,
        url: `https://store.steampowered.com/app/${s.id}/`,
        kind: "steam",
      });
    }
    if (s.price?.final_formatted) steamPrice = s.price.final_formatted;
    if (s.platforms?.windows) platformsSet.add("Windows PC");
    if (s.platforms?.mac) platformsSet.add("macOS");
    if (s.platforms?.linux) platformsSet.add("Linux / SteamOS");
  }

  if (pcgwRes.status === "fulfilled" && pcgwRes.value) {
    const p = pcgwRes.value;
    pcgwExtractForAi = p.extract.slice(0, 2600);
    wikiLinks.push({
      site: "PCGamingWiki",
      title: `PCGamingWiki: ${p.title}`,
      url: p.url,
      kind: "pcgamingwiki",
      apiBase: p.apiBase,
      pageTitle: p.title,
    });
  }

  const speedrunGameId =
    speedrunRes.status === "fulfilled" && speedrunRes.value?.id ? speedrunRes.value.id : undefined;

  if (speedrunRes.status === "fulfilled" && speedrunRes.value) {
    const sr = speedrunRes.value;
    if (sr.released && !releaseYear) releaseYear = String(sr.released);
    if (!coverImage && sr.assets?.["cover-medium"]?.uri) coverImage = sr.assets["cover-medium"].uri;
    if (sr.weblink) {
      wikiLinks.push({
        site: "Speedrun.com",
        title: `Speedrun.com: ${sr.names?.international || detectedGame}`,
        url: sr.weblink,
        kind: "speedrun",
      });
    }
  }

  if (wikidataRes.status === "fulfilled" && wikidataRes.value?.description) {
    const desc = wikidataRes.value.description;
    const yr = desc.match(/\b(19\d{2}|20[0-2]\d)\b/);
    if (yr && !releaseYear) releaseYear = yr[1];
    if (!genre) genre = desc;
  }

  if (gameWikisRes.status === "fulfilled" && Array.isArray(gameWikisRes.value)) {
    for (const gw of gameWikisRes.value) {
      wikiLinks.push(gw);
    }
  }

  // Deep parallel enrichment:
  // (a) Dedicated game wiki sub-pages for the EXACT topic/boss/item asked + main game hub
  // (b) Steam appdetails metadata (developer, publisher, release date, genres)
  // (c) Speedrun.com top category world-record lookup when speedrun entry exists
  const primaryDedicated = wikiLinks.find((l) => l.apiBase && l.kind !== "wikipedia" && l.kind !== "pcgamingwiki");
  const topicTerm = specificSubject && specificSubject.length >= 3 ? specificSubject : detectedGame;

  const [dedicatedTopicRes, dedicatedMainRes, steamDetailsRes, srWrRes] = await Promise.allSettled([
    primaryDedicated?.apiBase
      ? queryMediaWikiFull(primaryDedicated.apiBase, primaryDedicated.site, primaryDedicated.kind, topicTerm, false)
      : Promise.resolve(null),
    primaryDedicated?.apiBase && topicTerm.toLowerCase() !== detectedGame.toLowerCase()
      ? queryMediaWikiFull(primaryDedicated.apiBase, primaryDedicated.site, primaryDedicated.kind, detectedGame, false)
      : Promise.resolve(null),
    steamAppId
      ? fetchJsonWithTimeout<Record<string, { success?: boolean; data?: { developers?: string[]; publishers?: string[]; genres?: Array<{ description?: string }>; release_date?: { date?: string }; short_description?: string } }>>(
          `https://store.steampowered.com/api/appdetails?appids=${steamAppId}&l=english`,
          2800
        )
      : Promise.resolve(null),
    speedrunGameId && /\b(speedrun|wr|world record|any%|glitch|skip|fastest|pb)\b/i.test(rawPrompt)
      ? fetchJsonWithTimeout<{
          data?: Array<{
            category?: { data?: { name?: string } };
            runs?: Array<{ run?: { times?: { primary_t?: number }; weblink?: string }; players?: { data?: Array<{ names?: { international?: string } }> } }>;
          }>;
        }>(`https://www.speedrun.com/api/v1/games/${speedrunGameId}/records?top=1&embed=category,players`, 2800)
      : Promise.resolve(null),
  ]);

  const dedicatedChunks: string[] = [];
  if (dedicatedTopicRes.status === "fulfilled" && dedicatedTopicRes.value) {
    const dw = dedicatedTopicRes.value;
    dedicatedChunks.push(`Sub-Page (${dw.wikiSite} — ${dw.title}):\n${dw.extract.slice(0, 4800)}`);
    if (!summaryText) summaryText = dw.sections[0]?.content.slice(0, 380) || "";
    if (!sectionHeadings.length) sectionHeadings = dw.sections.map((s) => s.heading).slice(0, 16);
    if (dw.url && !wikiLinks.some((w) => w.url === dw.url)) {
      wikiLinks.unshift({
        site: `${primaryDedicated?.site || dw.wikiSite} (${dw.title})`,
        title: `${dw.wikiSite}: ${dw.title}`,
        url: dw.url,
        kind: primaryDedicated?.kind || "official_wiki",
        apiBase: dw.apiBase,
        pageTitle: dw.title,
      });
    }
  }
  if (dedicatedMainRes.status === "fulfilled" && dedicatedMainRes.value) {
    const dwMain = dedicatedMainRes.value;
    if (dedicatedTopicRes.status !== "fulfilled" || dedicatedTopicRes.value?.title !== dwMain.title) {
      dedicatedChunks.push(`Main Game Page (${dwMain.wikiSite} — ${dwMain.title}):\n${dwMain.extract.slice(0, 2600)}`);
    }
  }

  if (steamDetailsRes.status === "fulfilled" && steamDetailsRes.value && steamAppId) {
    const appData = steamDetailsRes.value[String(steamAppId)]?.data;
    if (appData) {
      if (appData.developers?.length) {
        steamDevelopers = appData.developers.join(", ");
        developer = steamDevelopers;
      }
      if (appData.publishers?.length) {
        steamPublishers = appData.publishers.join(", ");
        publisher = steamPublishers;
      }
      if (appData.genres?.length) {
        steamGenres = appData.genres.map((g) => g.description).filter(Boolean).join(", ");
        if (!genre) genre = steamGenres;
      }
      if (appData.release_date?.date) {
        steamRelease = appData.release_date.date;
        const yr = steamRelease.match(/\b(19\d{2}|20[0-2]\d)\b/);
        if (yr && !releaseYear) releaseYear = yr[1];
      }
      if (appData.short_description) steamSummary = appData.short_description;
    }
  }

  if (srWrRes.status === "fulfilled" && srWrRes.value?.data?.length) {
    const lines: string[] = [];
    for (const board of srWrRes.value.data.slice(0, 3)) {
      const cat = board.category?.data?.name || "Main";
      const top = board.runs?.[0];
      const sec = top?.run?.times?.primary_t;
      if (typeof sec === "number") {
        const mins = Math.floor(sec / 60);
        const rem = (sec % 60).toFixed(2).padStart(5, "0");
        const runner = top?.players?.data?.[0]?.names?.international || "Top Runner";
        lines.push(`${cat}: ${mins}m ${rem}s by ${runner}`);
      }
    }
    if (lines.length) speedrunWrNote = lines.join(" | ");
  }

  const dossier: GamingDossier = {
    detectedGame,
    coverImage,
    releaseYear,
    platforms: Array.from(platformsSet),
    developer,
    publisher,
    genre,
    steamAppId,
    steamPrice,
    summary: summaryText || steamSummary,
    wikiLinks,
    sectionHeadings,
  };

  const contextParts: string[] = [];
  if (dedicatedChunks.length) contextParts.push(`[${primaryDedicated?.site || "Game Wiki"} Deep Pages]\n${dedicatedChunks.join("\n\n")}`);
  if (wikiExtractForAi) contextParts.push(`[Wikipedia Game Article]\n${wikiExtractForAi}`);
  if (pcgwExtractForAi) contextParts.push(`[PCGamingWiki Specs & Notes]\n${pcgwExtractForAi}`);
  if (steamAppId) {
    contextParts.push(
      `[Steam Store Details] AppID ${steamAppId}${steamPrice ? ` (${steamPrice})` : ""}` +
        `${steamRelease ? ` · Released: ${steamRelease}` : ""}` +
        `${steamDevelopers ? ` · Dev: ${steamDevelopers}` : ""}` +
        `${steamGenres ? ` · Genres: ${steamGenres}` : ""}` +
        ` · Platforms: ${Array.from(platformsSet).join(", ") || "PC"}` +
        `${steamSummary ? `\nSummary: ${steamSummary}` : ""}`
    );
  }
  if (speedrunWrNote) contextParts.push(`[Speedrun.com Live Records]\n${speedrunWrNote}`);
  if (releaseYear || genre) contextParts.push(`[Entity Info] ${detectedGame}${releaseYear ? ` (${releaseYear})` : ""}${genre ? ` — ${genre}` : ""}`);

  void t0;
  return {
    dossier,
    sources: statuses,
    contextPrompt: contextParts.join("\n\n---\n\n"),
  };
}

function extractTextFromInteraction(interaction: { steps?: Array<{ type?: string; content?: unknown }> } | undefined): string {
  const steps = interaction?.steps;
  if (!Array.isArray(steps)) return "";
  const chunks: string[] = [];
  for (const step of steps) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<{ type?: string; text?: string }>) {
      if (block?.type === "text" && typeof block.text === "string") {
        chunks.push(block.text);
      }
    }
  }
  return chunks.join("");
}

function extractCitationsFromInteraction(interaction: { steps?: Array<{ type?: string; content?: unknown }> } | undefined): Array<{ title: string; uri: string }> {
  const steps = interaction?.steps;
  if (!Array.isArray(steps)) return [];
  const out: Array<{ title: string; uri: string }> = [];
  const seen = new Set<string>();
  for (const step of steps) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<{
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>) {
      if (!Array.isArray(block?.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === "url_citation" && ann.url && !seen.has(ann.url)) {
          seen.add(ann.url);
          let host = "Wiki Source";
          try {
            host = new URL(ann.url).hostname.replace(/^www\./, "");
          } catch {
            // keep fallback
          }
          out.push({ title: ann.title || host, uri: ann.url });
        }
      }
    }
  }
  return out;
}

export async function handleGamingStream(
  req: Request,
  res: Response,
  getAiClient: () => GoogleGenAI | null
): Promise<void> {
  const prompt = String(req.body?.prompt || "").trim();
  const gameHint = String(req.body?.gameHint || "").trim();
  const activeGame = String(req.body?.activeGame || "").trim();
  const focus = String(req.body?.focus || "overview").trim().toLowerCase();
  const answerMode = String(req.body?.answerMode || "direct").trim().toLowerCase() === "detailed" ? "detailed" : "direct";
  const geniusMode = req.body?.geniusMode !== false;
  const history = Array.isArray(req.body?.history) ? (req.body.history as Array<{ role?: string; text?: string }>) : [];

  if (!prompt) {
    res.status(400).json({ error: "Missing gaming prompt." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let closed = false;
  res.on("close", () => {
    if (!res.writableEnded) closed = true;
  });

  const emit = (event: string, data: unknown) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepaliveTimer = setInterval(() => {
    if (!closed && !res.writableEnded) res.write(": keepalive\n\n");
  }, 10000);

  const tStart = Date.now();
  try {
    emit("status", { stage: "🔎 Sweeping live game wikis, Steam, PCGamingWiki & Speedrun.com…" });
    const sweep = await runLiveGamingSweep(prompt, gameHint, activeGame, history, (sources) => {
      emit("sweep", { sources });
    });

    emit("dossier", { dossier: sweep.dossier, sources: sweep.sources });

    const ai = getAiClient();
    if (!ai) {
      // Honest non-AI fallback built solely from live retrieved wiki extracts (no hallucination)
      const fallbackLines: string[] = [];
      if (answerMode === "direct") {
        const directSummary = sweep.dossier.summary
          ? sweep.dossier.summary.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")
          : `**${sweep.dossier.detectedGame}** wiki links are loaded below.`;
        fallbackLines.push(directSummary);
        const briefBullets: string[] = [];
        if (sweep.dossier.genre || sweep.dossier.releaseYear) {
          briefBullets.push(`- **Info:** ${[sweep.dossier.releaseYear, sweep.dossier.genre].filter(Boolean).join(" · ")}`);
        }
        if (sweep.dossier.platforms.length) {
          briefBullets.push(`- **Platforms:** ${sweep.dossier.platforms.join(", ")}`);
        }
        if (sweep.dossier.sectionHeadings.length) {
          briefBullets.push(`- **Wiki Sections:** ${sweep.dossier.sectionHeadings.slice(0, 6).join(", ")}`);
        }
        if (sweep.dossier.wikiLinks.length) {
          briefBullets.push(`- **Wikis Ready:** ${sweep.dossier.wikiLinks.slice(0, 4).map((w) => w.site).join(", ")}`);
        }
        if (briefBullets.length) fallbackLines.push(briefBullets.join("\n"));
      } else {
        fallbackLines.push(`### 🎮 ${sweep.dossier.detectedGame}`);
        if (sweep.dossier.summary) fallbackLines.push(sweep.dossier.summary);
        if (sweep.contextPrompt) {
          fallbackLines.push(`**Live Wiki & Database Matches:**\n\n${sweep.contextPrompt.slice(0, 2600)}`);
        } else {
          fallbackLines.push("No live Gemini server key is active, and no direct Wikipedia/PCGamingWiki text matched that exact query. Try opening a game name in the **Full Wiki Explorer** tab or configuring Gemini.");
        }
      }
      const fallbackText = fallbackLines.join("\n\n");
      emit("delta", { text: fallbackText });
      emit("done", {
        text: fallbackText,
        citations: sweep.dossier.wikiLinks.map((l) => ({ title: l.title, uri: l.url })),
        dossier: sweep.dossier,
        sources: sweep.sources,
        modelUsed: "Live Multi-Wiki Index",
        answerMode,
        verified: false,
        thinkingLevel: "minimal",
        elapsedMs: Date.now() - tStart,
      });
      res.end();
      return;
    }

    const qIntel = classifyGamingQuestion(prompt, focus);
    const shouldVerify = Boolean(geniusMode) && (qIntel.isComplex || answerMode === "detailed") && prompt.length >= 10;
    const primaryThinking: "minimal" | "low" | "medium" | "high" = !geniusMode
      ? answerMode === "detailed"
        ? "medium"
        : "low"
      : qIntel.isComplex || answerMode === "detailed"
      ? "high"
      : "medium";

    const focusGuidance: Record<string, string> =
      answerMode === "direct"
        ? {
            overview: "Give the exact, verified core answer in sentence 1, then 3–5 razor-sharp bullets covering key mechanics, exact numbers/unlocks, and pro tips.",
            walkthrough: "State the immediate exact action/solution in sentence 1, then list 3–5 exact step/prerequisite/coordinate bullets.",
            lore: "Answer the core lore/canon question definitively in sentence 1, then list 3–5 key verified plot/character bullets.",
            builds: "Name the #1 mathematically optimal build/loadout on line 1, then list 3–5 exact gear, stat breakpoints, rotations, and synergy bullets.",
            secrets: "Reveal the exact secret/unlock condition on line 1, then list 3–5 exact location, prerequisite, or trigger bullets.",
          }
        : {
            overview: "Provide a complete, authoritative encyclopedia guide: core mechanics, numbers/stats, platforms/release context, progression milestones, common pitfalls, and high-skill tips.",
            walkthrough: "Provide a step-by-step walkthrough with exact prerequisites, quest order, boss phase counters/weaknesses, missable cutoffs, and exact locations.",
            lore: "Provide a deep, spoiler-tagged canon & lore breakdown covering worldbuilding, factions, character motivations, timeline order, and endings.",
            builds: "Provide top meta builds, exact weapon/armor/perk/charm names, stat caps/soft-caps, DPS rotations, frame data or elemental weaknesses, and early-to-endgame swaps.",
            secrets: "Detail hidden secrets, secret bosses/endings, missable unlocks, achievement triggers, RNG/drop mechanics, and verified speedrun skips.",
          };

    const modeRules =
      answerMode === "direct"
        ? [
            "RESPONSE STYLE — GENIUS DIRECT ANSWER MODE (STRICT):",
            "1. Start IMMEDIATELY on line 1 with the exact verified answer (bold the exact item, build, stat value, boss counter, location, or yes/no verdict). Zero greetings, zero filler, zero repeating the question.",
            "2. Follow immediately with 3 to 5 ultra-high-signal bullet points (`- **Label:** exact numbers, prerequisites, stats, or pro trick`).",
            "3. Keep it crisp (~95–190 words) while never omitting a critical caveat, patch change, or missable cutoff.",
          ].join("\n")
        : [
            "RESPONSE STYLE — FULL MASTER GUIDE:",
            "Format with clean Markdown headings, tactical tables/lists, exact item/quest names, stat breakpoints, and verified caveats. Ground every claim against live wiki evidence.",
          ].join("\n");

    const sysInstruction = [
      "You are DDG Gaming AI 1000x — the grandmaster encyclopedia, theorycrafter, speedrun strategist, and wiki verifier for EVERY video game ever made across PC, console, handheld, retro, arcade, mobile, and indie.",
      "REASONING DISCIPLINE: Before writing a single word, verify exact item/boss/skill names, patch/version differences (e.g. Classic vs Remake, Vanilla vs DLC/Expansion, 1.x vs latest patch), hidden prerequisites, missables, and exact numbers or formulas. Never confuse two games in a series or mix up mod/fanon content with official mechanics unless explicitly asked.",
      modeRules,
      focusGuidance[focus] || focusGuidance.overview,
      "Cite verified wiki links and real patch facts from your live Multi-Wiki Sweep and Google Search grounding.",
    ].join("\n\n");

    const recentHistory = history
      .slice(-8)
      .filter((m) => m?.text)
      .map((m) => `${m.role === "user" ? "Player" : "Gaming AI"}: ${String(m.text).slice(0, 1400)}`)
      .join("\n\n");

    const userInput = [
      sweep.dossier.detectedGame ? `Resolved Active Game: ${sweep.dossier.detectedGame}` : "",
      recentHistory ? `Recent Conversation History:\n${recentHistory}` : "",
      sweep.contextPrompt ? `Live Multi-Wiki & Game Database Context:\n${sweep.contextPrompt}` : "",
      `Answer Mode: ${answerMode === "direct" ? "DIRECT ANSWER FIRST + BRIEF VERIFIED BULLETS" : "FULL MASTER GUIDE"}`,
      `Focus Mode: ${focus.toUpperCase()}`,
      `Player Question: ${prompt}`,
    ]
      .filter(Boolean)
      .join("\n\n---\n\n");

    let fullText = "";
    let citations: Array<{ title: string; uri: string }> = [];
    let modelUsed = "gemini-helium";
    let verified = false;
    let lastErr = "";

    const runGeminiPass = async (
      modelName: string,
      inputPayload: string,
      useSearch: boolean,
      timeoutMs: number,
      thinking: "minimal" | "low" | "medium" | "high",
      emitDeltas: boolean
    ) => {
      modelUsed = modelName;
      const stream = await ai.interactions.create(
        {
          model: modelName,
          input: inputPayload,
          system_instruction: sysInstruction,
          ...(useSearch ? { tools: [{ type: "google_search" as const }] } : {}),
          generation_config: { thinking_level: thinking },
          stream: true,
          store: false,
        },
        { maxRetries: 0, timeout: timeoutMs }
      );
      let streamed = "";
      for await (const ev of stream) {
        if (closed) break;
        if (ev.event_type === "step.delta" && ev.delta?.type === "text" && ev.delta.text) {
          streamed += ev.delta.text;
          if (emitDeltas) emit("delta", { text: ev.delta.text });
        } else if (ev.event_type === "interaction.completed" && ev.interaction) {
          if (!streamed) {
            const fallbackTxt = extractTextFromInteraction(ev.interaction as { steps?: Array<{ type?: string; content?: unknown }> });
            if (fallbackTxt) {
              streamed = fallbackTxt;
              if (emitDeltas) emit("delta", { text: fallbackTxt });
            }
          }
          const cits = extractCitationsFromInteraction(ev.interaction as { steps?: Array<{ type?: string; content?: unknown }> });
          if (cits.length) citations = cits;
        }
      }
      return streamed.trim();
    };

    if (shouldVerify) {
      emit("status", { stage: `🧠 Pass 1/2 · Deep reasoning (${qIntel.reasonHint}) + Live Wikis…` });
    } else {
      emit("status", { stage: `🎮 Grounding across live wikis (${primaryThinking} thinking)…` });
    }

    const canSearch = Date.now() >= gamingGroundingCooldownUntil && !closed;
    const pass1Timeout = primaryThinking === "high" ? 26000 : 18000;

    if (canSearch) {
      try {
        fullText = await runGeminiPass("gemini-helium", userInput, true, pass1Timeout, primaryThinking, !shouldVerify);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Google Search grounding unavailable";
        lastErr = msg;
        if (/\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
          gamingGroundingCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
      }
    }

    if (!fullText && !closed) {
      const fallbackPlan: Array<readonly [string, "minimal" | "low" | "medium" | "high", number]> = [
        ["gemini-helium", primaryThinking === "high" ? "high" : "medium", 22000],
        ["gemini-3-flash-preview", primaryThinking === "high" ? "high" : "medium", 18000],
        ["gemini-3.5-flash-lite", "low", 14000],
      ];
      for (const [mName, tLevel, ms] of fallbackPlan) {
        if (closed) break;
        try {
          fullText = await runGeminiPass(mName, userInput, false, ms, tLevel, !shouldVerify);
          if (fullText) break;
        } catch (err: unknown) {
          lastErr = err instanceof Error ? err.message : "Gemini Gaming query failed";
        }
      }
    }

    if (shouldVerify && fullText && !closed) {
      emit("status", { stage: "✓ Pass 2/2 · Auditing exact stats, patch notes & wiki facts…" });
      const auditInput = [
        `Active Game: ${sweep.dossier.detectedGame || "Detected from question"}`,
        `Player Question:\n${prompt}`,
        sweep.contextPrompt ? `Retrieved Wiki Evidence:\n${sweep.contextPrompt.slice(0, 5200)}` : "",
        `Candidate Draft Answer:\n${fullText}`,
        [
          "FACT & STRATEGY AUDIT TASK:",
          "1. Audit every boss weakness, item/skill/charm name, stat value, crafting/breeding recipe, quest unlock prerequisite, and patch detail against the wiki context and your deep knowledge.",
          "2. Catch any confusion between versions/DLCs, wrong prerequisite order, or suboptimal recommendation.",
          "3. Output ONLY the final polished answer adhering strictly to the active response style (Direct = immediate bold answer on line 1 + 3–5 tight bullets; Full Guide = structured sections).",
        ].join("\n"),
      ]
        .filter(Boolean)
        .join("\n\n---\n\n");

      let refined = "";
      for (const auditModel of ["gemini-helium", "gemini-3-flash-preview"] as const) {
        if (closed) break;
        try {
          refined = await runGeminiPass(auditModel, auditInput, false, 24000, "medium", true);
          if (refined) break;
        } catch {
          // Try next audit model cleanly if upstream is busy
        }
      }
      if (refined) {
        fullText = refined;
        verified = true;
      } else {
        // Cleanly fall back to Pass 1 grounded draft if Pass 2 failed
        emit("delta", { text: fullText });
      }
    }

    if (!fullText.trim()) {
      throw new Error(lastErr || "Gaming AI did not return a response.");
    }

    // Update Google Search status & merge wiki citations
    const gsStatus = sweep.sources.find((s) => s.id === "googlesearch");
    if (gsStatus) {
      gsStatus.state = citations.length ? "done" : "empty";
      gsStatus.count = citations.length;
      gsStatus.elapsedMs = Date.now() - tStart;
    }

    const mergedCitations: Array<{ title: string; uri: string }> = [];
    const seen = new Set<string>();
    for (const c of citations) {
      if (c.uri && !seen.has(c.uri)) {
        seen.add(c.uri);
        mergedCitations.push(c);
      }
    }
    for (const wl of sweep.dossier.wikiLinks) {
      if (wl.url && !seen.has(wl.url)) {
        seen.add(wl.url);
        mergedCitations.push({ title: wl.title, uri: wl.url });
      }
    }

    emit("done", {
      text: fullText,
      citations: mergedCitations,
      dossier: sweep.dossier,
      sources: sweep.sources,
      modelUsed,
      answerMode,
      verified,
      thinkingLevel: primaryThinking,
      elapsedMs: Date.now() - tStart,
    });
    res.end();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gaming AI stream failed.";
    emit("error", { error: msg });
    if (!res.writableEnded) res.end();
  } finally {
    clearInterval(keepaliveTimer);
  }
}

export async function handleGamingWiki(req: Request, res: Response): Promise<void> {
  const query = String(req.body?.query || "").trim();
  const targetUrl = String(req.body?.url || "").trim();
  const sourcePref = String(req.body?.source || "auto").trim().toLowerCase();
  const explicitApiBase = String(req.body?.apiBase || "").trim();
  const explicitPageTitle = String(req.body?.pageTitle || "").trim();

  if (!query && !targetUrl && !explicitPageTitle) {
    res.status(400).json({ error: "Enter a video game name or wiki URL to open its full wiki." });
    return;
  }

  try {
    // 1. Direct MediaWiki API lookup if apiBase + pageTitle supplied (100% clean full wiki sections)
    if (explicitApiBase && explicitPageTitle) {
      await assertSafePublicHttpUrl(explicitApiBase);
      const siteHost = new URL(explicitApiBase).hostname.replace(/^www\./, "");
      const mw = await queryMediaWikiFull(explicitApiBase, siteHost, "official_wiki", explicitPageTitle, true);
      if (mw) {
        const altWikis = await detectGameWikisForTitle(extractProbableGameTitle(query || mw.title), mw.title);
        const article: GamingWikiArticle = {
          title: mw.title,
          subtitle: `${mw.wikiSite} · ${mw.sections.length} sections · ${mw.extract.length.toLocaleString()} chars`,
          wikiSite: mw.wikiSite,
          url: mw.url,
          summary: mw.sections[0]?.content.slice(0, 420) || "",
          image: mw.image,
          categories: mw.categories,
          sections: mw.sections,
          links: mw.links,
          alternateWikis: [
            { site: "Wikipedia", title: `Wikipedia: ${mw.title}`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(mw.title.replace(/\s+/g, "_"))}`, kind: "wikipedia", apiBase: "https://en.wikipedia.org/w/api.php", pageTitle: mw.title },
            ...altWikis,
          ],
          totalChars: mw.extract.length,
        };
        res.json({ ok: true, article });
        return;
      }
    }

    // 2. Direct arbitrary wiki URL reader (supports Fandom, Wiki.gg, Wikipedia, Fextralife, Bulbapedia, IGN, Liquipedia, etc.)
    if (targetUrl) {
      const safeUrl = await assertSafePublicHttpUrl(targetUrl);
      const host = safeUrl.hostname.toLowerCase();
      const wikiPathMatch = safeUrl.pathname.match(/\/wiki\/([^/?#]+)/i);

      // Try native MediaWiki API first when URL points to a standard MediaWiki /wiki/Page path
      if (wikiPathMatch) {
        const pageSlug = decodeURIComponent(wikiPathMatch[1]).replace(/_/g, " ");
        const candidateApis = [
          host.includes("wikipedia.org") ? "https://en.wikipedia.org/w/api.php" : "",
          host.includes("pcgamingwiki.com") ? "https://www.pcgamingwiki.com/w/api.php" : "",
          host.endsWith("fandom.com") || host.endsWith("wiki.gg") || host.includes("minecraft.wiki") || host.includes("runescape.wiki") || host.includes("hollowknight.wiki") || host.includes("rimworldwiki.com")
            ? `${safeUrl.origin}/api.php`
            : "",
          host.includes("bulbapedia") || host.includes("uesp.net") ? `${safeUrl.origin}/w/api.php` : "",
          host.includes("stardewvalleywiki.com") ? `${safeUrl.origin}/mediawiki/api.php` : "",
        ].filter(Boolean);

        for (const api of candidateApis) {
          const mw = await queryMediaWikiFull(api, host.replace(/^www\./, ""), "official_wiki", pageSlug, false);
          if (mw) {
            const altWikis = await detectGameWikisForTitle(extractProbableGameTitle(query || mw.title), mw.title);
            const article: GamingWikiArticle = {
              title: mw.title,
              subtitle: `${mw.wikiSite} · ${mw.sections.length} full sections`,
              wikiSite: mw.wikiSite,
              url: mw.url,
              summary: mw.sections[0]?.content.slice(0, 420) || "",
              image: mw.image,
              categories: mw.categories,
              sections: mw.sections,
              links: mw.links,
              alternateWikis: altWikis,
              totalChars: mw.extract.length,
            };
            res.json({ ok: true, article });
            return;
          }
        }
      }

      // Fallback: Clean HTML parse into sections for any web wiki/guide page
      const fetched = await fetchTextWithTimeout(safeUrl.href, 6500);
      if (!fetched) {
        res.status(502).json({ error: `Could not reach ${safeUrl.hostname} right now.` });
        return;
      }
      const titleM = fetched.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const pageTitle = titleM ? decodeHtmlEntities(titleM[1].replace(/\s+/g, " ").trim()) : safeUrl.hostname;
      const bodyOnly = htmlToWikiPlainSections(fetched.text);
      const parsed = splitMediaWikiPlainExtract(pageTitle, bodyOnly);
      const article: GamingWikiArticle = {
        title: pageTitle,
        subtitle: `${safeUrl.hostname.replace(/^www\./, "")} · Full Live Wiki Page`,
        wikiSite: safeUrl.hostname.replace(/^www\./, ""),
        url: fetched.finalUrl,
        summary: parsed.summary,
        categories: [],
        sections: parsed.sections.length ? parsed.sections : [{ heading: "Full Page", level: 2, content: bodyOnly }],
        links: [],
        alternateWikis: [],
        totalChars: bodyOnly.length,
      };
      res.json({ ok: true, article });
      return;
    }

    // 3. Query-based full wiki search across Dedicated Game Wikis + Wikipedia + PCGamingWiki
    const gameTitle = extractProbableGameTitle(query) || query;
    const altWikis: GamingWikiLink[] = [];
    const dedicatedList = await detectGameWikisForTitle(gameTitle, query);
    altWikis.push(...dedicatedList);

    const [wikiFull, pcgwFull] = await Promise.all([
      (async () => {
        let w = await queryMediaWikiFull("https://en.wikipedia.org/w/api.php", "Wikipedia", "wikipedia", `${gameTitle} video game`, false);
        if (!w) w = await queryMediaWikiFull("https://en.wikipedia.org/w/api.php", "Wikipedia", "wikipedia", gameTitle, false);
        return w;
      })(),
      queryMediaWikiFull("https://www.pcgamingwiki.com/w/api.php", "PCGamingWiki", "pcgamingwiki", gameTitle, false),
    ]);

    if (wikiFull) {
      altWikis.unshift({
        site: "Wikipedia",
        title: `Wikipedia: ${wikiFull.title}`,
        url: wikiFull.url,
        kind: "wikipedia",
        apiBase: wikiFull.apiBase,
        pageTitle: wikiFull.title,
      });
    }
    if (pcgwFull) {
      altWikis.push({
        site: "PCGamingWiki",
        title: `PCGamingWiki: ${pcgwFull.title}`,
        url: pcgwFull.url,
        kind: "pcgamingwiki",
        apiBase: pcgwFull.apiBase,
        pageTitle: pcgwFull.title,
      });
    }

    // Pick chosen wiki based on sourcePref
    let primary: MediaWikiFullResult | null = null;
    if (sourcePref === "pcgamingwiki" && pcgwFull) {
      primary = pcgwFull;
    } else if (sourcePref === "gamewiki" || sourcePref === "fandom") {
      const targetWiki = dedicatedList[0];
      if (targetWiki?.apiBase) {
        primary = await queryMediaWikiFull(targetWiki.apiBase, targetWiki.site, targetWiki.kind, targetWiki.pageTitle || gameTitle, false);
      }
      if (!primary) primary = wikiFull || pcgwFull;
    } else {
      // Auto: prefer full dedicated game wiki if specific topic/item/character or rich match, or comprehensive Wikipedia + link to Fandom/Wiki.gg
      const targetWiki = dedicatedList[0];
      const dedicated = targetWiki?.apiBase
        ? await queryMediaWikiFull(targetWiki.apiBase, targetWiki.site, targetWiki.kind, targetWiki.pageTitle || gameTitle, false)
        : null;
      if (dedicated && (!wikiFull || dedicated.extract.length > 1400)) {
        primary = dedicated;
      } else {
        primary = wikiFull || dedicated || pcgwFull;
      }
    }

    if (!primary) {
      res.status(404).json({ error: `No direct wiki entry found for "${gameTitle}". Try asking Gaming AI for live Google-grounded wiki search!` });
      return;
    }

    const article: GamingWikiArticle = {
      title: primary.title,
      subtitle: `${primary.wikiSite} · ${primary.sections.length} full sections · ${primary.extract.length.toLocaleString()} chars`,
      wikiSite: primary.wikiSite,
      url: primary.url,
      summary: primary.sections[0]?.content.slice(0, 420) || "",
      image: primary.image || wikiFull?.image,
      categories: primary.categories,
      sections: primary.sections,
      links: primary.links,
      alternateWikis: altWikis,
      totalChars: primary.extract.length,
    };

    res.json({ ok: true, article });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load wiki." });
  }
}
