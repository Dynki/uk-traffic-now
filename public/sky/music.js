// Sky channel music: slow, spacious generative ambience made live with Web Audio (nothing to license).
// The shared sound layer (/core/sound.js) owns the audio context, mute state and the speaker button.
//
// - Pad: four soft voices (a sine plus a quiet, slightly detuned triangle) gliding between open, airy
//   chords, about 16 s each, so it breathes rather than drones.
// - Bells: sparse, unhurried bell tones from the chord's pentatonic notes, 3 to 8 s apart, with a long tail.
// - Low swell: one soft low note per chord that rises and fades.
// A chime (ISS overhead, aurora alert) plays a short rising arpeggio.
(function () {
  'use strict';
  const LEVEL = 0.36; // matched by ear-level RMS to the traffic music
  const CHORD_SECONDS = 16;
  // D lydian colours: Dmaj9 – Bm11 – Gmaj7#11 – Em9 – Aadd9/C# – Gmaj9
  const CHORDS = [
    { pad: [50, 57, 64, 66], bells: [74, 76, 78, 81, 85], low: 38 },
    { pad: [47, 54, 61, 64], bells: [71, 73, 76, 78, 83], low: 35 },
    { pad: [43, 54, 61, 62], bells: [73, 74, 78, 79, 83], low: 31 },
    { pad: [52, 55, 62, 66], bells: [71, 74, 76, 78, 83], low: 40 },
    { pad: [49, 57, 59, 64], bells: [69, 71, 73, 76, 81], low: 45 },
    { pad: [43, 50, 57, 66], bells: [74, 78, 79, 81, 86], low: 43 }
  ];

  let ctx = null, out = null, padBus = null, bellBus = null, send = null;
  let voices = [];
  let ci = 0, current = CHORDS[0], nextChord = 0, nextBell = 0;

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);

  function impulse(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += 0.08 * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - i / len, 2.4) * 2.6;
      }
    }
    return buf;
  }

  function setup(c, o) {
    ctx = c; out = o;
    send = ctx.createBiquadFilter(); send.type = 'highpass'; send.frequency.value = 220; send.Q.value = 0.5;
    const reverb = ctx.createConvolver(); reverb.buffer = impulse(7);
    const wet = ctx.createGain(); wet.gain.value = 0.6;
    send.connect(reverb).connect(wet).connect(out);

    padBus = ctx.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 1500; padBus.Q.value = 0.2;
    padBus.connect(out); padBus.connect(send);
    bellBus = ctx.createGain(); bellBus.gain.value = 1;
    bellBus.connect(out); bellBus.connect(send);

    // Slow filter drift so the pad never sits still.
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    lfo.frequency.value = 0.03; lfoGain.gain.value = 500;
    lfo.connect(lfoGain).connect(padBus.frequency); lfo.start();

    voices = current.pad.map((m, i) => {
      const pan = ctx.createStereoPanner(); pan.pan.value = -0.5 + i / 3;
      const g = ctx.createGain(); g.gain.value = 0.016;
      const a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = mtof(m);
      const b = ctx.createOscillator(); b.type = 'triangle'; b.frequency.value = mtof(m); b.detune.value = rand(4, 8) * (i % 2 ? 1 : -1);
      const bg = ctx.createGain(); bg.gain.value = 0.22;
      a.connect(g); b.connect(bg).connect(g); g.connect(pan).connect(padBus);
      a.start(); b.start();
      return { a, b, g };
    });
  }

  function bell(midi, t, vel) {
    const f = mtof(midi), pan = ctx.createStereoPanner();
    pan.pan.value = rand(-0.6, 0.6);
    pan.connect(bellBus);
    // Mostly harmonic partials so it stays gentle, with one soft inharmonic shimmer.
    [[1, 1, 5.5], [2, 0.18, 2.5], [3, 0.06, 1.5], [4.2, 0.03, 1.1]].forEach(([ratio, amp, decay]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * amp, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(pan);
      o.start(t); o.stop(t + decay + 0.1);
    });
  }

  function low(midi, t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.04, t + 3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + CHORD_SECONDS - 1);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + CHORD_SECONDS);
  }

  function changeChord(t) {
    current = CHORDS[ci];
    ci = (ci + 1) % CHORDS.length;
    current.pad.forEach((m, i) => {
      voices[i].a.frequency.setTargetAtTime(mtof(m), t, 1.4);
      voices[i].b.frequency.setTargetAtTime(mtof(m), t, 1.4);
      // A gentle swell on each change.
      voices[i].g.gain.setTargetAtTime(0.02, t, 2);
      voices[i].g.gain.setTargetAtTime(0.014, t + 5, 4);
    });
    low(current.low, t);
  }

  // Called every 100 ms by the sound layer: queues anything due in the next 1.5 s.
  function schedule() {
    const horizon = ctx.currentTime + 1.5;
    if (!nextChord) { nextChord = ctx.currentTime + 0.3; nextBell = ctx.currentTime + 3; }
    while (nextChord < horizon) { changeChord(nextChord); nextChord += CHORD_SECONDS; }
    while (nextBell < horizon) {
      const n = current.bells[Math.floor(Math.random() * current.bells.length)];
      bell(n, nextBell, 0.03 * rand(0.6, 1));
      if (Math.random() < 0.25) bell(current.bells[Math.floor(Math.random() * current.bells.length)] - 12, nextBell + rand(0.4, 0.9), 0.02);
      nextBell += rand(3, 8);
    }
  }

  // ISS overhead or a stronger aurora alert: a short rising arpeggio from the current chord.
  function chime() {
    const t = ctx.currentTime + 0.05;
    current.bells.slice(0, 4).forEach((m, i) => bell(m + 12, t + i * 0.22, 0.022));
  }

  window.SkyMusic = { level: LEVEL, setup, schedule, chime };
})();
