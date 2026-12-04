// =====================================================
// CORSI BLOCK — ارزیابی حافظهٔ کاری فضایی (کودک)
// مرجع: Corsi (1972); Kessels et al. (2000)
//   ۹ بلوک · نمایش توالی · بازتولید ترتیب
//   ۲ دور تمرینی (span=۲) که در نتایج علمی ثبت نمی‌شود
// =====================================================
(function () {
    'use strict';

    const KEY = 'corsi';
    // v1.6.0: طول آزمون بر اساس گروه سنی
    // v1.6.1: ارزیابی تنبل (زمان buildRound) — نه در زمان لود فایل
    function isChild() {
        return (typeof state !== 'undefined' && state && state.ageGroup === 'child');
    }

    const CFG = {
        showMs: 500,          // روشن‌بودن هر بلوک
        gapMs: 500,           // فاصلهٔ تاریک بین بلوک‌ها
        turnDelayMs: 200,   // v1.6.6     // مکث بعد از آخرین بلوک تا فعال‌شدن کلیک
        practiceRounds: 2,    // ⛔ ثبت نمی‌شود
        practicePassRatio: 0.75,   // v1.5.3: آستانهٔ قبولی تمرین
        practiceMaxRetries: 2,
        practiceSpan: 2,
        // v1.4.9: staircase — ۲ درست متوالی ⟹ پلهٔ بعد · ۱ نادرست ⟹ پایان آزمون
        startSpan: 3,
        maxSpan: 9,
        trialsPerSpan: 2,
        blockCount: 9,
        feedbackMs: 500
    };

    // چیدمان نامنظم استاندارد Corsi (Kessels et al., 2000) — درصدی
    // فاصله‌های نایکسان تا نشانه‌های فضاییِ دیداری قابل تفکیک بمانند
    const LAYOUT = [
        { top: 10, left: 8 },   // ۱
        { top: 4, left: 40 },   // ۲
        { top: 13, left: 72 },  // ۳
        { top: 34, left: 24 },  // ۴
        { top: 28, left: 56 },  // ۵
        { top: 40, left: 76 },  // ۶
        { top: 66, left: 6 },   // ۷
        { top: 70, left: 42 },  // ۸
        { top: 62, left: 70 }   // ۹
    ];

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
    // v1.4.9: state داخلی staircase (منبع حقیقت پله، نه trialIndex)
    let curSpan = CFG.startSpan;
    let consecCorrect = 0;
    let consecErrors = 0;
    let lastPhase = null;
    let userInput = [];
    let tapTimes = [];        // v1.4.8: زمان دقیق هر کلیک برای محاسبهٔ ITI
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
        tapTimes = [];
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

        // v1.4.8: فاصلهٔ بین کلیک‌ها (Inter-Tap Interval)
        const relTaps = tapTimes.map(function (t) {
            return Math.round((t - inputStartAt) * 100) / 100;
        });
        const iti = [];
        for (let k = 1; k < relTaps.length; k++) {
            iti.push(Math.round((relTaps[k] - relTaps[k - 1]) * 100) / 100);
        }
        const itiMean = iti.length
            ? Math.round((iti.reduce(function (a, b) { return a + b; }, 0) / iti.length) * 100) / 100
            : null;

        // v1.4.9: staircase — ۲ دقتِ متوالی ⟹ پلهٔ بعد؛ ۱ خطا ⟹ توقف آزمون
        let endTest = false;
        if (phase === 'test') {
            if (correct) {
                consecCorrect++;
                consecErrors = 0;
                if (consecCorrect >= CFG.trialsPerSpan) {
                    curSpan = Math.min(CFG.maxSpan, curSpan + 1);
                    consecCorrect = 0;
                }
            } else {
                consecCorrect = 0;
                consecErrors++;
                if (consecErrors >= 2) endTest = true;
            }
        }

        engineRef.recordTrial(rt, correct, errorType, {
            span: sequence.length,
            sequence: sequence.slice(),
            response: userInput.slice(),
            firstMismatch: firstMismatch,
            tapTimes: relTaps,
            iti: iti,
            itiMean: itiMean
        });

        // پایان آزمون پس از ثبت پاسخ آخر (پلهٔ نهایی = آخرین span با ≥۱ پاسخ درست)
        if (endTest && engineRef.state.phase !== 'done') engineRef.end('completed');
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
        tapTimes.push(engineRef.now());   // v1.4.8: ثبت زمان کلیک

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
        get practiceRounds() { return CFG.practiceRounds; },
        get practicePassRatio() { return CFG.practicePassRatio; },
        get practiceMaxRetries() { return CFG.practiceMaxRetries; },
        // v1.4.8: سقف ایمنی ۱۴ دور (Span ۳ تا ۹ × ۲ کوشش) — پایان زودهنگام پله‌ای
        get testRounds() { return isChild() ? 8 : 14; },

        instructionsHtml: function () {
            return '<h2>توالی بلوک‌ها</h2>' +
                '<p>۹ مربع می‌بینی. چند مربع به‌ترتیب روشن می‌شوند.</p>' +
                '<p><strong>بعد از پایان نمایش، همان مربع‌ها را به همان ترتیبی که روشن شدند لمس کن.</strong></p>' +
                '<p>ترتیب مهم است؛ اگر جابه‌جا لمس کنی، آن دور حساب نمی‌شود.</p>' +
                '<p class="asm-hint">ابتدا ۲ دور تمرین با توالی کوتاه، بعد آزمون پله‌ای تا سقف ۱۴ دور.</p>' +
                '<p class="asm-hint">⏱ زمان تقریبی: ۳ تا ۵ دقیقه</p>';
        },

        buildRound: function (cfg, engine) {
            // v1.4.2: ریست حالت ماژول در شروع هر نشست/فاز تازه
            const freshSession = (engineRef !== engine);
            if (freshSession) { clearTimers(); current = null; userInput = []; }
            engineRef = engine;

            const newPhase = engine.state.phase;
            // v1.4.9: ریست staircase در نشست تازه یا تغییر فاز
            if (freshSession || newPhase !== lastPhase) {
                curSpan = CFG.startSpan;
                consecCorrect = 0;
                consecErrors = 0;
                lastPhase = newPhase;
            }
            phase = newPhase;

            const span = (phase === 'practice')
                ? CFG.practiceSpan
                : Math.min(CFG.maxSpan, curSpan);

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
                // v1.4.8: مختصات درصدی نیازمند بستر موقعیت‌دار و ابعاد مربع است
                '<div class="asm-corsi-grid" role="group" aria-label="بلوک‌ها" ' +
                'style="position:relative; aspect-ratio:1/1;">';

            for (let i = 0; i < CFG.blockCount; i++) {
                const pos = LAYOUT[i];
                html += '<button type="button" class="asm-corsi-block" ' +
                    'style="position:absolute; width:18%; top:' + pos.top + '%; left:' + pos.left + '%;" ' +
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
