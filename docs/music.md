# Sound and song files

[Back to Piano JS](../README.md)

## How the sound is made

Each note is a stack of sine partials, set in `config/pianoData.json` under `sound`:

| Setting | What it does |
|---|---|
| `harmonics` | Level and decay time of each partial (1x, 2x, 3x… the note frequency). Higher notes die faster, like real strings. |
| `inharmonicity` | Stretches the upper partials a little (`f·n·√(1 + B·n²)`), which is what makes a piano string sound like a piano and not an organ. |
| `unisonCents` | The fundamental is played by two oscillators a hair out of tune, the way a piano has two or three strings per note. |
| `hammer` | A short burst of filtered noise at the start of each note, the felt hitting the string. |
| `release` | How long a note takes to fade after you let go. |
| `reverb` | A small room, made from a generated impulse response (no audio files). |

How hard a note is played also changes its color: soft notes lose more of the upper partials than loud ones. Everything goes through a gentle compressor so a big chord doesn't clip.

## Writing a song

Songs live in `songs/piano/`. A sheet has a tempo and one list of bars per hand:

```json
{
  "title": "Minuet in G - Christian Petzold",
  "bpm": 112,
  "release": 0.15,
  "velocity": { "right": 0.75, "left": 0.5 },
  "voices": {
    "right": ["D5:1 G4:1/2 A4:1/2 B4:1/2 C5:1/2", "D5:1 G4:1 G4:1"],
    "left":  ["G3+B3+D4:2 A3:1",                 "B3:3"]
  }
}
```

Each bar is a string of tokens, `WHAT:BEATS`:

| Token | Meaning |
|---|---|
| `C4:1` | C4 for one beat (`1/2`, `3/4` and `1.5` also work) |
| `C3+G3:2` | A chord, two beats |
| `r:1/2` | Half a beat of rest |
| `~:3` | Keep the previous note ringing for three more beats (a tie across a bar line) |

Flats are fine (`Bb4` is read as `A#4`). `velocity` is how hard each hand plays (0 to 1) and `release` is how long notes ring after they end, in seconds. A typo is reported with the hand and bar where it is, for example `Bad token "G3" in left, bar 2`.

Then add the song to `config/songsData.json`:

```json
{ "title": "My Song - Artist", "filepath": "songs/piano/my-song.json" }
```

The older step format (`"musicSheet": [{ "notes": ["E4"], "duration": 300 }]`, durations in milliseconds) still plays.

The tests check that every song in the list parses, stays on the keyboard and that both hands end on the same beat, so `npm test` is a quick way to proofread a new sheet.

## Project structure

```
piano-js/
├── index.html
├── run.cmd                 # Windows: test, serve, open
├── config/
│   ├── pianoData.json      # Brand, key range, keyboard shortcuts and the sound settings
│   └── songsData.json      # Songs shown in the selector
├── songs/piano/            # Song sheets
├── tests/music.test.js     # Note math, the sheet parser and every song (node:test)
└── src/
    ├── main.js             # Loads the config and wires everything up
    ├── style.css
    ├── core/
    │   ├── api.js          # JSON fetch helper
    │   ├── music.js        # Note names, frequencies and the sheet parser (no DOM, no audio)
    │   ├── audio.js        # The synth: partials, hammer, pedal, reverb
    │   └── player.js       # Plays a song on the audio clock and moves the keys
    ├── piano/piano.js      # Draws the keys, mouse/touch/keyboard input
    └── ui/controls.js      # Song picker, play button, skins, labels and language
```

## Deployment

The site is static and is published by GitHub Pages from `main`. `npm start` serves it on `$PORT` for hosts that expect a running process.
