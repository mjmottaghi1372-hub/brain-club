// =====================================================
// GAME: WORDHUNT (گام ۷.۴ — روی GameController)
//   Visual Search + Negative Priming (Tipper 1985)
//   junior: میوه/حیوان | senior: کلمات
//   امتیاز بر اساس سرعت (targetTimeSec) و جریمه ۲ ثانیه‌ای خطا
// =====================================================

const WH_FRUITS = ['🍎', '🍌', '🍇', '🍉', '🍓', '🍒', '🍑', '🍍'];
const WH_ANIMALS_EMOJI = ['🐱', '🐶', '🐰', '🐻', '🦊', '🐸', '🐷'];
const WH_RED_FRUITS = ['🍎', '🍓', '🍒'];
const WH_JUNIOR_POOL = ['🍎', '🍌', '🍇', '🍉', '🍓', '🍒', '🍑', '🍍', '🚗', '🚀', '⚽', '🎈', '🐱', '🐶', '🌻', '🍕', '🐰', '🐻', '🦊'];
const WH_RED_SIMILAR_POOL = ['🍎', '🍓', '🍒', '🍅', '🍑', '🌶️', '🍉', '🥩', '🍟', '🥫', '🎈', '🚗', '🏀'];
const WH_ANIMALS_WORDS = ['میمون', 'گربه', 'شیر', 'خرس', 'اسب', 'ماهی', 'پلنگ', 'گرگ', 'روباه', 'زنبور', 'عقاب', 'دلفین', 'خرگوش', 'آهو'];
const WH_ALL_WORDS = ['میمون', 'کتاب', 'سیب', 'گربه', 'پنجره', 'شیر', 'دفتر', 'خرس', 'میز', 'ماهی', 'توپ', 'اسب', 'پلنگ', 'درخت', 'گرگ', 'قفل', 'روباه', 'زنبور', 'خانه', 'عقاب', 'دلفین', 'کفش', 'برگ', 'خرگوش', 'آب', 'قاشق', 'نور', 'شمع', 'موز', 'لیوان', 'آهو', 'مدرسه', 'دریا'];
const WH_SIMILAR_LETTER_PAIRS = {
    'کتاب': ['کباب', 'حساب', 'شتاب', 'سحاب'],
    'سیب': ['سیب', 'تیر', 'شیر', 'پیر'],
    'شیر': ['شیر', 'سیر', 'تیر', 'پیر'],
    'برگ': ['برگ', 'مرگ', 'بزرگ', 'بنگ'],
    'قفل': ['قفل', 'نقل', 'عقل', 'فقل'],
    'نور': ['نور', 'دور', 'زور', 'سور'],
    'میز': ['میز', 'ریز', 'نیز', 'خیز'],
    'توپ': ['توپ', 'توت', 'توب', 'نوپ'],
    'دفتر': ['دفتر', 'دفتری', 'دفتر', 'بستر'],
    'قاشق': ['قاشق', 'عاشق', 'فاشق', 'قشق'],
    'دریا': ['دریا', 'دنیا', 'درید', 'دری'],
    'ماهی': ['ماهی', 'مایه', 'مادی', 'ماهی'],
    'پنجره': ['پنجره', 'پنجر', 'پنجری', 'پنچره']
};

let wordhuntSession = null;

function startWordhunt() {
    const key = currentGame;
    const isJunior = key === 'wordhunt_junior';
    const prefix = GAME_META[key].prefix;
    const session = {
        key, isJunior, prefix, cfg: null, isTarget: null, arr: [],
        total: 0, found: 0, wrongClicks: 0, elapsed: 0, message: '', ctl: null, tickId: null
    };

    function effectiveTime() { return session.elapsed + session.wrongClicks * 2; }

    function updateStopwatch() {
        const el = document.getElementById(prefix + '-stopwatch-time');
        const container = document.getElementById(prefix + '-stopwatch');
        if (!el || !container) return;
        const t = effectiveTime();
        el.innerHTML = `<span class="num-isolate">${toFa(t.toFixed(1))}</span>`;
        container.classList.remove('warning', 'danger');
        if (t > session.cfg.targetTimeSec * 1.5) container.classList.add('danger');
        else if (t > session.cfg.targetTimeSec) container.classList.add('warning');
    }

    function clickWord(btn, item) {
        if (!session.ctl || session.ctl.status !== 'running' || btn.disabled) return;
        const fb = document.getElementById(prefix + '-feedback');
        if (session.isTarget(item)) {
            const per = session.cfg.points / session.total;
            session.ctl.reportTrial(true, per);
            btn.classList.add('correct');
            btn.disabled = true;
            session.found++;
            fb.style.color = '#27ae60';
            fb.innerText = `✅ درست! (${toFa(session.found)} از ${toFa(session.total)})`;
            clock.after(() => btn.classList.add('vanish'), 300);

            if (session.found === session.total) {
                const speedRatio = Math.min(3, session.cfg.targetTimeSec / Math.max(0.1, effectiveTime()));
                const bonus = Math.max(0, Math.round(session.cfg.points * speedRatio) - session.cfg.points);
                if (bonus > 0) session.ctl.reportTrial(true, bonus);
                const speedText = speedRatio >= 2.5 ? '🚀 خیلی سریع بودی!' : speedRatio >= 1.5 ? '⚡ سریع بودی!' : '✅ خوب بود!';
                session.message = `${speedText} زمان: ${toFa(((session.elapsed) || 0).toFixed(1))} ثانیه`;
                clock.after(() => { if (session.ctl && session.ctl.status === 'running') session.ctl.end(false); }, 700);
            }
        } else {
            session.ctl.reportTrial(false, 0);
            btn.classList.add('wrong');
            btn.disabled = true;
            session.wrongClicks++;
            fb.style.color = '#d63031';
            fb.innerText = '❌ اشتباه بود! (۲ ثانیه جریمه)';
            clock.after(() => btn.classList.add('vanish'), 400);
            updateStopwatch();
        }
    }

    function buildArray(cfg, lvl) {
        let arr;
        if (isJunior) {
            const pool = (cfg.type === 'redfruit_similar') ? WH_RED_SIMILAR_POOL : WH_JUNIOR_POOL;
            arr = [...pool].sort(() => Math.random() - 0.5).slice(0, cfg.gridSize);
            let cnt = arr.filter(session.isTarget).length;
            if (cnt < 3) {
                const targets = (cfg.type === 'redfruit' || cfg.type === 'redfruit_similar') ? WH_RED_FRUITS
                    : cfg.type === 'animal' ? WH_ANIMALS_EMOJI : WH_FRUITS;
                for (let i = 0; i < 3 - cnt && i < targets.length; i++) arr[i] = targets[i];
                arr.sort(() => Math.random() - 0.5);
            }
        } else if (cfg.type === 'similar_letter') {
            const pool = [];
            const targetWords = Object.keys(WH_SIMILAR_LETTER_PAIRS).filter((w) => w.includes('ر'));
            const nonTarget = Object.keys(WH_SIMILAR_LETTER_PAIRS).filter((w) => !w.includes('ر'));
            targetWords.forEach((w) => pool.push(w));
            targetWords.forEach((w) => WH_SIMILAR_LETTER_PAIRS[w].forEach((v) => { if (v !== w) pool.push(v); }));
            nonTarget.forEach((w) => pool.push(w));
            arr = [...pool].sort(() => Math.random() - 0.5).slice(0, cfg.gridSize);
            let cnt = arr.filter(session.isTarget).length;
            if (cnt < 3) {
                const extra = targetWords.filter((w) => !arr.includes(w));
                for (let i = 0; i < 3 - cnt && i < extra.length; i++) arr[i] = extra[i];
                arr.sort(() => Math.random() - 0.5);
            }
        } else {
            arr = [...WH_ALL_WORDS].sort(() => Math.random() - 0.5).slice(0, cfg.gridSize);
            let cnt = arr.filter(session.isTarget).length;
            if (cnt < 3) {
                const extra = WH_ALL_WORDS.filter((w) => session.isTarget(w) && !arr.includes(w));
                for (let i = 0; i < 3 - cnt && i < extra.length; i++) arr[i] = extra[i];
                arr.sort(() => Math.random() - 0.5);
            }
        }
        return arr;
    }

    const game = {
        key,
        roundTimeMs: (cfg) => cfg.maxTimeSec * 1000,
        hintRestartsRound: false,

        buildRound(cfg, info) {
            session.cfg = cfg;
            session.found = 0;
            session.wrongClicks = 0;
            session.elapsed = 0;
            session.message = '';

            if (isJunior) {
                if (cfg.type === 'fruit') { session.isTarget = (x) => WH_FRUITS.includes(x); }
                else if (cfg.type === 'animal') { session.isTarget = (x) => WH_ANIMALS_EMOJI.includes(x); }
                else { session.isTarget = (x) => WH_RED_FRUITS.includes(x); }
            } else {
                if (cfg.type === 'animal') { session.isTarget = (w) => WH_ANIMALS_WORDS.includes(w); }
                else if (cfg.type === 'letter') { session.isTarget = (w) => w.includes('د') || w.includes('ر'); }
                else if (cfg.type === 'dual') { session.isTarget = (w) => WH_ANIMALS_WORDS.includes(w) && w.includes('ر'); }
                else { session.isTarget = (w) => w.includes('ر'); }
            }

            session.arr = buildArray(cfg, info.level);
            session.total = session.arr.filter(session.isTarget).length;
            return { cfg };
        },

        renderRound(round) {
            const cfg = round.cfg;
            let text;
            if (isJunior) {
                text = cfg.type === 'fruit' ? 'فقط روی <strong>میوه‌ها</strong> کلیک کن! 🍎🍌'
                    : cfg.type === 'animal' ? 'فقط روی <strong>حیوانات</strong> کلیک کن! 🐱🐶'
                    : cfg.type === 'redfruit' ? 'فقط روی میوه‌های <strong>قرمز</strong> کلیک کن! 🍎🍓🍒'
                    : 'فقط روی میوه‌های <strong>قرمز</strong> کلیک کن!<br><span style="color:#d63031; font-size:13px;">⚠️ بعضی چیزهای دیگه هم قرمز یا نزدیک قرمزن! (هر اشتباه ۲ ثانیه جریمه داره)</span>';
            } else {
                text = cfg.type === 'animal' ? 'فقط روی اسم <strong>حیوانات</strong> کلیک کن! 🐾'
                    : cfg.type === 'letter' ? 'فقط روی کلماتی کلیک کن که حرف <strong>«د»</strong> یا <strong>«ر»</strong> دارند!'
                    : cfg.type === 'dual' ? 'فقط روی اسم <strong>حیواناتی</strong> کلیک کن که حرف <strong>«ر»</strong> دارند!'
                    : 'فقط روی کلماتی کلیک کن که حرف <strong>«ر»</strong> دارند!<br><span style="color:#d63031; font-size:13px;">⚠️ بعضی کلمات شبیه هستن ولی «ر» ندارن! (هر اشتباه ۲ ثانیه جریمه داره)</span>';
            }
            document.getElementById(prefix + '-instruction').innerHTML = text;

            const grid = document.getElementById(prefix + '-grid');
            grid.innerHTML = '';
            session.arr.forEach((item) => {
                const btn = document.createElement('button');
                btn.className = 'word-btn' + (isJunior ? '' : ' text-mode');
                btn.innerText = item;
                btn.onclick = () => clickWord(btn, item);
                grid.appendChild(btn);
            });

            document.getElementById(prefix + '-feedback').innerText = '';
            const stopwatch = document.getElementById(prefix + '-stopwatch');
            if (stopwatch) stopwatch.style.display = 'inline-flex';
            updateStopwatch();

            clock.bar(prefix + '-timer-bar', cfg.maxTimeSec * 1000);
            if (session.tickId) clock.cancelEvery(session.tickId);
            session.tickId = clock.every(() => {
                session.elapsed += 0.1;
                updateStopwatch();
            }, 100);
        },

        onTimeout() {
            if (session.tickId) { clock.cancelEvery(session.tickId); session.tickId = null; }
            session.message = `⏰ زمان تموم شد! ${toFa(session.found)} از ${toFa(session.total)} پیدا کردی.`;
            document.querySelectorAll('#' + prefix + '-grid .word-btn').forEach((b) => { b.disabled = true; });
        },

        validateRound() { return { correct: false }; },

        cleanup() {
            if (session.tickId) { try { clock.cancelEvery(session.tickId); } catch (e) {} session.tickId = null; }
        }
    };

    const ctl = GameController.create({
        game,
        advanceMs: 0,
        deps: {
            rounds: () => 1,
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : (session.message || 'خوب بود!'), res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    wordhuntSession = session;

    gameInProgress = true;
    window._lastTimeSec = null;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// ============ Hooks ============
GAME_STARTERS.wordhunt_junior = startWordhunt;
GAME_STARTERS.wordhunt_senior = startWordhunt;

GAME_PAUSE_HOOKS.wordhunt_junior = () => { if (wordhuntSession && wordhuntSession.ctl) wordhuntSession.ctl.pause(); };
GAME_PAUSE_HOOKS.wordhunt_senior = GAME_PAUSE_HOOKS.wordhunt_junior;

GAME_RESUME_HOOKS.wordhunt_junior = () => { if (wordhuntSession && wordhuntSession.ctl) wordhuntSession.ctl.resume(); };
GAME_RESUME_HOOKS.wordhunt_senior = GAME_RESUME_HOOKS.wordhunt_junior;

GAME_HINT_RESUME_HOOKS.wordhunt_junior = () => {
    if (!wordhuntSession || !wordhuntSession.ctl) return;
    wordhuntSession.ctl.resume();
    wordhuntSession.ctl.hint();
};
GAME_HINT_RESUME_HOOKS.wordhunt_senior = GAME_HINT_RESUME_HOOKS.wordhunt_junior;

GAME_CLEANUP_HOOKS.wordhunt_junior = () => {
    if (wordhuntSession && wordhuntSession.ctl) wordhuntSession.ctl.destroy();
    wordhuntSession = null;
};
GAME_CLEANUP_HOOKS.wordhunt_senior = GAME_CLEANUP_HOOKS.wordhunt_junior;
