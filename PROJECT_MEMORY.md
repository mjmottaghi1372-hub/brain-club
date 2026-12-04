# PROJECT_MEMORY.md — باشگاه نورونی‌ها

> **فایل حافظهٔ پروژه (Context File).**
> هر توسعه‌دهنده یا هوش مصنوعی دیگری که روی این پروژه کار می‌کند، باید ابتدا این فایل را بخواند.
> آخرین به‌روزرسانی: نسخه **۱٫۸٫۴** — ۴۳۴ تست سبز / ۳۲ ناموفق (بدهی تست‌های قدیمی؛ §۸٫۳).
> وضعیت استقرار: `CACHE_NAME = neuron-club-v52`

---

## فهرست

1. [معرفی و هدف](#۱-معرفی-و-هدف-project-overview)
2. [معماری کد](#۲-معماری-کد-architecture)
3. [ساختار پوشه‌ها](#۳-ساختار-پوشه‌ها-و-فایل‌های-کلیدی-file-structure)
4. [افزودن بازی جدید](#۴-نحوهٔ-ساخت-یک-بازی-جدید-how-to-add-a-game)
5. [تست‌ها](#۵-تست‌ها-testing)
6. [فرایند بیلد](#۶-نحوهٔ-بیلد-کردن-build-process)
7. [قواعد طلایی و دام‌ها](#۷-قواعد-طلایی-و-دام‌های-شناخته‌شده)
8. [تاریخچهٔ نسخه‌ها v1.5–v1.8](#۸-تاریخچهٔ-نسخهها-v15--v18)

---

## ۱. معرفی و هدف (Project Overview)

**باشگاه نورونی‌ها** یک **PWA** (Progressive Web App) آموزشی و کاملاً **راست‌به‌چپ (RTL)** به زبان فارسی است که توانایی‌های شناختی را با ۱۳ مینی‌گیم تمرین می‌دهد.

### هدف محصول
تمرین پنج دامنهٔ شناختی در قالب بازی، با پیشرفت تطبیقی (DDA) و پرونده‌های خانوادگی جداگانه روی یک دستگاه.

| دامنه | کلید | بازی‌ها |
|---|---|---|
| حافظهٔ کاری | `working_memory` | شکار حیوانات، شکارچی اعداد، حافظهٔ فوق‌العاده، چی کجا بود؟ |
| توجه | `attention` | رنگ یا کلمه؟، شکل‌های مخفی، تفاوت نمادها |
| سرعت پردازش | `processing_speed` | شکار میوه‌ها، شکارچی کلمات، رودخانه، تطابق سرعت |
| انعطاف ذهنی | `flexibility` | روز و شب |
| حل مسئله | `problem_solving` | چمدان سفر |

### پشتهٔ فناوری

| لایه | فنّاوری | توضیح |
|---|---|---|
| زبان | **Vanilla JavaScript (ES2020)** | بدون فریم‌ورک، بدون باندلر خارجی |
| رندر | **DOM + Canvas 2D** | رندر دوگانه (بخش ۲٫۱) |
| استایل | **CSS3** با Custom Properties | توکن‌های طراحی، سه تم، Glassmorphism |
| ذخیره‌سازی | **IndexedDB** (`brainClubDB` v1) | ۱۰۰٪ محلی — بدون بک‌اند، بدون شبکه |
| آفلاین | **Service Worker** + `manifest.json` | کش `neuron-club-v16` |
| بیلد | **terser** + **clean-css** (`build.js`) | اجرای دستی: `npm run build` |
| تست | هارنس خانگی (`test/_harness.js`) | ۴۶۸ تست، اجرا با `node test/run.js` |

### اصول معماری
1. **بدون بک‌اند و بدون شبکه.** هیچ داده‌ای از دستگاه خارج نمی‌شود. تنها منبع خارجی، فونت Google Fonts است که best-effort کش می‌شود.
2. **Static-first.** اولین قاب تصویر از HTML استاتیک ساخته می‌شود؛ هیچ `<script src>` یا `<link rel=stylesheet>`ای در مسیر رندر اولیه وجود ندارد. CSS بحرانی inline است و باندل بعد از اولین `requestAnimationFrame` بارگذاری می‌شود.
3. **منبع واحد حقیقت برای زمان.** فقط `js/core/clock.js` مجاز است تایمر بسازد.
4. **منبع واحد حقیقت برای وضعیت.** فقط `state` سراسری (در `js/core/state.js`) و `gameAdaptive` (DDA).

---

## ۲. معماری کد (Architecture)

### ۲٫۱ الگوی «رندر دوگانه» (Dual Renderer)

معماری از نسخهٔ ۱٫۲ امکان رندر روی Canvas را در کنار DOM اضافه کرده است. یک بازی با پرچم `useCanvas: true` اعلام می‌کند که می‌خواهد روی بوم رسم شود.

| بازی | کلید | رندر |
|---|---|---|
| رودخانه | `riverranger` | **Canvas 2D** ✅ (تنها بازی بومی بوم) |
| روز و شب | `stroop_junior` | DOM |
| رنگ یا کلمه؟ | `stroop_senior` | DOM |
| شکار حیوانات | `numhunt_junior` | DOM |
| شکارچی اعداد | `numhunt_senior` | DOM |
| شکار میوه‌ها | `wordhunt_junior` | DOM |
| شکارچی کلمات | `wordhunt_senior` | DOM |
| شکل‌های مخفی | `shapehunt` | DOM (گرید متراکم) |
| حافظهٔ فوق‌العاده | `memory` | DOM |
| تفاوت نمادها | `symboldiff` | DOM |
| چی کجا بود؟ | `scattermem` | DOM |
| تطابق سرعت | `speedmatch` | DOM |
| چمدان سفر | `suitcase` | DOM |

**قرارداد Canvas** — یک بازی بومی بوم سه چیز اضافه می‌دهد:

```js
const game = {
  key,
  useCanvas: true,              // فعال‌سازی رندر بوم
  canvasHost: prefix + '-area', // id المان میزبان (string یا (cfg,ctx)=>string)
  renderCanvas(frame, info, ctx) {
    // frame = { dt, elapsed }
    // info  = { round, cfg, state, level }
    // ctx.renderer = CanvasRenderer  (width, height, circle, rect, line, text, emoji, gradient)
  },
  onCanvasResize(size) { /* اختیاری */ }
};
```

`CanvasRenderer` (`js/core/canvas-renderer.js`) یک حلقهٔ `requestAnimationFrame` با `deltaTime` دارد، با `ResizeObserver` اندازه را می‌فهمد و با `pauseSource` با `clock` هم‌گام می‌شود. متدهای ترسیمی: `circle`, `rect`, `line`, `text`, `emoji`, `gradient`, `radialGradient`, `clear`.

> **نکتهٔ مهم:** `radialGradient` امضای هفت‌پارامتری دارد: `(x0, y0, r0, x1, y1, r1, stops)`.

**انتخاب رندر برای بازی جدید:** اگر بازی نیاز به فیزیک، حرکت پیوسته، یا نرخ فریم بالا دارد → Canvas. اگر تعاملی و مبتنی بر کلیک/کارت است → DOM (ساده‌تر و برای تست آسان‌تر).

---

### ۲٫۲ `GameController` — قلب چرخهٔ حیات بازی

فایل: `js/core/game-controller.js` — یک IIFE که `globalThis.GameController` را می‌سازد.

```js
const GameController = {
  create,    // createController(deps) → نمونهٔ کنترلر
  register,  // register(game) → ثبت تعریف بازی در رجیستری
  get,       // get(key) → تعریف بازی ثبت‌شده (نه نشست!)
  has,       // has(key)
  keys,      // keys()
  start,     // startGameWith(key, opts) → کنترلر فعال را برمی‌گرداند
  _registry  // Map داخلی (فقط برای دیباگ)
};
```

#### قرارداد بازی — چهار تابع خالص

| تابع | اجباری؟ | امضا | وظیفه |
|---|---|---|---|
| `buildRound(cfg, ctx)` | ✅ | `(cfg, { level }) → round` | ساخت دادهٔ خالصِ یک دور (بدون DOM) |
| `renderRound(round, ctx)` | ✅ | `(round, ctx) → void` | رسم دور در DOM (یا آماده‌سازی بوم) |
| `validateRound(round, answer, cfg)` | ✅ | `(round, answer, cfg) → { correct, score? }` | اعتبارسنجی پاسخ |
| `isRoundComplete(round, result, ctx)` | ❌ | `(round, result, ctx) → bool` | پیش‌فرض `true`؛ اگر `false` باشد همان دور ادامه می‌یابد |

**هوک‌های اختیاری:** `onTimeout()`, `cleanup()`, `hintRestartsRound: bool`, `renderCanvas()`, `onCanvasResize()`, `onPause()`.

#### چرخهٔ حیات

```
create({game, deps}) → start()
      ↓
  buildRound()  ──→ renderRound()
      ↓                 ↓
  [منتظر پاسخ] ←── تایمر دور (clock)
      ↓
  submit(answer) / reportTrial(correct)
      ↓
  validateRound() → score → deps.onScore()
      ↓
  dda.report(correct)  ──→ تغییر سطح؟ → ui.badge() + toast
      ↓
  isRoundComplete() ──true──→ nextRound() ─┬─ دور بعد
                     └─false─────────────┘
      ↓ (آخرین دور)
  end(passed) → deps.finish(result) → screen-result
```

#### تزریق وابستگی (DI)

کنترلر مستقیماً به `state`/`clock`/DOM وابسته نیست؛ همه از طریق `deps` تزریق می‌شوند (`clock`, `dda`, `ui`, `sound`, `recordSession`, `rounds`, `onScore`, `finish`, `noteAnswer`). همین باعث می‌شود در هارنس تست با stub قابل اجرا باشد.

#### دسترسی عمومی به نشست
`GameController.get(key)` **تعریف بازی** را برمی‌گرداند. برای دسترسی به نشست فعال، بازی‌ها خودشان یک گلوبال می‌سازند (مثلاً `riverRangerSession`). الگوی استاندارد در انتهای هر فایل بازی:

```js
const ctl = GameController.create({ game, deps: {...} });
session.ctl = ctl;
window.riverRangerSession = session;   // برای تست/CDP
```

---

### ۲٫۳ `clock.js` — تنها مالک زمان

فایل: `js/core/clock.js`. **هیچ‌جای پروژه نباید `setTimeout`/`setInterval` خام برای تایمر بازی استفاده کند.**

```js
clock.after(fn, ms)        // تایمر یک‌باره → id
clock.cancel(id)
clock.every(fn, ms)        // تایمر تکرارشونده → id
clock.cancelEvery(id)
clock.bar(elId, ms, color) // نوار زمان متحرک روی یک المان
clock.staticBar(elId, color)
clock.clearBar(elId) / clock.clearAllBars()
clock.pause() / clock.resume() / clock.isPaused()
clock.clearAll()           // پاک‌سازی کامل (خروج از صفحه)
clock.countdown(onTick, onEnd, ms, tickMs) // → { id, stop(), remaining() }
clock._inject({ now, set, clear, every, clearEvery }) // فقط تست
clock._sizes               // { timeouts, intervals, bars }
```

`pause()` زمان باقی‌ماندهٔ همهٔ تایمرها را حفظ می‌کند و `resume()` آن‌ها را از همان‌جا ادامه می‌دهد.

> ⚠️ **دام:** تایمرهای UI که با `clock.after` ساخته می‌شوند در حالت pause **هرگز اجرا نمی‌شوند**. برای پیام‌های موقت UI از `setTimeout` مستقل استفاده کنید (به بخش ۷ نگاه کنید).

---

### ۲٫۴ `state.js` و `storage.js` — ساختار داده

**ذخیره‌سازی:** IndexedDB
- `DB_NAME = 'brainClubDB'`, `DB_VERSION = 1`, `STORE_NAME = 'appState'`
- کلید رکورد اصلی: `'main'` → شیء `appDB`

```js
appDB = {
  profiles: { [roleId]: state },
  activeProfileId,
  isFirstRun,
  familyName
}
```

**ساختار یک پروفایل** (`createDefaultState` در `storage.js`، `dataVersion: 4`):

```js
{
  profileId, profileName, avatar, ageGroup,   // child | teen | adult
  version: 3, dataVersion: 4,
  totalScore, dailyScore, dailyScoreDate,
  streak, lastPlayDate,
  readFreeMode,                               // حالت کودک
  dailyPlaySeconds, dailyPlayDate,
  age,                                        // سن دقیق (v1.4.1)
  userGoal,                                   // دامنهٔ هدف انتخاب‌شده (v1.4.1)
  soundEnabled,
  games: {                                    // برای هر ۱۳ کلید
    [key]: {
      level: 1, best: 0, bestTime: null,
      badges: { 1..6: false },
      tutorialSeen: { base: false, advanced: false },
      introSeen: false
    }
  },
  gameHistory: [],   // [{ gameKey, score, level, passed, date, ... }]
  sessionLog: [],    // حداکثر ۵۰۰ رکورد (SESSION_LOG_LIMIT)
  aggregates: null,  // کش محاسبه‌شده از sessionLog
  dailyWorkout: { date, games: [], completed: [] },
  cognitiveProfile: { working_memory, attention, processing_speed, flexibility, problem_solving },
  assessmentCompleted, currentAssessmentIndex,
  currentAssessmentQueue, assessmentDomains,
  _savedLevelsForAssessment
}
```

**رکورد `sessionLog`** (هر جلسهٔ بازی): `{ gameKey, score, correct, rounds, activeMs, meanRtMs, level, peakLevel, passed, at }`

**مهاجرت:** `migrateFromLocalStorage()` دادهٔ نسخه‌های قدیمی (`brainTotalScore`, `brainLevels_v2`, `brainBestScores_v2`, `brainBadges`) را به پروفایل «فرزند اول» منتقل می‌کند.

---

### ۲٫۵ سیستم DDA — تنظیم پویای دشواری

**قواعد** (`ADAPTIVE_RULES` در `js/core/config.js`):

| گروه سنی | `riseAfter` | `fallAfter` | `warmup` | `cooldown` | `maxRise` | `maxFall` |
|---|---|---|---|---|---|---|
| کودک | ۳ | ۳ | ۳ | ۳ | ۲ | ۱ |
| نوجوان | ۳ | ۳ | ۳ | ۳ | ۲ | ۱ |
| بزرگسال | ۳ | ۲ | ۳ | ۲ | ۲ | ۱ |

**سقف سطح بر اساس سن** (`AGE_LEVEL_CONFIG`): کودک **۴** · نوجوان **۵** · بزرگسال **۶**. سقف نهایی هر بازی = `min(levels defined in GAME_CONFIGS, ageCap)`.

**بازی‌های تحت DDA** (`DDA_ENABLED_GAMES`): `stroop_junior`, `stroop_senior`, `shapehunt`, `speedmatch`, `suitcase`, `riverranger`, `numhunt_junior`, `numhunt_senior`, `memory`, `scattermem`. (بقیه فقط سطح ثابت ذخیره‌شده دارند.)

#### چرخهٔ DDA

```js
initAdaptiveState(gameKey, totalRounds)
  // baseLevel = currentLevel = peakLevel = سطح قفل‌شدهٔ کاربر
  // maxLevel = min(ageMax, unlockedLevel + maxRise)
  // minLevel = 1

reportAdaptiveTrial(correct)   // بعد از هر پاسخ
  // → { changed, direction: 'up'|'down', newLevel }

finalizeAdaptiveSession(passed) // پایان جلسه
  // اگر passed: setLevel(min(ageMax, unlocked + 1))   ← فقط یک گام!
  // → { peakLevel, baseLevel, unlockedLevel, unlocked }

resetAdaptive()                // پاک‌سازی
```

**قواعد داخلی `reportAdaptiveTrial`:**
1. تا `trialIndex <= warmup` هیچ streak ساخته نمی‌شود.
2. **Rise:** `correctStreak >= riseAfter` **و** `currentLevel < maxLevel` **و** `rises < maxRise` **و** cooldown گذشته.
3. **Fall:** `wrongStreak >= fallAfter` **و** `currentLevel > minLevel` **و** `falls < maxFall` **و** cooldown گذشته.
4. بعد از هر تغییر، `lastChangeAtTrial = trialIndex` و شمارندهٔ `rises`/`falls` یک واحد بالا می‌رود.

> **نکتهٔ حیاتی:** `peakLevel` فقط برای **نمایش در طول بازی** و آمار است. سطح ذخیره‌شدهٔ کاربر (`state.games[key].level`) هرگز بیش از **یک گام** در هر جلسه بالا نمی‌رود. این باگ تاریخی «پرش از سطح ۱ به ۳» در v1.4.0 رفع شد.

**ضریب امتیاز:** `getAdaptiveScoreMultiplier()` بر اساس سطح لحظه‌ای، امتیاز را تعدیل می‌کند.


---

### ۲٫۶ جریان شروع (Onboarding) و هدف‌گذاری — v1.4.1

```
انتخاب پروفایل
   ↓  (سن دقیق وارد می‌شود)
createDefaultState(id, name, avatar, ageNum)   →  ageGroup خودکار
   ↓  startAssessment()
ارزیابی اولیه (۵ دامنه × ۱ بازی)
   ↓  showAssessmentResult()
screen-assessment-result  →  دکمهٔ «ادامه → انتخاب هدف»
   ↓  goToGoalSetting()
screen-goal-setting  (۵ کارت دامنه، جملات طنز به تفکیک سن)
   ↓  chooseGoal(domainKey)
state.userGoal = domainKey  →  goToMenu()
```

**تعیین گروه سنی از سن** (`ageGroupFromAge` در `js/core/storage.js`):

| سن | گروه |
|---|---|
| کمتر از ۱۲ | `child` |
| ۱۲ تا ۱۸ | `teen` |
| بیشتر از ۱۸ | `adult` |

**`GOAL_MESSAGES`** در `js/core/config.js`: برای هر یک از ۵ دامنه دو جمله (`adult` / `child`). نوجوان از جملهٔ بزرگسال استفاده می‌کند (`getGoalMessage(domainKey, ageGroup)`).

**نشانگر هدف** (`#dash-goal` در هدر داشبورد، `renderGoalChip()`): اگر `state.userGoal` ست باشد پیام هدف + دکمهٔ ویرایش؛ در غیر این صورت دعوت «انتخاب» — تا کاربر در بن‌بست نماند.

> ⚠️ **کارت ارزیابی از داشبورد حذف شده است.** `startAssessment()` فقط از مسیر ثبت پروفایل صدا زده می‌شود، نه از منو.

---

### ۲٫۷ موتور ارزیابی (Assessment Engine) — v1.4.2

ارزیابی علمی **کاملاً جدا** از چرخهٔ تمرین است. بازی‌های ارزیابی در `GAME_KEYS` نیستند،
از `GameController` عبور نمی‌کنند و دادهٔ خام تولید می‌کنند نه امتیاز.

| | GameController (تمرین) | AssessmentEngine (ارزیابی) |
|---|---|---|
| DDA | ✅ | ❌ ثابت |
| جان / hearts | ✅ | ❌ |
| آستانه / سطح | ✅ | ❌ |
| امتیاز | ✅ | ❌ (فقط دادهٔ خام) |
| قرارداد بازی | ۴ تابع | ۲ تابع + ثبت دستی |
| خروجی | امتیاز + سطح | `rawTrials[]` + `scores{}` |

#### قرارداد بازیِ ارزیابی

```js
const game = {
  key, domain, name,
  practiceRounds: 3,        // تعداد کوشش تمرینی (ثبت نمی‌شود)
  testRounds: 12,           // تعداد کوشش آزمون
  instructionsHtml(),       // متن کامل قوانین (HTML فارسی)
  buildRound(cfg, engine),  // دادهٔ خالص دور
  renderRound(round, engine),
  cleanup()                 // لغو تایمرها
};
AssessmentEngine.register(game);
```

موتور سه متد عمومی دارد: `buildRound` · `renderRound` · `recordTrial(rtMs, correct, errorType, extra)`.

#### فازها

```
start() → instructions
  ↓ «شروع تمرین»
beginPractice() → practice  (practiceRounds کوشش)
  ↓ خودکار
phase = ready  →  «شروع آزمون»
beginTest() → test  (testRounds کوشش)
  ↓ خودکار
end() → done  →  computeScores() → recordAssessmentScore() → onEnd
```

#### Practice Round — چرا و چگونه

کوشش‌های تمرینی برای آشنایی با مکانیک‌اند و **نباید** در تحلیل علمی بیایند.
فیلتر در دو لایه اعمال می‌شود (دفاع دوگانه):

1. در `emitTrial` موتور: اگر `isPractice` باشد، `recordAssessmentTrial` صدا زده نمی‌شود.
2. در `recordAssessmentTrial` (state.js): اگر `trial.isPractice` باشد، بی‌درنگ `null` برمی‌گردد.

| بازی | تمرین | آزمون | سن | دامنه |
|---|---|---|---|---|
| Corsi | ۲ | ۸ | کودک | حافظهٔ کاری |
| Day-Night Stroop | ۳ | ۱۲ | کودک | توجه |
| SRT | ۳ | ۱۲ | بزرگسال | سرعت پردازش |
| N-Back (2-back) | **۶** | **۲۴** | بزرگسال | حافظهٔ کاری |

#### ثبت RT

`deps.now()` پیش‌فرض `performance.now()` است و در تست تزریق می‌شود.
بازی با `engine.markStimulusOnset()` لحظهٔ نمایش محرک را ثبت می‌کند و RT = 
`engine.now() - engine.stimulusOnsetAt` است. مقدار با `Math.round(rt * 100) / 100` ذخیره می‌شود (دقت ۰٫۰۱ms).

> ⏱ **N-Back با SOA کار می‌کند، نه پاسخ‌محور.** پاسخ کاربر در `pending` بافر می‌شود و در **پایان SOA** یک‌بار 
> `recordTrial` صدا زده می‌شود. به همین دلیل موتور نیازی به تغییر نداشت.

#### ذخیره‌سازی

```js
state.assessmentData = {
  rawTrials: [ { gameKey, phase, trial, isPractice:false,
                 rtMs, correct, errorType, ts, ...محرک } ],
  scores: {
    srt:              { srt_median_rt, srt_mean_rt, srt_sd_rt, srt_lapse_count, ... },
    corsi:            { corsi_span_max, corsi_span_mean, corsi_correct, corsi_trials },
    "n-back":         { nback_hits, nback_misses, nback_false_alarms, nback_dprime, ... },
    "day-night-stroop": { dn_accuracy, dn_median_rt, dn_timeouts, dn_errors }
  }
};
```

#### سبد و جریان

```js
ASSESSMENT_BATTERY = {
  child: ['corsi', 'day-night-stroop'],
  teen:  ['corsi', 'srt'],
  adult: ['srt', 'n-back']
};
```

جریان: `startAssessment()` → سبد → `startAssessmentGame()` → `runAssessmentSession()` → `finishAssessmentGame()` → `completeAssessmentStep()` → `showAssessmentResult()`.

**Pending:** خروج وسط ارزیابی در `abortAssessment()` وضعیت را `'in_progress'` می‌کند و `currentAssessmentIndex` را حفظ می‌کند؛ `startAssessment()` با تشخیص `resuming` از همان بازی ادامه می‌دهد.

#### بارگذاری تنبل

- `assessment-engine.js` در **باندل** است (کوچک و همیشه لازم).
- چهار بازی از `dist/assessment/*.min.js` در لحظهٔ اجرا لود می‌شوند (loader: `loadAssessmentScript()` در engine.js).
- CSS صفحه‌های ارزیابی در بخش **تنبل** (`dist/extra.min.css`) است و با `loadExtraCss()` بارگذاری می‌شود.

---

## ۳. ساختار پوشه‌ها و فایل‌های کلیدی (File Structure)

```
brain-club/
├── index.html              ← تک‌صفحهٔ اپ: HTML استاتیک + CSS بحرانی inline + بوت‌استرپ
├── sw.js                   ← Service Worker (کش v16)
├── manifest.json           ← متادیتای PWA
├── build.js                ← تنها ابزار بیلد
├── package.json            ← scripts: build / test
├── icon-192.png / icon-512.png
│
├── css/
│   └── style.css           ← تنها فایل منبع استایل (~۹۰KB)
│
├── js/
│   ├── app.js              ← entry: راه‌اندازی، تم، CSS تنبل، تعامل اولیه
│   ├── core/
│   │   ├── config.js       ← GAME_KEYS, GAME_META, GAME_CONFIGS, DOMAINS, AGE_LEVEL_CONFIG,
│   │   │                     ADAPTIVE_RULES, DDA_ENABLED_GAMES
│   │   ├── storage.js      ← IndexedDB، createDefaultState، مهاجرت، export/import
│   │   ├── state.js        ← state سراسری، getLevel/setLevel، DDA (init/report/finalize)
│   │   ├── clock.js        ← مالک زمان (after/every/bar/pause/resume/clearAll)
│   │   ├── canvas-renderer.js ← حلقهٔ rAF + ResizeObserver + API ترسیم
│   │   ├── core.js         ← ابزارهای عمومی: toFa/fromFa، playSound، haptic، announce،
│   │   │                     refreshIcons، applyTheme، showModal/closeModal
│   │   ├── game-controller.js ← چرخهٔ حیات بازی + DDA + تایمر + Toast سطح
│   │   └── engine.js       ← loadGameScript (تنبل)، startGame، endSingleGame، requestReset،
│   │                         captureSession، rebuildAggregates، GAME_FILE_MAP
│   ├── assessment/        ← بازی‌های ارزیابی (تنبل) + موتور
│   │   ├── assessment-engine.js ← در باندل: فازها، RT، نمرات، رجیستری
│   │   ├── corsi.js            ← حافظهٔ کاری فضایی (کودک)
│   │   ├── day-night-stroop.js ← کنترل بازدارنده (کودک)
│   │   ├── simple-rt.js        ← سرعت پردازش (بزرگسال)
│   │   └── n-back.js           ← حافظهٔ کاری ۲-back (بزرگسال)
│   ├── ui/
│   │   ├── navigation.js   ← showScreen، goToMenu، renderProfiles، renderLumosityGrid،
│   │   │                     showStats/showAlbum/showFamilyLeaderboard، startDailyWorkout،
│   │   │                     exportData/importData، attachCardTilt
│   │   ├── icons.js        ← ICON_SVGS (۲۹ آیکون SVG inline)
│   │   ├── avatars.js      ← AVATAR_SVGS (۱۵ آواتار SVG)
│   │   ├── ui-home.js      ← ناوبری دائمی (bottom/sidebar) + داشبورد خانه
│   │   ├── ui-fx.js        ← showToast، ParticleFX، بازخورد لمسی/صوتی
│   │   └── tutorial.js     ← تیوتوریال تعاملی (تنبل)
│   └── games/              ← ۱۰ فایل / ۱۳ کلید بازی
│       ├── stroop.js       ├── numhunt.js      ├── wordhunt.js
│       ├── shapehunt.js    ├── memory.js       ├── symboldiff.js
│       ├── scattermem.js   ├── riverranger.js  ├── speedmatch.js
│       └── suitcase.js
│
├── dist/                   ← ⚠️ فقط خروجی بیلد (نباید ویرایش شود)
│   ├── app.min.js          ← باندل هسته (~۱۴ ماژول)
│   ├── extra.min.css       ← CSS تنبل (صفحات ثانویه و بازی‌ها)
│   ├── tutorial.min.js
│   ├── games/*.min.js      ← ۱۰ مینی‌گیم
│   └── assessment/*.min.js ← ۴ بازی ارزیابی
│
├── lib/
│   └── fonts/Vazirmatn.woff2  ← تنها فونت استفاده‌شده
│
└── test/
    ├── run.js              ← اجرای همه
    ├── _harness.js         ← vm context + DOM/canvas stub
    ├── core/    (۴)  baseline · clock · data · canvas
    ├── engine/  (۴)  controller · engine · hint · cleanup
    ├── games/   (۶)  stroop · river-canvas · wave71…74
    ├── assessment/ (۳) engine · games · battery
    ├── ui/      (۸)  design-system · home-redesign · theme · tutorial
    │                 ui-fixes · ui-nav · ui-polish · onboarding
    └── build/   (۳)  build · static-first · perf121
```

### نقشهٔ فایل‌های کلیدی

| فایل | نقش | اگر تغییر کند… |
|---|---|---|
| `js/core/clock.js` | تنها مالک تایمر | همهٔ بازی‌ها باید تست شوند |
| `js/core/game-controller.js` | چرخهٔ حیات | تست‌های `controller` + همهٔ بازی‌ها |
| `js/core/state.js` | وضعیت + DDA | تست‌های `data` + `controller` |
| `js/core/config.js` | پیکربندی بازی‌ها | تست‌های `data` + `engine` |
| `js/core/engine.js` | بارگذاری تنبل + sessionLog | تست‌های `engine` + `perf121` |
| `js/ui/navigation.js` | همهٔ صفحه‌ها | تست‌های `ui/*` |
| `build.js` | بیلد | `npm run build` اجباری + تست `build` |

### بارگذاری تنبل (Lazy Loading)
- **باندل هسته** (`dist/app.min.js`) بعد از اولین `requestAnimationFrame` بارگذاری می‌شود.
- **بازی‌ها** (`dist/games/*.min.js`) فقط هنگام `startGame(key)`.
- **تیوتوریال** (`dist/tutorial.min.js`) غیرمسدودکننده، هنگام اولین تعامل.
- **CSS تنبل** (`dist/extra.min.css`) هنگام اولین تعامل یا ورود به صفحهٔ ثانویه.

---

## ۴. نحوهٔ ساخت یک بازی جدید (How to add a game)

### گام ۱ — پیکربندی (`js/core/config.js`)

```js
// ۱) کلید را به GAME_KEYS اضافه کنید
const GAME_KEYS = [..., 'mygame'];

// ۲) متادیتا
const GAME_META = {
  mygame: {
    name: 'نام فارسی',
    icon: 'target',                  // باید در js/ui/icons.js موجود باشد
    screen: 'screen-mygame',
    prefix: 'mg',                    // پیشوند همهٔ idهای DOM
    domain: 'attention',
    desc: 'توضیح یک‌خطی',
    needsText: false                 // true = در حالت کودک قفل می‌شود
  }
};

// ۳) سطوح (۱ تا ۶)
const GAME_CONFIGS = {
  mygame: {
    1: { rounds: 12, points: 10, timePerRound: 4000, threshold: 80, maxWrong: 4 },
    2: { ... }, 3: { ... }, 4: { ... }, 5: { ... }, 6: { ... }
  }
};

// ۴) اگر DDA می‌خواهید
DDA_ENABLED_GAMES.add('mygame');
```

### گام ۲ — 페이지ٔ HTML (`index.html`)

```html
<div id="screen-mygame" class="screen">
  <div class="stats">
    <button class="back-btn" onclick="goToMenu()">⬅️</button>
    <span id="mg-level-badge" class="level-badge">سطح ۱</span>
    <span id="mg-score">امتیاز: ۰</span>
  </div>
  <div id="mg-area" class="game-box"></div>
</div>
```
> `prefix` + `-level-badge` و `prefix` + `-score` توسط کنترلر خودکار پر می‌شوند.

### گام ۳ — فایل بازی (`js/games/mygame.js`)

```js
(function () {
  'use strict';
  const key = 'mygame';
  const prefix = GAME_META[key].prefix;

  // نشست (برای تست از بیرون قابل دسترسی)
  let session = { ctl: null };

  const game = {
    key,
    hintRestartsRound: false,   // اختیاری

    buildRound(cfg, ctx) {
      // فقط دادهٔ خالص — بدون لمس DOM
      return { a: 2, b: 3, answer: 5, cfg };
    },

    renderRound(round, ctx) {
      const host = document.getElementById(prefix + '-area');
      host.innerHTML = `<button onclick="myGameAnswer(5)">${toFa(round.a)} + ${toFa(round.b)}</button>`;
      if (typeof clock !== 'undefined') clock.bar(prefix + '-timer-bar', round.cfg.timePerRound || 4000);
    },

    validateRound(round, answer) {
      return { correct: answer === round.answer };
    },

    isRoundComplete(round, result) { return true; },  // اختیاری

    onTimeout() { /* پاک‌سازی المان‌ها */ },
    cleanup()   { /* لغو تایمرها */ }
  };

  const ctl = GameController.create({
    game,
    deps: {
      rounds: () => GAME_CONFIGS[key][getLevel(key)].rounds,
      finish: (res) => endSingleGame(key, 'آفرین!', res.forceFail)
    }
  });
  session.ctl = ctl;
  window.myGameSession = session;

  // نقطهٔ ورود تابع کلیک
  function myGameAnswer(v) { ctl.submit(v); }

  showScreen(GAME_META[key].screen);
  ctl.start();
})();
```

### گام ۴ — ثبت مسیر بارگذاری (`js/core/engine.js`)

```js
const GAME_FILE_MAP = { ..., mygame: 'mygame' };
```

### گام ۵ — بیلد و کش

```bash
npm run build          # dist/games/mygame.min.js ساخته می‌شود
```
سپس `sw.js` را به‌روز کنید:
```js
const CACHE_NAME = 'neuron-club-v17';         // نسخه را بالا ببرید
CORE_ASSETS = [ ..., './dist/games/mygame.min.js' ];
```

### گام ۶ — تست
یک فایل `test/games/mygame.test.js` بسازید و `require('../_harness')` کنید. حداقل موارد:
1. `buildRound` خروجی معتبر و بدون DOM می‌دهد.
2. `validateRound` برای پاسخ درست/غلط.
3. `isRoundComplete`/`onTimeout` رفتار درست دارند.
4. هیچ `setTimeout`/`setInterval` خام در فایل بازی نیست.
5. `CACHE_NAME` و `CORE_ASSETS` به‌روز شده‌اند.

> **چک‌لیست نهایی:** کلید در `GAME_KEYS` + `GAME_META` + `GAME_CONFIGS` + `GAME_FILE_MAP` + صفحهٔ HTML + فایل بازی + `build` + `sw.js` + تست. اگر یکی جا بیفتد، تست `data` یا `engine` خطا می‌دهد.

---

## ۵. تست‌ها (Testing)

```bash
node test/run.js          # یا: npm test
```

**۴۶۸ تست در ۲۹ فایل / ۶ دامنه — همه سبز.**

### هارنس (`test/_harness.js`)
یک `vm` context با stubهای DOM، `canvas.getContext('2d')`، `requestAnimationFrame`، `performance.now`، `IndexedDB` ساده و `localStorage`. توابع صادرشده:

```js
createContext({ ageGroup, extraFiles })  // محیط اجرا با بارگذاری فایل‌های واقعی
run, suite, test, eq, ok, reset, summary, ROOT
```
`extraFiles: ['clock.js']` فایل را از `js/core`, `js/ui`, `js/games` پیدا می‌کند (نیازی به مسیر کامل نیست).

### پوشش هر دامنه

| دامنه | فایل‌ها | چه چیزی را می‌سنجد |
|---|---|---|
| `core/` | baseline · clock · data · canvas | `toFa`, صحت داده، مهاجرت، طول عمر تایمرها، pause/resume، API رندرر بوم |
| `engine/` | controller · engine · hint · cleanup | چرخهٔ حیات کنترلر، DDA، بارگذاری تنبل، راهنما، نشت تایمر، عدم کد مرده |
| `games/` | stroop · river-canvas · wave71…74 | هر بازی: قرارداد فایل، منطق دور، رندر بوم، DDA، سازگاری با کنترلر |
| `ui/` | design-system · home-redesign · theme · tutorial · ui-fixes · ui-nav · ui-polish | توکن‌های طراحی، ۳ تم، داشبورد، ناوبری، Toast/ذرات، تیوتوریال |
| `build/` | build · static-first · perf121 | خروجی `dist/`، تفکیک منبع/خروجی، ترتیب بوت‌استرپ، کش SW، CSS بحرانی |

### قواعد تست
1. **هیچ تستی نباید `setTimeout` واقعی برای انتظار استفاده کند** — از `clock._inject` و `now()` ساختگی استفاده کنید.
2. تست‌ها نباید به شبکه یا IndexedDB واقعی وابسته باشند.
3. اگر رفتار عمداً تغییر کرد، **تست را به‌روز کنید** — تست را حذف نکنید.

---

## ۶. نحوهٔ بیلد کردن (Build Process)

```bash
npm install        # یک‌بار: terser + clean-css
npm run build      # = node build.js
```

### چه می‌کند

1. **پاک‌سازی/ساخت `dist/`** (`dist/games/` هم).
2. **تقسیم CSS** بر اساس سرآیندهای بخش در `css/style.css`:
   - **بحرانی** → مینیفای و **inline** داخل `<style id="app-css">` در `index.html`.
   - **تنبل** (`LAZY_SECTIONS`) → `dist/extra.min.css`.
3. **مینیفای بازی‌ها** → `dist/games/*.min.js`.
4. **مینیفای تیوتوریال** → `dist/tutorial.min.js`.
5. **باندل هسته** بر اساس `BUNDLE_ORDER`:
   ```js
   ['core/config','core/storage','core/state','core/clock','core/canvas-renderer',
    'core/core','core/game-controller','core/engine',
     'assessment/assessment-engine',
    'ui/navigation','ui/icons','ui/avatars','ui/ui-home','ui/ui-fx','app']
   ```
   → `dist/app.min.js` (terser با `mangle: true`).
6. چاپ جدول حجم قبل/بعد.

### قواعد طلایی بیلد

> 🔴 **بعد از هر تغییر در `css/style.css` یا هر فایل `js/**`، حتماً `npm run build` اجرا کنید.**
> `index.html` به `dist/app.min.js` ارجاع می‌دهد؛ بدون بیلد، تغییرات شما دیده نمی‌شوند.

> 🔴 **`dist/` را هرگز دستی ویرایش نکنید.** کاملاً بازتولیدشدنی است.

> 🔴 **`top-level mangle` را فعال نکنید** — توابع در `onclick` های HTML به‌صورت گلوبال صدا زده می‌شوند.

### تفکیک منبع و خروجی

| | منبع (ویرایش کنید) | خروجی (تولیدی) |
|---|---|---|
| CSS | `css/style.css` | `dist/extra.min.css` + inline در `index.html` |
| هسته | `js/core/*.js`, `js/ui/*.js`, `js/app.js` | `dist/app.min.js` |
| بازی‌ها | `js/games/*.js` | `dist/games/*.min.js` |
| تیوتوریال | `js/ui/tutorial.js` | `dist/tutorial.min.js` |

---

## ۷. قواعد طلایی و دام‌های شناخته‌شده

### قواعد

1. **زمان فقط با `clock`.** هیچ `setTimeout`/`setInterval` خام برای منطق بازی.
2. **پس از هر تغییر CSS/JS: `npm run build`.** سپس `node test/run.js`.
3. **هیچ فایل فارسی را با PowerShell/Python Bash بازنویسی نکنید** — انکودینگ خراب می‌شود. از ویرایشگر متنی (UTF-8) یا Node با `fs.readFileSync/writeFileSync(..., 'utf8')` استفاده کنید.
4. **`state.games[key].level` حداکثر `+1` در هر جلسه** بالا می‌رود.
5. **یک نشانگر سطح.** `<prefix>-level-badge` تنها منبع نمایش شمارهٔ سطح است.
6. **`aria-hidden` روی المان فوکوس‌پذیر ممنوع.** وقتی نوار ناوبری پنهان می‌شود از `inert` + `tabindex="-1"` استفاده کنید.
7. **`!important` فقط در موارد ضروری** (تست `cleanup` سقف ۳ مورد را اجازه می‌دهد). به‌جای آن اختصاص‌گر را دوبرابر کنید (`.a.a`).

### دام‌های شناخته‌شده (و راه‌حل)

| # | دام | نشانه | راه‌حل |
|---|---|---|---|
| ۱ | تایمر UI با `clock.after` | پیام Toast پس از pause هرگز محو نمی‌شود | برای UI از `setTimeout` مستقل استفاده کنید + در `pause`/`end` صریحاً پاک کنید |
| ۲ | `peakLevel` به‌جای `+1` ذخیره شود | پرش سطح ۱ → ۳ | `setLevel(min(ageMax, unlocked + 1))` |
| ۳ | `animation-fill-mode: both` روی کارت | افکت tilt کار نمی‌کند (transform قفل می‌شود) | `animation-fill-mode: backwards` |
| ۴ | `innerHTML = ''` در `renderProfiles` | پرش تصویر هنگام به‌روزرسانی | وصلهٔ درجا (in-place patching) |
| ۵ | `radialGradient` با ۵ پارامتر | خطای runtime در بوم | امضای درست ۷ پارامتری است |
| ۶ | `measure()` اندازهٔ کهنه می‌خواند | بوم پر نمی‌شود | پنجره را زنده بخوانید مگر `fixedSize` |
| ۷ | `await` روی تیوتوریال در `startGame` | تست‌های بازی می‌شکنند (`sessions null`) | تیوتوریال را غیرمسدودکننده بارگذاری کنید |
| ۸ | `matchMedia('(hover: hover)')` | tilt در هدلس بایند نمی‌شود | `if (ev.pointerType === 'touch') return;` |
| ۹ | تغییر `CACHE_NAME` فراموش شود | کاربران کد قدیمی می‌بینند | نسخه در `sw.js` را در هر انتشار بالا ببرید |
| ۱۰ | ایموجی روی صفحهٔ اول | LCP بد (۴٫۲s) | SVG inline + فونت سیستمی روی صفحهٔ اول |
| ۱۱ | حذف کارت ارزیابی بدون مسیر جایگزین | کاربر هدفی انتخاب نمی‌کند و راهی برای انتخاب ندارد | نشانگر `#dash-goal` در حالت خالی، دعوت «انتخاب» نشان دهد |
| ۱۲ | حالت ماژول بازی ارزیابی بین دو نشست ریست نشود | کوشش دوم ارزیابی توالی نمی‌گیرد (محرک خالی) | در `buildRound` با `engineRef !== engine` یا `trialIndex === 0` حالت را ریست کنید |
| ۱۳ | هدر CSS چندخطی برای تقسیم بیلد | بخش به CSS بحرانی می‌رود (افت Performance) | هدر تک‌خطی: `/* ============ Name ============ */` |
| ۱۴ | فراموش‌کردن `loadExtraCss()` برای صفحه‌های تنبل | صفحه بدون استایل رندر می‌شود | در ورودی هر صفحهٔ تنبل صدا بزنید |

### معیارهای کیفیت فعلی (v1.4.0)

| معیار | وضعیت |
|---|---|
| تست | ۴۳۴ سبز / ۳۲ ناموفق (بدهی تست، §۸٫۳) |
| Lighthouse Performance (mobile) | آخرین اندازه‌گیری: ۰٫۹۱–۰٫۹۹ (پس از v1.5 بازسنجی نشده) |
| Lighthouse Accessibility | **۱٫۰** |
| Lighthouse PWA | **۱٫۰** |
| LCP / CLS | ۱٫۳–۱٫۶s / ۰ |
| خطای کنسول | ۰ |
| درخواست ۴۰۴ | ۰ |

---

---

## ۸. تاریخچهٔ نسخه‌ها v1.5–v1.8

### ۸٫۱ خلاصهٔ تغییرات بنیادین

| حوزه | وضعیت v1.8.4 |
|---|---|
| **CSS** | چهار ماژول مستقل: `css/base.css` → `css/ui.css` → `css/games.css` → `css/assessment.css`. `build.js` آن‌ها را به همین ترتیب می‌خواند. `css/style.css` فقط یک مانیفست `@import` است (برای fallback) و **منبع حقیقت نیست**. |
| **سبد ارزیابی** | ۶ تسک ثبت‌شده: `corsi` · `flanker` · `n-back` · `srt` · `task-switching` · `tower-london` — `child`: corsi, flanker, srt, task-switching, tower-london · `adult`: flanker, srt, n-back, task-switching, tower-london |
| **حذف‌شده‌ها** | `day-night-stroop` و `classic-stroop` کاملاً ح ذف شدند (فایل، META، سبد، شاخهٔ `computeScores`، `scoreToPercent`، کش SW). |
| **گزارش پایان تسک** | ماژول خالص `js/assessment/debrief.js` با `Debrief.computeSummary(taskKey, trials)` — باید در `BUNDLE_ORDER` باشد وگرنه `window.Debrief` تعریف نمی‌شود. |
| **تاریخچه** | `state.assessmentHistory = [{ taskKey, date, summary }]` — در `onEnd` پر و با `saveDatabase` ذخیره می‌شود. |
| **رابط خانه** | `#home-assessment-card` → `#home-goal-card` → `#home-workout-card` → `#home-dashboard` (به ترتیب اولویت). گرید بازی‌ها به تب مستقل `#screen-train` منتقل شد. |
| **حالت دیباگ** | `state.debugMode` + `renderDebugBar()` در صفحهٔ تمرین‌ها: اجرای مستقیم هر ۶ تسک بدون طی کردن صف ارزیابی (`startDebugTask`). |

### ۸٫۲ قواعد علمی پیاده‌سازی‌شده (هر تسک)

- **Corsi** — چیدمان نامنظم درصدی (`LAYOUT` با ۹ مختصات)، `showMs 500` / `gapMs 500` / `turnDelayMs 200`،
  staircase: ۲ پاسخ درست متوالی ⟹ `curSpan++`؛ ۲ خطای متوالی ⟹ `engineRef.end('completed')`؛
  `testRounds: isChild() ? 8 : 14`، ثبت `iti` / `itiMean` برای هر کوشش.
- **Flanker (Ridderinkhof)** — سه شرط: `congruent` ۴۰٪ · `incongruent` ۴۰٪ · `incompatible` ۲۰٪
  (در ناسازگار: فلنکرها همیشه راست، هدف چپ). فلش‌های SVG، پنجرهٔ پاسخ ۱۵۰۰ms (تمرین ۳۰۰۰ms)،
  `flankerEffect = mean(inc, incompat) − congruent`.
- **N-Back** — `n = 1`، اهداف دقیقاً `round(trials × 0.30)`، Lure حدود ۲۲٪ (برابر با `n±1` و **نه** `n`)،
  تمرین با `practiceSoaMs = 3000`، بلوک ۳۰تایی، انطباقی Jaeggi: `d′ ≥ 1.5` ⟹ ۲-Back (تمدید `testTotal`)؛
  `d′ < 0.5` ⟹ `end('low_accuracy')`. `d′` برای «هیچ کاری نکردن» = **−۱**.
- **Go/No-Go** — نمایش `stimMs` (۵۰۰ / تمرین ۱۰۰۰) و پنجرهٔ پاسخ `responseWindowMs` (۱۵۰۰ / تمرین ۲۰۰۰)
  جداگانه‌اند؛ دو تایمر `clock.after` مستقل. پاسخ فقط داخل پنجره معتبر است؛ `premature` تنها برای RT < ۱۰۰ms.
- **Task Switching** — سرنخ «رنگ/شکل» هر ۳ ترایال عوض می‌شود؛ پنجره ۲۵۰۰ms (تمرین ۴۰۰۰ms)؛
  `switchCost = median(RT switch) − median(RT repeat)`.
- **Tower of London** — ۳ میله با ظرفیت ۳/۲/۱، حداقل حرکات با **BFS** محاسبه می‌شود (`DIST` روی ۲۷ حالت)،
  ۸ سطح از آسان به سخت، ۲ شکست متوالی ⟹ `end('low_accuracy')` با الگوی `extra.endAfterThis`.

### ۸٫۳ بدهی تست (۳۲ ناموفق)

پس از بازطراحی‌های v1.5–v1.8، تست‌های نوشته‌شده برای نسخه‌های قدیمی به‌روز نشده‌اند و **کد سالم است**.
دسته‌های شکست:

1. **سبد ارزیابی** — انتظار سبد ۲/۳ تایی؛ اکنون ۵ تایی است.
2. **اعداد ترایال** — تست‌ها ۱۶/۲۴/۱۴ را هاردکد کرده‌اند؛ مقادیر فعلی ۴۰/۶۰/۸-۱۴ و وابسته به `isChild()`.
3. **ساختار UI خانه** — انتظار `#dash-resume`، `#home-dashboard`، `#daily-workout-card` که حذف/جابه‌جا شدند.
4. **پنجره‌های پاسخ** — انتظار ۲۰۰۰ms برای SRT/Flanker؛ اکنون ۱۵۰۰/۲۵۰۰.

### ۸٫۴ دام‌های تازه کشف‌شده

- **`state` در زمان لود آماده نیست** — هرگز `const IS_CHILD = state.ageGroup === 'child'` در سطح ماژول نگذارید؛
  از تابع/گتر تنبل (`isChild()`) استفاده کنید و همان گتر را روی آبجکت `game` هم تکرار کنید
  (`get testRounds() { return … }`) چون موتور مقادیر را در `create()` می‌خواند.
- **`build.js` فقط `BUNDLE_ORDER` را باندل می‌کند** — اگر ماژول مشترکی (مثل `debrief`) در آن نباشد،
  `dist/assessment/*.min.js` ساخته می‌شود ولی هرگز لود نمی‌شود ⟹ `window.X` تعریف‌نشده.
- **موتور تمرین را خودش از نو شروع می‌کند** — پس از `practice-retry`، نمایش کارت روی `asm-stage` محرک را می‌پوشاند.
  فقط پیام در `#asm-feedback` بدهید.
- **پایان زودهنگام باید قبل از `recordTrial` تصمیم بگیرد** — الگوی `extra.endAfterThis` +
  `state.lastTrialEndedWithFlag` در موتور.
- **CRLF** — بعضی فایل‌ها `\r\n` دارند؛ جایگزینی رشته‌ای با `\n` شکست می‌خورد. ابتدا نرمال‌سازی کنید.
- **`setTimeout` در موتور** — فقط یک مورد مجاز است (استراحت بین‌بلوکی)؛ تست روی «≤ ۱ و داخل بلوک v1.5.1» بسته شده است.
- **فونت** — `Estedad` با `@font-face` از CDN و fallback `Vazirmatn`؛ لینک `rel="stylesheet"` روی `.woff2` کار نمی‌کند.
- **Storage** — `saveDatabase` باید `InvalidStateError` را با یک retry و بازگشایی اتصال مدیریت کند.

---

*این سند باید هم‌گام با کد نگه داشته شود. اگر رفتاری را عمداً تغییر دادید، همین فایل را هم به‌روز کنید.*
