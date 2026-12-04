// =====================================================
// STORAGE - IndexedDB + مدیریت پروفایل‌های خانوادگی
// =====================================================

const DB_NAME = 'brainClubDB';
const DB_VERSION = 1;
const STORE_NAME = 'appState';
const STATE_KEY = 'main';

let _dbPromise = null;

function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        req.onsuccess = (e) => {
            const db = e.target.result;
            // v1.7.6: اگر اتصال بسته شد، کش را پاک کن تا دفعهٔ بعد تازه باز شود
            db.onclose = () => { _dbPromise = null; };
            resolve(db);
        };
        req.onerror = (e) => reject(e.target.error);
    }).catch((err) => {
        _dbPromise = null;   // اجازهٔ تلاش دوباره
        throw err;
    });
    return _dbPromise;
}

async function dbGet(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function dbSet(key, value) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

async function dbDelete(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

// ساخت یک پروفایل جدید بر اساس نقش (مامان، بابا و...)
// =====================================================
// v1.4.1 — تعیین خودکار گروه سنی از سن دقیق
//   < ۱۲        → child
//   ۱۲ تا ۱۸    → teen
//   > ۱۸        → adult
// =====================================================
const VALID_AGE_GROUPS = ['child', 'teen', 'adult'];

function ageGroupFromAge(age) {
    const n = parseInt(age, 10);
    if (!isFinite(n) || n <= 0) return null;
    if (n < 12) return 'child';
    if (n <= 18) return 'teen';
    return 'adult';
}

function isAgeGroup(v) {
    return typeof v === 'string' && VALID_AGE_GROUPS.indexOf(v) !== -1;
}

function createDefaultState(roleId, name = '', avatar = '👤', ageOrGroup = 'child', exactAge = null) {
    // سازگاری عقب‌رو: پارامتر چهارم می‌تواند 'child'|'teen'|'adult' یا یک سن عددی باشد
    let ageGroup;
    let age = null;

    if (isAgeGroup(ageOrGroup)) {
        ageGroup = ageOrGroup;
        age = (exactAge !== null && isFinite(parseInt(exactAge, 10))) ? parseInt(exactAge, 10) : null;
    } else {
        const parsed = parseInt(ageOrGroup, 10);
        age = isFinite(parsed) ? parsed : null;
        ageGroup = ageGroupFromAge(parsed) || 'child';
    }

    const games = {};
    for (const key of GAME_KEYS) {
        games[key] = {
            level: 1,
            best: 0,
            bestTime: null,
            badges: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
            tutorialSeen: { base: false, advanced: false },
            introSeen: false
        };
    }
    return {
        profileId: roleId,
        profileName: name,
        avatar: avatar,
        ageGroup: ageGroup,      // از سن محاسبه می‌شود (v1.4.1)
        age: age,                // سن دقیق (اختیاری)
        userGoals: [],           // v1.8.6: اهداف انتخاب‌شده (چندگانه)
        version: 3,
        totalScore: 0,
        dailyScore: 0,      // 👈 امتیاز روزانه جدید
        dailyScoreDate: null, // 👈 تاریخ امتیاز روزانه
        streak: 0,
        lastPlayDate: null,
        readFreeMode: false,
        dailyPlaySeconds: 0,
        dailyPlayDate: null,
        soundEnabled: true,
        games,
        gameHistory: [],
        sessionLog: [],
        aggregates: null,
        dataVersion: 4,
        dailyWorkout: { date: null, games: [], completed: [] },
        cognitiveProfile: { working_memory: null, attention: null, processing_speed: null, flexibility: null, problem_solving: null },
        assessmentCompleted: false,
        assessmentStatus: 'not_started',   // not_started | in_progress | completed
        assessmentProgress: null,          // { startedAt, pausedAt, pausedAtIndex }
        assessmentData: {                  // v1.4.2 — دادهٔ خام ارزیابی علمی
            rawTrials: [],                 // فقط تریال‌های آزمون (بدون practice)
            scores: {}                     // { [gameKey]: { ... } }
        },
        currentAssessmentIndex: 0,
        currentAssessmentQueue: [],
        assessmentDomains: [],
        _savedLevelsForAssessment: null
    };
}

// مهاجرت از دیتای قدیمی که توی localStorage ذخیره شده بود
function migrateFromLocalStorage() {
    try {
        const totalScore = parseInt(localStorage.getItem('brainTotalScore') || '0', 10);
        const levelsRaw = localStorage.getItem('brainLevels_v2') || localStorage.getItem('brainLevels');
        const bestRaw = localStorage.getItem('brainBestScores_v2') || localStorage.getItem('brainBestScores');
        const badgesRaw = localStorage.getItem('brainBadges');
        
        // اگر هیچ دیتایی نبود، یعنی کاربر جدیده
        if (!levelsRaw && !bestRaw && !badgesRaw && totalScore === 0) return null;

        // دیتای قبلی رو به عنوان پروفایل "فرزند اول" ذخیره می‌کنیم تا از بین نره
        const migratedProfile = createDefaultState('child1', 'فرزند اول', '🦁');
        migratedProfile.totalScore = totalScore;
        
        if (levelsRaw) {
            const levels = JSON.parse(levelsRaw);
            for (const key in levels) if (migratedProfile.games[key]) migratedProfile.games[key].level = levels[key];
        }
        if (bestRaw) {
            const best = JSON.parse(bestRaw);
            for (const key in best) if (migratedProfile.games[key]) migratedProfile.games[key].best = best[key];
        }
        if (badgesRaw) {
            const badges = JSON.parse(badgesRaw);
            for (const key in badges) {
                if (migratedProfile.games[key] && typeof badges[key] === 'object') {
                    migratedProfile.games[key].badges = { ...migratedProfile.games[key].badges, ...badges[key] };
                }
            }
        }

        return {
            version: 3,
            activeProfileId: 'child1',
            profiles: { 'child1': migratedProfile }
        };
    } catch(e) {
        console.warn('Migration from localStorage failed:', e);
        return null;
    }
}

// بارگذاری کل دیتابیس
async function loadDatabase() {
    try {
        const stored = await dbGet(STATE_KEY);
        
        if (stored && stored.version === 3) {
            // 👈 اعتبارسنجی داده‌ها
            return validateDatabase(stored);
        }

        if (stored && stored.version === 2) {
            const newDB = {
                version: 3,
                activeProfileId: 'child1',
                profiles: {
                    'child1': { ...stored, profileId: 'child1', profileName: 'فرزند اول', avatar: '🦁', version: 3 }
                }
            };
            await saveDatabase(newDB);
            return validateDatabase(newDB);
        }

        const migrated = migrateFromLocalStorage();
        if (migrated) {
            await saveDatabase(migrated);
            return validateDatabase(migrated);
        }

        const freshDB = {
            version: 3,
            activeProfileId: null,
            profiles: {}
        };
        await saveDatabase(freshDB);
        return freshDB;
    } catch(e) {
        console.error('DB load failed:', e);
        return { version: 3, activeProfileId: null, profiles: {} };
    }
}

// 👈 تابع جدید اعتبارسنجی
function validateDatabase(dbData) {
    if (!dbData.profiles) dbData.profiles = {};
    
    for (const roleId in dbData.profiles) {
        const p = dbData.profiles[roleId];
        if (!p.games) p.games = {};
        
        // چک کردن تمام بازی‌ها
        for (const key of GAME_KEYS) {
            if (!p.games[key]) {
                p.games[key] = {
                    level: 1,
                    best: 0,
                    bestTime: null,
                    badges: { 1: false, 2: false, 3: false, 4: false },
                    tutorialSeen: { base: false, advanced: false },
                    introSeen: false
                };
            } else {
                // 👈 فیلدهای گمشده رو پر کن
                if (p.games[key].bestTime === undefined) p.games[key].bestTime = null;
                if (typeof p.games[key].tutorialSeen === 'boolean') {
                    p.games[key].tutorialSeen = { base: p.games[key].tutorialSeen, advanced: false };
                }
                if (!p.games[key].tutorialSeen) p.games[key].tutorialSeen = { base: false, advanced: false };
                if (p.games[key].tutorialSeen.advanced === undefined) p.games[key].tutorialSeen.advanced = false;
                if (p.games[key].tutorialSeen.base === undefined) p.games[key].tutorialSeen.base = false;
                if (p.games[key].introSeen === undefined) p.games[key].introSeen = false;
            }
       if (!p.games[key].badges) p.games[key].badges = {};
            for (let lvl = 1; lvl <= 6; lvl++) {
                if (p.games[key].badges[lvl] === undefined) p.games[key].badges[lvl] = false;
            }
        }
        
        if (!p.gameHistory) p.gameHistory = [];
        if (!p.sessionLog) p.sessionLog = [];
        if (!p.aggregates) p.aggregates = null;
        if (p.dataVersion === undefined) p.dataVersion = 3;
        if (p.totalScore === undefined) p.totalScore = 0;
        if (p.streak === undefined) p.streak = 0;
        if (p.ageGroup === undefined) p.ageGroup = 'child';
        if (p.dailyScore === undefined) p.dailyScore = 0;
        if (!p.dailyWorkout) p.dailyWorkout = { date: null, games: [], completed: [] };
        if (!p.cognitiveProfile) p.cognitiveProfile = { working_memory: null, attention: null, processing_speed: null, flexibility: null, problem_solving: null };
    }
    return dbData;
}

async function saveDatabase(dbData) {
    // v1.7.6: اگر اتصال در حال بسته شدن بود (InvalidStateError)، یک بار دیگر تلاش کن
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            await dbSet(STATE_KEY, dbData);
            return;
        } catch (e) {
            const name = e && e.name ? e.name : '';
            const retriable = (name === 'InvalidStateError' || name === 'TransactionInactiveError');
            if (!retriable || attempt === 1) return;   // بی‌صدا رها کن
            _dbPromise = null;                          // اتصال تازه
            await new Promise((r) => setTimeout(r, 120));
        }
    }
}

async function wipeAllData() {
    try { await dbDelete(STATE_KEY); } catch(e) {}
    try {
        ['brainTotalScore','brainLevels','brainLevels_v2','brainBestScores','brainBestScores_v2',
         'brainStreak','brainLastPlayDate','brainBadges','brainNoTimer','brainDailyPlay','brainDailyPlayDate'
        ].forEach(k => localStorage.removeItem(k));
    } catch(e) {}
}