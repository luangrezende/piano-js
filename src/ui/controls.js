// ── UI controls: song selector, play button, skins, labels and language

import { playSong, stopSong } from '../core/player.js';

const TEXT = {
  pt: {
    hint: 'Clique ou use o teclado · Shift toca uma oitava abaixo · Espaço é o pedal',
    play: 'Tocar',
    stop: 'Parar',
  },
  en: {
    hint: 'Click or use your keyboard · Shift plays an octave lower · Space is the sustain pedal',
    play: 'Play',
    stop: 'Stop',
  },
};

let language = 'pt';

export function setupSongs(songs, piano) {
  const songList = document.getElementById('song-list');
  const playButton = document.getElementById('play-btn');
  const playIcon = document.getElementById('play-icon');

  songList.replaceChildren(
    ...songs.map((song) => {
      const option = document.createElement('option');
      option.textContent = song.title;
      option.value = song.filepath;
      return option;
    })
  );

  const setPlaying = (playing) => {
    playButton.classList.toggle('playing', playing);
    playIcon.innerHTML = playing ? '&#9646;&#9646;' : '&#9654;';
    playButton.title = TEXT[language][playing ? 'stop' : 'play'];
    songList.disabled = playing;
  };

  playButton.addEventListener('click', async () => {
    if (playButton.classList.contains('playing')) {
      stopSong();
      return;
    }

    setPlaying(true);
    try {
      await playSong(songList.value, piano.show);
    } catch (error) {
      console.error(error);
    } finally {
      setPlaying(false);
      playButton.blur(); // so Space goes back to being the pedal
    }
  });

  setPlaying(false);
}

function pills(selector, onPick) {
  const buttons = document.querySelectorAll(selector);
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.toggle('active', b === button));
      onPick(button);
    })
  );
}

export function setupLayoutSelector() {
  const wrapper = document.getElementById('piano-wrapper');
  pills('.layout-selector__btn', (button) =>
    wrapper.classList.toggle('layout--clean', button.dataset.layout === 'clean')
  );
}

export function setupLabelToggle() {
  pills('.label-toggle__btn', (button) => {
    const field = button.dataset.labels; // "keyboard" or "note"
    document.querySelectorAll('.key-label').forEach((label) => {
      label.textContent = label.dataset[field];
    });
  });
}

export function setupLanguage() {
  const apply = (lang) => {
    language = TEXT[lang] ? lang : 'pt';
    document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
    document.getElementById('hint').textContent = TEXT[language].hint;
    document.querySelectorAll('.language-selector__btn').forEach((b) =>
      b.classList.toggle('active', b.dataset.lang === language)
    );
    const playing = document.getElementById('play-btn').classList.contains('playing');
    document.getElementById('play-btn').title = TEXT[language][playing ? 'stop' : 'play'];
  };

  pills('.language-selector__btn', (button) => {
    apply(button.dataset.lang);
    try {
      localStorage.setItem('piano-language', language);
    } catch {
      // storage can be blocked; the choice just won't be remembered
    }
  });

  let saved = null;
  try {
    saved = localStorage.getItem('piano-language');
  } catch {
    // same as above
  }
  apply(saved ?? (navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en'));
}

/** Shrinks the piano on small screens instead of cutting it off. */
export function fitToScreen() {
  const wrapper = document.getElementById('piano-wrapper');

  const fit = () => {
    const width = wrapper.offsetWidth;
    const height = wrapper.offsetHeight;
    const scale = Math.min(1, (window.innerWidth - 24) / width, (window.innerHeight - 120) / height);
    wrapper.style.setProperty('--piano-scale', Math.max(0.2, scale).toFixed(3));
  };

  window.addEventListener('resize', fit);
  fit();
}
