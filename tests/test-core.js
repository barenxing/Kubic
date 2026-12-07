#!/usr/bin/env node
/**
 * Sanity tests for the extractable CUBE core in index.html.
 *
 * - Extracts the code between // === CUBE:START === and // === CUBE:END ===
 *   into tmp/core-extracted.js and requires it (pure logic, no DOM/THREE).
 * - Runs self-consistency checks (round trips, inverse correctness, scramble
 *   generation rules) using only the extracted core.
 * - Cross-verifies the core's facelet simulator against the real cubejs
 *   v1.1.0 library (vendored in tests/vendor, UMD -> require-able in Node).
 *
 * Usage: node tests/test-core.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TMP = path.join(ROOT, 'tmp');
fs.mkdirSync(TMP, { recursive: true });

// ---- Extract core from index.html ----
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const m = html.split('// === CUBE:START ===');
if (m.length !== 2) throw new Error('CUBE:START marker not found exactly once');
const coreSrc = '// === CUBE:START ===' + m[1].split('// === CUBE:END ===')[0];
const corePath = path.join(TMP, 'core-extracted.js');
fs.writeFileSync(corePath, coreSrc);
const K = require(corePath);

// ---- Load real cubejs (vendored UMD build) ----
const RealCube = require(path.join(__dirname, 'vendor', 'cube.js'));
require(path.join(__dirname, 'vendor', 'solve.js')); // attaches Cube.scramble etc.

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

function randAlg(len, rng) {
  const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
  const mods = ['', "'", '2'];
  const out = [];
  let prev = null;
  for (let i = 0; i < len; i++) {
    let f;
    do { f = faces[Math.floor(rng() * 6)]; } while (f === prev);
    prev = f;
    out.push(f + mods[Math.floor(rng() * 3)]);
  }
  return out.join(' ');
}
// Simple deterministic PRNG so failures are reproducible.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('== core basics ==');
const solved = K.solvedString();
check('solved string is 54 chars', solved.length === 54);
check('solved string face order U R F D L B',
  solved === 'U'.repeat(9) + 'R'.repeat(9) + 'F'.repeat(9) + 'D'.repeat(9) + 'L'.repeat(9) + 'B'.repeat(9));
check('solved string matches real cubejs new Cube().asString()',
  solved === new RealCube().asString());

console.log('== round-trips vs real cubejs (random algorithms) ==');
{
  const rng = mulberry32(1234);
  let allEqual = true, allRoundTrip = true, inverseOk = true;
  for (let t = 0; t < 300; t++) {
    const alg = randAlg(5 + Math.floor(rng() * 40), rng);

    // our simulator
    const mine = K.solvedFacelets();
    K.applyAlg(mine, alg);
    const mineStr = mine.join('');

    // real cubejs
    const real = new RealCube();
    real.move(alg);
    const realStr = real.asString();

    if (mineStr !== realStr) { allEqual = false; console.log('    alg:', alg); break; }

    // inverse via core returns to solved (facelet-string equality)
    const inv = K.invertAlg(alg);
    K.applyAlg(mine, inv);
    if (mine.join('') !== solved) { inverseOk = false; console.log('    alg:', alg); break; }

    // real cubejs Cube.fromString(asString) round trip
    const re = RealCube.fromString(realStr);
    if (re.asString() !== realStr) { allRoundTrip = false; break; }
  }
  check('300 random algs: core simulator == cubejs facelet strings', allEqual);
  check('300 random algs: alg + core-inverted alg == solved', inverseOk);
  check('300 random algs: Cube.fromString(asString) round-trips', allRoundTrip);
}

console.log('== inverse helpers ==');
check('Cube.inverse("F B\' R") === core invertAlg', RealCube.inverse("F B' R") === K.invertAlg("F B' R"));
check("invertMove(R') === R", K.invertMove("R'") === 'R');
check("invertMove(R) === R'", K.invertMove('R') === "R'");
check("invertMove(R2) === R2", K.invertMove('R2') === 'R2');
check('parseMove("U2") turns=2', K.parseMove('U2').turns === 2);

console.log('== scramble generation rules ==');
{
  let lenOk = true, noRepeatOk = true, validOk = true;
  for (let t = 0; t < 2000; t++) {
    const alg = K.generateScramble(mulberry32(t + 1));
    const toks = alg.split(' ');
    if (toks.length < 18 || toks.length > 24) lenOk = false;
    for (let i = 1; i < toks.length; i++) {
      if (toks[i][0] === toks[i - 1][0]) noRepeatOk = false;
    }
    for (const tok of toks) {
      try { K.parseMove(tok); } catch { validOk = false; }
    }
  }
  check('2000 scrambles: length within 18-24 moves', lenOk);
  check('2000 scrambles: no two consecutive same face', noRepeatOk);
  check('2000 scrambles: all tokens valid Singmaster moves', validOk);
}

console.log('== known-move spot check vs cubejs ==');
{
  const mine = K.solvedFacelets();
  K.applyAlg(mine, "R U R' U'");
  const real = new RealCube();
  real.move("R U R' U'");
  check('R U R\' U\' facelets match cubejs', mine.join('') === real.asString(),
    mine.join('') + ' vs ' + real.asString());
}

console.log('== cubie facelet mapping (initial state) ==');
{
  // URF corner cubie: stickers on U8, R0, F2 per cubejs net (cornerFacelet[0] = [8,9,20])
  const u = K.cubieFacelets([1, 1, 1]);
  const indices = u.map((s) => s.index).sort((a, b) => a - b);
  check('URF cubie -> facelet indices 8, 9, 20', JSON.stringify(indices) === JSON.stringify([8, 9, 20]),
    JSON.stringify(indices));
}

console.log('== visual cubie-transform sync (simulates app layer logic) ==');
{
  // Replicate the app's cubie data logic (applyMoveToData) and derive a facelet
  // string from the transformed cubies; must equal the pure facelet simulator.
  function applyMoveToData(cubies, face, mod) {
    const [axis, layerVal] = K.LAYER[face];
    const ai = { x: 0, y: 1, z: 2 }[axis];
    const cwQuarters = mod === "'" ? 3 : (mod === '2' ? 2 : 1);
    const M = K.matPowInt(K.CW_MAT[face], cwQuarters);
    for (const c of cubies) {
      if (c.pos[ai] === layerVal) {
        c.pos = K.matVecInt(M, c.pos);
        c.rot = K.matMatInt(M, c.rot);
      }
    }
  }
  // Build tagged cubies carrying their original sticker identity.
  function buildTagged() {
    const out = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const stickers = K.cubieFacelets([x, y, z]).map((s) => ({
        face: s.face,
        // outward normal of the sticker in cubie-local (initial) coordinates:
        nrm: (() => { const g = K.faceletGeom(s.face, s.index - K.FACE_OFFSET[s.face]); return g.nrm; })(),
      }));
      out.push({ pos: [x, y, z], rot: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], stickers });
    }
    return out;
  }
  function stringFromTagged(cubies) {
    const arr = new Array(54);
    for (const c of cubies) {
      for (const s of c.stickers) {
        const nrm = K.matVecInt(c.rot, s.nrm);
        const idx = K.locate(c.pos, nrm);
        arr[idx] = s.face;
      }
    }
    return arr.join('');
  }
  const rng = mulberry32(99);
  let allMatch = true;
  for (let t = 0; t < 200; t++) {
    const alg = randAlg(5 + Math.floor(rng() * 40), rng);
    const tagged = buildTagged();
    for (const tok of alg.split(' ')) {
      const { face, mod } = K.parseMove(tok);
      applyMoveToData(tagged, face, mod);
    }
    const visStr = stringFromTagged(tagged);
    const sim = K.solvedFacelets();
    K.applyAlg(sim, alg);
    if (visStr !== sim.join('')) { allMatch = false; console.log('    alg:', alg); break; }
  }
  check('200 random algs: visual cubie transforms == facelet simulator', allMatch);
}

console.log('== animation direction consistency (CW_SIGN vs CW_MAT) ==');
{
  // Extract the app's actual CW_SIGN table from index.html (no copy-paste drift)
  // and assert that the right-hand-rule axis-angle rotation it produces for
  // THREE.setFromAxisAngle equals the integer permutation described by CW_MAT.
  const srcMatch = /const CW_SIGN = \{([^}]+)\}/.exec(html);
  check('CW_SIGN table found in index.html', !!srcMatch);
  const CW_SIGN = {};
  for (const pair of srcMatch[1].split(',')) {
    const kv = /([URLFBDR])\s*:\s*(-?1)/.exec(pair);
    if (kv) CW_SIGN[kv[1]] = parseInt(kv[2], 10);
  }
  const FACE_AXIS = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' };
  // Right-hand-rule rotation matrix about a unit axis by angle theta
  // (same convention as THREE.Quaternion.setFromAxisAngle).
  function rhrMatrix(axis, th) {
    const c = Math.cos(th), s = Math.sin(th);
    if (axis === 'x') return [[1, 0, 0], [0, c, -s], [0, s, c]];
    if (axis === 'y') return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  }
  function roundM(M) { return M.map((r) => r.map((v) => Math.round(v))); }

  let dirOk = true;
  const failures = [];
  for (const face of ['U', 'D', 'R', 'L', 'F', 'B']) {
    for (const [mod, sign, quarters] of [['', 1, 1], ["'", -1, 3], ['2', 1, 2]]) {
      const angle = CW_SIGN[face] * sign * (mod === '2' ? Math.PI : Math.PI / 2);
      const anim = roundM(rhrMatrix(FACE_AXIS[face], angle));
      const logic = K.matPowInt(K.CW_MAT[face], quarters);
      if (JSON.stringify(anim) !== JSON.stringify(logic)) {
        dirOk = false;
        failures.push(face + mod);
      }
    }
  }
  check('18 cases (6 faces x CW/CCW/180): animation axis-angle == CW_MAT permutation', dirOk,
    failures.join(', '));
}

console.log('\n' + (failed === 0 ? 'ALL PASS' : 'FAILURES') + ': ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed === 0 ? 0 : 1);