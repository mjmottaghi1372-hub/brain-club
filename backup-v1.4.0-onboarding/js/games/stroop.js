// =====================================================
// GAME: STROOP (junior: روز/شب | senior: رنگ/کلمه)
// گام ۴ — مهاجرت به GameController
//
// این فایل دیگر هیچ تایمر، منطق جان، یا چرخه‌ای ندارد.
// فقط چهار تابع خالص می‌دهد: buildRound / renderRound / validateRound / onTimeout
// DDA، تایمر راند، Pause/Resume، Hint، Toast، badge زنده و پایان جلسه
// همه در js/core/game-controller.js انجام می‌شوند.
//
// مرجع: Stroop (1935); MacLeod (1991); Karbach & Kray (2009); Gerstadt et al. (1994)
// =====================================================

const STROOP_COLORS = [
    { name: 'قرمز', hex: '#e74c3c' },
    { name: 'آبی', hex: '#2980b9' },
    { name: 'سبز', hex: '#27ae60' },
    { name: 'نارنجی', hex: '#e67e22' },
    { name: 'بنفش', hex: '#8e44ad' },
    { name: 'زرد', hex: '#f1c40f' }
];

const STROOP_ADVANCE_MS = 500;

// فقط برای دسترسی هوک‌های pause/resume/hint/cleanup به کنترلر جلسه
let stroopSession = null;

// ============ توالی متوازن (بدون ۳+ تکراری) برای Junior ============
function generateStroopJuniorSequence(length) {
    const seq = [];
    const half = Math.ceil(length / 2);
    for (let i = 0; i < half; i++) seq.push(true);
    for (let i = 0; i < length - half; i++) seq.push(false);

    for (let i = seq.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [seq[i], seq[j]] = [seq[j], seq[i]];
    }

    for (let i = 2; i < seq.length; i++) {
        if (seq[i] === seq[i-1] && seq[i] === seq[i-2]) {
            for (let j = i + 1; j < seq.length; j++) {
                if (seq[j] !== seq[i]) {
                    [seq[i], seq[j]] = [seq[j], seq[i]];
                    break;
                }
            }
        }
    }
    return seq;
}

// ============ Cue Box (قانون/تکلیف فعلی) ============
function setupStroopCueBox(key) {
    const prefix = GAME_META[key].prefix;
    if (document.getElementById(prefix + '-cue-box')) return;

    const screen = document.getElementById(GAME_META[key].screen);
    if (!screen) return;
    const gameBox = screen.querySelector('.game-box');
    if (!gameBox) return;

    const cueBox = document.createElement('div');
    cueBox.id = prefix + '-cue-box';
    cueBox.style.cssText = `
        text-align: center;
        margin-bottom: 10px;
        padding: 10px;
        border-radius: 10px;
        font-weight: 800;
        font-size: 16px;
        min-height: 44px;
        display: none;
        align-items: center;
        justify-content: center;
        gap: 8px;
    `;

    const timerBar = gameBox.querySelector('.timer-bar');
    if (timerBar) {
        timerBar.parentNode.insertBefore(cueBox, timerBar.nextSibling);
    } else {
        gameBox.insertBefore(cueBox, gameBox.firstChild);
    }
}

function updateStroopCue(prefix, cue) {
    const box = document.getElementById(prefix + '-cue-box');
    if (!box) return;

    if (!cue) {
        box.style.display = 'none';
        return;
    }

    box.style.display = 'flex';
    if (cue === 'word') {
        box.style.background = '#e3f2fd';
        box.style.border = '2px solid #0984e3';
        box.style.color = '#0984e3';
        box.innerHTML = '📖 کلمه رو بخون';
    } else if (cue === 'color') {
        box.style.background = '#fce4ec';
        box.style.border = '2px solid #e91e63';
        box.style.color = '#e91e63';
        box.innerHTML = '🎨 رنگ جوهر رو بگو';
    } else if (cue === 'same') {
        box.style.background = '#e8f8ef';
        box.style.border = '2px solid #27ae60';
        box.style.color = '#27ae60';
        box.innerHTML = '➡️ همونی که می‌بینی رو بگو';
    } else {
        box.style.background = '#fff3cd';
        box.style.border = '2px solid #f39c12';
        box.style.color = '#d35400';
        box.innerHTML = '🔄 برعکس بگو';
    }
}

// ============ دکمه‌ها (فقط وقتی تعداد رنگ عوض شود بازسازی می‌شوند) ============
function renderStroopButtons(session, colorsCount) {
    const container = document.getElementById(session.prefix + '-btns');
    if (!container) return;
    container.innerHTML = '';

    const submit = (val) => {
        if (session.ctl) session.ctl.submit(val);
    };

    if (session.isJunior) {
        container.className = 'color-btns';
        [{ name: 'روز ☀️', val: 'day' }, { name: 'شب 🌙', val: 'night' }].forEach(c => {
            const btn = document.createElement('button');
            btn.className = 'junior-stroop-btn ' + c.val;
            btn.innerText = c.name;
            btn.onclick = () => submit(c.val);
            container.appendChild(btn);
        });
    } else {
        container.className = 'stroop-btn-grid';
        STROOP_COLORS.slice(0, colorsCount).forEach(c => {
            const btn = document.createElement('button');
            btn.className = 'stroop-text-btn';
            btn.innerText = c.name;
            btn.onclick = () => submit(c.name);
            container.appendChild(btn);
        });
    }
}

// ============ تعریف بازی: چهار تابع خالص ============
function createStroopGame(key) {
    const isJunior = key === 'stroop_junior';
    const prefix = GAME_META[key].prefix;
    const session = { key, isJunior, prefix, sequence: [], renderedColors: -1, ctl: null };

    const game = {
        key,

        // ساخت یک راند از روی config سطح جاری (DDA)
        buildRound(cfg, info) {
            const round = { isJunior, prefix, cfg, cue: null, colors: 2 };

            if (isJunior) {
                if (session.sequence.length < info.roundCount) {
                    session.sequence = generateStroopJuniorSequence(info.roundCount);
                }
                const isSun = session.sequence[info.roundIndex];
                const ruleSwitching = cfg.ruleSwitching || false;
                const sameRatio = cfg.sameRuleRatio || 0.5;
                const rule = ruleSwitching ? (Math.random() < sameRatio ? 'same' : 'opposite') : 'opposite';

                round.image = isSun ? '☀️' : '🌙';
                round.rule = rule;
                round.cue = ruleSwitching ? rule : null;
                round.correct = ((rule === 'same') ? isSun : !isSun) ? 'day' : 'night';
            } else {
                const colors = STROOP_COLORS.slice(0, cfg.colors);
                const wordObj = colors[Math.floor(Math.random() * colors.length)];

                const congruentRatio = (cfg.congruentRatio !== undefined) ? cfg.congruentRatio : 0.2;
                const isCongruent = Math.random() < congruentRatio;

                let inkObj;
                if (isCongruent) {
                    inkObj = wordObj;
                } else {
                    do {
                        inkObj = colors[Math.floor(Math.random() * colors.length)];
                    } while (inkObj.name === wordObj.name && colors.length > 1);
                }

                const taskSwitching = cfg.taskSwitching || false;
                const task = taskSwitching ? (Math.random() < 0.3 ? 'word' : 'color') : 'color';

                round.word = wordObj.name;
                round.ink = inkObj.hex;
                round.task = task;
                round.cue = taskSwitching ? task : null;
                round.correct = (task === 'word') ? wordObj.name : inkObj.name;
                round.colors = cfg.colors;
            }
            return round;
        },

        // رندر راند + نوار زمان (نوار مالک زمان است، نه فایل بازی)
        renderRound(round) {
            const display = document.getElementById(prefix + '-display');
            const feedback = document.getElementById(prefix + '-feedback');
            const screen = document.getElementById(GAME_META[key].screen);
            const gameBox = screen && screen.querySelector('.game-box');

            if (round.isJunior) {
                display.innerText = round.image;
                display.style.color = 'inherit';
                display.style.textShadow = 'none';
            } else {
                display.innerText = round.word;
                display.style.color = round.ink;
                display.style.textShadow = '2px 2px 0 rgba(0,0,0,0.12)';
            }
            if (gameBox) gameBox.style.background = '#f1f2f6';
            feedback.innerText = '';

            if (round.colors !== session.renderedColors) {
                renderStroopButtons(session, round.colors);
                session.renderedColors = round.colors;
            }

            updateStroopCue(prefix, round.cue);

            if (typeof clock !== 'undefined' && clock && typeof clock.bar === 'function') {
                clock.bar(prefix + '-timer-bar', round.cfg.timePerRound);
            }
        },

        // پاسخ بازیکن — فقط مقایسه و بازخورد کوتاه
        validateRound(round, answer) {
            const correct = answer === round.correct;
            const fb = document.getElementById(prefix + '-feedback');
            if (fb) {
                if (correct) {
                    fb.style.color = '#27ae60';
                    fb.innerText = '✅ آفرین!';
                } else {
                    fb.style.color = '#d63031';
                    fb.innerText = '❌ دقت کن!';
                }
            }
            return { correct };
        },

        // اتمام زمان راند (کنترلر خودش گزارش غلط و رفتن به راند بعد را انجام می‌دهد)
        onTimeout() {
            const fb = document.getElementById(prefix + '-feedback');
            if (fb) {
                fb.style.color = '#e17055';
                fb.innerText = '⏰ زمان تموم شد!';
            }
        },

        // بازگردانی تایمر راند بعد از Hint (M4)
        onHint(round) {
            if (typeof clock !== 'undefined' && clock && typeof clock.bar === 'function') {
                clock.bar(prefix + '-timer-bar', (round.cfg && round.cfg.timePerRound) || 3000);
            }
        },

        cleanup() {
            const cue = document.getElementById(prefix + '-cue-box');
            if (cue) cue.remove();
        }
    };

    return { game, session };
}

// ============ شروع جلسه ============
function startStroop() {
    const key = currentGame;
    const isJunior = key === 'stroop_junior';
    const ageGroup = state.ageGroup || 'child';
    const maxLvl = getMaxLevelForGame(key, ageGroup);
    if (getLevel(key) > maxLvl) setLevel(key, maxLvl);

    const { game, session } = createStroopGame(key);
    stroopSession = session;

    // DDA فقط وقتی engine هم آن را فعال می‌کند (نه در ارزیابی/تمرین روزانه)
    const ddaOn = DDA_ENABLED_GAMES.has(key) && !window.isInAssessment && !window.isInDailyWorkout;

    const ctl = GameController.create({
        game,
        advanceMs: STROOP_ADVANCE_MS,
        dda: ddaOn,
        deps: {
            // امتیاز خام جلسه برای خروج وسط بازی و endSingleGame
            onScore: (score) => { currentGameScore = score; },
            // پایان جلسه: تنها مالک finalize/threshold/ضریب، endSingleGame است
            finish: (res) => {
                currentGameScore = res.score;
                const msg = res.forceFail ? 'بازی تموم شد!'
                    : (isJunior ? 'روز و شب تموم شد!' : 'بازی توجه پایدار تموم شد!');
                endSingleGame(res.name, msg, res.forceFail);
            }
        }
    });
    session.ctl = ctl;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    setupStroopCueBox(key);
    ctl.start();
}

// ============ Hooks ============
GAME_STARTERS.stroop_junior = startStroop;
GAME_STARTERS.stroop_senior = startStroop;

GAME_PAUSE_HOOKS.stroop_junior = () => { if (stroopSession && stroopSession.ctl) stroopSession.ctl.pause(); };
GAME_PAUSE_HOOKS.stroop_senior = GAME_PAUSE_HOOKS.stroop_junior;

GAME_RESUME_HOOKS.stroop_junior = () => { if (stroopSession && stroopSession.ctl) stroopSession.ctl.resume(); };
GAME_RESUME_HOOKS.stroop_senior = GAME_RESUME_HOOKS.stroop_junior;

GAME_HINT_RESUME_HOOKS.stroop_junior = () => {
    if (!stroopSession || !stroopSession.ctl) return;
    stroopSession.ctl.resume();   // Hint modal بازی را pause کرده است
    stroopSession.ctl.hint();     // تایمر راند از نو
};
GAME_HINT_RESUME_HOOKS.stroop_senior = GAME_HINT_RESUME_HOOKS.stroop_junior;

GAME_CLEANUP_HOOKS.stroop_junior = () => {
    if (stroopSession && stroopSession.ctl) stroopSession.ctl.destroy();
    stroopSession = null;
};
GAME_CLEANUP_HOOKS.stroop_senior = GAME_CLEANUP_HOOKS.stroop_junior;
