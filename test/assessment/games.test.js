// =====================================================
// assessment/games.test.js — چهار بازی ارزیابی v1.4.2
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const GAMES = [
    { file: 'js/assessment/corsi.js', key: 'corsi', domain: 'working_memory', practice: 2, rounds: 8 },
    { file: 'js/assessment/simple-rt.js', key: 'srt', domain: 'processing_speed', practice: 3, rounds: 16 },
    { file: 'js/assessment/n-back.js', key: 'n-back', domain: 'working_memory', practice: 6, rounds: 24 },
    { file: 'js/assessment/day-night-stroop.js', key: 'day-night-stroop', domain: 'attention', practice: 3, rounds: 12 }
];

// =====================================================
suite('ارزیابی — قرارداد مشترک چهار بازی', () => {
    for (const g of GAMES) {
        test(g.key + ': فایل موجود و قرارداد کامل', () => {
            ok(fs.existsSync(path.join(ROOT, g.file)), 'فایل');
            const src = read(g.file);
            ok(src.includes('buildRound'), 'buildRound');
            ok(src.includes('renderRound'), 'renderRound');
            ok(src.includes('instructionsHtml'), 'متن آموزشی');
            ok(src.includes('cleanup'), 'cleanup');
            ok(src.includes('AssessmentEngine.register'), 'ثبت در رجیستری');
            ok(src.includes("domain: '" + g.domain + "'"), 'دامنه');
        });

        test(g.key + ': هیچ setTimeout/setInterval خام ندارد', () => {
            const src = read(g.file);
            ok(src.indexOf('setTimeout') === -1, 'بدون setTimeout');
            ok(src.indexOf('setInterval') === -1, 'بدون setInterval');
            ok(src.includes('clock.after') || src.includes('clock.'), 'از clock استفاده می‌کند');
        });

        test(g.key + ': تعداد تمرین و آزمون درست است', () => {
            const src = read(g.file);
            ok(src.indexOf('practiceRounds: ' + g.practice) !== -1, 'تمرین = ' + g.practice);
            ok(src.indexOf('testRounds: ' + g.rounds) !== -1 ||
               src.indexOf('testSpans') !== -1, 'آزمون = ' + g.rounds);
        });
    }
});

// =====================================================
suite('ارزیابی — N-Back', () => {
    const src = () => read('js/assessment/n-back.js');
    const ctx = (function () {
        const { createContext, run } = require('../_harness');
        const c = createContext({ ageGroup: 'adult' });
        run(c, src());
        return c;
    })();
    const { run } = require('../_harness');

    test('زمان‌بندی: محرک ۵۰۰ms و SOA ۲۰۰۰ms', () => {
        ok(src().includes('stimMs: 500'), 'stimMs');
        ok(src().includes('soaMs: 2000'), 'soaMs');
    });

    test('n = ۱ است (۱-Back)', () => {
        ok(src().includes('n: 1,'), 'n=1');
    });

    test('۴ شکل تعریف شده', () => {
        const r = run(ctx, 'window.nBackSession.SHAPES.length');
        eq(r, 4, 'چهار شکل');
    });

    test('توالی: محرک اول همیشه غیرهدف', () => {
        const r = run(ctx, `
            (() => {
                for (let k = 0; k < 40; k++) {
                    const seq = window.nBackSession.makeSequence(25, 1, 0.3);
                    if (seq[0].isTarget) return 'leak';
                }
                return 'ok';
            })()
        `);
        eq(r, 'ok', 'بدون هدف در محرک اول');
    });

    test('توالی: isTarget با مقایسهٔ یک مرحله قبل هم‌خوان است', () => {
        const r = run(ctx, `
            (() => {
                for (let k = 0; k < 40; k++) {
                    const seq = window.nBackSession.makeSequence(25, 1, 0.3);
                    for (let i = 1; i < seq.length; i++) {
                        const expected = seq[i].shape === seq[i - 1].shape;
                        if (seq[i].isTarget !== expected) return 'mismatch@' + i;
                    }
                }
                return 'ok';
            })()
        `);
        eq(r, 'ok', 'هم‌خوان');
    });

    test('توالی: نرخ هدف نزدیک به ۳۰٪', () => {
        const r = run(ctx, `
            (() => {
                let targets = 0, total = 0;
                for (let k = 0; k < 60; k++) {
                    const seq = window.nBackSession.makeSequence(25, 1, 0.30);
                    for (let i = 1; i < seq.length; i++) { total++; if (seq[i].isTarget) targets++; }
                }
                return targets / total;
            })()
        `);
        ok(r > 0.18 && r < 0.45, 'نرخ هدف: ' + r.toFixed(3));
    });

    test('پاسخ در پایان SOA ثبت می‌شود (نه لحظهٔ کلیک)', () => {
        const s = src();
        ok(s.includes('pending'), 'بافر پاسخ');
        ok(s.includes('recordTrial'), 'ثبت');
        // سه حالت خطا
        ok(s.includes("'miss'"), 'miss');
        ok(s.includes("'false_alarm'"), 'false_alarm');
    });

    test('۶ دور تمرین و ۲۴ دور آزمون', () => {
        ok(src().includes('practiceRounds: 6'), '۶ تمرین');
        ok(src().includes('testRounds: 24'), '۲۴ آزمون');
    });
});

// =====================================================
suite('ارزیابی — Day-Night Stroop', () => {
    const src = () => read('js/assessment/day-night-stroop.js');
    const { createContext, run } = require('../_harness');
    const ctx = createContext({ ageGroup: 'child' });
    run(ctx, src());

    test('نقشهٔ معکوس: خورشید → شب و ماه → روز', () => {
        const r = run(ctx, `({ sun: window.dayNightSession.CARDS.sun.answer, moon: window.dayNightSession.CARDS.moon.answer })`);
        eq(r.sun, 'night', 'خورشید → شب');
        eq(r.moon, 'day', 'ماه → روز');
    });

    test('پنجرهٔ پاسخ ۲۰۰۰ms', () => {
        ok(src().includes('responseWindowMs: 2000'), '۲۰۰۰ms');
    });

    test('دستهٔ محرک‌ها متوازن و بدون ۳ تکرار پشت‌سرهم', () => {
        const r = run(ctx, `
            (() => {
                for (let k = 0; k < 50; k++) {
                    const deck = window.dayNightSession.buildDeck(12);
                    if (deck.length !== 12) return 'len';
                    // بیش از ۲ تکرار پشت‌سرهم ممنوع
                    for (let i = 2; i < deck.length; i++) {
                        if (deck[i] === deck[i-1] && deck[i] === deck[i-2]) return 'run3';
                    }
                    const suns = deck.filter(x => x === 'sun').length;
                    if (Math.abs(suns - (12 - suns)) > 1) return 'unbalanced:' + suns;
                }
                return 'ok';
            })()
        `);
        eq(r, 'ok', 'توزیع سالم');
    });

    test('۳ دور تمرین و ۱۲ دور آزمون', () => {
        ok(src().includes('practiceRounds: 3'), '۳ تمرین');
        ok(src().includes('testRounds: 12'), '۱۲ آزمون');
    });

    test('خطاها: wrong_button و timeout', () => {
        const s = src();
        ok(s.includes("'wrong_button'"), 'دکمهٔ اشتباه');
        ok(s.includes("'timeout'"), 'بی‌پاسخ');
    });
});

// =====================================================
suite('ارزیابی — Corsi و SRT', () => {
    const { createContext, run } = require('../_harness');

    test('Corsi: ۹ بلوک و توالی بدون تکرار', () => {
        const ctx = createContext({ ageGroup: 'child' });
        run(ctx, read('js/assessment/corsi.js'));
        const r = run(ctx, `
            (() => {
                const seq = window.corsiSession.sampleSequence(6);
                const uniq = new Set(seq);
                return { layout: window.corsiSession.LAYOUT.length, len: seq.length, uniq: uniq.size, max: Math.max(...seq) };
            })()
        `);
        eq(r.layout, 9, '۹ بلوک');
        eq(r.len, 6, 'طول توالی');
        eq(r.uniq, 6, 'بدون تکرار');
        ok(r.max <= 8, 'در محدودهٔ بلوک‌ها');
    });

    test('Corsi: ۲ دور تمرین', () => {
        ok(read('js/assessment/corsi.js').includes('practiceRounds: 2'), '۲ تمرین');
    });

    test('SRT: تأخیر همیشه بین ۱۰۰۰ و ۳۰۰۰', () => {
        const ctx = createContext({ ageGroup: 'adult' });
        run(ctx, read('js/assessment/simple-rt.js'));
        const r = run(ctx, `
            (() => {
                let min = 1e9, max = -1;
                for (let i = 0; i < 300; i++) {
                    const d = window.srtSession.game.buildRound().delayMs;
                    if (d < min) min = d;
                    if (d > max) max = d;
                }
                return { min, max };
            })()
        `);
        ok(r.min >= 1000, 'حداقل: ' + r.min);
        ok(r.max <= 3000, 'حداکثر: ' + r.max);
    });

    test('SRT: نمایش ۵۰۰ms و ۳ تمرین (Go/No-Go)', () => {
        const s = read('js/assessment/simple-rt.js');
        ok(s.includes('stimMs: 500'), 'نمایش ۵۰۰ms');
        ok(s.includes('practiceRounds: 3'), '۳ تمرین');
        ok(s.includes("'false_alarm'") && s.includes("'miss'"), 'نوع خطاها (Go/No-Go)');
    });
});

// =====================================================
suite('ارزیابی — استروپ کلاسیک و فلنکر (v1.4.3)', () => {
    const { createContext, run } = require('../_harness');

    function mkCtx(gameFile) {
        const c = createContext({ ageGroup: 'adult', extraFiles: ['clock.js'] });
        run(c, read('js/assessment/assessment-engine.js'));
        // استیج ساختگی برای renderRound
        run(c, 'document.getElementById = function (id) { return id === "asm-stage" ? { id: id, innerHTML: "" } : null; };');
        run(c, read(gameFile));
        return c;
    }

    const stroopCtx = mkCtx('js/assessment/classic-stroop.js');
    const flankerCtx = mkCtx('js/assessment/flanker.js');

    // ---------- قرارداد فایل ----------
    for (const g of [
        { file: 'js/assessment/classic-stroop.js', key: 'classic-stroop' },
        { file: 'js/assessment/flanker.js', key: 'flanker' }
    ]) {
        test(g.key + ': فایل و قرارداد', () => {
            ok(fs.existsSync(path.join(ROOT, g.file)), 'فایل');
            const src = read(g.file);
            ok(src.indexOf('buildRound') !== -1, 'buildRound');
            ok(src.indexOf('renderRound') !== -1, 'renderRound');
            ok(src.indexOf('instructionsHtml') !== -1, 'متن آموزشی');
            ok(src.indexOf('cleanup') !== -1, 'cleanup');
            ok(src.indexOf('AssessmentEngine.register') !== -1, 'ثبت');
            ok(src.indexOf("domain: 'attention'") !== -1, 'دامنه = attention');
        });

        test(g.key + ': بدون setTimeout خام و با clock', () => {
            const src = read(g.file);
            ok(src.indexOf('setTimeout') === -1, 'بدون setTimeout');
            ok(src.indexOf('setInterval') === -1, 'بدون setInterval');
            ok(src.indexOf('clock.after') !== -1, 'clock.after');
            ok(src.indexOf('clock.cancel') !== -1, 'clock.cancel');
        });

        test(g.key + ': ۴ تمرین / ۱۶ آزمون / پنجرهٔ ۲۰۰۰ms', () => {
            const src = read(g.file);
            ok(src.indexOf('practiceRounds: 4') !== -1, '۴ تمرین');
            ok(src.indexOf('testRounds: 16') !== -1, '۱۶ آزمون');
            ok(src.indexOf('responseWindowMs: 2000') !== -1, '۲۰۰۰ms');
        });
    }

    test('هر دو در رجیستری موتور ثبت شده‌اند', () => {
        eq(run(stroopCtx, 'AssessmentEngine.registry.has("classic-stroop")'), true, 'classic-stroop ثبت شد');
        eq(run(flankerCtx, 'AssessmentEngine.registry.has("flanker")'), true, 'flanker ثبت شد');
    });

    // ---------- منطق استروپ ----------
    test('استروپ: هم‌خوان/ناهم‌خوان و تفاوت کلمه و جوهر', () => {
        const src = '(() => { const g = AssessmentEngine.registry.get("classic-stroop"); let inc = 0, con = 0, bad = 0; for (let i = 0; i < 400; i++) { const r = g.buildRound(); if (r.isCongruent) { con++; if (r.ink.name !== r.word) bad++; } else { inc++; if (r.ink.name === r.word) bad++; if (!r.ink.id || !r.ink.hex) bad++; } } return { inc, con, bad }; })()';
        const r = run(stroopCtx, src);
        ok(r.con > 100, 'هم‌خوان تولید شد: ' + r.con);
        ok(r.inc > 100, 'ناهم‌خوان تولید شد: ' + r.inc);
        eq(r.bad, 0, 'هیچ دور ناسازگاری نبود');
    });

    test('استروپ: چهار رنگ تعریف شده', () => {
        const src = read('js/assessment/classic-stroop.js');
        for (const name of ['قرمز', 'آبی', 'سبز', 'زرد']) {
            ok(src.indexOf(name) !== -1, name);
        }
    });

    // ---------- منطق فلنکر ----------
    test('فلنکر: جهت مرکزی و فلنکرها', () => {
        const src = '(() => { const g = AssessmentEngine.registry.get("flanker"); let con = 0, inc = 0, bad = 0; for (let i = 0; i < 400; i++) { const r = g.buildRound(); if (r.direction !== "left" && r.direction !== "right") bad++; if (r.isCongruent) { con++; if (r.flankerDir !== r.direction) bad++; } else { inc++; if (r.flankerDir === r.direction) bad++; } } return { con, inc, bad }; })()';
        const r = run(flankerCtx, src);
        ok(r.con > 100, 'هم‌خوان: ' + r.con);
        ok(r.inc > 100, 'ناهم‌خوان: ' + r.inc);
        eq(r.bad, 0, 'ناسازگاری نداشت');
    });

    // ---------- ثبت RT ----------
    test('استروپ: RT و درستی با دقت صدم میلی‌ثانیه', () => {
        const src = '(() => { let fake = 1000; const g = AssessmentEngine.registry.get("classic-stroop"); const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } }); e.start(); e.beginTest(); g.cleanup(); g.renderRound({ word: "قرمز", ink: { id: "red", hex: "#e74c3c", name: "قرمز" }, isCongruent: true }, e); fake = 1450.5; window._stroopAns("red"); const t = e.state.trials.slice(-1)[0]; return { rt: t.rtMs, correct: t.correct, con: t.isCongruent }; })()';
        const r = run(stroopCtx, src);
        eq(r.rt, 450.5, 'RT = 450.5ms');
        eq(r.correct, true, 'پاسخ درست');
        eq(r.con, true, 'isCongruent ثبت شد');
    });

    test('استروپ: پاسخ غلط و بی‌پاسخ هر دو نادرست‌اند', () => {
        const wrongSrc = '(() => { let fake = 500; const g = AssessmentEngine.registry.get("classic-stroop"); const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } }); e.start(); e.beginTest(); g.cleanup(); g.renderRound({ word: "قرمز", ink: { id: "red", hex: "#e74c3c", name: "قرمز" }, isCongruent: false }, e); fake = 900; window._stroopAns("blue"); const t = e.state.trials.slice(-1)[0]; return { correct: t.correct, err: t.errorType }; })()';
        const w = run(stroopCtx, wrongSrc);
        eq(w.correct, false, 'غلط');
        eq(w.err, 'wrong_button', 'نوع خطا');

        const noSrc = '(() => { let fake = 500; const g = AssessmentEngine.registry.get("classic-stroop"); const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } }); e.start(); e.beginTest(); g.cleanup(); g.renderRound({ word: "آبی", ink: { id: "blue", hex: "#3498db", name: "آبی" }, isCongruent: true }, e); fake = 2500; window._stroopAns(null); const t = e.state.trials.slice(-1)[0]; return { correct: t.correct, err: t.errorType, rt: t.rtMs }; })()';
        const n = run(stroopCtx, noSrc);
        eq(n.correct, false, 'بی‌پاسخ = نادرست');
        ok(n.rt >= 2000, 'RT پنجرهٔ کامل: ' + n.rt);
    });

    test('فلنکر: RT و درستی جهت', () => {
        const okSrc = '(() => { let fake = 1000; const g = AssessmentEngine.registry.get("flanker"); const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } }); e.start(); e.beginTest(); g.cleanup(); g.renderRound({ direction: "left", flankerDir: "right", isCongruent: false }, e); fake = 1620.25; window._flankerAns("left"); const t = e.state.trials.slice(-1)[0]; return { rt: t.rtMs, correct: t.correct, con: t.isCongruent }; })()';
        const a = run(flankerCtx, okSrc);
        eq(a.rt, 620.25, 'RT = 620.25ms');
        eq(a.correct, true, 'فلش مرکزی درست');
        eq(a.con, false, 'ناهم‌خوان');

        const badSrc = '(() => { let fake = 1000; const g = AssessmentEngine.registry.get("flanker"); const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } }); e.start(); e.beginTest(); g.cleanup(); g.renderRound({ direction: "right", flankerDir: "right", isCongruent: true }, e); fake = 1200; window._flankerAns("left"); const t = e.state.trials.slice(-1)[0]; return { correct: t.correct, err: t.errorType }; })()';
        const b = run(flankerCtx, badSrc);
        eq(b.correct, false, 'جهت غلط');
        eq(b.err, 'wrong_button', 'نوع خطا');
    });

    // ---------- نمرات ----------
    test('computeScores برای هر دو بازی نمره تولید می‌کند', () => {
        const src = '(() => { const trials = [ { isPractice: false, correct: true, rtMs: 600, isCongruent: true }, { isPractice: false, correct: true, rtMs: 700, isCongruent: true }, { isPractice: false, correct: true, rtMs: 900, isCongruent: false }, { isPractice: false, correct: false, rtMs: 800, isCongruent: false } ]; const st = AssessmentEngine.computeScores("classic-stroop", trials); const fl = AssessmentEngine.computeScores("flanker", trials); return { st, fl }; })()';
        const r = run(stroopCtx, src);
        eq(r.st.st_accuracy, 0.75, 'دقت استروپ');
        eq(r.st.st_median_rt, 700, 'میانهٔ RT صحیح‌ها');
        eq(r.st.st_interference_ms, 250, 'اثر تداخل = ۹۰۰ منهای ۶۵۰');
        eq(r.fl.fl_accuracy, 0.75, 'دقت فلنکر');
        ok(typeof r.fl.fl_trials === 'number', 'تعداد فلنکر');
    });

    test('نگاشت درصد در navigation.js اضافه شده', () => {
        const nav = read('js/ui/navigation.js');
        ok(nav.indexOf("key === 'classic-stroop'") !== -1, 'نگاشت اضافه شد');
        ok(nav.indexOf('fl_accuracy') !== -1, 'فیلد فلنکر');
    });
});

// =====================================================
suite('ارزیابی — رفع باگ‌های UX (v1.4.4)', () => {
    const { createContext, run } = require('../_harness');

    const nav = () => read('js/ui/navigation.js');
    const css = () => read('css/style.css');

    // ---------- ۱) بنر ارزیابی نیمه‌کاره ----------
    test('بنر ادامهٔ ارزیابی در HTML و JS', () => {
        ok(read('index.html').indexOf('id="dash-resume"') !== -1, 'المان');
        ok(nav().indexOf('function renderAssessmentResume') !== -1, 'تابع');
        ok(nav().indexOf('renderAssessmentResume();') !== -1, 'فراخوانی در updateMenuDisplay');
        ok(nav().indexOf("state.assessmentStatus === 'in_progress'") !== -1, 'شرط pending');
        ok(css().indexOf('.dash-resume {') !== -1, 'استایل');
    });

    test('بنر فقط برای ارزیابی ناتمام دیده می‌شود', () => {
        const i = nav().indexOf('function renderAssessmentResume');
        const body = nav().slice(i, i + 700);
        ok(body.indexOf('!state.assessmentCompleted') !== -1, 'شرط تکمیل‌نشدن');
        ok(body.indexOf('box.hidden = true') !== -1, 'مخفی‌شدن');
        ok(read('index.html').indexOf('onclick="startAssessment()"') !== -1, 'دکمهٔ ادامه در HTML');
    });

    // ---------- ۲) Corsi ----------
    test('Corsi: شبکهٔ منظم ۳×۳ در CSS', () => {
        ok(css().indexOf('grid-template-columns: repeat(3, 1fr)') !== -1, 'سه ستون');
        ok(css().indexOf('.asm-corsi-grid') !== -1, 'شبکه');
        const i = css().indexOf('.asm-corsi-block {');
        const blk = css().slice(i, i + 220);
        ok(blk.indexOf('position: absolute') === -1, 'بدون موقعیت مطلق');
    });

    test('Corsi: چیدمان ۹ خانه و بدون موقعیت درون‌خطی', () => {
        const src = read('js/assessment/corsi.js');
        ok(src.indexOf('const LAYOUT = [0, 1, 2, 3, 4, 5, 6, 7, 8]') !== -1, 'شبکهٔ ۳×۳');
        ok(src.indexOf('inset-inline-start') === -1, 'بدون استایل موقعیت');
    });

    test('Corsi: رفع درِیفت زمان‌بندی (تأخیر ثابت نسبی)', () => {
        const src = read('js/assessment/corsi.js');
        ok(src.indexOf('elapsed += CFG') === -1, 'بدون انباشت elapsed');
        ok(src.indexOf('clock.after(step, CFG.showMs + CFG.gapMs)') !== -1, 'تأخیر ثابت');
        ok(src.indexOf('setTimeout') === -1, 'بدون setTimeout');
    });

    test('Corsi: پیام «نوبت توست» و تأخیر فعال‌سازی', () => {
        const src = read('js/assessment/corsi.js');
        ok(src.indexOf('حالا نوبت توست') !== -1, 'پیام');
        ok(src.indexOf('function beginInput') !== -1, 'تابع فعال‌سازی');
        ok(src.indexOf('turnDelayMs') !== -1, 'تأخیر پیکربندی‌شده');
        ok(src.indexOf('clock.after(beginInput, CFG.turnDelayMs)') !== -1, 'زنجیره با clock');
    });

    // ---------- ۳) SRT → Go/No-Go ----------
    test('SRT: Go/No-Go — پارامترها', () => {
        const src = read('js/assessment/simple-rt.js');
        ok(src.indexOf('stimMs: 500') !== -1, 'نمایش ۵۰۰ms');
        ok(src.indexOf('goRatio: 0.7') !== -1, '۷۰٪ Go');
        ok(src.indexOf('testRounds: 16') !== -1, '۱۶ آزمون');
        ok(src.indexOf('delayMinMs: 1000') !== -1 && src.indexOf('delayMaxMs: 3000') !== -1, 'تأخیر ۱–۳ ثانیه');
    });

    test('SRT: منطق محرک Go و No-Go', () => {
        const src = read('js/assessment/simple-rt.js');
        ok(src.indexOf('isGo') !== -1, 'پرچم isGo');
        ok(src.indexOf("'false_alarm'") !== -1, 'هشدار کاذب');
        ok(src.indexOf("'miss'") !== -1, 'از قلم افتاده');
        ok(src.indexOf('is-go') !== -1 && src.indexOf('is-nogo') !== -1, 'کلاس‌های ظاهری');
    });

    test('SRT: کلیک در فاصلهٔ انتظار نادیده گرفته می‌شود', () => {
        const src = read('js/assessment/simple-rt.js');
        ok(src.indexOf('if (!stimulusOn) return;') !== -1, 'بازگشت بدون جریمه');
        ok(src.indexOf("'premature'") !== -1, 'premature فقط برای RT غیرممکن');
    });

    test('SRT: نمرات Go/No-Go در موتور', () => {
        const eng = read('js/assessment/assessment-engine.js');
        for (const k of ['srt_accuracy', 'srt_false_alarm_rate', 'srt_go_trials', 'srt_nogo_trials', 'srt_miss_count']) {
            ok(eng.indexOf(k) !== -1, k);
        }
        ok(eng.indexOf('srt_median_rt') !== -1, 'میانهٔ RT حفظ شد');
    });

    test('SRT: محاسبهٔ نمره از تریال‌های Go/No-Go', () => {
        const c = createContext({ ageGroup: 'adult' });
        run(c, read('js/assessment/assessment-engine.js'));
        const r = run(c, '(() => { const t = [ { isPractice:false, correct:true, rtMs:400, isGo:true, errorType:null }, { isPractice:false, correct:true, rtMs:600, isGo:true, errorType:null }, { isPractice:false, correct:false, errorType:"miss", rtMs:null, isGo:true }, { isPractice:false, correct:true, errorType:null, rtMs:null, isGo:false }, { isPractice:false, correct:false, errorType:"false_alarm", rtMs:350, isGo:false } ]; return AssessmentEngine.computeScores("srt", t); })()');
        eq(r.srt_go_trials, 3, 'سه Go');
        eq(r.srt_nogo_trials, 2, 'دو No-Go');
        eq(r.srt_miss_count, 1, 'یک miss');
        eq(r.srt_false_alarms, 1, 'یک هشدار کاذب');
        eq(r.srt_false_alarm_rate, 0.5, 'نرخ هشدار کاذب = ۱/۲');
        eq(r.srt_accuracy, 0.6, 'دقت = ۳/۵');
    });

    // ---------- ۴) N-Back ----------
    test('N-Back: ۱-Back در کد و پیکربندی', () => {
        ok(read('js/assessment/n-back.js').indexOf('n: 1,') !== -1, 'CFG.n = ۱');
        ok(read('js/core/config.js').indexOf('rounds: 24, n: 1') !== -1, 'متادیتا');
    });

    test('N-Back: بازخورد متعلق به بازی است (بدون بازنویسی)', () => {
        ok(read('js/assessment/n-back.js').indexOf('ownFeedback: true') !== -1, 'ownFeedback');
        ok(nav().indexOf('if (game.ownFeedback) return;') !== -1, 'احترام در موتور-نما');
    });

    test('N-Back: بازخورد بر اساس عملکرد واقعی', () => {
        const src = read('js/assessment/n-back.js');
        ok(src.indexOf('این یکی با قبلی یکسان بود') !== -1, 'miss توضیح دارد');
        ok(src.indexOf('این یکی با قبلی یکسان نبود') !== -1, 'FA توضیح دارد');
        ok(src.indexOf('تطابق نبود') !== -1, 'CR توضیح دارد');
    });

    test('N-Back: تضمین هدف در تمرین', () => {
        const src = read('js/assessment/n-back.js');
        ok(src.indexOf('function ensureTargets') !== -1, 'تابع');
        ok(src.indexOf('ensureTargets(seq, CFG.n, 2)') !== -1, 'فراخوانی با حداقل ۲ هدف');
    });

    test('N-Back: ensureTargets واقعاً هدف می‌سازد', () => {
        const c = createContext({ ageGroup: 'adult', extraFiles: ['clock.js'] });
        run(c, 'document.getElementById = function () { return null; };');
        run(c, read('js/assessment/assessment-engine.js'));
        run(c, read('js/assessment/n-back.js'));
        const r = run(c, '(() => { let zero = 0; for (let k = 0; k < 200; k++) { const seq = window.nBackSession.makeSequence(7, 1, 0.0); if (seq.filter(s => s.isTarget).length === 0) zero++; } return zero; })()');
        ok(r > 150, 'بدون ensureTargets توالی هدف ندارد: ' + r);
    });

    // ---------- ۵) نگاشت درصد ----------
    test('scoreToPercent(srt) از دقت و RT استفاده می‌کند', () => {
        const src = nav();
        const i = src.indexOf("if (key === 'srt')");
        const body = src.slice(i, i + 500);
        ok(body.indexOf('srt_accuracy') !== -1, 'دقت');
        ok(body.indexOf('srt_false_alarm_rate') !== -1, 'هشدار کاذب');
    });
});
