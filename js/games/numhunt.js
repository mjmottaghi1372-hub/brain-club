// =====================================================
// GAME: NUMHUNT (گام ۷.۲ — روی GameController)
//   junior: شکار حیوانات | senior: شکار اعداد
//   Corsi (1972)؛ Kessels et al. (2000)
//   - L6: Backward Corsi — پیدا کردن، سپس کلیک به ترتیب معکوس
// فاز حفظ (۲ ثانیه) + شکار + بازخوانی معکوس، همه با clock.
// =====================================================

const NUMHUNT_ANIMALS = ['🐱', '🐶', '🐰', '🐻', '🦊'];
const NUMHUNT_ANIMAL_NAMES = { '🐱': 'گربه', '🐶': 'سگ', '🐰': 'خرگوش', '🐻': 'خرس', '🦊': 'روباه' };
const NUMHUNT_DISTRACTORS = ['🍎', '🚗', '🌻', '⚽', '🎈'];
const NUMHUNT_SIMILAR = {
    '🐱': ['🐯', '🦁', '🐅', '🐆'],
    '🐶': ['🐺', '🦊', '🐕', '🐩'],
    '🐰': ['🐹', '🐭', '🐿️', '🦔'],
    '🐻': ['🐨', '🦝', '🐼', '🐮'],
    '🦊': ['🐺', '🐶', '🐈', '🐆']
};

let numhuntSession = null;

function generateNumberL4(target) {
    const tens = Math.floor(target / 10);
    const ones = target % 10;
    const pool = [];
    if (ones > 0 && ones * 10 + tens !== target) pool.push(ones * 10 + tens);
    for (let i = 0; i <= 9; i++) {
        if (i !== ones) {
            const n = tens * 10 + i;
            if (n !== target && n >= 10 && n <= 99) pool.push(n);
        }
    }
    for (let i = 1; i <= 9; i++) {
        if (i !== tens) {
            const n = i * 10 + ones;
            if (n !== target && n >= 10 && n <= 99) pool.push(n);
        }
    }
    return pool[Math.floor(Math.random() * pool.length)] || (target + 1);
}

function startNumhunt() {
    const key = currentGame;
    const isJunior = key === 'numhunt_junior';
    const prefix = GAME_META[key].prefix;
    const session = {
        key, isJunior, prefix, cfg: null, lvl: 1,
        arr: [], targetSymbol: null, targetNumber: null,
        hits: 0, hitOrder: [], huntActive: false, roundIndex: 0, ctl: null
    };

    function buildArray(cfg, lvl) {
        const arr = [];
        let targetSymbol = null, targetNumber = null;

        if (isJunior) {
            targetSymbol = NUMHUNT_ANIMALS[Math.floor(Math.random() * NUMHUNT_ANIMALS.length)];
            for (let i = 0; i < cfg.targetCount; i++) arr.push(targetSymbol);
            while (arr.length < cfg.items) {
                let d;
                if (lvl >= 4) {
                    const sims = NUMHUNT_SIMILAR[targetSymbol] || NUMHUNT_DISTRACTORS;
                    d = sims[Math.floor(Math.random() * sims.length)];
                } else if (lvl >= 3 && targetSymbol === '🐶' && Math.random() < 0.5) {
                    d = '🐺';
                } else {
                    d = NUMHUNT_DISTRACTORS[Math.floor(Math.random() * NUMHUNT_DISTRACTORS.length)];
                }
                arr.push(d);
            }
        } else {
            targetNumber = cfg.target;
            for (let i = 0; i < cfg.targetCount; i++) arr.push(cfg.target);
            while (arr.length < cfg.totalItems) {
                if (lvl >= 4) {
                    const n = generateNumberL4(targetNumber);
                    if (n !== targetNumber) arr.push(n);
                } else {
                    const n = 1 + Math.floor(Math.random() * 9);
                    if (n !== cfg.target) arr.push(n);
                }
            }
        }
        arr.sort(() => Math.random() - 0.5);
        return { arr, targetSymbol, targetNumber };
    }

    function instructionMemo() {
        return isJunior
            ? `<strong>مرحله ۱ - حفظ کن:</strong> بین این تصاویر ${toFa(session.cfg.targetCount)} تا <strong>${session.targetSymbol}</strong> هست. جاهاشون رو حفظ کن!` +
              (session.lvl >= 4 ? '<br><span style="color:#d63031; font-size:13px;">⚠️ حیوانات شبیه به هم هستن، دقت کن!</span>' : '')
            : `<strong>مرحله ۱ - حفظ کن:</strong> بین این عددها ${toFa(session.cfg.targetCount)} تا <strong>${toFa(session.targetNumber)}</strong> هست.` +
              `<br><span style="color:#d63031; font-size:13px;">${session.lvl >= 4 ? '⚠️ اعداد دو رقمی و شبیه هستن! ' : ''}(هر کلیک اشتباه ${toFa(session.cfg.penalty)} امتیاز منفی!)</span>`;
    }

    function instructionHunt() {
        return isJunior
            ? `<strong>مرحله ۲ - شکار:</strong> روی همه‌ی <strong>${session.targetSymbol}</strong> کلیک کن!`
            : `<strong>مرحله ۲ - شکار:</strong> روی جای <strong>${toFa(session.targetNumber)}ها</strong> کلیک کن!`;
    }

    function renderMemoGrid() {
        const grid = document.getElementById(prefix + '-grid');
        grid.innerHTML = '';
        session.arr.forEach((val) => {
            const btn = document.createElement('button');
            btn.className = 'num-btn';
            btn.innerText = val;
            btn.disabled = true;
            grid.appendChild(btn);
        });
    }

    function huntClick(btn, val, idx) {
        if (!session.huntActive) return;
        const cfg = session.cfg;
        const fb = document.getElementById(prefix + '-feedback');
        const isTarget = isJunior ? (val === session.targetSymbol) : (val == session.targetNumber);

        if (isTarget) {
            session.ctl.reportTrial(true, cfg.pointsPerHit);
            btn.classList.remove('hidden-num');
            btn.classList.add('correct');
            btn.innerText = '✓';
            btn.disabled = true;
            session.hits++;
            session.hitOrder.push(idx);
            fb.style.color = '#27ae60';
            fb.innerText = `🎯 آفرین! ${toFa(session.hits)} پیدا شد.`;
            clock.after(() => btn.classList.add('vanish'), 500);

            if (session.hits === cfg.targetCount) {
                session.huntActive = false;
                if (cfg.backwardCorsi) {
                    // L6: برو به فاز بازخوانی معکوس
                    session.ctl.submit('__done__');
                } else {
                    clock.after(() => { if (session.ctl) session.ctl.end(false); }, 800);
                }
            }
        } else {
            session.ctl.reportTrial(false, isJunior ? 0 : -cfg.penalty);
            btn.classList.remove('hidden-num');
            btn.classList.add('wrong');
            btn.innerText = val + ' ✕';
            btn.disabled = true;
            fb.style.color = '#d63031';
            fb.innerText = '❌ اشتباه بود!';
            clock.after(() => btn.classList.add('vanish'), 500);
        }
    }

    function startHunt() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        session.huntActive = true;
        document.getElementById(prefix + '-instruction').innerHTML = instructionHunt();
        const grid = document.getElementById(prefix + '-grid');
        grid.innerHTML = '';
        session.arr.forEach((val, idx) => {
            const btn = document.createElement('button');
            btn.className = 'num-btn hidden-num';
            btn.innerText = val;
            btn.onclick = () => huntClick(btn, val, idx);
            grid.appendChild(btn);
        });
    }

    // ---------- فاز بازخوانی معکوس (L6) ----------
    // همان خانه‌های پیدا‌شده روی همان چیدمان نمایش داده می‌شوند تا حافظه فضایی سنجیده شود
    function renderRecall() {
        session.recallExpected = session.hitOrder.slice().reverse();
        session.recallIndex = 0;
        document.getElementById(prefix + '-instruction').innerHTML =
            '<strong>مرحله ۳ - معکوس:</strong> همون خانه‌ها رو به <strong>ترتیب برعکس</strong> بزن! (آخری که پیدا کردی، اول)';

        const grid = document.getElementById(prefix + '-grid');
        grid.innerHTML = '';
        const found = new Set(session.hitOrder);

        session.arr.forEach((val, idx) => {
            const btn = document.createElement('button');
            if (found.has(idx)) {
                btn.className = 'num-btn';
                btn.innerText = val;
                btn.onclick = () => recallClick(btn, idx);
            } else {
                btn.className = 'num-btn recall-empty';
                btn.disabled = true;
            }
            grid.appendChild(btn);
        });
    }

    function recallClick(btn, idx) {
        if (!session.recallExpected || btn.disabled) return;
        const expected = session.recallExpected[session.recallIndex];
        if (idx === expected) {
            session.ctl.reportTrial(true, session.cfg.pointsPerHit || 5);
            btn.classList.add('correct');
            btn.disabled = true;
            session.recallIndex++;
            if (session.recallIndex >= session.recallExpected.length) {
                clock.after(() => { if (session.ctl) session.ctl.end(false); }, 600);
            }
        } else {
            session.ctl.reportTrial(false, 0);
            btn.classList.add('wrong');
            btn.disabled = true;
        }
    }

    const game = {
        key,

        roundTimeMs: (cfg) => (session.roundIndex === 0 ? (cfg.timeSec + 2) * 1000 : cfg.timeSec * 1000),
        hintRestartsRound: false,

        buildRound(cfg, info) {
            session.cfg = cfg;
            session.lvl = info.level;
            session.roundIndex = info.roundIndex;

            if (info.roundIndex === 0) {
                session.hits = 0;
                session.hitOrder = [];
                const built = buildArray(cfg, info.level);
                session.arr = built.arr;
                session.targetSymbol = built.targetSymbol;
                session.targetNumber = built.targetNumber;
                return { phase: 'find' };
            }
            return { phase: 'recall' };
        },

        renderRound(round) {
            clock.bar(prefix + '-timer-bar', round.phase === 'find' ? (session.cfg.timeSec + 2) * 1000 : session.cfg.timeSec * 1000);
            document.getElementById(prefix + '-feedback').innerText = '';
            const startBtn = document.getElementById(prefix + '-start-btn');
            if (startBtn) startBtn.style.display = 'none';

            if (round.phase === 'recall') {
                session.huntActive = false;
                renderRecall();
                return;
            }

            session.huntActive = false;
            document.getElementById(prefix + '-instruction').innerHTML = instructionMemo();
            renderMemoGrid();
            if (isJunior) speak('به این تصاویر نگاه کن و جاهاشون رو حفظ کن.');

            clock.after(() => {
                if (!session.ctl || session.ctl.status !== 'running') return;
                startHunt();
            }, 2000);
        },

        validateRound(round, answer) {
            // فقط برای عبور از فاز پیدا کردن به فاز معکوس
            if (answer === '__done__') return { correct: true, score: 0 };
            return { correct: false, score: 0 };
        },

        onTimeout() {
            session.huntActive = false;
            const fb = document.getElementById(prefix + '-feedback');
            fb.style.color = '#0984e3';
            fb.innerText = '⏰ زمان تموم شد!';
        },

        cleanup() {
            session.huntActive = false;
        }
    };

    const ctl = GameController.create({
        game,
        advanceMs: 800,
        deps: {
            rounds: (k, level) => (level >= 6 && GAME_CONFIGS[k][level] && GAME_CONFIGS[k][level].backwardCorsi ? 2 : 1),
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'حافظه فضایی فوق‌العاده‌ای داری!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    numhuntSession = session;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// ============ Hooks ============
GAME_STARTERS.numhunt_junior = startNumhunt;
GAME_STARTERS.numhunt_senior = startNumhunt;

GAME_PAUSE_HOOKS.numhunt_junior = () => { if (numhuntSession && numhuntSession.ctl) numhuntSession.ctl.pause(); };
GAME_PAUSE_HOOKS.numhunt_senior = GAME_PAUSE_HOOKS.numhunt_junior;

GAME_RESUME_HOOKS.numhunt_junior = () => { if (numhuntSession && numhuntSession.ctl) numhuntSession.ctl.resume(); };
GAME_RESUME_HOOKS.numhunt_senior = GAME_RESUME_HOOKS.numhunt_junior;

GAME_HINT_RESUME_HOOKS.numhunt_junior = () => {
    if (!numhuntSession || !numhuntSession.ctl) return;
    numhuntSession.ctl.resume();
    numhuntSession.ctl.hint();
};
GAME_HINT_RESUME_HOOKS.numhunt_senior = GAME_HINT_RESUME_HOOKS.numhunt_junior;

GAME_CLEANUP_HOOKS.numhunt_junior = () => {
    if (numhuntSession && numhuntSession.ctl) numhuntSession.ctl.destroy();
    numhuntSession = null;
};
GAME_CLEANUP_HOOKS.numhunt_senior = GAME_CLEANUP_HOOKS.numhunt_junior;
