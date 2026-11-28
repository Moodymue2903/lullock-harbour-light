// Dimming curves for Harbour Light: how the harbour darkens and quiets as
// buoys settle. Everything moves in small smooth steps, never a jump.
// settled n runs 0..7. Exposure 1.00 -> 0.37, master gain 0.50 -> ~0.20,
// pad low-pass 1200 Hz -> 400 Hz. Palette progress p runs 0 (dusk) -> 1 (deep night).

export const BUOY_COUNT = 7;

/** Scene exposure for n settled buoys: 1 - 0.09n. */
export function exposureFor(n) {
  return 1 - 0.09 * n;
}

/** Master gain for n settled buoys: 0.5 * 0.88^n. */
export function gainFor(n) {
  return 0.5 * Math.pow(0.88, n);
}

/** Pad low-pass cutoff in Hz for n settled buoys: 1200 -> 400. */
export function cutoffFor(n) {
  return 1200 * Math.pow(400 / 1200, n / BUOY_COUNT);
}

/** Beam cone width in bearing degrees for n settled buoys: 24 -> 18. */
export function beamWidthFor(n) {
  return 24 - (6 * n) / BUOY_COUNT;
}

/** Beam colour warms as the harbour darkens: (255,214,150) -> (255,190,120). */
export function beamColourFor(n) {
  const t = n / BUOY_COUNT;
  return [
    255,
    Math.round(214 - 24 * t),
    Math.round(150 - 30 * t),
  ];
}

/** Faint stars fade in only once at least 5 buoys are settled. */
export function starAlphaFor(n) {
  if (n < 5) return 0;
  return Math.min(1, (n - 5) / 2) * 0.75;
}

// Sky and water palettes at three points of the evening: bright dusk (p=0),
// mauve middle (p=0.5), deep indigo (p=1). Each palette is [top, middle, horizon]
// for the sky and [shallow, deep] for the water.
const SKY_KEYS = [
  [[246, 195, 154], [238, 157, 138], [217, 127, 136]],
  [[141, 111, 158], [160, 106, 142], [196, 122, 126]],
  [[29, 35, 64], [44, 42, 85], [74, 53, 96]],
];
const WATER_KEYS = [
  [[127, 168, 160], [79, 125, 132]],
  [[93, 125, 136], [61, 90, 107]],
  [[44, 62, 85], [29, 44, 68]],
];

function lerpChannel(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function lerpTriple(a, b, t) {
  return [lerpChannel(a[0], b[0], t), lerpChannel(a[1], b[1], t), lerpChannel(a[2], b[2], t)];
}

/** Interpolate a keyed palette at progress p (0..1) between its three keys. */
function paletteAt(keys, p) {
  const clamped = Math.max(0, Math.min(1, p));
  const segment = clamped < 0.5 ? 0 : 1;
  const t = clamped < 0.5 ? clamped * 2 : (clamped - 0.5) * 2;
  const out = [];
  for (let i = 0; i < keys[0].length; i += 1) {
    out.push(lerpTriple(keys[segment][i], keys[segment + 1][i], t));
  }
  return out;
}

export function skyPaletteFor(p) {
  return paletteAt(SKY_KEYS, p);
}

export function waterPaletteFor(p) {
  return paletteAt(WATER_KEYS, p);
}

/** CSS colour string from an [r, g, b] triple. */
export function css(triple, alpha) {
  if (alpha === undefined) return `rgb(${triple[0]},${triple[1]},${triple[2]})`;
  return `rgba(${triple[0]},${triple[1]},${triple[2]},${alpha})`;
}

/** Dim a colour triple toward dusk by exposure (1 = full light). */
export function shade(triple, exposure) {
  return [
    Math.round(triple[0] * (0.35 + 0.65 * exposure)),
    Math.round(triple[1] * (0.35 + 0.65 * exposure)),
    Math.round(triple[2] * (0.35 + 0.65 * exposure)),
  ];
}
