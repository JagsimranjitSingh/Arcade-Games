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
});

test('robots.txt allows Mediapartners-Google and Googlebot without blocking /games/, /explore.html, or /blog.html', () => {
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent:\s*Mediapartners-Google/);
  assert.doesNotMatch(robots, /Disallow:\s*\/games\//);
  assert.doesNotMatch(robots, /Disallow:\s*\/explore\.html/);
  assert.doesNotMatch(robots, /Disallow:\s*\/blog\.html/);
});

test('all 20 game pages, 16 blog pages, and 7 category pages exist with authentic metadata and zero fabricated ratings/play counts', () => {
  const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
  const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));
  const categories = ['all', 'puzzle', 'action', 'survival', 'physics-skill', 'endless-runner', 'strategy-idle'];

  assert.equal(games.length, 20);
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
    assert.match(html, /"@type":\s*"Organization"/, `${a.id} should attribute article to FreshPlay Studios Organization`);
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

  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const blogHtml = fs.readFileSync(path.join(ROOT, 'blog.html'), 'utf8');
  assert.doesNotMatch(indexHtml, /Jashanjit|Maya Chen|Devon Brooks/i, 'index.html must not mention any personal names');
  assert.doesNotMatch(blogHtml, /Jashanjit|Maya Chen|Devon Brooks/i, 'blog.html must not mention any personal names');

  const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  assert.doesNotMatch(privacyHtml, /third-party developers/i, 'privacy.html should not falsely claim third-party game developers');
  assert.match(privacyHtml, /adssettings\.google\.com/);
  assert.match(privacyHtml, /Web3Forms/i);
});

test('sitemap.xml includes all 20 games and 16 blog articles, and amplify-rewrite-rules.json uses 404-200', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8'));
  const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'articles.json'), 'utf8'));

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
