// Sound for Harbour Light, all synthesised in the browser: no audio files,
// no network. A soft pad, slow water laps, one bell per settled buoy, and a
// low swell under the breathing cue. The whole mix quiets as buoys settle:
// master gain follows 0.5 * 0.88^n and the pad's low-pass closes 1200 -> 400 Hz,
// both eased over about 3 seconds so nothing ever jumps.

import { gainFor, cutoffFor } from './dim.js';

export function createSound() {
  let ctx = null;
  let master = null;
  let padFilter = null;
  let padGain = null;
  let lapGain = null;
  let swellOsc = null;
  let swellGain = null;
  let started = false;

  function makeNoiseBuffer() {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startPad() {
    // Two detuned oscillators, sine and triangle, through one low-pass.
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1200;
    padFilter.Q.value = 0.4;
    padGain = ctx.createGain();
    padGain.gain.value = 0.16;
    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 110;
    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 164.81;
    oscB.detune.value = 4;
    const oscC = ctx.createOscillator();
    oscC.type = 'sine';
    oscC.frequency.value = 220;
    oscC.detune.value = -3;
    const gainC = ctx.createGain();
    gainC.gain.value = 0.35;
    oscA.connect(padFilter);
    oscB.connect(padFilter);
    oscC.connect(gainC);
    gainC.connect(padFilter);
    padFilter.connect(padGain);
    padGain.connect(master);
    oscA.start();
    oscB.start();
    oscC.start();
  }

  function startLaps() {
    // Looped filtered noise, its gain breathing slowly like water on stone.
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer();
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    lapGain = ctx.createGain();
    lapGain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain);
    lfoGain.connect(lapGain.gain);
    noise.connect(filter);
    filter.connect(lapGain);
    lapGain.connect(master);
    noise.start();
    lfo.start();
  }

  function startSwell() {
    // A low sine for the breathing cue, silent until a breath begins.
    swellOsc = ctx.createOscillator();
    swellOsc.type = 'sine';
    swellOsc.frequency.value = 220;
    swellGain = ctx.createGain();
    swellGain.gain.value = 0;
    swellOsc.connect(swellGain);
    swellGain.connect(master);
    swellOsc.start();
  }

  return {
    /** Create the audio graph on the first gesture; safe to call any time. */
    ensure() {
      if (started) {
        if (ctx && ctx.state === 'suspended') void ctx.resume();
        return;
      }
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        ctx = new AudioContextClass();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
        startPad();
        startLaps();
        startSwell();
        started = true;
      } catch {
        ctx = null;
      }
    },
    get ready() {
      return started && ctx !== null;
    },
    /** Ease master gain and pad cutoff toward the settled-count targets. */
    setLevel(n, dt) {
      if (!ctx || !master || !padFilter) return;
      const targetGain = gainFor(n);
      const targetCutoff = cutoffFor(n);
      // Ease with a time constant near 1 second: settled in about 3 seconds.
      const k = 1 - Math.exp(-dt * 1.1);
      master.gain.value += (targetGain - master.gain.value) * k;
      padFilter.frequency.value += (targetCutoff - padFilter.frequency.value) * k;
    },
    /** One soft bell per settled buoy; each a little lower and softer. */
    chime(settledIndex) {
      if (!ctx || !master) return;
      const now = ctx.currentTime;
      const base = 660 * Math.pow(0.94, settledIndex);
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.exponentialRampToValueAtTime(0.22 * Math.pow(0.94, settledIndex), now + 0.02);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 3);
      out.connect(master);
      const tone = ctx.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = base;
      tone.connect(out);
      const third = ctx.createOscillator();
      third.type = 'sine';
      third.frequency.value = base * 3;
      const thirdGain = ctx.createGain();
      thirdGain.gain.value = 0.3;
      third.connect(thirdGain);
      thirdGain.connect(out);
      tone.start(now);
      third.start(now);
      tone.stop(now + 3.1);
      third.stop(now + 3.1);
    },
    /** Breathing swell: frequency rises on the inhale, falls on the exhale. */
    swell(phase, phaseT) {
      if (!ctx || !swellOsc || !swellGain) return;
      const now = ctx.currentTime;
      if (phase === 'in') {
        swellOsc.frequency.setTargetAtTime(330, now, 0.4);
        swellGain.gain.setTargetAtTime(0.10, now, 0.8);
      } else if (phase === 'hold') {
        swellGain.gain.setTargetAtTime(0.08, now, 0.5);
      } else {
        swellOsc.frequency.setTargetAtTime(220, now, 0.5);
        swellGain.gain.setTargetAtTime(0.05, now, 1.0);
      }
      void phaseT;
    },
    quietSwell() {
      if (!ctx || !swellGain) return;
      swellGain.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
    },
  };
}
