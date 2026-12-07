// settings.js — persistence + settings panel wiring (Tier 2)
window.Settings = (function () {
  const KEY = 't3_settings';
  const DEF = { das: 165, arr: 55, soft: 45, musicVol: 80, ghost: true, next: 3 };
  let cur = Object.assign({}, DEF);
  try { Object.assign(cur, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} }
  return {
    DEF,
    get: k => cur[k],
    set(k, v) { cur[k] = v; save(); apply(k); },
    reset() { cur = Object.assign({}, DEF); save(); Object.keys(DEF).forEach(apply); },
  };
})();

(function () {
  const S = window.Settings;
  const $ = id => document.getElementById(id);
  const panel = $('settingsScreen');
  if (!panel) return;

  // key changes may need a game.js-side reaction (ghost visibility, preview count)
  function apply(key) {
    try {
      if (key === 'ghost' && typeof ghostGroup !== 'undefined' && ghostGroup)
        ghostGroup.visible = !!S.get('ghost');
      if (key === 'musicVol' && window.Music && Music.setVolume)
        Music.setVolume(S.get('musicVol'));
      if (key === 'next' && typeof drawPreview === 'function') drawPreview();
    } catch (e) {}
    syncUI();
  }

  function syncUI() {
    $('dasSlider').value = S.get('das');    $('dasVal').textContent = S.get('das') + ' ms';
    $('arrSlider').value = S.get('arr');    $('arrVal').textContent = S.get('arr') + ' ms';
    $('softSlider').value = S.get('soft');  $('softVal').textContent = S.get('soft') + ' ms';
    $('volSlider').value = S.get('musicVol'); $('volVal').textContent = S.get('musicVol') + '%';
    $('ghostChk').checked = !!S.get('ghost');
    document.querySelectorAll('#nextSeg button').forEach(b =>
      b.classList.toggle('on', +b.dataset.n === S.get('next')));
  }

  window.toggleSettings = function (force) {
    const open = typeof force === 'boolean' ? force : panel.classList.contains('hidden');
    if (open) syncUI();
    panel.classList.toggle('hidden', !open);
  };

  // ---- wire controls ----
  $('settingsBtn').addEventListener('click', () => window.toggleSettings(true));
  $('settingsClose').addEventListener('click', () => window.toggleSettings(false));
  $('settingsReset').addEventListener('click', () => S.reset());

  const bind = (slider, key) =>
    $(slider).addEventListener('input', e => S.set(key, +e.target.value));
  bind('dasSlider', 'das'); bind('arrSlider', 'arr');
  bind('softSlider', 'soft'); bind('volSlider', 'musicVol');

  $('ghostChk').addEventListener('change', e => S.set('ghost', e.target.checked));
  document.querySelectorAll('#nextSeg button').forEach(b =>
    b.addEventListener('click', () => S.set('next', +b.dataset.n)));

  // push saved volume to the music engine on boot
  if (window.Music && Music.setVolume) Music.setVolume(S.get('musicVol'));
})();
