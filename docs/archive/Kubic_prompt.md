Create a single, self-contained HTML file named index.html (with embedded CSS and JavaScript) that renders an interactive 3x3 Rubik's Cube App named Kubic in the browser.

1. **Graphics & Library:** 
	- Use [Three.js](https://threejs.org/) r187 as an **ES module** from CDN (`jsdelivr`) to render a 3D WebGL scene with proper lighting, shadows, and clean materials.
    	- Note there was a breaking change in r176
		- the app script is `type="module"` and re-export it as `window.THREE`.
	- Use [TailWind CSS](https://tailwindcss.com) v4 loaded via the browser Play CDN build a Dark theme
	- Use **cubejs** (v1.1.0) via two classic `<script>` tags (cube.js + solve.js) that attach `window.Cube`. 
2. **Solver:**
	- The cube state is tracked in **facelet string** form matching cubejs exactly
	- create an extractable core between `// === CUBE:START ===` and `// === CUBE:END ===` so it can be extracted and unit-tested in Node.
	- **DO NOT** create or use reverse solver.
3. **Standard Face Layout:**
	When holding the cube with **white on top** and **green in front**, the faces are arranged as follows:

    | Letter | Position | Standard Color (WCA Scramble) | Opposite Face |
    |:------:|---|:---:|:---:|
    | U | Up (Top) | White | Yellow (D) |
    | D | Down (Bottom) | Yellow | White (U) |
    | F | Front (Facing you) | Green | Blue (B) |
    | B | Back (Away from you) | Blue | Green (F) |
    | R | Right (Right-hand side) | Red | Orange (L) |
    | L | Left (Left-hand side) | Orange | Red (R) |

    Each outward face gets a **sticker** child - a small rounded box oriented so its local +z axis aligns with the face normal.
4. **Move Modifiers:**
    Every face letter can be modified to show the direction and distance of the turn (always judged as if looking directly at that specific face):
    - Plain Letter (e.g., R). Turn that face 90° clockwise.
    - Apostrophe / "Prime" (e.g., R'). Turn that face 90° counterclockwise.
    - Number 2 (e.g., R2). Turn that face 180° (a half-turn; direction does not change the outcome).
5. **Layout and View Port Resize Handling:**
    - **The stage (`#stage`)** is the bounding box the ENTIRE app lives in.  min_size: (w=390px, h=316px), max_size (w=1366px, h=1276px). The height uses **100dvh to account for mobile device visible area. It is **horizontally centered and TOP-anchored**.
    - Below the max_size, the stage IS the viewport and behaviour is unchanged. 
    - Below the min_size, the stage is hidden, and the app shows a centered message "Viewport too small.\nMinimum Supported: w=390px, h=316px.\nYour viewport: w=xxxpx, h=xxxpx."  The message is in a dark gray box with white text and a red accent border.
    - The stage is divided into 5 regions: top banner, bottom footer, left panel, right panel, and center 3D area.  If the stage is hiden, all regions are hidden with it.
    - top banner is fixed at 50px tall and takes up the full width of the stage.  
        - If view port height >= 720px, the top banner is always shown.  
        - If view port height < 720px, the top banner is shown at the initial page load, then slides out with the first mouse click or keyboard press.
    - bottom footer can grow up to 140px high and takes up the full width of the stage.  If footer is visible, it conatain the move log card displayed horizontally.
        - if view port height >= 650px, the footer is always shown and right panel is hidden.
        - if view port height < 650px, the footer is hidden and right panel is shown.
    - left panel takes up the full height of the stage minus the top banner and bottom footer. It contains the control drawer with the tab.
    - right panel takes up the full height of the stage minus the top banner and bottom footer. if visible, it contains
    movel log card displayed vertically.
    - The center 3D area should resize automatically to take up the remaining space between the top banner and the bottom footer, left and right panels. It is the view port for the 3D Rubik's cube, it should remain centered in this view port.
6. **Interactivity & Controls:**
	- Add orbit controls (or right-click/drag) to rotate the camera view around the entire cube.
    - Top banner contains a 3x3 glyph logo on the left, and a title "Kubic". To it's right, a vertical divider and attribution in small font "by Qwen4-35B-3AB".  Top banner's right side is a pill box showing current state (Turning..., Scrambling..., Scrambled, Solving..., Solved or Error!) with an accent color dot, a vertical divider, and number of moves in the move log.  The banner is dark gray with white text.
	- Control Drawers has a fixed size of w=200px, h=500px
		The main controls has two sections (face keys & control buttons), arranged vertically with equal height in a drawer on the left edge and a tab titled "Control Panel" immediately to the right of the drawer. 
		- Click the tab will open or close the drawer, leaving only the tab visible.
		- Neither sections below have title. They have a 1px boader and 8px padding to its inner content, and 8px padding to the drawer.  The drawer has a dark gray background with white text.
		- Section 1: **face keys**
			- 3 columns of 6 face buttons with column headings of `CW`, `CCW`, `HALF`
			- Standard **Singmaster notation**: `U D L R F B`, `'` (counter-clockwise), `2` (180° half-turn).
			- The half-turn buttons have a blue background color to indicate they are different from the clockwise and counter-clockwise buttons.
			- A click is exactly one move.  Turns fire on **`pointerup`** (Pointer Events), not `click`, because Safari can suppress/defer `click` after a tap.
			- `pointercancel`/`pointerleave` un-depress without turning.
		- Section 2: **control buttons**	
			- **Speed Slider** (from 0.3x (slow) to 3x (fast), slow-down/speed-up multiplier for face turn animation)
			- **Scramble** (blue background, clears the move log first, random 18-24 move scramble, no two consecutive same-face, animated.)
			- **Solve / Animate** (green background, clears the move log first, replace with solve steps, visually animates the cube back to a solved state or steps through moves)
			- **← Step** (Step the current position back one move (animate the inverse); the move stays in the move log to replay. **Disabled at the start of the move log** (cursor 0, nothing applied to undo).)
			- **Step →** (Advance the current step one move (replay the next move in the log) and stop. **Disabled at the end of the move log** (cursor == log length, nothing future to replay).)
			- **Reset** (red background, instantly returns the cube to the solved state, clear the move log.)
			- `click` is okay for buttons in section 2 as they do not need to fire as rapidly as face keys
	- Move Log Card
        - if displayed in the footer, the move log card is bottom anchored, takes up the width of the view port minus the two 8px gaps on left, right.
            - buttons are 30px fixed width and have a 2px gap in between, auto wrap if does not fit.
            - move log auto grows in height to accommodate additional button rows.
            - move log has a title "Move Log" on the left, and a small font showing the current move index and total number of moves in the log on the right.  The center of the title shows live viewport size as "vps: (w=xxx, h=xxx)" in color: #fbbf24.
        - if displayed in the right panel, the move log card is right anchored. The move log buttons taking up the height of the left panel minus the two 8px gaps on top and bottom
            - buttons runs down in columns with a fixed width of 30px and have a 2px gap in between, auto wrap if does not fit in the height
            - move log auto grows in width to accommodate additional button rows.
            - move log title area has a fixed width of 14px, and same content as the footer version, but all text is displayed vertically rotated 90° counter-clockwise.
    - In response to scramble and solve, the move log is cleared and repopulated with the new moves.  All buttons are shown in the move log card before animation begins.
    - The move log buttons are clickable to step to that move in the log.
7. **Code Quality:**
    - Output **only** valid, clean HTML code wrapped in a single code block with embedded CSS and JavaScript.
    - Ensure smooth rotation math so cubies don't drift, misalign, or lock up during layer turns.
