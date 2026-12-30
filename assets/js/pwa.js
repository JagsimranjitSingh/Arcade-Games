// MyTopScore PWA install prompt, iOS guidance modal & offline status bar
(function () {
  'use strict';

  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const isIOS = () =>
    /iphone|ipad|ipod/i.test(window.navigator.userAgent || '') && !window.MSStream;

  let deferredPrompt = null;

  function registerSW() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }

  function showInstallButtons(visible) {
    document.querySelectorAll('.pwa-install-btn').forEach((btn) => {
      btn.classList.toggle('hidden', !visible);
    });
  }

  function openIOSGuide() {
    if (document.getElementById('mts-ios-install-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'mts-ios-install-modal';
    modal.className = 'fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-sm w-full p-6 text-[#00234f] shadow-2xl border border-[#e2e8f0]">
        <div class="flex items-start justify-between gap-3 mb-3">
          <h3 class="text-lg font-extrabold tracking-tight">Install MyTopScore</h3>
          <button type="button" id="mts-ios-close" aria-label="Close" class="text-[#64748b] hover:text-[#00234f] text-xl leading-none font-bold px-1">&times;</button>
        </div>
        <p class="text-sm text-[#334155] leading-relaxed mb-4">Add MyTopScore to your iPhone or iPad Home Screen for quick, fullscreen play anytime.</p>
        <ol class="text-sm text-[#0f172a] space-y-2 list-decimal pl-5 mb-5">
          <li>Tap the <strong>Share</strong> icon in Safari's toolbar.</li>
          <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong> in the top-right corner.</li>
        </ol>
        <button type="button" id="mts-ios-ok" class="w-full bg-[#00234f] text-[#c4e2f5] font-bold text-xs uppercase tracking-widest py-2.5 rounded-lg hover:bg-[#0d3b75] transition-colors">Got it</button>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('#mts-ios-close').addEventListener('click', close);
    modal.querySelector('#mts-ios-ok').addEventListener('click', close);
  }

  function handleInstallClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(() => {
        deferredPrompt = null;
        if (isStandalone()) showInstallButtons(false);
      });
    } else if (isIOS()) {
      openIOSGuide();
    } else {
      // Fallback inline tooltip for browsers without beforeinstallprompt
      const msg = document.getElementById('mts-install-toast');
      if (msg) return;
      const toast = document.createElement('div');
      toast.id = 'mts-install-toast';
      toast.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 z-[10000] bg-[#00234f] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-xl';
      toast.textContent = 'Use your browser menu and select "Install app" or "Add to Home Screen".';
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 4000);
    }
  }

  function updateOfflineBanner() {
    let banner = document.getElementById('mts-offline-banner');
    if (navigator.onLine) {
      if (banner) banner.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'mts-offline-banner';
      banner.setAttribute('role', 'status');
      banner.className = 'fixed bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm z-[9999] bg-[#0f172a] text-[#fde047] border border-[#facc15]/40 text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg';
      banner.textContent = 'You are offline. Cached games and pages remain available.';
      document.body.appendChild(banner);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    registerSW();
    if (!isStandalone()) {
      showInstallButtons(true);
    } else {
      showInstallButtons(false);
    }
    document.querySelectorAll('.pwa-install-btn').forEach((btn) => {
      btn.addEventListener('click', handleInstallClick);
    });
    updateOfflineBanner();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone()) showInstallButtons(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    showInstallButtons(false);
  });

  window.addEventListener('online', updateOfflineBanner);
  window.addEventListener('offline', updateOfflineBanner);
})();
