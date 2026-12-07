// ---------- procedural chiptune soundtrack ----------
// Everything is synthesized at runtime with WebAudio (same technique as the SFX),
// so the game stays 100% static files — no MP3s needed for GitHub Pages.
// A lookahead scheduler queues 16th notes ~150 ms ahead; tempo and the number of
// layers (drums, arpeggio) scale with the current level, so level-ups get audible.
// Everything is gated by comboMute (the M key) and routed through one master gain.
window.Music = (function () {
  let master = null, noiseBuf = null, timer = null, nextTime = 0, step = 0, bar = 0;
  const AHEAD = 0.16, TICK = 30; // seconds scheduled ahead / scheduler interval (ms)

  // Am – F – C – G. Chords are mid-register triads for the arpeggio; root is the bass.
  const PROG = [
    { root: 55.00,  ch: [220.00, 261.63, 329.63] }, // Am
    { root: 87.31,  ch: [174.61, 220.00, 261.63] }, // F
    { root: 65.41,  ch: [196.00, 261.63, 329.63] }, // C (2nd inversion-ish voicing)
    { root: 98.00,  ch: [196.00, 246.94, 293.66] }, // G
  ];
  const ARP = [0, 1, 2, 3, 2, 1]; // arpeggio finger pattern (index >= 3 => octave up)

  function ac() {
    if (!window.AC) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) window.AC = new Ctor();
    }
    return window.AC;
  }

  function build() {
    const c = ac();
    if (!c || master) return;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    master = c.createGain(); master.gain.value = 0.8 * (window.Settings ? (window.Settings.get('musicVol') ?? 80) / 100 : 1);
    master.connect(comp); comp.connect(c.destination);
    // one shared noise buffer reused by hats & snares
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextTime = c.currentTime + 0.1;
  }

  function osc(t, freq, dur, type, gain, slideTo) {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(t, dur, gain, filterFreq, q) {
    const c = ac(), s = c.createBufferSource(); s.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq; f.Q.value = q || 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.05);
  }

  function playStep(t, lv, active) {
    const chord = PROG[bar % PROG.length];
    const warm = lv >= 9; // alternate-bass bars keep long sessions fresh

    // pad: soft triad at the top of every bar (plays even on menus, quieter)
    if (step === 0) {
      const dur = 60 / (96 + Math.min(12, lv - 1) * 3) * 3.4;
      for (const f of chord.ch) osc(t, f, dur, 'sawtooth', active ? 0.018 : 0.012);
    }
    if (!active) {
      // menus / pause: just a quiet pulse so the loop doesn't feel dead
      if (step % 8 === 0) osc(t, chord.root, 0.3, 'triangle', 0.05);
      return;
    }

    // bass: driving 8th notes, alternating octave on high levels
    if (step % 2 === 0) {
      const oct = (warm && (step >> 1) % 2) ? 2 : 1;
      osc(t, chord.root * oct, 0.16, 'square', 0.10);
    }
    // kick: four-on-the-floor once level 2 is reached
    if (step % 4 === 0 && lv >= 2) {
      osc(t, 150, 0.11, 'sine', 0.5, 45);
      noise(t, 0.03, 0.12, 300, 1);
    }
    // hats: off-beats from level 3, every 16th from level 7
    if (lv >= 7 || (lv >= 3 && step % 4 === 2)) noise(t, 0.04, lv >= 7 ? 0.045 : 0.07, 7000, 1);
    // snare on beats 2 & 4 from level 4
    if ((step === 4 || step === 12) && lv >= 4) noise(t, 0.12, 0.18, 1800, 0.6);
    // arpeggio sparkle from level 2
    if (lv >= 2) {
      const i = ARP[step % ARP.length];
      const f = chord.ch[i % 3] * (i >= 3 ? 2 : 1);
      osc(t, f, 0.1, 'square', lv >= 5 ? 0.030 : 0.022);
    }
  }

  function schedule() {
    const c = ac();
    if (!c) { timer = setTimeout(schedule, 200); return; }
    if (c.state === 'suspended') c.resume();
    const lv = (typeof level === 'number' && level > 0) ? level : 1;
    const mute = (typeof comboMute === 'boolean') ? comboMute : false;
    const active = (typeof state !== 'string') || state === 'playing';
    const spb = 60 / (96 + Math.min(12, lv - 1) * 3) / 4; // seconds per 16th note
    // never schedule further than 1 s behind (background tab throttling guard)
    if (nextTime < c.currentTime - 1) nextTime = c.currentTime + 0.05;
    while (nextTime < c.currentTime + AHEAD) {
      if (!mute) playStep(nextTime, lv, active);
      nextTime += spb;
      step = (step + 1) % 16;
      if (step === 0) bar++;
    }
    timer = setTimeout(schedule, TICK);
  }

  let volume = ((window.Settings && window.Settings.get('musicVol')) ?? 80) / 100;
  return {
    setVolume(v) { volume = v / 100; if (master) master.gain.value = 0.8 * volume; },
    start() {
      build();
      const c = ac();
      if (c && c.state === 'suspended') c.resume();
      if (timer || !master) return;
      nextTime = (c ? c.currentTime : 0) + 0.1;
      schedule();
    },
  };
})();
