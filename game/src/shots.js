import { exposureFor, gainFor } from './dim.js';

// Deterministic screenshot scenes: ?shot=start|mid|late|breath&seed=1 sets the
// settled count and the beam angle exactly, so the same URL always renders the
// same frame. The scene is drawn at its final dimming level straight away —
// no slow ease-in — so a screenshot catches the settled state, not a fade.

export function applyShot(name, game) {
  const { buoys, lighthouse, breath, dim } = game;
  const settledAt = { start: 0, mid: 3, late: 7, breath: 7 };
  const count = settledAt[name] === undefined ? 0 : settledAt[name];
  buoys.list.forEach((buoy, index) => {
    buoy.settled = index < count;
    buoy.hold = buoy.settled ? 2 : 0;
  });
  if (name === 'start') {
    lighthouse.angle = -25;
    lighthouse.target = -25;
    lighthouse.velocity = 0;
  } else {
    lighthouse.angle = 0;
    lighthouse.target = 0;
    lighthouse.velocity = 0;
  }
  // Snap the dimming and quieting straight to their settled-count targets.
  dim.targetExposure = exposureFor(count);
  dim.exposure = dim.targetExposure;
  dim.targetGain = gainFor(count);
  dim.gain = dim.targetGain;
  dim.paletteP = count / 7;
  if (name === 'breath') {
    game.state = 'breathing';
    breath.start();
    breath.index = 1; // second breath, as the caption says
    breath.elapsed = 2; // mid-inhale, circle half grown
    breath.active = true;
    breath.done = false;
    game.sound.quietSwell();
  } else {
    game.state = 'turning';
  }
  return count;
}
