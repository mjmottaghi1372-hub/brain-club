// =====================================================
// wave73.test.js — گام ۷.۳: Memory / ScatterMem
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
        extraFiles: ['clock.js', 'game-controller.js', 'engine.js', 'js/games/memory.js', 'js/games/scattermem.js']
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
        state.games.memory.tutorialSeen = true;
        state.games.scattermem.tutorialSeen = true;
    `);
    return { ctx, ft };
}

const disp = (id) => `(document.getElementById('${id}').style.display || 'none')`;

// =====================================================
suite('۷.۳ — Memory', () => {
    test('چرخه چهار فاز تا پایان جلسه', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('memory'); __c = memorySession.ctl; __s = memorySession;`);
        ft.advance(100);
        eq(run(ctx, disp('me-visuals')), 'block', 'فاز تصاویر');

        ft.advance(run(ctx, `__s.cfg.showMs`));
        run(ctx, `startMemoryNumbers()`);
        eq(run(ctx, disp('me-numbers')), 'block');

        ft.advance(run(ctx, `__s.cfg.showMs`));
        run(ctx, `startMemoryInterference()`);
        eq(run(ctx, disp('me-interference')), 'block');

        run(ctx, `document.getElementById('me-math-answer').value = String(__s.mathAns); checkMemoryMath();`);
        eq(run(ctx, disp('me-recall-numbers')), 'block', 'بازخوانی اعداد');

        run(ctx, `document.getElementById('me-user-ans').value = __s.numbers; checkMemoryNumbers();`);
        eq(run(ctx, `Math.round(__c.score)`), run(ctx, `Math.round(__s.cfg.points / 2)`));

        ft.advance(2100);
        eq(run(ctx, disp('me-recall-visuals')), 'block');

        run(ctx, `(() => { const cont = document.getElementById('me-options');
            const btn = [...cont.children].find(b => __s.visuals.includes(b.innerText));
            btn.onclick(); return true; })()`);
        ft.advance(1300);
        eq(run(ctx, `__c.status`), 'ended');
        eq(run(ctx, `gameActive`), false);
    });

    test('L5-6: بازخوانی معکوس (Backward Recall)', () => {
        const { ctx, ft } = boot('adult');
        run(ctx, `setLevel('memory', 5); startGame('memory'); __c = memorySession.ctl; __s = memorySession;`);
        eq(run(ctx, `__s.backward`), true);
        ft.advance(100);
        ft.advance(run(ctx, `__s.cfg.showMs`)); run(ctx, `startMemoryNumbers()`);
        ft.advance(run(ctx, `__s.cfg.showMs`)); run(ctx, `startMemoryInterference()`);
        run(ctx, `document.getElementById('me-math-answer').value = String(__s.mathAns); checkMemoryMath();`);
        // ورود مستقیم (بدون معکوس) باید غلط باشد
        run(ctx, `document.getElementById('me-user-ans').value = __s.numbers; checkMemoryNumbers();`);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        ft.advance(2100);
        ok(run(ctx, `__s.numbers.split('').reverse().join('')`) !== run(ctx, `__s.numbers`), 'اعداد باید متفاوت باشند');
    });

    test('Backward Recall فقط L5-6', () => {
        const { ctx } = boot('adult');
        eq(run(ctx, `!!GAME_CONFIGS.memory[4].backwardRecall`), false);
        eq(run(ctx, `!!GAME_CONFIGS.memory[5].backwardRecall`), true);
        eq(run(ctx, `!!GAME_CONFIGS.memory[6].backwardRecall`), true);
    });
});

// =====================================================
suite('۷.۳ — ScatterMem', () => {
    test('نمایش سپس سوالات؛ سوال مکانی و زمانی در L4', () => {
        const { ctx, ft } = boot('adult');
        run(ctx, `setLevel('scattermem', 4); startGame('scattermem'); __c = scattermemSession.ctl; __s = scattermemSession;`);
        eq(run(ctx, `__c.roundCount`), 1);
        ft.advance(400);
        eq(run(ctx, disp('sc-question-area')), 'none', 'ابتدا نمایش');
        ft.advance(run(ctx, `__s.cfg.showMs`) + run(ctx, `__s.targets.length * 150`) + 600);
        eq(run(ctx, disp('sc-question-area')), 'block');
        ok(run(ctx, `__s.questions.length`) > 0);

        const texts = run(ctx, `__s.questions.map(q => q.text).join(' | ')`);
        ok(texts.indexOf('راست') !== -1, 'سوال مکانی باید باشد');
        ok(texts.indexOf('آخر') !== -1, 'سوال زمانی باید باشد');
    });

    test('پاسخ درست به همه سوال‌ها → پایان جلسه', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('scattermem'); __c = scattermemSession.ctl; __s = scattermemSession;`);
        ft.advance(400);
        ft.advance(run(ctx, `__s.cfg.showMs`) + 1200);

        for (let i = 0; i < run(ctx, `__s.questions.length`); i++) {
            run(ctx, `(() => { const q = __s.questions[__s.qIndex];
                const cont = document.getElementById('sc-q-options');
                const btn = [...cont.children].find(b => b.innerText === q.answer);
                btn.onclick(); return true; })()`);
            ft.advance(1300);
        }
        eq(run(ctx, `__c.status`), 'ended');
        ok(run(ctx, `__c.score`) > 0, 'امتیاز باید ثبت شود');
    });
});
