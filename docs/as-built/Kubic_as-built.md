# Kubic — As-Built Document

Interactive 3D Rubik's Cube running entirely in the browser from a single self-contained file (`index.html`).

- **Project:** Kubic — Interactive 3D Rubik's Cube (`by Qwen4-35B-A3B`)
- **Entry point:** `index.html` (single file: HTML + CSS + JS; ~1,510 lines)
- **No build step, no bundler.** All dependencies load from CDN at runtime; the page works by opening `index.html` directly (or serving the folder statically).

---

## 1. Technology Stack

| Concern | Choice | Source |
|---|---|---|
| Styling | Tailwind CSS v4 (browser Play CDN) + a custom `<style>` block for non-utility styles | `https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4` |
| 3D rendering | Three.js r187, loaded as ES modules via an import map (`three`, `three/addons/`) | `https://cdn.jsdelivr.net/npm/three@0.187.0/...` |
| Cube state + solver | cubejs v1.1.0 classic scripts (`cube.js` + `solve.js`); the solver (`solve.js`) delegates to cubejs — no custom reverse solver | `https://cdn.jsdelivr.net/npm/cubejs@1.1.0/lib/...` |
| Orbit controls | Three.js addon `OrbitControls` | `three/addons/controls/OrbitControls.js` |
| Rounded cubies/stickers | Three.js addon `RoundedBoxGeometry` | `three/addons/geometries/RoundedBoxGeometry.js` |
| Testing | `tests/cube-core.test.mjs` unit-tests the extractable `KubicCore` logic in Node (cubejs also installed via npm for tests) | repo `tests/` dir |

Three.js usage:
- `WebGLRenderer({ antialias: true, alpha: true })` — transparent scene background so the CSS radial-gradient body shows through.
- `SRGBColorSpace` output, `ACESFilmicToneMapping` (exposure 1.12), `PCFShadowMap` shadow maps.
- `PerspectiveCamera(42, 1, 0.1, 100)` at `(5.5, 4.4, 6.9)`.

---

## 2. File / Document Structure (inside `index.html`)

1. **`<head>`** — meta, title, CDN scripts, import map, and the custom `<style>` block.
2. **`#stage`** — the application bounding box (see §4).
   - **Top banner** (`#bannerWrap`, fixed 50px): 3×3 glyph logo, "Kubic" title, "by Qwen4-35B-A3B" credit, right-anchored status pill (`#statusDot` + `#statusText` + move count `#moveCount`).
   - **`#middleRow`** — flex row: left panel | 3D viewport | right panel.
     - **`#leftPanel` / `#drawer`** (192px wide) — control drawer with two sections (§5) and a low-height tab strip (`#drawerTabStrip`).
     - **`#drawerTab`** — toggle button with three arrow glyphs (▶ when closed, ◀ when open).
     - **`#viewport3d`** — Three.js canvas host + hint toaster (`#hintPanel`) + toast (`#toast`). The canvas extends left by the drawer-tab width (see §Renderer sizing) so the scene shows in the tab column above/below `#drawerTab`; `#leftPanel` renders above it (`relative z-10`).
     - **`#rightPanel`** — vertical move-log card (shown only when the footer is hidden).
   - **`#footer`** — horizontal move log (shown only when viewport height ≥ 650px).
   - **`#helpOverlay`** — keyboard-shortcuts modal (opened by `?`/`H` or the Help button).
3. **`#tooSmall`** — full-screen "viewport too small" message, shown below the minimum supported size.
4. **Script: Kubic core** — pure logic module between `// === CUBE:START ===` / `// === CUBE:END ===` markers; DOM-free and Three.js-free so it is extractable and unit-testable in Node (§6).
5. **Script: Kubic app** (`type="module"`) — Three.js scene, layout engine, controls, keyboard shortcuts, move log, boot (§7–§9).

---

## 3. External Dependencies (CDN)

| Library | Version | Purpose |
|---|---|---|
| `@tailwindcss/browser` | 4.x (latest tag) | Utility CSS at runtime |
| `cubejs` `lib/cube.js` | 1.1.0 | Cube state (`Cube`, `Cube.fromString`, `.move`, `.asString`, `.isSolved`) |
| `cubejs` `lib/solve.js` | 1.1.0 | Layer-by-layer solver (`Cube.initSolver()`, `.solve()`) |
| `three` | 0.187.0 | WebGL scene (module + addons via import map) |

No local runtime assets; `package.json` only pins `cubejs` for the Node-side tests.

---

## 4. Stage & Layout Engine

### Stage sizing
- `#stage`: 100% wide, `max-width: 1366px`, `100dvh` tall, `max-height: 1276px`, horizontally centered, top-anchored.
- **Minimum supported viewport:** `MIN_W = 390` × `MIN_H = 316`. Below either dimension the stage is hidden and `#tooSmall` shows a message with the minimum and current viewport sizes.

### `applyLayout()` breakpoints (run on load and every `resize`)

| Condition | Behavior |
|---|---|
| `vw < 390` or `vh < 316` | Show `#tooSmall` overlay, hide stage |
| `vh < 342` (`DRAWER_SHORT_H`) | Banner and drawer are mutually exclusive: opening the drawer hides the banner; showing the banner (K) closes the drawer. Drawer starts closed on load. 342 = 50 banner + 16 gaps + 276 natural drawer height. |
| `vh < 520` (`LOW_H`) | **Low-height mode**: drawer shows only one panel at a time, switched by the "One"/"Two" segmented tab strip (`#drawerTabStrip`). Default panel is **2 (controls)**; the choice is sticky across open/close (`lowHPanelChoice`). |
| `vh < 650` | Right panel (vertical move log) shown, footer hidden. |
| `vh ≥ 650` | Footer (horizontal move log) shown, right panel hidden. |
| `vw < 650` (`DRAWER_NARROW_W`) | Drawer starts closed on load; auto-closes when a resize crosses this boundary downward and **auto-opens** when a resize crosses it upward. |
| `vh < 720` | After the **first interaction** (any pointerdown/keydown), the top banner auto-hides — unless the K key manually overrode it (`bannerManual`). |

### Drawer behavior (`#drawer`)
- Toggle via the `#drawerTab` arrow button or the **C** key.
- Auto-closes on: narrow (650px) / short (342px) resize crossings, and on **Scramble/Solve** start — but only when the viewport is narrower than 650px; on wider viewports scramble/solve leave the drawer in whatever state it is in. Crossing 650px **upward** (narrow → wide) auto-**opens** it, mirroring the downward auto-close.
- Low-height mode restores/records the sticky panel choice when opening/closing.
- Arrow glyphs stay in sync with drawer state (`syncDrawerTab()`).

### Renderer sizing
- `ResizeObserver`s on `#viewport3d` and `#drawerTab` (its width can change) call `resizeRenderer()`: sets pixel ratio (capped at 2), resizes the renderer to the viewport element, updates camera aspect.
- **Tab-width strip:** the canvas extends left by exactly `#drawerTab`'s width (negative `margin-left` on `#viewport3d`), so on narrow viewports the cube overflow shows in the tab column above/below the tab button instead of flat background.
- **Composition-preserving view offset:** `camera.setViewOffset(w, h, -ext/2, 0, w, h)` keeps the cube centered over the original viewport region at the exact old pixel scale (verified sub-pixel-identical to pre-strip renders); hint/toast are offset-compensated to stay centered over that region.

---

## 5. UI Panels & Controls

### Left drawer — Section 1: Face keys (`#faceKeys`)
A 3-column grid (`CW | CCW | HALF`) with **18 buttons injected by JS**, for faces in order `U D L R F B`:
- `U`/`D`/`L`/`R`/`F`/`B` — clockwise turn (dark blue `#232d47`)
- `U'`…`B'` — counter-clockwise turn
- `U2`…`B2` — 180° half turn (accent blue `#1d64a8`)

Buttons fire on **pointerup** (not click), with press-state tracking so dragging off un-depresses and a drag-back-on + release does **not** fire a move (`pointerdown`/`pointerup`/`pointerleave`/`pointercancel`).

### Left drawer — Section 2: Controls (`#controlsPanel`)
- **Animation speed slider** (`#speed`): range 0.3–3.0, step 0.1, default 1.0; value shown as `N.N×` (`#speedVal`). Custom-styled: blue→violet gradient track, 20px white thumb.
- **Scramble** (`btnScramble`, blue `#1d64a8`)
- **Solve** (`btnSolve`, green `#34c47c`)
- **← Step** / **Step →** (`btnStepBack` / `btnStepFwd`)
- **Reset** (`btnReset`, red `#ef4444`) — instant solve, clears log
- **🛟 Help** (`btnHelp`, violet `#7c3aed`) — opens the help overlay

All buttons use a shared `.ctl` transition style with hover lift / active press and `touch-action: none` — matching `.fkey`, so iOS doesn't register rapid taps as a double-tap (which would zoom the page). **Buttons are never visually disabled while busy**: the `runBusy` guard silently ignores clicks/keys during an animation, so the panel doesn't flicker on quick face turns. Two buttons do show a disabled state (55% opacity) from `updateControls()`: the Step buttons reflect cursor state (← Step at cursor 0, Step → at the end of the log), and **Solve is disabled whenever the cube is solved** (`cube.isSolved()`) — on load, after Reset, after a solve completes, or when stepping back to solved; `doSolve()` also early-returns while solved so the **Alt+S** shortcut can't bypass the disabled button. The **← Step / Step → buttons use the same pointer interaction model as the face keys** (`bindPressTrigger`: fire on pointerup, dragging off un-presses and cancels) with a matching `.ctl.pressed` visual state, plus a keyboard-only click fallback (`e.detail === 0`) so Enter/Space still activate them.

### Status pill (banner)
Right-anchored, absolutely positioned so long content ("Scrambling..." + 2-digit counts) expands leftward over the credit text instead of overflowing on narrow viewports. Status dot/text colors:

| Status | Color |
|---|---|
| Solved | `#4ade80` (green) |
| Scrambled | `#38bdf8` (sky) |
| Scrambling... / Solving... | `#fb923c` (orange) |
| Error! | `#f87171` (red) |
| (fallback) | `#64748b` (slate) |

### Move log (two layouts, same renderer)
- **Footer (horizontal)** — `#footerLog`, wrapping flex row of log buttons; log grows in height, scrolls only past the footer's 32vh cap.
- **Right panel (vertical)** — `#rightPanel`: columns grow rightward; column fill is computed from a real rendered probe button's height (`offsetHeight`), not the `LOG_BTN_H` constant. A rotated meta column shows move index / vps debug readout / "MOVE LOG" title.
- **Empty-state hint (both layouts, `emptyLogHint()`)** — depends on drawer state: open → *"No moves yet."*; closed → *"Click tab on the left to show controls."* Both renderers re-run on drawer toggle (`setDrawerHidden`).
- **Start-of-log button** — when the log is non-empty, both layouts lead with a distinct violet (`.logbtn-start`, bg `#34304d`) **▶** button that calls `seekTo(0)`: move buttons alone can't express stepping back past move #1 (clicking button *i* lands on *i+1*), so without it the last turn could never be undone from the log.
- Each move button: `click` seeks the cursor to that move (`seekTo(i+1)`). Styles: `.applied` (dim), `.current` (amber `#fbbf24`, glowing). The `.current` highlight **leads the animation**: see "Highlight leads the animation" in §8.
- Both layouts show an invisible **MOVE LOG title button** (`.mlog-btn`) that toggles the debug viewport-size (vps) readout, same as the **V** key.
- Index readout (`.logidx`): `0 moves` when empty, else `cursor/length moves`.

### Hint toaster & toast
- **Hint** (`#hintPanel`, centered over the viewport): *"Drag to orbit · Scroll to zoom"* — shown on load, dismissed on the first pointer/key event (fades out over 0.25–0.3s, then `display: none`).
- **Toast** (`#toast`, centered, pill-shaped): transient message shown 1.0s then fades — used for the max-move-limit notice.

### Help overlay (`#helpOverlay`)
Modal (z-40, translucent backdrop) listing all shortcuts in four sections (Cube moves / Controls / Panels / Display). Opened by `?`/`H` or the Help button; closed by `?`/`H` again, `Esc`, the × button (`#helpClose`, styled muted red — bg `#5c2430`, text `#f3b6bd`, hover `#71303d`), or a backdrop click. While open, all other shortcuts are paused. Font scales with viewport (`clamp()`), rows are a wrapping key/description grid, vertical scroll only.

---

## 6. Kubic Core (pure logic module)

Exposed as `globalThis.KubicCore` between the `CUBE:START`/`CUBE:END` markers — no DOM, no Three.js; unit-tested in Node (`tests/cube-core.test.mjs`).

### Constants & conventions
- **Face order (cubejs facelet string):** `U R F D L B`, 9 facelets each (row-major).
- **Solved state:** `SOLVED_FACELETS` = each face letter repeated 9×.
- **Sticker colors (WCA standard):** `U #f2f2f2` (white), `D #fbbf24` (yellow), `F #22c55e` (green), `B #3b82f6` (blue), `R #ef4444` (red), `L #f97316` (orange).
- **`FACE_AXIS` / `FACE_LAYER`:** per face, the rotation axis + outward sign and the layer coordinate (U/R/F = +1, D/L/B = −1). A CW turn (viewed head-on at the face) is `−90° × sign` about the positive axis.
- **`FACE_CELLS` / `CELL_OF`:** grid cell (row, col) ↔ cubie position mapping for each face, matching cubejs facelet tables exactly (verified by unit tests).

### API
| Export | Purpose |
|---|---|
| `parseMove(tok)` | Regex-parse a Singmaster token `U`, `D'`, `R2`, … → `{face, turns}` (throws on invalid) |
| `makeToken(face, turns)` | Inverse of parse |
| `inverseToken(tok)` | Inverse move token |
| `rotateGrid(g, face, turns)` | Exact integer rotation of a cubie grid position |
| `moveAngleRad(face, turns)` | Signed rotation angle in radians |
| `faceletsToCubies(str)` | 54-char facelet string → 26 cubies `{p, stickers}` |
| `cubiesToFacelets(cubies)` | Cubies → 54-char facelet string |
| `applyMoveToCubies(cubies, tok)` | Pure logical move application (mirrors the 3D animation) |
| `genScramble(rand?)` | Random scramble: **18–24 moves**, no two consecutive moves on the same face |
| `solveFacelets(str)` | Delegates to cubejs: lazy `Cube.initSolver()`, then `Cube.fromString(str).solve()` → token array. **No custom solver.** |

---

## 7. Three.js Scene & Cube Model

### Lighting (matches the tmp/index.html reference)
- `HemisphereLight(0xffffff, 0x3a4152, 0.95)`
- **Sun** `DirectionalLight(0xffffff, 2.4)` at `(4.5, 6.5, 3.5)`, casts shadows (2048² map, ±3.2 ortho box, bias −0.0006, normalBias 0.02)
- **Rim** `DirectionalLight(0xa8c0ff, 0.5)` at `(-5, 3, -4)`
- **Fill** `DirectionalLight(0xffd76a, 1.256)` from below at `(0, -5, 0)`
- **Ground shadow catcher:** `CircleGeometry(5.2, 64)` with `ShadowMaterial` (opacity 0.32) at `y = −1.32`

### Cube construction (`buildCubeFromFacelets`)
- `cubeGroup` at `(0, 0.12, 0)`, scale 1.0, spacing 1.0.
- Cubie body: `RoundedBoxGeometry(0.92, 0.92, 0.92, 3, 0.055)`, dark material `#15171d` (roughness 0.52, metalness 0.18), casts & receives shadows.
- Stickers: one child mesh per outward face — `RoundedBoxGeometry(0.828, 0.828, 0.0425, 2, 0.02)`, WCA color material (roughness 0.30, metalness 0.06), oriented so local +z aligns with the face normal, offset 0.4725 along the normal.
- Each cubie mesh stores `userData = { g: grid position, q: cumulative quaternion }`.

### Layer-turn animation (`animateMove(token)`)
Promise-based; core technique — **pivot group + exact snap-back, zero drift**:
1. Layer meshes are `attach`ed to a temporary pivot `Group`.
2. Each frame: pivot quaternion = `easeInOutQuad`-eased rotation about the face axis; duration = `max(60, 320 / speed)` ms (`BASE_TURN_MS = 320`).
3. On completion: meshes are re-attached to `cubeGroup` with **exact** grid-snapped positions and the cumulative quaternion updated (`premultiply` + normalize) — no floating-point drift.
4. Logical state (`cube.move(token)`, `stateStr`) advances **only after** the animation resolves, so a failed animation can never leave cube state ahead of the move log.
5. Error path: `snapMeshes(false)` restores original transforms, pivot is removed, promise rejects.

---

## 8. Application State & Move Log Semantics

```
cube     — cubejs state (source of truth)
stateStr — current facelet string
moveLog  — array of move tokens (history)
cursor   — number of logged moves currently applied
hl       — index of the move whose log button is lit while its animation is
           in flight; null = idle, where the lit button is cursor-1
busy     — true while any animation runs (blocks concurrent operations; the
           controls stay visually enabled)
speed    — animation speed multiplier (0.3–3.0)
MAX_MOVES = 44 — max entries in the log / applied steps
```

### Move operations
- **Face move** (`faceMove`): blocked past `MAX_MOVES` with a toast; animates, pushes token, `cursor++`.
- **Step back** (`stepBack`): animates the **inverse** of `moveLog[cursor−1]` and decrements the cursor — **the move stays in the log** so it can be replayed.
- **Step forward** (`stepForward`): animates `moveLog[cursor]`, `cursor++` (bounded by `MAX_MOVES`).
- **Seek** (`seekTo(n)`): jump the cursor — from a log button to that move, or from the violet ▶ start button to 0 (the solved state) — animating forward/backward move-by-move.
- **Scramble** (`doScramble`): closes the drawer only when the viewport is narrower than 650px (wider viewports keep the drawer state), generates 18–24 tokens, replaces the log up front (`cursor = 0`), animates each move advancing `cursor` per move so the highlight/step states are correct at the end.
- **Solve** (`doSolve`): no-ops while the cube is solved (button disabled + keyboard guard); same narrow-only drawer close as scramble; asks cubejs for the solution; if longer than `MAX_MOVES` → toast *"unable to solve within 44 steps"* + status **"Unable to solve"**; otherwise same log-replace + animate flow as scramble.
- **Reset** (`doReset`): instant — new cube, rebuild meshes from the solved facelet string, clear log, status "Solved".

**Highlight leads the animation:** before every `animateMove` call the code sets `hl` to the index of the move about to animate (and clears it to `null` afterwards, re-rendering from `cursor`), so the amber `.current` button is always the turn **in flight**: step forward lights its button as the turn starts; scramble/solve light each move before its animation; step-back and seek-backward keep the undone move lit through its inverse animation before receding to the last applied move. When idle (`hl = null`) the lit button is `cursor-1`, the last applied move. The move-count readout (`.logidx`, `N/M moves`) steps onto the same move via `setHl`, so while a turn is in flight the counter shows the in-flight move's position (e.g. `5/22`) and never disagrees with the lit button; when idle it shows the applied count.

Busy-state wrapper `runBusy(fn, busyStatus)` sets the status, blocks concurrent operations via the `busy` guard (buttons stay visually enabled — clicks during an animation are silently ignored), awaits `fn()` (which may return a final status string, e.g. "Unable to solve"), then settles to `idleStatus()` (`Solved` if `cube.isSolved()`, else `Scrambled`) or `Error!`.

---

## 9. Keyboard Shortcuts

Matched on the **physical key** (`e.code`) so macOS Option+letter combinations (which produce special characters, e.g. Option+U → "µ") still map correctly. Ctrl/Cmd combos are always left to the browser; keys are ignored while a form field is focused.

| Key | Action |
|---|---|
| `U D L R F B` | Turn that face clockwise |
| `Shift` + key | Counter-clockwise |
| `Alt` + key | 180° (face button flashes during the turn) |
| `S` | Scramble |
| `Alt + S` | Solve |
| `0` (or Numpad 0) | Reset |
| `←` / `→` | Step backward / forward |
| `C` | Toggle the control drawer (UI-only: works while animating) |
| `K` | Toggle the top banner (UI-only; manual override wins over the auto rule) |
| `?` / `H` | Toggle the help overlay (`Esc` also closes) |
| `1` / `2` | Toggle the drawer like C; in low-height mode also select the panel — a closed drawer opens on the pressed panel (overriding the sticky choice), a different key switches panels, and **the same key twice in a row closes the drawer** (chain resets on C and drawer-tab clicks) |
| `V` | Toggle the debug viewport-size (vps) readout (UI-only) |

---

## 10. First-Interaction Behavior

One shared handler on `pointerdown`/`keydown` (`onFirstInteraction`):
- **Hint toaster:** always dismissed.
- **Top banner:** only when the viewport is shorter than 720px (applied in `applyLayout`), unless K has manually toggled it.
- After both are settled, the listeners detach themselves.

---

## 11. Boot Sequence

1. `buildCubeFromFacelets(SOLVED_FACELETS)` — build the 26-cubie scene.
2. `applyLayout()` — apply all breakpoint rules (first pass also initializes the drawer's narrow/short tracking).
3. `syncDrawerTab()` — arrow glyphs match the (possibly auto-closed) drawer.
4. `renderLog()` — render move log in both layouts + status pill.
5. `setStatus('Solved')`.
6. `renderer.setAnimationLoop(...)` — `OrbitControls.update()` + render each frame.

**OrbitControls config:** damping 0.08, pan disabled, distance 2.6–18, polar angle unrestricted (0..π), target `(0, −0.05, 0)`.

---

## 12. Known Limits & Design Notes

- **Max move limit (44):** hard cap on log length and applied steps; enforced for face moves, step forward, seek, and solve (solve refuses with a toast if the solution is longer).
- **No custom solver:** solving fully depends on cubejs's `solve.js`; failure paths surface as "Unable to solve" status.
- **Single-file by design:** everything (markup, styles, logic, app) lives in `index.html`; the only extraction boundary is the `CUBE:START/END` markers for Node unit testing.
- **Zero-drift animation:** logical cube state and the move log only advance after animations complete; snap-back uses exact grid transforms rather than accumulating pivot transforms.
- **Responsive-first:** seven distinct layout regimes keyed off viewport width/height (316, 342, 520, 650, 720 px + the 390px width minimum), all funneled through `applyLayout()`.
- **Debug affordances:** the vps readout and the MOVE LOG title button are intentionally invisible/hidden by default (toggle with `V`).
- **Touch:** face keys and control buttons set `touch-action: none` so iOS never treats rapid taps on them as a double-tap (which would zoom the page); the tradeoff is that a touch-drag starting on a button doesn't scroll the drawer.
- **Screenshot debug hook:** `?screenshot_debug=<1-based step>` freezes that move of a scramble/solve at its first frame past `t = 0.5` (~45° mid-turn), holding the pose still for deterministic screenshots (bare flag = step 5); the gallery's mid-scramble shots use it. `animateMove(token, moveIndex)` carries the index so the scramble/solve loops can flag their move; without the flag, nothing changes.