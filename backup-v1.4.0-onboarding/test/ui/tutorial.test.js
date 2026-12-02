// =====================================================
// tutorial.test.js — گام ۹: تیوتوریال پیشرفته + tutorialSeen سطح‌دار
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');

function boot() {
    const ctx = createContext({ ageGroup: 'adult', extraFiles: ['tutorial.js'] });
    run(ctx, `
        var showScreen = function () { window.__screen = arguments[0]; };
        window.__done = false;
        window.__screen = null;
    `);
    return ctx;
}

const ADV = [
    { key: 'riverranger', lvl: 5, lower: 4 },
    { key: 'speedmatch', lvl: 5, lower: 4 },
    { key: 'numhunt_junior', lvl: 6, lower: 5 },
    { key: 'numhunt_senior', lvl: 6, lower: 5 },
    { key: 'memory', lvl: 5, lower: 4 },
    { key: 'stroop_senior', lvl: 6, lower: 5 },
    { key: 'symboldiff', lvl: 5, lower: 4 }
];

function setup(ctx, key, level, base, advanced) {
    run(ctx, `
        setLevel('${key}', ${level});
        state.games['${key}'].tutorialSeen = { base: ${base ? 'true' : 'false'}, advanced: ${advanced ? 'true' : 'false'} };
        window.__done = false;
        window.__screen = null;
    `);
}

function finishStage(ctx) {
    run(ctx, `document.getElementById('tut-start-btn').onclick()`);
}

// =====================================================
suite('۹ — سازگاری و مهاجرت tutorialSeen', () => {
    test('boolean قدیمی به {base, advanced} تبدیل می‌شود', () => {
        const ctx = boot();
        run(ctx, `state.games.stroop_junior.tutorialSeen = true; state.games.stroop_senior.tutorialSeen = false;`);
        eq(run(ctx, `tutSeenOf('stroop_junior')`), { base: true, advanced: false });
        eq(run(ctx, `tutSeenOf('stroop_senior')`), { base: false, advanced: false });
    });

    test('markTutorialStage مرحله را ثبت می‌کند', () => {
        const ctx = boot();
        run(ctx, `state.games.riverranger.tutorialSeen = { base: false, advanced: false }; markTutorialStage('riverranger', 'advanced');`);
        eq(run(ctx, `state.games.riverranger.tutorialSeen`), { base: false, advanced: true });
    });

    test('ساخت پروفایل جدید tutorialSeen سطح‌دار دارد', () => {
        const ctx = boot();
        const t = run(ctx, `createDefaultState('child1','تست','🦁','child').games.stroop_junior.tutorialSeen`);
        eq(t, { base: false, advanced: false });
    });
});

// =====================================================
suite('۹ — جریان پایه و پیشرفته', () => {
    test('سطح پایین: فقط پایه نمایش داده می‌شود', () => {
        const ctx = boot();
        setup(ctx, 'riverranger', 2, false, false);
        run(ctx, `TUTORIALS.riverranger.demo = function (c, done) { done(); };`);
        run(ctx, `showTutorial('riverranger', function () { window.__done = true; });`);
        eq(run(ctx, `window.__screen`), 'screen-tutorial');
        finishStage(ctx);
        eq(run(ctx, `window.__done`), true);
        eq(run(ctx, `state.games.riverranger.tutorialSeen`), { base: true, advanced: false });
    });

    test('سطح بالا: بعد از پایه، پیشرفته هم می‌آید', () => {
        const ctx = boot();
        setup(ctx, 'speedmatch', 5, false, false);
        run(ctx, `TUTORIALS.speedmatch.demo = function (c, done) { done(); };
                  TUTORIALS.speedmatch.advanced.demo = function (c, done) { done(); };`);
        run(ctx, `showTutorial('speedmatch', function () { window.__done = true; });`);
        finishStage(ctx);                       // پایان پایه → شروع پیشرفته
        eq(run(ctx, `window.__done`), false, 'هنوز پیشرفته مانده');
        eq(run(ctx, `document.getElementById('tut-title').innerText.indexOf('پیشرفته') !== -1`), true);
        finishStage(ctx);                       // پایان پیشرفته
        eq(run(ctx, `window.__done`), true);
        eq(run(ctx, `state.games.speedmatch.tutorialSeen`), { base: true, advanced: true });
    });

    test('اگر هر دو دیده شده باشند، تیوتوریال باز نمی‌شود', () => {
        const ctx = boot();
        setup(ctx, 'memory', 5, true, true);
        run(ctx, `showTutorial('memory', function () { window.__done = true; });`);
        eq(run(ctx, `window.__done`), true);
        eq(run(ctx, `window.__screen`), null);
    });

    test('سطح پایین‌تر از آستانه: پیشرفته نمایش داده نمی‌شود', () => {
        const ctx = boot();
        setup(ctx, 'numhunt_junior', 4, true, false);
        run(ctx, `showTutorial('numhunt_junior', function () { window.__done = true; });`);
        eq(run(ctx, `window.__done`), true);
        eq(run(ctx, `state.games.numhunt_junior.tutorialSeen.advanced`), false);
    });
});

// =====================================================
suite('۹ — شش تیوتوریال جدید', () => {
    for (const t of ADV) {
        test(`${t.key}: تیوتوریال advanced تعریف شده است`, () => {
            const ctx = boot();
            eq(run(ctx, `typeof TUTORIALS['${t.key}'].advanced === 'object'`), true);
            eq(run(ctx, `typeof TUTORIALS['${t.key}'].advanced.demo`), 'function');
        });

        test(`${t.key}: در سطح ${t.lvl} پیشرفته باز می‌شود و در سطح ${t.lower} نه`, () => {
            const ctx = boot();
            setup(ctx, t.key, t.lvl, true, false);
            run(ctx, `TUTORIALS['${t.key}'].advanced.demo = function (c, done) { done(); };`);
            run(ctx, `showTutorial('${t.key}', function () { window.__done = true; });`);
            eq(run(ctx, `window.__screen`), 'screen-tutorial');
            eq(run(ctx, `document.getElementById('tut-title').innerText.indexOf('پیشرفته') !== -1`), true);

            setup(ctx, t.key, t.lower, true, false);
            run(ctx, `showTutorial('${t.key}', function () { window.__done = true; });`);
            eq(run(ctx, `window.__done`), true, 'سطح پایین نباید پیشرفته ببیند');
        });
    }

    test('memory: تیوتوریال پایه چهار فاز را پوشش می‌دهد', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'ui', 'tutorial.js'), 'utf8');
        const start = src.indexOf('TUTORIALS.memory.demo');
        const end = src.indexOf('// ---------- پیشرفته: Lure');
        const block = src.slice(start, end);
        ok(block.indexOf('مرحله ۱ از ۴') !== -1, 'فاز ۱');
        ok(block.indexOf('مرحله ۴ از ۴') !== -1, 'فاز ۴');
        ok(block.indexOf('برعکس') !== -1, 'اشاره به بازخوانی معکوس');
    });

    test('پیام‌های کلیدی هر شش قانون وجود دارند', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'ui', 'tutorial.js'), 'utf8');
        for (const phrase of ['شبیه قبلی', 'دقیقاً یکسان', 'برعکس', 'cue', 'مرجع پنهان', 'مداخله']) {
            ok(src.indexOf(phrase) !== -1, phrase);
        }
    });
});
