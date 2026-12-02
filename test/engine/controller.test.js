// =====================================================
// controller.test.js — تست چرخه حیات game-controller.js
// یک بازی ماک با ۴ تابع خالص می‌سازیم و کل چرخه را می‌گذرانیم:
//   start → buildRound → renderRound → submit/validate → next → end
// =====================================================
'use strict';

const { createContext, run, suite, test, eq, ok } = require('../_harness');

// ---------- fake timer (همان الگوی clock.test.js) ----------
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
            const v = timers.get(nextId);
            t = v.at;
            if (v.every) v.at = t + v.every;
            else timers.delete(nextId);
            v.fn();
        }
        t = target;
    }

    return { set, clear, setEvery, clearEvery: clear, advance, now: () => t, pending: () => timers.size };
}

// ---------- boot ----------
function boot() {
    const ft = makeFakeTime();
    const ctx = createContext({ extraFiles: ['clock.js', 'game-controller.js'] });
    ctx.__ft = ft;
    run(ctx, `clock._inject({
        now: () => __ft.now(),
        set: (fn, ms) => __ft.set(fn, ms),
        clear: (id) => __ft.clear(id),
        every: (fn, ms) => __ft.setEvery(fn, ms),
        clearEvery: (id) => __ft.clearEvery(id)
    });`);
    return { ctx, ft };
}

// ---------- بازی ماک ----------
const MOCK_SRC = `
    __log.length = 0;
    __log.push('register');
    GameController.register({
        key: 'stroop_junior',
        buildRound(cfg, info) {
            __log.push('build:' + info.roundIndex);
            return { n: info.roundIndex, level: info.level, phase: info.phase };
        },
        renderRound(round) { __log.push('render:' + round.n); },
        validateRound(round, answer) {
            __log.push('validate:' + round.n);
            return { correct: !!answer };
        },
        cleanup() { __log.push('cleanup'); }
    });
`;

function makeMock(extra = '') {
    const { ctx, ft } = boot();
    run(ctx, `var __log = [];`);
    run(ctx, MOCK_SRC + extra);
    return { ctx, ft };
}

// deps سبک: بدون DOM/صدا، rounds و threshold قابل کنترل
const DEPS = `({
    sound: function () {},
    ui: {
        badge: function (l) { __log.push('badge:' + l); },
        score: function (s) { __log.push('score:' + s); },
        toast: function (t) { __log.push('toast:' + t); },
        clearRound: function () {}
    },
    rounds: function () { return __rounds; },
    threshold: function () { return __threshold; },
    finish: function (r) { __finish.push(r); },
    name: function () { return 'تست'; }
})`;

// =====================================================
suite('رجیستری', () => {
    test('register / has / get / keys', () => {
        const { ctx } = makeMock();
        eq(run(ctx, `GameController.has('stroop_junior')`), true);
        eq(run(ctx, `GameController.keys()`), ['stroop_junior']);
        eq(run(ctx, `GameController.get('nope')`), null);
    });

    test('register بدون key خطا می‌دهد', () => {
        const { ctx } = makeMock();
        let msg = '';
        try { run(ctx, `GameController.register({})`); } catch (e) { msg = e.message; }
        ok(msg.indexOf('key') !== -1, 'باید خطای key بدهد');
    });

    test('create بدون buildRound خطا می‌دهد', () => {
        const { ctx } = makeMock();
        let msg = '';
        try {
            run(ctx, `GameController.create({ game: { key: 'x', renderRound(){}, validateRound(){} } })`);
        } catch (e) { msg = e.message; }
        ok(msg.indexOf('buildRound') !== -1, 'باید خطای buildRound بدهد');
    });
});

// =====================================================
suite('شروع جلسه', () => {
    test('start وضعیت running و راند اول را می‌سازد', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        eq(run(ctx, `__c.status`), 'running');
        eq(run(ctx, `__c.roundIndex`), 0);
        eq(run(ctx, `__c.roundCount`), 3);
        eq(run(ctx, `__c.round.n`), 0);
        eq(run(ctx, `__log.indexOf('build:0') !== -1 && __log.indexOf('render:0') !== -1`), true);
        ok(run(ctx, `__log.indexOf('build:0') < __log.indexOf('render:0')`), 'build باید قبل از render باشد');
    });

    test('start دوباره در حال اجرا کاری نمی‌کند', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __log.length = 0; __c.start();`);
        eq(run(ctx, `__c.roundIndex`), 0);
        eq(run(ctx, `__log.length`), 0);
    });

    test('rounds از config خوانده می‌شود (پیش‌فرض)', () => {
        const { ctx } = makeMock();
        run(ctx, `__c = GameController.create({ game: GameController.get('stroop_junior'), advanceMs: 0 });
            __c.start();`);
        // stroop_junior سطح ۱ → ۱۶ راند
        eq(run(ctx, `__c.roundCount`), 16);
    });
});

// =====================================================
suite('پاسخ و امتیاز', () => {
    test('پاسخ درست امتیاز می‌دهد و به راند بعد می‌رود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __log.length = 0;
            __c.submit(true);`);
        eq(run(ctx, `__c.score`), 10);          // cfg.points = 10 برای stroop_junior
        eq(run(ctx, `__c.roundIndex`), 1);
        eq(run(ctx, `__log.indexOf('validate:0') !== -1`), true);
        eq(run(ctx, `__log.indexOf('render:1') !== -1`), true);
    });

    test('پاسخ غلط امتیاز نمی‌دهد', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(false);`);
        eq(run(ctx, `__c.score`), 0);
        eq(run(ctx, `__c.state.wrongCount`), 1);
    });

    test('دو پاسخ روی یک راند نادیده گرفته می‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 500 });
            __c.start(); __c.submit(true); __c.submit(true);`);
        eq(run(ctx, `__c.score`), 10);
        eq(run(ctx, `__c.roundIndex`), 0);   // هنوز در فاصله بین راندها
    });

    test('پاسخ بعد از پایان بی‌اثر است', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 1, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __c.submit(true);`);
        eq(run(ctx, `__c.status`), 'ended');
        eq(run(ctx, `__c.score`), 10);
    });
});

// =====================================================
suite('پایان جلسه', () => {
    test('پس از آخرین راند end یک‌بار صدا زده می‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 2, __threshold = 30, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __c.submit(true);`);
        eq(run(ctx, `__c.status`), 'ended');
        eq(run(ctx, `__finish.length`), 1);
        eq(run(ctx, `__finish[0].score`), 20);
        eq(run(ctx, `__finish[0].passed`), false);   // 20 < 30
        eq(run(ctx, `__finish[0].rounds`), 2);
    });

    test('threshold رد شده → passed=true', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 2, __threshold = 20, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __c.submit(true);`);
        eq(run(ctx, `__finish[0].passed`), true);
    });

    test('forceFail → passed=false حتی با امتیاز کافی', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 2, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __c.end(true);`);
        eq(run(ctx, `__finish[0].passed`), false);
        eq(run(ctx, `__finish[0].forceFail`), true);
        eq(run(ctx, `__finish[0].message`), 'بازی تموم شد!');
    });

    test('end دوبار اجرا نمی‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 2, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.end(); __c.end();`);
        eq(run(ctx, `__finish.length`), 1);
    });

    test('ضریب DDA در finalScore اعمال می‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __c.submit(true); __c.submit(true);`);
        const score = run(ctx, `__finish[0].score`);
        const mult = run(ctx, `__finish[0].multiplier`);
        eq(run(ctx, `__finish[0].finalScore`), Math.round(score * mult));
    });
});

// =====================================================
suite('تایمر راند', () => {
    test('اتمام زمان → پاسخ غلط و راند بعد', () => {
        const { ctx, ft } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        ft.advance(4600); // timePerRound سطح ۱ = 4500
        eq(run(ctx, `__c.state.wrongCount`), 1);
        eq(run(ctx, `__c.roundIndex`), 1);
        eq(run(ctx, `__c.score`), 0);
    });

    test('پاسخ به‌موقع تایمر راند را متوقف می‌کند', () => {
        const { ctx, ft } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        ft.advance(1000);
        run(ctx, `__c.submit(true)`);
        // راند ۱ از t=1000 شروع شده؛ در t=5500 فقط تایمر همان راند منقضی می‌شود
        ft.advance(5000);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        eq(run(ctx, `__c.roundIndex`), 2);
    });
});

// =====================================================
suite('Pause / Resume', () => {
    test('pause تایمر را متوقف و resume ادامه می‌دهد', () => {
        const { ctx, ft } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        ft.advance(1000);
        run(ctx, `__c.pause()`);
        eq(run(ctx, `__c.status`), 'paused');
        ft.advance(10000);                       // در pause زمان نمی‌گذرد
        eq(run(ctx, `__c.state.wrongCount`), 0);
        run(ctx, `__c.resume()`);
        eq(run(ctx, `__c.status`), 'running');
        ft.advance(3600);                        // 1000 + 3600 > 4500
        eq(run(ctx, `__c.state.wrongCount`), 1);
    });

    test('resume بدون pause بی‌اثر است', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.resume();`);
        eq(run(ctx, `__c.status`), 'running');
    });

    test('در pause پاسخ پذیرفته نمی‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.pause(); __c.submit(true);`);
        eq(run(ctx, `__c.score`), 0);
    });
});

// =====================================================
suite('Hint', () => {
    test('hint به بازی می‌رسد و تایمر راند از نو شروع می‌شود', () => {
        const { ctx, ft } = makeMock(`
            GameController.get('stroop_junior').onHint = function () { __log.push('hint'); };
        `);
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        ft.advance(4000);
        run(ctx, `__c.hint()`);
        eq(run(ctx, `__log.indexOf('hint') !== -1`), true);
        ft.advance(1000);                        // 4000+1000 = 5000 ولی تایمر ریست شده
        eq(run(ctx, `__c.state.wrongCount`), 0);
    });
});

// =====================================================
suite('customFlow (memory / scattermem / suitcase)', () => {
    test('فاز اول در buildRound داده می‌شود', () => {
        const { ctx } = makeMock(`
            var g = GameController.get('stroop_junior');
            g.customFlow = { phases: ['show', 'recall'] };
        `);
        run(ctx, `var __rounds = 2, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start();`);
        eq(run(ctx, `__c.round.phase`), 'show');
        eq(run(ctx, `__c.ctx().phase()`), 'show');
    });

    test('isRoundComplete=false → راند عوض نمی‌شود', () => {
        const { ctx } = makeMock(`
            GameController.get('stroop_junior').isRoundComplete = function () { return false; };
        `);
        run(ctx, `var __rounds = 2, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true);`);
        eq(run(ctx, `__c.roundIndex`), 0);
        eq(run(ctx, `__c.score`), 10);
        eq(run(ctx, `__c.state.locked`), false);   // قفل باز می‌شود تا فاز بعد
    });
});

// =====================================================
suite('پاک‌سازی', () => {
    test('destroy تایمرها و cleanup بازی را صدا می‌زند', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 3, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.destroy();`);
        eq(run(ctx, `__c.status`), 'ended');
        eq(run(ctx, `__log.indexOf('cleanup') !== -1`), true);
        eq(run(ctx, `clock._sizes.timeouts`), 0);
    });

    test('destroy بعد از end دوباره cleanup نمی‌زند', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 1, __threshold = 0, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0 });
            __c.start(); __c.submit(true); __log.length = 0; __c.destroy();`);
        eq(run(ctx, `__log.filter(function(x){return x==='cleanup';}).length`), 1);
    });
});

// =====================================================
suite('بدون DDA (opts.dda = false)', () => {
    test('badge از سطح persistent می‌آید و ارتقای ساده انجام می‌شود', () => {
        const { ctx } = makeMock();
        run(ctx, `var __rounds = 2, __threshold = 10, __finish = [];
            __c = GameController.create({ game: GameController.get('stroop_junior'),
                deps: ${DEPS}, advanceMs: 0, dda: false });
            __c.start(); __c.submit(true); __c.submit(true);`);
        eq(run(ctx, `__finish[0].wasDDA`), false);
        eq(run(ctx, `__finish[0].passed`), true);
        eq(run(ctx, `__finish[0].badgeLevel`), 2);  // 1 → 2
    });
});
