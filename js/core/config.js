// =====================================================
// CONFIG - تنظیمات، متادیتا و دامنه‌ها
// Phase 1.1: DDA Foundation + استانداردسازی سطح ۱-۶
// =====================================================

const GAME_KEYS = [
    'stroop_junior', 'stroop_senior',
    'numhunt_junior', 'numhunt_senior',
    'wordhunt_junior', 'wordhunt_senior',
    'shapehunt', 'memory', 'symboldiff',
    'scattermem', 'riverranger', 'speedmatch', 'suitcase'
];

const FAMILY_ROLES = [
    { id: 'child1', label: 'فرزند اول', defaultAvatar: '🦁' },
    { id: 'child2', label: 'فرزند دوم', defaultAvatar: '🐼' },
    { id: 'mom',    label: 'مامان',      defaultAvatar: '👩' },
    { id: 'dad',    label: 'بابا',       defaultAvatar: '👨' }
];

const DOMAINS = {
    working_memory:   { name: 'حافظه',       icon: 'brain',      color: '#3498db', bgColor: '#e3f2fd' },
    attention:        { name: 'توجه',        icon: 'target',     color: '#27ae60', bgColor: '#e8f8ef' },
    processing_speed: { name: 'سرعت پردازش', icon: 'zap',        color: '#e67e22', bgColor: '#fef5e7' },
    flexibility:      { name: 'انعطاف ذهنی', icon: 'refresh-cw', color: '#9b59b6', bgColor: '#f5eef8' },
    problem_solving:  { name: 'حل مسئله',    icon: 'puzzle',     color: '#e74c3c', bgColor: '#fdeded' }
};

// =====================================================
// GOAL_MESSAGES (v1.4.1) — جملات طنز هدف‌گذاری به تفکیک سن
//   کلید = کلید دامنه در DOMAINS · مقدار = { adult, child }
// =====================================================
const GOAL_MESSAGES = {
    working_memory: {
        adult: 'دیگه اسم همکار جدیدم رو یادم نره!',
        child: 'دیگه وسایلم رو تو مدرسه جا نذارم!'
    },
    attention: {
        adult: 'وقتی دارم با گوشی کار می کنم غذا نسوزه!',
        child: 'به جای بطری آب، جورابامو تو یخچال نذارم!'
    },
    processing_speed: {
        adult: 'جواب حرفی که زد رو همون موقع بدم نه اینکه ۳ ساعت بعد تو حموم به ذهنم برسه!',
        child: 'لیوانی که از دستم می‌افته رو مثل مرد عنکبوتی قبل از خوردن به زمین بگیرم!'
    },
    flexibility: {
        adult: 'وقتی یه مشکلی پیش میاد، یهو قفل نکنم!',
        child: 'وقتی بازی‌مون وسطش خراب می‌شه، بتونم بازی جدید شروع کنم!'
    },
    problem_solving: {
        adult: 'چمدونم رو جوری ببندم که برای بستنش مجبور نشم روش بشینم!',
        child: 'وقتی هم می‌خوام مشق بنویسم هم کارتون ببینم یه راهی براش پیدا کنم!'
    }
};

// نوجوان از جملهٔ بزرگسال استفاده می‌کند (لحن نزدیک‌تر)
function getGoalMessage(domainKey, ageGroup) {
    const entry = GOAL_MESSAGES[domainKey];
    if (!entry) return '';
    return ageGroup === 'child' ? entry.child : entry.adult;
}

// =====================================================
// ASSESSMENT (v1.4.2) — متادیتا و سبد سنی ارزیابی
//   مستقل از GAME_META: بازی‌های ارزیابی در GAME_KEYS نیستند
//   و از GameController/DDA عبور نمی‌کنند.
// =====================================================
const ASSESSMENT_META = {
    'corsi':            { name: 'توالی بلوک‌ها', icon: 'grid-3x3', domain: 'working_memory',   file: 'corsi',            practice: 2, rounds: 8  },
    'srt':              { name: 'واکنش سریع',     icon: 'zap',      domain: 'processing_speed', file: 'simple-rt',        practice: 3, rounds: 12 },
    'n-back':           { name: 'حافظهٔ پویا',   icon: 'layers',   domain: 'working_memory',   file: 'n-back',           practice: 6, rounds: 24, n: 1 },
    'flanker':          { name: 'توجه انتخابی',   icon: 'target',   domain: 'attention',        file: 'flanker',          practice: 4, rounds: 16 },
    'task-switching':   { name: 'انعطاف‌پذیری',    icon: 'shuffle',  domain: 'flexibility',      file: 'task-switching',   practice: 4, rounds: 40 },
    'tower-london':     { name: 'حل مسئله',        icon: 'tower-control', domain: 'problem_solving', file: 'tower-london',  practice: 2, rounds: 8 }
};

// سبد ارزیابی هر گروه سنی — ترتیب آرایه = ترتیب اجرا
const ASSESSMENT_BATTERY = {
    child: ['corsi', 'flanker', 'srt', 'task-switching', 'tower-london'],
    teen:  ['corsi', 'srt', 'flanker'],
    adult: ['flanker', 'srt', 'n-back', 'task-switching', 'tower-london']
};

function getAssessmentBattery(ageGroup) {
    return (ASSESSMENT_BATTERY[ageGroup] || ASSESSMENT_BATTERY.child).slice();
}





const GAME_META = {
    stroop_junior:   { name: 'روز و شب',         icon: 'sun',       screen: 'screen-stroop-junior',   prefix: 'sj',  domain: 'flexibility',      desc: 'سرکوب پاسخ خودکار و تغییر سریع قوانین',       needsText: false },
    stroop_senior:   { name: 'رنگ یا کلمه؟',     icon: 'palette',   screen: 'screen-stroop-senior',   prefix: 'ss',  domain: 'attention',        desc: 'تمرکز روی محرک هدف و نادیده گرفتن حواس‌پرتی',   needsText: true  },
    numhunt_junior:  { name: 'شکار حیوانات',     icon: 'paw-print', screen: 'screen-numhunt-junior',  prefix: 'nj',  domain: 'working_memory',   desc: 'به خاطر سپردن موقعیت مکانی تصاویر',            needsText: false },
    numhunt_senior:  { name: 'شکارچی اعداد',     icon: 'hash',      screen: 'screen-numhunt-senior',  prefix: 'ns',  domain: 'working_memory',   desc: 'به خاطر سپردن موقعیت مکانی اعداد',             needsText: true  },
    wordhunt_junior: { name: 'شکار میوه‌ها',      icon: 'apple',     screen: 'screen-wordhunt-junior', prefix: 'wj',  domain: 'processing_speed', desc: 'پردازش تصاویر (رکورد بر اساس زمان)',           needsText: false, timeBased: true },
    wordhunt_senior: { name: 'شکارچی کلمات',     icon: 'file-text', screen: 'screen-wordhunt-senior', prefix: 'ws',  domain: 'processing_speed', desc: 'اسکن کلمات (رکورد بر اساس زمان)',               needsText: true,  timeBased: true },
    shapehunt:       { name: 'شکل‌های مخفی',     icon: 'search',    screen: 'screen-shapehunt',       prefix: 'sh',  domain: 'attention',        desc: 'جستجوی دیداری برای یافتن ویژگی‌های خاص',        needsText: false },
    memory:          { name: 'حافظه فوق‌العاده', icon: 'brain',     screen: 'screen-memory',          prefix: 'me',  domain: 'working_memory',   desc: 'نگهداری همزمان اطلاعات دیداری و شنیداری',       needsText: true  },
    symboldiff:      { name: 'تفاوت نمادها',     icon: 'eye',       screen: 'screen-symboldiff',      prefix: 'sd',  domain: 'attention',        desc: 'مقایسه دقیق و اسکن دیداری جدول‌ها',             needsText: false },
    scattermem:      { name: 'چی کجا بود؟',      icon: 'map',       screen: 'screen-scattermem',      prefix: 'sc',  domain: 'working_memory',   desc: 'یادآوری مکان و ویژگی‌های اشیاء پراکنده',        needsText: true  },
    riverranger:     { name: 'رودخانه',          icon: 'waves',     screen: 'screen-riverranger',     prefix: 'rr',  domain: 'processing_speed', desc: 'واکنش سریع و حافظه کاری با حیوانات',            needsText: false },
    speedmatch:      { name: 'تطابق سرعت',       icon: 'activity',  screen: 'screen-speedmatch',      prefix: 'sm',  domain: 'processing_speed', desc: 'سرعت پردازش با تطابق اشکال',                    needsText: false },
    suitcase:        { name: 'چمدان سفر',        icon: 'briefcase', screen: 'screen-suitcase',        prefix: 'scs', domain: 'problem_solving',  desc: 'تجسم فضایی و حل مسئله',                          needsText: false }
};

const GAME_CONFIGS = {
    stroop_junior: {
        1: { rounds: 16, points: 10, timePerRound: 4500, threshold: 100, maxWrong: 5, ruleSwitching: false, sameRuleRatio: 0   },
        2: { rounds: 20, points: 10, timePerRound: 4000, threshold: 130, maxWrong: 4, ruleSwitching: false, sameRuleRatio: 0   },
        3: { rounds: 24, points: 10, timePerRound: 3500, threshold: 170, maxWrong: 3, ruleSwitching: false, sameRuleRatio: 0   },
        4: { rounds: 28, points: 10, timePerRound: 4200, threshold: 200, maxWrong: 3, ruleSwitching: true,  sameRuleRatio: 0.3 },
        5: { rounds: 28, points: 10, timePerRound: 3800, threshold: 200, maxWrong: 3, ruleSwitching: true,  sameRuleRatio: 0.5 },
        6: { rounds: 32, points: 10, timePerRound: 3200, threshold: 240, maxWrong: 2, ruleSwitching: true,  sameRuleRatio: 0.5 }
    },
    stroop_senior: {
        1: { rounds: 16, points: 10, colors: 3, timePerRound: 4000, threshold: 100, maxWrong: 5, congruentRatio: 0.40, taskSwitching: false },
        2: { rounds: 20, points: 10, colors: 4, timePerRound: 3500, threshold: 140, maxWrong: 4, congruentRatio: 0.30, taskSwitching: false },
        3: { rounds: 24, points: 10, colors: 4, timePerRound: 3200, threshold: 180, maxWrong: 3, congruentRatio: 0.25, taskSwitching: false },
        4: { rounds: 28, points: 10, colors: 5, timePerRound: 3000, threshold: 210, maxWrong: 3, congruentRatio: 0.20, taskSwitching: false },
        5: { rounds: 32, points: 10, colors: 6, timePerRound: 2500, threshold: 260, maxWrong: 3, congruentRatio: 0.20, taskSwitching: false },
        6: { rounds: 36, points: 10, colors: 6, timePerRound: 2800, threshold: 290, maxWrong: 2, congruentRatio: 0.15, taskSwitching: true  }
    },
    numhunt_junior: {
        1: { items: 16, targetCount: 3, timeSec: 15, pointsPerHit: 5, threshold: 10, maxWrong: 4 },
        2: { items: 20, targetCount: 4, timeSec: 13, pointsPerHit: 5, threshold: 15, maxWrong: 4 },
        3: { items: 24, targetCount: 5, timeSec: 12, pointsPerHit: 5, threshold: 20, maxWrong: 3 },
        4: { items: 28, targetCount: 6, timeSec: 10, pointsPerHit: 5, threshold: 25, maxWrong: 3 },
        5: { items: 32, targetCount: 7, timeSec: 10, pointsPerHit: 6, threshold: 30, maxWrong: 3 },
        6: { items: 36, targetCount: 8, timeSec: 8,  pointsPerHit: 6, threshold: 35, maxWrong: 2, backwardCorsi: true }
    },
    numhunt_senior: {
        1: { target: 4,  timeSec: 20, pointsPerHit: 5, penalty: 2, totalItems: 16, targetCount: 4,  threshold: 15, maxWrong: 5 },
        2: { target: 5,  timeSec: 18, pointsPerHit: 5, penalty: 2, totalItems: 20, targetCount: 5,  threshold: 20, maxWrong: 4 },
        3: { target: 7,  timeSec: 16, pointsPerHit: 5, penalty: 3, totalItems: 24, targetCount: 6,  threshold: 25, maxWrong: 3 },
        4: { target: 17, timeSec: 15, pointsPerHit: 5, penalty: 3, totalItems: 32, targetCount: 8,  threshold: 30, maxWrong: 2 },
        5: { target: 27, timeSec: 15, pointsPerHit: 6, penalty: 3, totalItems: 36, targetCount: 9,  threshold: 35, maxWrong: 2 },
        6: { target: 34, timeSec: 12, pointsPerHit: 6, penalty: 4, totalItems: 42, targetCount: 10, threshold: 40, maxWrong: 2, backwardCorsi: true }
    },
    wordhunt_junior: {
        1: { targetTimeSec: 20, maxTimeSec: 45, points: 50,  gridSize: 16, threshold: 50,  type: 'fruit',            maxWrong: 5 },
        2: { targetTimeSec: 18, maxTimeSec: 40, points: 60,  gridSize: 20, threshold: 60,  type: 'animal',           maxWrong: 5 },
        3: { targetTimeSec: 15, maxTimeSec: 35, points: 75,  gridSize: 24, threshold: 75,  type: 'redfruit',         maxWrong: 4 },
        4: { targetTimeSec: 13, maxTimeSec: 30, points: 90,  gridSize: 28, threshold: 90,  type: 'redfruit_similar', maxWrong: 3 },
        5: { targetTimeSec: 12, maxTimeSec: 28, points: 100, gridSize: 30, threshold: 100, type: 'redfruit_similar', maxWrong: 3 },
        6: { targetTimeSec: 10, maxTimeSec: 25, points: 110, gridSize: 32, threshold: 110, type: 'redfruit_similar', maxWrong: 2 }
    },
    wordhunt_senior: {
        1: { targetTimeSec: 25, maxTimeSec: 55, points: 60,  gridSize: 16, threshold: 60,  type: 'animal',         maxWrong: 5 },
        2: { targetTimeSec: 22, maxTimeSec: 50, points: 75,  gridSize: 20, threshold: 75,  type: 'letter',         maxWrong: 4 },
        3: { targetTimeSec: 18, maxTimeSec: 45, points: 90,  gridSize: 24, threshold: 90,  type: 'dual',           maxWrong: 3 },
        4: { targetTimeSec: 16, maxTimeSec: 40, points: 105, gridSize: 28, threshold: 105, type: 'similar_letter', maxWrong: 2 },
        5: { targetTimeSec: 14, maxTimeSec: 35, points: 115, gridSize: 32, threshold: 115, type: 'similar_letter', maxWrong: 2 },
        6: { targetTimeSec: 12, maxTimeSec: 30, points: 125, gridSize: 36, threshold: 125, type: 'similar_letter', maxWrong: 2 }
    },
    shapehunt: {
        1: { timeSec: 25, pointsPerHit: 10, threshold: 20, maxWrong: 5, searchType: 'feature',
            target: { type: 'circle', color: '#e74c3c' },
            distractors: [
                { type: 'square', color: '#3498db' },
                { type: 'triangle', color: '#27ae60' },
                { type: 'square', color: '#e67e22' }
            ], totalItems: 20, targetCount: 2 },
        2: { timeSec: 22, pointsPerHit: 10, threshold: 30, maxWrong: 4, searchType: 'feature',
            target: { type: 'triangle', color: '#27ae60' },
            distractors: [
                { type: 'circle', color: '#e67e22' },
                { type: 'square', color: '#3498db' },
                { type: 'circle', color: '#8e44ad' }
            ], totalItems: 24, targetCount: 3 },
        3: { timeSec: 20, pointsPerHit: 10, threshold: 20, maxWrong: 3, searchType: 'conjunction',
            target: { type: 'square', color: '#9b59b6', hasDot: true },
            distractors: [
                { type: 'square', color: '#9b59b6', hasDot: false },
                { type: 'circle', color: '#9b59b6', hasDot: true },
                { type: 'square', color: '#e67e22', hasDot: true }
            ], totalItems: 30, targetCount: 3 },
        4: { timeSec: 18, pointsPerHit: 10, threshold: 30, maxWrong: 3, searchType: 'conjunction',
            target: { type: 'circle', color: '#f39c12', hasDot: true },
            distractors: [
                { type: 'circle', color: '#f39c12', hasDot: false },
                { type: 'square', color: '#f39c12', hasDot: true },
                { type: 'triangle', color: '#f39c12', hasDot: true },
                { type: 'circle', color: '#e74c3c', hasDot: true }
            ], totalItems: 36, targetCount: 4 },
        5: { timeSec: 15, pointsPerHit: 12, threshold: 40, maxWrong: 2, searchType: 'conjunction',
            target: { type: 'triangle', color: '#2980b9', hasDot: true },
            distractors: [
                { type: 'triangle', color: '#2980b9', hasDot: false },
                { type: 'circle', color: '#2980b9', hasDot: true },
                { type: 'square', color: '#2980b9', hasDot: true },
                { type: 'triangle', color: '#27ae60', hasDot: true },
                { type: 'triangle', color: '#8e44ad', hasDot: true }
            ], totalItems: 48, targetCount: 5 },
        6: { timeSec: 12, pointsPerHit: 12, threshold: 50, maxWrong: 2, searchType: 'conjunction',
            target: { type: 'circle', color: '#c0392b', hasDot: true },
            distractors: [
                { type: 'circle', color: '#c0392b', hasDot: false },
                { type: 'square', color: '#c0392b', hasDot: true },
                { type: 'triangle', color: '#c0392b', hasDot: true },
                { type: 'circle', color: '#e74c3c', hasDot: true },
                { type: 'circle', color: '#922b21', hasDot: true }
            ], totalItems: 60, targetCount: 6 }
    },
    memory: {
        1: { visCount: 3, numDigits: 4, showMs: 3500, points: 30, threshold: 25, maxWrong: 3 },
        2: { visCount: 4, numDigits: 5, showMs: 3000, points: 40, threshold: 35, maxWrong: 3 },
        3: { visCount: 5, numDigits: 6, showMs: 2500, points: 50, threshold: 45, maxWrong: 2 },
        4: { visCount: 6, numDigits: 7, showMs: 2200, points: 60, threshold: 55, maxWrong: 2 },
        5: { visCount: 7, numDigits: 8, showMs: 2000, points: 70, threshold: 65, maxWrong: 2, backwardRecall: true },
        6: { visCount: 8, numDigits: 9, showMs: 1800, points: 80, threshold: 75, maxWrong: 2, backwardRecall: true }
    },
    symboldiff: {
        1: { timeSec: 30, cols: 4, items: 16, diffs: 2, points: 15, threshold: 25,  maxWrong: 3, showRef: true },
        2: { timeSec: 25, cols: 5, items: 20, diffs: 3, points: 20, threshold: 50,  maxWrong: 3, showRef: true },
        3: { timeSec: 20, cols: 6, items: 24, diffs: 4, points: 25, threshold: 80,  maxWrong: 2, showRef: true },
        4: { timeSec: 18, cols: 6, items: 30, diffs: 5, points: 25, threshold: 100, maxWrong: 2, showRef: true },
        5: { timeSec: 20, cols: 6, items: 30, diffs: 5, points: 30, threshold: 120, maxWrong: 2, showRef: false, hideRefAfterMs: 2500 },
        6: { timeSec: 18, cols: 7, items: 35, diffs: 6, points: 35, threshold: 140, maxWrong: 2, showRef: false, hideRefAfterMs: 2000 }
    },
    scattermem: {
        1: { itemsCount: 8,  showMs: 5500, questions: 1, points: 20, threshold: 15, maxWrong: 2 },
        2: { itemsCount: 9,  showMs: 5000, questions: 2, points: 30, threshold: 25, maxWrong: 2 },
        3: { itemsCount: 12, showMs: 4500, questions: 3, points: 45, threshold: 35, maxWrong: 2 },
        4: { itemsCount: 14, showMs: 4000, questions: 4, points: 60, threshold: 45, maxWrong: 1 },
        5: { itemsCount: 16, showMs: 3500, questions: 4, points: 70, threshold: 55, maxWrong: 1 },
        6: { itemsCount: 18, showMs: 3000, questions: 5, points: 80, threshold: 65, maxWrong: 1 }
    },
    riverranger: {
        1: { durationSec: 45, spawnDelayMs: 2000, swimSpeedSec: 3.5, threshold: 15, maxWrong: 5, rule: '1back' },
        2: { durationSec: 45, spawnDelayMs: 1800, swimSpeedSec: 3.0, threshold: 20, maxWrong: 4, rule: '1back' },
        3: { durationSec: 50, spawnDelayMs: 2200, swimSpeedSec: 3.5, threshold: 25, maxWrong: 3, rule: '2back' },
        4: { durationSec: 50, spawnDelayMs: 2000, swimSpeedSec: 3.0, threshold: 30, maxWrong: 2, rule: '2back' },
        5: { durationSec: 55, spawnDelayMs: 2000, swimSpeedSec: 3.5, threshold: 35, maxWrong: 2, rule: '3back', lure: true },
        6: { durationSec: 55, spawnDelayMs: 1800, swimSpeedSec: 3.0, threshold: 40, maxWrong: 2, rule: '3back', lure: true }
    },
    speedmatch: {
        1: { itemsCount: 20, timePerItem: 2000, threshold: 10, maxWrong: 4, colors: 3, shapes: 3, rule: '1back' },
        2: { itemsCount: 24, timePerItem: 1800, threshold: 15, maxWrong: 4, colors: 4, shapes: 4, rule: '1back' },
        3: { itemsCount: 28, timePerItem: 2000, threshold: 20, maxWrong: 3, colors: 4, shapes: 5, rule: '2back' },
        4: { itemsCount: 30, timePerItem: 1800, threshold: 25, maxWrong: 3, colors: 5, shapes: 6, rule: '2back' },
        5: { itemsCount: 32, timePerItem: 2000, threshold: 30, maxWrong: 3, colors: 5, shapes: 6, rule: '3back', lure: true },
        6: { itemsCount: 36, timePerItem: 1800, threshold: 35, maxWrong: 3, colors: 6, shapes: 6, rule: '3back', lure: true }
    },
    suitcase: {
        1: { cols: 4, rows: 4, maxEmpty: 6, rounds: 5,  timeLimit: 10, threshold: 20, maxWrong: 4, dir: 'h' },
        2: { cols: 4, rows: 4, maxEmpty: 4, rounds: 6,  timeLimit: 8,  threshold: 30, maxWrong: 3, dir: 'h' },
        3: { cols: 4, rows: 4, maxEmpty: 3, rounds: 7,  timeLimit: 6,  threshold: 40, maxWrong: 3, dir: 'random' },
        4: { cols: 6, rows: 4, maxEmpty: 4, rounds: 8,  timeLimit: 5,  threshold: 50, maxWrong: 2, dir: 'random' },
        5: { cols: 6, rows: 4, maxEmpty: 3, rounds: 8,  timeLimit: 4,  threshold: 60, maxWrong: 2, dir: 'random', doubleFold: true },
        6: { cols: 6, rows: 6, maxEmpty: 4, rounds: 10, timeLimit: 3,  threshold: 70, maxWrong: 2, dir: 'random', doubleFold: true }
    }
};

const LEVEL_MEDALS = { 1: '🥉', 2: '🥈', 3: '🥇', 4: '💎', 5: '👑', 6: '🏆' };

const BADGE_NAMES = {
    1: 'آشنایی و اتمام سطح پایه',
    2: 'تسلط در سطح میانی',
    3: 'دقت بالا در شرایط تداخل',
    4: 'استادی و پایداری عملکرد',
    5: 'تسلط پیشرفته',
    6: 'استاد کامل'
};

const GAME_STARTERS = {};
const GAME_PAUSE_HOOKS = {};
const GAME_RESUME_HOOKS = {};
const GAME_CLEANUP_HOOKS = {};
const GAME_HINT_RESUME_HOOKS = {};
const DDA_ENABLED_GAMES = new Set([
    'stroop_junior', 'stroop_senior',
    'shapehunt', 'speedmatch', 'suitcase',
    'riverranger', 'numhunt_junior', 'numhunt_senior',
    'memory', 'scattermem',
    'symboldiff', 'wordhunt_junior', 'wordhunt_senior'
]);

// =====================================================
// AGE-BASED LEVEL SYSTEM
// =====================================================
const AGE_LEVEL_CONFIG = {
    child: { maxLevel: 4, label: 'کودک' },
    teen:  { maxLevel: 5, label: 'نوجوان' },
    adult: { maxLevel: 6, label: 'بزرگسال' }
};

function getMaxLevelForGame(gameKey, ageGroup = 'child') {
    const definedLevels = Object.keys(GAME_CONFIGS[gameKey] || {}).map(Number);
    const maxDefined = definedLevels.length > 0 ? Math.max(...definedLevels) : 4;
    const ageCap = (AGE_LEVEL_CONFIG[ageGroup] && AGE_LEVEL_CONFIG[ageGroup].maxLevel) || 4;
    return Math.min(maxDefined, ageCap);
}

function getTotalBadgeCount(ageGroup = 'child') {
    return GAME_KEYS.reduce((sum, key) => sum + getMaxLevelForGame(key, ageGroup), 0);
}

// =====================================================
// ADAPTIVE DIFFICULTY (DDA) - قواعد تطبیق
// مرجع: Levitt (1971); Kollins et al. (2009)
// =====================================================
const ADAPTIVE_RULES = {
    child: { riseAfter: 3, fallAfter: 3, warmup: 3, cooldown: 3, maxRise: 2, maxFall: 1 },
    teen:  { riseAfter: 3, fallAfter: 3, warmup: 3, cooldown: 3, maxRise: 2, maxFall: 1 },
    adult: { riseAfter: 3, fallAfter: 2, warmup: 3, cooldown: 2, maxRise: 2, maxFall: 1 }
};

function getAdaptiveRules(ageGroup = 'child') {
    return ADAPTIVE_RULES[ageGroup] || ADAPTIVE_RULES.child;
}