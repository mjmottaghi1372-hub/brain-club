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

    const CFG = {
        n: 1,                  // v1.4.4: ۱-Back (۲-Back برای شروع سخت بود)
        stimMs: 500,           // مدت نمایش محرک
        soaMs: 2000,           // onset → onset
        practiceRounds: 6,     // ⛔ ثبت نمی‌شود
        testRounds: 24,
        targetRate: 0.30,      // ~۳۰٪ محرک‌ها هدف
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
        const seq = [];
        for (let i = 0; i < len; i++) {
            let shape;
            if (i >= n && r() < rate) {
                shape = seq[i - n].shape;                       // هدف مصنوعی
            } else {
                const prev = (i >= n) ? seq[i - n].shape : -1;
                const pool = [];
                for (let k = 0; k < SHAPES.length; k++) {
                    if (k !== prev) pool.push(k);               // پرهیز از هدف ناخواسته
                }
                if (!pool.length) for (let k = 0; k < SHAPES.length; k++) pool.push(k);
                shape = pool[Math.floor(r() * pool.length)];
            }
            seq.push({ shape: shape, isTarget: i >= n && shape === seq[i - n].shape });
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
                // v1.4.4: بازخورد فقط بر اساس عملکرد واقعی کاربر
                if (isTarget && pressed) {
                    setFeedback('✅ آفرین — این تطابق بود، زدنش درست بود', true);
                } else if (isTarget && !pressed) {
                    setFeedback('❌ این یکی با قبلی یکسان بود؛ باید «تطابق» می‌زدی', false);
                } else if (!isTarget && pressed) {
                    setFeedback('❌ این یکی با قبلی یکسان نبود؛ نباید می‌زدی', false);
                } else {
                    setFeedback('➖ درست — این یکی تطابق نبود', true);
                }
            }

            idx++;
            engineRef.recordTrial(rt, correct, errorType, {
                stimulusShape: item.shape,
                stimulusId: SHAPES[item.shape].id,
                isTarget: isTarget,
                n: CFG.n,
                responded: pressed
            });
        }, CFG.soaMs));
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
        practiceRounds: CFG.practiceRounds,
        testRounds: CFG.testRounds,

        instructionsHtml: function () {
            return '<h2>حافظهٔ پویا — ۱ مرحله به عقب</h2>' +
                '<p>چهار شکل یکی‌یکی نمایش داده می‌شوند.</p>' +
                '<p><strong>اگر شکلِ فعلی با شکلِ <em>یک مرحله قبل</em> یکسان بود، دکمهٔ «تطابق» را بزن.</strong></p>' +
                '<p>اگر یکسان نبود، هیچ دکمه‌ای را نزن.</p>' +
                '<p>هر شکل نیم‌ثانیه دیده می‌شود و هر ۲ ثانیه شکل بعدی می‌آید.</p>' +
                '<p class="asm-hint">ابتدا ۶ دور تمرین با بازخورد فوری، سپس ۲۴ دور آزمون بدون بازخورد.</p>';
        },

        buildRound: function (cfg, engine) {
            // v1.4.2: ریست حالت ماژول در شروع هر نشست/فاز تازه
            const freshSession = (engineRef !== engine);
            if (freshSession) { clearTimers(); seq = []; idx = 0; pending = null; answered = false; }
            engineRef = engine;
            const phase = engine.state.phase;

            // ساخت توالی تازه در شروع نشست، فاز، یا ریست شمارنده
            if (freshSession || phase !== phaseOfSeq || engine.state.trialIndex === 0) {
                phaseOfSeq = phase;
                const len = (phase === 'practice') ? CFG.practiceRounds : CFG.testRounds;
                seq = makeSequence(len + CFG.n, CFG.n,
                    (phase === 'practice') ? 0.5 : CFG.targetRate);
                if (phase === 'practice') ensureTargets(seq, CFG.n, 2);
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
