# Piano JS

Play a three-octave piano with a keyboard, mouse or touchscreen. Pick a song to watch both hands play, or write your own arrangement in JSON.

[Play in your browser](https://luangrezende.github.io/piano-js/) · [Write a song](docs/music.md#writing-a-song)

<p align="center">
  <img src="docs/images/keyboard.gif" width="600" alt="Chords played on the classic and clean piano layouts with computer keys and note labels">
</p>

## What it does

- Play from C3 to C6. Hold **Shift** for the lower octave or **Space** for sustain.
- Slide across the keys on a touchscreen. Switch the labels between keyboard shortcuts and musical notes.
- Choose a song from the menu and watch the keys move in time with the music.

## Quick start

Open [Piano JS](https://luangrezende.github.io/piano-js/) and press **A**, **D** and **G** together to play a C major chord. Choose **notes** to see the pitches.

For a local copy, use Node.js 22 or newer with npm. The first run can download the `serve` package through `npx`.

```bash
git clone https://github.com/luangrezende/piano-js.git
cd piano-js
npm run dev
```

Open [localhost:3000](http://localhost:3000). The app runs directly from the source files.

## How it works

The browser synthesizes each note with the Web Audio API. When you play a song, the scheduler queues notes for both hands on the same audio clock. A JSON score describes the tempo, notes, chords and rests.

See [how the sound is made](docs/music.md#how-the-sound-is-made) or start from an [existing song](songs/piano/).

## Keyboard

| Notes | White keys | Black keys |
|---|---|---|
| C4 to B4 | `A` `S` `D` `F` `G` `H` `J` | `Q` `W` `E` `R` `T` |
| C5 to B5 | `K` `L` `;` `Z` `X` `C` `V` | `Y` `U` `I` `O` `P` |
| C3 to B3 | the C4 row with **Shift** | |

Shortcuts follow the physical key, so they work on any layout (on a Brazilian ABNT2 keyboard, `;` is the `Ç` key). Keys pressed with Ctrl, Alt or Meta are left to the browser.

## Development

Run `npm test` with Node.js 22 or newer. The [project structure](docs/music.md#project-structure) shows where to change the keyboard, audio engine and song player.

## License

MIT License. See [LICENSE](LICENSE).
