import React, { useEffect, useRef } from 'react';
import { GameType } from '../types/lottery';
import { padNum } from '../engine/lotteryEngine';

export type MachinePhase = 'IDLE' | 'SPINNING' | 'DISPENSING' | 'CELEBRATE';

interface PixelMachineCanvasProps {
  game: GameType;
  phase: MachinePhase;
  revealedBall: { num: number; isSpecial: boolean } | null;
  onLeverClick?: () => void;
  compact?: boolean;
}

interface TumblerBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  shade: string;
  isRed: boolean;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const LOGICAL_W = 240;
const LOGICAL_H = 186;
const GLOBE_CX = 114;
const GLOBE_CY = 82;
const GLOBE_R = 45;

const BALL_PALETTES = [
  { color: '#FFD166', shade: '#E09F3E', isRed: false },
  { color: '#FFF3C4', shade: '#E6C775', isRed: false },
  { color: '#FFB76B', shade: '#D98236', isRed: false },
  { color: '#A8E6CF', shade: '#6BC4A6', isRed: false },
  { color: '#FFE082', shade: '#DCA32B', isRed: false },
];
const RED_BALL = { color: '#F06455', shade: '#BA3A2E', isRed: true };

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pxCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.fillStyle = color;
  const r2 = r * r;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    ctx.fillRect(x0 - span, y0 + dy, span * 2 + 1, 1);
  }
}

function pxCircleOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  thickness: number,
  color: string
) {
  ctx.fillStyle = color;
  const outer2 = r * r;
  const inner = Math.max(0, r - thickness);
  const inner2 = inner * inner;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= outer2 && d2 >= inner2) {
        ctx.fillRect(x0 + dx, y0 + dy, 1, 1);
      }
    }
  }
}

export const PixelMachineCanvas: React.FC<PixelMachineCanvasProps> = ({
  game,
  phase,
  revealedBall,
  onLeverClick,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<MachinePhase>(phase);
  const gameRef = useRef<GameType>(game);
  const revealedRef = useRef<{ num: number; isSpecial: boolean } | null>(revealedBall);

  // Sync latest props into refs so RAF loop never restarts on prop updates
  const burstTriggerRef = useRef<number>(0);

  useEffect(() => {
    const prev = phaseRef.current;
    phaseRef.current = phase;
    if (phase === 'CELEBRATE' && prev !== 'CELEBRATE') {
      burstTriggerRef.current += 1;
    }
  }, [phase]);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    if (revealedBall && revealedBall !== revealedRef.current) {
      burstTriggerRef.current += 1;
    }
    revealedRef.current = revealedBall;
  }, [revealedBall]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Initialize 26 bouncing pixel balls inside the globe
    const balls: TumblerBall[] = [];
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      const dist = 6 + (i % 5) * 6.5;
      const pal = i < 4 ? RED_BALL : BALL_PALETTES[i % BALL_PALETTES.length];
      balls.push({
        x: GLOBE_CX + Math.cos(angle) * dist,
        y: GLOBE_CY + 14 + Math.sin(angle) * (dist * 0.45),
        vx: (Math.random() - 0.5) * 28,
        vy: (Math.random() - 0.5) * 20,
        r: 5,
        color: pal.color,
        shade: pal.shade,
        isRed: pal.isRed,
      });
    }

    const particles: SparkleParticle[] = [];
    let lastBurstHandled = burstTriggerRef.current;
    let leverProgress = 0; // 0 = up, 1 = pulled down
    let shakeMag = 0;
    let clock = 0;
    let chutePopAnim = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const spawnBurst = (cx: number, cy: number, count: number, celebratory: boolean) => {
      const colors = celebratory
        ? ['#FFD166', '#E85D4A', '#48A868', '#FFFDF7', '#7EC8E3']
        : ['#FFD166', '#FFFDF7', '#E85D4A'];
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 28 + Math.random() * (celebratory ? 75 : 46);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - (celebratory ? 32 : 16),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          color: colors[i % colors.length],
          size: celebratory && i % 3 === 0 ? 3 : 2,
        });
      }
      if (particles.length > 90) {
        particles.splice(0, particles.length - 90);
      }
    };

    const drawShibaClerk = (
      c: CanvasRenderingContext2D,
      ox: number,
      oy: number,
      t: number,
      curPhase: MachinePhase
    ) => {
      const bounce =
        curPhase === 'CELEBRATE'
          ? -Math.abs(Math.round(Math.sin(t * 11) * 5))
          : curPhase === 'SPINNING' || curPhase === 'DISPENSING'
            ? -Math.round((Math.sin(t * 14) + 1) * 1.2)
            : Math.round(Math.sin(t * 2.8) * 0.7);

      const x = Math.round(ox);
      const y = Math.round(oy + bounce);

      // Shadow on counter
      pxRect(c, x + 5, oy + 31, 22, 3, 'rgba(62, 42, 30, 0.22)');

      // Ears
      pxRect(c, x + 5, y + 1, 5, 6, '#3E2A1E');
      pxRect(c, x + 6, y + 2, 3, 5, '#D98E45');
      pxRect(c, x + 7, y + 4, 2, 2, '#F7C6A3');

      pxRect(c, x + 22, y + 1, 5, 6, '#3E2A1E');
      pxRect(c, x + 23, y + 2, 3, 5, '#D98E45');
      pxRect(c, x + 23, y + 4, 2, 2, '#F7C6A3');

      // Head outline & fill
      pxRect(c, x + 4, y + 6, 24, 17, '#3E2A1E');
      pxRect(c, x + 5, y + 7, 22, 15, '#E49B52');
      // Cream muzzle/cheeks
      pxRect(c, x + 7, y + 14, 18, 8, '#FFF5E1');
      pxRect(c, x + 12, y + 12, 8, 3, '#FFF5E1');
      // Cute white eyebrows
      pxRect(c, x + 9, y + 9, 3, 2, '#FFF5E1');
      pxRect(c, x + 20, y + 9, 3, 2, '#FFF5E1');

      // Eyes (happy ^ ^ when celebrating, blinking occasionally on idle)
      const isBlinking = curPhase === 'IDLE' && Math.sin(t * 1.4) > 0.96;
      if (curPhase === 'CELEBRATE') {
        pxRect(c, x + 9, y + 12, 3, 1, '#3E2A1E');
        pxRect(c, x + 8, y + 13, 1, 1, '#3E2A1E');
        pxRect(c, x + 12, y + 13, 1, 1, '#3E2A1E');

        pxRect(c, x + 20, y + 12, 3, 1, '#3E2A1E');
        pxRect(c, x + 19, y + 13, 1, 1, '#3E2A1E');
        pxRect(c, x + 23, y + 13, 1, 1, '#3E2A1E');
      } else if (isBlinking) {
        pxRect(c, x + 9, y + 13, 3, 1, '#3E2A1E');
        pxRect(c, x + 20, y + 13, 3, 1, '#3E2A1E');
      } else {
        pxRect(c, x + 10, y + 12, 2, 2, '#3E2A1E');
        pxRect(c, x + 20, y + 12, 2, 2, '#3E2A1E');
      }

      // Rosy cheeks
      pxRect(c, x + 7, y + 15, 2, 2, '#F59A9A');
      pxRect(c, x + 23, y + 15, 2, 2, '#F59A9A');

      // Nose & smile
      pxRect(c, x + 15, y + 14, 2, 2, '#3E2A1E');
      pxRect(c, x + 14, y + 17, 4, 1, '#3E2A1E');

      // Lucky red bandana scarf
      pxRect(c, x + 5, y + 22, 22, 4, '#3E2A1E');
      pxRect(c, x + 6, y + 23, 20, 2, '#E85D4A');
      pxRect(c, x + 14, y + 24, 4, 3, '#F5B041'); // tiny gold bell

      // Body
      pxRect(c, x + 6, y + 26, 20, 6, '#3E2A1E');
      pxRect(c, x + 7, y + 26, 18, 5, '#E49B52');
      pxRect(c, x + 11, y + 26, 10, 5, '#FFF5E1');

      // Cheering paw wave when spinning or celebrating
      if (curPhase !== 'IDLE') {
        const pawUp = Math.sin(t * 16) > 0 ? 0 : 2;
        pxRect(c, x + 24, y + 18 + pawUp, 5, 5, '#3E2A1E');
        pxRect(c, x + 25, y + 19 + pawUp, 3, 3, '#FFF5E1');
      }
    };

    const drawScene = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;
      clock += dt;

      const curPhase = phaseRef.current;
      const curGame = gameRef.current;
      const curBall = revealedRef.current;

      // Trigger particle burst on new ball / celebration
      if (burstTriggerRef.current !== lastBurstHandled) {
        lastBurstHandled = burstTriggerRef.current;
        if (curPhase === 'CELEBRATE') {
          spawnBurst(GLOBE_CX, GLOBE_CY - 12, 28, true);
          shakeMag = 2.5;
        } else {
          spawnBurst(GLOBE_CX, 149, 14, false);
          chutePopAnim = 1;
          shakeMag = 2.0;
        }
      }

      // Lever smooth spring animation
      const leverTarget = curPhase === 'SPINNING' ? 1 : 0;
      leverProgress += (leverTarget - leverProgress) * Math.min(1, dt * 12);

      // Decay shake & chute pop
      shakeMag = Math.max(0, shakeMag - dt * 9);
      chutePopAnim = Math.max(0, chutePopAnim - dt * 4.5);

      // Update ball physics inside the circular glass dome
      const isSwirling = curPhase === 'SPINNING' || curPhase === 'DISPENSING';
      const innerR = GLOBE_R - 6;

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (isSwirling) {
          // Upward air-jet from bottom center + vortex swirl
          const dx = b.x - GLOBE_CX;
          const dy = b.y - GLOBE_CY;
          const dist = Math.hypot(dx, dy) + 0.001;
          // Tangential swirl + upward lift near bottom center
          b.vx += (-dy / dist) * 260 * dt + (Math.random() - 0.5) * 240 * dt;
          b.vy += (dx / dist) * 220 * dt - (Math.abs(dx) < 18 && dy > 6 ? 520 : 120) * dt;
          // Gentle gravity
          b.vy += 170 * dt;
          // Speed cap
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 155) {
            b.vx = (b.vx / spd) * 155;
            b.vy = (b.vy / spd) * 155;
          }
        } else {
          // Cozy gentle resting tumble at bottom of dome
          b.vy += 260 * dt;
          b.vx *= Math.pow(0.86, dt * 60);
          b.vy *= Math.pow(0.94, dt * 60);
          // Occasional tiny lively wiggle
          if (Math.random() < dt * 0.6) {
            b.vy -= 26;
            b.vx += (Math.random() - 0.5) * 22;
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Contain inside dome
        const dx = b.x - GLOBE_CX;
        const dy = b.y - GLOBE_CY;
        const dist = Math.hypot(dx, dy);
        if (dist > innerR - b.r) {
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          b.x = GLOBE_CX + nx * (innerR - b.r);
          b.y = GLOBE_CY + ny * (innerR - b.r);
          const dot = b.vx * nx + b.vy * ny;
          if (dot > 0) {
            const bounce = isSwirling ? 0.85 : 0.45;
            b.vx -= (1 + bounce) * dot * nx;
            b.vy -= (1 + bounce) * dot * ny;
          }
        }
      }

      // Simple ball-to-ball separation so they stack nicely at bottom
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r - 0.5;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.001 && d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const overlap = (minDist - d) * 0.45;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
          }
        }
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
        }
      }

      // === RENDER PIXEL ART SCENE ===
      ctx.imageSmoothingEnabled = false;
      ctx.save();

      if (shakeMag > 0.1 || curPhase === 'SPINNING') {
        const mag = curPhase === 'SPINNING' ? 0.9 : shakeMag;
        const sx = Math.round((Math.random() - 0.5) * mag * 2);
        const sy = Math.round((Math.random() - 0.5) * mag * 2);
        ctx.translate(sx, sy);
      }

      // 1. Cozy Pastel Sky / Shop Window Backdrop
      pxRect(ctx, 0, 0, LOGICAL_W, LOGICAL_H, '#FCEFD4');
      // Window pane in background
      pxRect(ctx, 18, 22, 204, 118, '#B8E4F0');
      pxRect(ctx, 18, 86, 204, 54, '#D6F0F7');

      // Drifting pixel clouds
      const cloud1X = ((clock * 6) % (LOGICAL_W + 40)) - 20;
      const cloud2X = ((clock * 4 + 130) % (LOGICAL_W + 40)) - 20;
      pxRect(ctx, cloud1X, 38, 28, 8, '#FFFDF7');
      pxRect(ctx, cloud1X + 5, 33, 16, 6, '#FFFDF7');
      pxRect(ctx, cloud2X, 56, 22, 7, '#FFFDF7');
      pxRect(ctx, cloud2X + 4, 52, 12, 5, '#FFFDF7');

      // Soft rolling hills outside window
      pxRect(ctx, 18, 122, 204, 18, '#A9D99E');
      pxRect(ctx, 18, 117, 74, 8, '#BCE6B2');
      pxRect(ctx, 155, 115, 67, 10, '#BCE6B2');

      // Window frame borders
      pxRect(ctx, 16, 20, 208, 3, '#7D5438');
      pxRect(ctx, 16, 20, 3, 122, '#7D5438');
      pxRect(ctx, 221, 20, 3, 122, '#7D5438');

      // 2. Cozy Striped Awning at top
      const stripeW = 16;
      for (let sx = 0; sx < LOGICAL_W; sx += stripeW) {
        const isRed = Math.floor(sx / stripeW) % 2 === 0;
        pxRect(ctx, sx, 0, stripeW, 18, isRed ? '#E85D4A' : '#FFFDF5');
        pxRect(ctx, sx, 18, stripeW, 3, isRed ? '#C44536' : '#E8D9BE');
      }
      pxRect(ctx, 0, 21, LOGICAL_W, 2, '#3E2A1E');

      // 3. Wooden Shop Counter at bottom
      pxRect(ctx, 0, 140, LOGICAL_W, 3, '#3E2A1E');
      pxRect(ctx, 0, 143, LOGICAL_W, 6, '#D99B66');
      pxRect(ctx, 0, 149, LOGICAL_W, 37, '#B87B4B');
      // Subtle wood grain lines
      pxRect(ctx, 12, 156, 48, 2, '#9E6438');
      pxRect(ctx, 178, 164, 44, 2, '#9E6438');
      pxRect(ctx, 24, 174, 62, 2, '#9E6438');

      // 4. Machine Pedestal Back & Brass Lever (right of machine)
      const leverBaseX = GLOBE_CX + 46;
      const leverBaseY = 122;
      // Lever mount
      pxRect(ctx, leverBaseX - 2, leverBaseY - 6, 12, 14, '#3E2A1E');
      pxRect(ctx, leverBaseX, leverBaseY - 4, 8, 10, '#E0A44B');

      // Lever arm angle interpolated
      const armAngle = -0.85 + leverProgress * 1.55; // radians from horizontal right
      const armLen = 30;
      const knobX = leverBaseX + 6 + Math.cos(armAngle) * armLen;
      const knobY = leverBaseY + Math.sin(armAngle) * armLen;

      // Draw pixel lever rod
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const lx = leverBaseX + 6 + ((knobX - (leverBaseX + 6)) * s) / steps;
        const ly = leverBaseY + ((knobY - leverBaseY) * s) / steps;
        pxRect(ctx, lx - 2, ly - 2, 5, 5, '#3E2A1E');
      }
      for (let s = 0; s <= steps; s++) {
        const lx = leverBaseX + 6 + ((knobX - (leverBaseX + 6)) * s) / steps;
        const ly = leverBaseY + ((knobY - leverBaseY) * s) / steps;
        pxRect(ctx, lx - 1, ly - 1, 3, 3, '#E8DFCF');
      }

      // Red pixel lever ball knob
      pxCircle(ctx, knobX, knobY, 8, '#3E2A1E');
      pxCircle(ctx, knobX, knobY, 6, '#E85D4A');
      pxRect(ctx, knobX - 3, knobY - 3, 2, 2, '#FFB5AA');

      // 5. Glass Globe Dome Background
      pxCircle(ctx, GLOBE_CX, GLOBE_CY, GLOBE_R + 2, '#3E2A1E');
      pxCircle(ctx, GLOBE_CX, GLOBE_CY, GLOBE_R, '#FFFBF0');
      pxCircle(ctx, GLOBE_CX, GLOBE_CY, GLOBE_R - 3, '#EBF7FA');

      // Air-swirl streaks inside dome when spinning
      if (isSwirling) {
        const swirlA = clock * 10;
        for (let k = 0; k < 4; k++) {
          const a = swirlA + k * (Math.PI / 2);
          const rx = GLOBE_CX + Math.cos(a) * 24;
          const ry = GLOBE_CY + Math.sin(a) * 24;
          pxRect(ctx, rx, ry, 5, 2, 'rgba(255,255,255,0.75)');
        }
      }

      // 6. Bouncing Pixel Balls inside Globe
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        // For 大樂透, show golden/mint/blue balls with fewer red
        const fill = curGame === 'lotto' && b.isRed && i > 1 ? '#7EC8E3' : b.color;
        const shade = curGame === 'lotto' && b.isRed && i > 1 ? '#4DA3C4' : b.shade;
        pxCircle(ctx, b.x, b.y, b.r + 1, '#3E2A1E');
        pxCircle(ctx, b.x, b.y, b.r, shade);
        pxCircle(ctx, b.x - 1, b.y - 1, b.r - 1, fill);
        pxRect(ctx, b.x - 2, b.y - 2, 2, 2, '#FFFDF7');
      }

      // Crisp glass shine highlights over balls
      pxRect(ctx, GLOBE_CX - 28, GLOBE_CY - 28, 6, 12, 'rgba(255,255,255,0.72)');
      pxRect(ctx, GLOBE_CX - 22, GLOBE_CY - 34, 8, 5, 'rgba(255,255,255,0.72)');
      pxCircleOutline(ctx, GLOBE_CX, GLOBE_CY, GLOBE_R + 2, 3, '#3E2A1E');

      // Top golden crown cap on globe
      pxRect(ctx, GLOBE_CX - 16, GLOBE_CY - GLOBE_R - 7, 32, 9, '#3E2A1E');
      pxRect(ctx, GLOBE_CX - 14, GLOBE_CY - GLOBE_R - 5, 28, 5, '#F5B041');
      pxRect(ctx, GLOBE_CX - 10, GLOBE_CY - GLOBE_R - 4, 12, 2, '#FFE082');

      // 7. Lottery Machine Wooden/Red Cabinet Pedestal
      const baseX = GLOBE_CX - 46;
      const baseY = 112;
      // Pedestal collar
      pxRect(ctx, baseX + 6, baseY, 80, 10, '#3E2A1E');
      pxRect(ctx, baseX + 8, baseY + 2, 76, 6, '#F5B041');
      // Main red/cream cozy housing
      pxRect(ctx, baseX, baseY + 9, 92, 56, '#3E2A1E');
      pxRect(ctx, baseX + 3, baseY + 12, 86, 50, curGame === 'power' ? '#E85D4A' : '#4E9F6E');
      // Inner warm bevel
      pxRect(ctx, baseX + 6, baseY + 15, 80, 44, curGame === 'power' ? '#D64D3B' : '#3E8A5B');
      // Cream front plate
      pxRect(ctx, baseX + 10, baseY + 18, 72, 38, '#FFF5E1');
      pxRect(ctx, baseX + 12, baseY + 20, 68, 34, '#FCECC9');

      // Three cozy status bulbs on front plate (chase during spinning!)
      for (let i = 0; i < 3; i++) {
        const lit = isSwirling
          ? Math.floor(clock * 10) % 3 === i
          : curPhase === 'CELEBRATE'
            ? Math.floor(clock * 6) % 2 === 0
            : false;
        const bx = baseX + 18 + i * 24;
        const by = baseY + 23;
        pxRect(ctx, bx, by, 8, 6, '#3E2A1E');
        pxRect(ctx, bx + 1, by + 1, 6, 4, lit ? '#FFE066' : '#C9B38C');
      }

      // Exit chute opening
      pxRect(ctx, GLOBE_CX - 16, baseY + 32, 32, 22, '#3E2A1E');
      pxRect(ctx, GLOBE_CX - 13, baseY + 35, 26, 16, '#2A1D15');

      // If a ball just popped out, render it right in the glowing chute!
      if (curBall) {
        const popY = baseY + 43 - Math.sin(chutePopAnim * Math.PI) * 7;
        const isSpec = curBall.isSpecial;
        pxCircle(ctx, GLOBE_CX, popY, 10, '#3E2A1E');
        pxCircle(ctx, GLOBE_CX, popY, 8, isSpec ? '#C43E31' : '#DF9A2B');
        pxCircle(ctx, GLOBE_CX - 1, popY - 1, 7, isSpec ? '#F06455' : '#FFD166');
        pxRect(ctx, GLOBE_CX - 4, popY - 5, 3, 2, '#FFFDF7');

        ctx.fillStyle = isSpec ? '#FFFDF7' : '#3E2A1E';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(padNum(curBall.num), GLOBE_CX, popY + 1);
      }

      // 8. Cute Lucky Pixel Shiba Clerk on the Left Counter
      drawShibaClerk(ctx, 18, 114, clock, curPhase);

      // 9. Sparkle & Confetti Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, alpha);
        pxRect(ctx, p.x, p.y, p.size, p.size, p.color);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(drawScene);
    };

    rafId = requestAnimationFrame(drawScene);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      onClick={onLeverClick}
      role={onLeverClick ? 'button' : undefined}
      tabIndex={onLeverClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onLeverClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onLeverClick();
        }
      }}
      aria-label="像素搖獎機，點擊拉桿開始搖獎"
      className={`relative select-none overflow-hidden pixel-box bg-[#FCEFD4] ${
        onLeverClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''
      } ${compact ? 'w-full max-w-[320px]' : 'w-full'}`}
    >
      <canvas
        ref={canvasRef}
        width={LOGICAL_W}
        height={LOGICAL_H}
        className="block w-full h-auto pixel-art"
      />
    </div>
  );
};
