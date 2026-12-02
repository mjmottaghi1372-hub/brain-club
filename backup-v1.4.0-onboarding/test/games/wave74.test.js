// =====================================================
// wave74.test.js — گام ۷.۴: SymbolDiff / WordHunt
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
            if (++guard > 60000) throw new Error('حلقه در fake timer');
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
        extraFiles: ['clock.js', 'game-controller.js', 'engine.js', 'js/games/symboldiff.js', 'js/games/wordhunt.js']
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
        state.games.symboldiff.tutorialSeen = true;
        state.games.wordhunt_junior.tutorialSeen = true;
        state.games.wordhunt_senior.tutorialSeen = true;
    `);
    return { ctx, ft };
}

// =====================================================
suite('۷.۴ — SymbolDiff', () => {
    test('گرید ساخته می‌شود و پیدا کردن همه تفاوت‌ها امتیاز می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('symboldiff'); __c = symboldiffSession.ctl; __s = symboldiffSession;`);
        eq(run(ctx, `__c.roundCount`), 1);
        eq(run(ctx, `document.getElementById('sd-grid-target').children.length`), run(ctx, `__s.cfg.items`));

        const diffs = run(ctx, `[...__s.diffs]`);
        eq(diffs.length, run(ctx, `__s.cfg.diffs`));
        for (const i of diffs) run(ctx, `document.getElementById('sd-grid-target').children[${i}].onclick()`);

        eq(run(ctx, `__s.found`), diffs.length);
        eq(run(ctx, `__c.score`), run(ctx, `__s.cfg.points * __s.cfg.diffs`));
        ft.advance(900);
        eq(run(ctx, `__c.status`), 'ended');
    });

    test('کلیک اشتباه ۵ امتیاز کم می‌کند (با کف صفر)', () => {
        const { ctx } = boot();
        run(ctx, `startGame('symboldiff'); __c = symboldiffSession.ctl; __s = symboldiffSession;`);
        const wrong = run(ctx, `(() => { for (let i = 0; i < __s.cfg.items; i++) if (!__s.diffs.has(i)) return i; return -1; })()`);
        run(ctx, `document.getElementById('sd-grid-target').children[${wrong}].onclick()`);
        eq(run(ctx, `__c.score`), 0);
        eq(run(ctx, `__c.state.wrongCount`), 1);
    });

    test('L5-6: جدول مرجع بعد از hideRefAfterMs پنهان می‌شود', () => {
        const { ctx, ft } = boot('adult');
        run(ctx, `setLevel('symboldiff', 5); startGame('symboldiff'); __s = symboldiffSession;`);
        eq(run(ctx, `__s.cfg.showRef`), false);
        eq(run(ctx, `document.getElementById('sd-grid-ref').style.visibility`), 'visible');
        ft.advance(run(ctx, `__s.cfg.hideRefAfterMs`) + 50);
        eq(run(ctx, `document.getElementById('sd-grid-ref').style.visibility`), 'hidden');
    });
});

// =====================================================
suite('۷.۴ — WordHunt', () => {
    test('junior: گرید و هدف‌ها ساخته می‌شوند؛ پیدا کردن همه → پایان', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('wordhunt_junior'); __c = wordhuntSession.ctl; __s = wordhuntSession;`);
        eq(run(ctx, `document.getElementById('wj-grid').children.length`), run(ctx, `GAME_CONFIGS.wordhunt_junior[1].gridSize`));
        ok(run(ctx, `__s.total`) >= 3, 'حداقل ۳ هدف');
        ok(run(ctx, `__s.isTarget(__s.arr.find(x => __s.isTarget(x)))`), 'تابع هدف درست است');

        const idx = run(ctx, `__s.arr.map((x, i) => __s.isTarget(x) ? i : -1).filter(i => i >= 0)`);
        for (const i of idx) run(ctx, `document.getElementById('wj-grid').children[${i}].onclick()`);
        eq(run(ctx, `__s.found`), idx.length);
        ft.advance(900);
        eq(run(ctx, `__c.status`), 'ended');
        ok(run(ctx, `__c.score`) > 0, 'امتیاز سرعت باید ثبت شود');
    });

    test('senior: کلمات و نشانه‌گذاری text-mode', () => {
        const { ctx } = boot('adult');
        run(ctx, `setLevel('wordhunt_senior', 6); startGame('wordhunt_senior'); __c = wordhuntSession.ctl; __s = wordhuntSession;`);
        eq(run(ctx, `__s.isJunior`), false);
        const cls = run(ctx, `document.getElementById('ws-grid').children[0].className`);
        ok(cls.indexOf('text-mode') !== -1, 'حالت متنی');
        ok(run(ctx, `__s.total`) >= 3);
    });

    test('کلیک اشتباه جریمه زمانی دارد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('wordhunt_junior'); __c = wordhuntSession.ctl; __s = wordhuntSession;`);
        const wrong = run(ctx, `__s.arr.findIndex((x) => !__s.isTarget(x))`);
        ft.advance(500);
        run(ctx, `document.getElementById('wj-grid').children[${wrong}].onclick()`);
        eq(run(ctx, `__s.wrongClicks`), 1);
        eq(run(ctx, `__c.state.wrongCount`), 1);
    });
});
