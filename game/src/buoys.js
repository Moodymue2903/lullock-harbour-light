// The seven buoys: small wooden buoys bobbing in a wide arc across the water.
// Each sits at a fixed bearing from the lamp. When the beam centre rests
// within 6 degrees of a buoy's bearing, a soft ring fills around the buoy
// over 2 seconds — the only sign of progress. Held that long, the buoy
// settles: it lights with a steady warm glow, a soft chime sounds, and it
// stays lit. Drift off and the ring drains back over 1 second. Any order
// works. There is no penalty and nothing to lose.

import { LAMP, bearingToScreen } from './lighthouse.js';

export const BUOY_BEARINGS = [-75, -50, -25, 0, 25, 50, 75];
export const IN_BEAM_DEGREES = 6;
export const HOLD_SECONDS = 2.0;
export const DRAIN_SECONDS = 1.0;

// Distance from the lamp and bob phase per buoy: far buoys sit near the
// horizon and look small, near buoys sit low and look big.
const BUOY_DISTANCE = [1000, 900, 800, 700, 600, 480, 380];

function buoyPosition(bearing, index) {
  const a = bearingToScreen(bearing);
  const d = BUOY_DISTANCE[index];
  return {
    x: LAMP.x + Math.cos(a) * d,
    y: LAMP.y + Math.sin(a) * d,
    radius: Math.round(34 - d * 0.016),
  };
}

export function createBuoys() {
  const list = BUOY_BEARINGS.map((bearing, index) => {
    const pos = buoyPosition(bearing, index);
    return {
      bearing,
      x: pos.x,
      y: pos.y,
      radius: pos.radius,
      bobPhase: index * 1.7,
      settled: false,
      hold: 0, // seconds of continuous beam rest, 0..2
    };
  });
  return {
    list,
    settledCount() {
      let n = 0;
      for (const buoy of list) if (buoy.settled) n += 1;
      return n;
    },
    allSettled() {
      return this.settledCount() === list.length;
    },
    /** Advance hold rings; returns the buoy that just settled, if any. */
    update(dt, beamAngle) {
      let justSettled = null;
      for (const buoy of list) {
        if (buoy.settled) continue;
        const gap = Math.abs(beamAngle - buoy.bearing);
        if (gap <= IN_BEAM_DEGREES) {
          buoy.hold = Math.min(HOLD_SECONDS, buoy.hold + dt);
          if (buoy.hold >= HOLD_SECONDS) {
            buoy.settled = true;
            buoy.hold = HOLD_SECONDS;
            justSettled = buoy;
          }
        } else {
          // The ring drains back over 1 second from full: hold falls at
          // HOLD_SECONDS / DRAIN_SECONDS units per second.
          buoy.hold = Math.max(0, buoy.hold - (dt * HOLD_SECONDS) / DRAIN_SECONDS);
        }
      }
      return justSettled;
    },
    draw(ctx, time, exposure) {
      for (const buoy of list) {
        const bob = Math.sin(time * 0.6 + buoy.bobPhase) * 3;
        const x = buoy.x;
        const y = buoy.y + bob;
        const r = buoy.radius;
        // Soft reflection under the buoy.
        ctx.fillStyle = 'rgba(255, 205, 130, 0.10)';
        ctx.beginPath();
        ctx.ellipse(x, y + r + 14, r * 0.9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Wooden body: dark band, warm top.
        const k = 0.45 + 0.55 * exposure;
        ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(104 * k)},${Math.round(62 * k)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${Math.round(214 * k)},${Math.round(182 * k)},${Math.round(140 * k)})`;
        ctx.beginPath();
        ctx.arc(x, y - r * 0.28, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        // Little mast tip.
        ctx.strokeStyle = `rgb(${Math.round(120 * k)},${Math.round(84 * k)},${Math.round(50 * k)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y - r * 0.8);
        ctx.lineTo(x, y - r * 1.5);
        ctx.stroke();
        if (buoy.settled) {
          // The lit core; the halo is drawn after the dimming veil, in
          // drawSettledGlow, so settled buoys stay warm to the end.
          ctx.fillStyle = 'rgba(255, 226, 160, 0.95)';
          ctx.beginPath();
          ctx.arc(x, y - r * 0.28, r * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else if (buoy.hold > 0) {
          // The filling ring: the only sign of progress.
          const frac = buoy.hold / HOLD_SECONDS;
          ctx.strokeStyle = 'rgba(255, 224, 160, 0.9)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 224, 160, 0.25)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x, y, r + 9, -Math.PI / 2 + frac * Math.PI * 2, -Math.PI / 2 + Math.PI * 2);
          ctx.stroke();
        }
      }
    },
    /** Warm halos for settled buoys, drawn after the dimming veil. */
    drawSettledGlow(ctx, time) {
      for (const buoy of list) {
        if (!buoy.settled) continue;
        const bob = Math.sin(time * 0.6 + buoy.bobPhase) * 3;
        const x = buoy.x;
        const y = buoy.y + bob;
        const r = buoy.radius;
        const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.6);
        glow.addColorStop(0, 'rgba(255, 205, 130, 0.55)');
        glow.addColorStop(0.5, 'rgba(255, 190, 110, 0.22)');
        glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}
