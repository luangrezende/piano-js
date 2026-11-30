import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  frequency,
  keyRange,
  normalizeNote,
  noteToMidi,
  parseSong,
  voiceLengths,
} from '../src/core/music.js';

const readJSON = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

test('note names map to MIDI numbers and frequencies', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(frequency('A4'), 440);
  assert.ok(Math.abs(frequency('C4') - 261.63) < 0.01);
  assert.throws(() => noteToMidi('H2'), /Unknown note/);
});

test('flats are written as the sharps on the keyboard', () => {
  assert.equal(normalizeNote('Bb4'), 'A#4');
  assert.equal(normalizeNote('Eb5'), 'D#5');
  assert.equal(normalizeNote('F#3'), 'F#3');
});

test('a key range includes both ends', () => {
  const octave = keyRange('C4', 'C5');
  assert.equal(octave.length, 13);
  assert.equal(octave[0], 'C4');
  assert.equal(octave.at(-1), 'C5');
  assert.equal(keyRange('C3', 'C6').length, 37);
});

test('a two-hand sheet becomes timed events', () => {
  const song = parseSong({
    bpm: 120,
    voices: { right: ['C5:1 r:1/2 D5:1/2'], left: ['C3+G3:2'] },
  });

  assert.equal(song.length, 1);
  assert.deepEqual(
    song.events.map((e) => [e.time, e.duration, e.notes.join('+')]),
    [
      [0, 0.5, 'C5'],
      [0, 1, 'C3+G3'],
      [0.75, 0.25, 'D5'],
    ]
  );
  assert.ok(song.events.find((e) => e.notes[0] === 'C3').velocity < song.events[0].velocity);
});

test('a tie keeps the previous note ringing', () => {
  const song = parseSong({ bpm: 60, voices: { right: ['E4:2', '~:3', 'r:1'] } });
  assert.equal(song.events.length, 1);
  assert.equal(song.events[0].duration, 5);
  assert.equal(song.length, 6);
  assert.throws(() => parseSong({ bpm: 60, voices: { right: ['r:1 ~:1'] } }), /Bad token "~:1"/);
});

test('the old step format still plays', () => {
  const song = parseSong({
    musicSheet: [
      { comment: 'intro' },
      { notes: ['A4', 'E5'], duration: 500 },
      { notes: [], duration: 250 },
      { notes: ['Bb4'], duration: 250 },
    ],
  });

  assert.equal(song.length, 1);
  assert.deepEqual(song.events.map((e) => [e.time, e.notes.join('+')]), [
    [0, 'A4+E5'],
    [0.75, 'A#4'],
  ]);
});

test('a typo in a sheet says where it is', () => {
  assert.throws(
    () => parseSong({ bpm: 100, voices: { left: ['C3:1', 'C3:1 G3'] } }),
    /Bad token "G3" in left, bar 2/
  );
  assert.throws(() => parseSong({ voices: {} }), /needs "bpm"/);
});

test('every song in the list fits the keyboard and both hands end together', () => {
  const piano = readJSON('config/pianoData.json');
  const [low, high] = piano.range.map(noteToMidi);
  const { songs } = readJSON('config/songsData.json');

  assert.ok(songs.piano.length >= 6);
  for (const { title, filepath } of songs.piano) {
    const data = readJSON(filepath);
    const song = parseSong(data);

    assert.ok(song.events.length > 0, `${title} has no notes`);
    for (const event of song.events) {
      for (const note of event.notes) {
        const midi = noteToMidi(note);
        assert.ok(midi >= low && midi <= high, `${title}: ${note} is off the keyboard`);
      }
    }

    if (data.voices) {
      const totals = Object.values(voiceLengths(data)).map((bars) => bars.reduce((a, b) => a + b, 0));
      assert.ok(totals.every((t) => t === totals[0]), `${title}: hands end at ${totals.join(' / ')} beats`);
    }
  }
});
