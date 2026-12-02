// =====================================================
// GAME: MEMORY (گام ۷.۳ — روی GameController)
//   Complex Span (Daneman & Carpenter 1980) + Digit Span
//   - L5-6: Backward Recall (اعداد را برعکس)
// چهار فاز: تصاویر → اعداد → مداخله ریاضی/حرکتی → بازخوانی
// =====================================================

const MEMORY_EMOJI_POOL = ['⌚', '👕', '👟', '🧤', '🎩', '👓', '🥾', '🎒', '🕶️', '☂️', '🔑', '📚', '✏️', '🎈', '🎁', '🚗'];

let memorySession = null;

function startMemory() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;
    const session = { key, prefix, cfg: null, lvl: 1, ctl: null, visuals: [], numbers: '', backward: false, errorPhase: null };

    function el(name) { return document.getElementById(prefix + '-' + name); }
    function hideAll() {
        ['intro', 'visuals', 'numbers', 'interference', 'recall-numbers', 'recall-visuals'].forEach((p) => {
            const e = el(p); if (e) e.style.display = 'none';
        });
    }

    function beginVisuals() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        hideAll();
        el('visuals').style.display = 'block';
        el('status').innerText = 'مرحله ۱ از ۴';
        const display = el('display');
        display.innerHTML = '';
        session.visuals.forEach((v) => {
            const span = document.createElement('span');
            span.innerText = v;
            display.appendChild(span);
        });
        speak('این تصاویر رو به خاطر بسپار.');
        el('btn-to-numbers').style.display = 'none';
        clock.after(() => {
            if (!session.ctl || session.ctl.status !== 'running') return;
            el('btn-to-numbers').style.display = 'block';
        }, session.cfg.showMs);
    }

    function beginNumbers() {
        hideAll();
        el('numbers').style.display = 'block';
        el('status').innerText = 'مرحله ۲ از ۴';
        el('numbers-display').innerHTML = session.numbers.split('').map((d) => `<span>${d}</span>`).join('');
        el('btn-to-interference').style.display = 'none';
        clock.after(() => {
            if (!session.ctl || session.ctl.status !== 'running') return;
            el('btn-to-interference').style.display = 'block';
        }, session.cfg.showMs);
    }

    function beginInterference() {
        hideAll();
        el('interference').style.display = 'block';
        el('status').innerText = 'مرحله ۳ از ۴';
        if (session.lvl >= 4) {
            const c = Math.floor(Math.random() * 5) + 2;
            session.mathC = c;
            session.mathAns = session.mathA + session.mathB + c;
            el('math-q').innerHTML = `${toFa(session.mathA)} + ${toFa(session.mathB)} + ${toFa(c)} = ?<br><span style="font-size:14px; color:#d63031; font-weight:600;">(بعدش باید ۵ بار کلیک کنی!)</span>`;
        } else {
            el('math-q').innerText = `${toFa(session.mathA)} + ${toFa(session.mathB)} = ?`;
        }
        const input = el('math-answer');
        input.value = '';
        input.focus();
    }

    function checkMath() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        const input = el('math-answer');
        const ans = parseInt(fromFa(input.value), 10);
        if (ans === session.mathAns) {
            session.ctl.reportTrial(true, 0);
            if (session.lvl >= 4) motorInterference();
            else beginNumberRecall();
        } else {
            session.errorPhase = 'interference';
            session.ctl.reportTrial(false, 0);
            const fb = el('feedback');
            fb.style.color = '#d63031';
            fb.innerText = '❌ دوباره حساب کن!';
            input.value = '';
            input.focus();
        }
    }

    function motorInterference() {
        let clicks = 0;
        const target = 5;
        showModal('✋ مداخله حرکتی',
            `<p style="text-align:center; font-weight:700; margin-top:0;">سریع ${toFa(target)} بار روی دکمه کلیک کن:</p>
             <div style="text-align:center; margin:15px 0;">
               <button id="motor-btn-l4" style="font-size:40px; width:100px; height:100px; border-radius:50%; background:#00b894; color:white; border:none; cursor:pointer; font-family:inherit;">👆</button>
             </div>
             <p id="motor-count-l4" style="text-align:center; font-weight:700; color:#636e72;">۰ بار کلیک شده</p>`,
            [{ text: 'رد کن و ادامه بده', class: 'secondary', action: () => { closeModal(); beginNumberRecall(); } }]);

        clock.after(() => {
            const btn = document.getElementById('motor-btn-l4');
            const countEl = document.getElementById('motor-count-l4');
            if (!btn) return;
            btn.onclick = () => {
                clicks++;
                playSound('click');
                if (countEl) countEl.innerText = `${toFa(clicks)} بار کلیک شده`;
                if (clicks >= target) {
                    session.ctl.reportTrial(true, 0);
                    closeModal();
                    beginNumberRecall();
                }
            };
        }, 100);
    }

    function beginNumberRecall() {
        hideAll();
        el('recall-numbers').style.display = 'block';
        el('status').innerText = 'مرحله ۴ از ۴';
        if (session.backward) {
            el('instruction') && (el('instruction').innerText = '');
        }
        const input = el('user-ans');
        input.value = '';
        input.focus();
        const hint = el('recall-num-hint');
        if (hint) hint.innerText = session.backward ? 'اعداد را برعکس وارد کن!' : '';
    }

    function checkRecall() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        const input = el('user-ans');
        const ans = fromFa(input.value).replace(/[^0-9]/g, '');
        const expected = session.backward ? session.numbers.split('').reverse().join('') : session.numbers;
        const fb = el('feedback');

        if (ans === expected) {
            session.ctl.reportTrial(true, session.cfg.points / 2);
            fb.style.color = '#27ae60';
            fb.innerText = '✅ اعداد درست بود!';
        } else {
            session.errorPhase = 'forgetting';
            session.ctl.reportTrial(false, 0);
            fb.style.color = '#d63031';
            fb.innerText = '❌ اعداد اشتباه بود.';
        }

        clock.after(() => {
            el('recall-numbers').style.display = 'none';
            el('recall-visuals').style.display = 'block';
            fb.innerText = '';
            visualOptions();
        }, 2000);
    }

    function visualOptions() {
        const correct = session.visuals[Math.floor(Math.random() * session.visuals.length)];
        const wrongs = MEMORY_EMOJI_POOL.filter((e) => !session.visuals.includes(e)).sort(() => Math.random() - 0.5).slice(0, 3);
        const all = [correct, ...wrongs].sort(() => Math.random() - 0.5);

        speak('کدوم یکی از این تصاویر رو دیدی؟');
        const container = el('options');
        container.innerHTML = '';
        let answered = false;

        all.forEach((opt) => {
            const btn = document.createElement('button');
            btn.className = 'mem-opt-btn';
            btn.innerText = opt;
            btn.onclick = () => {
                if (answered) return;
                answered = true;
                const ok = opt === correct;
                session.ctl.reportTrial(ok, ok ? session.cfg.points / 2 : 0);
                btn.classList.add(ok ? 'correct' : 'wrong');
                clock.after(() => { if (session.ctl) session.ctl.end(false); }, 1200);
            };
            container.appendChild(btn);
        });
    }

    const game = {
        key,
        roundTimeMs: () => 0,           // بدون محدودیت زمان
        buildRound(cfg, info) {
            session.cfg = cfg;
            session.lvl = info.level;
            session.backward = !!cfg.backwardRecall;
            session.errorPhase = null;

            const shuffled = [...MEMORY_EMOJI_POOL].sort(() => Math.random() - 0.5);
            session.visuals = shuffled.slice(0, cfg.visCount);

            let nums = (1 + Math.floor(Math.random() * 9)).toString();
            for (let i = 1; i < cfg.numDigits; i++) nums += Math.floor(Math.random() * 10).toString();
            session.numbers = nums;

            session.mathA = Math.floor(Math.random() * 5) + 2;
            session.mathB = Math.floor(Math.random() * 5) + 2;
            session.mathAns = session.mathA + session.mathB;
            return { phase: 'visuals' };
        },
        renderRound() {
            hideAll();
            el('feedback').innerText = '';
            el('status').innerText = 'مرحله ۱ از ۴';
            clock.after(() => beginVisuals(), 50);
        },
        validateRound() { return { correct: false }; },
        onTimeout() {},
        cleanup() { hideAll(); }
    };

    const ctl = GameController.create({
        game,
        advanceMs: 0,
        deps: {
            rounds: () => 1,
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                let msg = 'حافظه کاری تو فوق‌العاده است!';
                if (session.errorPhase === 'interference') msg = 'اعداد رو خوب یادت بود، فقط توی ریاضی کمی کند بودی!';
                else if (session.errorPhase === 'forgetting') msg = 'تصویر رو درست یادت بود، اما اعداد کمی سخت بود!';
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : msg, res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    memorySession = session;
    session.runner = { beginVisuals, beginNumbers, beginInterference, checkMath, checkRecall };

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// ============ پل‌های HTML (onclick های index.html) ============
function startMemoryVisuals() { if (memorySession && memorySession.runner) memorySession.runner.beginVisuals(); }
function startMemoryNumbers() { if (memorySession && memorySession.runner) memorySession.runner.beginNumbers(); }
function startMemoryInterference() { if (memorySession && memorySession.runner) memorySession.runner.beginInterference(); }
function checkMemoryMath() { if (memorySession && memorySession.runner) memorySession.runner.checkMath(); }
function checkMemoryNumbers() { if (memorySession && memorySession.runner) memorySession.runner.checkRecall(); }

// ============ Hooks ============
GAME_STARTERS.memory = startMemory;
GAME_PAUSE_HOOKS.memory = () => { if (memorySession && memorySession.ctl) memorySession.ctl.pause(); };
GAME_RESUME_HOOKS.memory = () => { if (memorySession && memorySession.ctl) memorySession.ctl.resume(); };
GAME_HINT_RESUME_HOOKS.memory = () => {
    if (!memorySession || !memorySession.ctl) return;
    memorySession.ctl.resume();
    memorySession.ctl.hint();
};
GAME_CLEANUP_HOOKS.memory = () => {
    if (memorySession && memorySession.ctl) memorySession.ctl.destroy();
    memorySession = null;
};
