// =====================================================
// engine.test.js — گام ۵: B3 (totalRounds) و B5 (کد مرده)
// فقط engine + state/config/core؛ شروع بازی با starter خنثی،
// تا خودِ _beginGame و initAdaptiveState سنجیده شوند.
// =====================================================
'use strict';

const { createContext, run, suite, test, eq } = require('../_harness');

function boot() {
    const ctx = createContext({ extraFiles: ['engine.js'] });
    run(ctx, `
        var TUTORIALS = {};
        var history = window.history;
        var showScreen = function () {};
        state.games.stroop_junior.tutorialSeen = true;
        state.games.stroop_senior.tutorialSeen = true;
    `);
    return ctx;
}

// =====================================================
suite('B3 — totalRounds از config', () => {
    test('سطح ۲ → ۲۰ راند (نه ۱)', () => {
        const ctx = boot();
        run(ctx, `
            GAME_STARTERS.stroop_junior = function () {};
            setLevel('stroop_junior', 2);
            startGame('stroop_junior');
        `);
        eq(run(ctx, `gameAdaptive.roundCount`), 20);
        eq(run(ctx, `gameAdaptive.roundCount`), run(ctx, `GAME_CONFIGS.stroop_junior[2].rounds`));
    });

    test('سطح ۳ → ۲۴ راند', () => {
        const ctx = boot();
        run(ctx, `
            GAME_STARTERS.stroop_junior = function () {};
            setLevel('stroop_junior', 3);
            startGame('stroop_junior');
        `);
        eq(run(ctx, `gameAdaptive.roundCount`), 24);
    });

    test('سطح شروع از سقف سنی کلیپ می‌شود', () => {
        const ctx = boot();
        run(ctx, `
            GAME_STARTERS.stroop_junior = function () {};
            setLevel('stroop_junior', 6);   // کودک: سقف ۴
            startGame('stroop_junior');
        `);
        eq(run(ctx, `gameAdaptive.baseLevel`), 4);
        eq(run(ctx, `gameAdaptive.roundCount`), run(ctx, `GAME_CONFIGS.stroop_junior[4].rounds`));
    });

    test('در حالت ارزیابی → adaptive فعال نمی‌شود', () => {
        const ctx = boot();
        run(ctx, `
            GAME_STARTERS.stroop_junior = function () {};
            window.isInAssessment = true;
            startGame('stroop_junior');
        `);
        eq(run(ctx, `gameAdaptive.active`), false);
    });
});

// =====================================================
suite('B5 — حذف کد مرده', () => {
    test('GAME_ADAPT_HOOKS حذف شده است', () => {
        const ctx = boot();
        eq(run(ctx, `typeof GAME_ADAPT_HOOKS`), 'undefined');
    });

    test('reportAdaptiveRoundStart حذف شده است', () => {
        const ctx = boot();
        eq(run(ctx, `typeof reportAdaptiveRoundStart`), 'undefined');
    });
});
