// =====================================================
// assessment/battery.test.js — سبد ارزیابی و جریان Onboarding
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok, createContext, run } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// =====================================================
suite('ارزیابی — سبد سنی', () => {
    const ctx = createContext({ ageGroup: 'child' });

    test('سبد کودک: corsi + day-night-stroop + flanker', () => {
        const r = run(ctx, 'getAssessmentBattery("child")');
        eq(JSON.stringify(r), JSON.stringify(['corsi', 'day-night-stroop', 'flanker']), 'سبد کودک');
    });

    test('سبد بزرگسال: srt + n-back + classic-stroop', () => {
        const r = run(ctx, 'getAssessmentBattery("adult")');
        eq(JSON.stringify(r), JSON.stringify(['srt', 'n-back', 'classic-stroop']), 'سبد بزرگسال');
    });

    test('سبد نوجوان: corsi + srt + flanker', () => {
        const r = run(ctx, 'getAssessmentBattery("teen")');
        eq(JSON.stringify(r), JSON.stringify(['corsi', 'srt', 'flanker']), 'سبد نوجوان');
    });

    test('گروه ناشناخته → سبد کودک', () => {
        const r = run(ctx, 'getAssessmentBattery("alien")');
        eq(JSON.stringify(r), JSON.stringify(['corsi', 'day-night-stroop', 'flanker']), 'fallback');
    });

    test('getAssessmentBattery کپی می‌دهد (بدون تغییر منبع)', () => {
        const r = run(ctx, `
            (() => {
                const a = getAssessmentBattery('child');
                a.push('hacked');
                return ASSESSMENT_BATTERY.child.length;
            })()
        `);
        eq(r, 3, 'منبع دست‌نخورده');
    });

    test('همهٔ کلیدهای سبد در ASSESSMENT_META هستند (۶ بازی)', () => {
        const r = run(ctx, `
            (() => {
                const keys = new Set();
                Object.keys(ASSESSMENT_BATTERY).forEach(g =>
                    ASSESSMENT_BATTERY[g].forEach(k => keys.add(k)));
                const missing = [];
                keys.forEach(k => { if (!ASSESSMENT_META[k]) missing.push(k); });
                return { missing, total: keys.size };
            })()
        `);
        eq(r.missing.length, 0, 'بدون کلید گم‌شده');
        eq(r.total, 6, '۶ بازی متمایز');
    });

    test('هر متادیتا فایل و دامنه دارد', () => {
        const r = run(ctx, `
            (() => {
                const bad = [];
                Object.keys(ASSESSMENT_META).forEach(k => {
                    const m = ASSESSMENT_META[k];
                    if (!m.file || !m.domain || !m.name) bad.push(k);
                });
                return bad;
            })()
        `);
        eq(r.length, 0, 'متادیتای کامل');
    });
});

// =====================================================
suite('ارزیابی — فایل‌های dist', () => {
    test('شش مینی‌فایل ارزیابی ساخته شده', () => {
        const dir = path.join(ROOT, 'dist', 'assessment');
        ok(fs.existsSync(dir), 'پوشه');
        for (const f of ['corsi.min.js', 'simple-rt.min.js', 'n-back.min.js', 'day-night-stroop.min.js', 'classic-stroop.min.js', 'flanker.min.js']) {
            ok(fs.existsSync(path.join(dir, f)), f);
        }
    });

    test('موتور در باندل است، نه در dist/assessment', () => {
        const dir = path.join(ROOT, 'dist', 'assessment');
        ok(!fs.existsSync(path.join(dir, 'assessment-engine.min.js')), 'تَک‌فایل ندارد');
        ok(read('dist/app.min.js').indexOf('AssessmentEngine') !== -1, 'در باندل');
    });
});

// =====================================================
suite('ارزیابی — لودر تنبل', () => {
    test('loadAssessmentScript در engine.js موجود است', () => {
        const s = read('js/core/engine.js');
        ok(s.indexOf('function loadAssessmentScript') !== -1, 'تابع');
        ok(s.indexOf("dist/assessment/' + meta.file + '.min.js") !== -1, 'مسیر dist');
        ok(s.indexOf("js/assessment/' + meta.file + '.js") !== -1, 'fallback منبع');
    });

    test('مسیر قدیمی ارزیابی از endSingleGame حذف شده', () => {
        const s = read('js/core/engine.js');
        ok(s.indexOf('maxBenchmark') === -1, 'بدون maxBenchmark');
        ok(s.indexOf('assessment_next') === -1, 'بدون assessment_next');
        ok(s.indexOf('assessment_done') === -1, 'بدون assessment_done');
    });
});

// =====================================================
suite('ارزیابی — جریان Onboarding و pending', () => {
    const nav = () => read('js/ui/navigation.js');

    test('متن دکمه ثبت پروفایل', () => {
        ok(nav().indexOf("text: 'ثبت و شروع ارزیابی'") !== -1, 'متن دکمه');
    });

    test('ثبت پروفایل → startAssessment', () => {
        ok(nav().indexOf("if (typeof startAssessment === 'function') startAssessment();") !== -1, 'فراخوانی');
    });

    test('abortAssessment پیشرفت را صفر نمی‌کند', () => {
        const i = nav().indexOf('function abortAssessment()');
        ok(i !== -1, 'تابع');
        const body = nav().slice(i, i + 1200);
        ok(body.indexOf('currentAssessmentIndex = 0') === -1, 'ایندکس صفر نمی‌شود');
        ok(body.indexOf("assessmentStatus = 'in_progress'") !== -1, 'وضعیت pending');
        ok(body.indexOf('pausedAtIndex') !== -1, 'ایندکس ذخیره می‌شود');
    });

    test('startAssessment از همان‌جا ادامه می‌دهد', () => {
        const i = nav().indexOf('function startAssessment()');
        const body = nav().slice(i, i + 1600);
        ok(body.indexOf('resuming') !== -1, 'تشخیص ادامه');
        ok(body.indexOf("state.assessmentStatus === 'in_progress'") !== -1, 'شرط pending');
        ok(body.indexOf('getAssessmentBattery') !== -1, 'سبد');
    });

    test('توابع چرخهٔ ارزیابی موجودند', () => {
        for (const fn of ['startAssessmentGame', 'setAssessmentHeader', 'runAssessmentSession',
            'finishAssessmentGame', 'completeAssessmentStep', 'scoreToPercent']) {
            ok(nav().indexOf('function ' + fn) !== -1, fn);
        }
    });

    test('پایان ارزیابی وضعیت را completed می‌کند', () => {
        const i = nav().indexOf('function completeAssessmentStep');
        const body = nav().slice(i, i + 900);
        ok(body.indexOf("state.assessmentStatus = 'completed'") !== -1, 'completed');
        ok(body.indexOf('state.assessmentCompleted = true') !== -1, 'پرچم قدیمی');
        ok(body.indexOf('showAssessmentResult()') !== -1, 'صفحهٔ نتیجه');
    });

    test('صفحهٔ ارزیابی در HTML با المان‌های لازم', () => {
        const h = read('index.html');
        ok(h.indexOf('id="screen-assessment"') !== -1, 'صفحه');
        for (const id of ['asm-title', 'asm-progress', 'asm-instructions', 'asm-stage', 'asm-feedback']) {
            ok(h.indexOf('id="' + id + '"') !== -1, id);
        }
        ok(h.indexOf('aria-live="polite"') !== -1, 'live region');
    });

    test('CSS صفحهٔ ارزیابی و بازی‌ها', () => {
        const css = read('css/style.css');
        for (const sel of ['.asm-shell', '.asm-instr-card', '.asm-start-btn', '.asm-corsi-block',
            '.asm-srt-dot', '.asm-nb-card', '.asm-dn-btn']) {
            ok(css.indexOf(sel) !== -1, sel);
        }
        ok(css.indexOf('prefers-reduced-motion') !== -1, 'کاهش حرکت');
    });
});

// =====================================================
suite('ارزیابی — نگاشت نمره به درصد', () => {
    const ctx = createContext({ ageGroup: 'adult' });
    run(ctx, read('js/ui/navigation.js').replace(/^function /gm, 'globalThis.__dummy = function '));

    // تابع scoreToPercent را از منبع استخراج و در sandbox اجرا می‌کنیم
    function loadScoreFn() {
        const src = read('js/ui/navigation.js');
        const i = src.indexOf('function scoreToPercent(');
        let j = src.indexOf('{', i), depth = 0, end = -1;
        for (; j < src.length; j++) {
            if (src[j] === '{') depth++;
            else if (src[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
        }
        const fn = src.slice(i, end);
        const c = createContext({ ageGroup: 'adult' });
        run(c, fn);
        return c;
    }

    test('همهٔ درصدها در بازهٔ ۰..۱۰۰', () => {
        const c = loadScoreFn();
        const r = run(c, `
            (() => {
                const cases = [
                    ['corsi', { corsi_span_max: 9 }],
                    ['corsi', { corsi_span_max: 0 }],
                    ['srt', { srt_median_rt: 200 }],
                    ['srt', { srt_median_rt: 5000 }],
                    ['n-back', { nback_dprime: 6 }],
                    ['n-back', { nback_dprime: -2 }],
                    ['day-night-stroop', { dn_accuracy: 1, dn_median_rt: 400 }],
                    ['day-night-stroop', { dn_accuracy: 0 }],
                    ['unknown', {}]
                ];
                const out = [];
                cases.forEach(c => {
                    const v = scoreToPercent(c[0], c[1]);
                    if (!(v >= 0 && v <= 100)) out.push(c[0] + ':' + v);
                });
                return out;
            })()
        `);
        eq(r.length, 0, 'خارج از بازه: ' + JSON.stringify(r));
    });

    test('عملکرد بهتر → درصد بالاتر', () => {
        const c = loadScoreFn();
        const r = run(c, `
            ({
                srtFast: scoreToPercent('srt', { srt_median_rt: 250 }),
                srtSlow: scoreToPercent('srt', { srt_median_rt: 900 }),
                nbGood: scoreToPercent('n-back', { nback_dprime: 3 }),
                nbBad: scoreToPercent('n-back', { nback_dprime: 0 })
            })
        `);
        ok(r.srtFast > r.srtSlow, 'SRT سریع‌تر بهتر');
        ok(r.nbGood > r.nbBad, 'd′ بالاتر بهتر');
    });
});
