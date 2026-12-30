const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
const LAST_UPDATED = '2026-12-25';

const sortedArticles = [...articles].sort((a, b) => String(b.date).localeCompare(String(a.date)));

const STUDIO_BIO =
  'In-house editorial and game team behind MyTopScore.com, operated by Golocale Media AI LLP (Mumbai, India). Builds all 21 original browser games and publishes playtested strategy guides, controls breakdowns, and HTML5 engineering notes.';

const PWA_HEAD_TAGS = `\t<link rel="manifest" href="/manifest.json">
\t<meta name="theme-color" content="#00234f">
\t<meta name="mobile-web-app-capable" content="yes">
\t<meta name="apple-mobile-web-app-capable" content="yes">
\t<link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">`;

const CSP_CONTENT = `
\t\tdefault-src 'self'; 
\t\tscript-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://*.googlesyndication.com https://*.googleadservices.com https://*.adtrafficquality.google https://*.google.com https://*.doubleclick.net https://fundingchoicesmessages.google.com; 
\t\tstyle-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; 
\t\tfont-src 'self' https://fonts.gstatic.com data:; 
\t\timg-src 'self' https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google https://*.doubleclick.net https://fundingchoicesmessages.google.com data: blob:; 
\t\tframe-src 'self' https://*.doubleclick.net https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com; 
\t\tconnect-src 'self' https://*.googlesyndication.com https://*.adtrafficquality.google https://*.doubleclick.net https://*.google.com https://cdn.jsdelivr.net https://fundingchoicesmessages.google.com;
\t\tmedia-src 'self';
\t`;

function ensureHeadExtras(html, { includeCsp = true } = {}) {
  let out = html;
  if (!out.includes('rel="manifest"')) {
    out = out.replace(/<\/head>/i, `${PWA_HEAD_TAGS}\n</head>`);
  }
  if (includeCsp) {
    if (/http-equiv="Content-Security-Policy"/i.test(out)) {
      out = out.replace(
        /<meta http-equiv="Content-Security-Policy" content="[\s\S]*?">/,
        `<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">`
      );
    } else {
      out = out.replace(
        /<link rel="stylesheet"/i,
        `<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">\n\t<link rel="stylesheet"`
      );
    }
  }
  return out;
}

function scrubBrand(str) {
  return String(str)
    .replace(/FreshPlay Arcade\s*\(MyTopScore\)/g, 'MyTopScore')
    .replace(/MyTopScore\s*\(FreshPlay Arcade\)/g, 'MyTopScore')
    .replace(/MyTopScore\s*\/\s*FreshPlay Arcade/g, 'MyTopScore')
    .replace(/FreshPlay Arcade\s*[-—|]\s*MyTopScore/g, 'MyTopScore')
    .replace(/FreshPlay Studios/g, 'MyTopScore')
    .replace(/FreshPlay Arcade/g, 'MyTopScore')
    .replace(/FreshPlay Editorial/g, 'MyTopScore Editorial')
    .replace(/\bFreshPlay\b/g, 'MyTopScore');
}

function langDataAttrs(g) {
  if (!g || !g.title_hi) return '';
  return ` data-title-en="${escapeHtml(g.title)}" data-title-hi="${escapeHtml(g.title_hi)}"`;
}

function descLangDataAttrs(g) {
  if (!g || !g.description_hi) return '';
  return ` data-desc-en="${escapeHtml(g.description)}" data-desc-hi="${escapeHtml(g.description_hi)}"`;
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getControlsLabel(game) {
  if (!game || !Array.isArray(game.how_to_play) || game.how_to_play.length === 0) {
    return 'Keyboard & Touch';
  }
  const allKeys = game.how_to_play
    .flatMap((item) => item.keys || [])
    .map((k) => String(k).toUpperCase());
  const hasTouch = allKeys.some((k) =>
    ['TOUCH', 'TAP', 'SWIPE', 'DRAG', 'HOLD TOUCH', 'TAP SIDES', 'SWIPE UP', 'SWIPE DOWN'].includes(k)
  );
  const hasMouse = allKeys.some((k) => ['MOUSE', 'CLICK', 'DRAG'].includes(k));
  const hasKeys = allKeys.some((k) =>
    ['SPACE', 'ARROWS', 'A', 'D', 'LEFT', 'RIGHT', 'LEFT/RIGHT', 'UP', 'DOWN'].includes(k)
  );
  if (hasKeys && hasTouch) return 'Keyboard & Touch';
  if (hasMouse && hasTouch) return 'Mouse & Touch';
  if (hasKeys && hasMouse) return 'Keyboard & Mouse';
  if (hasKeys) return 'Keyboard & Touch';
  if (hasTouch) return 'Mouse & Touch';
  return 'Keyboard & Touch';
}

function getEditorPicks() {
  const preferredIds = [
    'neon-blade-dash',
    'chroma-sort',
    'deep-dive',
    'cannon-basketball',
    'tower-defense-minimal',
  ];
  const byId = new Map(games.map((g) => [g.id, g]));
  const picks = preferredIds.map((id) => byId.get(id)).filter(Boolean);
  for (const g of games) {
    if (picks.length >= 5) break;
    if (!picks.includes(g)) picks.push(g);
  }
  return picks.slice(0, 5);
}

function getRelatedArticlesForGame(gameObj) {
  if (!gameObj) return sortedArticles.slice(0, 3);
  const titleLower = gameObj.title.toLowerCase();
  const catLower = gameObj.category.toLowerCase();
  const keywords = (gameObj.seo_keywords || []).map((k) => String(k).toLowerCase());

  const scored = sortedArticles.map((a) => {
    let score = 0;
    if (Array.isArray(a.related_games) && a.related_games.includes(gameObj.id)) {
      score += 100;
      if (a.related_games[0] === gameObj.id) score += 25;
    }
    const haystack = `${a.title} ${a.excerpt} ${a.category}`.toLowerCase();
    if (haystack.includes(titleLower)) score += 60;
    if (haystack.includes(catLower.split(' ')[0])) score += 15;
    for (const kw of keywords) {
      if (kw.length > 3 && haystack.includes(kw)) score += 5;
    }
    return { article: a, score };
  });

  scored.sort((x, y) => {
    if (y.score !== x.score) return y.score - x.score;
    return String(y.article.date).localeCompare(String(x.article.date));
  });

  return scored.slice(0, 3).map((s) => s.article);
}

function getRelatedArticlesForArticle(article) {
  const sameCat = sortedArticles.filter((a) => a.id !== article.id && a.category === article.category);
  const sharedGame = sortedArticles.filter(
    (a) =>
      a.id !== article.id &&
      !sameCat.includes(a) &&
      Array.isArray(a.related_games) &&
      Array.isArray(article.related_games) &&
      a.related_games.some((gid) => article.related_games.includes(gid))
  );
  const others = sortedArticles.filter(
    (a) => a.id !== article.id && !sameCat.includes(a) && !sharedGame.includes(a)
  );
  return [...sharedGame, ...sameCat, ...others].slice(0, 3);
}

function getInitials(name) {
  return String(name || 'FP')
    .split(/\s+/)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function stripAdSense(html) {
  let out = html;
  out = out.replace(
    /\s*<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*><\/script>/g,
    ''
  );
  out = out.replace(
    /\s*<link rel="preconnect" href="https:\/\/pagead2\.googlesyndication\.com">/g,
    ''
  );
  out = out.replace(
    /\s*<link rel="preconnect" href="https:\/\/googleads\.g\.doubleclick\.net">/g,
    ''
  );
  // Remove ad-slot wrappers containing adsbygoogle
  out = out.replace(
    /\s*<div class="flex justify-center w-full[^"]*">\s*<div class="ad-slot[\s\S]*?<\/div>\s*<\/div>/g,
    ''
  );
  out = out.replace(
    /\s*<div class="ad-slot[\s\S]*?<\/script>\s*<\/div>/g,
    ''
  );
  out = out.replace(/\s*<ins class="adsbygoogle"[\s\S]*?<\/ins>/g, '');
  out = out.replace(
    /\s*<script>\s*\(adsbygoogle\s*=\s*window\.adsbygoogle\s*\|\|\s*\[\]\)\.push\(\{\}\);\s*<\/script>/g,
    ''
  );
  return out;
}

function ensureNoindex(html, robotsContent = 'noindex, follow') {
  if (/<meta name="robots"[^>]*>/i.test(html)) {
    return html.replace(/<meta name="robots"[^>]*>/i, `<meta name="robots" content="${robotsContent}">`);
  }
  return html.replace(/<title>/, `<meta name="robots" content="${robotsContent}">\n\t<title>`);
}

function renderHeader(activeNav = '') {
  const navLinkClass = (key) =>
    activeNav === key
      ? 'text-[#48d1cc] transition-colors whitespace-nowrap'
      : 'hover:text-[#48d1cc] transition-colors whitespace-nowrap';

  const genreSlugs = ['puzzle', 'action', 'survival', 'endless-runner', 'physics-skill', 'strategy-idle'];
  const isGenreActive = genreSlugs.includes(activeNav);

  return `\t<header class="bg-[#00234f] border-b border-[#003d7a] relative z-50">
\t\t<div class="container mx-auto px-4 h-16 md:h-20 flex items-center justify-between gap-3">
\t\t\t<a href="/" class="flex items-center shrink-0 group" aria-label="MyTopScore Home">
\t\t\t\t<img src="/assets/images/logo.png" alt="MyTopScore logo" class="h-12 md:h-16 w-auto object-contain py-1">
\t\t\t</a>
\t\t\t<nav class="hidden lg:flex items-center gap-4 xl:gap-6 text-[11px] xl:text-xs font-semibold tracking-[0.14em] text-[#c4e2f5] uppercase" aria-label="Main Navigation">
\t\t\t\t<a href="/category/all" class="${navLinkClass('all')}">All Games</a>
\t\t\t\t<div id="genres-dropdown-wrapper" class="relative">
\t\t\t\t\t<button id="genres-menu-btn" type="button" aria-expanded="false" aria-controls="genres-menu-panel" class="flex items-center gap-1 uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer ${isGenreActive ? 'text-[#48d1cc]' : 'hover:text-[#48d1cc]'} transition-colors">
\t\t\t\t\t\tGenres
\t\t\t\t\t\t<svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"></path></svg>
\t\t\t\t\t</button>
\t\t\t\t\t<div id="genres-menu-panel" class="hidden absolute left-0 top-full mt-3 w-52 bg-white border border-[#cbd5e1] rounded-lg shadow-xl py-2 z-50 text-[#00234f]">
\t\t\t\t\t\t<a href="/category/puzzle" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Puzzle</a>
\t\t\t\t\t\t<a href="/category/action" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Action</a>
\t\t\t\t\t\t<a href="/category/survival" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Survival</a>
\t\t\t\t\t\t<a href="/category/endless-runner" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Endless Runner</a>
\t\t\t\t\t\t<a href="/category/physics-skill" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Physics &amp; Skill</a>
\t\t\t\t\t\t<a href="/category/strategy-idle" class="block px-4 py-2 text-xs font-semibold tracking-wider hover:bg-[#e0f0fc] transition-colors">Strategy &amp; Idle</a>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t\t<a href="/daily" class="${navLinkClass('daily')}">Daily</a>
\t\t\t\t<a href="/blog" class="${navLinkClass('blog')}">Blog</a>
\t\t\t\t<a href="/about" class="${navLinkClass('about')}">About</a>
\t\t\t\t<a href="/contact" class="${navLinkClass('contact')}">Contact</a>
\t\t\t</nav>
\t\t\t<div class="hidden lg:flex items-center gap-2 xl:gap-3 shrink-0">
\t\t\t\t<button type="button" class="mts-lang-toggle text-[11px] font-bold px-2.5 py-1.5 rounded border border-[#48d1cc]/50 text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] transition-colors cursor-pointer whitespace-nowrap" aria-label="हिंदी में देखें" aria-pressed="false">हिंदी</button>
\t\t\t\t<button type="button" class="pwa-install-btn hidden text-[11px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded bg-[#48d1cc] text-[#00234f] hover:bg-white transition-colors cursor-pointer whitespace-nowrap">Install</button>
\t\t\t\t<div class="search-container group">
\t\t\t\t\t<input type="text" id="global-search" placeholder="Search games..."
\t\t\t\t\t\tclass="search-input bg-[#003d7a] text-[#00234f] pl-4 pr-10 py-1.5 rounded outline-none text-xs font-mono border focus:border-[#48d1cc] placeholder:text-[#00234f]/60"
\t\t\t\t\t\taria-label="Search Games">
\t\t\t\t\t<svg class="search-icon w-5 h-5 text-[#94a3b8] group-hover:text-[#48d1cc]" fill="none" stroke="currentColor"
\t\t\t\t\t\tstroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
\t\t\t\t\t</svg>
\t\t\t\t\t<div id="search-dropdown" class="search-dropdown rounded-b" aria-live="polite"></div>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<div class="flex lg:hidden items-center gap-2">
\t\t\t\t<button type="button" class="mts-lang-toggle text-[11px] font-bold px-2 py-1 rounded border border-[#48d1cc]/50 text-[#c4e2f5]" aria-label="हिंदी में देखें" aria-pressed="false">हिंदी</button>
\t\t\t\t<button id="mobile-menu-btn" class="text-[#c4e2f5] p-1" aria-label="Toggle Menu">
\t\t\t\t\t<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"></path>
\t\t\t\t\t</svg>
\t\t\t\t</button>
\t\t\t</div>
\t\t</div>
\t</header>
\t<div id="mobile-menu-backdrop"
\t\tclass="fixed inset-0 bg-white/90 z-[60] hidden opacity-0 transition-opacity duration-300" aria-hidden="true"></div>
\t<nav id="mobile-menu"
\t\tclass="fixed inset-y-0 right-0 w-[300px] max-w-full bg-white border-l border-[#e2e8f0] z-[70] transform translate-x-full transition-transform duration-300 ease-in-out flex flex-col pt-5 overflow-y-auto"
\t\taria-label="Mobile Navigation">
\t\t<div class="flex justify-end px-4 mb-2">
\t\t\t<button id="mobile-menu-close" class="text-[#64748b] hover:text-[#00234f]" aria-label="Close Menu">
\t\t\t\t<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path>
\t\t\t\t</svg>
\t\t\t</button>
\t\t</div>
\t\t<div class="px-6 mb-6">
\t\t\t<form action="/category/all" method="get" class="relative">
\t\t\t\t<input type="text" name="q" placeholder="SEARCH GAMES..."
\t\t\t\t\tclass="w-full bg-transparent border-b border-[#cbd5e1] focus:border-[#48d1cc] pt-2 pb-2 pl-0 pr-10 text-sm font-mono text-[#00234f] placeholder:text-[#00234f]/60 outline-none tracking-widest transition-colors"
\t\t\t\t\taria-label="Search Games Mobile">
\t\t\t\t<button type="submit" class="absolute right-0 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#48d1cc]"
\t\t\t\t\taria-label="Submit Search">
\t\t\t\t\t<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
\t\t\t\t\t</svg>
\t\t\t\t</button>
\t\t\t</form>
\t\t</div>
\t\t<div class="flex flex-col gap-1 text-sm font-semibold tracking-widest text-[#64748b] uppercase px-2 pb-6">
\t\t\t<a href="/category/all" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">All Games</a>
\t\t\t<a href="/daily" class="text-[#0e7490] hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Daily Challenge</a>
\t\t\t<a href="/category/puzzle" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Puzzle</a>
\t\t\t<a href="/category/action" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Action</a>
\t\t\t<a href="/category/survival" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Survival</a>
\t\t\t<a href="/category/endless-runner" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Endless Runner</a>
\t\t\t<a href="/category/physics-skill" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Physics &amp; Skill</a>
\t\t\t<a href="/category/strategy-idle" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Strategy &amp; Idle</a>
\t\t\t<a href="/blog" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Gaming Blog</a>
\t\t\t<a href="/about" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">About Us</a>
\t\t\t<a href="/contact" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-2.5 rounded transition-colors">Contact</a>
\t\t\t<button type="button" class="pwa-install-btn hidden mx-4 mt-3 bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] px-4 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-colors">Install App</button>
\t\t</div>
\t</nav>`;
}

function renderFooter() {
  return `\t<footer class="bg-[#00234f] border-t border-[#003d7a] pt-12 pb-6 mt-auto">
\t\t<div class="container mx-auto px-4">
\t\t\t<div class="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-[#c4e2f5] text-sm">
\t\t\t\t<div class="md:col-span-1 flex flex-col items-start gap-4">
\t\t\t\t\t<a href="/" class="flex items-center group" aria-label="MyTopScore Home">
\t\t\t\t\t\t<img src="/assets/images/logo.png" alt="MyTopScore logo" class="h-14 md:h-16 w-auto object-contain py-1">
\t\t\t\t\t</a>
\t\t\t\t\t<p class="text-xs max-w-sm leading-relaxed text-[#94a3b8]">MyTopScore — Free instant HTML5 browser games operated by Golocale Media AI LLP (Mumbai, India). Play across puzzle, action, survival, endless runner, physics, and strategy genres with zero downloads.</p>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h4 class="text-[#c4e2f5] font-bold text-xs tracking-widest uppercase mb-4 border-l border-[#48d1cc] pl-2 font-liberation">Featured Games</h4>
\t\t\t\t\t<ul class="space-y-1.5 text-xs text-[#94a3b8]">
\t\t\t\t\t\t<li><a href="/game/quick-cricket" class="hover:text-[#48d1cc] transition-colors">Quick Cricket</a></li>
\t\t\t\t\t\t<li><a href="/game/neon-blade-dash" class="hover:text-[#48d1cc] transition-colors">Neon Blade Dash</a></li>
\t\t\t\t\t\t<li><a href="/game/chroma-sort" class="hover:text-[#48d1cc] transition-colors">Chroma Sort</a></li>
\t\t\t\t\t\t<li><a href="/game/block-unblock" class="hover:text-[#48d1cc] transition-colors">Block Unblock</a></li>
\t\t\t\t\t\t<li><a href="/game/deep-dive" class="hover:text-[#48d1cc] transition-colors">Deep Dive</a></li>
\t\t\t\t\t\t<li><a href="/game/tower-defense-minimal" class="hover:text-[#48d1cc] transition-colors">Tower Defense Minimal</a></li>
\t\t\t\t\t</ul>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h4 class="text-[#c4e2f5] font-bold text-xs tracking-widest uppercase mb-4 border-l border-[#48d1cc] pl-2 font-liberation">Categories &amp; Guides</h4>
\t\t\t\t\t<ul class="space-y-1.5 text-xs text-[#94a3b8]">
\t\t\t\t\t\t<li><a href="/category/all" class="hover:text-[#48d1cc] transition-colors">All Games Library (${games.length})</a></li>
\t\t\t\t\t\t<li><a href="/daily" class="hover:text-[#48d1cc] transition-colors">Daily Challenge</a></li>
\t\t\t\t\t\t<li><a href="/category/puzzle" class="hover:text-[#48d1cc] transition-colors">Puzzle Games</a></li>
\t\t\t\t\t\t<li><a href="/category/action" class="hover:text-[#48d1cc] transition-colors">Action Games</a></li>
\t\t\t\t\t\t<li><a href="/category/survival" class="hover:text-[#48d1cc] transition-colors">Survival Games</a></li>
\t\t\t\t\t\t<li><a href="/category/endless-runner" class="hover:text-[#48d1cc] transition-colors">Endless Runner Games</a></li>
\t\t\t\t\t\t<li><a href="/category/physics-skill" class="hover:text-[#48d1cc] transition-colors">Physics &amp; Skill Games</a></li>
\t\t\t\t\t\t<li><a href="/category/strategy-idle" class="hover:text-[#48d1cc] transition-colors">Strategy &amp; Idle Games</a></li>
\t\t\t\t\t\t<li><a href="/blog" class="hover:text-[#48d1cc] transition-colors">Strategy Guides (${articles.length})</a></li>
\t\t\t\t\t</ul>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h4 class="text-[#c4e2f5] font-bold text-xs tracking-widest uppercase mb-4 border-l border-[#48d1cc] pl-2 font-liberation">Company &amp; Trust</h4>
\t\t\t\t\t<ul class="space-y-1.5 text-xs text-[#94a3b8]">
\t\t\t\t\t\t<li><a href="/about" class="hover:text-[#48d1cc] transition-colors">About MyTopScore</a></li>
\t\t\t\t\t\t<li><a href="/contact" class="hover:text-[#48d1cc] transition-colors">Contact &amp; Support</a></li>
\t\t\t\t\t\t<li><a href="/terms" class="hover:text-[#48d1cc] transition-colors">Terms of Service</a></li>
\t\t\t\t\t\t<li><a href="/privacy-policy" class="hover:text-[#48d1cc] transition-colors">Privacy Policy</a></li>
\t\t\t\t\t\t<li><a href="mailto:support@mytopscore.com" class="hover:text-[#48d1cc] transition-colors">support@mytopscore.com</a></li>
\t\t\t\t\t</ul>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<div class="border-t border-[#003d7a] pt-6 flex flex-col md:flex-row items-center justify-between text-xs text-[#c4e2f5] font-mono tracking-wider">
\t\t\t\t<p>&copy; 2026 MyTopScore · Golocale Media AI LLP (Mumbai, India). All rights reserved.</p>
\t\t\t\t<div class="flex gap-6 mt-4 md:mt-0 items-center text-[11px] text-[#94a3b8]">
\t\t\t\t\t<a href="/about" class="hover:text-[#48d1cc] transition-colors">Company Info</a>
\t\t\t\t\t<a href="/blog" class="hover:text-[#48d1cc] transition-colors">Editorial Guides</a>
\t\t\t\t\t<a href="/contact" class="hover:text-[#48d1cc] transition-colors">Report a Bug</a>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</footer>`;
}

// ==========================================
// 1. GENERATE HOMEPAGE (/index.html)
// ==========================================
function generateHomepage() {
  const featuredIds = ['quick-cricket', 'chroma-sort'];
  const featuredGames = featuredIds
    .map((id) => games.find((g) => g.id === id))
    .filter(Boolean);
  const featuredSet = new Set(featuredGames.map((g) => g.id));
  const remainingGames = games.filter((g) => !featuredSet.has(g.id));

  const featuredHtml = featuredGames
    .map(
      (g) => `
\t\t\t\t\t\t<a href="/game/${g.id}" class="flex bg-white border border-[#e2e8f0] rounded-[12px] overflow-hidden card-glow group transition-all">
\t\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-1/3 object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t\t\t\t<div class="w-2/3 p-4 md:p-5 flex flex-col justify-center">
\t\t\t\t\t\t\t\t<span class="text-[#0e7490] text-[10px] font-mono font-bold uppercase mb-1 tracking-wider">${escapeHtml(g.category)} · Free HTML5</span>
\t\t\t\t\t\t\t\t<h3 class="font-bold text-[#00234f] uppercase group-hover:text-[#48d1cc] transition-colors truncate mb-1.5"${langDataAttrs(g)}>${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t\t\t<p class="text-xs text-[#475569] line-clamp-2 mb-2 leading-relaxed"${descLangDataAttrs(g)}>${escapeHtml(g.description)}</p>
\t\t\t\t\t\t\t\t<span class="text-[10px] font-mono text-[#64748b]">Controls: ${escapeHtml(getControlsLabel(g))} · Instant Play</span>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</a>`
    )
    .join('\n');

  const allGamesHtml = remainingGames
    .map(
      (g) => `
\t\t\t\t\t\t<a href="/game/${g.id}" class="game-card card-glow bg-white rounded-[12px] overflow-hidden flex flex-col border border-[#e2e8f0] transition-all">
\t\t\t\t\t\t\t<div class="aspect-video w-full bg-[#111] relative overflow-hidden group">
\t\t\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover opacity-100 group-hover:opacity-100 transition-opacity" loading="lazy">
\t\t\t\t\t\t\t\t<div class="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
\t\t\t\t\t\t\t\t\t<span class="text-[#48d1cc] font-mono text-xs uppercase tracking-widest border border-[#48d1cc] px-2 py-1 bg-black/50 backdrop-blur-sm shadow-[0_0_10px_rgba(72,209,204,0.2)]">Play Now</span>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t<div class="p-2 pl-3 flex items-center">
\t\t\t\t\t\t\t\t<div class="flex-1 min-w-0 pr-2">
\t\t\t\t\t\t\t\t\t<h3 class="font-bold text-sm text-[#00234f] truncate"${langDataAttrs(g)}>${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t\t\t\t<p class="text-[10px] text-[#64748b] font-mono mt-0.5 uppercase tracking-wider">${escapeHtml(g.category)}</p>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded-lg flex items-center justify-center shrink-0"><svg class="w-5 h-5 text-[#c4e2f5]" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</a>`
    )
    .join('\n');

  const categoryCounts = games.reduce((acc, g) => {
    acc[g.category] = (acc[g.category] || 0) + 1;
    return acc;
  }, {});

  const hotCategoriesHtml = Object.entries(categoryCounts)
    .map(
      ([cat, count]) => `
\t\t\t\t\t\t\t<li>
\t\t\t\t\t\t\t\t<a href="/category/${slugify(cat)}" class="flex justify-between items-center py-2 px-1 rounded hover:bg-[#e0f0fc] text-[#00234f] hover:text-[#00234f] transition-colors">
\t\t\t\t\t\t\t\t\t<span class="uppercase">${escapeHtml(cat)}</span>
\t\t\t\t\t\t\t\t\t<span class="bg-[#00234f] text-[#f0f4f8] px-1.5 py-0.5 rounded text-[10px]">${count}</span>
\t\t\t\t\t\t\t\t</a>
\t\t\t\t\t\t\t</li>`
    )
    .join('\n');

  const editorPicks = getEditorPicks();
  const opacityClasses = [
    'drop-shadow-[0_0_8px_rgba(72,209,204,0.5)]',
    'opacity-85',
    'opacity-70',
    'opacity-55',
    'opacity-45',
  ];

  const editorPicksHtml = editorPicks
    .map(
      (g, index) => `
\t\t\t\t\t\t\t<a href="/game/${g.id}" class="flex items-center gap-4 group transition-colors hover:bg-[#c4e2f5]/50 p-1.5 rounded">
\t\t\t\t\t\t\t\t<span class="text-3xl font-extrabold text-[#0e7490] font-mono italic w-8 text-right ${opacityClasses[index]}">${index + 1}</span>
\t\t\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-16 h-12 rounded object-cover border border-[#e2e8f0] group-hover:border-[#48d1cc]" loading="lazy">
\t\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t\t<h4 class="text-xs font-bold text-[#00234f] uppercase group-hover:text-[#0e7490] transition-colors line-clamp-1">${escapeHtml(g.title)}</h4>
\t\t\t\t\t\t\t\t\t<p class="text-[9px] text-[#64748b] font-mono uppercase tracking-wider mt-0.5">${escapeHtml(g.category)}</p>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t</a>`
    )
    .join('\n');

  const latestArticlesHtml = sortedArticles
    .slice(0, 6)
    .map(
      (a) => `
\t\t\t\t\t<a href="/blog/${a.id}" class="group bg-white rounded-lg border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 flex flex-col">
\t\t\t\t\t\t<div class="aspect-video bg-[#c4e2f5] overflow-hidden">
\t\t\t\t\t\t\t<img src="${a.thumbnail}" alt="${escapeHtml(a.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="p-5 flex-1 flex flex-col">
\t\t\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(a.category)} · ${a.date} · ${escapeHtml(a.read_time || '6 min read')}</span>
\t\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-2 mb-2 group-hover:text-[#0e7490] transition-colors">${escapeHtml(a.title)}</h3>
\t\t\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed line-clamp-3 flex-1">${escapeHtml(a.excerpt)}</p>
\t\t\t\t\t\t\t<div class="mt-4 pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-[10px] font-mono">
\t\t\t\t\t\t\t\t<span class="text-[#64748b]">By ${escapeHtml(a.author)}</span>
\t\t\t\t\t\t\t\t<span class="font-bold text-[#00234f] uppercase tracking-wider group-hover:text-[#0e7490]">Read Guide →</span>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</a>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">

<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
\t<title>MyTopScore — ${games.length} Free Online HTML5 Browser Games &amp; Guides</title>
\t<meta name="description"
\t\tcontent="Play ${games.length} free HTML5 browser games on MyTopScore, operated by Golocale Media AI LLP (Mumbai, India). Instant play across Puzzle, Action, Survival, Endless Runner, Physics, and Strategy genres plus original guides.">
\t<link rel="canonical" href="https://mytopscore.com/">
\t<meta property="og:title" content="MyTopScore — ${games.length} Free Online HTML5 Browser Games">
\t<meta property="og:description" content="Play ${games.length} free HTML5 browser games instantly on MyTopScore, including Quick Cricket, Chroma Sort, and Neon Blade Dash. Zero downloads or sign-ups.">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="MyTopScore — Free Online HTML5 Browser Games">
\t<meta name="twitter:description" content="Play ${games.length} free HTML5 games instantly in your browser. Cricket, Puzzle, Action, Survival, Physics &amp; Strategy.">
\t<meta name="twitter:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="https://mytopscore.com/">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="preconnect" href="https://pagead2.googlesyndication.com">
\t<link rel="preconnect" href="https://googleads.g.doubleclick.net">
\t<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717"
\t\tcrossorigin="anonymous"></script>
\t<script type="application/ld+json">
\t{
\t\t"@context": "https://schema.org",
\t\t"@type": "WebSite",
\t\t"name": "MyTopScore",
\t\t"url": "https://mytopscore.com/",
\t\t"description": "Play ${games.length} free HTML5 games instantly on MyTopScore. Puzzle, Action, Survival, Physics, Endless Runner, and Strategy browser games with zero downloads and original player guides.",
\t\t"publisher": {
\t\t\t"@type": "Organization",
\t\t\t"name": "Golocale Media AI LLP",
\t\t\t"alternateName": "MyTopScore",
\t\t\t"url": "https://mytopscore.com/about",
\t\t\t"address": {
\t\t\t\t"@type": "PostalAddress",
\t\t\t\t"addressLocality": "Mumbai",
\t\t\t\t"addressRegion": "Maharashtra",
\t\t\t\t"addressCountry": "IN"
\t\t\t}
\t\t},
\t\t"potentialAction": {
\t\t\t"@type": "SearchAction",
\t\t\t"target": "https://mytopscore.com/category/all?q={search_term_string}",
\t\t\t"query-input": "required name=search_term_string"
\t\t}
\t}
\t</script>
</head>

<body class="flex flex-col min-h-screen fp-ready">
${renderHeader('')}
\t<main class="flex-grow container mx-auto px-4 py-6">
\t\t<!-- Clean Semantic Page Header (No Heavy Banner) -->
\t\t<div class="mb-6 pb-4 border-b border-[#93c5fd]/60 flex flex-col md:flex-row md:items-end justify-between gap-3">
\t\t\t<div>
\t\t\t\t<h1 class="text-xl md:text-2xl font-bold text-[#00234f] uppercase tracking-wider font-liberation">MyTopScore — Free Online HTML5 Browser Games &amp; Guides</h1>
\t\t\t\t<p class="text-xs text-[#334155] mt-1">${games.length} instant-play browser games operated by Golocale Media AI LLP (Mumbai, India) — no downloads, no sign-ups, shareable score cards.</p>
\t\t\t</div>
\t\t\t<div class="flex flex-wrap items-center gap-2 shrink-0">
\t\t\t\t<a href="/daily" class="text-[11px] font-mono font-bold uppercase tracking-wider bg-[#48d1cc] text-[#00234f] hover:bg-white px-3.5 py-2 rounded transition-colors">Daily Challenge</a>
\t\t\t\t<a href="/category/all" class="text-[11px] font-mono font-bold uppercase tracking-wider bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] px-3.5 py-2 rounded transition-colors">All ${games.length} Games</a>
\t\t\t\t<a href="/blog" class="text-[11px] font-mono font-bold uppercase tracking-wider bg-white text-[#00234f] border border-[#cbd5e1] hover:border-[#48d1cc] px-3.5 py-2 rounded transition-colors">${articles.length} Guides</a>
\t\t\t</div>
\t\t</div>

\t\t<!-- Main + Sidebar Layout -->
\t\t<div class="flex flex-col lg:flex-row gap-6">
\t\t\t<div class="w-full lg:w-3/4 flex flex-col gap-8">
\t\t\t\t<!-- Featured Picks Section -->
\t\t\t\t<section>
\t\t\t\t\t<div class="flex items-center justify-between mb-4 border-b border-[#e2e8f0] pb-2">
\t\t\t\t\t\t<h2 class="text-lg font-bold flex items-center gap-2 uppercase tracking-widest text-[#00234f] font-liberation">
\t\t\t\t\t\t\t<svg class="w-5 h-5 text-[#0e7490]" fill="currentColor" viewBox="0 0 20 20">
\t\t\t\t\t\t\t\t<path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
\t\t\t\t\t\t\t</svg>
\t\t\t\t\t\t\tFeatured Games
\t\t\t\t\t\t</h2>
\t\t\t\t\t\t<a href="/category/all" class="text-[11px] font-mono text-[#00234f] hover:text-[#0e7490] uppercase tracking-widest font-bold">Full Library →</a>
\t\t\t\t\t</div>
\t\t\t\t\t<div id="trending-grid" data-static-rendered="true" class="grid grid-cols-1 md:grid-cols-2 gap-4">
${featuredHtml}
\t\t\t\t\t</div>
\t\t\t\t</section>

\t\t\t\t<!-- All Games Section -->
\t\t\t\t<section>
\t\t\t\t\t<div class="flex items-center justify-between mb-4 border-b border-[#e2e8f0] pb-2">
\t\t\t\t\t\t<h2 class="text-lg font-bold flex items-center gap-2 uppercase tracking-widest text-[#00234f] font-liberation">
\t\t\t\t\t\t\tAll Original Games
\t\t\t\t\t\t</h2>
\t\t\t\t\t\t<span id="game-count" class="text-[10px] font-mono text-[#475569] uppercase tracking-widest">${remainingGames.length} More Titles</span>
\t\t\t\t\t</div>
\t\t\t\t\t<div id="all-games-grid" data-static-rendered="true" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-4">
${allGamesHtml}
\t\t\t\t\t</div>
\t\t\t\t</section>

\t\t\t\t<!-- Single Non-Intrusive Ad Slot Below Substantial Game Content -->
\t\t\t\t<div class="flex justify-center w-full my-2">
\t\t\t\t\t<div class="ad-slot ad-leaderboard w-full max-w-3xl" aria-label="Advertisement">
\t\t\t\t\t\t<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7922397649195717"
\t\t\t\t\t\t\tdata-ad-slot="3136452347" data-ad-format="horizontal" data-full-width-responsive="true"></ins>
\t\t\t\t\t\t<script>
\t\t\t\t\t\t\t(adsbygoogle = window.adsbygoogle || []).push({});
\t\t\t\t\t\t</script>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</div>

\t\t\t<aside class="w-full lg:w-1/4">
\t\t\t\t<div class="flex flex-col gap-6 lg:sticky lg:top-20">
\t\t\t\t\t<div class="bg-white border border-[#e2e8f0] rounded p-5">
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-4 border-l-2 border-[#48d1cc] pl-3 font-liberation">
\t\t\t\t\t\t\tGame Categories</h3>
\t\t\t\t\t\t<ul class="space-y-1 text-xs font-mono">
${hotCategoriesHtml}
\t\t\t\t\t\t</ul>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="bg-white border border-[#e2e8f0] rounded p-5">
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-4 border-l-2 border-[#48d1cc] pl-3 font-liberation">
\t\t\t\t\t\t\tEditor&apos;s Picks</h3>
\t\t\t\t\t\t<div class="space-y-4">
${editorPicksHtml}
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</aside>
\t\t</div>

\t\t<!-- Latest Gaming Guides & Editorial Articles Section -->
\t\t<section class="mt-14 pt-10 border-t border-[#93c5fd]/60">
\t\t\t<div class="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-2">
\t\t\t\t<div>
\t\t\t\t\t<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-3">
\t\t\t\t\t\tLatest Strategy Guides, Devlogs &amp; Editorial Articles
\t\t\t\t\t</h2>
\t\t\t\t\t<p class="text-xs text-[#334155] mt-1 pl-4">Original mechanics breakdowns, high-score strategies, and HTML5 engineering notes authored by the MyTopScore team.</p>
\t\t\t\t</div>
\t\t\t\t<a href="/blog" class="text-xs font-bold text-[#00234f] hover:text-[#0e7490] uppercase tracking-widest font-mono shrink-0">View All ${articles.length} Guides →</a>
\t\t\t</div>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
${latestArticlesHtml}
\t\t\t</div>
\t\t</section>
\t</main>

\t<!-- Studio & Platform Overview Section -->
\t<section class="bg-[#f0f4f8] border-t border-[#e2e8f0] py-16 mt-12">
\t\t<div class="container mx-auto px-4 max-w-5xl">
\t\t\t<div class="text-center mb-12">
\t\t\t\t<h2 class="text-2xl md:text-3xl font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-4">About MyTopScore</h2>
\t\t\t\t<p class="text-[#475569] text-sm md:text-base max-w-2xl mx-auto leading-relaxed">An HTML5 browser gaming portal and strategy publication operated by Golocale Media AI LLP (Mumbai, India) — zero downloads, zero forced sign-ups, and shareable high-score cards.</p>
\t\t\t</div>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">Fast Browser Engine</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">Every game on MyTopScore runs directly in HTML5 Canvas or Phaser 3. Play on desktop, tablet, or smartphone browsers without installing plugins, downloading apps, or creating accounts.</p>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">Playtested Strategy Guides</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">Alongside our ${games.length} titles, our <a href="/about" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">editorial &amp; engineering team</a> publishes ${articles.length} original strategy breakdowns, physics primers, and controls guides.</p>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">Local Saves &amp; Transparency</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">MyTopScore requires no user accounts or passwords. High scores and Daily Challenge streaks stay locally in your browser via <code class="bg-[#f0f4f8] px-1 rounded">localStorage</code>, and our <a href="/privacy-policy" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Privacy Policy</a> clearly explains ad cookies and opt-outs.</p>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-8">
\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-4 font-liberation">Explore Our Six Gameplay Genres</h3>
\t\t\t\t<div class="text-[#475569] text-xs leading-relaxed space-y-4">
\t\t\t\t\t<p><strong class="text-[#00234f]">MyTopScore.com</strong> is operated by <strong class="text-[#00234f]">Golocale Media AI LLP (Mumbai, India)</strong> to give players fast, free web games backed by honest, accurate guides.</p>
\t\t\t\t\t<p>Our library spans six genres: <a href="/category/puzzle" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Puzzle</a> games that challenge spatial reasoning and logic, <a href="/category/action" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Action</a> titles including Quick Cricket that reward clean timing, <a href="/category/survival" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Survival</a> adventures focused on hazard navigation and resource management, <a href="/category/endless-runner" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Endless Runner</a> courses for fast-paced runs, <a href="/category/physics-skill" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Physics &amp; Skill</a> challenges built around trajectories, and <a href="/category/strategy-idle" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Strategy &amp; Idle</a> games for players who enjoy compounding upgrades and wave tactics.</p>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</section>
${renderFooter()}
\t<script src="/assets/js/pwa.js" defer></script>
\t<script src="/assets/js/main.js" defer></script>
</body>

</html>
`;

  fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
}

// ==========================================
// 2. GENERATE DEDICATED CATEGORY PAGES (/category/*.html & /explore.html)
// ==========================================
const CATEGORY_META = {
  all: {
    slug: 'all',
    name: 'All Games',
    heading: `Explore All ${games.length} Free HTML5 Browser Games`,
    title: 'All Free Online HTML5 Games — Play Instantly | MyTopScore',
    description:
      `Browse and play all ${games.length} free HTML5 browser games on MyTopScore. Filter by Action, Puzzle, Survival, Physics & Skill, Endless Runner, and Strategy & Idle.`,
    intro: [
      `Welcome to the complete MyTopScore game directory. Every title in our ${games.length}-game collection runs directly in your web browser via HTML5 Canvas and Phaser with zero downloads, plugins, or accounts required.`,
      'Use the category navigation below to explore games across all six genres: Action, Puzzle, Endless Runner, Survival, Physics & Skill, and Strategy & Idle. Each game page includes instant browser play, controls breakdowns, and shareable high-score cards.',
    ],
  },
  puzzle: {
    slug: 'puzzle',
    name: 'Puzzle',
    heading: 'Free Brain & Logic Puzzle Browser Games',
    title: 'Free Online Puzzle Games — Water Sort, Unblock & Merge | MyTopScore',
    description:
      'Challenge your brain with free HTML5 puzzle games on MyTopScore. Play Chroma Sort (Water Sort), Block Unblock (Unblock Me), Light Linker, and Hexa Merge.',
    intro: [
      'Puzzle games on MyTopScore reward spatial reasoning, pattern recognition, and multi-step planning. Every puzzle introduces its core rules right away so you can jump straight into solving.',
      'Untangle sliding blocks in Block Unblock, route non-intersecting neon streams in Light Linker, merge matching hexagonal tiles in Hexa Merge, or sort colorful liquids in Chroma Sort.',
    ],
  },
  action: {
    slug: 'action',
    name: 'Action',
    heading: 'Free Fast-Paced Action & Cricket Browser Games',
    title: 'Free Online Action Games — Quick Cricket & Reflex Arcade | MyTopScore',
    description:
      'Test your timing and reflexes with free HTML5 action games on MyTopScore. Play Quick Cricket, Neon Blade Dash, Orbit Striker, Hyper Hexagon, and Glitch Jumper.',
    intro: [
      'Our Action category focuses on crisp browser responsiveness and instant restarts. Smash a 1-over batting high score in Quick Cricket or slice neon waves in Neon Blade Dash with zero sign-ups.',
      'Rotate dual-polarity shields in Orbit Striker, thread your ship through collapsing hexagonal mazes in Hyper Hexagon, or time rhythm leaps in Glitch Jumper.',
    ],
  },
  survival: {
    slug: 'survival',
    name: 'Survival',
    heading: 'Free Survival & Hazard-Navigation Browser Games',
    title: 'Free Online Survival Games — Deep Dive & Space Scavenger | MyTopScore',
    description:
      'Test your endurance and resource management in free HTML5 survival games on MyTopScore. Play Deep Dive and Space Scavenger instantly in your browser.',
    intro: [
      'Survival games on MyTopScore combine hazard navigation with real-time resource management, pushing you to balance risk versus reward throughout every run.',
      'Descend into dark ocean trenches while watching your oxygen reserves in Deep Dive, or steer through asteroid fields collecting scrap in Space Scavenger.',
    ],
  },
  'physics-skill': {
    slug: 'physics-skill',
    name: 'Physics & Skill',
    heading: 'Free Physics & Precision Skill Browser Games',
    title: 'Free Physics & Skill Games — Pinball, Drift & Basketball | MyTopScore',
    description:
      'Master momentum, bank shots, and timing in free HTML5 physics and skill games on MyTopScore. Play Neon Pinball, Sling Drift, Stack Builder, and Cannon Basketball.',
    intro: [
      'Physics & Skill games reward players who read momentum, gravity, bounce angles, and release timing. Consistent 2D physics makes every bank shot and drift repeatable.',
      'Chain bumper hits in Neon Pinball, tether around tight corners in Sling Drift, stack swaying blocks in Stack Builder, or bank basketball shots off neon walls in Cannon Basketball.',
    ],
  },
  'endless-runner': {
    slug: 'endless-runner',
    name: 'Endless Runner',
    heading: 'Free Endless Runner & Speed Parkour Browser Games',
    title: 'Free Endless Runner Games — Neon Rider & Rooftop Parkour | MyTopScore',
    description:
      'Race across neon highways and cyberpunk rooftops in free HTML5 endless runner games on MyTopScore. Play Neon Rider and Rooftop Cyber Punk.',
    intro: [
      'Endless Runner games on MyTopScore generate fast procedural courses where speed rises steadily as you survive longer.',
      'Launch a glowing light cycle across highway gaps in Neon Rider, or vault and slide across rooftops in Rooftop Cyber Punk.',
    ],
  },
  'strategy-idle': {
    slug: 'strategy-idle',
    name: 'Strategy & Idle',
    heading: 'Free Strategy, Tower Defense & Idle Tycoon Browser Games',
    title: 'Free Strategy & Idle Games — Tower Defense & Miner | MyTopScore',
    description:
      'Build, merge, and defend in free HTML5 strategy and idle games on MyTopScore. Play Idle Arcade Tycoon, Merge Weapons, Tower Defense Minimal, and Clicker Miner.',
    intro: [
      'Strategy & Idle games reward smart placement, upgrades, and compounding progress saved directly in your browser.',
      'Grow a retro arcade floor in Idle Arcade Tycoon, merge stronger swords in Merge Weapons, defend lanes in Tower Defense Minimal, or automate mining in Clicker Miner.',
    ],
  },
};

function renderGameCard(g) {
  return `\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 group">
\t\t\t\t\t<div class="aspect-[4/3] bg-[#c4e2f5] overflow-hidden relative">
\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t\t\t<span class="absolute top-2 right-2 bg-[#00234f]/90 text-[#c4e2f5] text-[10px] font-bold px-2 py-0.5 rounded font-mono uppercase">Free HTML5</span>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="p-4">
\t\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(g.category)}</span>
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-1 group-hover:text-[#0e7490] transition-colors"${langDataAttrs(g)}>${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t<p class="text-xs text-[#475569] mt-1.5 line-clamp-2 leading-relaxed"${descLangDataAttrs(g)}>${escapeHtml(g.description)}</p>
\t\t\t\t\t\t<div class="flex items-center justify-between mt-4 pt-3 border-t border-[#e2e8f0]">
\t\t\t\t\t\t\t<span class="text-[10px] text-[#64748b] font-mono">${escapeHtml(getControlsLabel(g))}</span>
\t\t\t\t\t\t\t<a href="/game/${g.id}" class="bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] font-bold text-xs px-3 py-1.5 rounded uppercase tracking-wider font-mono transition-colors">Play Now</a>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t</div>`;
}

function buildCategoryPageHtml(catKey, { isFallbackExplore = false } = {}) {
  const meta = CATEGORY_META[catKey];
  const canonicalUrl = `https://mytopscore.com/category/${meta.slug}`;

  const categoriesMap = {};
  games.forEach((g) => {
    const s = slugify(g.category);
    if (!categoriesMap[s]) {
      categoriesMap[s] = { name: g.category, slug: s, list: [] };
    }
    categoriesMap[s].list.push(g);
  });

  const sectionsToRender =
    catKey === 'all'
      ? Object.values(categoriesMap)
      : [categoriesMap[catKey]].filter(Boolean);

  const sectionsHtml = sectionsToRender
    .map(
      (sec) => `
\t\t\t<section class="mb-12 explore-category-section" id="category-${sec.slug}" data-category="${escapeHtml(sec.name.toLowerCase())}">
\t\t\t\t<div class="flex justify-between items-center mb-6 pb-2 border-b border-[#cbd5e1]">
\t\t\t\t\t<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-3">${escapeHtml(sec.name)} Games (${sec.list.length})</h2>
\t\t\t\t\t${catKey === 'all' ? `<a href="/category/${sec.slug}" class="text-xs font-bold text-[#00234f] hover:text-[#0e7490] uppercase tracking-widest font-mono">Category Guide →</a>` : `<a href="/category/all" class="text-xs font-bold text-[#00234f] hover:text-[#0e7490] uppercase tracking-widest font-mono">View All ${games.length} Games →</a>`}
\t\t\t\t</div>
\t\t\t\t<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
${sec.list.map(renderGameCard).join('\n')}
\t\t\t\t</div>
\t\t\t</section>`
    )
    .join('\n');

  const otherCategoriesHtml =
    catKey === 'all'
      ? ''
      : `
\t\t\t<section class="mt-12 pt-10 border-t border-[#cbd5e1]">
\t\t\t\t<h2 class="text-lg font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-6 border-l-4 border-[#48d1cc] pl-3">Explore Other Game Categories</h2>
\t\t\t\t<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
${Object.values(categoriesMap)
  .filter((c) => c.slug !== catKey)
  .map(
    (c) => `
\t\t\t\t\t<a href="/category/${c.slug}" class="bg-white rounded-lg border border-[#e2e8f0] p-5 hover:border-[#48d1cc] hover:shadow-md transition-all group">
\t\t\t\t\t\t<div class="flex items-center justify-between mb-2">
\t\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase font-liberation group-hover:text-[#0e7490] transition-colors">${escapeHtml(c.name)} Games</h3>
\t\t\t\t\t\t\t<span class="bg-[#00234f] text-[#c4e2f5] text-[10px] font-mono px-2 py-0.5 rounded">${c.list.length} Games</span>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<p class="text-xs text-[#475569] line-clamp-2">${escapeHtml(CATEGORY_META[c.slug].description)}</p>
\t\t\t\t\t</a>`
  )
  .join('\n')}
\t\t\t\t</div>
\t\t\t</section>`;

  const categoryTabsHtml = Object.values(CATEGORY_META)
    .map((m) => {
      const count =
        m.slug === 'all'
          ? games.length
          : (categoriesMap[m.slug]?.list.length ?? 0);
      const isActive = m.slug === catKey;
      const cls = isActive
        ? 'bg-[#00234f] text-[#c4e2f5] border-[#00234f]'
        : 'bg-white text-[#00234f] border-[#cbd5e1] hover:border-[#48d1cc]';
      return `\t\t\t\t<a href="/category/${m.slug}" class="px-3.5 py-2 rounded border text-xs font-mono uppercase tracking-wider transition-colors ${cls}">${escapeHtml(m.name)} (${count})</a>`;
    })
    .join('\n');

  const selectOptionsHtml = Object.values(CATEGORY_META)
    .map(
      (m) =>
        `\t\t\t\t\t<option value="${m.slug}"${m.slug === catKey ? ' selected' : ''}>${escapeHtml(m.name === 'All Games' ? 'All Categories' : m.name)}</option>`
    )
    .join('\n');

  const itemListGames =
    catKey === 'all' ? games : categoriesMap[catKey]?.list || games;

  const schemaJson = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      publisher: {
        '@type': 'Organization',
        name: 'Golocale Media AI LLP',
        alternateName: 'MyTopScore',
        url: 'https://mytopscore.com/',
      },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: itemListGames.map((g, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: g.title,
          url: `https://mytopscore.com/game/${g.id}`,
        })),
      },
    },
    null,
    2
  );

  const adsScript = isFallbackExplore
    ? ''
    : `\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717" crossorigin="anonymous"></script>\n`;
  const robotsTag = isFallbackExplore
    ? `\t<meta name="robots" content="noindex, follow">\n`
    : '';

  return `<!DOCTYPE html>
<html lang="en">

<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
${robotsTag}\t<title>${escapeHtml(meta.title)}</title>
\t<meta name="description" content="${escapeHtml(meta.description)}">
\t<link rel="canonical" href="${canonicalUrl}">
\t<meta property="og:title" content="${escapeHtml(meta.title)}">
\t<meta property="og:description" content="${escapeHtml(meta.description)}">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="${canonicalUrl}">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="${escapeHtml(meta.title)}">
\t<meta name="twitter:description" content="${escapeHtml(meta.description)}">
\t<meta name="twitter:image" content="https://mytopscore.com/assets/images/logo.png">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
${adsScript}\t<script type="application/ld+json">
${schemaJson}
\t</script>
</head>

<body class="flex flex-col min-h-screen fp-ready">
${renderHeader(catKey)}
\t<main class="flex-grow container mx-auto px-4 py-8">
\t\t<nav class="text-xs text-[#475569] mb-4 font-mono" aria-label="Breadcrumb">
\t\t\t<a href="/" class="hover:text-[#00234f]">Home</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<a href="/category/all" class="hover:text-[#00234f]">Categories</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<span class="text-[#00234f] font-bold">${escapeHtml(meta.name)}</span>
\t\t</nav>

\t\t<div class="bg-white rounded-xl border border-[#e2e8f0] p-6 md:p-8 mb-8">
\t\t\t<h1 class="text-2xl md:text-3xl font-bold text-[#00234f] uppercase tracking-widest mb-4 font-liberation">${escapeHtml(meta.heading)}</h1>
\t\t\t<div class="space-y-3 text-xs md:text-sm text-[#475569] leading-relaxed">
${meta.intro.map((p) => `\t\t\t\t<p>${escapeHtml(p)}</p>`).join('\n')}
\t\t\t</div>
\t\t</div>

\t\t<!-- Category Quick Links & Filter -->
\t\t<div class="flex flex-col lg:flex-row gap-4 justify-between items-start lg:items-center bg-white p-4 rounded-lg border border-[#e2e8f0] mb-10">
\t\t\t<div class="flex flex-wrap gap-2">
${categoryTabsHtml}
\t\t\t</div>
\t\t\t<div class="flex items-center gap-3 w-full lg:w-auto justify-end">
\t\t\t\t<label for="category-filter" class="text-[#475569] font-mono text-xs uppercase tracking-widest shrink-0">Quick Jump:</label>
\t\t\t\t<select id="category-filter" title="Filter games by category"
\t\t\t\t\tclass="bg-[#c4e2f5] border border-[#cbd5e1] text-[#00234f] text-xs rounded px-3 py-2 outline-none focus:border-[#48d1cc] font-mono cursor-pointer uppercase">
${selectOptionsHtml}
\t\t\t\t</select>
\t\t\t</div>
\t\t</div>

\t\t<div id="categories-container" data-static-rendered="true" class="space-y-6">
${sectionsHtml}
\t\t</div>

${otherCategoriesHtml}
\t</main>

\t<!-- Category Guides Section for Editorial Value -->
\t<section class="bg-[#f0f4f8] border-t border-[#e2e8f0] py-16">
\t\t<div class="container mx-auto px-4 max-w-5xl">
\t\t\t<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-4 text-center">MyTopScore Genre Guides &amp; Player Resources</h2>
\t\t\t<p class="text-[#475569] text-sm text-center max-w-2xl mx-auto mb-10 leading-relaxed">Every game on MyTopScore launches directly in your browser with zero downloads. Dive deeper into mechanics and controls with our original guides.</p>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Puzzle &amp; Brain Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Our puzzle games challenge your logic, spatial reasoning, and pattern recognition. From color-sorting challenges like <a href="/game/chroma-sort" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Chroma Sort</a> to sliding block puzzles like <a href="/game/block-unblock" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Block Unblock</a> and hexagonal number merges in <a href="/game/hexa-merge" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Hexa Merge</a>.</p>
\t\t\t\t\t<a href="/blog/chroma-sort-algorithmic-solving-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Chroma Sort Solving Guide →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Action &amp; Cricket Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Test your timing in <a href="/game/quick-cricket" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Quick Cricket</a>, slice neon waves in <a href="/game/neon-blade-dash" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Neon Blade Dash</a>, deflect lasers in <a href="/game/orbit-striker" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Orbit Striker</a>, or dodge walls in <a href="/game/hyper-hexagon" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Hyper Hexagon</a>.</p>
\t\t\t\t\t<a href="/blog/tips-to-master-neon-blade-dash" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: 5 Tips to Master Neon Blade Dash →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Survival &amp; Endless Runners</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Push your endurance in <a href="/game/deep-dive" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Deep Dive</a> and <a href="/game/space-scavenger" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Space Scavenger</a>, or race across neon tracks in <a href="/game/neon-rider" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Neon Rider</a> and <a href="/game/rooftop-cyber-punk" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Rooftop Cyber Punk</a>.</p>
\t\t\t\t\t<a href="/blog/survival-games-strategy-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Survival Games Strategy Guide →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Physics, Strategy &amp; Idle Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Master momentum in <a href="/game/sling-drift" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Sling Drift</a> and <a href="/game/cannon-basketball" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Cannon Basketball</a>, or optimize wave layouts in <a href="/game/tower-defense-minimal" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Tower Defense Minimal</a> and <a href="/game/clicker-miner" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Clicker Miner</a>.</p>
\t\t\t\t\t<a href="/blog/tower-defense-minimal-wave-economy-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Tower Defense Wave Economy →</a>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</section>
${renderFooter()}
\t<script src="/assets/js/pwa.js" defer></script>
\t<script src="/assets/js/main.js" defer></script>
</body>

</html>
`;
}

function generateCategoryPages() {
  const categoryDir = path.join(ROOT, 'category');
  if (!fs.existsSync(categoryDir)) {
    fs.mkdirSync(categoryDir, { recursive: true });
  }
  for (const catKey of Object.keys(CATEGORY_META)) {
    const html = buildCategoryPageHtml(catKey, { isFallbackExplore: false });
    fs.writeFileSync(path.join(categoryDir, `${catKey}.html`), html, 'utf8');
  }
  // /explore.html is a non-indexed fallback shell (canonical is /category/all) — no AdSense!
  fs.writeFileSync(
    path.join(ROOT, 'explore.html'),
    buildCategoryPageHtml('all', { isFallbackExplore: true }),
    'utf8'
  );
}

// ==========================================
// 3. GENERATE QUICK CRICKET & ENHANCE ALL /game/*.html PAGES
// ==========================================
function ensureQuickCricketGamePage() {
  const qc = games.find((g) => g.id === 'quick-cricket');
  if (!qc) return;
  const targetPath = path.join(ROOT, 'game', 'quick-cricket.html');
  const related = games
    .filter((g) => g.id !== 'quick-cricket' && g.category === 'Action')
    .slice(0, 4);
  const relatedHtml = related
    .map(
      (g) => `
            <a href="/game/${g.id}" class="flex items-center gap-3 p-2 rounded hover:bg-[#f0f4f8] transition-colors group">
                <img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-14 h-14 rounded object-cover border border-[#e2e8f0]">
                <div>
                    <h4 class="text-xs font-bold text-[#00234f] uppercase tracking-wider group-hover:text-[#48d1cc] transition-colors">${escapeHtml(g.title)}</h4>
                    <span class="text-[10px] text-[#64748b] font-mono">${escapeHtml(g.category)}</span>
                </div>
            </a>`
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
\t<title>${escapeHtml(qc.seo_title)}</title>
\t<meta name="description" content="${escapeHtml(qc.description)}">
\t<link rel="canonical" href="https://mytopscore.com/game/quick-cricket">
\t<meta property="og:title" content="${escapeHtml(qc.seo_title)}">
\t<meta property="og:description" content="${escapeHtml(qc.description)}">
\t<meta property="og:image" content="https://mytopscore.com${qc.thumbnail_url}">
\t<meta property="og:type" content="game">
\t<meta property="og:url" content="https://mytopscore.com/game/quick-cricket">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="${escapeHtml(qc.seo_title)}">
\t<meta name="twitter:description" content="${escapeHtml(qc.description)}">
\t<meta name="twitter:image" content="https://mytopscore.com${qc.thumbnail_url}">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717" crossorigin="anonymous"></script>
\t<script type="application/ld+json">{}</script>
</head>
<body class="flex flex-col min-h-screen fp-ready">
${renderHeader('action')}
\t<div class="container mx-auto px-4 py-8">
\t\t<nav class="text-xs text-[#64748b] mb-6 font-mono" aria-label="Breadcrumb">
\t\t\t<a href="/" class="hover:text-[#48d1cc]">Home</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<a href="/category/action" class="hover:text-[#48d1cc]">Action</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<span class="text-[#00234f] font-bold">Quick Cricket</span>
\t\t</nav>
\t\t<main class="flex flex-col lg:flex-row gap-8">
\t\t\t<div class="w-full lg:w-3/4">
\t\t\t\t<div id="game-player-frame" class="relative aspect-video bg-[#0a0a0a] rounded-lg overflow-hidden border border-[#1a1a2e]">
\t\t\t\t\t<img id="game-hero-img" src="${qc.thumbnail_url}" alt="Quick Cricket game preview" class="absolute inset-0 w-full h-full object-cover opacity-70">
\t\t\t\t\t<div id="game-start-overlay" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 sm:gap-4 p-4 sm:p-6 text-center bg-black/35">
\t\t\t\t\t\t<h1 class="text-lg sm:text-2xl md:text-3xl font-bold text-white uppercase tracking-wider sm:tracking-widest font-liberation drop-shadow-lg text-center max-w-full break-words leading-tight">Quick Cricket</h1>
\t\t\t\t\t\t<button id="play-game-btn" class="bg-[#48d1cc] text-[#00234f] font-bold text-xs sm:text-sm px-6 sm:px-8 py-2.5 sm:py-3 rounded uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-2 cursor-pointer">
\t\t\t\t\t\t\t<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M5 3v18l15-9L5 3z"></path></svg> Play Now
\t\t\t\t\t\t</button>
\t\t\t\t\t</div>
\t\t\t\t\t<div id="phaser-game-container" class="absolute inset-0 z-20 hidden bg-black"></div>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-4 sm:p-6 md:p-8 mt-6">
\t\t\t\t\t<div class="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-[#e2e8f0] pb-6 mb-6 gap-4">
\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t<h2 class="text-2xl font-bold text-[#00234f] uppercase font-liberation tracking-wider">Quick Cricket</h2>
\t\t\t\t\t\t\t<p class="text-xs text-[#0e7490] font-mono mt-1 uppercase tracking-widest font-bold">By MyTopScore · Action Category · HTML5 Canvas</p>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="flex items-center gap-2 flex-wrap">
\t\t\t\t\t\t\t<span class="bg-[#c4e2f5] text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded">Keyboard &amp; Touch</span>
\t\t\t\t\t\t\t<button id="fullscreen-game-btn" type="button" class="bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded transition-colors cursor-pointer" aria-label="Toggle Fullscreen">Fullscreen</button>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t<h3 class="text-[#00234f] font-bold text-sm tracking-widest mb-3 uppercase font-liberation">Game Overview</h3>
\t\t\t\t\t\t\t<p class="text-[#64748b] text-xs leading-relaxed mb-3">Quick Cricket is a fast 1-over arcade batting game built for quick breaks on mobile and desktop browsers. You get 6 legal balls and 3 wickets under stadium floodlights to score as many runs as possible.</p>
\t\t\t\t\t\t\t<p class="text-[#64748b] text-xs leading-relaxed mb-3">Every delivery mixes up pace and trajectory — Fast, Spin, Bouncer, and the occasional Wide ball for a free run. Watch the shrinking timing ring and golden sweet-spot bar at the crease, then tap, click, or press Space to swing for singles, boundaries (4), or towering sixes (6).</p>
\t\t\t\t\t\t\t<p class="text-[#64748b] text-xs leading-relaxed">Swinging too early or missing altogether risks clean-bowling your stumps with flying bails. Your best score saves automatically in your browser, and after the over finishes you can share a "Beat my score" card on WhatsApp or Instagram.</p>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t<h3 class="text-[#00234f] font-bold text-sm tracking-widest mb-3 uppercase font-liberation">Controls &amp; How to Play</h3>
\t\t\t\t\t\t\t<ul class="text-xs text-[#64748b] space-y-2.5 font-mono">
\t\t\t\t\t\t\t\t<li class="flex items-center gap-3"><div class="flex gap-1"><span class="text-[#00234f] border border-[#00234f] bg-[#c4e2f5] px-2 py-0.5 rounded text-[11px] font-bold">TAP</span><span class="text-[#00234f] border border-[#00234f] bg-[#c4e2f5] px-2 py-0.5 rounded text-[11px] font-bold">CLICK</span></div><span class="uppercase text-[#00234f] text-[11px] font-bold tracking-widest">Swing the Bat</span></li>
\t\t\t\t\t\t\t\t<li class="flex items-center gap-3"><div class="flex gap-1"><span class="text-[#00234f] border border-[#00234f] bg-[#c4e2f5] px-2 py-0.5 rounded text-[11px] font-bold">SPACE</span></div><span class="uppercase text-[#00234f] text-[11px] font-bold tracking-widest">Time Your Shot</span></li>
\t\t\t\t\t\t\t</ul>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="border-t border-[#e2e8f0] pt-6 mb-6">
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-4">Game Mechanics</h3>
\t\t\t\t\t\t<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
\t\t\t\t\t\t\t<div class="bg-[#f0f4f8] rounded-lg p-4 text-center"><div class="text-2xl font-bold text-[#00234f]">6</div><div class="text-[10px] text-[#64748b] uppercase tracking-wider font-mono mt-1">Legal Balls / Over</div></div>
\t\t\t\t\t\t\t<div class="bg-[#f0f4f8] rounded-lg p-4 text-center"><div class="text-2xl font-bold text-[#00234f]">3</div><div class="text-[10px] text-[#64748b] uppercase tracking-wider font-mono mt-1">Wickets</div></div>
\t\t\t\t\t\t\t<div class="bg-[#f0f4f8] rounded-lg p-4 text-center"><div class="text-2xl font-bold text-[#00234f]">4</div><div class="text-[10px] text-[#64748b] uppercase tracking-wider font-mono mt-1">Delivery Types</div></div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="border-t border-[#e2e8f0] pt-6 space-y-4 text-xs text-[#64748b] leading-relaxed">
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation">Batting Tips for Big Overs</h3>
\t\t\t\t\t\t<h4 class="font-bold text-[#00234f] mb-1 text-xs uppercase tracking-wider">Watch the Ball Label</h4>
\t\t\t\t\t\t<p>Each delivery announces its style before release. Fast balls arrive quicker than Spin deliveries, while Bouncers climb steeply — adjust your swing slightly later against Spin so you meet the ball inside the gold zone.</p>
\t\t\t\t\t\t<h4 class="font-bold text-[#00234f] mb-1 text-xs uppercase tracking-wider">Leave Wide Deliveries</h4>
\t\t\t\t\t\t<p>Wide balls add a bonus run and do not consume one of your six legal deliveries. Recognizing them early saves your wickets and pushes a 30+ over within reach.</p>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<aside class="w-full lg:w-1/4 space-y-6">
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-5">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-4 border-b border-[#e2e8f0] pb-2 font-liberation">More Action Games</h3>
\t\t\t\t\t<div class="space-y-3">${relatedHtml}</div>
\t\t\t\t</div>
\t\t\t\t<div class="bg-[#00234f] rounded-lg p-5 text-white">
\t\t\t\t\t<h3 class="text-xs font-bold text-[#48d1cc] uppercase tracking-widest mb-2 font-mono">Instant Free Play</h3>
\t\t\t\t\t<p class="text-[11px] text-[#c4e2f5] leading-relaxed">All games on MyTopScore run free in your web browser. No signups, no downloads.</p>
\t\t\t\t\t<a href="/category/all" class="inline-block mt-3 bg-[#48d1cc] text-[#00234f] font-bold text-xs px-4 py-2 rounded uppercase tracking-wider hover:bg-white transition-colors">Browse ${games.length} Games</a>
\t\t\t\t</div>
\t\t\t</aside>
\t\t</main>
\t\t<section class="bg-white rounded-lg border border-[#e2e8f0] p-8 mb-12 mt-8">
\t\t\t<h2 class="text-lg font-bold text-[#00234f] uppercase tracking-widest mb-6 font-liberation border-l-4 border-[#48d1cc] pl-4">Frequently Asked Questions About Quick Cricket</h2>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed text-[#64748b]">
\t\t\t\t<div>
\t\t\t\t\t<h3 class="font-bold text-[#00234f] mb-1.5 text-sm">How many balls do you get in Quick Cricket?</h3>
\t\t\t\t\t<p>Each inning lasts one full over of 6 legal balls (or until you lose all 3 wickets). Wide deliveries award a free run and do not count toward the 6-ball total.</p>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h3 class="font-bold text-[#00234f] mb-1.5 text-sm">How do you hit a six?</h3>
\t\t\t\t\t<p>Tap, click, or press Space right as the ball reaches the golden sweet-spot bar inside the timing ring. Crisp center timing sends the ball cleanly over the boundary for 6 runs.</p>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h3 class="font-bold text-[#00234f] mb-1.5 text-sm">Can I play Quick Cricket on my phone?</h3>
\t\t\t\t\t<p>Yes. Quick Cricket runs smoothly on mobile Safari and Chrome with one-tap controls and fullscreen gameplay by default.</p>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h3 class="font-bold text-[#00234f] mb-1.5 text-sm">How do I challenge friends with my score?</h3>
\t\t\t\t\t<p>When your over ends, MyTopScore generates a shareable "Beat my score" card image you can send on WhatsApp, save for Instagram Stories, or copy as a direct challenge link.</p>
\t\t\t\t</div>
\t\t\t</div>
\t\t</section>
\t</div>
${renderFooter()}
\t<script>
\t\tdocument.getElementById('play-game-btn').addEventListener('click', function() {
\t\t\tdocument.getElementById('game-start-overlay').style.display = 'none';
\t\t\tdocument.getElementById('game-hero-img').style.display = 'none';
\t\t\tconst container = document.getElementById('phaser-game-container');
\t\t\tcontainer.classList.remove('hidden');
\t\t\tcontainer.innerHTML = '<iframe id="freshplay-game-frame" src="/games/quick-cricket/index.html" class="w-full h-full border-0" allow="autoplay; fullscreen" onload="this.contentWindow.focus()"></iframe>';
\t\t});
\t</script>
</body>
</html>
`;
  fs.writeFileSync(targetPath, html, 'utf8');
}

function updateGamePages() {
  ensureQuickCricketGamePage();
  const gameDir = path.join(ROOT, 'game');
  const files = fs.readdirSync(gameDir).filter((f) => f.endsWith('.html'));

  for (const file of files) {
    const filePath = path.join(gameDir, file);
    const gameId = file.replace(/\.html$/, '');
    const gameObj = games.find((g) => g.id === gameId);
    let html = fs.readFileSync(filePath, 'utf8');

    // 1. Update SEO title & descriptions using MyTopScore + keyword-rich seo_title
    if (gameObj) {
      const seoTitle = gameObj.seo_title || `${gameObj.title} — Play Free Online | MyTopScore`;
      const desc = gameObj.description;
      html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(seoTitle)}</title>`);
      html = html.replace(
        /<meta name="description" content="[^"]*">/,
        `<meta name="description" content="${escapeHtml(desc)}">`
      );
      html = html.replace(
        /<meta property="og:title" content="[^"]*">/,
        `<meta property="og:title" content="${escapeHtml(seoTitle)}">`
      );
      html = html.replace(
        /<meta property="og:description" content="[^"]*">/,
        `<meta property="og:description" content="${escapeHtml(desc)}">`
      );
      html = html.replace(
        /<meta name="twitter:title" content="[^"]*">/,
        `<meta name="twitter:title" content="${escapeHtml(seoTitle)}">`
      );
      html = html.replace(
        /<meta name="twitter:description" content="[^"]*">/,
        `<meta name="twitter:description" content="${escapeHtml(desc)}">`
      );
    }

    // 2. Ensure PWA tags & updated CSP including Funding Choices CMP
    html = ensureHeadExtras(html, { includeCsp: true });

    // 3. Ensure body has fp-ready
    html = html.replace(
      /<body class="flex flex-col min-h-screen(?:\s+fp-ready)?">/,
      '<body class="flex flex-col min-h-screen fp-ready">'
    );

    // 4. Replace header with full header + Genres dropdown + mobile drawer
    const catSlug = gameObj ? slugify(gameObj.category) : '';
    html = html.replace(
      /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
      renderHeader(catSlug)
    );

    // 5. Wrap #game-player-frame inside #game-player-root with mobile fullscreen top bar (zero ads inside overlay)
    if (!html.includes('id="game-player-root"')) {
      const safeTitle = gameObj ? escapeHtml(gameObj.title) : 'MyTopScore Game';
      const safeCat = gameObj ? escapeHtml(gameObj.category) : 'HTML5 Game';
      html = html.replace(
        /<div (?:id="game-player-frame" )?class="relative aspect-video bg-\[#0a0a0a\] rounded-lg overflow-hidden border border-\[#1a1a2e\]">([\s\S]*?)<div id="phaser-game-container" class="absolute inset-0 z-20 hidden bg-black"><\/div>\s*<\/div>/,
        `<div id="game-player-root" data-game-id="${escapeHtml(gameId)}" data-game-title="${safeTitle}" data-game-category="${safeCat}">
\t\t\t\t\t<div class="mts-mobile-fullscreen-bar">
\t\t\t\t\t\t<button id="mobile-exit-game-btn" type="button" class="text-[11px] font-bold uppercase tracking-wider bg-white/10 text-[#c4e2f5] px-3 py-1.5 rounded">← Exit</button>
\t\t\t\t\t\t<span class="text-xs font-bold text-white uppercase tracking-wider truncate">${safeTitle}</span>
\t\t\t\t\t\t<button id="mobile-restart-game-btn" type="button" class="text-[11px] font-bold uppercase tracking-wider bg-[#48d1cc] text-[#00234f] px-3 py-1.5 rounded">Restart</button>
\t\t\t\t\t</div>
\t\t\t\t\t<div id="game-player-frame" class="relative aspect-video bg-[#0a0a0a] rounded-lg overflow-hidden border border-[#1a1a2e]">$1<div id="phaser-game-container" class="absolute inset-0 z-20 hidden bg-black"></div>
\t\t\t\t\t</div>
\t\t\t\t</div>`
      );
    }

    // 5b. Normalize #game-start-overlay for responsive screens (all 21 games)
    html = html.replace(
      /<div id="game-start-overlay" class="[^"]*">/,
      '<div id="game-start-overlay" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 sm:gap-4 p-4 sm:p-6 text-center bg-black/35">'
    );
    html = html.replace(
      /(<div id="game-start-overlay"[^>]*>\s*)<h1 class="[^"]*">/,
      '$1<h1 class="text-lg sm:text-2xl md:text-3xl font-bold text-white uppercase tracking-wider sm:tracking-widest font-liberation drop-shadow-lg text-center max-w-full break-words leading-tight">'
    );
    html = html.replace(
      /(<button id="play-game-btn" class=")[^"]*(")/,
      '$1bg-[#48d1cc] text-[#00234f] font-bold text-xs sm:text-sm px-6 sm:px-8 py-2.5 sm:py-3 rounded uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-2 cursor-pointer$2'
    );
    // Make game detail & FAQ cards comfortable on 320px phones
    html = html.replace(
      /<div class="bg-white rounded-lg border border-\[#e2e8f0\] p-6 md:p-8 mt-6">/,
      '<div class="bg-white rounded-lg border border-[#e2e8f0] p-4 sm:p-6 md:p-8 mt-6">'
    );
    html = html.replace(
      /<section class="bg-white rounded-lg border border-\[#e2e8f0\] p-8 mb-12 mt-8">/,
      '<section class="bg-white rounded-lg border border-[#e2e8f0] p-4 sm:p-6 md:p-8 mb-12 mt-8">'
    );

    // 6. Replace author subtitle, badges, Personal Best readout & Beat My Score share button
    if (gameObj) {
      const controlsLabel = getControlsLabel(gameObj);
      html = html.replace(
        /<h2 class="text-2xl font-bold text-\[#00234f\] uppercase font-liberation tracking-wider"(?:\s+data-title-[^>]+)*>[\s\S]*?<\/h2>/,
        `<h2 class="text-xl sm:text-2xl font-bold text-[#00234f] uppercase font-liberation tracking-wider"${langDataAttrs(gameObj)}>${escapeHtml(gameObj.title)}</h2>`
      );
      // Remove any previously injected Hindi description lines before replacing
      html = html.replace(/\s*<p class="text-xs text-\[#475569\] mt-2" data-desc-en=[\s\S]*?<\/p>/g, '');
      html = html.replace(
        /<p class="text-xs text-\[#(?:48d1cc|0e7490)\] font-mono mt-1 uppercase tracking-widest font-bold">By (?:FreshPlay Studios|MyTopScore)[\s\S]*?<\/p>/,
        `<p class="text-xs text-[#0e7490] font-mono mt-1 uppercase tracking-widest font-bold">By MyTopScore · ${escapeHtml(gameObj.category)} · Free HTML5</p>${gameObj.description_hi ? `\n\t\t\t\t\t\t\t<p class="text-xs text-[#475569] mt-2"${descLangDataAttrs(gameObj)}>${escapeHtml(gameObj.description)}</p>` : ''}`
      );

      html = html.replace(
        /<div class="flex items-center gap-2(?: flex-wrap)?">\s*<span class="bg-\[#c4e2f5\][\s\S]*?<\/div>/,
        `<div class="flex items-center gap-2 flex-wrap">
\t\t\t\t\t\t\t<span class="bg-[#c4e2f5] text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded">${escapeHtml(controlsLabel)}</span>
\t\t\t\t\t\t\t<span class="bg-[#f0f4f8] text-[#00234f] text-xs font-mono px-3 py-1.5 rounded">Best: <strong id="mts-personal-best">—</strong></span>
\t\t\t\t\t\t\t<button type="button" class="mts-share-score-btn bg-[#48d1cc] text-[#00234f] hover:bg-[#00234f] hover:text-[#c4e2f5] text-xs font-mono font-bold px-3 py-1.5 rounded transition-colors cursor-pointer">Beat My Score</button>
\t\t\t\t\t\t\t<button id="fullscreen-game-btn" type="button" class="bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded transition-colors cursor-pointer" aria-label="Toggle Fullscreen">Fullscreen</button>
\t\t\t\t\t\t</div>`
      );
    }

    // 7. Build clean VideoGame + FAQPage JSON-LD WITHOUT fabricated aggregateRating
    const faqMatches = [
      ...html.matchAll(
        /<h3 class="font-bold text-\[#00234f\] mb-1\.5 text-sm">([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g
      ),
    ];
    if (gameObj && faqMatches.length > 0) {
      const structuredData = [
        {
          '@context': 'https://schema.org',
          '@type': 'VideoGame',
          name: gameObj.title,
          description: gameObj.description,
          genre: [gameObj.category, 'Arcade', 'Browser Game'],
          playMode: 'SinglePlayer',
          applicationCategory: 'Game',
          operatingSystem:
            'Any modern web browser (Windows, macOS, Linux, Android, iOS)',
          author: {
            '@type': 'Organization',
            name: 'Golocale Media AI LLP',
            alternateName: 'MyTopScore',
            url: 'https://mytopscore.com/about',
          },
          publisher: {
            '@type': 'Organization',
            name: 'MyTopScore',
            url: 'https://mytopscore.com/',
          },
          url: `https://mytopscore.com/game/${gameObj.id}`,
          image: `https://mytopscore.com${gameObj.thumbnail_url}`,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqMatches.map((m) => ({
            '@type': 'Question',
            name: scrubBrand(m[1].trim()),
            acceptedAnswer: {
              '@type': 'Answer',
              text: scrubBrand(m[2].trim()),
            },
          })),
        },
      ];

      html = html.replace(
        /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
        `<script type="application/ld+json">\n${JSON.stringify(structuredData, null, 2)}\n\t</script>`
      );
    }

    // 8. Dynamically match 3 related articles for THIS specific game
    const matchedGuides = getRelatedArticlesForGame(gameObj);
    const relatedGuidesHtml = `\t\t<!-- Related Editorial Guides -->
\t\t<section class="bg-[#f0f4f8] rounded-lg border border-[#e2e8f0] p-4 sm:p-6 md:p-8 mb-12">
\t\t\t<div class="flex flex-wrap items-center justify-between gap-2 mb-6">
\t\t\t\t<h2 class="text-base sm:text-lg font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-4">Related Gaming Guides &amp; Articles</h2>
\t\t\t\t<a href="/blog" class="text-xs font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase shrink-0">All ${articles.length} Guides →</a>
\t\t\t</div>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
${matchedGuides
  .map(
    (a) => `\t\t\t\t<a href="/blog/${a.id}" class="bg-white rounded-lg border border-[#e2e8f0] p-5 hover:shadow-md transition-all group flex flex-col">
\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(a.category)} · ${a.date} · ${escapeHtml(a.read_time || '6 min read')}</span>
\t\t\t\t\t<h3 class="text-xs font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-1.5 mb-2 group-hover:text-[#0e7490] transition-colors">${escapeHtml(a.title)}</h3>
\t\t\t\t\t<p class="text-[11px] text-[#475569] line-clamp-2 leading-relaxed flex-1">${escapeHtml(a.excerpt)}</p>
\t\t\t\t\t<span class="text-[10px] font-mono text-[#64748b] mt-3">By ${escapeHtml(a.author)}</span>
\t\t\t\t</a>`
  )
  .join('\n')}
\t\t\t</div>
\t\t</section>`;

    if (/<!-- Related Editorial Guides -->[\s\S]*?<\/section>/.test(html)) {
      html = html.replace(
        /\t*<!-- Related Editorial Guides -->[\s\S]*?<\/section>/,
        relatedGuidesHtml
      );
    } else {
      html = html.replace(
        /<\/section>\s*<\/div>\s*(?:<!-- HTML Sitemap Footer -->\s*)?<footer/,
        `</section>\n${relatedGuidesHtml}\n\t</div>\n\n\t<!-- HTML Sitemap Footer -->\n\t<footer`
      );
    }

    // 9. Replace sidebar note count, footer, and scrub any visible FreshPlay text (keep iframe id freshplay-game-frame!)
    html = html.replace(/Browse 20\+ Games/g, `Browse ${games.length} Games`);
    html = html.replace(
      /<footer[\s\S]*?<\/footer>/,
      renderFooter()
    );
    // Preserve internal iframe id="freshplay-game-frame" while scrubbing brand copy
    html = html.replace(/id="freshplay-game-frame"/g, '__MTS_IFRAME_ID__');
    html = scrubBrand(html);
    html = html.replace(/__MTS_IFRAME_ID__/g, 'id="freshplay-game-frame"');

    // 10. Ensure pwa.js, share-score.js, and main.js are loaded
    for (const src of ['/assets/js/pwa.js', '/assets/js/share-score.js', '/assets/js/main.js']) {
      if (!html.includes(src)) {
        html = html.replace(/<\/body>/, `\t<script src="${src}" defer></script>\n</body>`);
      }
    }

    fs.writeFileSync(filePath, html, 'utf8');
  }
}

// ==========================================
// 3B. GENERATE DAILY CHALLENGE HUB (/daily.html)
// ==========================================
function generateDailyPage() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
\t<title>Daily Challenge — Play One Shared Game Every Day | MyTopScore</title>
\t<meta name="description" content="Take on today's MyTopScore Daily Challenge — the same free HTML5 game and target score for everyone worldwide. Track your local streak with zero sign-ups.">
\t<link rel="canonical" href="https://mytopscore.com/daily">
\t<meta property="og:title" content="Daily Challenge | MyTopScore">
\t<meta property="og:description" content="One shared browser game and target score every day. Build your streak free on MyTopScore.">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="https://mytopscore.com/daily">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="Daily Challenge | MyTopScore">
\t<meta name="twitter:description" content="One shared browser game and target score every day. Build your streak free on MyTopScore.">
\t<meta name="twitter:image" content="https://mytopscore.com/assets/images/logo.png">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717" crossorigin="anonymous"></script>
</head>
<body class="flex flex-col min-h-screen fp-ready">
${renderHeader('daily')}
\t<main class="flex-grow container mx-auto px-4 py-10 max-w-4xl">
\t\t<nav class="text-xs text-[#475569] mb-4 font-mono" aria-label="Breadcrumb">
\t\t\t<a href="/" class="hover:text-[#00234f]">Home</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<span class="text-[#00234f] font-bold">Daily Challenge</span>
\t\t</nav>

\t\t<div class="bg-white rounded-xl border border-[#e2e8f0] p-4 sm:p-6 md:p-8 mb-8">
\t\t\t<p id="daily-date-label" class="text-[11px] font-mono font-bold uppercase tracking-widest text-[#0e7490] mb-2">Today's Shared Challenge</p>
\t\t\t<h1 class="text-2xl md:text-3xl font-bold text-[#00234f] uppercase tracking-wider font-liberation mb-2">Daily Challenge</h1>
\t\t\t<p class="text-sm text-[#475569] leading-relaxed mb-6">Everyone playing on MyTopScore gets the same game and target score each calendar day. Beat the target to extend your local streak — no login or account required.</p>

\t\t\t<div id="daily-card" class="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-center bg-[#f0f4f8] rounded-xl border border-[#cbd5e1] p-4 sm:p-5">
\t\t\t\t<div class="aspect-video rounded-lg overflow-hidden bg-[#00234f] border border-[#e2e8f0]">
\t\t\t\t\t<img id="daily-game-img" src="/assets/images/quick-cricket-ci.jpg" alt="Daily Challenge game" class="w-full h-full object-cover">
\t\t\t\t</div>
\t\t\t\t<div class="md:col-span-2 flex flex-col gap-2">
\t\t\t\t\t<span id="daily-game-cat" class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#0e7490]">Loading...</span>
\t\t\t\t\t<h2 id="daily-game-title" class="text-xl font-bold text-[#00234f] uppercase font-liberation">Loading Today's Game</h2>
\t\t\t\t\t<p id="daily-game-desc" class="text-xs text-[#475569] leading-relaxed"></p>
\t\t\t\t\t<div class="flex flex-wrap items-center gap-3 mt-2">
\t\t\t\t\t\t<span class="bg-white border border-[#cbd5e1] px-3 py-1.5 rounded text-xs font-mono text-[#00234f]">Target Score: <strong id="daily-target-score">—</strong></span>
\t\t\t\t\t\t<span class="bg-white border border-[#cbd5e1] px-3 py-1.5 rounded text-xs font-mono text-[#00234f]">Streak: <strong id="daily-streak">0</strong> days</span>
\t\t\t\t\t\t<span id="daily-status-text" class="text-xs font-bold text-[#047857]"></span>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="mt-3">
\t\t\t\t\t\t<a id="daily-play-link" href="/game/quick-cricket" class="inline-flex items-center gap-2 bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] font-bold text-xs px-6 py-3 rounded uppercase tracking-wider font-mono transition-colors">Play Today's Challenge →</a>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>

\t\t<div class="bg-white rounded-xl border border-[#e2e8f0] p-6 md:p-8 mb-8">
\t\t\t<h2 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3">Your Last 30 Days (Saved Locally)</h2>
\t\t\t<p class="text-xs text-[#64748b] mb-4">Your streak and completed days stay privately in this browser using <code class="bg-[#f0f4f8] px-1 rounded">localStorage</code>.</p>
\t\t\t<div id="daily-calendar" class="grid grid-cols-6 sm:grid-cols-10 gap-2"></div>
\t\t</div>

\t\t<div class="flex justify-center w-full my-6">
\t\t\t<div class="ad-slot ad-leaderboard w-full max-w-3xl" aria-label="Advertisement">
\t\t\t\t<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7922397649195717" data-ad-slot="3136452347" data-ad-format="horizontal" data-full-width-responsive="true"></ins>
\t\t\t\t<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
\t\t\t</div>
\t\t</div>
\t</main>
${renderFooter()}
\t<script>
\t\t(function () {
\t\t\tfunction hashDate(str) {
\t\t\t\tlet h = 2166136261;
\t\t\t\tfor (let i = 0; i < str.length; i++) {
\t\t\t\t\th ^= str.charCodeAt(i);
\t\t\t\t\th = Math.imul(h, 16777619);
\t\t\t\t}
\t\t\t\treturn h >>> 0;
\t\t\t}
\t\t\tfunction getTarget(gameId, seed) {
\t\t\t\tif (gameId === 'quick-cricket') return 12 + (seed % 10);
\t\t\t\tif (gameId === 'chroma-sort') return 1;
\t\t\t\tif (gameId === 'block-unblock') return 1;
\t\t\t\tif (gameId === 'light-linker') return 1;
\t\t\t\tif (gameId === 'cannon-basketball') return 2;
\t\t\t\treturn 150 + (seed % 6) * 50;
\t\t\t}
\t\t\tconst now = new Date();
\t\t\tconst dateKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
\t\t\tdocument.getElementById('daily-date-label').textContent = 'Challenge Date: ' + dateKey;
\t\t\tconst state = (window.MyTopScoreShare && window.MyTopScoreShare.readDailyState)
\t\t\t\t? window.MyTopScoreShare.readDailyState()
\t\t\t\t: { streak: 0, lastCompletedDate: '', history: [] };
\t\t\tdocument.getElementById('daily-streak').textContent = String(state.streak || 0);
\t\t\tif (state.lastCompletedDate === dateKey) {
\t\t\t\tdocument.getElementById('daily-status-text').textContent = 'Cleared today!';
\t\t\t}
\t\t\tconst cal = document.getElementById('daily-calendar');
\t\t\tif (cal) {
\t\t\t\tconst done = new Set(state.history || []);
\t\t\t\tlet cells = '';
\t\t\t\tfor (let i = 29; i >= 0; i--) {
\t\t\t\t\tconst d = new Date(now);
\t\t\t\t\td.setDate(now.getDate() - i);
\t\t\t\t\tconst k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
\t\t\t\t\tconst cls = done.has(k)
\t\t\t\t\t\t? 'bg-[#0d9488] text-white border-[#0d9488]'
\t\t\t\t\t\t: (i === 0 ? 'bg-[#c4e2f5] text-[#00234f] border-[#00234f]' : 'bg-[#f8fafc] text-[#64748b] border-[#e2e8f0]');
\t\t\t\t\tcells += '<div title="' + k + '" class="h-8 rounded border text-[10px] font-mono font-bold flex items-center justify-center ' + cls + '">' + d.getDate() + '</div>';
\t\t\t\t}
\t\t\t\tcal.innerHTML = cells;
\t\t\t}
\t\t\tfetch('/data/games.json')
\t\t\t\t.then(function (r) { return r.json(); })
\t\t\t\t.then(function (list) {
\t\t\t\t\tconst pool = list.filter(function (g) { return g.category !== 'Strategy & Idle'; });
\t\t\t\t\tconst seed = hashDate(dateKey);
\t\t\t\t\tconst pick = pool[seed % pool.length] || list[0];
\t\t\t\t\tconst target = getTarget(pick.id, seed);
\t\t\t\t\tdocument.getElementById('daily-game-img').src = pick.thumbnail_url;
\t\t\t\t\tdocument.getElementById('daily-game-img').alt = pick.title;
\t\t\t\t\tdocument.getElementById('daily-game-cat').textContent = pick.category + ' · Shared Daily Pick';
\t\t\t\t\tdocument.getElementById('daily-game-title').textContent = pick.title;
\t\t\t\t\tdocument.getElementById('daily-game-desc').textContent = pick.description;
\t\t\t\t\tdocument.getElementById('daily-target-score').textContent = target.toLocaleString();
\t\t\t\t\tdocument.getElementById('daily-play-link').href = '/game/' + pick.id + '?daily=' + encodeURIComponent(dateKey) + '&target=' + target;
\t\t\t\t})
\t\t\t\t.catch(function () {});
\t\t})();
\t</script>
\t<script src="/assets/js/pwa.js" defer></script>
\t<script src="/assets/js/share-score.js" defer></script>
\t<script src="/assets/js/main.js" defer></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, 'daily.html'), html, 'utf8');
}

// ==========================================
// 4. GENERATE ALL 16 /blog/*.html, /blog.html, AND CLEAN /article.html
// ==========================================
function buildArticlePageHtml(article) {
  const canonicalUrl = `https://mytopscore.com/blog/${article.id}`;
  const authorName = article.author || 'MyTopScore';
  const authorRole = article.author_role || 'Editorial & Game Team';
  const authorBio = STUDIO_BIO;
  const readTime = article.read_time || '6 min read';

  const takeawaysHtml =
    Array.isArray(article.key_takeaways) && article.key_takeaways.length > 0
      ? `\t\t\t\t\t<!-- Key Takeaways Callout -->
\t\t\t\t\t<div class="bg-[#f0f4f8] border-l-4 border-[#48d1cc] rounded-r-lg p-5 mb-8">
\t\t\t\t\t\t<h2 class="text-xs font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3">Key Takeaways</h2>
\t\t\t\t\t\t<ul class="space-y-2 text-xs md:text-sm text-[#334155] list-disc pl-5 leading-relaxed">
${article.key_takeaways.map((t) => `\t\t\t\t\t\t\t<li>${escapeHtml(t)}</li>`).join('\n')}
\t\t\t\t\t\t</ul>
\t\t\t\t\t</div>`
      : '';

  const relatedGameObjs = (Array.isArray(article.related_games) ? article.related_games : [])
    .map((gid) => games.find((g) => g.id === gid))
    .filter(Boolean);
  const featuredGamesList =
    relatedGameObjs.length > 0 ? relatedGameObjs.slice(0, 6) : getEditorPicks().slice(0, 4);

  const featuredGamesHtml = featuredGamesList
    .map(
      (g) => `\t\t\t\t\t<a href="/game/${g.id}" class="bg-[#f0f4f8] rounded-lg border border-[#e2e8f0] overflow-hidden hover:border-[#48d1cc] hover:shadow-md transition-all group">
\t\t\t\t\t\t<div class="aspect-video bg-[#c4e2f5] overflow-hidden">
\t\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy">
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="p-3">
\t\t\t\t\t\t\t<h3 class="text-xs font-bold text-[#00234f] uppercase truncate group-hover:text-[#0e7490]">${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t\t<span class="text-[10px] font-mono text-[#64748b] uppercase">${escapeHtml(g.category)} · Play Free</span>
\t\t\t\t\t\t</div>
\t\t\t\t\t</a>`
    )
    .join('\n');

  const moreArticles = getRelatedArticlesForArticle(article);
  const moreArticlesHtml = moreArticles
    .map(
      (a) => `\t\t\t\t\t<a href="/blog/${a.id}" class="group bg-white rounded-lg border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 flex flex-col">
\t\t\t\t\t\t<div class="aspect-video bg-[#c4e2f5] overflow-hidden">
\t\t\t\t\t\t\t<img src="${a.thumbnail}" alt="${escapeHtml(a.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<div class="p-4 flex-1 flex flex-col">
\t\t\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(a.category)} · ${a.date}</span>
\t\t\t\t\t\t\t<h3 class="text-xs font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-1.5 mb-2 group-hover:text-[#0e7490] transition-colors">${escapeHtml(a.title)}</h3>
\t\t\t\t\t\t\t<span class="text-[10px] font-mono text-[#64748b] mt-auto">By ${escapeHtml(a.author)} · ${escapeHtml(a.read_time || '6 min read')}</span>
\t\t\t\t\t\t</div>
\t\t\t\t\t</a>`
    )
    .join('\n');

  const schemaJson = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.excerpt,
      author: {
        '@type': 'Organization',
        name: 'MyTopScore',
        url: 'https://mytopscore.com/about',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Golocale Media AI LLP',
        alternateName: 'MyTopScore',
        url: 'https://mytopscore.com/',
        logo: {
          '@type': 'ImageObject',
          url: 'https://mytopscore.com/assets/images/logo.png',
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      datePublished: article.date,
      dateModified: article.date,
      image: `https://mytopscore.com${article.thumbnail}`,
    },
    null,
    2
  );

  return `<!DOCTYPE html>
<html lang="en">

<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
\t<title>${escapeHtml(article.title)} | MyTopScore</title>
\t<meta name="description" content="${escapeHtml(article.excerpt)}">
\t<link rel="canonical" href="${canonicalUrl}">
\t<meta property="og:title" content="${escapeHtml(article.title)} — MyTopScore">
\t<meta property="og:description" content="${escapeHtml(article.excerpt)}">
\t<meta property="og:type" content="article">
\t<meta property="og:url" content="${canonicalUrl}">
\t<meta property="og:image" content="https://mytopscore.com${article.thumbnail}">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="${escapeHtml(article.title)}">
\t<meta name="twitter:description" content="${escapeHtml(article.excerpt)}">
\t<meta name="twitter:image" content="https://mytopscore.com${article.thumbnail}">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="preconnect" href="https://pagead2.googlesyndication.com">
\t<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717" crossorigin="anonymous"></script>
\t<script type="application/ld+json">
${schemaJson}
\t</script>
\t<style>
\t\t.prose-article h3 {
\t\t\tfont-size: 1.15rem;
\t\t\tfont-weight: 700;
\t\t\tcolor: #00234f;
\t\t\ttext-transform: uppercase;
\t\t\tletter-spacing: 0.04em;
\t\t\tmargin-top: 2rem;
\t\t\tmargin-bottom: 0.75rem;
\t\t\tpadding-left: 0.85rem;
\t\t\tborder-left: 3px solid #48d1cc;
\t\t}
\t\t.prose-article p {
\t\t\tmargin-bottom: 1.15rem;
\t\t\tline-height: 1.85;
\t\t\tcolor: #334155;
\t\t}
\t\t.prose-article a {
\t\t\tcolor: #00234f;
\t\t\tfont-weight: 700;
\t\t\ttext-decoration: underline;
\t\t\ttext-decoration-color: #48d1cc;
\t\t\ttext-underline-offset: 3px;
\t\t}
\t\t.prose-article a:hover {
\t\t\tcolor: #0e7490;
\t\t}
\t\t.prose-article ul, .prose-article ol {
\t\t\tpadding-left: 1.5rem;
\t\t\tmargin-bottom: 1.25rem;
\t\t\tcolor: #334155;
\t\t}
\t\t.prose-article ul { list-style: disc; }
\t\t.prose-article ol { list-style: decimal; }
\t\t.prose-article li {
\t\t\tmargin-bottom: 0.5rem;
\t\t\tline-height: 1.75;
\t\t}
\t\t.prose-article code {
\t\t\tbackground: #f0f4f8;
\t\t\tcolor: #00234f;
\t\t\tpadding: 0.1rem 0.35rem;
\t\t\tborder-radius: 0.25rem;
\t\t\tfont-size: 0.85em;
\t\t}
\t\t.prose-article table {
\t\t\twidth: 100%;
\t\t\tborder-collapse: collapse;
\t\t\tmargin: 1.5rem 0;
\t\t\tfont-size: 0.85rem;
\t\t\tborder: 1px solid #cbd5e1;
\t\t}
\t\t.prose-article th {
\t\t\tbackground: #00234f;
\t\t\tcolor: #c4e2f5;
\t\t\ttext-align: left;
\t\t\tpadding: 0.65rem 0.85rem;
\t\t\tfont-weight: 700;
\t\t\ttext-transform: uppercase;
\t\t\tfont-size: 0.75rem;
\t\t\tletter-spacing: 0.05em;
\t\t}
\t\t.prose-article td {
\t\t\tpadding: 0.65rem 0.85rem;
\t\t\tborder-top: 1px solid #e2e8f0;
\t\t\tcolor: #334155;
\t\t}
\t\t.prose-article tr:nth-child(even) td {
\t\t\tbackground: #f8fafc;
\t\t}
\t</style>
</head>

<body class="flex flex-col min-h-screen fp-ready">
${renderHeader('blog')}
\t<main class="flex-grow">
\t\t<!-- Breadcrumb -->
\t\t<div class="bg-[#f0f4f8] border-b border-[#e2e8f0]">
\t\t\t<div class="container mx-auto px-4 max-w-4xl py-3">
\t\t\t\t<nav class="text-[11px] font-mono uppercase tracking-widest text-[#64748b]" aria-label="Breadcrumb">
\t\t\t\t\t<a href="/" class="hover:text-[#00234f]">Home</a>
\t\t\t\t\t<span class="mx-2">›</span>
\t\t\t\t\t<a href="/blog" class="hover:text-[#00234f]">Blog</a>
\t\t\t\t\t<span class="mx-2">›</span>
\t\t\t\t\t<span class="text-[#00234f] font-bold">${escapeHtml(article.title)}</span>
\t\t\t\t</nav>
\t\t\t</div>
\t\t</div>

\t\t<!-- Main Reading Surface -->
\t\t<article class="py-10">
\t\t\t<div class="container mx-auto px-4 max-w-4xl">
\t\t\t\t<div class="bg-white rounded-xl border border-[#e2e8f0] p-6 md:p-10 shadow-sm">
\t\t\t\t\t<!-- Article Header -->
\t\t\t\t\t<header class="mb-8 border-b border-[#e2e8f0] pb-6">
\t\t\t\t\t\t<div class="flex flex-wrap items-center gap-3 text-[11px] font-mono uppercase tracking-widest mb-3">
\t\t\t\t\t\t\t<span class="bg-[#00234f] text-[#c4e2f5] font-bold px-2.5 py-1 rounded">${escapeHtml(article.category)}</span>
\t\t\t\t\t\t\t<time datetime="${article.date}" class="text-[#64748b]">Published ${article.date}</time>
\t\t\t\t\t\t\t<span class="text-[#94a3b8]">·</span>
\t\t\t\t\t\t\t<span class="text-[#0e7490] font-bold">${escapeHtml(readTime)}</span>
\t\t\t\t\t\t</div>
\t\t\t\t\t\t<h1 class="text-2xl md:text-4xl font-bold text-[#00234f] uppercase tracking-wide font-liberation leading-tight mb-4">${escapeHtml(article.title)}</h1>
\t\t\t\t\t\t<p class="text-sm text-[#475569] leading-relaxed mb-4">${escapeHtml(article.excerpt)}</p>
\t\t\t\t\t\t<div class="flex items-center gap-3 text-xs font-mono text-[#475569]">
\t\t\t\t\t\t\t<span class="w-8 h-8 rounded-full bg-[#00234f] text-[#48d1cc] font-bold flex items-center justify-center text-[11px]">${escapeHtml(getInitials(authorName))}</span>
\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t<div class="font-bold text-[#00234f]">By ${escapeHtml(authorName)}</div>
\t\t\t\t\t\t\t\t<div class="text-[10px] text-[#64748b] uppercase tracking-wider">${escapeHtml(authorRole)}</div>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</header>

\t\t\t\t\t<!-- Article Hero Image -->
\t\t\t\t\t<div class="aspect-video bg-[#c4e2f5] rounded-lg overflow-hidden mb-8 border border-[#e2e8f0]">
\t\t\t\t\t\t<img src="${article.thumbnail}" alt="${escapeHtml(article.title)}" class="w-full h-full object-cover">
\t\t\t\t\t</div>

${takeawaysHtml}

\t\t\t\t\t<!-- Article Body -->
\t\t\t\t\t<div class="prose-article text-sm md:text-[15px] leading-relaxed">
\t\t\t\t\t\t${article.content}
\t\t\t\t\t</div>

\t\t\t\t\t<!-- Author Bio Box -->
\t\t\t\t\t<div class="mt-10 pt-8 border-t border-[#e2e8f0]">
\t\t\t\t\t\t<div class="bg-[#f0f4f8] rounded-lg border border-[#e2e8f0] p-5 flex flex-col sm:flex-row items-start gap-4">
\t\t\t\t\t\t\t<div class="w-12 h-12 rounded-full bg-[#00234f] text-[#48d1cc] font-bold flex items-center justify-center font-mono text-sm shrink-0">${escapeHtml(getInitials(authorName))}</div>
\t\t\t\t\t\t\t<div>
\t\t\t\t\t\t\t\t<div class="flex flex-wrap items-center gap-2 mb-1">
\t\t\t\t\t\t\t\t\t<h2 class="text-sm font-bold text-[#00234f] uppercase font-liberation">${escapeHtml(authorName)}</h2>
\t\t\t\t\t\t\t\t\t<span class="text-[10px] font-mono text-[#0e7490] uppercase font-bold">· ${escapeHtml(authorRole)}</span>
\t\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t\t\t<p class="text-xs text-[#475569] leading-relaxed mb-2">${escapeHtml(authorBio)}</p>
\t\t\t\t\t\t\t\t<a href="/about" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase tracking-wider">About MyTopScore →</a>
\t\t\t\t\t\t\t</div>
\t\t\t\t\t\t</div>
\t\t\t\t\t</div>

\t\t\t\t\t<!-- Article Footer Nav -->
\t\t\t\t\t<div class="border-t border-[#e2e8f0] mt-8 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
\t\t\t\t\t\t<a href="/blog" class="text-xs font-bold text-[#00234f] uppercase tracking-widest font-liberation hover:text-[#0e7490] transition-colors">← Back to All ${articles.length} Guides</a>
\t\t\t\t\t\t<a href="/category/all" class="text-xs font-bold text-[#00234f] uppercase tracking-widest font-liberation hover:text-[#0e7490] transition-colors">Explore All ${games.length} Games →</a>
\t\t\t\t\t</div>
\t\t\t\t</div>

\t\t\t\t<!-- Single Non-Intrusive Ad Slot Below Full Article -->
\t\t\t\t<div class="flex justify-center w-full mt-8">
\t\t\t\t\t<div class="ad-slot ad-leaderboard w-full max-w-3xl" aria-label="Advertisement">
\t\t\t\t\t\t<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7922397649195717"
\t\t\t\t\t\t\tdata-ad-slot="3136452347" data-ad-format="horizontal" data-full-width-responsive="true"></ins>
\t\t\t\t\t\t<script>
\t\t\t\t\t\t\t(adsbygoogle = window.adsbygoogle || []).push({});
\t\t\t\t\t\t</script>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</div>
\t\t</article>

\t\t<!-- Games Featured in This Guide -->
\t\t<section class="bg-white border-t border-[#e2e8f0] py-12">
\t\t\t<div class="container mx-auto px-4 max-w-5xl">
\t\t\t\t<div class="flex items-center justify-between mb-6">
\t\t\t\t\t<h2 class="text-lg font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-3">Games Featured in This Guide</h2>
\t\t\t\t\t<a href="/category/all" class="text-xs font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">View All ${games.length} Games →</a>
\t\t\t\t</div>
\t\t\t\t<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-${Math.min(Math.max(featuredGamesList.length, 3), 4)} gap-4">
${featuredGamesHtml}
\t\t\t\t</div>
\t\t\t</div>
\t\t</section>

\t\t<!-- More Articles -->
\t\t<section class="bg-[#f0f4f8] border-t border-[#e2e8f0] py-12">
\t\t\t<div class="container mx-auto px-4 max-w-5xl">
\t\t\t\t<h2 class="text-lg font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-8 text-center">More Guides &amp; Articles</h2>
\t\t\t\t<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
${moreArticlesHtml}
\t\t\t\t</div>
\t\t\t</div>
\t\t</section>
\t</main>
${renderFooter()}
\t<script src="/assets/js/pwa.js" defer></script>
\t<script src="/assets/js/main.js" defer></script>
</body>

</html>
`;
}

function buildBlogIndexHtml() {
  const categoryOrder = ['Guide', 'Tips', 'Technology', 'Roundup', 'Industry'];
  const counts = {};
  for (const a of sortedArticles) {
    counts[a.category] = (counts[a.category] || 0) + 1;
  }

  const filterButtonsHtml = [
    `\t\t\t\t<button type="button" data-filter="all" aria-pressed="true" class="blog-filter-btn bg-[#00234f] text-[#c4e2f5] border border-[#00234f] px-3.5 py-2 rounded text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer">All Guides (${sortedArticles.length})</button>`,
    ...categoryOrder
      .filter((cat) => counts[cat])
      .map(
        (cat) =>
          `\t\t\t\t<button type="button" data-filter="${slugify(cat)}" aria-pressed="false" class="blog-filter-btn bg-white text-[#00234f] border border-[#cbd5e1] hover:border-[#48d1cc] px-3.5 py-2 rounded text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer">${escapeHtml(cat)} (${counts[cat]})</button>`
      ),
  ].join('\n');

  const cardsHtml = sortedArticles
    .map(
      (a) => `\t\t\t<a href="/blog/${a.id}" data-category="${slugify(a.category)}" class="blog-card group bg-white rounded-xl border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 flex flex-col">
\t\t\t\t<div class="aspect-video bg-[#c4e2f5] overflow-hidden">
\t\t\t\t\t<img src="${a.thumbnail}" alt="${escapeHtml(a.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t</div>
\t\t\t\t<div class="p-6 flex-1 flex flex-col">
\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(a.category)} · ${a.date} · ${escapeHtml(a.read_time || '6 min read')}</span>
\t\t\t\t\t<h2 class="text-base font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-2 mb-2.5 group-hover:text-[#0e7490] transition-colors">${escapeHtml(a.title)}</h2>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed line-clamp-3 flex-1">${escapeHtml(a.excerpt)}</p>
\t\t\t\t\t<div class="mt-4 pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-[10px] font-mono">
\t\t\t\t\t\t<span class="text-[#64748b]">By ${escapeHtml(a.author)}</span>
\t\t\t\t\t\t<span class="font-bold text-[#00234f] uppercase tracking-wider group-hover:text-[#0e7490]">Read Guide →</span>
\t\t\t\t\t</div>
\t\t\t\t</div>
\t\t\t</a>`
    )
    .join('\n');

  const schemaJson = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'MyTopScore Gaming Blog & Strategy Guides',
      url: 'https://mytopscore.com/blog',
      description:
        'Original browser game strategy guides, physics breakdowns, puzzle solving strategies, and HTML5 notes authored by MyTopScore.',
      publisher: {
        '@type': 'Organization',
        name: 'Golocale Media AI LLP',
        alternateName: 'MyTopScore',
        url: 'https://mytopscore.com/about',
      },
      blogPost: sortedArticles.map((a) => ({
        '@type': 'BlogPosting',
        headline: a.title,
        url: `https://mytopscore.com/blog/${a.id}`,
        datePublished: a.date,
        author: {
          '@type': 'Organization',
          name: 'MyTopScore',
        },
      })),
    },
    null,
    2
  );

  return `<!DOCTYPE html>
<html lang="en">

<head>
\t<meta charset="UTF-8">
\t<meta name="viewport" content="width=device-width, initial-scale=1.0">
\t<title>Gaming Blog, Strategy Guides &amp; HTML5 Notes | MyTopScore</title>
\t<meta name="description" content="Read ${sortedArticles.length} original strategy guides, puzzle walkthroughs, physics primers, and HTML5 notes from the MyTopScore team.">
\t<link rel="canonical" href="https://mytopscore.com/blog">
\t<meta property="og:title" content="Gaming Blog &amp; Strategy Guides | MyTopScore">
\t<meta property="og:description" content="${sortedArticles.length} original browser game strategy guides, mechanics breakdowns, and HTML5 notes from MyTopScore.">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="https://mytopscore.com/blog">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="preconnect" href="https://pagead2.googlesyndication.com">
\t<meta http-equiv="Content-Security-Policy" content="${CSP_CONTENT}">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
${PWA_HEAD_TAGS}
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717" crossorigin="anonymous"></script>
\t<script type="application/ld+json">
${schemaJson}
\t</script>
</head>

<body class="flex flex-col min-h-screen fp-ready">
${renderHeader('blog')}
\t<main class="flex-grow container mx-auto px-4 py-10 max-w-6xl">
\t\t<nav class="text-xs text-[#475569] mb-4 font-mono" aria-label="Breadcrumb">
\t\t\t<a href="/" class="hover:text-[#00234f]">Home</a>
\t\t\t<span class="mx-2">/</span>
\t\t\t<span class="text-[#00234f] font-bold">Gaming Blog &amp; Strategy Guides</span>
\t\t</nav>

\t\t<div class="bg-white rounded-xl border border-[#e2e8f0] p-6 md:p-8 mb-8">
\t\t\t<span class="text-[11px] font-mono font-bold text-[#0e7490] uppercase tracking-widest">MyTopScore Editorial · ${sortedArticles.length} Original Guides</span>
\t\t\t<h1 class="text-2xl md:text-4xl font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-2 mb-3">Gaming Blog, Strategy Guides &amp; HTML5 Notes</h1>
\t\t\t<p class="text-sm text-[#475569] leading-relaxed max-w-3xl">Every guide on MyTopScore is written and playtested by the <a href="/about" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">MyTopScore team</a> (Golocale Media AI LLP, Mumbai, India). Explore high-score strategies, puzzle tactics, trajectory physics, and browser game notes.</p>
\t\t</div>

\t\t<!-- Interactive Category Filter -->
\t\t<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-lg border border-[#e2e8f0] p-4 mb-8">
\t\t\t<div class="flex flex-wrap gap-2" role="group" aria-label="Filter articles by category">
${filterButtonsHtml}
\t\t\t</div>
\t\t\t<span id="blog-visible-count" class="text-xs font-mono text-[#475569] uppercase tracking-wider shrink-0">Showing ${sortedArticles.length} Guides</span>
\t\t</div>

\t\t<!-- Articles Grid -->
\t\t<div id="blog-articles-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
${cardsHtml}
\t\t</div>

\t\t<!-- Single Ad Slot Below Editorial Grid -->
\t\t<div class="flex justify-center w-full mt-12">
\t\t\t<div class="ad-slot ad-leaderboard w-full max-w-3xl" aria-label="Advertisement">
\t\t\t\t<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7922397649195717"
\t\t\t\t\tdata-ad-slot="3136452347" data-ad-format="horizontal" data-full-width-responsive="true"></ins>
\t\t\t\t<script>
\t\t\t\t\t(adsbygoogle = window.adsbygoogle || []).push({});
\t\t\t\t</script>
\t\t\t</div>
\t\t</div>
\t</main>
${renderFooter()}
\t<script src="/assets/js/pwa.js" defer></script>
\t<script src="/assets/js/main.js" defer></script>
</body>

</html>
`;
}

function updateBlogPages() {
  const blogDir = path.join(ROOT, 'blog');
  if (!fs.existsSync(blogDir)) {
    fs.mkdirSync(blogDir, { recursive: true });
  }

  // Generate ALL 16 /blog/<id>.html pages cleanly from data/articles.json
  for (const article of articles) {
    const html = buildArticlePageHtml(article);
    fs.writeFileSync(path.join(blogDir, `${article.id}.html`), html, 'utf8');
  }

  // Generate /blog.html
  fs.writeFileSync(path.join(ROOT, 'blog.html'), buildBlogIndexHtml(), 'utf8');

  // Clean /article.html fallback shell: no AdSense + noindex
  let articleHtml = fs.readFileSync(path.join(ROOT, 'article.html'), 'utf8');
  articleHtml = stripAdSense(articleHtml);
  articleHtml = ensureNoindex(articleHtml, 'noindex, follow');
  articleHtml = articleHtml.replace(
    /<body class="flex flex-col min-h-screen(?:\s+fp-ready)?">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  articleHtml = articleHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('blog')
  );
  articleHtml = articleHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  if (!articleHtml.includes('/assets/js/main.js')) {
    articleHtml = articleHtml.replace(
      /<\/body>/,
      `\t<script src="/assets/js/main.js" defer></script>\n</body>`
    );
  }
  fs.writeFileSync(path.join(ROOT, 'article.html'), articleHtml, 'utf8');
}

// ==========================================
// 5. UPDATE /contact.html, /about.html, /privacy.html, /terms.html, /404.html, /play.html
// ==========================================
function replaceHeaderFooter(html, activeNav) {
  let out = html;
  if (out.includes('<!-- HEADER_PLACEHOLDER -->')) {
    out = out.replace('<!-- HEADER_PLACEHOLDER -->', renderHeader(activeNav));
  } else {
    out = out.replace(
      /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
      renderHeader(activeNav)
    );
  }
  if (out.includes('<!-- FOOTER_PLACEHOLDER -->')) {
    out = out.replace('<!-- FOOTER_PLACEHOLDER -->', renderFooter());
  } else {
    out = out.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  }
  return out;
}

function updateTrustAndUtilityPages() {
  const trustSpecs = [
    { file: 'contact.html', nav: 'contact', extraCsp: true },
    { file: 'about.html', nav: 'about', extraCsp: false },
    { file: 'privacy.html', nav: '', extraCsp: false },
    { file: 'terms.html', nav: '', extraCsp: false },
  ];

  for (const spec of trustSpecs) {
    let html = fs.readFileSync(path.join(ROOT, spec.file), 'utf8');
    if (spec.extraCsp) {
      html = html.replace(
        /connect-src 'self'([^;]*);/,
        (match, rest) =>
          rest.includes('https://api.web3forms.com')
            ? match
            : `connect-src 'self' https://api.web3forms.com${rest};`
      );
    }
    html = stripAdSense(html);
    html = ensureHeadExtras(html, { includeCsp: false });
    html = html.replace(
      /<body class="flex flex-col min-h-screen[^"]*">/,
      '<body class="flex flex-col min-h-screen bg-[#c4e2f5] fp-ready">'
    );
    html = replaceHeaderFooter(html, spec.nav);
    html = html.replace(/\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g, '');
    html = scrubBrand(html);
    for (const src of ['/assets/js/pwa.js', '/assets/js/main.js']) {
      if (!html.includes(src)) {
        html = html.replace(/<\/body>/, `\t<script src="${src}" defer></script>\n</body>`);
      }
    }
    fs.writeFileSync(path.join(ROOT, spec.file), html, 'utf8');
  }

  // 5E. /404.html (No AdSense allowed on 404 pages, add noindex, nofollow)
  let notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  notFoundHtml = stripAdSense(notFoundHtml);
  notFoundHtml = ensureNoindex(notFoundHtml, 'noindex, nofollow');
  notFoundHtml = ensureHeadExtras(notFoundHtml, { includeCsp: false });
  notFoundHtml = notFoundHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen bg-[#c4e2f5] fp-ready">'
  );
  notFoundHtml = replaceHeaderFooter(notFoundHtml, '');
  notFoundHtml = notFoundHtml.replace(
    /\s*data-skeleton="[^"]*"\s*data-skeleton-count="[^"]*"/g,
    ''
  );
  notFoundHtml = notFoundHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  notFoundHtml = scrubBrand(notFoundHtml);
  for (const src of ['/assets/js/pwa.js', '/assets/js/main.js']) {
    if (!notFoundHtml.includes(src)) {
      notFoundHtml = notFoundHtml.replace(/<\/body>/, `\t<script src="${src}" defer></script>\n</body>`);
    }
  }
  fs.writeFileSync(path.join(ROOT, '404.html'), notFoundHtml, 'utf8');

  // 5F. /play.html (redirect fallback shell — strip ALL AdSense scripts & slots, keep noindex)
  let playHtml = fs.readFileSync(path.join(ROOT, 'play.html'), 'utf8');
  playHtml = stripAdSense(playHtml);
  playHtml = ensureNoindex(playHtml, 'noindex, follow');
  playHtml = ensureHeadExtras(playHtml, { includeCsp: false });
  playHtml = playHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  playHtml = replaceHeaderFooter(playHtml, '');
  playHtml = playHtml.replace(
    /\s*data-skeleton="[^"]*"\s*data-skeleton-count="[^"]*"/g,
    ''
  );
  playHtml = playHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  playHtml = scrubBrand(playHtml);
  fs.writeFileSync(path.join(ROOT, 'play.html'), playHtml, 'utf8');
}

// ==========================================
// 6. GENERATE /sitemap.xml (ALL 51 CANONICAL URLS)
// ==========================================
function generateSitemap() {
  const urls = [];

  const addUrl = (loc, lastmod, changefreq, priority) => {
    urls.push(
      `\t<url>\n\t\t<loc>${loc}</loc>\n\t\t<lastmod>${lastmod}</lastmod>\n\t\t<changefreq>${changefreq}</changefreq>\n\t\t<priority>${priority}</priority>\n\t</url>`
    );
  };

  // Core pages (7)
  addUrl('https://mytopscore.com/', LAST_UPDATED, 'weekly', '1.0');
  addUrl('https://mytopscore.com/daily', LAST_UPDATED, 'daily', '0.9');
  addUrl('https://mytopscore.com/blog', LAST_UPDATED, 'weekly', '0.9');
  addUrl('https://mytopscore.com/about', LAST_UPDATED, 'monthly', '0.7');
  addUrl('https://mytopscore.com/contact', LAST_UPDATED, 'monthly', '0.6');
  addUrl('https://mytopscore.com/privacy-policy', LAST_UPDATED, 'monthly', '0.4');
  addUrl('https://mytopscore.com/terms', LAST_UPDATED, 'monthly', '0.4');

  // Category pages (7)
  for (const catKey of Object.keys(CATEGORY_META)) {
    addUrl(
      `https://mytopscore.com/category/${catKey}`,
      LAST_UPDATED,
      'weekly',
      catKey === 'all' ? '0.9' : '0.8'
    );
  }

  // All 16 Blog articles (using each article's real publication date)
  for (const a of sortedArticles) {
    addUrl(`https://mytopscore.com/blog/${a.id}`, a.date, 'monthly', '0.8');
  }

  // All 21 Games
  for (const g of games) {
    addUrl(`https://mytopscore.com/game/${g.id}`, LAST_UPDATED, 'monthly', '0.85');
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;

  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
}

generateHomepage();
generateCategoryPages();
updateGamePages();
generateDailyPage();
updateBlogPages();
updateTrustAndUtilityPages();
generateSitemap();

console.log(
  `Successfully pre-rendered MyTopScore portal (${games.length} games, ${articles.length} guides, 7 categories, daily.html, sitemap.xml).`
);
