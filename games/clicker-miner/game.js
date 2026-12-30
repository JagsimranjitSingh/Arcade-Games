/**
 * CLICKER MINER · game.js
 * Clean dark neon UI, responsive across mobile portrait, landscape, tablet, and desktop.
 */

/* global Phaser */
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_PALETTE = {
  background: '#070b14',
  playerCore: '#00e5ff',
  fxAccent  : '#f97316',
  interface : '#1e3152',
};

const BOT_TIERS = [
  { id:'nano',    name:'Nano Bot',    baseCost:    10, baseIncome:  0.1, color:'#2dd4bf', r:3.5, orbit:0.185, speed:6.2e-4 },
  { id:'micro',   name:'Micro Bot',   baseCost:    80, baseIncome:  0.5, color:'#38bdf8', r:4.5, orbit:0.23,  speed:5.0e-4 },
  { id:'macro',   name:'Macro Bot',   baseCost:   600, baseIncome:  3.0, color:'#a78bfa', r:5.5, orbit:0.275, speed:4.0e-4 },
  { id:'mega',    name:'Mega Bot',    baseCost:  4000, baseIncome: 15.0, color:'#fb923c', r:6.5, orbit:0.32,  speed:3.1e-4 },
  { id:'ultra',   name:'Ultra Bot',   baseCost: 28000, baseIncome: 80.0, color:'#fb7185', r:7.5, orbit:0.365, speed:2.5e-4 },
  { id:'quantum', name:'Quantum Bot', baseCost:220000, baseIncome:500.0, color:'#facc15', r:9,   orbit:0.41,  speed:2.0e-4 },
];

const MILESTONES = [
  { id:'overclock',   name:'Overclock',   cost:    500, tapMult:2, desc:'2× tap power' },
  { id:'hyperdrive',  name:'Hyperdrive',  cost:   5000, tapMult:2, desc:'2× tap power' },
  { id:'singularity', name:'Singularity', cost:  50000, tapMult:3, desc:'3× tap power' },
  { id:'godmode',     name:'God Mode',    cost: 500000, tapMult:5, desc:'5× tap power' },
];

const UNLOCK_THRESHOLD = 5;
const FONT_MONO = "'JetBrains Mono', 'SFMono-Regular', ui-monospace, 'Courier New', monospace";

// ─────────────────────────────────────────────────────────────────────────────
//  BOOT SCENE
// ─────────────────────────────────────────────────────────────────────────────

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create()       { this.scene.start('Game'); }
}

// ─────────────────────────────────────────────────────────────────────────────
//  GAME SCENE
// ─────────────────────────────────────────────────────────────────────────────

class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init() {
    this.currency      = 0;
    this.totalEarned   = 0;
    this.tapValue      = 1;
    this.tapMultiplier = 1;
    this.passiveIncome = 0;
    this.level         = 1;
    this.levelProgress = 0;
    this.levelTarget   = 1000;
    this.panelOpen     = false;
    this.panelTab      = 'bots';
    this.saveTick      = 0;
    this.breathePhase  = 0;
    this.lastAffordKey = '';
    this.rowRefs       = [];

    this.botCounts = {};
    this.botAngle  = {};
    this.botGfx    = {};
    BOT_TIERS.forEach(t => {
      this.botCounts[t.id] = 0;
      this.botAngle[t.id]  = 0;
      this.botGfx[t.id]    = [];
    });

    this.milestones = {};
    MILESTONES.forEach(m => { this.milestones[m.id] = false; });

    this.audioCtx   = null;
    this.audioReady = false;
    this.isMuted    = false;
    try { this.isMuted = localStorage.getItem('clickerMiner_muted') === '1'; } catch (_) {}
  }

  create() {
    this.W = this.scale.width;
    this.H = this.scale.height;
    this.palette = this.fetchPalette();

    this.buildBackground();
    this.buildCore();
    this.buildUI();
    this.buildBackdrop();
    this.buildPanel();
    this.buildCoreHitArea();

    // Depth ordering
    this.bgRect        .setDepth(0);
    this.gridGfx       .setDepth(1);
    this.orbitGfx      .setDepth(2);
    this.botContainer  .setDepth(3);
    this.coreContainer .setDepth(4);
    this.pulseRingCont .setDepth(5);
    this.coreClickRect .setDepth(8);
    this.fxLayer       .setDepth(10);
    this.floatLayer    .setDepth(11);
    this.topBarGroup   .setDepth(20);
    this.botBarGroup   .setDepth(20);
    this.tapHint       .setDepth(15);
    this.panelBackdrop .setDepth(28);
    this.panel         .setDepth(32);

    this.time.addEvent({ delay: 100,  loop: true, callback: this.onPassiveTick,  callbackScope: this });
    this.time.addEvent({ delay: 2200, loop: true, callback: this.emitPulseRing,  callbackScope: this });
    this.scale.on('resize', this.onResize, this);
    this.input.once('pointerdown', this.initAudio, this);

    this.loadGame();
    this.repositionAll();
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  HELPERS & RESPONSIVE METRICS
  // ─────────────────────────────────────────────────────────────────────────

  fetchPalette() {
    try {
      const p = window.FreshPlay?.getCurrentPalette?.();
      if (p && p.background) {
        // Ensure background stays dark for crisp UI contrast
        const num = this.hex(p.background);
        const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma > 120) return { ...DEFAULT_PALETTE, ...p, background: DEFAULT_PALETTE.background };
        return { ...DEFAULT_PALETTE, ...p };
      }
    } catch (_) {}
    return { ...DEFAULT_PALETTE };
  }

  hex(h) {
    if (typeof h === 'number') return h;
    return parseInt(String(h || '#000000').replace('#', ''), 16);
  }

  get isWideDrawer() {
    return this.W > this.H && this.W >= 720;
  }

  metrics() {
    const short = Math.min(this.W, this.H);
    const isTiny = this.W < 380;
    const isShortLand = this.H < 460 && this.W > this.H;
    return {
      topH  : isShortLand ? 50 : Phaser.Math.Clamp(short * 0.115, 58, 72),
      botH  : isShortLand ? 52 : Phaser.Math.Clamp(short * 0.12, 60, 74),
      cur   : isTiny ? 19 : Phaser.Math.Clamp(short * 0.044, 20, 28),
      sub   : isTiny ? 11 : Phaser.Math.Clamp(short * 0.025, 11, 14),
      btn   : isTiny ? 11 : Phaser.Math.Clamp(short * 0.027, 12, 14),
      sm    : isTiny ? 10 : Phaser.Math.Clamp(short * 0.022, 10, 12),
      padX  : isTiny ? 12 : 18,
    };
  }

  get corePlayW() {
    return (this.panelOpen && this.isWideDrawer) ? (this.W - this.panelW) : this.W;
  }

  get CR() {
    const m = this.metrics();
    const availH = Math.max(120, this.H - m.topH - m.botH);
    const availW = Math.max(140, this.corePlayW);
    return Phaser.Math.Clamp(Math.min(availW, availH) * 0.165, 36, 94);
  }

  get CX() { return this.corePlayW / 2; }
  get CY() {
    const m = this.metrics();
    return m.topH + (this.H - m.topH - m.botH) * 0.48;
  }

  get tapPower() { return Math.max(1, Math.round(this.tapValue * this.tapMultiplier)); }

  botCost(tier) {
    return Math.floor(tier.baseCost * Math.pow(1.15, this.botCounts[tier.id]));
  }

  tierLocked(tier) {
    const i = BOT_TIERS.indexOf(tier);
    return i > 0 && this.botCounts[BOT_TIERS[i - 1].id] < UNLOCK_THRESHOLD;
  }

  hasAffordableUpgrade() {
    for (const t of BOT_TIERS) {
      if (!this.tierLocked(t) && this.currency >= this.botCost(t)) return true;
    }
    for (const ms of MILESTONES) {
      if (!this.milestones[ms.id] && this.currency >= ms.cost) return true;
    }
    return false;
  }

  fmt(n) {
    n = Number(n) || 0;
    if (n >= 1e15) return (n / 1e15).toFixed(2) + 'Qa';
    if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
    if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3)  return (n / 1e3).toFixed(1) + 'K';
    return Math.floor(n).toString();
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  BACKGROUND
  // ─────────────────────────────────────────────────────────────────────────

  buildBackground() {
    this.bgRect  = this.add.rectangle(0, 0, this.W, this.H, this.hex(this.palette.background)).setOrigin(0, 0);
    this.gridGfx = this.add.graphics();
    this.redrawGrid();
  }

  redrawGrid() {
    const g = this.gridGfx;
    const col = this.hex(this.palette.playerCore);
    g.clear();

    // Soft dot matrix
    g.fillStyle(0x94a3b8, 0.08);
    const step = 32;
    for (let x = step / 2; x < this.W; x += step) {
      for (let y = step / 2; y < this.H; y += step) {
        g.fillCircle(x, y, 1.0);
      }
    }

    // Subtle radial focus behind the core
    const cx = this.CX, cy = this.CY;
    const rad = Math.min(this.W, this.H) * 0.52;
    for (let i = 5; i >= 1; i--) {
      g.fillStyle(col, 0.018);
      g.fillCircle(cx, cy, rad * (i / 5));
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  CORE & ORBITS
  // ─────────────────────────────────────────────────────────────────────────

  buildCore() {
    this.orbitGfx     = this.add.graphics();
    this.botContainer = this.add.container(0, 0);

    this.coreContainer = this.add.container(this.CX, this.CY);
    this.glowGfx  = this.add.graphics();
    this.coreGfx  = this.add.graphics();
    this.spineGfx = this.add.graphics();
    this.coreContainer.add([this.glowGfx, this.coreGfx, this.spineGfx]);
    this.redrawCore();

    this.pulseRingCont = this.add.container(this.CX, this.CY);
    this.pulseGfx      = this.add.graphics();
    this.pulseRingCont.add(this.pulseGfx);

    this.fxLayer    = this.add.container(0, 0);
    this.floatLayer = this.add.container(0, 0);

    this.tapHint = this.add.text(this.CX, this.CY + this.CR * 1.48, `TAP CORE  +${this.tapPower}`, {
      fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold', color: '#cbd5e1',
      backgroundColor: 'rgba(12, 20, 36, 0.72)', padding: { x: 10, y: 4 },
    }).setOrigin(0.5, 0.5);
  }

  buildCoreHitArea() {
    this.coreClickRect = this.add
      .rectangle(this.CX, this.CY, this.CR * 2.5, this.CR * 2.5, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    this.coreClickRect.on('pointerdown', this.onTap, this);
  }

  redrawCore() {
    const r   = this.CR;
    const col = this.hex(this.palette.playerCore);

    const gw = this.glowGfx;
    gw.clear();
    for (let i = 6; i > 0; i--) {
      gw.fillStyle(col, 0.028 * (i / 2));
      gw.fillCircle(0, 0, r + i * r * 0.16);
    }

    const cb = this.coreGfx;
    cb.clear();
    cb.fillStyle(0x0a1324, 0.96);
    cb.fillCircle(0, 0, r);
    [[0.96, 0.10], [0.78, 0.15], [0.56, 0.24], [0.34, 0.36], [0.16, 0.72], [0.08, 0.95]]
      .forEach(([sc, al]) => { cb.fillStyle(col, al); cb.fillCircle(0, 0, r * sc); });
    cb.lineStyle(2.2, col, 0.92); cb.strokeCircle(0, 0, r);
    cb.lineStyle(1, col, 0.36);   cb.strokeCircle(0, 0, r * 0.72);
    cb.fillStyle(0xffffff, 0.72); cb.fillCircle(-r * 0.04, -r * 0.04, Math.max(2, r * 0.045));

    const sp = this.spineGfx;
    sp.clear();
    sp.lineStyle(1.4, col, 0.42);
    const hr = r * 0.56;
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2;
      const a1 = ((i + 1) / 6) * Math.PI * 2;
      sp.moveTo(0, 0);
      sp.lineTo(Math.cos(a0) * r * 0.90, Math.sin(a0) * r * 0.90);
      sp.moveTo(Math.cos(a0) * hr, Math.sin(a0) * hr);
      sp.lineTo(Math.cos(a1) * hr, Math.sin(a1) * hr);
    }
    sp.strokePath();
  }

  emitPulseRing() {
    const col = this.hex(this.palette.playerCore);
    this.pulseGfx.clear();
    this.pulseGfx.lineStyle(2, col, 0.55);
    this.pulseGfx.strokeCircle(0, 0, this.CR);
    this.pulseRingCont.setScale(1).setAlpha(0.65);
    this.tweens.add({
      targets: this.pulseRingCont,
      scaleX: 2.15, scaleY: 2.15, alpha: 0,
      duration: 1650, ease: 'Power2',
      onComplete: () => { this.pulseGfx.clear(); this.pulseRingCont.setScale(1).setAlpha(1); },
    });
  }

  orbitRadiusFor(tier) {
    const m = this.metrics();
    const maxR = Math.min(this.corePlayW * 0.44, (this.H - m.topH - m.botH) * 0.44);
    const base = this.CR * 1.25;
    const idx = BOT_TIERS.indexOf(tier);
    const span = Math.max(24, maxR - base);
    return base + (span * (idx + 1)) / BOT_TIERS.length;
  }

  redrawOrbitRings(cx = this.CX, cy = this.CY) {
    const g = this.orbitGfx;
    g.clear();
    BOT_TIERS.forEach(tier => {
      if (this.botCounts[tier.id] < 1) return;
      g.lineStyle(1, this.hex(tier.color), 0.2);
      g.strokeCircle(cx, cy, this.orbitRadiusFor(tier));
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  TOP & BOTTOM HUD BARS (ZERO OVERLAP AT 320px+)
  // ─────────────────────────────────────────────────────────────────────────

  buildUI() {
    const m = this.metrics();

    // ── Top Bar Group ──
    this.topBarGroup = this.add.container(0, 0);
    this.topBar     = this.add.rectangle(0, 0, this.W, m.topH, 0x0b1222, 0.94).setOrigin(0, 0);
    this.topBarEdge = this.add.rectangle(0, m.topH - 1, this.W, 1, this.hex(this.palette.playerCore), 0.32).setOrigin(0, 0);

    // Left: Level + Tap Power
    this.levelTxt = this.add.text(m.padX, m.topH * 0.34, `LVL ${this.level}`, {
      fontFamily: FONT_MONO, fontSize: `${m.sub}px`, fontStyle: 'bold', color: '#e2e8f0',
    }).setOrigin(0, 0.5);

    this.tapStatTxt = this.add.text(m.padX, m.topH * 0.69, `Tap +${this.tapPower}`, {
      fontFamily: FONT_MONO, fontSize: `${m.sm}px`, color: '#94a3b8',
    }).setOrigin(0, 0.5);

    // Center: Credits + Income
    this.currencyTxt = this.add.text(this.W / 2, m.topH * 0.36, '0', {
      fontFamily: FONT_MONO, fontSize: `${m.cur}px`, fontStyle: 'bold', color: this.palette.playerCore, align: 'center',
    }).setOrigin(0.5, 0.5);

    this.incomeTxt = this.add.text(this.W / 2, m.topH * 0.72, '+0.0 / sec', {
      fontFamily: FONT_MONO, fontSize: `${m.sm}px`, color: '#34d399', align: 'center',
    }).setOrigin(0.5, 0.5);

    // Right: Sound Toggle button
    this.muteBtnBg = this.add.rectangle(this.W - m.padX - 28, m.topH / 2, 56, 34, 0x132038, 1)
      .setStrokeStyle(1, 0x2b4166, 1)
      .setInteractive({ useHandCursor: true });
    this.muteBtnTxt = this.add.text(this.W - m.padX - 28, m.topH / 2, this.isMuted ? 'MUTE' : 'SND', {
      fontFamily: FONT_MONO, fontSize: '11px', fontStyle: 'bold', color: this.isMuted ? '#94a3b8' : '#e2e8f0',
    }).setOrigin(0.5, 0.5);
    this.muteBtnBg
      .on('pointerdown', () => this.toggleMute())
      .on('pointerover', () => this.muteBtnBg.setFillStyle(0x1e3152, 1))
      .on('pointerout',  () => this.muteBtnBg.setFillStyle(0x132038, 1));

    this.topBarGroup.add([
      this.topBar, this.topBarEdge,
      this.levelTxt, this.tapStatTxt,
      this.currencyTxt, this.incomeTxt,
      this.muteBtnBg, this.muteBtnTxt,
    ]);

    // ── Bottom Dock Group (strictly non-overlapping Progress + Upgrades) ──
    this.botBarGroup = this.add.container(0, 0);
    this.botBar     = this.add.rectangle(0, this.H - m.botH, this.W, m.botH, 0x0b1222, 0.94).setOrigin(0, 0);
    this.botBarEdge = this.add.rectangle(0, this.H - m.botH, this.W, 1, 0x1e3152, 1).setOrigin(0, 0);

    this.pgLabel = this.add.text(m.padX, this.H - m.botH + 18, 'LEVEL PROGRESS', {
      fontFamily: FONT_MONO, fontSize: `${m.sm}px`, color: '#94a3b8',
    }).setOrigin(0, 0.5);

    this.pgPctTxt = this.add.text(100, this.H - m.botH + 18, '0%', {
      fontFamily: FONT_MONO, fontSize: `${m.sm}px`, fontStyle: 'bold', color: '#e2e8f0',
    }).setOrigin(1, 0.5);

    this.pgBg   = this.add.rectangle(m.padX, this.H - m.botH + 40, 120, 8, 0x1a2944).setOrigin(0, 0.5);
    this.pgFill = this.add.rectangle(m.padX, this.H - m.botH + 40, 2, 8, this.hex(this.palette.playerCore)).setOrigin(0, 0.5);

    // Upgrades button
    this.toggleBg = this.add.rectangle(this.W - m.padX - 64, this.H - m.botH / 2, 128, 40, 0x16243d, 1)
      .setStrokeStyle(1.5, this.hex(this.palette.fxAccent), 0.85)
      .setInteractive({ useHandCursor: true });
    this.toggleTxt = this.add.text(this.W - m.padX - 64, this.H - m.botH / 2, 'UPGRADES', {
      fontFamily: FONT_MONO, fontSize: `${m.btn}px`, fontStyle: 'bold', color: this.palette.fxAccent,
    }).setOrigin(0.5, 0.5);

    // Live indicator dot when an upgrade is affordable
    this.affordDot = this.add.circle(0, 0, 5, 0x34d399, 1)
      .setStrokeStyle(1.5, 0x0b1222, 1)
      .setVisible(false);

    this.toggleBg
      .on('pointerdown', () => this.togglePanel())
      .on('pointerover', () => this.toggleBg.setFillStyle(0x213659, 1))
      .on('pointerout',  () => this.toggleBg.setFillStyle(this.panelOpen ? 0x261a14 : 0x16243d, 1));

    this.botBarGroup.add([
      this.botBar, this.botBarEdge,
      this.pgLabel, this.pgPctTxt, this.pgBg, this.pgFill,
      this.toggleBg, this.toggleTxt, this.affordDot,
    ]);

    this.layoutBars();
  }

  layoutBars() {
    const m = this.metrics();
    const corCol = this.hex(this.palette.playerCore);

    // Top bar
    this.topBar.setSize(this.W, m.topH);
    this.topBarEdge.setPosition(0, m.topH - 1).setSize(this.W, 1).setFillStyle(corCol, 0.32);

    this.levelTxt.setPosition(m.padX, m.topH * 0.34).setFontSize(`${m.sub}px`);
    this.tapStatTxt.setPosition(m.padX, m.topH * 0.70).setFontSize(`${m.sm}px`);

    this.currencyTxt.setPosition(this.W / 2, m.topH * 0.36).setFontSize(`${m.cur}px`);
    this.incomeTxt.setPosition(this.W / 2, m.topH * 0.72).setFontSize(`${m.sm}px`);

    const mbW = this.W < 380 ? 48 : 58;
    const mbH = 34;
    this.muteBtnBg.setPosition(this.W - m.padX - mbW / 2, m.topH / 2).setSize(mbW, mbH);
    this.muteBtnTxt.setPosition(this.W - m.padX - mbW / 2, m.topH / 2);

    // Bottom dock bar
    const botTop = this.H - m.botH;
    this.botBar.setPosition(0, botTop).setSize(this.W, m.botH);
    this.botBarEdge.setPosition(0, botTop).setSize(this.W, 1);

    const btnW = Phaser.Math.Clamp(this.W * 0.34, 112, 158);
    const btnH = Phaser.Math.Clamp(m.botH - 20, 38, 44);
    const btnX = this.W - m.padX - btnW / 2;
    const btnY = botTop + m.botH / 2;

    this.toggleBg.setPosition(btnX, btnY).setSize(btnW, btnH);
    this.toggleTxt.setPosition(btnX, btnY).setFontSize(`${m.btn}px`);
    this.affordDot.setPosition(btnX + btnW / 2 - 4, btnY - btnH / 2 + 4);

    // Progress bar strictly occupies left region with guaranteed 16px gap before button
    const barGap = 16;
    const barW = Math.max(80, this.W - m.padX - btnW - barGap - m.padX);
    const barX = m.padX;
    const labelY = botTop + m.botH * 0.33;
    const trackY = botTop + m.botH * 0.68;

    this.pgLabel.setPosition(barX, labelY).setFontSize(`${m.sm}px`);
    this.pgLabel.setText(barW < 150 ? 'PROGRESS' : 'LEVEL PROGRESS');
    this.pgPctTxt.setPosition(barX + barW, labelY).setFontSize(`${m.sm}px`);
    this.pgBg.setPosition(barX, trackY).setSize(barW, 8);
    this.pgFill.setPosition(barX, trackY).setSize(Math.max(2, barW * this.levelPct()), 8);
  }

  levelPct() {
    return Phaser.Math.Clamp(this.levelProgress / Math.max(1, this.levelTarget), 0, 1);
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    try { localStorage.setItem('clickerMiner_muted', this.isMuted ? '1' : '0'); } catch (_) {}
    this.muteBtnTxt.setText(this.isMuted ? 'MUTE' : 'SND');
    this.muteBtnTxt.setColor(this.isMuted ? '#94a3b8' : '#e2e8f0');
  }

  refreshHUD() {
    this.currencyTxt.setText(`${this.fmt(Math.floor(this.currency))} c`);
    this.incomeTxt.setText(`+${this.fmt(this.passiveIncome)} / sec`);
    this.levelTxt.setText(`LVL ${this.level}`);
    this.tapStatTxt.setText(`Tap +${this.tapPower}`);
    this.tapHint.setText(`TAP CORE  +${this.tapPower}`);

    const pct = this.levelPct();
    this.pgFill.setSize(Math.max(2, this.pgBg.width * pct), 8);
    this.pgPctTxt.setText(`${Math.floor(pct * 100)}%`);

    if (this.panelHdrBal) {
      this.panelHdrBal.setText(`${this.fmt(Math.floor(this.currency))} c`);
    }

    const canAffordAny = this.hasAffordableUpgrade();
    this.affordDot.setVisible(canAffordAny && !this.panelOpen);

    // Refresh panel affordability cleanly when panel is open and state changes
    if (this.panelOpen) {
      const key = `${this.panelTab}:${BOT_TIERS.map(t => (this.tierLocked(t) ? 'L' : this.currency >= this.botCost(t) ? 'Y' : 'N')).join('')}:${MILESTONES.map(ms => (this.milestones[ms.id] ? 'D' : this.currency >= ms.cost ? 'Y' : 'N')).join('')}`;
      if (key !== this.lastAffordKey) {
        this.lastAffordKey = key;
        this.rebuildPanelItems();
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  BACKDROP & UPGRADE DRAWER / SHEET
  // ─────────────────────────────────────────────────────────────────────────

  buildBackdrop() {
    this.panelBackdrop = this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x04070e, 0.55)
      .setVisible(false)
      .setInteractive();
    this.panelBackdrop.on('pointerdown', () => {
      if (this.panelOpen) this.togglePanel();
    });
  }

  calcPanelGeometry() {
    const landscape = this.isWideDrawer;
    this.panelW  = landscape ? Phaser.Math.Clamp(this.W * 0.36, 300, 360) : this.W;
    this.panelH  = landscape ? this.H : Math.min(this.H * 0.66, 480);
    this.openX   = landscape ? this.W - this.panelW / 2 : this.W / 2;
    this.openY   = landscape ? this.H / 2               : this.H - this.panelH / 2;
    this.closedX = landscape ? this.W + this.panelW / 2 : this.W / 2;
    this.closedY = landscape ? this.H / 2               : this.H + this.panelH / 2;
  }

  panelHeaderH() { return Math.max(48, Math.min(58, this.panelH * 0.11)); }

  buildPanel() {
    this.calcPanelGeometry();
    this.panel = this.add.container(this.closedX, this.closedY);

    this.panelBg = this.add.rectangle(0, 0, this.panelW, this.panelH, 0x0b1222, 0.98)
      .setStrokeStyle(1.5, this.hex(this.palette.playerCore), 0.45);
    this.panel.add(this.panelBg);

    const hH = this.panelHeaderH();
    this.panelHdrBg = this.add.rectangle(0, -this.panelH / 2 + hH / 2, this.panelW, hH, 0x101c33, 1);
    this.panelHdrTxt = this.add.text(-this.panelW / 2 + 16, -this.panelH / 2 + hH / 2, 'MINING SHOP', {
      fontFamily: FONT_MONO, fontSize: '14px', fontStyle: 'bold', color: this.palette.playerCore,
    }).setOrigin(0, 0.5);

    this.panelHdrBal = this.add.text(this.panelW / 2 - 58, -this.panelH / 2 + hH / 2, '0 c', {
      fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold', color: '#34d399',
    }).setOrigin(1, 0.5);

    this.panelCloseBg = this.add.rectangle(this.panelW / 2 - 26, -this.panelH / 2 + hH / 2, 36, 36, 0x192844, 1)
      .setStrokeStyle(1, 0x334155, 1)
      .setInteractive({ useHandCursor: true });
    this.panelCloseBtn = this.add.text(this.panelW / 2 - 26, -this.panelH / 2 + hH / 2, '✕', {
      fontFamily: FONT_MONO, fontSize: '14px', fontStyle: 'bold', color: '#e2e8f0',
    }).setOrigin(0.5, 0.5);
    this.panelCloseBg
      .on('pointerdown', () => this.togglePanel())
      .on('pointerover', () => this.panelCloseBg.setFillStyle(0x283e63, 1))
      .on('pointerout',  () => this.panelCloseBg.setFillStyle(0x192844, 1));

    this.panel.add([this.panelHdrBg, this.panelHdrTxt, this.panelHdrBal, this.panelCloseBg, this.panelCloseBtn]);

    this.buildPanelTabs();

    this.panelItemsCont = this.add.container(0, 0);
    this.panel.add(this.panelItemsCont);
    this.rebuildPanelItems();
  }

  buildPanelTabs() {
    const hH   = this.panelHeaderH();
    const tabY = -this.panelH / 2 + hH + 26;
    const half = (this.panelW - 28) / 2;
    const aBot = this.panelTab === 'bots';

    this.tabBotBg = this.add.rectangle(-half / 2 - 4, tabY, half, 34,
      aBot ? 0x0f2d47 : 0x0c1424)
      .setStrokeStyle(1.5, this.hex(this.palette.playerCore), aBot ? 0.85 : 0.25)
      .setInteractive({ useHandCursor: true });
    this.tabBotTxt = this.add.text(-half / 2 - 4, tabY, 'BOTS', {
      fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold',
      color: aBot ? this.palette.playerCore : '#94a3b8',
    }).setOrigin(0.5, 0.5);

    this.tabMsBg = this.add.rectangle(half / 2 + 4, tabY, half, 34,
      !aBot ? 0x291a10 : 0x0c1424)
      .setStrokeStyle(1.5, this.hex(this.palette.fxAccent), !aBot ? 0.85 : 0.25)
      .setInteractive({ useHandCursor: true });
    this.tabMsTxt = this.add.text(half / 2 + 4, tabY, 'TAP BOOSTS', {
      fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold',
      color: !aBot ? this.palette.fxAccent : '#94a3b8',
    }).setOrigin(0.5, 0.5);

    this.tabBotBg
      .on('pointerdown', () => { this.panelTab = 'bots'; this.lastAffordKey = ''; this.refreshPanelTabs(); this.rebuildPanelItems(); })
      .on('pointerover', () => { if (this.panelTab !== 'bots') this.tabBotBg.setFillStyle(0x132238); })
      .on('pointerout',  () => { if (this.panelTab !== 'bots') this.tabBotBg.setFillStyle(0x0c1424); });

    this.tabMsBg
      .on('pointerdown', () => { this.panelTab = 'milestones'; this.lastAffordKey = ''; this.refreshPanelTabs(); this.rebuildPanelItems(); })
      .on('pointerover', () => { if (this.panelTab !== 'milestones') this.tabMsBg.setFillStyle(0x201816); })
      .on('pointerout',  () => { if (this.panelTab !== 'milestones') this.tabMsBg.setFillStyle(0x0c1424); });

    this.panel.add([this.tabBotBg, this.tabBotTxt, this.tabMsBg, this.tabMsTxt]);
  }

  refreshPanelTabs() {
    const aBot = this.panelTab === 'bots';
    this.tabBotBg.setFillStyle(aBot ? 0x0f2d47 : 0x0c1424)
      .setStrokeStyle(1.5, this.hex(this.palette.playerCore), aBot ? 0.85 : 0.25);
    this.tabBotTxt.setColor(aBot ? this.palette.playerCore : '#94a3b8');

    this.tabMsBg.setFillStyle(!aBot ? 0x291a10 : 0x0c1424)
      .setStrokeStyle(1.5, this.hex(this.palette.fxAccent), !aBot ? 0.85 : 0.25);
    this.tabMsTxt.setColor(!aBot ? this.palette.fxAccent : '#94a3b8');
  }

  repositionPanelTabs() {
    const hH   = this.panelHeaderH();
    const tabY = -this.panelH / 2 + hH + 26;
    const half = (this.panelW - 28) / 2;
    this.tabBotBg.setPosition(-half / 2 - 4, tabY).setSize(half, 34);
    this.tabBotTxt.setPosition(-half / 2 - 4, tabY);
    this.tabMsBg.setPosition(half / 2 + 4, tabY).setSize(half, 34);
    this.tabMsTxt.setPosition(half / 2 + 4, tabY);
  }

  rebuildPanelItems() {
    this.panelItemsCont.removeAll(true);
    const hH    = this.panelHeaderH();
    const pw    = this.panelW - 20;
    const topY  = -this.panelH / 2 + hH + 54;
    const avail = (this.panelH / 2 - 12) - topY;
    const gap   = 7;

    if (this.panelTab === 'bots') {
      const iH = Phaser.Math.Clamp((avail - gap * (BOT_TIERS.length - 1)) / BOT_TIERS.length, 44, 68);
      let y = topY + iH / 2;
      BOT_TIERS.forEach(tier => {
        this.addBotItem(tier, y, pw, iH);
        y += iH + gap;
      });
    } else {
      const iH = Phaser.Math.Clamp((avail - gap * (MILESTONES.length - 1)) / MILESTONES.length, 52, 78);
      let y = topY + iH / 2;
      MILESTONES.forEach(ms => {
        this.addMilestoneItem(ms, y, pw, iH);
        y += iH + gap;
      });
    }
  }

  addBotItem(tier, y, pw, iH) {
    const locked = this.tierLocked(tier);
    const count  = this.botCounts[tier.id];
    const cost   = this.botCost(tier);
    const canBuy = !locked && this.currency >= cost;
    const accent = this.hex(tier.color);
    const bgFill = locked ? 0x080e1a : canBuy ? 0x112036 : 0x0e1729;

    const bg = this.add.rectangle(0, y, pw, iH, bgFill, 1)
      .setStrokeStyle(1.2, locked ? 0x1e2d45 : canBuy ? accent : 0x263855, locked ? 0.6 : canBuy ? 0.85 : 0.75);
    this.panelItemsCont.add(bg);

    // Left badge circle (high-contrast dark text on bright accent)
    const badgeR = Math.min(18, iH * 0.31);
    const badgeX = -pw / 2 + badgeR + 12;
    const badge = this.add.circle(badgeX, y, badgeR, locked ? 0x19253a : accent, locked ? 0.85 : 0.95);
    const badgeTxt = this.add.text(badgeX, y, locked ? '—' : `${count}`, {
      fontFamily: FONT_MONO,
      fontSize: `${Math.max(11, Math.round(badgeR * 0.72))}px`,
      fontStyle: 'bold',
      color: locked ? '#64748b' : '#050a14',
    }).setOrigin(0.5, 0.5);
    this.panelItemsCont.add([badge, badgeTxt]);

    const leftX = badgeX + badgeR + 12;
    const nameTxt = this.add.text(leftX, y - iH * 0.18, tier.name, {
      fontFamily: FONT_MONO, fontSize: '13px', fontStyle: 'bold',
      color: locked ? '#94a3b8' : '#f1f5f9',
    }).setOrigin(0, 0.5);

    const prevName = BOT_TIERS[BOT_TIERS.indexOf(tier) - 1]?.name ?? 'previous';
    const sub = locked ? `Need ${UNLOCK_THRESHOLD}× ${prevName}` : `+${tier.baseIncome}/s each`;
    const subTxt = this.add.text(leftX, y + iH * 0.21, sub, {
      fontFamily: FONT_MONO, fontSize: '11px',
      color: locked ? '#64748b' : '#94a3b8',
    }).setOrigin(0, 0.5);
    this.panelItemsCont.add([nameTxt, subTxt]);

    if (!locked) {
      const pillW = 84, pillH = Math.min(34, iH - 12);
      const pillX = pw / 2 - pillW / 2 - 10;
      const pillBg = this.add.rectangle(pillX, y, pillW, pillH, canBuy ? 0x12332a : 0x1a1520, 1)
        .setStrokeStyle(1.2, canBuy ? 0x34d399 : 0x4b2a34, 1);
      const pillTxt = this.add.text(pillX, y, `${this.fmt(cost)} c`, {
        fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold',
        color: canBuy ? '#4ade80' : '#f87171',
      }).setOrigin(0.5, 0.5);
      this.panelItemsCont.add([pillBg, pillTxt]);

      bg.setInteractive({ useHandCursor: canBuy })
        .on('pointerdown', () => this.purchaseBot(tier))
        .on('pointerover', () => { if (canBuy) bg.setFillStyle(0x182f4d, 1); })
        .on('pointerout',  () => bg.setFillStyle(bgFill, 1));
    }
  }

  addMilestoneItem(ms, y, pw, iH) {
    const done   = this.milestones[ms.id];
    const canBuy = !done && this.currency >= ms.cost;
    const bgFill = done ? 0x0b1f16 : canBuy ? 0x1e1912 : 0x0e1729;
    const accent = this.hex(this.palette.fxAccent);

    const bg = this.add.rectangle(0, y, pw, iH, bgFill, 1)
      .setStrokeStyle(1.2, done ? 0x22c55e : canBuy ? accent : 0x263855, done ? 0.7 : 0.85);
    this.panelItemsCont.add(bg);

    const nameTxt = this.add.text(-pw / 2 + 14, y - iH * 0.18, ms.name, {
      fontFamily: FONT_MONO, fontSize: '13.5px', fontStyle: 'bold',
      color: done ? '#4ade80' : '#f1f5f9',
    }).setOrigin(0, 0.5);
    const subTxt = this.add.text(-pw / 2 + 14, y + iH * 0.21, done ? 'Owned · Active' : ms.desc, {
      fontFamily: FONT_MONO, fontSize: '11px',
      color: done ? '#86efac' : '#94a3b8',
    }).setOrigin(0, 0.5);
    this.panelItemsCont.add([nameTxt, subTxt]);

    if (!done) {
      const pillW = 88, pillH = Math.min(36, iH - 14);
      const pillX = pw / 2 - pillW / 2 - 10;
      const pillBg = this.add.rectangle(pillX, y, pillW, pillH, canBuy ? 0x12332a : 0x1a1520, 1)
        .setStrokeStyle(1.2, canBuy ? 0x34d399 : 0x4b2a34, 1);
      const pillTxt = this.add.text(pillX, y, `${this.fmt(ms.cost)} c`, {
        fontFamily: FONT_MONO, fontSize: '12px', fontStyle: 'bold',
        color: canBuy ? '#4ade80' : '#f87171',
      }).setOrigin(0.5, 0.5);
      this.panelItemsCont.add([pillBg, pillTxt]);

      bg.setInteractive({ useHandCursor: canBuy })
        .on('pointerdown', () => this.purchaseMilestone(ms))
        .on('pointerover', () => { if (canBuy) bg.setFillStyle(0x2d2417, 1); })
        .on('pointerout',  () => bg.setFillStyle(bgFill, 1));
    }
  }

  togglePanel() {
    this.panelOpen = !this.panelOpen;
    this.lastAffordKey = '';
    if (this.panelOpen) this.rebuildPanelItems();

    this.tweens.add({
      targets : this.panel,
      x       : this.panelOpen ? this.openX  : this.closedX,
      y       : this.panelOpen ? this.openY  : this.closedY,
      duration: 240,
      ease    : 'Power3.Out',
    });

    this.toggleTxt.setText(this.panelOpen ? 'CLOSE' : 'UPGRADES');
    this.toggleBg.setFillStyle(this.panelOpen ? 0x261a14 : 0x16243d, 1);
    this.affordDot.setVisible(!this.panelOpen && this.hasAffordableUpgrade());

    // On wide desktop/landscape keep core visible & clickable beside the drawer;
    // on narrow/portrait show backdrop dimmer to close easily with one tap.
    if (this.isWideDrawer) {
      this.panelBackdrop.setVisible(false);
      this.coreClickRect.setActive(true).setVisible(true);
      this.tweens.add({
        targets: [this.coreContainer, this.pulseRingCont, this.coreClickRect],
        x: this.CX,
        duration: 240,
        ease: 'Power3.Out',
      });
      this.tweens.add({
        targets: this.tapHint,
        x: this.CX,
        duration: 240,
        ease: 'Power3.Out',
      });
      this.redrawGrid();
      this.redrawOrbitRings();
    } else {
      this.panelBackdrop.setVisible(this.panelOpen);
      this.coreClickRect.setActive(!this.panelOpen).setVisible(!this.panelOpen);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  CORE TAP
  // ─────────────────────────────────────────────────────────────────────────

  onTap(ptr) {
    if (this.panelOpen && !this.isWideDrawer) return;
    const dx = ptr.x - this.coreContainer.x;
    const dy = ptr.y - this.coreContainer.y;
    if (Math.hypot(dx, dy) > this.CR * 1.32) return;

    const power = this.tapPower;
    this.currency      += power;
    this.totalEarned   += power;
    this.levelProgress += power;

    this.checkLevelUp();
    this.refreshHUD();
    this.pulseCore();
    this.spawnParticles(ptr.x, ptr.y);
    this.spawnFloat(ptr.x, ptr.y, power);
    this.playTick();
  }

  pulseCore() {
    this.tweens.killTweensOf(this.coreContainer);
    this.tweens.add({
      targets: this.coreContainer,
      scaleX: 0.90, scaleY: 0.90,
      duration: 55, yoyo: true, ease: 'Power2',
    });
  }

  spawnParticles(px, py) {
    const col  = this.hex(this.palette.fxAccent);
    const col2 = this.hex(this.palette.playerCore);
    for (let i = 0; i < 8; i++) {
      const a  = (i / 8) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.35, 0.35);
      const d  = Phaser.Math.FloatBetween(38, 108);
      const sz = Phaser.Math.FloatBetween(2, 4.4);
      const dot = this.add.circle(px, py, sz, i % 2 === 0 ? col2 : col, 0.9);
      this.fxLayer.add(dot);
      this.tweens.add({
        targets: dot,
        x: px + Math.cos(a) * d, y: py + Math.sin(a) * d,
        alpha: 0, scaleX: 0.1, scaleY: 0.1,
        duration: Phaser.Math.Between(300, 560), ease: 'Power2',
        onComplete: () => dot.destroy(),
      });
    }
  }

  spawnFloat(px, py, val) {
    const txt = this.add.text(
      px + Phaser.Math.FloatBetween(-16, 16), py - 14,
      `+${this.fmt(val)}`,
      {
        fontFamily: FONT_MONO,
        fontSize: `${Math.max(14, this.metrics().cur * 0.62)}px`,
        fontStyle: 'bold',
        color: this.palette.playerCore,
        stroke: '#04070e',
        strokeThickness: 3,
      }
    ).setOrigin(0.5, 1).setDepth(12);
    this.floatLayer.add(txt);
    this.tweens.add({
      targets: txt,
      y: txt.y - Phaser.Math.Clamp(this.H * 0.09, 44, 72),
      alpha: 0, duration: 780, ease: 'Power2',
      onComplete: () => txt.destroy(),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  PURCHASING
  // ─────────────────────────────────────────────────────────────────────────

  purchaseBot(tier) {
    const cost = this.botCost(tier);
    if (this.currency < cost || this.tierLocked(tier)) return;
    this.currency -= cost;
    this.botCounts[tier.id]++;
    this.recalcIncome();
    this.spawnBotGraphic(tier);
    this.redrawOrbitRings();
    this.lastAffordKey = '';
    this.rebuildPanelItems();
    this.refreshHUD();
    this.playBuy();
    this.flashBuy();
    this.saveGame();
  }

  purchaseMilestone(ms) {
    if (this.currency < ms.cost || this.milestones[ms.id]) return;
    this.currency -= ms.cost;
    this.milestones[ms.id] = true;
    this.tapMultiplier    *= ms.tapMult;
    this.lastAffordKey = '';
    this.rebuildPanelItems();
    this.refreshHUD();
    this.playBuy();
    this.flashBuy();
    this.triggerLevelComplete(`${ms.name.toUpperCase()} UNLOCKED`);
    this.saveGame();
  }

  recalcIncome() {
    this.passiveIncome = BOT_TIERS.reduce((s, t) => s + t.baseIncome * this.botCounts[t.id], 0);
  }

  flashBuy() {
    const f = this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x34d399, 0.06).setDepth(50);
    this.tweens.add({ targets: f, alpha: 0, duration: 300, onComplete: () => f.destroy() });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  BOTS
  // ─────────────────────────────────────────────────────────────────────────

  spawnBotGraphic(tier) {
    const g   = this.add.graphics();
    const col = this.hex(tier.color);
    g.fillStyle(col, 0.22);    g.fillCircle(0, 0, tier.r * 2.2);
    g.fillStyle(col, 0.96);    g.fillCircle(0, 0, tier.r);
    g.fillStyle(0xffffff, 0.45); g.fillCircle(-tier.r * 0.28, -tier.r * 0.28, tier.r * 0.34);
    g.setDepth(3);
    this.botContainer.add(g);
    this.botGfx[tier.id].push(g);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  PASSIVE TICK & LEVELING
  // ─────────────────────────────────────────────────────────────────────────

  onPassiveTick() {
    const earn = this.passiveIncome / 10;
    if (earn > 0) {
      this.currency      += earn;
      this.totalEarned   += earn;
      this.levelProgress += earn;
      this.checkLevelUp();
      this.refreshHUD();
    }
    if (++this.saveTick >= 50) { this.saveTick = 0; this.saveGame(); }
  }

  checkLevelUp() {
    while (this.levelProgress >= this.levelTarget) {
      this.levelProgress -= this.levelTarget;
      this.levelTarget   *= 2.8;
      this.level++;
      this.tapValue += 0.5;
      if (this.level % 5 === 0) {
        this.palette = this.fetchPalette();
        this.applyPaletteRefresh();
      }
      this.showBanner(`LEVEL ${this.level}`);
    }
  }

  triggerLevelComplete(msg = 'MILESTONE UNLOCKED') {
    try {
      if (window.FreshPlay?.levelComplete) {
        window.FreshPlay.levelComplete(() => {
          this.palette = this.fetchPalette();
          this.applyPaletteRefresh();
          this.showBanner(msg);
        });
        return;
      }
    } catch (_) {}
    this.showBanner(msg);
  }

  applyPaletteRefresh() {
    this.bgRect.setFillStyle(this.hex(this.palette.background));
    this.redrawCore();
    this.redrawGrid();
    this.redrawOrbitRings();
    this.layoutBars();
    const corCol = this.hex(this.palette.playerCore);
    const accCol = this.hex(this.palette.fxAccent);
    this.currencyTxt.setColor(this.palette.playerCore);
    this.pgFill.setFillStyle(corCol);
    this.panelBg.setStrokeStyle(1.5, corCol, 0.45);
    this.panelHdrTxt.setColor(this.palette.playerCore);
    this.toggleBg.setStrokeStyle(1.5, accCol, 0.85);
    this.toggleTxt.setColor(this.palette.fxAccent);
    this.refreshPanelTabs();
    this.lastAffordKey = '';
    this.rebuildPanelItems();
  }

  showBanner(msg) {
    const b = this.add.text(this.CX, this.CY - this.CR * 1.4, msg, {
      fontFamily: FONT_MONO,
      fontSize: `${Math.max(18, this.metrics().cur)}px`,
      fontStyle: 'bold',
      color: this.palette.fxAccent,
      stroke: '#04070e',
      strokeThickness: 4,
    }).setOrigin(0.5, 0.5).setAlpha(0).setDepth(200);
    this.tweens.add({
      targets: b, alpha: 1, scaleX: 1.08, scaleY: 1.08, duration: 220,
      onComplete: () => this.tweens.add({
        targets: b, alpha: 0, y: b.y - 44, duration: 950, delay: 550,
        onComplete: () => b.destroy(),
      }),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  SAVE / LOAD
  // ─────────────────────────────────────────────────────────────────────────

  saveGame() {
    try {
      localStorage.setItem('clickerMiner_save', JSON.stringify({
        v: 1,
        currency: this.currency,
        totalEarned: this.totalEarned,
        tapValue: this.tapValue,
        tapMultiplier: this.tapMultiplier,
        level: this.level,
        levelProgress: this.levelProgress,
        levelTarget: this.levelTarget,
        botCounts: { ...this.botCounts },
        milestones: { ...this.milestones },
        savedAt: Date.now(),
      }));
    } catch (_) {}
  }

  loadGame() {
    try {
      const raw = localStorage.getItem('clickerMiner_save');
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return;

      this.currency      = d.currency      ?? 0;
      this.totalEarned   = d.totalEarned   ?? 0;
      this.tapValue      = d.tapValue      ?? 1;
      this.tapMultiplier = d.tapMultiplier ?? 1;
      this.level         = d.level         ?? 1;
      this.levelProgress = d.levelProgress ?? 0;
      this.levelTarget   = d.levelTarget   ?? 1000;

      if (d.milestones) {
        Object.keys(d.milestones).forEach(id => {
          if (id in this.milestones) this.milestones[id] = d.milestones[id];
        });
      }
      if (d.botCounts) {
        Object.keys(d.botCounts).forEach(id => {
          const n = d.botCounts[id] || 0;
          const tier = BOT_TIERS.find(t => t.id === id);
          if (!tier || n === 0) return;
          this.botCounts[id] = n;
          for (let i = 0; i < n; i++) this.spawnBotGraphic(tier);
        });
      }

      this.recalcIncome();
      this.redrawOrbitRings();

      const offlineSec = Math.min((Date.now() - (d.savedAt ?? Date.now())) / 1000, 4 * 3600);
      if (offlineSec > 10 && this.passiveIncome > 0) {
        const earned = this.passiveIncome * offlineSec;
        this.currency += earned;
        this.totalEarned += earned;
        this.levelProgress += earned;
        this.checkLevelUp();
        this.time.delayedCall(600, () => {
          const mins = Math.round(offlineSec / 60);
          this.showBanner(`+${this.fmt(earned)} away (${mins >= 60 ? (mins / 60).toFixed(1) + 'h' : mins + 'm'})`);
        });
      }

      this.lastAffordKey = '';
      this.rebuildPanelItems();
      this.refreshHUD();
    } catch (_) {}
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  AUDIO
  // ─────────────────────────────────────────────────────────────────────────

  initAudio() {
    if (this.audioReady) return;
    try {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      this.audioReady = true;
    } catch (_) {}
  }

  playTick() {
    if (this.isMuted || !this.audioReady || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      const base = 360 + Math.min(this.tapMultiplier * 48, 260);
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.9, t + 0.065);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.start(t); osc.stop(t + 0.12);
    } catch (_) {}
  }

  playBuy() {
    if (this.isMuted || !this.audioReady || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + idx * 0.06);
        gain.gain.setValueAtTime(0.09, t + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.14);
        osc.start(t + idx * 0.06);
        osc.stop(t + idx * 0.06 + 0.15);
      });
    } catch (_) {}
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  RESIZE
  // ─────────────────────────────────────────────────────────────────────────

  onResize(gameSize) {
    this.W = gameSize.width;
    this.H = gameSize.height;
    this.repositionAll();
  }

  repositionAll() {
    this.bgRect.setSize(this.W, this.H);
    this.layoutBars();
    this.calcPanelGeometry();

    this.panel.setPosition(this.panelOpen ? this.openX : this.closedX, this.panelOpen ? this.openY : this.closedY);
    this.panelBg.setSize(this.panelW, this.panelH);
    this.panelBackdrop.setPosition(this.W / 2, this.H / 2).setSize(this.W, this.H);
    this.panelBackdrop.setVisible(this.panelOpen && !this.isWideDrawer);

    const hH = this.panelHeaderH();
    this.panelHdrBg.setPosition(0, -this.panelH / 2 + hH / 2).setSize(this.panelW, hH);
    this.panelHdrTxt.setPosition(-this.panelW / 2 + 16, -this.panelH / 2 + hH / 2);
    this.panelHdrBal.setPosition(this.panelW / 2 - 58, -this.panelH / 2 + hH / 2);
    this.panelCloseBg.setPosition(this.panelW / 2 - 26, -this.panelH / 2 + hH / 2);
    this.panelCloseBtn.setPosition(this.panelW / 2 - 26, -this.panelH / 2 + hH / 2);
    this.repositionPanelTabs();
    this.lastAffordKey = '';
    this.rebuildPanelItems();

    const cx = this.CX, cy = this.CY, cr = this.CR;
    this.redrawGrid();
    this.coreContainer.setPosition(cx, cy);
    this.pulseRingCont.setPosition(cx, cy);
    this.redrawCore();
    this.redrawOrbitRings();
    this.coreClickRect.setPosition(cx, cy).setSize(cr * 2.5, cr * 2.5);
    this.coreClickRect.setActive(!this.panelOpen || this.isWideDrawer).setVisible(!this.panelOpen || this.isWideDrawer);
    this.tapHint.setPosition(cx, cy + cr * 1.48);

    this.refreshHUD();
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  UPDATE LOOP
  // ─────────────────────────────────────────────────────────────────────────

  update(_, delta) {
    delta = Math.min(delta || 16.6, 33.3);
    this.spineGfx.angle += delta * 0.015;
    this.breathePhase += delta * 0.0024;
    const breath = 1 + Math.sin(this.breathePhase) * 0.03;
    this.glowGfx.setScale(breath);

    const cx = this.coreContainer.x;
    const cy = this.coreContainer.y;

    BOT_TIERS.forEach(tier => {
      const bots = this.botGfx[tier.id];
      if (!bots.length) return;
      this.botAngle[tier.id] += tier.speed * delta;
      const shared = this.botAngle[tier.id];
      const or     = this.orbitRadiusFor(tier);
      const spread = (Math.PI * 2) / bots.length;
      bots.forEach((g, i) => {
        const a = shared + i * spread;
        g.x = cx + Math.cos(a) * or;
        g.y = cy + Math.sin(a) * or;
      });
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  PHASER CONFIG
// ─────────────────────────────────────────────────────────────────────────────

const _phaserConfig = {
  type           : Phaser.AUTO,
  backgroundColor: '#070b14',
  parent         : 'game-container',
  scale          : {
    mode      : Phaser.Scale.RESIZE,
    width     : window.innerWidth,
    height    : window.innerHeight,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 4,
  },
  scene: [BootScene, GameScene],
  fps: { target: 60, forceSetTimeOut: true, smoothStep: true },
};

window._clickerMinerGame = new Phaser.Game(_phaserConfig);
