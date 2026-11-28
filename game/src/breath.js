// The closing breathing cue: four slow breaths, ten seconds each — breathe
// in for 4, hold for 1, breathe out for 5. A large soft amber circle grows on
// the inhale and shrinks on the exhale, the beam parks straight ahead and
// pulses gently with the breath. Then the harbour rests and the session ends.

export const BREATH_COUNT = 4;
export const BREATH_SECONDS = 10;
export const IN_SECONDS = 4;
export const HOLD_SECONDS = 1;
// OUT_SECONDS = 5 (the remainder of the 10-second breath).

export function createBreath() {
  return {
    active: false,
    index: 0, // 0-based breath number
    elapsed: 0, // seconds into the current breath
    done: false,
    start() {
      this.active = true;
      this.index = 0;
      this.elapsed = 0;
      this.done = false;
    },
    /** Current phase and progress within it. */
    phase() {
      if (this.elapsed < IN_SECONDS) return { name: 'in', t: this.elapsed / IN_SECONDS };
      if (this.elapsed < IN_SECONDS + HOLD_SECONDS) {
        return { name: 'hold', t: (this.elapsed - IN_SECONDS) / HOLD_SECONDS };
      }
      return { name: 'out', t: (this.elapsed - IN_SECONDS - HOLD_SECONDS) / 5 };
    },
    /** Circle radius for the current breath: grows in, holds, shrinks out. */
    radius() {
      const p = this.phase();
      if (p.name === 'in') return 62 + 92 * p.t;
      if (p.name === 'hold') return 154;
      return 154 - 92 * p.t;
    },
    /** Beam pulse 0..1 following the breath, gentle throughout. */
    pulse() {
      const p = this.phase();
      if (p.name === 'in') return 0.5 + 0.5 * p.t;
      if (p.name === 'hold') return 1;
      return 1 - 0.5 * p.t;
    },
    /** Advance the cue; returns true when the fourth breath finishes. */
    update(dt) {
      if (!this.active || this.done) return false;
      this.elapsed += dt;
      if (this.elapsed >= BREATH_SECONDS) {
        this.elapsed = 0;
        this.index += 1;
        if (this.index >= BREATH_COUNT) {
          this.done = true;
          this.active = false;
          return true;
        }
      }
      return false;
    },
    draw(ctx, width, height, exposure) {
      if (!this.active) return;
      const cx = width / 2;
      const cy = height * 0.42;
      const r = this.radius();
      const alpha = 0.16 + 0.5 * exposure * 0.4 + 0.25 * this.pulse();
      const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5);
      glow.addColorStop(0, `rgba(255, 205, 130, ${Math.min(0.55, alpha).toFixed(3)})`);
      glow.addColorStop(0.6, `rgba(255, 195, 120, ${(alpha * 0.35).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 195, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 218, 150, ${(0.55 + 0.25 * this.pulse()).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 243, 223, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.stroke();
    },
  };
}
