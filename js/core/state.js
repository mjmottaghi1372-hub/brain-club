// =====================================================
// STATE - مدیریت وضعیت و پروفایل‌ها (Multi-Profile)
// Phase 1.2: + Adaptive Difficulty (DDA) runtime state
// =====================================================

let appDB = null;
let state = null;
let pendingStreakMessage = null;
let gameStartTime = 0;
let _saveTimeout = null;

// ============ ADAPTIVE RUNTIME STATE ============
// این state در IndexedDB ذخیره نمی‌شه — فقط برای جلسه فعلیه
let gameAdaptive = {
    active: false,
    gameKey: null,
    ageGroup: 'child',
    baseLevel: 1,        // سطح شروع جلسه = همان unlocked level (نه منهای یک)
    currentLevel: 1,     // سطح لحظه‌ای (نوسان می‌کند)
    peakLevel: 1,        // بالاترین سطح رسیده در این جلسه
    minLevel: 1,         // کف مجاز
    maxLevel: 1,         // سقف مجاز (baseLevel + maxRise)
    trialIndex: 0,
    correctStreak: 0,
    wrongStreak: 0,
    lastChangeAtTrial: 0,
    rises: 0,
    falls: 0,
    roundIndex: 0,
    roundCount: 1,
    rules: null
};

async function initState() {
    appDB = await loadDatabase();
    
    if (!appDB.activeProfileId || !appDB.profiles[appDB.activeProfileId]) {
        state = null;
        return; 
    }
    
    state = appDB.profiles[appDB.activeProfileId];

    // اطمینان از وجود فیلدهای ضروری
    if (!state.gameHistory) state.gameHistory = [];
    if (state.ageGroup === undefined) state.ageGroup = 'child';
    if (state.dailyScore === undefined) state.dailyScore = 0;
    if (state.dailyScoreDate === undefined) state.dailyScoreDate = null;
    if (!state.dailyWorkout) state.dailyWorkout = { date: null, games: [], completed: [] };
    if (!state.cognitiveProfile) state.cognitiveProfile = { working_memory: null, attention: null, processing_speed: null, flexibility: null, problem_solving: null };
    if (state.assessmentCompleted === undefined) state.assessmentCompleted = false;
    if (state.readFreeMode === undefined) state.readFreeMode = false;
    if (state.currentAssessmentIndex === undefined) state.currentAssessmentIndex = 0;
    if (state.currentAssessmentQueue === undefined) state.currentAssessmentQueue = [];
    if (state.assessmentDomains === undefined) state.assessmentDomains = [];
    if (state._savedLevelsForAssessment === undefined) state._savedLevelsForAssessment = null;
    // v1.4.2 — فیلدهای ارزیابی علمی (مهاجرت درجا برای پروفایل‌های قدیمی)
    if (state.assessmentStatus === undefined) {
        state.assessmentStatus = state.assessmentCompleted ? 'completed' : 'not_started';
    }
    if (state.assessmentProgress === undefined) state.assessmentProgress = null;
    if (state.debugMode === undefined) state.debugMode = false;   // v1.8.4: حالت دیباگ
    // v1.8.6: مهاجرت از هدف تک‌مقداری به آرایه
    if (!Array.isArray(state.userGoals)) {
        state.userGoals = state.userGoal ? [state.userGoal] : [];
    }
    if (state.userGoal !== undefined) delete state.userGoal;
    // v1.5.2: تاریخچهٔ گزارش‌های پایان تسک
    if (!Array.isArray(state.assessmentHistory)) state.assessmentHistory = [];
    if (!state.assessmentData || typeof state.assessmentData !== 'object') {
        state.assessmentData = { rawTrials: [], scores: {} };
    }
    if (!Array.isArray(state.assessmentData.rawTrials)) state.assessmentData.rawTrials = [];
    if (!state.assessmentData.scores || typeof state.assessmentData.scores !== 'object') {
        state.assessmentData.scores = {};
    }
    
    for (const key of GAME_KEYS) {
        if (!state.games[key]) {
            state.games[key] = { 
                level: 1, 
                best: 0, 
                bestTime: null, 
                badges: {}, 
                tutorialSeen: { base: false, advanced: false }, 
                introSeen: false 
            };
        }
        if (!state.games[key].badges) state.games[key].badges = {};
        for (let lvl = 1; lvl <= 6; lvl++) {
            if (state.games[key].badges[lvl] === undefined) state.games[key].badges[lvl] = false;
        }
        if (state.games[key].bestTime === undefined) state.games[key].bestTime = null;
        // مهاجرت tutorialSeen از boolean قدیمی به { base, advanced }
        if (typeof state.games[key].tutorialSeen === 'boolean') {
            state.games[key].tutorialSeen = { base: state.games[key].tutorialSeen, advanced: false };
        }
        if (!state.games[key].tutorialSeen) state.games[key].tutorialSeen = { base: false, advanced: false };
        if (state.games[key].tutorialSeen.advanced === undefined) state.games[key].tutorialSeen.advanced = false;
        if (state.games[key].tutorialSeen.base === undefined) state.games[key].tutorialSeen.base = false;
        if (state.games[key].introSeen === undefined) state.games[key].introSeen = false;
    }

    // v1.1: داده‌های آماری (sessionLog + aggregates) با مهاجرت از gameHistory
    if (typeof ensureSessionData === 'function') ensureSessionData();
}


// =====================================================
// ASSESSMENT DATA (v1.4.2) — تنها مسیر نوشتن دادهٔ ارزیابی
//   تمرین (isPractice) هرگز ثبت نمی‌شود.
// =====================================================
function recordAssessmentTrial(trial) {
    if (!state || !trial) return null;
    if (trial.isPractice) return null;                 // ⛔ فیلتر practice
    if (!state.assessmentData) state.assessmentData = { rawTrials: [], scores: {} };
    if (!Array.isArray(state.assessmentData.rawTrials)) state.assessmentData.rawTrials = [];
    state.assessmentData.rawTrials.push(trial);
    return trial;
}

function recordAssessmentScore(gameKey, scores) {
    if (!state) return null;
    if (!state.assessmentData) state.assessmentData = { rawTrials: [], scores: {} };
    if (!state.assessmentData.scores) state.assessmentData.scores = {};
    state.assessmentData.scores[gameKey] = scores || {};
    saveState();
    return state.assessmentData.scores[gameKey];
}

function saveState() {
    if (_saveTimeout) clearTimeout(_saveTimeout);
    _saveTimeout = setTimeout(() => {
        if (!appDB || !appDB.activeProfileId) return;
        appDB.profiles[appDB.activeProfileId] = state;
        saveDatabase(appDB);
        _saveTimeout = null;
    }, 100);
}

function saveStateNow() {
    if (_saveTimeout) { clearTimeout(_saveTimeout); _saveTimeout = null; }
    if (!appDB || !appDB.activeProfileId) return;
    appDB.profiles[appDB.activeProfileId] = state;
    return saveDatabase(appDB);
}

// =====================================================
// توابع مدیریت پروفایل
// =====================================================

function getAllProfiles() {
    return Object.values(appDB.profiles);
}

function switchProfile(profileId) {
    if (!appDB.profiles[profileId]) return false;
    appDB.activeProfileId = profileId;
    state = appDB.profiles[profileId];
    if (typeof applyTheme === 'function') applyTheme((state && (state.themeOverride || state.ageGroup)) || 'child');
    saveDatabase(appDB);
    return true;
}

function deleteProfile(profileId) {
    if (Object.keys(appDB.profiles).length <= 1) return false; // حداقل یک پروفایل باید بمونه
    delete appDB.profiles[profileId];
    if (appDB.activeProfileId === profileId) {
        appDB.activeProfileId = Object.keys(appDB.profiles)[0];
        state = appDB.profiles[appDB.activeProfileId];
    }
    saveDatabase(appDB);
    return true;
}

// =====================================================
// توابع عمومی (سطح persistent)
// =====================================================

function getLevel(key) { return state.games[key].level; }
function setLevel(key, val) { state.games[key].level = val; saveState(); }
function getBest(key) { return state.games[key].best; }
function setBest(key, val) { state.games[key].best = val; saveState(); }
function hasBadge(key, level) { return state.games[key].badges[level] === true; }
function awardBadge(key, level) {
    if (!hasBadge(key, level)) {
        state.games[key].badges[level] = true;
        saveState();
        return true;
    }
    return false;
}

function countBadges() {
    let count = 0;
    const ageGroup = (state && state.ageGroup) || 'child';
    for (const key of GAME_KEYS) {
        const maxLvl = getMaxLevelForGame(key, ageGroup);
        for (let lvl = 1; lvl <= maxLvl; lvl++) {
            if (hasBadge(key, lvl)) count++;
        }
    }
    return count;
}

function updateStreak() {
    const today = new Date().toISOString().slice(0, 10);
    if (state.lastPlayDate === today) return;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const oldStreak = state.streak || 0;
    if (state.lastPlayDate === yesterday) state.streak = oldStreak + 1;
    else state.streak = 1;
    state.lastPlayDate = today;
    saveState();
    if (state.streak > oldStreak && state.streak >= 2) {
        pendingStreakMessage = `🔥 ${toFa(state.streak)} روز پشت سرهم! آفرین!`;
    }
}

function recordPlayTime() {
    if (gameStartTime > 0) {
        const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
        const today = new Date().toISOString().slice(0, 10);
        if (state.dailyPlayDate !== today) {
            state.dailyPlayDate = today;
            state.dailyPlaySeconds = 0;
        }
        state.dailyPlaySeconds = (state.dailyPlaySeconds || 0) + elapsed;
        gameStartTime = 0;
        saveState();
    }
}

// =====================================================
// ADAPTIVE DIFFICULTY (DDA) - توابع مدیریت جلسه
// =====================================================

// شروع جلسه: baseLevel = همان unlocked level (کاربر از سطح فعلی شروع می‌کند)
// totalRounds: برای بازی‌های راند-محور (Suitcase=cfg.rounds، SpeedMatch=itemsCount)؛
//              برای بازی‌های تک‌جلسه‌ای (ShapeHunt/Stroop) = 1
function initAdaptiveState(gameKey, totalRounds = 1) {
    const ageGroup = (state && state.ageGroup) || 'child';
    const rules = getAdaptiveRules(ageGroup);
    const unlockedLevel = Math.min(getLevel(gameKey), getMaxLevelForGame(gameKey, ageGroup));
    const ageMax = getMaxLevelForGame(gameKey, ageGroup);
    
    // شروع از همان unlocked level (بدون کاهش یک سطح)
    gameAdaptive = {
        active: true,
        gameKey: gameKey,
        ageGroup: ageGroup,
        baseLevel: unlockedLevel,
        currentLevel: unlockedLevel,
        peakLevel: unlockedLevel,
        minLevel: 1,
        maxLevel: Math.min(ageMax, unlockedLevel + rules.maxRise),
        trialIndex: 0,
        correctStreak: 0,
        wrongStreak: 0,
        lastChangeAtTrial: 0,
        rises: 0,
        falls: 0,
        roundIndex: 0,
        roundCount: totalRounds,
        rules: rules
    };
    return gameAdaptive;
}

// گزارش نتیجه یک ترایال (هر بار که بازیکن جواب می‌ده)
// correct: true = درست، false = غلط
// برمی‌گرداند: { changed: bool, direction: 'up'|'down'?, newLevel: number? }
function reportAdaptiveTrial(correct) {
    if (!gameAdaptive.active) return { changed: false };
    
    gameAdaptive.trialIndex++;
    const rules = gameAdaptive.rules;
    
    // Warmup: هیچ streak ساخته نمی‌شه
    if (gameAdaptive.trialIndex <= rules.warmup) {
        return { changed: false };
    }
    
    // ساخت streak
    if (correct) {
        gameAdaptive.correctStreak++;
        gameAdaptive.wrongStreak = 0;
    } else {
        gameAdaptive.wrongStreak++;
        gameAdaptive.correctStreak = 0;
    }
    
    // B4: cooldown — بعد از هر تغییر سطح، تا چند ترایال تغییر جدید ممنوع است.
    // تا وقتی هیچ تغییری رخ نداده (lastChangeAtTrial === 0) cooldown اعمال نمی‌شود.
    const cooldownPassed = gameAdaptive.lastChangeAtTrial === 0
        || (gameAdaptive.trialIndex - gameAdaptive.lastChangeAtTrial) >= rules.cooldown;

    // Rise (سخت‌تر) - فقط اگر peak جدید باشه و cooldown گذشته باشد
    if (gameAdaptive.correctStreak >= rules.riseAfter
        && gameAdaptive.currentLevel < gameAdaptive.maxLevel
        && gameAdaptive.rises < rules.maxRise
        && cooldownPassed) {
        gameAdaptive.currentLevel++;
        if (gameAdaptive.currentLevel > gameAdaptive.peakLevel) {
            gameAdaptive.peakLevel = gameAdaptive.currentLevel;
            gameAdaptive.rises++;
        }
        gameAdaptive.correctStreak = 0;
        gameAdaptive.lastChangeAtTrial = gameAdaptive.trialIndex;
        return { changed: true, direction: 'up', newLevel: gameAdaptive.currentLevel };
    }

    // B4: Fall (آسون‌تر) - سقف maxFall در هر جلسه + cooldown، تا minLevel آزاد
    if (gameAdaptive.wrongStreak >= rules.fallAfter
        && gameAdaptive.currentLevel > gameAdaptive.minLevel
        && gameAdaptive.falls < rules.maxFall
        && cooldownPassed) {
        gameAdaptive.currentLevel--;
        gameAdaptive.falls++;
        gameAdaptive.wrongStreak = 0;
        gameAdaptive.lastChangeAtTrial = gameAdaptive.trialIndex;
        return { changed: true, direction: 'down', newLevel: gameAdaptive.currentLevel };
    }
    
    return { changed: false };
}

// سطح فعلی (برای بازی‌ها)
function getCurrentAdaptiveLevel() {
    if (!gameAdaptive.active) return 1;
    return gameAdaptive.currentLevel;
}

// گرفتن config لحظه‌ای بر اساس سطح داینامیک
// بازی‌ها این را جایگزین GAME_CONFIGS[key][getLevel(key)] می‌کنند
function getAdaptiveConfig(gameKey) {
    const configs = GAME_CONFIGS[gameKey];
    if (!configs) return null;
    
    let lvl;
    if (gameAdaptive.active && gameAdaptive.gameKey === gameKey) {
        lvl = gameAdaptive.currentLevel;
    } else {
        // Fallback: persistent level (برای Assessment یا بازی‌های بدون DDA)
        const ageGroup = (state && state.ageGroup) || 'child';
        const maxLvl = getMaxLevelForGame(gameKey, ageGroup);
        lvl = Math.min(getLevel(gameKey), maxLvl);
    }
    return configs[lvl] || configs[1];
}

// محاسبه ضریب امتیاز بر اساس سطح (برای جلوگیری از «افت سطح برای امتیاز»)
function getAdaptiveScoreMultiplier() {
    const lvl = getCurrentAdaptiveLevel();
    return 1 + 0.2 * (lvl - 1); // L1=1.0x, L3=1.4x, L6=2.0x
}

// B7: آستانه قبولی جلسه با همان سطحی که ضریب امتیاز روی آن اعمال می‌شود.
// داخل جلسه → سطح لحظه‌ای DDA؛ بیرون جلسه → سطح شروع/پایدار.
function getSessionThreshold(gameKey, startLevel) {
    if (!GAME_CONFIGS[gameKey]) return 0;
    const ageGroup = (state && state.ageGroup) || 'child';
    const maxLvl = getMaxLevelForGame(gameKey, ageGroup);
    const base = Math.min(Math.max(1, startLevel || 1), maxLvl);
    const inSession = gameAdaptive.active && gameAdaptive.gameKey === gameKey;
    const lvl = inSession
        ? Math.min(Math.max(1, gameAdaptive.currentLevel), maxLvl)
        : base;
    const cfg = GAME_CONFIGS[gameKey][lvl] || GAME_CONFIGS[gameKey][base];
    return (cfg && cfg.threshold) || 0;
}

// پایان جلسه: اگر موفق بود، سطح unlocked را به peak ارتقا بده
// passed: آیا جلسه با موفقیت تمام شد (threshold رد شد)
// برمی‌گرداند: { peakLevel, baseLevel, unlockedLevel, gameKey, unlocked }
function finalizeAdaptiveSession(passed) {
    if (!gameAdaptive.active) {
        return { 
            peakLevel: 1, baseLevel: 1, unlockedLevel: 1, 
            gameKey: null, unlocked: false 
        };
    }

    const gameKey = gameAdaptive.gameKey;
    const result = {
        peakLevel: gameAdaptive.peakLevel,
        baseLevel: gameAdaptive.baseLevel,
        unlockedLevel: getLevel(gameKey),
        gameKey: gameKey,
        unlocked: false
    };

    // باگ ۵: پیشروی فقط یک گام (+1) در هر جلسهٔ موفق.
    // قبلاً peakLevel (که می‌توانست baseLevel+maxRise باشد) ذخیره می‌شد
    // و باعث پرش از سطح ۱ به ۳ می‌شد.
    const ageMax = getMaxLevelForGame(gameKey, (state && state.ageGroup) || 'child');
    const nextLevel = Math.min(ageMax, result.unlockedLevel + 1);
    if (passed && nextLevel > result.unlockedLevel) {
        setLevel(gameKey, nextLevel);
        result.unlockedLevel = nextLevel;
        result.unlocked = true;
    }

    gameAdaptive.active = false;
    return result;
}

// پاکسازی کامل (بعد از پایان بازی)
function resetAdaptive() {
    gameAdaptive = {
        active: false,
        gameKey: null,
        ageGroup: 'child',
        baseLevel: 1,
        currentLevel: 1,
        peakLevel: 1,
        minLevel: 1,
        maxLevel: 1,
        trialIndex: 0,
        correctStreak: 0,
        wrongStreak: 0,
        lastChangeAtTrial: 0,
        rises: 0,
        falls: 0,
        roundIndex: 0,
        roundCount: 1,
        rules: null
    };
}