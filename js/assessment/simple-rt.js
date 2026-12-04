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
    // v1.6.0: طول آزمون بر اساس گروه سنی
    // v1.6.1: ارزیابی تنبل (زمان buildRound) — نه در زمان لود فایل
    function isChild() {
        return (typeof state !== 'undefined' && state && state.ageGroup === 'child');
    }

    const CFG = {
        delayMinMs: 1000,
        delayMaxMs: 3000,
        // v1.6.6: تمرین کندتر — نمایش ۱۰۰۰ms و پنجرهٔ ۲۰۰۰ms
        get stimMs() { return (engineRef && engineRef.state && engineRef.state.phase === 'practice') ? 1000 : 500; },
        get responseWindowMs() { return (engineRef && engineRef.state && engineRef.state.phase === 'practice') ? 2000 : 1500; },
        practiceRounds: 3,        // ⛔ ثبت نمی‌شود
        get testRounds() { return isChild() ? 30 : 60; },
        goRatio: 0.7,             // ۷۰٪ Go · ۳۰٪ No-Go
        minValidRtMs: 100,        // RT کمتر از این = premature مشکوک
        practicePassRatio: 0.75,  // v1.5.0: آستانهٔ قبولی تمرین
        practiceMaxRetries: 2,    // حداکثر ۳ تلاش (۱ + ۲ تکرار)
        get blockSize() { return isChild() ? 10 : 20; },   // v1.6.0
        get restMs() { return 10000; }   // v1.8.6   // v1.6.1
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

        // v1.6.6: فقط محو شدن محرک
        timers.push(clock.after(function () {
            if (locked) return;
            stimulusOn = false;
            paintStimulus(false);
        }, CFG.stimMs));

        // v1.6.6: بسته شدن پنجرهٔ پاسخ → ثبت نتیجه
        timers.push(clock.after(function () {
            if (locked) return;
            locked = true;
            stimulusOn = false;
            paintStimulus(false);

            if (currentIsGo) {
                engineRef.recordTrial(null, false, 'miss', { isGo: true, responded: false, stimMs: CFG.stimMs });
            } else {
                engineRef.recordTrial(null, true, null, { isGo: false, responded: false, stimMs: CFG.stimMs });
            }
        }, CFG.responseWindowMs));
    }

    // -------------------------------------------------
    // پاسخ کاربر
    // -------------------------------------------------
    function respond() {
        if (!engineRef || locked) return;
        // v1.8.6: کلیک پیش از محرک = پاسخ زودهنگام (ثبت می‌شود)
        if (!stimulusOn) {
            engineRef.recordTrial(0, false, 'premature', { premature: true, isGo: currentIsGo });
            return;
        }
        // v1.6.6: فقط داخل پنجرهٔ پاسخ معتبر است
        if (engineRef.now() - onsetAt > CFG.responseWindowMs) return;

        const rt = Math.max(0, engineRef.now() - onsetAt);
        locked = true;
        stimulusOn = false;
        paintStimulus(false);

        if (currentIsGo) {
            {
                engineRef.recordTrial(rt, true, null,
                    { isGo: true, responded: true, stimMs: CFG.stimMs });
                playSound('correct');
            }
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
        get practiceRounds() { return CFG.practiceRounds; },
        get practicePassRatio() { return CFG.practicePassRatio; },
        get practiceMaxRetries() { return CFG.practiceMaxRetries; },
        get blockSize() { return CFG.blockSize; },
        get restMs() { return CFG.restMs; },
        get testRounds() { return CFG.testRounds; },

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
