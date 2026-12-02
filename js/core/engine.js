// =====================================================
// ENGINE - موتور بازی + صفحه نتیجه
// Phase 2.1: Pure Staircase (جان‌ها حذف شدند)
// مرجع: Levitt (1971); Kollins et al. (2009)
// =====================================================

let currentGame = "";
let currentGameScore = 0;
let gameActive = false;
let gameInProgress = false;
let _nextAction = null;
let consecutiveErrors = 0;

// ============ بارگذاری تنبل اسکریپت بازی‌ها (v1.1.1) ============
const GAME_FILE_MAP = {
    stroop_junior: 'stroop', stroop_senior: 'stroop',
    numhunt_junior: 'numhunt', numhunt_senior: 'numhunt',
    wordhunt_junior: 'wordhunt', wordhunt_senior: 'wordhunt',
    shapehunt: 'shapehunt', memory: 'memory', symboldiff: 'symboldiff',
    scattermem: 'scattermem', riverranger: 'riverranger',
    speedmatch: 'speedmatch', suitcase: 'suitcase'
};
const _gameScriptPromises = {};

function loadGameScript(gameKey) {
    if (typeof GAME_STARTERS !== 'undefined' && GAME_STARTERS[gameKey]) return Promise.resolve(true);
    const file = GAME_FILE_MAP[gameKey];
    if (!file) return Promise.resolve(false);
    if (_gameScriptPromises[gameKey]) return _gameScriptPromises[gameKey];

    const load = (src) => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => reject(new Error('load failed: ' + src));
        (document.head || document.body).appendChild(s);
    });

    _gameScriptPromises[gameKey] = load('dist/games/' + file + '.min.js')
        .catch(() => load('js/games/' + file + '.js'))
        .then(() => {
            if (!GAME_STARTERS[gameKey]) throw new Error('starter not registered: ' + gameKey);
            return true;
        })
        .catch((err) => { delete _gameScriptPromises[gameKey]; throw err; });

    return _gameScriptPromises[gameKey];
}

// ============ بارگذاری تنبل تیوتوریال (v1.2.1) ============
// ~۲۳KB فقط در زمان بیکاری (یا اولین startGame) لود می‌شود تا
// مسیر اجرای اولیه سبک بماند. startGame هرگز منتظر آن نمی‌ماند.
let _tutorialPromise = null;

function tutorialReady() {
    return typeof TUTORIALS !== 'undefined' && typeof showTutorial === 'function';
}

function loadTutorialScript() {
    if (tutorialReady()) return Promise.resolve(true);
    if (_tutorialPromise) return _tutorialPromise;

    const load = (src) => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => reject(new Error('tutorial load failed: ' + src));
        (document.head || document.body).appendChild(s);
    });

    _tutorialPromise = load('dist/tutorial.min.js')
        .catch(() => load('js/ui/tutorial.js'))
        .then(() => tutorialReady())
        .catch(() => false);

    return _tutorialPromise;
}

function scheduleTutorialPreload() {
    const run = () => {
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(() => loadTutorialScript(), { timeout: 3000 });
        } else {
            setTimeout(loadTutorialScript, 1200);
        }
    };
    if (typeof document !== 'undefined' && document.readyState === 'complete') setTimeout(run, 900);
    else if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('load', () => setTimeout(run, 900));
    }
}

async function startGame(gameKey) {
    const meta = GAME_META[gameKey];
    if (!meta) { console.error('Unknown game:', gameKey); return; }

    // v1.2.1: CSS بازی‌ها فقط وقتی لازم است لود می‌شود
    if (typeof loadExtraCss === 'function') {
        try { await loadExtraCss(); } catch (e) {}
    }

    // اسکریپت بازی فقط در لحظه شروع لود می‌شود
    if (!(typeof GAME_STARTERS !== 'undefined' && GAME_STARTERS[gameKey])) {
        try {
            await loadGameScript(gameKey);
        } catch (e) {
            console.error('Game script load failed:', gameKey, e);
            return;
        }
    }

    // اگر تیوتوریال هنوز لود نشده، بازی را معطل نکن:
    // بازی شروع می‌شود و تیوتوریال (چون seen علامت نمی‌خورد) در جلسهٔ بعد نمایش داده می‌شود.
    if (!tutorialReady()) loadTutorialScript();

    if (tutorialReady() && TUTORIALS[gameKey] && state.games[gameKey]) {
        // خود showTutorial تصمیم می‌گیرد پایه/پیشرفته/هیچ‌کدام لازم است
        showTutorial(gameKey, () => {
            saveStateNow();
            _beginGame(gameKey);
        });
    } else {
        _beginGame(gameKey);
    }
}

function _beginGame(gameKey) {
    if (currentGame && GAME_CLEANUP_HOOKS[currentGame]) {
        try { GAME_CLEANUP_HOOKS[currentGame](); } catch(e) {}
    }
    resetAdaptive();

    history.pushState({ page: 'game' }, '');
    currentGame = gameKey;
    currentGameScore = 0;
    gameActive = true;
    gameInProgress = false;
    isPaused = false;
    gameStartTime = Date.now();
    _nextAction = null;
    consecutiveErrors = 0;
    hintModalOpen = false;

    clearAllGameTimers(); 
    setAppState(AppState.PLAYING);

    const meta = GAME_META[gameKey];

    // DDA فقط برای بازی‌های پشتیبانی‌شده
    if (DDA_ENABLED_GAMES.has(gameKey) && !window.isInAssessment && !window.isInDailyWorkout) {
        // B3: totalRounds از config همان سطحی که جلسه شروع می‌شود
        const sessionLvl = Math.min(getLevel(gameKey), getMaxLevelForGame(gameKey, state.ageGroup || 'child'));
        const sessionCfg = GAME_CONFIGS[gameKey] && GAME_CONFIGS[gameKey][sessionLvl];
        initAdaptiveState(gameKey, (sessionCfg && sessionCfg.rounds) || 1);
    }

    const ageGroup = state.ageGroup || 'child';
    const maxLvl = getMaxLevelForGame(gameKey, ageGroup);
    const displayLvl = gameAdaptive.active 
        ? getCurrentAdaptiveLevel() 
        : Math.min(getLevel(gameKey), maxLvl);
    const badge = document.getElementById(meta.prefix + '-level-badge');
    if (badge) badge.innerText = `سطح ${toFa(displayLvl)}`;

    if (GAME_STARTERS[gameKey]) GAME_STARTERS[gameKey]();
    else console.error('No starter for game:', gameKey);
}

// ============ Hint Modal (گام ۶) ============
// سه خطای متوالی → پیشنهاد استراحت کوتاه. پاسخ درست زنجیره را صفر می‌کند.
let hintModalOpen = false;

// هر بازی/کنترلر بعد از هر پاسخ این را صدا می‌زند (درست یا غلط)
function noteAnswerResult(correct) {
    if (correct) {
        consecutiveErrors = 0;
        return;
    }
    if (!gameInProgress || !currentGame || hintModalOpen) return;

    consecutiveErrors++;
    if (consecutiveErrors >= 3) {
        consecutiveErrors = 0;
        showHintModal();
    }
}

function showHintModal() {
    if (!gameInProgress || !currentGame || hintModalOpen) return;
    hintModalOpen = true;
    gameInProgress = false;

    // توقف تایمرها (کنترلر یا بازی قدیمی) — بدون نمایش overlay توقف
    if (GAME_PAUSE_HOOKS[currentGame]) {
        try { GAME_PAUSE_HOOKS[currentGame](); } catch (e) {}
    }

    showModal(
        'یه لحظه صبر کن!',
        'سه تا اشتباه پشت سر هم شد! نفس عمیق بکش، قرار نیست عجله کنی 🦉<br>' +
        'می‌خوای همین‌جا ادامه بدی یا یه سطح آسون‌تر امتحان کنی؟',
        [
            { text: 'ادامه می‌دم 💪', class: 'primary', action: hintContinue },
            { text: 'سطح آسون‌تر', class: 'secondary', action: hintMakeEasier }
        ]
    );
}

// «ادامه می‌دم»: همان نقطه با تایمر تازه
function hintContinue() {
    closeModal();
    hintModalOpen = false;
    if (!currentGame) { gameInProgress = false; goToMenu(); return; }

    gameInProgress = true;

    // بازی‌هایی که هوک اختصاصی Hint دارند، خودشان resume + تایمر تازه را انجام می‌دهند
    if (GAME_HINT_RESUME_HOOKS[currentGame]) {
        try { GAME_HINT_RESUME_HOOKS[currentGame](); } catch (e) {}
    } else if (GAME_RESUME_HOOKS[currentGame]) {
        try { GAME_RESUME_HOOKS[currentGame](); } catch (e) {}
    }
}

// «سطح آسون‌تر»: یک پله پایین (پایدار) و برگشت به منو
function hintMakeEasier() {
    const key = currentGame;
    closeModal();
    hintModalOpen = false;

    if (key) {
        setLevel(key, Math.max(1, getLevel(key) - 1));
        saveStateNow();
    }

    gameInProgress = false;
    gameActive = false;
    clearAllGameTimers();
    if (key && GAME_CLEANUP_HOOKS[key]) {
        try { GAME_CLEANUP_HOOKS[key](); } catch (e) {}
    }
    resetAdaptive();
    goToMenu();
}

function updateGameScore() {
    const meta = GAME_META[currentGame];
    if (!meta) return;
    const scoreEl = document.getElementById(meta.prefix + '-score');
    if (scoreEl) scoreEl.innerText = "امتیاز: " + toFa(currentGameScore);
}

// ============ تاریخچه ============
function addToHistory(gameKey, score, level, passed, heartsLeft, totalHearts) {
    if (!state.gameHistory) state.gameHistory = [];
    state.gameHistory.push({
        gameKey,
        score: Math.round(score),
        level,
        date: Date.now(),
        passed,
        heartsLeft: 0,
        totalHearts: 0
    });
    if (state.gameHistory.length > 200) {
        state.gameHistory = state.gameHistory.slice(-200);
    }
}

// ============ DATA v4 — sessionLog + aggregates (v1.1) ============
const SESSION_LOG_LIMIT = 500;
const HISTORY_LIMIT = 200;
const DATA_VERSION = 4;
let _pendingSession = null;

function captureSession(session) { _pendingSession = session || null; }

function _weekKey(ts) {
    const d = new Date(ts || Date.now());
    const day = (d.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
    return monday.toISOString().slice(0, 10);
}

function rebuildAggregates() {
    if (!state || !Array.isArray(state.sessionLog)) return null;
    const byGame = {}, byDomain = {}, weekly = {};
    const totals = { sessions: 0, activeMs: 0, correct: 0, rounds: 0, _rtSum: 0, _rtN: 0, meanRtMs: null };

    for (const s of state.sessionLog) {
        if (!s || !s.gameKey) continue;
        const rt = (typeof s.meanRtMs === 'number') ? s.meanRtMs : null;

        const g = byGame[s.gameKey] || (byGame[s.gameKey] = {
            sessions: 0, activeMs: 0, correct: 0, rounds: 0, lastScore: null,
            bestScore: 0, lastPassed: null, lastPlayedAt: 0, _rtSum: 0, _rtN: 0, meanRtMs: null
        });
        g.sessions++; g.activeMs += (s.activeMs || 0); g.correct += (s.correct || 0); g.rounds += (s.rounds || 0);
        g.lastScore = (typeof s.score === 'number') ? s.score : g.lastScore;
        g.bestScore = Math.max(g.bestScore || 0, s.score || 0);
        g.lastPassed = !!s.passed;
        g.lastPlayedAt = Math.max(g.lastPlayedAt || 0, s.endedAt || 0);
        if (rt !== null) { g._rtSum += rt; g._rtN++; g.meanRtMs = Math.round(g._rtSum / g._rtN); }

        const dom = s.domain || (GAME_META[s.gameKey] || {}).domain || 'other';
        const d = byDomain[dom] || (byDomain[dom] = {
            sessions: 0, activeMs: 0, correct: 0, rounds: 0, lastPlayedAt: 0, _rtSum: 0, _rtN: 0, meanRtMs: null
        });
        d.sessions++; d.activeMs += (s.activeMs || 0); d.correct += (s.correct || 0); d.rounds += (s.rounds || 0);
        d.lastPlayedAt = Math.max(d.lastPlayedAt || 0, s.endedAt || 0);
        if (rt !== null) { d._rtSum += rt; d._rtN++; d.meanRtMs = Math.round(d._rtSum / d._rtN); }

        const wk = _weekKey(s.endedAt || s.startedAt || Date.now());
        const w = weekly[wk] || (weekly[wk] = { sessions: 0, activeMs: 0, correct: 0, rounds: 0 });
        w.sessions++; w.activeMs += (s.activeMs || 0); w.correct += (s.correct || 0); w.rounds += (s.rounds || 0);

        totals.sessions++; totals.activeMs += (s.activeMs || 0); totals.correct += (s.correct || 0); totals.rounds += (s.rounds || 0);
        if (rt !== null) { totals._rtSum += rt; totals._rtN++; totals.meanRtMs = Math.round(totals._rtSum / totals._rtN); }
    }

    state.aggregates = { version: DATA_VERSION, updatedAt: Date.now(), byGame, byDomain, weekly, totals };
    return state.aggregates;
}

// مهاجرت از gameHistory قدیمی به sessionLog (lazy، بدون از دست رفتن داده)
function ensureSessionData() {
    if (!state) return;
    if (!Array.isArray(state.gameHistory)) state.gameHistory = [];
    if (!Array.isArray(state.sessionLog)) {
        state.sessionLog = state.gameHistory.map((h, i) => ({
            id: 'mig_' + i + '_' + (h.date || 0),
            gameKey: h.gameKey,
            domain: (GAME_META[h.gameKey] || {}).domain || null,
            startedAt: h.date || 0, endedAt: h.date || 0, activeMs: 0,
            startLevel: h.level || 1, peakLevel: h.level || 1, endLevel: h.level || 1,
            rounds: 0, correct: 0, wrong: 0, timeouts: 0,
            accuracy: null, meanRtMs: null, medianRtMs: null, rtByLevel: {},
            score: h.score || 0, threshold: null, passed: !!h.passed,
            hintCount: 0, pauseCount: 0, exitedEarly: false,
            migrated: true, configVersion: 'legacy', trials: []
        })).slice(-SESSION_LOG_LIMIT);
    }
    state.dataVersion = DATA_VERSION;
    rebuildAggregates();
}

function commitSessionLog(info) {
    if (!state) return null;
    ensureSessionData();
    const draft = _pendingSession;
    _pendingSession = null;
    const now = Date.now();

    const entry = draft ? Object.assign({}, draft) : {
        id: 's_' + now + '_' + Math.random().toString(36).slice(2, 6),
        gameKey: info.key,
        domain: (GAME_META[info.key] || {}).domain || null,
        startedAt: now, endedAt: now, activeMs: 0,
        startLevel: info.startLevel, peakLevel: info.peakLevel, endLevel: info.endLevel,
        rounds: 0, correct: 0, wrong: 0, timeouts: 0,
        accuracy: null, meanRtMs: null, medianRtMs: null, rtByLevel: {},
        hintCount: 0, pauseCount: 0, exitedEarly: false,
        configVersion: '1.1', trials: []
    };

    entry.gameKey = info.key;
    entry.domain = (GAME_META[info.key] || {}).domain || entry.domain || null;
    entry.endedAt = now;
    entry.score = Math.round(info.score || 0);
    entry.threshold = info.threshold;
    entry.passed = !!info.passed;
    entry.startLevel = info.startLevel;
    entry.peakLevel = info.peakLevel;
    entry.endLevel = info.endLevel;
    entry.forceFail = !!info.forceFail;
    entry.wasDDA = !!info.wasDDAUsed;

    state.sessionLog.push(entry);
    if (state.sessionLog.length > SESSION_LOG_LIMIT) {
        state.sessionLog = state.sessionLog.slice(-SESSION_LOG_LIMIT);
    }
    rebuildAggregates();
    return entry;
}

function getPreviousScoreForGame(gameKey) {
    if (!state.gameHistory || state.gameHistory.length < 1) return null;
    for (let i = state.gameHistory.length - 1; i >= 0; i--) {
        if (state.gameHistory[i].gameKey === gameKey) return state.gameHistory[i].score;
    }
    return null;
}

// ============ پایان بازی ============
function endSingleGame(gameName, message, forceFail) {
    if (!gameActive) return;
    gameActive = false;
    gameInProgress = false;
    setAppState(AppState.RESULT);
    clearAllGameTimers();

    const key = currentGame;
    const meta = GAME_META[key];
    const ageGroup = state.ageGroup || 'child';
    const maxLvl = getMaxLevelForGame(key, ageGroup);

    const startLvl = Math.min(getLevel(key), maxLvl);

    // آیا DDA واقعاً استفاده شد؟
    const wasDDAUsed = gameAdaptive.active && gameAdaptive.gameKey === key && gameAdaptive.trialIndex > 0;

    // B7: threshold با سطح جاری جلسه (هم‌سطح با ضریب امتیاز)، نه سطح شروع
    const threshold = getSessionThreshold(key, startLvl);

    let finalScore = currentGameScore;
    if (wasDDAUsed) {
        const mult = getAdaptiveScoreMultiplier();
        finalScore = Math.round(finalScore * mult);
    }

    const passed = !forceFail && (finalScore >= threshold);
    const prevScore = getPreviousScoreForGame(key);

    // DDA finalize
    const adaptiveResult = finalizeAdaptiveSession(passed);
    const peakLevel = Math.max(adaptiveResult.peakLevel || startLvl, startLvl);
    
    // Non-DDA game: auto-promote (رفتار قدیمی)
    if (!wasDDAUsed && passed && startLvl < maxLvl && !window.isInAssessment) {
        setLevel(key, startLvl + 1);
    }
    
    const newUnlockedLevel = Math.min(getLevel(key), maxLvl);

    // ذخیره امتیاز
    const today = new Date().toISOString().slice(0, 10);
    if (state.dailyScoreDate !== today) {
        state.dailyScoreDate = today;
        state.dailyScore = 0;
    }
    state.dailyScore += Math.round(finalScore);
    state.totalScore += Math.round(finalScore);
    
    recordPlayTime();

    if (finalScore > getBest(key)) setBest(key, finalScore);
    const best = getBest(key);

    // Badge بر اساس peak
    let newBadge = false;
    const badgeLevel = wasDDAUsed ? peakLevel : (passed ? Math.min(startLvl + 1, maxLvl) : startLvl);
    if (passed && !hasBadge(key, badgeLevel) && !window.isInAssessment) {
        awardBadge(key, badgeLevel);
        newBadge = true;
    }
    
    if (meta.timeBased && window._lastTimeSec !== undefined && window._lastTimeSec !== null) {
        if (state.games[key].bestTime === null || window._lastTimeSec < state.games[key].bestTime) {
            state.games[key].bestTime = Math.round(window._lastTimeSec * 10) / 10;
        }
        window._lastTimeSec = null;
    }

    addToHistory(key, finalScore, badgeLevel, passed, 0, 0);
    commitSessionLog({
        key: key,
        score: finalScore,
        threshold: threshold,
        passed: passed,
        forceFail: !!forceFail,
        startLevel: startLvl,
        peakLevel: peakLevel,
        endLevel: newUnlockedLevel,
        wasDDAUsed: wasDDAUsed
    });
    saveState();

    showScreen('screen-result');
    displayResult(
        gameName, key, startLvl, newUnlockedLevel, peakLevel, badgeLevel,
        best, threshold, passed, forceFail, newBadge,
        prevScore, message, finalScore, wasDDAUsed
    );
}

function displayResult(gameName, key, startLvl, currentLvl, peakLevel, badgeLevel, best, threshold, passed, forceFail, newBadge, prevScore, message, finalScore, wasDDAUsed) {
    const meta = GAME_META[key];
    const ageGroup = state.ageGroup || 'child';
    const maxLvl = getMaxLevelForGame(key, ageGroup);

    document.getElementById('sr-emoji').innerText = passed ? '🏆' : '💪';
    document.getElementById('sr-title').innerText = gameName + ' تموم شد!';

    // رتبه خانوادگی
    let rankHtml = '';
    const allProfiles = getAllProfiles().sort((a, b) => b.totalScore - a.totalScore);
    
    if (allProfiles.length > 1) {
        const myRank = allProfiles.findIndex(p => p.profileId === state.profileId) + 1;
        if (myRank === 1) {
            rankHtml = `<div style="background:#fff9e6; border:2px solid #f39c12; padding:10px; border-radius:10px; margin-top:10px; font-size:14px; font-weight:700; color:#d63031; text-align:center;">
                👑 تو الان نفر اول خانواده هستی! کسی می‌تونه رکوردت رو بشکنه؟
            </div>`;
        } else {
            const leader = allProfiles[0];
            rankHtml = `<div style="background:#e3f2fd; border:2px solid #0984e3; padding:10px; border-radius:10px; margin-top:10px; font-size:14px; font-weight:700; color:#0984e3; text-align:center;">
                🏅 تو الان نفر ${toFa(myRank)} خانواده هستی! برای شکست دادن <strong>${leader.profileName}</strong> تلاش کن!
            </div>`;
        }
    } else {
        rankHtml = `<div style="background:#f1f2f6; border:2px dashed #b2bec3; padding:10px; border-radius:10px; margin-top:10px; font-size:13px; font-weight:700; color:#636e72; text-align:center;">
            👨‍👩‍👧‍👦 هنوز کسی رو به خانواده اضافه نکردی! از دکمه «خانواده» توی منو، بقیه رو اضافه کن تا مسابقه شروع بشه.
        </div>`;
    }

    const resultHeader = document.querySelector('.result-header');
    const existingRank = document.getElementById('sr-family-rank');
    if (existingRank) existingRank.remove();
    if (resultHeader) {
        const rankDiv = document.createElement('div');
        rankDiv.id = 'sr-family-rank';
        rankDiv.innerHTML = rankHtml;
        resultHeader.parentNode.insertBefore(rankDiv, resultHeader.nextSibling);
    }

    // امتیاز
    const scoreEl = document.getElementById('sr-score');
    scoreEl.innerText = '۰';
    setTimeout(() => animateScore(finalScore), 150);

    const diffEl = document.getElementById('sr-score-diff');
    if (prevScore !== null) {
        const diff = Math.round(finalScore - prevScore);
        if (diff > 0) {
            diffEl.style.color = '#27ae60';
            diffEl.innerText = `+${toFa(diff)} بهتر از دور قبل ✨`;
        } else if (diff < 0) {
            diffEl.style.color = '#d63031';
            diffEl.innerText = `${toFa(diff)} نسبت به دور قبل`;
        } else {
            diffEl.style.color = '#636e72';
            diffEl.innerText = 'مثل دور قبل';
        }
    } else {
        diffEl.style.color = '#0984e3';
        diffEl.innerText = '🎉 اولین بار این بازی!';
    }

    // بهترین رکورد
    const bestBar = document.getElementById('sr-best-bar');
    bestBar.style.width = '0%';
    document.getElementById('sr-best').innerText = toFa(best) + ' امتیاز';
    setTimeout(() => {
        const pct = best > 0 ? Math.min(100, (finalScore / best) * 100) : 0;
        bestBar.style.width = pct + '%';
    }, 300);

    // پیشرفت — پیام بر اساس وضعیت واقعی
    const progressSection = document.getElementById('sr-progress-section');
    const progressBar = document.getElementById('sr-progress-bar');
    const progressText = document.getElementById('sr-progress-text');

    const didUnlock = currentLvl > startLvl;
    const isAtMax = startLvl >= maxLvl;

    if (!passed) {
        // شکست: نوار پیشرفت تا threshold
        progressSection.style.display = 'block';
        progressBar.style.width = '0%';
        setTimeout(() => {
            const pct = threshold > 0 ? Math.min(100, (finalScore / threshold) * 100) : 0;
            progressBar.style.width = pct + '%';
        }, 400);
        progressText.innerText = `${toFa(Math.round(finalScore))} از ${toFa(threshold)}`;
    } else if (didUnlock) {
        // واقعاً unlocked
        progressSection.style.display = 'block';
        progressBar.style.width = '0%';
        setTimeout(() => { progressBar.style.width = '100%'; }, 400);
        progressText.innerText = `✅ سطح ${toFa(currentLvl)} باز شد!`;
    } else if (isAtMax) {
        progressSection.style.display = 'block';
        progressBar.style.width = '0%';
        setTimeout(() => { progressBar.style.width = '100%'; }, 400);
        progressText.innerText = '👑 استاد این بازی!';
    } else {
        // پاس شد ولی ارتقا نیافت
        progressSection.style.display = 'block';
        progressBar.style.width = '0%';
        setTimeout(() => { progressBar.style.width = '100%'; }, 400);
        progressText.innerText = `✅ سطح ${toFa(startLvl)} تثبیت شد!`;
    }

    // Badge
    const badgeSection = document.getElementById('sr-badge-section');
    if (newBadge) {
        badgeSection.style.display = 'flex';
        document.getElementById('sr-badge-icon').innerText = LEVEL_MEDALS[badgeLevel] || '🥇';
        document.getElementById('sr-badge-name').innerText = `${BADGE_NAMES[badgeLevel] || 'نشان'} — ${meta.name}`;
    } else {
        badgeSection.style.display = 'none';
    }

    // پیام سطح (بالای صفحه)
    const lvlMsg = document.getElementById('sr-level-msg');
    if (passed) {
        lvlMsg.style.color = '#f39c12';
        if (didUnlock) {
            lvlMsg.innerText = `🚀 از سطح ${toFa(startLvl)} تا سطح ${toFa(currentLvl)}! فوق‌العاده بود!`;
        } else if (isAtMax) {
            lvlMsg.innerText = '👑 وای! تو استادِ این بازی شدی!';
        } else {
            lvlMsg.innerText = '✅ این سطح رو با موفقیت پاس کردی!';
        }
    } else {
        lvlMsg.innerText = '';
    }

    // پیام کلی
    const msgEl = document.getElementById('sr-message');
    msgEl.className = passed ? 'pass-text result-message' : 'fail-text result-message';
    if (passed) {
        msgEl.innerText = message || 'آفرین قهرمان!';
    } else {
        msgEl.innerText = message || `تلاش خوبی بود! برای رفتن به سطح بعد به ${toFa(threshold)} امتیاز نیاز داری.`;
    }

    renderResultHistory();

    const heartsEl = document.getElementById('sr-hearts');
    if (heartsEl) heartsEl.innerHTML = '';

    // عملیات بعدی
    if (window.isInAssessment) {
        const maxBenchmark = threshold * 2.5; 
        const scorePct = Math.min(100, (finalScore / maxBenchmark) * 100);
        state.cognitiveProfile[meta.domain] = Math.round(scorePct); 
        state.currentAssessmentIndex++;
        
        if (state.currentAssessmentIndex < state.currentAssessmentQueue.length) {
            const nextKey = state.currentAssessmentQueue[state.currentAssessmentIndex];
            _nextAction = { html: '<i data-lucide="play"></i><span>مرحله بعدی ارزیابی</span>', action: 'assessment_next', targetGame: nextKey };
            document.getElementById('sr-title').innerText = 'مرحله ارزیابی ثبت شد';
        } else {
            window.isInAssessment = false;
            state.assessmentCompleted = true;
            saveState();
            _nextAction = { html: '<i data-lucide="check-circle"></i><span>مشاهده پروفایل</span>', action: 'assessment_done' };
            document.getElementById('sr-title').innerText = '🎉 ارزیابی کامل شد!';
            showConfetti();
        }
    } else if (window.isInDailyWorkout) {
        const dw = state.dailyWorkout;
        if (dw) {
            const indexInWorkout = dw.games.indexOf(key);
            if (indexInWorkout !== -1 && !dw.completed.includes(indexInWorkout)) {
                dw.completed.push(indexInWorkout);
                saveState();
            }
            if (dw.completed.length >= dw.games.length) {
                window.isInDailyWorkout = false;
                _nextAction = { html: '<i data-lucide="check-circle"></i><span>پایان تمرین</span>', action: 'go_menu' };
                document.getElementById('sr-title').innerText = '🎉 تمرین امروز تموم شد!';
                showConfetti();
            } else {
                const nextIndex = dw.games.findIndex((_, i) => !dw.completed.includes(i));
                const nextKey = dw.games[nextIndex];
                const nMeta = GAME_META[nextKey];
                _nextAction = { html: `<i data-lucide="play"></i><span>بازی بعدی: ${nMeta.name}</span>`, action: 'workout_next', targetGame: nextKey };
            }
        }
    } else {
        _nextAction = determineNextAction(key, passed, forceFail, currentLvl);
    }

    document.getElementById('sr-next-btn').innerHTML = _nextAction.html;
    refreshIcons();

    if (passed) {
        playSound('win');
        showConfetti();
        showMascotMessage('آفرین قهرمان! 🌟', 4000);
    } else {
        playSound('wrong');
        showMascotMessage('دفعه بعد بهتر می‌شی! 💪', 4000);
    }
    updateMascotVisibility();
}

function determineNextAction(key, passed, forceFail, lvl) {
    if (!GAME_META[key]) {
        return { html: '<i data-lucide="home"></i><span>منو</span>', action: 'go_menu' };
    }

    const ageGroup = state.ageGroup || 'child';
    const maxLvl = getMaxLevelForGame(key, ageGroup);
    const currentLvl = Math.min(getLevel(key), maxLvl);

    if (!passed) {
        return {
            html: '<i data-lucide="rotate-ccw"></i><span>تلاش دوباره</span>',
            action: 'retry', targetGame: key
        };
    }

    if (currentLvl < maxLvl) {
        return {
            html: '<i data-lucide="play"></i><span>مرحله بعد</span>',
            action: 'next_level', targetGame: key
        };
    }

    const domain = GAME_META[key].domain;
    const sameDomain = GAME_KEYS.filter(k => k !== key && GAME_META[k].domain === domain);
    const notMastered = sameDomain.filter(k => getLevel(k) < getMaxLevelForGame(k, ageGroup));

    let target = null;
    if (notMastered.length > 0) {
        target = notMastered[Math.floor(Math.random() * notMastered.length)];
    } else if (sameDomain.length > 0) {
        target = sameDomain[Math.floor(Math.random() * sameDomain.length)];
    }

    if (target) {
        const tMeta = GAME_META[target];
        return {
            html: `<i data-lucide="play"></i><span>${tMeta.name}</span>`,
            action: 'new_game', targetGame: target
        };
    }

    return { html: '<i data-lucide="home"></i><span>منو</span>', action: 'go_menu' };
}

function animateScore(target) {
    const el = document.getElementById('sr-score');
    if (!el) return;
    const targetVal = Math.round(target);
    const duration = 1000;
    const start = Date.now();

    function step() {
        const elapsed = Date.now() - start;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(targetVal * eased);
        el.innerText = toFa(current);
        if (t < 1) requestAnimationFrame(step);
        else el.innerText = toFa(targetVal) + ' امتیاز';
    }
    requestAnimationFrame(step);
}

function renderResultHistory() {
    const list = document.getElementById('sr-history-list');
    if (!list) return;
    const history = state.gameHistory || [];
    const last5 = history.slice(-5).reverse();

    if (last5.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:#b2bec3; font-size:13px;">هنوز بازی نکردی</p>';
        return;
    }

    list.innerHTML = '';
    last5.forEach(entry => {
        const m = GAME_META[entry.gameKey];
        if (!m) return;
        const domain = DOMAINS[m.domain];
        if (!domain) return;
        
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <div class="history-game">
                <i data-lucide="${m.icon}" style="color:${domain.color};"></i>
                <span>${m.name}</span>
                <span class="history-level">L${toFa(entry.level)}</span>
            </div>
            <div class="history-score ${entry.passed ? '' : 'failed'}">
                ${toFa(entry.score)} امتیاز
            </div>
        `;
        list.appendChild(item);
    });
    refreshIcons();
}

function handleNextGame() {
    if (!_nextAction) { goToMenu(); return; }
    const action = _nextAction;
    _nextAction = null;

    if (action.action === 'retry' || action.action === 'next_level' || action.action === 'new_game') {
        window.isInDailyWorkout = false;
        window.isInAssessment = false;
        startGame(action.targetGame);
    } else if (action.action === 'workout_next') {
        const nextKey = action.targetGame;
        const nMeta = GAME_META[nextKey];
        showModal(
            '☕ ایستگاه استراحت',
            `آفرین! یه بازی رو تموم کردی.<br><br>حالا آماده‌ای برای بازی بعدی؟<br><b>${nMeta.name}</b>`,
            [
                { text: 'بزن بریم! 🚀', class: 'primary', action: () => { closeModal(); startGame(nextKey); } },
                { text: 'برو به منو', class: 'secondary', action: () => { closeModal(); goToMenu(); } }
            ]
        );
    } else if (action.action === 'assessment_next') {
        startGame(action.targetGame);
    } else if (action.action === 'assessment_done') {
        showAssessmentResult();
    } else {
        window.isInDailyWorkout = false;
        window.isInAssessment = false;
        goToMenu();
    }
}

// ============ خروج ============
function requestExit() {
    if (!gameActive) { goToMenu(); return; }
    
    if (window.isInAssessment) {
        showModal('لغو ارزیابی؟', 'اگر الان خارج شی، ارزیابی ناقص می‌مونه و باید از اول شروع کنی.', [
            { text: 'ادامه ارزیابی', class: 'primary', action: closeModal },
            { text: 'خروج و لغو', class: 'secondary', action: () => { closeModal(); goToMenu(); } }
        ]);
        return;
    }

    if (gameInProgress) {
        showModal(
            'پایان بازی؟',
            `امتیاز فعلی: <strong style="color:#0984e3;">${toFa(Math.round(currentGameScore))}</strong><br>اگر الان خارج شی، این امتیاز ثبت می‌شه ولی به سطح بعد نمی‌ری.`,
            [
                { text: 'ادامه بدم', class: 'primary', action: closeModal },
                { text: 'پایان و ثبت', class: 'secondary', action: finishGameEarly }
            ]
        );
    } else {
        showModal(
            'خروج از بازی؟',
            currentGameScore > 0
                ? `امتیاز فعلی (${toFa(Math.round(currentGameScore))}) به امتیاز کل اضافه می‌شود.`
                : 'هنوز امتیازی کسب نکردی!',
            [
                { text: 'ادامه بازی', class: 'primary', action: closeModal },
                { text: 'خروج', class: 'secondary', action: saveCurrentScoreAndExit }
            ]
        );
    }
}

function finishGameEarly() {
    closeModal();
    gameInProgress = false;
    const meta = GAME_META[currentGame];
    endSingleGame(meta.name, 'بازی تموم شد!');
}

function saveCurrentScoreAndExit() {
    if (gameActive && currentGameScore > 0) {
        state.totalScore += Math.round(currentGameScore);
        currentGameScore = 0;
        saveState();
    }
    recordPlayTime();
    closeModal();
    gameActive = false; gameInProgress = false; isPaused = false;
    clearAllGameTimers();
    resetAdaptive();
    
    if (currentGame && GAME_CLEANUP_HOOKS[currentGame]) {
        try { GAME_CLEANUP_HOOKS[currentGame](); } catch(e) {}
    }

    document.getElementById('pause-overlay').style.display = 'none';
    document.getElementById('interference-overlay').style.display = 'none';
    goToMenu();
}

function requestReset() {
    showModal(
        '⚠️ پاک کردن همه پیشرفت',
        'همه امتیازها، نشان‌ها و سطح‌ها پاک می‌شوند و قابل بازگشت نیستند.<br><strong>برای تأیید، دکمه قرمز را ۲ ثانیه نگه دار.</strong>',
        [{ text: 'نه، انصراف', class: 'secondary', action: closeModal }]
    );
    const container = document.getElementById('modal-buttons');
    const btn = document.createElement('button');
    btn.className = 'modal-btn hold-to-confirm';
    btn.innerHTML = '<div class="hold-fill"></div><span class="hold-text">🗑️ نگه دار تا پاک شود</span>';
    let holdTimer = null, holdActive = false;
    const startHold = (e) => {
        if (e && e.cancelable) e.preventDefault();
        if (holdActive) return;
        holdActive = true;
        btn.classList.add('holding');
        holdTimer = setTimeout(doReset, 2000);
    };
    const cancelHold = () => {
        holdActive = false;
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        btn.classList.remove('holding');
    };
    if (window.PointerEvent) {
        btn.addEventListener('pointerdown', startHold);
        btn.addEventListener('pointerup', cancelHold);
        btn.addEventListener('pointerleave', cancelHold);
        btn.addEventListener('pointercancel', cancelHold);
    } else {
        btn.addEventListener('mousedown', startHold);
        btn.addEventListener('mouseup', cancelHold);
        btn.addEventListener('mouseleave', cancelHold);
        btn.addEventListener('touchstart', startHold, { passive: false });
        btn.addEventListener('touchend', cancelHold);
        btn.addEventListener('touchcancel', cancelHold);
    }
    container.appendChild(btn);
}

async function doReset() {
    await wipeAllData();
    location.reload();
}