/**
 * Synthesizes the interface sounds: keys, latches, flaps and short device tones.
 * Run from the project root: node scripts/make-sounds.js
 */
const fs = require('fs');
const path = require('path');

const RATE = 44100;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

let seed = 7;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const track = (seconds) => new Float64Array(Math.round(seconds * RATE));
const each = (out, at, seconds, sample) => {
  const start = Math.round(at * RATE);
  const end = Math.min(out.length, start + Math.round(seconds * RATE));
  for (let i = start; i < end; i++) out[i] += sample((i - start) / RATE);
};

/** A struck piece of plastic or metal: a noise tick plus resonances [Hz, level, decay seconds]. */
const strike = (out, at, level, modes, tick = 0.5, tickDecay = 0.0012) => {
  let low = 0;
  each(out, at, 0.25, (t) => {
    const n = noise();
    low += 0.45 * (n - low);
    const body = modes.reduce((sum, [hz, gain, decay]) => sum + gain * Math.exp(-t / decay) * Math.sin(2 * Math.PI * hz * t), 0);
    return level * Math.min(1, t / 0.0002) * (body + tick * Math.exp(-t / tickDecay) * (n - low * 0.6));
  });
};

const KEY_DOWN = [[420, 0.5, 0.011], [1350, 0.45, 0.006], [2650, 0.4, 0.004], [4300, 0.2, 0.002]];
const KEY_UP = [[620, 0.3, 0.007], [1900, 0.4, 0.004], [3700, 0.35, 0.0025]];
const LATCH = [[190, 0.35, 0.026], [430, 0.85, 0.02], [920, 0.6, 0.012], [1900, 0.4, 0.007]];
const CATCH = [[540, 0.4, 0.012], [1480, 0.45, 0.009], [2900, 0.35, 0.007], [5100, 0.15, 0.004]];
const FLAP = [[720, 0.4, 0.006], [1600, 0.4, 0.004], [3100, 0.25, 0.003]];

/** A plain device tone: a hollow, slightly rounded square wave with a hard start and a short release. */
const tone = (out, at, seconds, hz, level, toHz = hz) => {
  let phase = 0;
  each(out, at, seconds, (t) => {
    phase += (2 * Math.PI * (hz + (toHz - hz) * (t / seconds))) / RATE;
    const wave = Math.sin(phase) + 0.3 * Math.sin(3 * phase) + 0.12 * Math.sin(5 * phase);
    const envelope = Math.min(1, t / 0.002) * Math.min(1, (seconds - t) / 0.018) * (0.55 + 0.45 * Math.exp(-t / 0.04));
    return level * envelope * wave;
  });
};

const sounds = {
  // Key cap: down, then the cap returns
  click: () => {
    const out = track(0.11);
    strike(out, 0, 1, KEY_DOWN);
    strike(out, 0.052, 0.42, KEY_UP, 0.35);
    return out;
  },
  // A switch of the bank drops and the latch catches it
  timer: () => {
    const out = track(0.2);
    strike(out, 0, 0.55, KEY_DOWN);
    strike(out, 0.026, 1, LATCH, 0.45, 0.002);
    strike(out, 0.07, 0.4, CATCH, 0.3);
    return out;
  },
  // Key, then two rising tones
  complete: () => {
    const out = track(0.3);
    strike(out, 0, 0.9, KEY_DOWN);
    tone(out, 0.045, 0.07, 987.77, 0.36);
    tone(out, 0.125, 0.13, 1479.98, 0.36);
    return out;
  },
  // The same two tones backwards
  undo: () => {
    const out = track(0.25);
    strike(out, 0, 0.8, KEY_UP, 0.45);
    tone(out, 0.04, 0.06, 1479.98, 0.26);
    tone(out, 0.11, 0.09, 987.77, 0.26);
    return out;
  },
  // A drawer shutting
  delete: () => {
    const out = track(0.26);
    tone(out, 0, 0.07, 520, 0.3, 260);
    strike(out, 0.062, 1, LATCH, 0.6, 0.003);
    strike(out, 0.12, 0.25, KEY_UP, 0.3);
    return out;
  },
  // The flaps turn over, slow down and stop, then the device plays its call
  fanfare: () => {
    const out = track(1.45);
    let at = 0;
    for (let i = 0; i < 15; i++) {
      const pitch = 0.92 + 0.08 * (noise() + 1);
      strike(out, at, 0.4 + 0.15 * (noise() + 1) * 0.5, FLAP.map(([hz, gain, decay]) => [hz * pitch, gain, decay]), 0.5);
      at += 0.026 + 0.0016 * i;
    }
    strike(out, at + 0.02, 0.9, LATCH, 0.45, 0.002);
    const start = at + 0.09;
    [739.99, 987.77, 1244.51].forEach((hz, i) => tone(out, start + i * 0.085, 0.072, hz, 0.3));
    tone(out, start + 0.255, 0.3, 1479.98, 0.32);
    return out;
  },
};

const PEAK = 0.85;
for (const [name, make] of Object.entries(sounds)) {
  seed = 7;
  const samples = make();
  const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => {
    const fade = Math.min(1, (samples.length - 1 - i) / 200);
    data.writeInt16LE(Math.round((value / peak) * PEAK * fade * 32767), 44 + i * 2);
  });
  fs.writeFileSync(path.join(OUT, `${name}.wav`), data);
}
