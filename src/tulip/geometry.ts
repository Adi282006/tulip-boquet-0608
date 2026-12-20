import { BouquetConfig, Leaf, Tulip, TulipPetalState } from './types';

/** Simple deterministic pseudo-random generator for organic non-identical tulips */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a numeric value into [min, max] */
export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Linear interpolation */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth cubic ease-out for organic petal unfurling */
export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/** Smooth back-out subtle blossom settle */
export function easeOutBackSoft(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/** Parse hex color into RGB tuple [0..255] */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [230, 100, 140];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** Adjust a hex color's brightness by a percentage factor (-1..1) */
export function shiftHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const adj = (v: number) =>
    amount >= 0
      ? Math.round(v + (255 - v) * clamp(amount, 0, 1))
      : Math.round(v * (1 + clamp(amount, -1, 0)));
  const rr = adj(r);
  const gg = adj(g);
  const bb = adj(b);
  return `rgb(${rr}, ${gg}, ${bb})`;
}

/** Return an rgba string from hex and alpha */
export function hexAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/** Mix two hex colors (t = 0 returns a, t = 1 returns b) */
export function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(lerp(r1, r2, k))}, ${Math.round(lerp(g1, g2, k))}, ${Math.round(lerp(b1, b2, k))})`;
}

/** Determine whether a hex color is light (used for stamen/highlight tuning) */
export function isLightColor(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
}

/**
 * Generates a balanced, natural fan layout of tulips in bouquet local coordinates.
 * Origin (0, 0) is the center of the ribbon knot. Negative Y points upward.
 */
export function buildBouquetTulips(
  config: BouquetConfig,
  previous?: Tulip[]
): Tulip[] {
  const count = clamp(Math.round(config.tulipCount), 3, 15);
  const tulips: Tulip[] = [];

  // Tier rows mimic how florists layer tall back tulips, fuller mid tulips, and low front tulips
  for (let i = 0; i < count; i++) {
    const rand = mulberry32(1013 + i * 7919);
    const prev = previous?.[i];

    // Spread evenly across -1..1 with slight organic offset
    const linear = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const jitter = (rand() - 0.5) * (0.18 / Math.sqrt(count));
    const slot = clamp(linear + jitter, -1.08, 1.08);

    // Assign depth tier: back tall row vs mid row vs front row
    const tierPattern = count <= 4 ? 0 : i % 3;
    const depthTier = tierPattern === 1 ? 0 : tierPattern === 0 ? 1 : 2; // 0=back, 1=mid, 2=front

    // Fan width expands slightly with count while keeping outer stems tucked neatly inside cone collar
    const spreadX = 94 + Math.min(count, 12) * 5.2;
    const tierSpread = depthTier === 0 ? 0.88 : depthTier === 1 ? 1.02 : 0.72;
    const headX = slot * spreadX * tierSpread + (rand() - 0.5) * 10;

    // Arch height dome: center flowers sit taller, outer flowers fan gracefully
    const archDrop = Math.pow(Math.abs(slot), 1.6) * 48;
    const baseHeight = depthTier === 0 ? 222 : depthTier === 1 ? 182 : 146;
    const heightNoise = (rand() - 0.5) * 20;
    const headY = -(baseHeight - archDrop + heightNoise);

    // Stems converge tightly inside the ribbon tie point
    const baseX = slot * 12 + (rand() - 0.5) * 4;
    const baseY = 30 + depthTier * 4 + (rand() - 0.5) * 4;

    // Natural subtle stem curve staying cleanly inside paper wrap
    const curveX = (headX + baseX) * 0.42 + Math.sign(slot || 1) * (8 + rand() * 10);

    // Flower tilt aligns gently outward with slight individuality
    const tilt = slot * (0.3 + rand() * 0.12) + (rand() - 0.5) * 0.08;

    // Slight scale variety so no two blossoms look cloned
    const scale = (0.94 + rand() * 0.2) * (depthTier === 2 ? 1.06 : depthTier === 0 ? 0.96 : 1.0);

    const petals: TulipPetalState[] = Array.from({ length: 6 }, (_, pIdx) => {
      const pRand = mulberry32(4211 + i * 313 + pIdx * 97);
      return {
        attached: prev?.petals[pIdx]?.attached ?? 1,
        regrowTimer: prev?.petals[pIdx]?.regrowTimer ?? 0,
        widthFactor: 0.92 + pRand() * 0.16,
        heightFactor: 0.93 + pRand() * 0.14,
        angleOffset: (pRand() - 0.5) * 0.08,
      };
    });

    tulips.push({
      id: i,
      index: i,
      slot,
      baseX,
      baseY,
      headX,
      headY,
      curveX,
      stemThickness: 5.8 + rand() * 1.6,
      tilt,
      scale,
      depth: depthTier + (1 - Math.abs(slot)) * 0.25 + rand() * 0.1,
      color: config.tulipColors[i] ?? '#df4d7b',
      shapeSeed: rand(),
      bloom: prev ? prev.bloom : 0,
      targetBloom: prev ? prev.targetBloom : 0,
      bloomDelay: prev ? prev.bloomDelay : 0,
      didSparkle: prev ? prev.didSparkle : false,
      swayPhase: rand() * Math.PI * 2,
      recoil: prev ? prev.recoil : 0,
      recoilVel: prev ? prev.recoilVel : 0,
      petals,
    });
  }

  // Sort back-to-front so layering and shadows read realistically
  tulips.sort((a, b) => a.depth - b.depth);
  return tulips;
}

/** Generates graceful long curved tulip leaves fanning behind and around the stems */
export function buildBouquetLeaves(tulipCount: number): Leaf[] {
  const leafCount = clamp(Math.round(5 + tulipCount * 0.55), 6, 12);
  const leaves: Leaf[] = [];
  for (let i = 0; i < leafCount; i++) {
    const rand = mulberry32(9901 + i * 4441);
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const spread = 0.45 + (Math.floor(i / 2) / Math.max(1, leafCount / 2)) * 0.85;
    const baseX = side * (6 + rand() * 14);
    const baseY = 18 + rand() * 20;
    const len = 148 + rand() * 98;
    const angle = side * (0.38 + spread * 0.52) + (rand() - 0.5) * 0.16;
    const tipX = baseX + Math.sin(angle) * len;
    const tipY = baseY - Math.cos(angle) * len;
    const ctrlX = baseX + Math.sin(angle * 0.55) * len * 0.62 - side * (16 + rand() * 18);
    const ctrlY = baseY - Math.cos(angle * 0.55) * len * 0.66;

    leaves.push({
      baseX,
      baseY,
      tipX,
      tipY,
      ctrlX,
      ctrlY,
      width: 22 + rand() * 13,
      side,
      shade: 0.85 + rand() * 0.3,
      depth: i < leafCount * 0.6 ? -1 : 1,
      swayPhase: rand() * Math.PI * 2,
    });
  }
  return leaves;
}

/** Compute the world-space position of a tulip head given bouquet origin and sway */
export function getTulipWorldPos(
  tulip: Tulip,
  originX: number,
  originY: number,
  bouquetScale: number,
  swayAngle: number,
  time: number
): { x: number; y: number; angle: number } {
  const localSway = Math.sin(time * 0.95 + tulip.swayPhase) * 0.018 + tulip.recoil;
  const totalRot = swayAngle + localSway * 0.35;
  const rx = tulip.headX * bouquetScale;
  const ry = tulip.headY * bouquetScale;
  const cos = Math.cos(totalRot);
  const sin = Math.sin(totalRot);
  return {
    x: originX + rx * cos - ry * sin,
    y: originY + rx * sin + ry * cos,
    angle: tulip.tilt + totalRot + localSway,
  };
}

/** Hit-test pointer coordinates against all tulips (front-most first) */
export function findTulipAtPoint(
  px: number,
  py: number,
  tulips: Tulip[],
  originX: number,
  originY: number,
  bouquetScale: number,
  flowerSize: number,
  swayAngle: number,
  time: number
): Tulip | null {
  // Iterate backwards so front-most tulips win overlaps
  for (let i = tulips.length - 1; i >= 0; i--) {
    const t = tulips[i];
    const pos = getTulipWorldPos(t, originX, originY, bouquetScale, swayAngle, time);
    const radius = 38 * t.scale * flowerSize * bouquetScale * (0.95 + t.bloom * 0.35);
    const dx = px - pos.x;
    const dy = py - (pos.y - 16 * t.scale * flowerSize * bouquetScale);
    if (dx * dx + dy * dy <= radius * radius) {
      return t;
    }
  }
  return null;
}
