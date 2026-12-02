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
    { file: 'js/assessment/simple-rt.js', key: 'srt', domain: 'processing_speed', practice: 3, rounds: 12 },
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

    test('n = ۲ است', () => {
        ok(src().includes('n: 2'), 'n=2');
    });

    test('۴ شکل تعریف شده', () => {
        const r = run(ctx, 'window.nBackSession.SHAPES.length');
        eq(r, 4, 'چهار شکل');
    });

    test('توالی: دو محرک اول همیشه غیرهدف', () => {
        const r = run(ctx, `
            (() => {
                for (let k = 0; k < 40; k++) {
                    const seq = window.nBackSession.makeSequence(26, 2, 0.3);
                    if (seq[0].isTarget || seq[1].isTarget) return 'leak';
                }
                return 'ok';
            })()
        `);
        eq(r, 'ok', 'بدون هدف در دو محرک اول');
    });

    test('توالی: isTarget با مقایسهٔ دو مرحله قبل هم‌خوان است', () => {
        const r = run(ctx, `
            (() => {
                for (let k = 0; k < 40; k++) {
                    const seq = window.nBackSession.makeSequence(26, 2, 0.3);
                    for (let i = 2; i < seq.length; i++) {
                        const expected = seq[i].shape === seq[i - 2].shape;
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
                    const seq = window.nBackSession.makeSequence(26, 2, 0.30);
                    for (let i = 2; i < seq.length; i++) { total++; if (seq[i].isTarget) targets++; }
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

    test('SRT: پنجرهٔ ۲۰۰۰ms و ۳ تمرین', () => {
        const s = read('js/assessment/simple-rt.js');
        ok(s.includes('responseWindowMs: 2000'), 'پنجره');
        ok(s.includes('practiceRounds: 3'), '۳ تمرین');
        ok(s.includes("'lapse'") && s.includes("'premature'"), 'نوع خطاها');
    });
});
