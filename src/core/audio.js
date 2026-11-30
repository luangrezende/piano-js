// ── Piano sound, made with the Web Audio API (no recorded samples)
//
// Each note is a stack of sine partials from config/pianoData.json. A real string is a little
// stiff, so its partials sit slightly above exact multiples (inharmonicity). The lowest partial
// uses two detuned oscillators, like the two or three strings a hammer hits, which gives the slow
// shimmer of a real piano. A short burst of filtered noise is the hammer knock.

const MASTER_VOLUME = 0.3;
const ATTACK = 0.004;
const QUICK_RELEASE = 0.03;
const MIDDLE_C = 261.63;
const MAX_PARTIAL_HZ = 12000;

let ctx;
let input;
let noise;
let sound;
let pedalDown = false;
const sustained = new Set();

export function configureSound(config) {
  sound = {
    inharmonicity: 0.0004,
    unisonCents: [-0.9, 0.9],
    release: 0.12,
    hammer: 0.18,
    reverb: { seconds: 2.2, mix: 0.16 },
    ...config,
  };
}

/** Browsers only start audio after a click or key press, so every caller awaits this first. */
export async function ready() {
  if (!ctx) build();
  if (ctx.state === 'suspended') await ctx.resume();
  return ctx;
}

function build() {
  ctx = new AudioContext({ latencyHint: 'interactive' });

  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 4;

  const reverb = ctx.createConvolver();
  reverb.buffer = roomEcho(sound.reverb.seconds);
  const wet = ctx.createGain();
  wet.gain.value = sound.reverb.mix;

  input = ctx.createGain();
  input.connect(master);
  input.connect(reverb);
  reverb.connect(wet);
  wet.connect(master);
  master.connect(limiter);
  limiter.connect(ctx.destination);

  noise = whiteNoise(0.1);
}

/** Starts a note at `when` (audio clock). Returns the voice, to stop it later. */
export function noteOn(freq, velocity = 0.8, when = ctx.currentTime) {
  const out = ctx.createGain();
  out.connect(input);

  const voice = { out, oscillators: [], released: false };
  const ringTime = Math.sqrt(MIDDLE_C / freq); // high strings are short and die sooner

  sound.harmonics.forEach(({ freqMult: n, amplitude, decay }, index) => {
    const partialHz = freq * n * Math.sqrt(1 + sound.inharmonicity * n * n);
    if (partialHz > MAX_PARTIAL_HZ) return;

    // Soft notes are darker: their upper partials lose more than the fundamental.
    const level = amplitude * velocity * (0.55 + 0.45 * velocity) ** index;
    const seconds = Math.max(0.08, decay * ringTime);
    const strings = index === 0 ? sound.unisonCents : [0];

    for (const cents of strings) {
      const osc = ctx.createOscillator();
      osc.frequency.value = partialHz * 2 ** (cents / 1200);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(level / strings.length, when + ATTACK);
      gain.gain.setTargetAtTime(0, when + ATTACK, seconds / 5);

      osc.connect(gain);
      gain.connect(out);
      osc.start(when);
      osc.stop(when + seconds + 0.1);
      voice.oscillators.push(osc);
    }
  });

  hammer(out, freq, velocity, when);
  return voice;
}

function hammer(destination, freq, velocity, when) {
  const knock = ctx.createBufferSource();
  knock.buffer = noise;

  const tone = ctx.createBiquadFilter();
  tone.type = 'bandpass';
  tone.frequency.value = Math.min(freq * 3, 6000);
  tone.Q.value = 0.9;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(sound.hammer * velocity, when);
  gain.gain.setTargetAtTime(0, when, 0.012);

  knock.connect(tone);
  tone.connect(gain);
  gain.connect(destination);
  knock.start(when);
  knock.stop(when + 0.1);
}

/** Key let go by a hand: the damper falls, unless the sustain pedal holds it. */
export function noteOff(voice) {
  if (!voice || voice.released) return;
  if (pedalDown) {
    sustained.add(voice);
    return;
  }
  releaseAt(voice, ctx.currentTime);
}

/** Damps a voice at `when` (audio clock), fading over `release` seconds. */
export function releaseAt(voice, when, release = sound.release) {
  if (!voice || voice.released) return;
  voice.released = true;

  voice.out.gain.setValueAtTime(1, when);
  voice.out.gain.setTargetAtTime(0, when, release / 4);
  stopOscillators(voice, when + release + 0.05);
}

/** Cuts a voice almost at once: a repeated key, or the song stopped. */
export function silence(voice) {
  if (!voice) return;
  voice.released = true;
  sustained.delete(voice);

  const now = ctx.currentTime;
  voice.out.gain.cancelScheduledValues(now);
  voice.out.gain.setValueAtTime(voice.out.gain.value, now);
  voice.out.gain.setTargetAtTime(0, now, QUICK_RELEASE / 3);
  stopOscillators(voice, now + QUICK_RELEASE + 0.05);
}

function stopOscillators(voice, when) {
  for (const osc of voice.oscillators) {
    try {
      osc.stop(when); // the last stop() wins, so this can cut a note short
    } catch {
      // already stopped
    }
  }
}

export function setPedal(down) {
  pedalDown = down;
  if (down || !ctx) return;

  for (const voice of sustained) releaseAt(voice, ctx.currentTime, sound.release * 2);
  sustained.clear();
}

function whiteNoise(seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A made-up room: stereo noise that fades out, used as the reverb's impulse response. */
function roomEcho(seconds) {
  const length = Math.ceil(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
  }
  return buffer;
}
