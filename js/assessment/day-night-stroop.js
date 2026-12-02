// =====================================================
// DAY-NIGHT STROOP — کنترل بازدارنده / توجه (کودک)
// مرجع: Gerstadt, Hong & Diamond (1994)
//   خورشید → «شب»   |   ماه → «روز»
//   محرک تا پاسخ یا ۲۰۰۰ms · ۳ دور تمرینی (⛔ ثبت نمی‌شود)
// =====================================================
(function () {
    'use strict';

    const KEY = 'day-night-stroop';

    const CFG = {
        responseWindowMs: 2000,
        practiceRounds: 3,        // ⛔ ثبت نمی‌شود
        testRounds: 12,
        feedbackMs: 700
    };

    // خورشید → پاسخ درست «شب» (ضدّ پاسخ طبیعی)
    const CARDS = {
        sun: {
            answer: 'night',
            label: 'خورشید',
            svg: '<circle cx="32" cy="32" r="13" fill="#f9ca24"/>' +
                (function () {
                    let rays = '';
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2;
                        const x1 = (32 + Math.cos(a) * 18).toFixed(1);
                        const y1 = (32 + Math.sin(a) * 18).toFixed(1);
                        const x2 = (32 + Math.cos(a) * 25).toFixed(1);
                        const y2 = (32 + Math.sin(a) * 25).toFixed(1);
                        rays += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
                            '" stroke="#f9ca24" stroke-width="3" stroke-linecap="round"/>';
                    }
                    return rays;
                })()
        },
        moon: {
            answer: 'day',
            label: 'ماه',
            svg: '<path d="M41 14a19 19 0 1 0 9 25A15 15 0 0 1 41 14z" fill="#dfe6e9"/>' +
                '<circle cx="18" cy="14" r="2" fill="#ffeaa7"/>' +
                '<circle cx="12" cy="26" r="1.4" fill="#ffeaa7"/>' +
                '<circle cx="50" cy="44" r="1.6" fill="#ffeaa7"/>'
        }
    };

    // -------------------------------------------------
    // ساخت دستهٔ محرک‌ها: توازن دقیق ۵۰/۵۰ + بدون ۳ تکرار پشت‌سرهم
    // -------------------------------------------------
    function buildDeck(len, rng) {
        const r = rng || Math.random;
        const n = Math.max(2, len | 0);

        // ۱) ساخت آرایهٔ دقیقاً متوازن
        const half = Math.floor(n / 2);
        const arr = [];
        for (let i = 0; i < half; i++) arr.push('sun');
        for (let i = 0; i < n - half; i++) arr.push('moon');

        // ۲) درهم‌ریختن (Fisher–Yates)
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }

        // ۳) حذف اجراهای ۳تایی با جابه‌جایی از یک موقعیت دور
        for (let pass = 0; pass < 40; pass++) {
            let changed = false;
            for (let i = 2; i < arr.length; i++) {
                if (arr[i] === arr[i - 1] && arr[i] === arr[i - 2]) {
                    for (let j = 0; j < arr.length; j++) {
                        if (Math.abs(j - i) > 1 && arr[j] !== arr[i]) {
                            const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
                            changed = true;
                            break;
                        }
                    }
                }
            }
            if (!changed) break;
        }

        return arr;
    }

    let timers = [];
    let engineRef = null;
    let deck = [];
    let idx = 0;
    let phaseOfDeck = null;
    let locked = true;
    let onsetAt = 0;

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
    // نمایش یک کارت
    // -------------------------------------------------
    function showCard() {
        const stage = document.getElementById('asm-stage');
        if (!stage) return;

        const kind = deck[idx];
        if (!kind) return;
        const card = CARDS[kind];

        locked = false;
        onsetAt = engineRef.markStimulusOnset();

        stage.innerHTML =
            '<div class="asm-dn-wrap">' +
                '<div class="asm-dn-card">' +
                    '<svg viewBox="0 0 64 64" class="asm-dn-icon" aria-hidden="true">' + card.svg + '</svg>' +
                '</div>' +
                '<div class="asm-dn-answers" role="group" aria-label="پاسخ">' +
                    '<button type="button" class="asm-dn-btn" data-ans="day" ' +
                        'onclick="window.__dnAnswer(\'day\')">روز</button>' +
                    '<button type="button" class="asm-dn-btn" data-ans="night" ' +
                        'onclick="window.__dnAnswer(\'night\')">شب</button>' +
                '</div>' +
                '<div class="asm-nb-meta">' +
                    toFa(Math.min(idx + 1, phaseOfDeck === 'practice' ? CFG.practiceRounds : CFG.testRounds)) +
                    ' / ' + toFa(phaseOfDeck === 'practice' ? CFG.practiceRounds : CFG.testRounds) +
                '</div>' +
            '</div>';

        // پنجرهٔ پاسخ → timeout
        timers.push(clock.after(function () {
            if (locked) return;
            locked = true;
            idx++;
            engineRef.recordTrial(null, false, 'timeout', {
                stimulus: kind, expected: card.answer, responded: false
            });
        }, CFG.responseWindowMs));
    }

    // -------------------------------------------------
    // پاسخ کاربر
    // -------------------------------------------------
    function answer(ans) {
        if (!engineRef || locked) return;
        const kind = deck[idx];
        if (!kind) return;
        const card = CARDS[kind];

        const rt = Math.max(0, engineRef.now() - onsetAt);
        const correct = (ans === card.answer);
        locked = true;

        const btn = document.querySelector('.asm-dn-btn[data-ans="' + ans + '"]');
        if (btn) btn.classList.add(correct ? 'is-hit' : 'is-miss');

        playSound(correct ? 'correct' : 'wrong');
        if (phaseOfDeck === 'practice') {
            setFeedback(correct ? '✅ درست!' : '❌ برعکسش! خورشید → شب', correct);
        }

        idx++;
        engineRef.recordTrial(rt, correct, correct ? null : 'wrong_button', {
            stimulus: kind,
            expected: card.answer,
            gave: ans,
            responded: true
        });
    }

    // -------------------------------------------------
    // تعریف بازی
    // -------------------------------------------------
    const game = {
        key: KEY,
        domain: 'attention',
        name: 'روز و شب',
        practiceRounds: CFG.practiceRounds,
        testRounds: CFG.testRounds,

        instructionsHtml: function () {
            return '<h2>روز و شب</h2>' +
                '<p>وقتی <strong>خورشید</strong> می‌بینی، دکمهٔ <strong>«شب»</strong> را بزن.</p>' +
                '<p>وقتی <strong>ماه</strong> می‌بینی، دکمهٔ <strong>«روز»</strong> را بزن.</p>' +
                '<p>یعنی دقیقاً <em>برعکس</em> چیزی که می‌بینی جواب بده!</p>' +
                '<p>هر کارت ۲ ثانیه فرصت دارد.</p>' +
                '<p class="asm-hint">ابتدا ۳ دور تمرین با بازخورد، سپس ۱۲ دور آزمون.</p>';
        },

        buildRound: function (cfg, engine) {
            // v1.4.2: ریست حالت ماژول در شروع هر نشست/فاز تازه
            const freshSession = (engineRef !== engine);
            if (freshSession) { clearTimers(); deck = []; idx = 0; locked = true; }
            engineRef = engine;
            const phase = engine.state.phase;

            if (freshSession || phase !== phaseOfDeck || engine.state.trialIndex === 0) {
                phaseOfDeck = phase;
                deck = buildDeck(phase === 'practice' ? CFG.practiceRounds : CFG.testRounds);
                idx = 0;
            }
            return { index: idx, kind: deck[idx], expected: (CARDS[deck[idx]] || {}).answer };
        },

        renderRound: function (round, engine) {
            engineRef = engine;
            clearTimers();
            locked = true;
            showCard();
        },

        cleanup: function () { clearTimers(); }
    };

    window.__dnAnswer = answer;

    if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);

    window.dayNightSession = {
        game: game,
        CFG: CFG,
        CARDS: CARDS,
        buildDeck: buildDeck,
        get engine() { return AssessmentEngine.active; }
    };
})();
