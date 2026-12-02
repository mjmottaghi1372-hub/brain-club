// ============================================================
//  clock.js — تنها مالک زمان در بازی‌ها
//  هیچ فایل بازی‌ای نباید setTimeout/setInterval خام بزند.
//  همه‌چیز از اینجا می‌گذرد تا Pause/Resume واقعاً کار کند.
//
//  سه نوع تایمر:
//    clock.after(fn, ms)   → یک‌بار
//    clock.every(fn, ms)   → تکرارشونده
//    clock.bar(id, ms)     → نوار زمان (Web Animations)
//  و یک ردیاب جلسه:
//    clock.countdown(onTick, onEnd, ms) → شمارش معکوس با pause
//
//  وابستگی: هیچ (فقط DOM اختیاری برای نوار)
// ============================================================
(function () {
    'use strict';

    // منبع زمان — در تست قابل تزریق است
    let now = () => Date.now();
    let nativeSet = (fn, ms) => setTimeout(fn, ms);
    let nativeClear = (id) => clearTimeout(id);
    let nativeEvery = (fn, ms) => setInterval(fn, ms);
    let nativeClearEvery = (id) => clearInterval(id);

    let paused = false;
    const timeouts = new Map();   // id → { fn, ms, startAt, remaining, nativeId }
    const intervals = new Map();  // id → { fn, ms, nativeId }
    const bars = new Map();       // barId → Animation
    const countdowns = new Map(); // id → شمارش معکوس
    let seq = 0;

    function nextId(prefix) {
        seq += 1;
        return prefix + seq.toString(36);
    }

    // ---------- تایمر یک‌بار ----------
    function after(fn, ms) {
        const id = nextId('to_');
        const entry = { fn, ms, startAt: now(), remaining: ms, nativeId: null };
        timeouts.set(id, entry);
        if (!paused) arm(id, entry, ms);
        return id;
    }

    function arm(id, entry, ms) {
        entry.startAt = now();
        entry.remaining = ms;
        entry.nativeId = nativeSet(() => {
            timeouts.delete(id);
            entry.fn();
        }, ms);
    }

    function cancel(id) {
        const entry = timeouts.get(id);
        if (entry) {
            nativeClear(entry.nativeId);
            timeouts.delete(id);
            return true;
        }
        // سازگاری: اگر شناسه‌ی خام داده شد
        nativeClear(id);
        return false;
    }

    // ---------- تایمر تکرارشونده ----------
    function every(fn, ms) {
        const id = nextId('in_');
        const entry = { fn, ms, nativeId: null };
        intervals.set(id, entry);
        entry.nativeId = nativeEvery(() => {
            if (!paused) fn();
        }, ms);
        return id;
    }

    function cancelEvery(id) {
        const entry = intervals.get(id);
        if (entry) {
            nativeClearEvery(entry.nativeId);
            intervals.delete(id);
            return true;
        }
        nativeClearEvery(id);
        return false;
    }

    // ---------- نوار زمان ----------
    function bar(barId, ms, color) {
        const el = typeof document !== 'undefined' && document.getElementById
            ? document.getElementById(barId) : null;
        if (!el || typeof el.animate !== 'function') return null;
        const old = bars.get(barId);
        if (old) { try { old.cancel(); } catch (e) {} }
        el.style.width = '100%';
        el.style.background = color || '#3498db';
        const anim = el.animate(
            [{ width: '100%' }, { width: '0%' }],
            { duration: ms, fill: 'forwards' }
        );
        if (paused) { try { anim.pause(); } catch (e) {} }
        bars.set(barId, anim);
        return anim;
    }

    function staticBar(barId, color) {
        const el = typeof document !== 'undefined' && document.getElementById
            ? document.getElementById(barId) : null;
        if (!el) return;
        clearBar(barId);
        el.style.width = '100%';
        if (color) el.style.background = color;
    }

    function clearBar(barId) {
        const anim = bars.get(barId);
        if (anim) { try { anim.cancel(); } catch (e) {} bars.delete(barId); }
    }

    function clearAllBars() {
        bars.forEach(a => { try { a.cancel(); } catch (e) {} });
        bars.clear();
    }

    // ---------- Pause / Resume ----------
    function pause() {
        if (paused) return;
        paused = true;
        timeouts.forEach(t => {
            nativeClear(t.nativeId);
            t.remaining = Math.max(0, t.ms - (now() - t.startAt));
        });
        countdowns.forEach(c => { nativeClear(c.nativeId); c.remaining = Math.max(0, c.endAt - now()); });
        bars.forEach(a => { try { a.pause(); } catch (e) {} });
    }

    function resume() {
        if (!paused) return;
        paused = false;
        timeouts.forEach((t, id) => {
            // 🔴 B2 سابق: این حلقه باید هر تایمر را دقیقاً یک‌بار زمان‌بندی کند
            nativeClear(t.nativeId);
            arm(id, t, t.remaining);
        });
        countdowns.forEach(c => {
            if (c.done) return;
            c.endAt = now() + c.remaining;
            runCountdown(c);
        });
        bars.forEach(a => { try { a.play(); } catch (e) {} });
    }

    function isPaused() {
        return paused;
    }

    // ---------- پاک‌سازی ----------
    function clearAll() {
        timeouts.forEach(t => nativeClear(t.nativeId));
        intervals.forEach(i => nativeClearEvery(i.nativeId));
        timeouts.clear();
        intervals.clear();
        countdowns.forEach(c => { c.done = true; nativeClear(c.nativeId); });
        countdowns.clear();
        clearAllBars();
        paused = false;
    }

    // یک گام شمارش معکوس؛ خودش را زمان‌بندی می‌کند
    function runCountdown(cd) {
        if (cd.done) return;
        const left = Math.max(0, cd.endAt - now());
        if (cd.onTick) cd.onTick(left);
        if (left <= 0) {
            cd.done = true;
            countdowns.delete(cd.id);
            if (cd.onEnd) cd.onEnd();
            return;
        }
        cd.nativeId = nativeSet(() => runCountdown(cd), Math.min(cd.step, left));
    }

    // ---------- شمارش معکوس (جایگزین تایمرهای دستی بازی‌ها) ----------
    // onTick(remainingMs) هر ~step میلی‌ثانیه، onEnd() یک‌بار در پایان.
    // با pause() کاملاً متوقف می‌شود و با resume() از همان‌جا ادامه می‌دهد.
    function countdown(onTick, onEnd, ms, tickMs) {
        const step = tickMs || 200;
        const id = nextId('cd_');
        const cd = { id, endAt: now() + ms, onTick, onEnd, step, nativeId: null, done: false };
        countdowns.set(id, cd);
        if (!paused) runCountdown(cd);

        return {
            id,
            stop() {
                cd.done = true;
                nativeClear(cd.nativeId);
                countdowns.delete(id);
            },
            remaining() {
                return Math.max(0, cd.endAt - now());
            }
        };
    }

    // ---------- تزریق وابستگی (فقط تست) ----------
    function _inject(overrides) {
        if (!overrides) return;
        if (overrides.now) now = overrides.now;
        if (overrides.set) nativeSet = overrides.set;
        if (overrides.clear) nativeClear = overrides.clear;
        if (overrides.every) nativeEvery = overrides.every;
        if (overrides.clearEvery) nativeClearEvery = overrides.clearEvery;
    }

    const clock = {
        after, cancel,
        every, cancelEvery,
        bar, staticBar, clearBar, clearAllBars,
        pause, resume, isPaused,
        clearAll, countdown,
        _inject,
        get _sizes() {
            return { timeouts: timeouts.size, intervals: intervals.size, bars: bars.size };
        }
    };

    if (typeof globalThis !== 'undefined') globalThis.clock = clock;
    if (typeof module !== 'undefined' && module.exports) module.exports = clock;
})();
