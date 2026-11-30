import { fetchJSON } from './core/api.js';
import { configureSound } from './core/audio.js';
import { buildPiano } from './piano/piano.js';
import {
  fitToScreen,
  setupLabelToggle,
  setupLanguage,
  setupLayoutSelector,
  setupSongs,
} from './ui/controls.js';

async function init() {
  const [pianoData, songsData] = await Promise.all([
    fetchJSON('config/pianoData.json'),
    fetchJSON('config/songsData.json'),
  ]);

  configureSound(pianoData.sound);
  const piano = buildPiano(pianoData);

  setupSongs(songsData.songs.piano ?? [], piano);
  setupLayoutSelector();
  setupLabelToggle();
  setupLanguage();

  await document.fonts?.ready;
  fitToScreen();
}

init();
