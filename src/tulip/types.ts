export type BowStyle = 'classic' | 'double' | 'simple';
export type WrappingStyle = 'cone' | 'flat' | 'kraft';
export type ButterflyStyle = 'monarch' | 'morpho' | 'swallowtail' | 'rose' | 'lavender';
export type ThemeMode = 'day' | 'night' | 'sunset';
export type TypingSpeed = 'slow' | 'normal' | 'fast';
export type CodeTab = 'index.html' | 'style.css' | 'script.js';

export interface BouquetConfig {
  tulipCount: number; // 3 to 15
  tulipColors: string[];
  flowerSize: number; // 0.7 to 1.35
  ribbonColor: string;
  bowStyle: BowStyle;
  wrappingColor: string;
  wrappingStyle: WrappingStyle;
  butterflyStyle: ButterflyStyle;
  butterflyCount: number; // 1 to 5
  butterflySpeed: number; // 0.4 to 2.0
  bloomSpeed: number; // 0.5 to 2.2
  petalFall: boolean;
  sparkles: boolean;
  theme: ThemeMode;
}

export interface TulipPetalState {
  /** 1 = fully attached, 0 = detached/missing during fall & regrowth */
  attached: number;
  /** Seconds remaining before this petal starts regrowing */
  regrowTimer: number;
  /** Offset angle and shape wobble so each petal is unique */
  widthFactor: number;
  heightFactor: number;
  angleOffset: number;
}

export interface Tulip {
  id: number;
  index: number;
  /** Normalized fan slot -1..1 */
  slot: number;
  /** Base point inside wrapping knot (local bouquet coordinates) */
  baseX: number;
  baseY: number;
  /** Resting head center (local bouquet coordinates) */
  headX: number;
  headY: number;
  /** Stem control curve offset */
  curveX: number;
  stemThickness: number;
  /** Natural tilt angle in radians */
  tilt: number;
  /** Relative size variation per flower */
  scale: number;
  /** Layer depth: lower values drawn behind */
  depth: number;
  /** Tulip base color */
  color: string;
  /** Subtle organic petal asymmetry */
  shapeSeed: number;
  /** Current bloom progress: 0 (closed bud) to 1 (full open bloom) */
  bloom: number;
  /** Staggered target bloom progress */
  targetBloom: number;
  /** Individual delay timer when blooming/closing */
  bloomDelay: number;
  /** Flag so sparkle burst fires once as each flower opens */
  didSparkle: boolean;
  /** Per-flower gentle breeze phase */
  swayPhase: number;
  /** Individual hit/recoil impulse when clicked */
  recoil: number;
  /** Recoil velocity */
  recoilVel: number;
  /** 6 petals: 0..2 inner/back, 3..5 outer/front */
  petals: TulipPetalState[];
}

export interface Leaf {
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
  ctrlX: number;
  ctrlY: number;
  width: number;
  side: -1 | 1;
  shade: number;
  depth: number;
  swayPhase: number;
}

export interface Butterfly {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetX: number;
  targetY: number;
  /** Current wing flap phase */
  flapPhase: number;
  /** Slight asymmetry between left and right wing timing */
  asymmetry: number;
  /** Base flap speed multiplier */
  flapRate: number;
  scale: number;
  /** Behavioral state */
  mode: 'roam' | 'approach' | 'landed' | 'circle';
  targetTulipId: number | null;
  stateTimer: number;
  circleAngle: number;
  circleRadius: number;
  bobPhase: number;
  antennaPhase: number;
  /** Current wing angle 0 (closed upright) to 1 (spread flat) */
  wingSpread: number;
  style: ButterflyStyle;
}

export interface FallingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  flutterPhase: number;
  flutterFreq: number;
  scaleX: number;
  scaleY: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'sparkle' | 'pollen';
}

export interface GlowRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  hue: number;
}

export const PRESET_PALETTES: Array<{ name: string; swatch: string; colors: string[] }> = [
  {
    name: 'Pink',
    swatch: '#ec6b98',
    colors: ['#e95689', '#f48fb1', '#d83c72', '#f7b2c7', '#c94f7c', '#f2789f'],
  },
  {
    name: 'Red',
    swatch: '#cf3447',
    colors: ['#c92439', '#e24455', '#a71d31', '#ec626c', '#b7283b', '#df3b4f'],
  },
  {
    name: 'Yellow',
    swatch: '#e8b931',
    colors: ['#f0c43a', '#f6d860', '#d9a120', '#fae084', '#e5b12d', '#f4cd4d'],
  },
  {
    name: 'White',
    swatch: '#f3eee5',
    colors: ['#f7f3eb', '#efe7da', '#fbf8f3', '#e8dfd0', '#f5efe6', '#ece3d5'],
  },
  {
    name: 'Purple',
    swatch: '#8b5cc4',
    colors: ['#7c4bb8', '#a072d8', '#6838a3', '#b894e6', '#8d5ec8', '#996ad0'],
  },
  {
    name: 'Orange',
    swatch: '#eb7d3c',
    colors: ['#e76e2c', '#f39856', '#d45a1e', '#f7b179', '#e06b2d', '#ee8444'],
  },
];

export const BUTTERFLY_OPTIONS: Array<{
  id: ButterflyStyle;
  label: string;
  primary: string;
  secondary: string;
}> = [
  { id: 'monarch', label: 'Monarch', primary: '#f27d16', secondary: '#1c1816' },
  { id: 'morpho', label: 'Blue Morpho', primary: '#1e90ff', secondary: '#0a2540' },
  { id: 'swallowtail', label: 'Swallowtail', primary: '#f3c63f', secondary: '#24201a' },
  { id: 'rose', label: 'Rosewing', primary: '#ec7ca0', secondary: '#452230' },
  { id: 'lavender', label: 'Lavender', primary: '#a682e8', secondary: '#2d2148' },
];

export const DEFAULT_TULIP_COLORS = [
  '#df4d7b', // rose pink
  '#f3c33e', // sunlit yellow
  '#c92a42', // crimson red
  '#f5efe5', // white-cream
  '#8c5cc2', // royal purple
  '#ec7ca2', // blush pink
  '#e04056', // warm scarlet
  '#f4d15c', // butter yellow
  '#7e4db6', // soft violet
  '#f7f2e8', // ivory cream
  '#e5618b', // coral pink
  '#cf3249', // ruby red
  '#eab838', // golden yellow
  '#9e70d1', // lilac purple
  '#f092b1', // petal pink
];

export const DEFAULT_CONFIG: BouquetConfig = {
  tulipCount: 10,
  tulipColors: DEFAULT_TULIP_COLORS.slice(0, 10),
  flowerSize: 1.0,
  ribbonColor: '#eb6c99',
  bowStyle: 'classic',
  wrappingColor: '#f8f6f2',
  wrappingStyle: 'cone',
  butterflyStyle: 'monarch',
  butterflyCount: 2,
  butterflySpeed: 1.0,
  bloomSpeed: 1.0,
  petalFall: true,
  sparkles: true,
  theme: 'day',
};
