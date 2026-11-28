# PIANO JS

![Version](https://img.shields.io/badge/version-2.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Stack](https://img.shields.io/badge/stack-Vanilla%20JS%20%7C%20Web%20Audio%20API-lightgrey)
![Deploy](https://img.shields.io/badge/deploy-Railway-blueviolet)

A browser-based virtual piano with audio synthesis, song playback, and switchable keyboard layouts. No frameworks, no bundler, just ES Modules and the Web Audio API.

## Overview

piano-js renders a playable piano keyboard in the browser. Notes are synthesized in real time using additive synthesis: each note is a stack of sine-wave partials (harmonics) defined in `config/pianoData.json`, each with an instant attack and an exponential decay. There is no sustain or release stage. Songs are stored as JSON sequences and played back through an instrument-agnostic player. The UI is intentionally minimal and runs entirely as a static site.

## Tech Stack

- Vanilla JavaScript (ES Modules)
- Web Audio API (`OscillatorNode`, `GainNode`, exponential decay envelope)
- CSS3 (custom properties, animations)
- [serve](https://github.com/vercel/serve) — static file server
- Railway — production deployment

## Getting Started

**Prerequisites:** Node.js (any version that runs `npx serve`; no other dependencies are installed)

```bash
git clone https://github.com/luangrezende/piano-js.git
cd piano-js
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project Structure

```
piano-js/
├── index.html              # Page markup
├── serve.json              # serve config (directory listing off)
├── config/
│   ├── pianoData.json      # Brand, key map (note, frequency, keyboard key) and harmonics
│   └── songsData.json      # Song registry shown in the selector
├── songs/piano/            # Song files (JSON sequences)
└── src/
    ├── main.js             # Entry point: loads config, builds the piano and controls
    ├── style.css
    ├── core/
    │   ├── api.js          # JSON fetch helper
    │   ├── audio.js        # Web Audio synthesis
    │   └── player.js       # Song playback
    ├── piano/piano.js      # Keyboard rendering, mouse/touch/keyboard input
    └── ui/controls.js      # Song selector, play button, layout and label toggles
```

## Keyboard Mapping

Notes can be played with the mouse, touch, or the computer keyboard (shortcuts with Ctrl, Alt or Meta held are ignored). The mapping comes from `config/pianoData.json`:

| Octave | White keys | Black keys |
|---|---|---|
| C4 to B4 | `A` C4, `S` D4, `D` E4, `F` F4, `G` G4, `H` A4, `J` B4 | `Q` C#4, `W` D#4, `E` F#4, `R` G#4, `T` A#4 |
| C5 to B5 | `K` C5, `L` D5, `;` E5, `Z` F5, `X` G5, `C` A5, `V` B5 | `Y` C#5, `U` D#5, `I` F#5, `O` G#5, `P` A#5 |

The "keys" / "notes" toggle switches the on-key labels between these shortcuts and note names, and "classic" / "clean" switches the layout.

## Deployment

```bash
npm start
```

Uses `${PORT:-3000}` — compatible with Railway and any platform that injects `$PORT` at runtime.

`${PORT:-3000}` is POSIX shell syntax and does not work in the Windows `cmd` shell that `npm` uses by default on Windows. On Windows, use `npm run dev` (fixed port 3000) or run `npx --yes serve -l 3000 .` directly with the port you want.

## Adding Songs

Songs are plain JSON files. Each entry in `musicSheet` defines which notes play simultaneously and for how long.

**1. Create the file** at `songs/piano/my-song.json`:

```json
{
  "title": "My Song - Artist Name",
  "musicSheet": [
    { "notes": ["E4"], "duration": 300 },
    { "notes": ["D4"], "duration": 300 },
    { "notes": ["C4", "E4"], "duration": 600 },
    { "notes": null, "duration": 200 }
  ]
}
```

- `notes` — array of note names (e.g. `"C4"`, `"F#3"`), or `null` for a rest
- `duration` — how long the step lasts in milliseconds
- `comment` fields are ignored by the player and can be used as section markers

**2. Register it** in `config/songsData.json`:

```json
{
  "songs": {
    "piano": [
      {
        "title": "My Song - Artist Name",
        "filepath": "songs/piano/my-song.json"
      }
    ]
  }
}
```

The song will appear in the selector automatically — no code changes required.

## License

MIT License. See [LICENSE](LICENSE).
