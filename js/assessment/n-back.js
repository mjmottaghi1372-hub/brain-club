// =====================================================
// N-BACK (2-Back) — حافظهٔ کاری (بزرگسال)
// مرجع: Kirchner (1958); Jaeggi et al. (2008)
//   ۴ شکل · اگر محرک با ۲ مرحله قبل یکسان بود → «تطابق»
//   محرک ۵۰۰ms · SOA ۲۰۰۰ms (onset → onset)
//   ۶ دور تمرینی (⛔ ثبت نمی‌شود) + ۲۴ دور آزمون
// =====================================================
(function () {
    'use strict';

    const KEY = 'n-back';
    // v1.6.0: طول آزمون بر اساس گروه سنی
    // v1.6.1: ارزیابی تنبل (زمان buildRound) — نه در زمان لود فایل
    function isChild() {
        return (typeof state !== 'undefined' && state && state.ageGroup === 'child');
    }

    const CFG = {
        n: 1,                  // v1.4.4: ۱-Back (۲-Back برای شروع سخت بود)
        stimMs: 500,           // مدت نمایش محرک
        soaMs: 2000,           // onset → onset
        practiceRounds: 6,     // ⛔ ثبت نمی‌شود
        get testRounds() { return isChild() ? 24 : 40; },   // v1.6.7
        targetRate: 0.30,      // ~۳۰٪ محرک‌ها هدف
        lureRate: 0.22,        // v1.4.9: ~۲۲٪ محرک‌های فریبنده (Jaeggi)
        get blockRounds() { return isChild() ? 15 : 30; },   // v1.6.0
        adaptiveUp: 1.5,           // d′ ≥ ۱٫۵ ⟹ رفتن به ۲-Back
        adaptiveDown: 0.5,         // d′ < ۰٫۵ ⟹ توقف
        practicePassRatio: 0.75,   // v1.5.0: آستانهٔ قبولی تمرین
        practiceMaxRetries: 2,    // حداکثر ۳ تلاش (۱ + ۲ تکرار)
        get blockSize() { return isChild() ? 24 : 40; },   // v1.6.7: یک بلوک، بدون استراحت
        restMs: 10000,            // v1.8.6: استراحت ۱۰ ثانیه‌ای
        feedbackMs: 600
    };

    // ۴ شکل هندسی ساده (SVG inline، بدون ایموجی)
    const SHAPES = [
        { id: 'circle',   svg: '<circle cx="24" cy="24" r="15"/>' },
        { id: 'square',   svg: '<rect x="9" y="9" width="30" height="30" rx="4"/>' },
        { id: 'triangle', svg: '<path d="M24 8 L40 37 L8 37 Z"/>' },
        { id: 'diamond',  svg: '<path d="M24 7 L40 24 L24 41 L8 24 Z"/>' }
    ];

    // -------------------------------------------------
    // تولید توالی: دو محرک اول همیشه غیرهدف‌اند (استاندارد ۲-Back)
    // -------------------------------------------------
    function makeSequence(len, n, rate, rng) {
        const r = rng || Math.random;
        const lureRate = (rate >= 0.45) ? 0.20 : CFG.lureRate;   // تمرین: فریب کمتر

        const trials = Math.max(0, len - n);
        const nTargets = Math.round(trials * rate);              // v1.6.7: دقیقاً همین تعداد، بدون افزودنی
        const nLures = Math.min(Math.round(trials * lureRate), trials - nTargets);

        // v1.4.9: نقشهٔ نقش‌ها (هدف/فریب/خنثی) از پیش تعیین و درهم‌ریزی می‌شود
        const plan = [];
        for (let k = 0; k < nTargets; k++) plan.push('target');
        for (let k = 0; k < nLures; k++) plan.push('lure');
        while (plan.length < trials) plan.push('neutral');
        for (let i = plan.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            const t = plan[i]; plan[i] = plan[j]; plan[j] = t;
        }

        const seq = [];
        for (let i = 0; i < len; i++) {
            if (i < n) {
                // محرک‌های آغازین (prime) همیشه غیرهدف
                seq.push({ shape: Math.floor(r() * SHAPES.length), isTarget: false, isLure: false });
                continue;
            }

            let kind = plan[i - n] || 'neutral';
            const prevN = seq[i - n].shape;

            // شکل‌های ممنوع: هدف ناخواسته (n) و فریب ناخواسته (n-1 / n+1)
            const forbid = {};
            forbid[prevN] = true;
            const offsets = [n - 1, n + 1];
            for (let oi = 0; oi < offsets.length; oi++) {
                const off = offsets[oi];
                if (off >= 1 && i - off >= 0) forbid[seq[i - off].shape] = true;
            }

            let shape = -1, isLure = false;

            if (kind === 'target') {
                shape = prevN;                                   // برابر با n مرحله قبل
            } else if (kind === 'lure') {
                const cands = [];
                for (let oi = 0; oi < offsets.length; oi++) {
                    const off = offsets[oi];
                    if (off >= 1 && i - off >= 0 && seq[i - off].shape !== prevN) {
                        cands.push(seq[i - off].shape);          // برابر با n-1 یا n+1، نه n
                    }
                }
                if (cands.length) {
                    shape = cands[Math.floor(r() * cands.length)];
                    isLure = true;
                } else {
                    kind = 'neutral';                            // فریب ممکن نشد → خنثی
                }
            }

            if (shape === -1) {
                const pool = [];
                for (let k = 0; k < SHAPES.length; k++) if (!forbid[k]) pool.push(k);
                if (!pool.length) {
                    for (let k = 0; k < SHAPES.length; k++) if (k !== prevN) pool.push(k);
                }
                shape = pool[Math.floor(r() * pool.length)];
                isLure = false;
            }

            seq.push({ shape: shape, isTarget: shape === prevN, isLure: isLure });
        }
        return seq;
    }

    // تضمین حداقل چند هدف در تمرین تا کاربر تجربهٔ «تطابق» را ببیند
    function ensureTargets(sequence, n, minTargets) {
        let have = sequence.filter(function (s) { return s.isTarget; }).length;
        for (let i = sequence.length - 1; i >= n && have < minTargets; i--) {
            if (sequence[i].isTarget) continue;
            sequence[i].shape = sequence[i - n].shape;
            sequence[i].isTarget = true;
            have++;
        }
        return sequence;
    }

    let timers = [];
    let blockLevel = 1;      // v1.5.7: ۱ = بلوک ۱-Back · ۲ = بلوک ۲-Back یا پایان
    let forceRebuild = false;
    let engineRef = null;
    let seq = [];
    let idx = 0;              // ایندکس محرک فعلی
    let phaseOfSeq = null;    // 'practice' | 'test'
    let pending = null;       // { rt } — پاسخ بافرشده در طول SOA
    let answered = false;

    function clearTimers() {
        timers.forEach(function (id) { try { clock.cancel(id); } catch (e) {} });
        timers = [];
    }

    function setFeedback(text, ok) {
        const fb = document.getElementById('asm-feedback');
        if (!fb) return;
        fb.innerText = text || '';
        fb.className = 'asm-feedback ' + (text ? (ok ? 'ok' : 'bad') : '');
        if (text) {
            timers.push(clock.after(function () {
                if (fb) { fb.innerText = ''; fb.className = 'asm-feedback'; }
            }, CFG.feedbackMs));
        }
    }

    // -------------------------------------------------
    // نمایش یک محرک + بستن پنجرهٔ پاسخ در پایان SOA
    // -------------------------------------------------
    function showStimulus() {
        const stage = document.getElementById('asm-stage');
        if (!stage) return;

        const item = seq[idx];
        if (!item) return;

        pending = null;
        answered = false;

        const onset = engineRef.markStimulusOnset();

        stage.innerHTML =
            '<div class="asm-nb-wrap">' +
                '<div class="asm-nb-card" data-on="1" id="asm-nb-card">' +
                    '<svg viewBox="0 0 48 48" class="asm-nb-shape" fill="currentColor" aria-hidden="true">' +
                        SHAPES[item.shape].svg +
                    '</svg>' +
                '</div>' +
                '<button type="button" class="asm-match-btn" id="asm-nb-match" ' +
                    'onclick="window.__nbackMatch()">تطابق</button>' +
                '<div class="asm-nb-meta">' +
                    toFa(Math.min(idx - CFG.n + 1, (phaseOfSeq === 'practice' ? CFG.practiceRounds : CFG.testRounds))) +
                    ' / ' +
                    toFa(phaseOfSeq === 'practice' ? CFG.practiceRounds : CFG.testRounds) +
                '</div>' +
            '</div>';

        // خاموش‌شدن محرک
        timers.push(clock.after(function () {
            const card = document.getElementById('asm-nb-card');
            if (card) card.setAttribute('data-on', '0');
        }, CFG.stimMs));

        // پایان پنجرهٔ پاسخ → ثبت تریال
        timers.push(clock.after(function () {
            const rt = (pending && pending.rt !== undefined) ? Math.max(0, pending.rt - onset) : null;
            const isTarget = !!item.isTarget;
            const pressed = !!pending;

            let correct, errorType;
            if (isTarget && pressed) { correct = true; errorType = null; }               // Hit
            else if (isTarget && !pressed) { correct = false; errorType = 'miss'; }      // Miss
            else if (!isTarget && pressed) { correct = false; errorType = 'false_alarm'; } // FA
            else { correct = true; errorType = null; }                                   // CR

            if (phaseOfSeq === 'practice') {
                // v1.4.4/v1.5.7: بازخورد صریح برای «پاسخ ندادن»
                if (!pressed) {
                    setFeedback(isTarget
                        ? '➖ پاسخ ندادی — این یکی تطابق بود'
                        : '➖ پاسخ ندادی — این یکی تطابق نبود',
                        !isTarget);
                } else if (isTarget) {
                    setFeedback('✅ آفرین — این تطابق بود، زدنش درست بود', true);
                } else {
                    setFeedback('❌ این یکی با قبلی یکسان نبود؛ نباید می‌زدی', false);
                }
            }

            idx++;

            // v1.5.7: انطباقی (Jaeggi) — پس از بلوک اول، بر اساس d′ تصمیم بگیر
            if (phaseOfSeq === 'test' && blockLevel === 1 && (idx - CFG.n) === CFG.blockRounds) {
                let dp = 0;
                try {
                    const sc = (typeof AssessmentEngine !== 'undefined')
                        ? AssessmentEngine.computeScores('n-back', engineRef.state.trials) : null;
                    dp = (sc && typeof sc.nback_dprime === 'number') ? sc.nback_dprime : 0;
                } catch (e) { dp = 0; }

                if (dp >= CFG.adaptiveUp) {
                    CFG.n = 2;
                    blockLevel = 2;
                    forceRebuild = true;
                    if (engineRef.state) engineRef.state.testTotal += CFG.blockRounds;
                } else if (dp < CFG.adaptiveDown) {
                    // v1.5.9: عملکرد ضعیف → توقف زودهنگام
                    blockLevel = 2;
                    engineRef.end('low_accuracy');
                    return;
                } else {
                    // متوسط → همان ۱-Back برای ۳۰ دور دیگر
                    blockLevel = 2;
                    if (engineRef.state) engineRef.state.testTotal += CFG.blockRounds;
                }
            }

            engineRef.recordTrial(rt, correct, errorType, {
                stimulusShape: item.shape,
                stimulusId: SHAPES[item.shape].id,
                isTarget: isTarget,
                isLure: !!item.isLure,      // v1.4.9: فریبنده — هدف نیست
                n: CFG.n,
                responded: pressed
            });
        }, (phaseOfSeq === 'practice') ? CFG.practiceSoaMs : CFG.soaMs));
    }

    // -------------------------------------------------
    // پاسخ کاربر
    // -------------------------------------------------
    function pressMatch() {
        if (!engineRef || answered) return;
        if (engineRef.state.phase !== 'practice' && engineRef.state.phase !== 'test') return;
        answered = true;
        pending = { rt: engineRef.now() };

        const btn = document.getElementById('asm-nb-match');
        if (btn) {
            btn.classList.add('is-hit');
            btn.disabled = true;
        }
        playSound('click');
    }

    // -------------------------------------------------
    // تعریف بازی
    // -------------------------------------------------
    const game = {
        key: KEY,
        domain: 'working_memory',
        name: 'حافظهٔ پویا',
        ownFeedback: true,     // v1.4.4: بازخورد را خود بازی می‌دهد
        get practiceRounds() { return CFG.practiceRounds; },
        get practicePassRatio() { return CFG.practicePassRatio; },
        get practiceMaxRetries() { return CFG.practiceMaxRetries; },
        get blockSize() { return CFG.blockSize; },
        get restMs() { return CFG.restMs; },
        get testRounds() { return CFG.testRounds; },

        instructionsHtml: function () {
            return '<h2>حافظهٔ پویا — ۱ مرحله به عقب</h2>' +
                '<p>چهار شکل یکی‌یکی نمایش داده می‌شوند.</p>' +
                '<p><strong>اگر شکلِ فعلی با شکلِ <em>یک مرحله قبل</em> یکسان بود، دکمهٔ «تطابق» را بزن.</strong></p>' +
                '<p>اگر یکسان نبود، هیچ دکمه‌ای را نزن.</p>' +
                '<p>هر شکل نیم‌ثانیه دیده می‌شود و هر ۲ ثانیه شکل بعدی می‌آید.</p>' +
                '<p class="asm-hint">ابتدا ۶ دور تمرین با بازخورد فوری، سپس ۴۰ دور آزمون در یک بلوک، بدون بازخورد.</p>' +
                '<p class="asm-hint">⏱ زمان تقریبی: ۴ تا ۶ دقیقه</p>';
        },

        buildRound: function (cfg, engine) {
            // v1.4.2: ریست حالت ماژول در شروع هر نشست/فاز تازه
            const freshSession = (engineRef !== engine);
            if (freshSession) { clearTimers(); seq = []; idx = 0; pending = null; answered = false; }
            engineRef = engine;
            const phase = engine.state.phase;

            // ساخت توالی تازه در شروع نشست، فاز، یا ریست شمارنده
            if (freshSession) { blockLevel = 1; forceRebuild = false; CFG.n = 1; }
            if (freshSession || phase !== phaseOfSeq || engine.state.trialIndex === 0 || forceRebuild) {
                forceRebuild = false;
                phaseOfSeq = phase;
                const len = (phase === 'practice') ? CFG.practiceRounds : CFG.testRounds;
                seq = makeSequence(len + CFG.n, CFG.n,
                    (phase === 'practice') ? 0.5 : CFG.targetRate);
                // v1.6.7: هیچ هدف اضافی ساخته نمی‌شود
                idx = CFG.n;   // دو محرک اول همیشه غیرهدف
            }

            return { n: CFG.n, index: idx, item: seq[idx] || null,
                     total: (phase === 'practice' ? CFG.practiceRounds : CFG.testRounds) };
        },

        renderRound: function (round, engine) {
            engineRef = engine;
            clearTimers();
            showStimulus();
        },

        cleanup: function () { clearTimers(); }
    };

    window.__nbackMatch = pressMatch;

    if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);

    window.nBackSession = {
        game: game,
        CFG: CFG,
        SHAPES: SHAPES,
        makeSequence: makeSequence,
        get engine() { return AssessmentEngine.active; }
    };
})();
