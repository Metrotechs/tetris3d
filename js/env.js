// ---------- per-level environments ----------
// The palettes already lerp per level (see applyTheme in game.js); this adds
// actual *things* in the world: a slowly rotating starfield, soft nebula clouds
// behind the well, and floating "motes" whose motion character changes per level
// (rising sparks, fireflies, drifting snow, fast embers, fluttering petals).
// Layer-up flash: nebulae/stars briefly brighten when the level increases.
(function () {
  if (typeof THREE === 'undefined') return;

  // soft radial-gradient sprite, reused for nebulae and motes
  const tex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();

  // ---- starfield ----
  const STAR_N = 1100;
  const pos = new Float32Array(STAR_N * 3);
  for (let i = 0; i < STAR_N; i++) {
    // random direction on a shell, pushed behind & around the well
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    const r = 45 + Math.random() * 55;
    v.multiplyScalar(r);
    pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({
    size: 1.3, map: tex, transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xcfe0ff,
  });
  starMat.fog = false; // stars live beyond the play fog; don't let fog eat them
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // ---- nebula clouds ----
  const nebs = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.12,
    });
    m.fog = false;
    const s = new THREE.Sprite(m);
    const sc = 30 + Math.random() * 35;
    s.scale.set(sc, sc, 1);
    s.position.set((Math.random() - 0.5) * 70, (Math.random() - 0.5) * 34, -35 - Math.random() * 30);
    s.userData = {
      baseO: 0.09 + Math.random() * 0.09,
      baseX: s.position.x, baseY: s.position.y,
      ph: Math.random() * Math.PI * 2,
      sp: 0.05 + Math.random() * 0.08,
    };
    nebs.push(s); scene.add(s);
  }

  // ---- motes ----
  // motion character per theme level (1-6, then wraps): vy up/down, sway, drift, size
  const MOTE_CFG = [
    { vy:  1.6, sway: 0.6, vx: 0.0, size: 0.34 }, // 1 neon: rising sparks
    { vy:  1.0, sway: 1.8, vx: 0.0, size: 0.28 }, // 2 forest: wandering fireflies
    { vy: -0.8, sway: 0.9, vx: 0.1, size: 0.32 }, // 3 crystal: drifting dream-motes
    { vy:  3.0, sway: 1.1, vx: 0.0, size: 0.26 }, // 4 lava: fast rising embers
    { vy: -1.7, sway: 0.4, vx: 0.0, size: 0.30 }, // 5 ice: falling snow
    { vy: -1.0, sway: 2.4, vx: 0.5, size: 0.34 }, // 6 rose: fluttering petals
  ];
  const MOTE_N = 110;
  const motes = [];
  for (let i = 0; i < MOTE_N; i++) {
    const m = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.5,
    });
    const s = new THREE.Sprite(m);
    const u = MOTE_CFG[0];
    s.scale.set(u.size, u.size, 1);
    s.position.set((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 26, -3 - Math.random() * 7);
    s.userData = {
      f: 0.5 + Math.random(),          // per-mote speed factor
      ph: Math.random() * Math.PI * 2,
      vy: u.vy,
    };
    motes.push(s); scene.add(s);
  }

  // ---- animation ----
  let _lv = (typeof level === 'number') ? level : 1;
  let flash = 0, _prev = performance.now() / 1000;
  const tmpC = new THREE.Color();

  function frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.1, Math.max(0, now - _prev)); _prev = now;
    const lv = (typeof level === 'number' && level > 0) ? level : 1;
    if (lv > _lv) flash = 1;           // level-up burst
    _lv = lv;
    const th = (typeof curTheme === 'function') ? curTheme() : null;
    const conf = MOTE_CFG[(lv - 1) % MOTE_CFG.length];
    const r = 1 - Math.pow(0.2, dt);   // same lerp rate as theme colors
    flash *= Math.pow(0.08, dt);       // burst decays over ~1 s

    // stars: slow tumble, tint blends toward the theme accents
    stars.rotation.y += 0.006 * dt * 10;
    stars.rotation.x += 0.0015 * dt * 10;
    if (th) {
      tmpC.set(th.a).lerp(new THREE.Color(th.b), 0.5).lerp(new THREE.Color(0xffffff), 0.35);
      starMat.color.lerp(tmpC, r);
    }
    starMat.opacity = 0.85 * (1 + 0.8 * flash);

    // nebulae: drift, tint alternates accent / deep fog color, flash on level-up
    const tints = th ? [th.a, th.fog, th.b, th.a, th.fog] : null;
    for (let i = 0; i < nebs.length; i++) {
      const s = nebs[i], u = s.userData;
      s.position.x = u.baseX + Math.sin(now * u.sp + u.ph) * 3;
      s.position.y = u.baseY + Math.cos(now * u.sp * 0.7 + u.ph) * 2;
      s.material.opacity = u.baseO * (1 + 3.5 * flash);
      if (tints) s.material.color.lerp(tmpC.set(tints[i]), r);
    }

    // motes: character (velocity/sway) lerps between level configs
    for (const s of motes) {
      const u = s.userData;
      u.vy += (conf.vy - u.vy) * r;
      const sc = conf.size * (0.7 + 0.3 * Math.sin(now * 0.8 + u.ph));
      s.scale.set(sc, sc, 1);
      let y = s.position.y + u.vy * u.f * dt;
      let x = s.position.x + (Math.sin(now * 1.3 + u.ph) * conf.sway + conf.vx) * dt;
      if (y > 13) { y = -13; x = (Math.random() - 0.5) * 34; }
      if (y < -13) { y = 13; x = (Math.random() - 0.5) * 34; }
      if (x > 17) x = -17; else if (x < -17) x = 17;
      s.position.y = y; s.position.x = x;
      if (th) s.material.color.lerp(tmpC.set(th.a), r);
    }
  }

  // hook after the game's own frame updates without touching game.js
  if (typeof loop === 'function') {
    const orig = loop; // eslint-disable-line no-func-assign
    loop = function (nowMs) { frame(nowMs); orig(nowMs); };
  } else {
    (function spin(n) { requestAnimationFrame(spin); frame(n); })(performance.now());
  }
})();
