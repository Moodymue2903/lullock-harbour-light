// The lighthouse: a small cream tower on a rocky point, and the lamp head the
// player slowly turns. The lamp turns at most 15 degrees a second, easing up
// to speed and easing down again, so the beam never whips across the water.
// Bearings are measured from straight ahead (0 = toward the middle of the
// harbour). On screen a bearing b points at 45 + b * 0.5 degrees below the
// horizon line, so the seven buoys sweep a wide arc across the water.

export const LAMP = { x: 205, y: 180 };
export const HORIZON_Y = 300;
export const MAX_TURN_RATE = 15; // bearing degrees per second, hard cap
export const BEARING_MIN = -75;
export const BEARING_MAX = 75;

/** Bearing degrees -> screen angle in radians (0 = pointing right). */
export function bearingToScreen(bearing) {
  return ((45 + bearing * 0.5) * Math.PI) / 180;
}

/** Screen angle in radians -> bearing degrees. */
export function screenToBearing(angleRad) {
  return ((angleRad * 180) / Math.PI - 45) * 2;
}

export function clampBearing(bearing) {
  return Math.max(BEARING_MIN, Math.min(BEARING_MAX, bearing));
}

export function createLighthouse() {
  return {
    angle: -25, // bearing degrees; starts resting on the second buoy from the left
    target: -25,
    velocity: 0, // bearing degrees per second
    easeToward(dt) {
      // Desired speed grows gently with distance, capped at the hard limit;
      // velocity chases it at a fixed acceleration, so starts and stops are soft.
      const gap = this.target - this.angle;
      const wanted = Math.max(-MAX_TURN_RATE, Math.min(MAX_TURN_RATE, gap * 1.4));
      const accel = 45; // degrees per second squared
      if (this.velocity < wanted) this.velocity = Math.min(wanted, this.velocity + accel * dt);
      else this.velocity = Math.max(wanted, this.velocity - accel * dt);
      this.angle += this.velocity * dt;
      if ((gap > 0 && this.angle > this.target) || (gap < 0 && this.angle < this.target)) {
        this.angle = this.target;
        this.velocity = 0;
      }
      this.angle = clampBearing(this.angle);
    },
    update(dt, keysHeld) {
      // Arrow keys nudge the target along at the same capped pace.
      if (keysHeld.left) this.target = clampBearing(this.target - MAX_TURN_RATE * dt);
      if (keysHeld.right) this.target = clampBearing(this.target + MAX_TURN_RATE * dt);
      this.easeToward(dt);
    },
    drawTower(ctx, exposure) {
      const cream = [243, 230, 207];
      const creamShade = [214, 196, 164];
      const roof = [178, 101, 77];
      const rock = [96, 80, 76];
      const rockDark = [66, 54, 54];
      const k = 0.45 + 0.55 * exposure;
      const tint = (c) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;

      // Rocky point the tower stands on.
      ctx.fillStyle = tint(rockDark);
      ctx.beginPath();
      ctx.moveTo(60, 720);
      ctx.lineTo(95, 600);
      ctx.lineTo(150, 560);
      ctx.lineTo(235, 545);
      ctx.lineTo(300, 585);
      ctx.lineTo(330, 660);
      ctx.lineTo(320, 720);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint(rock);
      ctx.beginPath();
      ctx.moveTo(120, 640);
      ctx.ellipse(200, 620, 105, 62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered cream tower.
      ctx.fillStyle = tint(cream);
      ctx.beginPath();
      ctx.moveTo(168, 560);
      ctx.lineTo(180, 235);
      ctx.lineTo(230, 235);
      ctx.lineTo(242, 560);
      ctx.closePath();
      ctx.fill();
      // Soft shaded side.
      ctx.fillStyle = tint(creamShade);
      ctx.beginPath();
      ctx.moveTo(214, 235);
      ctx.lineTo(230, 235);
      ctx.lineTo(242, 560);
      ctx.lineTo(224, 560);
      ctx.closePath();
      ctx.fill();
      // Two small warm windows.
      ctx.fillStyle = `rgba(255, 205, 130, ${0.25 + 0.65 * exposure})`;
      ctx.fillRect(192, 330, 12, 18);
      ctx.fillRect(192, 430, 12, 18);
      // Gallery rail and roof.
      ctx.fillStyle = tint(creamShade);
      ctx.fillRect(172, 228, 66, 10);
      ctx.fillStyle = tint(roof);
      ctx.beginPath();
      ctx.moveTo(168, 228);
      ctx.lineTo(205, 196);
      ctx.lineTo(242, 228);
      ctx.closePath();
      ctx.fill();
    },
    drawLamp(ctx, beamWidthDeg, beamColour, beamAlpha, exposure) {
      const lampX = LAMP.x;
      const lampY = LAMP.y;
      // Lamp room: dark glass with a warm heart.
      ctx.fillStyle = '#3a2f33';
      ctx.beginPath();
      ctx.arc(lampX, lampY, 21, 0, Math.PI * 2);
      ctx.fill();
      const glow = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 30);
      glow.addColorStop(0, `rgba(255, 224, 160, ${0.95})`);
      glow.addColorStop(0.45, `rgba(255, 205, 130, ${0.55 * beamAlpha + 0.25})`);
      glow.addColorStop(1, 'rgba(255, 205, 130, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lampX, lampY, 30, 0, Math.PI * 2);
      ctx.fill();
      // Lamp head cap, turned to the beam bearing.
      const a = bearingToScreen(this.angle);
      ctx.save();
      ctx.translate(lampX, lampY);
      ctx.rotate(a);
      ctx.fillStyle = '#2c2326';
      ctx.beginPath();
      ctx.moveTo(14, -7);
      ctx.lineTo(30, 0);
      ctx.lineTo(14, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      void beamWidthDeg;
      void beamColour;
      void exposure;
    },
    drawBeam(ctx, beamWidthDeg, beamColour, alpha, reach) {
      const lampX = LAMP.x;
      const lampY = LAMP.y;
      const a = bearingToScreen(this.angle);
      const half = ((beamWidthDeg * 0.5 * Math.PI) / 180);
      const [r, g, b] = beamColour;
      // Three nested wedges: a soft halo, the body, and a bright core.
      const layers = [
        { spread: 1.9, peak: 0.10 },
        { spread: 1.25, peak: 0.22 },
        { spread: 0.55, peak: 0.38 },
      ];
      for (const layer of layers) {
        const grad = ctx.createRadialGradient(lampX, lampY, 24, lampX, lampY, reach);
        grad.addColorStop(0, `rgba(${r},${g},${b},${(layer.peak * alpha).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${r},${g},${b},${(layer.peak * 0.55 * alpha).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(lampX, lampY);
        ctx.arc(lampX, lampY, reach, a - half * layer.spread, a + half * layer.spread);
        ctx.closePath();
        ctx.fill();
      }
      // A soft pool of light where the beam meets the water.
      const poolX = lampX + Math.cos(a) * reach * 0.82;
      const poolY = lampY + Math.sin(a) * reach * 0.82;
      const pool = ctx.createRadialGradient(poolX, poolY, 2, poolX, poolY, 70);
      pool.addColorStop(0, `rgba(${r},${g},${b},${(0.30 * alpha).toFixed(3)})`);
      pool.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(poolX, poolY, 70, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    },
  };
}
