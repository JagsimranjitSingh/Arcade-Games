// ============================================================
//  QUICK CRICKET — Realistic 1-Over Broadcast Batting Game
//  6 legal balls · 3 wickets · Fast / Spin / Bouncer / Wide
// ============================================================

(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const HI_KEY = 'mts_quick_cricket_hi';
  const MUTE_KEY = 'mts_quick_cricket_mute';
  const MAX_BALLS = 6;
  const MAX_WICKETS = 3;

  // ==========================================================
  //  WEB AUDIO SFX ENGINE (Willow crack, stump rattle, crowd)
  // ==========================================================
  let audioCtx = null;
  let noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) {}

  function getAudio() {
    if (muted) return null;
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (_) {}
    }
    if (audioCtx && !noiseBuf) {
      const len = audioCtx.sampleRate * 1.6;
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish blend for warmer crowd roar
        last = (last + 0.06 * white) / 1.06;
        data[i] = white * 0.5 + last * 1.8;
      }
    }
    return audioCtx;
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) {}
  }

  function playNoiseBurst(ac, t, dur, freq, q, gainVal, type = 'bandpass') {
    if (!noiseBuf) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ac.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, t);
    filt.Q.setValueAtTime(q, t);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(ac.destination);
    src.start(t, Math.random() * 0.4, dur + 0.05);
  }

  function playCrowdRoar(ac, intensity, duration) {
    if (!noiseBuf) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lp = ac.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.linearRampToValueAtTime(980, t + duration * 0.25);
    lp.frequency.linearRampToValueAtTime(500, t + duration);
    lp.Q.setValueAtTime(0.9, t);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.14);
    g.gain.setValueAtTime(0.18 * intensity, t + duration * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(lp);
    lp.connect(g);
    g.connect(ac.destination);
    src.start(t, Math.random() * 0.5, duration + 0.05);
  }

  function playSFX(kind) {
    const ac = getAudio();
    if (!ac) return;
    const t = ac.currentTime;
    try {
      if (kind === 'bat-sweet') {
        // Authentic crisp willow crack + woody knock
        playNoiseBurst(ac, t, 0.065, 2200, 1.4, 0.42);
        playNoiseBurst(ac, t, 0.04, 4200, 2.0, 0.22);
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(115, t + 0.09);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.11);
      } else if (kind === 'bat-solid') {
        playNoiseBurst(ac, t, 0.055, 1600, 1.3, 0.28);
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(250, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.09);
      } else if (kind === 'bat-edge') {
        playNoiseBurst(ac, t, 0.04, 3400, 2.4, 0.18);
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(190, t + 0.045);
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.06);
      } else if (kind === 'bounce') {
        playNoiseBurst(ac, t, 0.035, 380, 1.1, 0.11, 'lowpass');
      } else if (kind === 'six') {
        playCrowdRoar(ac, 1.25, 1.75);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + i * 0.065);
          g.gain.setValueAtTime(0.09, t + i * 0.065);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.065 + 0.34);
          osc.connect(g); g.connect(ac.destination);
          osc.start(t + i * 0.065); osc.stop(t + i * 0.065 + 0.36);
        });
      } else if (kind === 'four') {
        playCrowdRoar(ac, 0.9, 1.3);
        [440, 554.37, 659.25].forEach((f, i) => {
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + i * 0.07);
          g.gain.setValueAtTime(0.075, t + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.28);
          osc.connect(g); g.connect(ac.destination);
          osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.3);
        });
      } else if (kind === 'wicket') {
        // Clattering timber stumps + groan/roar
        playNoiseBurst(ac, t, 0.07, 1450, 2.2, 0.32);
        playNoiseBurst(ac, t + 0.055, 0.08, 1920, 2.4, 0.26);
        playNoiseBurst(ac, t + 0.11, 0.06, 1180, 1.9, 0.18);
        playCrowdRoar(ac, 0.85, 1.15);
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(62, t + 0.32);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.36);
      } else if (kind === 'wide') {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, t);
        osc.frequency.setValueAtTime(930, t + 0.08);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.24);
      }
    } catch (_) {}
  }

  function loadHi() {
    try { return parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0; } catch (_) { return 0; }
  }
  function saveHi(v) {
    try {
      if (v > loadHi()) localStorage.setItem(HI_KEY, String(v));
    } catch (_) {}
  }

  // Delivery catalog (with realistic speed-gun km/h ranges)
  const DELIVERY_TYPES = [
    { id: 'FAST',    label: 'FAST',    color: '#f87171', glow: '#ef4444', speed: 1.18, kmhMin: 138, kmhMax: 151, swing: 0.04,  bounceAt: 0.62, maxBounce: 0.14, length: 'GOOD LENGTH' },
    { id: 'SPIN',    label: 'SPIN',    color: '#fbbf24', glow: '#f59e0b', speed: 0.85, kmhMin: 82,  kmhMax: 94,  swing: 0.16,  bounceAt: 0.68, maxBounce: 0.19, length: 'FLIGHTED' },
    { id: 'BOUNCER', label: 'BOUNCER', color: '#38bdf8', glow: '#0ea5e9', speed: 1.04, kmhMin: 132, kmhMax: 145, swing: -0.06, bounceAt: 0.49, maxBounce: 0.28, length: 'SHORT PITCH' },
  ];

  // Viewport & crisp DPR sizing
  let W = 0, H = 0, DPR = 1;
  let pitchNoiseCanvas = null;

  function buildPitchTexture() {
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const octx = off.getContext('2d');
    octx.clearRect(0, 0, 160, 160);
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 160;
      const y = Math.random() * 160;
      const r = 0.6 + Math.random() * 1.4;
      octx.fillStyle = Math.random() > 0.5
        ? `rgba(120, 82, 34, ${0.06 + Math.random() * 0.12})`
        : `rgba(255, 240, 200, ${0.05 + Math.random() * 0.1})`;
      octx.fillRect(x, y, r, r);
    }
    pitchNoiseCanvas = off;
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(240, window.innerWidth);
    H = Math.max(200, window.innerHeight);
    canvas.width = Math.max(1, Math.floor(W * DPR));
    canvas.height = Math.max(1, Math.floor(H * DPR));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  buildPitchTexture();
  resize();

  // Ambient deterministic crowd + stars + clouds + fielders
  const crowdDots = Array.from({ length: 240 }, (_, i) => {
    const tier = i < 120 ? 0 : 1;
    const idx = i % 120;
    const t = idx / 119;
    const palette = ['#e2e8f0', '#38bdf8', '#facc15', '#fb923c', '#34d399', '#cbd5e1', '#f472b6'];
    return {
      t,
      tier,
      jitterY: (Math.random() - 0.5) * 6,
      color: palette[Math.floor(Math.random() * palette.length)],
      phase: Math.random() * Math.PI * 2,
      flash: Math.random() < 0.08,
    };
  });

  const fielders = [
    { angle: -0.78, dist: 0.42 },
    { angle: -0.42, dist: 0.34 },
    { angle: 0.42,  dist: 0.34 },
    { angle: 0.80,  dist: 0.44 },
    { angle: -0.18, dist: 0.22 },
    { angle: 0.22,  dist: 0.24 },
  ];

  // Game state
  const state = {
    phase: 'title', // 'title' | 'runup' | 'bowling' | 'result' | 'gameover'
    runs: 0,
    wickets: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    hiScore: loadHi(),
    prevHi: loadHi(),
    log: [], // [{ txt, color }]
    delivery: makeDelivery(DELIVERY_TYPES[0]),
    ballT: 0,
    bounced: false,
    swung: false,
    swingT: 0,
    shotType: 'straight', // 'pull' | 'cover' | 'straight' | 'block'
    aimBias: 0, // -1 leg side, +1 off side
    phaseTimer: 0,
    callout: '',
    calloutSub: '',
    calloutColor: '#facc15',
    calloutLife: 0,
    timingHint: '',
    timingHintColor: '#e2e8f0',
    timingHintLife: 0,
    bailsFly: 0,
    zingerFlash: 0,
    shake: 0,
    crowdCheer: 0,
    hitBall: null,
    particles: [],
    dustPuffs: [],
    ballTrail: [],
    lastResultReported: false,
    startBtnRect: { x: 0, y: 0, w: 0, h: 0 },
    replayBtnRect: { x: 0, y: 0, w: 0, h: 0 },
    muteBtnRect: { x: 0, y: 0, w: 0, h: 0 },
    lastTime: performance.now(),
    stars: Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.28,
      r: 0.6 + Math.random() * 1.4,
      p: Math.random() * Math.PI * 2,
    })),
    clouds: Array.from({ length: 5 }, (_, i) => ({
      x: i * 0.24 + Math.random() * 0.1,
      y: 0.08 + Math.random() * 0.15,
      w: 110 + Math.random() * 110,
      sp: 0.004 + Math.random() * 0.004,
    })),
  };

  function makeDelivery(tpl) {
    const kmh = Math.round(tpl.kmhMin + Math.random() * (tpl.kmhMax - tpl.kmhMin));
    const swingDir = tpl.id === 'WIDE' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    return {
      ...tpl,
      kmh,
      swing: tpl.id === 'WIDE' ? 0.38 * (Math.random() < 0.7 ? 1 : -1) : tpl.swing * swingDir,
    };
  }

  function pickDelivery() {
    if (Math.random() < 0.09) {
      return makeDelivery({
        id: 'WIDE',
        label: 'WIDE',
        color: '#c084fc',
        glow: '#a855f7',
        speed: 0.96,
        kmhMin: 128,
        kmhMax: 140,
        swing: 0.38,
        bounceAt: 0.64,
        maxBounce: 0.14,
        length: 'WAY OUTSIDE',
      });
    }
    const tpl = DELIVERY_TYPES[Math.floor(Math.random() * DELIVERY_TYPES.length)];
    return makeDelivery(tpl);
  }

  function startMatch() {
    getAudio();
    state.phase = 'runup';
    state.runs = 0;
    state.wickets = 0;
    state.balls = 0;
    state.fours = 0;
    state.sixes = 0;
    state.prevHi = loadHi();
    state.hiScore = state.prevHi;
    state.log = [];
    state.bailsFly = 0;
    state.zingerFlash = 0;
    state.hitBall = null;
    state.particles = [];
    state.dustPuffs = [];
    state.ballTrail = [];
    state.lastResultReported = false;
    state.phaseTimer = 0.85;
    state.delivery = pickDelivery();
    state.ballT = 0;
    state.bounced = false;
    state.swung = false;
    state.swingT = 0;
    state.callout = '';
    state.calloutLife = 0;
    state.timingHint = '';
    state.timingHintLife = 0;
  }

  function queueNextBall() {
    if (state.balls >= MAX_BALLS || state.wickets >= MAX_WICKETS) {
      finishMatch();
      return;
    }
    state.phase = 'runup';
    state.phaseTimer = 0.88;
    state.delivery = pickDelivery();
    state.ballT = 0;
    state.bounced = false;
    state.swung = false;
    state.swingT = 0;
    state.bailsFly = 0;
    state.zingerFlash = 0;
    state.hitBall = null;
    state.ballTrail = [];
  }

  function finishMatch() {
    state.phase = 'gameover';
    saveHi(state.runs);
    state.hiScore = loadHi();
    if (!state.lastResultReported) {
      state.lastResultReported = true;
      try {
        if (window.FreshPlay && typeof window.FreshPlay.gameOver === 'function') {
          window.FreshPlay.gameOver(state.runs);
        }
      } catch (_) {}
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({
            type: 'FP_GAME_OVER',
            gameId: 'quick-cricket',
            finalScore: state.runs,
            wickets: state.wickets,
          }, window.location.origin);
        }
      } catch (_) {}
    }
  }

  function spawnBurst(x, y, color, count, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (75 + Math.random() * 230) * speedScale;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 110 * speedScale,
        r: 2.2 + Math.random() * 4.2,
        color,
        life: 0.65 + Math.random() * 0.65,
        maxLife: 1.3,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  function spawnDust(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      state.dustPuffs.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 3,
        vx: (Math.random() - 0.5) * 48,
        vy: -14 - Math.random() * 34,
        r: 3 + Math.random() * 5.5,
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
      });
    }
  }

  function triggerCallout(title, sub, color) {
    state.callout = title;
    state.calloutSub = sub || '';
    state.calloutColor = color;
    state.calloutLife = 1.25;
  }

  function recordOutcome(runs, isWicket, isWide, label, color, sub) {
    if (isWide) {
      state.runs += 1;
      state.log.push({ txt: 'WD', color: '#c084fc' });
      playSFX('wide');
      state.timingHint = 'WIDE BALL · +1';
      state.timingHintColor = '#c084fc';
      state.timingHintLife = 1.1;
      triggerCallout('WIDE +1', 'EXTRA DELIVERY', '#d8b4fe');
    } else {
      state.balls += 1;
      if (isWicket) {
        state.wickets += 1;
        state.log.push({ txt: 'W', color: '#ef4444' });
        state.bailsFly = 1.0;
        state.zingerFlash = 1.0;
        state.shake = 13;
        const m = getPitchMetrics();
        spawnBurst(W * 0.5, m.stumpsBotY - 12, '#fef08a', 18, 0.7);
        spawnBurst(W * 0.5, m.stumpsBotY - 12, '#ef4444', 12, 0.65);
        playSFX('wicket');
        state.timingHint = 'STUMPS SHATTERED';
        state.timingHintColor = '#f87171';
        state.timingHintLife = 1.15;
        triggerCallout('OUT!', sub || 'CLEAN BOWLED!', '#f87171');
      } else {
        state.runs += runs;
        state.log.push({ txt: label || String(runs), color });
        if (runs === 6) {
          state.sixes += 1;
          state.crowdCheer = 1.85;
          state.shake = 10;
          playSFX('six');
          spawnBurst(W * 0.5, H * 0.30, '#facc15', 36, 1.15);
          spawnBurst(W * 0.5, H * 0.30, '#38bdf8', 22, 1.05);
          state.timingHint = 'PERFECT TIMING!';
          state.timingHintColor = '#facc15';
          state.timingHintLife = 1.15;
          const dist = 84 + Math.floor(Math.random() * 24);
          triggerCallout('SIX!', `${dist}m · ${sub || 'MASSIVE HIT!'}`, '#facc15');
        } else if (runs === 4) {
          state.fours += 1;
          state.crowdCheer = 1.3;
          state.shake = 6;
          playSFX('four');
          spawnBurst(W * 0.5, H * 0.38, '#38bdf8', 24, 0.9);
          state.timingHint = 'GREAT TIMING!';
          state.timingHintColor = '#38bdf8';
          state.timingHintLife = 1.1;
          triggerCallout('FOUR!', sub || 'CRACKING BOUNDARY', '#38bdf8');
        } else if (runs >= 1) {
          playSFX('bat-solid');
          state.timingHint = runs === 2 ? 'GOOD CONTACT' : 'WORKED AWAY';
          state.timingHintColor = '#86efac';
          state.timingHintLife = 1.0;
          triggerCallout(runs === 2 ? 'TWO RUNS' : 'SINGLE', sub || 'SMART RUNNING', '#86efac');
        } else {
          playSFX('bat-edge');
          state.timingHint = sub || 'MISTIMED';
          state.timingHintColor = '#cbd5e1';
          state.timingHintLife = 1.0;
          triggerCallout('DOT BALL', sub || 'NO RUN', '#e2e8f0');
        }
      }
    }
    state.phase = 'result';
    state.phaseTimer = 1.28;
  }

  function swingBat() {
    getAudio();
    if (state.phase === 'title' || state.phase === 'gameover') {
      startMatch();
      return;
    }
    if (state.phase !== 'bowling' || state.swung) return;

    state.swung = true;
    state.swingT = 1.0;

    // Sweet spot centered at ballT = 0.87
    const sweet = 0.87;
    const err = Math.abs(state.ballT - sweet);
    const early = state.ballT < sweet;
    const pos = getBallScreenPos(state.ballT);

    if (state.delivery.id === 'WIDE') {
      state.shotType = 'cover';
      recordOutcome(0, false, true, 'WD', '#c084fc', 'WAY OUTSIDE OFF');
      return;
    }

    const dir = state.aimBias !== 0 ? state.aimBias : (early ? -1 : 1);

    if (err <= 0.056) {
      state.shotType = early ? 'pull' : 'straight';
      playSFX('bat-sweet');
      spawnBurst(pos.x, pos.y, '#fef08a', 14, 0.55);
      launchHitBall(pos.x, pos.y, dir * W * (0.14 + Math.random() * 0.2), -H * 1.18, '#facc15', true);
      recordOutcome(6, false, false, '6', '#facc15', early ? 'HOOKED OVER MID-WICKET' : 'STRAIGHT DOWN THE GROUND');
    } else if (err <= 0.118) {
      state.shotType = early ? 'pull' : 'cover';
      playSFX('bat-sweet');
      spawnBurst(pos.x, pos.y, '#bae6fd', 10, 0.45);
      launchHitBall(pos.x, pos.y, dir * W * (0.36 + Math.random() * 0.18), -H * 0.82, '#38bdf8', false);
      recordOutcome(4, false, false, '4', '#38bdf8', early ? 'PULLED THROUGH SQUARE' : 'CRISP COVER DRIVE');
    } else if (err <= 0.18) {
      const runs = err <= 0.148 ? 2 : 1;
      state.shotType = early ? 'pull' : 'cover';
      playSFX('bat-solid');
      launchHitBall(pos.x, pos.y, dir * W * 0.30, -H * 0.52, '#86efac', false);
      recordOutcome(runs, false, false, String(runs), '#86efac', early ? 'SLIGHTLY EARLY' : 'SLIGHTLY LATE');
    } else if (err <= 0.255) {
      state.shotType = 'block';
      playSFX('bat-edge');
      launchHitBall(pos.x, pos.y, (Math.random() - 0.5) * W * 0.16, -H * 0.24, '#cbd5e1', false);
      recordOutcome(0, false, false, '0', '#94a3b8', early ? 'TOO EARLY' : 'TOO LATE');
    } else {
      state.shotType = early ? 'pull' : 'straight';
      recordOutcome(0, true, false, 'W', '#ef4444', early ? 'PLAYED WAY EARLY' : 'BEATEN FOR PACE');
    }
  }

  function launchHitBall(x, y, vx, vy, color, lofted) {
    state.hitBall = {
      x, y,
      groundY: y + 10,
      vx, vy,
      r: 8.5,
      color,
      lofted,
      life: 1.05,
      trail: [],
    };
  }

  // Responsive pitch geometry (broadcast TV angle)
  function getPitchMetrics() {
    const compact = H < 430;
    const horizonY = compact ? H * 0.31 : H * 0.34;
    const bottomY = H * 0.94;
    const topW = Math.max(46, Math.min(W * 0.11, 92));
    const botW = Math.min(W * 0.68, Math.max(240, H * 0.56));
    const stumpsTopY = horizonY + (bottomY - horizonY) * 0.085;
    const stumpsBotY = compact ? H * 0.78 : H * 0.805;
    return { horizonY, bottomY, topW, botW, stumpsTopY, stumpsBotY, compact };
  }

  function getBallScreenPos(t) {
    const m = getPitchMetrics();
    const ease = Math.pow(Math.max(0, Math.min(1.08, t)), 1.38);
    const startX = W * 0.5 + 10;
    const drift = state.delivery.swing * m.botW * 0.40 * Math.sin(Math.min(1, t) * Math.PI * 0.88);
    const x = startX + (W * 0.5 + drift - startX) * ease;
    const groundY = m.stumpsTopY + (m.stumpsBotY - m.stumpsTopY) * ease;

    let arcH = 0;
    const bAt = state.delivery.bounceAt;
    if (t < bAt) {
      const p = t / bAt;
      arcH = Math.sin(p * Math.PI * 0.96) * H * 0.115;
    } else {
      const p = (t - bAt) / (1 - bAt);
      arcH = Math.sin(p * Math.PI * 0.84) * H * state.delivery.maxBounce * (0.56 + 0.44 * ease);
    }
    const y = groundY - arcH;
    const r = 4.2 + ease * (m.compact ? 10 : 12.5);
    return { x, y, groundY, r };
  }

  // Input handlers
  function insideRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Mute button toggle (always clickable)
    if (insideRect(px, py, state.muteBtnRect)) {
      toggleMute();
      return;
    }

    if (state.phase === 'title' || state.phase === 'gameover') {
      startMatch();
      return;
    }
    // Gentle directional shot bias based on tap side
    state.aimBias = px < W * 0.42 ? -1 : (px > W * 0.58 ? 1 : 0);
    swingBat();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      state.aimBias = -1;
      return;
    }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      state.aimBias = 1;
      return;
    }
    if (e.code === 'KeyM') {
      toggleMute();
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      swingBat();
    } else if (e.code === 'KeyR' && state.phase === 'gameover') {
      startMatch();
    }
  });

  // Update simulation
  function update(dt) {
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.crowdCheer > 0) state.crowdCheer = Math.max(0, state.crowdCheer - dt);
    if (state.calloutLife > 0) state.calloutLife = Math.max(0, state.calloutLife - dt);
    if (state.timingHintLife > 0) state.timingHintLife = Math.max(0, state.timingHintLife - dt);
    if (state.swingT > 0) state.swingT = Math.max(0, state.swingT - dt * 4.2);
    if (state.bailsFly > 0) state.bailsFly = Math.max(0, state.bailsFly - dt * 0.72);
    if (state.zingerFlash > 0) state.zingerFlash = Math.max(0, state.zingerFlash - dt * 1.4);

    // Drifting sky clouds
    for (const c of state.clouds) {
      c.x += c.sp * dt;
      if (c.x > 1.25) c.x = -0.25;
    }

    // Hit ball trajectory
    if (state.hitBall) {
      const hb = state.hitBall;
      hb.trail.push({ x: hb.x, y: hb.y });
      if (hb.trail.length > 18) hb.trail.shift();
      hb.x += hb.vx * dt;
      hb.y += hb.vy * dt;
      hb.groundY += (hb.vy * 0.28) * dt;
      hb.vy += H * (hb.lofted ? 0.42 : 0.62) * dt;
      hb.r = Math.max(2.2, hb.r - dt * 6.5);
      hb.life -= dt;
      if (hb.life <= 0) state.hitBall = null;
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 430 * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Turf dust puffs
    for (let i = state.dustPuffs.length - 1; i >= 0; i--) {
      const d = state.dustPuffs[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += dt * 10;
      d.life -= dt;
      if (d.life <= 0) state.dustPuffs.splice(i, 1);
    }

    if (state.phase === 'runup') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'bowling';
        state.ballT = 0;
        state.bounced = false;
        state.swung = false;
        state.ballTrail = [];
      }
    } else if (state.phase === 'bowling') {
      state.ballT += dt * state.delivery.speed * 0.90;
      const bp = getBallScreenPos(Math.min(1, state.ballT));
      state.ballTrail.push({ x: bp.x, y: bp.y, r: bp.r });
      if (state.ballTrail.length > 9) state.ballTrail.shift();

      if (!state.bounced && state.ballT >= state.delivery.bounceAt) {
        state.bounced = true;
        spawnDust(bp.x, bp.groundY, 10);
        playSFX('bounce');
      }

      if (state.ballT >= 1.0 && !state.swung) {
        if (state.delivery.id === 'WIDE') {
          recordOutcome(0, false, true, 'WD', '#c084fc', 'CALLED WIDE');
        } else {
          recordOutcome(0, true, false, 'W', '#ef4444', 'CLEAN BOWLED!');
        }
      }
    } else if (state.phase === 'result') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        queueNextBall();
      }
    }
  }

  // ==========================================================
  //  REALISTIC STADIUM & PITCH RENDERING
  // ==========================================================
  function drawSkyAndStadium(time) {
    const m = getPitchMetrics();

    // Rich twilight sky with warm dusk horizon
    const sky = ctx.createLinearGradient(0, 0, 0, m.horizonY + 12);
    sky.addColorStop(0, '#020814');
    sky.addColorStop(0.45, '#071b38');
    sky.addColorStop(0.82, '#10345c');
    sky.addColorStop(1, '#1f4f75');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, m.horizonY + 18);

    // Subtle twilight glow behind the main stand
    const haze = ctx.createRadialGradient(W * 0.5, m.horizonY, 10, W * 0.5, m.horizonY, W * 0.55);
    haze.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    haze.addColorStop(0.55, 'rgba(250, 204, 21, 0.05)');
    haze.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, m.horizonY + 20);

    // Twinkling stars
    for (const s of state.stars) {
      const a = 0.2 + 0.4 * Math.sin(time * 0.0022 + s.p);
      ctx.fillStyle = `rgba(226, 232, 240, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft clouds illuminated from below by stadium lights
    ctx.save();
    for (const c of state.clouds) {
      const cx = c.x * W;
      const cy = c.y * H;
      const grad = ctx.createLinearGradient(cx, cy - 16, cx, cy + 16);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.06)');
      grad.addColorStop(1, 'rgba(226, 232, 240, 0.14)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, c.w * 0.5, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - c.w * 0.22, cy + 4, c.w * 0.3, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + c.w * 0.24, cy + 3, c.w * 0.28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Stadium floodlight pylons + volumetric beams
    const towers = W < 500
      ? [
          { x: W * 0.12, y: m.horizonY * 0.34, s: 0.9 },
          { x: W * 0.88, y: m.horizonY * 0.34, s: 0.9 },
        ]
      : [
          { x: W * 0.10, y: m.horizonY * 0.36, s: 1.0 },
          { x: W * 0.28, y: m.horizonY * 0.28, s: 0.65 },
          { x: W * 0.72, y: m.horizonY * 0.28, s: 0.65 },
          { x: W * 0.90, y: m.horizonY * 0.36, s: 1.0 },
        ];

    for (const tw of towers) {
      // Soft light cone washing down onto field
      const cone = ctx.createRadialGradient(tw.x, tw.y, 4, tw.x, tw.y + 40, W * 0.36 * tw.s);
      cone.addColorStop(0, 'rgba(255, 252, 230, 0.34)');
      cone.addColorStop(0.28, 'rgba(186, 230, 253, 0.11)');
      cone.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(tw.x, tw.y + 20, W * 0.36 * tw.s, 0, Math.PI * 2);
      ctx.fill();

      // Lattice steel mast
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3 * tw.s;
      ctx.beginPath();
      ctx.moveTo(tw.x - 5 * tw.s, m.horizonY);
      ctx.lineTo(tw.x - 2 * tw.s, tw.y + 8 * tw.s);
      ctx.moveTo(tw.x + 5 * tw.s, m.horizonY);
      ctx.lineTo(tw.x + 2 * tw.s, tw.y + 8 * tw.s);
      ctx.stroke();

      // Floodlight head housing
      const hw = 42 * tw.s;
      const hh = 15 * tw.s;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(tw.x - hw * 0.5, tw.y - hh * 0.5, hw, hh, 3);
      ctx.fill();

      // LED lamp grid
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(tw.x - hw * 0.42 + c * (hw * 0.175), tw.y - hh * 0.34 + r * (hh * 0.4), hw * 0.13, hh * 0.28);
        }
      }
    }

    // Upper & lower stadium stands (curved bowl)
    const drawStandTier = (peakOffset, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, m.horizonY + 8);
      ctx.quadraticCurveTo(W * 0.5, m.horizonY - peakOffset, W, m.horizonY + 8);
      ctx.lineTo(W, m.horizonY + 26);
      ctx.lineTo(0, m.horizonY + 26);
      ctx.closePath();
      ctx.fill();
    };
    drawStandTier(56, '#071326');
    // Subtle roof fascia overhang
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, m.horizonY + 2);
    ctx.quadraticCurveTo(W * 0.5, m.horizonY - 58, W, m.horizonY + 2);
    ctx.stroke();
    drawStandTier(34, '#0b1d38');

    // Spectators (two depth tiers + animated cheer wave + camera flashes)
    const cheering = state.crowdCheer > 0;
    for (const d of crowdDots) {
      const x = d.t * W;
      const arch = Math.sin(d.t * Math.PI);
      const baseH = d.tier === 0 ? 18 : 34;
      const wave = cheering
        ? Math.abs(Math.sin(time * 0.017 + d.phase)) * 6.5
        : Math.sin(time * 0.002 + d.phase) * 0.9;
      const y = m.horizonY - 4 - arch * baseH + d.jitterY - wave;
      ctx.fillStyle = d.color;
      ctx.globalAlpha = cheering ? 0.85 : (d.tier === 0 ? 0.42 : 0.26);
      const sz = d.tier === 0 ? 3.2 : 2.4;
      ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz + 1.2);
      if (d.flash && Math.sin(time * 0.014 + d.phase * 5) > (cheering ? 0.68 : 0.96)) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // LED perimeter advertising ribbon board
    const ledH = 11;
    const ledY = m.horizonY - ledH + 2;
    const ledGrad = ctx.createLinearGradient(0, ledY, W, ledY);
    ledGrad.addColorStop(0, '#00234f');
    ledGrad.addColorStop(0.25, '#0369a1');
    ledGrad.addColorStop(0.5, '#00234f');
    ledGrad.addColorStop(0.75, '#0e7490');
    ledGrad.addColorStop(1, '#00234f');
    ctx.fillStyle = ledGrad;
    ctx.fillRect(0, ledY, W, ledH);

    // Subtle moving ribbon sheen
    const scrollX = (time * 0.03) % 180;
    ctx.fillStyle = 'rgba(72, 209, 204, 0.35)';
    for (let x = -180 + scrollX; x < W + 180; x += 180) {
      ctx.fillRect(x, ledY + 1, 64, 2);
      ctx.fillRect(x + 90, ledY + ledH - 3, 44, 2);
    }

    // Center sightscreen behind bowler's arm
    const ssW = Math.max(54, m.topW * 1.35);
    const ssH = 26;
    const ssX = W * 0.5 - ssW * 0.5;
    const ssY = m.horizonY - ssH + 2;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ssX - 2, ssY - 2, ssW + 4, ssH + 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ssX, ssY, ssW, ssH - 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(ssX, ssY + ssH * 0.5, ssW, ssH * 0.5 - 1);

    // Lush oval outfield grass
    const turf = ctx.createLinearGradient(0, m.horizonY, 0, H);
    turf.addColorStop(0, '#0a4d2c');
    turf.addColorStop(0.28, '#137a3b');
    turf.addColorStop(0.68, '#116933');
    turf.addColorStop(1, '#0b4723');
    ctx.fillStyle = turf;
    ctx.fillRect(0, m.horizonY, W, H - m.horizonY);

    // Perspective mowed turf stripes radiating cleanly from horizon
    ctx.save();
    const stripeCount = 12;
    for (let i = 0; i < stripeCount; i++) {
      if (i % 2 === 0) continue;
      const t0 = (i / stripeCount - 0.5) * 2;
      const t1 = ((i + 1) / stripeCount - 0.5) * 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.048)';
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + t0 * W * 0.55, m.horizonY);
      ctx.lineTo(W * 0.5 + t1 * W * 0.55, m.horizonY);
      ctx.lineTo(W * 0.5 + t1 * W * 1.15, H);
      ctx.lineTo(W * 0.5 + t0 * W * 1.15, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Floodlight pool on center pitch
    const pool = ctx.createRadialGradient(W * 0.5, m.horizonY + (H - m.horizonY) * 0.42, 20, W * 0.5, m.horizonY + (H - m.horizonY) * 0.48, Math.max(W, H) * 0.55);
    pool.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
    pool.addColorStop(0.55, 'rgba(134, 239, 172, 0.04)');
    pool.addColorStop(1, 'rgba(2, 6, 23, 0.28)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, m.horizonY, W, H - m.horizonY);

    // White boundary rope near horizon
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, m.horizonY + 6);
    ctx.quadraticCurveTo(W * 0.5, m.horizonY + 12, W, m.horizonY + 6);
    ctx.stroke();

    // 30-yard inner fielding circle (perspective dashed oval)
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.ellipse(W * 0.5, m.horizonY + (H - m.horizonY) * 0.34, Math.min(W * 0.47, 460), (H - m.horizonY) * 0.24, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    ctx.restore();

    // Textured 22-yard cricket pitch trapezoid
    const pTopY = m.horizonY + 8;
    const pitchGrad = ctx.createLinearGradient(0, pTopY, 0, m.bottomY);
    pitchGrad.addColorStop(0, '#c8a66e');
    pitchGrad.addColorStop(0.5, '#dfb97e');
    pitchGrad.addColorStop(1, '#c59d63');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - m.topW * 0.5, pTopY);
    ctx.lineTo(W * 0.5 + m.topW * 0.5, pTopY);
    ctx.lineTo(W * 0.5 + m.botW * 0.5, m.bottomY);
    ctx.lineTo(W * 0.5 - m.botW * 0.5, m.bottomY);
    ctx.closePath();
    ctx.fillStyle = pitchGrad;
    ctx.fill();

    // Clip to pitch strip for texture & wear marks
    ctx.clip();
    if (pitchNoiseCanvas) {
      const pat = ctx.createPattern(pitchNoiseCanvas, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(W * 0.5 - m.botW * 0.5, pTopY, m.botW, m.bottomY - pTopY);
      }
    }
    // Worn batting/bowling length corridor
    ctx.fillStyle = 'rgba(138, 94, 42, 0.20)';
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - m.topW * 0.30, pTopY + 2);
    ctx.lineTo(W * 0.5 + m.topW * 0.30, pTopY + 2);
    ctx.lineTo(W * 0.5 + m.botW * 0.30, m.bottomY);
    ctx.lineTo(W * 0.5 - m.botW * 0.30, m.bottomY);
    ctx.closePath();
    ctx.fill();

    // Subtle pitch-rough patches
    ctx.fillStyle = 'rgba(104, 68, 28, 0.16)';
    ctx.beginPath();
    ctx.ellipse(W * 0.5 - m.topW * 0.2, pTopY + 28, 12, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(W * 0.5 + m.botW * 0.14, m.stumpsBotY - 62, 22, 8, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Subtle edge grass border shadow
    ctx.strokeStyle = 'rgba(10, 52, 26, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Crisp painted crease markings (bowling, popping, return & wide lines)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.lineWidth = 2;
    const drawCrease = (y, w, includeReturns) => {
      ctx.beginPath();
      ctx.moveTo(W * 0.5 - w * 0.5, y);
      ctx.lineTo(W * 0.5 + w * 0.5, y);
      ctx.stroke();
      if (includeReturns) {
        const ret = w * 0.14;
        ctx.beginPath();
        ctx.moveTo(W * 0.5 - w * 0.42, y - ret * 0.45);
        ctx.lineTo(W * 0.5 - w * 0.44, y + ret * 0.55);
        ctx.moveTo(W * 0.5 + w * 0.42, y - ret * 0.45);
        ctx.lineTo(W * 0.5 + w * 0.44, y + ret * 0.55);
        ctx.stroke();
      }
    };
    drawCrease(m.stumpsTopY + 12, m.topW * 1.18, false);
    drawCrease(m.stumpsBotY - 12, m.botW * 0.88, true);
    // Faint wide guide ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - m.botW * 0.30, m.stumpsBotY - 26);
    ctx.lineTo(W * 0.5 - m.botW * 0.32, m.stumpsBotY - 6);
    ctx.moveTo(W * 0.5 + m.botW * 0.30, m.stumpsBotY - 26);
    ctx.lineTo(W * 0.5 + m.botW * 0.32, m.stumpsBotY - 6);
    ctx.stroke();
  }

  // ==========================================================
  //  ANATOMICAL HELPER — 2-BONE INVERSE KINEMATICS & LIMB DRAW
  // ==========================================================
  function solveIK(sx, sy, tx, ty, l1, l2, bendSign) {
    const dx = tx - sx;
    const dy = ty - sy;
    const rawDist = Math.hypot(dx, dy) || 0.0001;
    const minDist = Math.max(2, Math.abs(l1 - l2) + 0.5);
    const maxDist = Math.max(minDist, l1 + l2 - 0.5);
    const d = Math.max(minDist, Math.min(maxDist, rawDist));
    const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const clampedCos = Math.max(-1, Math.min(1, cosA));
    const baseAngle = Math.atan2(dy, dx);
    const jointOffset = Math.acos(clampedCos) * bendSign;
    const ex = sx + Math.cos(baseAngle + jointOffset) * l1;
    const ey = sy + Math.sin(baseAngle + jointOffset) * l1;
    const fx = rawDist > maxDist ? sx + (dx / rawDist) * maxDist : tx;
    const fy = rawDist > maxDist ? sy + (dy / rawDist) * maxDist : ty;
    return { ex, ey, fx, fy };
  }

  // Draws a tapered, shaded organic limb segment (no flat rectangles or sticks)
  function drawTaperedLimb(x1, y1, x2, y2, r1, r2, fillLight, fillDark, strokeCol) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const bulge = Math.max(r1, r2) * 0.14;

    const grad = ctx.createLinearGradient(x1 + nx * r1, y1 + ny * r1, x1 - nx * r1, y1 - ny * r1);
    grad.addColorStop(0, fillLight);
    grad.addColorStop(1, fillDark);

    ctx.beginPath();
    ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
    ctx.quadraticCurveTo(mx + nx * ((r1 + r2) * 0.5 + bulge), my + ny * ((r1 + r2) * 0.5 + bulge), x2 + nx * r2, y2 + ny * r2);
    ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
    ctx.quadraticCurveTo(mx - nx * ((r1 + r2) * 0.5 + bulge * 0.55), my - ny * ((r1 + r2) * 0.5 + bulge * 0.55), x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    if (strokeCol) {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  function drawSpikeShoe(x, y, facing, scale, mainColor, accentColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    // Outsole + cleat studs
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-6.5, 2.8);
    ctx.lineTo(10.5, 2.8);
    ctx.quadraticCurveTo(12, 1.5, 9.5, 0.2);
    ctx.lineTo(-6.5, 0.2);
    ctx.closePath();
    ctx.fill();
    // Upper shoe body
    const ug = ctx.createLinearGradient(-5, -5, 10, 1);
    ug.addColorStop(0, mainColor);
    ug.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.moveTo(-6.2, 0.6);
    ctx.lineTo(-5.5, -4.8);
    ctx.quadraticCurveTo(-1.2, -5.6, 2.8, -2.8);
    ctx.quadraticCurveTo(8.5, -2.2, 11, 0.6);
    ctx.closePath();
    ctx.fill();
    // Side athletic stripe
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.5, -1.6);
    ctx.lineTo(5.8, -0.4);
    ctx.stroke();
    // Laces tick
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0.2, -3.5); ctx.lineTo(2.4, -2.8);
    ctx.moveTo(2.2, -2.6); ctx.lineTo(4.2, -1.9);
    ctx.stroke();
    ctx.restore();
  }

  function drawSculptedPad(hx, hy, kx, ky, ax, ay, isFront) {
    // Upper thigh strap/flap tucked slightly above knee
    const dx = ax - kx;
    const dy = ay - ky;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    // Back trouser thigh from hip to knee
    drawTaperedLimb(hx, hy, kx, ky, 6.8, 5.2, isFront ? '#f8fafc' : '#e2e8f0', isFront ? '#cbd5e1' : '#94a3b8', 'rgba(15,23,42,0.22)');

    // Main sculpted leg pad shield (wider across knee & shin, tapered at ankle)
    const topX = kx - ux * 8.5;
    const topY = ky - uy * 8.5;
    const botX = ax - ux * 2.5;
    const botY = ay - uy * 2.5;

    const pGrad = ctx.createLinearGradient(topX + nx * 8, topY + ny * 8, topX - nx * 7, topY - ny * 7);
    if (isFront) {
      pGrad.addColorStop(0, '#ffffff');
      pGrad.addColorStop(0.55, '#f1f5f9');
      pGrad.addColorStop(1, '#94a3b8');
    } else {
      pGrad.addColorStop(0, '#e2e8f0');
      pGrad.addColorStop(0.6, '#cbd5e1');
      pGrad.addColorStop(1, '#64748b');
    }

    ctx.beginPath();
    ctx.moveTo(topX + nx * 6.8, topY + ny * 6.8);
    ctx.quadraticCurveTo(topX, topY - 4.2, topX - nx * 6.4, topY - ny * 6.4);
    ctx.lineTo(botX - nx * 4.8, botY - ny * 4.8);
    ctx.quadraticCurveTo(botX, botY + 2.8, botX + nx * 5.2, botY + ny * 5.2);
    ctx.closePath();
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Vertical molded bolster ridges (follow shin axis cleanly)
    const padLen = Math.max(10, Math.hypot(botX - topX, botY - topY));
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 0.9;
    [-0.36, 0.36].forEach(off => {
      ctx.beginPath();
      ctx.moveTo(topX + ux * (padLen * 0.28) + nx * 6.0 * off, topY + uy * (padLen * 0.28) + ny * 6.0 * off);
      ctx.lineTo(topX + ux * (padLen * 0.92) + nx * 4.5 * off, topY + uy * (padLen * 0.92) + ny * 4.5 * off);
      ctx.stroke();
    });

    // Triple horizontal knee-roll cushions
    [0.09, 0.19, 0.29].forEach(frac => {
      const rx = topX + ux * (padLen * frac);
      const ry = topY + uy * (padLen * frac);
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.38)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(rx - nx * 5.8, ry - ny * 5.8);
      ctx.quadraticCurveTo(rx - ux * 1.4, ry - uy * 1.4, rx + nx * 6.0, ry + ny * 6.0);
      ctx.stroke();
    });

    // Dark side buckle straps visible on rear edge
    [0.52, 0.78].forEach(frac => {
      const sx = topX + ux * (padLen * frac);
      const sy = topY + uy * (padLen * frac);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx - nx * 5.4, sy - ny * 5.4);
      ctx.lineTo(sx - nx * 3.2, sy - ny * 3.2);
      ctx.stroke();
    });
  }

  function drawBattingGlove(x, y, ang, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(scale, scale);
    // Wrist cuff with team trim
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-5.2, -5.2, 4.2, 10.4, 2);
    ctx.fill();
    // Padded palm/backhand
    const gg = ctx.createLinearGradient(-2, -5, 6, 5);
    gg.addColorStop(0, '#ffffff');
    gg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.roundRect(-1.5, -5.2, 8.2, 10.4, 3.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // Knuckle sausage ridges
    [-2.5, 0, 2.5].forEach(fy => {
      ctx.beginPath();
      ctx.moveTo(1.2, fy);
      ctx.lineTo(6.2, fy);
      ctx.stroke();
    });
    // Accent brand slash on knuckle guard
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0.2, -3.5, 2.0, 7.0);
    ctx.restore();
  }

  function drawSculptedFielderBody(x, y, scale, kitMain, kitDark, kitTrim, capCol, skinCol, time, phase, alert, reachX) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const crouch = alert ? 4 : 2;
    const bounce = alert ? Math.abs(Math.sin(time * 0.018 + phase)) * 2.5 : Math.sin(time * 0.003 + phase) * 0.8;
    const sway = reachX * 0.25;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(sway * 0.4, 2, 15, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs in athletic ready crouch
    const lFootX = -8 + (alert ? Math.sin(time * 0.02 + phase) * 4 : 0);
    const rFootX = 8 - (alert ? Math.sin(time * 0.02 + phase) * 4 : 0);
    const lHipX = -5 + sway, rHipX = 5 + sway;
    const hipY = -20 + crouch + bounce;

    const lLeg = solveIK(lHipX, hipY, lFootX, -2, 11.5, 11, 1);
    const rLeg = solveIK(rHipX, hipY, rFootX, -2, 11.5, 11, -1);

    drawTaperedLimb(lHipX, hipY, lLeg.ex, lLeg.ey, 4.3, 3.4, '#f8fafc', '#94a3b8', 'rgba(15,23,42,0.2)');
    drawTaperedLimb(lLeg.ex, lLeg.ey, lLeg.fx, lLeg.fy, 3.4, 2.4, '#f1f5f9', '#94a3b8', 'rgba(15,23,42,0.2)');
    drawTaperedLimb(rHipX, hipY, rLeg.ex, rLeg.ey, 4.3, 3.4, '#e2e8f0', '#64748b', 'rgba(15,23,42,0.2)');
    drawTaperedLimb(rLeg.ex, rLeg.ey, rLeg.fx, rLeg.fy, 3.4, 2.4, '#e2e8f0', '#64748b', 'rgba(15,23,42,0.2)');

    drawSpikeShoe(lLeg.fx, lLeg.fy + 1, -1, 0.55, '#f8fafc', kitMain);
    drawSpikeShoe(rLeg.fx, rLeg.fy + 1, 1, 0.55, '#f8fafc', kitMain);

    // Tapered athletic torso
    const shY = hipY - 19;
    const shX = sway * 1.1;
    const tg = ctx.createLinearGradient(shX - 10, shY, shX + 10, hipY);
    tg.addColorStop(0, kitMain);
    tg.addColorStop(1, kitDark);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(shX - 10.5, shY + 1);
    ctx.quadraticCurveTo(shX, shY - 3, shX + 10.5, shY + 1);
    ctx.lineTo(sway + 6.8, hipY + 1);
    ctx.lineTo(sway - 6.8, hipY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.32)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Jersey trim & collar
    ctx.fillStyle = kitTrim;
    ctx.fillRect(sway - 6.8, hipY - 6.5, 13.6, 2.4);
    ctx.fillStyle = kitDark;
    ctx.beginPath();
    ctx.moveTo(shX - 3.6, shY - 0.5);
    ctx.lineTo(shX, shY + 3.8);
    ctx.lineTo(shX + 3.6, shY - 0.5);
    ctx.closePath();
    ctx.fill();

    // Arms poised ready on knees or reaching out
    const lhTargetX = alert ? -12 + reachX : -7.5 + sway;
    const lhTargetY = alert ? shY + 8 : hipY - 1;
    const rhTargetX = alert ? 12 + reachX : 7.5 + sway;
    const rhTargetY = alert ? shY + 8 : hipY - 1;
    const lArm = solveIK(shX - 9.5, shY + 2, lhTargetX, lhTargetY, 8.5, 8.5, 1);
    const rArm = solveIK(shX + 9.5, shY + 2, rhTargetX, rhTargetY, 8.5, 8.5, -1);

    // Sleeves
    drawTaperedLimb(shX - 9.5, shY + 2, lArm.ex, lArm.ey, 3.2, 2.6, kitMain, kitDark, null);
    drawTaperedLimb(shX + 9.5, shY + 2, rArm.ex, rArm.ey, 3.2, 2.6, kitMain, kitDark, null);
    // Forearms
    drawTaperedLimb(lArm.ex, lArm.ey, lArm.fx, lArm.fy, 2.3, 1.8, skinCol, '#9a633e', null);
    drawTaperedLimb(rArm.ex, rArm.ey, rArm.fx, rArm.fy, 2.3, 1.8, skinCol, '#9a633e', null);
    // Hands
    ctx.fillStyle = skinCol;
    ctx.beginPath();
    ctx.arc(lArm.fx, lArm.fy, 2.1, 0, Math.PI * 2);
    ctx.arc(rArm.fx, rArm.fy, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Neck + sculpted head + baseball cap
    ctx.fillStyle = '#9a633e';
    ctx.fillRect(shX - 2.3, shY - 5.5, 4.6, 5.5);
    const headY = shY - 10;
    const hg = ctx.createRadialGradient(shX - 1.6, headY - 1.5, 1, shX, headY, 5.6);
    hg.addColorStop(0, skinCol);
    hg.addColorStop(1, '#8a532f');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(shX, headY, 4.8, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brim cap facing batter
    ctx.fillStyle = capCol;
    ctx.beginPath();
    ctx.arc(shX, headY - 1.4, 5.2, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(shX, headY - 1.2, 5.8, 2.0, 0, 0, Math.PI);
    ctx.fill();

    ctx.restore();
  }

  function drawFielders(time) {
    const m = getPitchMetrics();
    const alert = state.hitBall !== null;
    for (let i = 0; i < fielders.length; i++) {
      const f = fielders[i];
      const baseX = W * 0.5 + Math.sin(f.angle) * Math.min(W * 0.44, 440);
      const fy = m.horizonY + (H - m.horizonY) * (0.095 + f.dist * 0.54);
      const chase = alert && state.hitBall
        ? Math.max(-18, Math.min(18, (state.hitBall.x - baseX) * 0.06))
        : 0;
      const scale = 0.72 + f.dist * 0.65;
      drawSculptedFielderBody(
        baseX + chase, fy, scale,
        '#dc2626', '#7f1d1d', '#fef08a',
        '#450a0a', '#d79b68',
        time, i * 1.3, alert, chase * 0.45
      );
    }
  }

  function drawUmpire(time) {
    const m = getPitchMetrics();
    const ux = W * 0.5 - Math.max(26, m.topW * 0.48);
    const uy = m.stumpsTopY + 12;
    const scale = m.compact ? 0.68 : 0.78;
    const resultSig = state.phase === 'result' ? state.callout : '';
    const isOut = resultSig === 'OUT!';
    const isSix = resultSig === 'SIX!';
    const isFour = resultSig === 'FOUR!';
    const isWide = resultSig === 'WIDE +1';

    ctx.save();
    ctx.translate(ux, uy);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark trousers
    drawTaperedLimb(-4.5, -24, -5.5, -2, 4.4, 3.1, '#334155', '#0f172a', null);
    drawTaperedLimb(4.5, -24, 5.5, -2, 4.4, 3.1, '#334155', '#0f172a', null);
    drawSpikeShoe(-5.5, -1, -1, 0.52, '#1e293b', '#475569');
    drawSpikeShoe(5.5, -1, 1, 0.52, '#1e293b', '#475569');

    // Light umpiring shirt
    const sg = ctx.createLinearGradient(-9, -46, 9, -24);
    sg.addColorStop(0, '#f8fafc');
    sg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-9.5, -45);
    ctx.quadraticCurveTo(0, -48, 9.5, -45);
    ctx.lineTo(6.5, -24);
    ctx.lineTo(-6.5, -24);
    ctx.closePath();
    ctx.fill();
    // Black belt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6.8, -25.5, 13.6, 2.5);

    // Arms signaling authentic umpire calls
    const lTarget = isSix ? { x: -11, y: -74 } : (isWide ? { x: -24, y: -42 } : { x: -10, y: -25 });
    const rTarget = isSix
      ? { x: 11, y: -74 }
      : isOut
        ? { x: 10, y: -70 }
        : isWide
          ? { x: 24, y: -42 }
          : isFour
            ? { x: 18 + Math.sin(time * 0.02) * 5, y: -41 }
            : { x: 10, y: -25 };

    const lA = solveIK(-9, -43, lTarget.x, lTarget.y, 10, 10, -1);
    const rA = solveIK(9, -43, rTarget.x, rTarget.y, 10, 10, 1);
    drawTaperedLimb(-9, -43, lA.ex, lA.ey, 3, 2.4, '#f8fafc', '#94a3b8', null);
    drawTaperedLimb(lA.ex, lA.ey, lA.fx, lA.fy, 2.2, 1.8, '#d79b68', '#8a532f', null);
    drawTaperedLimb(9, -43, rA.ex, rA.ey, 3, 2.4, '#f8fafc', '#94a3b8', null);
    drawTaperedLimb(rA.ex, rA.ey, rA.fx, rA.fy, 2.2, 1.8, '#d79b68', '#8a532f', null);
    if (isOut) {
      // Raised index finger
      ctx.strokeStyle = '#d79b68';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rA.fx, rA.fy);
      ctx.lineTo(rA.fx, rA.fy - 6);
      ctx.stroke();
    }

    // Head + iconic white Panama brim hat
    ctx.fillStyle = '#c98e5e';
    ctx.beginPath();
    ctx.ellipse(0, -54, 4.6, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, -56.5, 10.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -57.5, 5.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5.2, -58, 10.4, 1.6);

    ctx.restore();
  }

  function drawWicketkeeper(time) {
    const m = getPitchMetrics();
    const stumpsBaseY = m.stumpsBotY + 26;
    const availBelow = Math.max(24, H - 36 - stumpsBaseY);
    const scale = m.compact
      ? Math.max(0.46, Math.min(0.56, availBelow / 76 + 0.38))
      : Math.max(0.64, Math.min(0.84, availBelow / 92));
    const footClear = m.compact ? H - 10 : H - 40;
    const idealKy = stumpsBaseY + (m.compact ? 26 : Math.min(62, availBelow * 0.84));
    const ky = Math.min(footClear - 11 * scale, Math.max(stumpsBaseY + 18, idealKy));
    const kx = W * 0.5;
    const rawTrack = state.phase === 'bowling' ? (getBallScreenPos(Math.min(1, state.ballT)).x - W * 0.5) * 0.22 : 0;
    const trackX = Math.max(-22, Math.min(22, rawTrack));
    const crouchRise = state.phase === 'bowling' ? Math.max(0, state.ballT - 0.58) * 12 : 0;
    const breath = Math.sin(time * 0.004) * 1.1;

    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.translate(kx + trackX, ky - crouchRise * 0.35);
    ctx.scale(scale, scale);

    // Ground contact shadow positioned directly behind the stumps
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 26, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wide crouched keeping stance (rear/back broadcast view facing up the pitch)
    const lHipX = -10.5, rHipX = 10.5;
    const hipY = -19 + crouchRise * 0.25 + breath;
    const lFootX = -19, rFootX = 19;
    const lLeg = solveIK(lHipX, hipY, lFootX, 11, 20, 20, 1);
    const rLeg = solveIK(rHipX, hipY, rFootX, 11, 20, 20, -1);

    // Outer white keeping pads peeking cleanly from behind calves
    drawTaperedLimb(lLeg.ex - 2.6, lLeg.ey, lLeg.fx - 1.8, lLeg.fy, 4.6, 3.6, '#ffffff', '#94a3b8', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(rLeg.ex + 2.6, rLeg.ey, rLeg.fx + 1.8, rLeg.fy, 4.6, 3.6, '#f8fafc', '#94a3b8', 'rgba(15,23,42,0.22)');

    // Shaded cricket trousers (back view)
    drawTaperedLimb(lHipX, hipY, lLeg.ex, lLeg.ey, 6.2, 4.8, '#e2e8f0', '#64748b', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(lLeg.ex, lLeg.ey, lLeg.fx, lLeg.fy, 4.6, 3.4, '#cbd5e1', '#64748b', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(rHipX, hipY, rLeg.ex, rLeg.ey, 6.2, 4.8, '#e2e8f0', '#64748b', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(rLeg.ex, rLeg.ey, rLeg.fx, rLeg.fy, 4.6, 3.4, '#cbd5e1', '#64748b', 'rgba(15,23,42,0.22)');

    // Rear horizontal pad buckle straps across calves
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.0;
    [0.32, 0.68].forEach(f => {
      const lx = lLeg.ex + (lLeg.fx - lLeg.ex) * f;
      const ly = lLeg.ey + (lLeg.fy - lLeg.ey) * f;
      ctx.beginPath(); ctx.moveTo(lx - 4.8, ly); ctx.lineTo(lx + 3.2, ly); ctx.stroke();
      const rx = rLeg.ex + (rLeg.fx - rLeg.ex) * f;
      const ry = rLeg.ey + (rLeg.fy - rLeg.ey) * f;
      ctx.beginPath(); ctx.moveTo(rx - 3.2, ry); ctx.lineTo(rx + 4.8, ry); ctx.stroke();
    });

    // Rear view of spiked keeping boots
    [lLeg.fx, rLeg.fx].forEach((fx, idx) => {
      const fy = (idx === 0 ? lLeg.fy : rLeg.fy) + 1.5;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 2.4, 5.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(fx - 4.6, fy - 2.4, 9.2, 4.8, 2.2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(fx - 3.8, fy - 0.8, 7.6, 1.5);
    });

    // Waistband / belt
    const shY = hipY - 25;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-11.5, hipY - 1.2, 23, 3.0);

    // Arms reaching forward/slightly outward holding bulky keeping gauntlets
    const handsY = hipY - 4 - crouchRise * 0.3;
    const lArm = solveIK(-14, shY + 4, -20, handsY, 15, 14, 1);
    const rArm = solveIK(14, shY + 4, 20, handsY, 15, 14, -1);
    drawTaperedLimb(-14, shY + 4, lArm.ex, lArm.ey, 4.9, 4.0, '#dc2626', '#7f1d1d', 'rgba(15,23,42,0.2)');
    drawTaperedLimb(14, shY + 4, rArm.ex, rArm.ey, 4.9, 4.0, '#dc2626', '#7f1d1d', 'rgba(15,23,42,0.2)');
    drawTaperedLimb(lArm.ex, lArm.ey, lArm.fx, lArm.fy, 3.4, 2.7, '#c98e5e', '#7c4a2a', null);
    drawTaperedLimb(rArm.ex, rArm.ey, rArm.fx, rArm.fy, 3.4, 2.7, '#c98e5e', '#7c4a2a', null);

    // Webbed keeping gauntlets cupped toward incoming ball
    [{ x: lArm.fx, rot: -0.25 }, { x: rArm.fx, rot: 0.25 }].forEach(g => {
      ctx.save();
      ctx.translate(g.x, handsY);
      ctx.rotate(g.rot);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 7.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, -1, 3.6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Red keeping jersey back torso
    const jg = ctx.createLinearGradient(-16, shY, 16, hipY);
    jg.addColorStop(0, '#ef4444');
    jg.addColorStop(0.55, '#b91c1c');
    jg.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(-16.5, shY + 2);
    ctx.quadraticCurveTo(0, shY - 5, 16.5, shY + 2);
    ctx.quadraticCurveTo(14.5, (shY + hipY) * 0.5, 11.8, hipY + 1);
    ctx.lineTo(-11.8, hipY + 1);
    ctx.quadraticCurveTo(-14.5, (shY + hipY) * 0.5, -16.5, shY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Subtle yellow back accent stripe & shoulder crease highlights
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-14.2, shY + 11.5);
    ctx.quadraticCurveTo(0, shY + 13.8, 14.2, shY + 11.5);
    ctx.lineTo(13.8, shY + 14.2);
    ctx.quadraticCurveTo(0, shY + 16.5, -13.8, shY + 14.2);
    ctx.closePath();
    ctx.fill();

    // Back collar & squad number
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(0, shY - 0.8, 6.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', 0, shY + 10.2);

    // Neck + back of glossy keeping helmet facing up the pitch
    ctx.fillStyle = '#7c4a2a';
    ctx.fillRect(-3.8, shY - 8.2, 7.6, 8);

    const hg = ctx.createRadialGradient(-2, shY - 19, 1.5, 0, shY - 15, 11);
    hg.addColorStop(0, '#7f1d1d');
    hg.addColorStop(0.55, '#450a0a');
    hg.addColorStop(1, '#1c0404');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, shY - 15.5, 9.4, Math.PI * 0.85, Math.PI * 2.15);
    ctx.quadraticCurveTo(8.5, shY - 8.5, 5.2, shY - 7.5);
    ctx.lineTo(-5.2, shY - 7.5);
    ctx.quadraticCurveTo(-8.5, shY - 8.5, -8.5, shY - 12);
    ctx.closePath();
    ctx.fill();

    // Rear helmet vent strip & floodlight crown highlight
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, shY - 15.5, 7.8, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5.2, shY - 9.2, 10.4, 2.0);

    ctx.restore();
  }

  function drawStumps(x, baseY, height, spread, fly, flash) {
    const sw = Math.max(3.2, height * 0.095);
    // Ground shadows
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(x + i * spread + 3, baseY + 2, sw * 0.9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 cylindrical ash-wood stumps with subtle zinger LED glow on wicket
    for (let i = -1; i <= 1; i++) {
      const tilt = fly > 0 ? i * fly * (i === 0 ? 0.25 : 0.65) : 0;
      const pushX = fly > 0 ? i * (1 - fly) * 14 : 0;
      const pushY = fly > 0 ? (1 - fly) * (i === 0 ? 8 : 3) : 0;
      const sx = x + i * spread + pushX;

      ctx.save();
      ctx.translate(sx, baseY + pushY);
      ctx.rotate(tilt);

      const g = ctx.createLinearGradient(-sw * 0.5, 0, sw * 0.5, 0);
      if (flash > 0.05) {
        g.addColorStop(0, '#ef4444');
        g.addColorStop(0.5, '#fef08a');
        g.addColorStop(1, '#dc2626');
      } else {
        g.addColorStop(0, '#d6cfc2');
        g.addColorStop(0.45, '#f8fafc');
        g.addColorStop(1, '#b8b0a2');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-sw * 0.5, -height, sw, height, sw * 0.4);
      ctx.fill();

      // Subtle LED collar near top
      ctx.fillStyle = flash > 0.05 ? '#ffedd5' : '#cbd5e1';
      ctx.fillRect(-sw * 0.5, -height + 3, sw, 2.5);
      ctx.restore();
    }

    // Glowing bails
    const bailColor = flash > 0.05 ? '#f87171' : '#facc15';
    ctx.strokeStyle = bailColor;
    ctx.lineWidth = Math.max(2.4, height * 0.065);
    ctx.lineCap = 'round';
    if (fly <= 0.01) {
      ctx.beginPath();
      ctx.moveTo(x - spread, baseY - height - 1.5);
      ctx.lineTo(x - 1, baseY - height - 1.5);
      ctx.moveTo(x + 1, baseY - height - 1.5);
      ctx.lineTo(x + spread, baseY - height - 1.5);
      ctx.stroke();
    } else {
      const p = 1 - fly;
      const drawFlyingBail = (bx, by, rot) => {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(-spread * 0.48, 0);
        ctx.lineTo(spread * 0.48, 0);
        ctx.stroke();
        ctx.restore();
      };
      drawFlyingBail(x - spread * 0.8 - p * 48, baseY - height - Math.sin(p * Math.PI) * 58 + p * 18, -p * 7);
      drawFlyingBail(x + spread * 0.8 + p * 54, baseY - height - Math.sin(p * Math.PI) * 50 + p * 22, p * 8);
    }
  }

  function drawBowler(time) {
    const m = getPitchMetrics();
    const runFrac = state.phase === 'runup' ? Math.max(0, Math.min(1, 1 - state.phaseTimer / 0.88)) : 1;
    const isRunning = state.phase === 'runup';
    const isDelivering = state.phase === 'bowling' && state.ballT < 0.24;
    const isFollow = state.phase === 'bowling' && state.ballT >= 0.24;

    const x = W * 0.5 + 16;
    const y = m.stumpsTopY - 18 + runFrac * 24 + (isFollow ? Math.min(14, (state.ballT - 0.24) * 28) : 0);
    const scale = (m.compact ? 0.86 : 1.0) * (0.86 + runFrac * 0.16);
    const cycle = isRunning ? time * 0.022 : 0;
    const stride = isRunning ? Math.sin(cycle) : (isDelivering ? 0.95 : (isFollow ? 0.4 : 0));
    const bob = isRunning ? Math.abs(Math.sin(cycle)) * 3.8 : (isDelivering ? Math.sin((state.ballT / 0.24) * Math.PI) * 5.5 : 0);
    const lean = isRunning ? 0.16 : (isDelivering ? 0.24 : (isFollow ? 0.18 : 0.04));

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Dynamic turf contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated running / delivery legs
    const hipY = -24 - bob * 0.4;
    const lFootX = isRunning ? -7 - stride * 8 : (isDelivering ? -9 : -6);
    const lFootY = isRunning ? 4 - Math.max(0, stride) * 7 : 5;
    const rFootX = isRunning ? 7 + stride * 8 : (isDelivering ? 10 : 6);
    const rFootY = isRunning ? 4 - Math.max(0, -stride) * 7 : 4;

    const lLeg = solveIK(-4.5, hipY, lFootX, lFootY, 15, 15, 1);
    const rLeg = solveIK(4.5, hipY, rFootX, rFootY, 15, 15, -1);

    drawTaperedLimb(-4.5, hipY, lLeg.ex, lLeg.ey, 5.2, 4.0, '#f8fafc', '#94a3b8', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(lLeg.ex, lLeg.ey, lLeg.fx, lLeg.fy, 4.0, 2.9, '#f1f5f9', '#94a3b8', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(4.5, hipY, rLeg.ex, rLeg.ey, 5.2, 4.0, '#ffffff', '#cbd5e1', 'rgba(15,23,42,0.22)');
    drawTaperedLimb(rLeg.ex, rLeg.ey, rLeg.fx, rLeg.fy, 4.0, 2.9, '#f8fafc', '#cbd5e1', 'rgba(15,23,42,0.22)');

    drawSpikeShoe(lLeg.fx, lLeg.fy + 1.5, -1, 0.72, '#f8fafc', '#dc2626');
    drawSpikeShoe(rLeg.fx, rLeg.fy + 1.5, 1, 0.72, '#f8fafc', '#dc2626');

    // Athletic torso with forward athletic lean
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);

    // Waistband
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-7.5, -2, 15, 3);

    // Sculpted V-taper crimson jersey
    const jg = ctx.createLinearGradient(-12, -25, 12, 0);
    jg.addColorStop(0, '#ef4444');
    jg.addColorStop(0.55, '#b91c1c');
    jg.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(-11.5, -23);
    ctx.quadraticCurveTo(0, -27, 11.5, -23);
    ctx.lineTo(7.4, -1);
    ctx.lineTo(-7.4, -1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.32)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Jersey chest band & collar
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-10.2, -14, 20.4, 3.2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-9.2, -10.8, 18.4, 1.5);
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-4, -24.5);
    ctx.lineTo(0, -19.5);
    ctx.lineTo(4, -24.5);
    ctx.closePath();
    ctx.fill();

    // Non-bowling front arm (pulling high then down into ribs on release)
    let frontHandX = 12, frontHandY = -12;
    if (isRunning) {
      frontHandX = 11; frontHandY = -14 + stride * 7;
    } else if (isDelivering) {
      const dp = state.ballT / 0.24;
      frontHandX = 10 - dp * 4;
      frontHandY = -39 + dp * 31;
    } else if (isFollow) {
      frontHandX = 7; frontHandY = -8;
    }
    const frontArm = solveIK(10, -22, frontHandX, frontHandY, 10.5, 10.5, 1);
    drawTaperedLimb(10, -22, frontArm.ex, frontArm.ey, 3.6, 3.0, '#ef4444', '#991b1b', null);
    drawTaperedLimb(frontArm.ex, frontArm.ey, frontArm.fx, frontArm.fy, 2.7, 2.1, '#d79b68', '#8a532f', null);
    ctx.fillStyle = '#d79b68';
    ctx.beginPath();
    ctx.arc(frontArm.fx, frontArm.fy, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Neck + sculpted head + dark athletic hair
    ctx.fillStyle = '#8a532f';
    ctx.fillRect(-2.8, -29.5, 5.6, 6);
    const hg = ctx.createRadialGradient(-2, -35, 1, 0, -34, 7.2);
    hg.addColorStop(0, '#e0a674');
    hg.addColorStop(1, '#935834');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, -34.5, 5.8, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hairline
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -36.5, 6.1, Math.PI * 0.94, Math.PI * 2.06);
    ctx.quadraticCurveTo(4, -35.5, 0, -37.2);
    ctx.quadraticCurveTo(-4, -35.5, -5.8, -35.5);
    ctx.closePath();
    ctx.fill();
    // Subtle eyes/brow line facing batter
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(-2.8, -34.5, 2, 1.1);
    ctx.fillRect(0.9, -34.5, 2, 1.1);

    // Bowling arm windmill action
    let bowlHandX = -11, bowlHandY = -12;
    if (isRunning) {
      bowlHandX = -11; bowlHandY = -14 - stride * 7;
    } else if (isDelivering) {
      const dp = state.ballT / 0.24;
      const armAng = Math.PI * 0.72 + dp * Math.PI * 1.12;
      bowlHandX = -10 + Math.cos(armAng) * 20;
      bowlHandY = -22 + Math.sin(armAng) * 20;
    } else if (isFollow) {
      bowlHandX = -4; bowlHandY = -4;
    }
    const bowlArm = solveIK(-10, -22, bowlHandX, bowlHandY, 10.8, 10.8, -1);
    drawTaperedLimb(-10, -22, bowlArm.ex, bowlArm.ey, 3.6, 3.0, '#ef4444', '#7f1d1d', null);
    drawTaperedLimb(bowlArm.ex, bowlArm.ey, bowlArm.fx, bowlArm.fy, 2.7, 2.1, '#e0a674', '#8a532f', null);
    ctx.fillStyle = '#e0a674';
    ctx.beginPath();
    ctx.arc(bowlArm.fx, bowlArm.fy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Show crimson cricket ball in bowler's hand before release
    if (isRunning || (isDelivering && state.ballT < 0.14)) {
      drawLeatherBall(bowlArm.fx, bowlArm.fy, 3.4, time * 0.01);
    }

    ctx.restore();
    ctx.restore();
  }

  function drawBatterAndTargets(time) {
    const m = getPitchMetrics();
    const batPivotX = W * 0.5 - Math.min(88, m.botW * 0.29);
    const batPivotY = m.stumpsBotY + (m.compact ? 8 : 14);
    const scale = m.compact ? 0.86 : 1.06;

    // On-pitch pulsing sweet-spot reticle while ball is travelling
    if (state.phase === 'bowling' && state.delivery.id !== 'WIDE') {
      const sweetPos = getBallScreenPos(0.87);
      const dist = Math.abs(state.ballT - 0.87);
      const inGold = dist <= 0.065;
      const inGood = dist <= 0.12;
      const pulse = 1 + Math.sin(time * 0.02) * 0.06;

      ctx.save();
      ctx.strokeStyle = inGold ? '#facc15' : (inGood ? '#38bdf8' : 'rgba(255,255,255,0.45)');
      ctx.lineWidth = inGold ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(sweetPos.x, sweetPos.groundY - 4, 26 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (inGold || inGood) {
        ctx.fillStyle = inGold ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.16)';
        ctx.fill();
      }
      ctx.restore();
    }

    // ── BIOMECHANICAL KINEMATICS FOR RIGHT-HANDED BATTER ──
    const breath = Math.sin(time * 0.0048) * 1.4;
    const isBowling = state.phase === 'bowling';
    const isRunup = state.phase === 'runup';
    const swingActive = state.swingT > 0;
    const swingProg = swingActive ? Math.max(0, Math.min(1, 1 - state.swingT)) : 0;
    const easeSwing = 1 - Math.pow(1 - swingProg, 2.3);

    // Backlift smoothly rises during run-up and ball flight
    const liftAmt = swingActive
      ? 0
      : (isRunup
          ? Math.max(0, Math.min(0.65, (1 - state.phaseTimer / 0.88) * 0.65))
          : (isBowling ? Math.min(1, 0.65 + state.ballT * 0.45) : 0.18));

    // Stride forward & torso twist according to shot type
    let stride = 0;
    let torsoRot = -0.10; // slight athletic forward crouch
    let gripX = 11;
    let gripY = -56 + breath;
    let batAng = 0.22; // +angle rotates blade backward (-x) behind batter

    if (!swingActive) {
      // Ready stance -> smooth rising backlift behind batter
      const readyTap = (!isBowling && !isRunup) ? Math.abs(Math.sin(time * 0.006)) * 3 : 0;
      gripX = 9 - liftAmt * 12;
      gripY = -60 - liftAmt * 11 - readyTap + breath;
      batAng = 0.18 + liftAmt * 1.12;
      torsoRot = 0.06 - liftAmt * 0.04;
      stride = liftAmt * 0.12;
    } else if (state.shotType === 'pull') {
      // Weight shifts back, forceful horizontal hook/pull follow-through
      stride = Math.sin(swingProg * Math.PI) * -0.12;
      torsoRot = 0.02 - easeSwing * 0.14;
      gripX = -3 + easeSwing * 14;
      gripY = -71 + Math.sin(swingProg * Math.PI) * 8 - easeSwing * 10;
      batAng = 1.32 - easeSwing * 3.35;
    } else if (state.shotType === 'block') {
      // Compact forward defensive push
      stride = Math.sin(swingProg * Math.PI) * 0.55;
      torsoRot = 0.14;
      gripX = 4 + easeSwing * 9;
      gripY = -68 + easeSwing * 5;
      batAng = 0.85 - easeSwing * 1.02;
    } else if (state.shotType === 'cover') {
      // Crisp front-foot cover drive with high elbow
      stride = Math.min(1, easeSwing * 1.15) * 0.82;
      torsoRot = 0.12 + easeSwing * 0.12;
      gripX = -2 + easeSwing * 19;
      gripY = -72 + Math.sin(swingProg * Math.PI) * 12 - easeSwing * 6;
      batAng = 1.28 - easeSwing * 2.85;
    } else {
      // Lofted straight drive down the ground
      stride = Math.min(1, easeSwing * 1.1) * 0.78;
      torsoRot = 0.08 + easeSwing * 0.06;
      gripX = -3 + easeSwing * 18;
      gripY = -72 + Math.sin(swingProg * Math.PI) * 14 - easeSwing * 10;
      batAng = 1.32 - easeSwing * 3.18;
    }

    ctx.save();
    ctx.translate(batPivotX, batPivotY);
    ctx.scale(scale, scale);

    // 1. Multi-layer turf contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(6 + stride * 10, 6, 30, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-11, 2, 11, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(16 + stride * 16, 4, 12, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Back leg (right leg) + molded cricket pad + spike shoe
    const backFootX = -12;
    const backFootY = 0;
    const frontFootX = 14 + stride * 17;
    const frontFootY = 3 - stride * 2;
    const hipCenterX = -1 + stride * 8;
    const hipCenterY = -48 + Math.abs(stride) * 3 + breath;
    const backHipX = hipCenterX - 7.5;
    const frontHipX = hipCenterX + 7.5;

    const backLeg = solveIK(backHipX, hipCenterY, backFootX, backFootY, 27, 27, -1);
    const frontLeg = solveIK(frontHipX, hipCenterY, frontFootX, frontFootY, 27, 27, -1);

    drawSculptedPad(backHipX, hipCenterY, backLeg.ex, backLeg.ey, backLeg.fx, backLeg.fy, false);
    drawSpikeShoe(backLeg.fx, backLeg.fy + 1, 1, 0.92, '#f8fafc', '#0284c7');

    // 3. Front leg (left leg) striding into the delivery
    drawSculptedPad(frontHipX, hipCenterY, frontLeg.ex, frontLeg.ey, frontLeg.fx, frontLeg.fy, true);
    drawSpikeShoe(frontLeg.fx, frontLeg.fy + 1, 1, 0.96, '#ffffff', '#facc15');

    // 4. Pelvis & athletic cricket trousers with subtle side piping
    const hipGrad = ctx.createLinearGradient(hipCenterX - 14, hipCenterY - 8, hipCenterX + 14, hipCenterY + 6);
    hipGrad.addColorStop(0, '#cbd5e1');
    hipGrad.addColorStop(0.5, '#f8fafc');
    hipGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = hipGrad;
    ctx.beginPath();
    ctx.moveTo(hipCenterX - 12.5, hipCenterY - 7);
    ctx.lineTo(hipCenterX + 12.5, hipCenterY - 7);
    ctx.quadraticCurveTo(hipCenterX + 14.5, hipCenterY + 4, hipCenterX + 11, hipCenterY + 7);
    ctx.lineTo(hipCenterX - 11, hipCenterY + 7);
    ctx.quadraticCurveTo(hipCenterX - 14.5, hipCenterY + 4, hipCenterX - 12.5, hipCenterY - 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    // Dark athletic belt + buckle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hipCenterX - 12, hipCenterY - 7.5, 24, 3.2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(hipCenterX + 4, hipCenterY - 7.5, 4.5, 3.2);

    // 5. Compute shoulder positions with torso lean & rotation
    const cosT = Math.cos(torsoRot);
    const sinT = Math.sin(torsoRot);
    const toWorld = (lx, ly) => ({
      x: hipCenterX + lx * cosT - ly * sinT,
      y: (hipCenterY - 5) + lx * sinT + ly * cosT,
    });
    const backSh = toWorld(-9.5, -34);
    const frontSh = toWorld(11.5, -32);
    const neckBase = toWorld(2, -37);
    const headPos = toWorld(4.5, -51);

    // Bat handle & blade vectors (hands locked precisely along handle!)
    const handleDirX = -Math.sin(batAng);
    const handleDirY = Math.cos(batAng);
    const topHand = { x: gripX, y: gripY };
    const botHand = { x: gripX + handleDirX * 8.5, y: gripY + handleDirY * 8.5 };

    // 6. Back/bottom arm reaching handle cleanly with zero overstretch
    const backArm = solveIK(backSh.x, backSh.y, botHand.x, botHand.y, 21, 20.5, 1);

    // 7. Athletic V-taper team jersey torso (India-inspired royal blue kit)
    ctx.save();
    ctx.translate(hipCenterX, hipCenterY - 5);
    ctx.rotate(torsoRot);

    const jg = ctx.createLinearGradient(-17, -38, 17, 2);
    jg.addColorStop(0, '#0284c7');
    jg.addColorStop(0.45, '#0369a1');
    jg.addColorStop(1, '#082f49');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(-16.5, -34);
    ctx.quadraticCurveTo(0, -40.5, 16.5, -33);
    ctx.quadraticCurveTo(15.5, -15, 12.2, 2);
    ctx.lineTo(-12.2, 2);
    ctx.quadraticCurveTo(-15.5, -15, -16.5, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.38)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Dynamic jersey side slash & floodlight highlight
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-15.2, -19);
    ctx.lineTo(14.5, -24);
    ctx.lineTo(13.8, -19.5);
    ctx.lineTo(-14.6, -14.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-14.4, -14.2);
    ctx.lineTo(13.6, -19.2);
    ctx.lineTo(13.2, -16.8);
    ctx.lineTo(-14.0, -11.8);
    ctx.closePath();
    ctx.fill();

    // Subtle fabric fold lines across waist/ribs
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9, -6); ctx.quadraticCurveTo(0, -9, 9, -5);
    ctx.moveTo(-10, -28); ctx.quadraticCurveTo(-2, -31, 6, -27);
    ctx.stroke();

    // Polo collar + neck placket
    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.moveTo(-6, -37);
    ctx.lineTo(2, -30);
    ctx.lineTo(8, -36);
    ctx.quadraticCurveTo(2, -39, -6, -37);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Squad number cleanly printed on back-shoulder side
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('18', -4.5, -22);
    ctx.restore();

    // 8. Draw neck, sculpted face profile, and multi-layered helmet
    ctx.fillStyle = '#9a633e';
    ctx.beginPath();
    ctx.roundRect(neckBase.x - 4.2, neckBase.y - 10, 9.5, 11, 3);
    ctx.fill();

    // Visible jaw/cheek skin tone + stubble shadow
    const faceG = ctx.createRadialGradient(headPos.x + 5, headPos.y + 2, 1, headPos.x + 3, headPos.y + 2, 9);
    faceG.addColorStop(0, '#e3a978');
    faceG.addColorStop(1, '#9c623d');
    ctx.fillStyle = faceG;
    ctx.beginPath();
    ctx.ellipse(headPos.x + 3.2, headPos.y + 2.5, 7.6, 8.6, 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Subtle beard/jaw contour
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.arc(headPos.x + 4.8, headPos.y + 6.4, 5.2, 0.15, Math.PI * 0.85);
    ctx.fill();

    // Glossy sculpted batting helmet shell
    const hGrad = ctx.createRadialGradient(headPos.x - 2, headPos.y - 7, 2, headPos.x, headPos.y - 1, 15);
    hGrad.addColorStop(0, '#1e40af');
    hGrad.addColorStop(0.55, '#00234f');
    hGrad.addColorStop(1, '#020617');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(headPos.x, headPos.y - 1.5, 13.6, Math.PI * 0.72, Math.PI * 2.02);
    ctx.lineTo(headPos.x + 12.2, headPos.y + 1.5);
    ctx.quadraticCurveTo(headPos.x - 2, headPos.y + 1.5, headPos.x - 3.5, headPos.y + 9.5);
    ctx.quadraticCurveTo(headPos.x - 10.5, headPos.y + 8.5, headPos.x - 11.8, headPos.y + 1.5);
    ctx.closePath();
    ctx.fill();

    // Matte side ear guard
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(headPos.x - 3.6, headPos.y + 4.5, 4.4, 5.6, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Helmet vent strip & floodlight specular highlight
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(headPos.x - 1, headPos.y - 2, 11.2, Math.PI * 1.15, Math.PI * 1.62);
    ctx.stroke();

    // Helmet peak visor casting crisp brow shadow
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(headPos.x + 5, headPos.y - 3.2);
    ctx.quadraticCurveTo(headPos.x + 15, headPos.y - 2.6, headPos.x + 18.8, headPos.y - 0.5);
    ctx.lineTo(headPos.x + 16.5, headPos.y + 1.6);
    ctx.lineTo(headPos.x + 5, headPos.y + 0.5);
    ctx.closePath();
    ctx.fill();

    // Chinstrap curving along jaw
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(headPos.x - 2, headPos.y + 7.5);
    ctx.quadraticCurveTo(headPos.x + 4, headPos.y + 11.5, headPos.x + 9.2, headPos.y + 8.5);
    ctx.stroke();

    // Titanium curved face grille bars
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(headPos.x + 6, headPos.y + 1.8);
    ctx.quadraticCurveTo(headPos.x + 14.5, headPos.y + 2.5, headPos.x + 17.2, headPos.y + 1.2);
    ctx.moveTo(headPos.x + 6, headPos.y + 5.2);
    ctx.quadraticCurveTo(headPos.x + 14.0, headPos.y + 5.8, headPos.x + 16.6, headPos.y + 4.4);
    ctx.moveTo(headPos.x + 6.5, headPos.y + 8.2);
    ctx.quadraticCurveTo(headPos.x + 13.0, headPos.y + 8.6, headPos.x + 15.2, headPos.y + 7.2);
    // Vertical center strut
    ctx.moveTo(headPos.x + 12.2, headPos.y + 0.8);
    ctx.lineTo(headPos.x + 11.2, headPos.y + 8.6);
    ctx.stroke();

    // 9. Bat motion-blur swoosh arc during fast swings
    if (state.swingT > 0.10 && state.shotType !== 'block') {
      ctx.save();
      ctx.translate(topHand.x, topHand.y);
      ctx.strokeStyle = state.shotType === 'pull' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(250, 204, 21, 0.34)';
      ctx.lineWidth = 18 * state.swingT;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const aStart = batAng + Math.PI * 0.5;
      const aEnd = batAng + Math.PI * 0.5 + 0.95 * state.swingT;
      ctx.arc(0, 0, 56, aStart, aEnd);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Sculpted English willow cricket bat anchored strictly to grip hands
    ctx.save();
    ctx.translate(topHand.x, topHand.y);
    ctx.rotate(batAng);

    // Rubber spiral handle grip
    const hdlG = ctx.createLinearGradient(-3.2, 0, 3.2, 0);
    hdlG.addColorStop(0, '#0f172a');
    hdlG.addColorStop(0.5, '#334155');
    hdlG.addColorStop(1, '#020617');
    ctx.fillStyle = hdlG;
    ctx.beginPath();
    ctx.roundRect(-3.2, -3, 6.4, 24, 2);
    ctx.fill();
    // Grip rings
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    [3, 7, 11, 15].forEach(ry => {
      ctx.beginPath(); ctx.moveTo(-3.2, ry); ctx.lineTo(3.2, ry); ctx.stroke();
    });

    // Tapered willow blade with curved shoulders & spine ridge highlight
    const bg = ctx.createLinearGradient(-8.5, 22, 8.5, 22);
    bg.addColorStop(0, '#a8712c');
    bg.addColorStop(0.32, '#f5d28b');
    bg.addColorStop(0.55, '#e8bc6a');
    bg.addColorStop(1, '#9e6722');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-3.2, 20);
    ctx.quadraticCurveTo(-8.2, 22.5, -8.2, 28);
    ctx.lineTo(-8.0, 68);
    ctx.quadraticCurveTo(-7.2, 74, 0, 74.5);
    ctx.quadraticCurveTo(7.2, 74, 8.0, 68);
    ctx.lineTo(8.2, 28);
    ctx.quadraticCurveTo(8.2, 22.5, 3.2, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle woodgrain lines
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.22)';
    ctx.lineWidth = 0.8;
    [-4.2, -1.6, 1.8, 4.4].forEach(gx => {
      ctx.beginPath(); ctx.moveTo(gx, 24); ctx.lineTo(gx, 70); ctx.stroke();
    });

    // Center bevel spine highlight catching floodlight
    ctx.strokeStyle = 'rgba(255, 250, 220, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 23); ctx.lineTo(0, 66);
    ctx.stroke();

    // Brand sticker band (clean sports graphic)
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-6.8, 35, 13.6, 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6.8, 42, 13.6, 2.2);

    // Black protective toe guard
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-7.6, 70);
    ctx.quadraticCurveTo(0, 75.5, 7.6, 70);
    ctx.lineTo(7.2, 73);
    ctx.quadraticCurveTo(0, 76.5, -7.2, 73);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // 11. Draw back arm (bottom hand) & front arm (top hand) strictly connected via IK
    const frontArm = solveIK(frontSh.x, frontSh.y, topHand.x, topHand.y, 21, 20.5, -1);

    // Back arm sleeve + muscular forearm + lower glove
    drawTaperedLimb(backSh.x, backSh.y, backArm.ex, backArm.ey, 5.2, 4.2, '#0284c7', '#082f49', 'rgba(15,23,42,0.28)');
    drawTaperedLimb(backArm.ex, backArm.ey, backArm.fx, backArm.fy, 3.8, 3.0, '#e3a978', '#965d38', 'rgba(15,23,42,0.2)');
    drawBattingGlove(backArm.fx, backArm.fy, batAng + Math.PI * 0.5, 0.92);

    // Front arm sleeve + sweatband + forearm + top glove
    drawTaperedLimb(frontSh.x, frontSh.y, frontArm.ex, frontArm.ey, 5.4, 4.3, '#0ea5e9', '#0369a1', 'rgba(15,23,42,0.28)');
    drawTaperedLimb(frontArm.ex, frontArm.ey, frontArm.fx, frontArm.fy, 4.0, 3.1, '#e8b382', '#9a633e', 'rgba(15,23,42,0.2)');
    // White athletic wristband on leading hand
    const wx = frontArm.fx + (frontArm.ex - frontArm.fx) * 0.22;
    const wy = frontArm.fy + (frontArm.ey - frontArm.fy) * 0.22;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(wx, wy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    drawBattingGlove(frontArm.fx, frontArm.fy, batAng + Math.PI * 0.5, 0.98);

    ctx.restore();
  }

  function drawBallAndTrails(time) {
    // Live bowled ball
    if (state.phase === 'bowling') {
      const p = getBallScreenPos(Math.min(1.02, state.ballT));
      const bm = getBallScreenPos(state.delivery.bounceAt);

      // Delivery bounce target marker (pitch map indicator)
      ctx.save();
      ctx.strokeStyle = state.delivery.color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bm.x, bm.groundY, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = state.delivery.glow;
      ctx.fill();
      ctx.restore();

      // Speed trail ribbon behind fast deliveries
      if (state.ballTrail.length > 2) {
        for (let i = 1; i < state.ballTrail.length; i++) {
          const prev = state.ballTrail[i - 1];
          const curr = state.ballTrail[i];
          const frac = i / state.ballTrail.length;
          ctx.strokeStyle = state.delivery.id === 'FAST' ? 'rgba(248, 113, 113, 0.36)' : 'rgba(255, 255, 255, 0.24)';
          ctx.globalAlpha = frac * 0.7;
          ctx.lineWidth = curr.r * frac * 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.groundY, p.r * 0.95, p.r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D crimson leather cricket ball + rotating seam
      drawLeatherBall(p.x, p.y, p.r, time * 0.018);
    }

    // Hit ball soaring toward boundary
    if (state.hitBall) {
      const hb = state.hitBall;
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(hb.x, Math.max(getPitchMetrics().horizonY + 8, hb.groundY), hb.r * 0.7, hb.r * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();

      if (hb.trail.length > 1) {
        ctx.strokeStyle = hb.color;
        ctx.lineWidth = hb.lofted ? 6.5 : 4.5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        hb.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      drawLeatherBall(hb.x, hb.y, hb.r, time * 0.03);
    }
  }

  function drawLeatherBall(x, y, r, rot) {
    ctx.save();
    const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
    g.addColorStop(0, '#f87171');
    g.addColorStop(0.35, '#dc2626');
    g.addColorStop(0.85, '#991b1b');
    g.addColorStop(1, '#450a0a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Rotating white stitched seam
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(1.1, r * 0.12);
    ctx.setLineDash([Math.max(1.5, r * 0.25), Math.max(1.2, r * 0.18)]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, -0.9, 1.3);
    ctx.stroke();
    ctx.restore();

    // Gloss specular
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDustAndParticles() {
    for (const d of state.dustPuffs) {
      const a = Math.max(0, d.life / d.maxLife) * 0.45;
      ctx.fillStyle = `rgba(222, 198, 152, ${a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r * 0.6, -p.r * 0.4, p.r * 1.2, p.r * 0.8);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ==========================================================
  //  BROADCAST TV SCOREBUG, TIMING METER & OVERLAYS
  // ==========================================================
  function drawBroadcastHUD() {
    const pad = 10;
    const panelW = Math.min(440, W - pad * 2);
    const panelH = W < 420 ? 68 : 66;
    const px = (W - panelW) / 2;
    const py = pad;

    // Glass dark-navy broadcast pill
    ctx.save();
    ctx.fillStyle = 'rgba(2, 10, 24, 0.88)';
    ctx.beginPath();
    ctx.roundRect(px, py, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Accent strip on left edge
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(px + 2, py + 12, 4, panelH - 24, 2);
    ctx.fill();

    // Score block
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText('MTS · LIVE', px + 14, py + 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${W < 380 ? 23 : 27}px system-ui, sans-serif`;
    ctx.fillText(`${state.runs}/${state.wickets}`, px + 14, py + 47);

    // Strike rate / run rate micro stat
    const rr = state.balls > 0 ? ((state.runs / state.balls) * 6).toFixed(1) : '0.0';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText(`RR ${rr}`, px + 14, py + 60);

    // Over + 6 ball pills
    const midX = px + panelW * 0.52;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(`OVER 0.${state.balls}`, midX, py + 18);

    const dotR = W < 380 ? 8.5 : 10;
    const dotGap = W < 380 ? 20 : 24;
    const startDX = midX - ((MAX_BALLS - 1) * dotGap) / 2;
    for (let i = 0; i < MAX_BALLS; i++) {
      const dx = startDX + i * dotGap;
      const dy = py + 42;
      const entry = state.log[i];
      ctx.fillStyle = entry ? entry.color : 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
      ctx.fill();
      if (entry) {
        ctx.fillStyle = '#040b18';
        ctx.font = '900 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(entry.txt, dx, dy + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Best + Mute icon
    const rightX = px + panelW - 14;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText(`BEST ${state.hiScore}`, rightX - 24, py + 18);

    // Sound toggle icon button inside top-right corner of scorebug
    const mx = rightX - 10;
    const my = py + 15;
    state.muteBtnRect = { x: mx - 13, y: my - 12, w: 26, h: 24 };
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(mx - 11, my - 9, 22, 18, 5);
    ctx.fill();
    ctx.fillStyle = muted ? '#94a3b8' : '#38bdf8';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(muted ? '🔇' : '🔊', mx, my + 3.5);

    // Speed-gun delivery badge
    if (state.phase === 'runup' || state.phase === 'bowling') {
      const tagText = `${state.delivery.label} · ${state.delivery.kmh}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = state.delivery.color;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText(tagText, rightX, py + 43);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 8.5px system-ui, sans-serif';
      ctx.fillText('KM/H', rightX, py + 55);
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillText(`${MAX_WICKETS - state.wickets} WKTS LEFT`, rightX, py + 45);
    }
    ctx.restore();
  }

  function drawTimingMeter() {
    if (state.phase !== 'bowling' && state.phase !== 'runup') return;
    const barW = Math.min(340, W - 36);
    const barH = 15;
    const bx = (W - barW) / 2;
    const by = H - 30;

    // Container pill
    ctx.save();
    ctx.fillStyle = 'rgba(2, 10, 24, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 6, barW + 12, barH + 12, 999);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Base track
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 999);
    ctx.fill();

    // Good timing zones (cyan)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.fillRect(bx + barW * 0.752, by, barW * 0.062, barH);
    ctx.fillRect(bx + barW * 0.926, by, barW * 0.056, barH);

    // Golden sweet-spot zone centered around 0.87
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx + barW * 0.814, by, barW * 0.112, barH);

    // Moving glowing marker
    const curX = bx + Math.min(1, Math.max(0, state.ballT)) * barW;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(curX - 3, by - 4, 6, barH + 8, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Prompt label
    ctx.textAlign = 'center';
    const label = state.timingHintLife > 0
      ? state.timingHint
      : (state.phase === 'runup'
          ? `${state.delivery.length} · GET READY`
          : 'TAP / SPACE IN GOLD ZONE');
    ctx.fillStyle = state.timingHintLife > 0 ? state.timingHintColor : '#e2e8f0';
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.fillText(label, W * 0.5, by - 12);
    ctx.restore();
  }

  function drawCallout() {
    if (state.calloutLife <= 0) return;
    const t = state.calloutLife;
    const alpha = Math.min(1, t * 1.8);
    const scale = 1 + (1 - Math.min(1, t)) * 0.16;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, H * 0.34);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = `900 ${W < 420 ? 40 : 52}px system-ui, sans-serif`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(2, 8, 20, 0.92)';
    ctx.strokeText(state.callout, 0, 0);
    ctx.fillStyle = state.calloutColor;
    ctx.fillText(state.callout, 0, 0);
    if (state.calloutSub) {
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(state.calloutSub, 0, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(state.calloutSub, 0, 26);
    }
    ctx.restore();
  }

  function drawTitleOverlay() {
    // Semi-transparent vignette so the live illuminated stadium shines through
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
    bg.addColorStop(0, 'rgba(2, 10, 24, 0.38)');
    bg.addColorStop(1, 'rgba(2, 8, 20, 0.78)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const cardW = Math.min(350, W - 32);
    const cardH = Math.min(286, H - 36);
    const cx = (W - cardW) / 2;
    const cy = (H - cardH) / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 19, 38, 0.86)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Small cricket ball emblem
    drawLeatherBall(W * 0.5, cy + 44, 16, performance.now() * 0.002);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.fillText('MYTOPSCORE NIGHT STADIUM', W * 0.5, cy + 76);

    ctx.fillStyle = '#facc15';
    ctx.font = `900 ${W < 380 ? 28 : 34}px system-ui, sans-serif`;
    ctx.fillText('QUICK CRICKET', W * 0.5, cy + 112);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('Tap or Press Space to time every shot', W * 0.5, cy + 136);

    // Compact rule pills
    const chips = ['6 BALLS', '3 WICKETS', `BEST ${state.hiScore}`];
    const cw = Math.min(92, (cardW - 44) / 3);
    const gap = 8;
    const sx = W * 0.5 - (chips.length * cw + (chips.length - 1) * gap) / 2;
    chips.forEach((lbl, idx) => {
      const rx = sx + idx * (cw + gap);
      const ry = cy + 154;
      ctx.fillStyle = idx === 2 ? 'rgba(250, 204, 21, 0.14)' : 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.roundRect(rx, ry, cw, 28, 8);
      ctx.fill();
      ctx.fillStyle = idx === 2 ? '#facc15' : '#e2e8f0';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillText(lbl, rx + cw * 0.5, ry + 18);
    });

    // Primary Play button
    const bw = Math.min(220, cardW - 48);
    const bh = 48;
    const bx = (W - bw) / 2;
    const by = cy + cardH - 68;
    const bgBtn = ctx.createLinearGradient(bx, by, bx, by + bh);
    bgBtn.addColorStop(0, '#fde047');
    bgBtn.addColorStop(1, '#eab308');
    ctx.fillStyle = bgBtn;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();

    ctx.fillStyle = '#040b18';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('▶  PLAY 1 OVER', W * 0.5, by + 30);
    ctx.restore();

    state.startBtnRect = { x: bx, y: by, w: bw, h: bh };
  }

  function drawGameOverOverlay() {
    ctx.fillStyle = 'rgba(2, 8, 20, 0.72)';
    ctx.fillRect(0, 0, W, H);

    const cardW = Math.min(360, W - 32);
    const cardH = Math.min(320, H - 32);
    const cx = (W - cardW) / 2;
    const cy = (H - cardH) / 2;
    const isNewBest = state.runs > 0 && state.runs > state.prevHi;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 19, 38, 0.94)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 22);
    ctx.fill();
    ctx.strokeStyle = isNewBest ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = isNewBest ? '#facc15' : '#38bdf8';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.fillText(isNewBest ? '★ NEW HIGH SCORE ★' : 'INNINGS SUMMARY', W * 0.5, cy + 32);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(`${state.runs}/${state.wickets}`, W * 0.5, cy + 82);

    const sr = state.balls > 0 ? Math.round((state.runs / state.balls) * 100) : 0;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`${state.balls} Balls · Strike Rate ${sr}`, W * 0.5, cy + 106);

    // Mini stat tiles (4s, 6s, Best)
    const stats = [
      { k: 'FOURS', v: String(state.fours), c: '#38bdf8' },
      { k: 'SIXES', v: String(state.sixes), c: '#facc15' },
      { k: 'BEST', v: String(state.hiScore), c: '#4ade80' },
    ];
    const tw = (cardW - 52) / 3;
    stats.forEach((st, i) => {
      const tx = cx + 18 + i * (tw + 8);
      const ty = cy + 124;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, 50, 10);
      ctx.fill();
      ctx.fillStyle = st.c;
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.fillText(st.v, tx + tw * 0.5, ty + 28);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.fillText(st.k, tx + tw * 0.5, ty + 42);
    });

    // Ball-by-ball summary strip
    const pillGap = 28;
    const startPX = W * 0.5 - ((Math.max(1, state.log.length) - 1) * pillGap) / 2;
    state.log.forEach((entry, idx) => {
      const px = startPX + idx * pillGap;
      const py = cy + 204;
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#040b18';
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.txt, px, py + 0.5);
      ctx.textBaseline = 'alphabetic';
    });

    const bw = Math.min(220, cardW - 48);
    const bh = 46;
    const bx = (W - bw) / 2;
    const by = cy + cardH - 64;
    const bgBtn = ctx.createLinearGradient(bx, by, bx, by + bh);
    bgBtn.addColorStop(0, '#fde047');
    bgBtn.addColorStop(1, '#eab308');
    ctx.fillStyle = bgBtn;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#040b18';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('↻  PLAY AGAIN', W * 0.5, by + 29);
    ctx.restore();

    state.replayBtnRect = { x: bx, y: by, w: bw, h: bh };
  }

  function render(time) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * state.shake,
        (Math.random() - 0.5) * state.shake
      );
    }

    drawSkyAndStadium(time);
    drawFielders(time);

    const m = getPitchMetrics();
    drawUmpire(time);
    drawStumps(W * 0.5, m.stumpsTopY + 12, m.compact ? 26 : 32, 6, 0, 0);
    drawBowler(time);
    drawBallAndTrails(time);
    drawBatterAndTargets(time);
    drawStumps(W * 0.5, m.stumpsBotY + 26, m.compact ? 48 : 60, 13, state.bailsFly, state.zingerFlash);
    drawWicketkeeper(time);
    drawDustAndParticles();

    if (state.phase !== 'title') {
      drawBroadcastHUD();
      drawTimingMeter();
      drawCallout();
    }

    if (state.phase === 'title') {
      drawTitleOverlay();
    } else if (state.phase === 'gameover') {
      drawGameOverOverlay();
    }

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000));
    state.lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
