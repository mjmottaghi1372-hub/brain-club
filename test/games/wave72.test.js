// =====================================================
// wave72.test.js — گام ۷.۲: RiverRanger / NumHunt
// =====================================================
'use strict';

const { createContext, run, suite, test, eq, ok } = require('../_harness');

function makeFakeTime() {
    let t = 0, seq = 0;
    const timers = new Map();
    const set = (fn, ms) => { const id = ++seq; timers.set(id, { at: t + Math.max(0, ms), fn, every: null }); return id; };
    const setEvery = (fn, ms) => { const id = ++seq; const p = Math.max(1, ms); timers.set(id, { at: t + p, fn, every: p }); return id; };
    const clear = (id) => timers.delete(id);
    function advance(ms) {
        const target = t + ms; let guard = 0;
        for (;;) {
            if (++guard > 40000) throw new Error('حلقه در fake timer');
            let nextId = null, nextAt = Infinity;
            timers.forEach((v, id) => { if (v.at <= target && v.at < nextAt) { nextAt = v.at; nextId = id; } });
            if (nextId === null) break;
            t = nextAt;
            const v = timers.get(nextId);
            if (v.every) v.at = t + v.every; else timers.delete(nextId);
            v.fn();
        }
        t = target;
    }
    return { set, clear, setEvery, clearEvery: clear, advance, now: () => t };
}

function boot(ageGroup) {
    const ft = makeFakeTime();
    const ctx = createContext({
        ageGroup: ageGroup || 'child',
        extraFiles: ['clock.js', 'canvas-renderer.js', 'game-controller.js', 'engine.js', 'js/games/riverranger.js', 'js/games/numhunt.js']
    });
    ctx.__ft = ft;
    run(ctx, `
        var TUTORIALS = {};
        var history = window.history;
        var showScreen = function () {};
        clock._inject({
            now: () => __ft.now(),
            set: (fn, ms) => __ft.set(fn, ms),
            clear: (id) => __ft.clear(id),
            every: (fn, ms) => __ft.setEvery(fn, ms),
            clearEvery: (id) => __ft.clearEvery(id)
        });
        // rAF خنثی: در تست، زمان را تایمر منطقی ۵۰ms جلو می‌برد
        CanvasRenderer._inject({ now: () => __ft.now(), raf: () => 0, caf: () => {} });
        state.games.riverranger.tutorialSeen = true;
        state.games.numhunt_junior.tutorialSeen = true;
        state.games.numhunt_senior.tutorialSeen = true;
    `);
    return { ctx, ft };
}

// =====================================================
suite('۷.۲ — RiverRanger', () => {
    test('شروع و تولید حیوان با clock.every', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger')`);
        eq(run(ctx, `__c = riverRangerSession.ctl; __c.status`), 'running');
        eq(run(ctx, `__c.roundCount`), 1);
        ft.advance(2000);
        eq(run(ctx, `riverRangerSession.animals.length`), 1);
        eq(run(ctx, `riverRangerSession.animals[0].shouldClick`), false, 'حیوان اول تطابق نیست');
    });

    test('کلیک روی تطابق امتیاز می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl; var __rnd = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000);   // حیوان اول: بدون تطابق
        ft.advance(2000);   // حیوان دوم: isMatch = 0.1 < 0.4
        const state = run(ctx, `(() => { const a = riverRangerSession.animals; return { n: a.length, should: a[1].shouldClick }; })()`);
        eq(state.n, 2);
        eq(state.should, true);
        run(ctx, `riverRangerSession.tapAnimal(riverRangerSession.animals[1], 100, 100); Math.random = __rnd;`);
        eq(run(ctx, `__c.score`), 10);
        eq(run(ctx, `__c.state.correctCount`), 1);
    });

    test('Miss خودکار خطا ثبت می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl; var __rnd2 = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000);
        ft.advance(2000);
        ft.advance(3600); // از دست رفتن حیوان بدون کلیک
        run(ctx, `Math.random = __rnd2;`);
        ok(run(ctx, `__c.state.wrongCount`) >= 1, 'حداقل یک miss ثبت شود');
    });

    test('Lure فقط L5-6', () => {
        const { ctx } = boot('adult');
        eq(run(ctx, `!!GAME_CONFIGS.riverranger[1].lure`), false);
        eq(run(ctx, `!!GAME_CONFIGS.riverranger[5].lure`), true);
        eq(run(ctx, `!!GAME_CONFIGS.riverranger[6].lure`), true);
    });
});

// =====================================================
suite('۷.۲ — NumHunt', () => {
    test('junior: فاز حفظ ۲ ثانیه سپس شکار', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('numhunt_junior')`);
        eq(run(ctx, `__c = numhuntSession.ctl; __c.roundCount`), 1);
        eq(run(ctx, `numhuntSession.huntActive`), false);
        ft.advance(2100);
        eq(run(ctx, `numhuntSession.huntActive`), true);
        eq(run(ctx, `document.getElementById('nj-grid').children.length`), run(ctx, `GAME_CONFIGS.numhunt_junior[1].items`));
    });

    test('پیدا کردن همه هدف‌ها امتیاز و پایان جلسه', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('numhunt_junior'); __c = numhuntSession.ctl;`);
        ft.advance(2100);
        const targets = run(ctx, `numhuntSession.arr.map((v, i) => v === numhuntSession.targetSymbol ? i : -1).filter(i => i >= 0)`);
        for (const i of targets) run(ctx, `document.getElementById('nj-grid').children[${i}].onclick()`);
        eq(run(ctx, `__c.score`), run(ctx, `GAME_CONFIGS.numhunt_junior[1].pointsPerHit * GAME_CONFIGS.numhunt_junior[1].targetCount`));
        ft.advance(900);
        eq(run(ctx, `__c.status`), 'ended');
    });

    test('senior: کلیک اشتباه جریمه دارد ولی بازی ادامه می‌یابد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('numhunt_senior'); __c = numhuntSession.ctl;`);
        ft.advance(2100);
        run(ctx, `__wrong = numhuntSession.arr.findIndex(v => v != numhuntSession.targetNumber);
            document.getElementById('ns-grid').children[__wrong].onclick();`);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        eq(run(ctx, `__c.status`), 'running');
    });

    test('L6: فاز معکوس بعد از پیدا کردن همه (Backward Corsi)', () => {
        const { ctx, ft } = boot('adult');
        run(ctx, `setLevel('numhunt_junior', 6); startGame('numhunt_junior')`);
        eq(run(ctx, `__c = numhuntSession.ctl; __c.roundCount`), 2, 'دو فاز: پیدا کردن + معکوس');
        ft.advance(2100);

        const targets = run(ctx, `numhuntSession.arr.map((v, i) => v === numhuntSession.targetSymbol ? i : -1).filter(i => i >= 0)`);
        for (const i of targets) run(ctx, `document.getElementById('nj-grid').children[${i}].onclick()`);
        ft.advance(900);
        eq(run(ctx, `__c.roundIndex`), 1, 'فاز معکوس');
        eq(run(ctx, `!!numhuntSession.recallExpected`), true);

        const reversed = run(ctx, `numhuntSession.hitOrder.slice().reverse()`);
        for (const idx of reversed) run(ctx, `document.getElementById('nj-grid').children[${idx}].onclick()`);
        ft.advance(700);
        eq(run(ctx, `__c.status`), 'ended');
    });

    test('Backward Corsi فقط در سطح ۶', () => {
        const { ctx } = boot('adult');
        eq(run(ctx, `!!GAME_CONFIGS.numhunt_junior[5].backwardCorsi`), false);
        eq(run(ctx, `!!GAME_CONFIGS.numhunt_junior[6].backwardCorsi`), true);
    });
});
