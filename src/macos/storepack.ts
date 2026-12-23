import { mk, toast } from './utils';

export type PackCategory = 'games' | 'utilities' | 'converters' | 'calculators' | 'devtools' | 'ai' | 'productivity';

export interface PackAppDef {
  id: string;
  name: string;
  subtitle: string;
  developer: string;
  category: PackCategory;
  iconEmoji: string;
  iconGrad: string;
  w: number;
  h: number;
  sizeLabel: string;
  description: string;
  highlights: string[];
  kind: 'converter' | 'calc' | 'tool' | 'play';
  key: string;
}

interface UnitSpec {
  id: string;
  label: string;
  factor: number; // multiplier to base unit
}

interface ConverterConfig {
  units: UnitSpec[];
  defaultFrom: string;
  defaultTo: string;
  formula?: string;
}

const CONVERTER_CONFIGS: Record<string, ConverterConfig> = {
  length: {
    defaultFrom: 'm',
    defaultTo: 'ft',
    units: [
      { id: 'mm', label: 'Millimeters (mm)', factor: 0.001 },
      { id: 'cm', label: 'Centimeters (cm)', factor: 0.01 },
      { id: 'm', label: 'Meters (m)', factor: 1 },
      { id: 'km', label: 'Kilometers (km)', factor: 1000 },
      { id: 'in', label: 'Inches (in)', factor: 0.0254 },
      { id: 'ft', label: 'Feet (ft)', factor: 0.3048 },
      { id: 'yd', label: 'Yards (yd)', factor: 0.9144 },
      { id: 'mi', label: 'Miles (mi)', factor: 1609.344 },
    ],
  },
  mass: {
    defaultFrom: 'kg',
    defaultTo: 'lb',
    units: [
      { id: 'mg', label: 'Milligrams (mg)', factor: 0.000001 },
      { id: 'g', label: 'Grams (g)', factor: 0.001 },
      { id: 'kg', label: 'Kilograms (kg)', factor: 1 },
      { id: 't', label: 'Metric Tons (t)', factor: 1000 },
      { id: 'oz', label: 'Ounces (oz)', factor: 0.0283495 },
      { id: 'lb', label: 'Pounds (lb)', factor: 0.45359237 },
      { id: 'st', label: 'Stone (st)', factor: 6.350293 },
    ],
  },
  speed: {
    defaultFrom: 'mph',
    defaultTo: 'kmh',
    units: [
      { id: 'mps', label: 'Meters/sec (m/s)', factor: 1 },
      { id: 'kmh', label: 'Kilometers/hr (km/h)', factor: 1 / 3.6 },
      { id: 'mph', label: 'Miles/hr (mph)', factor: 0.44704 },
      { id: 'kn', label: 'Knots (kn)', factor: 0.514444 },
      { id: 'fps', label: 'Feet/sec (ft/s)', factor: 0.3048 },
    ],
  },
  volume: {
    defaultFrom: 'l',
    defaultTo: 'gal',
    units: [
      { id: 'ml', label: 'Milliliters (mL)', factor: 0.001 },
      { id: 'l', label: 'Liters (L)', factor: 1 },
      { id: 'tsp', label: 'Teaspoons (tsp)', factor: 0.00492892 },
      { id: 'tbsp', label: 'Tablespoons (tbsp)', factor: 0.0147868 },
      { id: 'cup', label: 'US Cups', factor: 0.236588 },
      { id: 'pt', label: 'US Pints (pt)', factor: 0.473176 },
      { id: 'qt', label: 'US Quarts (qt)', factor: 0.946353 },
      { id: 'gal', label: 'US Gallons (gal)', factor: 3.78541 },
    ],
  },
  area: {
    defaultFrom: 'sqm',
    defaultTo: 'sqft',
    units: [
      { id: 'sqcm', label: 'Sq Centimeters (cm²)', factor: 0.0001 },
      { id: 'sqm', label: 'Sq Meters (m²)', factor: 1 },
      { id: 'sqft', label: 'Sq Feet (ft²)', factor: 0.092903 },
      { id: 'sqyd', label: 'Sq Yards (yd²)', factor: 0.836127 },
      { id: 'acre', label: 'Acres', factor: 4046.8564 },
      { id: 'ha', label: 'Hectares (ha)', factor: 10000 },
      { id: 'sqkm', label: 'Sq Kilometers (km²)', factor: 1000000 },
      { id: 'sqmi', label: 'Sq Miles (mi²)', factor: 2589988.11 },
    ],
  },
  time: {
    defaultFrom: 'hr',
    defaultTo: 'min',
    units: [
      { id: 'ms', label: 'Milliseconds (ms)', factor: 0.001 },
      { id: 's', label: 'Seconds (s)', factor: 1 },
      { id: 'min', label: 'Minutes (min)', factor: 60 },
      { id: 'hr', label: 'Hours (hr)', factor: 3600 },
      { id: 'day', label: 'Days', factor: 86400 },
      { id: 'wk', label: 'Weeks', factor: 604800 },
      { id: 'yr', label: 'Years (365d)', factor: 31536000 },
    ],
  },
  data: {
    defaultFrom: 'gb',
    defaultTo: 'mb',
    units: [
      { id: 'b', label: 'Bytes (B)', factor: 1 },
      { id: 'kb', label: 'Kilobytes (KB)', factor: 1024 },
      { id: 'mb', label: 'Megabytes (MB)', factor: 1024 ** 2 },
      { id: 'gb', label: 'Gigabytes (GB)', factor: 1024 ** 3 },
      { id: 'tb', label: 'Terabytes (TB)', factor: 1024 ** 4 },
      { id: 'pb', label: 'Petabytes (PB)', factor: 1024 ** 5 },
    ],
  },
  datarate: {
    defaultFrom: 'mbps',
    defaultTo: 'mbs',
    units: [
      { id: 'kbps', label: 'Kilobits/s (Kbps)', factor: 1000 },
      { id: 'mbps', label: 'Megabits/s (Mbps)', factor: 1e6 },
      { id: 'gbps', label: 'Gigabits/s (Gbps)', factor: 1e9 },
      { id: 'kbs', label: 'Kilobytes/s (KB/s)', factor: 8000 },
      { id: 'mbs', label: 'Megabytes/s (MB/s)', factor: 8e6 },
      { id: 'gbs', label: 'Gigabytes/s (GB/s)', factor: 8e9 },
    ],
  },
  pressure: {
    defaultFrom: 'psi',
    defaultTo: 'bar',
    units: [
      { id: 'pa', label: 'Pascals (Pa)', factor: 1 },
      { id: 'kpa', label: 'Kilopascals (kPa)', factor: 1000 },
      { id: 'bar', label: 'Bar', factor: 100000 },
      { id: 'psi', label: 'PSI', factor: 6894.757 },
      { id: 'atm', label: 'Atmospheres (atm)', factor: 101325 },
      { id: 'mmhg', label: 'mmHg (Torr)', factor: 133.322 },
    ],
  },
  energy: {
    defaultFrom: 'kcal',
    defaultTo: 'kj',
    units: [
      { id: 'j', label: 'Joules (J)', factor: 1 },
      { id: 'kj', label: 'Kilojoules (kJ)', factor: 1000 },
      { id: 'cal', label: 'Calories (cal)', factor: 4.184 },
      { id: 'kcal', label: 'Kilocalories (kcal)', factor: 4184 },
      { id: 'wh', label: 'Watt-hours (Wh)', factor: 3600 },
      { id: 'kwh', label: 'Kilowatt-hours (kWh)', factor: 3600000 },
    ],
  },
  power: {
    defaultFrom: 'hp',
    defaultTo: 'kw',
    units: [
      { id: 'w', label: 'Watts (W)', factor: 1 },
      { id: 'kw', label: 'Kilowatts (kW)', factor: 1000 },
      { id: 'mw', label: 'Megawatts (MW)', factor: 1e6 },
      { id: 'hp', label: 'Horsepower (hp)', factor: 745.7 },
      { id: 'btu', label: 'BTU/hour', factor: 0.293071 },
    ],
  },
  angle: {
    defaultFrom: 'deg',
    defaultTo: 'rad',
    units: [
      { id: 'deg', label: 'Degrees (°)', factor: 1 },
      { id: 'rad', label: 'Radians (rad)', factor: 180 / Math.PI },
      { id: 'grad', label: 'Gradians (gon)', factor: 0.9 },
      { id: 'turn', label: 'Full Turns', factor: 360 },
      { id: 'arcmin', label: 'Arcminutes (′)', factor: 1 / 60 },
    ],
  },
  freq: {
    defaultFrom: 'ghz',
    defaultTo: 'mhz',
    units: [
      { id: 'hz', label: 'Hertz (Hz)', factor: 1 },
      { id: 'khz', label: 'Kilohertz (kHz)', factor: 1e3 },
      { id: 'mhz', label: 'Megahertz (MHz)', factor: 1e6 },
      { id: 'ghz', label: 'Gigahertz (GHz)', factor: 1e9 },
      { id: 'rpm', label: 'RPM', factor: 1 / 60 },
    ],
  },
  force: {
    defaultFrom: 'lbf',
    defaultTo: 'n',
    units: [
      { id: 'n', label: 'Newtons (N)', factor: 1 },
      { id: 'kn', label: 'Kilonewtons (kN)', factor: 1000 },
      { id: 'lbf', label: 'Pounds-force (lbf)', factor: 4.44822 },
      { id: 'kgf', label: 'Kilograms-force (kgf)', factor: 9.80665 },
      { id: 'dyn', label: 'Dynes (dyn)', factor: 1e-5 },
    ],
  },
  torque: {
    defaultFrom: 'ftlb',
    defaultTo: 'nm',
    units: [
      { id: 'nm', label: 'Newton-meters (N·m)', factor: 1 },
      { id: 'ftlb', label: 'Foot-pounds (ft·lb)', factor: 1.355818 },
      { id: 'inlb', label: 'Inch-pounds (in·lb)', factor: 0.112985 },
      { id: 'kgm', label: 'Kilogram-meters (kg·m)', factor: 9.80665 },
    ],
  },
  density: {
    defaultFrom: 'gcm3',
    defaultTo: 'kgm3',
    units: [
      { id: 'kgm3', label: 'kg/m³', factor: 1 },
      { id: 'gcm3', label: 'g/cm³', factor: 1000 },
      { id: 'lbft3', label: 'lb/ft³', factor: 16.01846 },
      { id: 'lbgal', label: 'lb/gal (US)', factor: 119.8264 },
    ],
  },
  cssunits: {
    defaultFrom: 'px',
    defaultTo: 'rem',
    units: [
      { id: 'px', label: 'Pixels (px)', factor: 1 },
      { id: 'rem', label: 'rem (16px base)', factor: 16 },
      { id: 'em', label: 'em (16px base)', factor: 16 },
      { id: 'pt', label: 'Points (pt)', factor: 96 / 72 },
      { id: 'in', label: 'CSS Inches (in)', factor: 96 },
      { id: 'cm', label: 'CSS Centimeters (cm)', factor: 96 / 2.54 },
    ],
  },
  cooking: {
    defaultFrom: 'cup',
    defaultTo: 'tbsp',
    units: [
      { id: 'tsp', label: 'Teaspoons (tsp)', factor: 1 },
      { id: 'tbsp', label: 'Tablespoons (tbsp)', factor: 3 },
      { id: 'floz', label: 'Fluid Ounces (fl oz)', factor: 6 },
      { id: 'cup', label: 'US Cups', factor: 48 },
      { id: 'pt', label: 'Pints', factor: 96 },
      { id: 'ml', label: 'Milliliters (mL)', factor: 0.202884 },
      { id: 'stick', label: 'Butter Sticks (US)', factor: 24 },
    ],
  },
};

const mkDef = (
  id: string,
  name: string,
  subtitle: string,
  category: PackCategory,
  iconEmoji: string,
  iconGrad: string,
  kind: PackAppDef['kind'],
  key: string,
  w = 430,
  h = 490
): PackAppDef => ({
  id,
  name,
  subtitle,
  developer:
    category === 'games'
      ? 'Golden Gate Arcade'
      : category === 'devtools'
        ? 'Golden Gate Dev'
        : category === 'converters'
          ? 'Golden Gate Units'
          : category === 'calculators'
            ? 'Golden Gate Math'
            : 'Golden Gate Labs',
  category,
  iconEmoji,
  iconGrad,
  w,
  h,
  sizeLabel: '10 KB',
  description: `${subtitle}. Runs completely offline in its own lightweight window with instant controls, crisp dark & light mode styling, and zero clutter.`,
  highlights: ['Instant offline launch', 'Clean keyboard & touch support', 'Removable from Dock anytime'],
  kind,
  key,
});

export const PACK_APPS: PackAppDef[] = [
  // ---- 20 CONVERTERS ----
  mkDef('cv_length', 'Length Converter', 'Convert meters, feet, inches, miles & more', 'converters', '📏', 'linear-gradient(135deg,#0ea5e9,#0369a1)', 'converter', 'length'),
  mkDef('cv_mass', 'Weight & Mass', 'Convert kg, lb, oz, grams & metric tons', 'converters', '⚖️', 'linear-gradient(135deg,#6366f1,#4338ca)', 'converter', 'mass'),
  mkDef('cv_temp', 'Temperature', 'Convert Celsius, Fahrenheit & Kelvin live', 'converters', '🌡️', 'linear-gradient(135deg,#f97316,#dc2626)', 'converter', 'temp'),
  mkDef('cv_speed', 'Speed Converter', 'Convert mph, km/h, m/s & knots', 'converters', '🏎️', 'linear-gradient(135deg,#ef4444,#b91c1c)', 'converter', 'speed'),
  mkDef('cv_volume', 'Volume Converter', 'Convert liters, gallons, cups & mL', 'converters', '🧪', 'linear-gradient(135deg,#06b6d4,#0e7490)', 'converter', 'volume'),
  mkDef('cv_area', 'Area Converter', 'Convert m², ft², acres, hectares & mi²', 'converters', '🗺️', 'linear-gradient(135deg,#10b981,#047857)', 'converter', 'area'),
  mkDef('cv_time', 'Time Converter', 'Convert seconds, minutes, hours, days & years', 'converters', '⏳', 'linear-gradient(135deg,#8b5cf6,#6d28d9)', 'converter', 'time'),
  mkDef('cv_data', 'Storage Sizes', 'Convert bytes, KB, MB, GB, TB & PB', 'converters', '💾', 'linear-gradient(135deg,#3b82f6,#1d4ed8)', 'converter', 'data'),
  mkDef('cv_datarate', 'Bandwidth Calc', 'Convert Mbps, Gbps, MB/s & KB/s', 'converters', '📶', 'linear-gradient(135deg,#2563eb,#0f172a)', 'converter', 'datarate'),
  mkDef('cv_pressure', 'Pressure Units', 'Convert PSI, Bar, kPa, atm & mmHg', 'converters', '🎈', 'linear-gradient(135deg,#14b8a6,#0f766e)', 'converter', 'pressure'),
  mkDef('cv_energy', 'Energy Units', 'Convert Joules, kcal, Wh & kWh', 'converters', '⚡', 'linear-gradient(135deg,#eab308,#ca8a04)', 'converter', 'energy'),
  mkDef('cv_power', 'Power Units', 'Convert Watts, kW, horsepower & BTU/hr', 'converters', '🔌', 'linear-gradient(135deg,#f59e0b,#b45309)', 'converter', 'power'),
  mkDef('cv_angle', 'Angle Converter', 'Convert degrees, radians, gradians & turns', 'converters', '📐', 'linear-gradient(135deg,#a855f7,#7e22ce)', 'converter', 'angle'),
  mkDef('cv_freq', 'Frequency Units', 'Convert Hz, kHz, MHz, GHz & RPM', 'converters', '📡', 'linear-gradient(135deg,#0ea5e9,#4f46e5)', 'converter', 'freq'),
  mkDef('cv_fuel', 'Fuel Economy', 'Convert MPG (US/UK) & L/100km live', 'converters', '⛽', 'linear-gradient(135deg,#f97316,#c2410c)', 'converter', 'fuel'),
  mkDef('cv_force', 'Force Units', 'Convert Newtons, lbf, kgf & dynes', 'converters', '🏋️', 'linear-gradient(135deg,#64748b,#334155)', 'converter', 'force'),
  mkDef('cv_torque', 'Torque Units', 'Convert N·m, ft·lb, in·lb & kg·m', 'converters', '🔧', 'linear-gradient(135deg,#475569,#0f172a)', 'converter', 'torque'),
  mkDef('cv_density', 'Density Units', 'Convert kg/m³, g/cm³, lb/ft³ & lb/gal', 'converters', '🧊', 'linear-gradient(135deg,#38bdf8,#0284c7)', 'converter', 'density'),
  mkDef('cv_css', 'CSS Unit Calc', 'Convert px, rem, em, pt, in & cm', 'converters', '🖥️', 'linear-gradient(135deg,#ec4899,#be185d)', 'converter', 'cssunits'),
  mkDef('cv_cook', 'Kitchen Measures', 'Convert tsp, tbsp, cups, fl oz & butter', 'converters', '🥄', 'linear-gradient(135deg,#fb923c,#ea580c)', 'converter', 'cooking'),

  // ---- 20 CALCULATORS ----
  mkDef('cc_tip', 'Tip & Split', 'Calculate tip percentage and split any bill', 'calculators', '🧾', 'linear-gradient(135deg,#10b981,#059669)', 'calc', 'tip'),
  mkDef('cc_mortgage', 'Mortgage Calc', 'Estimate monthly home payment & interest', 'calculators', '🏠', 'linear-gradient(135deg,#2563eb,#1e40af)', 'calc', 'mortgage'),
  mkDef('cc_compound', 'Compound Growth', 'Project investments with monthly deposits', 'calculators', '📈', 'linear-gradient(135deg,#22c55e,#15803d)', 'calc', 'compound'),
  mkDef('cc_simple', 'Simple Interest', 'Fast interest & final balance calculator', 'calculators', '💵', 'linear-gradient(135deg,#16a34a,#166534)', 'calc', 'simple'),
  mkDef('cc_loan', 'Loan Payment', 'Auto or personal loan payment estimator', 'calculators', '🚗', 'linear-gradient(135deg,#0ea5e9,#0369a1)', 'calc', 'loan'),
  mkDef('cc_bmi', 'BMI Calculator', 'Calculate Body Mass Index & category', 'calculators', '❤️', 'linear-gradient(135deg,#f43f5e,#be123c)', 'calc', 'bmi'),
  mkDef('cc_discount', 'Discount & Tax', 'Sale price after discount and sales tax', 'calculators', '🏷️', 'linear-gradient(135deg,#f59e0b,#d97706)', 'calc', 'discount'),
  mkDef('cc_pct', 'Percent Change', 'Percent increase, decrease & difference', 'calculators', '％', 'linear-gradient(135deg,#6366f1,#4338ca)', 'calc', 'pct'),
  mkDef('cc_age', 'Age Calculator', 'Exact years, months & days until next bday', 'calculators', '🎂', 'linear-gradient(135deg,#ec4899,#db2777)', 'calc', 'age'),
  mkDef('cc_dates', 'Date Difference', 'Count days, weeks & hours between dates', 'calculators', '📆', 'linear-gradient(135deg,#8b5cf6,#6d28d9)', 'calc', 'dates'),
  mkDef('cc_gpa', 'GPA Calculator', 'Compute weighted semester GPA from grades', 'calculators', '🎓', 'linear-gradient(135deg,#0d9488,#115e59)', 'calc', 'gpa'),
  mkDef('cc_grade', 'Final Grade Need', 'See what score you need on your final exam', 'calculators', '📝', 'linear-gradient(135deg,#3b82f6,#1d4ed8)', 'calc', 'grade'),
  mkDef('cc_base', 'Base Converter', 'Convert Binary, Octal, Decimal & Hex', 'calculators', '0️⃣', 'linear-gradient(135deg,#1e293b,#0f172a)', 'calc', 'base'),
  mkDef('cc_prime', 'Prime Checker', 'Check primality & list prime factors', 'calculators', '🔢', 'linear-gradient(135deg,#7c3aed,#5b21b6)', 'calc', 'prime'),
  mkDef('cc_quad', 'Quadratic Solver', 'Solve ax² + bx + c = 0 real & complex roots', 'calculators', '𝑓', 'linear-gradient(135deg,#0284c7,#075985)', 'calc', 'quad'),
  mkDef('cc_aspect', 'Aspect Ratio', 'Simplify ratios & scale image dimensions', 'calculators', '🖼️', 'linear-gradient(135deg,#a855f7,#6b21a8)', 'calc', 'aspect'),
  mkDef('cc_pace', 'Run Pace Calc', 'Compute pace/mile, pace/km & race times', 'calculators', '🏃', 'linear-gradient(135deg,#f97316,#ea580c)', 'calc', 'pace'),
  mkDef('cc_elec', 'Energy Cost', 'Estimate daily, monthly & annual power cost', 'calculators', '💡', 'linear-gradient(135deg,#eab308,#a16207)', 'calc', 'elec'),
  mkDef('cc_savings', 'Savings Goal', 'Months needed to hit your target amount', 'calculators', '🏦', 'linear-gradient(135deg,#10b981,#047857)', 'calc', 'savings'),
  mkDef('cc_salary', 'Hourly ↔ Salary', 'Convert hourly wage to annual & biweekly', 'calculators', '💼', 'linear-gradient(135deg,#475569,#1e293b)', 'calc', 'salary'),

  // ---- 25 TEXT / DEV / GENERATORS ----
  mkDef('dt_words', 'Word Counter', 'Live words, characters, sentences & lines', 'devtools', '🔤', 'linear-gradient(135deg,#3b82f6,#1d4ed8)', 'tool', 'words', 470, 500),
  mkDef('dt_case', 'Case Converter', 'UPPER, lower, Title, camel & snake_case', 'devtools', 'Aa', 'linear-gradient(135deg,#6366f1,#4338ca)', 'tool', 'case', 470, 500),
  mkDef('dt_base64', 'Base64 Codec', 'Encode and decode UTF-8 Base64 strings', 'devtools', '🔐', 'linear-gradient(135deg,#0f172a,#334155)', 'tool', 'base64', 470, 500),
  mkDef('dt_url', 'URL Encoder', 'Encode or decode query strings & URLs', 'devtools', '🔗', 'linear-gradient(135deg,#0ea5e9,#0369a1)', 'tool', 'url', 470, 500),
  mkDef('dt_json', 'JSON Formatter', 'Prettify, minify & validate JSON payloads', 'devtools', '{}', 'linear-gradient(135deg,#10b981,#047857)', 'tool', 'json', 510, 520),
  mkDef('dt_hash', 'SHA-256 Hash', 'Instant Web Crypto SHA-1 / 256 / 512 hashes', 'devtools', '#️⃣', 'linear-gradient(135deg,#475569,#0f172a)', 'tool', 'hash', 490, 480),
  mkDef('dt_pass', 'Password Gen', 'Strong random passwords with custom rules', 'devtools', '🔑', 'linear-gradient(135deg,#ef4444,#b91c1c)', 'tool', 'pass', 440, 480),
  mkDef('dt_uuid', 'UUID Generator', 'Generate batches of random v4 UUIDs', 'devtools', '🆔', 'linear-gradient(135deg,#8b5cf6,#6d28d9)', 'tool', 'uuid', 450, 480),
  mkDef('dt_rand', 'Random Number', 'Roll custom min–max random number ranges', 'utilities', '🎯', 'linear-gradient(135deg,#f59e0b,#d97706)', 'tool', 'rand', 420, 460),
  mkDef('dt_dice', 'Coin & Dice', 'Flip coins and roll d4–d20 RPG dice', 'utilities', '🎲', 'linear-gradient(135deg,#f97316,#ea580c)', 'tool', 'dice', 420, 470),
  mkDef('dt_lorem', 'Lorem Ipsum', 'Generate clean placeholder paragraphs', 'devtools', '📜', 'linear-gradient(135deg,#64748b,#475569)', 'tool', 'lorem', 480, 500),
  mkDef('dt_morse', 'Morse Code', 'Translate English text ↔ Morse code', 'utilities', '••', 'linear-gradient(135deg,#14b8a6,#0f766e)', 'tool', 'morse', 470, 500),
  mkDef('dt_bin', 'Text ↔ Binary', 'Convert text strings to 8-bit binary', 'devtools', '💻', 'linear-gradient(135deg,#1e293b,#020617)', 'tool', 'binary', 470, 500),
  mkDef('dt_rot13', 'Caesar / ROT13', 'Shift cipher encoder & ROT13 decoder', 'devtools', '🕵️', 'linear-gradient(135deg,#7c3aed,#4c1d95)', 'tool', 'caesar', 460, 480),
  mkDef('dt_slug', 'Slug Generator', 'Turn titles into clean URL slugs', 'devtools', '🌐', 'linear-gradient(135deg,#0284c7,#0369a1)', 'tool', 'slug', 450, 450),
  mkDef('dt_sort', 'Sort & Dedupe', 'Alphabetize, reverse & remove duplicate lines', 'devtools', '📋', 'linear-gradient(135deg,#2563eb,#1d4ed8)', 'tool', 'sort', 470, 510),
  mkDef('dt_replace', 'Find & Replace', 'Bulk search and replace across text', 'utilities', '🔎', 'linear-gradient(135deg,#06b6d4,#0891b2)', 'tool', 'replace', 480, 510),
  mkDef('dt_md', 'Markdown Pad', 'Side-by-side safe Markdown previewer', 'utilities', 'Ⓜ️', 'linear-gradient(135deg,#334155,#0f172a)', 'tool', 'markdown', 560, 520),
  mkDef('dt_diff', 'Line Diff', 'Compare two blocks of text line by line', 'devtools', '±', 'linear-gradient(135deg,#e11d48,#be123c)', 'tool', 'diff', 540, 520),
  mkDef('dt_regex', 'Regex Tester', 'Test regular expressions & highlight matches', 'devtools', '.*', 'linear-gradient(135deg,#9333ea,#6b21a8)', 'tool', 'regex', 500, 510),
  mkDef('dt_rev', 'Text Reverser', 'Reverse characters, words, or flip lines', 'utilities', '🔁', 'linear-gradient(135deg,#ec4899,#db2777)', 'tool', 'reverse', 460, 470),
  mkDef('dt_read', 'Reading Time', 'Estimate speech & reading duration', 'utilities', '📖', 'linear-gradient(135deg,#059669,#047857)', 'tool', 'reading', 460, 470),
  mkDef('dt_cron', 'Cron Builder', 'Build & explain 5-field cron schedules', 'devtools', '⏲️', 'linear-gradient(135deg,#ea580c,#9a3412)', 'tool', 'cron', 470, 470),
  mkDef('dt_jwt', 'JWT Decoder', 'Inspect JWT header & payload locally', 'devtools', '🪪', 'linear-gradient(135deg,#4f46e5,#312e81)', 'tool', 'jwt', 500, 520),
  mkDef('dt_shades', 'Palette Shades', 'Generate 9 crisp tint/shade stops from hex', 'utilities', '🌈', 'linear-gradient(135deg,#ec4899,#f59e0b)', 'tool', 'shades', 460, 470),

  // ---- 20 PLAY / SOUND / MIND / WELLNESS ----
  mkDef('pl_ttt', 'Tic-Tac-Toe', 'Play classic X & O vs smart AI or 2P', 'games', '❌', 'linear-gradient(135deg,#ef4444,#b91c1c)', 'play', 'ttt', 380, 490),
  mkDef('pl_mem', 'Memory Match', 'Flip and pair matching emoji cards fast', 'games', '🃏', 'linear-gradient(135deg,#8b5cf6,#6d28d9)', 'play', 'memory', 420, 500),
  mkDef('pl_mine', 'Minesweeper', 'Classic 9×9 minefield logic puzzle', 'games', '💣', 'linear-gradient(135deg,#475569,#0f172a)', 'play', 'mines', 390, 510),
  mkDef('pl_rps', 'Rock Paper Scis', 'Quick RPS showdown with win streak', 'games', '✊', 'linear-gradient(135deg,#f97316,#ea580c)', 'play', 'rps', 390, 450),
  mkDef('pl_react', 'Reaction Test', 'Measure your millisecond reflex time', 'games', '⚡', 'linear-gradient(135deg,#22c55e,#15803d)', 'play', 'reaction', 420, 430),
  mkDef('pl_cps', 'Click Speed', '10-second CPS tap speed challenge', 'games', '👆', 'linear-gradient(135deg,#0ea5e9,#0284c7)', 'play', 'cps', 410, 440),
  mkDef('pl_type', 'Typing Speed', 'Live WPM and accuracy typing test', 'games', '⌨️', 'linear-gradient(135deg,#2563eb,#1d4ed8)', 'play', 'typing', 500, 460),
  mkDef('pl_hang', 'Hangman', 'Guess the hidden word before 6 misses', 'games', '🔤', 'linear-gradient(135deg,#dc2626,#7f1d1d)', 'play', 'hangman', 440, 490),
  mkDef('pl_scram', 'Word Scramble', 'Unscramble jumbled words for streaks', 'games', '🧩', 'linear-gradient(135deg,#a855f7,#7e22ce)', 'play', 'scramble', 430, 440),
  mkDef('pl_math', 'Math Sprint', 'Beat the clock on mental arithmetic', 'games', '➕', 'linear-gradient(135deg,#10b981,#047857)', 'play', 'math', 410, 460),
  mkDef('pl_trivia', 'Quick Trivia', 'Science, tech & world quiz deck', 'games', '🧠', 'linear-gradient(135deg,#6366f1,#4338ca)', 'play', 'trivia', 450, 480),
  mkDef('pl_simon', 'Simon Echo', 'Repeat glowing color & tone sequences', 'games', '🔔', 'linear-gradient(135deg,#f59e0b,#b45309)', 'play', 'simon', 390, 490),
  mkDef('pl_whack', 'Whack-a-Mole', '30-second grid arcade tap sprint', 'games', '🐹', 'linear-gradient(135deg,#92400e,#78350f)', 'play', 'whack', 400, 490),
  mkDef('pl_breath', 'Breath Guide', 'Calm Box & 4-7-8 breathing orb', 'utilities', '🌬️', 'linear-gradient(135deg,#06b6d4,#0e7490)', 'play', 'breath', 380, 460),
  mkDef('pl_stop', 'Stopwatch', 'Precision timer with split lap history', 'utilities', '⏱️', 'linear-gradient(135deg,#334155,#0f172a)', 'play', 'stopwatch', 400, 470),
  mkDef('pl_metro', 'Metronome', 'Adjustable BPM clicker with visual beat', 'utilities', '🥁', 'linear-gradient(135deg,#ec4899,#be185d)', 'play', 'metronome', 390, 430),
  mkDef('pl_piano', 'Mini Synth', 'Playable 1-octave keyboard with 3 waves', 'utilities', '🎹', 'linear-gradient(135deg,#0f172a,#4f46e5)', 'play', 'piano', 500, 390),
  mkDef('pl_noise', 'Ambient Noise', 'Soft white, pink & brown focus audio', 'utilities', '🌊', 'linear-gradient(135deg,#0284c7,#1e3a8a)', 'play', 'noise', 390, 400),
  mkDef('pl_cards', 'Flashcards', 'Study flip cards with custom deck builder', 'utilities', '🗂️', 'linear-gradient(135deg,#14b8a6,#0f766e)', 'play', 'flashcards', 450, 480),
  mkDef('pl_wheel', 'Spin Wheel', 'Custom option wheel for quick picks', 'games', '🎡', 'linear-gradient(135deg,#f43f5e,#f59e0b)', 'play', 'wheel', 440, 520),
];

export const PACK_APP_MAP = new Map<string, PackAppDef>(PACK_APPS.map((a) => [a.id, a]));
export const PACK_APP_IDS = new Set<string>(PACK_APPS.map((a) => a.id));

export const PACK_APP_META: Record<string, { title: string; icon: string; grad: string; w: number; h: number }> = {};
PACK_APPS.forEach((a) => {
  PACK_APP_META[a.id] = { title: a.name, icon: a.iconEmoji, grad: a.iconGrad, w: a.w, h: a.h };
});

/* ============================================
   SHARED DOM HELPERS
   ============================================ */
function copyText(label: string, text: string): void {
  if (!text) return;
  navigator.clipboard?.writeText(text).then(
    () => toast(label, 'Copied to clipboard', '📋'),
    () => toast(label, 'Copy blocked by browser', '⚠️')
  );
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) === 0) return '0';
  if (Math.abs(n) >= 1e9 || (Math.abs(n) > 0 && Math.abs(n) < 1e-5)) return n.toExponential(4);
  return Number(n.toFixed(6)).toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function makeField(label: string, el: HTMLElement): HTMLElement {
  const wrap = mk('div', 'pk-field');
  wrap.append(mk('label', 'pk-lbl', label), el);
  return wrap;
}

function makeStat(label: string, value: string): { card: HTMLElement; val: HTMLElement } {
  const card = mk('div', 'pk-stat');
  const val = mk('div', 'pk-stat-val', value);
  card.append(mk('div', 'pk-stat-lbl', label), val);
  return { card, val };
}

function safeInput(placeholder = '', value = '', type = 'text'): HTMLInputElement {
  const inp = mk('input', 'ma-input') as HTMLInputElement;
  inp.type = type;
  inp.placeholder = placeholder;
  inp.value = value;
  return inp;
}

function safeArea(placeholder = '', rows = 5): HTMLTextAreaElement {
  const ta = mk('textarea', 'pk-textarea') as HTMLTextAreaElement;
  ta.placeholder = placeholder;
  ta.rows = rows;
  return ta;
}

/* ============================================
   1. CONVERTER ENGINE
   ============================================ */
function mountConverter(body: HTMLElement, def: PackAppDef): void {
  const wrap = mk('div', 'ma-shell pk-stack');

  if (def.key === 'temp' || def.key === 'fuel') {
    const isTemp = def.key === 'temp';
    const units = isTemp
      ? [
          { id: 'c', label: 'Celsius (°C)' },
          { id: 'f', label: 'Fahrenheit (°F)' },
          { id: 'k', label: 'Kelvin (K)' },
        ]
      : [
          { id: 'mpg_us', label: 'MPG (US)' },
          { id: 'mpg_uk', label: 'MPG (UK)' },
          { id: 'l100', label: 'L / 100 km' },
          { id: 'kml', label: 'km / L' },
        ];
    const amtIn = safeInput('Enter value', isTemp ? '20' : '30', 'number');
    amtIn.step = 'any';
    const fromSel = mk('select', 'pk-select') as HTMLSelectElement;
    const toSel = mk('select', 'pk-select') as HTMLSelectElement;
    units.forEach((u) => {
      fromSel.append(new Option(u.label, u.id));
      toSel.append(new Option(u.label, u.id));
    });
    fromSel.value = isTemp ? 'c' : 'mpg_us';
    toSel.value = isTemp ? 'f' : 'l100';

    const resultCard = mk('div', 'pk-result-hero');
    const resVal = mk('div', 'pk-result-val', '');
    const resSub = mk('div', 'pk-result-sub', '');
    const copyBtn = mk('button', 'ma-btn compact', 'Copy') as HTMLButtonElement;
    copyBtn.type = 'button';
    copyBtn.onclick = () => copyText(def.name, resVal.textContent || '');
    resultCard.append(resVal, resSub, copyBtn);

    const grid = mk('div', 'pk-all-grid');

    const convert = (val: number, f: string, t: string): number => {
      if (isTemp) {
        const c = f === 'c' ? val : f === 'f' ? (val - 32) * (5 / 9) : val - 273.15;
        return t === 'c' ? c : t === 'f' ? c * (9 / 5) + 32 : c + 273.15;
      }
      if (val <= 0) return NaN;
      const kml =
        f === 'kml' ? val : f === 'mpg_us' ? val * 0.425144 : f === 'mpg_uk' ? val * 0.354006 : 100 / val;
      return t === 'kml' ? kml : t === 'mpg_us' ? kml / 0.425144 : t === 'mpg_uk' ? kml / 0.354006 : 100 / kml;
    };

    const update = () => {
      const v = Number(amtIn.value);
      const out = convert(v, fromSel.value, toSel.value);
      const tLbl = units.find((u) => u.id === toSel.value)?.label || '';
      resVal.textContent = Number.isFinite(out) ? `${fmtNum(out)}` : '—';
      resSub.textContent = tLbl;
      grid.innerHTML = '';
      units.forEach((u) => {
        const c = makeStat(u.label, fmtNum(convert(v, fromSel.value, u.id)));
        grid.appendChild(c.card);
      });
    };

    const swapBtn = mk('button', 'ma-btn compact', '⇄ Swap Units') as HTMLButtonElement;
    swapBtn.type = 'button';
    swapBtn.onclick = () => {
      const tmp = fromSel.value;
      fromSel.value = toSel.value;
      toSel.value = tmp;
      update();
    };

    amtIn.oninput = update;
    fromSel.onchange = update;
    toSel.onchange = update;

    wrap.append(
      makeField('Value', amtIn),
      makeField('From', fromSel),
      makeField('To', toSel),
      swapBtn,
      resultCard,
      mk('div', 'ma-sec-label', 'All Units'),
      grid
    );
    body.appendChild(wrap);
    update();
    return;
  }

  const cfg = CONVERTER_CONFIGS[def.key] || CONVERTER_CONFIGS.length;
  const amtIn = safeInput('Enter value', '1', 'number');
  amtIn.step = 'any';
  const fromSel = mk('select', 'pk-select') as HTMLSelectElement;
  const toSel = mk('select', 'pk-select') as HTMLSelectElement;
  cfg.units.forEach((u) => {
    fromSel.append(new Option(u.label, u.id));
    toSel.append(new Option(u.label, u.id));
  });
  fromSel.value = cfg.defaultFrom;
  toSel.value = cfg.defaultTo;

  const swapBtn = mk('button', 'ma-btn compact', '⇄ Swap Units') as HTMLButtonElement;
  swapBtn.type = 'button';
  const resultCard = mk('div', 'pk-result-hero');
  const resVal = mk('div', 'pk-result-val', '');
  const resSub = mk('div', 'pk-result-sub', '');
  const copyBtn = mk('button', 'ma-btn compact', 'Copy') as HTMLButtonElement;
  copyBtn.type = 'button';
  copyBtn.onclick = () => copyText(def.name, resVal.textContent || '');
  resultCard.append(resVal, resSub, copyBtn);

  const grid = mk('div', 'pk-all-grid');

  const update = () => {
    const val = Number(amtIn.value || 0);
    const fu = cfg.units.find((u) => u.id === fromSel.value)!;
    const tu = cfg.units.find((u) => u.id === toSel.value)!;
    const base = val * fu.factor;
    resVal.textContent = fmtNum(base / tu.factor);
    resSub.textContent = tu.label;
    grid.innerHTML = '';
    cfg.units.forEach((u) => {
      grid.appendChild(makeStat(u.label, fmtNum(base / u.factor)).card);
    });
  };

  swapBtn.onclick = () => {
    const tmp = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = tmp;
    update();
  };
  amtIn.oninput = update;
  fromSel.onchange = update;
  toSel.onchange = update;

  wrap.append(
    makeField('Amount', amtIn),
    makeField('From', fromSel),
    makeField('To', toSel),
    swapBtn,
    resultCard,
    mk('div', 'ma-sec-label', 'All Units'),
    grid
  );
  body.appendChild(wrap);
  update();
}

/* ============================================
   2. CALCULATOR ENGINE
   ============================================ */
function mountCalc(body: HTMLElement, def: PackAppDef): void {
  const wrap = mk('div', 'ma-shell pk-stack');
  const outGrid = mk('div', 'pk-all-grid');
  const hero = mk('div', 'pk-result-hero');
  const heroVal = mk('div', 'pk-result-val', '—');
  const heroSub = mk('div', 'pk-result-sub', '');
  const copyBtn = mk('button', 'ma-btn compact', 'Copy Result') as HTMLButtonElement;
  copyBtn.type = 'button';
  copyBtn.onclick = () => copyText(def.name, heroVal.textContent || '');
  hero.append(heroVal, heroSub, copyBtn);

  const money = (n: number) => (Number.isFinite(n) ? `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—');
  const setOut = (main: string, sub: string, stats: Array<[string, string]>) => {
    heroVal.textContent = main;
    heroSub.textContent = sub;
    outGrid.innerHTML = '';
    stats.forEach(([l, v]) => outGrid.appendChild(makeStat(l, v).card));
  };

  const numIn = (val: string, step = 'any') => {
    const i = safeInput('', val, 'number');
    i.step = step;
    return i;
  };

  switch (def.key) {
    case 'tip': {
      const bill = numIn('64.50');
      const tip = numIn('18', '1');
      const ppl = numIn('2', '1');
      const calc = () => {
        const b = Math.max(0, Number(bill.value || 0));
        const t = Math.max(0, Number(tip.value || 0));
        const p = Math.max(1, Math.round(Number(ppl.value || 1)));
        const tipAmt = b * (t / 100);
        const total = b + tipAmt;
        setOut(money(total / p), 'Per person', [
          ['Tip Total', money(tipAmt)],
          ['Bill + Tip', money(total)],
          ['Tip / Person', money(tipAmt / p)],
          ['People', String(p)],
        ]);
      };
      [bill, tip, ppl].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Bill ($)', bill), makeField('Tip (%)', tip), makeField('Split Between', ppl), hero, outGrid);
      calc();
      break;
    }
    case 'mortgage':
    case 'loan': {
      const isMort = def.key === 'mortgage';
      const amt = numIn(isMort ? '400000' : '25000');
      const rate = numIn(isMort ? '6.5' : '7.2', '0.1');
      const years = numIn(isMort ? '30' : '5', '1');
      const calc = () => {
        const P = Math.max(0, Number(amt.value || 0));
        const r = Math.max(0, Number(rate.value || 0)) / 100 / 12;
        const n = Math.max(1, Number(years.value || 1) * 12);
        const m = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        const total = m * n;
        setOut(money(m), 'Estimated monthly payment', [
          ['Total Paid', money(total)],
          ['Total Interest', money(Math.max(0, total - P))],
          ['Payments', `${Math.round(n)} mo`],
          ['Principal', money(P)],
        ]);
      };
      [amt, rate, years].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Loan Amount ($)', amt), makeField('Annual Interest (%)', rate), makeField('Term (Years)', years), hero, outGrid);
      calc();
      break;
    }
    case 'compound': {
      const start = numIn('5000');
      const monthly = numIn('250');
      const rate = numIn('7', '0.1');
      const yrs = numIn('15', '1');
      const calc = () => {
        const p = Math.max(0, Number(start.value || 0));
        const c = Math.max(0, Number(monthly.value || 0));
        const r = Math.max(0, Number(rate.value || 0)) / 100 / 12;
        const n = Math.max(0, Number(yrs.value || 0) * 12);
        const fv = r === 0 ? p + c * n : p * Math.pow(1 + r, n) + c * ((Math.pow(1 + r, n) - 1) / r);
        const contrib = p + c * n;
        setOut(money(fv), `After ${yrs.value || 0} years`, [
          ['Contributions', money(contrib)],
          ['Growth Earned', money(fv - contrib)],
        ]);
      };
      [start, monthly, rate, yrs].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Starting Balance ($)', start), makeField('Monthly Deposit ($)', monthly), makeField('Annual Return (%)', rate), makeField('Years', yrs), hero, outGrid);
      calc();
      break;
    }
    case 'simple': {
      const p = numIn('1000');
      const r = numIn('5', '0.1');
      const t = numIn('4', '0.5');
      const calc = () => {
        const P = Number(p.value || 0);
        const interest = P * (Number(r.value || 0) / 100) * Number(t.value || 0);
        setOut(money(P + interest), 'Total balance', [
          ['Interest Earned', money(interest)],
          ['Principal', money(P)],
        ]);
      };
      [p, r, t].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Principal ($)', p), makeField('Rate (% / year)', r), makeField('Years', t), hero, outGrid);
      calc();
      break;
    }
    case 'bmi': {
      const w = numIn('165');
      const h = numIn('69');
      const mode = mk('select', 'pk-select') as HTMLSelectElement;
      mode.append(new Option('Imperial (lb, in)', 'imp'), new Option('Metric (kg, cm)', 'met'));
      const calc = () => {
        const wv = Number(w.value || 0);
        const hv = Number(h.value || 0);
        const bmi = mode.value === 'imp' ? (hv > 0 ? (703 * wv) / (hv * hv) : 0) : hv > 0 ? wv / ((hv / 100) ** 2) : 0;
        const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal range' : bmi < 30 ? 'Overweight' : 'Obese';
        setOut(bmi > 0 ? bmi.toFixed(1) : '—', bmi > 0 ? cat : 'Enter positive values', [
          ['Category', cat],
          ['Formula', mode.value === 'imp' ? '703 × lb / in²' : 'kg / m²'],
        ]);
      };
      mode.onchange = () => {
        if (mode.value === 'met') {
          w.value = '75';
          h.value = '175';
        } else {
          w.value = '165';
          h.value = '69';
        }
        calc();
      };
      w.oninput = calc;
      h.oninput = calc;
      wrap.append(makeField('Units', mode), makeField('Weight', w), makeField('Height', h), hero, outGrid);
      calc();
      break;
    }
    case 'discount': {
      const price = numIn('120');
      const off = numIn('25');
      const tax = numIn('8.5');
      const calc = () => {
        const p = Math.max(0, Number(price.value || 0));
        const d = p * (Math.max(0, Number(off.value || 0)) / 100);
        const sub = p - d;
        const tx = sub * (Math.max(0, Number(tax.value || 0)) / 100);
        setOut(money(sub + tx), 'Final price', [
          ['You Save', money(d)],
          ['Subtotal', money(sub)],
          ['Tax', money(tx)],
        ]);
      };
      [price, off, tax].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Original Price ($)', price), makeField('Discount (%)', off), makeField('Sales Tax (%)', tax), hero, outGrid);
      calc();
      break;
    }
    case 'pct': {
      const a = numIn('80');
      const b = numIn('104');
      const calc = () => {
        const av = Number(a.value || 0);
        const bv = Number(b.value || 0);
        const diff = bv - av;
        const pct = av !== 0 ? (diff / Math.abs(av)) * 100 : 0;
        setOut(`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, av !== 0 ? (diff >= 0 ? 'Increase' : 'Decrease') : 'Base is 0', [
          ['Difference', fmtNum(diff)],
          ['Ratio', av !== 0 ? `${fmtNum(bv / av)}×` : '—'],
        ]);
      };
      [a, b].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Starting Value', a), makeField('New Value', b), hero, outGrid);
      calc();
      break;
    }
    case 'age': {
      const dob = safeInput('', '2000-01-01', 'date');
      const calc = () => {
        if (!dob.value) return;
        const d = new Date(dob.value + 'T00:00:00');
        const now = new Date();
        let yrs = now.getFullYear() - d.getFullYear();
        let mos = now.getMonth() - d.getMonth();
        let days = now.getDate() - d.getDate();
        if (days < 0) {
          mos -= 1;
          days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
        }
        if (mos < 0) {
          yrs -= 1;
          mos += 12;
        }
        const totalDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
        const nextBday = new Date(now.getFullYear(), d.getMonth(), d.getDate());
        if (nextBday < now) nextBday.setFullYear(now.getFullYear() + 1);
        const toNext = Math.ceil((nextBday.getTime() - now.getTime()) / 86400000);
        setOut(`${yrs} yrs`, `${mos} mo · ${days} days`, [
          ['Total Days', totalDays.toLocaleString()],
          ['Next Birthday', `${toNext} days`],
        ]);
      };
      dob.oninput = calc;
      wrap.append(makeField('Date of Birth', dob), hero, outGrid);
      calc();
      break;
    }
    case 'dates': {
      const d1 = safeInput('', new Date().toISOString().slice(0, 10), 'date');
      const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const d2 = safeInput('', future, 'date');
      const calc = () => {
        const ms = Math.abs(new Date(d2.value).getTime() - new Date(d1.value).getTime());
        const days = Math.round(ms / 86400000);
        setOut(`${days.toLocaleString()} days`, 'Absolute difference', [
          ['Weeks', (days / 7).toFixed(1)],
          ['Hours', (days * 24).toLocaleString()],
        ]);
      };
      d1.oninput = calc;
      d2.oninput = calc;
      wrap.append(makeField('Start Date', d1), makeField('End Date', d2), hero, outGrid);
      calc();
      break;
    }
    case 'gpa': {
      const grades: Array<{ name: string; pts: number; credits: number }> = [
        { name: 'Course 1', pts: 4.0, credits: 3 },
        { name: 'Course 2', pts: 3.7, credits: 4 },
        { name: 'Course 3', pts: 3.3, credits: 3 },
      ];
      const rows = mk('div', 'pk-stack-sm');
      const addBtn = mk('button', 'ma-btn compact', '+ Add Course') as HTMLButtonElement;
      addBtn.type = 'button';
      const renderRows = () => {
        rows.innerHTML = '';
        grades.forEach((g, idx) => {
          const r = mk('div', 'pk-row');
          const gSel = mk('select', 'pk-select') as HTMLSelectElement;
          [
            ['A (4.0)', 4.0],
            ['A- (3.7)', 3.7],
            ['B+ (3.3)', 3.3],
            ['B (3.0)', 3.0],
            ['B- (2.7)', 2.7],
            ['C+ (2.3)', 2.3],
            ['C (2.0)', 2.0],
            ['D (1.0)', 1.0],
            ['F (0.0)', 0.0],
          ].forEach(([l, v]) => gSel.append(new Option(String(l), String(v))));
          gSel.value = String(g.pts);
          gSel.onchange = () => {
            g.pts = Number(gSel.value);
            calc();
          };
          const cr = numIn(String(g.credits), '0.5');
          cr.style.maxWidth = '80px';
          cr.oninput = () => {
            g.credits = Math.max(0, Number(cr.value || 0));
            calc();
          };
          const rm = mk('button', 'ma-del-btn', '×') as HTMLButtonElement;
          rm.type = 'button';
          rm.onclick = () => {
            if (grades.length > 1) {
              grades.splice(idx, 1);
              renderRows();
              calc();
            }
          };
          r.append(gSel, cr, rm);
          rows.appendChild(r);
        });
      };
      const calc = () => {
        const totCr = grades.reduce((s, g) => s + g.credits, 0);
        const totPts = grades.reduce((s, g) => s + g.pts * g.credits, 0);
        const gpa = totCr > 0 ? totPts / totCr : 0;
        setOut(gpa.toFixed(2), 'Cumulative GPA', [
          ['Total Credits', fmtNum(totCr)],
          ['Courses', String(grades.length)],
        ]);
      };
      addBtn.onclick = () => {
        grades.push({ name: `Course ${grades.length + 1}`, pts: 3.0, credits: 3 });
        renderRows();
        calc();
      };
      wrap.append(rows, addBtn, hero, outGrid);
      renderRows();
      calc();
      break;
    }
    case 'grade': {
      const cur = numIn('87');
      const target = numIn('90');
      const weight = numIn('25');
      const calc = () => {
        const c = Number(cur.value || 0);
        const t = Number(target.value || 0);
        const w = Math.max(0.01, Number(weight.value || 20)) / 100;
        const needed = (t - c * (1 - w)) / w;
        setOut(`${needed.toFixed(1)}%`, needed <= 100 ? 'Needed on final exam' : 'Above 100% needed', [
          ['Current', `${c}%`],
          ['Final Weight', `${(w * 100).toFixed(0)}%`],
        ]);
      };
      [cur, target, weight].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Current Grade (%)', cur), makeField('Target Grade (%)', target), makeField('Final Exam Weight (%)', weight), hero, outGrid);
      calc();
      break;
    }
    case 'base': {
      const valIn = safeInput('Enter number', '255');
      const fromSel = mk('select', 'pk-select') as HTMLSelectElement;
      [
        ['Decimal (10)', '10'],
        ['Binary (2)', '2'],
        ['Hexadecimal (16)', '16'],
        ['Octal (8)', '8'],
      ].forEach(([l, v]) => fromSel.append(new Option(l, v)));
      const calc = () => {
        const n = parseInt(valIn.value.trim(), Number(fromSel.value));
        if (!Number.isFinite(n) || Number.isNaN(n)) {
          setOut('Invalid', 'Check digits for selected base', []);
          return;
        }
        setOut(n.toString(10), 'Decimal value', [
          ['Binary', n.toString(2)],
          ['Hex', n.toString(16).toUpperCase()],
          ['Octal', n.toString(8)],
        ]);
      };
      valIn.oninput = calc;
      fromSel.onchange = calc;
      wrap.append(makeField('Input', valIn), makeField('Input Base', fromSel), hero, outGrid);
      calc();
      break;
    }
    case 'prime': {
      const nIn = numIn('2027', '1');
      const calc = () => {
        let n = Math.floor(Math.abs(Number(nIn.value || 0)));
        if (n < 2) {
          setOut('Not Prime', 'Enter integer ≥ 2', []);
          return;
        }
        const orig = n;
        const factors: number[] = [];
        let d = 2;
        while (d * d <= n && factors.length < 40) {
          while (n % d === 0) {
            factors.push(d);
            n /= d;
          }
          d += d === 2 ? 1 : 2;
        }
        if (n > 1) factors.push(n);
        const isPrime = factors.length === 1 && factors[0] === orig;
        setOut(isPrime ? 'PRIME' : 'Composite', factors.join(' × '), [
          ['Prime Factors', String(factors.length)],
          ['Parity', orig % 2 === 0 ? 'Even' : 'Odd'],
        ]);
      };
      nIn.oninput = calc;
      wrap.append(makeField('Integer', nIn), hero, outGrid);
      calc();
      break;
    }
    case 'quad': {
      const a = numIn('1');
      const b = numIn('-5');
      const c = numIn('6');
      const calc = () => {
        const av = Number(a.value || 0);
        const bv = Number(b.value || 0);
        const cv = Number(c.value || 0);
        if (av === 0) {
          setOut(bv !== 0 ? fmtNum(-cv / bv) : '—', 'Linear equation (a = 0)', []);
          return;
        }
        const disc = bv * bv - 4 * av * cv;
        if (disc >= 0) {
          const r1 = (-bv + Math.sqrt(disc)) / (2 * av);
          const r2 = (-bv - Math.sqrt(disc)) / (2 * av);
          setOut(`${fmtNum(r1)}, ${fmtNum(r2)}`, 'Real roots', [
            ['Discriminant', fmtNum(disc)],
            ['Vertex X', fmtNum(-bv / (2 * av))],
          ]);
        } else {
          const re = -bv / (2 * av);
          const im = Math.sqrt(-disc) / (2 * av);
          setOut(`${fmtNum(re)} ± ${fmtNum(Math.abs(im))}i`, 'Complex roots', [
            ['Discriminant', fmtNum(disc)],
          ]);
        }
      };
      [a, b, c].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('a (x²)', a), makeField('b (x)', b), makeField('c', c), hero, outGrid);
      calc();
      break;
    }
    case 'aspect': {
      const w = numIn('1920', '1');
      const h = numIn('1080', '1');
      const nw = numIn('1280', '1');
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      const calc = () => {
        const wv = Math.max(1, Math.round(Number(w.value || 1)));
        const hv = Math.max(1, Math.round(Number(h.value || 1)));
        const g = gcd(wv, hv);
        const scaledH = Math.round((Number(nw.value || 0) * hv) / wv);
        setOut(`${wv / g}:${hv / g}`, 'Simplified ratio', [
          ['Decimal', (wv / hv).toFixed(3)],
          ['Scaled Height', `${scaledH} px`],
        ]);
      };
      [w, h, nw].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Width (px)', w), makeField('Height (px)', h), makeField('Target Width (px)', nw), hero, outGrid);
      calc();
      break;
    }
    case 'pace': {
      const dist = numIn('5');
      const mins = numIn('25');
      const secs = numIn('0');
      const calc = () => {
        const d = Math.max(0.01, Number(dist.value || 1));
        const totSec = Math.max(0, Number(mins.value || 0) * 60 + Number(secs.value || 0));
        const perKm = totSec / d;
        const perMi = perKm * 1.60934;
        const fp = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
        setOut(`${fp(perMi)} / mi`, `${fp(perKm)} / km`, [
          ['5K Est.', fp(perKm * 5)],
          ['10K Est.', fp(perKm * 10)],
          ['Half Mar.', fp(perKm * 21.0975)],
          ['Speed', `${((d / (totSec / 3600)) || 0).toFixed(1)} km/h`],
        ]);
      };
      [dist, mins, secs].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Distance (km)', dist), makeField('Minutes', mins), makeField('Seconds', secs), hero, outGrid);
      calc();
      break;
    }
    case 'elec': {
      const watts = numIn('150');
      const hrs = numIn('6');
      const rate = numIn('0.16', '0.01');
      const calc = () => {
        const kwhDay = (Math.max(0, Number(watts.value || 0)) * Math.max(0, Number(hrs.value || 0))) / 1000;
        const costDay = kwhDay * Math.max(0, Number(rate.value || 0));
        setOut(money(costDay * 30), 'Estimated monthly cost', [
          ['Daily', money(costDay)],
          ['Yearly', money(costDay * 365)],
          ['kWh / Month', (kwhDay * 30).toFixed(1)],
        ]);
      };
      [watts, hrs, rate].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Device Watts (W)', watts), makeField('Hours / Day', hrs), makeField('Rate ($ / kWh)', rate), hero, outGrid);
      calc();
      break;
    }
    case 'savings': {
      const goal = numIn('10000');
      const cur = numIn('1500');
      const mo = numIn('400');
      const calc = () => {
        const need = Math.max(0, Number(goal.value || 0) - Number(cur.value || 0));
        const m = Math.max(0.01, Number(mo.value || 1));
        const months = need === 0 ? 0 : Math.ceil(need / m);
        setOut(`${months} mo`, months >= 12 ? `${(months / 12).toFixed(1)} years` : 'Under 1 year', [
          ['Remaining', money(need)],
          ['Monthly Save', money(m)],
        ]);
      };
      [goal, cur, mo].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Goal ($)', goal), makeField('Current Saved ($)', cur), makeField('Monthly Deposit ($)', mo), hero, outGrid);
      calc();
      break;
    }
    case 'salary': {
      const hourly = numIn('35', '0.5');
      const hrs = numIn('40', '1');
      const calc = () => {
        const annual = Math.max(0, Number(hourly.value || 0)) * Math.max(0, Number(hrs.value || 0)) * 52;
        setOut(money(annual), 'Annual gross (52 wks)', [
          ['Monthly', money(annual / 12)],
          ['Biweekly', money(annual / 26)],
          ['Weekly', money(annual / 52)],
        ]);
      };
      [hourly, hrs].forEach((i) => (i.oninput = calc));
      wrap.append(makeField('Hourly Wage ($)', hourly), makeField('Hours / Week', hrs), hero, outGrid);
      calc();
      break;
    }
  }
  body.appendChild(wrap);
}

/* ============================================
   3. TEXT / DEV / GENERATOR TOOLS ENGINE
   ============================================ */
const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  ' ': '/',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

function mountTool(body: HTMLElement, def: PackAppDef): void {
  const wrap = mk('div', 'ma-shell pk-stack');
  const btnRow = mk('div', 'ma-btn-row pk-left');
  const stats = mk('div', 'pk-all-grid');

  const mkBtn = (label: string, fn: () => void, primary = false) => {
    const b = mk('button', `ma-btn compact${primary ? ' primary' : ''}`, label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = fn;
    return b;
  };

  switch (def.key) {
    case 'words':
    case 'reading': {
      const ta = safeArea('Type or paste text here…', 7);
      const upd = () => {
        const txt = ta.value;
        const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
        const chars = txt.length;
        const noSpace = txt.replace(/\s/g, '').length;
        const sents = txt.trim() ? txt.split(/[.!?]+/).filter((x) => x.trim()).length : 0;
        const lines = txt ? txt.split('\n').length : 0;
        const readMin = Math.max(0, Math.ceil(words / 225));
        const speakMin = Math.max(0, Math.ceil(words / 140));
        stats.innerHTML = '';
        (def.key === 'reading'
          ? [
              ['Read (~225 WPM)', `${readMin} min`],
              ['Speak (~140 WPM)', `${speakMin} min`],
              ['Words', String(words)],
              ['Characters', String(chars)],
            ]
          : [
              ['Words', String(words)],
              ['Characters', String(chars)],
              ['No Spaces', String(noSpace)],
              ['Sentences', String(sents)],
              ['Lines', String(lines)],
              ['Read Time', `${readMin} min`],
            ]
        ).forEach(([l, v]) => stats.appendChild(makeStat(l, v).card));
      };
      ta.oninput = upd;
      btnRow.append(mkBtn('Copy', () => copyText(def.name, ta.value)), mkBtn('Clear', () => { ta.value = ''; upd(); }));
      wrap.append(ta, btnRow, stats);
      upd();
      break;
    }
    case 'case': {
      const ta = safeArea('Paste text to transform…', 5);
      const out = safeArea('Result appears here…', 5);
      out.readOnly = true;
      const toWords = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().split(/\s+/).filter(Boolean);
      const run = (fn: (s: string) => string) => { out.value = fn(ta.value); };
      btnRow.append(
        mkBtn('UPPER', () => run((s) => s.toUpperCase())),
        mkBtn('lower', () => run((s) => s.toLowerCase())),
        mkBtn('Title', () => run((s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()))),
        mkBtn('camelCase', () => run((s) => toWords(s).map((w, i) => i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()).join(''))),
        mkBtn('snake_case', () => run((s) => toWords(s).map((w) => w.toLowerCase()).join('_'))),
        mkBtn('kebab-case', () => run((s) => toWords(s).map((w) => w.toLowerCase()).join('-'))),
        mkBtn('Copy Out', () => copyText(def.name, out.value), true)
      );
      wrap.append(makeField('Input', ta), btnRow, makeField('Output', out));
      break;
    }
    case 'base64':
    case 'url':
    case 'binary':
    case 'morse': {
      const ta = safeArea('Enter text…', 4);
      const out = safeArea('Output…', 4);
      out.readOnly = true;
      const encode = () => {
        try {
          if (def.key === 'base64') out.value = btoa(unescape(encodeURIComponent(ta.value)));
          else if (def.key === 'url') out.value = encodeURIComponent(ta.value);
          else if (def.key === 'binary') out.value = Array.from(ta.value).map((ch) => ch.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
          else out.value = ta.value.toUpperCase().split('').map((c) => MORSE_MAP[c] || c).join(' ');
        } catch (err) {
          out.value = `Error: ${err instanceof Error ? err.message : 'Unable to encode'}`;
        }
      };
      const decode = () => {
        try {
          if (def.key === 'base64') out.value = decodeURIComponent(escape(atob(ta.value.trim())));
          else if (def.key === 'url') out.value = decodeURIComponent(ta.value);
          else if (def.key === 'binary') out.value = ta.value.trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join('');
          else out.value = ta.value.trim().split(/\s+/).map((c) => MORSE_REV[c] || c).join('');
        } catch (err) {
          out.value = `Error: ${err instanceof Error ? err.message : 'Invalid input'}`;
        }
      };
      btnRow.append(mkBtn('Encode', encode, true), mkBtn('Decode', decode), mkBtn('Copy', () => copyText(def.name, out.value)));
      wrap.append(makeField('Input', ta), btnRow, makeField('Output', out));
      break;
    }
    case 'json': {
      const ta = safeArea('{"hello":"world","count":42}', 7);
      const status = mk('div', 'ma-muted', 'Paste JSON and format or minify.');
      const fmt = (spaces: number) => {
        try {
          const parsed = JSON.parse(ta.value);
          ta.value = JSON.stringify(parsed, null, spaces);
          status.textContent = 'Valid JSON ✓';
        } catch (err) {
          status.textContent = `Invalid JSON: ${err instanceof Error ? err.message : 'syntax error'}`;
        }
      };
      btnRow.append(mkBtn('Prettify', () => fmt(2), true), mkBtn('Minify', () => fmt(0)), mkBtn('Copy', () => copyText(def.name, ta.value)));
      wrap.append(ta, btnRow, status);
      break;
    }
    case 'hash': {
      const ta = safeArea('Type text to hash locally…', 4);
      const run = async () => {
        const bytes = new TextEncoder().encode(ta.value);
        stats.innerHTML = '';
        for (const algo of ['SHA-1', 'SHA-256', 'SHA-512']) {
          const buf = await crypto.subtle.digest(algo, bytes);
          const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
          const card = mk('div', 'pk-hash-card');
          const top = mk('div', 'pk-row-between');
          top.append(mk('span', 'pk-stat-lbl', algo), mkBtn('Copy', () => copyText(algo, hex)));
          card.append(top, mk('div', 'pk-mono-wrap', hex));
          stats.appendChild(card);
        }
      };
      ta.oninput = () => { void run(); };
      wrap.append(makeField('Input', ta), stats);
      void run();
      break;
    }
    case 'pass': {
      const len = safeInput('', '18', 'number');
      len.min = '6';
      len.max = '64';
      const out = safeInput('', '', 'text');
      out.classList.add('mono');
      const chkSym = mk('input') as HTMLInputElement;
      chkSym.type = 'checkbox';
      chkSym.checked = true;
      const chkNum = mk('input') as HTMLInputElement;
      chkNum.type = 'checkbox';
      chkNum.checked = true;
      const gen = () => {
        let chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
        if (chkNum.checked) chars += '23456789';
        if (chkSym.checked) chars += '!@#$%^&*-_+=?';
        const l = Math.max(6, Math.min(64, Number(len.value || 18)));
        const arr = new Uint32Array(l);
        crypto.getRandomValues(arr);
        out.value = Array.from(arr, (n) => chars[n % chars.length]).join('');
      };
      const optRow = mk('div', 'pk-check-row');
      const l1 = mk('label', 'pk-check-lbl'); l1.append(chkNum, ' Numbers');
      const l2 = mk('label', 'pk-check-lbl'); l2.append(chkSym, ' Symbols');
      optRow.append(l1, l2);
      btnRow.append(mkBtn('Generate', gen, true), mkBtn('Copy', () => copyText(def.name, out.value)));
      wrap.append(makeField('Generated Password', out), makeField('Length (6–64)', len), optRow, btnRow);
      gen();
      break;
    }
    case 'uuid': {
      const countIn = safeInput('', '5', 'number');
      countIn.min = '1';
      countIn.max = '25';
      const out = safeArea('', 7);
      out.readOnly = true;
      const gen = () => {
        const n = Math.max(1, Math.min(25, Number(countIn.value || 5)));
        const list = Array.from({ length: n }, () =>
          crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          })
        );
        out.value = list.join('\n');
      };
      btnRow.append(mkBtn('Generate Batch', gen, true), mkBtn('Copy All', () => copyText(def.name, out.value)));
      wrap.append(makeField('Count', countIn), btnRow, out);
      gen();
      break;
    }
    case 'rand': {
      const minIn = safeInput('', '1', 'number');
      const maxIn = safeInput('', '100', 'number');
      const hero = mk('div', 'pk-result-hero');
      const val = mk('div', 'pk-result-val', '—');
      hero.append(val, mk('div', 'pk-result-sub', 'Random integer'));
      const roll = () => {
        const lo = Math.ceil(Number(minIn.value || 0));
        const hi = Math.floor(Number(maxIn.value || 100));
        const a = Math.min(lo, hi);
        const b = Math.max(lo, hi);
        val.textContent = String(Math.floor(Math.random() * (b - a + 1)) + a);
      };
      btnRow.append(mkBtn('Generate', roll, true), mkBtn('Copy', () => copyText(def.name, val.textContent || '')));
      wrap.append(makeField('Min', minIn), makeField('Max', maxIn), btnRow, hero);
      roll();
      break;
    }
    case 'dice': {
      const hero = mk('div', 'pk-result-hero');
      const val = mk('div', 'pk-result-val', '🎲');
      const sub = mk('div', 'pk-result-sub', 'Flip a coin or roll a die');
      hero.append(val, sub);
      const roll = (label: string, result: string) => {
        val.textContent = result;
        sub.textContent = label;
      };
      btnRow.append(
        mkBtn('Coin', () => roll('Coin Flip', Math.random() < 0.5 ? 'Heads' : 'Tails'), true),
        ...[4, 6, 8, 10, 12, 20].map((sides) => mkBtn(`d${sides}`, () => roll(`Rolled d${sides}`, String(Math.floor(Math.random() * sides) + 1))))
      );
      wrap.append(hero, btnRow);
      break;
    }
    case 'lorem': {
      const paras = safeInput('', '3', 'number');
      paras.min = '1';
      paras.max = '8';
      const out = safeArea('', 8);
      out.readOnly = true;
      const pool = [
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
        'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
        'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
        'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
        'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.',
      ];
      const gen = () => {
        const n = Math.max(1, Math.min(8, Number(paras.value || 3)));
        out.value = Array.from({ length: n }, (_, i) => `${pool[i % pool.length]} ${pool[(i + 2) % pool.length]}`).join('\n\n');
      };
      btnRow.append(mkBtn('Generate', gen, true), mkBtn('Copy', () => copyText(def.name, out.value)));
      wrap.append(makeField('Paragraphs', paras), btnRow, out);
      gen();
      break;
    }
    case 'caesar': {
      const shift = safeInput('', '13', 'number');
      const ta = safeArea('Secret message…', 4);
      const out = safeArea('Encoded / decoded output…', 4);
      out.readOnly = true;
      const run = () => {
        const s = ((Number(shift.value || 0) % 26) + 26) % 26;
        out.value = ta.value.replace(/[a-zA-Z]/g, (c) => {
          const base = c <= 'Z' ? 65 : 97;
          return String.fromCharCode(((c.charCodeAt(0) - base + s) % 26) + base);
        });
      };
      ta.oninput = run;
      shift.oninput = run;
      btnRow.append(mkBtn('ROT13', () => { shift.value = '13'; run(); }, true), mkBtn('Copy', () => copyText(def.name, out.value)));
      wrap.append(makeField('Shift (0–25)', shift), makeField('Input', ta), btnRow, makeField('Output', out));
      break;
    }
    case 'slug': {
      const inp = safeInput('My Awesome Article Title!');
      const out = safeInput('', '', 'text');
      out.classList.add('mono');
      out.readOnly = true;
      const run = () => {
        out.value = inp.value
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
      };
      inp.oninput = run;
      btnRow.append(mkBtn('Copy Slug', () => copyText(def.name, out.value), true));
      wrap.append(makeField('Title', inp), makeField('URL Slug', out), btnRow);
      break;
    }
    case 'sort': {
      const ta = safeArea('One item per line…', 7);
      const lines = () => ta.value.split('\n');
      btnRow.append(
        mkBtn('A → Z', () => { ta.value = lines().sort((a, b) => a.localeCompare(b)).join('\n'); }),
        mkBtn('Z → A', () => { ta.value = lines().sort((a, b) => b.localeCompare(a)).join('\n'); }),
        mkBtn('Dedupe', () => { ta.value = Array.from(new Set(lines())).join('\n'); }, true),
        mkBtn('Trim Blank', () => { ta.value = lines().map((l) => l.trim()).filter(Boolean).join('\n'); }),
        mkBtn('Copy', () => copyText(def.name, ta.value))
      );
      wrap.append(ta, btnRow);
      break;
    }
    case 'replace': {
      const findIn = safeInput('Find text…');
      const repIn = safeInput('Replace with…');
      const ta = safeArea('Source text…', 6);
      const status = mk('div', 'ma-muted', '');
      btnRow.append(
        mkBtn('Replace All', () => {
          if (!findIn.value) return;
          const parts = ta.value.split(findIn.value);
          ta.value = parts.join(repIn.value);
          status.textContent = `Replaced ${parts.length - 1} occurrence(s).`;
        }, true),
        mkBtn('Copy', () => copyText(def.name, ta.value))
      );
      wrap.append(makeField('Find', findIn), makeField('Replace', repIn), ta, btnRow, status);
      break;
    }
    case 'markdown': {
      const ta = safeArea('# Hello\n\nWrite **bold**, *italic*, `code`, or\n- list items\n- right here', 6);
      const prev = mk('div', 'pk-md-prev');
      const renderMd = () => {
        prev.innerHTML = '';
        ta.value.split('\n').forEach((line) => {
          const el = line.startsWith('# ')
            ? mk('h3', 'pk-md-h', line.slice(2))
            : line.startsWith('## ')
              ? mk('h4', 'pk-md-h2', line.slice(3))
              : line.startsWith('- ')
                ? mk('div', 'pk-md-li', `• ${line.slice(2)}`)
                : line.trim() === ''
                  ? mk('div', 'pk-md-gap')
                  : mk('p', 'pk-md-p', line.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').replace(/`(.*?)`/g, '$1'));
          prev.appendChild(el);
        });
      };
      ta.oninput = renderMd;
      wrap.append(makeField('Markdown', ta), mk('div', 'ma-sec-label', 'Preview'), prev);
      renderMd();
      break;
    }
    case 'diff': {
      const a = safeArea('Original text…', 4);
      const b = safeArea('Modified text…', 4);
      const out = mk('div', 'pk-diff-out');
      const run = () => {
        const la = a.value.split('\n');
        const lb = b.value.split('\n');
        const max = Math.max(la.length, lb.length);
        out.innerHTML = '';
        for (let i = 0; i < max; i++) {
          if (la[i] === lb[i]) {
            out.appendChild(mk('div', 'pk-diff-line same', `  ${la[i] ?? ''}`));
          } else {
            if (la[i] !== undefined) out.appendChild(mk('div', 'pk-diff-line rem', `- ${la[i]}`));
            if (lb[i] !== undefined) out.appendChild(mk('div', 'pk-diff-line add', `+ ${lb[i]}`));
          }
        }
      };
      btnRow.append(mkBtn('Compare', run, true));
      wrap.append(makeField('Original', a), makeField('Modified', b), btnRow, out);
      break;
    }
    case 'regex': {
      const pat = safeInput('[A-Z][a-z]+', '\\b\\w{4,}\\b');
      const flags = safeInput('g', 'g');
      flags.style.maxWidth = '80px';
      const ta = safeArea('Test sample string with words like Golden Gate Studio!', 4);
      const res = mk('div', 'pk-mono-wrap');
      const run = () => {
        try {
          const fl = flags.value.includes('g') ? flags.value : flags.value + 'g';
          const re = new RegExp(pat.value, fl);
          const matches = Array.from(ta.value.matchAll(re)).map((m) => m[0]);
          res.textContent = matches.length ? `${matches.length} match(es): ${matches.join(', ')}` : 'No matches';
        } catch (err) {
          res.textContent = `Invalid regex: ${err instanceof Error ? err.message : 'error'}`;
        }
      };
      const row = mk('div', 'pk-row');
      row.append(pat, flags);
      [pat, flags, ta].forEach((el) => (el.oninput = run));
      wrap.append(makeField('Pattern & Flags', row), makeField('Test Text', ta), mk('div', 'ma-sec-label', 'Matches'), res);
      run();
      break;
    }
    case 'reverse': {
      const ta = safeArea('Enter text…', 5);
      btnRow.append(
        mkBtn('Reverse Chars', () => { ta.value = Array.from(ta.value).reverse().join(''); }, true),
        mkBtn('Reverse Words', () => { ta.value = ta.value.split(/\s+/).reverse().join(' '); }),
        mkBtn('Reverse Lines', () => { ta.value = ta.value.split('\n').reverse().join('\n'); }),
        mkBtn('Copy', () => copyText(def.name, ta.value))
      );
      wrap.append(ta, btnRow);
      break;
    }
    case 'cron': {
      const expr = safeInput('*/15 * * * *', '*/15 * * * *');
      expr.classList.add('mono');
      const out = mk('div', 'pk-result-hero');
      const txt = mk('div', 'pk-result-sub', '');
      out.append(mk('div', 'pk-stat-lbl', 'Plain English'), txt);
      const explain = () => {
        const p = expr.value.trim().split(/\s+/);
        if (p.length !== 5) {
          txt.textContent = 'Enter 5 space-separated fields: min hour dom mon dow';
          return;
        }
        const [min, hr, dom, mon, dow] = p;
        const mTxt = min === '*' ? 'every minute' : min.startsWith('*/') ? `every ${min.slice(2)} min` : `at minute ${min}`;
        const hTxt = hr === '*' ? 'every hour' : `hour ${hr}`;
        const dTxt = dom === '*' ? '' : `, day ${dom}`;
        const moTxt = mon === '*' ? '' : `, month ${mon}`;
        const dwTxt = dow === '*' ? '' : `, weekday ${dow}`;
        txt.textContent = `Runs ${mTxt}, ${hTxt}${dTxt}${moTxt}${dwTxt}.`;
      };
      expr.oninput = explain;
      btnRow.append(
        mkBtn('Every 5m', () => { expr.value = '*/5 * * * *'; explain(); }),
        mkBtn('Hourly', () => { expr.value = '0 * * * *'; explain(); }),
        mkBtn('Daily 9AM', () => { expr.value = '0 9 * * *'; explain(); }),
        mkBtn('Copy', () => copyText(def.name, expr.value), true)
      );
      wrap.append(makeField('Cron Expression', expr), btnRow, out);
      explain();
      break;
    }
    case 'jwt': {
      const ta = safeArea('Paste header.payload.signature JWT token…', 4);
      const outH = mk('pre', 'pk-mono-wrap');
      const outP = mk('pre', 'pk-mono-wrap');
      const decodePart = (part: string) => {
        const norm = part.replace(/-/g, '+').replace(/_/g, '/');
        const padded = norm.padEnd(Math.ceil(norm.length / 4) * 4, '=');
        return JSON.stringify(JSON.parse(atob(padded)), null, 2);
      };
      const run = () => {
        const parts = ta.value.trim().split('.');
        if (parts.length < 2) {
          outH.textContent = 'Waiting for valid JWT…';
          outP.textContent = '';
          return;
        }
        try { outH.textContent = decodePart(parts[0]); } catch { outH.textContent = 'Invalid header'; }
        try { outP.textContent = decodePart(parts[1]); } catch { outP.textContent = 'Invalid payload'; }
      };
      ta.oninput = run;
      wrap.append(makeField('JWT Token', ta), mk('div', 'ma-sec-label', 'Header'), outH, mk('div', 'ma-sec-label', 'Payload'), outP);
      run();
      break;
    }
    case 'shades': {
      const colIn = mk('input', 'ma-color-input') as HTMLInputElement;
      colIn.type = 'color';
      colIn.value = '#3b82f6';
      const grid = mk('div', 'pk-shades-grid');
      const build = () => {
        const hex = colIn.value.replace('#', '');
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        grid.innerHTML = '';
        [0.85, 0.65, 0.45, 0.25, 0, -0.18, -0.35, -0.52, -0.68].forEach((amt, idx) => {
          const mix = (c: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
          const hx = `#${[mix(r), mix(g), mix(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
          const sw = mk('button', 'pk-shade-chip', `${(idx + 1) * 100} · ${hx}`) as HTMLButtonElement;
          sw.type = 'button';
          sw.style.background = hx;
          sw.style.color = idx < 4 ? '#0f172a' : '#f8fafc';
          sw.onclick = () => copyText('Shade', hx);
          grid.appendChild(sw);
        });
      };
      colIn.oninput = build;
      wrap.append(makeField('Base Color', colIn), grid);
      build();
      break;
    }
  }
  body.appendChild(wrap);
}

/* ============================================
   4. PLAY / SOUND / MIND / WELLNESS ENGINE
   ============================================ */
function playTone(freq: number, dur = 0.14, type: OscillatorType = 'sine'): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
    setTimeout(() => ctx.close().catch(() => {}), (dur + 0.1) * 1000);
  } catch {
    // ignore audio block
  }
}

function mountPlay(body: HTMLElement, def: PackAppDef): void {
  const wrap = mk('div', 'ma-shell pk-stack');

  switch (def.key) {
    case 'ttt': {
      let board = Array(9).fill('');
      let turn: 'X' | 'O' = 'X';
      let vsAI = true;
      const status = mk('div', 'pk-status', 'Your turn (X)');
      const grid = mk('div', 'pk-ttt-grid');
      const modeBtn = mk('button', 'ma-btn compact', 'Mode: vs AI') as HTMLButtonElement;
      const resetBtn = mk('button', 'ma-btn primary compact', 'New Game') as HTMLButtonElement;
      const wins = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6],
      ];
      const checkWin = (b: string[]) => {
        for (const [a, c, d] of wins) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
        return b.includes('') ? '' : 'draw';
      };
      const aiMove = () => {
        const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
        if (!empty.length) return;
        const pick = empty.includes(4) ? 4 : empty[Math.floor(Math.random() * empty.length)];
        board[pick] = 'O';
        turn = 'X';
      };
      const render = () => {
        grid.innerHTML = '';
        const w = checkWin(board);
        status.textContent = w === 'draw' ? 'Draw!' : w ? `${w} wins!` : `${turn}'s turn`;
        board.forEach((v, i) => {
          const cell = mk('button', `pk-ttt-cell ${v.toLowerCase()}`, v) as HTMLButtonElement;
          cell.type = 'button';
          cell.disabled = Boolean(v || w);
          cell.onclick = () => {
            if (board[i] || checkWin(board)) return;
            board[i] = turn;
            turn = turn === 'X' ? 'O' : 'X';
            if (vsAI && !checkWin(board) && turn === 'O') aiMove();
            render();
          };
          grid.appendChild(cell);
        });
      };
      modeBtn.type = 'button';
      resetBtn.type = 'button';
      modeBtn.onclick = () => {
        vsAI = !vsAI;
        modeBtn.textContent = vsAI ? 'Mode: vs AI' : 'Mode: 2 Players';
        board = Array(9).fill('');
        turn = 'X';
        render();
      };
      resetBtn.onclick = () => { board = Array(9).fill(''); turn = 'X'; render(); };
      const row = mk('div', 'ma-btn-row');
      row.append(modeBtn, resetBtn);
      wrap.append(status, grid, row);
      render();
      break;
    }
    case 'memory': {
      const icons = ['🚀', '🌟', '🎸', '🦊', '🍕', '⚡', '💎', '🎯'];
      let deck: string[] = [];
      let flipped: number[] = [];
      let matched = new Set<number>();
      let moves = 0;
      const status = mk('div', 'pk-status', 'Moves: 0');
      const grid = mk('div', 'pk-mem-grid');
      const reset = () => {
        deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
        flipped = [];
        matched = new Set();
        moves = 0;
        render();
      };
      const render = () => {
        status.textContent = matched.size === deck.length ? `Cleared in ${moves} moves!` : `Moves: ${moves} · Pairs: ${matched.size / 2}/8`;
        grid.innerHTML = '';
        deck.forEach((em, i) => {
          const open = flipped.includes(i) || matched.has(i);
          const b = mk('button', `pk-mem-card${open ? ' open' : ''}${matched.has(i) ? ' done' : ''}`, open ? em : '?') as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () => {
            if (open || flipped.length >= 2) return;
            flipped.push(i);
            render();
            if (flipped.length === 2) {
              moves += 1;
              const [a, c] = flipped;
              if (deck[a] === deck[c]) {
                matched.add(a);
                matched.add(c);
                flipped = [];
                render();
              } else {
                setTimeout(() => { flipped = []; render(); }, 600);
              }
            }
          };
          grid.appendChild(b);
        });
      };
      const rst = mk('button', 'ma-btn primary compact', 'Shuffle') as HTMLButtonElement;
      rst.type = 'button';
      rst.onclick = reset;
      wrap.append(status, grid, rst);
      reset();
      break;
    }
    case 'mines': {
      const N = 9;
      const MINES = 10;
      let mines = new Set<number>();
      let rev = new Set<number>();
      let flags = new Set<number>();
      let over = false;
      let flagMode = false;
      const status = mk('div', 'pk-status', `Mines: ${MINES}`);
      const grid = mk('div', 'pk-mine-grid');
      const neighbors = (i: number) => {
        const x = i % N;
        const y = Math.floor(i / N);
        const out: number[] = [];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx);
          }
        }
        return out;
      };
      const countAdj = (i: number) => neighbors(i).filter((n) => mines.has(n)).length;
      const reveal = (i: number) => {
        if (rev.has(i) || flags.has(i)) return;
        rev.add(i);
        if (countAdj(i) === 0) neighbors(i).forEach(reveal);
      };
      const reset = () => {
        mines = new Set();
        while (mines.size < MINES) mines.add(Math.floor(Math.random() * N * N));
        rev = new Set();
        flags = new Set();
        over = false;
        render();
      };
      const render = () => {
        const won = !over && rev.size === N * N - MINES;
        status.textContent = over ? 'Boom! Hit a mine.' : won ? 'Cleared!' : `Mines: ${MINES - flags.size}`;
        grid.innerHTML = '';
        for (let i = 0; i < N * N; i++) {
          const isRev = rev.has(i);
          const isFlag = flags.has(i);
          const adj = countAdj(i);
          const txt = over && mines.has(i) ? '💣' : isFlag ? '🚩' : isRev && adj > 0 ? String(adj) : '';
          const b = mk('button', `pk-mine-cell${isRev ? ' rev' : ''}`, txt) as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () => {
            if (over || won) return;
            if (flagMode) {
              if (!isRev) {
                if (flags.has(i)) flags.delete(i);
                else flags.add(i);
              }
            } else if (mines.has(i)) {
              over = true;
            } else {
              reveal(i);
            }
            render();
          };
          b.oncontextmenu = (e) => {
            e.preventDefault();
            if (over || isRev) return;
            if (flags.has(i)) flags.delete(i);
            else flags.add(i);
            render();
          };
          grid.appendChild(b);
        }
      };
      const fBtn = mk('button', 'ma-btn compact', 'Mode: Dig') as HTMLButtonElement;
      fBtn.type = 'button';
      fBtn.onclick = () => { flagMode = !flagMode; fBtn.textContent = flagMode ? 'Mode: Flag' : 'Mode: Dig'; };
      const rBtn = mk('button', 'ma-btn primary compact', 'New Board') as HTMLButtonElement;
      rBtn.type = 'button';
      rBtn.onclick = reset;
      const row = mk('div', 'ma-btn-row');
      row.append(fBtn, rBtn);
      wrap.append(status, grid, row);
      reset();
      break;
    }
    case 'rps': {
      let w = 0;
      let l = 0;
      let d = 0;
      const hero = mk('div', 'pk-result-hero');
      const val = mk('div', 'pk-result-val', '✊ ✋ ✌️');
      const sub = mk('div', 'pk-result-sub', 'Choose your move');
      hero.append(val, sub);
      const st = mk('div', 'pk-status', 'W 0 · L 0 · D 0');
      const row = mk('div', 'ma-btn-row');
      (['Rock', 'Paper', 'Scissors'] as const).forEach((move, idx) => {
        const b = mk('button', 'ma-btn primary', `${['✊', '✋', '✌️'][idx]} ${move}`) as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => {
          const ai = Math.floor(Math.random() * 3);
          const aiName = ['Rock', 'Paper', 'Scissors'][ai];
          if (idx === ai) { d++; val.textContent = 'Draw!'; }
          else if ((idx + 2) % 3 === ai) { w++; val.textContent = 'You Win!'; }
          else { l++; val.textContent = 'AI Wins'; }
          sub.textContent = `You: ${move} vs AI: ${aiName}`;
          st.textContent = `W ${w} · L ${l} · D ${d}`;
        };
        row.appendChild(b);
      });
      wrap.append(hero, row, st);
      break;
    }
    case 'reaction': {
      let phase: 'idle' | 'wait' | 'go' | 'done' = 'idle';
      let startAt = 0;
      let best = Number(localStorage.getItem('gg27_react_best') || 0);
      let timeout: ReturnType<typeof setTimeout> | null = null;
      const pad = mk('button', 'pk-react-pad', 'Tap to Start') as HTMLButtonElement;
      pad.type = 'button';
      const info = mk('div', 'pk-status', best ? `Best: ${best} ms` : 'Test your reflex time');
      pad.onclick = () => {
        if (phase === 'idle' || phase === 'done') {
          phase = 'wait';
          pad.className = 'pk-react-pad wait';
          pad.textContent = 'Wait for green…';
          timeout = setTimeout(() => {
            if (!body.isConnected) return;
            phase = 'go';
            startAt = performance.now();
            pad.className = 'pk-react-pad go';
            pad.textContent = 'CLICK NOW!';
          }, 1200 + Math.random() * 2400);
        } else if (phase === 'wait') {
          if (timeout) clearTimeout(timeout);
          phase = 'done';
          pad.className = 'pk-react-pad';
          pad.textContent = 'Too soon! Tap to retry';
        } else if (phase === 'go') {
          const ms = Math.round(performance.now() - startAt);
          if (!best || ms < best) {
            best = ms;
            localStorage.setItem('gg27_react_best', String(best));
          }
          phase = 'done';
          pad.className = 'pk-react-pad';
          pad.textContent = `${ms} ms — Tap again`;
          info.textContent = `Best: ${best} ms`;
        }
      };
      wrap.append(pad, info);
      break;
    }
    case 'cps': {
      let count = 0;
      let left = 10;
      let running = false;
      let timer: ReturnType<typeof setInterval> | null = null;
      const pad = mk('button', 'pk-react-pad go', 'Tap to Start 10s Test') as HTMLButtonElement;
      pad.type = 'button';
      const st = mk('div', 'pk-status', 'Clicks: 0 · Time: 10.0s');
      pad.onclick = () => {
        if (!running) {
          count = 1;
          left = 10;
          running = true;
          pad.textContent = 'TAP!';
          timer = setInterval(() => {
            if (!body.isConnected) { if (timer) clearInterval(timer); return; }
            left = Math.max(0, Number((left - 0.1).toFixed(1)));
            st.textContent = `Clicks: ${count} · Time: ${left.toFixed(1)}s`;
            if (left === 0) {
              running = false;
              if (timer) clearInterval(timer);
              const cps = (count / 10).toFixed(1);
              pad.textContent = `${cps} CPS! Tap to retry`;
            }
          }, 100);
        } else {
          count += 1;
          st.textContent = `Clicks: ${count} · Time: ${left.toFixed(1)}s`;
        }
      };
      wrap.append(pad, st);
      break;
    }
    case 'typing': {
      const sentences = [
        'Fast fingers build clean software when every keystroke flows naturally.',
        'The golden bridge glimmers softly over calm Pacific waves at sunrise.',
        'Simple tools crafted with care often outlast complex tangled systems.',
      ];
      let target = sentences[0];
      let startedAt = 0;
      const promptEl = mk('div', 'pk-type-prompt', target);
      const inp = safeArea('Start typing here…', 4);
      const st = mk('div', 'pk-status', 'WPM: 0 · Accuracy: 100%');
      const reset = () => {
        target = sentences[Math.floor(Math.random() * sentences.length)];
        promptEl.textContent = target;
        inp.value = '';
        startedAt = 0;
        st.textContent = 'WPM: 0 · Accuracy: 100%';
      };
      inp.oninput = () => {
        if (!startedAt && inp.value.length) startedAt = Date.now();
        const mins = Math.max(1 / 60, (Date.now() - startedAt) / 60000);
        let correct = 0;
        for (let i = 0; i < inp.value.length; i++) if (inp.value[i] === target[i]) correct++;
        const acc = inp.value.length ? Math.round((correct / inp.value.length) * 100) : 100;
        const wpm = Math.round(correct / 5 / mins);
        st.textContent = inp.value === target ? `Done! ${wpm} WPM · ${acc}% Accuracy` : `WPM: ${wpm} · Accuracy: ${acc}%`;
      };
      const rst = mk('button', 'ma-btn primary compact', 'New Sentence') as HTMLButtonElement;
      rst.type = 'button';
      rst.onclick = reset;
      wrap.append(promptEl, inp, st, rst);
      break;
    }
    case 'hangman': {
      const words = ['PLANET', 'ROCKET', 'GUITAR', 'GALAXY', 'BRIDGE', 'PUZZLE', 'PYTHON', 'DESERT', 'OCEAN'];
      let word = '';
      let guessed = new Set<string>();
      let misses = 0;
      const disp = mk('div', 'pk-word-big', '');
      const status = mk('div', 'pk-status', '');
      const keys = mk('div', 'pk-alpha-grid');
      const reset = () => {
        word = words[Math.floor(Math.random() * words.length)];
        guessed = new Set();
        misses = 0;
        render();
      };
      const render = () => {
        const shown = word.split('').map((c) => (guessed.has(c) ? c : '_')).join(' ');
        disp.textContent = shown;
        const won = !shown.includes('_');
        const lost = misses >= 6;
        status.textContent = won ? 'You solved it!' : lost ? `Word was ${word}` : `Misses: ${misses} / 6`;
        keys.innerHTML = '';
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((ch) => {
          const b = mk('button', `pk-key-btn${guessed.has(ch) ? ' used' : ''}`, ch) as HTMLButtonElement;
          b.type = 'button';
          b.disabled = guessed.has(ch) || won || lost;
          b.onclick = () => {
            guessed.add(ch);
            if (!word.includes(ch)) misses += 1;
            render();
          };
          keys.appendChild(b);
        });
      };
      const rst = mk('button', 'ma-btn primary compact', 'New Word') as HTMLButtonElement;
      rst.type = 'button';
      rst.onclick = reset;
      wrap.append(disp, status, keys, rst);
      reset();
      break;
    }
    case 'scramble': {
      const words = ['COFFEE', 'STUDIO', 'WINDOW', 'SIGNAL', 'VECTOR', 'CANVAS', 'SPRING', 'CHROME'];
      let word = '';
      let streak = 0;
      const scramEl = mk('div', 'pk-word-big', '');
      const inp = safeInput('Type the unscrambled word…');
      const st = mk('div', 'pk-status', 'Streak: 0');
      const next = () => {
        word = words[Math.floor(Math.random() * words.length)];
        let s = word;
        while (s === word) s = word.split('').sort(() => Math.random() - 0.5).join('');
        scramEl.textContent = s;
        inp.value = '';
      };
      const checkBtn = mk('button', 'ma-btn primary compact', 'Check') as HTMLButtonElement;
      checkBtn.type = 'button';
      const check = () => {
        if (inp.value.trim().toUpperCase() === word) {
          streak += 1;
          st.textContent = `Correct! Streak: ${streak}`;
          next();
        } else {
          streak = 0;
          st.textContent = `Try again · Streak reset`;
        }
      };
      checkBtn.onclick = check;
      inp.onkeydown = (e) => { if (e.key === 'Enter') check(); };
      const skip = mk('button', 'ma-btn compact', 'Skip') as HTMLButtonElement;
      skip.type = 'button';
      skip.onclick = next;
      const row = mk('div', 'ma-btn-row');
      row.append(checkBtn, skip);
      wrap.append(scramEl, inp, row, st);
      next();
      break;
    }
    case 'math': {
      let score = 0;
      let ans = 0;
      const qEl = mk('div', 'pk-word-big', '');
      const inp = safeInput('Answer…', '', 'number');
      const st = mk('div', 'pk-status', 'Score: 0');
      const next = () => {
        const a = Math.floor(Math.random() * 14) + 2;
        const b = Math.floor(Math.random() * 14) + 2;
        const op = ['+', '-', '×'][Math.floor(Math.random() * 3)];
        ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
        qEl.textContent = `${a} ${op} ${b} = ?`;
        inp.value = '';
      };
      const submit = () => {
        if (Number(inp.value) === ans) {
          score += 1;
          st.textContent = `Nice! Score: ${score}`;
          next();
        } else {
          st.textContent = `Expected ${ans}. Score: ${score}`;
          next();
        }
      };
      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
      const go = mk('button', 'ma-btn primary compact', 'Submit') as HTMLButtonElement;
      go.type = 'button';
      go.onclick = submit;
      wrap.append(qEl, inp, go, st);
      next();
      break;
    }
    case 'trivia': {
      const qs = [
        { q: 'Which planet has the largest rings?', opts: ['Mars', 'Saturn', 'Venus', 'Mercury'], a: 1 },
        { q: 'What does HTTP stand for?', opts: ['HyperText Transfer Protocol', 'High Tech Text Process', 'Hyperlink Transport Port', 'Host Transfer Protocol'], a: 0 },
        { q: 'How many sides does a hexagon have?', opts: ['5', '6', '7', '8'], a: 1 },
        { q: 'Which element has symbol Au?', opts: ['Silver', 'Gold', 'Argon', 'Copper'], a: 1 },
        { q: 'What is the fastest land animal?', opts: ['Lion', 'Cheetah', 'Horse', 'Gazelle'], a: 1 },
      ];
      let idx = 0;
      let score = 0;
      const qEl = mk('div', 'pk-type-prompt', '');
      const optsWrap = mk('div', 'pk-stack-sm');
      const st = mk('div', 'pk-status', 'Question 1 / 5');
      const render = () => {
        if (idx >= qs.length) {
          qEl.textContent = `Finished! Score: ${score} / ${qs.length}`;
          optsWrap.innerHTML = '';
          const r = mk('button', 'ma-btn primary', 'Play Again') as HTMLButtonElement;
          r.type = 'button';
          r.onclick = () => { idx = 0; score = 0; render(); };
          optsWrap.appendChild(r);
          st.textContent = 'Great round!';
          return;
        }
        const cur = qs[idx];
        qEl.textContent = cur.q;
        st.textContent = `Question ${idx + 1} / ${qs.length} · Score: ${score}`;
        optsWrap.innerHTML = '';
        cur.opts.forEach((o, i) => {
          const b = mk('button', 'ma-btn pk-full', o) as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () => {
            if (i === cur.a) score += 1;
            idx += 1;
            render();
          };
          optsWrap.appendChild(b);
        });
      };
      wrap.append(st, qEl, optsWrap);
      render();
      break;
    }
    case 'simon': {
      const colors = ['#ef4444', '#22c55e', '#3b82f6', '#eab308'];
      const freqs = [261.63, 329.63, 392.0, 523.25];
      let seq: number[] = [];
      let pos = 0;
      let busy = false;
      const st = mk('div', 'pk-status', 'Press Start');
      const grid = mk('div', 'pk-simon-grid');
      const pads: HTMLButtonElement[] = [];
      const flash = (i: number) => {
        pads[i].classList.add('lit');
        playTone(freqs[i], 0.22, 'triangle');
        setTimeout(() => pads[i].classList.remove('lit'), 260);
      };
      const playSeq = () => {
        busy = true;
        pos = 0;
        st.textContent = `Level ${seq.length} · Watch`;
        seq.forEach((n, idx) => {
          setTimeout(() => {
            if (!body.isConnected) return;
            flash(n);
            if (idx === seq.length - 1) {
              setTimeout(() => { busy = false; st.textContent = `Level ${seq.length} · Repeat`; }, 320);
            }
          }, idx * 520 + 250);
        });
      };
      colors.forEach((c, i) => {
        const b = mk('button', 'pk-simon-pad') as HTMLButtonElement;
        b.type = 'button';
        b.style.background = c;
        b.onclick = () => {
          if (busy || !seq.length) return;
          flash(i);
          if (i !== seq[pos]) {
            st.textContent = `Missed at level ${seq.length}! Press Start`;
            seq = [];
            return;
          }
          pos += 1;
          if (pos === seq.length) {
            seq.push(Math.floor(Math.random() * 4));
            setTimeout(playSeq, 650);
          }
        };
        pads.push(b);
        grid.appendChild(b);
      });
      const start = mk('button', 'ma-btn primary compact', 'Start Game') as HTMLButtonElement;
      start.type = 'button';
      start.onclick = () => { seq = [Math.floor(Math.random() * 4)]; playSeq(); };
      wrap.append(st, grid, start);
      break;
    }
    case 'whack': {
      let score = 0;
      let left = 30;
      let active = -1;
      let timer: ReturnType<typeof setInterval> | null = null;
      const st = mk('div', 'pk-status', 'Score: 0 · 30s');
      const grid = mk('div', 'pk-whack-grid');
      const holes: HTMLButtonElement[] = [];
      for (let i = 0; i < 9; i++) {
        const b = mk('button', 'pk-whack-hole', '') as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => {
          if (i === active && left > 0) {
            score += 1;
            active = -1;
            b.textContent = '';
            b.classList.remove('up');
            st.textContent = `Score: ${score} · ${left}s`;
          }
        };
        holes.push(b);
        grid.appendChild(b);
      }
      const start = mk('button', 'ma-btn primary compact', 'Start 30s Sprint') as HTMLButtonElement;
      start.type = 'button';
      start.onclick = () => {
        if (timer) clearInterval(timer);
        score = 0;
        left = 30;
        timer = setInterval(() => {
          if (!body.isConnected) { if (timer) clearInterval(timer); return; }
          left -= 1;
          holes.forEach((h) => { h.textContent = ''; h.classList.remove('up'); });
          if (left <= 0) {
            if (timer) clearInterval(timer);
            active = -1;
            st.textContent = `Time! Final score: ${score}`;
            return;
          }
          active = Math.floor(Math.random() * 9);
          holes[active].textContent = '🐹';
          holes[active].classList.add('up');
          st.textContent = `Score: ${score} · ${left}s`;
        }, 780);
      };
      wrap.append(st, grid, start);
      break;
    }
    case 'breath': {
      let running = false;
      let timer: ReturnType<typeof setInterval> | null = null;
      let phase = 0;
      const phases = [
        ['Inhale', 4, 'scale(1.25)'],
        ['Hold', 4, 'scale(1.25)'],
        ['Exhale', 4, 'scale(0.88)'],
        ['Hold', 4, 'scale(0.88)'],
      ] as const;
      const orb = mk('div', 'pk-breath-orb', 'Ready');
      const st = mk('div', 'pk-status', 'Box Breathing (4-4-4-4)');
      const btn = mk('button', 'ma-btn primary compact', 'Start') as HTMLButtonElement;
      btn.type = 'button';
      btn.onclick = () => {
        if (running) {
          running = false;
          if (timer) clearInterval(timer);
          orb.style.transform = 'scale(1)';
          orb.textContent = 'Paused';
          btn.textContent = 'Start';
          return;
        }
        running = true;
        btn.textContent = 'Stop';
        const step = () => {
          const [label, , tf] = phases[phase];
          orb.textContent = label;
          orb.style.transform = tf;
          phase = (phase + 1) % phases.length;
        };
        step();
        timer = setInterval(() => {
          if (!body.isConnected) { if (timer) clearInterval(timer); return; }
          step();
        }, 4000);
      };
      wrap.append(st, orb, btn);
      break;
    }
    case 'stopwatch': {
      let running = false;
      let elapsed = 0;
      let started = 0;
      let timer: ReturnType<typeof setInterval> | null = null;
      const disp = mk('div', 'pk-word-big mono', '00:00.00');
      const laps = mk('div', 'pk-lap-list');
      const fmt = (ms: number) => {
        const s = Math.floor(ms / 1000);
        const cs = Math.floor((ms % 1000) / 10);
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      };
      const startBtn = mk('button', 'ma-btn primary compact', 'Start') as HTMLButtonElement;
      const lapBtn = mk('button', 'ma-btn compact', 'Lap') as HTMLButtonElement;
      const rstBtn = mk('button', 'ma-btn compact', 'Reset') as HTMLButtonElement;
      [startBtn, lapBtn, rstBtn].forEach((b) => (b.type = 'button'));
      startBtn.onclick = () => {
        if (running) {
          running = false;
          elapsed += Date.now() - started;
          if (timer) clearInterval(timer);
          startBtn.textContent = 'Resume';
        } else {
          running = true;
          started = Date.now();
          startBtn.textContent = 'Pause';
          timer = setInterval(() => {
            if (!body.isConnected) { if (timer) clearInterval(timer); return; }
            disp.textContent = fmt(elapsed + (Date.now() - started));
          }, 30);
        }
      };
      lapBtn.onclick = () => {
        const cur = running ? elapsed + (Date.now() - started) : elapsed;
        if (cur > 0) laps.prepend(mk('div', 'pk-lap-row', `Lap ${laps.children.length + 1} · ${fmt(cur)}`));
      };
      rstBtn.onclick = () => {
        running = false;
        elapsed = 0;
        if (timer) clearInterval(timer);
        disp.textContent = '00:00.00';
        laps.innerHTML = '';
        startBtn.textContent = 'Start';
      };
      const row = mk('div', 'ma-btn-row');
      row.append(startBtn, lapBtn, rstBtn);
      wrap.append(disp, row, laps);
      break;
    }
    case 'metronome': {
      let bpm = 110;
      let running = false;
      let timer: ReturnType<typeof setInterval> | null = null;
      const disp = mk('div', 'pk-word-big mono', '110 BPM');
      const slider = mk('input', 'pk-slider') as HTMLInputElement;
      slider.type = 'range';
      slider.min = '40';
      slider.max = '220';
      slider.value = '110';
      const dot = mk('div', 'pk-beat-dot');
      const btn = mk('button', 'ma-btn primary compact', 'Start') as HTMLButtonElement;
      btn.type = 'button';
      const restart = () => {
        if (timer) clearInterval(timer);
        timer = setInterval(() => {
          if (!body.isConnected) { if (timer) clearInterval(timer); return; }
          dot.classList.add('on');
          playTone(880, 0.045, 'square');
          setTimeout(() => dot.classList.remove('on'), 90);
        }, Math.round(60000 / bpm));
      };
      slider.oninput = () => {
        bpm = Number(slider.value);
        disp.textContent = `${bpm} BPM`;
        if (running) restart();
      };
      btn.onclick = () => {
        running = !running;
        btn.textContent = running ? 'Stop' : 'Start';
        if (running) restart();
        else if (timer) clearInterval(timer);
      };
      wrap.append(disp, dot, slider, btn);
      break;
    }
    case 'piano': {
      let wave: OscillatorType = 'triangle';
      const wRow = mk('div', 'ma-seg-bar compact');
      (['triangle', 'sine', 'sawtooth'] as OscillatorType[]).forEach((t) => {
        const b = mk('button', `ma-seg-btn${wave === t ? ' active' : ''}`, t[0].toUpperCase() + t.slice(1)) as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => {
          wave = t;
          Array.from(wRow.children).forEach((c) => c.classList.remove('active'));
          b.classList.add('active');
        };
        wRow.appendChild(b);
      });
      const keys = mk('div', 'pk-piano-row');
      [
        ['C4', 261.63], ['D4', 293.66], ['E4', 329.63], ['F4', 349.23],
        ['G4', 392.0], ['A4', 440.0], ['B4', 493.88], ['C5', 523.25],
      ].forEach(([lbl, freq]) => {
        const k = mk('button', 'pk-piano-key', String(lbl)) as HTMLButtonElement;
        k.type = 'button';
        k.onpointerdown = () => playTone(Number(freq), 0.32, wave);
        keys.appendChild(k);
      });
      wrap.append(wRow, keys, mk('div', 'ma-muted ma-center', 'Tap any key to play'));
      break;
    }
    case 'noise': {
      let ctx: AudioContext | null = null;
      let src: AudioBufferSourceNode | null = null;
      let gain: GainNode | null = null;
      let activeType = '';
      const st = mk('div', 'pk-status', 'Pick an ambient sound');
      const stop = () => {
        try { src?.stop(); ctx?.close(); } catch { /* ignore */ }
        src = null; ctx = null; gain = null; activeType = '';
      };
      const start = (kind: 'white' | 'pink' | 'brown') => {
        if (activeType === kind) { stop(); st.textContent = 'Stopped'; return; }
        stop();
        try {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          ctx = new Ctx();
          const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
          const data = buf.getChannelData(0);
          let lastOut = 0;
          for (let i = 0; i < data.length; i++) {
            const white = Math.random() * 2 - 1;
            if (kind === 'white') data[i] = white * 0.25;
            else if (kind === 'pink') { lastOut = 0.96 * lastOut + white * 0.04; data[i] = lastOut * 2.2; }
            else { lastOut = (lastOut + 0.02 * white) / 1.02; data[i] = lastOut * 3.0; }
          }
          src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          gain = ctx.createGain();
          gain.gain.value = 0.4;
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start();
          activeType = kind;
          st.textContent = `Playing ${kind} noise`;
        } catch {
          st.textContent = 'Audio blocked by browser';
        }
      };
      const row = mk('div', 'ma-btn-row');
      (['white', 'pink', 'brown'] as const).forEach((k) => {
        const b = mk('button', 'ma-btn primary compact', k[0].toUpperCase() + k.slice(1)) as HTMLButtonElement;
        b.type = 'button';
        b.onclick = () => start(k);
        row.appendChild(b);
      });
      const stopBtn = mk('button', 'ma-btn compact', 'Stop') as HTMLButtonElement;
      stopBtn.type = 'button';
      stopBtn.onclick = () => { stop(); st.textContent = 'Stopped'; };
      row.appendChild(stopBtn);
      const checker = setInterval(() => {
        if (!body.isConnected) { stop(); clearInterval(checker); }
      }, 1500);
      wrap.append(st, row);
      break;
    }
    case 'flashcards': {
      const deck = [
        { q: 'Capital of Japan?', a: 'Tokyo' },
        { q: 'HTTP 404 means?', a: 'Not Found' },
        { q: 'Speed of light?', a: '~299,792 km/s' },
      ];
      let idx = 0;
      let flipped = false;
      const card = mk('button', 'pk-flash-card', '') as HTMLButtonElement;
      card.type = 'button';
      const st = mk('div', 'pk-status', '');
      const render = () => {
        card.textContent = flipped ? deck[idx].a : deck[idx].q;
        st.textContent = `Card ${idx + 1} / ${deck.length} · ${flipped ? 'Answer' : 'Question (tap to flip)'}`;
      };
      card.onclick = () => { flipped = !flipped; render(); };
      const qIn = safeInput('New question…');
      const aIn = safeInput('Answer…');
      const addBtn = mk('button', 'ma-btn primary compact', 'Add Card') as HTMLButtonElement;
      addBtn.type = 'button';
      addBtn.onclick = () => {
        if (!qIn.value.trim() || !aIn.value.trim()) return;
        deck.push({ q: qIn.value.trim(), a: aIn.value.trim() });
        qIn.value = ''; aIn.value = '';
        idx = deck.length - 1; flipped = false;
        render();
      };
      const prev = mk('button', 'ma-btn compact', '‹ Prev') as HTMLButtonElement;
      const next = mk('button', 'ma-btn compact', 'Next ›') as HTMLButtonElement;
      prev.type = next.type = 'button';
      prev.onclick = () => { idx = (idx - 1 + deck.length) % deck.length; flipped = false; render(); };
      next.onclick = () => { idx = (idx + 1) % deck.length; flipped = false; render(); };
      const nav = mk('div', 'ma-btn-row'); nav.append(prev, next);
      wrap.append(st, card, nav, qIn, aIn, addBtn);
      render();
      break;
    }
    case 'wheel': {
      const ta = safeArea('Pizza\nTacos\nSushi\nBurgers\nRamen', 4);
      const hero = mk('div', 'pk-result-hero');
      const val = mk('div', 'pk-result-val', '🎡');
      const sub = mk('div', 'pk-result-sub', 'One option per line');
      hero.append(val, sub);
      const spin = mk('button', 'ma-btn primary', 'Spin Decision!') as HTMLButtonElement;
      spin.type = 'button';
      spin.onclick = () => {
        const opts = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
        if (!opts.length) return;
        let ticks = 0;
        const t = setInterval(() => {
          val.textContent = opts[Math.floor(Math.random() * opts.length)];
          ticks += 1;
          if (ticks > 12) {
            clearInterval(t);
            sub.textContent = 'Winner picked!';
          }
        }, 70);
      };
      wrap.append(hero, spin, makeField('Options', ta));
      break;
    }
  }
  body.appendChild(wrap);
}

export function mountPackApp(appId: string, body: HTMLElement): void {
  body.innerHTML = '';
  const def = PACK_APP_MAP.get(appId);
  if (!def) {
    body.appendChild(mk('div', 'ma-empty', 'App not found.'));
    return;
  }
  if (def.kind === 'converter') mountConverter(body, def);
  else if (def.kind === 'calc') mountCalc(body, def);
  else if (def.kind === 'tool') mountTool(body, def);
  else mountPlay(body, def);
}
