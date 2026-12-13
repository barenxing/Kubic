# Kubic

An interactive 3D Rubik's Cube that runs entirely in the browser — from a **single self-contained `index.html`**. No build step, no bundler, no server: open the file and play. [Try it](https://barenxing.github.io/Kubic/) on github.io.

<p align="center">
  <img src="docs/screenshots/desktop-1.png" alt="Kubic initial load at 1024x768" width="720" />
  <br />
  <em>Initial load — solved cube, control drawer, and move log</em>
</p>

## Features

- 🎲 **Full cube control** — turn any face clockwise, counter-clockwise, or 180° via on-screen buttons or keyboard shortcuts
- 🌀 **Scramble & solve** — random 18–24-move scrambles, solved automatically with [cubejs](https://github.com/cedvdb/cubejs)'s layer-by-layer solver
- ⏪ **Step through history** — step backward/forward or click any move in the log to seek to that point
- 🎨 **WCA-standard colors** — rounded cubies with proper shadows and a smooth, zero-drift layer-turn animation (Three.js)
- 📱 **Responsive by design** — adaptive layout across desktop, landscape, and portrait viewports (390×316 minimum)
- ⌨️ **Keyboard-first** — `U D L R F B` to turn, `Shift`/`Alt` for CCW/180°, plus shortcuts for scramble, solve, reset, and panels (press `?` to see them all)

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/desktop-2.png" alt="Help overlay with keyboard shortcuts" />
      <br />
      <em>Help overlay (<code>?</code> / <code>H</code>)</em>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/pro-landscape-3.png" alt="Mid-scramble in a short landscape viewport" />
      <br />
      <em>Mid-scramble — right-docked move log</em>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/pro-portrait-1.png" alt="Portrait viewport" width="380" />
      <br />
      <em>Portrait viewport</em>
    </td>
  </tr>
</table>

## Getting started

Just open `index.html` in any modern browser:

```sh
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

Or serve the folder statically:

```sh
npx serve .
# or
python3 -m http.server
```

All dependencies (Three.js, cubejs, Tailwind) load from CDN at runtime — nothing to install.

## Controls

| Key | Action |
|---|---|
| `U` `D` `L` `R` `F` `B` | Turn that face clockwise |
| `Shift` + key | Counter-clockwise |
| `Alt` + key | 180° |
| `S` | Scramble |
| `Alt + S` | Solve |
| `0` | Reset |
| `←` / `→` | Step backward / forward |
| `C` | Toggle control drawer |
| `1` / `2` | Toggle the drawer like `C`; in short viewports also pick the shown panel (same key twice in a row closes it) |
| `K` | Toggle top banner |
| `V` | Toggle the debug viewport-size readout |
| `?` / `H` | Toggle help overlay |

Drag to orbit, scroll to zoom. Press `?` in the app for the full shortcut list.

## Tech stack

| Concern | Choice |
|---|---|
| Rendering | [Three.js](https://threejs.org) r187 (ES modules via import map) |
| Cube state & solver | [cubejs](https://github.com/cedvdb/cubejs) 1.1.0 |
| Styling | Tailwind CSS v4 (browser Play CDN) + custom CSS |

## Development

The cube logic lives in a pure, DOM-free module between the `CUBE:START` / `CUBE:END` markers inside `index.html`, so it can be unit-tested in Node:

```sh
npm install          # installs cubejs for tests
node tests/cube-core.test.mjs
```

## Project layout

```
index.html                          # the entire app (HTML + CSS + JS)
tests/cube-core.test.mjs            # Node unit tests for the extractable core logic
docs/as-built/Kubic_as-built.md     # detailed as-built documentation
docs/screenshots/                   # screenshot gallery
```

---

*Homegrown with Qwen4-35B-A3B*
