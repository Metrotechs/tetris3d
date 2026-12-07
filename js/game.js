
// ---------- constants ----------
const COLS = 10, ROWS = 20;
const COLORS = { I:0x00e5ee, J:0x3d6bff, L:0xff9f1a, O:0xffe14d, S:0x3ee87a, T:0xc44dff, Z:0xff4d6d };
const SHAPES = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]],
  L: [[0,0,1],[1,1,1],[0,0,0]],
  O: [[1,1],[1,1]],
  S: [[0,1,1],[1,1,0],[0,0,0]],
  T: [[0,1,0],[1,1,1],[0,0,0]],
  Z: [[1,1,0],[0,1,1],[0,0,0]],
};

// cell (col,row) -> world position (row 0 = top)
const wx = c => c - COLS / 2 + 0.5;
const wy = r => ROWS / 2 - r - 0.5;

// ---------- renderer / scene / camera ----------
const container = document.getElementById('app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
scene.fog = new THREE.Fog(0x05060a, 34, 70);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, -1.2, 25.5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// ---------- lights ----------
const ambLight = new THREE.AmbientLight(0xffffff, 0.55); scene.add(ambLight);
const dir = new THREE.DirectionalLight(0xffffff, 0.5);
dir.position.set(7, 12, 15);   // dim fill: keeps fronts readable, casts no shadow
scene.add(dir);
// Key light: a point light hanging over the well. Point-light shadows are projective,
// so every block's shading and shadow direction shifts with ITS spot on the board:
// left cells lean one way, right cells the other, and the top of the well runs brighter
// than the bottom. Blocks near the floor get all their drama from the accent lights.
const key = new THREE.PointLight(0xfff4e0, 420, 0, 2);
key.position.set(2.5, ROWS / 2 + 7, 11);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 2;
key.shadow.camera.far = 60;
key.shadow.bias = -0.004;
scene.add(key);
const accentA = new THREE.PointLight(0x00e5ee, 30, 50); accentA.position.set(-10, 6, 7);  scene.add(accentA);
const accentB = new THREE.PointLight(0xff44cc, 22, 50); accentB.position.set(10, -5, 7); scene.add(accentB);

// Tiny neon "room" baked into an environment map. Glass has to reflect/refract
// *something* — without this the transmissive blocks would sample pure darkness.
{
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x101a34);
  const panel = (color, w, h, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); envScene.add(m);
  };
  panel(0x00e5ee, 22, 12, -12, 0, 0, 0, Math.PI / 2);  // cyan streak, camera-left
  panel(0xff44cc, 22, 12,  12, 0, 0, 0, Math.PI / 2);  // magenta streak, camera-right
  panel(0xdfe8ff, 16, 16,   0, 12, 0, Math.PI / 2);    // soft white overhead
  panel(0x2a4a80, 24, 24,   0, 0, -12);                // deep-blue backdrop
  panel(0x0e1530, 24, 24,   0, -12, 0, Math.PI / 2);   // dim floor
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.05).texture;
  pmrem.dispose();
}

// ---------- the well ----------
// back panel with a grid drawn on a canvas texture
(function makeBackPanel() {
  const cv = document.createElement('canvas');
  cv.width = COLS * 48; cv.height = ROWS * 48;
  const g = cv.getContext('2d');
  g.fillStyle = '#0a0f1e'; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = 'rgba(110,150,255,0.16)'; g.lineWidth = 2;
  for (let i = 0; i <= COLS; i++) { g.beginPath(); g.moveTo(i*48, 0); g.lineTo(i*48, cv.height); g.stroke(); }
  for (let i = 0; i <= ROWS; i++) { g.beginPath(); g.moveTo(0, i*48); g.lineTo(cv.width, i*48); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv);
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS, ROWS),
    new THREE.MeshPhongMaterial({ map: tex, shininess: 10 })
  );
  panel.position.z = -0.55;
  panel.receiveShadow = true;
  scene.add(panel);
})();

const wallMat = new THREE.MeshPhongMaterial({ color: 0x121a30, shininess: 70 });
function addWall(geo, x, y) {
  const m = new THREE.Mesh(geo, wallMat);
  m.position.set(x, y, -0.05);
  m.receiveShadow = true; m.castShadow = true;
  scene.add(m);
}
addWall(new THREE.BoxGeometry(COLS + 1.0, 0.55, 1.5), 0, -ROWS/2 - 0.28);          // floor
addWall(new THREE.BoxGeometry(0.5, ROWS + 0.6, 1.5), -COLS/2 - 0.25, 0);             // left
addWall(new THREE.BoxGeometry(0.5, ROWS + 0.6, 1.5),  COLS/2 + 0.25, 0);             // right

// neon trim on the inner edges
const trimMat = new THREE.MeshBasicMaterial({ color: 0x00e5ee });
for (const s of [-1, 1]) {
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.07, ROWS, 0.07), trimMat);
  trim.position.set(s * (COLS/2 + 0.02), 0, 0.55);
  scene.add(trim);
}

// faint grid floor for depth
const grid = new THREE.GridHelper(80, 40, 0x1c2c55, 0x0e1730);
grid.position.y = -ROWS/2 - 6;
scene.add(grid);

// dark polished floor just under the grid: catches the per-theme env map and
// key-light highlights, so the neon has something glossy to sit on
{
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.MeshStandardMaterial({ color: 0x05070d, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -ROWS/2 - 6.06;
  scene.add(floor);
}

// ---------- block meshes ----------
const blockGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
const edgeGeo  = new THREE.EdgesGeometry(blockGeo);
const ghostLineMat = new THREE.LineBasicMaterial({ color: 0xaabbdd, transparent: true, opacity: 0.4 });

// Etched frost, procedurally baked: each canvas holds a sheet of frost — soft
// icy blooms, a few clear pockets where the view stays sharp, spiky crystal
// needles like fern frost on a window, and fine grain. The greyscale doubles
// as roughnessMap (patchy scattering of transmitted light) and bumpMap
// (micro-relief). Four random variants keep the stack from looking stamped.
const FROST_VARIANTS = (() => {
  const S = 256, list = [];
  for (let n = 0; n < 4; n++) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgb(105,105,105)';   // base frost ~0.41 roughness
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 34; i++) {        // icy blooms: rough, milky patches
      const x = Math.random() * S, y = Math.random() * S;
      const r = 14 + Math.random() * 42;
      const v = 170 + (Math.random() * 75 | 0);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${v},${v},${v},0.6)`);
      g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 7; i++) {         // rare clear pockets: sharp view through
      const x = Math.random() * S, y = Math.random() * S;
      const r = 6 + Math.random() * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(28,28,28,0.85)');
      g.addColorStop(1, 'rgba(28,28,28,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.lineCap = 'round';                // ice crystal needles with side barbs
    for (let i = 0; i < 26; i++) {
      const cx = Math.random() * S, cy = Math.random() * S;
      const spokes = 5 + (Math.random() * 4 | 0);
      const len = 8 + Math.random() * 22;
      ctx.strokeStyle = `rgba(235,235,235,${0.25 + Math.random() * 0.35})`;
      for (let s = 0; s < spokes; s++) {
        const a = (s / spokes) * Math.PI * 2 + Math.random() * 0.5;
        const l = len * (0.5 + Math.random() * 0.5);
        ctx.lineWidth = 0.7 + Math.random() * 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l);
        const bx = cx + Math.cos(a) * l * 0.55, by = cy + Math.sin(a) * l * 0.55;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.9) * l * 0.3, by + Math.sin(a + 0.9) * l * 0.3);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.9) * l * 0.3, by + Math.sin(a - 0.9) * l * 0.3);
        ctx.stroke();
      }
    }
    const img = ctx.getImageData(0, 0, S, S), d = img.data;   // granular crystallization
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() - 0.5) * 26;
      d[i] += v; d[i + 1] += v; d[i + 2] += v;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.offset.set(Math.random(), Math.random());  // stagger variants corner-to-corner
    list.push(tex);
  }
  return list;
})();

// One shared set of materials per (color × frost variant): four pattern
// variants per tint, so no two cubes are etched alike.
const glassMat = {};
function glassMaterial(color, variant) {
  let mats = glassMat[color];
  if (!mats) {
    mats = glassMat[color] = FROST_VARIANTS.map(frost => new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 1.0,               // scaled entirely by the frost map (~0.4 typical)
      roughnessMap: frost,
      bumpMap: frost,
      bumpScale: 0.25,              // micro-relief: etched grain catches grazing light
      transmission: 0.85,           // light still passes through, just diffused
      thickness: 0.9,
      ior: 1.45,
      attenuationColor: new THREE.Color(color),  // tint deepens with path length
      attenuationDistance: 1.1,
      clearcoat: 1,                 // smooth outer coat over the etched body
      clearcoatRoughness: 0.3,
      iridescence: 0.12,            // faint cold sheen at grazing edges
      iridescenceIOR: 1.3,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.09,      // inner glow keeps the frost reading milky, not grey
    }));
  }
  return mats[variant];
}

function makeBlock(color, ghost = false) {
  const g = new THREE.Group();
  if (ghost) {
    const m = new THREE.Mesh(blockGeo, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.10, depthWrite: false }));
    g.add(m, new THREE.LineSegments(edgeGeo, ghostLineMat));
  } else {
    const m = new THREE.Mesh(blockGeo,
      glassMaterial(color, (Math.random() * FROST_VARIANTS.length) | 0));
    m.castShadow = true; m.receiveShadow = true;
    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55) });
    g.add(m, new THREE.LineSegments(edgeGeo, lineMat));
  }
  return g;
}

// ---------- game state ----------
let board, stackMeshes, piece, ghostGroup, nextType_;
let score, lines, level, bag;
let dying = [];
let cracking = [];
let state = 'start';          // start | playing | paused | over
let dropTimer = 0, repeatDir = 0, repeatAt = 0;
let piecesPlaced = 0, gameStartT = 0, ppsTick = 0, bestBeforeRun = 0;
const HS_KEY = 't3_scores';

// Game mode: marathon (classic ladder) or rush (starts hot, double points).
let gameMode = 'marathon';
try { if (localStorage.getItem('t3_mode') === 'rush') gameMode = 'rush'; } catch (e) {}
function addScore(n) { score += n * (gameMode === 'rush' ? 2 : 1); }
const keys = new Set();

// ================= SYSTEM: hold, combo, theme, audio, shake, queue, touch =================
let nextQ = [], holdType = null, holdUsed = false, combo = -1, b2b = 0, lastWasRotate = false;
let holdDirty = true, shakeAmp = 0, _tfPrev = 0, comboMute = false, prevLevelForTheme = 1, themeTarget = null;
try { comboMute = localStorage.getItem('t3_mute') === '1'; } catch(e) {}

const THEMES = [
  { bg:0x05060a, fog:0x0a1224, a:0x00e5ee, b:0xff2d95, amb:0xffffff, exp:1.0 },
  { bg:0x060a04, fog:0x0e2410, a:0x7cff4f, b:0xffd23f, amb:0xf2ffe8, exp:1.02 },
  { bg:0x0a0410, fog:0x240a2e, a:0xc44fff, b:0x4fc3ff, amb:0xf4e8ff, exp:1.05 },
  { bg:0x100602, fog:0x2e1206, a:0xff6a00, b:0xffd500, amb:0xffeede, exp:1.08 },
  { bg:0x020810, fog:0x061a3a, a:0x4f7bff, b:0x00ffd0, amb:0xe8f0ff, exp:1.1 },
  { bg:0x0c0208, fog:0x300618, a:0xff2450, b:0xff9de0, amb:0xffe8f0, exp:1.12 },
];
function curTheme() { const lv = (typeof level === 'number' && level > 0) ? level : 1; return THEMES[(lv - 1) % THEMES.length]; }

// ---- audio ----
let AC = null;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, gain, when, slide) {
  const c = ac(); if (!c || comboMute) return;
  const t0 = c.currentTime + (when || 0);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, gain, when) {
  const c = ac(); if (!c || comboMute) return;
  const t0 = c.currentTime + (when || 0);
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = c.createBufferSource(); s.buffer = buf;
  const g = c.createGain(); g.gain.value = gain || 0.2;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
  s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0);
}
function sfxLand(){ tone(150, 0.16, 'sine', 0.22, 0, 55); noiseBurst(0.08, 0.1); }
const PENTA = [523, 587, 659, 784, 880, 1046, 1174, 1318];
function sfxClear(n, cmb, dsp) {
  for (let i = 0; i < Math.min(n + 2, 6); i++) {
    const f = PENTA[Math.min(i + Math.max(0, cmb - 1), PENTA.length - 1)];
    tone(f, 0.18, 'triangle', 0.14, i * 0.07);
  }
  noiseBurst(0.35, 0.22, 0.05);
  if (dsp) { tone(2093, 0.5, 'sine', 0.1, 0.25); tone(2637, 0.6, 'sine', 0.08, 0.35); }
}
function sfxTspin(){ tone(392, 0.25, 'sawtooth', 0.1); tone(523, 0.25, 'sawtooth', 0.1, 0.08); tone(659, 0.3, 'sawtooth', 0.1, 0.16); }
function sfxHold(){ tone(440, 0.08, 'triangle', 0.1); tone(660, 0.1, 'triangle', 0.1, 0.06); }
function sfxLevel(){ [523,659,784,1046].forEach((f,i)=>tone(f,0.2,'triangle',0.12,i*0.09)); }

// ---- HUD fx tag ----
const fxTag = (() => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);font-weight:800;font-size:28px;letter-spacing:2px;color:#fff;text-shadow:0 0 18px #4fc3ff,0 2px 8px rgba(0,0,0,.6);pointer-events:none;opacity:0;z-index:40;transition:opacity .15s;text-align:center;white-space:pre-line;';
  document.body.appendChild(d);
  let tm;
  return (txt, color) => {
    d.textContent = txt; d.style.color = color || '#fff'; d.style.opacity = 1;
    clearTimeout(tm); tm = setTimeout(() => { d.style.opacity = 0; }, 900);
  };
})();

// ---- t-spin / combo / b2b scoring ----
function tSpinCheck() {
  if (!piece || piece.type !== 'T' || !lastWasRotate) return false;
  let cx = 0, cy = 0, n0 = 0;
  for (const m of piece.members) { cx += m.x; cy += m.y; n0++; }
  cx = Math.round(cx / n0); cy = Math.round(cy / n0);
  let blocked = 0;
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    const X = cx + dx, Y = cy + dy;
    if (Y < 0 || X < 0 || X >= 10 || (board[Y] && board[Y][X] !== 0)) blocked++;
  }
  return blocked >= 3;
}
function applyClearScoring(cleared) {
  if (typeof level === 'number' && level > prevLevelForTheme) { prevLevelForTheme = level; applyTheme(); sfxLevel(); fxTag('LEVEL ' + level, '#ffd23f'); }
  const dsp = tSpinCheck();
  if (!cleared) {
    if (combo >= 0) combo = -1;
    sfxLand();
    return;
  }
  combo++;
  const difficult = cleared === 4 || dsp;
  const back2back = difficult && b2b > 0;
  let add = [0, 100, 300, 500, 800][Math.min(cleared, 4)] * level;
  if (combo > 1) add += 50 * combo * level;
  if (difficult) add += (back2back ? 400 : 100) * level;
  if (dsp) add += [0, 1000, 1500, 2400][Math.min(cleared, 3)] * level;
  b2b = difficult ? b2b + 1 : 0;
  addScore(add);
  const parts = [];
  if (dsp) { parts.push('T-SPIN!'); sfxTspin(); }
  if (cleared === 4) parts.push('TETRIS\n' + (back2back ? 'BACK-TO-BACK!' : '!'));
  if (combo > 1) parts.push('COMBO x' + combo);
  fxTag(parts.join('\n') || '+' + add, (dsp || cleared === 4) ? '#ffd23f' : '#9fe8ff');
  sfxClear(cleared, combo, dsp);
  shakeAmp = Math.min(26, 4 + cleared * cleared * 1.6);
  try {
    const b = Math.max(parseInt(localStorage.getItem('t3_best') || '0', 10) || 0, score);
    localStorage.setItem('t3_best', String(b));
    const el = document.getElementById('best'); if (el) el.textContent = b;
  } catch(e) {}
  if (typeof updateHUD === 'function') updateHUD();
}

// ---- hold ----
function useHold() {
  if (state !== 'playing' || !piece || holdUsed) return;
  const t = holdType; holdType = piece.type; holdUsed = true;
  scene.remove(piece.group);
  spawnPiece(t);
  holdDirty = true; sfxHold();
}
function drawHold() {
  const cv = document.getElementById('holdCanvas'); if (!cv) return;
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  cv.style.opacity = holdUsed ? 0.35 : 1;
  if (!holdType) return;
  if (typeof drawQueueCell === 'function') { drawQueueCell(g, holdType, cv.width / 2, cv.height / 2, 26); return; }
  g.fillStyle = '#9fe8ff'; g.font = 'bold 22px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(holdType, cv.width / 2, cv.height / 2);
}

// ---- level themes ----
function applyTheme() {
  const th = curTheme();
  themeTarget = { bg: new THREE.Color(th.bg), fog: new THREE.Color(th.fog), a: new THREE.Color(th.a), b: new THREE.Color(th.b), amb: new THREE.Color(th.amb), exp: th.exp };
}

// ---- touch controls ----
function fireKey(key) { window.dispatchEvent(new KeyboardEvent('keydown', { key: key })); }
(function () {
  let tx = 0, ty = 0, tt = 0;
  window.addEventListener('touchstart', e => { const t2 = e.touches[0]; tx = t2.clientX; ty = t2.clientY; tt = performance.now(); ac(); }, { passive: true });
  window.addEventListener('touchend', e => {
    const t2 = e.changedTouches[0], dx = t2.clientX - tx, dy = t2.clientY - ty, dt = performance.now() - tt;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24 && dt < 250) { fireKey('x'); return; }
    if (Math.abs(dx) > Math.abs(dy)) {
      const steps = Math.max(1, Math.round(Math.abs(dx) / 40));
      for (let i = 0; i < steps; i++) fireKey(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    } else if (dy > 60) { fireKey(' '); } else if (dy < -60) { fireKey('Enter'); }
  }, { passive: true });
})();

window.addEventListener('keydown', e => {
  const k = (e.key || '').toLowerCase();
  ac();
  if (k === 'm') { comboMute = !comboMute; try { localStorage.setItem('t3_mute', comboMute ? '1' : '0'); } catch(err){} fxTag(comboMute ? 'MUTED' : 'SOUND ON', '#8fa3c8'); }
  if (k === 'c') useHold();
});

// ---- render FX wrapper ----
function renderFX() {
  const now = performance.now() / 1000;
  const dt = _tfPrev ? Math.min(0.1, now - _tfPrev) : 0.016; _tfPrev = now;
  if (themeTarget) {
    const r = 1 - Math.pow(0.2, dt);
    if (scene.background && scene.background.isColor) scene.background.lerp(themeTarget.bg, r);
    if (scene.fog && scene.fog.color) scene.fog.color.lerp(themeTarget.fog, r);
    if (typeof accentA !== 'undefined' && accentA.color) accentA.color.lerp(themeTarget.a, r);
    if (typeof accentB !== 'undefined' && accentB.color) accentB.color.lerp(themeTarget.b, r);
    if (typeof ambLight !== 'undefined' && ambLight.color) ambLight.color.lerp(themeTarget.amb, r);
    renderer.toneMappingExposure += (themeTarget.exp - renderer.toneMappingExposure) * r;
  }
  const cv = renderer.domElement;
  if (shakeAmp > 0.3) {
    shakeAmp *= Math.pow(0.0008, dt);
    cv.style.transform = 'translate(' + ((Math.random() * 2 - 1) * shakeAmp).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * shakeAmp).toFixed(1) + 'px)';
  } else if (shakeAmp) { shakeAmp = 0; cv.style.transform = ''; }
  if (holdDirty) { holdDirty = false; drawHold(); }
}

// ---- init ----
(function () {
  try {
    const b = document.getElementById('best');
    if (b) { const v = parseInt(localStorage.getItem('t3_best') || '0', 10); if (v) b.textContent = v; }
  } catch(e) {}
  applyTheme();
})();
// ================= END SYSTEM =================

function ensureQ(){ while (nextQ.length < 5) nextQ.push(pullFromBag()); nextType_ = nextQ[0]; }

function resetGame() {
  // clear any leftovers from a previous game
  if (piece) scene.remove(piece.group);
  piece = null;
  if (ghostGroup) scene.remove(ghostGroup);
  for (const row of (stackMeshes ?? [])) for (const m of row) if (m) scene.remove(m);
  for (const g of (dying ?? [])) scene.remove(g);
  for (const e of (cracking ?? [])) { scene.remove(e.g); e.mat.dispose(); e.tex.dispose(); }
  cracking = [];
  fireworkFX.clear();

  board = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  stackMeshes = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
  try { bestBeforeRun = parseInt(localStorage.getItem('t3_best') || '0', 10) || 0; } catch (e) { bestBeforeRun = 0; }
  score = 0; lines = 0; level = gameMode === 'rush' ? 10 : 1; bag = []; dying = []; cracking = [];
  dropTimer = 0;

  ghostGroup = new THREE.Group();
  ghostGroup.visible = !window.Settings || Settings.get('ghost');
  for (let i = 0; i < 4; i++) ghostGroup.add(makeBlock(0, true));
  scene.add(ghostGroup);

  ensureQ();
  combo = -1; b2b = 0; holdType = null; holdUsed = false; holdDirty = true;
  prevLevelForTheme = 1;
  spawnPiece();
  updateHUD();
  drawPreview();
}

function pullFromBag() {
  if (!bag.length) bag = 'IJLOS TZ'.replace(' ', '').split('').sort(() => Math.random() - 0.5);
  return bag.pop();
}

function cellsOf(matrix) {
  const out = [];
  for (let r = 0; r < matrix.length; r++)
    for (let c = 0; c < matrix.length; c++)
      if (matrix[r][c]) out.push([c, r]);
  return out;
}

function collides(matrix, px, py) {
  for (const [c, r] of cellsOf(matrix)) {
    const bx = px + c, by = py + r;
    if (bx < 0 || bx >= COLS || by >= ROWS) return true;
    if (by >= 0 && board[by][bx]) return true;   // above the well is free space
  }
  return false;
}

function spawnPiece(_ft) {
  const type = _ft || nextQ.shift();
  piecesPlaced++;
  const pel = document.getElementById('pieces'); if (pel) pel.textContent = piecesPlaced;
  ensureQ();
  nextType_ = nextQ[0];
  holdUsed = false;
  lastWasRotate = false;
  const matrix = SHAPES[type].map(row => row.slice());
  const px = Math.floor((COLS - matrix.length) / 2);
  piece = { type, matrix, x: px, y: 0, group: new THREE.Group() };
  for (let i = 0; i < 4; i++) piece.group.add(makeBlock(COLORS[type]));
  scene.add(piece.group);
  if (collides(piece.matrix, piece.x, piece.y)) {
    scene.remove(piece.group); piece = null; gameOver(); return;
  }
  syncPieceMeshes(); updateGhost();
}

function syncPieceMeshes() {
  const cells = cellsOf(piece.matrix);
  cells.forEach(([c, r], i) => {
    const g = piece.group.children[i];
    g.position.set(wx(piece.x + c), wy(piece.y + r), 0);
  });
}

function updateGhost() {
  let gy = piece.y;
  while (!collides(piece.matrix, piece.x, gy + 1)) gy++;
  const cells = cellsOf(piece.matrix);
  cells.forEach(([c, r], i) => {
    const g = ghostGroup.children[i];
    g.position.set(wx(piece.x + c), wy(gy + r), 0);
  });
}

// ---------- piece actions ----------
function rotateMatrix(m, cw) {
  const N = m.length;
  const out = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++)
      out[i][j] = cw ? m[N - 1 - j][i] : m[j][N - 1 - i];
  return out;
}

function tryRotate(d){ const r = tryRotateBase(d); if (r !== false && r !== 0) lastWasRotate = true; return r; }
function tryRotateBase(cw) {
  if (piece.type === 'O') return;
  const rotated = rotateMatrix(piece.matrix, cw);
  for (const k of [0, -1, 1, -2, 2]) {           // simple wall kicks
    if (!collides(rotated, piece.x + k, piece.y)) {
      piece.matrix = rotated; piece.x += k;
      syncPieceMeshes(); updateGhost();
      return;
    }
  }
}

function tryMove(dx) {
  lastWasRotate = false;
  if (!collides(piece.matrix, piece.x + dx, piece.y)) {
    piece.x += dx;
    syncPieceMeshes(); updateGhost();
  }
}

function stepDown(scored) {
  lastWasRotate = false;
  if (!collides(piece.matrix, piece.x, piece.y + 1)) {
    piece.y++;
    if (scored) { addScore(1); updateHUD(); }
    syncPieceMeshes(); updateGhost();
    dropTimer = 0;
    return true;
  }
  lockPiece();
  return false;
}

function hardDrop() {
  let d = 0;
  while (!collides(piece.matrix, piece.x, piece.y + 1)) { piece.y++; d++; }
  addScore(2 * d);
  syncPieceMeshes();
  lockPiece();
}

function lockPiece() {
  const cells = cellsOf(piece.matrix);
  const blocks = piece.group.children.slice();   // snapshot: scene.add(g) re-parents mid-loop
  let topped = false;
  cells.forEach(([c, r], i) => {
    const bx = piece.x + c, by = piece.y + r;
    const g = blocks[i];
    if (by < 0) { topped = true; return; }
    board[by][bx] = COLORS[piece.type];
    g.position.set(wx(bx), wy(by), 0);
    scene.add(g);                       // reparent into the scene
    stackMeshes[by][bx] = g;
  });
  scene.remove(piece.group);
  piece = null;
  if (topped) { gameOver(); return; }

  const cleared = clearFullRows();
  applyClearScoring(cleared);
  if (cleared) {
    const pts = [0, 100, 300, 500, 800][cleared] * level;
    addScore(pts);
    lines += cleared;
    level = Math.floor(lines / 10) + (gameMode === 'rush' ? 10 : 1);
    showScorePop('+ ' + pts);
  }
  updateHUD();
  // hold the drop briefly so the fireworks read before the next piece starts falling
  dropTimer = -420;
  spawnPiece();
}

function clearFullRows() {
  const full = [];
  for (let r = 0; r < ROWS; r++) if (board[r].every(v => v)) full.push(r);
  if (!full.length) return 0;

  const now = performance.now();
  for (let r of full) {                 // r indexes pre-shift rows; hold row id for the burst
    for (let c = 0; c < COLS; c++) {
      const g = stackMeshes[r][c];
      if (g) crackBlock(g, wx(c), wy(r), board[r][c], r, now + Math.random() * 130);
      else spawnBurst(wx(c), wy(r), board[r][c], r);
    }
  }
  for (let i = full.length - 1; i >= 0; i--) {
    board.splice(full[i], 1);
    stackMeshes.splice(full[i], 1);
  }
  for (let i = 0; i < full.length; i++) {
    board.unshift(new Array(COLS).fill(0));
    stackMeshes.unshift(new Array(COLS).fill(null));
  }
  for (let r = 0; r < ROWS; r++)          // re-sync meshes after the shift
    for (let c = 0; c < COLS; c++) {
      const g = stackMeshes[r][c];
      if (g) g.position.set(wx(c), wy(r), 0);
    }
  return full.length;
}

// ---------- crack phase ----------
// A full row doesn't detonate right away: each cube gets a sheet of impact
// cracks that spider outward over ~0.5s while the block shudders harder and
// harder, and only then does it pop into fireworks (staggered per cube).
let crackUntil = 0;
const crackDur = 480;
const crackGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);

function crackSegments() {
  // radiating spider web with sub-branches; every segment carries the
  // progress value (0..1) at which it first becomes visible
  const segs = [];
  const push = (x, y, a, len, depth, t0) => {
    let px = x, py = y, ang = a;
    const steps = 3 + (Math.random() * 3 | 0);
    for (let s = 0; s < steps; s++) {
      ang += (Math.random() - 0.5) * 1.0;
      const l = len * (0.7 + Math.random() * 0.6);
      const nx = px + Math.cos(ang) * l, ny = py + Math.sin(ang) * l;
      const t = Math.min(0.95, t0 + 0.12 + Math.random() * 0.25);
      segs.push({ x1: px, y1: py, x2: nx, y2: ny, t });
      if (depth < 2 && Math.random() < 0.55)
        push(nx, ny, ang + (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.8), len * 0.6, depth + 1, t);
      px = nx; py = ny;
    }
  };
  const roots = 4 + (Math.random() * 3 | 0);
  const ox = 64 + (Math.random() - 0.5) * 20, oy = 64 + (Math.random() - 0.5) * 20;
  for (let i = 0; i < roots; i++)
    push(ox, oy, (i / roots) * Math.PI * 2 + Math.random() * 0.8, 13 + Math.random() * 8, 0, 0);
  segs.sort((a, b) => a.t - b.t);   // draw in appearance order
  return segs;
}

function crackBlock(g, x, y, colorHex, row, t0) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;                    // 64px: 4x less canvas memory and 4x less upload per frame than 128
  const ctx = cv.getContext('2d');
  ctx.scale(0.5, 0.5);                          // draw in 128-space, retain the chunkier look
  const tex = new THREE.CanvasTexture(cv);
  const stroke = '#' + new THREE.Color(colorHex || 0xffcc44)
    .lerp(new THREE.Color(0xffffff), 0.55).getHexString();
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.5, depthWrite: false });
  g.add(new THREE.Mesh(crackGeo, mat));
  cracking.push({ g, mat, ctx, tex, stroke, segs: crackSegments(),
                  x, y, row, color: colorHex, t0, drawn: 0 });
  crackUntil = Math.max(crackUntil, t0 + crackDur);
}

function animateCracking(now) {
  for (let i = cracking.length - 1; i >= 0; i--) {
    const e = cracking[i];
    const p = (now - e.t0) / crackDur;
    if (p >= 1) {                        // fully cracked -> detonate the cube
      e.g.remove(e.g.children[e.g.children.length - 1]);
      e.mat.dispose(); e.tex.dispose();
      spawnBurst(e.x, e.y, e.color, e.row);
      e.g.userData.dieAt = now + 90;
      dying.push(e.g);
      cracking.splice(i, 1);
      continue;
    }
    if (p <= 0) {                        // staggered start: leave it alone for now
      if (Math.random() < 0.02)          // tiny pre-impact tremble
        e.g.position.x = e.x + (Math.random() - 0.5) * 0.02;
      continue;
    }
    // crawl the cracks: redraw the canvas with everything born so far.
    let d = 0;
    while (d < e.segs.length && p >= e.segs[d].t) d++;
    if (d !== e.drawn) {
      e.drawn = d;
      const ctx = e.ctx;
      ctx.clearRect(0, 0, 128, 128);
      ctx.lineCap = 'round';
      ctx.strokeStyle = e.stroke;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 0; k < d; k++) {
        const s = e.segs[k];
        ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();
      // soft halo baked in: one faint wide pass over the same path,
      // cheap enough even when 40 blocks crack at once (no shadowBlur)
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      e.tex.needsUpdate = true;
    }
    e.mat.opacity = 0.4 + p * 0.6;
    // shudder builds with the cracking
    const amp = 0.01 + p * p * 0.09;
    e.g.position.set(e.x + (Math.random() - 0.5) * amp, e.y + (Math.random() - 0.5) * amp, 0);
  }
}

function animateDying(now) {
  if (!dying) return;
  for (let i = dying.length - 1; i >= 0; i--) {
    const g = dying[i];
    const p = 1 - Math.max(0, g.userData.dieAt - now) / 90;
    g.scale.setScalar(Math.max(1 + p * 0.6, 0.001));
    if (p >= 1) { scene.remove(g); dying.splice(i, 1); }
  }
}

// ---------- fireworks ----------
const fxPointMatProto = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, vertexColors: true,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aSize;
    varying vec3 vColor;
    void main() {
      vColor = color;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (150.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying vec3 vColor;
    uniform float uFade;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, d);
      a *= a * uFade;               // hot center, soft tail
      if (a < 0.003) discard;
      gl_FragColor = vec4(vColor, a);
    }`
});

const fxRingGeo = new THREE.RingGeometry(0.30, 0.40, 40);

// PERSISTENT FLASH-LIGHT POOL. The scene's point-light count must never change:
// every add/remove forces three.js to recompile every material in the scene,
// and recompiling the transmissive glass is brutally slow on real GPUs — a
// 4-row clear spawned/removed 40 lights and froze the screen. So the pool is
// added exactly once at startup and recycled forever; a dead flash just
// drops its intensity back to 0 and stays in the scene.
const FX_POOL = 5;
const fxLightPool = [];
for (let i = 0; i < FX_POOL; i++) {
  const L = new THREE.PointLight(0xffffff, 0, 9, 2);
  L.position.set(0, 0, 99);          // parked off-view while idle (intensity 0 anyway)
  scene.add(L);
  fxLightPool.push(L);
}
function acquireFxLight() {
  const busy = new Set(fireworkFX.flashes.map(f => f.light));
  for (const L of fxLightPool) if (!busy.has(L)) return L;
  return null;                          // all 5 busy: flash is skipped, sparks carry it
}

// PRE-WARM: compile the exact shader variants the burst uses at startup,
// so a big clear never pays for compilation mid-explosion. Three variants:
// spark Points, the DoubleSide additive ring, and the mapped crack overlay.
{
  const wgeo = new THREE.BufferGeometry();
  wgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  wgeo.setAttribute('color',    new THREE.BufferAttribute(new Float32Array(3), 3));
  wgeo.setAttribute('aSize',    new THREE.BufferAttribute(new Float32Array(1), 1));
  const wmat = fxPointMatProto.clone();
  wmat.uniforms = { uFade: { value: 0 } };
  const wPoints = new THREE.Points(wgeo, wmat);

  const w1 = document.createElement('canvas'); w1.width = w1.height = 2;
  const wtex = new THREE.CanvasTexture(w1);
  const wRing = new THREE.Mesh(fxRingGeo, new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  const wCrack = new THREE.Mesh(crackGeo, new THREE.MeshBasicMaterial({
    map: wtex, transparent: true, opacity: 0.5, depthWrite: false }));

  const warm = new THREE.Group();
  warm.add(wPoints, wRing, wCrack);
  warm.position.set(-400, -400, 0);           // never visible
  scene.add(warm);
  renderer.compile(scene, camera);            // one-time cost, paid on the start screen
  scene.remove(warm);
  wgeo.dispose(); wmat.dispose();
  wRing.material.dispose(); wCrack.material.dispose(); wtex.dispose();
}

const fireworkFX = { rings: [], parts: [], flashes: [],

  clear() {
    for (const p of this.parts)   { scene.remove(p.points); p.points.geometry.dispose(); p.mat.dispose(); }
    for (const r of this.rings)   { scene.remove(r.mesh); r.mesh.material.dispose(); }
    for (const f of this.flashes) f.light.intensity = 0;   // park: pool lights never leave the scene
    this.parts = []; this.rings = []; this.flashes = [];
  }
};

function spawnBurst(x, y, colorHex, row) {
  const delay = Math.abs(row - ROWS / 2 + 0.5) * 35;      // ripple outward from mid-height
  const tint = new THREE.Color(colorHex || 0xffcc44);

  // --- sparks / trails ---
  const N = 70;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
  const col = new Float32Array(N * 3), size = new Float32Array(N);
  const gold = new THREE.Color(0xffd75e), ice = new THREE.Color(0x66f0ff), white = new THREE.Color(0xfff2d0);
  for (let i = 0; i < N; i++) {
    pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = 0;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    let sp = 2.5 + Math.random() * 6.5;
    if (i % 9 === 0) sp *= 1.8;                            // a few firework-missile streaks
    vel[i*3]   = Math.sin(ph) * Math.cos(th) * sp;
    vel[i*3+1] = Math.sin(ph) * Math.sin(th) * sp;
    vel[i*3+2] = Math.cos(ph) * sp * 0.75 + 1.2;           // pop toward the camera
    const c = i < N * 0.45 ? tint : [white, gold, ice][Math.random() * 3 | 0];
    const dim = 0.75 + Math.random() * 0.45;
    col[i*3] = c.r * dim; col[i*3+1] = c.g * dim; col[i*3+2] = c.b * dim;
    size[i] = i % 9 === 0 ? 5.5 : 2.2 + Math.random() * 2.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize',    new THREE.BufferAttribute(size, 1));
  const mat = fxPointMatProto.clone();
  mat.uniforms = { uFade: { value: 0 } };
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;                                  // hidden until its delay elapses
  scene.add(points);
  fireworkFX.parts.push({ points, mat, vel, life: 0, max: 0.85 + Math.random() * 0.4, delay });

  // --- shockwave ring ---
  const ringMat = new THREE.MeshBasicMaterial({
    color: tint.clone().lerp(new THREE.Color(0xffffff), 0.5),
    transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const ring = new THREE.Mesh(fxRingGeo, ringMat);
  ring.position.set(x, y, 0.7);
  ring.visible = false;
  scene.add(ring);
  fireworkFX.rings.push({ mesh: ring, t: 0, max: 0.45, delay });

  // --- light flash (recycled from the permanent pool; no scene.add/remove) ---
  const light = acquireFxLight();
  if (light) {
    light.color.copy(tint);
    light.position.set(x, y, 1.4);
    light.intensity = 0;
    fireworkFX.flashes.push({ light, t: 0, max: 0.32, delay });
  }
}

function updateFireworks(dt) {
  const fx = fireworkFX;
  const s = dt / 1000;

  for (let i = fx.parts.length - 1; i >= 0; i--) {
    const p = fx.parts[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.points.visible = true;
    p.life += s;
    const k = p.life / p.max;
    if (k >= 1) {
      scene.remove(p.points); p.points.geometry.dispose(); p.mat.dispose();
      fx.parts.splice(i, 1); continue;
    }
    const posA = p.points.geometry.attributes.position.array;
    const drag = Math.max(0, 1 - 2.6 * s);
    for (let j = 0; j < posA.length / 3; j++) {
      p.vel[j*3]   *= drag;
      p.vel[j*3+1]  = p.vel[j*3+1] * drag - 9.5 * s;       // gravity
      p.vel[j*3+2] *= drag;
      posA[j*3]   += p.vel[j*3]   * s;
      posA[j*3+1] += p.vel[j*3+1] * s;
      posA[j*3+2] += p.vel[j*3+2] * s;
    }
    p.points.geometry.attributes.position.needsUpdate = true;
    p.mat.uniforms.uFade.value = Math.pow(1 - k, 1.4);
  }

  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i];
    if (r.delay > 0) { r.delay -= dt; continue; }
    r.mesh.visible = true;
    r.t += s;
    const k = r.t / r.max;
    if (k >= 1) { scene.remove(r.mesh); fx.rings.splice(i, 1); continue; }
    const e = 1 - Math.pow(1 - k, 3);
    r.mesh.scale.setScalar(0.4 + e * 3.4);
    r.mesh.material.opacity = 0.95 * (1 - k);
  }

  for (let i = fx.flashes.length - 1; i >= 0; i--) {
    const f = fx.flashes[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.t += s;
    const k = f.t / f.max;
    if (k >= 1) { f.light.intensity = 0; fx.flashes.splice(i, 1); continue; }
    f.light.intensity = 26 * (1 - k) * (1 - k);
  }
}

const dropInterval = () => Math.max(120, 1000 * Math.pow(0.82, level - 1));

// ---------- input ----------
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const settingsOpen = !document.getElementById('settingsScreen').classList.contains('hidden');
  if (k === 's' || (k === 'Escape' && settingsOpen)) { if (window.toggleSettings) window.toggleSettings(); return; }
  if (settingsOpen) return;
  if (state === 'start' && (k === 'Enter' || k === ' ')) { startGame(); return; }
  if (k === 'p' || k === 'Escape') { togglePause(); return; }
  if (k === 'r') { startGame(); return; }
  if (state !== 'playing' || !piece) return;
  keys.add(k);
  if (e.repeat) return;
  switch (k) {
    case 'ArrowLeft':  tryMove(-1); repeatDir = -1; repeatAt = performance.now() + dasMs(); break;
    case 'ArrowRight': tryMove(1);  repeatDir = 1;  repeatAt = performance.now() + dasMs(); break;
    case 'ArrowUp': case 'x': tryRotate(true);  break;
    case 'z': tryRotate(false); break;
    case ' ': hardDrop(); break;
  }
});
addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys.delete(k);
  if ((k === 'ArrowLeft' && repeatDir === -1) || (k === 'ArrowRight' && repeatDir === 1)) repeatDir = 0;
});

// ---------- HUD / preview ----------
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const piecesEl = document.getElementById('pieces');
const ppsEl = document.getElementById('pps');
function updateHUD() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
  if (piecesEl) piecesEl.textContent = piecesPlaced;
  if (ppsEl) {
    const secs = (performance.now() - gameStartT) / 1000;
    ppsEl.textContent = (state === 'playing' && secs > 1) ? (piecesPlaced / secs).toFixed(2) : '0.00';
  }
}

function showScorePop(text) {
  const el = document.getElementById('scorePop');
  el.textContent = text;
  el.style.transition = 'none';
  el.style.opacity = 1;
  el.style.transform = 'translateX(-50%) scale(1.15)';
  requestAnimationFrame(() => {
    el.style.transition = 'opacity .9s ease, transform .9s ease';
    el.style.opacity = 0;
    el.style.transform = 'translateX(-50%) scale(.9) translateY(-30px)';
  });
}

const cssColor = hex => '#' + hex.toString(16).padStart(6, '0');

// draws one tetromino centered at (cx, cy) with `size`-px cells
function drawQueueCell(g, type, cx, cy, size) {
  const cells = cellsOf(SHAPES[type]);
  const minC = Math.min(...cells.map(c => c[0])), maxC = Math.max(...cells.map(c => c[0]));
  const minR = Math.min(...cells.map(c => c[1])), maxR = Math.max(...cells.map(c => c[1]));
  const ox = cx - ((maxC - minC + 1) * size) / 2 - minC * size;
  const oy = cy - ((maxR - minR + 1) * size) / 2 - minR * size;
  for (const [c, r] of cells) {
    const x = ox + c * size, y = oy + r * size;
    g.fillStyle = cssColor(COLORS[type]);
    g.fillRect(x + 3, y + 3, size - 6, size - 6);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x + 3, y + 3, size - 6, Math.max(4, size * 0.2));
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 2;
    g.strokeRect(x + 4, y + 4, size - 8, size - 8);
  }
}

function drawPreview() {
  const cv = document.getElementById('nextCanvas');
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const count = Math.min(window.Settings ? Settings.get('next') : 1, 3, nextQ.length);
  const slot = cv.height / count;
  for (let i = 0; i < count; i++) {
    const type = nextQ[i];
    const cells = cellsOf(SHAPES[type]);
    const minC = Math.min(...cells.map(c => c[0])), maxC = Math.max(...cells.map(c => c[0]));
    const minR = Math.min(...cells.map(c => c[1])), maxR = Math.max(...cells.map(c => c[1]));
    const size = count === 1 ? 40 : count === 2 ? 34 : 30;
    const ox = cv.width / 2 - ((maxC - minC + 1) * size) / 2 - minC * size;
    const oy = slot * i + slot / 2 - ((maxR - minR + 1) * size) / 2 - minR * size;
    for (const [c, r] of cells) {
      const x = ox + c * size, y = oy + r * size;
      g.fillStyle = cssColor(COLORS[type]);
      g.fillRect(x + 3, y + 3, size - 6, size - 6);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x + 3, y + 3, size - 6, Math.max(4, size * 0.2));
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 2;
      g.strokeRect(x + 4, y + 4, size - 8, size - 8);
    }
  }
}
const dasMs = () => window.Settings ? Settings.get('das') : 165;
const arrMs = () => window.Settings ? Settings.get('arr') : 55;
const softMs = () => window.Settings ? Settings.get('soft') : 45;

// ---------- state transitions ----------
// Mode picker on the start screen (Marathon vs Rush).
(function wireModePicker() {
  const seg = document.getElementById('modeSeg');
  const hint = document.getElementById('modeHint');
  if (!seg || !hint) return;
  setMode(gameMode);
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.m) setMode(b.dataset.m);
  });
  function setMode(m) {
    gameMode = m;
    try { localStorage.setItem('t3_mode', m); } catch (e) {}
    for (const b of seg.children) b.classList.toggle('on', b.dataset.m === m);
    hint.textContent = m === 'rush'
      ? 'Rush \u2014 starts at race speed, every point doubled.'
      : 'Marathon \u2014 classic ladder, speed ramps every 10 lines.';
  }
})();

function startGame() {
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameOverScreen').classList.add('hidden');
  document.getElementById('pauseScreen').classList.add('hidden');
  resetGame();
  state = 'playing';
  if (window.Music) window.Music.start();
}
function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    document.getElementById('pauseScreen').classList.remove('hidden');
  } else if (state === 'paused') {
    state = 'playing';
    document.getElementById('pauseScreen').classList.add('hidden');
  }
}
// ---------- high scores ----------
function loadScores() {
  try { return JSON.parse(localStorage.getItem(HS_KEY) || '[]'); } catch (e) { return []; }
}
function renderScores() {
  const scores = loadScores();
  for (const id of ['scoreTable', 'scoreTableGo']) {
    const ol = document.getElementById(id);
    if (!ol) continue;
    ol.innerHTML = '';
    if (!scores.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No scores yet \u2014 be the first!'; ol.appendChild(li); continue; }
    for (const s of scores) {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.className = 'hsName'; n.textContent = s.name;
      const v = document.createElement('span'); v.className = 'hsScore'; v.textContent = s.score.toLocaleString() + (s.mode === 'rush' ? ' \u26a1' : '');
      li.append(n, v); ol.appendChild(li);
    }
  }
}
function saveCurrentScore() {
  const name = (document.getElementById('nameInput').value.trim() || 'PLAYER').slice(0, 12);
  const scores = loadScores();
  scores.push({ name, score, level, lines, mode: gameMode, date: Date.now() });
  scores.sort((a, b) => b.score - a.score);
  try { localStorage.setItem(HS_KEY, JSON.stringify(scores.slice(0, 5))); } catch (e) {}
  document.getElementById('saveScoreRow').classList.add('hidden');
  renderScores();
}
document.getElementById('saveScoreBtn').addEventListener('click', saveCurrentScore);
document.getElementById('nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') saveCurrentScore(); e.stopPropagation(); });
renderScores();

function gameOver() {
  state = 'over';
  document.getElementById('finalScore').textContent = 'Final score: ' + score;
  const scores = loadScores();
  const qualifies = score > 0 && (scores.length < 5 || score > scores[scores.length - 1].score);
  document.getElementById('saveScoreRow').classList.toggle('hidden', !qualifies);
  renderScores();
  document.getElementById('gameOverScreen').classList.remove('hidden');
  if (score > 0 && score > bestBeforeRun) fxTag('NEW BEST!', '#ffd23f');
}

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('resumeBtn').addEventListener('click', togglePause);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- main loop ----------
let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(100, now - lastT);
  lastT = now;

  renderFX();
  animateCracking(now);
  animateDying(now);
  updateFireworks(dt);
  camera.position.x = Math.sin(now * 0.00012) * 1.5
    + (Math.random() * 2 - 1) * Math.min(shakeAmp, 26) * 0.014;   // gentle sway + shake jitter
  camera.position.z = 25.5 - Math.min(1.2, shakeAmp * 0.05);      // punch-in on big clears
  key.position.x = 2.5 + Math.sin(now * 0.00012) * 2.5; // light drifts a touch wider, so shadows glide
  camera.lookAt(0, 0, 0);
  if (shakeAmp > 0.5) camera.rotation.z += (Math.random() * 2 - 1) * shakeAmp * 0.0009;

  if (state === 'playing' && piece) {
    if (repeatDir && now >= repeatAt) {
      tryMove(repeatDir);
      repeatAt = now + arrMs();
    }
    const soft = keys.has('ArrowDown');
    const interval = soft ? Math.min(softMs(), dropInterval()) : dropInterval();
    dropTimer += dt;
    if (dropTimer >= interval) { dropTimer = 0; stepDown(soft); }
    ppsTick += dt;
    if (ppsTick >= 1000) { ppsTick = 0; updateHUD(); }
  }
  if (window.PostFX && PostFX.render) PostFX.render(scene, camera);
  else renderer.render(scene, camera);
}
requestAnimationFrame(loop);
