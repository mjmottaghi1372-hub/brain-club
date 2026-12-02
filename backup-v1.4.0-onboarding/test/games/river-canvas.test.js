// =====================================================
// river-canvas.test.js — v1.2: RiverRanger روی Canvas
//   منطق (n-back / Lure / Miss / امتیاز) باید دست‌نخورده بماند،
//   فقط لایهٔ رندر عوض شده است.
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

// رندرر تقلبی سبک برای بررسی فراخوانی‌های رسم
const FAKE_RENDERER = `
    function makeFakeRenderer(w, h) {
        const g = __canvas.__ctx;
        g.calls.length = 0;
        return {
            width: w, height: h, ctx: g,
            clear: function (fill) { g.clearRect(0, 0, w, h); if (fill) g.fillRect(0, 0, w, h); },
            gradient: function (a, b, c, d, stops) {
                g.createLinearGradient(a, b, c, d);
                (stops || []).forEach(function (s) { g.calls.push({ name: 'addColorStop', args: [s.at, s.color] }); });
                return 'linear';
            },
            radialGradient: function (a, b, c, d, e, f, stops) {
                g.createRadialGradient(a, b, c, d, e, f);
                (stops || []).forEach(function (s) { g.calls.push({ name: 'addColorStop', args: [s.at, s.color] }); });
                return 'radial';
            },
            circle: function (x, y, r, st) { g.arc(x, y, r, 0, Math.PI * 2); },
            rect: function (x, y, ww, hh, st) { g.fillRect(x, y, ww, hh); },
            line: function (a, b, c, d, st) { g.moveTo(a, b); g.lineTo(c, d); g.stroke(); },
            text: function (s, x, y, st) { g.fillText(s, x, y); },
            emoji: function (s, x, y, size, st) { g.fillText(s, x, y); }
        };
    }
`;

function boot(ageGroup) {
    const ft = makeFakeTime();
    const ctx = createContext({
        ageGroup: ageGroup || 'child',
        extraFiles: ['clock.js', 'canvas-renderer.js', 'game-controller.js', 'engine.js', 'js/games/riverranger.js']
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
        CanvasRenderer._inject({ now: () => __ft.now(), raf: () => 0, caf: () => {} });
        state.games.riverranger.tutorialSeen = true;
        var __canvas = document.createElement('canvas');
        window.__canvas = __canvas;
        ${FAKE_RENDERER}
    `);
    return { ctx, ft };
}

// =====================================================
suite('۱.۲ — RiverRanger: اتصال Canvas', () => {
    test('useCanvas و میزبان بوم درست اعلام شده', () => {
        const { ctx } = boot();
        run(ctx, `startGame('riverranger')`);
        eq(run(ctx, `riverRangerSession.ctl.game.useCanvas`), true);
        ok(run(ctx, `!!riverRangerSession.ctl.renderer`), 'رندرر ساخته شد');
        ok(run(ctx, `!!riverRangerSession.ctl.canvas`), 'بوم موجود است');
    });

    test('renderCanvas با داده فریم کار می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl;`);
        ft.advance(2200);
        run(ctx, `
            __fake = makeFakeRenderer(360, 400);
            __c.game.renderCanvas(
                { dt: 16, elapsed: 100, width: 360, height: 400 },
                { round: __c.round, cfg: __c.cfg, state: __c.state, level: 1 },
                { renderer: __fake }
            );
        `);
        ok(run(ctx, `__canvas.__ctx.countOf('clearRect')`) >= 1, 'بوم پاک شد');
        ok(run(ctx, `__canvas.__ctx.countOf('createLinearGradient')`) >= 1, 'گرادیانت آب');
        ok(run(ctx, `__canvas.__ctx.countOf('arc')`) >= 2, 'دایرهٔ حیوان');
        ok(run(ctx, `__canvas.__ctx.texts().length`) >= 1, 'ایموجی رسم شد');
    });

    test('آب از پالت تم استفاده می‌کند', () => {
        const { ctx } = boot();
        run(ctx, `startGame('riverranger')`);
        eq(run(ctx, `RR_WATER.child.top !== RR_WATER.adult.top`), true);
        eq(run(ctx, `RR_WATER.teen.bottom !== RR_WATER.adult.bottom`), true);
        const tops = run(ctx, `[RR_WATER.child.top, RR_WATER.teen.top, RR_WATER.adult.top]`);
        eq(tops.length, 3);
        ok(new Set(tops).size === 3, 'سه تم → سه رنگ متفاوت');
    });

    test('تم فعلی از data-theme خوانده می‌شود', () => {
        const { ctx } = boot();
        run(ctx, `document.documentElement.setAttribute('data-theme', 'child'); startGame('riverranger');`);
        eq(run(ctx, `riverRangerSession.theme`), 'child');
    });
});

// =====================================================
suite('۱.۲ — RiverRanger: منطق دست‌نخورده', () => {
    test('n-back: تطابق با آیتم n قبل، نه n−1', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); var __r = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000);
        ft.advance(2000);
        run(ctx, `Math.random = __r;`);
        const a = run(ctx, `riverRangerSession.animals.map((x) => ({ type: x.type, should: x.shouldClick }))`);
        eq(a.length, 2);
        eq(a[0].should, false, 'اولین حیوان هدف نیست');
        eq(a[1].should, true, 'دومین حیوان با اولی یکسان است → هدف');
        eq(a[0].type, a[1].type, 'نوع یکسان');
    });

    test('کلیک اشتباه امتیاز منفی می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl; var __r = Math.random; Math.random = () => 0.9;`);
        ft.advance(2000);
        run(ctx, `
            var a = riverRangerSession.animals[0];
            riverRangerSession.tapAnimal(a, 100, 100);
        `);
        eq(run(ctx, `__c.state.wrongCount`), 1);
        run(ctx, `Math.random = __r;`);
    });

    test('کلیک دوباره روی یک حیوان فقط یک بار ثبت می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl; var __r = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000); ft.advance(2000);
        run(ctx, `
            var a = riverRangerSession.animals[1];
            riverRangerSession.tapAnimal(a, 100, 100);
            riverRangerSession.tapAnimal(a, 100, 100);
            riverRangerSession.tapAnimal(a, 100, 100);
        `);
        eq(run(ctx, `__c.state.correctCount`), 1, 'فقط یک پاسخ درست');
        eq(run(ctx, `__c.score`), 10, 'امتیاز سه‌برابر نشد');
        run(ctx, `Math.random = __r;`);
    });

    test('miss فقط برای هدف‌ها ثبت می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl; var __r = Math.random; Math.random = () => 0.9;`);
        ft.advance(2000);   // حیوان غیرهدف
        ft.advance(4000);   // از قاب بیرون رفت
        eq(run(ctx, `__c.state.wrongCount`), 0, 'غیرهدف miss نمی‌سازد');
        run(ctx, `Math.random = __r;`);
    });

    test('حذف حیوان بعد از عبور از قاب', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger')`);
        ft.advance(2000);
        const firstId = run(ctx, `riverRangerSession.animals[0].id`);
        ok(firstId >= 1, 'حیوان اول ساخته شد');
        ft.advance(4000);
        // حیوان‌های تازه ساخته می‌شوند، ولی حیوان اول باید حذف شده باشد
        eq(run(ctx, `riverRangerSession.animals.some((a) => a.id === ${firstId})`), false, 'حیوان قدیمی حذف شد');
    });
});

// =====================================================
suite('۱.۲ — RiverRanger: جلوه‌ها', () => {
    test('کلیک ripple و popup می‌سازد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); var __r = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000); ft.advance(2000);
        run(ctx, `
            var a = riverRangerSession.animals[1];
            var p = riverRangerSession.positionOf(a);
            riverRangerSession.tapAnimal(a, p.x, p.y);
            Math.random = __r;
        `);
        const counts = run(ctx, `(() => {
            const e = riverRangerSession.effects;
            return { ripple: e.filter((x) => x.kind === 'ripple').length, popup: e.filter((x) => x.kind === 'popup').length };
        })()`);
        ok(counts.ripple >= 1, 'ripple');
        ok(counts.popup >= 1, 'popup');
    });

    test('Miss فلش را روشن و سپس محو می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); var __r = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000); ft.advance(2000); ft.advance(3600);
        ok(run(ctx, `riverRangerSession.missFlash`) > 0, 'فلش روشن');
        ft.advance(1500);
        eq(run(ctx, `riverRangerSession.missFlash`), 0, 'فلش محو شد');
        run(ctx, `Math.random = __r;`);
    });

    test('افکت‌ها بعد از پایان عمرشان پاک می‌شوند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); var __r = Math.random; Math.random = () => 0.1;`);
        ft.advance(2000); ft.advance(2000);
        run(ctx, `riverRangerSession.tapAnimal(riverRangerSession.animals[1], 50, 50); Math.random = __r;`);
        ok(run(ctx, `riverRangerSession.effects.length`) > 0, 'افکت ساخته شد');
        ft.advance(2000);
        eq(run(ctx, `riverRangerSession.effects.length`), 0, 'افکت‌ها پاک شدند');
    });

    test('هیچ افکتی در حالت pause ساخته نمی‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl;`);
        ft.advance(2000);
        run(ctx, `__c.pause(); riverRangerSession.effects.length = 0;`);
        ft.advance(3000);
        eq(run(ctx, `riverRangerSession.effects.length`), 0);
    });
});

// =====================================================
suite('۱.۲ — RiverRanger: هندسه و کارایی', () => {
    test('شعاع حیوان با عرض بوم مقیاس می‌گیرد', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger')`);
        ft.advance(2000);
        const small = run(ctx, `(() => { riverRangerSession.size = { width: 300, height: 400 }; const a = riverRangerSession.animals[0]; return riverRangerSession.positionOf(a).radius; })()`);
        const big = run(ctx, `(() => { riverRangerSession.size = { width: 700, height: 400 }; const a = riverRangerSession.animals[0]; return riverRangerSession.positionOf(a).radius; })()`);
        ok(big > small, 'بوم بزرگ‌تر → شعاع بزرگ‌تر');
        ok(big <= 30, 'سقف شعاع رعایت شد');
        ok(small >= 16, 'کف شعاع رعایت شد');
    });

    test('hitTest فقط حیوان نزدیک کلیک را برمی‌گرداند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger')`);
        ft.advance(2000);
        const r = run(ctx, `(() => {
            const s = riverRangerSession;
            s.size = { width: 360, height: 400 };
            const a = s.animals[0];
            const p = s.positionOf(a);
            return {
                near: !!s.hitTest(p.x, p.y),
                far: !!s.hitTest(p.x + 400, p.y + 400)
            };
        })()`);
        eq(r.hit, undefined);
        ok(r.near, 'نزدیک → برخورد');
        ok(!r.far, 'دور → بدون برخورد');
    });

    test('تعداد حیوان‌های هم‌زمان محدود است', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger')`);
        ft.advance(20000);
        const n = run(ctx, `riverRangerSession.animals.length`);
        ok(n <= 6, 'حداکثر ۶ حیوان هم‌زمان (بود: ' + n + ')');
    });

    test('بعد از cleanup هیچ تایمری نمی‌ماند', () => {
        const { ctx, ft } = boot();
        run(ctx, `startGame('riverranger'); __c = riverRangerSession.ctl;`);
        ft.advance(2000);
        run(ctx, `GAME_CLEANUP_HOOKS.riverranger();`);
        const sizes = run(ctx, `clock._sizes`);
        eq(sizes.intervals, 0, 'هیچ interval باقی نماند');
    });
});
