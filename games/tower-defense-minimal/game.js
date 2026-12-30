// ============================================================
//  TOWER DEFENSE MINIMAL
// ============================================================

(() => {
	"use strict";

	//  PALETTE DEFAULTS
	const DEFAULT_PALETTE = {
		background: "#0a0e1a",
		playerCore: "#00e5ff",
		hostile: "#ff3b6b",
		fxAccent: "#facc15",
		interface: "#1e3152",
		success: "#34d399",
	};

	function getPalette() {
		try {
			const p = window.FreshPlay?.getCurrentPalette?.();
			if (p && typeof p === "object") {
				return { ...DEFAULT_PALETTE, ...p };
			}
			return { ...DEFAULT_PALETTE };
		} catch (_) {
			return { ...DEFAULT_PALETTE };
		}
	}

	function hex(str) {
		return parseInt(String(str || "#000000").replace("#", ""), 16);
	}

	//  GRID & PATH CONSTANTS
	const CELL = 48;
	const COLS = 18;
	const ROWS = 13;
	const W = COLS * CELL; // 864
	const H = ROWS * CELL; // 624
	const HUD_H = 44;

	const PATH_WAYPOINTS = [
		{ col: 0, row: 2 },
		{ col: 4, row: 2 },
		{ col: 4, row: 6 },
		{ col: 8, row: 6 },
		{ col: 8, row: 2 },
		{ col: 12, row: 2 },
		{ col: 12, row: 10 },
		{ col: 16, row: 10 },
		{ col: 16, row: 6 },
		{ col: 17, row: 6 },
	];

	function wpPx(wp) {
		return { x: wp.col * CELL + CELL / 2, y: wp.row * CELL + CELL / 2 };
	}

	function buildPathSet() {
		const s = new Set();
		for (let i = 0; i < PATH_WAYPOINTS.length - 1; i++) {
			const a = PATH_WAYPOINTS[i], b = PATH_WAYPOINTS[i + 1];
			if (a.col === b.col) {
				const minR = Math.min(a.row, b.row), maxR = Math.max(a.row, b.row);
				for (let r = minR; r <= maxR; r++) s.add(`${a.col},${r}`);
			} else {
				const minC = Math.min(a.col, b.col), maxC = Math.max(a.col, b.col);
				for (let c = minC; c <= maxC; c++) s.add(`${c},${a.row}`);
			}
		}
		return s;
	}
	const PATH_SET = buildPathSet();

	//  AUDIO SYNTHESIS (Web Audio API)
	let audioCtx = null;
	let isAudioMuted = false;
	try {
		isAudioMuted = localStorage.getItem("tdm_muted") === "1";
	} catch (_) {}

	function getAudioCtx() {
		if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
		return audioCtx;
	}

	function playLaser() {
		if (isAudioMuted) return;
		try {
			const ctx = getAudioCtx();
			if (ctx.state === "suspended") ctx.resume();
			const o = ctx.createOscillator();
			const g = ctx.createGain();
			o.connect(g); g.connect(ctx.destination);
			o.type = "triangle";
			o.frequency.setValueAtTime(980, ctx.currentTime);
			o.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.065);
			g.gain.setValueAtTime(0.08, ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.075);
			o.start(ctx.currentTime);
			o.stop(ctx.currentTime + 0.08);
		} catch (_) {}
	}

	function playExplosion() {
		if (isAudioMuted) return;
		try {
			const ctx = getAudioCtx();
			if (ctx.state === "suspended") ctx.resume();
			const len = Math.floor(ctx.sampleRate * 0.16);
			const buf = ctx.createBuffer(1, len, ctx.sampleRate);
			const data = buf.getChannelData(0);
			for (let i = 0; i < data.length; i++) {
				data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
			}
			const src = ctx.createBufferSource();
			src.buffer = buf;
			const f = ctx.createBiquadFilter();
			f.type = "lowpass"; f.frequency.value = 520;
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.24, ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
			src.connect(f); f.connect(g); g.connect(ctx.destination);
			src.start();
		} catch (_) {}
	}

	function playFail() {
		if (isAudioMuted) return;
		try {
			const ctx = getAudioCtx();
			if (ctx.state === "suspended") ctx.resume();
			const o = ctx.createOscillator();
			const g = ctx.createGain();
			o.connect(g); g.connect(ctx.destination);
			o.type = "sawtooth";
			o.frequency.setValueAtTime(190, ctx.currentTime);
			o.frequency.linearRampToValueAtTime(62, ctx.currentTime + 0.36);
			g.gain.setValueAtTime(0.25, ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
			o.start(ctx.currentTime);
			o.stop(ctx.currentTime + 0.42);
		} catch (_) {}
	}

	function playPlace() {
		if (isAudioMuted) return;
		try {
			const ctx = getAudioCtx();
			if (ctx.state === "suspended") ctx.resume();
			const o = ctx.createOscillator();
			const g = ctx.createGain();
			o.connect(g); g.connect(ctx.destination);
			o.type = "sine";
			o.frequency.setValueAtTime(520, ctx.currentTime);
			o.frequency.exponentialRampToValueAtTime(840, ctx.currentTime + 0.06);
			g.gain.setValueAtTime(0.12, ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
			o.start(ctx.currentTime);
			o.stop(ctx.currentTime + 0.095);
		} catch (_) {}
	}

	function playSell() {
		if (isAudioMuted) return;
		try {
			const ctx = getAudioCtx();
			if (ctx.state === "suspended") ctx.resume();
			const o = ctx.createOscillator();
			const g = ctx.createGain();
			o.connect(g); g.connect(ctx.destination);
			o.type = "sine";
			o.frequency.setValueAtTime(740, ctx.currentTime);
			o.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.08);
			g.gain.setValueAtTime(0.12, ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
			o.start(ctx.currentTime);
			o.stop(ctx.currentTime + 0.11);
		} catch (_) {}
	}

	//  WAVE CONFIGURATION
	function waveConfig(level) {
		return {
			count: 5 + level * 3,
			hp: 30 + level * 20,
			speed: 55 + level * 8,
			reward: 12 + level * 3,
			delay: Math.max(280, 900 - level * 42),
		};
	}

	//  MAIN SCENE
	class GameScene extends Phaser.Scene {
		constructor() { super({ key: "GameScene" }); }

		init() {
			this.pal = getPalette();
			this.level = 1;
			this.energy = 80;
			this.score = 0;
			this.totalKills = 0;
			this.coreHp = 20;
			this.maxCoreHp = 20;
			this.towers = [];
			this.viruses = [];
			this.lasers = [];
			this.particles = [];
			this.selectedTower = null;
			this.waveActive = false;
			this.waveClearing = false;
			this.spawnQueue = 0;
			this.spawnTimer = 0;
			this.waveKills = 0;
			this.waveTotal = 0;
			this.gameEnded = false;
			this.gameSpeed = 1;
			this.isPaused = false;
			this.isMuted = isAudioMuted;
			this.simTime = 0;
			this.corePulse = 0;
		}

		create() {
			this.pal = getPalette();
			this._buildGraphics();
			this._buildHUD();
			this._buildUpgradePanel();
			this._buildPauseOverlay();
			this._startWave();

			this.input.on("pointerdown", this._onPointerDown, this);
			this.input.on("pointermove", this._onPointerMove, this);
			this.input.on("pointerout", () => this.previewGfx.clear());

			// Keyboard shortcuts
			if (this.input.keyboard) {
				this.input.keyboard.on("keydown-P", () => this.togglePause());
				this.input.keyboard.on("keydown-F", () => this.toggleSpeed());
				this.input.keyboard.on("keydown-M", () => this.toggleMute());
				this.input.keyboard.on("keydown-ESC", () => {
					if (this.upgradePanel.visible) this._closeUpgrade();
				});
			}
		}

		// Public controls (used by HTML toolbar)
		toggleSpeed() {
			if (this.gameEnded) return;
			this.gameSpeed = this.gameSpeed === 1 ? 2 : 1;
			this._flashHUD(this.gameSpeed === 2 ? "2× SPEED" : "1× SPEED", "#facc15");
		}

		togglePause() {
			if (this.gameEnded) return;
			this.isPaused = !this.isPaused;
			this.pauseOverlay.setVisible(this.isPaused);
		}

		toggleMute() {
			this.isMuted = !this.isMuted;
			isAudioMuted = this.isMuted;
			try { localStorage.setItem("tdm_muted", this.isMuted ? "1" : "0"); } catch (_) {}
		}

		restartGame() {
			this.scene.restart();
		}

		// ── GRAPHICS ──
		_buildGraphics() {
			const pal = this.pal;

			// Base background
			this.bgRect = this.add.rectangle(W / 2, H / 2, W, H, hex(pal.background)).setDepth(0);

			// Tactical grid lines for effortless placement
			const gridGfx = this.add.graphics().setDepth(1);
			gridGfx.lineStyle(1, 0x1a2845, 0.45);
			for (let c = 1; c < COLS; c++) {
				gridGfx.beginPath();
				gridGfx.moveTo(c * CELL, 0);
				gridGfx.lineTo(c * CELL, H - HUD_H);
				gridGfx.strokePath();
			}
			for (let r = 1; r < ROWS; r++) {
				const y = r * CELL;
				if (y >= H - HUD_H) break;
				gridGfx.beginPath();
				gridGfx.moveTo(0, y);
				gridGfx.lineTo(W, y);
				gridGfx.strokePath();
			}

			// Subtle top glow & corner dots on buildable cells
			gridGfx.fillStyle(0x38bdf8, 0.14);
			for (let c = 0; c < COLS; c++) {
				for (let r = 0; r < ROWS - 1; r++) {
					if (PATH_SET.has(`${c},${r}`)) continue;
					gridGfx.fillCircle(c * CELL + CELL / 2, r * CELL + CELL / 2, 1.4);
				}
			}

			// Path layer
			this.pathGfx = this.add.graphics().setDepth(2);
			this._drawPath();

			// Core base
			const coreWP = PATH_WAYPOINTS[PATH_WAYPOINTS.length - 1];
			this.corePx = coreWP.col * CELL + CELL / 2;
			this.corePy = coreWP.row * CELL + CELL / 2;
			this.coreGfx = this.add.graphics().setDepth(3);
			this._drawCore(this.corePx, this.corePy);

			// Spawn badge
			const startWP = wpPx(PATH_WAYPOINTS[0]);
			const spawnGfx = this.add.graphics().setDepth(3);
			spawnGfx.fillStyle(hex(pal.fxAccent), 0.18);
			spawnGfx.fillCircle(startWP.x, startWP.y, 18);
			spawnGfx.lineStyle(2, hex(pal.fxAccent), 0.8);
			spawnGfx.strokeCircle(startWP.x, startWP.y, 14);
			spawnGfx.fillStyle(hex(pal.fxAccent), 0.95);
			spawnGfx.fillTriangle(
				startWP.x - 4, startWP.y - 6,
				startWP.x - 4, startWP.y + 6,
				startWP.x + 7, startWP.y
			);

			this.towerContainer = this.add.container(0, 0).setDepth(4);
			this.virusContainer = this.add.container(0, 0).setDepth(5);
			this.previewGfx = this.add.graphics().setDepth(8);
			this.laserGfx = this.add.graphics().setDepth(9);
			this.particleGfx = this.add.graphics().setDepth(10);
		}

		_drawPath() {
			const pal = this.pal;
			const g = this.pathGfx;
			g.clear();

			const trace = () => {
				const first = wpPx(PATH_WAYPOINTS[0]);
				g.beginPath();
				g.moveTo(first.x, first.y);
				for (let i = 1; i < PATH_WAYPOINTS.length; i++) {
					const p = wpPx(PATH_WAYPOINTS[i]);
					g.lineTo(p.x, p.y);
				}
				g.strokePath();
			};

			// Outer lane border
			g.lineStyle(CELL - 2, 0x243b63, 0.72);
			trace();

			// Dark lane inner floor
			g.lineStyle(CELL - 8, 0x0f1a2e, 0.95);
			trace();

			// Soft center guide line
			g.lineStyle(2, hex(pal.playerCore), 0.28);
			trace();

			// Directional chevrons along each segment
			g.lineStyle(1.8, hex(pal.playerCore), 0.35);
			for (let i = 0; i < PATH_WAYPOINTS.length - 1; i++) {
				const a = wpPx(PATH_WAYPOINTS[i]);
				const b = wpPx(PATH_WAYPOINTS[i + 1]);
				const dx = b.x - a.x, dy = b.y - a.y;
				const len = Math.hypot(dx, dy);
				if (len < CELL * 1.5) continue;
				const ang = Math.atan2(dy, dx);
				const mx = a.x + dx * 0.5, my = a.y + dy * 0.5;
				const sz = 6;
				g.beginPath();
				g.moveTo(mx + Math.cos(ang + 2.5) * sz, my + Math.sin(ang + 2.5) * sz);
				g.lineTo(mx + Math.cos(ang) * sz * 0.7, my + Math.sin(ang) * sz * 0.7);
				g.lineTo(mx + Math.cos(ang - 2.5) * sz, my + Math.sin(ang - 2.5) * sz);
				g.strokePath();
			}

			// Corner waypoint nodes
			g.fillStyle(hex(pal.playerCore), 0.45);
			for (let i = 1; i < PATH_WAYPOINTS.length - 1; i++) {
				const p = wpPx(PATH_WAYPOINTS[i]);
				g.fillCircle(p.x, p.y, 3);
			}
		}

		_drawCore(cx, cy) {
			const g = this.coreGfx;
			g.clear();
			const ratio = Math.max(0, this.coreHp / this.maxCoreHp);
			const hpCol = ratio > 0.5 ? 0x00e5ff : ratio > 0.25 ? 0xfacc15 : 0xff3b6b;
			const pulse = 1 + Math.sin(this.corePulse) * 0.05;

			// Soft outer halo
			g.fillStyle(hpCol, 0.10);
			g.fillCircle(cx, cy, 34 * pulse);
			g.lineStyle(1.5, hpCol, 0.25);
			g.strokeCircle(cx, cy, 30);

			// Core base plate
			g.fillStyle(0x0b1324, 1);
			g.fillCircle(cx, cy, 22);
			g.lineStyle(2, hpCol, 0.85);
			g.strokeCircle(cx, cy, 22);

			// Inner diamond/core
			g.fillStyle(hpCol, 0.9);
			g.fillCircle(cx, cy, 8 * pulse);
			g.fillStyle(0xffffff, 0.65);
			g.fillCircle(cx - 2, cy - 2, 2.5);

			// HP arc track
			g.lineStyle(4, 0x1e293b, 0.9);
			g.strokeCircle(cx, cy, 25);

			// HP arc fill
			if (ratio > 0) {
				g.lineStyle(4, hpCol, 0.95);
				g.beginPath();
				g.arc(cx, cy, 25, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2, false);
				g.strokePath();
			}
		}

		// ── IN-GAME BOTTOM HUD BAR (HIGH CONTRAST) ──
		_buildHUD() {
			this.hudBg = this.add.rectangle(W / 2, H - HUD_H / 2, W, HUD_H, 0x080d1a, 0.96).setDepth(20);
			this.add.rectangle(W / 2, H - HUD_H, W, 1.5, hex(this.pal.playerCore), 0.45).setDepth(21);

			const baseFont = "'JetBrains Mono', 'Courier New', monospace";
			this.hudEnergy = this.add.text(16, H - HUD_H / 2, "⚡ 80", {
				fontFamily: baseFont, fontSize: "15px", fontStyle: "bold", color: "#34d399",
			}).setOrigin(0, 0.5).setDepth(22);

			this.hudLevel = this.add.text(W / 2, H - HUD_H / 2 - 7, "WAVE 1", {
				fontFamily: baseFont, fontSize: "14px", fontStyle: "bold", color: "#00e5ff",
			}).setOrigin(0.5, 0.5).setDepth(22);

			this.hudHint = this.add.text(W / 2, H - HUD_H / 2 + 10, "Tap empty tile to build (30⚡) · Tap tower to upgrade", {
				fontFamily: baseFont, fontSize: "10.5px", color: "#94a3b8",
			}).setOrigin(0.5, 0.5).setDepth(22);

			this.hudScore = this.add.text(W - 16, H - HUD_H / 2, "0 pts", {
				fontFamily: baseFont, fontSize: "15px", fontStyle: "bold", color: "#facc15",
			}).setOrigin(1, 0.5).setDepth(22);

			this._refreshHUD();
		}

		_refreshHUD() {
			this.hudEnergy.setText(`⚡ ${this.energy}`);
			this.hudLevel.setText(`WAVE ${this.level}`);
			this.hudScore.setText(`${this.score.toLocaleString()} pts`);
			if (this.upgradePanel && this.upgradePanel.visible && this.selectedTower) {
				this._syncUpgradePanel();
			}
		}

		// ── PAUSE OVERLAY ──
		_buildPauseOverlay() {
			this.pauseOverlay = this.add.container(W / 2, H / 2).setDepth(45).setVisible(false);
			const scrim = this.add.rectangle(0, 0, W, H, 0x04070e, 0.72).setInteractive();
			const card = this.add.rectangle(0, 0, 260, 148, 0x0c1424, 0.98)
				.setStrokeStyle(1.5, 0x00e5ff, 0.7);
			const title = this.add.text(0, -34, "PAUSED", {
				fontFamily: "'Chakra Petch', sans-serif", fontSize: "26px", fontStyle: "bold", color: "#e2e8f0",
			}).setOrigin(0.5);
			const btnBg = this.add.rectangle(0, 26, 160, 42, 0x00e5ff, 0.16)
				.setStrokeStyle(1.5, 0x00e5ff, 0.9)
				.setInteractive({ useHandCursor: true });
			const btnTxt = this.add.text(0, 26, "RESUME", {
				fontFamily: "'JetBrains Mono', monospace", fontSize: "14px", fontStyle: "bold", color: "#00e5ff",
			}).setOrigin(0.5);
			btnBg.on("pointerdown", () => this.togglePause());
			btnBg.on("pointerover", () => btnBg.setFillStyle(0x00e5ff, 0.28));
			btnBg.on("pointerout", () => btnBg.setFillStyle(0x00e5ff, 0.16));
			this.pauseOverlay.add([scrim, card, title, btnBg, btnTxt]);
		}

		// ── UPGRADE PANEL (TOUCH-FRIENDLY BUTTON CARDS) ──
		_buildUpgradePanel() {
			this.upgradePanel = this.add.container(W / 2, (H - HUD_H) / 2).setDepth(35).setVisible(false);

			const scrim = this.add.rectangle(0, 0, W, H, 0x000000, 0.35);
			const bg = this.add.rectangle(0, 0, 310, 246, 0x0c1424, 0.98)
				.setStrokeStyle(1.5, 0x00e5ff, 0.75);

			const fMono = "'JetBrains Mono', 'Courier New', monospace";
			this.upgTitle = this.add.text(-134, -98, "TOWER LVL 1", {
				fontFamily: "'Chakra Petch', sans-serif", fontSize: "17px", fontStyle: "bold", color: "#e2e8f0",
			}).setOrigin(0, 0.5);

			this.upgStats = this.add.text(-134, -74, "DMG 10 · RNG 110 · 0.70s", {
				fontFamily: fMono, fontSize: "11px", color: "#94a3b8",
			}).setOrigin(0, 0.5);

			// Close X button (large touch target)
			this.upgCloseBg = this.add.rectangle(128, -94, 34, 34, 0x162238, 1)
				.setStrokeStyle(1, 0x334155, 1)
				.setInteractive({ useHandCursor: true });
			this.upgCloseTxt = this.add.text(128, -94, "✕", {
				fontFamily: fMono, fontSize: "14px", fontStyle: "bold", color: "#cbd5e1",
			}).setOrigin(0.5);
			this.upgCloseBg.on("pointerdown", () => this._closeUpgrade());
			this.upgCloseBg.on("pointerover", () => this.upgCloseBg.setFillStyle(0x27354f, 1));
			this.upgCloseBg.on("pointerout", () => this.upgCloseBg.setFillStyle(0x162238, 1));

			// + Range button
			this.upgRangeBg = this.add.rectangle(0, -28, 268, 44, 0x102238, 1)
				.setStrokeStyle(1.5, 0x00e5ff, 0.7)
				.setInteractive({ useHandCursor: true });
			this.upgRangeTxt = this.add.text(-118, -28, "+ RANGE (+30)", {
				fontFamily: fMono, fontSize: "13px", fontStyle: "bold", color: "#e2e8f0",
			}).setOrigin(0, 0.5);
			this.upgRangeCost = this.add.text(118, -28, "20⚡", {
				fontFamily: fMono, fontSize: "13px", fontStyle: "bold", color: "#34d399",
			}).setOrigin(1, 0.5);
			this.upgRangeBg.on("pointerdown", () => this._upgradeRange());

			// + Fire rate button
			this.upgRateBg = this.add.rectangle(0, 26, 268, 44, 0x102238, 1)
				.setStrokeStyle(1.5, 0xfacc15, 0.7)
				.setInteractive({ useHandCursor: true });
			this.upgRateTxt = this.add.text(-118, 26, "+ FIRE RATE", {
				fontFamily: fMono, fontSize: "13px", fontStyle: "bold", color: "#e2e8f0",
			}).setOrigin(0, 0.5);
			this.upgRateCost = this.add.text(118, 26, "20⚡", {
				fontFamily: fMono, fontSize: "13px", fontStyle: "bold", color: "#34d399",
			}).setOrigin(1, 0.5);
			this.upgRateBg.on("pointerdown", () => this._upgradeRate());

			// Sell button
			this.upgSellBg = this.add.rectangle(0, 82, 268, 42, 0x26121d, 1)
				.setStrokeStyle(1.2, 0xff3b6b, 0.75)
				.setInteractive({ useHandCursor: true });
			this.upgSellTxt = this.add.text(0, 82, "SELL TOWER  (+15⚡)", {
				fontFamily: fMono, fontSize: "12.5px", fontStyle: "bold", color: "#ff7a98",
			}).setOrigin(0.5);
			this.upgSellBg.on("pointerdown", () => this._sellSelectedTower());

			this.upgradePanel.add([
				scrim, bg, this.upgTitle, this.upgStats,
				this.upgCloseBg, this.upgCloseTxt,
				this.upgRangeBg, this.upgRangeTxt, this.upgRangeCost,
				this.upgRateBg, this.upgRateTxt, this.upgRateCost,
				this.upgSellBg, this.upgSellTxt,
			]);
		}

		_syncUpgradePanel() {
			const t = this.selectedTower;
			if (!t) return;
			const dmg = 10 + (t.level - 1) * 5;
			const rateSec = (t.fireRate / 1000).toFixed(2);
			const refund = Math.floor((t.invested || 30) * 0.5);
			const canAfford = this.energy >= 20;
			const rateMaxed = t.fireRate <= 100;

			this.upgTitle.setText(`TOWER LVL ${t.level}`);
			this.upgStats.setText(`DMG ${dmg} · RNG ${t.range} · ${rateSec}s/shot`);

			this.upgRangeBg.setFillStyle(canAfford ? 0x10283d : 0x0d1524, 1);
			this.upgRangeBg.setStrokeStyle(1.5, canAfford ? 0x00e5ff : 0x334155, 0.85);
			this.upgRangeTxt.setColor(canAfford ? "#e2e8f0" : "#64748b");
			this.upgRangeCost.setColor(canAfford ? "#34d399" : "#f87171");

			const canRate = canAfford && !rateMaxed;
			this.upgRateBg.setFillStyle(canRate ? 0x24200c : 0x0d1524, 1);
			this.upgRateBg.setStrokeStyle(1.5, canRate ? 0xfacc15 : 0x334155, 0.85);
			this.upgRateTxt.setColor(canRate ? "#e2e8f0" : "#64748b");
			this.upgRateCost.setText(rateMaxed ? "MAX" : "20⚡");
			this.upgRateCost.setColor(rateMaxed ? "#94a3b8" : canAfford ? "#34d399" : "#f87171");

			this.upgSellTxt.setText(`SELL TOWER  (+${refund}⚡)`);
		}

		_openUpgrade(tower) {
			const prev = this.selectedTower;
			this.selectedTower = tower;
			if (prev && prev !== tower) this._redrawTower(prev);
			this._redrawTower(tower);
			this._syncUpgradePanel();
			this.upgradePanel.setVisible(true);
		}

		_closeUpgrade() {
			const prev = this.selectedTower;
			this.selectedTower = null;
			this.upgradePanel.setVisible(false);
			if (prev) this._redrawTower(prev);
		}

		_upgradeRange() {
			if (!this.selectedTower) return;
			if (this.energy < 20) {
				this._flashHUD("Need 20⚡ energy", "#ff3b6b");
				return;
			}
			this.energy -= 20;
			this.selectedTower.range += 30;
			this.selectedTower.level += 1;
			this.selectedTower.upgrades += 1;
			this.selectedTower.invested = (this.selectedTower.invested || 30) + 20;
			this._redrawTower(this.selectedTower);
			this._refreshHUD();
			playPlace();
		}

		_upgradeRate() {
			if (!this.selectedTower) return;
			if (this.selectedTower.fireRate <= 100) {
				this._flashHUD("Fire rate maxed", "#facc15");
				return;
			}
			if (this.energy < 20) {
				this._flashHUD("Need 20⚡ energy", "#ff3b6b");
				return;
			}
			this.energy -= 20;
			this.selectedTower.fireRate = Math.max(100, this.selectedTower.fireRate - 120);
			this.selectedTower.level += 1;
			this.selectedTower.upgrades += 1;
			this.selectedTower.invested = (this.selectedTower.invested || 30) + 20;
			this._redrawTower(this.selectedTower);
			this._refreshHUD();
			playPlace();
		}

		_sellSelectedTower() {
			const t = this.selectedTower;
			if (!t) return;
			const refund = Math.floor((t.invested || 30) * 0.5);
			this.energy += refund;
			if (t.gfx) t.gfx.destroy();
			this.towers = this.towers.filter(item => item !== t);
			this._closeUpgrade();
			this._refreshHUD();
			this._flashHUD(`Sold for +${refund}⚡`, "#34d399");
			playSell();
		}

		// ── TOWER DRAWING ──
		_drawTower(tower) {
			const g = this.add.graphics();
			this.towerContainer.add(g);
			tower.gfx = g;
			this._redrawTower(tower);
		}

		_redrawTower(tower) {
			const g = tower.gfx;
			if (!g) return;
			const { x, y, range, level } = tower;
			const col = hex(this.pal.playerCore);
			const lvl = Math.min(level, 6);
			g.clear();

			// Selected range indicator
			if (this.selectedTower === tower) {
				g.fillStyle(col, 0.08);
				g.fillCircle(x, y, range);
				g.lineStyle(1.5, col, 0.55);
				g.strokeCircle(x, y, range);
			}

			// Base plate shadow & bevel
			g.fillStyle(0x04070e, 0.7);
			g.fillRoundedRect(x - 18, y - 16, 36, 36, 7);
			g.fillStyle(0x101c33, 1);
			g.fillRoundedRect(x - 17, y - 17, 34, 34, 6);
			g.lineStyle(1.5, this.selectedTower === tower ? 0xfacc15 : col, 0.75);
			g.strokeRoundedRect(x - 17, y - 17, 34, 34, 6);

			// Hex turret halo
			g.fillStyle(col, 0.14 + lvl * 0.05);
			const pts = [];
			for (let i = 0; i < 6; i++) {
				const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
				pts.push({ x: x + Math.cos(a) * 13, y: y + Math.sin(a) * 13 });
			}
			g.fillPoints(pts, true);

			// Inner turret core
			g.fillStyle(col, 0.96);
			g.fillCircle(x, y, 4.5 + lvl * 0.8);
			g.fillStyle(0xffffff, 0.7);
			g.fillCircle(x - 1.5, y - 1.5, 1.8);

			// Upgrade pips
			for (let i = 0; i < Math.min(level - 1, 5); i++) {
				const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
				g.fillStyle(0xfacc15, 0.95);
				g.fillCircle(x + Math.cos(a) * 11.5, y + Math.sin(a) * 11.5, 2.2);
			}
		}

		// ── WAVE / SPAWNING ──
		_startWave() {
			const cfg = waveConfig(this.level);
			this.waveActive = true;
			this.waveClearing = false;
			this.spawnQueue = cfg.count;
			this.spawnTimer = 350;
			this.spawnDelay = cfg.delay;
			this.waveKills = 0;
			this.waveTotal = cfg.count;
			this._waveConfig = cfg;
		}

		_spawnVirus() {
			const cfg = this._waveConfig;
			const startPx = wpPx(PATH_WAYPOINTS[0]);
			const gfx = this.add.graphics();
			this.virusContainer.add(gfx);

			const virus = {
				x: startPx.x,
				y: startPx.y,
				hp: cfg.hp,
				maxHp: cfg.hp,
				speed: cfg.speed,
				wpIdx: 1,
				reward: cfg.reward,
				gfx,
				dead: false,
				reached: false,
				rot: Math.random() * Math.PI * 2,
				shape: Phaser.Math.Between(0, 2),
				pulse: 0,
			};

			this.viruses.push(virus);
			this._drawVirus(virus);
		}

		_drawVirus(virus) {
			const g = virus.gfx;
			const col = hex(this.pal.hostile);
			const { x, y, rot, shape, hp, maxHp } = virus;
			g.clear();

			const r = 10.5;
			const pulse = 1 + 0.1 * Math.sin(virus.pulse);

			// Soft threat aura
			g.fillStyle(col, 0.2);
			g.fillCircle(x, y, r * 1.55 * pulse);

			let pts = [];
			if (shape === 0) {
				for (let i = 0; i < 3; i++) {
					const a = rot + (i / 3) * Math.PI * 2;
					pts.push({ x: x + Math.cos(a) * r * pulse, y: y + Math.sin(a) * r * pulse });
				}
			} else if (shape === 1) {
				pts = [
					{ x, y: y - r * pulse },
					{ x: x + r * 0.78 * pulse, y },
					{ x, y: y + r * pulse },
					{ x: x - r * 0.78 * pulse, y },
				];
			} else {
				for (let i = 0; i < 6; i++) {
					const a = rot + (i / 6) * Math.PI * 2;
					pts.push({ x: x + Math.cos(a) * r * pulse, y: y + Math.sin(a) * r * pulse });
				}
			}

			g.fillStyle(col, 0.96);
			g.fillPoints(pts, true);
			g.lineStyle(1.2, 0xffe4ea, 0.6);
			g.strokePoints(pts, true);

			// HP bar with clear green → yellow → red color coding
			const bw = 24, bh = 3.5;
			const ratio = Math.max(0, hp / maxHp);
			const barCol = ratio > 0.55 ? 0x34d399 : ratio > 0.28 ? 0xfacc15 : 0xff3b6b;
			g.fillStyle(0x090d16, 0.9);
			g.fillRect(x - bw / 2 - 1, y - r - 9, bw + 2, bh + 2);
			g.fillStyle(barCol, 1);
			g.fillRect(x - bw / 2, y - r - 8, bw * ratio, bh);
		}

		// ── INPUT: PREVIEW & PLACEMENT ──
		_onPointerMove(ptr) {
			const g = this.previewGfx;
			g.clear();
			if (this.gameEnded || this.isPaused || this.upgradePanel.visible) return;
			if (ptr.y >= H - HUD_H) return;

			const col = Math.floor(ptr.x / CELL);
			const row = Math.floor(ptr.y / CELL);
			if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
			const key = `${col},${row}`;
			if (PATH_SET.has(key)) return;

			const existing = this.towers.find(t => t.col === col && t.row === row);
			if (existing) {
				g.lineStyle(1.5, 0xfacc15, 0.7);
				g.strokeRoundedRect(col * CELL + 4, row * CELL + 4, CELL - 8, CELL - 8, 6);
				return;
			}

			const canAfford = this.energy >= 30;
			const c = canAfford ? hex(this.pal.playerCore) : 0xff3b6b;
			const cx = col * CELL + CELL / 2;
			const cy = row * CELL + CELL / 2;

			if (canAfford) {
				g.fillStyle(c, 0.06);
				g.fillCircle(cx, cy, 110);
				g.lineStyle(1, c, 0.35);
				g.strokeCircle(cx, cy, 110);
			}

			g.lineStyle(1.5, c, canAfford ? 0.8 : 0.6);
			g.strokeRoundedRect(col * CELL + 4, row * CELL + 4, CELL - 8, CELL - 8, 6);
			g.fillStyle(c, canAfford ? 0.16 : 0.12);
			g.fillRoundedRect(col * CELL + 4, row * CELL + 4, CELL - 8, CELL - 8, 6);
		}

		_onPointerDown(ptr) {
			if (this.gameEnded || this.isPaused) return;

			// Dismiss upgrade panel when clicking outside card
			if (this.upgradePanel.visible) {
				const dx = Math.abs(ptr.x - W / 2);
				const dy = Math.abs(ptr.y - (H - HUD_H) / 2);
				if (dx > 160 || dy > 128) {
					this._closeUpgrade();
				}
				return;
			}

			if (ptr.y >= H - HUD_H) return;

			const col = Math.floor(ptr.x / CELL);
			const row = Math.floor(ptr.y / CELL);
			if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
			const key = `${col},${row}`;

			// Check existing tower
			const existing = this.towers.find(t => t.col === col && t.row === row);
			if (existing) {
				this._openUpgrade(existing);
				return;
			}

			if (PATH_SET.has(key)) return;

			if (this.energy < 30) {
				this._flashHUD("Need 30⚡ to build a tower", "#ff3b6b");
				return;
			}

			this.energy -= 30;
			const tower = {
				col, row,
				x: col * CELL + CELL / 2,
				y: row * CELL + CELL / 2,
				range: 110,
				fireRate: 700,
				lastFire: -9999,
				level: 1,
				upgrades: 0,
				invested: 30,
				gfx: null,
			};

			this.towers.push(tower);
			this._drawTower(tower);
			this._refreshHUD();
			playPlace();
		}

		_flashHUD(msg, color = "#ff3b6b") {
			const txt = this.add.text(W / 2, H - HUD_H - 26, msg, {
				fontFamily: "'JetBrains Mono', monospace",
				fontSize: "13px",
				fontStyle: "bold",
				color,
				backgroundColor: "rgba(8,13,26,0.9)",
				padding: { x: 10, y: 5 },
			}).setOrigin(0.5).setDepth(50).setAlpha(0);

			this.tweens.add({
				targets: txt,
				alpha: { from: 1, to: 0 },
				y: txt.y - 16,
				duration: 950,
				onComplete: () => txt.destroy(),
			});
		}

		// ── COMBAT ──
		_fireTower(tower, virus, simTime) {
			tower.lastFire = simTime;
			virus.hp -= 10 + (tower.level - 1) * 5;

			this.lasers.push({
				x1: tower.x, y1: tower.y,
				x2: virus.x, y2: virus.y,
				life: 90,
				maxLife: 90,
				col: hex(this.pal.fxAccent),
			});

			playLaser();

			if (virus.hp <= 0) {
				this._killVirus(virus);
			}
		}

		_killVirus(virus) {
			if (virus.dead) return;
			virus.dead = true;
			this.score += 10 + this.level * 2;
			this.totalKills += 1;
			this.energy += virus.reward;
			this.waveKills++;
			this._spawnExplosion(virus.x, virus.y);
			playExplosion();
			this._refreshHUD();
		}

		_spawnExplosion(x, y) {
			const col = hex(this.pal.fxAccent);
			for (let i = 0; i < 10; i++) {
				const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
				const speed = 55 + Math.random() * 85;
				this.particles.push({
					x, y,
					vx: Math.cos(angle) * speed,
					vy: Math.sin(angle) * speed,
					life: 0.45,
					maxLife: 0.45,
					col: i % 3 === 0 ? 0xff3b6b : col,
					size: 2.2 + Math.random() * 2.5,
				});
			}
			this.cameras.main.shake(90, 0.004);
		}

		_virusReachedCore(virus) {
			if (virus.reached) return;
			virus.reached = true;
			virus.dead = true;
			this.coreHp = Math.max(0, this.coreHp - 1);
			this.waveKills++;
			this._drawCore(this.corePx, this.corePy);
			playFail();
			this.cameras.main.shake(170, 0.01);

			if (this.coreHp <= 0) {
				this._triggerGameOver();
			}
		}

		_triggerGameOver() {
			if (this.gameEnded) return;
			this.gameEnded = true;
			this.waveActive = false;
			this.upgradePanel.setVisible(false);

			this.add.rectangle(W / 2, H / 2, W, H, 0x04070e, 0.8).setDepth(60);

			const panelW = 350, panelH = 264;
			const bg = this.add.rectangle(W / 2, H / 2, panelW, panelH, 0x0c1424, 0.98).setDepth(61);
			bg.setStrokeStyle(1.8, 0xff3b6b, 0.9);

			this.add.text(W / 2, H / 2 - 90, "CORE BREACHED", {
				fontFamily: "'Chakra Petch', sans-serif", fontSize: "26px", fontStyle: "bold", color: "#ff3b6b",
			}).setOrigin(0.5).setDepth(62);

			const div = this.add.graphics().setDepth(62);
			div.lineStyle(1, 0x1e3152, 1);
			div.beginPath();
			div.moveTo(W / 2 - 125, H / 2 - 60);
			div.lineTo(W / 2 + 125, H / 2 - 60);
			div.strokePath();

			const fMono = "'JetBrains Mono', monospace";
			this.add.text(W / 2 - 110, H / 2 - 36, "FINAL SCORE", { fontFamily: fMono, fontSize: "12px", color: "#94a3b8" }).setOrigin(0, 0.5).setDepth(62);
			this.add.text(W / 2 + 110, H / 2 - 36, this.score.toLocaleString(), { fontFamily: fMono, fontSize: "15px", fontStyle: "bold", color: "#facc15" }).setOrigin(1, 0.5).setDepth(62);

			this.add.text(W / 2 - 110, H / 2 - 8, "WAVE REACHED", { fontFamily: fMono, fontSize: "12px", color: "#94a3b8" }).setOrigin(0, 0.5).setDepth(62);
			this.add.text(W / 2 + 110, H / 2 - 8, `${this.level}`, { fontFamily: fMono, fontSize: "15px", fontStyle: "bold", color: "#00e5ff" }).setOrigin(1, 0.5).setDepth(62);

			this.add.text(W / 2 - 110, H / 2 + 20, "HOSTILES STOPPED", { fontFamily: fMono, fontSize: "12px", color: "#94a3b8" }).setOrigin(0, 0.5).setDepth(62);
			this.add.text(W / 2 + 110, H / 2 + 20, `${this.totalKills}`, { fontFamily: fMono, fontSize: "15px", fontStyle: "bold", color: "#34d399" }).setOrigin(1, 0.5).setDepth(62);

			const btnBg = this.add.rectangle(W / 2, H / 2 + 78, 210, 46, 0x00e5ff, 0.16)
				.setStrokeStyle(1.5, 0x00e5ff, 0.95)
				.setDepth(62)
				.setInteractive({ useHandCursor: true });
			const btnTxt = this.add.text(W / 2, H / 2 + 78, "PLAY AGAIN", {
				fontFamily: fMono, fontSize: "14px", fontStyle: "bold", color: "#00e5ff",
			}).setOrigin(0.5).setDepth(63);

			btnBg.on("pointerover", () => btnBg.setFillStyle(0x00e5ff, 0.3));
			btnBg.on("pointerout", () => btnBg.setFillStyle(0x00e5ff, 0.16));
			btnBg.on("pointerdown", () => this.scene.restart());

			this.tweens.add({
				targets: btnTxt,
				alpha: { from: 1, to: 0.65 },
				yoyo: true,
				repeat: -1,
				duration: 750,
				ease: "Sine.easeInOut",
			});

			try { window.FreshPlay?.gameOver?.(this.score); } catch (_) {}
		}

		_checkWaveClear() {
			if (this.waveClearing || !this.waveActive) return;
			if (this.spawnQueue > 0) return;
			if (this.viruses.some(v => !v.dead && !v.reached)) return;
			if (this.waveKills < this.waveTotal) return;

			this.waveClearing = true;
			this.waveActive = false;

			this.time.delayedCall(650, () => {
				if (this.gameEnded) return;
				const next = () => {
					if (this.gameEnded) return;
					this.level++;
					this._startWave();
					this._refreshHUD();
					this._showLevelBanner();
				};
				if (this.level % 5 === 0) {
					try {
						["showAd", "showVideoAd", "playAd", "displayAd"].forEach(fn => {
							if (typeof window.FreshPlay?.[fn] === "function") window.FreshPlay[fn]();
						});
					} catch (_) {}
				}
				try {
					if (typeof window.FreshPlay?.levelComplete === "function") {
						window.FreshPlay.levelComplete(next);
					} else {
						next();
					}
				} catch (_) {
					next();
				}
			});
		}

		_showLevelBanner() {
			const txt = this.add.text(W / 2, (H - HUD_H) / 2 - 48, `WAVE ${this.level}`, {
				fontFamily: "'Chakra Petch', sans-serif",
				fontSize: "34px",
				fontStyle: "bold",
				color: "#00e5ff",
				stroke: "#04070e",
				strokeThickness: 4,
			}).setOrigin(0.5).setDepth(50).setAlpha(0);

			this.tweens.add({
				targets: txt,
				alpha: { from: 1, to: 0 },
				y: txt.y - 36,
				duration: 1350,
				ease: "Cubic.easeOut",
				onComplete: () => txt.destroy(),
			});
		}

		// ── UPDATE LOOP ──
		update(_, rawDelta) {
			if (this.gameEnded || this.isPaused) return;
			const baseDelta = Math.min(rawDelta || 16.6, 33.3);
			const delta = baseDelta * this.gameSpeed;
			const dt = delta / 1000;
			this.simTime += delta;
			this.corePulse += baseDelta * 0.004;

			// Spawn viruses
			if (this.waveActive && this.spawnQueue > 0) {
				this.spawnTimer -= delta;
				if (this.spawnTimer <= 0) {
					this._spawnVirus();
					this.spawnQueue--;
					this.spawnTimer = this.spawnDelay;
				}
			}

			// Move viruses
			for (const virus of this.viruses) {
				if (virus.dead || virus.reached) continue;
				virus.pulse += delta * 0.006;
				virus.rot += delta * 0.0022;

				const target = PATH_WAYPOINTS[virus.wpIdx];
				if (!target) { this._virusReachedCore(virus); continue; }

				const tpx = wpPx(target);
				const dx = tpx.x - virus.x;
				const dy = tpx.y - virus.y;
				const dist = Math.hypot(dx, dy);

				if (dist < 4) {
					virus.wpIdx++;
					if (virus.wpIdx >= PATH_WAYPOINTS.length) {
						this._virusReachedCore(virus);
						continue;
					}
				} else {
					const spd = virus.speed * dt;
					virus.x += (dx / dist) * spd;
					virus.y += (dy / dist) * spd;
				}
				this._drawVirus(virus);
			}

			// Tower firing (honors 2x speed via simTime)
			for (const tower of this.towers) {
				if (this.simTime - tower.lastFire < tower.fireRate) continue;
				let nearest = null, nearDist = Infinity;
				for (const virus of this.viruses) {
					if (virus.dead || virus.reached) continue;
					const d = Math.hypot(virus.x - tower.x, virus.y - tower.y);
					if (d <= tower.range && d < nearDist) {
						nearest = virus;
						nearDist = d;
					}
				}
				if (nearest) this._fireTower(tower, nearest, this.simTime);
			}

			// Lasers
			this.laserGfx.clear();
			for (let i = this.lasers.length - 1; i >= 0; i--) {
				const l = this.lasers[i];
				l.life -= delta;
				if (l.life <= 0) { this.lasers.splice(i, 1); continue; }
				const alpha = l.life / l.maxLife;
				this.laserGfx.lineStyle(2.5 + alpha * 2.5, l.col, alpha * 0.85);
				this.laserGfx.beginPath();
				this.laserGfx.moveTo(l.x1, l.y1);
				this.laserGfx.lineTo(l.x2, l.y2);
				this.laserGfx.strokePath();

				this.laserGfx.lineStyle(1, 0xffffff, alpha * 0.9);
				this.laserGfx.beginPath();
				this.laserGfx.moveTo(l.x1, l.y1);
				this.laserGfx.lineTo(l.x2, l.y2);
				this.laserGfx.strokePath();

				this.laserGfx.fillStyle(0xffffff, alpha);
				this.laserGfx.fillCircle(l.x2, l.y2, 3.2 * alpha + 1);
			}

			// Particles
			this.particleGfx.clear();
			for (let i = this.particles.length - 1; i >= 0; i--) {
				const p = this.particles[i];
				p.life -= dt;
				if (p.life <= 0) { this.particles.splice(i, 1); continue; }
				const alpha = p.life / p.maxLife;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.vx *= 0.92;
				p.vy *= 0.92;
				this.particleGfx.fillStyle(p.col, alpha);
				this.particleGfx.fillCircle(p.x, p.y, p.size * alpha + 0.5);
			}

			// Cleanup dead viruses
			for (let i = this.viruses.length - 1; i >= 0; i--) {
				const v = this.viruses[i];
				if (v.dead || v.reached) {
					v.gfx.destroy();
					this.viruses.splice(i, 1);
				}
			}

			this._drawCore(this.corePx, this.corePy);
			this._checkWaveClear();
		}
	}

	//  BOOT SCENE (launches directly in both portrait & landscape)
	class BootScene extends Phaser.Scene {
		constructor() { super({ key: "BootScene" }); }
		create() {
			this.scene.start("GameScene");
		}
	}

	const config = {
		type: Phaser.AUTO,
		width: W,
		height: H,
		backgroundColor: DEFAULT_PALETTE.background,
		parent: "game-container",
		scene: [BootScene, GameScene],
		fps: { target: 60, forceSetTimeOut: true, smoothStep: true },
		antialias: true,
		roundPixels: false,
		scale: {
			mode: Phaser.Scale.FIT,
			autoCenter: Phaser.Scale.CENTER_BOTH,
		},
		render: {
			pixelArt: false,
			antialias: true,
		},
	};

	window.addEventListener("DOMContentLoaded", () => {
		document.addEventListener("pointerdown", () => {
			try { getAudioCtx().resume(); } catch (_) {}
		}, { once: true });

		window.__TowerDefenseGame = new Phaser.Game(config);
	});
})();
