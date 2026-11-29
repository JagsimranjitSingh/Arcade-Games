const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
const LAST_UPDATED = '2026-11-28';

const sortedArticles = [...articles].sort((a, b) => String(b.date).localeCompare(String(a.date)));

const AUTHOR_BIOS = {
  'Jashanjit Singh':
    'Lead Developer & Founder of FreshPlay Studios (MyTopScore.com). Architects the HTML5 Canvas and Phaser 3 game engines powering all 20 browser titles and writes technical devlogs on 60 FPS web performance.',
  'Maya Chen':
    'Game Designer & Puzzle Editor at FreshPlay Studios. Designs handcrafted logic grids, wave difficulty curves, and algorithmic strategy guides across our puzzle, strategy, and survival catalog.',
  'Devon Brooks':
    'Physics & QA Lead at FreshPlay Studios. Tunes 2D collision responses, trajectory arcs, and mobile touch ergonomics across desktop and smartphone browsers.',
};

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
      ? 'text-[#48d1cc] transition-all hover:-translate-y-1'
      : 'hover:text-[#48d1cc] transition-all hover:-translate-y-1';

  return `\t<header class="bg-[#00234f] border-b border-[#003d7a] relative z-50">
\t\t<div class="container mx-auto px-4 h-20 md:h-20 flex items-center justify-between">
\t\t\t<a href="/" class="flex items-center group" aria-label="mytopscore Home">
\t\t\t\t<img src="/assets/images/logo.png" alt="FreshPlay Arcade - MyTopScore logo" class="h-16 md:h-20 w-auto object-contain py-2">
\t\t\t</a>
\t\t\t<nav class="hidden md:flex gap-6 lg:gap-8 text-xs font-semibold tracking-[0.2em] text-[#c4e2f5] uppercase" aria-label="Main Navigation">
\t\t\t\t<a href="/category/all" class="${navLinkClass('all')}">All Games</a>
\t\t\t\t<a href="/category/puzzle" class="${navLinkClass('puzzle')}">Puzzle</a>
\t\t\t\t<a href="/category/action" class="${navLinkClass('action')}">Action</a>
\t\t\t\t<a href="/category/survival" class="${navLinkClass('survival')}">Survival</a>
\t\t\t\t<a href="/blog" class="${navLinkClass('blog')}">Blog</a>
\t\t\t\t<a href="/about" class="${navLinkClass('about')}">About</a>
\t\t\t\t<a href="/contact" class="${navLinkClass('contact')}">Contact</a>
\t\t\t</nav>
\t\t\t<div class="hidden md:flex items-center gap-4">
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
\t\t\t<button id="mobile-menu-btn" class="md:hidden text-[#c4e2f5]" aria-label="Toggle Menu">
\t\t\t\t<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"></path>
\t\t\t\t</svg>
\t\t\t</button>
\t\t</div>
\t</header>
\t<div id="mobile-menu-backdrop"
\t\tclass="fixed inset-0 bg-white/90 z-[60] hidden opacity-0 transition-opacity duration-300" aria-hidden="true"></div>
\t<nav id="mobile-menu"
\t\tclass="fixed inset-y-0 right-0 w-[300px] max-w-full bg-white border-l border-[#e2e8f0] z-[70] transform translate-x-full transition-transform duration-300 ease-in-out flex flex-col pt-5"
\t\taria-label="Mobile Navigation">
\t\t<div class="flex justify-end px-4 mb-2">
\t\t\t<button id="mobile-menu-close" class="text-[#64748b] hover:text-[#00234f]" aria-label="Close Menu">
\t\t\t\t<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path>
\t\t\t\t</svg>
\t\t\t</button>
\t\t</div>
\t\t<div class="px-6 mb-8">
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
\t\t<div class="flex flex-col gap-1 text-sm font-semibold tracking-widest text-[#64748b] uppercase px-2">
\t\t\t<a href="/category/all" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">All Games</a>
\t\t\t<a href="/category/puzzle" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Puzzle</a>
\t\t\t<a href="/category/action" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Action</a>
\t\t\t<a href="/category/survival" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Survival</a>
\t\t\t<a href="/category/physics-skill" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Physics &amp; Skill</a>
\t\t\t<a href="/category/strategy-idle" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Strategy &amp; Idle</a>
\t\t\t<a href="/blog" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Gaming Blog</a>
\t\t\t<a href="/about" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">About Us</a>
\t\t\t<a href="/contact" class="hover:text-[#00234f] hover:bg-[#e0f0fc] px-4 py-3 rounded transition-colors">Contact</a>
\t\t</div>
\t</nav>`;
}

function renderFooter() {
  return `\t<footer class="bg-[#00234f] border-t border-[#003d7a] pt-12 pb-6 mt-auto">
\t\t<div class="container mx-auto px-4">
\t\t\t<div class="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-[#c4e2f5] text-sm">
\t\t\t\t<div class="md:col-span-1 flex flex-col items-start gap-4">
\t\t\t\t\t<a href="/" class="flex items-center group" aria-label="mytopscore Home">
\t\t\t\t\t\t<img src="/assets/images/logo.png" alt="FreshPlay Arcade - MyTopScore logo" class="h-16 md:h-20 w-auto object-contain py-2">
\t\t\t\t\t</a>
\t\t\t\t\t<p class="text-xs max-w-sm leading-relaxed text-[#94a3b8]">MyTopScore / FreshPlay Arcade — Original HTML5 browser gaming portal by FreshPlay Studios. Free instant play across puzzle, action, survival, physics, and strategy genres with zero downloads.</p>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h4 class="text-[#c4e2f5] font-bold text-xs tracking-widest uppercase mb-4 border-l border-[#48d1cc] pl-2 font-liberation">Featured Games</h4>
\t\t\t\t\t<ul class="space-y-1.5 text-xs text-[#94a3b8]">
\t\t\t\t\t\t<li><a href="/game/neon-blade-dash" class="hover:text-[#48d1cc] transition-colors">Neon Blade Dash</a></li>
\t\t\t\t\t\t<li><a href="/game/orbit-striker" class="hover:text-[#48d1cc] transition-colors">Orbit Striker</a></li>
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
\t\t\t\t\t\t<li><a href="/category/puzzle" class="hover:text-[#48d1cc] transition-colors">Brain &amp; Puzzle Games</a></li>
\t\t\t\t\t\t<li><a href="/category/action" class="hover:text-[#48d1cc] transition-colors">Action &amp; Reflex Games</a></li>
\t\t\t\t\t\t<li><a href="/category/survival" class="hover:text-[#48d1cc] transition-colors">Survival Adventures</a></li>
\t\t\t\t\t\t<li><a href="/category/physics-skill" class="hover:text-[#48d1cc] transition-colors">Physics &amp; Skill Games</a></li>
\t\t\t\t\t\t<li><a href="/category/strategy-idle" class="hover:text-[#48d1cc] transition-colors">Strategy &amp; Idle Games</a></li>
\t\t\t\t\t\t<li><a href="/blog" class="hover:text-[#48d1cc] transition-colors">Strategy Guides (${articles.length})</a></li>
\t\t\t\t\t</ul>
\t\t\t\t</div>
\t\t\t\t<div>
\t\t\t\t\t<h4 class="text-[#c4e2f5] font-bold text-xs tracking-widest uppercase mb-4 border-l border-[#48d1cc] pl-2 font-liberation">Company &amp; Trust</h4>
\t\t\t\t\t<ul class="space-y-1.5 text-xs text-[#94a3b8]">
\t\t\t\t\t\t<li><a href="/about" class="hover:text-[#48d1cc] transition-colors">About FreshPlay Studios</a></li>
\t\t\t\t\t\t<li><a href="/contact" class="hover:text-[#48d1cc] transition-colors">Contact &amp; Support</a></li>
\t\t\t\t\t\t<li><a href="/terms" class="hover:text-[#48d1cc] transition-colors">Terms of Service</a></li>
\t\t\t\t\t\t<li><a href="/privacy-policy" class="hover:text-[#48d1cc] transition-colors">Privacy Policy</a></li>
\t\t\t\t\t\t<li><a href="mailto:support@mytopscore.com" class="hover:text-[#48d1cc] transition-colors">support@mytopscore.com</a></li>
\t\t\t\t\t</ul>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<div class="border-t border-[#003d7a] pt-6 flex flex-col md:flex-row items-center justify-between text-xs text-[#c4e2f5] font-mono tracking-wider">
\t\t\t\t<p>&copy; 2026 MyTopScore / FreshPlay Arcade (FreshPlay Studios). All rights reserved.</p>
\t\t\t\t<div class="flex gap-6 mt-4 md:mt-0 items-center text-[11px] text-[#94a3b8]">
\t\t\t\t\t<a href="/about" class="hover:text-[#48d1cc] transition-colors">Editorial Team</a>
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
  const featuredIds = ['neon-blade-dash', 'chroma-sort'];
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
\t\t\t\t\t\t\t\t<span class="text-[#0e7490] text-[10px] font-mono font-bold uppercase mb-1 tracking-wider">${escapeHtml(g.category)} · HTML5 60 FPS</span>
\t\t\t\t\t\t\t\t<h3 class="font-bold text-[#00234f] uppercase group-hover:text-[#48d1cc] transition-colors truncate mb-1.5">${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t\t\t<p class="text-xs text-[#475569] line-clamp-2 mb-2 leading-relaxed">${escapeHtml(g.description)}</p>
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
\t\t\t\t\t\t\t\t\t<h3 class="font-bold text-sm text-[#00234f] truncate">${escapeHtml(g.title)}</h3>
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
\t<title>MyTopScore (FreshPlay Arcade) — 20 Original HTML5 Browser Games &amp; Strategy Guides</title>
\t<meta name="description"
\t\tcontent="Play 20 original HTML5 browser games built by FreshPlay Studios on MyTopScore. Instant 60 FPS gameplay across Puzzle, Action, Survival, Physics, and Strategy genres plus in-depth playtested guides.">
\t<link rel="canonical" href="https://mytopscore.com/">
\t<meta property="og:title" content="MyTopScore (FreshPlay Arcade) — 20 Original HTML5 Browser Games &amp; Guides">
\t<meta property="og:description" content="Play 20 original HTML5 browser games instantly on MyTopScore. Zero downloads, handcrafted mechanics, and playtested strategy guides.">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta name="twitter:card" content="summary_large_image">
\t<meta name="twitter:title" content="MyTopScore — Original HTML5 Browser Games &amp; Strategy Guides">
\t<meta name="twitter:description" content="Play 20 original HTML5 games instantly in your browser. Puzzle, Action, Survival, Physics &amp; Strategy.">
\t<meta name="twitter:image" content="https://mytopscore.com/assets/images/logo.png">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="https://mytopscore.com/">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="preconnect" href="https://pagead2.googlesyndication.com">
\t<link rel="preconnect" href="https://googleads.g.doubleclick.net">
\t<meta http-equiv="Content-Security-Policy" content="
\t\tdefault-src 'self'; 
\t\tscript-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://*.googlesyndication.com https://*.googleadservices.com https://*.adtrafficquality.google https://*.google.com https://*.doubleclick.net; 
\t\tstyle-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; 
\t\tfont-src 'self' https://fonts.gstatic.com data:; 
\t\timg-src 'self' https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google https://*.doubleclick.net data: blob:; 
\t\tframe-src 'self' https://*.doubleclick.net https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google; 
\t\tconnect-src 'self' https://*.googlesyndication.com https://*.adtrafficquality.google https://*.doubleclick.net https://*.google.com https://cdn.jsdelivr.net;
\t\tmedia-src 'self';
\t">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
\t<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7922397649195717"
\t\tcrossorigin="anonymous"></script>
\t<script type="application/ld+json">
\t{
\t\t"@context": "https://schema.org",
\t\t"@type": "WebSite",
\t\t"name": "FreshPlay Arcade",
\t\t"alternateName": "MyTopScore",
\t\t"url": "https://mytopscore.com/",
\t\t"description": "Play 20 original HTML5 games instantly on MyTopScore (FreshPlay Arcade). Puzzle, Action, Survival, Physics, Endless Runner, and Strategy browser games with zero downloads and original player strategy guides.",
\t\t"publisher": {
\t\t\t"@type": "Organization",
\t\t\t"name": "FreshPlay Studios",
\t\t\t"url": "https://mytopscore.com/about"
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
\t\t\t\t<h1 class="text-xl md:text-2xl font-bold text-[#00234f] uppercase tracking-wider font-liberation">MyTopScore — Original HTML5 Browser Games &amp; Strategy Guides</h1>
\t\t\t\t<p class="text-xs text-[#334155] mt-1">20 handcrafted browser games by FreshPlay Studios with playtested strategy guides, full controls breakdowns, and zero downloads.</p>
\t\t\t</div>
\t\t\t<div class="flex items-center gap-2.5 shrink-0">
\t\t\t\t<a href="/category/all" class="text-[11px] font-mono font-bold uppercase tracking-wider bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] px-3.5 py-2 rounded transition-colors">All ${games.length} Games</a>
\t\t\t\t<a href="/blog" class="text-[11px] font-mono font-bold uppercase tracking-wider bg-white text-[#00234f] border border-[#cbd5e1] hover:border-[#48d1cc] px-3.5 py-2 rounded transition-colors">${articles.length} Strategy Guides</a>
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
\t\t\t\t\t<p class="text-xs text-[#334155] mt-1 pl-4">Original mechanics breakdowns, high-score strategies, and HTML5 engineering devlogs authored by the FreshPlay Studios team.</p>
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
\t\t\t\t<h2 class="text-2xl md:text-3xl font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-4">About MyTopScore &amp; FreshPlay Arcade</h2>
\t\t\t\t<p class="text-[#475569] text-sm md:text-base max-w-2xl mx-auto leading-relaxed">An independent HTML5 browser gaming portal and strategy publication built by FreshPlay Studios — zero downloads, zero forced sign-ups, and transparent editorial craftsmanship.</p>
\t\t\t</div>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">60 FPS Browser Engine</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">Every game on MyTopScore is engineered in-house using HTML5 Canvas, WebGL, and Phaser 3. Play directly on desktop, tablet, or smartphone browsers without installing plugins, downloading apps, or creating accounts.</p>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">Playtested Strategy Guides</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">Alongside our ${games.length} original titles, our <a href="/about" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">editorial &amp; engineering team</a> publishes ${articles.length} original strategy breakdowns, physics primers, and engineering devlogs with real controls tips and mechanics tables.</p>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<div class="w-10 h-10 bg-[#00234f] rounded flex items-center justify-center mb-4">
\t\t\t\t\t\t<svg width="20" height="20" fill="none" stroke="#48d1cc" stroke-width="2" viewBox="0 0 24 24">
\t\t\t\t\t\t\t<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
\t\t\t\t\t\t</svg>
\t\t\t\t\t</div>
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-3 font-liberation">Local Saves &amp; Transparency</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed">MyTopScore requires no user accounts or passwords. High scores and upgrade progress stay locally in your browser via <code class="bg-[#f0f4f8] px-1 rounded">localStorage</code>, and our <a href="/privacy-policy" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Privacy Policy</a> clearly documents how ad cookies work.</p>
\t\t\t\t</div>
\t\t\t</div>
\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-8">
\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest mb-4 font-liberation">Explore Our Six Gameplay Genres</h3>
\t\t\t\t<div class="text-[#475569] text-xs leading-relaxed space-y-4">
\t\t\t\t\t<p>FreshPlay Arcade (<strong class="text-[#00234f]">MyTopScore.com</strong>) is built and maintained by FreshPlay Studios to give players fast, reliable web games backed by substantive documentation. Every title is playtested across desktop and mobile browsers before release.</p>
\t\t\t\t\t<p>Our library spans six genres: <a href="/category/puzzle" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Puzzle</a> games that challenge spatial reasoning and logic, <a href="/category/action" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Action</a> titles that reward clean reflex timing, <a href="/category/survival" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Survival</a> adventures focused on hazard navigation and resource management, <a href="/category/endless-runner" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Endless Runner</a> courses for fast-paced runs, <a href="/category/physics-skill" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Physics &amp; Skill</a> challenges built around deterministic trajectories, and <a href="/category/strategy-idle" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Strategy &amp; Idle</a> games for players who enjoy compounding upgrades and wave tactics.</p>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</section>
${renderFooter()}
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
    heading: 'Explore All 20 Original HTML5 Browser Games',
    title: 'Explore All Free HTML5 Browser Games — FreshPlay Arcade | MyTopScore',
    description:
      'Browse and play all 20 original HTML5 browser games on FreshPlay Arcade (MyTopScore). Filter by Action, Puzzle, Survival, Physics & Skill, Endless Runner, and Strategy & Idle.',
    intro: [
      'Welcome to the complete FreshPlay Arcade game directory. Every title in our 20-game collection is developed in-house by FreshPlay Studios using HTML5 Canvas, WebGL, and the Phaser framework to deliver 60 frames-per-second gameplay directly in your web browser without downloads, plugins, or user accounts.',
      'Use the category navigation below to explore games by genre, or browse our full catalog organized across six distinct gameplay pillars: Action, Puzzle, Endless Runner, Survival, Physics & Skill, and Strategy & Idle. Each game page includes instant browser play, keyboard and touch control schemes, game mechanics breakdowns, and pro strategy tips.',
    ],
  },
  puzzle: {
    slug: 'puzzle',
    name: 'Puzzle',
    heading: 'Free Brain & Logic Puzzle Browser Games',
    title: 'Free Online Puzzle Games — Brain & Logic HTML5 Games | FreshPlay Arcade',
    description:
      'Challenge your brain with free original HTML5 puzzle games on FreshPlay Arcade. Play Chroma Sort, Block Unblock, Light Linker, and Hexa Merge instantly in your browser.',
    intro: [
      'Puzzle games on FreshPlay Arcade are designed for players who enjoy genuine spatial reasoning, pattern recognition, and multi-step logic challenges rather than random match-three luck. Every puzzle in our collection introduces mechanics progressively so you can internalize the rules before tackling complex board states.',
      'Whether you are untangling interlocking neon sliders in Block Unblock, routing non-intersecting energy circuits in Light Linker, planning six-directional number combinations in Hexa Merge, or optimizing tube transfers in Chroma Sort, our HTML5 puzzle suite exercises working memory and forward planning on both desktop and mobile.',
    ],
  },
  action: {
    slug: 'action',
    name: 'Action',
    heading: 'Free Fast-Paced Action & Reflex Browser Games',
    title: 'Free Online Action Games — Fast Reflex HTML5 Arcade Games | FreshPlay Arcade',
    description:
      'Test your reflexes with free HTML5 action games on FreshPlay Arcade. Play Neon Blade Dash, Orbit Striker, Hyper Hexagon, and Glitch Jumper at 60 FPS in your browser.',
    intro: [
      'Our Action category is built around pure arcade responsiveness: zero input lag, 60 FPS rendering, and escalating wave intensity that rewards sharp visual tracking and split-second decision-making. Every action title starts immediately with no lengthy cutscenes or paywalls.',
      'Slice beat-synced geometric waves while dodging red glitch blocks in Neon Blade Dash, rotate dual-polarity shields to deflect incoming laser volleys in Orbit Striker, thread your ship through collapsing geometric mazes in Hyper Hexagon, or time rhythm-based platform leaps in Glitch Jumper.',
    ],
  },
  survival: {
    slug: 'survival',
    name: 'Survival',
    heading: 'Free Survival & Hazard-Navigation Browser Games',
    title: 'Free Online Survival Games — Deep Dive & Space Scavenger | FreshPlay Arcade',
    description:
      'Test your endurance and resource management in free HTML5 survival games on FreshPlay Arcade. Play Deep Dive and Space Scavenger instantly in your browser.',
    intro: [
      'Survival games on FreshPlay Arcade combine high-stakes hazard navigation with real-time resource management. Unlike pure reflex games where speed is the only variable, survival titles force you to balance risk versus reward on every second of your run.',
      'Descend into procedurally generated ocean trenches while monitoring oxygen reserves and sonar pings in Deep Dive, or pilot a scavenger vessel through dense asteroid fields to harvest hull-upgrading scrap in Space Scavenger.',
    ],
  },
  'physics-skill': {
    slug: 'physics-skill',
    name: 'Physics & Skill',
    heading: 'Free Physics & Precision Skill Browser Games',
    title: 'Free Physics & Skill Games — Pinball, Drift & Trajectory Games | FreshPlay Arcade',
    description:
      'Master momentum, trajectories, and timing in free HTML5 physics and skill games on FreshPlay Arcade. Play Neon Pinball, Sling Drift, Stack Builder, and Cannon Basketball.',
    intro: [
      'Physics & Skill games reward players who understand momentum, angular velocity, gravity, and precise release windows. Powered by deterministic 2D physics simulation in the browser, every bounce, swing, and ricochet behaves consistently so you can master repeatable techniques.',
      'Chain multi-ball bumper combos in Neon Pinball, tether your car around hairpin corners using centripetal force in Sling Drift, align oscillating tower blocks in Stack Builder, or calculate multi-wall bank shots in Cannon Basketball.',
    ],
  },
  'endless-runner': {
    slug: 'endless-runner',
    name: 'Endless Runner',
    heading: 'Free Endless Runner & Speed Parkour Browser Games',
    title: 'Free Endless Runner Games — Neon Rider & Rooftop Cyber Punk | FreshPlay Arcade',
    description:
      'Race through procedural neon highways and cyberpunk rooftops in free HTML5 endless runner games on FreshPlay Arcade. Play Neon Rider and Rooftop Cyber Punk.',
    intro: [
      'Endless Runner games on FreshPlay Arcade deliver high-velocity procedural courses where no two runs are ever identical. As your distance multiplier climbs, track speed accelerates and obstacle combinations tighten, testing your ability to read terrain ahead of your character.',
      'Launch a glowing light-cycle across gap-spanning highway ramps in Neon Rider, or chain high-speed rooftop vaults and vent slides across a cyberpunk skyline in Rooftop Cyber Punk.',
    ],
  },
  'strategy-idle': {
    slug: 'strategy-idle',
    name: 'Strategy & Idle',
    heading: 'Free Strategy, Tower Defense & Idle Tycoon Browser Games',
    title: 'Free Strategy & Idle Games — Tower Defense & Tycoon HTML5 Games | FreshPlay Arcade',
    description:
      'Build, merge, and optimize in free HTML5 strategy and idle games on FreshPlay Arcade. Play Idle Arcade Tycoon, Merge Weapons, Tower Defense Minimal, and Clicker Miner.',
    intro: [
      'Strategy & Idle games are crafted for thinkers who love resource allocation, upgrade trees, compounding efficiency, and tactical placement. All progress is automatically saved in your browser via localStorage so you can build your empire across multiple sessions.',
      'Expand a single retro cabinet into a thriving cyber-entertainment floor in Idle Arcade Tycoon, forge higher-tier hero gear in Merge Weapons, place laser turrets along optimal choke points in Tower Defense Minimal, or automate deep-crust excavation in Clicker Miner.',
    ],
  },
};

function renderGameCard(g) {
  return `\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 group">
\t\t\t\t\t<div class="aspect-[4/3] bg-[#c4e2f5] overflow-hidden relative">
\t\t\t\t\t\t<img src="${g.thumbnail_url}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
\t\t\t\t\t\t<span class="absolute top-2 right-2 bg-[#00234f]/90 text-[#c4e2f5] text-[10px] font-bold px-2 py-0.5 rounded font-mono uppercase">HTML5 · 60 FPS</span>
\t\t\t\t\t</div>
\t\t\t\t\t<div class="p-4">
\t\t\t\t\t\t<span class="text-[10px] font-bold text-[#0e7490] uppercase tracking-widest font-mono">${escapeHtml(g.category)}</span>
\t\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-1 group-hover:text-[#0e7490] transition-colors">${escapeHtml(g.title)}</h3>
\t\t\t\t\t\t<p class="text-xs text-[#475569] mt-1.5 line-clamp-2 leading-relaxed">${escapeHtml(g.description)}</p>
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
        name: 'FreshPlay Studios',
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
\t<meta http-equiv="Content-Security-Policy" content="
\t\tdefault-src 'self'; 
\t\tscript-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://*.googlesyndication.com https://*.googleadservices.com https://*.adtrafficquality.google https://*.google.com https://*.doubleclick.net; 
\t\tstyle-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; 
\t\tfont-src 'self' https://fonts.gstatic.com data:; 
\t\timg-src 'self' https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google https://*.doubleclick.net data: blob:; 
\t\tframe-src 'self' https://*.doubleclick.net https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google; 
\t\tconnect-src 'self' https://*.googlesyndication.com https://*.adtrafficquality.google https://*.doubleclick.net https://*.google.com https://cdn.jsdelivr.net;
\t\tmedia-src 'self';
\t">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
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
\t\t\t<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-4 text-center">FreshPlay Arcade Genre Guides &amp; Player Resources</h2>
\t\t\t<p class="text-[#475569] text-sm text-center max-w-2xl mx-auto mb-10 leading-relaxed">Every game on MyTopScore is engineered for instant browser execution with zero downloads. Dive deeper into mechanics and high-score tactics with our editorial guides.</p>
\t\t\t<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Puzzle &amp; Brain Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Our puzzle games challenge your logic, spatial reasoning, and pattern recognition. From color-sorting challenges like <a href="/game/chroma-sort" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Chroma Sort</a> to sliding block puzzles like <a href="/game/block-unblock" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Block Unblock</a> and hexagonal number merges in <a href="/game/hexa-merge" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Hexa Merge</a>, every level is handcrafted.</p>
\t\t\t\t\t<a href="/blog/chroma-sort-algorithmic-solving-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Chroma Sort Algorithmic Solving Guide →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Action &amp; Reflex Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Test your reaction speed with 60 FPS arcade action. Slice glowing geometric waves in <a href="/game/neon-blade-dash" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Neon Blade Dash</a>, deflect dual-color lasers in <a href="/game/orbit-striker" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Orbit Striker</a>, or navigate collapsing walls in <a href="/game/hyper-hexagon" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Hyper Hexagon</a>.</p>
\t\t\t\t\t<a href="/blog/tips-to-master-neon-blade-dash" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: 5 Tips to Master Neon Blade Dash →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Survival &amp; Endless Runners</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Push your endurance in <a href="/game/deep-dive" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Deep Dive</a> and <a href="/game/space-scavenger" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Space Scavenger</a>, or race across procedural cyberpunk tracks in <a href="/game/neon-rider" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Neon Rider</a> and <a href="/game/rooftop-cyber-punk" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Rooftop Cyber Punk</a>.</p>
\t\t\t\t\t<a href="/blog/survival-games-strategy-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Survival Games Strategy Guide →</a>
\t\t\t\t</div>
\t\t\t\t<div class="bg-white rounded-lg border border-[#e2e8f0] p-6">
\t\t\t\t\t<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-widest font-liberation mb-3 border-l-2 border-[#48d1cc] pl-3">Physics, Strategy &amp; Idle Games</h3>
\t\t\t\t\t<p class="text-[#475569] text-xs leading-relaxed mb-3">Master momentum in <a href="/game/sling-drift" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Sling Drift</a> and <a href="/game/cannon-basketball" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Cannon Basketball</a>, or optimize wave layouts in <a href="/game/tower-defense-minimal" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Tower Defense Minimal</a> and <a href="/game/clicker-miner" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">Clicker Miner</a>.</p>
\t\t\t\t\t<a href="/blog/tower-defense-minimal-wave-economy-guide" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">Read Guide: Tower Defense Minimal Wave Economy →</a>
\t\t\t\t</div>
\t\t\t</div>
\t\t</div>
\t</section>
${renderFooter()}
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
// 3. ENHANCE ALL 20 /game/*.html PAGES
// ==========================================
function updateGamePages() {
  const gameDir = path.join(ROOT, 'game');
  const files = fs.readdirSync(gameDir).filter((f) => f.endsWith('.html'));

  for (const file of files) {
    const filePath = path.join(gameDir, file);
    const gameId = file.replace(/\.html$/, '');
    const gameObj = games.find((g) => g.id === gameId);
    let html = fs.readFileSync(filePath, 'utf8');

    // 1. Ensure body has fp-ready
    html = html.replace(
      /<body class="flex flex-col min-h-screen(?:\s+fp-ready)?">/,
      '<body class="flex flex-col min-h-screen fp-ready">'
    );

    // 2. Replace header with full header + mobile menu drawer
    const catSlug = gameObj ? slugify(gameObj.category) : '';
    html = html.replace(
      /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
      renderHeader(catSlug)
    );

    // 3. Add id="game-player-frame" to player frame for fullscreen toggle
    html = html.replace(
      /<div (?:id="game-player-frame" )?class="relative aspect-video bg-\[#0a0a0a\] rounded-lg overflow-hidden border border-\[#1a1a2e\]">/,
      '<div id="game-player-frame" class="relative aspect-video bg-[#0a0a0a] rounded-lg overflow-hidden border border-[#1a1a2e]">'
    );

    // 4. Replace fabricated rating subtitle & fake play count badges with authentic controls + Fullscreen button
    if (gameObj) {
      const controlsLabel = getControlsLabel(gameObj);
      html = html.replace(
        /<p class="text-xs text-\[#(?:48d1cc|0e7490)\] font-mono mt-1 uppercase tracking-widest font-bold">By FreshPlay Studios[\s\S]*?<\/p>/,
        `<p class="text-xs text-[#0e7490] font-mono mt-1 uppercase tracking-widest font-bold">By FreshPlay Studios · ${escapeHtml(gameObj.category)} Category · HTML5 / Phaser</p>`
      );

      html = html.replace(
        /<div class="flex items-center gap-2(?: flex-wrap)?">\s*<span class="bg-\[#c4e2f5\][\s\S]*?<\/div>/,
        `<div class="flex items-center gap-2 flex-wrap">
\t\t\t\t\t\t\t<span class="bg-[#c4e2f5] text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded">${escapeHtml(controlsLabel)}</span>
\t\t\t\t\t\t\t<span class="bg-[#e2e8f0] text-[#00234f] text-xs font-mono px-3 py-1.5 rounded">60 FPS · Free</span>
\t\t\t\t\t\t\t<button id="fullscreen-game-btn" type="button" class="bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] text-xs font-mono font-bold px-3 py-1.5 rounded transition-colors cursor-pointer" aria-label="Toggle Fullscreen">Fullscreen</button>
\t\t\t\t\t\t</div>`
      );
    }

    // 5. Build clean VideoGame + FAQPage JSON-LD WITHOUT fabricated aggregateRating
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
            name: 'FreshPlay Studios',
            url: 'https://mytopscore.com/about',
          },
          publisher: {
            '@type': 'Organization',
            name: 'FreshPlay Arcade',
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
            name: m[1].trim(),
            acceptedAnswer: {
              '@type': 'Answer',
              text: m[2].trim(),
            },
          })),
        },
      ];

      html = html.replace(
        /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
        `<script type="application/ld+json">\n${JSON.stringify(structuredData, null, 2)}\n\t</script>`
      );
    }

    // 6. Dynamically match 3 related articles for THIS specific game
    const matchedGuides = getRelatedArticlesForGame(gameObj);
    const relatedGuidesHtml = `\t\t<!-- Related Editorial Guides -->
\t\t<section class="bg-[#f0f4f8] rounded-lg border border-[#e2e8f0] p-8 mb-12">
\t\t\t<div class="flex items-center justify-between mb-6">
\t\t\t\t<h2 class="text-lg font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-4">Related Gaming Guides &amp; Articles</h2>
\t\t\t\t<a href="/blog" class="text-xs font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase">All ${articles.length} Guides →</a>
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

    // 7. Replace footer with clean unified footer and ensure main.js is loaded
    html = html.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());

    if (!html.includes('/assets/js/main.js')) {
      html = html.replace(
        /<\/body>/,
        `\t<script src="/assets/js/main.js" defer></script>\n</body>`
      );
    }

    fs.writeFileSync(filePath, html, 'utf8');
  }
}

// ==========================================
// 4. GENERATE ALL 16 /blog/*.html, /blog.html, AND CLEAN /article.html
// ==========================================
function buildArticlePageHtml(article) {
  const canonicalUrl = `https://mytopscore.com/blog/${article.id}`;
  const authorName = article.author || 'Jashanjit Singh';
  const authorRole = article.author_role || 'Editorial Team, FreshPlay Studios';
  const authorBio =
    AUTHOR_BIOS[authorName] ||
    'Writer and game designer at FreshPlay Studios covering HTML5 browser game mechanics, performance engineering, and player strategy.';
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
        '@type': 'Person',
        name: authorName,
        jobTitle: authorRole,
        url: 'https://mytopscore.com/about',
      },
      publisher: {
        '@type': 'Organization',
        name: 'FreshPlay Studios',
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
\t<title>${escapeHtml(article.title)} — FreshPlay Arcade Blog | MyTopScore</title>
\t<meta name="description" content="${escapeHtml(article.excerpt)}">
\t<link rel="canonical" href="${canonicalUrl}">
\t<meta property="og:title" content="${escapeHtml(article.title)} — FreshPlay Arcade">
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
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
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
\t\t\t\t\t\t\t\t<a href="/about" class="text-[11px] font-mono font-bold text-[#00234f] hover:text-[#0e7490] uppercase tracking-wider">Meet the FreshPlay Editorial Team →</a>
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
      name: 'FreshPlay Arcade Gaming Blog & Strategy Guides',
      url: 'https://mytopscore.com/blog',
      description:
        'Original browser game strategy guides, physics breakdowns, puzzle solving algorithms, and HTML5 engineering devlogs authored by FreshPlay Studios.',
      publisher: {
        '@type': 'Organization',
        name: 'FreshPlay Studios',
        url: 'https://mytopscore.com/about',
      },
      blogPost: sortedArticles.map((a) => ({
        '@type': 'BlogPosting',
        headline: a.title,
        url: `https://mytopscore.com/blog/${a.id}`,
        datePublished: a.date,
        author: {
          '@type': 'Person',
          name: a.author,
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
\t<title>Gaming Blog, Strategy Guides &amp; HTML5 Devlogs — FreshPlay Arcade | MyTopScore</title>
\t<meta name="description" content="Read ${sortedArticles.length} original strategy guides, puzzle walkthroughs, physics primers, and Phaser HTML5 engineering devlogs written by the FreshPlay Studios team.">
\t<link rel="canonical" href="https://mytopscore.com/blog">
\t<meta property="og:title" content="Gaming Blog &amp; Strategy Guides — FreshPlay Arcade | MyTopScore">
\t<meta property="og:description" content="${sortedArticles.length} original browser game strategy guides, mechanics breakdowns, and HTML5 devlogs by FreshPlay Studios.">
\t<meta property="og:type" content="website">
\t<meta property="og:url" content="https://mytopscore.com/blog">
\t<meta property="og:image" content="https://mytopscore.com/assets/images/logo.png">
\t<link rel="preconnect" href="https://cdn.tailwindcss.com">
\t<link rel="preconnect" href="https://pagead2.googlesyndication.com">
\t<link rel="stylesheet" href="/assets/css/style.css">
\t<script src="https://cdn.tailwindcss.com"></script>
\t<link rel="icon" href="/assets/images/logo.png" type="image/png">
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
\t\t\t<span class="text-[11px] font-mono font-bold text-[#0e7490] uppercase tracking-widest">FreshPlay Editorial · ${sortedArticles.length} Original Guides</span>
\t\t\t<h1 class="text-2xl md:text-4xl font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-2 mb-3">Gaming Blog, Strategy Guides &amp; HTML5 Devlogs</h1>
\t\t\t<p class="text-sm text-[#475569] leading-relaxed max-w-3xl">Every guide on MyTopScore is written and playtested directly by the developers and designers at <a href="/about" class="text-[#00234f] font-bold hover:text-[#0e7490] underline">FreshPlay Studios</a>. Explore high-score strategies, puzzle algorithms, trajectory physics, and behind-the-scenes Phaser 3 engineering notes.</p>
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
function updateTrustAndUtilityPages() {
  // 5A. /contact.html (no ads)
  let contactHtml = fs.readFileSync(path.join(ROOT, 'contact.html'), 'utf8');
  contactHtml = contactHtml.replace(
    /connect-src 'self'([^;]*);/,
    (match, rest) =>
      rest.includes('https://api.web3forms.com')
        ? match
        : `connect-src 'self' https://api.web3forms.com${rest};`
  );
  contactHtml = stripAdSense(contactHtml);
  contactHtml = contactHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen bg-[#c4e2f5] fp-ready">'
  );
  contactHtml = contactHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('contact')
  );
  contactHtml = contactHtml.replace(
    /<h3 class="text-\[#00234f\] font-bold mb-2 font-liberation tracking-widest uppercase">Office<\/h3>[\s\S]*?<\/p>/,
    `<h3 class="text-[#00234f] font-bold mb-2 font-liberation tracking-widest uppercase">Digital Studio &amp; Support Hours</h3>
\t\t\t\t\t\t<p class="text-[#64748b] text-xs mb-2 leading-relaxed">FreshPlay Studios (MyTopScore.com) operates as a remote-first digital game studio. Our engineering &amp; editorial support team reviews inquiries Monday – Friday, 9:00 AM – 6:00 PM UTC (typical response time: 24–48 hours).</p>
\t\t\t\t\t\t<p class="text-[#00234f] text-xs font-mono tracking-wider">Privacy &amp; DMCA: <a href="mailto:privacy@mytopscore.com" class="hover:underline">privacy@mytopscore.com</a></p>`
  );
  contactHtml = contactHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  contactHtml = contactHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  fs.writeFileSync(path.join(ROOT, 'contact.html'), contactHtml, 'utf8');

  // 5B. /about.html (no ads)
  let aboutHtml = fs.readFileSync(path.join(ROOT, 'about.html'), 'utf8');
  aboutHtml = stripAdSense(aboutHtml);
  aboutHtml = aboutHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  aboutHtml = aboutHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('about')
  );
  aboutHtml = aboutHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  if (!aboutHtml.includes('/assets/js/main.js')) {
    aboutHtml = aboutHtml.replace(
      /<\/body>/,
      `\t<script src="/assets/js/main.js" defer></script>\n</body>`
    );
  }
  fs.writeFileSync(path.join(ROOT, 'about.html'), aboutHtml, 'utf8');

  // 5C. /privacy.html (no ads)
  let privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  privacyHtml = stripAdSense(privacyHtml);
  privacyHtml = privacyHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  privacyHtml = privacyHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('')
  );
  privacyHtml = privacyHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  privacyHtml = privacyHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  if (!privacyHtml.includes('/assets/js/main.js')) {
    privacyHtml = privacyHtml.replace(
      /<\/body>/,
      `\t<script src="/assets/js/main.js" defer></script>\n</body>`
    );
  }
  fs.writeFileSync(path.join(ROOT, 'privacy.html'), privacyHtml, 'utf8');

  // 5D. /terms.html (no ads)
  let termsHtml = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
  termsHtml = stripAdSense(termsHtml);
  termsHtml = termsHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  termsHtml = termsHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('')
  );
  termsHtml = termsHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  if (!termsHtml.includes('/assets/js/main.js')) {
    termsHtml = termsHtml.replace(
      /<\/body>/,
      `\t<script src="/assets/js/main.js" defer></script>\n</body>`
    );
  }
  fs.writeFileSync(path.join(ROOT, 'terms.html'), termsHtml, 'utf8');

  // 5E. /404.html (No AdSense allowed on 404 pages, add noindex, nofollow)
  let notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  notFoundHtml = stripAdSense(notFoundHtml);
  notFoundHtml = ensureNoindex(notFoundHtml, 'noindex, nofollow');
  notFoundHtml = notFoundHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen bg-[#c4e2f5] fp-ready">'
  );
  notFoundHtml = notFoundHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('')
  );
  notFoundHtml = notFoundHtml.replace(
    /\s*data-skeleton="[^"]*"\s*data-skeleton-count="[^"]*"/g,
    ''
  );
  notFoundHtml = notFoundHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  notFoundHtml = notFoundHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  fs.writeFileSync(path.join(ROOT, '404.html'), notFoundHtml, 'utf8');

  // 5F. /play.html (redirect fallback shell — strip ALL AdSense scripts & slots, keep noindex)
  let playHtml = fs.readFileSync(path.join(ROOT, 'play.html'), 'utf8');
  playHtml = stripAdSense(playHtml);
  playHtml = ensureNoindex(playHtml, 'noindex, follow');
  playHtml = playHtml.replace(
    /<body class="flex flex-col min-h-screen[^"]*">/,
    '<body class="flex flex-col min-h-screen fp-ready">'
  );
  playHtml = playHtml.replace(
    /<header class="bg-\[#00234f\][\s\S]*?<\/header>(?:\s*<div id="mobile-menu-backdrop"[\s\S]*?<\/nav>)?/,
    renderHeader('')
  );
  playHtml = playHtml.replace(
    /\s*data-skeleton="[^"]*"\s*data-skeleton-count="[^"]*"/g,
    ''
  );
  playHtml = playHtml.replace(/<footer[\s\S]*?<\/footer>/, renderFooter());
  playHtml = playHtml.replace(
    /\s*<script src="\/assets\/js\/skeleton\.js" defer><\/script>/g,
    ''
  );
  fs.writeFileSync(path.join(ROOT, 'play.html'), playHtml, 'utf8');
}

// ==========================================
// 6. GENERATE /sitemap.xml (ALL 49 CANONICAL URLS)
// ==========================================
function generateSitemap() {
  const urls = [];

  const addUrl = (loc, lastmod, changefreq, priority) => {
    urls.push(
      `\t<url>\n\t\t<loc>${loc}</loc>\n\t\t<lastmod>${lastmod}</lastmod>\n\t\t<changefreq>${changefreq}</changefreq>\n\t\t<priority>${priority}</priority>\n\t</url>`
    );
  };

  // Core pages
  addUrl('https://mytopscore.com/', LAST_UPDATED, 'weekly', '1.0');
  addUrl('https://mytopscore.com/blog', LAST_UPDATED, 'weekly', '0.9');
  addUrl('https://mytopscore.com/about', LAST_UPDATED, 'monthly', '0.7');
  addUrl('https://mytopscore.com/contact', LAST_UPDATED, 'monthly', '0.6');
  addUrl('https://mytopscore.com/privacy-policy', LAST_UPDATED, 'monthly', '0.4');
  addUrl('https://mytopscore.com/terms', LAST_UPDATED, 'monthly', '0.4');

  // Category pages
  for (const catKey of Object.keys(CATEGORY_META)) {
    addUrl(
      `https://mytopscore.com/category/${catKey}`,
      LAST_UPDATED,
      'weekly',
      catKey === 'all' ? '0.9' : '0.8'
    );
  }

  // All 16 Blog articles (using each article's publication date)
  for (const a of sortedArticles) {
    addUrl(`https://mytopscore.com/blog/${a.id}`, a.date, 'monthly', '0.8');
  }

  // All 20 Games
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
updateBlogPages();
updateTrustAndUtilityPages();
generateSitemap();

console.log(
  `Successfully pre-rendered FreshPlay Arcade portal (${games.length} games, ${articles.length} guides, 7 categories, sitemap.xml).`
);
