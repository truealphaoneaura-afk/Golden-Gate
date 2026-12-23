import { enterGameFullscreen, exitGameFullscreen, mk } from './utils';
import { playArcadeTone } from './arcade';

export type ShortCategoryId =
  | 'all'
  | 'satisfying'
  | 'space'
  | 'facts'
  | 'optical'
  | 'brain'
  | 'animals'
  | 'gaming'
  | 'tech'
  | 'nature';

export type ShortVisualEngine =
  | 'orbit_pendulum'
  | 'fluid_ripple'
  | 'particle_fireworks'
  | 'dvd_bounce_arena'
  | 'cosmic_zoom'
  | 'tetris_speedrun'
  | 'satisfying_slice'
  | 'beat_equalizer'
  | 'optical_illusion'
  | 'animal_fact_scene'
  | 'space_doc_mini'
  | 'riddle_countdown';

export interface ShortItem {
  id: number;
  displayNum: number;
  category: Exclude<ShortCategoryId, 'all'>;
  categoryLabel: string;
  creator: string;
  title: string;
  beats: [string, string, string];
  likesBase: number;
  viewsBase: number;
  comments: string[];
  engine: ShortVisualEngine;
  palette: [string, string, string];
  seed: number;
  youtubeId?: string;
  shortUrl?: string;
  thumbUrl?: string;
  published?: string;
  isReal?: boolean;
}

export interface LiveShortItem {
  youtubeId: string;
  title: string;
  creator: string;
  views: number;
  published: string;
  url: string;
  thumb: string;
  isReal: true;
}

export const TOTAL_SHORTS_COUNT = 5_000_000_000;

export const SHORT_CATEGORIES: Array<{ id: ShortCategoryId; label: string }> = [
  { id: 'all', label: 'All 5B' },
  { id: 'satisfying', label: 'Satisfying' },
  { id: 'facts', label: 'Mind-Blowing' },
  { id: 'space', label: 'Space' },
  { id: 'optical', label: 'Optical Tricks' },
  { id: 'brain', label: 'Brain Teasers' },
  { id: 'animals', label: 'Animals' },
  { id: 'gaming', label: 'Arcade Speed' },
  { id: 'tech', label: 'Tech & Builds' },
  { id: 'nature', label: 'Nature' },
];

const PALETTES: Array<[string, string, string]> = [
  ['#090d16', '#38bdf8', '#22d3ee'],
  ['#12081c', '#f43f5e', '#fb923c'],
  ['#071915', '#10b981', '#a3e635'],
  ['#130f26', '#818cf8', '#e879f9'],
  ['#1c1108', '#f59e0b', '#fde047'],
  ['#0a1524', '#0ea5e9', '#f472b6'],
  ['#141016', '#fb7185', '#34d399'],
  ['#08101c', '#60a5fa', '#c084fc'],
];

interface TopicBankItem {
  category: Exclude<ShortCategoryId, 'all'>;
  catLabel: string;
  engine: ShortVisualEngine;
  creator: string;
  subjects: string[];
  angles: Array<{
    titleTpl: string;
    beatsTpl: [string, string, string];
    commentTpl: string;
  }>;
}

const TOPIC_BANKS: TopicBankItem[] = [
  {
    category: 'satisfying',
    catLabel: 'Satisfying',
    engine: 'orbit_pendulum',
    creator: '@PendulumLab',
    subjects: [
      '24-Ball Phase Wave',
      'Golden-Ratio Spirograph',
      'Hypnotic Double Pendulum',
      'Harmonic Rose Orbit',
      'Neon Lissajous Weaver',
      'Silk Ribbon Helix',
      'Magnetic Ferrofluid Ring',
      'Chladni Sound Grid',
      '3D Wireframe Torus',
      'Zero-G Marble Track',
    ],
    angles: [
      {
        titleTpl: 'Wait until the {S} snaps into perfect sync',
        beatsTpl: ['Every ball starts slightly faster…', 'Watch chaos turn into pure geometry', 'That split-second alignment at loop end!'],
        commentTpl: 'I could watch this {S} loop for a whole 5-minute render',
      },
      {
        titleTpl: 'Why this {S} breaks your brain in 6 seconds',
        beatsTpl: ['Only 1 phase offset between rings', 'Now notice the spiral illusion emerging', 'Perfect endless loop with zero seams'],
        commentTpl: 'The symmetry on {S} hits pure dopamine',
      },
      {
        titleTpl: '60fps {S} synced to golden-ratio math',
        beatsTpl: ['Ratio = 1.6180339 per orbit', 'Watch the outer trails interlock cleanly', 'Satisfying finish before the reset'],
        commentTpl: 'Wait—did anyone else blink and replay this 4 times?',
      },
      {
        titleTpl: 'Oddly calm {S} stress-relief visualizer',
        beatsTpl: ['Breathe in as the arcs expand…', 'Hold at peak symmetry…', 'Let everything collapse back to center'],
        commentTpl: 'Unironically better than meditation apps',
      },
      {
        titleTpl: 'Hidden star pattern inside {S}',
        beatsTpl: ['Focus on the center pivot dot', 'Count the petals forming around the edge', 'Every pass draws a tighter mandala'],
        commentTpl: '10/10 geometry, zero notes',
      },
    ],
  },
  {
    category: 'satisfying',
    catLabel: 'Satisfying',
    engine: 'dvd_bounce_arena',
    creator: '@CornerHitClub',
    subjects: [
      'Neon Polygon Bounce',
      'Pixel Cube Corner Hunt',
      'Elastic Laser Puck',
      'Laser-Grid Ricochet',
      'Gravity Pinball Orb',
      'Chrome Sphere Arena',
      'Sonic Prism Splitter',
      'Hexagon Cage Breaker',
      'Turbo Brick Sweeper',
      'Bouncing Star Shard',
    ],
    angles: [
      {
        titleTpl: 'Will the {S} finally hit the corner?',
        beatsTpl: ['Wait for it… super close on wall 2', 'Speed increases +4% every bounce!', 'YES! Direct corner bullseye'],
        commentTpl: 'When the {S} nailed that corner my whole soul cheered',
      },
      {
        titleTpl: '{S} gets faster on EVERY single wall touch',
        beatsTpl: ['Starting gentle at 1x velocity…', 'Wait until bounce #12 kicks in', 'Warp trail unlocked!'],
        commentTpl: 'Bounce #10 went straight into hyperspeed',
      },
      {
        titleTpl: '100% impossible not to finish watching {S}',
        beatsTpl: ['Just one tiny gap left in the ring', 'Watch that razor-thin save off the rail', 'Cleanest rebound trajectory ever'],
        commentTpl: 'This kept me hooked the entire image wait',
      },
      {
        titleTpl: '{S} vs shrinking neon boundary',
        beatsTpl: ['Walls slowly close inward…', 'Less space = double the ricochets', 'Can it escape before closing?'],
        commentTpl: 'The closing walls anxiety is real lol',
      },
      {
        titleTpl: 'Why {S} physics feels SO crisp at 60fps',
        beatsTpl: ['Micro particle sparks on every impact', 'Color shifts across the spectrum', 'Loop ends right on the reset strike'],
        commentTpl: 'Every spark on the corner hit was chef kiss',
      },
    ],
  },
  {
    category: 'space',
    catLabel: 'Space',
    engine: 'space_doc_mini',
    creator: '@DeepCosmosShorts',
    subjects: [
      'Saturn Rings Disappearing',
      'Diamond Rain on Neptune',
      'Why Uranus Spins Sideways',
      'Rogue Planet drifting alone',
      'Olympus Mons vs Everest',
      'Black Hole Time Dilation',
      'Jupiters 350-Year Storm',
      '1 Day on Venus = 1 Year',
      'Neutron Star Teaspoon Weight',
      'Voyager 1 Golden Record',
    ],
    angles: [
      {
        titleTpl: 'Terrifying fact about {S} in 10 seconds',
        beatsTpl: ['Scientists recently measured this wild scale:', '{S} completely breaks Earth intuition', 'Space really does not care about normal physics'],
        commentTpl: 'Still blows my mind how huge {S} actually is',
      },
      {
        titleTpl: 'What happens if you stood near {S}?',
        beatsTpl: ['Second 1: gravity & pressure spike fast', 'Second 5: light bends around the horizon', 'Your watch ticks slower than anyone on Earth'],
        commentTpl: 'Space shorts hit different while waiting',
      },
      {
        titleTpl: 'The wildest secret behind {S}',
        beatsTpl: ['Most textbooks skip this insane detail…', 'At cosmic scale, {S} flips everything upside down', 'Still happening silently right now'],
        commentTpl: 'Wait is that actually real?? Wild',
      },
      {
        titleTpl: 'Scale check: Earth next to {S}',
        beatsTpl: ['Look at that tiny blue speck in orbit', 'Zoom out 10x further…', 'We live in a ridiculously big neighborhood'],
        commentTpl: 'Never gets old seeing Earth for scale',
      },
      {
        titleTpl: 'How NASA first discovered {S}',
        beatsTpl: ['A tiny wobble in telemetry data gave it away', 'One flyby confirmed the impossible theory', 'Now one of astronomy’s coolest mysteries'],
        commentTpl: 'NASA engineers in the 70s were built different',
      },
    ],
  },
  {
    category: 'space',
    catLabel: 'Space',
    engine: 'cosmic_zoom',
    creator: '@WarpTelemetry',
    subjects: [
      'Wormhole Starfield Dive',
      'Andromeda 2.5M Light-Years',
      'Pulsar Lighthouse Beam',
      'Kuiper Belt Ice Rings',
      'Supernova Shockwave Shell',
      'Solar Flare Magnetic Loop',
      'Exoplanet Twin-Sun Sunset',
      'Orion Nebula Nursery',
      'Event Horizon Photon Ring',
      'Deep Field Galaxy Cluster',
    ],
    angles: [
      {
        titleTpl: 'Flying straight through {S} at 99% light speed',
        beatsTpl: ['Initiating warp star-stretch…', 'Notice stars shift blue ahead of the hull', 'Clear pass through {S} core!'],
        commentTpl: 'Put this in fullscreen ⛶ immediately',
      },
      {
        titleTpl: 'POV: Drone drop into {S}',
        beatsTpl: ['Brace for gravitational lensing…', 'Dust lanes glowing along the rim', 'Entering deep-space quiet zone'],
        commentTpl: 'Instant sci-fi movie opening vibe',
      },
      {
        titleTpl: 'If human eyes could see {S} in full color',
        beatsTpl: ['Infrared + ultraviolet compressed into visible glow', 'Shockwaves rippling outward at 4,000 km/s', 'Cosmic art painted by gravity alone'],
        commentTpl: 'I want my GIF generator to make something like {S}',
      },
      {
        titleTpl: 'Counting 10,000 galaxies past {S}',
        beatsTpl: ['Every bright dot here isn’t a star…', 'It’s an entire galaxy with billions of suns', 'Keep zooming deeper into the dark'],
        commentTpl: 'Makes waiting for AI feel super chill',
      },
      {
        titleTpl: '6-second trip around {S}',
        beatsTpl: ['3… 2… 1… slingshot boost!', 'Whip around the gravity well', 'Locked back on course'],
        commentTpl: 'Smooth 60fps star tunnel!',
      },
    ],
  },
  {
    category: 'optical',
    catLabel: 'Optical Tricks',
    engine: 'optical_illusion',
    creator: '@VisualMindTricks',
    subjects: [
      'Spinning Moiré Vortex',
      'Rotating Snake Illusion',
      'Hidden Color Afterimage',
      'Breathing Checkerboard Grid',
      'Impossible Rotating Ring',
      'Tunnel Depth Strobe',
      'Hypnotic Spiral Contrast',
      'Parallax Floating Square',
      'Phantom Motion Wheel',
      'Center-Dot Focus Warp',
    ],
    angles: [
      {
        titleTpl: 'Stare at the center dot — {S} isn’t actually moving!',
        beatsTpl: ['Keep your eyes locked on the white dot…', 'Your peripheral vision invents motion!', 'Look slightly away and watch it freeze'],
        commentTpl: 'Bro my eyes literally refused to believe it',
      },
      {
        titleTpl: '94% of people see the wrong speed on {S}',
        beatsTpl: ['Is it rotating clockwise or counter-clockwise?', 'Blink twice without breaking focus…', 'Your brain just flipped the direction!'],
        commentTpl: 'Just flipped directions mid-blink wtf',
      },
      {
        titleTpl: '5-second focus test: {S}',
        beatsTpl: ['Focus only on the crosshair for 4 seconds…', 'Wait for the contrast shift…', 'Did your screen look like it breathed?'],
        commentTpl: 'Worked way better than expected',
      },
      {
        titleTpl: 'Why cameras see {S} differently than your eye',
        beatsTpl: ['High-contrast stripes overload edge neurons', 'That creates ghost ripples across the screen', 'Nature’s oldest rendering bug!'],
        commentTpl: 'Brain GPU throttling at 100% right now',
      },
      {
        titleTpl: 'Cleanest {S} pattern trick on Shorts',
        beatsTpl: ['Two identical grids, shifted 3 degrees…', 'Suddenly a 3D wave glides across the middle', 'Zero CGI tricks — pure geometry!'],
        commentTpl: 'Moiré physics never misses',
      },
    ],
  },
  {
    category: 'brain',
    catLabel: 'Brain Teasers',
    engine: 'riddle_countdown',
    creator: '@3SecRiddles',
    subjects: [
      'The Missing Cent Paradox',
      'Lily Pad Doubling Pond',
      'Bat and Ball $1.10 Trap',
      'Monty Hall Door Switch',
      'Two Trains & A Fly',
      'The Twin Bridges Lock',
      'Fastest Light-Switch Room',
      'Odd Coin in 2 Weighings',
      '100 Lockers Toggle Trick',
      'Birthday Paradox 23-Room',
    ],
    angles: [
      {
        titleTpl: 'Only 12% solve {S} before the timer hits 0!',
        beatsTpl: ['Pause & think fast — clock is ticking…', 'Careful! Your first instinct is probably a trap', 'Reveal: Check the math upside down — mind blown!'],
        commentTpl: 'Got tricked by {S} every single time in school',
      },
      {
        titleTpl: 'Beat the 6s clock: {S}',
        beatsTpl: ['Read the clue carefully before guessing…', '3… 2… lock in your answer!', 'Boom! Drop whether you got it right'],
        commentTpl: 'Got it right with 1 second left!',
      },
      {
        titleTpl: 'The trick behind {S} nobody explains clearly',
        beatsTpl: ['Everyone guesses 50% automatically…', 'Until you count the hidden branching paths', 'Once you see the trick you never miss it'],
        commentTpl: 'Finally someone explained {S} cleanly',
      },
      {
        titleTpl: 'Can you outsmart {S}?',
        beatsTpl: ['Wait—don’t trust rounded numbers here!', 'Watch the ratio flip on step two', 'Clever logic wins every time'],
        commentTpl: 'Wait that’s actually genius',
      },
      {
        titleTpl: 'Genius check while your AI builds: {S}',
        beatsTpl: ['Quick mental warm-up while waiting…', 'Double-check your assumption at half-time!', 'Solved? Scroll up for another brain teaser'],
        commentTpl: 'Way better than staring at a loading spinner',
      },
    ],
  },
  {
    category: 'animals',
    catLabel: 'Animals',
    engine: 'animal_fact_scene',
    creator: '@WildPlanetClips',
    subjects: [
      'Mantis Shrimp Punch Speed',
      'Octopus 3-Heart Blue Blood',
      'Owl Silent Wing Feathers',
      'Hummingbird Backward Flight',
      'Crows Remembering Human Faces',
      'Sea Otters Holding Hands',
      'Dolphin Signature Name Whistles',
      'Peregrine Falcon 240mph Dive',
      'Axolotl Full Brain Regrowth',
      'Penguin Pebble Proposal',
    ],
    angles: [
      {
        titleTpl: 'Why {S} makes nature totally OP',
        beatsTpl: ['Check out this biological superpower:', '{S} breaks every normal animal rule', 'Evolution really spent all skill points here'],
        commentTpl: 'Nature designers were cooking with {S}',
      },
      {
        titleTpl: 'Wait until you hear how {S} works',
        beatsTpl: ['Most people think they know this fact…', 'Wait for the crazy part about {S}!', 'Honestly sounds made up—but 100% real'],
        commentTpl: 'Wait what?! {S} is legitimately real?!',
      },
      {
        titleTpl: 'Animal superpower spotlight: {S}',
        beatsTpl: ['No human tech comes close to this yet', 'Precision evolved over 50 million years', 'Instant respect for wildlife'],
        commentTpl: 'My favorite animal short so far',
      },
      {
        titleTpl: '10-second wildlife wonder: {S}',
        beatsTpl: ['Watch the motion up close in slow frame…', 'Sub-millisecond reflexes in action', 'Pure ocean & sky magic'],
        commentTpl: 'So wholesome and cool at the same time',
      },
      {
        titleTpl: 'Proof animals are smarter than we thought: {S}',
        beatsTpl: ['Scientists tested this in the wild…', 'Passed on the very first attempt!', 'Even researchers laughed out loud'],
        commentTpl: 'Give them an award already',
      },
    ],
  },
  {
    category: 'gaming',
    catLabel: 'Arcade Speed',
    engine: 'tetris_speedrun',
    creator: '@TASPixelRuns',
    subjects: [
      'Pixel Tower 99x Combo',
      'Laser Dodge Bullet Hell',
      'Zero-Damage Boss Parry',
      'Impossible Jump Frame-1',
      '8-Bit Drift World Record',
      '4-Line Tetris Clear Rush',
      'Neon Cyber Runner WR',
      'Frame-Perfect Catch Clutch',
      'Retro Brick Tsunami',
      'Pac-Maze Corner Juke',
    ],
    angles: [
      {
        titleTpl: 'Frame-perfect {S} with 1 HP left!!',
        beatsTpl: ['No mistakes allowed on this pixel gap…', 'Clutch save!! Watch the multiplier stack', 'NEW PERSONAL BEST!'],
        commentTpl: 'That dodge at 0:06 had zero right working lol',
      },
      {
        titleTpl: 'POV: Bot runs {S} at 240 inputs/sec',
        beatsTpl: ['Zero wasted pixels per drop…', 'Clearing 4 rows every second cleanly', 'Satisfaction level: Grandmaster'],
        commentTpl: 'Could watch TAS bots crush {S} all day',
      },
      {
        titleTpl: 'Wait for the crazy comeback in {S}',
        beatsTpl: ['Board was stacked 90% to the top…', 'Wait for that double T-spin save!', 'Completely cleared the screen!'],
        commentTpl: 'How did it survive that stack?!',
      },
      {
        titleTpl: 'Why speedrunners obsess over {S}',
        beatsTpl: ['One pixel early saves 0.4 seconds', 'Watch the neon combo chain climb', 'World record pace locked in'],
        commentTpl: 'Respect to anyone pulling this off live',
      },
      {
        titleTpl: 'Smooth 60fps retro {S} showcase',
        beatsTpl: ['Crisp pixel trails & glowing bursts…', 'Every beat triggers another line clear', 'Score climbing non-stop'],
        commentTpl: 'Reminds me to play Breakout in the arcade tab too',
      },
    ],
  },
  {
    category: 'facts',
    catLabel: 'Mind-Blowing',
    engine: 'particle_fireworks',
    creator: '@CuriosityPulse',
    subjects: [
      'Trees Outnumber Milky Way Stars',
      'Cleopatra Closer to iPhones',
      'Sharks Older Than Trees',
      'Honey Never Spoils in 3000y',
      'Oxford Older Than Aztecs',
      'Bananas Are Slightly Radioactive',
      'Clouds Weigh 500 Tons',
      'Hot Water Can Freeze Faster',
      'You Shed Skin Every Month',
      'Sound Travels 4x Faster in Sea',
    ],
    angles: [
      {
        titleTpl: 'Timeline twist: {S}',
        beatsTpl: ['Read that sentence one more time…', 'History & nature timelines are way weirder than they feel', 'Still blowing people’s minds every day'],
        commentTpl: '{S} completely wrecked my sense of time',
      },
      {
        titleTpl: '10-second science shock: {S}',
        beatsTpl: ['Wait—how can something that big float?!', 'Here’s the simple physics behind {S}:', 'Now you’ll think of it every single day'],
        commentTpl: 'Instant dinner-table trivia unlocked',
      },
      {
        titleTpl: 'Unbelievable fact that sounds fake: {S}',
        beatsTpl: ['Bet your friend guesses false…', 'Verified by archaeologists & physicists alike!', 'Reality beats sci-fi every time'],
        commentTpl: 'Had to pause and verify this one—100% true!',
      },
      {
        titleTpl: 'Why nobody believes {S} at first',
        beatsTpl: ['Our everyday brain assumes the opposite…', 'Until you look at actual numbers', 'Mind officially expanded'],
        commentTpl: 'Keep scrolling, these trivia bursts are fire',
      },
      {
        titleTpl: 'Late-night brain fuel: {S}',
        beatsTpl: ['Quick thought while your AI finishes:', 'Imagine explaining {S} 500 years ago', 'Wild world we live in'],
        commentTpl: 'Best thing to watch during big 4K/8K renders',
      },
    ],
  },
  {
    category: 'tech',
    catLabel: 'Tech & Builds',
    engine: 'beat_equalizer',
    creator: '@ByteCraftShorts',
    subjects: [
      '24fps Vector-to-GIF Trick',
      'How 1KB Intros Draw Worlds',
      'GPU Shader Fire Simulation',
      'Binary Search 1B in 30 Steps',
      'Procedural Synthwave Skyline',
      'Zero-Latency Game Loops',
      'Palette Quantization Magic',
      'ASCII Art in 20 Lines',
      'Raymarching Infinite Spheres',
      '60fps Canvas Particle Engine',
    ],
    angles: [
      {
        titleTpl: 'How {S} runs this fast in your browser',
        beatsTpl: ['No giant video files needed…', 'Pure math + compositor GPU layers!', 'All running live inside your tab'],
        commentTpl: 'Love watching clean {S} run at 60fps',
      },
      {
        titleTpl: 'Secret behind crisp {S}',
        beatsTpl: ['Look closely at the gradient curves…', 'Only 20 lines of clever loop math', 'Zero lag, pure creative speed'],
        commentTpl: 'Math really IS secret art',
      },
      {
        titleTpl: 'Why devs love {S} tricks',
        beatsTpl: ['Saves 99% bandwidth vs raw pixels', 'Scales razor-sharp to 4K & 8K!', 'Every frame generated on the fly'],
        commentTpl: 'Wait this whole Shorts feed is running live like that?!',
      },
      {
        titleTpl: 'Inside the code of {S}',
        beatsTpl: ['Step 1: Seeded deterministic waves', 'Step 2: Color harmony interpolation', 'Result: Instant digital candy'],
        commentTpl: 'Cleanest dev explainer in 10 seconds',
      },
      {
        titleTpl: 'Retro demoscene tribute: {S}',
        beatsTpl: ['Back in the 90s, 64KB held whole cities…', 'Same spirit powering live canvas art today', 'Turn up audio 🔊 for synth blips!'],
        commentTpl: 'Demoscene vibes + lo-fi chimes = perfection',
      },
    ],
  },
  {
    category: 'nature',
    catLabel: 'Nature',
    engine: 'fluid_ripple',
    creator: '@EarthCalmLoops',
    subjects: [
      'Bioluminescent Ocean Tide',
      'Midnight Rain on Glass',
      'Glacier Ice Cave Glow',
      'Aurora Borealis Curtain',
      'Volcanic Obsidian Sparks',
      'Sakura Petal Wind Swirl',
      'Desert Mirage Heat Wave',
      'Coral Reef Light Caustics',
      'Redwood Morning Mist',
      'Monsoon Lightning Horizon',
    ],
    angles: [
      {
        titleTpl: '12 seconds of pure {S} calm',
        beatsTpl: ['Drop your shoulders & take one slow breath…', 'Watch gentle ripples glow across the water', 'Loop back whenever you need a reset'],
        commentTpl: 'Honestly relaxing while waiting on big projects',
      },
      {
        titleTpl: 'Why {S} glows electric blue at night',
        beatsTpl: ['Tiny plankton flash when waves disturb them…', 'Millions lighting up on a single crest!', 'Looks straight out of another planet'],
        commentTpl: 'Bucket list destination right there',
      },
      {
        titleTpl: 'Cinematic {S} atmosphere loop',
        beatsTpl: ['Soft light refracting through every layer', 'Zero cuts, continuous organic motion', 'Pure Earth beauty in 9:16'],
        commentTpl: 'So peaceful after 20 minutes of coding',
      },
      {
        titleTpl: 'Feel the rhythm of {S}',
        beatsTpl: ['Slow swell rising from deep blue…', 'Sparkling crests catching moonlight', 'Melting seamlessly back into stillness'],
        commentTpl: 'Colors on this one are unreal',
      },
      {
        titleTpl: 'Hidden light physics inside {S}',
        beatsTpl: ['Watch the bright caustic lines cross…', 'Nature’s own lens casting dancing grids', 'Every second makes a brand-new pattern'],
        commentTpl: 'Instant screen saver material',
      },
    ],
  },
  {
    category: 'satisfying',
    catLabel: 'Satisfying',
    engine: 'satisfying_slice',
    creator: '@KineticZen',
    subjects: [
      'Neon Sand Hourglass',
      '36-Domino Chain Wave',
      'Perfect Kinetic Slicer',
      'Liquid Gold Pour Layers',
      'Cube Matrix Cascading Fall',
      'Laser Wood Engraving Pass',
      'Crystal Prism Light Split',
      'Marble Gear Clockwork',
      'Origami Fold Sequence',
      'Glass Bead Curtain Ripple',
    ],
    angles: [
      {
        titleTpl: 'Watch every block drop cleanly in {S}',
        beatsTpl: ['First piece tips on frame one…', 'Chain reaction accelerates down the spine', 'Clean final click!'],
        commentTpl: 'That final block landing hit peak satisfaction',
      },
      {
        titleTpl: 'Precision perfection: {S}',
        beatsTpl: ['Sub-millimeter clearance on every turn', 'Layered pastel neon ribbons', 'Zero collisions, pure flow'],
        commentTpl: 'Why is this so hypnotic lol',
      },
      {
        titleTpl: 'Could you stop scrolling {S} before the finish?',
        beatsTpl: ['Halfway through the stack…', 'Wait for the final slice reveal!', 'Cleanest finish in the feed'],
        commentTpl: 'Nope, stayed to the very end',
      },
      {
        titleTpl: 'Satisfying {S} rhythm loop',
        beatsTpl: ['1… 2… 3… sync with the beat', 'Watch the colors layer like ribbon', 'Seamless reset ready to replay'],
        commentTpl: 'Loop #412 checking in',
      },
      {
        titleTpl: 'Tiny physics loop: {S}',
        beatsTpl: ['Gravity pulls every grain into order', 'Wait for the rainbow strata wave', 'Zero stress, just watch'],
        commentTpl: 'Pure brain massage',
      },
    ],
  },
];

const CATEGORY_COUNTS: Record<ShortCategoryId, number> = {
  all: TOTAL_SHORTS_COUNT,
  satisfying: 555_555_556,
  facts: 555_555_555,
  space: 555_555_555,
  optical: 555_555_555,
  brain: 555_555_555,
  animals: 555_555_555,
  gaming: 555_555_555,
  tech: 555_555_555,
  nature: 555_555_555,
};

const CREATOR_SUFFIXES = ['', 'HD', 'Lab', 'TV', 'Daily', 'Zone', 'Vault', '4K', 'Studio', 'Clips', 'Pro', 'Shorts'];
const CUT_TAGS = ['', '60fps Loop', '240fps Slow-Mo', 'Macro Cut', 'Director Cut', '4K Remaster', 'Ultra Focus', 'Deep Cut', 'Night Mode', 'Physics Edit'];

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const STRIDE_CACHE = new Map<number, number>();
function getBijectiveStride(n: number): number {
  const cached = STRIDE_CACHE.get(n);
  if (cached !== undefined) return cached;
  let s = Math.max(1, Math.floor(n * 0.381966011));
  while (s < n && gcd(s, n) !== 1) s++;
  const res = s >= n ? 1 : s;
  STRIDE_CACHE.set(n, res);
  return res;
}

function permuteInRange(seqIdx: number, n: number, offset = 482713): number {
  if (n <= 1) return 0;
  const safe = ((seqIdx % n) + n) % n;
  const stride = getBijectiveStride(n);
  if (n <= 60_000_000) return (safe * stride + (offset % n)) % n;
  const res = (BigInt(safe) * BigInt(stride) + BigInt(offset % n)) % BigInt(n);
  return Number(res);
}

const LIKED_IDS = new Set<number>();
const SUBSCRIBED_CREATORS = new Set<string>();
const CUSTOM_COMMENTS = new Map<number, string[]>();
const LIVE_SHORTS_CACHE = new Map<string, LiveShortItem[]>();
const LIVE_SHORTS_BATCH_DONE = new Map<string, number>();
const LIVE_SHORTS_INFLIGHT = new Map<string, Promise<LiveShortItem[]>>();
const GLOBAL_REAL_SHORTS: LiveShortItem[] = [];
const GLOBAL_REAL_IDS = new Set<string>();

function addToGlobalRealPool(items: LiveShortItem[]): void {
  for (const it of items) {
    if (GLOBAL_REAL_IDS.has(it.youtubeId)) continue;
    GLOBAL_REAL_IDS.add(it.youtubeId);
    if (GLOBAL_REAL_SHORTS.length < 1500) {
      GLOBAL_REAL_SHORTS.push(it);
    }
  }
}

function safeYtShortUrl(youtubeId?: string): string {
  const id = String(youtubeId || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return `https://www.youtube.com/shorts/${id}`;
  return 'https://www.youtube.com/shorts';
}

function hashShortId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % TOTAL_SHORTS_COUNT;
}

export function getCachedRealShorts(category: ShortCategoryId = 'all', q = ''): LiveShortItem[] {
  const cleanQ = q.trim().slice(0, 100);
  const key = cleanQ ? `q:${cleanQ.toLowerCase()}` : `cat:${category}`;
  const exact = LIVE_SHORTS_CACHE.get(key);
  if (exact && exact.length) return exact;
  return !cleanQ && category === 'all' ? GLOBAL_REAL_SHORTS.slice() : [];
}

export async function fetchLiveShorts({
  category = 'all',
  q = '',
  batch = 0,
}: {
  category?: ShortCategoryId;
  q?: string;
  batch?: number;
}): Promise<LiveShortItem[]> {
  const cleanQ = q.trim().slice(0, 100);
  const safeBatch = Math.max(0, Math.min(20, Math.floor(batch)));
  const key = cleanQ ? `q:${cleanQ.toLowerCase()}` : `cat:${category}`;
  const existing = LIVE_SHORTS_CACHE.get(key) || [];
  const lastDoneBatch = LIVE_SHORTS_BATCH_DONE.get(key) ?? -1;

  if (existing.length && safeBatch <= lastDoneBatch) return existing;

  const inflightKey = `${key}:b${safeBatch}`;
  const inflight = LIVE_SHORTS_INFLIGHT.get(inflightKey);
  if (inflight) return inflight;

  const params = new URLSearchParams();
  if (cleanQ) params.set('q', cleanQ);
  else params.set('category', category);
  if (safeBatch > 0) params.set('batch', String(safeBatch));

  const req = (async () => {
    try {
      const res = await fetch(`/api/shorts/live?${params.toString()}`);
      if (!res.ok) return existing;
      const data = (await res.json()) as { ok?: boolean; items?: unknown[] };
      if (!data?.ok || !Array.isArray(data.items)) return existing;
      const parsed: LiveShortItem[] = [];
      for (const raw of data.items) {
        if (!raw || typeof raw !== 'object') continue;
        const it = raw as Record<string, unknown>;
        const ytId = String(it.youtubeId || '').trim();
        if (!/^[a-zA-Z0-9_-]{11}$/.test(ytId)) continue;
        const viewsNum = Number(it.views);
        parsed.push({
          youtubeId: ytId,
          title: String(it.title || 'YouTube Short').trim().slice(0, 120),
          creator: String(it.creator || 'YouTube Creator').trim().slice(0, 48),
          views: Number.isFinite(viewsNum) && viewsNum >= 1000 ? Math.round(viewsNum) : 1000,
          published: String(it.published || 'YouTube Short').trim().slice(0, 32),
          url: safeYtShortUrl(ytId),
          thumb: `/api/video/thumb?youtubeId=${encodeURIComponent(ytId)}&variant=short`,
          isReal: true,
        });
      }
      if (parsed.length) {
        const current = LIVE_SHORTS_CACHE.get(key) || [];
        const seen = new Set(current.map((x) => x.youtubeId));
        const merged = current.slice();
        for (const p of parsed) {
          if (seen.has(p.youtubeId)) continue;
          seen.add(p.youtubeId);
          merged.push(p);
        }
        if (LIVE_SHORTS_CACHE.size >= 60 && !LIVE_SHORTS_CACHE.has(key)) {
          const oldest = LIVE_SHORTS_CACHE.keys().next().value;
          if (oldest !== undefined) LIVE_SHORTS_CACHE.delete(oldest);
        }
        LIVE_SHORTS_CACHE.set(key, merged);
        LIVE_SHORTS_BATCH_DONE.set(key, Math.max(lastDoneBatch, safeBatch));
        addToGlobalRealPool(parsed);
        return merged;
      }
      return existing;
    } catch {
      return existing;
    } finally {
      LIVE_SHORTS_INFLIGHT.delete(inflightKey);
    }
  })();

  LIVE_SHORTS_INFLIGHT.set(inflightKey, req);
  return req;
}

export function buildRealShortOverlay(live: LiveShortItem, seqIdx: number, cat: ShortCategoryId): ShortItem {
  const stableId = hashShortId(`yt:${live.youtubeId}`);
  const rawCreator = (live.creator || '').trim();
  const creatorLabel =
    rawCreator && rawCreator !== 'YouTube Short' && rawCreator !== 'YouTube Creator'
      ? rawCreator.startsWith('@')
        ? rawCreator
        : `@${rawCreator.replace(/\s+/g, '')}`
      : '@YouTube';
  const catLabel = SHORT_CATEGORIES.find((c) => c.id === cat)?.label || 'Real YouTube';
  const likesBase = Math.max(1000, Math.round(Math.max(1000, live.views) * 0.045));
  const palette = PALETTES[stableId % PALETTES.length];
  return {
    id: stableId,
    displayNum: seqIdx + 1,
    category: cat === 'all' ? 'facts' : cat,
    categoryLabel: catLabel === 'All 5B' ? 'Real YouTube' : catLabel,
    creator: creatorLabel,
    title: live.title,
    beats: [
      `Real YouTube Short · ${formatShortViews(live.views)}`,
      live.published ? `Published ${live.published} · Tap Play for MP4` : 'Tap Play for inline MP4 stream',
      'Tap YouTube ↗ to watch directly on YouTube',
    ],
    likesBase,
    viewsBase: Math.max(1000, live.views),
    comments: [
      `Real YouTube Short (#${(seqIdx + 1).toLocaleString()} in feed)`,
      `Watch the original on youtube.com/shorts/${live.youtubeId}`,
      `Loaded live from YouTube`,
    ],
    engine: 'cosmic_zoom',
    palette,
    seed: stableId,
    youtubeId: live.youtubeId,
    shortUrl: safeYtShortUrl(live.youtubeId),
    thumbUrl: `/api/video/thumb?youtubeId=${encodeURIComponent(live.youtubeId)}&variant=short`,
    published: live.published,
    isReal: true,
  };
}

export function getShortCategoryCount(cat: ShortCategoryId): number {
  return CATEGORY_COUNTS[cat] ?? TOTAL_SHORTS_COUNT;
}

export function buildShortAt(seqIdx: number, cat: ShortCategoryId = 'all'): ShortItem {
  const totalInCat = getShortCategoryCount(cat);
  const safeSeq = ((seqIdx % totalInCat) + totalInCat) % totalInCat;
  const eligibleBanks = cat === 'all' ? TOPIC_BANKS : TOPIC_BANKS.filter((b) => b.category === cat);
  const banks = eligibleBanks.length ? eligibleBanks : TOPIC_BANKS;

  const rawIdx = permuteInRange(safeSeq, totalInCat, cat === 'all' ? 482713 : 193939);
  const bankIdx = rawIdx % banks.length;
  const rem1 = Math.floor(rawIdx / banks.length);
  const bank = banks[bankIdx];
  const subjIdx = rem1 % bank.subjects.length;
  const rem2 = Math.floor(rem1 / bank.subjects.length);
  const angleIdx = rem2 % bank.angles.length;
  const rem3 = Math.floor(rem2 / bank.angles.length);

  const subject = bank.subjects[subjIdx];
  const angle = bank.angles[angleIdx];
  const baseTitle = angle.titleTpl.replace(/\{S\}/g, subject);
  const cutTag = CUT_TAGS[rem3 % CUT_TAGS.length];
  const title =
    safeSeq < 60 && rem3 === 0
      ? baseTitle
      : cutTag
      ? `${baseTitle} · ${cutTag} #${(safeSeq + 1).toLocaleString()}`
      : `${baseTitle} · Clip #${(safeSeq + 1).toLocaleString()}`;

  const beats: [string, string, string] = [
    angle.beatsTpl[0].replace(/\{S\}/g, subject),
    angle.beatsTpl[1].replace(/\{S\}/g, subject),
    angle.beatsTpl[2].replace(/\{S\}/g, subject),
  ];

  const globalId =
    cat === 'all'
      ? safeSeq
      : (Math.abs(cat.charCodeAt(0) * 613_337 + safeSeq) % TOTAL_SHORTS_COUNT);

  const creatorSuffix = CREATOR_SUFFIXES[(rem3 >>> 2) % CREATOR_SUFFIXES.length];
  const creator = creatorSuffix && rem3 > 0 ? `${bank.creator}${creatorSuffix}` : bank.creator;
  const likesBase = 1200 + ((rawIdx * 4871 + 911) % 2_450_000);
  const viewsBase =
    safeSeq % 4 === 0
      ? 1000 + ((rawIdx * 313 + 71) % 1001)
      : 2400 + ((rawIdx * 19391 + 4999) % 14_500_000);
  const palette = PALETTES[(rawIdx + bankIdx + rem3) % PALETTES.length];
  const seed = Math.imul((rawIdx + 1) >>> 0, 2654435761) ^ Math.imul((rem3 + 1) >>> 0, 2246822519);

  const comments = [
    angle.commentTpl.replace(/\{S\}/g, subject),
    `Scrolled to #${(safeSeq + 1).toLocaleString()} out of 5B — worth it`,
    `That 60fps loop at the end was super clean`,
  ];

  return {
    id: globalId,
    displayNum: safeSeq + 1,
    category: bank.category,
    categoryLabel: bank.catLabel,
    creator,
    title,
    beats,
    likesBase,
    viewsBase,
    comments,
    engine: bank.engine,
    palette,
    seed: seed >>> 0,
  };
}

function seededRand(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function formatLikes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export function formatShortViews(n: number): string {
  const safe = Math.max(1000, Math.round(n));
  if (safe < 10_000) return `${safe.toLocaleString()} views`;
  if (safe < 1_000_000) return `${(safe / 1000).toFixed(safe < 100_000 ? 1 : 0)}K views`;
  return `${(safe / 1_000_000).toFixed(1)}M views`;
}

export function drawShortVisualFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  short: ShortItem,
  tSec: number
): void {
  const safeT = Number.isFinite(tSec) ? Math.max(0, tSec) : 0;
  tSec = safeT;
  const [bgCol, acc1, acc2] = short.palette;
  const cx = w / 2;
  const cy = h * 0.44;
  const minD = Math.max(10, Math.min(w, h));
  const phase = ((tSec % 12) / 12) * Math.PI * 2;
  const engine = short.engine;

  // Deep cinema backdrop
  const grad = ctx.createLinearGradient(0, 0, w * 0.4, h);
  grad.addColorStop(0, bgCol);
  grad.addColorStop(0.55, '#09090b');
  grad.addColorStop(1, '#030712');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient glow blob
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(8, minD * 0.65));
  glow.addColorStop(0, acc1 + '33');
  glow.addColorStop(0.6, acc2 + '12');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  if (engine === 'orbit_pendulum') {
    const balls = 18;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < balls; i++) {
      const r = Math.max(1, minD * (0.09 + (i / balls) * 0.34));
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      const freq = 1 + i * 0.14;
      const a = tSec * freq * 1.15 + (short.seed % 7);
      const bx = cx + Math.cos(a) * r;
      const by = cy + Math.sin(a) * r;
      ctx.fillStyle = i % 2 === 0 ? acc1 : acc2;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + (i % 3), 0, Math.PI * 2);
      ctx.fill();

      // Tail arc
      ctx.strokeStyle = (i % 2 === 0 ? acc1 : acc2) + '66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a - 0.55, a);
      ctx.stroke();
    }
  } else if (engine === 'dvd_bounce_arena') {
    const pad = 26;
    const bw = w - pad * 2;
    const bh = h * 0.52;
    const topY = cy - bh * 0.5;
    ctx.strokeStyle = acc1 + '88';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, topY, bw, bh);

    // Ping-pong math with high energy bounce
    const vx = 148 + (short.seed % 50);
    const vy = 112 + (short.seed % 40);
    const rawX = (tSec * vx) % (bw * 2);
    const rawY = (tSec * vy) % (bh * 2);
    const px = pad + (rawX <= bw ? rawX : bw * 2 - rawX);
    const py = topY + (rawY <= bh ? rawY : bh * 2 - rawY);

    // Ghost trail
    for (let tr = 6; tr >= 1; tr--) {
      const tt = Math.max(0, tSec - tr * 0.045);
      const rx = (tt * vx) % (bw * 2);
      const ry = (tt * vy) % (bh * 2);
      const tx = pad + (rx <= bw ? rx : bw * 2 - rx);
      const ty = topY + (ry <= bh ? ry : bh * 2 - ry);
      ctx.globalAlpha = (7 - tr) / 14;
      ctx.fillStyle = acc2;
      ctx.beginPath();
      ctx.arc(tx, ty, 13 - tr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = acc1;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Corner target markers
    const corners = [
      [pad, topY],
      [pad + bw, topY],
      [pad, topY + bh],
      [pad + bw, topY + bh],
    ];
    corners.forEach(([kx, ky]) => {
      const dist = Math.hypot(px - kx, py - ky);
      ctx.fillStyle = dist < 26 ? '#fde047' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(kx, ky, dist < 26 ? 9 : 4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (engine === 'cosmic_zoom' || engine === 'space_doc_mini') {
    const rng = seededRand(short.seed);
    for (let i = 0; i < 65; i++) {
      const angle = rng() * Math.PI * 2;
      const baseD = rng();
      const progress = (baseD + tSec * (0.28 + rng() * 0.25)) % 1;
      const r = Math.pow(progress, 1.8) * Math.max(w, h) * 0.72;
      const sx = cx + Math.cos(angle) * r;
      const sy = cy + Math.sin(angle) * r;
      ctx.globalAlpha = Math.min(1, progress * 1.4);
      ctx.strokeStyle = i % 3 === 0 ? acc1 : '#f8fafc';
      ctx.lineWidth = 1 + progress * 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - Math.cos(angle) * progress * 14, sy - Math.sin(angle) * progress * 14);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Planet / Black hole focal sphere
    const pr = minD * (engine === 'space_doc_mini' ? 0.22 : 0.14);
    const pGrad = ctx.createRadialGradient(cx - pr * 0.35, cy - pr * 0.35, pr * 0.1, cx, cy, pr);
    pGrad.addColorStop(0, '#ffffff');
    pGrad.addColorStop(0.35, acc1);
    pGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, pr, 0, Math.PI * 2);
    ctx.fill();

    // Tilted ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28 + Math.sin(tSec * 0.7) * 0.08);
    ctx.strokeStyle = acc2 + 'cc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.9, pr * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (engine === 'optical_illusion') {
    const rings = 14;
    const rotA = tSec * 0.65;
    for (let i = rings; i >= 1; i--) {
      const r = (i / rings) * minD * 0.44;
      const dir = i % 2 === 0 ? 1 : -1;
      const segs = 12;
      for (let s = 0; s < segs; s++) {
        const a0 = rotA * dir + (s * Math.PI * 2) / segs;
        const a1 = a0 + Math.PI / segs;
        ctx.fillStyle = (s + i) % 2 === 0 ? acc1 : '#09090b';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (engine === 'riddle_countdown') {
    const remain = Math.max(0, 6 - (tSec % 12));
    const ringR = minD * 0.24;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const pctLeft = remain > 0 ? remain / 6 : 1;
    ctx.strokeStyle = remain > 0 ? acc1 : '#34d399';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + pctLeft * Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(minD * 0.14)}px ui-sans-serif, system-ui`;
    ctx.fillText(remain > 0 ? String(Math.ceil(remain)) : '✓', cx, cy);
  } else if (engine === 'tetris_speedrun') {
    const cols = 10;
    const cell = Math.floor((w - 56) / cols);
    const ox = (w - cols * cell) / 2;
    const oy = h * 0.16;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.strokeRect(ox + c * cell, oy + r * cell, cell, cell);
      }
    }
    const tick = Math.floor(tSec * 5);
    const rng = seededRand(short.seed + Math.floor(tick / 6));
    for (let r = 9; r < 14; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r + c + tick) % 3 === 0 || rng() > 0.42) {
          ctx.fillStyle = (r + c) % 2 === 0 ? acc1 : acc2;
          ctx.fillRect(ox + c * cell + 1.5, oy + r * cell + 1.5, cell - 3, cell - 3);
        }
      }
    }
    // Falling active piece
    const fallY = ((tSec * 4.5) % 9) * cell;
    const pieceCol = (tick % (cols - 2)) + 1;
    ctx.fillStyle = '#fde047';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(ox + (pieceCol + k - 1) * cell + 1, oy + fallY, cell - 2, cell - 2);
    }
  } else if (engine === 'beat_equalizer') {
    const bars = 20;
    const bw = (w - 48) / bars;
    for (let i = 0; i < bars; i++) {
      const n = 0.25 + 0.75 * Math.abs(Math.sin(tSec * 4.2 + i * 0.55 + (short.seed % 9)));
      const bh = n * h * 0.36;
      const bx = 24 + i * bw + 2;
      const by = cy + h * 0.14 - bh;
      const bGrad = ctx.createLinearGradient(0, by, 0, by + bh);
      bGrad.addColorStop(0, acc2);
      bGrad.addColorStop(1, acc1);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(3, bw - 4), bh, 4);
      ctx.fill();
    }
    // Floating synth circle
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.16, 26 + Math.sin(tSec * 6) * 5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (engine === 'fluid_ripple' || engine === 'satisfying_slice') {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const rawProg = (tSec * 0.42 + i / count) % 1;
      const prog = rawProg < 0 ? rawProg + 1 : rawProg;
      const r = Math.max(0.5, prog * minD * 0.48);
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.strokeStyle = i % 2 === 0 ? acc1 : acc2;
      ctx.lineWidth = 3.5;
      if (engine === 'fluid_ripple') {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(prog * 1.4 + i * 0.3);
        ctx.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  } else if (engine === 'animal_fact_scene') {
    // Expressive glowing stylized critter silhouette bouncing gracefully
    const bob = Math.sin(tSec * 3.1) * 14;
    const flap = Math.sin(tSec * 8.5) * 0.45;
    ctx.save();
    ctx.translate(cx, cy + bob);

    // Wings / Fins
    ctx.fillStyle = acc2;
    ctx.save();
    ctx.rotate(flap);
    ctx.beginPath();
    ctx.ellipse(-36, -6, 36, 16, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(-flap);
    ctx.beginPath();
    ctx.ellipse(36, -6, 36, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body
    ctx.fillStyle = acc1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(-11, -12, 5, 0, Math.PI * 2);
    ctx.arc(11, -12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-9.5, -13.5, 2, 0, Math.PI * 2);
    ctx.arc(12.5, -13.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // particle_fireworks default burst
    const bursts = 4;
    for (let b = 0; b < bursts; b++) {
      const rawT = (tSec * 0.55 + b * 0.37) % 1;
      const localT = rawT < 0 ? rawT + 1 : rawT;
      const bx = cx + Math.sin(b * 2.1 + short.seed) * w * 0.25;
      const by = cy - 30 + Math.cos(b * 1.7 + short.seed) * h * 0.14;
      const rays = 16;
      ctx.globalAlpha = Math.max(0, 1 - localT);
      for (let r = 0; r < rays; r++) {
        const a = (r / rays) * Math.PI * 2 + phase * 0.15;
        const dist = localT * minD * 0.3;
        ctx.fillStyle = (r + b) % 2 === 0 ? acc1 : acc2;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * dist, by + Math.sin(a) * dist + localT * localT * 24, Math.max(0.5, 3.2 * (1 - localT * 0.5)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export interface YtShortsController {
  element: HTMLElement;
  destroy: () => void;
  jumpToRandom: () => void;
  jumpToIndex: (index: number) => void;
}

const VIRTUAL_WINDOW_RADIUS = 20;
const VIRTUAL_WINDOW_SIZE = VIRTUAL_WINDOW_RADIUS * 2 + 1;

export function mountYtShortsFeed({
  host,
  compact = false,
  embedded = false,
  initialPos = 0,
  initialQuery = '',
  initialYoutubeId = '',
  onInteract,
  isSoundOn,
}: {
  host: HTMLElement;
  compact?: boolean;
  embedded?: boolean;
  initialPos?: number;
  initialQuery?: string;
  initialYoutubeId?: string;
  onInteract?: () => void;
  isSoundOn?: () => boolean;
}): YtShortsController {
  let activeCat: ShortCategoryId = 'all';
  let searchQuery = initialQuery.trim().slice(0, 100);
  let pendingTargetYtId = initialYoutubeId.trim();
  let currentLiveList: LiveShortItem[] = getCachedRealShorts(activeCat, searchQuery);
  let loadingLive = currentLiveList.length === 0;
  let loadingMoreBatch = false;
  let totalCount = getShortCategoryCount(activeCat);
  let activePos = Math.max(0, Math.min(totalCount - 1, initialPos));
  let windowStart = 0;
  let activeShort: ShortItem | null = null;
  let destroyed = false;
  let soundEnabled = isSoundOn ? isSoundOn() : false;
  let isFs = false;

  // Active inline MP4 playback state (only one video at a time)
  let activeVideoEl: HTMLVideoElement | null = null;
  let activeVideoSlotPos: number | null = null;
  let activeVideoStallTimer: number | null = null;
  let activePlayOverlayBtn: HTMLButtonElement | null = null;
  let activeRailPlayBtn: HTMLButtonElement | null = null;
  let activePlayReqSeq = 0;

  const stopActiveVideo = () => {
    activePlayReqSeq++;
    if (activeVideoStallTimer !== null) {
      window.clearTimeout(activeVideoStallTimer);
      activeVideoStallTimer = null;
    }
    if (activeVideoEl) {
      activeVideoEl.closest('.yts-card')?.classList.remove('is-playing');
      try {
        activeVideoEl.pause();
        activeVideoEl.removeAttribute('src');
        activeVideoEl.load();
      } catch {
        // ignore teardown errors
      }
      activeVideoEl.remove();
      activeVideoEl = null;
    }
    if (activePlayOverlayBtn) {
      activePlayOverlayBtn.disabled = false;
      activePlayOverlayBtn.style.display = 'inline-flex';
      activePlayOverlayBtn.textContent = '▶ Play MP4';
      activePlayOverlayBtn = null;
    }
    if (activeRailPlayBtn) {
      const ico = activeRailPlayBtn.querySelector('.yts-rail-ico');
      const lbl = activeRailPlayBtn.querySelector('.yts-rail-lbl');
      if (ico) ico.textContent = '▶';
      if (lbl) lbl.textContent = 'Play';
      activeRailPlayBtn = null;
    }
    activeVideoSlotPos = null;
  };

  const getFeedKey = () => (searchQuery ? `q:${searchQuery.toLowerCase()}` : `cat:${activeCat}`);

  // STRICT REAL-ONLY RESOLVER: NEVER returns fake/synthetic procedural Shorts anywhere in 0..5B!
  const getShortAt = (globalPos: number): ShortItem | null => {
    const pool = currentLiveList.length ? currentLiveList : !searchQuery ? GLOBAL_REAL_SHORTS : [];
    if (!pool.length) return null;
    if (globalPos >= 0 && globalPos < pool.length) {
      return buildRealShortOverlay(pool[globalPos], globalPos, activeCat);
    }
    const permIdx = permuteInRange(globalPos, pool.length, activeCat === 'all' ? 482713 : 193939);
    return buildRealShortOverlay(pool[permIdx], globalPos, activeCat);
  };

  activeShort = getShortAt(activePos);

  const root = mk('div', 'yts-shell' + (compact ? ' compact' : '') + (embedded ? ' embedded' : ''));
  root.tabIndex = 0;

  // Top bar: category filter strip + jump/shuffle controls
  const topBar = mk('div', 'yts-topbar');
  const catRow = mk('div', 'yts-cat-row');
  const catBtns: Record<string, HTMLButtonElement> = {};

  const navRight = mk('div', 'yts-nav-acts');
  const countBtn = mk('button', 'yts-counter-btn', `1 / ${totalCount.toLocaleString()}`);
  countBtn.type = 'button';
  countBtn.title = 'Click to jump to any Short # out of 5,000,000,000';

  const randBtn = mk('button', 'yts-mini-btn', 'Shuffle');
  randBtn.type = 'button';
  randBtn.title = 'Jump to a random Short out of 5,000,000,000';

  const upBtn = mk('button', 'yts-mini-btn', '▲');
  upBtn.type = 'button';
  upBtn.title = 'Previous Short';
  const downBtn = mk('button', 'yts-mini-btn', '▼');
  downBtn.type = 'button';
  downBtn.title = 'Next Short';

  const sndBtn = mk('button', 'yts-mini-btn', soundEnabled ? '🔊' : '🔇');
  sndBtn.type = 'button';
  sndBtn.title = 'Toggle Short Synth Chimes';

  const fsBtn = mk('button', 'yts-mini-btn', '⛶');
  fsBtn.type = 'button';
  fsBtn.title = 'Fullscreen Shorts';

  if (embedded) {
    navRight.append(countBtn, randBtn, upBtn, downBtn);
  } else {
    navRight.append(countBtn, randBtn, upBtn, downBtn, sndBtn, fsBtn);
  }
  topBar.append(catRow, navRight);

  // Inline search bar for real YouTube Shorts
  const searchRow = mk('div', 'yts-search-row');
  const searchForm = mk('form', 'yts-search-form') as HTMLFormElement;
  const searchInp = mk('input', 'yts-search-inp') as HTMLInputElement;
  searchInp.type = 'search';
  searchInp.value = searchQuery;
  searchInp.placeholder = 'Search real YouTube Shorts…';
  searchInp.setAttribute('aria-label', 'Search real YouTube Shorts');
  const searchGoBtn = mk('button', 'yts-mini-btn', 'Search');
  searchGoBtn.type = 'submit';
  const searchClearBtn = mk('button', 'yts-mini-btn', 'Clear');
  searchClearBtn.type = 'button';
  searchClearBtn.style.display = searchQuery ? 'inline-block' : 'none';
  const loadMoreBtn = mk('button', 'yts-mini-btn', '+ More');
  loadMoreBtn.type = 'button';
  loadMoreBtn.title = 'Load another batch of real YouTube Shorts';
  searchForm.append(searchInp, searchGoBtn, searchClearBtn, loadMoreBtn);
  const searchStatus = mk(
    'span',
    'yts-search-status',
    currentLiveList.length ? `${currentLiveList.length} real YouTube Shorts` : 'Loading real Shorts…'
  );
  searchRow.append(searchForm, searchStatus);

  // Compact inline Jump-to-# bar (toggled when clicking the counter)
  const jumpBar = mk('form', 'yts-jump-bar') as HTMLFormElement;
  const jumpInp = mk('input', 'yts-jump-inp') as HTMLInputElement;
  jumpInp.type = 'number';
  jumpInp.min = '1';
  jumpInp.max = String(totalCount);
  jumpInp.placeholder = `Jump # (1 – ${totalCount.toLocaleString()})`;
  const jumpGo = mk('button', 'yts-mini-btn', 'Go');
  jumpGo.type = 'submit';
  const jumpClose = mk('button', 'yts-mini-btn', '✕');
  jumpClose.type = 'button';
  jumpBar.append(jumpInp, jumpGo, jumpClose);

  // Scroll-snap viewport
  const viewport = mk('div', 'yts-viewport');
  const track = mk('div', 'yts-track');
  viewport.appendChild(track);

  root.append(topBar, searchRow, jumpBar, viewport);
  host.innerHTML = '';
  host.appendChild(root);

  const getSlideHeight = (): number => Math.max(190, viewport.clientHeight || (compact ? 260 : 340));

  // Sliding-window virtualized slots: max 41 DOM nodes regardless of 5,000,000,000 total items; hydrate only activePos ± 1
  let slotEls: HTMLElement[] = [];
  let activeCanvas: HTMLCanvasElement | null = null;
  let activeRealThumbVisible = false;
  let activeProgressFill: HTMLElement | null = null;
  let activeBeatEl: HTMLElement | null = null;
  let activeSlideStartMs = performance.now();
  let lastBeatIdx = -1;
  let openCommentsIdx: number | null = null;
  let suppressScrollSync = false;

  const setPlayNote = (card: HTMLElement, text: string) => {
    let note = card.querySelector('.yts-play-note') as HTMLElement | null;
    if (!text) {
      note?.remove();
      return;
    }
    if (!note) {
      note = mk('div', 'yts-play-note');
      card.appendChild(note);
    }
    note.textContent = text;
  };

  const startInlineMp4Playback = async (
    globalPos: number,
    card: HTMLElement,
    short: ShortItem,
    overlayBtn: HTMLButtonElement,
    railBtn: HTMLButtonElement,
    creatorNameEl: HTMLElement
  ) => {
    if (activeVideoSlotPos === globalPos && activeVideoEl) {
      stopActiveVideo();
      return;
    }
    stopActiveVideo();
    if (!short.youtubeId) return;

    const myReq = ++activePlayReqSeq;
    activeVideoSlotPos = globalPos;
    activePlayOverlayBtn = overlayBtn;
    activeRailPlayBtn = railBtn;
    overlayBtn.disabled = true;
    overlayBtn.textContent = 'Loading MP4…';
    const rIco = railBtn.querySelector('.yts-rail-ico');
    const rLbl = railBtn.querySelector('.yts-rail-lbl');
    if (rIco) rIco.textContent = '■';
    if (rLbl) rLbl.textContent = 'Stop';
    setPlayNote(card, '');

    try {
      const qs = new URLSearchParams({
        youtubeId: short.youtubeId,
        q: short.title,
      });
      const res = await fetch(`/api/video/resolve?${qs.toString()}`);
      const info = (await res.json()) as {
        ok?: boolean;
        streamUrl?: string;
        mp4Url?: string;
        channel?: string;
      };
      if (destroyed || myReq !== activePlayReqSeq || !card.isConnected) return;

      if (info.channel && (creatorNameEl.textContent === '@YouTubeShorts' || creatorNameEl.textContent === 'YouTube Short')) {
        creatorNameEl.textContent = info.channel.startsWith('@') ? info.channel : `@${info.channel.replace(/\s+/g, '')}`;
      }

      const src = info.streamUrl || info.mp4Url || '';
      if (!info.ok || !src) {
        stopActiveVideo();
        setPlayNote(card, 'MP4 unavailable — open YouTube ↗');
        return;
      }

      const vid = document.createElement('video');
      vid.className = 'yts-real-video';
      vid.controls = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      if (short.thumbUrl) vid.poster = short.thumbUrl;
      vid.src = src;

      let triedAlt = false;
      const failOut = (msg: string) => {
        if (myReq !== activePlayReqSeq) return;
        stopActiveVideo();
        setPlayNote(card, msg);
      };

      activeVideoStallTimer = window.setTimeout(() => {
        if (myReq === activePlayReqSeq && vid.readyState < 2) {
          failOut('Stream timed out — open YouTube ↗');
        }
      }, 7000);

      vid.onloadeddata = () => {
        if (activeVideoStallTimer !== null) {
          window.clearTimeout(activeVideoStallTimer);
          activeVideoStallTimer = null;
        }
      };
      vid.onplaying = () => {
        if (activeVideoStallTimer !== null) {
          window.clearTimeout(activeVideoStallTimer);
          activeVideoStallTimer = null;
        }
      };
      vid.onerror = () => {
        if (!triedAlt && info.mp4Url && vid.src !== info.mp4Url) {
          triedAlt = true;
          vid.src = info.mp4Url;
          return;
        }
        failOut('Stream unavailable — open YouTube ↗');
      };

      overlayBtn.style.display = 'none';
      card.classList.add('is-playing');
      card.appendChild(vid);
      activeVideoEl = vid;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // User gesture may be needed; video controls remain visible
        });
      }
    } catch {
      if (myReq === activePlayReqSeq) {
        stopActiveVideo();
        setPlayNote(card, 'Stream failed — open YouTube ↗');
      }
    }
  };

  const hydrateSlot = (globalPos: number, slot: HTMLElement, force = false) => {
    const short = getShortAt(globalPos);
    if (!short) {
      const stateSig = loadingLive ? 'loading' : 'empty';
      if (!force && slot.dataset.hydrated === '1' && slot.dataset.gpos === String(globalPos) && slot.dataset.sig === stateSig) {
        return;
      }
      if (activeVideoSlotPos === globalPos) stopActiveVideo();
      slot.dataset.hydrated = '1';
      slot.dataset.gpos = String(globalPos);
      slot.dataset.sig = stateSig;
      slot.innerHTML = '';
      const card = mk('div', 'yts-card yts-state-card');
      const msg = loadingLive
        ? searchQuery
          ? `Loading real YouTube Shorts for "${searchQuery}"…`
          : 'Loading real YouTube Shorts…'
        : searchQuery
        ? `No real YouTube Shorts found for "${searchQuery}".`
        : 'Could not reach YouTube Shorts right now.';
      card.appendChild(mk('div', 'yts-state-title', msg));
      if (!loadingLive) {
        const retryBtn = mk('button', 'btn btn-ddg', 'Retry Real Shorts') as HTMLButtonElement;
        retryBtn.type = 'button';
        retryBtn.onclick = (e) => {
          e.stopPropagation();
          void loadLiveShortsForCurrent(0, true);
        };
        card.appendChild(retryBtn);
      }
      slot.appendChild(card);
      return;
    }

    const sig = `real:${short.youtubeId || globalPos}`;
    if (!force && slot.dataset.hydrated === '1' && slot.dataset.gpos === String(globalPos) && slot.dataset.sig === sig) {
      return;
    }
    if (activeVideoSlotPos === globalPos) stopActiveVideo();

    slot.dataset.hydrated = '1';
    slot.dataset.gpos = String(globalPos);
    slot.dataset.sig = sig;
    slot.innerHTML = '';

    const card = mk('div', 'yts-card');

    // Pure dark cinema gradient backdrop (no fake procedural animations)
    const cv = document.createElement('canvas');
    cv.className = 'yts-canvas';
    cv.width = 360;
    cv.height = 640;
    const initCtx = cv.getContext('2d');
    if (initCtx) {
      const grad = initCtx.createLinearGradient(0, 0, cv.width * 0.4, cv.height);
      grad.addColorStop(0, short.palette[0]);
      grad.addColorStop(0.55, '#09090b');
      grad.addColorStop(1, '#030712');
      initCtx.fillStyle = grad;
      initCtx.fillRect(0, 0, cv.width, cv.height);
    }
    card.appendChild(cv);

    let hasRealThumb = false;
    if (short.thumbUrl) {
      const img = document.createElement('img');
      img.className = 'yts-real-thumb';
      img.src = short.thumbUrl;
      img.alt = short.title;
      img.referrerPolicy = 'no-referrer';
      img.loading = 'eager';
      hasRealThumb = true;
      img.onerror = () => {
        img.style.display = 'none';
        if (globalPos === activePos) activeRealThumbVisible = false;
      };
      img.onload = () => {
        if (globalPos === activePos) activeRealThumbVisible = true;
      };
      card.appendChild(img);
    }

    // Top subtle unboxed metadata overlay (no pill enclosures)
    const topMeta = mk('div', 'yts-card-topmeta');
    if (short.isReal) {
      topMeta.append(
        mk('span', '', `#${short.displayNum.toLocaleString()} of ${totalCount.toLocaleString()}`),
        mk('span', '', '·'),
        mk('span', '', 'Real YouTube'),
        mk('span', '', '·'),
        mk('span', '', formatShortViews(short.viewsBase))
      );
    } else {
      topMeta.append(
        mk('span', '', `#${short.displayNum.toLocaleString()} of ${totalCount.toLocaleString()}`),
        mk('span', '', '·'),
        mk('span', '', short.categoryLabel),
        mk('span', '', '·'),
        mk('span', '', formatShortViews(short.viewsBase))
      );
    }
    card.appendChild(topMeta);

    // Right-hand thumb-zone action rail
    const rail = mk('div', 'yts-rail');

    const isLiked = LIKED_IDS.has(short.id);
    const likeBtn = mk('button', 'yts-rail-btn' + (isLiked ? ' liked' : ''));
    likeBtn.type = 'button';
    const likeIcon = mk('span', 'yts-rail-ico', isLiked ? '❤️' : '🤍');
    const likeCnt = mk('span', 'yts-rail-lbl', formatLikes(short.likesBase + (isLiked ? 1 : 0)));
    likeBtn.append(likeIcon, likeCnt);
    likeBtn.onclick = (e) => {
      e.stopPropagation();
      onInteract?.();
      if (LIKED_IDS.has(short.id)) LIKED_IDS.delete(short.id);
      else {
        LIKED_IDS.add(short.id);
        if (soundEnabled) playArcadeTone(580, 0.07, 'sine');
      }
      const nowLiked = LIKED_IDS.has(short.id);
      likeBtn.classList.toggle('liked', nowLiked);
      likeIcon.textContent = nowLiked ? '❤️' : '🤍';
      likeCnt.textContent = formatLikes(short.likesBase + (nowLiked ? 1 : 0));
    };

    const customList = CUSTOM_COMMENTS.get(short.id) || [];
    const cmtBtn = mk('button', 'yts-rail-btn');
    cmtBtn.type = 'button';
    cmtBtn.append(
      mk('span', 'yts-rail-ico', '💬'),
      mk('span', 'yts-rail-lbl', String(short.comments.length + customList.length))
    );

    const prevRailBtn = mk('button', 'yts-rail-btn yts-fs-only');
    prevRailBtn.type = 'button';
    prevRailBtn.title = 'Previous Short';
    prevRailBtn.append(mk('span', 'yts-rail-ico', '⬆️'), mk('span', 'yts-rail-lbl', 'Prev'));
    prevRailBtn.onclick = (e) => {
      e.stopPropagation();
      scrollToPos(Math.max(0, globalPos - 1));
    };

    const nextRailBtn = mk('button', 'yts-rail-btn');
    nextRailBtn.type = 'button';
    nextRailBtn.title = 'Next Short';
    nextRailBtn.append(mk('span', 'yts-rail-ico', '⬇️'), mk('span', 'yts-rail-lbl', 'Next'));
    nextRailBtn.onclick = (e) => {
      e.stopPropagation();
      scrollToPos(Math.min(totalCount - 1, globalPos + 1));
    };

    // Bottom contrast scrim & captions (created before play handler so creatorName can update from oEmbed)
    const scrim = mk('div', 'yts-scrim');
    const beatBox = mk('div', 'yts-beat-line', short.beats[0]);

    const creatorRow = mk('div', 'yts-creator-row');
    const creatorName = mk('span', 'yts-creator-name', short.creator);
    const isSub = SUBSCRIBED_CREATORS.has(short.creator);
    const subBtn = mk('button', 'yts-sub-btn' + (isSub ? ' subbed' : ''), isSub ? 'Subscribed' : 'Subscribe');
    subBtn.type = 'button';
    subBtn.onclick = (e) => {
      e.stopPropagation();
      onInteract?.();
      const keyName = creatorName.textContent || short.creator;
      if (SUBSCRIBED_CREATORS.has(keyName)) SUBSCRIBED_CREATORS.delete(keyName);
      else SUBSCRIBED_CREATORS.add(keyName);
      const nowSub = SUBSCRIBED_CREATORS.has(keyName);
      subBtn.classList.toggle('subbed', nowSub);
      subBtn.textContent = nowSub ? 'Subscribed' : 'Subscribe';
    };
    creatorRow.append(creatorName, subBtn);

    const titleEl = mk('div', 'yts-title', short.title);
    scrim.append(beatBox, creatorRow, titleEl);

    if (short.isReal && short.youtubeId) {
      const playOverlay = mk('button', 'yts-play-overlay', '▶ Play MP4') as HTMLButtonElement;
      playOverlay.type = 'button';
      playOverlay.title = 'Play inline MP4 stream';

      const railPlayBtn = mk('button', 'yts-rail-btn');
      railPlayBtn.type = 'button';
      railPlayBtn.title = 'Play / Stop MP4';
      railPlayBtn.append(mk('span', 'yts-rail-ico', '▶'), mk('span', 'yts-rail-lbl', 'Play'));

      const triggerPlay = (e: Event) => {
        e.stopPropagation();
        onInteract?.();
        void startInlineMp4Playback(globalPos, card, short, playOverlay, railPlayBtn, creatorName);
      };
      playOverlay.onclick = triggerPlay;
      railPlayBtn.onclick = triggerPlay;
      card.appendChild(playOverlay);

      const ytLink = mk('a', 'yts-rail-btn yts-yt-link') as HTMLAnchorElement;
      ytLink.href = safeYtShortUrl(short.youtubeId);
      ytLink.target = '_blank';
      ytLink.rel = 'noopener noreferrer';
      ytLink.title = 'Open directly on YouTube';
      ytLink.append(mk('span', 'yts-rail-ico', '↗'), mk('span', 'yts-rail-lbl', 'YouTube'));
      ytLink.onclick = (e) => e.stopPropagation();

      rail.append(railPlayBtn, ytLink, likeBtn, cmtBtn, prevRailBtn, nextRailBtn);
    } else {
      rail.append(likeBtn, cmtBtn, prevRailBtn, nextRailBtn);
    }

    card.append(rail, scrim);

    // Bottom progress bar
    const pTrack = mk('div', 'yts-prog-track');
    const pFill = mk('div', 'yts-prog-fill');
    pTrack.appendChild(pFill);
    card.appendChild(pTrack);

    // Comments Drawer (lazy toggle)
    const drawer = mk('div', 'yts-comments-drawer');
    const renderComments = () => {
      drawer.innerHTML = '';
      const dHdr = mk('div', 'yts-drawer-hdr');
      const allC = [...short.comments, ...(CUSTOM_COMMENTS.get(short.id) || [])];
      dHdr.append(mk('span', '', `Comments (${allC.length})`));
      const closeX = mk('button', 'yts-drawer-close', '✕');
      closeX.type = 'button';
      closeX.onclick = (e) => {
        e.stopPropagation();
        openCommentsIdx = null;
        drawer.classList.remove('open');
      };
      dHdr.appendChild(closeX);

      const list = mk('div', 'yts-comment-list');
      allC.forEach((txt, cIdx) => {
        const row = mk('div', 'yts-comment-item');
        row.append(
          mk('div', 'yts-comment-who', cIdx >= short.comments.length ? '@You' : `@Viewer${((short.seed + cIdx * 71) % 899) + 100}`),
          mk('div', 'yts-comment-txt', txt)
        );
        list.appendChild(row);
      });

      const form = mk('form', 'yts-comment-form') as HTMLFormElement;
      const inp = mk('input', 'yts-comment-inp') as HTMLInputElement;
      inp.type = 'text';
      inp.placeholder = 'Add a quick comment…';
      const send = mk('button', 'yts-mini-btn', 'Post');
      send.type = 'submit';
      form.append(inp, send);
      form.onsubmit = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const val = inp.value.trim();
        if (!val) return;
        const arr = CUSTOM_COMMENTS.get(short.id) || [];
        arr.push(val);
        CUSTOM_COMMENTS.set(short.id, arr);
        (cmtBtn.querySelector('.yts-rail-lbl') as HTMLElement).textContent = String(short.comments.length + arr.length);
        renderComments();
      };

      drawer.append(dHdr, list, form);
    };

    cmtBtn.onclick = (e) => {
      e.stopPropagation();
      onInteract?.();
      if (openCommentsIdx === globalPos) {
        openCommentsIdx = null;
        drawer.classList.remove('open');
      } else {
        openCommentsIdx = globalPos;
        renderComments();
        drawer.classList.add('open');
      }
    };
    card.appendChild(drawer);

    slot.appendChild(card);

    if (globalPos === activePos) {
      activeCanvas = cv;
      activeRealThumbVisible = hasRealThumb;
      activeProgressFill = pFill;
      activeBeatEl = beatBox;
    }
  };

  const buildWindowAround = (centerPos: number) => {
    const h = getSlideHeight();
    const maxStart = Math.max(0, totalCount - VIRTUAL_WINDOW_SIZE);
    const newStart = totalCount <= VIRTUAL_WINDOW_SIZE ? 0 : Math.max(0, Math.min(maxStart, centerPos - VIRTUAL_WINDOW_RADIUS));
    const count = Math.min(VIRTUAL_WINDOW_SIZE, totalCount - newStart);
    windowStart = newStart;

    stopActiveVideo();
    suppressScrollSync = true;
    viewport.style.scrollSnapType = 'none';
    track.innerHTML = '';
    slotEls = [];
    for (let i = 0; i < count; i++) {
      const slot = mk('div', 'yts-snap-slot');
      slot.style.height = `${h}px`;
      slot.dataset.gpos = String(newStart + i);
      track.appendChild(slot);
      slotEls.push(slot);
    }
    const localIdx = Math.max(0, Math.min(count - 1, centerPos - newStart));
    viewport.scrollTop = localIdx * h;
    requestAnimationFrame(() => {
      if (!destroyed) {
        viewport.style.scrollSnapType = 'y mandatory';
        suppressScrollSync = false;
      }
    });
  };

  const dehydrateFarSlots = (centerPos: number) => {
    slotEls.forEach((slot) => {
      const gpos = Number(slot.dataset.gpos || 0);
      if (Math.abs(gpos - centerPos) > 2 && slot.dataset.hydrated === '1') {
        slot.dataset.hydrated = '0';
        slot.dataset.sig = '';
        slot.innerHTML = '';
      }
    });
  };

  const syncWindow = (newPos: number) => {
    const prevPos = activePos;
    activePos = Math.max(0, Math.min(totalCount - 1, newPos));
    if (prevPos !== activePos && activeVideoSlotPos !== activePos) {
      stopActiveVideo();
    }
    activeShort = getShortAt(activePos);
    countBtn.textContent = `${(activePos + 1).toLocaleString()} / ${totalCount.toLocaleString()}`;
    activeSlideStartMs = performance.now();
    lastBeatIdx = -1;
    openCommentsIdx = null;
    activeCanvas = null;
    activeRealThumbVisible = false;
    activeProgressFill = null;
    activeBeatEl = null;

    const windowEnd = windowStart + slotEls.length - 1;
    const needsRecenter =
      slotEls.length === 0 ||
      activePos < windowStart ||
      activePos > windowEnd ||
      (activePos - windowStart < 5 && windowStart > 0) ||
      (windowEnd - activePos < 5 && windowEnd < totalCount - 1);

    if (needsRecenter) {
      buildWindowAround(activePos);
    }

    for (let gp = Math.max(windowStart, activePos - 1); gp <= Math.min(windowStart + slotEls.length - 1, activePos + 1); gp++) {
      const slot = slotEls[gp - windowStart];
      if (slot) hydrateSlot(gp, slot);
    }
    const curSlot = slotEls[activePos - windowStart];
    if (curSlot) {
      activeCanvas = curSlot.querySelector('canvas');
      const thumbImg = curSlot.querySelector('.yts-real-thumb') as HTMLImageElement | null;
      activeRealThumbVisible = Boolean(thumbImg && thumbImg.style.display !== 'none');
      activeProgressFill = curSlot.querySelector('.yts-prog-fill');
      activeBeatEl = curSlot.querySelector('.yts-beat-line');
    }
    dehydrateFarSlots(activePos);
    maybePrefetchMoreRealShorts(activePos);
  };

  const scrollToPos = (pos: number, smooth = true) => {
    onInteract?.();
    const clamped = Math.max(0, Math.min(totalCount - 1, pos));
    const h = getSlideHeight();
    const insideSafeWindow =
      slotEls.length > 0 &&
      clamped >= windowStart + 2 &&
      clamped <= windowStart + slotEls.length - 3;

    if (smooth && insideSafeWindow) {
      viewport.scrollTo({ top: (clamped - windowStart) * h, behavior: 'smooth' });
      syncWindow(clamped);
    } else {
      buildWindowAround(clamped);
      syncWindow(clamped);
    }
  };

  const refreshHydratedSlots = () => {
    if (destroyed) return;
    activeShort = getShortAt(activePos);
    for (let gp = Math.max(windowStart, activePos - 1); gp <= Math.min(windowStart + slotEls.length - 1, activePos + 1); gp++) {
      const slot = slotEls[gp - windowStart];
      if (!slot) continue;
      if (gp === activeVideoSlotPos && activeVideoEl) continue;
      hydrateSlot(gp, slot, true);
    }
    const curSlot = slotEls[activePos - windowStart];
    if (curSlot) {
      activeCanvas = curSlot.querySelector('canvas');
      const thumbImg = curSlot.querySelector('.yts-real-thumb') as HTMLImageElement | null;
      activeRealThumbVisible = Boolean(thumbImg && thumbImg.style.display !== 'none');
      activeProgressFill = curSlot.querySelector('.yts-prog-fill');
      activeBeatEl = curSlot.querySelector('.yts-beat-line');
    }
  };

  const loadLiveShortsForCurrent = async (batch = 0, forceRetry = false) => {
    const reqKey = getFeedKey();
    const reqCat = activeCat;
    const reqQ = searchQuery;
    searchClearBtn.style.display = reqQ ? 'inline-block' : 'none';
    if (forceRetry) {
      LIVE_SHORTS_BATCH_DONE.delete(reqKey);
    }
    if (batch === 0 && !currentLiveList.length) {
      loadingLive = true;
      searchStatus.textContent = reqQ ? `Searching "${reqQ}"…` : 'Loading real Shorts…';
      refreshHydratedSlots();
    } else if (batch > 0) {
      loadingMoreBatch = true;
      loadMoreBtn.disabled = true;
      searchStatus.textContent = 'Loading more real Shorts…';
    }

    const items = await fetchLiveShorts({ category: reqCat, q: reqQ, batch });
    if (destroyed || getFeedKey() !== reqKey) return;

    loadingLive = false;
    loadingMoreBatch = false;
    loadMoreBtn.disabled = false;
    currentLiveList = items;

    if (pendingTargetYtId && items.length) {
      const targetIdx = items.findIndex((x) => x.youtubeId === pendingTargetYtId);
      pendingTargetYtId = '';
      if (targetIdx >= 0 && targetIdx !== activePos) {
        activePos = targetIdx;
        buildWindowAround(activePos);
        syncWindow(activePos);
      }
    }

    if (items.length) {
      searchStatus.textContent = reqQ
        ? `${items.length} real Shorts for "${reqQ}"`
        : `${items.length} real YouTube Shorts`;
    } else {
      searchStatus.textContent = reqQ
        ? `No real Shorts for "${reqQ}"`
        : 'Real Shorts unavailable';
    }
    refreshHydratedSlots();
  };

  const maybePrefetchMoreRealShorts = (pos: number) => {
    if (loadingLive || loadingMoreBatch || !currentLiveList.length) return;
    const key = getFeedKey();
    const lastBatch = LIVE_SHORTS_BATCH_DONE.get(key) ?? 0;
    if (lastBatch >= 5) return;
    const nearEnd = pos >= currentLiveList.length - 5 && pos < currentLiveList.length + 2;
    const jumpedFar = pos >= currentLiveList.length && lastBatch < 2;
    if (nearEnd || jumpedFar) {
      void loadLiveShortsForCurrent(lastBatch + 1);
    }
  };

  const rebuildTrack = (startPos = 0) => {
    stopActiveVideo();
    totalCount = getShortCategoryCount(activeCat);
    jumpInp.max = String(totalCount);
    jumpInp.placeholder = `Jump # (1 – ${totalCount.toLocaleString()})`;
    const clamped = Math.max(0, Math.min(totalCount - 1, startPos));
    buildWindowAround(clamped);
    syncWindow(clamped);
  };

  // Build category tabs (interactive filter buttons)
  SHORT_CATEGORIES.forEach((cat) => {
    const b = mk('button', 'yts-cat-btn' + (cat.id === activeCat ? ' active' : ''), cat.label);
    b.type = 'button';
    b.onclick = () => {
      onInteract?.();
      activeCat = cat.id;
      searchQuery = '';
      pendingTargetYtId = '';
      searchInp.value = '';
      currentLiveList = getCachedRealShorts(activeCat, '');
      loadingLive = currentLiveList.length === 0;
      Object.entries(catBtns).forEach(([k, btn]) => btn.classList.toggle('active', k === cat.id));
      rebuildTrack(0);
      void loadLiveShortsForCurrent(0);
    };
    catBtns[cat.id] = b;
    catRow.appendChild(b);
  });

  searchForm.onsubmit = (e) => {
    e.preventDefault();
    onInteract?.();
    const q = searchInp.value.trim().slice(0, 100);
    searchQuery = q;
    pendingTargetYtId = '';
    currentLiveList = getCachedRealShorts(activeCat, searchQuery);
    loadingLive = currentLiveList.length === 0;
    rebuildTrack(0);
    void loadLiveShortsForCurrent(0);
  };

  searchClearBtn.onclick = () => {
    onInteract?.();
    searchQuery = '';
    pendingTargetYtId = '';
    searchInp.value = '';
    currentLiveList = getCachedRealShorts(activeCat, '');
    loadingLive = currentLiveList.length === 0;
    rebuildTrack(0);
    void loadLiveShortsForCurrent(0);
  };

  loadMoreBtn.onclick = () => {
    onInteract?.();
    if (loadingMoreBatch) return;
    const nextBatch = (LIVE_SHORTS_BATCH_DONE.get(getFeedKey()) ?? -1) + 1;
    void loadLiveShortsForCurrent(nextBatch);
  };

  countBtn.onclick = () => {
    const open = jumpBar.classList.toggle('open');
    if (open) {
      jumpInp.value = String(activePos + 1);
      setTimeout(() => jumpInp.select(), 20);
    }
  };
  jumpClose.onclick = () => jumpBar.classList.remove('open');
  jumpBar.onsubmit = (e) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(totalCount, parseInt(jumpInp.value || '1', 10) || 1));
    jumpBar.classList.remove('open');
    scrollToPos(num - 1, false);
  };

  randBtn.onclick = () => {
    const next = Math.floor(Math.random() * totalCount);
    scrollToPos(next, false);
    if (soundEnabled) playArcadeTone(480, 0.06, 'triangle');
  };
  upBtn.onclick = () => scrollToPos(activePos - 1);
  downBtn.onclick = () => scrollToPos(activePos + 1);
  sndBtn.onclick = () => {
    soundEnabled = !soundEnabled;
    sndBtn.textContent = soundEnabled ? '🔊' : '🔇';
    if (soundEnabled) playArcadeTone(620, 0.07, 'sine');
  };

  root.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      scrollToPos(activePos + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      scrollToPos(activePos - 1);
    }
  });

  const applySlotHeights = () => {
    const h = getSlideHeight();
    slotEls.forEach((s) => {
      s.style.height = `${h}px`;
    });
    const prevSnap = viewport.style.scrollSnapType;
    suppressScrollSync = true;
    viewport.style.scrollSnapType = 'none';
    viewport.scrollTop = Math.max(0, activePos - windowStart) * h;
    requestAnimationFrame(() => {
      if (!destroyed) {
        viewport.style.scrollSnapType = prevSnap || 'y mandatory';
        suppressScrollSync = false;
      }
    });
  };

  fsBtn.onclick = () => {
    onInteract?.();
    if (isFs) {
      exitGameFullscreen();
      return;
    }
    const parent = root.parentElement;
    isFs = true;
    root.classList.add('is-fullscreen');
    fsBtn.textContent = '✕';
    enterGameFullscreen({
      content: root,
      onExit: () => {
        isFs = false;
        root.classList.remove('is-fullscreen');
        fsBtn.textContent = '⛶';
        if (parent && parent.isConnected) parent.appendChild(root);
        requestAnimationFrame(applySlotHeights);
        window.setTimeout(() => {
          if (!destroyed) applySlotHeights();
        }, 120);
      },
    });
    requestAnimationFrame(applySlotHeights);
    window.setTimeout(() => {
      if (!destroyed) applySlotHeights();
    }, 120);
  };

  let scrollDebounce: number | null = null;
  viewport.addEventListener(
    'scroll',
    () => {
      if (suppressScrollSync) return;
      onInteract?.();
      if (scrollDebounce !== null) window.clearTimeout(scrollDebounce);
      scrollDebounce = window.setTimeout(() => {
        const h = getSlideHeight();
        const localIdx = Math.max(0, Math.min(slotEls.length - 1, Math.round(viewport.scrollTop / h)));
        const nextGlobal = windowStart + localIdx;
        if (nextGlobal !== activePos) {
          syncWindow(nextGlobal);
          if (soundEnabled) playArcadeTone(440 + (nextGlobal % 6) * 45, 0.04, 'sine', 0.025);
        }
      }, 65);
    },
    { passive: true }
  );

  // Keep track height synced dynamically (e.g. parent enters/exits Fullscreen)
  const resizeObs =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (!destroyed && slotEls.length) applySlotHeights();
        })
      : null;
  resizeObs?.observe(viewport);

  // Initial mount
  requestAnimationFrame(() => {
    rebuildTrack(activePos);
    void loadLiveShortsForCurrent(0);
  });

  // Lightweight progress/caption loop for active real Short card (no fake canvas animations)
  let raf = 0;
  const tick = (now: number) => {
    if (destroyed || !root.isConnected) return;
    if (isSoundOn) soundEnabled = isSoundOn();
    const short = activeShort;
    if (short && !activeVideoEl) {
      const elapsedSec = Math.max(0, (now - activeSlideStartMs) / 1000);
      const loopDur = 12;
      const loopT = elapsedSec % loopDur;
      if (activeProgressFill) {
        activeProgressFill.style.transform = `scaleX(${Math.min(1, loopT / loopDur).toFixed(4)})`;
      }
      const beatIdx = Math.min(2, Math.floor((loopT / loopDur) * 3));
      if (beatIdx !== lastBeatIdx && activeBeatEl) {
        lastBeatIdx = beatIdx;
        activeBeatEl.textContent = short.beats[beatIdx];
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    element: root,
    jumpToRandom: () => {
      const next = Math.floor(Math.random() * totalCount);
      scrollToPos(next, false);
    },
    jumpToIndex: (index: number) => {
      scrollToPos(index, false);
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      stopActiveVideo();
      cancelAnimationFrame(raf);
      resizeObs?.disconnect();
      if (scrollDebounce !== null) window.clearTimeout(scrollDebounce);
      if (isFs) exitGameFullscreen();
    },
  };
}
