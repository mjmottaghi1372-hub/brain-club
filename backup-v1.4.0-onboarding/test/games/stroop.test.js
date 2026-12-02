// =====================================================
// stroop.test.js — گام ۴: استروپ روی GameController
// کل مسیر واقعی: engine.startGame → stroop → controller → endSingleGame
// با clock تزریقی؛ هیچ تایمر واقعی زده نمی‌شود.
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

// ---------- fake timer ----------
function makeFakeTime() {
    let t = 0, seq = 0;
    const timers = new Map();

    const set = (fn, ms) => {
        const id = ++seq;
        timers.set(id, { at: t + Math.max(0, ms), fn, every: null });
        return id;
    };
    const setEvery = (fn, ms) => {
        const id = ++seq;
        const period = Math.max(1, ms);
        timers.set(id, { at: t + period, fn, every: period });
        return id;
    };
    const clear = (id) => { timers.delete(id); };

    function advance(ms) {
        const target = t + ms;
        let guard = 0;
        for (;;) {
            if (++guard > 20000) throw new Error('حلقه بی‌پایان در fake timer');
            let nextId = null, nextAt = Infinity;
            timers.forEach((v, id) => {
                if (v.at <= target && v.at < nextAt) { nextAt = v.at; nextId = id; }
            });
            if (nextId === null) break;
            t = nextAt;
            const v = timers.get(nextId);
            if (v.every) v.at = t + v.every;
            else timers.delete(nextId);
            v.fn();
        }
        t = target;
    }

    return { set, clear, setEvery, clearEvery: clear, advance, now: () => t, pending: () => timers.size };
}

// ---------- boot: کل زنجیره engine + controller + stroop ----------
function boot() {
    const ft = makeFakeTime();
    const ctx = createContext({
        extraFiles: ['clock.js', 'game-controller.js', 'engine.js', 'js/games/stroop.js']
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
    `);

    return { ctx, ft };
}

// پاسخ درست/غلط از داخل کنترلر
function answerCorrect(ctx, ft) {
    run(ctx, `__c = stroopSession.ctl; __c.submit(__c.round.correct);`);
    ft.advance(500);
}

// =====================================================
suite('استروپ — اتصال به کنترلر', () => {
    test('startGame کنترلر را می‌سازد و راند اول را رندر می‌کند', () => {
        const { ctx } = boot();
        run(ctx, `startGame('stroop_junior')`);

        eq(run(ctx, `gameInProgress`), true);
        eq(run(ctx, `stroopSession !== null`), true);
        eq(run(ctx, `__c = stroopSession.ctl; __c.status`), 'running');
        eq(run(ctx, `__c.roundCount`), 16);          // GAME_CONFIGS[1].rounds
        eq(run(ctx, `__c.roundIndex`), 0);
        eq(run(ctx, `gameAdaptive.active`), true);
        ok(run(ctx, `typeof __c.round.correct === 'string'`), 'پاسخ درست راند ساخته شود');
    });

    test('پاسخ درست امتیاز می‌دهد و به راند بعد می‌رود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);

        run(ctx, `__c = stroopSession.ctl; __c.submit(__c.round.correct);`);
        eq(run(ctx, `document.getElementById('sj-feedback').innerText`), '✅ آفرین!');
        eq(run(ctx, `currentGameScore`), 10);        // cfg.points سطح ۱

        ft.advance(500);                              // تأخیر ۵۰۰ms کنترلر
        eq(run(ctx, `__c.roundIndex`), 1);
    });

    test('پاسخ غلط امتیاز نمی‌دهد و بازخورد درست دارد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);

        run(ctx, `__c = stroopSession.ctl;
            __c.submit(__c.round.correct === 'day' ? 'night' : 'day');`);
        eq(run(ctx, `document.getElementById('sj-feedback').innerText`), '❌ دقت کن!');
        eq(run(ctx, `currentGameScore`), 0);
        eq(run(ctx, `__c.state.wrongCount`), 1);

        ft.advance(500);
    });

    test('بعد از ۳ خطای متوالی Hint modal می‌آید و بازی تمام نمی‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);
        for (let i = 0; i < 3; i++) {
            run(ctx, `__c = stroopSession.ctl;
                __c.submit(__c.round.correct === 'day' ? 'night' : 'day');`);
            ft.advance(700);
        }
        eq(run(ctx, `gameActive`), true, 'بازی نباید تمام شود');
        eq(run(ctx, `document.getElementById('custom-modal').style.display`), 'flex', 'مودال Hint');
        eq(run(ctx, `__c.status`), 'paused', 'تایمر باید متوقف شود');

        run(ctx, `hintContinue()`);
        eq(run(ctx, `gameInProgress`), true);
        eq(run(ctx, `__c.status`), 'running', 'بازی ادامه می‌یابد');
        ok(run(ctx, `__c.state.timer !== null`), 'تایمر تازه ساخته شود');

        run(ctx, `__c.submit(__c.round.correct === 'day' ? 'night' : 'day');`);
        ok(run(ctx, `document.getElementById('sj-feedback').innerText.indexOf('جان') === -1`),
            'هیچ پیام «جان» نباید باشد');
    });
});

// =====================================================
suite('استروپ — DDA روی کنترلر', () => {
    test('۶ پاسخ درست متوالی → ارتقا به سطح ۲', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);
        for (let i = 0; i < 6; i++) answerCorrect(ctx, ft);

        eq(run(ctx, `gameAdaptive.currentLevel`), 2);
        ok(run(ctx, `document.getElementById('sj-level-badge').innerText`).indexOf('۲') !== -1,
            'badge باید سطح ۲ را نشان دهد');
    });

    test('پایان جلسه: finalize یک‌بار + ضریب DDA + پیام استروپ', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);
        for (let i = 0; i < 16; i++) answerCorrect(ctx, ft);

        eq(run(ctx, `gameActive`), false);
        eq(run(ctx, `gameInProgress`), false);
        eq(run(ctx, `gameAdaptive.active`), false);            // فقط یک‌بار finalize
        eq(run(ctx, `state.gameHistory.length`), 1);
        eq(run(ctx, `state.gameHistory[0].passed`), true);
        // امتیاز خام ۱۶۰ است، ولی با ضریب سطح (۱٫۲ به بالا) ذخیره می‌شود
        ok(run(ctx, `state.gameHistory[0].score > 160`), 'ضریب DDA باید اعمال شود');
        eq(run(ctx, `state.games.stroop_junior.best`), run(ctx, `state.gameHistory[0].score`));
        eq(run(ctx, `document.getElementById('sr-message').innerText`), 'روز و شب تموم شد!');
        eq(run(ctx, `__c.status`), 'ended');
    });
});

// =====================================================
suite('استروپ — Pause / Resume / Cleanup', () => {
    test('pause یعنی زمان نمی‌گذرد، resume ادامه می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('stroop_junior')`);
        ft.advance(1000);
        run(ctx, `GAME_PAUSE_HOOKS.stroop_junior()`);
        eq(run(ctx, `__c = stroopSession.ctl; __c.status`), 'paused');

        ft.advance(10000);
        eq(run(ctx, `__c.state.wrongCount`), 0, 'در pause تایمر راند نباید منقضی شود');

        run(ctx, `GAME_RESUME_HOOKS.stroop_junior()`);
        eq(run(ctx, `__c.status`), 'running');
        ft.advance(3600);                                // 1000 + 3600 > 4500
        eq(run(ctx, `__c.state.wrongCount`), 1);
    });

    test('cleanup کنترلر را می‌بندد و تایمری باقی نمی‌گذارد', () => {
        const { ctx } = boot();
        run(ctx, `startGame('stroop_junior')`);
        run(ctx, `GAME_CLEANUP_HOOKS.stroop_junior()`);

        eq(run(ctx, `stroopSession`), null);
        eq(run(ctx, `clock._sizes.timeouts`), 0);
        eq(run(ctx, `clock._sizes.intervals`), 0);
    });
});

// =====================================================
suite('استروپ — قرارداد فایل بازی', () => {
    test('هیچ setTimeout/setInterval خامی در stroop.js نیست', () => {
        const src = fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'games', 'stroop.js'), 'utf8');
        const code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
        ok(!/(^|[^.\w])setTimeout\s*\(/.test(code), 'setTimeout خام ممنوع است');
        ok(!/(^|[^.\w])setInterval\s*\(/.test(code), 'setInterval خام ممنوع است');
        ok(!/registerWrong\s*\(/.test(code), 'registerWrong باید حذف شده باشد');
    });

    test('استروپ سنیر: کلمه و رنگ جوهر جدا ساخته می‌شوند', () => {
        const { ctx } = boot();
        run(ctx, `startGame('stroop_senior')`);
        eq(run(ctx, `__c = stroopSession.ctl; __c.status`), 'running');
        ok(run(ctx, `typeof __c.round.word === 'string' && typeof __c.round.ink === 'string'`),
            'راند senior باید word/ink داشته باشد');
        eq(run(ctx, `document.getElementById('ss-btns').className`), 'stroop-btn-grid');
    });
});
