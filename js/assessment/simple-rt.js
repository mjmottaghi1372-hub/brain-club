// =====================================================
// SIMPLE REACTION TIME (SRT) — سرعت پردازش (بزرگسال)
// مرجع: Deary, Johnson & Starr (2010); Dinges & Powell (1985) — PVT
//   تأخیر تصادفی ۱۰۰۰–۳۰۰۰ms → محرک → ثبت RT خالص
//   ۳ دور تمرینی که در نتایج علمی ثبت نمی‌شود
// =====================================================
(function () {
    'use strict';

    const KEY = 'srt';

    const CFG = {
        delayMinMs: 1000,
        delayMaxMs: 3000,
        responseWindowMs: 2000,   // بعد از آن = lapse
        practiceRounds: 3,        // ⛔ ثبت نمی‌شود
        testRounds: 12,
        minValidRtMs: 100         // RT کمتر از این = premature مشکوک
    };

    let timers = [];
    let engineRef = null;
    let stimulusOn = false;
    let onsetAt = 0;
    let locked = false;

    function clearTimers() {
        timers.forEach(function (id) { try { clock.cancel(id); } catch (e) {} });
        timers = [];
    }

    // -------------------------------------------------
    // نمایش محرک
    // -------------------------------------------------
    function showStimulus(stage) {
        stimulusOn = true;
        onsetAt = engineRef.markStimulusOnset();

        const dot = document.getElementById('asm-srt-dot');
        if (dot) dot.classList.add('is-on');
        const hint = document.getElementById('asm-srt-hint');
        if (hint) hint.innerText = '';

        // پنجرهٔ پاسخ
        timers.push(clock.after(function () {
            if (locked) return;
            locked = true;
            stimulusOn = false;
            if (dot) dot.classList.remove('is-on');
            engineRef.recordTrial(null, false, 'lapse', { delayMs: null });
        }, CFG.responseWindowMs));
    }

    // -------------------------------------------------
    // پاسخ کاربر
    // -------------------------------------------------
    function respond() {
        if (!engineRef || locked) return;

        if (!stimulusOn) {
            // کلیک قبل از محرک (یا در فاصلهٔ بین دو دور)
            if (engineRef.state.phase !== 'practice' && engineRef.state.phase !== 'test') return;
            locked = true;
            engineRef.recordTrial(null, false, 'premature', {});
            return;
        }

        const rt = Math.max(0, engineRef.now() - onsetAt);
        locked = true;
        stimulusOn = false;

        const dot = document.getElementById('asm-srt-dot');
        if (dot) dot.classList.remove('is-on');
        if (dot) {
            dot.classList.add('is-hit');
            timers.push(clock.after(function () { dot.classList.remove('is-hit'); }, 200));
        }

        // RT غیرممکن (خیلی کوتاه) به‌عنوان پاسخ زودهنگام علامت می‌خورد
        const tooFast = rt < CFG.minValidRtMs;
        engineRef.recordTrial(rt, !tooFast, tooFast ? 'premature' : null, {
            delayMs: null, tooFast: tooFast
        });
    }

    // -------------------------------------------------
    // تعریف بازی
    // -------------------------------------------------
    const game = {
        key: KEY,
        domain: 'processing_speed',
        name: 'واکنش سریع',
        practiceRounds: CFG.practiceRounds,
        testRounds: CFG.testRounds,

        instructionsHtml: function () {
            return '<h2>واکنش سریع</h2>' +
                '<p>یک ضربدر در وسط صفحه می‌بینی. به آن نگاه کن.</p>' +
                '<p><strong>به‌محض اینکه یک دایرهٔ رنگی ظاهر شد، در سریع‌ترین زمان ممکن روی صفحه ضربه بزن.</strong></p>' +
                '<p>قبل از ظاهر شدن دایره ضربه نزن — آن دور خطا حساب می‌شود.</p>' +
                '<p class="asm-hint">ابتدا ۳ دور تمرین، سپس ۱۲ دور آزمون. زمان واکنش با دقت میلی‌ثانیه ثبت می‌شود.</p>';
        },

        buildRound: function () {
            const delay = CFG.delayMinMs + Math.random() * (CFG.delayMaxMs - CFG.delayMinMs);
            return { delayMs: Math.round(delay), responseWindowMs: CFG.responseWindowMs };
        },

        renderRound: function (round, engine) {
            engineRef = engine;
            clearTimers();
            locked = false;
            stimulusOn = false;
            onsetAt = 0;

            const stage = document.getElementById('asm-stage');
            if (!stage) return;

            stage.innerHTML =
                '<div class="asm-srt-wrap" onclick="window.__srtTap()" role="button" tabindex="0" ' +
                    'aria-label="محیط واکنش — ضربه بزن"' +
                    ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window.__srtTap();}">' +
                    '<div class="asm-srt-cross" aria-hidden="true">+</div>' +
                    '<div class="asm-srt-dot" id="asm-srt-dot" aria-hidden="true"></div>' +
                    '<div class="asm-srt-hint" id="asm-srt-hint">آماده باش…</div>' +
                '</div>';

            // محرک پس از تأخیر تصادفی
            timers.push(clock.after(function () { showStimulus(stage); }, round.delayMs));
        },

        cleanup: function () {
            clearTimers();
            stimulusOn = false;
        }
    };

    window.__srtTap = respond;

    if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);

    window.srtSession = {
        game: game,
        CFG: CFG,
        get engine() { return AssessmentEngine.active; }
    };
})();
