// =====================================================
// GO / NO-GO — سرعت پردازش و کنترل بازدارنده (بزرگسال)
// v1.4.4: ارتقا از Simple RT به Go/No-Go
// مرجع: Donders (1868); Barkley (1997)
//   Go   = دایرهٔ سبز  → باید کلیک شود
//   No-Go = مربع قرمز  → نباید کلیک شود
//   تأخیر تصادفی ۱۰۰۰–۳۰۰۰ms · نمایش محرک ۵۰۰ms
//   ۳ دور تمرینی که در نتایج علمی ثبت نمی‌شود
// =====================================================
(function () {
    'use strict';

    const KEY = 'srt';

    const CFG = {
        delayMinMs: 1000,
        delayMaxMs: 3000,
        stimMs: 500,              // مدت نمایش محرک = پنجرهٔ پاسخ
        practiceRounds: 3,        // ⛔ ثبت نمی‌شود
        testRounds: 60,
        goRatio: 0.7,             // ۷۰٪ Go · ۳۰٪ No-Go
        minValidRtMs: 100,        // RT کمتر از این = premature مشکوک
        practicePassRatio: 0.75,  // v1.5.0: آستانهٔ قبولی تمرین
        practiceMaxRetries: 2,    // حداکثر ۳ تلاش (۱ + ۲ تکرار)
        blockSize: 20,            // v1.5.1: بلوک‌بندی آزمون
        restMs: 20000             // استراحت بین‌بلوکی
    };

    let timers = [];
    let engineRef = null;
    let stimulusOn = false;
    let currentIsGo = false;
    let onsetAt = 0;
    let locked = false;

    function clearTimers() {
        timers.forEach(function (id) { try { clock.cancel(id); } catch (e) {} });
        timers = [];
    }

    function paintStimulus(on) {
        const dot = document.getElementById('asm-srt-dot');
        if (!dot) return;
        if (!on) {
            dot.className = 'asm-srt-dot';
            return;
        }
        dot.className = 'asm-srt-dot is-on ' + (currentIsGo ? 'is-go' : 'is-nogo');
    }

    // -------------------------------------------------
    // نمایش محرک و بستن پنجرهٔ پاسخ
    // -------------------------------------------------
    function showStimulus(round) {
        stimulusOn = true;
        currentIsGo = !!round.isGo;
        onsetAt = engineRef.markStimulusOnset();

        paintStimulus(true);
        const hint = document.getElementById('asm-srt-hint');
        if (hint) hint.innerText = '';

        timers.push(clock.after(function () {
            if (locked) return;
            locked = true;
            stimulusOn = false;
            paintStimulus(false);

            if (currentIsGo) {
                // Go بدون پاسخ → از قلم افتاده
                engineRef.recordTrial(null, false, 'miss', { isGo: true, responded: false, stimMs: CFG.stimMs });
            } else {
                // No-Go بدون کلیک → سرکوب موفق (پاسخ درست)
                engineRef.recordTrial(null, true, null, { isGo: false, responded: false, stimMs: CFG.stimMs });
            }
        }, CFG.stimMs));
    }

    // -------------------------------------------------
    // پاسخ کاربر
    // -------------------------------------------------
    function respond() {
        if (!engineRef || locked) return;

        // v1.4.9: کلیک پیش از ظهور محرک = پاسخ زودهنگام (ثبت خطا، بدون بازخورد)
        if (!stimulusOn) {
            engineRef.recordTrial(0, false, 'premature', { premature: true, isGo: currentIsGo });
            return;
        }

        const rt = Math.max(0, engineRef.now() - onsetAt);
        locked = true;
        stimulusOn = false;
        paintStimulus(false);

        const tooFast = rt < CFG.minValidRtMs;

        if (currentIsGo) {
            engineRef.recordTrial(rt, !tooFast, tooFast ? 'premature' : null,
                { isGo: true, responded: true, stimMs: CFG.stimMs, tooFast: tooFast });
            playSound(!tooFast ? 'correct' : 'wrong');
        } else {
            // کلیک روی No-Go → هشدار کاذب
            engineRef.recordTrial(rt, false, 'false_alarm',
                { isGo: false, responded: true, stimMs: CFG.stimMs });
            playSound('wrong');
        }
    }

    // -------------------------------------------------
    // تعریف بازی
    // -------------------------------------------------
    const game = {
        key: KEY,
        domain: 'processing_speed',
        name: 'واکنش سریع',
        practiceRounds: CFG.practiceRounds,
        practicePassRatio: CFG.practicePassRatio, practiceMaxRetries: CFG.practiceMaxRetries,
        blockSize: CFG.blockSize, restMs: CFG.restMs,
        testRounds: CFG.testRounds,

        instructionsHtml: function () {
            return '<h2>واکنش سریع (Go / No-Go)</h2>' +
                '<p><strong>دایرهٔ سبز</strong> دیدی؟ در سریع‌ترین زمان ممکن ضربه بزن.</p>' +
                '<p><strong>مربع قرمز</strong> دیدی؟ <em>هیچ</em> کاری نکن — ضربه نزن.</p>' +
                '<p>هر محرک نیم‌ثانیه روی صفحه است؛ فقط در همان لحظه ضربه حساب می‌شود.</p>' +
                '<p>قبل از ظاهر شدن محرک ضربه نزن — نادیده گرفته می‌شود.</p>' +
                '<p class="asm-hint">ابتدا ۳ دور تمرین، سپس ۶۰ دور آزمون در ۳ بلوک. زمان واکنش با دقت میلی‌ثانیه ثبت می‌شود.</p>' +
                '<p class="asm-hint">⏱ زمان تقریبی: ۳ تا ۵ دقیقه</p>';
        },

        buildRound: function (cfg, engine) {
            if (engine) engineRef = engine;
            const delay = CFG.delayMinMs + Math.random() * (CFG.delayMaxMs - CFG.delayMinMs);
            // توازن: هر کوشش سوم حتماً No-Go (~۳۳٪)
            const forceNoGo = !!(engine && engine.state.trialIndex % 3 === 2);
            const isGo = forceNoGo ? false : (Math.random() < CFG.goRatio);
            return {
                delayMs: Math.round(delay),
                stimMs: CFG.stimMs,
                isGo: isGo
            };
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

            timers.push(clock.after(function () { showStimulus(round); }, round.delayMs));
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
