import {
  AmbientMote,
  BouquetConfig,
  Butterfly,
  FallingPetal,
  GlowRing,
  Leaf,
  SparkleParticle,
  ThemeMode,
  Tulip,
} from './types';
import {
  clamp,
  easeOutBackSoft,
  hexAlpha,
  isLightColor,
  lerp,
  mixHex,
  mulberry32,
  shiftHex,
} from './geometry';

let cachedKraftPattern: CanvasPattern | null = null;
let kraftCanvasRef: HTMLCanvasElement | null = null;

function getKraftPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedKraftPattern && kraftCanvasRef) return cachedKraftPattern;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const rand = mulberry32(2026);
  octx.clearRect(0, 0, size, size);

  // Subtle organic fibers
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 9;
    const ang = rand() * Math.PI * 2;
    octx.strokeStyle =
      rand() > 0.5 ? 'rgba(92, 62, 34, 0.085)' : 'rgba(255, 245, 228, 0.085)';
    octx.lineWidth = 0.6 + rand() * 0.7;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    octx.stroke();
  }

  // Tiny natural paper flecks
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    octx.fillStyle =
      rand() > 0.4 ? 'rgba(72, 48, 28, 0.11)' : 'rgba(130, 96, 62, 0.08)';
    octx.fillRect(x, y, 1 + rand() * 1.6, 1 + rand() * 1.2);
  }

  kraftCanvasRef = off;
  cachedKraftPattern = ctx.createPattern(off, 'repeat');
  return cachedKraftPattern;
}

/** Draw atmospheric Day, Night (with glowing fireflies), or Sunset background */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ThemeMode,
  motes: AmbientMote[],
  time: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (theme === 'night') {
    grad.addColorStop(0, '#0c1324');
    grad.addColorStop(0.55, '#162038');
    grad.addColorStop(1, '#1e273d');
  } else if (theme === 'sunset') {
    grad.addColorStop(0, '#2c2f59');
    grad.addColorStop(0.32, '#8b4d70');
    grad.addColorStop(0.68, '#df8f70');
    grad.addColorStop(1, '#f7d5a8');
  } else {
    grad.addColorStop(0, '#f3f6f4');
    grad.addColorStop(0.45, '#faf7f4');
    grad.addColorStop(1, '#efe7e2');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit / moonlit radial halo behind the bouquet center
  const haloX = width * 0.5;
  const haloY = height * 0.42;
  const haloR = Math.max(width, height) * 0.46;
  const halo = ctx.createRadialGradient(haloX, haloY, haloR * 0.06, haloX, haloY, haloR);
  if (theme === 'night') {
    halo.addColorStop(0, 'rgba(130, 165, 235, 0.16)');
    halo.addColorStop(0.5, 'rgba(72, 102, 170, 0.06)');
    halo.addColorStop(1, 'rgba(12, 19, 36, 0)');
  } else if (theme === 'sunset') {
    halo.addColorStop(0, 'rgba(255, 224, 172, 0.38)');
    halo.addColorStop(0.5, 'rgba(244, 148, 126, 0.14)');
    halo.addColorStop(1, 'rgba(244, 148, 126, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    halo.addColorStop(0.55, 'rgba(252, 238, 234, 0.25)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative moon or sun glow in upper sky for night/sunset
  if (theme === 'night') {
    const mx = width * 0.14;
    const my = height * 0.17;
    const moonGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    moonGlow.addColorStop(0, 'rgba(235, 243, 255, 0.55)');
    moonGlow.addColorStop(0.35, 'rgba(180, 206, 255, 0.16)');
    moonGlow.addColorStop(1, 'rgba(180, 206, 255, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 90, 0, Math.PI * 2);
    ctx.fill();

    // Soft distant stars
    const starRand = mulberry32(77);
    for (let i = 0; i < 36; i++) {
      const sx = starRand() * width;
      const sy = starRand() * height * 0.65;
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * (1.2 + starRand() * 2) + i));
      ctx.fillStyle = `rgba(235, 244, 255, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.6 + starRand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slow floating light motes / night fireflies
  for (const m of motes) {
    const pulse = 0.5 + 0.5 * Math.sin(time * (theme === 'night' ? 2.4 : 0.9) + m.phase);
    const alpha = m.alpha * (theme === 'night' ? 0.35 + pulse * 0.65 : 0.45 + pulse * 0.35);
    const r = theme === 'night' ? m.r * (1.1 + pulse * 0.55) : m.r;

    const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * (theme === 'night' ? 5.5 : 3.2));
    if (theme === 'night') {
      g.addColorStop(0, `rgba(255, 248, 170, ${(alpha * 0.95).toFixed(3)})`);
      g.addColorStop(0.28, `rgba(230, 244, 110, ${(alpha * 0.55).toFixed(3)})`);
      g.addColorStop(1, 'rgba(180, 220, 60, 0)');
    } else if (theme === 'sunset') {
      g.addColorStop(0, `rgba(255, 242, 200, ${(alpha * 0.72).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 196, 130, 0)');
    } else {
      g.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(248, 226, 220, ${(alpha * 0.35).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(m.x, m.y, r * (theme === 'night' ? 5.5 : 3.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draw soft grounded elliptical shadow beneath the bouquet */
export function drawShadow(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  scale: number,
  swayAngle: number,
  theme: ThemeMode
): void {
  ctx.save();
  const sx = originX + Math.sin(swayAngle) * 12 * scale;
  const sy = originY + 176 * scale;
  const rx = 128 * scale;
  const ry = 20 * scale;
  const grad = ctx.createRadialGradient(sx, sy, rx * 0.08, sx, sy, rx);

  if (theme === 'night') {
    grad.addColorStop(0, 'rgba(2, 5, 14, 0.65)');
    grad.addColorStop(0.55, 'rgba(2, 5, 14, 0.28)');
    grad.addColorStop(1, 'rgba(2, 5, 14, 0)');
  } else if (theme === 'sunset') {
    grad.addColorStop(0, 'rgba(72, 34, 42, 0.38)');
    grad.addColorStop(0.55, 'rgba(72, 34, 42, 0.16)');
    grad.addColorStop(1, 'rgba(72, 34, 42, 0)');
  } else {
    grad.addColorStop(0, 'rgba(66, 48, 52, 0.26)');
    grad.addColorStop(0.5, 'rgba(66, 48, 52, 0.11)');
    grad.addColorStop(1, 'rgba(66, 48, 52, 0)');
  }

  ctx.translate(sx, sy);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw one arching botanical tulip leaf with subtle vein and shading */
function drawSingleLeaf(
  ctx: CanvasRenderingContext2D,
  leaf: Leaf,
  time: number,
  swayScale: number
): void {
  const sway = Math.sin(time * 0.9 + leaf.swayPhase) * 4.5 * swayScale;
  const tx = leaf.tipX + sway;
  const ty = leaf.tipY;
  const cx = leaf.ctrlX + sway * 0.5;
  const cy = leaf.ctrlY;

  const dx = tx - leaf.baseX;
  const dy = ty - leaf.baseY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w = leaf.width;

  const baseDark = `rgb(${Math.round(44 * leaf.shade)}, ${Math.round(92 * leaf.shade)}, ${Math.round(52 * leaf.shade)})`;
  const midGreen = `rgb(${Math.round(74 * leaf.shade)}, ${Math.round(138 * leaf.shade)}, ${Math.round(78 * leaf.shade)})`;
  const tipLight = `rgb(${Math.round(112 * leaf.shade)}, ${Math.round(168 * leaf.shade)}, ${Math.round(104 * leaf.shade)})`;

  const grad = ctx.createLinearGradient(leaf.baseX, leaf.baseY, tx, ty);
  grad.addColorStop(0, baseDark);
  grad.addColorStop(0.45, midGreen);
  grad.addColorStop(1, tipLight);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leaf.baseX, leaf.baseY);
  ctx.quadraticCurveTo(cx + nx * w, cy + ny * w, tx, ty);
  ctx.quadraticCurveTo(cx - nx * w * 0.85, cy - ny * w * 0.85, leaf.baseX, leaf.baseY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft darker edge contour
  ctx.strokeStyle = 'rgba(34, 68, 40, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Delicate glossy side highlight along the outer face
  ctx.beginPath();
  ctx.moveTo(leaf.baseX, leaf.baseY);
  ctx.quadraticCurveTo(cx + nx * (w * 0.3), cy + ny * (w * 0.3), tx, ty);
  ctx.strokeStyle = 'rgba(195, 228, 178, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Crisp subtle midrib vein
  ctx.beginPath();
  ctx.moveTo(leaf.baseX, leaf.baseY);
  ctx.quadraticCurveTo(cx, cy, tx, ty);
  ctx.strokeStyle = 'rgba(42, 82, 46, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** Draw all stems and curved tulip leaves for a given depth pass */
export function drawStemsAndLeaves(
  ctx: CanvasRenderingContext2D,
  tulips: Tulip[],
  leaves: Leaf[],
  time: number,
  swayScale: number
): void {
  // Back leaves first
  for (const leaf of leaves) {
    if (leaf.depth < 0) drawSingleLeaf(ctx, leaf, time, swayScale);
  }

  // Curved natural stems with 3-stop cylindrical shading
  for (const t of tulips) {
    const localSway = (Math.sin(time * 0.95 + t.swayPhase) * 0.018 * swayScale + t.recoil);
    const hx = t.headX + Math.sin(localSway) * 26;
    const hy = t.headY;
    const cx = t.curveX + Math.sin(localSway) * 12;
    const cy = (t.baseY + hy) * 0.48;

    // Slight stem base extension below ribbon inside cone wrap
    const bx = t.baseX;
    const by = t.baseY + 86;

    const grad = ctx.createLinearGradient(bx - 12, by, hx + 12, hy);
    grad.addColorStop(0, '#36683b');
    grad.addColorStop(0.5, '#599658');
    grad.addColorStop(1, '#79b56e');

    ctx.save();
    ctx.lineCap = 'round';
    // Stem shadow edge
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx, cy, hx, hy + 2);
    ctx.strokeStyle = 'rgba(28, 56, 30, 0.35)';
    ctx.lineWidth = t.stemThickness + 1.4;
    ctx.stroke();

    // Main curved stem
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx, cy, hx, hy + 2);
    ctx.strokeStyle = grad;
    ctx.lineWidth = t.stemThickness;
    ctx.stroke();

    // Subtle specular highlight ridge along stem
    ctx.beginPath();
    ctx.moveTo(bx - 1.2, by);
    ctx.quadraticCurveTo(cx - 1.2, cy, hx - 1.2, hy + 4);
    ctx.strokeStyle = 'rgba(202, 232, 182, 0.35)';
    ctx.lineWidth = Math.max(1.2, t.stemThickness * 0.24);
    ctx.stroke();
    ctx.restore();
  }

  // Front accent leaves
  for (const leaf of leaves) {
    if (leaf.depth >= 0) drawSingleLeaf(ctx, leaf, time, swayScale);
  }
}

/** Draw one sculpted botanical tulip petal with gradients, veins, translucency, and rim highlight */
function drawTulipPetal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  layer: 'back' | 'mid' | 'front',
  side: number, // -1 left, 0 center, 1 right
  bloom: number,
  alphaScale: number
): void {
  if (alphaScale <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp(alphaScale, 0, 1);

  const light = isLightColor(color);
  // Base darker & richer, tip softer & luminous
  const baseCol =
    layer === 'back'
      ? shiftHex(color, light ? -0.18 : -0.34)
      : shiftHex(color, light ? -0.1 : -0.24);
  const midCol = layer === 'back' ? shiftHex(color, -0.12) : color;
  const tipCol = shiftHex(color, light ? 0.45 : 0.36);

  const grad = ctx.createLinearGradient(0, 6, 0, -h);
  grad.addColorStop(0, baseCol);
  grad.addColorStop(0.32, midCol);
  grad.addColorStop(0.84, shiftHex(color, light ? 0.25 : 0.22));
  grad.addColorStop(1, tipCol);

  // Subtle curved organic asymmetry per side
  const cupSkew = side * w * lerp(0.08, 0.24, bloom);
  // Real tulip buds taper to an elegant soft point; open petals broaden into a lush goblet
  const shoulderW = w * lerp(0.84, 1.04, bloom);
  const tipW = w * lerp(0.24, 0.44, bloom);
  const tipPeak = h * lerp(1.12, 1.02, bloom);

  const drawShape = () => {
    ctx.beginPath();
    ctx.moveTo(0, 4);
    // Left flank curving gracefully from receptacle up to tapered petal lip
    ctx.bezierCurveTo(
      -shoulderW * 0.88 + cupSkew * 0.35,
      -h * 0.14,
      -shoulderW * 1.02 + cupSkew * 0.55,
      -h * 0.62,
      -tipW + cupSkew * 0.3,
      -h * 0.94
    );
    // Delicate tulip apex (tapered bud point -> soft open goblet lip)
    ctx.quadraticCurveTo(
      cupSkew * 0.1,
      -tipPeak,
      tipW + cupSkew * 0.3,
      -h * 0.94
    );
    // Right flank descending to receptacle base
    ctx.bezierCurveTo(
      shoulderW * 1.02 + cupSkew * 0.55,
      -h * 0.62,
      shoulderW * 0.88 + cupSkew * 0.35,
      -h * 0.14,
      0,
      4
    );
    ctx.closePath();
  };

  // Soft layered shadow separating overlapping petals (GPU/CPU-fast, no shadowBlur)
  if (layer !== 'back') {
    ctx.save();
    ctx.translate(0, 2.5);
    drawShape();
    ctx.fillStyle = 'rgba(34, 18, 28, 0.14)';
    ctx.fill();
    ctx.restore();
  }

  drawShape();
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner translucent sheen
  ctx.save();
  drawShape();
  ctx.clip();

  const sheen = ctx.createRadialGradient(
    -w * 0.2 + cupSkew * 0.3,
    -h * 0.58,
    2,
    0,
    -h * 0.48,
    h * 0.72
  );
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-w * 1.4, -h * 1.25, w * 2.8, h * 1.4);

  // Subtle silky petal veins radiating upward (delicate, never harsh)
  ctx.strokeStyle = light ? 'rgba(155, 138, 120, 0.11)' : 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 0.75;
  const veinCount = 5;
  for (let v = 0; v < veinCount; v++) {
    const f = (v / (veinCount - 1)) * 2 - 1;
    ctx.beginPath();
    ctx.moveTo(f * w * 0.06, 2);
    ctx.quadraticCurveTo(
      f * shoulderW * 0.46 + cupSkew * 0.3,
      -h * 0.5,
      f * tipW * 0.65 + cupSkew * 0.2,
      -h * 0.94
    );
    ctx.stroke();
  }

  // Soft deeper base blush inside the cup
  const baseShadow = ctx.createLinearGradient(0, 6, 0, -h * 0.38);
  baseShadow.addColorStop(0, light ? 'rgba(155, 136, 98, 0.26)' : 'rgba(42, 12, 24, 0.38)');
  baseShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = baseShadow;
  ctx.fillRect(-w * 1.2, -h * 0.42, w * 2.4, h * 0.52);
  ctx.restore();

  // Crisp subtle translucent rim highlight along upper petal edge
  drawShape();
  ctx.strokeStyle = light
    ? 'rgba(176, 162, 144, 0.34)'
    : hexAlpha('#ffffff', layer === 'front' ? 0.36 : 0.2);
  ctx.lineWidth = layer === 'front' ? 1.0 : 0.75;
  ctx.stroke();

  ctx.restore();
}

/** Draw visible tulip stamen & pistil inside the flower when blooming */
function drawTulipStamen(
  ctx: CanvasRenderingContext2D,
  bloom: number,
  color: string
): void {
  const vis = clamp((bloom - 0.16) / 0.55, 0, 1);
  if (vis <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = vis;

  // Deep interior throat shadow
  const throat = ctx.createRadialGradient(0, -10, 2, 0, -14, 22);
  throat.addColorStop(0, isLightColor(color) ? 'rgba(115, 98, 52, 0.55)' : 'rgba(28, 8, 18, 0.62)');
  throat.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = throat;
  ctx.beginPath();
  ctx.arc(0, -12, 22, 0, Math.PI * 2);
  ctx.fill();

  // 6 fine stamens with golden-amber dark-dusted anthers standing tall inside the cup
  const antherAngles = [-0.62, -0.36, -0.14, 0.14, 0.36, 0.62];
  for (let i = 0; i < antherAngles.length; i++) {
    const a = antherAngles[i] * (0.6 + vis * 0.52);
    const len = 28 + (i % 2) * 6;
    const tipX = Math.sin(a) * len * 1.05;
    const tipY = -Math.cos(a) * len - 8;

    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(tipX * 0.35, tipY * 0.52, tipX, tipY);
    ctx.strokeStyle = '#f4e59e';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Rich golden anther pod with velvety dark pollen tip
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(a * 0.85);
    const aGrad = ctx.createLinearGradient(-3, -6, 3, 6);
    aGrad.addColorStop(0, '#ffd447');
    aGrad.addColorStop(0.55, '#c98218');
    aGrad.addColorStop(1, '#362112');
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.0, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Central pale-green pistil
  ctx.beginPath();
  ctx.moveTo(-3, -2);
  ctx.lineTo(-2, -26);
  ctx.lineTo(2, -26);
  ctx.lineTo(3, -2);
  ctx.closePath();
  ctx.fillStyle = '#8cc268';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -27, 4.4, 2.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e58c';
  ctx.fill();

  ctx.restore();
}

/** Draw a complete realistic tulip head at its local position */
export function drawTulip(
  ctx: CanvasRenderingContext2D,
  tulip: Tulip,
  flowerSize: number,
  time: number,
  swayScale: number
): void {
  const localSway = Math.sin(time * 0.95 + tulip.swayPhase) * 0.018 * swayScale + tulip.recoil;
  const hx = tulip.headX + Math.sin(localSway) * 26;
  const hy = tulip.headY;
  const s = tulip.scale * flowerSize;
  const bRaw = clamp(tulip.bloom, 0, 1);
  const b = easeOutBackSoft(bRaw) * 0.96;
  const bClamped = clamp(b, 0, 1.05);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tulip.tilt + localSway);
  ctx.scale(s, s);

  const baseW = 20 + tulip.shapeSeed * 3.0;
  const baseH = 60 + (1 - tulip.shapeSeed) * 6;

  // Back center petal stands tall behind stamen
  const p0 = tulip.petals[0];
  ctx.save();
  ctx.rotate(p0.angleOffset * 0.6);
  drawTulipPetal(
    ctx,
    baseW * p0.widthFactor * (0.98 + bClamped * 0.2),
    baseH * p0.heightFactor * (1.02 + bClamped * 0.06),
    tulip.color,
    'back',
    0,
    bClamped,
    p0.attached
  );
  ctx.restore();

  // Back left & right petals unfurl wide behind stamen
  const p1 = tulip.petals[1];
  ctx.save();
  ctx.rotate(-lerp(0.08, 0.56, bClamped) + p1.angleOffset);
  drawTulipPetal(
    ctx,
    baseW * 0.94 * p1.widthFactor,
    baseH * 0.97 * p1.heightFactor,
    tulip.color,
    'back',
    -1,
    bClamped,
    p1.attached
  );
  ctx.restore();

  const p2 = tulip.petals[2];
  ctx.save();
  ctx.rotate(lerp(0.08, 0.56, bClamped) + p2.angleOffset);
  drawTulipPetal(
    ctx,
    baseW * 0.94 * p2.widthFactor,
    baseH * 0.97 * p2.heightFactor,
    tulip.color,
    'back',
    1,
    bClamped,
    p2.attached
  );
  ctx.restore();

  // Visible inner golden stamen & pistil when blooming
  drawTulipStamen(ctx, bRaw, tulip.color);

  // Outer left & right cupped petals flare wide like a sculpted tulip chalice
  const p3 = tulip.petals[3];
  ctx.save();
  ctx.rotate(-lerp(0.14, 0.82, bClamped) + p3.angleOffset);
  drawTulipPetal(
    ctx,
    baseW * 0.96 * p3.widthFactor,
    baseH * 0.92 * p3.heightFactor,
    tulip.color,
    'mid',
    -1,
    bClamped,
    p3.attached
  );
  ctx.restore();

  const p4 = tulip.petals[4];
  ctx.save();
  ctx.rotate(lerp(0.14, 0.82, bClamped) + p4.angleOffset);
  drawTulipPetal(
    ctx,
    baseW * 0.96 * p4.widthFactor,
    baseH * 0.92 * p4.heightFactor,
    tulip.color,
    'mid',
    1,
    bClamped,
    p4.attached
  );
  ctx.restore();

  // Front central cupped petal folds down clearly when bloomed so stamen shines above it
  const p5 = tulip.petals[5];
  ctx.save();
  ctx.scale(1 + bClamped * 0.24, 1 - bClamped * 0.52);
  ctx.rotate(p5.angleOffset * 0.4);
  drawTulipPetal(
    ctx,
    baseW * 1.0 * p5.widthFactor,
    baseH * 0.9 * p5.heightFactor,
    tulip.color,
    'front',
    0,
    bClamped,
    p5.attached
  );
  ctx.restore();

  // Small natural green receptacle cup where stem meets petals
  const calGrad = ctx.createLinearGradient(-9, -4, 9, 8);
  calGrad.addColorStop(0, '#3a6e3f');
  calGrad.addColorStop(0.5, '#68a662');
  calGrad.addColorStop(1, '#447946');
  ctx.fillStyle = calGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4, 7.6, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draw wrapping paper behind (pass = 'back') or in front of (pass = 'front') the stems.
 * Supports 'cone', 'flat', and 'kraft' styles with soft folds, creases, and shading.
 */
export function drawWrapping(
  ctx: CanvasRenderingContext2D,
  config: BouquetConfig,
  pass: 'back' | 'front'
): void {
  const baseColor =
    config.wrappingStyle === 'kraft' && config.wrappingColor.toLowerCase() === '#f8f6f2'
      ? '#d8b58a'
      : config.wrappingColor;

  const isLight = isLightColor(baseColor);
  const darkFold = shiftHex(baseColor, isLight ? -0.14 : -0.24);
  const deeperFold = shiftHex(baseColor, isLight ? -0.24 : -0.34);
  const lightFace = shiftHex(baseColor, 0.25);
  const lineCol = isLight ? 'rgba(130, 122, 114, 0.24)' : 'rgba(30, 24, 20, 0.24)';

  const overlayKraft = () => {
    if (config.wrappingStyle !== 'kraft') return;
    const pat = getKraftPattern(ctx);
    if (!pat) return;
    ctx.save();
    ctx.fillStyle = pat;
    ctx.fill();
    ctx.restore();
  };

  if (pass === 'back') {
    ctx.save();
    if (config.wrappingStyle === 'flat') {
      // Wide architectural flat sheet fan behind bouquet
      const bg = ctx.createLinearGradient(-190, -180, 190, 90);
      bg.addColorStop(0, lightFace);
      bg.addColorStop(0.5, baseColor);
      bg.addColorStop(1, darkFold);

      ctx.beginPath();
      ctx.moveTo(-180, -110);
      ctx.lineTo(-10, -210);
      ctx.lineTo(150, -155);
      ctx.lineTo(185, -35);
      ctx.lineTo(42, 165);
      ctx.lineTo(-42, 165);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      overlayKraft();
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      // Classic layered cone collar sheets behind blooms
      const backLeft = ctx.createLinearGradient(-165, -165, 25, 25);
      backLeft.addColorStop(0, lightFace);
      backLeft.addColorStop(0.6, baseColor);
      backLeft.addColorStop(1, darkFold);

      ctx.beginPath();
      ctx.moveTo(-170, -125);
      ctx.quadraticCurveTo(-88, -195, -6, -182);
      ctx.lineTo(16, 48);
      ctx.lineTo(-40, 56);
      ctx.closePath();
      ctx.fillStyle = backLeft;
      ctx.fill();
      overlayKraft();
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      const backRight = ctx.createLinearGradient(165, -155, -10, 40);
      backRight.addColorStop(0, shiftHex(baseColor, 0.12));
      backRight.addColorStop(0.55, baseColor);
      backRight.addColorStop(1, deeperFold);

      ctx.beginPath();
      ctx.moveTo(12, -172);
      ctx.quadraticCurveTo(106, -188, 174, -106);
      ctx.lineTo(42, 56);
      ctx.lineTo(-12, 48);
      ctx.closePath();
      ctx.fillStyle = backRight;
      ctx.fill();
      overlayKraft();
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Inner shadowed throat where stems nest
      const cavity = ctx.createLinearGradient(0, -108, 0, 12);
      cavity.addColorStop(0, 'rgba(54, 48, 44, 0.18)');
      cavity.addColorStop(1, 'rgba(54, 48, 44, 0.04)');
      ctx.fillStyle = cavity;
      ctx.beginPath();
      ctx.moveTo(-98, -72);
      ctx.quadraticCurveTo(0, -110, 98, -72);
      ctx.lineTo(28, 30);
      ctx.lineTo(-28, 30);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Front wrapping flaps covering lower stems with folds & crisp shading
  ctx.save();

  if (config.wrappingStyle === 'flat') {
    // Soft shadow behind flat sheet
    ctx.beginPath();
    ctx.moveTo(-148, -37);
    ctx.lineTo(0, -3);
    ctx.lineTo(148, -37);
    ctx.lineTo(68, 183);
    ctx.lineTo(-68, 183);
    ctx.closePath();
    ctx.fillStyle = 'rgba(42, 32, 34, 0.1)';
    ctx.fill();

    // Architectural pleated flat front sheet
    const fg = ctx.createLinearGradient(-150, -30, 150, 190);
    fg.addColorStop(0, lightFace);
    fg.addColorStop(0.45, baseColor);
    fg.addColorStop(0.75, darkFold);
    fg.addColorStop(1, deeperFold);

    ctx.beginPath();
    ctx.moveTo(-148, -42);
    ctx.lineTo(0, -8);
    ctx.lineTo(148, -42);
    ctx.lineTo(68, 178);
    ctx.lineTo(-68, 178);
    ctx.closePath();
    ctx.fillStyle = fg;
    ctx.fill();
    overlayKraft();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Pleat crease lines
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;
    for (const x of [-42, 0, 42]) {
      ctx.beginPath();
      ctx.moveTo(x * 1.9, -28);
      ctx.lineTo(x * 0.65, 176);
      ctx.stroke();
    }
  } else {
    // Left angled front fold overlapping down into cone skirt
    const leftGrad = ctx.createLinearGradient(-145, -62, 36, 172);
    leftGrad.addColorStop(0, lightFace);
    leftGrad.addColorStop(0.55, baseColor);
    leftGrad.addColorStop(1, darkFold);

    ctx.beginPath();
    ctx.moveTo(-146, -54);
    ctx.quadraticCurveTo(-56, -42, 22, 8);
    ctx.lineTo(54, 174);
    ctx.quadraticCurveTo(0, 192, -52, 172);
    ctx.closePath();
    ctx.fillStyle = leftGrad;
    ctx.fill();
    overlayKraft();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle internal highlight crease on left fold
    ctx.beginPath();
    ctx.moveTo(-104, -44);
    ctx.lineTo(-14, 168);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Soft cast shadow edge under right overlapping flap
    ctx.beginPath();
    ctx.moveTo(143, -55);
    ctx.quadraticCurveTo(51, -31, -27, 11);
    ctx.lineTo(-47, 174);
    ctx.quadraticCurveTo(6, 194, 56, 172);
    ctx.closePath();
    ctx.fillStyle = 'rgba(46, 36, 38, 0.13)';
    ctx.fill();

    const rightGrad = ctx.createLinearGradient(148, -56, -24, 178);
    rightGrad.addColorStop(0, shiftHex(baseColor, 0.1));
    rightGrad.addColorStop(0.5, baseColor);
    rightGrad.addColorStop(1, deeperFold);

    ctx.beginPath();
    ctx.moveTo(148, -58);
    ctx.quadraticCurveTo(56, -34, -22, 8);
    ctx.lineTo(-42, 172);
    ctx.quadraticCurveTo(10, 192, 60, 170);
    ctx.closePath();
    ctx.fillStyle = rightGrad;
    ctx.fill();
    overlayKraft();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp diagonal crease line highlighting cone wrap geometry
    ctx.beginPath();
    ctx.moveTo(118, -42);
    ctx.lineTo(12, 164);
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Gentle sunlit highlight sweep along right cone edge
    ctx.beginPath();
    ctx.moveTo(92, -32);
    ctx.lineTo(28, 168);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Soft waist pinch shading right under the ribbon tie
  const waist = ctx.createLinearGradient(0, -14, 0, 26);
  waist.addColorStop(0, 'rgba(38, 28, 30, 0.18)');
  waist.addColorStop(0.5, 'rgba(38, 28, 30, 0.04)');
  waist.addColorStop(1, 'rgba(38, 28, 30, 0.14)');
  ctx.fillStyle = waist;
  ctx.beginPath();
  ctx.ellipse(0, 6, 44, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Helper to draw one plump satin ribbon loop with specular sheen */
function drawBowLoop(
  ctx: CanvasRenderingContext2D,
  dir: -1 | 1,
  scaleX: number,
  scaleY: number,
  rot: number,
  color: string
): void {
  const dark = shiftHex(color, -0.3);
  const mid = color;
  const shine = shiftHex(color, 0.42);

  ctx.save();
  ctx.rotate(rot);
  ctx.scale(dir * scaleX, scaleY);

  // Lightweight offset drop shadow on wrapping
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(24, -40, 72, -32, 70, 5);
  ctx.bezierCurveTo(68, 37, 24, 37, 0, 5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(40, 18, 28, 0.16)';
  ctx.fill();

  const grad = ctx.createLinearGradient(0, -28, 58, 26);
  grad.addColorStop(0, dark);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(0.62, shine);
  grad.addColorStop(0.88, mid);
  grad.addColorStop(1, dark);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(24, -44, 72, -36, 70, 2);
  ctx.bezierCurveTo(68, 34, 24, 34, 0, 2);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner dark loop cavity for realistic folded satin depth
  const inner = ctx.createLinearGradient(14, -10, 56, 12);
  inner.addColorStop(0, shiftHex(color, -0.45));
  inner.addColorStop(1, shiftHex(color, -0.18));
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.bezierCurveTo(28, -16, 52, -12, 52, 2);
  ctx.bezierCurveTo(52, 12, 28, 12, 10, 2);
  ctx.closePath();
  ctx.fillStyle = inner;
  ctx.fill();

  // Specular satin highlight band
  ctx.beginPath();
  ctx.moveTo(18, -18);
  ctx.quadraticCurveTo(42, -26, 60, -8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

/** Draw realistic satin ribbon wrap, knot, bow loops, and fluttering notched tails */
export function drawRibbon(
  ctx: CanvasRenderingContext2D,
  config: BouquetConfig,
  time: number,
  swayScale: number
): void {
  const color = config.ribbonColor;
  const dark = shiftHex(color, -0.32);
  const light = shiftHex(color, 0.36);

  ctx.save();
  ctx.translate(0, 6);

  // Soft shadow below waist band
  ctx.beginPath();
  ctx.moveTo(-40, -7);
  ctx.quadraticCurveTo(0, -11, 40, -7);
  ctx.lineTo(38, 15);
  ctx.quadraticCurveTo(0, 19, -38, 15);
  ctx.closePath();
  ctx.fillStyle = 'rgba(34, 16, 26, 0.14)';
  ctx.fill();

  // Wrapped satin waist band hugging cone paper
  const bandGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bandGrad.addColorStop(0, dark);
  bandGrad.addColorStop(0.28, color);
  bandGrad.addColorStop(0.5, light);
  bandGrad.addColorStop(0.75, color);
  bandGrad.addColorStop(1, dark);

  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.quadraticCurveTo(0, -14, 40, -10);
  ctx.lineTo(38, 12);
  ctx.quadraticCurveTo(0, 16, -38, 12);
  ctx.closePath();
  ctx.fillStyle = bandGrad;
  ctx.fill();

  // Two trailing notched ribbon tails gently swaying in breeze
  const breeze = Math.sin(time * 1.45) * 6.5 * swayScale;
  const tailLen = config.bowStyle === 'simple' ? 76 : 112;

  const drawTail = (side: -1 | 1, spread: number, waveOffset: number) => {
    const endX = side * spread + breeze * (side === -1 ? 0.85 : 1.15);
    const endY = tailLen + (side === -1 ? 6 : 0);
    const c1x = side * (spread * 0.28) + waveOffset;
    const c1y = tailLen * 0.4;
    const halfW = 10.5;

    const tg = ctx.createLinearGradient(0, 4, endX, endY);
    tg.addColorStop(0, dark);
    tg.addColorStop(0.32, color);
    tg.addColorStop(0.58, light);
    tg.addColorStop(1, shiftHex(color, -0.15));

    ctx.save();
    // Tail cast shadow
    ctx.beginPath();
    ctx.moveTo(side * 4 - halfW * 0.5, 7);
    ctx.quadraticCurveTo(c1x - halfW * 0.65, c1y + 3, endX - halfW, endY + 3);
    ctx.lineTo(endX, endY - 9);
    ctx.lineTo(endX + halfW, endY + 3);
    ctx.quadraticCurveTo(c1x + halfW * 0.65, c1y + 3, side * 4 + halfW * 0.5, 7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(34, 16, 26, 0.14)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(side * 4 - halfW * 0.5, 4);
    ctx.quadraticCurveTo(c1x - halfW * 0.65, c1y, endX - halfW, endY);
    // Notched ribbon tail tip
    ctx.lineTo(endX, endY - 12);
    ctx.lineTo(endX + halfW, endY);
    ctx.quadraticCurveTo(c1x + halfW * 0.65, c1y, side * 4 + halfW * 0.5, 4);
    ctx.closePath();
    ctx.fillStyle = tg;
    ctx.fill();

    // Subtle sheen down tail center
    ctx.beginPath();
    ctx.moveTo(side * 4, 8);
    ctx.quadraticCurveTo(c1x, c1y, endX - side * 1.5, endY - 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  };

  drawTail(-1, config.bowStyle === 'simple' ? 28 : 42, breeze * 0.35);
  drawTail(1, config.bowStyle === 'simple' ? 32 : 48, breeze * 0.55);

  // Bow loops by selected style
  if (config.bowStyle === 'classic') {
    drawBowLoop(ctx, -1, 1.0, 0.98, -0.12, color);
    drawBowLoop(ctx, 1, 1.0, 0.98, 0.12, color);
  } else if (config.bowStyle === 'double') {
    drawBowLoop(ctx, -1, 1.15, 1.02, -0.34, shiftHex(color, -0.06));
    drawBowLoop(ctx, 1, 1.15, 1.02, 0.34, shiftHex(color, -0.06));
    drawBowLoop(ctx, -1, 0.88, 0.84, 0.16, shiftHex(color, 0.08));
    drawBowLoop(ctx, 1, 0.88, 0.84, -0.16, shiftHex(color, 0.08));
  } else {
    // Simple minimalist knot has neat compact side folds
    drawBowLoop(ctx, -1, 0.42, 0.58, -0.06, color);
    drawBowLoop(ctx, 1, 0.42, 0.58, 0.06, color);
  }

  // Central plump wrapped knot with subtle shadow
  ctx.fillStyle = 'rgba(34, 16, 26, 0.2)';
  ctx.beginPath();
  ctx.roundRect(-13, -9, 26, 24, 9);
  ctx.fill();

  const knotGrad = ctx.createLinearGradient(-12, -13, 12, 13);
  knotGrad.addColorStop(0, light);
  knotGrad.addColorStop(0.5, color);
  knotGrad.addColorStop(1, dark);

  ctx.fillStyle = knotGrad;
  ctx.beginPath();
  ctx.roundRect(-13, -12, 26, 24, 9);
  ctx.fill();

  // Knot specular highlight
  ctx.beginPath();
  ctx.roundRect(-7, -8, 14, 5, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.fill();

  ctx.restore();
}

/** Palette config for detailed realistic butterfly species */
function getButterflyPalette(style: Butterfly['style']) {
  switch (style) {
    case 'morpho':
      return {
        outer: '#0e3c78',
        mid: '#1ca0ff',
        inner: '#6ce2ff',
        border: '#0c1626',
        vein: '#0b2242',
        spot: '#eef9ff',
        body: '#101824',
      };
    case 'swallowtail':
      return {
        outer: '#c98e1a',
        mid: '#f4c842',
        inner: '#ffea8e',
        border: '#201b16',
        vein: '#2e2519',
        spot: '#6ca4ef',
        body: '#1f1b16',
      };
    case 'rose':
      return {
        outer: '#be4670',
        mid: '#ef7ca2',
        inner: '#ffc4d6',
        border: '#421e2b',
        vein: '#6a2d44',
        spot: '#fff5f8',
        body: '#2d1820',
      };
    case 'lavender':
      return {
        outer: '#6845a8',
        mid: '#a682e8',
        inner: '#ded0ff',
        border: '#261a3f',
        vein: '#472f75',
        spot: '#f8f5ff',
        body: '#1e162e',
      };
    case 'monarch':
    default:
      return {
        outer: '#d4490d',
        mid: '#f5841f',
        inner: '#ffb94d',
        border: '#191412',
        vein: '#1c1512',
        spot: '#ffffff',
        body: '#171312',
      };
  }
}

/** Draw one detailed side (forewing + hindwing) of the butterfly with veins and marginal spots */
function drawButterflyWingSide(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  flapScaleX: number,
  pal: ReturnType<typeof getButterflyPalette>,
  style: Butterfly['style']
): void {
  ctx.save();
  ctx.scale(side * flapScaleX, 1);

  // Subtle wing shadow perspective tint when folding closed
  const wingTiltShade = clamp(1 - flapScaleX, 0, 0.25);

  // Forewing silhouette
  const drawFore = () => {
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.bezierCurveTo(10, -24, 34, -30, 38, -14);
    ctx.bezierCurveTo(40, -3, 28, 7, 2, 4);
    ctx.closePath();
  };

  const fg = ctx.createRadialGradient(8, -6, 3, 22, -12, 34);
  fg.addColorStop(0, pal.inner);
  fg.addColorStop(0.55, pal.mid);
  fg.addColorStop(1, pal.outer);

  drawFore();
  ctx.fillStyle = fg;
  ctx.fill();

  // Thick velvety scalloped dark border
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Detailed wing veins inside forewing
  ctx.save();
  drawFore();
  ctx.clip();
  ctx.strokeStyle = pal.vein;
  ctx.lineWidth = 1.25;
  const fVeins: Array<[number, number, number, number]> = [
    [2, -2, 36, -15],
    [2, -1, 32, -22],
    [2, 0, 35, -7],
    [2, 2, 28, 1],
    [13, -12, 26, -24],
    [16, -6, 33, -11],
  ];
  for (const [x1, y1, x2, y2] of fVeins) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 - 2, x2, y2);
    ctx.stroke();
  }

  // Iridescent sheen highlight for Blue Morpho / bright species
  if (style === 'morpho') {
    const sheen = ctx.createLinearGradient(0, -24, 34, 4);
    sheen.addColorStop(0, 'rgba(200, 248, 255, 0.52)');
    sheen.addColorStop(0.5, 'rgba(60, 180, 255, 0.14)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, -32, 42, 38);
  }
  ctx.restore();

  // Crisp double-row white marginal spots along forewing border
  const foreSpots: Array<[number, number, number]> = [
    [35.2, -14.5, 1.35],
    [33.8, -19.2, 1.2],
    [29.5, -22.2, 1.05],
    [34.4, -9.2, 1.25],
    [31.5, -4.5, 1.1],
    [27.2, -0.8, 0.95],
  ];
  ctx.fillStyle = pal.spot;
  for (const [sx, sy, sr] of foreSpots) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hindwing silhouette (gracefully scalloped)
  const drawHind = () => {
    ctx.beginPath();
    ctx.moveTo(1, 2);
    ctx.bezierCurveTo(22, 2, 30, 12, 24, 24);
    ctx.bezierCurveTo(18, 32, 6, 30, 1, 16);
    ctx.closePath();
  };

  const hg = ctx.createRadialGradient(6, 10, 2, 16, 18, 22);
  hg.addColorStop(0, pal.inner);
  hg.addColorStop(0.6, pal.mid);
  hg.addColorStop(1, pal.outer);

  drawHind();
  ctx.fillStyle = hg;
  ctx.fill();

  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Hindwing delicate veins
  ctx.save();
  drawHind();
  ctx.clip();
  ctx.strokeStyle = pal.vein;
  ctx.lineWidth = 1.1;
  for (const [tx, ty] of [
    [24, 12],
    [23, 20],
    [16, 26],
    [9, 27],
  ]) {
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  ctx.restore();

  // Hindwing border spots
  const hindSpots: Array<[number, number]> = [
    [24.5, 14.5],
    [22.5, 20.5],
    [18.2, 25],
    [12.5, 26.8],
  ];
  ctx.fillStyle = pal.spot;
  for (const [sx, sy] of hindSpots) {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slight darkening overlay when wings fold upright for 3D depth
  if (wingTiltShade > 0.02) {
    drawFore();
    ctx.fillStyle = `rgba(12, 10, 16, ${(wingTiltShade * 0.6).toFixed(3)})`;
    ctx.fill();
    drawHind();
    ctx.fillStyle = `rgba(12, 10, 16, ${(wingTiltShade * 0.6).toFixed(3)})`;
    ctx.fill();
  }

  ctx.restore();
}

/** Draw a complete realistic animated butterfly with body, bobbing, antennae, and shadow */
export function drawButterfly(
  ctx: CanvasRenderingContext2D,
  b: Butterfly,
  time: number
): void {
  const pal = getButterflyPalette(b.style);
  const bob = Math.sin(b.bobPhase) * (b.mode === 'landed' ? 0.5 : 2.2);

  // Asymmetric left/right wing flap for lifelike perspective
  const leftFlap = clamp(
    0.26 + 0.74 * (0.5 + 0.5 * Math.sin(b.flapPhase)) * b.wingSpread,
    0.24,
    1
  );
  const rightFlap = clamp(
    0.26 + 0.74 * (0.5 + 0.5 * Math.sin(b.flapPhase + b.asymmetry)) * b.wingSpread,
    0.24,
    1
  );

  ctx.save();
  ctx.translate(b.x, b.y + bob);

  // Soft cast shadow beneath butterfly
  ctx.save();
  const shadowOffset = b.mode === 'landed' ? 5 : 18;
  ctx.translate(shadowOffset * 0.6, shadowOffset);
  ctx.rotate(b.angle + Math.PI * 0.5);
  ctx.scale(b.scale * 0.72, b.scale * 0.55);
  ctx.fillStyle = b.mode === 'landed' ? 'rgba(20, 12, 18, 0.22)' : 'rgba(20, 12, 18, 0.1)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26 * Math.max(leftFlap, rightFlap), 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(b.angle + Math.PI * 0.5);
  ctx.scale(b.scale, b.scale);

  // Left and right wings
  drawButterflyWingSide(ctx, -1, leftFlap, pal, b.style);
  drawButterflyWingSide(ctx, 1, rightFlap, pal, b.style);

  // Segmented slender dark body (abdomen + thorax + head)
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(0, 9, 2.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, -1, 3.1, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -8, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Subtle white thorax dots for realistic species detail
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(-1.1, -2.5, 0.65, 0, Math.PI * 2);
  ctx.arc(1.1, -2.5, 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Flexing delicate clubbed antennae
  const antFlex = Math.sin(time * 4.2 + b.antennaPhase) * 2.2;
  ctx.strokeStyle = pal.body;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * 1, -9.5);
    ctx.quadraticCurveTo(dir * 6, -16, dir * (9 + antFlex * 0.3), -20 + antFlex * 0.25);
    ctx.stroke();

    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.arc(dir * (9 + antFlex * 0.3), -20 + antFlex * 0.25, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Draw a 4-point crisp sparkling glint */
function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  const s = size;
  const i = s * 0.28;
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(i, -i, s, 0);
  ctx.quadraticCurveTo(i, i, 0, s);
  ctx.quadraticCurveTo(-i, i, -s, 0);
  ctx.quadraticCurveTo(-i, -i, 0, -s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw glow rings, sparkles, pollen puffs, and fluttering detached falling petals */
export function drawEffects(
  ctx: CanvasRenderingContext2D,
  rings: GlowRing[],
  particles: SparkleParticle[],
  fallingPetals: FallingPetal[]
): void {
  // Expanding click glow rings
  for (const ring of rings) {
    ctx.save();
    ctx.strokeStyle = hexAlpha(ring.color, ring.alpha * 0.65);
    ctx.lineWidth = Math.max(1, 3.5 * ring.alpha);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexAlpha('#ffffff', ring.alpha * 0.5);
    ctx.lineWidth = Math.max(0.5, 1.4 * ring.alpha);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Detached fluttering spinning falling petals
  for (const p of fallingPetals) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const flipX = Math.cos(p.flutterPhase) * p.scaleX;
    ctx.scale(Math.max(0.18, Math.abs(flipX)) * Math.sign(flipX || 1), p.scaleY);
    ctx.globalAlpha = clamp(p.alpha, 0, 1);

    const g = ctx.createLinearGradient(0, 10, 0, -24);
    g.addColorStop(0, mixHex(p.color, '#3a1a28', 0.25));
    g.addColorStop(0.5, p.color);
    g.addColorStop(1, shiftHex(p.color, 0.36));

    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-13, 2, -16, -16, -6, -24);
    ctx.quadraticCurveTo(0, -28, 6, -24);
    ctx.bezierCurveTo(16, -16, 13, 2, 0, 10);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // Sparkles & golden pollen puff
  for (const pt of particles) {
    if (pt.kind === 'sparkle') {
      drawSparkleStar(ctx, pt.x, pt.y, pt.size, pt.color, pt.alpha);
    } else {
      ctx.save();
      ctx.globalAlpha = clamp(pt.alpha, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
