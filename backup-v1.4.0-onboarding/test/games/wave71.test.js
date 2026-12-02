// =====================================================
// wave71.test.js — گام ۷.۱: ShapeHunt / SpeedMatch / Suitcase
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
            if (++guard > 30000) throw new Error('حلقه در fake timer');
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
        extraFiles: ['clock.js', 'game-controller.js', 'engine.js',
            'js/games/shapehunt.js', 'js/games/speedmatch.js', 'js/games/suitcase.js']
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
        state.games.shapehunt.tutorialSeen = true;
        state.games.speedmatch.tutorialSeen = true;
        state.games.suitcase.tutorialSeen = true;
    `);
    return { ctx, ft };
}

// =====================================================
suite('۷.۱ — ShapeHunt', () => {
    test('شروع: یک جلسه، گرید ساخته می‌شود', () => {
        const { ctx } = boot();
        run(ctx, `startGame('shapehunt')`);
        eq(run(ctx, `__c = shapehuntSession.ctl; __c.status`), 'running');
        eq(run(ctx, `__c.roundCount`), 1);
        const n = run(ctx, `__c.round.items.length`);
        eq(n, run(ctx, `GAME_CONFIGS.shapehunt[1].totalItems`));
        eq(run(ctx, `document.getElementById('sh-grid').children.length`), n);
    });

    test('کلیک هدف امتیاز می‌دهد و بعد از همه هدف‌ها جلسه تمام می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('shapehunt')`);
        run(ctx, `__c = shapehuntSession.ctl;
            __round = __c.round;
            __targets = __round.items.map((it, i) => it.isTarget ? i : -1).filter(i => i >= 0);`);
        const pts = run(ctx, `GAME_CONFIGS.shapehunt[1].pointsPerHit * GAME_CONFIGS.shapehunt[1].targetCount`);
        for (let k = 0; k < run(ctx, `__targets.length`); k++) {
            run(ctx, `document.getElementById('sh-grid').children[__targets[${k}]].onclick()`);
        }
        eq(run(ctx, `__c.score`), pts);
        ft.advance(800);
        eq(run(ctx, `__c.status`), 'ended');
        eq(run(ctx, `gameActive`), false);
        eq(run(ctx, `state.gameHistory.length`), 1);
    });

    test('کلیک اشتباه امتیاز نمی‌دهد ولی جلسه را نمی‌بندد', () => {
        const { ctx } = boot();
        run(ctx, `startGame('shapehunt')`);
        run(ctx, `__c = shapehuntSession.ctl;
            __wrong = __c.round.items.findIndex(it => !it.isTarget);
            document.getElementById('sh-grid').children[__wrong].onclick();`);
        eq(run(ctx, `__c.score`), 0);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        eq(run(ctx, `__c.status`), 'running');
    });
});

// =====================================================
suite('۷.۱ — SpeedMatch', () => {
    test('راندهای warmup خودکار رد می‌شوند (۲back = دو راند)', () => {
        const { ctx, ft } = boot();
        run(ctx, `setLevel('speedmatch', 3); startGame('speedmatch')`);
        eq(run(ctx, `__c = speedMatchSession.ctl; __c.roundCount`), run(ctx, `GAME_CONFIGS.speedmatch[3].itemsCount`));
        ok(run(ctx, `!!__c.round.skip`), 'راند اول skip است');
        const step = run(ctx, `Math.round(GAME_CONFIGS.speedmatch[3].timePerItem / 1.5)`) + 50;
        ft.advance(step);
        eq(run(ctx, `__c.roundIndex`), 1);
        ok(run(ctx, `!!__c.round.skip`), 'راند دوم هم skip است');
        eq(run(ctx, `__c.state.correctCount + __c.state.wrongCount`), 0, 'warmup تریال حساب نمی‌شود');
        ft.advance(step);
        eq(run(ctx, `__c.roundIndex`), 2);
        eq(run(ctx, `!!__c.round.skip`), false);
    });

    test('پاسخ درست/غلط امتیاز و آمار را به‌روز می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('speedmatch')`);
        const step = run(ctx, `Math.round(GAME_CONFIGS.speedmatch[1].timePerItem / 1.5)`) + 50;
        ft.advance(step); ft.advance(step);

        run(ctx, `__c = speedMatchSession.ctl; __c.submit(!!__c.round.isMatch)`);
        eq(run(ctx, `__c.state.correctCount`), 1);
        eq(run(ctx, `__c.score`), 10);
        ft.advance(700);

        run(ctx, `__c.submit(!__c.round.isMatch)`);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        eq(run(ctx, `__c.score`), 5, 'جریمه ۵ امتیاز');
    });

    test('Lure فقط در سطح ۵ و ۶ فعال است', () => {
        const { ctx } = boot('adult');
        eq(run(ctx, `!!GAME_CONFIGS.speedmatch[1].lure`), false);
        eq(run(ctx, `!!GAME_CONFIGS.speedmatch[5].lure`), true);
        eq(run(ctx, `!!GAME_CONFIGS.speedmatch[6].lure`), true);
    });
});

// =====================================================
suite('۷.۱ — Suitcase', () => {
    test('قرینه تک‌تا و دوتا درست است', () => {
        const { ctx } = boot();
        eq(run(ctx, `scsMirrorCell(0, 0, 4, 4, 'h', false)`), { r: 3, c: 0 });
        eq(run(ctx, `scsMirrorCell(0, 0, 4, 4, 'v', false)`), { r: 0, c: 3 });
        eq(run(ctx, `scsMirrorCell(0, 0, 4, 4, 'h', true)`), { r: 3, c: 3 });
    });

    test('شروع: تعداد راندها از config', () => {
        const { ctx } = boot();
        run(ctx, `startGame('suitcase')`);
        eq(run(ctx, `__c = suitcaseSession.ctl; __c.roundCount`), run(ctx, `GAME_CONFIGS.suitcase[1].rounds`));
        eq(run(ctx, `__c.round.doubleFold`), false);
    });

    test('انتخاب خانه درست امتیاز می‌دهد و راند عوض می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('suitcase')`);
        run(ctx, `__c = suitcaseSession.ctl;
            __r = __c.round;
            __pick = null;
            for (var r = 0; r < __r.cfg.rows && !__pick; r++) {
                for (var c = 0; c < __r.cfg.cols && !__pick; c++) {
                    var m = scsMirrorCell(r, c, __r.cfg.rows, __r.cfg.cols, __r.dir, __r.doubleFold);
                    if (__r.grid[r][c] === null && __r.grid[m.r][m.c] === null) __pick = { r: r, c: c };
                }
            }`);
        ok(run(ctx, `!!__pick`), 'یک خانه درست باید پیدا شود');
        run(ctx, `__c.submit(__pick)`);
        eq(run(ctx, `__c.state.correctCount`), 1);
        eq(run(ctx, `__c.score`), 10);
        ft.advance(1200);
        eq(run(ctx, `__c.roundIndex`), 1);
    });

    test('L5-6 تای دوبل دارند', () => {
        const { ctx } = boot('adult');
        run(ctx, `setLevel('suitcase', 5); startGame('suitcase')`);
        eq(run(ctx, `__c = suitcaseSession.ctl; __c.round.doubleFold`), true);
    });
});
