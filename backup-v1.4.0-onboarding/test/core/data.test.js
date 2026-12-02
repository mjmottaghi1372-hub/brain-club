// =====================================================
// data.test.js — فاز ۱٫۱: sessionLog، RT، تاریخچه ۲۰۰، aggregates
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

function boot() {
    const ft = makeFakeTime();
    const ctx = createContext({ extraFiles: ['clock.js', 'game-controller.js', 'engine.js', 'js/games/stroop.js'] });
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
        state.games.stroop_junior.tutorialSeen = { base: true, advanced: true };
    `);
    return { ctx, ft };
}

function playStroop(ctx, ft, opts) {
    const o = opts || {};
    run(ctx, `startGame('stroop_junior'); __c = stroopSession.ctl;`);
    const n = o.rounds || 16;
    for (let i = 0; i < n; i++) {
        run(ctx, `__c.state.roundStartedAt = Date.now() - 35;`);
        if (i === 1 && o.pause) {
            run(ctx, `__c.pause();`);
            run(ctx, `__c.resume();`);
        }
        if (i === 2 && o.hint) run(ctx, `__c.hint();`);
        run(ctx, `__c.submit(__c.round.correct);`);
        ft.advance(650);
    }
    if (n < 16) run(ctx, `if (__c.status !== 'ended') __c.end(false);`);
    ft.advance(200);
}

// =====================================================
suite('۱٫۱ — sessionLog و RT', () => {
    test('هر جلسه یک sessionLog با trialهای RT مثبت می‌سازد', () => {
        const { ctx, ft } = boot();
        playStroop(ctx, ft);
        eq(run(ctx, `state.sessionLog.length`), 1);
        eq(run(ctx, `state.sessionLog[0].trials.length`), 16);
        eq(run(ctx, `state.sessionLog[0].gameKey`), 'stroop_junior');
        ok(run(ctx, `state.sessionLog[0].meanRtMs`) > 0, 'meanRtMs');
        ok(run(ctx, `state.sessionLog[0].trials[0].rtMs`) > 0, 'rtMs');
    });

    test('دقت، تعداد درست/غلط و سطح‌ها ثبت می‌شوند', () => {
        const { ctx, ft } = boot();
        playStroop(ctx, ft, { rounds: 8 });
        const s = run(ctx, `state.sessionLog[0]`);
        eq(s.correct, 8);
        eq(s.wrong, 0);
        eq(s.accuracy, 1);
        ok(s.startLevel >= 1 && s.endLevel >= s.startLevel, 'سطوح');
        ok(s.activeMs >= 0, 'activeMs');
    });

    test('pauseCount و hintCount در جلسه ثبت می‌شوند', () => {
        const { ctx, ft } = boot();
        playStroop(ctx, ft, { pause: true, hint: true });
        const s = run(ctx, `state.sessionLog[0]`);
        ok(s.pauseCount >= 1, 'pauseCount');
        ok(s.hintCount >= 1, 'hintCount');
    });

    test('dataVersion = 4 و aggregates بعد از جلسه ساخته می‌شود', () => {
        const { ctx, ft } = boot();
        playStroop(ctx, ft);
        eq(run(ctx, `state.dataVersion`), 4);
        eq(run(ctx, `state.aggregates.byGame.stroop_junior.sessions`), 1);
    });
});

// =====================================================
suite('۱٫۱ — تاریخچه و تجمیع', () => {
    test('سقف gameHistory به ۲۰۰ رسیده است', () => {
        const { ctx } = boot();
        run(ctx, `for (let i = 0; i < 250; i++) addToHistory('stroop_junior', i, 1, true, 0, 0);`);
        eq(run(ctx, `state.gameHistory.length`), 200);
    });

    test('aggregates.byGame بعد از ۳ جلسه = ۳', () => {
        const { ctx } = boot();
        run(ctx, `ensureSessionData();
            for (let i = 0; i < 3; i++) {
                commitSessionLog({ key: 'stroop_junior', score: 100 + i, threshold: 100, passed: true, startLevel: 1, peakLevel: 2, endLevel: 2, wasDDAUsed: true });
            }`);
        eq(run(ctx, `state.aggregates.byGame.stroop_junior.sessions`), 3);
        eq(run(ctx, `state.aggregates.byDomain.flexibility.sessions`), 3);
        ok(run(ctx, `Object.keys(state.aggregates.weekly).length`) >= 1, 'weekly');
    });

    test('سقف sessionLog = ۵۰۰', () => {
        const { ctx } = boot();
        run(ctx, `ensureSessionData();`);
        run(ctx, `for (let i = 0; i < 505; i++) {
            state.sessionLog.push({ id: 'x' + i, gameKey: 'stroop_junior', endedAt: Date.now(), score: 1, passed: true });
        }
        commitSessionLog({ key: 'stroop_junior', score: 1, threshold: 0, passed: true, startLevel: 1, peakLevel: 1, endLevel: 1 });`);
        eq(run(ctx, `state.sessionLog.length`), 500);
    });

    test('مهاجرت از gameHistory به sessionLog', () => {
        const { ctx } = boot();
        run(ctx, `state.gameHistory = [
            { gameKey: 'stroop_junior', score: 120, level: 2, date: 1700000000000, passed: true },
            { gameKey: 'memory', score: 40, level: 1, date: 1700000100000, passed: false }
        ];
        delete state.sessionLog; delete state.aggregates;
        ensureSessionData();`);
        eq(run(ctx, `state.sessionLog.length`), 2);
        eq(run(ctx, `state.sessionLog[0].migrated`), true);
        eq(run(ctx, `state.sessionLog[0].score`), 120);
        eq(run(ctx, `state.aggregates.byGame.memory.sessions`), 1);
    });
});
