function getGameUrl(gameId) {
	return `/game/${gameId}`;
}

function getCategoryUrl(categoryName) {
	if (!categoryName || categoryName.toLowerCase() === 'all') return '/category/all';
	// Normalize to clean slug: "Physics & Skill" → "physics-skill"
	const slug = categoryName.toLowerCase()
		.replace(/&/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return `/category/${slug}`;
}

document.addEventListener('DOMContentLoaded', () => {
	document.body.classList.add('fp-ready');
	// ==========================================
	// 1. MOBILE MENU LOGIC
	// ==========================================
	const menuBtn = document.getElementById('mobile-menu-btn');
	const mobileMenu = document.getElementById('mobile-menu');
	const closeBtn = document.getElementById('mobile-menu-close');
	const backdrop = document.getElementById('mobile-menu-backdrop');

	function openMenu() {
		if (backdrop) {
			backdrop.classList.remove('hidden');
			requestAnimationFrame(() => {
				backdrop.classList.remove('opacity-0');
				backdrop.classList.add('opacity-100');
			});
		}
		if (mobileMenu) {
			mobileMenu.classList.remove('translate-x-full');
			mobileMenu.classList.add('translate-x-0');
		}
	}

	function closeMenu() {
		if (backdrop) {
			backdrop.classList.remove('opacity-100');
			backdrop.classList.add('opacity-0');
			setTimeout(() => backdrop.classList.add('hidden'), 300);
		}
		if (mobileMenu) {
			mobileMenu.classList.remove('translate-x-0');
			mobileMenu.classList.add('translate-x-full');
		}
	}

	if (menuBtn) menuBtn.addEventListener('click', openMenu);
	if (closeBtn) closeBtn.addEventListener('click', closeMenu);
	if (backdrop) backdrop.addEventListener('click', closeMenu);


	// ==========================================
	// 2. INTERACTIVE BLOG FILTERS & FULLSCREEN
	// ==========================================
	const blogFilterBtns = document.querySelectorAll('.blog-filter-btn');
	const blogCards = document.querySelectorAll('.blog-card, .blog-article-card');
	const blogCountEl = document.getElementById('blog-visible-count');
	if (blogFilterBtns.length > 0 && blogCards.length > 0) {
		blogFilterBtns.forEach(btn => {
			btn.addEventListener('click', () => {
				const selected = btn.dataset.filter || 'all';
				blogFilterBtns.forEach(b => {
					const active = b === btn;
					b.setAttribute('aria-pressed', active ? 'true' : 'false');
					b.classList.toggle('bg-[#00234f]', active);
					b.classList.toggle('text-[#c4e2f5]', active);
					b.classList.toggle('border-[#00234f]', active);
					b.classList.toggle('bg-white', !active);
					b.classList.toggle('text-[#00234f]', !active);
					b.classList.toggle('border-[#cbd5e1]', !active);
				});
				let visible = 0;
				blogCards.forEach(card => {
					const match = selected === 'all' || card.dataset.category === selected;
					card.classList.toggle('hidden', !match);
					if (match) visible += 1;
				});
				if (blogCountEl) {
					blogCountEl.textContent = `Showing ${visible} ${visible === 1 ? 'Guide' : 'Guides'}`;
				}
			});
		});
	}

	const fullscreenBtn = document.getElementById('fullscreen-game-btn');
	const playerFrame = document.getElementById('game-player-frame');
	const playerShell = document.getElementById('game-player-root');
	const exitMobileBtn = document.getElementById('mobile-exit-game-btn');
	const restartGameBtn = document.getElementById('mobile-restart-game-btn');
	const mobileLaunchBtn = document.getElementById('mobile-play-fullscreen-btn');

	function enterMobileGameOverlay() {
		if (!playerShell || !playerFrame) return;
		playerShell.classList.add('mts-mobile-fullscreen');
		document.body.classList.add('mts-playing-fullscreen');
		if (playerShell.requestFullscreen && window.innerWidth < 768) {
			playerShell.requestFullscreen().catch(() => {});
		}
		const iframe = playerFrame.querySelector('iframe');
		if (iframe && iframe.contentWindow) {
			try { iframe.contentWindow.focus(); } catch (_) {}
		}
	}

	function exitMobileGameOverlay() {
		if (!playerShell) return;
		playerShell.classList.remove('mts-mobile-fullscreen');
		document.body.classList.remove('mts-playing-fullscreen');
		if (document.fullscreenElement && document.exitFullscreen) {
			document.exitFullscreen().catch(() => {});
		}
	}

	if (fullscreenBtn && playerFrame) {
		fullscreenBtn.addEventListener('click', () => {
			if (window.innerWidth < 768 && playerShell) {
				if (playerShell.classList.contains('mts-mobile-fullscreen')) {
					exitMobileGameOverlay();
				} else {
					enterMobileGameOverlay();
				}
				return;
			}
			if (!document.fullscreenElement) {
				if (playerFrame.requestFullscreen) {
					playerFrame.requestFullscreen().catch(() => {});
				}
			} else if (document.exitFullscreen) {
				document.exitFullscreen().catch(() => {});
			}
		});
	}

	if (mobileLaunchBtn) {
		mobileLaunchBtn.addEventListener('click', enterMobileGameOverlay);
	}
	if (exitMobileBtn) {
		exitMobileBtn.addEventListener('click', exitMobileGameOverlay);
	}
	if (restartGameBtn && playerFrame) {
		restartGameBtn.addEventListener('click', () => {
			const iframe = playerFrame.querySelector('iframe');
			if (iframe) {
				const src = iframe.getAttribute('src');
				if (src) iframe.setAttribute('src', src);
			}
		});
	}

	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && playerShell && playerShell.classList.contains('mts-mobile-fullscreen')) {
			exitMobileGameOverlay();
		}
	});

	const playNowBtn = document.getElementById('play-game-btn');
	if (playNowBtn && playerShell) {
		playNowBtn.addEventListener('click', () => {
			if (window.innerWidth < 768) {
				enterMobileGameOverlay();
			}
		});
	}

	// ==========================================
	// 2B. DESKTOP GENRES DROPDOWN
	// ==========================================
	const genreBtn = document.getElementById('genres-menu-btn');
	const genreMenu = document.getElementById('genres-menu-panel');
	if (genreBtn && genreMenu) {
		const closeGenres = () => {
			genreMenu.classList.add('hidden');
			genreBtn.setAttribute('aria-expanded', 'false');
		};
		genreBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			const willOpen = genreMenu.classList.contains('hidden');
			genreMenu.classList.toggle('hidden', !willOpen);
			genreBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
		});
		document.addEventListener('click', (e) => {
			if (!e.target.closest('#genres-dropdown-wrapper')) closeGenres();
		});
		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape') closeGenres();
		});
	}

	// ==========================================
	// 2C. EN / हिंदी LANGUAGE TOGGLE
	// ==========================================
	const LANG_KEY = 'mts_lang';
	function applyLanguage(lang) {
		const isHi = lang === 'hi';
		document.documentElement.setAttribute('data-mts-lang', isHi ? 'hi' : 'en');
		document.querySelectorAll('.mts-lang-toggle').forEach((btn) => {
			btn.textContent = isHi ? 'EN' : 'हिंदी';
			btn.setAttribute('aria-label', isHi ? 'Switch to English' : 'हिंदी में देखें');
			btn.setAttribute('aria-pressed', isHi ? 'true' : 'false');
		});
		document.querySelectorAll('[data-title-en]').forEach((el) => {
			const next = isHi ? (el.getAttribute('data-title-hi') || el.getAttribute('data-title-en')) : el.getAttribute('data-title-en');
			if (next) el.textContent = next;
		});
		document.querySelectorAll('[data-desc-en]').forEach((el) => {
			const next = isHi ? (el.getAttribute('data-desc-hi') || el.getAttribute('data-desc-en')) : el.getAttribute('data-desc-en');
			if (next) el.textContent = next;
		});
	}

	let savedLang = 'en';
	try { savedLang = localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch (_) {}
	applyLanguage(savedLang);
	document.querySelectorAll('.mts-lang-toggle').forEach((btn) => {
		btn.addEventListener('click', () => {
			const cur = document.documentElement.getAttribute('data-mts-lang') === 'hi' ? 'hi' : 'en';
			const next = cur === 'hi' ? 'en' : 'hi';
			try { localStorage.setItem(LANG_KEY, next); } catch (_) {}
			applyLanguage(next);
		});
	});

	// ==========================================
	// 3. CENTRALIZED DATA FETCH & ENHANCEMENT
	// ==========================================
	fetch('/data/games.json')
		.then(r => r.json())
		.then(allGames => {
			if (!allGames || allGames.length === 0) return;

			initSearch(allGames);

			const path = window.location.pathname;

			if (document.getElementById('dynamic-path')) {
				init404Page(allGames);
			} else if (path.endsWith('index.html') || path === '/') {
				initHomepage(allGames);
			} else if (path.endsWith('explore.html') || path.includes('/category/')) {
				initExplorePage(allGames);
			} else if (path.endsWith('play.html') || path.includes('/game/')) {
				initGamePageSidebar(allGames);
			}
		})
		.catch(err => console.error("Error loading games.json:", err));

	function getControlsLabel(g) {
		if (g && Array.isArray(g.how_to_play) && g.how_to_play.length > 0 && Array.isArray(g.how_to_play[0].keys)) {
			return g.how_to_play[0].keys.slice(0, 2).join(' / ');
		}
		return 'Keyboard & Touch';
	}

	function initSearch(games) {
		const searchInput = document.getElementById('global-search');
		const searchDropdown = document.getElementById('search-dropdown');

		if (searchInput && searchDropdown) {
			searchInput.addEventListener('input', (e) => {
				const term = e.target.value.toLowerCase().trim();
				searchDropdown.innerHTML = '';
				if (term.length > 0) {
					const matches = games.filter(g =>
						g.title.toLowerCase().includes(term) ||
						g.category.toLowerCase().includes(term) ||
						(g.seo_keywords && g.seo_keywords.some(k => k.toLowerCase().includes(term)))
					);
					if (matches.length > 0) {
						searchDropdown.classList.add('active');
						matches.forEach(g => {
							const a = document.createElement('a');
							a.href = getGameUrl(g.id);
							a.className = 'search-item';
							a.innerHTML = `
                                <img src="${g.thumbnail_url}" alt="${g.title}">
                                <div>
                                    <div class="text-sm font-bold truncate w-48">${g.title}</div>
                                    <div class="text-[10px] text-[#48d1cc] font-mono uppercase">${g.category}</div>
                                </div>
                            `;
							searchDropdown.appendChild(a);
						});
					} else {
						searchDropdown.classList.remove('active');
					}
				} else {
					searchDropdown.classList.remove('active');
				}
			});
			document.addEventListener('click', (e) => {
				if (!e.target.closest('.search-container')) searchDropdown.classList.remove('active');
			});
		}
	}

	function initHomepage(games) {
		const trendingGrid = document.getElementById('trending-grid');
		if (trendingGrid && trendingGrid.dataset.staticRendered === 'true') {
			return;
		}
		const trendingGames = games.slice(0, 2);
		const trendingIds = new Set(trendingGames.map(g => g.id));

		if (trendingGrid) {
			trendingGrid.innerHTML = '';
			trendingGames.forEach(g => {
				trendingGrid.innerHTML += `
					<a href="${getGameUrl(g.id)}" class="flex bg-white border border-[#e2e8f0] rounded-[12px] overflow-hidden card-glow group transition-all">
						<img src="${g.thumbnail_url}" alt="${g.title}" class="w-1/3 object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
						<div class="w-2/3 p-4 md:p-5 flex flex-col justify-center">
							<span class="text-[#0d9488] text-[10px] font-mono font-bold uppercase mb-1 tracking-wider">${g.category} · HTML5 60 FPS</span>
							<h3 class="font-bold text-[#00234f] uppercase group-hover:text-[#0d9488] transition-colors truncate mb-1.5">${g.title}</h3>
							<p class="text-xs text-[#334155] line-clamp-2 mb-2 leading-relaxed">${g.description}</p>
							<span class="text-[10px] font-mono text-[#64748b] uppercase">Controls: ${getControlsLabel(g)} · Instant Play</span>
						</div>
					</a>
				`;
			});
		}

		const allGamesGrid = document.getElementById('all-games-grid');
		const gameCountEl = document.getElementById('game-count');
		const remainingGames = games.filter(g => !trendingIds.has(g.id));

		if (gameCountEl) {
			gameCountEl.textContent = `${remainingGames.length} Games`;
		}

		if (allGamesGrid) {
			allGamesGrid.innerHTML = '';
			remainingGames.forEach(g => {
				allGamesGrid.innerHTML += `
                    <a href="${getGameUrl(g.id)}" class="game-card card-glow bg-white rounded-[12px] overflow-hidden flex flex-col border border-[#e2e8f0] transition-all">
                        <div class="aspect-video w-full bg-[#111] relative overflow-hidden group">
                            <img src="${g.thumbnail_url}" alt="${g.title}" class="w-full h-full object-cover opacity-100 group-hover:opacity-100 transition-opacity" loading="lazy">
                            <div class="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                                <span class="text-[#48d1cc] font-mono text-xs uppercase tracking-widest border border-[#48d1cc] px-2 py-1 bg-black/50 backdrop-blur-sm shadow-[0_0_10px_rgba(72,209,204,0.2)]">Play Now</span>
                            </div>
                        </div>
                        <div class="p-2 pl-3 flex items-center">
                            <div class="flex-1 min-w-0 pr-2">
                                <h3 class="font-bold text-sm text-[#00234f] truncate">${g.title}</h3>
                                <p class="text-[10px] text-[#64748b] font-mono mt-0.5 uppercase tracking-wider">${g.category}</p>
                            </div>
                            <div class="w-10 h-10 bg-[#00234f] rounded-lg flex items-center justify-center shrink-0"><svg class="w-5 h-5 text-[#c4e2f5]" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
                        </div>
                    </a>
                `;
			});
		}
	}

	// --- Explore Page Injection ---
	function initExplorePage(games) {
		const container = document.getElementById('categories-container');
		if (!container) return;

		const categories = {};
		games.forEach(g => {
			const cat = g.category.toUpperCase();
			if (!categories[cat]) categories[cat] = [];
			categories[cat].push(g);
		});

		const categoryNames = Object.keys(categories);
		let visibleCount = categoryNames.length;

		function slugify(str) {
			return str.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
		}

		function renderExploreCard(g) {
			return `
				<div class="bg-white rounded-lg border border-[#e2e8f0] overflow-hidden hover:shadow-lg transition-all hover:-translate-y-1 group">
					<div class="aspect-[4/3] bg-[#c4e2f5] overflow-hidden relative">
						<img src="${g.thumbnail_url}" alt="${g.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
						<span class="absolute top-2 right-2 bg-[#00234f]/90 text-[#c4e2f5] text-[10px] font-bold px-2 py-0.5 rounded font-mono uppercase">HTML5 · 60 FPS</span>
					</div>
					<div class="p-4">
						<span class="text-[10px] font-bold text-[#0d9488] uppercase tracking-widest font-mono">${g.category}</span>
						<h3 class="text-sm font-bold text-[#00234f] uppercase tracking-wider font-liberation mt-1 group-hover:text-[#0d9488] transition-colors">${g.title}</h3>
						<p class="text-xs text-[#64748b] mt-1.5 line-clamp-2 leading-relaxed">${g.description}</p>
						<div class="flex items-center justify-between mt-4 pt-3 border-t border-[#e2e8f0]">
							<span class="text-[10px] text-[#64748b] font-mono uppercase">${getControlsLabel(g)}</span>
							<a href="${getGameUrl(g.id)}" class="bg-[#00234f] text-[#c4e2f5] hover:bg-[#48d1cc] hover:text-[#00234f] font-bold text-xs px-3 py-1.5 rounded uppercase tracking-wider font-mono transition-colors">Play Now</a>
						</div>
					</div>
				</div>
			`;
		}

		function renderCategories(filter = 'all', searchQuery = '') {
			container.innerHTML = '';

			if (searchQuery) {
				const term = searchQuery.toLowerCase().trim();
				const matchedGames = games.filter(g =>
					g.title.toLowerCase().includes(term) ||
					g.category.toLowerCase().includes(term) ||
					g.description.toLowerCase().includes(term) ||
					(g.seo_keywords && g.seo_keywords.some(k => k.toLowerCase().includes(term)))
				);
				const sectionHtml = `
					<section class="mb-12 explore-category-section">
						<div class="flex justify-between items-center mb-6 pb-2 border-b border-[#cbd5e1]">
							<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-3">
								Search Results for "${term.replace(/"/g, '&quot;')}" (${matchedGames.length})
							</h2>
							<a href="/category/all" class="text-xs font-bold text-[#00234f] hover:text-[#48d1cc] uppercase tracking-widest font-mono">Clear Search →</a>
						</div>
						${matchedGames.length === 0 ? `<p class="text-sm text-[#64748b] font-mono">No games matched your search. Browse all categories below.</p>` : `
						<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
							${matchedGames.map(renderExploreCard).join('')}
						</div>`}
					</section>
				`;
				container.insertAdjacentHTML('beforeend', sectionHtml);
				return;
			}

			let toShow = [];
			if (filter === 'all') {
				toShow = categoryNames.slice(0, visibleCount);
			} else {
				const filterSlug = slugify(filter);
				toShow = categoryNames.filter(c => slugify(c) === filterSlug);
			}

			toShow.forEach((cat) => {
				const catGames = categories[cat];
				const catSlug = slugify(cat);

				const sectionHtml = `
					<section class="mb-12 explore-category-section" id="category-${catSlug}" data-category="${cat.toLowerCase()}">
						<div class="flex justify-between items-center mb-6 pb-2 border-b border-[#cbd5e1]">
							<h2 class="text-xl font-bold text-[#00234f] uppercase tracking-widest font-liberation border-l-4 border-[#48d1cc] pl-3">
								${cat} Games (${catGames.length})
							</h2>
							<a href="/category/${catSlug}" class="text-xs font-bold text-[#00234f] hover:text-[#48d1cc] uppercase tracking-widest font-mono">View Category →</a>
						</div>
						<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
							${catGames.map(renderExploreCard).join('')}
						</div>
					</section>
				`;
				container.insertAdjacentHTML('beforeend', sectionHtml);
			});

			const loadMoreBtn = document.getElementById('load-more-btn');
			if (loadMoreBtn) {
				loadMoreBtn.style.display = 'none';
			}
		}

		const pathParts = window.location.pathname.split('/').filter(p => p);
		const urlParams = new URLSearchParams(window.location.search);
		const searchQuery = urlParams.get('q') || '';
		let initialCategory = 'all';
		if (pathParts.includes('category')) {
			initialCategory = decodeURIComponent(pathParts[pathParts.indexOf('category') + 1] || 'all').replace(/\.html$/, '');
		} else {
			initialCategory = urlParams.get('category') || 'all';
		}

		const categorySelect = document.getElementById('category-filter');
		if (categorySelect) {
			const existingOptions = Array.from(categorySelect.options).map(o => o.value);
			categoryNames.forEach(cat => {
				const catSlug = slugify(cat);
				if (!existingOptions.includes(catSlug)) {
					const opt = document.createElement('option');
					opt.value = catSlug;
					opt.textContent = cat;
					categorySelect.appendChild(opt);
				}
			});

			const initialSlug = slugify(initialCategory);
			Array.from(categorySelect.options).forEach(opt => {
				if (opt.value === initialSlug) {
					opt.selected = true;
					categorySelect.value = opt.value;
				}
			});

			const newSelect = categorySelect.cloneNode(true);
			categorySelect.parentNode.replaceChild(newSelect, categorySelect);
			newSelect.value = initialSlug;

			newSelect.addEventListener('change', (e) => {
				const val = e.target.value;
				window.location.href = getCategoryUrl(val);
			});
		}

		if (searchQuery || !container.dataset.staticRendered) {
			renderCategories(initialCategory, searchQuery);
		}
	}

	// --- Game Page Sidebar Injection ---
	function initGamePageSidebar(games) {
		let gameId = '';
		const pathParts = window.location.pathname.split('/').filter(p => p);
		if (pathParts.includes('game')) {
			gameId = pathParts[pathParts.indexOf('game') + 1];
		} else if (pathParts.length > 0 && pathParts[pathParts.length - 1] !== 'play.html') {
			gameId = pathParts[pathParts.length - 1].replace('.html', '');
		} else {
			const urlParams = new URLSearchParams(window.location.search);
			if (urlParams.has('id')) gameId = urlParams.get('id');
		}

		const currentGame = games.find(g => g.id === gameId);
		if (!currentGame) return;

		const similarGrid = document.querySelector('aside .grid.grid-cols-2.gap-3');
		if (similarGrid) {
			similarGrid.innerHTML = '';
			const similarGames = games.filter(g => g.category.toLowerCase() === currentGame.category.toLowerCase() && g.id !== currentGame.id).slice(0, 4);
			similarGames.forEach(g => {
				similarGrid.innerHTML += `
                    <a href="${getGameUrl(g.id)}" class="group">
                        <div class="overflow-hidden rounded mb-1 border border-[#e2e8f0] group-hover:border-[#48d1cc] transition-colors relative aspect-video">
                            <img src="${g.thumbnail_url}" alt="${g.title}" class="absolute inset-0 w-full h-full object-cover opacity-100 group-hover:opacity-100 transition-opacity" loading="lazy">
                        </div>
                        <h4 class="text-xs font-bold text-[#00234f] truncate">${g.title}</h4>
                        <p class="text-[9px] text-[#94a3b8] font-mono uppercase tracking-widest mt-0.5">${g.category}</p>
                    </a>
                `;
			});
		}
	}

	// --- 404 Page Injection ---
	function init404Page(games) {
		const pathElement = document.getElementById('dynamic-path');
		if (pathElement) {
			const safePath = window.location.pathname.replace(/</g, "&lt;").replace(/>/g, "&gt;");
			pathElement.textContent = safePath;
		}

		let shuffled = [...games];
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
		}

		const mainGame = shuffled[0];
		const gameContainer = document.getElementById('random-game-container');
		if (gameContainer && mainGame) {
			gameContainer.innerHTML = `
				<div class="absolute inset-0 flex flex-col items-center justify-center bg-white group cursor-pointer" onclick="window.location.href='${getGameUrl(mainGame.id)}'">
                    <img src="${mainGame.thumbnail_url}" class="w-full h-full object-cover opacity-100 group-hover:opacity-100 transition-opacity blur-sm" loading="lazy">
					<div class="z-10 absolute flex flex-col items-center">
						<span class="bg-red-500 text-[#00234f] text-[10px] px-2 py-0.5 rounded font-mono uppercase tracking-widest mb-3">Backup Core Loaded</span>
						<h2 class="text-3xl font-bold text-[#00234f] uppercase font-liberation tracking-widest text-center">${mainGame.title}</h2>
						<button class="mt-6 bg-[#00234f] text-[#c4e2f5] font-bold px-6 py-2 uppercase tracking-widest text-xs btn-glow rounded-sm shadow-[0_0_15px_rgba(72,209,204,0.4)]">Initialize Play</button>
					</div>
				</div>
			`;
		}

		const gridContainer = document.getElementById('recommended-games');
		if (gridContainer) {
			let html = '';
			for (let i = 1; i < Math.min(5, shuffled.length); i++) {
				const g = shuffled[i];
				html += `
					<a href="${getGameUrl(g.id)}" class="game-card card-glow bg-white rounded-[12px] overflow-hidden flex flex-col border border-[#e2e8f0] transition-all text-left">
                        <div class="aspect-video w-full bg-[#111] relative overflow-hidden group">
						    <img src="${g.thumbnail_url}" alt="${g.title}" class="w-full h-full object-cover opacity-100 group-hover:opacity-100 transition-opacity" loading="lazy">
                        </div>
						<div class="p-2 pl-3 flex items-center">
							<div class="flex-1 min-w-0 pr-2">
								<h3 class="font-bold text-sm text-[#00234f] truncate">${g.title}</h3>
								<p class="text-[10px] text-[#64748b] font-mono mt-0.5 uppercase tracking-wider">${g.category}</p>
							</div>
							<div class="w-10 h-10 bg-[#00234f] rounded-lg flex items-center justify-center shrink-0"><svg class="w-5 h-5 text-[#c4e2f5]" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
						</div>
					</a>
				`;
			}
			gridContainer.innerHTML = html;
		}
	}
});

// Interactive Background Initialization
function initInteractiveBackground() {
	const bg = document.createElement('div');
	bg.className = 'interactive-bg';

	const gradient = document.createElement('div');
	gradient.className = 'interactive-bg-gradient';

	bg.appendChild(gradient);

	// Create geometric 3D shapes
	const shapes = [];
	for (let i = 0; i < 6; i++) {
		const shape = document.createElement('div');
		shape.className = `geom-shape geom-shape-${i}`;
		bg.appendChild(shape);
		shapes.push(shape);
	}

	// Prepend to body so it sits behind everything
	document.body.prepend(bg);

	// Mouse tracking for gradient and 3D hover effects
	if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
		document.addEventListener('mousemove', (e) => {
			gradient.style.setProperty('--mouse-x', `${e.clientX}px`);
			gradient.style.setProperty('--mouse-y', `${e.clientY}px`);

			// Update shapes for 3D proximity hover effect
			shapes.forEach(shape => {
				const rect = shape.getBoundingClientRect();
				const shapeX = rect.left + rect.width / 2;
				const shapeY = rect.top + rect.height / 2;

				const distX = e.clientX - shapeX;
				const distY = e.clientY - shapeY;
				const distance = Math.sqrt(distX * distX + distY * distY);

				if (distance < 250) {
					const rotateX = (distY / 250) * 35;
					const rotateY = -(distX / 250) * 35;
					shape.style.setProperty('--rx', `${rotateX}deg`);
					shape.style.setProperty('--ry', `${rotateY}deg`);
					shape.style.setProperty('--tz', `50px`);
					shape.style.setProperty('--scale', `1.1`);
					shape.classList.add('is-hovered');
				} else {
					shape.style.setProperty('--rx', `0deg`);
					shape.style.setProperty('--ry', `0deg`);
					shape.style.setProperty('--tz', `0px`);
					shape.style.setProperty('--scale', `1`);
					shape.classList.remove('is-hovered');
				}
			});
		});
	}
}

// Run init when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
	initInteractiveBackground();
});
