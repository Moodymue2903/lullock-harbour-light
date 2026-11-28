// Harbour Light — boot, game loop and the session's shape: turning, then a
// breathing cue, then a quiet close. One slow rotating puzzle: turn the lamp,
// rest the beam on each buoy, watch the harbour dim and quiet, breathe.

import { createLighthouse, LAMP, HORIZON_Y } from './lighthouse.js';
import { createBuoys } from './buoys.js';
import {
  BUOY_COUNT,
  exposureFor,
  gainFor,
  cutoffFor,
  beamWidthFor,
  beamColourFor,
  starAlphaFor,
  skyPaletteFor,
  waterPaletteFor,
  css,
} from './dim.js';
import { createSound } from './sound.js';
import { createBreath } from './breath.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const titleBlock = document.getElementById('title-block');
const captionEl = document.getElementById('caption');
const breathCaptionEl = document.getElementById('breath-caption');
const breathCountEl = document.getElementById('breath-count');
const closingLineEl = document.getElementById('closing-line');
const closeHintEl = document.getElementById('close-hint');
const restNowEl = document.getElementById('rest-now');
const hintEl = document.getElementById('hint');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;
const shotMode = shotName !== null;

// Small seeded random generator, so stars and shimmer never move between runs.
function mulberry32(a) {
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(seed);
const stars = [];
for (let i = 0; i < 90; i += 1) {
  stars.push({ x: random() * W, y: random() * (HORIZON_Y - 40), r: 0.6 + random() * 1.5, tw: random() * Math.PI * 2 });
}
const shimmers = [];
for (let i = 0; i < 26; i += 1) {
  shimmers.push({ x: random() * W, y: HORIZON_Y + 30 + random() * (H - HORIZON_Y - 60), len: 40 + random() * 130, speed: 4 + random() * 10 });
}

const lighthouse = createLighthouse();
const buoys = createBuoys();
const breath = createBreath();
const sound = createSound();

// Dimming state: targets follow the settled count; currents ease toward them
// over about 3 seconds, so light and sound never jump.
const dim = {
  exposure: 1,
  targetExposure: 1,
  gain: 0.5,
  targetGain: 0.5,
  paletteP: 0,
};

const game = {
  state: 'turning', // turning | breathing | closing | closed
  lighthouse,
  buoys,
  breath,
  sound,
  dim,
  time: 0,
  log: [],
};

function settledCount() {
  return buoys.settledCount();
}

function refreshTargets() {
  const n = settledCount();
  dim.targetExposure = exposureFor(n);
  dim.targetGain = gainFor(n);
  dim.paletteP = n / BUOY_COUNT;
}

function startBreathing() {
  game.state = 'breathing';
  breath.start();
  lighthouse.target = 0;
  sound.quietSwell();
  updateCaptions();
}

function startClosing() {
  game.state = 'closing';
  sound.quietSwell();
  updateCaptions();
}

function updateCaptions() {
  const n = settledCount();
  const show = (el, on) => el.classList.toggle('hidden', !on);
  show(titleBlock, game.state === 'turning' && n === 0);
  show(hintEl, game.state === 'turning');
  show(restNowEl, game.state === 'turning' && n >= 4 && n < BUOY_COUNT);
  if (game.state === 'turning' && n > 0 && n < BUOY_COUNT) {
    captionEl.textContent = `${n} of 7 buoys settled — the harbour is dimming`;
    show(captionEl, true);
  } else if (game.state === 'turning' && n === BUOY_COUNT) {
    captionEl.textContent = 'All 7 buoys lit — the harbour is quiet';
    show(captionEl, true);
  } else {
    show(captionEl, false);
  }
  if (game.state === 'breathing') {
    const phase = breath.phase();
    breathCaptionEl.textContent = phase.name === 'in' ? 'breathe in' : phase.name === 'hold' ? 'hold' : 'breathe out';
    breathCountEl.textContent = `breath ${Math.min(breath.index + 1, 4)} of 4`;
    show(breathCaptionEl, true);
    show(breathCountEl, true);
  } else {
    show(breathCaptionEl, false);
    show(breathCountEl, false);
  }
  show(closingLineEl, game.state === 'closing' || game.state === 'closed');
  show(closeHintEl, game.state === 'closing');
}

const input = createInput(
  canvas,
  lighthouse,
  buoys,
  () => sound.ensure(),
  () => {
    if (game.state === 'closing') {
      game.state = 'closed';
      updateCaptions();
    }
  },
);

restNowEl.addEventListener('click', () => {
  sound.ensure();
  if (game.state === 'turning' && settledCount() >= 4) startBreathing();
});

function drawSky(p) {
  const sky = skyPaletteFor(p);
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  grad.addColorStop(0, css(sky[0]));
  grad.addColorStop(0.55, css(sky[1]));
  grad.addColorStop(1, css(sky[2]));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, HORIZON_Y + 1);
  // The last light: a pale disc low over the water, sinking as night comes.
  const sunY = 262 + p * 42;
  const sunAlpha = Math.max(0, 0.75 * (1 - p));
  if (sunAlpha > 0.01) {
    const sun = ctx.createRadialGradient(1050, sunY, 4, 1050, sunY, 90);
    sun.addColorStop(0, `rgba(255, 226, 180, ${sunAlpha.toFixed(3)})`);
    sun.addColorStop(0.5, `rgba(255, 205, 150, ${(sunAlpha * 0.45).toFixed(3)})`);
    sun.addColorStop(1, 'rgba(255, 205, 150, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(1050, sunY, 90, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint stars, only once the harbour is mostly dim.
  const starAlpha = starAlphaFor(settledCount());
  if (starAlpha > 0.01) {
    for (const star of stars) {
      const twinkle = 0.7 + 0.3 * Math.sin(game.time * 0.8 + star.tw);
      ctx.fillStyle = `rgba(251, 243, 223, ${(starAlpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWater(p) {
  const water = waterPaletteFor(p);
  const grad = ctx.createLinearGradient(0, HORIZON_Y, 0, H);
  grad.addColorStop(0, css(water[0]));
  grad.addColorStop(1, css(water[1]));
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);
  // Slow shimmer lines drifting across the water.
  ctx.strokeStyle = 'rgba(251, 243, 223, 0.07)';
  ctx.lineWidth = 2;
  for (const s of shimmers) {
    const x = ((s.x + game.time * s.speed) % (W + 200)) - 100;
    ctx.beginPath();
    ctx.moveTo(x, s.y);
    ctx.lineTo(x + s.len, s.y);
    ctx.stroke();
  }
  // Horizon glow where sky meets water.
  const horizon = ctx.createLinearGradient(0, HORIZON_Y - 14, 0, HORIZON_Y + 14);
  horizon.addColorStop(0, 'rgba(255, 205, 150, 0)');
  horizon.addColorStop(0.5, `rgba(255, 205, 150, ${(0.16 * (1 - p) + 0.03).toFixed(3)})`);
  horizon.addColorStop(1, 'rgba(255, 205, 150, 0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, HORIZON_Y - 14, W, 28);
}

function render() {
  const n = settledCount();
  const p = dim.paletteP;
  const exposure = dim.exposure;
  drawSky(p);
  drawWater(p);
  lighthouse.drawTower(ctx, exposure);
  buoys.draw(ctx, game.time, exposure);
  // The dimming veil: the scene darkens, but the beam and the lit buoys
  // are drawn after it, so they stay warm and visible to the end.
  const veil = (1 - exposure) * 0.55;
  if (veil > 0.005) {
    ctx.fillStyle = `rgba(12, 14, 34, ${veil.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  const beamAlpha = game.state === 'breathing' ? 0.55 + 0.45 * breath.pulse() : 0.85;
  lighthouse.drawBeam(ctx, beamWidthFor(n), beamColourFor(n), beamAlpha, 1050);
  lighthouse.drawLamp(ctx, beamWidthFor(n), beamColourFor(n), beamAlpha, exposure);
  buoys.drawSettledGlow(ctx, game.time);
  if (game.state === 'breathing') {
    breath.draw(ctx, W, H, exposure);
  }
  if (game.state === 'closing' || game.state === 'closed') {
    ctx.fillStyle = 'rgba(12, 14, 34, 0.18)';
    ctx.fillRect(0, 0, W, H);
  }
}

let lastNow = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  game.time += dt;
  frames += 1;

  if (!shotMode) {
    if (game.state === 'turning') {
      lighthouse.update(dt, input.keysHeld);
      const justSettled = buoys.update(dt, lighthouse.angle);
      if (justSettled) {
        const index = buoys.list.indexOf(justSettled);
        sound.chime(index);
        refreshTargets();
        updateCaptions();
        if (buoys.allSettled()) startBreathing();
      }
    } else if (game.state === 'breathing') {
      lighthouse.target = 0;
      lighthouse.easeToward(dt);
      const phase = breath.phase();
      sound.swell(phase.name, phase.t);
      if (breath.update(dt)) startClosing();
      updateCaptions();
    }
    // Ease light and sound toward their targets over about 3 seconds.
    const k = 1 - Math.exp(-dt * 1.1);
    dim.exposure += (dim.targetExposure - dim.exposure) * k;
    dim.gain += (dim.targetGain - dim.gain) * k;
    sound.setLevel(settledCount(), dt);
  }

  render();

  // Per-frame curve log for verification: exposure and gain must fall
  // smoothly and never rise while buoys settle.
  if (game.log.length < 4000) {
    game.log.push({
      t: Math.round(game.time * 100) / 100,
      n: settledCount(),
      exposure: Math.round(dim.exposure * 10000) / 10000,
      gain: Math.round(dim.gain * 10000) / 10000,
      cutoff: Math.round(cutoffFor(settledCount())),
    });
  }

  if (shotMode) {
    updateCaptions();
    if (frames >= 3) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

if (shotMode) {
  applyShot(shotName, game);
  refreshTargets();
  dim.exposure = dim.targetExposure;
  dim.gain = dim.targetGain;
  updateCaptions();
} else {
  refreshTargets();
  updateCaptions();
}

window.__lullock = game;
requestAnimationFrame(frame);
