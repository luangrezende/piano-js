// ── Music helpers: note names, frequencies and song sheets. No DOM, no audio.

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
const NOTE_PATTERN = /^([A-G])([#b]?)(\d)$/;

export const DEFAULT_RELEASE = 0.15;

export function noteToMidi(note) {
  const match = NOTE_PATTERN.exec(String(note).trim());
  if (!match) throw new Error(`Unknown note "${note}"`);

  const name = FLATS[match[1] + match[2]] ?? match[1] + match[2];
  const index = NOTE_NAMES.indexOf(name);
  if (index < 0) throw new Error(`Unknown note "${note}"`);

  return (Number(match[3]) + 1) * 12 + index;
}

export function midiToNote(midi) {
  return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

/** Writes any spelling ("Bb4", " a#4") the way the keyboard names it ("A#4"). */
export function normalizeNote(note) {
  return midiToNote(noteToMidi(note));
}

/** Equal temperament, A4 = 440 Hz. */
export function frequency(note) {
  return 440 * 2 ** ((noteToMidi(note) - 69) / 12);
}

export function isBlack(note) {
  return normalizeNote(note).includes('#');
}

export function transpose(note, semitones) {
  return midiToNote(noteToMidi(note) + semitones);
}

/** Every note from `from` to `to`, both included. */
export function keyRange(from, to) {
  const notes = [];
  for (let midi = noteToMidi(from); midi <= noteToMidi(to); midi++) {
    notes.push(midiToNote(midi));
  }
  return notes;
}

/** "1", "1/2", "3/2" or "1.5" beats. */
export function parseBeats(text) {
  const value = String(text).includes('/')
    ? String(text).split('/').map(Number).reduce((a, b) => a / b)
    : Number(text);

  if (!Number.isFinite(value) || value <= 0) throw new Error(`Bad length "${text}"`);
  return value;
}

/**
 * Turns a song file into timed events: { time, duration } in seconds.
 *
 * Sheet format (one string per bar, tokens split by spaces):
 *   { "bpm": 112, "voices": { "right": ["D5:1 G4:1/2 A4:1/2"], "left": ["G3+B3+D4:2 A3:1"] } }
 * A token is NOTE:BEATS, NOTE+NOTE:BEATS for a chord, r:BEATS for a rest
 * or ~:BEATS to keep the previous note ringing across a bar line.
 *
 * The older format is still read: { "musicSheet": [{ "notes": ["E4"], "duration": 300 }] }
 */
export function parseSong(data) {
  if (Array.isArray(data?.musicSheet)) return parseStepSheet(data);
  if (!data?.voices || !(data.bpm > 0)) {
    throw new Error('A song needs "bpm" and "voices", or a "musicSheet"');
  }

  const secondsPerBeat = 60 / data.bpm;
  const events = [];
  let length = 0;

  for (const [voice, bars] of Object.entries(data.voices)) {
    const velocity = data.velocity?.[voice] ?? (voice === 'left' ? 0.55 : 0.8);
    let beat = 0;
    let last = null; // the note a "~" tie keeps ringing

    bars.forEach((bar, barIndex) => {
      for (const token of bar.trim().split(/\s+/).filter(Boolean)) {
        const [what, beats, extra] = token.split(':');
        const bad = () => new Error(`Bad token "${token}" in ${voice}, bar ${barIndex + 1}`);
        if (!what || beats === undefined || extra !== undefined) throw bad();

        const length = parseBeats(beats);
        if (what === '~') {
          if (!last) throw bad();
          last.duration += length * secondsPerBeat;
        } else if (what === 'r') {
          last = null;
        } else {
          last = {
            time: beat * secondsPerBeat,
            duration: length * secondsPerBeat,
            notes: what.split('+').map(normalizeNote),
            velocity,
          };
          events.push(last);
        }
        beat += length;
      }
    });

    length = Math.max(length, beat * secondsPerBeat);
  }

  events.sort((a, b) => a.time - b.time);
  return { title: data.title ?? '', events, length, release: data.release ?? DEFAULT_RELEASE };
}

function parseStepSheet(data) {
  const events = [];
  let time = 0;

  for (const step of data.musicSheet) {
    if (!('duration' in step)) continue; // { "comment": ... } section markers

    const duration = step.duration / 1000;
    if (step.notes?.length) {
      events.push({ time, duration, notes: step.notes.map(normalizeNote), velocity: 0.8 });
    }
    time += duration;
  }

  return { title: data.title ?? '', events, length: time, release: data.release ?? DEFAULT_RELEASE };
}

/** Total beats written for each voice, so a sheet can be checked bar by bar. */
export function voiceLengths(data) {
  return Object.fromEntries(
    Object.entries(data.voices ?? {}).map(([voice, bars]) => [
      voice,
      bars.map((bar) =>
        bar.trim().split(/\s+/).filter(Boolean)
          .reduce((sum, token) => sum + parseBeats(token.split(':')[1]), 0)
      ),
    ])
  );
}
