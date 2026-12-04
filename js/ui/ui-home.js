// =====================================================
// UI-OVERHAUL v1.3.4 — ناوبری دائمی + داشبورد خانه
//   این بخش فقط لایهٔ نمایش است؛ منطق DDA/کنترلر/clock دست‌نخورده.
// =====================================================

// ---------- مسیرها ----------
const NAV_ROUTES = {
    home: { screen: 'screen-menu', run: () => goToMenu() },
    stats: { screen: 'screen-stats', run: () => showStats() },
    album: { screen: 'screen-album', run: () => showAlbum() },
    family: { screen: 'screen-family', run: () => showFamilyLeaderboard() },
    settings: { screen: 'screen-settings', run: () => showSettings() },
    train: { screen: 'screen-train', run: () => showTrainPage() },
};

// نگاشت صفحه → آیتم ناوبری
const SCREEN_TO_NAV = {
    'screen-menu': 'home',
    'screen-stats': 'stats',
    'screen-album': 'album',
    'screen-family': 'family',
    'screen-settings': 'settings',
    'screen-train': 'train',
    'screen-profile-select': 'home'
};

function navigateTo(dest) {
    const route = NAV_ROUTES[dest];
    if (!route) return;

    const active = (document.querySelector('.screen.active') || {}).id;
    // اگر همان صفحه باز است، کاری نکن (مگر خانه که باید تازه‌سازی شود)
    if (active === route.screen && dest !== 'home') {
        playSound('click');
        return;
    }
    playSound('click');
    if (typeof haptic === 'function') haptic('click');
    route.run();
    updateNavActive(route.screen);
}

function updateNavActive(screenId) {
    const nav = document.getElementById('app-nav');
    if (!nav) return;
    const target = screenId || (document.querySelector('.screen.active') || {}).id;
    const key = SCREEN_TO_NAV[target] || null;
    nav.querySelectorAll('.app-nav-item').forEach((item) => {
        const isActive = item.getAttribute('data-nav') === key;
        item.classList.toggle('is-active', isActive);
        if (isActive) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
    });
}

// نوار در بازی/تیوتوریال پنهان می‌شود تا تمرکز حفظ شود
function updateNavVisibility(screenId) {
    const nav = document.getElementById('app-nav');
    if (!nav) return;
    const id = screenId || (document.querySelector('.screen.active') || {}).id || '';
    const hide = gameActive || id.indexOf('tutorial') !== -1 || id === 'screen-profile-select';

    nav.classList.toggle('is-hidden', hide);

    // وقتی پنهان است، نباید فوکوس‌پذیر باشد (aria-hidden-focus)
    if ('inert' in nav) nav.inert = hide;
    if (hide) nav.setAttribute('inert', '');
    else nav.removeAttribute('inert');

    nav.querySelectorAll('.app-nav-item').forEach((btn) => {
        if (hide) btn.setAttribute('tabindex', '-1');
        else btn.removeAttribute('tabindex');
    });
}

// ---------- داشبورد خانه ----------
function _todayKey() {
    return new Date().toISOString().slice(0, 10);
}

function _todayStats() {
    const today = _todayKey();
    const playedToday = (state.dailyPlayDate === today) ? (state.dailyPlaySeconds || 0) : 0;
    let gamesToday = 0;
    (state.gameHistory || []).forEach((h) => {
        try {
            if (h.date && new Date(h.date).toISOString().slice(0, 10) === today) gamesToday++;
        } catch (e) {}
    });
    return { playedToday, gamesToday };
}

function _bpi() {
    const ageGroup = state.ageGroup || 'child';
    let sumLevels = 0, maxLevels = 0;
    GAME_KEYS.forEach((k) => {
        const max = getMaxLevelForGame(k, ageGroup);
        maxLevels += max;
        sumLevels += Math.min(getLevel(k), max);
    });
    const levelPart = maxLevels > 0 ? (sumLevels / maxLevels) * 800 : 0;
    const badges = countBadges();
    const totalBadges = getTotalBadgeCount(ageGroup);
    const badgePart = totalBadges > 0 ? (badges / totalBadges) * 200 : 0;
    return Math.round(levelPart + badgePart);
}

function _suggestGame() {
    // بازی‌های همین دامنهٔ فعال با کمترین سطح
    let pool = GAME_KEYS.filter((k) => !state.readFreeMode || !GAME_META[k].needsText);
    if (!pool.length) pool = GAME_KEYS.slice();
    pool.sort((a, b) => getLevel(a) - getLevel(b));
    return pool[0] || GAME_KEYS[0];
}

function _ring(percent, size) {
    const s = size || 56;
    const r = (s - 8) / 2;
    const c = 2 * Math.PI * r;
    const clamped = Math.max(0, Math.min(100, percent));
    const offset = c - (clamped / 100) * c;
    return `<svg viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" aria-hidden="true">
        <circle class="track" cx="${s / 2}" cy="${s / 2}" r="${r}"></circle>
        <circle class="bar" cx="${s / 2}" cy="${s / 2}" r="${r}"
            stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
    </svg>`;
}

function _fmtMinutes(seconds) {
    const m = Math.floor(seconds / 60);
    return toFa(m);
}

// v1.7.3: کارت‌های اولویت‌دار صفحهٔ خانه
function renderHomeCards() {
    if (typeof state === 'undefined' || !state) return;

    // ---------- ۱) ارزیابی ----------
    const a = document.getElementById('home-assessment-card');
    if (a) {
        if (state.assessmentCompleted) {
            a.style.display = 'none';
            a.innerHTML = '';
        } else {
            a.style.display = '';
            const inProgress = state.assessmentStatus === 'in_progress';
            a.innerHTML =
                '<div class="home-card-title">ارزیابی شناختی</div>' +
                '<p class="home-card-text">' + (inProgress
                    ? 'یه ارزیابی نیمه‌کاره داری!'
                    : 'برای شناخت توانایی‌های مغزت، ارزیابی رو شروع کن') + '</p>' +
                '<button class="home-card-btn" type="button" onclick="startAssessment()">' +
                    (inProgress ? 'ادامه ارزیابی' : 'شروع ارزیابی') + '</button>';
        }
    }

    // ---------- ۲) هدف ----------
    const g = document.getElementById('home-goal-card');
    if (g) {
        const gl = (typeof goalLabel === 'function') ? goalLabel() : null;
        if (!gl) {
            g.style.background = '';
            g.innerHTML =
                '<div class="home-card-title">انتخاب هدف</div>' +
                '<p class="home-card-text">هدفت را انتخاب کن تا تمرین‌ها شخصی‌سازی شوند.</p>' +
                '<button class="home-card-btn" type="button" onclick="showGoalSetting()">انتخاب هدف</button>';
        } else {
            g.style.background = gl.color + '1a';
            g.innerHTML =
                '<div class="home-card-title"><i data-lucide="' + gl.icon + '" style="color:' + gl.color + '"></i> هدف شما: ' + gl.name + '</div>' +
                '<p class="home-card-text">' + (gl.message || '') + '</p>' +
                '<button class="home-card-btn" type="button" onclick="showGoalSetting()">تغییر هدف</button>';
        }
    }

    // ---------- ۳) تمرین امروز ----------
    const w = document.getElementById('home-workout-card');
    if (w) {
        if (!w.querySelector('.dw-content')) {
            w.innerHTML =
                '<div class="dw-bg-shape"></div>' +
                '<div class="dw-content">' +
                    '<h2 class="dw-title"><i data-lucide="dumbbell" style="width:20px;height:20px;margin-left:6px;"></i>تمرین امروز</h2>' +
                    '<p class="dw-desc" id="dw-desc">۳ بازی برای تقویت مغزت آماده‌ست!</p>' +
                    '<div class="dw-games" id="dw-games-preview"></div>' +
                    '<button class="dw-btn" id="dw-start-btn" onclick="startDailyWorkout()">شروع تمرین 🚀</button>' +
                '</div>';
        }
        w.style.display = 'block';
        if (typeof renderDailyWorkoutCard === 'function') renderDailyWorkoutCard();
    }

    // v1.7.5: آیکون‌های Lucide داخل کارت‌های تازه‌ساخته‌شده رندر شوند
    if (typeof refreshIcons === 'function') refreshIcons();
}

function renderHomeDashboard() {
    renderHomeCards();
    const box = document.getElementById('home-dashboard');
    if (!box || typeof state === 'undefined' || !state) return;

    const { playedToday, gamesToday } = _todayStats();
    const dailyGoalSec = 10 * 60;                   // هدف روزانه: ۱۰ دقیقه
    const pct = Math.min(100, Math.round((playedToday / dailyGoalSec) * 100));

    const bpi = _bpi();
    const badges = countBadges();
    const totalBadges = getTotalBadgeCount(state.ageGroup || 'child');
    const streak = state.streak || 0;
    const suggestion = _suggestGame();
    const sLevel = Math.min(getLevel(suggestion), getMaxLevelForGame(suggestion, state.ageGroup || 'child'));
    const sMax = getMaxLevelForGame(suggestion, state.ageGroup || 'child');

    box.innerHTML = `

        <div class="hd-tile" style="--i:1">
            <span class="hd-tile-label">امروز</span>
            <div class="hd-ring">
                ${_ring(pct)}
                <div>
                    <div class="hd-tile-value">${_fmtMinutes(playedToday)}<span style="font-size:12px;font-weight:700;"> دقیقه</span></div>
                    <div class="hd-tile-sub">${toFa(gamesToday)} بازی · هدف ۱۰ دقیقه</div>
                </div>
            </div>
        </div>

        <div class="hd-tile" style="--i:2">
            <span class="hd-tile-label">شاخص تسلط</span>
            <div class="hd-tile-value">${toFa(bpi)}</div>
            <div class="hd-tile-sub">از ${toFa(1000)} · سطح ${toFa(sLevel)} از ${toFa(sMax)}</div>
        </div>

        <div class="hd-tile" style="--i:3">
            <span class="hd-tile-label">نشان‌ها</span>
            <div class="hd-tile-value">${toFa(badges)}</div>
            <div class="hd-tile-sub">از ${toFa(totalBadges)} نشان</div>
        </div>

        <div class="hd-tile" style="--i:4">
            <span class="hd-tile-label">روزهای پیاپی</span>
            <div class="hd-tile-value" style="color:#d63031;">🔥 ${toFa(streak)}</div>
            <div class="hd-tile-sub">${streak > 0 ? 'ادامه بده!' : 'امروز شروع کن'}</div>
        </div>
    `;

    if (typeof refreshIcons === 'function') refreshIcons(box);
}
