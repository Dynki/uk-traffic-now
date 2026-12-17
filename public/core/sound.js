// Shared sound layer for every channel: the audio context, a master fade, mute state and the speaker button.
// A channel supplies the music itself as an object:
//   { level, setup(ctx, out), schedule(ctx), chime(ctx, kind) }
// setup() builds the graph into `out`; schedule() is called every 100 ms to queue notes ahead of time.
//
// ?mute=1 turns sound off; the M key or the speaker button (bottom right) toggles it, remembered per browser.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);

  let ctx = null, out = null, music = null, level = 0.5, storageKey = 'sound-muted';
  let muted = q.get('mute') === '1';

  function fadeTo(v) { if (out) out.gain.setTargetAtTime(v, ctx.currentTime, v ? 2 : 0.5); }

  // A small speaker button, bottom right. It only appears when the pointer moves or the screen is touched,
  // so it never shows on the livestream; it stays visible while the browser is blocking sound.
  const ICON_ON = '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
  const ICON_OFF = '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
  let btn = null, idle = null;
  const playing = () => !muted && ctx && ctx.state === 'running';
  function save() { try { localStorage.setItem(storageKey, muted ? '1' : '0'); } catch (e) {} }
  function sync() {
    if (!btn) return;
    const on = playing();
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' + (on ? ICON_ON : ICON_OFF) + '</svg>';
    btn.setAttribute('aria-label', on ? 'Turn sound off (M)' : 'Turn sound on (M)');
    btn.title = btn.getAttribute('aria-label');
    btn.classList.toggle('blocked', !muted && !on);
  }
  function toggle() {
    if (playing()) { muted = true; fadeTo(0); }
    else { muted = false; ctx.resume(); fadeTo(level); }
    save(); sync();
  }
  function reveal() {
    if (!btn) return;
    btn.classList.add('show');
    clearTimeout(idle);
    idle = setTimeout(() => btn.classList.remove('show'), 3000);
  }
  function makeButton(accent, border) {
    const st = document.createElement('style');
    st.textContent = '#snd{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:9;' +
      'width:40px;height:40px;display:grid;place-items:center;padding:0;color:' + accent + ';background:rgba(10,11,12,.85);' +
      'border:1px dashed ' + border + ';cursor:pointer;opacity:0;pointer-events:none;transition:opacity .4s}' +
      '#snd.show,#snd.blocked,#snd:focus-visible{opacity:.8;pointer-events:auto}#snd:hover{opacity:1}';
    document.head.appendChild(st);
    btn = document.createElement('button');
    btn.id = 'snd';
    btn.type = 'button';
    btn.onclick = (e) => { e.stopPropagation(); toggle(); reveal(); };
    document.body.appendChild(btn);
    for (const ev of ['pointermove', 'pointerdown', 'touchstart']) addEventListener(ev, reveal, { passive: true });
    sync();
  }

  // opts: { music, storageKey, accent, border }
  function start(opts) {
    music = opts.music;
    level = music.level != null ? music.level : 0.5;
    if (opts.storageKey) storageKey = opts.storageKey;
    try { if (q.get('mute') !== '1' && localStorage.getItem(storageKey) === '1') muted = true; } catch (e) {}

    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0;
    out.connect(ctx.destination);
    music.setup(ctx, out);
    setInterval(() => music.schedule(ctx), 100);

    ctx.onstatechange = () => { if (ctx.state === 'running' && !muted) fadeTo(level); sync(); };
    ctx.resume().catch(() => {});
    if (ctx.state === 'running' && !muted) fadeTo(level);
    makeButton(opts.accent || '#FFB547', opts.border || '#5C4E36');
    addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') { toggle(); reveal(); }
    });
  }

  // A one-off accent from the channel's music (e.g. a new incident), only when sound is on.
  function chime(kind) {
    if (!ctx || ctx.state !== 'running' || muted || !music.chime) return;
    music.chime(ctx, kind);
  }

  window.Soundtrack = { start, chime, mute() { muted = true; fadeTo(0); sync(); }, unmute() { muted = false; ctx && ctx.resume(); fadeTo(level); sync(); } };
})();
