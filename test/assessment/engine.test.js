// =====================================================
// assessment/engine.test.js — موتور ارزیابی v1.4.2
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok, createContext, run } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const engineSrc = () => read('js/assessment/assessment-engine.js');

// =====================================================
suite('ارزیابی — موتور: استقلال از GameController', () => {
    test('هیچ ارجاعی به DDA یا جان یا آستانه ندارد', () => {
        const s = engineSrc();
        for (const bad of ['initAdaptiveState', 'reportAdaptiveTrial', 'finalizeAdaptiveSession',
            'hearts', 'maxWrong', 'threshold', 'dda']) {
            ok(s.indexOf(bad) === -1, 'بدون ' + bad);
        }
        ok(s.indexOf('GameController') === -1, 'بدون GameController');
    });

    test('سه متد اصلی را دارد', () => {
        const s = engineSrc();
        ok(s.indexOf('buildRound') !== -1, 'buildRound');
        ok(s.indexOf('renderRound') !== -1, 'renderRound');
        ok(s.indexOf('recordTrial') !== -1, 'recordTrial');
    });

    test('در باندل هست (نه تنبل)', () => {
        ok(read('build.js').indexOf("'assessment/assessment-engine'") !== -1, 'BUNDLE_ORDER');
    });

    test('همهٔ setTimeout خام در موتور نیست', () => {
        ok(engineSrc().indexOf('setTimeout') === -1, 'بدون setTimeout');
        ok(engineSrc().indexOf('setInterval') === -1, 'بدون setInterval');
    });
});

// =====================================================
suite('ارزیابی — موتور: فازها', () => {
    const ctx = createContext({ ageGroup: 'adult' });
    run(ctx, engineSrc().replace(/^const AssessmentEngine/m, 'globalThis.AssessmentEngine'));

    test('رجیستری و ثبت بازی', () => {
        const r = run(ctx, `
            (() => {
                const g = { key: 'x', buildRound(){ return {}; }, renderRound(){}, practiceRounds: 2, testRounds: 3 };
                AssessmentEngine.register(g);
                return { has: AssessmentEngine.registry.has('x'), size: AssessmentEngine.registry.size };
            })()
        `);
        eq(r.has, true, 'ثبت شد');
        ok(r.size >= 1, 'اندازه');
    });

    test('ثبت بازی ناقص خطا می‌دهد', () => {
        const r = run(ctx, `
            (() => {
                try { AssessmentEngine.register({ key: 'bad' }); return 'no-error'; }
                catch (e) { return 'ok'; }
            })()
        `);
        eq(r, 'ok', 'خطا گرفت');
    });

    test('چرخهٔ فاز: instructions → practice → ready → test → done', () => {
        const r = run(ctx, `
            (() => {
                const phases = [];
                const g = { key: 'cycle', practiceRounds: 2, testRounds: 3,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: { onPhase: p => phases.push(p) } });
                e.start();
                const p0 = phases.slice();
                e.beginPractice();
                const p1 = phases.slice();
                e.recordTrial(100, true, null);
                e.recordTrial(100, true, null);   // پایان practice
                const p2 = phases.slice();
                e.beginTest();
                e.recordTrial(100, true, null);
                e.recordTrial(100, true, null);
                e.recordTrial(100, true, null);   // پایان test
                return { p0, p1, p2, final: e.state.phase, trials: e.state.trials.length };
            })()
        `);
        ok(r.p0.indexOf('instructions') !== -1, 'instructions');
        ok(r.p1.indexOf('practice') !== -1, 'practice');
        ok(r.p2.indexOf('ready') !== -1, 'ready');
        eq(r.final, 'done', 'پایان');
        eq(r.trials, 5, '۲ تمرین + ۳ آزمون');
    });
});

// =====================================================
suite('ارزیابی — موتور: RT و ثبت داده', () => {
    const ctx = createContext({ ageGroup: 'adult' });
    run(ctx, engineSrc().replace(/^const AssessmentEngine/m, 'globalThis.AssessmentEngine'));

    test('RT با دقت صدم میلی‌ثانیه ثبت می‌شود', () => {
        const r = run(ctx, `
            (() => {
                const g = { key: 'rt', practiceRounds: 0, testRounds: 2,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: {} });
                e.start(); e.beginTest();
                const t1 = e.recordTrial(412.37654, true, null);
                const t2 = e.recordTrial(233, true, null);
                return { t1: t1.rtMs, t2: t2.rtMs };
            })()
        `);
        eq(r.t1, 412.38, 'گرد شده');
        eq(r.t2, 233, 'صحیح');
    });

    test('markStimulusOnset زمان می‌دهد', () => {
        const r = run(ctx, `
            (() => {
                let fake = 1000;
                const g = { key: 'onset', practiceRounds: 0, testRounds: 1,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: { now: () => fake } });
                e.start(); e.beginTest();
                fake = 1234.5;
                const onset = e.markStimulusOnset();
                fake = 1600.25;
                return { onset, now: e.now() };
            })()
        `);
        eq(r.onset, 1234.5, 'onset');
        eq(r.now, 1600.25, 'now');
    });

    test('errorType و فیلدهای اضافی حفظ می‌شوند', () => {
        const r = run(ctx, `
            (() => {
                const g = { key: 'extra', practiceRounds: 0, testRounds: 1,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: {} });
                e.start(); e.beginTest();
                const t = e.recordTrial(null, false, 'false_alarm', { isTarget: false, n: 2 });
                return { err: t.errorType, rt: t.rtMs, isTarget: t.isTarget, n: t.n, correct: t.correct };
            })()
        `);
        eq(r.err, 'false_alarm', 'نوع خطا');
        eq(r.rt, null, 'RT تهی');
        eq(r.isTarget, false, 'isTarget');
        eq(r.n, 2, 'n');
        eq(r.correct, false, 'نادرست');
    });

    test('recordTrial در فاز نامعتبر کاری نمی‌کند', () => {
        const r = run(ctx, `
            (() => {
                const g = { key: 'guard', practiceRounds: 1, testRounds: 1,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: {} });
                e.start();
                const before = e.recordTrial(100, true, null);   // هنوز instructions
                return { before: before, trials: e.state.trials.length };
            })()
        `);
        eq(r.before, null, 'null');
        eq(r.trials, 0, 'چیزی ثبت نشد');
    });
});

// =====================================================
suite('ارزیابی — Practice هرگز ثبت نمی‌شود', () => {
    const ctx = createContext({ ageGroup: 'adult' });
    run(ctx, engineSrc().replace(/^const AssessmentEngine/m, 'globalThis.AssessmentEngine'));

    test('emitTrial تریال تمرین را به state نمی‌فرستد', () => {
        const r = run(ctx, `
            (() => {
                state.assessmentData = { rawTrials: [], scores: {} };
                const g = { key: 'prac', practiceRounds: 2, testRounds: 1,
                    buildRound(){ return {}; }, renderRound(){} };
                const e = AssessmentEngine.create({ game: g, deps: {} });
                e.start(); e.beginPractice();
                e.recordTrial(200, true, null);
                e.recordTrial(300, false, 'x');
                const afterPractice = state.assessmentData.rawTrials.length;
                e.beginTest();
                e.recordTrial(400, true, null);
                return { afterPractice, afterTest: state.assessmentData.rawTrials.length };
            })()
        `);
        eq(r.afterPractice, 0, 'تمرین ثبت نشد');
        eq(r.afterTest, 1, 'آزمون ثبت شد');
    });

    test('recordAssessmentTrial خودش هم practice را رد می‌کند (دفاع دوگانه)', () => {
        const r = run(ctx, `
            (() => {
                state.assessmentData = { rawTrials: [], scores: {} };
                recordAssessmentTrial({ isPractice: true, rtMs: 1 });
                recordAssessmentTrial({ isPractice: false, rtMs: 2 });
                return state.assessmentData.rawTrials.length;
            })()
        `);
        eq(r, 1, 'فقط غیرتمرین');
    });
});

// =====================================================
suite('ارزیابی — محاسبهٔ نمرات', () => {
    const ctx = createContext({ ageGroup: 'adult' });
    run(ctx, engineSrc().replace(/^const AssessmentEngine/m, 'globalThis.AssessmentEngine'));

    test('میانه و انحراف معیار SRT', () => {
        const r = run(ctx, `
            AssessmentEngine.computeScores('srt', [
                { isPractice: false, correct: true, rtMs: 200 },
                { isPractice: false, correct: true, rtMs: 400 },
                { isPractice: false, correct: true, rtMs: 300 }
            ])
        `);
        eq(r.srt_median_rt, 300, 'میانه');
        eq(Math.round(r.srt_mean_rt), 300, 'میانگین');
        eq(r.srt_valid_trials, 3, 'تعداد');
    });

    test('میانه برای تعداد زوج', () => {
        const v = run(ctx, `AssessmentEngine._median([10, 20, 30, 40])`);
        eq(v, 25, 'میانگین دو میانی');
    });

    test('نمرات N-Back شامل d′ و نرخ‌ها', () => {
        const r = run(ctx, `
            AssessmentEngine.computeScores('n-back', [
                { isPractice: false, isTarget: true,  correct: true,  errorType: null,          rtMs: 300 },
                { isPractice: false, isTarget: true,  correct: false, errorType: 'miss',        rtMs: null },
                { isPractice: false, isTarget: false, correct: false, errorType: 'false_alarm', rtMs: 500 },
                { isPractice: false, isTarget: false, correct: true,  errorType: null,          rtMs: null }
            ])
        `);
        eq(r.nback_hits, 1, 'hits');
        eq(r.nback_misses, 1, 'misses');
        eq(r.nback_false_alarms, 1, 'FA');
        eq(r.nback_correct_rejections, 1, 'CR');
        eq(r.nback_targets, 2, 'هدف‌ها');
        ok(typeof r.nback_dprime === 'number' && isFinite(r.nback_dprime), 'd′ عددی');
        ok(r.nback_median_rt === 300, 'میانهٔ RT');
    });

    test('d′ برای عملکرد بی‌عیب مثبت است', () => {
        const good = run(ctx, `
            (() => {
                const t = [];
                for (let i = 0; i < 8; i++) t.push({ isPractice:false, isTarget:true, correct:true, errorType:null, rtMs:400 });
                for (let i = 0; i < 16; i++) t.push({ isPractice:false, isTarget:false, correct:true, errorType:null, rtMs:null });
                return AssessmentEngine.computeScores('n-back', t).nback_dprime;
            })()
        `);
        ok(good > 1.5, 'd′ بالا: ' + good);
    });

    test('span بیشترین برای Corsi', () => {
        const r = run(ctx, `
            AssessmentEngine.computeScores('corsi', [
                { isPractice:false, correct:true,  span:3, rtMs:100 },
                { isPractice:false, correct:false, span:3, rtMs:100 },
                { isPractice:false, correct:true,  span:5, rtMs:100 },
                { isPractice:false, correct:false, span:6, rtMs:100 },
                { isPractice:false, correct:false, span:6, rtMs:100 }
            ])
        `);
        eq(r.corsi_span_max, 5, 'بیشترین span موفق');
        eq(r.corsi_trials, 5, 'تعداد');
    });

    test('دقت Day-Night', () => {
        const r = run(ctx, `
            AssessmentEngine.computeScores('day-night-stroop', [
                { isPractice:false, correct:true,  rtMs: 700 },
                { isPractice:false, correct:true,  rtMs: 900 },
                { isPractice:false, correct:false, errorType:'wrong_button', rtMs: 800 },
                { isPractice:false, correct:false, errorType:'timeout', rtMs: null }
            ])
        `);
        eq(r.dn_accuracy, 0.5, '۵۰٪');
        eq(r.dn_timeouts, 1, 'timeout');
        eq(r.dn_errors, 1, 'خطا');
    });
});

// =====================================================
suite('ارزیابی — ذخیره‌سازی', () => {
    const ctx = createContext({ ageGroup: 'adult' });

    test('assessmentData در پروفایل پیش‌فرض هست', () => {
        const r = run(ctx, `
            (() => {
                const p = createDefaultState('t','t','👤', 30);
                return { has: !!p.assessmentData, raw: Array.isArray(p.assessmentData.rawTrials),
                         scores: typeof p.assessmentData.scores, status: p.assessmentStatus };
            })()
        `);
        eq(r.has, true, 'وجود');
        eq(r.raw, true, 'rawTrials آرایه');
        eq(r.scores, 'object', 'scores آبجکت');
        eq(r.status, 'not_started', 'وضعیت اولیه');
    });

    test('recordAssessmentScore ذخیره می‌کند', () => {
        const r = run(ctx, `
            (() => {
                state.assessmentData = { rawTrials: [], scores: {} };
                recordAssessmentScore('corsi', { corsi_span_max: 5 });
                return state.assessmentData.scores.corsi.corsi_span_max;
            })()
        `);
        eq(r, 5, 'ذخیره شد');
    });
});
