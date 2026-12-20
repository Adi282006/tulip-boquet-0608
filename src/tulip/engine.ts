import {
  AmbientMote,
  BouquetConfig,
  Butterfly,
  FallingPetal,
  GlowRing,
  Leaf,
  SparkleParticle,
  Tulip,
} from './types';
import {
  buildBouquetLeaves,
  buildBouquetTulips,
  clamp,
  findTulipAtPoint,
  getTulipWorldPos,
  lerp,
} from './geometry';
import {
  drawBackground,
  drawButterfly,
  drawEffects,
  drawRibbon,
  drawShadow,
  drawStemsAndLeaves,
  drawTulip,
  drawWrapping,
} from './renderer';

export interface EngineCallbacks {
  onBloomStateChange?: (state: 'closed' | 'blooming' | 'open' | 'closing') => void;
  onFlowerClick?: (tulipIndex: number) => void;
}

export class TulipBouquetEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: BouquetConfig;
  private callbacks: EngineCallbacks;

  private tulips: Tulip[] = [];
  private leaves: Leaf[] = [];
  private butterflies: Butterfly[] = [];
  private fallingPetals: FallingPetal[] = [];
  private particles: SparkleParticle[] = [];
  private rings: GlowRing[] = [];
  private motes: AmbientMote[] = [];

  private width = 800;
  private height = 500;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private reducedMotion = false;

  private bloomState: 'closed' | 'blooming' | 'open' | 'closing' = 'closed';
  private originX = 400;
  private originY = 300;
  private bouquetScale = 1;
  private hoveredTulipId: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    initialConfig: BouquetConfig,
    callbacks: EngineCallbacks = {}
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.config = { ...initialConfig, tulipColors: [...initialConfig.tulipColors] };
    this.callbacks = callbacks;

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener?.('change', this.handleReducedMotion);
    }

    this.tulips = buildBouquetTulips(this.config);
    this.leaves = buildBouquetLeaves(this.config.tulipCount);
    this.syncButterflies();
    this.resize();
    this.seedAmbientMotes();

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private handleReducedMotion = (e: MediaQueryListEvent) => {
    this.reducedMotion = e.matches;
  };

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    if (typeof window !== 'undefined' && window.matchMedia) {
      window.matchMedia('(prefers-reduced-motion: reduce)').removeEventListener?.(
        'change',
        this.handleReducedMotion
      );
    }
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    this.width = Math.max(240, rect?.width ?? window.innerWidth);
    this.height = Math.max(200, rect?.height ?? window.innerHeight * 0.65);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Compute balanced bouquet framing leaving room for the Bloom button underneath
    const availH = this.height - 62;
    const scaleByH = availH / 465;
    const scaleByW = (this.width * 0.86) / 420;
    this.bouquetScale = clamp(Math.min(scaleByH, scaleByW), 0.48, 1.24);
    this.originX = this.width * 0.5;
    // Center bouquet vertically with tall tulips extending upward and cone tail resting cleanly above button
    this.originY = this.height * 0.54 + 8 * this.bouquetScale;
  }

  public updateConfig(next: BouquetConfig): void {
    const countChanged = next.tulipCount !== this.config.tulipCount;
    const butterChanged =
      next.butterflyCount !== this.config.butterflyCount ||
      next.butterflyStyle !== this.config.butterflyStyle;

    this.config = { ...next, tulipColors: [...next.tulipColors] };

    if (countChanged) {
      this.tulips = buildBouquetTulips(this.config, this.tulips);
      this.leaves = buildBouquetLeaves(this.config.tulipCount);
      // Match new tulips to current bloom state
      for (const t of this.tulips) {
        t.targetBloom = this.bloomState === 'open' || this.bloomState === 'blooming' ? 1 : 0;
        if (this.bloomState === 'open') t.bloom = 1;
      }
    } else {
      // Smoothly propagate updated per-tulip colors in index order
      for (const t of this.tulips) {
        t.color = this.config.tulipColors[t.index] ?? t.color;
      }
    }

    if (butterChanged) {
      this.syncButterflies();
    }
  }

  public triggerBloom(): void {
    if (this.bloomState === 'closed' || this.bloomState === 'closing') {
      this.bloomState = 'blooming';
      // Stagger flowers one by one from center outward for graceful unfolding
      const ordered = [...this.tulips].sort(
        (a, b) => Math.abs(a.slot) - Math.abs(b.slot) || a.depth - b.depth
      );
      ordered.forEach((t, orderIdx) => {
        t.targetBloom = 1;
        t.bloomDelay = orderIdx * (0.48 / this.config.bloomSpeed);
        t.didSparkle = false;
      });
      // Butterflies circle the bouquet excitedly during blooming!
      this.butterflies.forEach((b, i) => {
        b.mode = 'circle';
        b.stateTimer = 3.2 + ordered.length * 0.42;
        b.circleAngle = (i / Math.max(1, this.butterflies.length)) * Math.PI * 2;
        b.circleRadius = (165 + i * 24) * this.bouquetScale;
      });
      this.callbacks.onBloomStateChange?.('blooming');
    } else {
      this.bloomState = 'closing';
      const ordered = [...this.tulips].sort(
        (a, b) => Math.abs(b.slot) - Math.abs(a.slot)
      );
      ordered.forEach((t, orderIdx) => {
        t.targetBloom = 0;
        t.bloomDelay = orderIdx * (0.28 / this.config.bloomSpeed);
      });
      this.callbacks.onBloomStateChange?.('closing');
    }
  }

  /** Programmatic screenshot export of the current canvas */
  public exportPng(): string {
    return this.canvas.toDataURL('image/png');
  }

  /** Expose key internal counts for verification */
  public getStateSummary() {
    return {
      bloomState: this.bloomState,
      tulipCount: this.tulips.length,
      butterflyCount: this.butterflies.length,
      fallingPetals: this.fallingPetals.length,
      avgBloom:
        this.tulips.reduce((sum, t) => sum + t.bloom, 0) / Math.max(1, this.tulips.length),
    };
  }

  private seedAmbientMotes(): void {
    this.motes = [];
    const count = 26;
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.8 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 14,
        vy: -(4 + Math.random() * 10),
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.5,
        hue: Math.random() * 40,
      });
    }
  }

  private syncButterflies(): void {
    const desired = clamp(Math.round(this.config.butterflyCount), 1, 5);
    while (this.butterflies.length < desired) {
      const id = this.butterflies.length;
      const startX = this.width * (0.22 + (id * 0.19) % 0.56);
      const startY = this.height * (0.18 + (id * 0.15) % 0.34);
      this.butterflies.push({
        id,
        x: startX,
        y: startY,
        vx: 30,
        vy: -10,
        angle: -0.2,
        targetX: this.width * 0.5 + (Math.random() - 0.5) * 260,
        targetY: this.height * 0.28 + (Math.random() - 0.5) * 120,
        flapPhase: Math.random() * Math.PI * 2,
        asymmetry: 0.14 + Math.random() * 0.14,
        flapRate: 8.6 + Math.random() * 2.2,
        scale: 0.88 + Math.random() * 0.24,
        mode: 'roam',
        targetTulipId: null,
        stateTimer: 1.8 + Math.random() * 2.4,
        circleAngle: Math.random() * Math.PI * 2,
        circleRadius: 155 + Math.random() * 48,
        bobPhase: Math.random() * Math.PI * 2,
        antennaPhase: Math.random() * Math.PI * 2,
        wingSpread: 1,
        style: this.config.butterflyStyle,
      });
    }
    if (this.butterflies.length > desired) {
      this.butterflies.length = desired;
    }
    for (const b of this.butterflies) {
      b.style = this.config.butterflyStyle;
    }
  }

  private getSwayAngle(): number {
    if (this.reducedMotion) return 0;
    return Math.sin(this.time * 0.65) * 0.024 + Math.sin(this.time * 1.13) * 0.008;
  }

  private getPointerCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private handlePointerMove = (e: PointerEvent) => {
    const { x, y } = this.getPointerCoords(e);
    const hit = findTulipAtPoint(
      x,
      y,
      this.tulips,
      this.originX,
      this.originY,
      this.bouquetScale,
      this.config.flowerSize,
      this.getSwayAngle(),
      this.time
    );
    this.hoveredTulipId = hit?.id ?? null;
    this.canvas.style.cursor = hit ? 'pointer' : 'default';
  };

  private handlePointerLeave = () => {
    this.hoveredTulipId = null;
    this.canvas.style.cursor = 'default';
  };

  private handlePointerDown = (e: PointerEvent) => {
    const { x, y } = this.getPointerCoords(e);
    const sway = this.getSwayAngle();
    const hit = findTulipAtPoint(
      x,
      y,
      this.tulips,
      this.originX,
      this.originY,
      this.bouquetScale,
      this.config.flowerSize,
      sway,
      this.time
    );

    if (!hit) return;

    this.triggerFlowerClickEffect(hit, x, y);
    this.callbacks.onFlowerClick?.(hit.index);
  };

  private triggerFlowerClickEffect(tulip: Tulip, clickX: number, clickY: number): void {
    // Gentle spring recoil impulse on the tapped tulip
    tulip.recoilVel += (clickX < this.originX ? -1 : 1) * 0.85;

    // Soft glow ring rippling outward
    this.rings.push({
      x: clickX,
      y: clickY,
      radius: 10,
      maxRadius: 68 * this.bouquetScale,
      color: tulip.color,
      alpha: 0.9,
      life: 0,
      maxLife: 0.85,
    });

    // Sparkles & golden pollen puff around click point
    if (this.config.sparkles) {
      this.spawnSparkles(clickX, clickY, tulip.color, 10, 'sparkle');
    }
    this.spawnSparkles(clickX, clickY, '#f6cf55', 11, 'pollen');

    // Detached fluttering falling petals that later regrow smoothly
    if (this.config.petalFall) {
      const candidates = [5, 4, 3, 2, 1].filter((idx) => tulip.petals[idx].attached > 0.6);
      const detachCount = Math.min(candidates.length, 2);
      for (let i = 0; i < detachCount; i++) {
        const pIdx = candidates[i];
        tulip.petals[pIdx].attached = 0;
        tulip.petals[pIdx].regrowTimer = 3.2 + Math.random() * 1.1;

        this.fallingPetals.push({
          x: clickX + (Math.random() - 0.5) * 20,
          y: clickY + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 65,
          vy: -35 - Math.random() * 45,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 4.2,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterFreq: 3.2 + Math.random() * 2.2,
          scaleX: 0.85 + Math.random() * 0.35,
          scaleY: 0.85 + Math.random() * 0.35,
          color: tulip.color,
          alpha: 0.96,
          life: 0,
          maxLife: 3.6 + Math.random() * 1.3,
        });
      }
    }

    // Nearest roaming butterfly flies eagerly toward the clicked flower!
    if (this.butterflies.length > 0) {
      const b = this.butterflies[Math.floor(Math.random() * this.butterflies.length)];
      b.mode = 'approach';
      b.targetTulipId = tulip.id;
      b.stateTimer = 3.5;
    }
  }

  private spawnSparkles(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: 'sparkle' | 'pollen'
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'sparkle' ? 35 + Math.random() * 90 : 18 + Math.random() * 58;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'pollen' ? 18 : 26),
        size: kind === 'sparkle' ? 4 + Math.random() * 5.5 : 1.5 + Math.random() * 2.2,
        color: kind === 'sparkle' ? (i % 2 === 0 ? '#fff9d6' : color) : '#f6cf55',
        alpha: 1,
        life: 0,
        maxLife: kind === 'sparkle' ? 0.65 + Math.random() * 0.45 : 0.9 + Math.random() * 0.7,
        kind,
      });
    }
  }

  private loop = (ts: number) => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clamp(rawDt, 0.001, 0.05);

    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const motionFactor = this.reducedMotion ? 0.25 : 1;
    this.time += dt * motionFactor;
    const swayAngle = this.getSwayAngle();

    // Update ambient floating light motes / fireflies
    for (const m of this.motes) {
      m.x += m.vx * dt * motionFactor;
      m.y += m.vy * dt * motionFactor;
      m.x += Math.sin(this.time * 0.8 + m.phase) * 8 * dt * motionFactor;
      if (m.y < -20) {
        m.y = this.height + 20;
        m.x = Math.random() * this.width;
      }
      if (m.x < -20) m.x = this.width + 20;
      if (m.x > this.width + 20) m.x = -20;
    }

    // Update tulip staggered bloom, petal regrowth, and spring recoil
    let allOpen = true;
    let allClosed = true;
    for (const t of this.tulips) {
      if (t.bloomDelay > 0) {
        t.bloomDelay -= dt;
      } else {
        const rate = 1.05 * this.config.bloomSpeed;
        if (Math.abs(t.bloom - t.targetBloom) > 0.004) {
          const dir = t.targetBloom > t.bloom ? 1 : -1;
          t.bloom = clamp(t.bloom + dir * rate * dt, 0, 1);

          // Tiny sparkle burst at moment flower begins unfurling
          if (dir > 0 && t.bloom > 0.36 && !t.didSparkle && this.config.sparkles) {
            t.didSparkle = true;
            const pos = getTulipWorldPos(
              t,
              this.originX,
              this.originY,
              this.bouquetScale,
              swayAngle,
              this.time
            );
            this.spawnSparkles(pos.x, pos.y - 16 * this.bouquetScale, t.color, 9, 'sparkle');
          }
        }
      }

      if (t.bloom < 0.99) allOpen = false;
      if (t.bloom > 0.01) allClosed = false;

      // Damped harmonic spring for tap recoil
      const springForce = -t.recoil * 42 - t.recoilVel * 7.5;
      t.recoilVel += springForce * dt;
      t.recoil += t.recoilVel * dt;

      // Regrow detached petals smoothly after delay
      for (const p of t.petals) {
        if (p.attached < 1) {
          if (p.regrowTimer > 0) {
            p.regrowTimer -= dt;
          } else {
            p.attached = clamp(p.attached + dt * 0.85, 0, 1);
          }
        }
      }
    }

    if (this.bloomState === 'blooming' && allOpen) {
      this.bloomState = 'open';
      this.callbacks.onBloomStateChange?.('open');
    } else if (this.bloomState === 'closing' && allClosed) {
      this.bloomState = 'closed';
      this.callbacks.onBloomStateChange?.('closed');
    }

    // Update butterflies (smooth curved steering, excited circling, flower landing)
    this.updateButterflies(dt * motionFactor, swayAngle);

    // Update falling petals with flutter & slow air drag
    for (let i = this.fallingPetals.length - 1; i >= 0; i--) {
      const p = this.fallingPetals[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fallingPetals.splice(i, 1);
        continue;
      }
      p.flutterPhase += dt * p.flutterFreq;
      p.vx += Math.sin(p.flutterPhase * 1.1) * 58 * dt;
      p.vy += 46 * dt; // gentle gravity
      p.vx *= 0.985;
      p.vy = Math.min(p.vy, 76);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt * Math.cos(p.flutterPhase * 0.7);
      const fadeStart = p.maxLife * 0.62;
      p.alpha = p.life > fadeStart ? 1 - (p.life - fadeStart) / (p.maxLife - fadeStart) : 0.96;
    }

    // Update sparkles & pollen puffs
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vx *= 0.95;
      pt.vy += (pt.kind === 'pollen' ? 14 : -8) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.alpha = 1 - pt.life / pt.maxLife;
    }

    // Update expanding glow rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      r.radius = lerp(10, r.maxRadius, 1 - Math.pow(1 - p, 3));
      r.alpha = 1 - p;
    }
  }

  private updateButterflies(dt: number, swayAngle: number): void {
    const speed = this.config.butterflySpeed;

    for (const b of this.butterflies) {
      b.stateTimer -= dt;
      b.bobPhase += dt * (b.mode === 'landed' ? 1.2 : 5.2 * speed);

      if (b.mode === 'landed') {
        const flower = this.tulips.find((t) => t.id === b.targetTulipId) ?? this.tulips[0];
        if (flower) {
          const pos = getTulipWorldPos(
            flower,
            this.originX,
            this.originY,
            this.bouquetScale,
            swayAngle,
            this.time
          );
          b.x = lerp(b.x, pos.x, clamp(dt * 8, 0, 1));
          b.y = lerp(b.y, pos.y - 22 * this.bouquetScale, clamp(dt * 8, 0, 1));
          b.angle = lerp(b.angle, flower.tilt - Math.PI * 0.5, clamp(dt * 4, 0, 1));
        }
        // Slow dreamy wing breathing while resting on a petal
        b.flapPhase += dt * 1.9;
        b.wingSpread = lerp(b.wingSpread, 0.78, dt * 3);

        if (b.stateTimer <= 0) {
          b.mode = 'roam';
          b.targetTulipId = null;
          b.stateTimer = 3.5 + Math.random() * 2.5;
          b.targetX = this.width * (0.14 + Math.random() * 0.72);
          b.targetY = this.height * (0.12 + Math.random() * 0.42);
        }
        continue;
      }

      // Active flying wing rhythm
      b.flapPhase += dt * b.flapRate * speed;
      b.wingSpread = lerp(b.wingSpread, 1, dt * 5);

      if (b.mode === 'circle') {
        b.circleAngle += dt * (1.75 * speed);
        b.targetX = this.originX + Math.cos(b.circleAngle) * b.circleRadius;
        b.targetY =
          this.originY -
          165 * this.bouquetScale +
          Math.sin(b.circleAngle * 1.15) * (72 * this.bouquetScale);

        if (b.stateTimer <= 0) {
          b.mode = 'roam';
          b.stateTimer = 3 + Math.random() * 2;
        }
      } else if (b.mode === 'approach') {
        const flower = this.tulips.find((t) => t.id === b.targetTulipId);
        if (flower) {
          const pos = getTulipWorldPos(
            flower,
            this.originX,
            this.originY,
            this.bouquetScale,
            swayAngle,
            this.time
          );
          b.targetX = pos.x;
          b.targetY = pos.y - 22 * this.bouquetScale;
          const dist = Math.hypot(b.targetX - b.x, b.targetY - b.y);
          if (dist < 18) {
            b.mode = 'landed';
            b.stateTimer = 2.2 + Math.random() * 1.1; // rest 2 to 3 seconds
            continue;
          }
        } else {
          b.mode = 'roam';
        }
      } else {
        // Organic curved roaming around the bouquet
        const dist = Math.hypot(b.targetX - b.x, b.targetY - b.y);
        if (dist < 36 || b.stateTimer <= 0) {
          // Occasionally decide to land on a random tulip!
          if (this.tulips.length > 0 && Math.random() < 0.32) {
            const pick = this.tulips[Math.floor(Math.random() * this.tulips.length)];
            b.mode = 'approach';
            b.targetTulipId = pick.id;
            b.stateTimer = 4.2;
          } else {
            b.targetX = this.originX + (Math.random() - 0.5) * Math.min(this.width * 0.78, 520);
            b.targetY =
              this.originY - 90 * this.bouquetScale + (Math.random() - 0.65) * Math.min(this.height * 0.6, 260);
            b.targetY = clamp(b.targetY, 34, this.height - 86);
            b.stateTimer = 2.8 + Math.random() * 2.2;
          }
        }
      }

      // Smooth steering vector toward target with subtle meandering noise
      const dx = b.targetX - b.x;
      const dy = b.targetY - b.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredSpeed = (b.mode === 'circle' ? 168 : 112) * speed;
      const wanderX = Math.cos(this.time * 2.1 + b.id * 3.7) * 28;
      const wanderY = Math.sin(this.time * 2.7 + b.id * 5.1) * 24;

      const dvx = (dx / dist) * desiredSpeed + wanderX;
      const dvy = (dy / dist) * desiredSpeed + wanderY;

      b.vx = lerp(b.vx, dvx, clamp(dt * 3.2, 0, 1));
      b.vy = lerp(b.vy, dvy, clamp(dt * 3.2, 0, 1));
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Softly orient butterfly body along velocity heading
      const targetAngle = Math.atan2(b.vy, b.vx);
      let diff = targetAngle - b.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.angle += diff * clamp(dt * 5.2, 0, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const swayAngle = this.getSwayAngle();
    const swayScale = this.reducedMotion ? 0 : 1;

    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Atmospheric background & floating particles / fireflies
    drawBackground(ctx, this.width, this.height, this.config.theme, this.motes, this.time);

    // 2. Ground shadow beneath bouquet
    drawShadow(ctx, this.originX, this.originY, this.bouquetScale, swayAngle, this.config.theme);

    // 3. Gently swaying bouquet group
    ctx.save();
    ctx.translate(this.originX, this.originY);
    ctx.rotate(swayAngle);
    ctx.scale(this.bouquetScale, this.bouquetScale);

    // Back wrapping paper sheet
    drawWrapping(ctx, this.config, 'back');

    // Stems & curved green leaves
    drawStemsAndLeaves(ctx, this.tulips, this.leaves, this.time, swayScale);

    // Individual layered tulips sorted back-to-front
    for (const tulip of this.tulips) {
      drawTulip(
        ctx,
        tulip,
        this.config.flowerSize * (this.hoveredTulipId === tulip.id ? 1.04 : 1),
        this.time,
        swayScale
      );
    }

    // Front folded wrapping paper covering lower stems
    drawWrapping(ctx, this.config, 'front');

    // Satin ribbon bow with highlights, knot, and fluttering tails
    drawRibbon(ctx, this.config, this.time, swayScale);

    ctx.restore();

    // 4. Interactive glow rings, sparkles, pollen puffs & falling petals
    drawEffects(ctx, this.rings, this.particles, this.fallingPetals);

    // 5. Realistic roaming butterflies layered gracefully over bouquet
    for (const b of this.butterflies) {
      drawButterfly(ctx, b, this.time);
    }
  }
}
