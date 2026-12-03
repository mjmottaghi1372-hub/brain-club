// =====================================================
// CORSI BLOCK — ارزیابی حافظهٔ کاری فضایی (کودک)
// مرجع: Corsi (1972); Kessels et al. (2000)
//   ۹ بلوک · نمایش توالی · بازتولید ترتیب
//   ۲ دور تمرینی (span=۲) که در نتایج علمی ثبت نمی‌شود
// =====================================================
(function () {
    'use strict';

    const KEY = 'corsi';

    const CFG = {
        showMs: 650,          // روشن‌بودن هر بلوک
        gapMs: 260,           // فاصلهٔ تاریک بین بلوک‌ها
        turnDelayMs: 600,     // مکث بعد از آخرین بلوک تا فعال‌شدن کلیک
        practiceRounds: 2,    // ⛔ ثبت نمی‌شود
        practiceSpan: 2,
        // آزمون: span صعودی، ۲ کوشش در هر طول
        testSpans: [3, 3, 4, 4, 5, 5, 6, 6],
        blockCount: 9,
        feedbackMs: 500
    };

    // چیدمان غیرشبکه‌ای استاندارد (درصدی)
    // v1.4.4: شبکهٔ منظم ۳×۳ (مانند صفحه‌کلید) — فاصلهٔ بصری یکسان
    const LAYOUT = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const GRID_COLS = 3;

    // -------------------------------------------------
    // نمونه‌گیری توالی بدون تکرار بلوک
    // -------------------------------------------------
    function sampleSequence(span, rng) {
        const r = rng || Math.random;
        const pool = [];
        for (let i = 0; i < CFG.blockCount; i++) pool.push(i);
        // Fisher–Yates جزئی
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        return pool.slice(0, Math.max(1, Math.min(span, CFG.blockCount)));
    }

    let timers = [];
    let engineRef = null;
    let phase = 'practice';
    let current = null;       // { sequence, span }
    let userInput = [];
    let inputStartAt = 0;
    let locked = true;

    function clearTimers() {
        timers.forEach(function (id) { try { clock.cancel(id); } catch (e) {} });
        timers = [];
    }

    // -------------------------------------------------
    // نمایش توالی روی بلوک‌ها
    // -------------------------------------------------
    function presentSequence() {
        const grid = document.getElementById('asm-stage');
        if (!grid) return;
        const blocks = grid.querySelectorAll('.asm-corsi-block');

        let i = 0;

        function step() {
            if (i >= current.sequence.length) {
                // پایان نمایش → پیام «نوبت توست» سپس فعال‌سازی کلیک
                const hint = document.getElementById('asm-corsi-hint');
                if (hint) {
                    hint.innerText = 'حالا نوبت توست';
                    hint.classList.add('is-turn');
                }
                timers.push(clock.after(beginInput, CFG.turnDelayMs));
                return;
            }
            const idx = current.sequence[i];
            const blk = blocks[idx];
            if (blk) blk.classList.add('is-on');

            timers.push(clock.after(function () {
                if (blk) blk.classList.remove('is-on');
            }, CFG.showMs));

            i++;
            // ✅ v1.4.4: تأخیر ثابت و نسبی — بدون انباشت (باگ درِیفت زمان‌بندی)
            timers.push(clock.after(step, CFG.showMs + CFG.gapMs));
        }

        const hint = document.getElementById('asm-corsi-hint');
        if (hint) { hint.innerText = 'تماشا کن…'; hint.classList.remove('is-turn'); }
        locked = true;
        step();
    }

    // فعال‌سازی ورودی کاربر بعد از پیام «نوبت توست»
    function beginInput() {
        const hint = document.getElementById('asm-corsi-hint');
        if (hint) {
            hint.innerText = 'حالا به همان ترتیب لمس کن';
            hint.classList.remove('is-turn');
        }
        userInput = [];
        inputStartAt = engineRef ? engineRef.now() : 0;
        locked = false;
    }

    // -------------------------------------------------
    // ثبت پاسخ کاربر
    // -------------------------------------------------
    function submitSequence() {
        if (!engineRef || locked) return;
        locked = true;

        const rt = Math.max(0, engineRef.now() - inputStartAt);
        const sequence = current.sequence;
        let firstMismatch = -1;
        for (let i = 0; i < sequence.length; i++) {
            if (userInput[i] !== sequence[i]) { firstMismatch = i; break; }
        }
        const correct = userInput.length === sequence.length && firstMismatch === -1;

        let errorType = null;
        if (!correct) {
            if (userInput.length < sequence.length) errorType = 'omission';
            else if (userInput.length > sequence.length) errorType = 'commission';
            else errorType = 'order';
        }

        engineRef.recordTrial(rt, correct, errorType, {
            span: sequence.length,
            sequence: sequence.slice(),
            response: userInput.slice(),
            firstMismatch: firstMismatch
        });
    }

    // -------------------------------------------------
    // ورودی کاربر (کلیک روی بلوک)
    // -------------------------------------------------
    function onBlockTap(index) {
        if (!engineRef || locked) return;
        const blocks = document.querySelectorAll('.asm-corsi-block');
        const blk = blocks[index];
        if (blk) {
            blk.classList.add('is-picked');
            timers.push(clock.after(function () { blk.classList.remove('is-picked'); }, 180));
        }
        playSound('click');
        userInput.push(index);

        if (userInput.length >= current.sequence.length) {
            // کمی مکث برای دیدن آخرین انتخاب
            timers.push(clock.after(submitSequence, 220));
        }
    }

    // -------------------------------------------------
    // تعریف بازی
    // -------------------------------------------------
    const game = {
        key: KEY,
        domain: 'working_memory',
        name: 'توالی بلوک‌ها',
        practiceRounds: CFG.practiceRounds,
        testRounds: CFG.testSpans.length,

        instructionsHtml: function () {
            return '<h2>توالی بلوک‌ها</h2>' +
                '<p>۹ مربع می‌بینی. چند مربع به‌ترتیب روشن می‌شوند.</p>' +
                '<p><strong>بعد از پایان نمایش، همان مربع‌ها را به همان ترتیبی که روشن شدند لمس کن.</strong></p>' +
                '<p>ترتیب مهم است؛ اگر جابه‌جا لمس کنی، آن دور حساب نمی‌شود.</p>' +
                '<p class="asm-hint">ابتدا ۲ دور تمرین با توالی کوتاه، بعد ۸ دور آزمون اصلی.</p>';
        },

        buildRound: function (cfg, engine) {
            // v1.4.2: ریست حالت ماژول در شروع هر نشست/فاز تازه
            const freshSession = (engineRef !== engine);
            if (freshSession) { clearTimers(); current = null; userInput = []; }
            engineRef = engine;
            phase = engine.state.phase;

            const span = (phase === 'practice')
                ? CFG.practiceSpan
                : CFG.testSpans[Math.min(engine.state.trialIndex, CFG.testSpans.length - 1)];

            current = { sequence: sampleSequence(span), span: span };
            userInput = [];
            locked = true;
            // sequence در round می‌ماند (در DOM نیست) تا تست بتواند تعامل واقعی را درایو کند
            return { span: span, phase: phase, blocks: CFG.blockCount, sequence: current.sequence.slice() };
        },

        renderRound: function (round, engine) {
            engineRef = engine;
            clearTimers();

            const stage = document.getElementById('asm-stage');
            if (!stage) return;

            let html = '<div class="asm-corsi-hint" id="asm-corsi-hint">' +
                (round.phase === 'practice' ? 'تمرین — ' : '') +
                'طول توالی: ' + toFa(round.span) + '</div>' +
                '<div class="asm-corsi-grid" role="group" aria-label="بلوک‌ها">';

            for (let i = 0; i < CFG.blockCount; i++) {
                html += '<button type="button" class="asm-corsi-block" ' +
                    'data-index="' + i + '" ' +
                    'aria-label="بلوک ' + toFa(i + 1) + '" ' +
                    'onclick="window.__corsiTap(' + i + ')"></button>';
            }
            html += '</div>';
            stage.innerHTML = html;

            // شروع نمایش با کمی تأخیر تا چیدمان پایدار شود
            timers.push(clock.after(presentSequence, 450));
        },

        cleanup: function () { clearTimers(); }
    };

    window.__corsiTap = onBlockTap;

    if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);

    window.corsiSession = {
        game: game,
        CFG: CFG,
        LAYOUT: LAYOUT,
        sampleSequence: sampleSequence,
        get engine() { return AssessmentEngine.active; }
    };
})();
