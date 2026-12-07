// ---------- post-processing: bloom + vignette ----------
// Lightweight custom bloom chain (no EffectComposer imports needed):
//   scene -> HDR render target -> bright pass -> separable gaussian blur at
//   three scales (tight / mid / wide) -> additive composite with vignette.
// Because the composite pass draws straight to the screen, it also does the
// linear -> sRGB encode manually (the renderer skips that for render targets).
(function () {
  if (typeof THREE === 'undefined' || typeof renderer === 'undefined') return;

  const dbs = renderer.getDrawingBufferSize(new THREE.Vector2());
  const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };

  // Full-res HDR scene buffer, MSAA on WebGL2 (renderer AA is bypassed for RTs).
  const sceneRT = new THREE.WebGLRenderTarget(Math.max(1, dbs.x), Math.max(1, dbs.y),
    Object.assign({ samples: renderer.capabilities.isWebGL2 ? 4 : 0 }, opts));

  // Half-res ping-pong targets: rtA holds the tight blur, rtC the mid,
  // rtD the wide; rtB is pure scratch.
  const mk = () => new THREE.WebGLRenderTarget(Math.max(1, dbs.x >> 1), Math.max(1, dbs.y >> 1), opts);
  const rtA = mk(), rtB = mk(), rtC = mk(), rtD = mk();

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  quadScene.add(quad);

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  // Soft-knee bright pass: only pixels above threshold leak into the glow.
  // Half-float lets emissive trim, clear flashes and firework sparks go > 1.0,
  // so the neon bits bloom first.
  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, thr: { value: 0.72 }, knee: { value: 0.45 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tex; uniform float thr, knee; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tex, vUv).rgb;
        float mx = max(c.r, max(c.g, c.b));
        float soft = clamp(mx - thr + knee, 0.0, 2.0 * knee);
        soft = soft * soft / (4.0 * knee);
        float w = max(soft, mx - thr) / max(mx, 1e-4);
        gl_FragColor = vec4(c * w, 1.0);
      }`
  });

  // 5-tap gaussian with bilinear fetches (a full 9-tap for the price of 5).
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() }, spread: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tex; uniform vec2 dir; uniform float spread; varying vec2 vUv;
      void main() {
        vec2 o = dir * spread;
        vec2 d1 = o * 1.3846154, d2 = o * 3.2307692;
        vec3 c = texture2D(tex, vUv).rgb * 0.2270270;
        c += (texture2D(tex, vUv + d1).rgb + texture2D(tex, vUv - d1).rgb) * 0.3162162;
        c += (texture2D(tex, vUv + d2).rgb + texture2D(tex, vUv - d2).rgb) * 0.0702703;
        gl_FragColor = vec4(c, 1.0);
      }`
  });

  // Composite: scene + weighted bloom scales, soft shoulder so halos roll off
  // instead of clipping to white slabs, gentle vignette, sRGB encode.
  const compMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tTight: { value: null }, tMid: { value: null }, tWide: { value: null },
      strength: { value: 0.95 },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tScene, tTight, tMid, tWide; uniform float strength; varying vec2 vUv;
      vec3 lin2srgb(vec3 c) {
        return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.00313), c));
      }
      void main() {
        vec3 c = texture2D(tScene, vUv).rgb;
        c += strength * (texture2D(tTight, vUv).rgb * 0.55
                       + texture2D(tMid,   vUv).rgb * 0.45
                       + texture2D(tWide,  vUv).rgb * 0.40);
        c *= 1.0 / (1.0 + 0.20 * max(c - vec3(0.8), vec3(0.0)));
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q, q) * 0.5;
        gl_FragColor = vec4(lin2srgb(clamp(c, 0.0, 1.0)), 1.0);
      }`
  });

  function blit(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target || null);
    renderer.render(quadScene, quadCam);
  }

  // Horizontal src -> tmp, then vertical tmp -> dst.
  function blurPP(src, tmp, dst, spread) {
    blurMat.uniforms.tex.value = src.texture;
    blurMat.uniforms.dir.value.set(spread / Math.max(1, tmp.width), 0);
    blit(blurMat, tmp);
    blurMat.uniforms.tex.value = tmp.texture;
    blurMat.uniforms.dir.value.set(0, spread / Math.max(1, dst.height));
    blit(blurMat, dst);
  }

  let enabled = true;

  function render(sc, cam) {
    if (!enabled) {
      renderer.setRenderTarget(null);
      renderer.render(sc, cam);
      return;
    }
    renderer.setRenderTarget(sceneRT);
    renderer.render(sc, cam);

    brightMat.uniforms.tex.value = sceneRT.texture;
    blit(brightMat, rtA);

    blurPP(rtA, rtB, rtA, 1.0);    // tight glow stays in rtA
    blurPP(rtA, rtB, rtC, 2.8);    // mid glow  -> rtC
    blurPP(rtC, rtB, rtD, 4.2);    // wide glow -> rtD

    compMat.uniforms.tScene.value = sceneRT.texture;
    compMat.uniforms.tTight.value = rtA.texture;
    compMat.uniforms.tMid.value   = rtC.texture;
    compMat.uniforms.tWide.value  = rtD.texture;
    // Screen shake locally cranks the glow so big clears literally light up.
    const shake = (typeof shakeAmp === 'number') ? shakeAmp : 0;
    compMat.uniforms.strength.value = 0.95 + Math.min(1.5, shake * 0.055);
    blit(compMat, null);
  }

  function resize() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    sceneRT.setSize(Math.max(1, s.x), Math.max(1, s.y));
    for (const rt of [rtA, rtB, rtC, rtD]) rt.setSize(Math.max(1, s.x >> 1), Math.max(1, s.y >> 1));
  }
  window.addEventListener('resize', resize);

  window.PostFX = { render: render, resize: resize, setEnabled(on) { enabled = !!on; } };
  // respect the saved setting from the panel (settings.js persists key "bloom")
  try {
    if (JSON.parse(localStorage.getItem('t3_settings') || '{}').bloom === false) enabled = false;
  } catch (e) {}
})();
