// Generative ambient soundtrack, made live with the Web Audio API (no recordings, nothing to license).
//
// - Pad: four soft sine voices that play continuously. On each chord change every voice slides to the
//   nearest note of the new chord (smooth voice-leading), so the sound never fades out or restarts.
// - Keys: gentle electric-piano-like notes picking out the chord at a slow, relaxed tempo.
// - Bass: one soft plucked note per chord that dies away naturally, so nothing drones.
// - Three warm progressions in F major take turns.
//
// ?mute=1 turns it off; the M key toggles it.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const LEVEL = 0.5;
  const BPM = 66;
  const BEAT = 60 / BPM;
  const BEATS_PER_CHORD = 8; // two bars of 4/4, about 7.3 s per chord

  // pad: 4 sustained voices (close, smooth voice-leading); keys: 5 tones for the melody; bass: plucked root.
  const PROGRESSIONS = [
    [ // Fmaj7 – C/E – Dm7 – Bbmaj7
      { pad: [53, 57, 60, 64], keys: [65, 69, 72, 76, 79], bass: 41 },
      { pad: [52, 55, 60, 62], keys: [64, 67, 72, 74, 76], bass: 40 },
      { pad: [53, 57, 60, 62], keys: [62, 65, 69, 72, 74], bass: 38 },
      { pad: [53, 57, 58, 62], keys: [62, 65, 69, 70, 74], bass: 46 }
    ],
    [ // Dm9 – Bbmaj7 – Fmaj7/A – C(add9)
      { pad: [53, 57, 60, 64], keys: [62, 64, 65, 69, 72], bass: 38 },
      { pad: [53, 57, 58, 62], keys: [62, 65, 69, 70, 74], bass: 46 },
      { pad: [53, 57, 60, 64], keys: [65, 69, 72, 76, 79], bass: 45 },
      { pad: [52, 55, 60, 62], keys: [60, 62, 67, 72, 74], bass: 36 }
    ],
    [ // Bbmaj9 – C6 – Am7 – Dm9
      { pad: [53, 57, 58, 60], keys: [62, 65, 69, 72, 74], bass: 46 },
      { pad: [52, 55, 57, 60], keys: [64, 67, 69, 72, 76], bass: 36 },
      { pad: [52, 55, 57, 60], keys: [60, 64, 67, 69, 72], bass: 45 },
      { pad: [53, 57, 60, 64], keys: [62, 64, 65, 69, 72], bass: 38 }
    ]
  ];
  // Which key tone plays on each beat of a chord (null = rest). Alternates between two patterns.
  const PATTERNS = [
    [0, 2, 1, 3, null, 2, 4, null],
    [1, null, 2, 4, 3, null, 2, 0]
  ];

  let ctx = null, out = null, padBus = null, keysBus = null, send = null, muted = q.get('mute') === '1';
  let padVoices = [];
  let prog = 0, step = 0, chordCount = 0, beatInChord = 0, nextBeat = 0;
  let current = PROGRESSIONS[0][0];

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);

  // Smooth, dark reverb tail.
  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += 0.12 * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - i / len, 3) * 2.2;
      }
    }
    return buf;
  }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0;
    out.connect(ctx.destination);

    // Only mids and highs reach the reverb, so nothing low booms or rings.
    send = ctx.createBiquadFilter(); send.type = 'highpass'; send.frequency.value = 280; send.Q.value = 0.5;
    const reverb = ctx.createConvolver(); reverb.buffer = impulse(4.5);
    const wet = ctx.createGain(); wet.gain.value = 0.45;
    send.connect(reverb).connect(wet).connect(out);

    padBus = ctx.createGain(); padBus.gain.value = 1;
    padBus.connect(out); padBus.connect(send);

    keysBus = ctx.createBiquadFilter(); keysBus.type = 'lowpass'; keysBus.frequency.value = 2600; keysBus.Q.value = 0.3;
    keysBus.connect(out); keysBus.connect(send);

    // Four persistent pad voices, spread gently across the stereo field.
    padVoices = current.pad.map((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
      o.type = 'sine'; o.frequency.value = mtof(m);
      g.gain.value = 0.017; p.pan.value = -0.4 + (0.8 * i) / 3;
      o.connect(g).connect(p).connect(padBus);
      o.start();
      return o;
    });
  }

  function nextChord() {
    const list = PROGRESSIONS[prog];
    const c = list[step];
    step += 1;
    if (step >= list.length) { step = 0; prog = (prog + 1) % PROGRESSIONS.length; }
    return c;
  }

  // Electric-piano-like note: a soft sine with a little second harmonic that fades faster.
  function key(midi, t, vel) {
    const f = mtof(midi), pan = ctx.createStereoPanner();
    pan.pan.value = rand(-0.35, 0.35);
    pan.connect(keysBus);
    [[1, 1, 2.6], [2, 0.12, 0.9]].forEach(([ratio, amp, decay]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(pan);
      o.start(t); o.stop(t + decay + 0.05);
    });
  }

  function bass(midi, t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g).connect(out); // dry: no reverb on the bass
    o.start(t); o.stop(t + 4.1);
  }

  function beat(t) {
    if (beatInChord === 0) {
      current = nextChord();
      chordCount += 1;
      // Each pad voice slides to its note in the new chord.
      current.pad.forEach((m, i) => padVoices[i].frequency.setTargetAtTime(mtof(m), t, 0.35));
      bass(current.bass, t);
    }
    const ix = PATTERNS[chordCount % 2][beatInChord];
    if (ix != null) key(current.keys[ix], t, 0.045 * rand(0.75, 1));
    beatInChord = (beatInChord + 1) % BEATS_PER_CHORD;
  }

  // Look-ahead scheduler: places beats precisely on the audio clock. The 1.5 s window keeps the beat
  // steady even when a background tab only runs timers once a second.
  function scheduler() {
    while (nextBeat < ctx.currentTime + 1.5) { beat(nextBeat); nextBeat += BEAT; }
  }

  function fadeTo(v) { if (out) out.gain.setTargetAtTime(v, ctx.currentTime, v ? 2 : 0.5); }

  function prompt() {
    const b = document.createElement('button');
    b.textContent = '♪ Click for sound';
    b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9;padding:10px 16px;font:600 14px "IBM Plex Mono",monospace;text-transform:uppercase;color:#FFB547;background:#0A0B0C;border:1px dashed #8A6A2E;cursor:pointer';
    b.onclick = () => { ctx.resume(); b.remove(); };
    document.body.appendChild(b);
  }

  function start() {
    build();
    nextBeat = ctx.currentTime + 0.2;
    setInterval(scheduler, 100);
    ctx.onstatechange = () => { if (ctx.state === 'running' && !muted) fadeTo(LEVEL); };
    ctx.resume().catch(() => {});
    setTimeout(() => { if (ctx.state !== 'running' && !muted) prompt(); }, 1200);
    if (ctx.state === 'running' && !muted) fadeTo(LEVEL);
    addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') { muted = !muted; if (!muted) ctx.resume(); fadeTo(muted ? 0 : LEVEL); }
    });
  }

  // New live incident: one soft, high note from the chord that is playing.
  function chime() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    key(current.keys[current.keys.length - 1] + 12, ctx.currentTime + 0.05, 0.03);
  }

  window.Soundtrack = { start, chime, mute() { muted = true; fadeTo(0); }, unmute() { muted = false; ctx && ctx.resume(); fadeTo(LEVEL); } };
})();
