export const WALLPAPERS: Record<string, { name: string; cls: string }> = {
  golden: { name: 'Golden Gate', cls: 'wp-golden' },
  aurora: { name: 'Aurora', cls: 'wp-aurora' },
  sunset: { name: 'Sunset', cls: 'wp-sunset' },
  ocean: { name: 'Ocean', cls: 'wp-ocean' },
  daylight: { name: 'Daylight', cls: 'wp-daylight' },
};

export interface AppMetaItem {
  title: string;
  icon: string;
  grad: string;
  w: number;
  h: number;
}

export const APP_META: Record<string, AppMetaItem> = {
  ddg: { title: 'DuckDuckGo Browser', icon: '🦆', grad: 'linear-gradient(135deg,#de5833,#ea580c)', w: 940, h: 610 },
  miniai: { title: 'Mini AI Turbo 2.0', icon: '✨', grad: 'linear-gradient(135deg,#9333ea,#2563eb)', w: 460, h: 560 },
  edu: { title: 'EDU Essay Studio', icon: '🎓', grad: 'linear-gradient(135deg,#10b981,#0ea5e9)', w: 900, h: 600 },
  catalog: { title: 'AI Catalog', icon: '📚', grad: 'linear-gradient(135deg,#0ea5e9,#6366f1)', w: 860, h: 560 },
  finder: { title: 'Finder', icon: '📁', grad: 'linear-gradient(135deg,#38bdf8,#0284c7)', w: 680, h: 460 },
  notes: { title: 'Notes', icon: '📝', grad: 'linear-gradient(135deg,#fbbf24,#d97706)', w: 680, h: 470 },
  terminal: { title: 'Terminal', icon: '⌘', grad: 'linear-gradient(135deg,#1e293b,#0f172a)', w: 650, h: 410 },
  calculator: { title: 'Calculator', icon: '🧮', grad: 'linear-gradient(135deg,#475569,#f59e0b)', w: 310, h: 430 },
  music: { title: 'Music', icon: '🎵', grad: 'linear-gradient(135deg,#fb7185,#a855f7)', w: 430, h: 350 },
  calendar: { title: 'Calendar', icon: '📅', grad: 'linear-gradient(135deg,#ef4444,#b91c1c)', w: 540, h: 460 },
  settings: { title: 'System Settings', icon: '⚙️', grad: 'linear-gradient(135deg,#64748b,#334155)', w: 660, h: 460 },
};

export const CODING_MODEL_ID = 'ddg-code-27';

export type CoderTierId = 'quick' | 'deep' | 'openworld';

export interface CoderTierConfigItem {
  id: CoderTierId;
  badge: string;
  label: string;
  durationLabel: string;
  desc: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  passes: number;
  usesArcadeLounge: boolean;
  autoOpenArcade: boolean;
  offlineTargetMs: number;
}

export const CODER_TIER_ORDER: CoderTierId[] = ['quick', 'deep', 'openworld'];

export const CODER_TIER_CONFIG: Record<CoderTierId, CoderTierConfigItem> = {
  quick: {
    id: 'quick',
    badge: '1 · ⚡ 1–2s',
    label: 'Quick Game (1–2s)',
    durationLabel: '1–2 seconds',
    desc: 'Instant fun 2D retro prototype (simple flat visuals, real gameplay) or quick update.',
    thinkingLevel: 'minimal',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: false,
    offlineTargetMs: 120,
  },
  deep: {
    id: 'deep',
    badge: '2 · 🎮 ~8s',
    label: 'Polished Arcade / Upgrade',
    durationLabel: '~8 seconds',
    desc: 'Rich single-pass game with crisp graphics, screen shake, particles, audio & waves.',
    thinkingLevel: 'low',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 1800,
  },
  openworld: {
    id: 'openworld',
    badge: '3 · 🌍 ~15s',
    label: 'Full Open World Game',
    durationLabel: '~15 seconds',
    desc: 'Expansive 2D/3D open world with biomes, NPCs, quests, minimap, weather & HUD.',
    thinkingLevel: 'medium',
    passes: 1,
    usesArcadeLounge: true,
    autoOpenArcade: true,
    offlineTargetMs: 3200,
  },
};

export const AI_MODEL_OPTIONS: Array<[string, string]> = [
  ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash Lite (1–2s)'],
  ['ddg-code-27', '🧑‍💻 DDG Code 27 (Coding Pro)'],
  ['gemini-3-flash-preview', 'Gemini 3 Flash (Smart)'],
  ['gemini-4-hydrogen', 'Gemini 4 Hydrogen'],
];

export interface DepthConfigItem {
  label: string;
  version: string;
  isBlitz: boolean;
  isAstro: boolean;
  warnUnchecked: boolean;
  maxSources: number;
  maxPassages: number;
  targetMs?: number;
  noAbort?: boolean;
}

export const AI_DEPTH_CONFIG: Record<string, DepthConfigItem> = {
  blitz: { label: '⚡ 2.0 Blitz', version: '2.0', isBlitz: true, isAstro: false, warnUnchecked: false, maxSources: 4, maxPassages: 4 },
  quick: { label: 'Quick 1.0', version: '1.0', isBlitz: false, isAstro: false, warnUnchecked: true, maxSources: 2, maxPassages: 2 },
  medium: { label: 'Medium 1.2', version: '1.2', isBlitz: false, isAstro: false, warnUnchecked: false, maxSources: 5, maxPassages: 5 },
  full: { label: 'Long & Full', version: '2.0', isBlitz: false, isAstro: false, warnUnchecked: false, maxSources: 8, maxPassages: 8 },
  astro: { label: '🚀 2.1 Astro', version: '2.1', isBlitz: false, isAstro: true, warnUnchecked: false, maxSources: 16, maxPassages: 12, targetMs: 10000, noAbort: true },
};

export const AI_DEPTH_OPTIONS = Object.entries(AI_DEPTH_CONFIG).map(([k, v]) => [k, v.label] as [string, string]);
export const ASTRO_TARGET_MS = 10000;
export const ASTRO_DEPTH_KEYS = ['blitz', 'quick', 'medium', 'full', 'astro'];
export const QUICK_WARNING_TEXT = 'Quick 1.0 mode skips extra fact-checks. Switch to Blitz 2.0 or Medium 1.2 for verified answers.';

export const COUNTRIES: Record<string, [string, string, string, string]> = {
  france: ['Paris', 'Euro', 'French', '~68M'],
  japan: ['Tokyo', 'Yen', 'Japanese', '~124M'],
  germany: ['Berlin', 'Euro', 'German', '~84M'],
  italy: ['Rome', 'Euro', 'Italian', '~59M'],
  spain: ['Madrid', 'Euro', 'Spanish', '~48M'],
  uk: ['London', 'Pound Sterling', 'English', '~68M'],
  'united kingdom': ['London', 'Pound Sterling', 'English', '~68M'],
  canada: ['Ottawa', 'Canadian Dollar', 'English & French', '~40M'],
  usa: ['Washington, D.C.', 'US Dollar', 'English', '~335M'],
  'united states': ['Washington, D.C.', 'US Dollar', 'English', '~335M'],
  mexico: ['Mexico City', 'Mexican Peso', 'Spanish', '~129M'],
  brazil: ['Brasília', 'Brazilian Real', 'Portuguese', '~216M'],
  china: ['Beijing', 'Yuan', 'Mandarin', '~1.4B'],
  india: ['New Delhi', 'Indian Rupee', 'Hindi & English', '~1.43B'],
  australia: ['Canberra', 'Australian Dollar', 'English', '~26M'],
  egypt: ['Cairo', 'Egyptian Pound', 'Arabic', '~112M'],
  korea: ['Seoul', 'South Korean Won', 'Korean', '~52M'],
  'south korea': ['Seoul', 'South Korean Won', 'Korean', '~52M'],
  russia: ['Moscow', 'Ruble', 'Russian', '~144M'],
  turkey: ['Ankara', 'Turkish Lira', 'Turkish', '~85M'],
  greece: ['Athens', 'Euro', 'Greek', '~10.4M'],
  portugal: ['Lisbon', 'Euro', 'Portuguese', '~10.4M'],
  ireland: ['Dublin', 'Euro', 'English & Irish', '~5.3M'],
  norway: ['Oslo', 'Norwegian Krone', 'Norwegian', '~5.5M'],
  sweden: ['Stockholm', 'Swedish Krona', 'Swedish', '~10.5M'],
  switzerland: ['Bern', 'Swiss Franc', 'German/French/Italian', '~8.9M'],
  netherlands: ['Amsterdam', 'Euro', 'Dutch', '~17.9M'],
  poland: ['Warsaw', 'Złoty', 'Polish', '~38M'],
  argentina: ['Buenos Aires', 'Argentine Peso', 'Spanish', '~46M'],
  'south africa': ['Pretoria', 'Rand', '11+ official', '~60M'],
  thailand: ['Bangkok', 'Baht', 'Thai', '~71M'],
  vietnam: ['Hanoi', 'Dong', 'Vietnamese', '~99M'],
  indonesia: ['Jakarta', 'Rupiah', 'Indonesian', '~277M'],
  philippines: ['Manila', 'Peso', 'Filipino & English', '~117M'],
  'new zealand': ['Wellington', 'NZ Dollar', 'English & Māori', '~5.2M'],
};

export const US_STATES: Record<string, string> = {
  alabama: 'Montgomery', alaska: 'Juneau', arizona: 'Phoenix', arkansas: 'Little Rock', california: 'Sacramento', colorado: 'Denver',
  connecticut: 'Hartford', delaware: 'Dover', florida: 'Tallahassee', georgia: 'Atlanta', hawaii: 'Honolulu', idaho: 'Boise',
  illinois: 'Springfield', indiana: 'Indianapolis', iowa: 'Des Moines', kansas: 'Topeka', kentucky: 'Frankfort', louisiana: 'Baton Rouge',
  maine: 'Augusta', maryland: 'Annapolis', massachusetts: 'Boston', michigan: 'Lansing', minnesota: 'Saint Paul', mississippi: 'Jackson',
  missouri: 'Jefferson City', montana: 'Helena', nebraska: 'Lincoln', nevada: 'Carson City', 'new hampshire': 'Concord',
  'new jersey': 'Trenton', 'new mexico': 'Santa Fe', 'new york': 'Albany', 'north carolina': 'Raleigh', 'north dakota': 'Bismarck',
  ohio: 'Columbus', oklahoma: 'Oklahoma City', oregon: 'Salem', pennsylvania: 'Harrisburg', 'rhode island': 'Providence',
  'south carolina': 'Columbia', 'south dakota': 'Pierre', tennessee: 'Nashville', texas: 'Austin', utah: 'Salt Lake City',
  vermont: 'Montpelier', virginia: 'Richmond', washington: 'Olympia', 'west virginia': 'Charleston', wisconsin: 'Madison', wyoming: 'Cheyenne',
};

export const ELEMENTS: Array<[number, string, string, string, string]> = [
  [1, 'H', 'Hydrogen', '1.008', 'Nonmetal'], [2, 'He', 'Helium', '4.0026', 'Noble Gas'], [6, 'C', 'Carbon', '12.011', 'Nonmetal'],
  [7, 'N', 'Nitrogen', '14.007', 'Nonmetal'], [8, 'O', 'Oxygen', '15.999', 'Nonmetal'], [10, 'Ne', 'Neon', '20.180', 'Noble Gas'],
  [11, 'Na', 'Sodium', '22.990', 'Alkali Metal'], [12, 'Mg', 'Magnesium', '24.305', 'Alkaline Earth'], [13, 'Al', 'Aluminum', '26.982', 'Post-transition'],
  [14, 'Si', 'Silicon', '28.085', 'Metalloid'], [16, 'S', 'Sulfur', '32.06', 'Nonmetal'], [17, 'Cl', 'Chlorine', '35.45', 'Halogen'],
  [19, 'K', 'Potassium', '39.098', 'Alkali Metal'], [20, 'Ca', 'Calcium', '40.078', 'Alkaline Earth'], [26, 'Fe', 'Iron', '55.845', 'Transition Metal'],
  [29, 'Cu', 'Copper', '63.546', 'Transition Metal'], [30, 'Zn', 'Zinc', '65.38', 'Transition Metal'], [47, 'Ag', 'Silver', '107.87', 'Transition Metal'],
  [79, 'Au', 'Gold', '196.97', 'Transition Metal'], [80, 'Hg', 'Mercury', '200.59', 'Transition Metal'], [82, 'Pb', 'Lead', '207.2', 'Post-transition'],
  [92, 'U', 'Uranium', '238.03', 'Actinide'], [118, 'Og', 'Oganesson', '294', 'Noble Gas'],
];

export const PLANETS: Record<string, string> = {
  mercury: 'Smallest planet & closest to the Sun. ~88-day orbit, no moons.',
  venus: 'Hottest planet (~867°F / 464°C) due to thick CO₂ atmosphere; rotates backwards.',
  earth: 'Our home planet; 71% water, 1 moon, 365.25-day orbit.',
  mars: 'The Red Planet; iron oxide dust, Olympus Mons (tallest volcano), 2 moons (Phobos & Deimos).',
  jupiter: 'Largest planet; gas giant with the Great Red Spot and 95+ moons.',
  saturn: 'Gas giant famous for bright icy rings; 140+ moons including Titan.',
  uranus: 'Ice giant tilted ~98° on its side; pale cyan from methane.',
  neptune: 'Farthest major planet; deep blue ice giant with supersonic winds.',
  pluto: 'Dwarf planet in the Kuiper Belt with heart-shaped Tombaugh Regio.',
};

export const HTTP_CODES: Record<string, string> = {
  200: 'OK — Request succeeded.', 301: 'Moved Permanently.', 304: 'Not Modified (cached).',
  400: 'Bad Request — Invalid syntax.', 401: 'Unauthorized — Auth required.', 403: 'Forbidden — Access denied.',
  404: 'Not Found — Resource missing.', 429: 'Too Many Requests — Rate limit hit.', 500: 'Internal Server Error.', 503: 'Service Unavailable.',
};

export const WORLD_ZONES: Record<string, string> = {
  tokyo: 'Asia/Tokyo', london: 'Europe/London', paris: 'Europe/Paris', 'new york': 'America/New_York', nyc: 'America/New_York',
  'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', chicago: 'America/Chicago', 'st louis': 'America/Chicago',
  'sunset hills': 'America/Chicago', sydney: 'Australia/Sydney', berlin: 'Europe/Berlin', dubai: 'Asia/Dubai', singapore: 'Asia/Singapore',
};

export interface RecOption {
  name: string;
  reason: string;
  tags: string;
  wikiTitle?: string;
}

export interface CuratedRec {
  key: string;
  title: string;
  pattern: RegExp;
  exclude?: RegExp;
  wikiRef: string;
  wikiRefTitle: string;
  intro: string;
  defaultPickIndex: number;
  simpleAnalogy: string;
  options: RecOption[];
}

export const CURATED_RECS: CuratedRec[] = [
  {
    key: 'video games',
    title: 'best video games',
    pattern: /\b(video\s*games?|games?|gaming)\b/i,
    exclude: /\b(board\s*games?|card\s*games?|video\s*game\s*consoles?|olympic\s*games?|hunger\s*games?|game\s*of\s*thrones|squid\s*game)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/List_of_video_games_considered_the_best',
    wikiRefTitle: 'Wikipedia: Games Considered the Best',
    intro: 'There is no single official winner because it depends on what genre you enjoy, but the top consensus picks are:',
    defaultPickIndex: 0,
    simpleAnalogy: 'Think of games like snacks: **Breath of the Wild** is a giant mix where you can try anything, **Minecraft** is a box of infinite LEGO bricks, and **Red Dead Redemption 2** is like playing inside an awesome movie.',
    options: [
      { name: 'The Legend of Zelda: Breath of the Wild', reason: 'unmatched open-world exploration, physics puzzles, and freedom', tags: 'switch nintendo singleplayer adventure open world exploration kids cozy fantasy', wikiTitle: 'The Legend of Zelda: Breath of the Wild' },
      { name: 'Minecraft', reason: 'endless sandbox creativity, survival, mods, and playing with friends', tags: 'pc console mobile switch ps5 xbox multiplayer coop friends kids creative building sandbox indie', wikiTitle: 'Minecraft' },
      { name: 'Red Dead Redemption 2', reason: 'one of the best stories and most lifelike open worlds ever built', tags: 'pc ps5 xbox console story realistic open world western singleplayer action', wikiTitle: 'Red Dead Redemption 2' },
      { name: 'Elden Ring', reason: 'massive dark-fantasy world with rewarding action-RPG combat and bosses', tags: 'pc ps5 xbox hard rpg action fantasy combat bosses singleplayer', wikiTitle: 'Elden Ring' },
      { name: "Baldur's Gate 3", reason: 'deep player choice, unforgettable characters, and co-op story RPG gameplay', tags: 'pc ps5 xbox rpg story coop multiplayer strategy fantasy', wikiTitle: "Baldur's Gate 3" },
    ],
  },
  {
    key: 'movies',
    title: 'best movies',
    pattern: /\b(movies?|films?|cinema)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/List_of_films_considered_the_best',
    wikiRefTitle: 'Wikipedia: Films Considered the Best',
    intro: "Critics and audiences don't agree on just one, so here are the highest-rated consensus picks:",
    defaultPickIndex: 0,
    simpleAnalogy: 'Each movie nails a different mood: **The Shawshank Redemption** feels hopeful, **The Dark Knight** delivers nonstop excitement, and **Spirited Away** feels like stepping into a vivid dream.',
    options: [
      { name: 'The Shawshank Redemption', reason: 'widely ranked #1 by viewers for its unforgettable story about hope and friendship', tags: 'drama classic hopeful emotional', wikiTitle: 'The Shawshank Redemption' },
      { name: 'The Godfather', reason: 'landmark crime drama with iconic acting and directing', tags: 'crime classic drama mafia', wikiTitle: 'The Godfather' },
      { name: 'The Dark Knight', reason: 'gripping superhero thriller featuring a legendary Joker performance', tags: 'action superhero thriller batman', wikiTitle: 'The Dark Knight' },
      { name: 'Spirited Away', reason: 'breathtaking animated fantasy adventure from Studio Ghibli', tags: 'animated anime fantasy kids family adventure', wikiTitle: 'Spirited Away' },
      { name: 'Interstellar', reason: 'epic sci-fi adventure mixing real physics, visuals, and emotion', tags: 'scifi sci-fi space adventure drama', wikiTitle: 'Interstellar (film)' },
    ],
  },
  {
    key: 'programming languages',
    title: 'best programming languages',
    pattern: /\b(programming\s*languages?|coding\s*languages?|languages?\s+to\s+learn|language\s+for\s+coding)\b/i,
    wikiRef: 'https://en.wikipedia.org/wiki/Programming_language',
    wikiRefTitle: 'Wikipedia: Programming Languages',
    intro: 'The best language depends on what you want to build — here are the top picks:',
    defaultPickIndex: 0,
    simpleAnalogy: 'Think of coding languages like tools: **Python** is a Swiss Army knife for beginners and AI, **JavaScript** builds websites, and **C++ / Rust** are race-car engines for raw speed.',
    options: [
      { name: 'Python', reason: 'easiest to learn with huge ecosystems for AI, data science, automation, and web backends', tags: 'beginners beginner easy ai data science ml automation school web backend scripting', wikiTitle: 'Python (programming language)' },
      { name: 'JavaScript', reason: 'runs everywhere on the web — essential for interactive websites, web apps, and Node backends', tags: 'web frontend backend websites apps beginners browser node', wikiTitle: 'JavaScript' },
      { name: 'TypeScript', reason: 'adds type safety on top of JavaScript for large, maintainable web applications', tags: 'web frontend backend scalable safe apps enterprise', wikiTitle: 'TypeScript' },
      { name: 'Rust', reason: 'memory-safe systems language built for maximum speed and reliability', tags: 'fast performance systems engines cli backend hard', wikiTitle: 'Rust (programming language)' },
      { name: 'Swift', reason: 'clean, modern language for building iPhone, iPad, and macOS apps', tags: 'apple ios ipad macos mobile apps beginners', wikiTitle: 'Swift (programming language)' },
    ],
  },
];

export const _STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might',
  'what', 'whats', 'who', 'whos', 'where', 'wheres', 'when', 'why', 'how', 'which', 'that', 'this', 'these', 'those', 'it', 'its',
  'they', 'their', 'them', 'you', 'your', 'me', 'my', 'mine', 'we', 'our', 'us', 'about', 'into', 'over', 'after', 'tell', 'give',
  'show', 'find', 'search', 'explain', 'describe', 'define', 'list', 'best', 'top', 'good', 'great', 'most', 'more', 'very', 'really',
  'some', 'any', 'much', 'many', 'just', 'like', 'know', 'want', 'need', 'please', 'vs', 'versus',
]);

export const AIC_README_URL = 'https://raw.githubusercontent.com/Z-X-X-Z/AI-Catalog/main/README.md';

export interface CatalogTool {
  name: string;
  url: string;
  desc: string;
  category: string;
  price: string;
  isNew: boolean;
}

export const AIC_FALLBACK: CatalogTool[] = [
  { name: 'ChatGPT', url: 'https://chatgpt.com/', desc: 'General conversational assistant, coding, writing, and study help.', category: 'Chatbots', price: 'freemium', isNew: false },
  { name: 'Claude', url: 'https://claude.ai/', desc: 'Thoughtful assistant known for long-context writing and coding.', category: 'Chatbots', price: 'freemium', isNew: false },
  { name: 'Gemini', url: 'https://gemini.google.com/', desc: 'Google multimodal assistant with search, coding, and reasoning.', category: 'Chatbots', price: 'freemium', isNew: true },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', desc: 'Real-time AI answer engine with inline source citations.', category: 'Search', price: 'freemium', isNew: false },
  { name: 'DuckDuckGo AI', url: 'https://duckduckgo.com/aichat', desc: 'Private multi-model AI chat with zero tracking.', category: 'Search', price: 'free', isNew: false },
  { name: 'NotebookLM', url: 'https://notebooklm.google/', desc: 'Source-grounded study and research notebooks.', category: 'Productivity', price: 'free', isNew: true },
  { name: 'Cursor', url: 'https://cursor.com/', desc: 'AI-native code editor built for rapid software iteration.', category: 'Coding', price: 'freemium', isNew: false },
  { name: 'v0', url: 'https://v0.dev/', desc: 'Generate clean UI components from natural language prompts.', category: 'Coding', price: 'freemium', isNew: false },
];

export const AIC_AVATAR_GRADS = [
  'linear-gradient(135deg,#0ea5e9,#6366f1)',
  'linear-gradient(135deg,#f97316,#ec4899)',
  'linear-gradient(135deg,#10b981,#0ea5e9)',
  'linear-gradient(135deg,#a855f7,#ec4899)',
];

export const EDU_PHRASE_RULES = [
  { re: /\bin today['’]s fast[- ]paced world,?\s*/gi, replace: '', label: 'Cliché opener', note: 'Start directly with your topic or hook.' },
  { re: /\bin today['’]s ever[- ]evolving (?:world|landscape),?\s*/gi, replace: '', label: 'Cliché opener', note: 'Replace vague intro phrasing with a concrete detail.' },
  { re: /\bit is (?:important|worth|crucial|essential) to (?:note|remember) that\s+/gi, replace: '', label: 'Wordy filler', note: 'Cut lead-in fluff and state the point directly.' },
  { re: /\bneedless to say,?\s*/gi, replace: '', label: 'Filler', note: 'State the claim without saying it is obvious.' },
  { re: /\bin conclusion,?\s*it is clear that\s+/gi, replace: 'Overall, ', label: 'Formulaic wrap-up', note: 'Summarize your actual argument in fresh words.' },
  { re: /\bin summary,?\s*/gi, replace: 'Overall, ', label: 'Repetitive transition', note: 'Try tying back directly to your thesis.' },
  { re: /\bfurthermore,?\s*/gi, replace: 'Also, ', label: 'Stiff transition', note: 'Simple transitions read more naturally.' },
  { re: /\bmoreover,?\s*/gi, replace: 'Also, ', label: 'Stiff transition', note: 'Consider linking ideas with a specific phrase instead.' },
  { re: /\badditionally,?\s*/gi, replace: 'Next, ', label: 'Stiff transition', note: 'Show how the new point connects to the last one.' },
  { re: /\bconsequently,?\s*/gi, replace: 'As a result, ', label: 'Stiff transition', note: 'Clear cause-and-effect reads more smoothly.' },
  { re: /\bdelve(?:s|d)? into\b/gi, replace: 'explore', label: 'Overused buzzword', note: 'Swap for a simpler action verb.' },
  { re: /\bembark(?:s|ed|ing)? on a journey\b/gi, replace: 'begin', label: 'Cliché metaphor', note: 'Say what actually happens.' },
  { re: /\ba rich tapestry of\b/gi, replace: 'a mix of', label: 'Cliché metaphor', note: 'Be concrete about what is included.' },
  { re: /\btapestry of\b/gi, replace: 'mix of', label: 'Cliché metaphor', note: 'Name the actual parts instead.' },
  { re: /\ba testament to\b/gi, replace: 'evidence of', label: 'Cliché phrase', note: 'Point straight to the evidence.' },
  { re: /\bplays a (?:pivotal|crucial|vital) role in\b/gi, replace: 'shapes', label: 'Overused phrase', note: 'Say specifically how it matters.' },
  { re: /\bstands as a beacon of\b/gi, replace: 'represents', label: 'Cliché metaphor', note: 'Use a grounded description.' },
  { re: /\butilize(?:s|d)?\b/gi, replace: 'use', label: 'Inflated diction', note: '"Use" is cleaner and stronger than "utilize".' },
  { re: /\butilizing\b/gi, replace: 'using', label: 'Inflated diction', note: '"Using" reads more naturally.' },
  { re: /\bfacilitate(?:s|d)?\b/gi, replace: 'help', label: 'Inflated diction', note: 'Plain verbs keep essays crisp.' },
  { re: /\bcommence(?:s|d)?\b/gi, replace: 'start', label: 'Inflated diction', note: 'Everyday phrasing works better in most essays.' },
  { re: /\bmultifaceted\b/gi, replace: 'complex', label: 'Buzzword', note: 'Better yet, name the specific sides of the issue.' },
  { re: /\ba (?:myriad|plethora) of\b/gi, replace: 'many', label: 'Inflated diction', note: 'Give an exact number if you have one.' },
  { re: /\bgame[- ]changer\b/gi, replace: 'major shift', label: 'Buzzword', note: 'Explain what changed and why it matters.' },
  { re: /\bunlock(?:ing)? the (?:full )?potential of\b/gi, replace: 'improve', label: 'Buzzword', note: 'Be specific about the outcome.' },
  { re: /\bin the realm of\b/gi, replace: 'in', label: 'Wordy phrase', note: 'Trim unnecessary prepositions.' },
  { re: /\bserves as a\b/gi, replace: 'is a', label: 'Wordy verb', note: 'Active, direct verbs read better.' },
  { re: /\bdue to the fact that\b/gi, replace: 'because', label: 'Wordy phrase', note: 'Replace 5 words with 1.' },
  { re: /\bin order to\b/gi, replace: 'to', label: 'Wordy phrase', note: 'Tighten sentence flow.' },
  { re: /\bat this point in time\b/gi, replace: 'now', label: 'Wordy phrase', note: 'Use "now" or a real date.' },
  { re: /\bhas the ability to\b/gi, replace: 'can', label: 'Wordy phrase', note: 'Shorter verbs sharpen arguments.' },
  { re: /\bvery unique\b/gi, replace: 'unique', label: 'Redundant modifier', note: '"Unique" already means one of a kind.' },
];

export const SKETCH_COLORS = ['#38bdf8', '#f8fafc', '#0f172a', '#fb7185', '#30d158', '#ffd60a', '#a855f7', '#de5833'];

export const TRACKS = [
  { name: 'Golden Hour Chill', notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63] },
  { name: 'Sunset Synth', notes: [220.0, 261.63, 329.63, 440.0, 329.63, 293.66] },
];
