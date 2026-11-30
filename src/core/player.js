// ── Song player
//
// Notes are booked on the audio clock a little ahead of time, so both hands stay in time even
// when the page is busy. The keys move with plain timers, which only need to look right.

import { fetchJSON } from './api.js';
import { frequency, parseSong } from './music.js';
import { noteOn, ready, releaseAt, silence } from './audio.js';

const LOOKAHEAD = 0.15; // seconds booked in advance
const TICK_MS = 25;
const LEAD_IN = 0.12;
const GAP = 0.94; // a note lets go just before the next one, like a real finger

let current = null;

export function stopSong() {
  current?.stop();
  current = null;
}

/** `showKey(note, down)` moves a key on screen. Resolves when the song ends or stops. */
export async function playSong(filepath, showKey) {
  stopSong();

  const song = parseSong(await fetchJSON(filepath));
  const ctx = await ready();
  const start = ctx.currentTime + LEAD_IN;

  const voices = [];
  const timers = new Set();
  const down = new Map();
  let next = 0;
  let finish;
  const finished = new Promise((resolve) => (finish = resolve));

  const at = (time, action) => {
    const id = setTimeout(() => {
      timers.delete(id);
      action();
    }, Math.max(0, (time - ctx.currentTime) * 1000));
    timers.add(id);
  };

  const press = (note) => {
    down.set(note, (down.get(note) ?? 0) + 1);
    showKey(note, true);
  };

  const lift = (note) => {
    const count = (down.get(note) ?? 1) - 1;
    if (count > 0) down.set(note, count);
    else down.delete(note);
    showKey(note, false);
  };

  const run = {
    stop({ cut = true } = {}) {
      clearInterval(loop);
      timers.forEach(clearTimeout);
      timers.clear();
      if (cut) voices.forEach(silence);
      for (const [note, count] of down) for (let i = 0; i < count; i++) showKey(note, false);
      down.clear();
      finish();
    },
  };

  const book = () => {
    const horizon = ctx.currentTime + LOOKAHEAD;

    while (next < song.events.length && start + song.events[next].time < horizon) {
      const event = song.events[next++];
      const time = start + event.time;
      const end = time + event.duration * GAP;

      for (const note of event.notes) {
        const voice = noteOn(frequency(note), event.velocity, time);
        releaseAt(voice, end, song.release);
        voices.push(voice);
        at(time, () => press(note));
        at(end, () => lift(note));
      }
    }

    // At the natural end the last notes are left to ring out instead of being cut.
    if (next >= song.events.length && ctx.currentTime > start + song.length + song.release) {
      run.stop({ cut: false });
      if (current === run) current = null;
    }
  };

  const loop = setInterval(book, TICK_MS);
  current = run;
  book();
  return finished;
}
