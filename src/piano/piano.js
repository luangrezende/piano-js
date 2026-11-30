// ── Piano: draws the keys and turns clicks, touches and key presses into notes

import { frequency, isBlack, keyRange, noteToMidi, transpose } from '../core/music.js';
import { noteOff, noteOn, ready, setPedal, silence } from '../core/audio.js';

const HAND_VELOCITY = 0.8;

export function buildPiano(pianoData) {
  const pianoElement = document.getElementById('piano');
  document.getElementById('piano-brand').textContent = pianoData.brand;
  document.getElementById('piano-signature').textContent = pianoData.signature;

  const [low, high] = pianoData.range;
  const keyboard = shortcutsFor(pianoData.shortcuts, low, high);
  const keys = new Map(); // note -> { el, label, down }
  const handVoices = new Map(); // note -> voice played by a hand

  let whiteCount = 0;
  for (const note of keyRange(low, high)) {
    const black = isBlack(note);
    const el = document.createElement('div');
    el.className = black ? 'key-black' : 'key-white';
    el.dataset.note = note;

    if (black) {
      // Sits on the line between the white key before it and the next one.
      el.style.left = `calc(${whiteCount} * (var(--white-key) + var(--key-gap)) - var(--black-key) / 2)`;
    } else {
      whiteCount++;
    }

    const label = document.createElement('span');
    label.className = `key-label key-label--${black ? 'black' : 'white'}`;
    label.dataset.keyboard = keyboard.labels.get(note) ?? '';
    label.dataset.note = note;
    label.textContent = label.dataset.keyboard;
    el.appendChild(label);

    pianoElement.appendChild(el);
    keys.set(note, { el, down: 0 });
  }

  function show(note, isDown) {
    const key = keys.get(note);
    if (!key) return;

    key.down = Math.max(0, key.down + (isDown ? 1 : -1));
    if (isDown) {
      key.el.classList.remove('active');
      void key.el.offsetWidth; // restart the press animation on a repeated note
    }
    key.el.classList.toggle('active', key.down > 0);
  }

  async function press(note, velocity = HAND_VELOCITY) {
    if (!keys.has(note)) return;
    show(note, true);
    await ready();

    silence(handVoices.get(note)); // the same key struck again cuts its last sound
    handVoices.set(note, noteOn(frequency(note), velocity));
  }

  function release(note) {
    if (!keys.has(note)) return;
    show(note, false);
    noteOff(handVoices.get(note));
    handVoices.delete(note);
  }

  listenToPointers(pianoElement, press, release);
  listenToKeyboard(keyboard.notes, press, release);

  return { show };
}

/**
 * Keyboard shortcuts from config/pianoData.json, plus Shift for one octave lower.
 * Returns the note for each key and the text printed on each piano key.
 */
function shortcutsFor(shortcuts, low, high) {
  const notes = new Map();
  const labels = new Map();
  const inRange = (note) => noteToMidi(note) >= noteToMidi(low) && noteToMidi(note) <= noteToMidi(high);

  for (const [note, key] of Object.entries(shortcuts)) {
    notes.set(keyCode(key), note);
    if (inRange(note)) labels.set(note, key.toUpperCase());
  }

  for (const [note, key] of Object.entries(shortcuts)) {
    const lower = transpose(note, -12);
    if (inRange(lower) && !labels.has(lower)) labels.set(lower, `⇧${key.toUpperCase()}`);
  }

  return { notes, labels };
}

/** The physical key, so "a" and ";" work on any keyboard layout (on ABNT2, ";" is the Ç key). */
function keyCode(key) {
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^\d$/.test(key)) return `Digit${key}`;
  const named = { ';': 'Semicolon', ',': 'Comma', '.': 'Period', '/': 'Slash', '[': 'BracketLeft', ']': 'BracketRight' };
  if (named[key]) return named[key];
  throw new Error(`No key code for shortcut "${key}"`);
}

function listenToPointers(pianoElement, press, release) {
  const fingers = new Map(); // pointerId -> note under it

  const noteAt = (event) => event.target.closest('[data-note]')?.dataset.note;

  pianoElement.addEventListener('pointerdown', (event) => {
    const note = noteAt(event);
    if (!note) return;

    event.preventDefault();
    // Touch pointers stick to the first key; letting go lets a finger slide across the keys.
    event.target.releasePointerCapture?.(event.pointerId);
    fingers.set(event.pointerId, note);
    press(note);
  });

  pianoElement.addEventListener('pointerover', (event) => {
    if (!fingers.has(event.pointerId)) return;

    const note = noteAt(event);
    const previous = fingers.get(event.pointerId);
    if (!note || note === previous) return;

    if (previous) release(previous);
    fingers.set(event.pointerId, note);
    press(note);
  });

  pianoElement.addEventListener('pointerleave', (event) => {
    const previous = fingers.get(event.pointerId);
    if (previous) release(previous);
    if (fingers.has(event.pointerId)) fingers.set(event.pointerId, null);
  });

  const lift = (event) => {
    const previous = fingers.get(event.pointerId);
    if (previous) release(previous);
    fingers.delete(event.pointerId);
  };

  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
}

function listenToKeyboard(shortcutNotes, press, release) {
  const held = new Map(); // event.code -> note, so letting go of Shift doesn't strand a key

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.('select, input, textarea')) return;

    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) setPedal(true);
      return;
    }

    if (event.repeat) return;
    const base = shortcutNotes.get(event.code);
    if (!base) return;

    event.preventDefault();
    const note = event.shiftKey ? transpose(base, -12) : base;
    held.set(event.code, note);
    press(note);
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      setPedal(false);
      return;
    }

    const note = held.get(event.code);
    if (!note) return;
    held.delete(event.code);
    release(note);
  });

  window.addEventListener('blur', () => {
    setPedal(false);
    for (const note of held.values()) release(note);
    held.clear();
  });
}
