const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { resolveCleanRoute } = require('./index.js');

const ROOT = __dirname;

test('resolveCleanRoute redirects /play without id to /category/all', () => {
  const res = resolveCleanRoute('/play', {}, () => false, ROOT);
  assert.deepEqual(res, {
    type: 'redirect',
    status: 301,
    location: '/category/all',
  });
});

test('resolveCleanRoute redirects /play?id=neon-rider to /game/neon-rider', () => {
  const res = resolveCleanRoute('/play.html', { id: 'neon-rider' }, () => false, ROOT);
  assert.deepEqual(res, {
    type: 'redirect',
    status: 301,
    location: '/game/neon-rider',
  });
});

test('resolveCleanRoute maps legacy game slugs to canonical game paths', () => {
  const res = resolveCleanRoute('/game/gravity-flip', {}, () => false, ROOT);
  assert.deepEqual(res, {
    type: 'redirect',
    status: 301,
    location: '/game/glitch-jumper',
  });
});

test('resolveCleanRoute serves pre-rendered game HTML when present', () => {
  const res = resolveCleanRoute('/game/neon-blade-dash', {}, () => true, ROOT);
  assert.deepEqual(res, {
    type: 'file',
    filePath: path.join(ROOT, 'game', 'neon-blade-dash.html'),
  });
});

test('resolveCleanRoute routes /category/:slug to dedicated category HTML when present', () => {
  const res = resolveCleanRoute('/category/puzzle', {}, () => true, ROOT);
  assert.deepEqual(res, {
    type: 'file',
    filePath: path.join(ROOT, 'category', 'puzzle.html'),
  });
});

test('resolveCleanRoute falls back to explore.html when category HTML is absent', () => {
  const res = resolveCleanRoute('/category/unknown', {}, () => false, ROOT);
  assert.deepEqual(res, {
    type: 'file',
    filePath: path.join(ROOT, 'explore.html'),
  });
});

test('style.css sets body opacity to 1 so pages never render blank to crawlers', () => {
  const css = fs.readFileSync(path.join(ROOT, 'assets', 'css', 'style.css'), 'utf8');
  const bodyRuleMatch = css.match(/body\s*\{([^}]*)\}/);
  assert.ok(bodyRuleMatch, 'body rule should exist in style.css');
  assert.match(bodyRuleMatch[1], /opacity:\s*1\s*;/);
  assert.doesNotMatch(css, /#phaser-game-container\s*,\s*#phaser-game-container\s+iframe\s*\{[^}]*display\s*:\s*block/s, '#phaser-game-container must not unconditionally force display:block over .hidden');
  assert.match(css, /#phaser-game-container\.hidden\s*\{\s*display:\s*none;\s*\}/, '#phaser-game-container.hidden must stay hidden');
});

test('robots.txt allows Mediapartners-Google and Googlebot without blocking /games/, /explore.html, or /blog.html', () => {
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent:\s*Mediapartners-Google/);
  assert.doesNotMatch(robots, /Disallow:\s*\/games\//);
  assert.doesNotMatch(robots, /Disallow:\s*\/explore\.html/);
  assert.doesNotMatch(robots, /Disallow:\s*\/blog\.html/);
});

test('all 21 game pages, 16 blog pages, and 7 category pages exist with authentic metadata and zero fabricated ratings/play counts', () => {
  const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
  const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
  const categories = ['all', 'puzzle', 'action', 'survival', 'physics-skill', 'endless-runner', 'strategy-idle'];

  assert.equal(games.length, 21);
  assert.equal(articles.length, 16);

  const relatedGuideSets = new Set();

  for (const g of games) {
    const html = fs.readFileSync(path.join(ROOT, 'game', `${g.id}.html`), 'utf8');
    assert.match(html, /<body[^>]*class="[^"]*fp-ready[^"]*"/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://mytopscore.com/game/${g.id}">`));
    assert.doesNotMatch(html, /href="#"/);
    assert.doesNotMatch(html, /AggregateRating/i, `${g.id} must not include fabricated AggregateRating`);
    assert.doesNotMatch(html, /ratingCount/i, `${g.id} must not include fabricated ratingCount`);
    assert.doesNotMatch(html, /Rating:\s*\d\.\d\s*★/, `${g.id} must not display fabricated star ratings`);
    assert.doesNotMatch(html, /\d+(\.\d+)?[MK]\s+Plays/, `${g.id} must not display fabricated play counts`);
    assert.match(html, /id="fullscreen-game-btn"/, `${g.id} should include Fullscreen toggle button`);
    assert.match(html, /id="game-player-frame"/, `${g.id} should include game-player-frame wrapper`);
    assert.match(html, /id="game-player-root"/, `${g.id} should include mobile fullscreen root wrapper`);
    assert.match(html, /mts-mobile-fullscreen-bar/, `${g.id} should include mobile fullscreen top bar`);
    assert.match(html, /id="play-game-btn"/, `${g.id} should include Play Now button`);
    assert.match(html, /id="game-start-overlay"/, `${g.id} should include start overlay`);
    assert.match(html, /id="phaser-game-container"[^>]*\bhidden\b/, `${g.id} #phaser-game-container must start hidden`);
    assert.ok(fs.existsSync(path.join(ROOT, 'games', g.id, 'index.html')), `${g.id} iframe target must exist`);
    assert.ok(fs.existsSync(path.join(ROOT, 'games', g.id, 'game.js')), `${g.id} game.js must exist`);
    assert.match(html, /mts-share-score-btn/, `${g.id} should include Beat My Score share button`);
    assert.doesNotMatch(html, /300 levels|Blade Storm|most popular|120\+|Overclocked|Act III|heated tubes|frozen tubes/i, `${g.id} must not contain exaggerated claims`);

    const guideLinks = [...html.matchAll(/href="\/blog\/([^"]+)"/g)].map((m) => m[1]);
    assert.ok(guideLinks.length >= 3, `${g.id} should link to related guides`);
    relatedGuideSets.add(guideLinks.slice(0, 3).join(','));
  }

  assert.ok(
    relatedGuideSets.size >= 5,
    `Related Gaming Guides should vary dynamically per game (got ${relatedGuideSets.size} unique sets)`
  );

  for (const a of articles) {
    const html = fs.readFileSync(path.join(ROOT, 'blog', `${a.id}.html`), 'utf8');
    assert.match(html, /<body[^>]*class="[^"]*fp-ready[^"]*"/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://mytopscore.com/blog/${a.id}">`));
    assert.doesNotMatch(html, /href="#"/);
    assert.match(html, /bg-white rounded-xl/, `${a.id} should use high-contrast white reading card`);
    assert.match(html, /Key Takeaways/, `${a.id} should include Key Takeaways callout`);
    assert.match(html, /"@type":\s*"Organization"/, `${a.id} should attribute article to MyTopScore Organization`);
    assert.match(a.date, /^2026-12-(0[1-9]|1[0-9]|2[0-5])$/, `${a.id} should carry a Dec 2026 launch date`);
    assert.doesNotMatch(html, /Jashanjit|Maya Chen|Devon Brooks/i, `${a.id} must not mention any personal names`);
    assert.match(html, /href="\/game\//, `${a.id} should interlink to playable games`);
  }

  for (const c of categories) {
    const html = fs.readFileSync(path.join(ROOT, 'category', `${c}.html`), 'utf8');
    assert.match(html, /<body[^>]*class="[^"]*fp-ready[^"]*"/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://mytopscore.com/category/${c}">`));
    assert.doesNotMatch(html, /href="#"/);
    assert.doesNotMatch(html, /\d+(\.\d+)?[MK]\s+Plays/, `category/${c} must not display fabricated play counts`);
    assert.doesNotMatch(html, /\d\.\d\s*★/, `category/${c} must not display fabricated star ratings`);
  }
});

test('homepage has clean semantic H1 (without dark-blue hero banner), zero fake play counts, and latest 2026 articles', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(indexHtml, /<h1[^>]*>/, 'Homepage must include a semantic <h1>');
  assert.doesNotMatch(indexHtml, /FRESHPLAY ARCADE — INSTANT WEB GAMING/, 'Removed dark-blue hero banner must not return');
  assert.doesNotMatch(indexHtml, /Playing Now/, 'Homepage must not display fake Playing Now badges');
  assert.doesNotMatch(indexHtml, /\d+(\.\d+)?[MK]\s+Plays/, 'Homepage must not display fake play counts');
  assert.match(indexHtml, /href="\/game\/neon-blade-dash"/);
  assert.match(indexHtml, /href="\/blog\/phaser-html5-60fps-architecture-devlog"/);
  assert.match(indexHtml, /View All 16 Guides/);
  assert.doesNotMatch(indexHtml, /data-skeleton=/);
});

test('blog.html renders all 16 articles and interactive category filters', () => {
  const blogHtml = fs.readFileSync(path.join(ROOT, 'blog.html'), 'utf8');
  const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
  assert.match(blogHtml, /class="blog-filter-btn/);
  assert.match(blogHtml, /id="blog-visible-count"/);
  for (const a of articles) {
    assert.match(blogHtml, new RegExp(`href="/blog/${a.id}"`), `blog.html should link to ${a.id}`);
  }
});

test('client JS has zero fake sponsor overlays or fabricated aggregateRating', () => {
  const mainJs = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'main.js'), 'utf8');
  const loaderJs = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'game-loader.js'), 'utf8');

  assert.doesNotMatch(mainJs, /triggerInGameAd|triggerRewardAd|Sponsor Message|Playing Now/);
  assert.doesNotMatch(loaderJs, /triggerInGameAd|triggerRewardAd|aggregateRating|AggregateRating/);
});

test('trust, legal, error, and fallback utility pages contain zero AdSense code and accurate disclosures', () => {
  const noAdFiles = [
    'contact.html',
    'about.html',
    'privacy.html',
    'terms.html',
    '404.html',
    'play.html',
    'explore.html',
    'article.html',
  ];

  for (const relPath of noAdFiles) {
    const html = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.doesNotMatch(html, /adsbygoogle\.js/, `${relPath} must not load adsbygoogle.js`);
    assert.doesNotMatch(html, /class="adsbygoogle"/, `${relPath} must not render AdSense ad slots`);
  }

  for (const noindexFile of ['play.html', 'explore.html', 'article.html']) {
    const html = fs.readFileSync(path.join(ROOT, noindexFile), 'utf8');
    assert.match(html, /noindex,\s*follow/, `${noindexFile} fallback shell should be noindex, follow`);
  }

  const notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  assert.match(notFoundHtml, /noindex,\s*nofollow/);

  const contactHtml = fs.readFileSync(path.join(ROOT, 'contact.html'), 'utf8');
  assert.match(contactHtml, /https:\/\/api\.web3forms\.com/);
  assert.doesNotMatch(contactHtml, /123 Arcade Lane/);

  const aboutHtml = fs.readFileSync(path.join(ROOT, 'about.html'), 'utf8');
  assert.doesNotMatch(aboutHtml, /Hex Match/, 'about.html typo Hex Match should be fixed to Hexa Merge');
  assert.doesNotMatch(aboutHtml, /Editorial Team &amp; Quality Standards/, 'Removed Editorial Team section must not exist in about.html');
  assert.doesNotMatch(aboutHtml, /Jashanjit|Maya Chen|Devon Brooks/i, 'about.html must not mention any personal names');
  assert.match(aboutHtml, /Golocale Media AI LLP/i, 'about.html must name Golocale Media AI LLP');

  const termsHtml = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
  assert.match(termsHtml, /Golocale Media AI LLP/i, 'terms.html must name Golocale Media AI LLP');
  assert.match(termsHtml, /Mumbai/i, 'terms.html must specify Mumbai jurisdiction');
  assert.match(termsHtml, /laws of India/i, 'terms.html must specify Indian governing law');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const blogHtml = fs.readFileSync(path.join(ROOT, 'blog.html'), 'utf8');
  assert.doesNotMatch(indexHtml, /Jashanjit|Maya Chen|Devon Brooks/i, 'index.html must not mention any personal names');
  assert.doesNotMatch(blogHtml, /Jashanjit|Maya Chen|Devon Brooks/i, 'blog.html must not mention any personal names');

  const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  assert.doesNotMatch(privacyHtml, /third-party developers/i, 'privacy.html should not falsely claim third-party game developers');
  assert.match(privacyHtml, /Golocale Media AI LLP/i, 'privacy.html must name Golocale Media AI LLP');
  assert.match(privacyHtml, /adssettings\.google\.com/);
  assert.match(privacyHtml, /Web3Forms/i);
});

test('brand consistency, 6 genres in desktop and mobile nav, and PWA assets exist', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const genres = ['puzzle', 'action', 'survival', 'endless-runner', 'physics-skill', 'strategy-idle'];

  const desktopPanel = indexHtml.match(/id="genres-menu-panel"[\s\S]*?<\/div>/);
  assert.ok(desktopPanel, 'desktop Genres dropdown panel should exist');
  const mobileMenu = indexHtml.match(/id="mobile-menu"[\s\S]*?<\/nav>/);
  assert.ok(mobileMenu, 'mobile navigation menu should exist');

  for (const slug of genres) {
    assert.match(desktopPanel[0], new RegExp(`href="/category/${slug}"`), `desktop menu missing ${slug}`);
    assert.match(mobileMenu[0], new RegExp(`href="/category/${slug}"`), `mobile menu missing ${slug}`);
  }

  for (const asset of [
    'manifest.json',
    'sw.js',
    'daily.html',
    'assets/images/pwa-192x192.png',
    'assets/images/pwa-512x512.png',
    'assets/images/pwa-maskable-512x512.png',
    'assets/images/apple-touch-icon.png',
    'assets/images/quick-cricket-ci.jpg',
    'games/quick-cricket/game.js',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, asset)), `Missing required asset: ${asset}`);
  }

  const htmlFiles = [
    'index.html', 'daily.html', 'blog.html', 'about.html', 'privacy.html',
    'terms.html', 'contact.html', '404.html', 'play.html', 'explore.html', 'article.html',
    ...fs.readdirSync(path.join(ROOT, 'category')).filter((f) => f.endsWith('.html')).map((f) => path.join('category', f)),
    ...fs.readdirSync(path.join(ROOT, 'game')).filter((f) => f.endsWith('.html')).map((f) => path.join('game', f)),
    ...fs.readdirSync(path.join(ROOT, 'blog')).filter((f) => f.endsWith('.html')).map((f) => path.join('blog', f)),
  ];

  for (const rel of htmlFiles) {
    const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (/freshplay/i.test(line) && !/id="freshplay-game-frame"|window\.FreshPlay|fp-sdk\.js/i.test(line)) {
        assert.fail(`${rel} contains visible FreshPlay brand string: ${line.trim().slice(0, 120)}`);
      }
    }
  }
});

test('sitemap.xml includes all 51 canonical URLs (incl. /daily and /game/quick-cricket), and amplify-rewrite-rules.json uses 404-200', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
  const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

  assert.equal(locs.length, 51, `expected 51 sitemap URLs, got ${locs.length}`);
  assert.ok(locs.includes('https://mytopscore.com/daily'), 'sitemap must include /daily');
  assert.ok(locs.includes('https://mytopscore.com/game/quick-cricket'), 'sitemap must include /game/quick-cricket');

  for (const g of games) {
    assert.match(sitemap, new RegExp(`<loc>https://mytopscore.com/game/${g.id}</loc>`));
  }
  for (const a of articles) {
    assert.match(sitemap, new RegExp(`<loc>https://mytopscore.com/blog/${a.id}</loc>`));
  }

  const amplifyRules = JSON.parse(fs.readFileSync(path.join(ROOT, 'amplify-rewrite-rules.json'), 'utf8'));
  const catchAll = amplifyRules.find((r) => r.source === '/<*>');
  assert.ok(catchAll, 'amplify-rewrite-rules.json must include catch-all /<*> rule');
  assert.equal(catchAll.status, '404-200');
});
