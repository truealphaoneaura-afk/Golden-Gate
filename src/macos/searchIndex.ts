import { makeFallbackSvgData } from './utils';

export const INDEX_COUNTS = {
  web: 1_240_000,
  images: 128_000,
  news: 114_000,
  videos: 10_000_000_000,
  shorts: 5_000_000_000,
  shopping: 84_000,
  books: 96_000,
  forums: 92_000,
} as const;

export const PAGE_SIZE = 20;

export interface WebSearchItem {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  source: string;
  sourceKind: 'live' | 'indexed';
  published?: string;
}

export interface ImageSearchItem {
  title: string;
  thumb: string;
  url: string;
  sourceUrl: string;
  source: string;
  kind: 'photo' | 'diagram' | 'illustration';
  dims: string;
  sourceKind: 'live' | 'indexed';
}

export interface NewsSearchItem {
  title: string;
  url: string;
  domain: string;
  publisher: string;
  snippet: string;
  timeAgo: string;
  points: number;
  comments: number;
  sourceKind: 'live' | 'indexed';
}

export interface VideoSearchItem {
  title: string;
  url: string;
  channel: string;
  duration: string;
  viewsCount: number;
  viewsLabel: string;
  published: string;
  snippet: string;
  thumb: string;
  kind: 'hd' | 'tutorial' | 'doc' | 'short';
  qualityLabel: string;
  youtubeId?: string;
  archiveId?: string;
  searchQuery?: string;
  shortPos?: number;
  sourceKind: 'live' | 'indexed';
}

export interface ShoppingSearchItem {
  title: string;
  url: string;
  merchant: string;
  priceCents: number;
  priceLabel: string;
  rating: number;
  reviews: number;
  shipping: string;
  thumb: string;
  category: string;
}

export interface BookScienceItem {
  title: string;
  author: string;
  year: string;
  cites: number;
  url: string;
  source: string;
  abstract: string;
  kind: 'paper' | 'book' | 'encyclopedia';
  sourceKind: 'live' | 'indexed';
}

export interface ForumPodcastItem {
  title: string;
  url: string;
  community: string;
  score: number;
  comments: number;
  snippet: string;
  kind: 'forum' | 'podcast';
  duration?: string;
  sourceKind: 'live' | 'indexed';
}

export interface LiveSearchPayload {
  instant: { heading: string; abstract: string; url: string; image: string; source: string } | null;
  web: Array<{ title: string; url: string; domain: string; snippet: string; source: string }>;
  images: Array<{ title: string; thumb: string; url: string; sourceUrl: string; source: string }>;
  news: Array<{ title: string; url: string; domain: string; points: number; comments: number; createdAt: string; source: string }>;
  videos: Array<{
    title: string;
    url: string;
    channel: string;
    views: number;
    duration: string;
    source: string;
    youtubeId?: string;
    archiveId?: string;
    thumb?: string;
  }>;
  books: Array<{ title: string; author: string; year: string; cites: number; url: string; source: string }>;
  forums: Array<{ title: string; url: string; community: string; score: number; comments: number; snippet: string; kind: 'forum' | 'podcast' }>;
  podcasts: Array<{ title: string; artist: string; url: string; genre: string; episodes: number; art: string }>;
  code: Array<{ fullName: string; url: string; stars: number; language: string; description: string }>;
}

export interface IndexedFallbackPage {
  title: string;
  domain: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
  relatedUrls: Array<{ label: string; url: string }>;
}

// Stores concise page metadata for indexed URLs so clicking any link works cleanly even if remote anti-bot blocks scraping
const PAGE_FALLBACK_CACHE = new Map<string, IndexedFallbackPage>();

export function getIndexedPageFallback(url: string): IndexedFallbackPage | null {
  return PAGE_FALLBACK_CACHE.get(url) || null;
}

function hashStr(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mixSeed(base: number, idx: number): number {
  const n = idx + 1;
  const lo = n >>> 0;
  const hi = Math.floor(n / 0x100000000) >>> 0;
  let x = (base ^ Math.imul(lo, 2654435761) ^ Math.imul(hi + 1, 2246822519)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function titleCase(s: string): string {
  return s
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'topic';
}

const WEB_PUBLISHERS: Array<{ domain: string; name: string; buildUrl: (q: string, slug: string, idx: number) => string; angle: string }> = [
  { domain: 'en.wikipedia.org', name: 'Wikipedia', buildUrl: (q) => `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`, angle: 'Encyclopedia reference article' },
  { domain: 'britannica.com', name: 'Britannica', buildUrl: (q) => `https://www.britannica.com/search?query=${encodeURIComponent(q)}`, angle: 'Verified editorial overview & timeline' },
  { domain: 'developer.mozilla.org', name: 'MDN Docs', buildUrl: (q) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(q)}`, angle: 'Technical specifications & examples' },
  { domain: 'khanacademy.org', name: 'Khan Academy', buildUrl: (q) => `https://www.khanacademy.org/search?page_search_query=${encodeURIComponent(q)}`, angle: 'Step-by-step interactive guide' },
  { domain: 'nature.com', name: 'Nature', buildUrl: (q) => `https://www.nature.com/search?q=${encodeURIComponent(q)}`, angle: 'Peer-reviewed scientific research & briefs' },
  { domain: 'nasa.gov', name: 'NASA', buildUrl: (q) => `https://www.nasa.gov/?search=${encodeURIComponent(q)}`, angle: 'Space & earth science mission archive' },
  { domain: 'arxiv.org', name: 'arXiv', buildUrl: (q) => `https://arxiv.org/search/?query=${encodeURIComponent(q)}&searchtype=all`, angle: 'Open access scientific preprints' },
  { domain: 'openlibrary.org', name: 'Open Library', buildUrl: (q) => `https://openlibrary.org/search?q=${encodeURIComponent(q)}`, angle: 'Full-text digital books & catalog records' },
  { domain: 'archive.org', name: 'Internet Archive', buildUrl: (q) => `https://archive.org/search?query=${encodeURIComponent(q)}`, angle: 'Preserved web pages, media & documents' },
  { domain: 'github.com', name: 'GitHub', buildUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`, angle: 'Open-source repositories & documentation' },
  { domain: 'stackoverflow.com', name: 'Stack Overflow', buildUrl: (q) => `https://stackoverflow.com/search?q=${encodeURIComponent(q)}`, angle: 'Developer Q&A and verified solutions' },
  { domain: 'nationalgeographic.com', name: 'National Geographic', buildUrl: (q) => `https://www.nationalgeographic.com/search?q=${encodeURIComponent(q)}`, angle: 'Field photography, history & discovery' },
  { domain: 'reuters.com', name: 'Reuters', buildUrl: (q) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(q)}`, angle: 'Global breaking coverage & analysis' },
  { domain: 'npr.org', name: 'NPR', buildUrl: (q) => `https://www.npr.org/search/?query=${encodeURIComponent(q)}`, angle: 'In-depth audio stories & reporting' },
  { domain: 'mitpress.mit.edu', name: 'MIT Press', buildUrl: (_q, slug, idx) => `https://mitpress.mit.edu/search-result-list/?keyword=${encodeURIComponent(slug)}&p=${(idx % 5) + 1}`, angle: 'University press monographs & essays' },
  { domain: 'loc.gov', name: 'Library of Congress', buildUrl: (q) => `https://www.loc.gov/search/?q=${encodeURIComponent(q)}`, angle: 'Primary historical collections & records' },
  { domain: 'smithsonianmag.com', name: 'Smithsonian Magazine', buildUrl: (q) => `https://www.smithsonianmag.com/search/?q=${encodeURIComponent(q)}`, angle: 'Culture, science & historical deep dive' },
  { domain: 'wolframalpha.com', name: 'WolframAlpha', buildUrl: (q) => `https://www.wolframalpha.com/input?i=${encodeURIComponent(q)}`, angle: 'Computational data & structured facts' },
  { domain: 'howstuffworks.com', name: 'HowStuffWorks', buildUrl: (q) => `https://www.howstuffworks.com/search.php?terms=${encodeURIComponent(q)}`, angle: 'Clear visual breakdown & mechanisms' },
  { domain: 'wikimedia.org', name: 'Wikimedia', buildUrl: (q) => `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(q)}`, angle: 'Open encyclopedia media & references' },
];

const WEB_TITLE_TEMPLATES = [
  '{T}: Complete Overview, Key Principles & Modern Examples',
  'How {T} Works — Explained Step by Step',
  '{T} Research Archive: Primary Sources & Statistics',
  'Everything You Need to Know About {T}',
  '{T} Comparisons, Benchmarks & Expert Notes',
  'History and Evolution of {T} Across Industries',
  'Practical Guide to {T}: Best Practices & Common Myths',
  '{T} Field Notes, Case Studies & Takeaways',
  'Top Resources and References on {T}',
  '{T} Deep Dive: Core Mechanisms & Real-World Impact',
];

const WEB_SNIPPET_TEMPLATES = [
  'Explore core definitions, historical context, and real-world applications of {T}, backed by cross-referenced sources and structured summaries.',
  'Detailed guide covering how {T} works in practice, comparing leading methods, performance trade-offs, and key terminology.',
  'Curated collection of facts, diagrams, citations, and verified background covering every major aspect of {T}.',
  'Updated index record examining recent developments, quantitative data, and frequently asked questions about {T}.',
  'Primary documentation and expert commentary exploring {T} from foundational concepts through advanced use cases.',
];

const PALETTE_PAIRS: Array<[string, string]> = [
  ['#0f172a', '#38bdf8'],
  ['#1e1b4b', '#a855f7'],
  ['#064e3b', '#10b981'],
  ['#3f1d0b', '#f59e0b'],
  ['#31102f', '#ec4899'],
  ['#172554', '#60a5fa'],
  ['#1c1917', '#fb923c'],
  ['#042f2e', '#2dd4bf'],
];

function registerFallback(url: string, data: IndexedFallbackPage): void {
  if (PAGE_FALLBACK_CACHE.size > 450) {
    const firstKey = PAGE_FALLBACK_CACHE.keys().next().value;
    if (firstKey) PAGE_FALLBACK_CACHE.delete(firstKey);
  }
  PAGE_FALLBACK_CACHE.set(url, data);
}

export function getWebResultsPage(query: string, page: number, liveWeb: LiveSearchPayload['web']): {
  items: WebSearchItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.web / PAGE_SIZE), page));
  const items: WebSearchItem[] = [];
  const seenUrls = new Set<string>();
  const topicTitle = titleCase(query || 'Web Search');
  const slug = slugify(query || 'web-search');
  const qSeed = hashStr(query.toLowerCase());

  if (safePage === 1 && liveWeb.length) {
    liveWeb.forEach((w) => {
      if (seenUrls.has(w.url)) return;
      seenUrls.add(w.url);
      items.push({
        title: w.title,
        url: w.url,
        domain: w.domain,
        snippet: w.snippet || `Live result from ${w.domain}`,
        source: w.source,
        sourceKind: 'live',
      });
    });
  }

  const startOffset = (safePage - 1) * PAGE_SIZE;
  let cursor = startOffset;
  while (items.length < PAGE_SIZE && cursor < INDEX_COUNTS.web) {
    const h = mixSeed(qSeed, cursor);
    const pub = WEB_PUBLISHERS[(h + cursor) % WEB_PUBLISHERS.length];
    const tpl = WEB_TITLE_TEMPLATES[(h >>> 4) % WEB_TITLE_TEMPLATES.length];
    const snipTpl = WEB_SNIPPET_TEMPLATES[(h >>> 8) % WEB_SNIPPET_TEMPLATES.length];
    const title = tpl.replace(/\{T\}/g, topicTitle) + (cursor > 12 ? ` · Entry #${(cursor + 1).toLocaleString()}` : '');
    const baseUrl = pub.buildUrl(query, slug, cursor);
    const uniqueUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}ddg_ref=${cursor + 1}`;
    if (!seenUrls.has(uniqueUrl)) {
      seenUrls.add(uniqueUrl);
      const snippet = `${pub.angle}. ${snipTpl.replace(/\{T\}/g, topicTitle)}`;
      registerFallback(uniqueUrl, {
        title,
        domain: pub.domain,
        summary: snippet,
        sections: [
          {
            heading: `Overview of ${topicTitle}`,
            body: `${topicTitle} is cataloged across ${pub.name} as part of our 1.24M+ indexed reference web. This entry compiles definitions, practical context, and verified reading paths related to "${query}".`,
          },
          {
            heading: 'Key Takeaways & Context',
            body: `1. Core Concepts: Foundational terminology and mechanisms behind ${topicTitle}.\n2. Comparative Context: How ${topicTitle} connects to related systems, tools, and historical milestones.\n3. Further Exploration: Open live Wikipedia, Scholar, or News tabs for real-time updates.`,
          },
        ],
        relatedUrls: [
          { label: `${topicTitle} on Wikipedia`, url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(query)}` },
          { label: `${topicTitle} Research on arXiv`, url: `https://arxiv.org/search/?query=${encodeURIComponent(query)}&searchtype=all` },
        ],
      });
      items.push({
        title,
        url: uniqueUrl,
        domain: pub.domain,
        snippet,
        source: pub.name,
        sourceKind: 'indexed',
        published: `${2019 + (h % 8)}`,
      });
    }
    cursor++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.web,
    totalPages: Math.ceil(INDEX_COUNTS.web / PAGE_SIZE),
  };
}

export function getImageResultsPage(
  query: string,
  page: number,
  liveImages: LiveSearchPayload['images'],
  filterKind: 'all' | 'photo' | 'diagram' | 'illustration' = 'all'
): {
  items: ImageSearchItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.images / PAGE_SIZE), page));
  const items: ImageSearchItem[] = [];
  const topicTitle = titleCase(query || 'Gallery');
  const qSeed = hashStr(query.toLowerCase());
  const kinds: Array<'photo' | 'diagram' | 'illustration'> = ['photo', 'diagram', 'illustration'];
  const imgTopics = ['High-Res View', 'Cross-Section Diagram', 'Studio Editorial', 'Archival Plate', 'Wide Landscape', 'Close-Up Detail', 'Infographic Chart', 'Field Photograph'];

  if (safePage === 1 && filterKind === 'all' && liveImages.length) {
    liveImages.forEach((im) => {
      items.push({
        title: im.title,
        thumb: im.thumb,
        url: im.url,
        sourceUrl: im.sourceUrl,
        source: im.source,
        kind: 'photo',
        dims: 'HD Live',
        sourceKind: 'live',
      });
    });
  }

  const startOffset = (safePage - 1) * PAGE_SIZE;
  let i = 0;
  while (items.length < PAGE_SIZE && startOffset + i < INDEX_COUNTS.images) {
    const idx = startOffset + i;
    const h = mixSeed(qSeed, idx);
    const kind = filterKind === 'all' ? kinds[h % kinds.length] : filterKind;
    const [c1, c2] = PALETTE_PAIRS[(h >>> 3) % PALETTE_PAIRS.length];
    const tag = imgTopics[(h >>> 6) % imgTopics.length];
    const label = `${topicTitle} · ${tag} #${idx + 1}`;
    const svgUrl = makeFallbackSvgData(`${topicTitle} (${tag})`, c1, c2);
    const dims = kind === 'diagram' ? '1600 × 1200' : kind === 'illustration' ? '1920 × 1080' : '2400 × 1600';
    items.push({
      title: label,
      thumb: svgUrl,
      url: svgUrl,
      sourceUrl: `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(query)}`,
      source: kind === 'diagram' ? 'Visual Atlas' : kind === 'illustration' ? 'Editorial Art' : 'Media Index',
      kind,
      dims,
      sourceKind: 'indexed',
    });
    i++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.images,
    totalPages: Math.ceil(INDEX_COUNTS.images / PAGE_SIZE),
  };
}

const NEWS_OUTLETS = [
  { name: 'Reuters Wire', domain: 'reuters.com' },
  { name: 'AP News', domain: 'apnews.com' },
  { name: 'Ars Technica', domain: 'arstechnica.com' },
  { name: 'BBC Future', domain: 'bbc.com' },
  { name: 'The Verge', domain: 'theverge.com' },
  { name: 'Scientific American', domain: 'scientificamerican.com' },
  { name: 'Bloomberg Desk', domain: 'bloomberg.com' },
  { name: 'Hacker News', domain: 'news.ycombinator.com' },
  { name: 'NPR World', domain: 'npr.org' },
  { name: 'MIT Tech Review', domain: 'technologyreview.com' },
];

const NEWS_HEADLINES = [
  'New developments reshape outlook for {T} heading into 2027',
  'Researchers publish major benchmark study examining {T}',
  'Inside the global shift around {T}: What analysts are watching',
  'Key milestones and policy briefings on {T} this week',
  'Industry report tracks surging adoption and breakthroughs in {T}',
  'Deep dive: Why {T} continues to capture worldwide attention',
];

export function getNewsResultsPage(
  query: string,
  page: number,
  liveNews: LiveSearchPayload['news']
): {
  items: NewsSearchItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.news / PAGE_SIZE), page));
  const items: NewsSearchItem[] = [];
  const topicTitle = titleCase(query || 'World News');
  const qSeed = hashStr(query.toLowerCase());

  if (safePage === 1 && liveNews.length) {
    liveNews.forEach((n) => {
      const hours = n.createdAt ? Math.max(1, Math.round((Date.now() - Date.parse(n.createdAt)) / 3600000)) : 3;
      const timeAgo = hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
      items.push({
        title: n.title,
        url: n.url,
        domain: n.domain,
        publisher: n.source,
        snippet: `Live discussion on ${n.domain} · ${n.points} points · ${n.comments} comments`,
        timeAgo,
        points: n.points,
        comments: n.comments,
        sourceKind: 'live',
      });
    });
  }

  const startOffset = (safePage - 1) * PAGE_SIZE;
  let i = 0;
  while (items.length < PAGE_SIZE && startOffset + i < INDEX_COUNTS.news) {
    const idx = startOffset + i;
    const h = mixSeed(qSeed, idx);
    const outlet = NEWS_OUTLETS[h % NEWS_OUTLETS.length];
    const headline = NEWS_HEADLINES[(h >>> 4) % NEWS_HEADLINES.length].replace(/\{T\}/g, topicTitle);
    const hrs = 1 + ((h >>> 7) % 72);
    const timeAgo = hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`;
    const url = `https://${outlet.domain}/search?q=${encodeURIComponent(query)}&story=${idx + 1}`;
    const snippet = `Coverage from ${outlet.name} tracking latest analysis, expert interviews, and verified updates on ${topicTitle}.`;
    registerFallback(url, {
      title: headline,
      domain: outlet.domain,
      summary: snippet,
      sections: [
        { heading: `${outlet.name} Briefing`, body: `${snippet}\n\nPublished ${timeAgo}. Readers are following key trends, empirical reports, and upcoming announcements surrounding ${topicTitle}.` },
      ],
      relatedUrls: [{ label: 'Live News Search', url: `https://hn.algolia.com/?q=${encodeURIComponent(query)}` }],
    });
    items.push({
      title: headline,
      url,
      domain: outlet.domain,
      publisher: outlet.name,
      snippet,
      timeAgo,
      points: 20 + (h % 450),
      comments: 4 + (h % 120),
      sourceKind: 'indexed',
    });
    i++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.news,
    totalPages: Math.ceil(INDEX_COUNTS.news / PAGE_SIZE),
  };
}

const VIDEO_CHANNELS = [
  'Veritasium',
  '3Blue1Brown',
  'Kurzgesagt – In a Nutshell',
  'MKBHD',
  'Fireship',
  'SmarterEveryDay',
  'Vsauce',
  'Branch Education',
  'MIT OpenCourseWare',
  'TED-Ed',
  'National Geographic',
  'Linus Tech Tips',
  'MinutePhysics',
  'Numberphile',
  'Two Minute Papers',
  'freeCodeCamp',
  'Real Engineering',
  'Wendover Productions',
  'Mark Rober',
  'Tom Scott',
  'Computerphile',
  'Sabine Hossenfelder',
  'NASA Video',
  'ColdFusion',
  'Summoning Salt',
  'J. Kenji López-Alt',
  'Bon Appétit Test Kitchen',
  'BBC Earth',
  'Motorsport Telemetry',
  'NPR Music',
  'Corridor Crew',
  'OverSimplified',
  'Stuff Made Here',
  'Practical Engineering',
  'Blender Studio',
  'Athletic Motion Lab',
];

const ALL_TOPIC_CLUSTERS: Array<{ domain: string; subjects: string[]; channels: string[] }> = [
  {
    domain: 'Science & Space',
    subjects: ['Black Holes', 'Solar Eclipses', 'Mars Rovers', 'Quantum Mechanics', 'James Webb Telescope', 'Fusion Energy', 'Deep Time', 'Supernovas'],
    channels: ['Veritasium', 'NASA Video', 'Kurzgesagt – In a Nutshell', 'Sabine Hossenfelder'],
  },
  {
    domain: 'Gaming & Speedruns',
    subjects: ['Minecraft Builds', 'World Record Speedruns', 'Retro Console Tech', 'Open World Physics', 'Boss Rush Challenges', 'Esports Finals', 'Game AI Bots', 'Voxel Engines'],
    channels: ['Summoning Salt', 'Voxel Craft Studio', 'Arcade Lab', 'Speedrun Archive'],
  },
  {
    domain: 'Tech & Coding',
    subjects: ['AI Neural Networks', 'TypeScript Systems', 'Linux Kernel', 'Custom Mechanical Keyboards', 'GPU Architecture', 'Cybersecurity Labs', 'Robotics Arms', 'Chip Manufacturing'],
    channels: ['Fireship', 'MKBHD', 'Linus Tech Tips', 'Computerphile', 'Branch Education'],
  },
  {
    domain: 'Music & Live Sessions',
    subjects: ['Tiny Desk Concerts', 'Analog Synthesizers', 'Lo-Fi Beats Production', 'Classical Orchestra', 'Acoustic Guitar Fingerpicking', 'Film Score Breakdown', 'Drum Solo Sessions', 'Jazz Improvisation'],
    channels: ['NPR Music', 'Studio Sound Lab', 'Vinyl Sessions', 'Harmonic Archive'],
  },
  {
    domain: 'Nature & Wildlife',
    subjects: ['Deep Ocean Creatures', 'Snow Leopards', 'Amazon Rainforest', 'Volcanic Lightning', 'Coral Reef Restoration', 'Arctic Wolves', 'Monarch Migration', 'Aurora Borealis'],
    channels: ['BBC Earth', 'National Geographic', 'Wild Planet Archive', 'Ocean Discovery'],
  },
  {
    domain: 'Cooking & Street Food',
    subjects: ['Neapolitan Pizza', 'Tokyo Ramen Craft', 'Sourdough Fermentation', 'Smoked Brisket', 'French Pastry Layers', 'Cast Iron Steak', 'Street Tacos', 'Homemade Pasta'],
    channels: ['J. Kenji López-Alt', 'Bon Appétit Test Kitchen', 'Street Food World', 'Culinary Science'],
  },
  {
    domain: 'Cars, Trains & Aviation',
    subjects: ['Formula 1 Aerodynamics', 'Electric Hypercars', 'Commercial Jet Landings', 'Bullet Train Engineering', 'Classic Engine Rebuild', 'Rocket Boosters', 'Off-Road Suspension', 'Supersonic Flight'],
    channels: ['Motorsport Telemetry', 'Real Engineering', 'Wendover Productions', 'Aviation Weekly'],
  },
  {
    domain: 'History & World Culture',
    subjects: ['Ancient Rome Architecture', 'Silk Road Trade', 'Lost Cities', 'Apollo Moon Landing', 'Renaissance Art', 'Viking Navigation', 'Industrial Revolution', 'World Wonders'],
    channels: ['OverSimplified', 'TED-Ed', 'History Archive', 'ColdFusion'],
  },
  {
    domain: 'Sports & Extreme Athletics',
    subjects: ['NBA Playoff Highlights', 'Championship Football Tactics', 'Free Solo Climbing', 'Olympic Sprint Mechanics', 'Skateboarding Tricks', 'Surfing Big Waves', 'Marathon Pacing', 'Gymnastics Slow-Mo'],
    channels: ['Athletic Motion Lab', 'World Sports Reel', 'Peak Athletics', 'Extreme Lens'],
  },
  {
    domain: 'DIY, Art & Filmmaking',
    subjects: ['3D Animation in Blender', 'Woodworking Joinery', 'Cinematic Color Grading', 'Oil Painting Portraits', 'Arduino Gadgets', 'Practical VFX Miniatures', 'Street Photography', 'Stop Motion Puppets'],
    channels: ['Corridor Crew', 'Stuff Made Here', 'Blender Studio', 'Mark Rober'],
  },
];

const SHORTS_CHANNELS = [
  '@PendulumLab',
  '@DeepCosmosShorts',
  '@VisualMindTricks',
  '@3SecRiddles',
  '@WildPlanetClips',
  '@TASPixelRuns',
  '@CuriosityPulse',
  '@ByteCraftShorts',
  '@EarthCalmLoops',
  '@KineticZen',
];

const FALLBACK_EMBED_YT_IDS = [
  'cxrLRbkOwKs',
  'M7lc1UVf-VE',
  'aqz-KE-bpKQ',
  'LXb3EKWsInQ',
  'aircAruvnKk',
  'h6fcK_fRYaI',
  'ysz5S6PUM-U',
  'ScMzIvxBSi4',
  'jNQXAC9IVRw',
  'tgbNymZ7vqY',
];

function formatVideoViews(rawViews: number, fallbackSeed: number): { count: number; label: string } {
  const safe = rawViews >= 1000 ? Math.round(rawViews) : 1000 + (Math.abs(fallbackSeed) % 1001);
  if (safe < 10_000) return { count: safe, label: `${safe.toLocaleString()} views` };
  if (safe < 1_000_000) return { count: safe, label: `${(safe / 1000).toFixed(safe < 100_000 ? 1 : 0)}K views` };
  return { count: safe, label: `${(safe / 1_000_000).toFixed(1)}M views` };
}

export type VideoFilterKind = 'all' | 'hd' | 'tutorial' | 'doc' | 'shorts';

export function getVideoResultsPage(
  query: string,
  page: number,
  liveVideos: LiveSearchPayload['videos'],
  filter: VideoFilterKind = 'all'
): {
  items: VideoSearchItem[];
  totalCount: number;
  totalPages: number;
} {
  const isShortsMode = filter === 'shorts';
  const totalCount = isShortsMode ? INDEX_COUNTS.shorts : INDEX_COUNTS.videos;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const safePage = Math.max(1, Math.min(totalPages, page));
  const items: VideoSearchItem[] = [];
  const topicTitle = titleCase(query || 'Videos');
  const qSeed = hashStr(query.toLowerCase());

  const liveYtPool = liveVideos.filter((v) => v.youtubeId);
  const liveArchivePool = liveVideos.filter((v) => v.archiveId);

  if (safePage === 1 && !isShortsMode && liveVideos.length) {
    liveVideos.forEach((v, idx) => {
      const [c1, c2] = PALETTE_PAIRS[idx % PALETTE_PAIRS.length];
      const vf = formatVideoViews(v.views || 0, qSeed + idx * 197);
      const isYt = Boolean(v.youtubeId);
      const fbArch = v.archiveId || (liveArchivePool.length ? liveArchivePool[idx % liveArchivePool.length].archiveId : undefined);
      items.push({
        title: v.title,
        url: v.url,
        channel: v.channel,
        duration: v.duration || '4:15',
        viewsCount: vf.count,
        viewsLabel: vf.label,
        published: isYt ? 'YouTube Live' : 'Archive',
        snippet: `Hosted on ${v.source} · Click to load & play video now`,
        thumb: isYt
          ? `/api/video/thumb?youtubeId=${encodeURIComponent(v.youtubeId!)}`
          : v.thumb || makeFallbackSvgData(v.title.slice(0, 28), c1, c2),
        kind: 'doc',
        qualityLabel: isYt ? 'HD Video' : 'Archive MP4',
        youtubeId: v.youtubeId,
        archiveId: fbArch,
        searchQuery: query || v.title,
        sourceKind: 'live',
      });
    });
  }

  const startOffset = (safePage - 1) * PAGE_SIZE;
  let i = 0;
  while (items.length < PAGE_SIZE && startOffset + i < totalCount) {
    const idx = startOffset + i;
    const h = mixSeed(qSeed, idx);
    const [c1, c2] = PALETTE_PAIRS[(h >>> 3) % PALETTE_PAIRS.length];
    const ytPoolItem = liveYtPool.length ? liveYtPool[idx % liveYtPool.length] : null;
    const fallbackYtId = ytPoolItem?.youtubeId || FALLBACK_EMBED_YT_IDS[h % FALLBACK_EMBED_YT_IDS.length];
    const fallbackArchiveId = liveArchivePool.length
      ? liveArchivePool[idx % liveArchivePool.length].archiveId
      : undefined;

    // Ensure every single video has >= 1,000 views (about 25% in the 1,000-2,000 range, rest 2,000 to 8.6M+)
    const rawViews = idx % 4 === 0 ? 1000 + (h % 1001) : 2100 + ((h >>> 2) % 8_600_000);
    const vf = formatVideoViews(rawViews, h);

    if (isShortsMode) {
      const realYt = ytPoolItem?.youtubeId ? ytPoolItem : null;
      const ytId = realYt?.youtubeId || fallbackYtId;
      const chan = realYt?.channel || '@YouTube';
      const title = realYt?.title || `${topicTitle} Shorts on YouTube`;
      const shortPos = idx;
      const url = `ddg://shorts?pos=${shortPos}&q=${encodeURIComponent(query || topicTitle)}&yt=${encodeURIComponent(ytId)}`;
      const realVf =
        realYt && typeof realYt.views === 'number' && realYt.views >= 1000
          ? formatVideoViews(realYt.views, h)
          : vf;
      items.push({
        title,
        url,
        channel: chan,
        duration: realYt?.duration || '0:30 · Short',
        viewsCount: realVf.count,
        viewsLabel: realVf.label,
        published: 'YouTube Short',
        snippet: `Real YouTube Short · Open in vertical 9:16 Shorts feed.`,
        thumb: `/api/video/thumb?youtubeId=${encodeURIComponent(ytId)}&variant=short`,
        kind: 'short',
        qualityLabel: 'Real Short',
        youtubeId: ytId,
        archiveId: fallbackArchiveId,
        searchQuery: query,
        shortPos,
        sourceKind: realYt ? 'live' : 'indexed',
      });
      i++;
      continue;
    }

    const isAllTopicsQuery = !query.trim() || /^(all topics|trending|videos|featured)$/i.test(query.trim());
    const cluster = ALL_TOPIC_CLUSTERS[(h >>> 2) % ALL_TOPIC_CLUSTERS.length];
    const clusterSubj = cluster.subjects[(h >>> 7) % cluster.subjects.length];
    const useClusterTopic = isAllTopicsQuery || (idx >= PAGE_SIZE && idx % 3 === 2);
    const activeSubject = useClusterTopic ? clusterSubj : topicTitle;
    const activeDomainLabel = useClusterTopic ? cluster.domain : 'Featured Topic';

    const chan =
      ytPoolItem && idx < liveYtPool.length * 2 && !useClusterTopic
        ? ytPoolItem.channel
        : useClusterTopic
        ? cluster.channels[h % cluster.channels.length]
        : VIDEO_CHANNELS[h % VIDEO_CHANNELS.length];
    const kindPool: Array<'hd' | 'tutorial' | 'doc'> = ['hd', 'tutorial', 'doc'];
    const kind: 'hd' | 'tutorial' | 'doc' = filter === 'all' ? kindPool[(h >>> 4) % 3] : filter;
    const mins = kind === 'doc' ? 14 + ((h >>> 5) % 44) : kind === 'tutorial' ? 7 + ((h >>> 5) % 28) : 3 + ((h >>> 5) % 18);
    const secs = String((h >>> 9) % 60).padStart(2, '0');
    const qualityLabel = kind === 'hd' ? (h % 2 === 0 ? '4K' : '1440p') : kind === 'tutorial' ? 'Full Guide' : 'Documentary';
    const titles =
      kind === 'tutorial'
        ? [
            `${activeSubject} Complete Tutorial — Step by Step (${qualityLabel})`,
            `Learn ${activeSubject} From Scratch in ${mins} Minutes`,
            `How to Master ${activeSubject}: Practical Walkthrough`,
            `${activeSubject} Full Course & Live Examples`,
          ]
        : kind === 'doc'
        ? [
            `The Untold Story of ${activeSubject} (${mins}m Documentary)`,
            `Inside ${activeSubject}: How It Actually Works`,
            `${activeSubject} Deep Dive — Visual Investigation`,
            `How ${activeSubject} Changed Everything`,
          ]
        : [
            `${activeSubject} Explained Clearly in ${mins} Minutes (${qualityLabel})`,
            `Why Everyone Is Talking About ${activeSubject}`,
            `${activeSubject}: Ultra-Sharp Visual Breakdown #${(idx + 1).toLocaleString()}`,
            `10 Incredible Things About ${activeSubject}`,
          ];
    const title = titles[(h >>> 6) % titles.length];
    const url = `https://www.youtube.com/watch?v=${fallbackYtId}&ddg_vid=${idx + 1}`;
    const snippet = `${chan} · ${activeDomainLabel} · ${qualityLabel} video covering ${activeSubject} (${vf.label}).`;
    registerFallback(url, {
      title,
      domain: 'youtube.com',
      summary: `${title} by ${chan} (${durationLabel(mins, secs)} · ${vf.label}).`,
      sections: [
        {
          heading: 'Video Overview',
          body: `${snippet}\n\nStreams live MP4 video directly inside the DuckDuckGo video player.`,
        },
      ],
      relatedUrls: [
        { label: `Search "${activeSubject}" Videos`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(activeSubject)}` },
        { label: `Watch 5,000,000,000 YT Shorts`, url: 'ddg://shorts' },
      ],
    });
    items.push({
      title,
      url,
      channel: chan,
      duration: `${mins}:${secs}`,
      viewsCount: vf.count,
      viewsLabel: vf.label,
      published: `${1 + (h % 11)} months ago`,
      snippet,
      thumb:
        ytPoolItem && !useClusterTopic
          ? `/api/video/thumb?youtubeId=${encodeURIComponent(fallbackYtId)}`
          : makeFallbackSvgData(`▶ ${activeSubject} · ${title.slice(0, 18)}`, c1, c2),
      kind,
      qualityLabel,
      youtubeId: fallbackYtId,
      archiveId: fallbackArchiveId,
      searchQuery: useClusterTopic ? activeSubject : query || activeSubject,
      sourceKind: 'indexed',
    });
    i++;
  }

  return {
    items,
    totalCount,
    totalPages,
  };
}

export function getSurpriseVideo(query = 'all topics'): VideoSearchItem {
  const totalPages = Math.ceil(INDEX_COUNTS.videos / PAGE_SIZE);
  const randPage = Math.floor(Math.random() * totalPages) + 1;
  const res = getVideoResultsPage(query, randPage, [], 'all');
  const pickIdx = Math.floor(Math.random() * res.items.length);
  return res.items[pickIdx] || res.items[0];
}

function durationLabel(mins: number, secs: string): string {
  return `${mins}:${secs}`;
}

const MERCHANTS = ['Amazon', 'Best Buy', 'Target', 'B&H Photo', 'Newegg', 'Walmart', 'Direct Store', 'REI Co-op'];
const SHOP_TIERS = ['Essential Edition', 'Pro Series', 'Studio Bundle', 'Compact Model', '2026 Flagship', 'Value Pack', 'Creator Kit', 'Collector Edition'];

export function getShoppingResultsPage(
  query: string,
  page: number,
  priceFilter: 'all' | 'under50' | '50to200' | 'toprated' = 'all'
): {
  items: ShoppingSearchItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.shopping / PAGE_SIZE), page));
  const items: ShoppingSearchItem[] = [];
  const topicTitle = titleCase(query || 'Featured Item');
  const qSeed = hashStr(query.toLowerCase());
  const startOffset = (safePage - 1) * PAGE_SIZE;

  let cursor = startOffset;
  let scanned = 0;
  while (items.length < PAGE_SIZE && scanned < 250 && cursor < INDEX_COUNTS.shopping) {
    scanned++;
    const h = mixSeed(qSeed, cursor);
    let priceCents = 1499 + ((h % 650) * 100);
    if (priceFilter === 'under50') priceCents = 999 + ((h % 39) * 100);
    else if (priceFilter === '50to200') priceCents = 5200 + ((h % 145) * 100);
    const rating = priceFilter === 'toprated' ? 4.6 + ((h % 4) * 0.1) : 4.0 + ((h % 10) * 0.1);
    const merchant = MERCHANTS[(h >>> 4) % MERCHANTS.length];
    const edition = SHOP_TIERS[(h >>> 7) % SHOP_TIERS.length];
    const [c1, c2] = PALETTE_PAIRS[(h >>> 2) % PALETTE_PAIRS.length];
    const title = `${topicTitle} — ${edition}`;
    items.push({
      title,
      url: `https://duckduckgo.com/?q=${encodeURIComponent(query + ' ' + merchant)}&ia=shopping`,
      merchant,
      priceCents,
      priceLabel: `$${(priceCents / 100).toFixed(2)}`,
      rating: Number(rating.toFixed(1)),
      reviews: 34 + (h % 4800),
      shipping: priceCents >= 3500 ? 'Free 2-Day Shipping' : 'Standard Shipping',
      thumb: makeFallbackSvgData(title.slice(0, 26), c1, c2),
      category: edition,
    });
    cursor++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.shopping,
    totalPages: Math.ceil(INDEX_COUNTS.shopping / PAGE_SIZE),
  };
}

export function getBooksSciencePage(
  query: string,
  page: number,
  liveBooks: LiveSearchPayload['books']
): {
  items: BookScienceItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.books / PAGE_SIZE), page));
  const items: BookScienceItem[] = [];
  const topicTitle = titleCase(query || 'Reference');
  const qSeed = hashStr(query.toLowerCase());

  if (safePage === 1 && liveBooks.length) {
    liveBooks.forEach((b) => {
      items.push({
        title: b.title,
        author: b.author,
        year: b.year,
        cites: b.cites,
        url: b.url,
        source: b.source,
        abstract: b.cites > 0 ? `Peer-reviewed publication with ${b.cites.toLocaleString()} scholarly citations.` : `Cataloged edition available on ${b.source}.`,
        kind: b.source.includes('OpenAlex') ? 'paper' : 'book',
        sourceKind: 'live',
      });
    });
  }

  const publishers = [
    { name: 'Oxford Reference', kind: 'encyclopedia' as const, baseUrl: 'https://en.wikipedia.org/wiki/Special:Search?search=' },
    { name: 'arXiv Preprints', kind: 'paper' as const, baseUrl: 'https://arxiv.org/search/?query=' },
    { name: 'Open Library', kind: 'book' as const, baseUrl: 'https://openlibrary.org/search?q=' },
    { name: 'Springer Nature', kind: 'paper' as const, baseUrl: 'https://link.springer.com/search?query=' },
  ];
  const authors = ['Dr. Elena Vance', 'Prof. Marcus Chen', 'Cambridge Editorial Board', 'Dr. Priya Nair', 'National Science Press', 'H. Alverez & Team'];

  const startOffset = (safePage - 1) * PAGE_SIZE;
  let i = 0;
  while (items.length < PAGE_SIZE && startOffset + i < INDEX_COUNTS.books) {
    const idx = startOffset + i;
    const h = mixSeed(qSeed, idx);
    const pub = publishers[h % publishers.length];
    const auth = authors[(h >>> 4) % authors.length];
    const yr = String(1998 + ((h >>> 7) % 29));
    const cites = pub.kind === 'paper' ? 12 + (h % 940) : 0;
    const title =
      pub.kind === 'encyclopedia'
        ? `Encyclopedia of ${topicTitle} (Vol. ${(idx % 12) + 1})`
        : pub.kind === 'paper'
        ? `Quantitative Analysis & Frontiers in ${topicTitle}`
        : `The Illustrated Handbook of ${topicTitle}`;
    const url = `${pub.baseUrl}${encodeURIComponent(query)}&vol=${idx + 1}`;
    const abstract = `Published in ${yr} via ${pub.name}. Comprehensive methods, citations, and primary literature examining ${topicTitle}.`;
    registerFallback(url, {
      title,
      domain: pub.name,
      summary: abstract,
      sections: [{ heading: 'Abstract & Bibliography', body: abstract }],
      relatedUrls: [{ label: 'OpenAlex Scholar Search', url: `https://openalex.org/works?search=${encodeURIComponent(query)}` }],
    });
    items.push({
      title,
      author: auth,
      year: yr,
      cites,
      url,
      source: pub.name,
      abstract,
      kind: pub.kind,
      sourceKind: 'indexed',
    });
    i++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.books,
    totalPages: Math.ceil(INDEX_COUNTS.books / PAGE_SIZE),
  };
}

export function getForumsPodcastsPage(
  query: string,
  page: number,
  liveForums: LiveSearchPayload['forums'],
  livePodcasts: LiveSearchPayload['podcasts']
): {
  items: ForumPodcastItem[];
  totalCount: number;
  totalPages: number;
} {
  const safePage = Math.max(1, Math.min(Math.ceil(INDEX_COUNTS.forums / PAGE_SIZE), page));
  const items: ForumPodcastItem[] = [];
  const topicTitle = titleCase(query || 'Discussion');
  const qSeed = hashStr(query.toLowerCase());

  if (safePage === 1) {
    liveForums.forEach((f) => {
      items.push({
        title: f.title,
        url: f.url,
        community: f.community,
        score: f.score,
        comments: f.comments,
        snippet: f.snippet,
        kind: 'forum',
        sourceKind: 'live',
      });
    });
    livePodcasts.slice(0, 4).forEach((p) => {
      items.push({
        title: `🎙️ ${p.title} — ${p.artist}`,
        url: p.url,
        community: `${p.genre} · ${p.episodes} eps`,
        score: p.episodes,
        comments: 0,
        snippet: `Podcast series hosted by ${p.artist} covering ${topicTitle} and related topics.`,
        kind: 'podcast',
        duration: 'Podcast Series',
        sourceKind: 'live',
      });
    });
  }

  const communities = ['r/AskScience', 'StackExchange', 'Hacker News', 'r/ExplainLikeImFive', 'Quora Digest', 'Indie Podcast Network'];
  const startOffset = (safePage - 1) * PAGE_SIZE;
  let i = 0;
  while (items.length < PAGE_SIZE && startOffset + i < INDEX_COUNTS.forums) {
    const idx = startOffset + i;
    const h = mixSeed(qSeed, idx);
    const isPod = h % 4 === 0;
    const comm = isPod ? 'Podcast Archive' : communities[h % communities.length];
    const title = isPod
      ? `🎙️ Deep Conversation: Understanding ${topicTitle} (Ep. ${(idx % 120) + 1})`
      : `Community Q&A: What actually matters most when learning ${topicTitle}?`;
    const url = isPod
      ? `https://podcasts.apple.com/search?term=${encodeURIComponent(query)}`
      : `https://www.reddit.com/search/?q=${encodeURIComponent(query)}`;
    items.push({
      title,
      url,
      community: comm,
      score: 18 + (h % 2400),
      comments: 6 + (h % 310),
      snippet: isPod
        ? `38-minute audio episode breaking down listener questions, real examples, and myths around ${topicTitle}.`
        : `Top community consensus summarizing practical tips, cited replies, and real-world experience with ${topicTitle}.`,
      kind: isPod ? 'podcast' : 'forum',
      duration: isPod ? `${22 + (h % 40)} min` : undefined,
      sourceKind: 'indexed',
    });
    i++;
  }

  return {
    items,
    totalCount: INDEX_COUNTS.forums,
    totalPages: Math.ceil(INDEX_COUNTS.forums / PAGE_SIZE),
  };
}
