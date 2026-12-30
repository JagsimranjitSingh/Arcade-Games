// MyTopScore "Beat my score" Canvas share card, personal best & Daily Challenge streak tracker
(function () {
  'use strict';

  const BEST_PREFIX = 'mts_best_';
  const DAILY_KEY = 'mts_daily_state_v1';

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getBest(gameId) {
    try { return parseInt(localStorage.getItem(BEST_PREFIX + gameId) || '0', 10) || 0; } catch (_) { return 0; }
  }

  function setBest(gameId, score) {
    const s = Math.max(0, Math.floor(Number(score) || 0));
    const prev = getBest(gameId);
    if (s > prev) {
      try { localStorage.setItem(BEST_PREFIX + gameId, String(s)); } catch (_) {}
      return s;
    }
    return prev;
  }

  function readDailyState() {
    try {
      const raw = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}');
      return {
        streak: Number(raw.streak) || 0,
        lastCompletedDate: raw.lastCompletedDate || '',
        history: Array.isArray(raw.history) ? raw.history : [],
        todayScore: Number(raw.todayScore) || 0,
        todayDate: raw.todayDate || ''
      };
    } catch (_) {
      return { streak: 0, lastCompletedDate: '', history: [], todayScore: 0, todayDate: '' };
    }
  }

  function recordDailyAttempt(gameId, score) {
    const today = getTodayKey();
    const params = new URLSearchParams(window.location.search);
    if (params.get('daily') !== today && params.get('daily') !== '1') return false;

    const target = parseInt(params.get('target') || '0', 10) || 0;
    const st = readDailyState();
    if (st.todayDate !== today) {
      st.todayDate = today;
      st.todayScore = 0;
    }
    if (score > st.todayScore) st.todayScore = score;

    let completed = false;
    if (score >= target) {
      if (st.lastCompletedDate !== today) {
        st.streak = st.lastCompletedDate === getYesterdayKey() ? st.streak + 1 : 1;
        st.lastCompletedDate = today;
        if (!st.history.includes(today)) st.history.push(today);
        if (st.history.length > 30) st.history = st.history.slice(-30);
      }
      completed = true;
    }
    try { localStorage.setItem(DAILY_KEY, JSON.stringify(st)); } catch (_) {}
    return completed;
  }

  function buildShareCardCanvas(opts) {
    const W = 1080, H = 608;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Rich dark navy gradient backdrop matching MyTopScore brand
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#001530');
    grad.addColorStop(0.55, '#00234f');
    grad.addColorStop(1, '#083a6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric accent rings
    ctx.strokeStyle = 'rgba(72, 209, 204, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W - 140, 120, 220, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(130, H - 60, 170, 0, Math.PI * 2); ctx.stroke();

    // Accent bar
    ctx.fillStyle = '#48d1cc';
    ctx.fillRect(68, 62, 76, 6);

    // Brand name
    ctx.fillStyle = '#c4e2f5';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MYTOPSCORE', 68, 108);

    // Game badge
    ctx.fillStyle = '#48d1cc';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText((opts.category || 'ARCADE').toUpperCase(), 68, 186);

    // Game title
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(opts.title || 'Game').slice(0, 26), 68, 250);

    // Score card container
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeStyle = 'rgba(72,209,204,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(68, 294, 580, 188, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('SCORE TO BEAT', 102, 344);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 94px system-ui, -apple-system, sans-serif';
    ctx.fillText(Number(opts.score || 0).toLocaleString(), 102, 442);

    // Personal best badge on right
    ctx.fillStyle = '#c4e2f5';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('PERSONAL BEST', 690, 354);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 52px system-ui, -apple-system, sans-serif';
    ctx.fillText(Number(opts.best || opts.score || 0).toLocaleString(), 690, 418);

    // Call to action footer
    ctx.fillStyle = '#48d1cc';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('Can you beat my score? Play free at mytopscore.com', 68, 548);

    return c;
  }

  function openShareModal(opts) {
    const existing = document.getElementById('mts-share-modal');
    if (existing) existing.remove();

    const gameUrl = opts.url || `https://mytopscore.com/game/${encodeURIComponent(opts.gameId || '')}`;
    const score = Math.max(0, Math.floor(Number(opts.score) || 0));
    const best = setBest(opts.gameId || 'portal', score);
    const card = buildShareCardCanvas({
      title: opts.title || 'MyTopScore Game',
      category: opts.category || 'HTML5 Game',
      score,
      best
    });
    const shareText = `I scored ${score.toLocaleString()} in ${opts.title || 'this game'} on MyTopScore! Can you beat my score? ${gameUrl}`;
    const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

    const modal = document.createElement('div');
    modal.id = 'mts-share-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.className = 'fixed inset-0 z-[10001] bg-black/75 flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-[#e2e8f0] text-[#00234f]">
        <div class="flex items-start justify-between gap-3 mb-3">
          <div>
            <p class="text-[11px] font-mono uppercase tracking-widest text-[#0d9488] font-bold">Beat My Score</p>
            <h3 class="text-xl font-extrabold tracking-tight">${String(opts.title || 'Share Your Score').replace(/</g, '&lt;')}</h3>
          </div>
          <button type="button" id="mts-share-close" aria-label="Close" class="text-[#64748b] hover:text-[#00234f] text-2xl leading-none font-bold px-1">&times;</button>
        </div>
        ${opts.dailyCleared ? `<div class="mb-3 px-3 py-2 rounded-lg bg-[#ecfdf5] border border-[#10b981]/30 text-[#047857] text-xs font-bold">Daily Challenge cleared! Your streak has been updated.</div>` : ''}
        <div class="rounded-xl overflow-hidden border border-[#cbd5e1] mb-4 bg-[#00234f]">
          <img id="mts-share-preview" alt="Shareable score card" class="w-full h-auto block" />
        </div>
        <div class="grid grid-cols-2 gap-2.5 mb-2.5">
          <a href="${whatsappHref}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center gap-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-xs uppercase tracking-wider py-2.5 rounded-lg transition-colors">WhatsApp</a>
          <button type="button" id="mts-share-native" class="bg-[#00234f] hover:bg-[#0d3b75] text-[#c4e2f5] font-bold text-xs uppercase tracking-wider py-2.5 rounded-lg transition-colors">Share Card</button>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <button type="button" id="mts-share-download" class="border border-[#00234f] text-[#00234f] hover:bg-[#f0f4f8] font-bold text-xs uppercase tracking-wider py-2 rounded-lg transition-colors">Save Image</button>
          <button type="button" id="mts-share-copy" class="border border-[#cbd5e1] text-[#334155] hover:bg-[#f8fafc] font-bold text-xs uppercase tracking-wider py-2 rounded-lg transition-colors">Copy Link</button>
        </div>
        <p id="mts-share-status" class="text-[11px] text-[#0d9488] font-semibold mt-2.5 text-center min-h-[16px]"></p>
      </div>
    `;
    document.body.appendChild(modal);

    const preview = modal.querySelector('#mts-share-preview');
    preview.src = card.toDataURL('image/png');
    const status = modal.querySelector('#mts-share-status');

    const close = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('#mts-share-close').addEventListener('click', close);

    modal.querySelector('#mts-share-download').addEventListener('click', () => {
      const a = document.createElement('a');
      a.download = `mytopscore-${opts.gameId || 'score'}-${score}.png`;
      a.href = card.toDataURL('image/png');
      a.click();
      status.textContent = 'Score card saved. Post it to Instagram Stories or WhatsApp!';
    });

    modal.querySelector('#mts-share-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(shareText);
        status.textContent = 'Challenge link copied!';
      } catch (_) {
        status.textContent = gameUrl;
      }
    });

    modal.querySelector('#mts-share-native').addEventListener('click', async () => {
      if (navigator.share) {
        try {
          const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/png'));
          const file = blob ? new File([blob], `mytopscore-${opts.gameId || 'score'}.png`, { type: 'image/png' }) : null;
          if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: 'MyTopScore Challenge', text: shareText, files: [file] });
            return;
          }
          await navigator.share({ title: 'MyTopScore Challenge', text: shareText, url: gameUrl });
        } catch (_) {}
      } else {
        modal.querySelector('#mts-share-download').click();
      }
    });
  }

  function getActiveGameMeta() {
    const el = document.getElementById('game-player-root') || document.querySelector('[data-game-id]');
    const id = (el && el.dataset.gameId) || window.location.pathname.split('/').filter(Boolean).pop() || '';
    const title = (el && el.dataset.gameTitle) || (document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : document.title.split('—')[0].trim());
    const category = (el && el.dataset.gameCategory) || 'HTML5 Game';
    return { id, title, category, url: `https://mytopscore.com/game/${encodeURIComponent(id)}` };
  }

  // Expose public helper
  window.MyTopScoreShare = {
    openShareModal,
    getBest,
    setBest,
    readDailyState,
    recordDailyAttempt,
    getTodayKey
  };

  // Wire any manual "Beat My Score / Share Score" button on game pages
  document.addEventListener('DOMContentLoaded', () => {
    const meta = getActiveGameMeta();
    const bestEl = document.getElementById('mts-personal-best');
    if (bestEl && meta.id) {
      const b = getBest(meta.id);
      bestEl.textContent = b > 0 ? b.toLocaleString() : '—';
    }
    document.querySelectorAll('.mts-share-score-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const currentMeta = getActiveGameMeta();
        const b = getBest(currentMeta.id);
        openShareModal({
          gameId: currentMeta.id,
          title: currentMeta.title,
          category: currentMeta.category,
          score: b,
          url: currentMeta.url
        });
      });
    });
  });

  // Listen for game-over scores emitted by embedded game iframes
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (!data || data.type !== 'FP_GAME_OVER') return;

    const meta = getActiveGameMeta();
    const gameId = data.gameId || meta.id;
    const score = Math.max(0, Math.floor(Number(data.finalScore) || 0));
    const best = setBest(gameId, score);

    const bestEl = document.getElementById('mts-personal-best');
    if (bestEl) bestEl.textContent = best.toLocaleString();

    const dailyCleared = recordDailyAttempt(gameId, score);

    if (score > 0 && gameId) {
      openShareModal({
        gameId,
        title: meta.title,
        category: meta.category,
        score,
        url: `https://mytopscore.com/game/${encodeURIComponent(gameId)}`,
        dailyCleared
      });
    }
  });
})();
