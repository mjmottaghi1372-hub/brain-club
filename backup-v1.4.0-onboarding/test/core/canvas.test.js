// =====================================================
// canvas.test.js — v1.2: زیرساخت Canvas (deltaTime، Pause، توابع رسم)
// =====================================================
'use strict';

const { createContext, run, suite, test, eq, ok } = require('../_harness');

// زمان و rAF مجازی برای تست قطعی
function makeVirtualClock() {
    let t = 0;
    let seq = 0;
    const callbacks = new Map();

    const now = () => t;
    const raf = (cb) => { const id = ++seq; callbacks.set(id, cb); return id; };
    const caf = (id) => { callbacks.delete(id); };

    // یک فریم با پیشرفت ms
    function tick(ms) {
        t += ms;
        const snapshot = [...callbacks.entries()];
        callbacks.clear();
        snapshot.forEach(([, cb]) => cb(t));
    }

    return { now, raf, caf, tick, setTime: (v) => { t = v; }, get time() { return t; } };
}

function bootCanvas() {
    const vc = makeVirtualClock();
    const ctx = createContext({ extraFiles: ['canvas-renderer.js'] });
    ctx.__vc = vc;
    run(ctx, `CanvasRenderer._inject({ now: () => __vc.now(), raf: (cb) => __vc.raf(cb), caf: (id) => __vc.caf(id) });`);
    run(ctx, `
        var __canvas = document.createElement('canvas');
        var __frames = [];
        var __r = CanvasRenderer.create(__canvas, {
            width: 360, height: 400,
            onFrame: function (f) { __frames.push({ dt: f.dt, elapsed: f.elapsed, frame: f.frame, w: f.width, h: f.height }); }
        });
    `);
    return { ctx, vc };
}

// =====================================================
suite('۱٫۲ — چرخه رندر', () => {
    test('start حلقه را روشن می‌کند و onFrame صدا زده می‌شود', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        eq(run(ctx, `__r.running`), true);
        vc.tick(16);
        eq(run(ctx, `__frames.length`), 1);
        eq(run(ctx, `__frames[0].frame`), 1);
    });

    test('deltaTime درست محاسبه می‌شود', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16);
        vc.tick(20);
        vc.tick(34);
        const dts = run(ctx, `__frames.map((f) => f.dt)`);
        eq(dts[0], 16, 'فریم اول');
        eq(dts[1], 20, 'فریم دوم');
        eq(dts[2], 34, 'فریم سوم');
    });

    test('elapsed مجموع dt است', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16); vc.tick(20); vc.tick(34);
        eq(run(ctx, `__frames[2].elapsed`), 70);
        eq(run(ctx, `__r.elapsed`), 70);
    });

    test('dt بزرگ‌تر از maxDt محدود می‌شود (جلوگیری از جهش)', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16);
        vc.tick(5000);
        eq(run(ctx, `__frames[1].dt`), 50, 'maxDt = 50');
    });

    test('ابعاد منطقی و dpr درست است', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start();`);
        eq(run(ctx, `__r.width`), 360);
        eq(run(ctx, `__r.height`), 400);
        eq(run(ctx, `__r.dpr`), 2, 'devicePixelRatio = 2');
    });

    test('stop حلقه را متوقف می‌کند', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start(); __r.stop();`);
        eq(run(ctx, `__r.running`), false);
        const before = run(ctx, `__frames.length`);
        vc.tick(16); vc.tick(16);
        eq(run(ctx, `__frames.length`), before, 'فریم جدیدی اضافه نمی‌شود');
    });
});

// =====================================================
suite('۱٫۲ — Pause / Resume', () => {
    test('در pause زمان جلو نمی‌رود و فریم ثبت نمی‌شود', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16);
        const e1 = run(ctx, `__r.elapsed`);
        run(ctx, `__r.pause();`);
        eq(run(ctx, `__r.paused`), true);

        vc.tick(100); vc.tick(100);
        eq(run(ctx, `__r.elapsed`), e1, 'زمان متوقف است');
        eq(run(ctx, `__frames.length`), 1, 'فریم جدید ثبت نشد');
    });

    test('resume از همان نقطه ادامه می‌دهد (بدون جهش)', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16);
        run(ctx, `__r.pause();`);
        vc.tick(1000);
        run(ctx, `__r.resume();`);
        eq(run(ctx, `__r.paused`), false);

        vc.tick(16);
        const last = run(ctx, `__frames[__frames.length - 1]`);
        eq(last.dt, 16, 'first dt after resume is base frame');
        eq(last.elapsed, 32, '16 + 16');
    });

    test('pause دوبار بی‌اثر است', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start();`);
        vc.tick(16);
        run(ctx, `__r.pause(); __r.pause();`);
        eq(run(ctx, `__r.paused`), true);
        run(ctx, `__r.resume();`);
        vc.tick(10);
        eq(run(ctx, `__r.elapsed`), 26);
    });

    test('pause در حالت stop شده خطا نمی‌دهد', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.start(); __r.stop(); __r.pause(); __r.resume();`);
        eq(run(ctx, `__r.running`), false);
        vc.tick(16);
        eq(run(ctx, `__frames.length`), 0);
    });
});

// =====================================================
suite('۱٫۲ — اتصال به GameController', () => {
    test('بازی با useCanvas بوم می‌گیرد و renderCanvas هر فریم صدا زده می‌شود', () => {
        const vc = makeVirtualClock();
        const ctx = createContext({ extraFiles: ['clock.js', 'canvas-renderer.js', 'game-controller.js'] });
        ctx.__vc = vc;
        run(ctx, `
            CanvasRenderer._inject({ now: () => __vc.now(), raf: (cb) => __vc.raf(cb), caf: (id) => __vc.caf(id) });
            clock._inject({
                now: () => __vc.now(),
                set: (fn, ms) => 0, clear: () => {}, every: () => 0, clearEvery: () => {}
            });
            var __draws = 0, __seen = null;
            GameController.register({
                key: 'mock_canvas',
                useCanvas: true,
                canvasHost: 'mock-area',
                buildRound(cfg) { return { ok: true }; },
                renderRound(round, c) { __seen = { hasRenderer: !!c.renderer, hasCanvas: !!c.canvas }; },
                renderCanvas(frame) { __draws++; },
                validateRound() { return { correct: true, score: 10 }; }
            });
            var __c = GameController.create({
                game: GameController.get('mock_canvas'),
                deps: {
                    dda: {
                        init: function () {}, report: function () { return { changed: false }; },
                        level: function () { return 1; }, config: function () { return { points: 10 }; },
                        multiplier: function () { return 1; }, reset: function () {}
                    },
                    level: function () { return 1; }, maxLevel: function () { return 3; },
                    rounds: function () { return 3; },
                    threshold: function () { return 0; },
                    finish: function () {},
                    sound: function () {},
                    ui: { badge: function () {}, score: function () {}, toast: function () {}, clearRound: function () {} }
                }
            });
            __c.start();
        `);
        eq(run(ctx, `__seen.hasRenderer`), true, 'renderRound به رندرر دسترسی دارد');
        eq(run(ctx, `__seen.hasCanvas`), true, 'renderRound به بوم دسترسی دارد');

        vc.tick(16); vc.tick(16);
        ok(run(ctx, `__draws`) >= 2, 'renderCanvas صدا زده شد');
    });

    test('Pause کنترلر، رندرر را هم متوقف می‌کند', () => {
        const vc = makeVirtualClock();
        const ctx = createContext({ extraFiles: ['clock.js', 'canvas-renderer.js', 'game-controller.js'] });
        ctx.__vc = vc;
        run(ctx, `
            CanvasRenderer._inject({ now: () => __vc.now(), raf: (cb) => __vc.raf(cb), caf: (id) => __vc.caf(id) });
            clock._inject({ now: () => __vc.now(), set: () => 0, clear: () => {}, every: () => 0, clearEvery: () => {} });
            var __draws = 0;
            GameController.register({
                key: 'mock_pause', useCanvas: true, canvasHost: 'mock-area2',
                buildRound() { return {}; },
                renderRound() {},
                renderCanvas() { __draws++; },
                validateRound() { return { correct: true, score: 1 }; }
            });
            var __c = GameController.create({
                game: GameController.get('mock_pause'),
                deps: { dda: {
                        init: function () {}, report: function () { return { changed: false }; },
                        level: function () { return 1; }, config: function () { return { points: 10 }; },
                        multiplier: function () { return 1; }, reset: function () {}
                    },
                    level: function () { return 1; }, maxLevel: function () { return 3; },
                    rounds: function () { return 5; }, threshold: function () { return 0; }, finish: function () {},
                        sound: function () {}, ui: { badge(){}, score(){}, toast(){}, clearRound(){} } }
            });
            __c.start();
        `);
        vc.tick(16);
        run(ctx, `__c.pause();`);
        eq(run(ctx, `__c.status`), 'paused');
        const before = run(ctx, `__draws`);
        vc.tick(100); vc.tick(100);
        eq(run(ctx, `__draws`), before, 'در pause رسم نمی‌شود');

        run(ctx, `__c.resume();`);
        vc.tick(16);
        ok(run(ctx, `__draws`) > before, 'بعد از resume رسم ادامه می‌یابد');
    });

    test('پایان جلسه رندرر را آزاد می‌کند', () => {
        const vc = makeVirtualClock();
        const ctx = createContext({ extraFiles: ['clock.js', 'canvas-renderer.js', 'game-controller.js'] });
        ctx.__vc = vc;
        run(ctx, `
            CanvasRenderer._inject({ now: () => __vc.now(), raf: (cb) => __vc.raf(cb), caf: (id) => __vc.caf(id) });
            clock._inject({ now: () => __vc.now(), set: () => 0, clear: () => {}, every: () => 0, clearEvery: () => {} });
            var __draws = 0;
            GameController.register({
                key: 'mock_end', useCanvas: true, canvasHost: 'mock-area3',
                buildRound() { return {}; },
                renderRound() {},
                renderCanvas() { __draws++; },
                validateRound() { return { correct: true, score: 1 }; }
            });
            var __c = GameController.create({
                game: GameController.get('mock_end'),
                deps: { dda: {
                        init: function () {}, report: function () { return { changed: false }; },
                        level: function () { return 1; }, config: function () { return { points: 10 }; },
                        multiplier: function () { return 1; }, reset: function () {}
                    },
                    level: function () { return 1; }, maxLevel: function () { return 3; },
                    rounds: function () { return 1; }, threshold: function () { return 0; }, finish: function () {},
                        sound: function () {}, ui: { badge(){}, score(){}, toast(){}, clearRound(){} } }
            });
            __c.start();
            __c.end(false);
        `);
        eq(run(ctx, `__c.status`), 'ended');
        const draws = run(ctx, `__draws`);
        vc.tick(16); vc.tick(16);
        eq(run(ctx, `__draws`), draws, 'بعد از پایان رسم متوقف است');
    });
});

// =====================================================
suite('۱٫۲ — توابع رسم', () => {
    test('circle دایره رسم می‌کند', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.circle(100, 120, 30, { fill: '#0984e3' });`);
        const c = run(ctx, `__canvas.__ctx.countOf('arc')`);
        eq(c, 1);
        const args = run(ctx, `__canvas.__ctx.calls.filter((x) => x.name === 'arc')[0].args`);
        eq([args[0], args[1], args[2]], [100, 120, 30]);
    });

    test('rect با گوشه گرد رسم می‌شود', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.rect(10, 20, 100, 50, { fill: '#fff', radius: 8 });`);
        eq(run(ctx, `__canvas.__ctx.countOf('roundRect')`), 1);
        eq(run(ctx, `__canvas.__ctx.countOf('fill')`), 1);
    });

    test('text با فونت و تراز درست رسم می‌شود', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.text('سلام', 50, 60, { size: 24, fill: '#000', align: 'center' });`);
        const texts = run(ctx, `__canvas.__ctx.texts()`);
        eq(texts, ['سلام']);
        const call = run(ctx, `__canvas.__ctx.calls.filter((x) => x.name === 'fillText')[0]`);
        eq(call.args[1], 50);
        eq(call.args[2], 60);
    });

    test('emoji با فونت ایموجی رسم می‌شود', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.emoji('🐟', 80, 90, 42);`);
        eq(run(ctx, `__canvas.__ctx.texts()`), ['🐟']);
    });

    test('gradient ساخته می‌شود', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.gradient(0, 0, 0, 400, [{ at: 0, color: '#74b9ff' }, { at: 1, color: '#0984e3' }]);`);
        eq(run(ctx, `__canvas.__ctx.countOf('createLinearGradient')`), 1);
        eq(run(ctx, `__canvas.__ctx.countOf('addColorStop')`), 2);
    });

    test('clear کل بوم را پاک می‌کند', () => {
        const { ctx } = bootCanvas();
        run(ctx, `__r.start(); __r.clear('#123456');`);
        eq(run(ctx, `__canvas.__ctx.countOf('clearRect')`), 1);
        eq(run(ctx, `__canvas.__ctx.countOf('fillRect')`), 1);
    });

    test('خطای داخل onFrame حلقه را نمی‌شکند', () => {
        const { ctx, vc } = bootCanvas();
        run(ctx, `__r.setDraw(function () { throw new Error('boom'); });`);
        run(ctx, `__r.start();`);
        vc.tick(16);
        eq(run(ctx, `__r.running`), true);
    });
});

// =====================================================
suite('۱٫۲ — هماهنگی با clock', () => {
    test('اگر clock متوقف باشد، رندر هم زمان جلو نمی‌برد', () => {
        const vc = makeVirtualClock();
        const ctx = createContext({ extraFiles: ['clock.js', 'canvas-renderer.js'] });
        ctx.__vc = vc;
        run(ctx, `
            CanvasRenderer._inject({ now: () => __vc.now(), raf: (cb) => __vc.raf(cb), caf: (id) => __vc.caf(id) });
            clock._inject({ now: () => __vc.now(), set: () => 0, clear: () => {}, every: () => 0, clearEvery: () => {} });
            var __frames2 = [];
            var __r2 = CanvasRenderer.create(document.createElement('canvas'), {
                width: 100, height: 100, pauseSource: function () { return clock; },
                onFrame: function (f) { __frames2.push(f.elapsed); }
            });
            __r2.start();
        `);
        vc.tick(16);
        eq(run(ctx, `__frames2.length`), 1);
        run(ctx, `clock.pause();`);
        vc.tick(100); vc.tick(100);
        eq(run(ctx, `__frames2.length`), 1, 'در توقف clock فریمی ثبت نشد');
        run(ctx, `clock.resume();`);
        vc.tick(16);
        eq(run(ctx, `__frames2.length`), 2, 'بعد از resume ادامه یافت');
        eq(run(ctx, `__frames2[1]`), 32, 'زمان جهش نکرد');
    });
});
