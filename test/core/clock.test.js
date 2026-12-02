// =====================================================
// clock.test.js — تست clock.js با زمان تزریقی (fake timers)
// هیچ setTimeout واقعی زده نمی‌شود → تست در ~۰ms تمام می‌شود
// =====================================================
'use strict';

const { createContext, run, suite, test, eq, ok } = require('../_harness');

// ---------- fake timer ----------
function makeFakeTime() {
    let t = 0;
    let seq = 0;
    const timers = new Map(); // id → { at, fn, every }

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

// ---------- boot: context + clock.js + زمان تزریقی ----------
function boot() {
    const ft = makeFakeTime();
    const ctx = createContext({ extraFiles: ['clock.js'] });
    ctx.__ft = ft;
    run(ctx, `clock._inject({
        now: () => __ft.now(),
        set: (fn, ms) => __ft.set(fn, ms),
        clear: (id) => __ft.clear(id),
        every: (fn, ms) => __ft.setEvery(fn, ms),
        clearEvery: (id) => __ft.clearEvery(id)
    })`);
    return { ctx, ft };
}

suite('۱) clock — after (تایمر یک‌بار)', () => {

    test('بعد از ms دقیقاً یک‌بار اجرا می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.after(() => { __n++; }, 100)`);
        ft.advance(99);
        eq(run(ctx, '__n'), 0);
        ft.advance(1);
        eq(run(ctx, '__n'), 1);
        ft.advance(500);
        eq(run(ctx, '__n'), 1, 'نباید تکرار شود');
    });

    test('cancel جلوگیری از اجرا می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; __id = clock.after(() => { __n++; }, 100); clock.cancel(__id)`);
        ft.advance(1000);
        eq(run(ctx, '__n'), 0);
        eq(run(ctx, 'clock._sizes.timeouts'), 0, 'رجیستری خالی شد');
    });

    test('cancel روی شناسه ناشناخته کرش نمی‌کند', () => {
        const { ctx } = boot();
        run(ctx, `clock.cancel('nope')`);
        ok(true);
    });
});

suite('۲) clock — pause / resume', () => {

    test('pause تایمر را متوقف و resume از باقیمانده ادامه می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.after(() => { __n++; }, 1000)`);
        ft.advance(400);              // ۶۰۰ مانده
        run(ctx, 'clock.pause()');
        ft.advance(5000);             // زمان می‌گذرد ولی تایمر مرده است
        eq(run(ctx, '__n'), 0, 'در pause اجرا نشود');
        run(ctx, 'clock.resume()');
        ft.advance(599);
        eq(run(ctx, '__n'), 0, 'حتی ۱ms زودتر');
        ft.advance(1);
        eq(run(ctx, '__n'), 1, 'دقیقاً از باقیمانده');
    });

    test('🔴 B2: resume سه‌بار پشت‌سرهم تایمر را چندبار زمان‌بندی نمی‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.after(() => { __n++; }, 1000)`);
        ft.advance(400);
        run(ctx, 'clock.pause(); clock.resume(); clock.resume(); clock.resume();');
        eq(ft.pending(), 1, 'فقط یک تایمر زنده');
        ft.advance(600);
        eq(run(ctx, '__n'), 1, 'یک‌بار اجرا');
    });

    test('pause دوبار بی‌اثر است (باقیمانده دوباره کم نمی‌شود)', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.after(() => { __n++; }, 1000)`);
        ft.advance(300);
        run(ctx, 'clock.pause()');
        ft.advance(200);
        run(ctx, 'clock.pause()');    // نباید باقیمانده را دوباره حساب کند
        run(ctx, 'clock.resume()');
        ft.advance(700);
        eq(run(ctx, '__n'), 1);
    });

    test('resume بدون pause هیچ کاری نمی‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.after(() => { __n++; }, 1000); clock.resume();`);
        eq(ft.pending(), 1);
        ft.advance(1000);
        eq(run(ctx, '__n'), 1);
    });

    test('after در حین pause بلافاصله زمان‌بندی نمی‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, 'clock.pause(); __n = 0; clock.after(() => { __n++; }, 100)');
        ft.advance(1000);
        eq(run(ctx, '__n'), 0);
        run(ctx, 'clock.resume()');
        ft.advance(100);
        eq(run(ctx, '__n'), 1);
    });
});

suite('۳) clock — every (تکرارشونده)', () => {

    test('هر ms اجرا می‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.every(() => { __n++; }, 100)`);
        ft.advance(350);
        eq(run(ctx, '__n'), 3);
    });

    test('در pause متوقف و بعد از resume ادامه می‌دهد', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; clock.every(() => { __n++; }, 100)`);
        ft.advance(150);
        eq(run(ctx, '__n'), 1);
        run(ctx, 'clock.pause()');
        ft.advance(1000);
        eq(run(ctx, '__n'), 1, 'در pause اجرا نشود');
        run(ctx, 'clock.resume()');
        ft.advance(100);
        eq(run(ctx, '__n'), 2);
    });

    test('cancelEvery متوقف می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `__n = 0; __id = clock.every(() => { __n++; }, 100); clock.cancelEvery(__id)`);
        ft.advance(1000);
        eq(run(ctx, '__n'), 0);
        eq(run(ctx, 'clock._sizes.intervals'), 0);
    });
});

suite('۴) clock — countdown', () => {

    test('onTick هر گام صدا زده می‌شود و onEnd یک‌بار', () => {
        const { ctx, ft } = boot();
        run(ctx, `
            __ticks = []; __ends = 0;
            clock.countdown(l => __ticks.push(l), () => { __ends++; }, 1000, 200);
        `);
        ft.advance(1000);
        const ticks = run(ctx, '__ticks');
        ok(ticks.length >= 5, `تعداد tick: ${ticks.length}`);
        eq(ticks[0], 1000, 'اولین tick = کل زمان');
        eq(ticks[ticks.length - 1], 0, 'آخرین tick = صفر');
        eq(run(ctx, '__ends'), 1);
        eq(run(ctx, 'clock._sizes.timeouts'), 0, 'بعد از پایان رجیستری خالی');
    });

    test('pause زمان شمارش را نگه می‌دارد', () => {
        const { ctx, ft } = boot();
        run(ctx, `
            __ticks = []; __ends = 0;
            clock.countdown(l => __ticks.push(l), () => { __ends++; }, 1000, 100);
        `);
        ft.advance(300);
        run(ctx, 'clock.pause()');
        ft.advance(5000);
        eq(run(ctx, '__ends'), 0, 'در pause تمام نشود');
        run(ctx, 'clock.resume()');
        ft.advance(700);
        eq(run(ctx, '__ends'), 1, 'بعد از resume تمام می‌شود');
    });

    test('stop شمارش را متوقف می‌کند و onEnd صدا زده نمی‌شود', () => {
        const { ctx, ft } = boot();
        run(ctx, `
            __ends = 0;
            __cd = clock.countdown(() => {}, () => { __ends++; }, 500, 100);
        `);
        ft.advance(200);
        run(ctx, '__cd.stop()');
        ft.advance(2000);
        eq(run(ctx, '__ends'), 0);
    });

    test('remaining زمان باقیمانده را برمی‌گرداند', () => {
        const { ctx, ft } = boot();
        run(ctx, `__cd = clock.countdown(() => {}, () => {}, 1000, 100)`);
        ft.advance(400);
        eq(run(ctx, '__cd.remaining()'), 600);
    });
});

suite('۵) clock — clearAll', () => {

    test('clearAll همه تایمرها را پاک می‌کند', () => {
        const { ctx, ft } = boot();
        run(ctx, `
            __n = 0;
            clock.after(() => { __n++; }, 100);
            clock.every(() => { __n++; }, 100);
            clock.countdown(() => {}, () => { __n++; }, 100, 50);
            clock.clearAll();
        `);
        ft.advance(1000);
        eq(run(ctx, '__n'), 0);
        eq(run(ctx, 'clock._sizes.timeouts'), 0);
        eq(run(ctx, 'clock._sizes.intervals'), 0);
    });

    test('clearAll وضعیت pause را هم بازنشانی می‌کند', () => {
        const { ctx } = boot();
        run(ctx, 'clock.pause(); clock.clearAll()');
        eq(run(ctx, 'clock.isPaused()'), false);
    });
});

suite('۶) clock — نوار زمان', () => {

    test('bar روی المان موجود Animation می‌سازد و clearBar پاکش می‌کند', () => {
        const { ctx } = boot();
        run(ctx, `__el = document.getElementById('timer-bar'); __a = clock.bar('timer-bar', 1000)`);
        ok(run(ctx, '__a') !== null, 'Animation برگشت');
        eq(run(ctx, '__el.style.width'), '100%');
        eq(run(ctx, 'clock._sizes.bars'), 1);
        run(ctx, `clock.clearBar('timer-bar')`);
        eq(run(ctx, 'clock._sizes.bars'), 0);
    });

    test('staticBar بدون خطا کار می‌کند', () => {
        const { ctx } = boot();
        run(ctx, `clock.staticBar('bar-x', '#f00')`);
        ok(true);
    });
});
