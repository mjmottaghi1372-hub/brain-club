// ============================================================
//  canvas-renderer.js — لایه رندر Canvas 2D (نسخه ۱٫۲)
//
//  مسئولیت‌ها:
//    - یک حلقه requestAnimationFrame با deltaTime (dt) دقیق
//    - توابع کمک‌ی رسم: circle / rect / line / text / emoji
//    - هماهنگی Pause با clock.js (وقتی clock متوقف است، زمان جلو نمی‌رود)
//    - اتصال به GameController از طریق game.useCanvas
//
//  هیچ وابستگی اجباری ندارد؛ برای تست، now/raf/caf تزریق‌شدنی است.
// ============================================================
(function () {
    'use strict';

    // ---------- منابع تزریق‌شدنی (فقط تست) ----------
    let _now = null, _raf = null, _caf = null;

    function now() {
        if (_now) return _now();
        if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
        return Date.now();
    }
    function raf(cb) {
        if (_raf) return _raf(cb);
        if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(cb);
        return setTimeout(function () { cb(now()); }, 16);
    }
    function caf(id) {
        if (_caf) return _caf(id);
        if (typeof cancelAnimationFrame === 'function') return cancelAnimationFrame(id);
        return clearTimeout(id);
    }

    const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';
    const DEFAULT_FONT = '"Vazirmatn",Tahoma,Arial,sans-serif';

    // ---------- ساخت رندرر ----------
    function create(canvas, opts) {
        if (!canvas || typeof canvas.getContext !== 'function') {
            throw new Error('canvas-renderer: canvas لازم است');
        }
        const o = opts || {};
        const ctx = canvas.getContext('2d', { alpha: o.alpha !== false });
        if (!ctx) throw new Error('canvas-renderer: 2d context در دسترس نیست');

        const s = {
            running: false,
            paused: false,
            rafId: null,
            lastTs: 0,
            elapsed: 0,          // زمان شبیه‌سازی‌شدهٔ فعال (میلی‌ثانیه)
            frameCount: 0,
            width: Math.round(o.width || 0),
            height: Math.round(o.height || 0),
            dpr: 1,
            onFrame: typeof o.onFrame === 'function' ? o.onFrame : null,
            onResize: typeof o.onResize === 'function' ? o.onResize : null,
            maxDt: typeof o.maxDt === 'number' ? o.maxDt : 50,
            autoResize: o.autoResize !== false,
            // اگر عرض/ارتفاع صریح داده شود، ابعاد CSS قفل می‌شوند (حالت ثابت)
            fixedSize: !!(o.width && o.height),
            // هماهنگی با clock.js: اگر clock در حالت pause باشد، زمان جلو نمی‌رود
            pauseSource: typeof o.pauseSource === 'function' ? o.pauseSource : null,
            _resizeHandler: null
        };

        // ---------- اندازه‌گیری ----------
        function measure() {
            const rect = (typeof canvas.getBoundingClientRect === 'function')
                ? canvas.getBoundingClientRect()
                : { width: 0, height: 0 };
            let w, h;
            if (s.fixedSize) {
                // حالت ثابت: ابعاد درخواستی، بدون توجه به چیدمان
                w = Math.round(s.width || rect.width || 0);
                h = Math.round(s.height || rect.height || 0);
            } else {
                // حالت کشسان: همیشه از چیدمان واقعی بخوان (نه مقدار قبلی)
                w = Math.round(rect.width || canvas.clientWidth || 0);
                h = Math.round(rect.height || canvas.clientHeight || 0);
                if (!w || !h) { w = s.width || 360; h = s.height || 400; }
            }
            return { w: w > 0 ? w : 360, h: h > 0 ? h : 400 };
        }

        function currentDpr() {
            if (typeof window !== 'undefined' && window.devicePixelRatio) {
                return Math.max(1, Math.min(3, window.devicePixelRatio));
            }
            return 1;
        }

        function resize() {
            const size = measure();
            s.dpr = currentDpr();
            s.width = size.w;
            s.height = size.h;
            canvas.width = Math.round(size.w * s.dpr);
            canvas.height = Math.round(size.h * s.dpr);
            // فقط در حالت «اندازهٔ ثابت» ابعاد CSS را قفل می‌کنیم؛
            // وگرنه بوم باید میزبان را پر کند (100%) و CSS تصمیم بگیرد.
            if (s.fixedSize && canvas.style) {
                canvas.style.width = size.w + 'px';
                canvas.style.height = size.h + 'px';
            }
            if (typeof ctx.setTransform === 'function') {
                ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
            }
            if (s.onResize) {
                try { s.onResize({ width: s.width, height: s.height, dpr: s.dpr, ctx: ctx }); } catch (e) {}
            }
            return size;
        }

        // آیا منبع خارجی (clock) در حالت توقف است؟
        function externallyPaused() {
            if (!s.pauseSource) return false;
            try {
                const src = s.pauseSource();
                return !!(src && typeof src.isPaused === 'function' && src.isPaused());
            } catch (e) { return false; }
        }

        // ---------- حلقه ----------
        function frame(ts) {
            if (!s.running) return;
            s.rafId = null;

            const t = typeof ts === 'number' ? ts : now();
            let dt = s.lastTs ? (t - s.lastTs) : 16;
            if (!isFinite(dt) || dt < 0) dt = 0;
            if (dt > s.maxDt) dt = s.maxDt;   // جلوگیری از جهش بعد از تب/آفلاین
            s.lastTs = t;

            const halted = s.paused || externallyPaused();
            if (halted && !s.paused) s.lastTs = 0;   // ورود به توقف خارجی: بدون جهش

            if (!halted) {
                s.elapsed += dt;
                s.frameCount++;
                try {
                    if (s.onFrame) {
                        s.onFrame({
                            dt: dt,
                            elapsed: s.elapsed,
                            time: s.elapsed / 1000,
                            frame: s.frameCount,
                            ctx: ctx,
                            width: s.width,
                            height: s.height,
                            dpr: s.dpr
                        });
                    }
                } catch (e) {
                    // خطای یک فریم نباید کل بازی را متوقف کند
                    if (typeof console !== 'undefined' && console.error) console.error('canvas frame error:', e);
                }
            }

            schedule();
        }

        function schedule() {
            if (!s.running) return;
            if (s.rafId !== null) return;
            s.rafId = raf(frame);
        }

        function start() {
            if (s.running) return api;
            resize();
            s.running = true;
            s.paused = false;
            s.lastTs = 0;
            schedule();
            return api;
        }

        function stop() {
            s.running = false;
            s.paused = false;
            if (s.rafId !== null) { caf(s.rafId); s.rafId = null; }
            return api;
        }

        function pause() {
            if (s.paused) return api;
            s.paused = true;
            s.lastTs = 0;          // بعد از resume، dt از صفر شروع می‌شود
            return api;
        }

        function resume() {
            if (!s.paused) return api;
            s.paused = false;
            // dt بعدی از لحظهٔ resume محاسبه می‌شود تا جهش زمانی رخ ندهد
            s.lastTs = now();
            if (s.running) schedule();
            return api;
        }

        function destroy() {
            stop();
            if (_ro) { try { _ro.disconnect(); } catch (e) {} _ro = null; }
            if (s._resizeHandler && typeof window !== 'undefined' && window.removeEventListener) {
                try { window.removeEventListener('resize', s._resizeHandler); } catch (e) {}
            }
            s._resizeHandler = null;
            s.onFrame = null;
            s.onResize = null;
        }

        // ---------- توابع رسم ----------
        function resetTransform() {
            if (typeof ctx.setTransform === 'function') ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
        }

        function clear(fill) {
            resetTransform();
            if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, s.width, s.height);
            if (fill) {
                ctx.save();
                ctx.fillStyle = fill;
                ctx.fillRect(0, 0, s.width, s.height);
                ctx.restore();
            } else if (typeof ctx.clearRect !== 'function') {
                ctx.fillStyle = 'rgba(0,0,0,0)';
            }
        }

        function circle(x, y, r, style) {
            const st = style || {};
            ctx.save();
            if (st.alpha !== undefined) ctx.globalAlpha = st.alpha;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
            if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
            if (st.stroke) {
                ctx.strokeStyle = st.stroke;
                ctx.lineWidth = st.lineWidth || 2;
                ctx.stroke();
            }
            ctx.restore();
        }

        function roundRectPath(x, y, w, h, radius) {
            const r = Math.max(0, Math.min(radius || 0, Math.min(w, h) / 2));
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(x, y, w, h, r);
                return;
            }
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        }

        function rect(x, y, w, h, style) {
            const st = style || {};
            ctx.save();
            if (st.alpha !== undefined) ctx.globalAlpha = st.alpha;
            if (st.radius) roundRectPath(x, y, w, h, st.radius);
            else { ctx.beginPath(); ctx.rect(x, y, w, h); }
            if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
            if (st.stroke) {
                ctx.strokeStyle = st.stroke;
                ctx.lineWidth = st.lineWidth || 2;
                ctx.stroke();
            }
            ctx.restore();
        }

        function line(x1, y1, x2, y2, style) {
            const st = style || {};
            ctx.save();
            if (st.alpha !== undefined) ctx.globalAlpha = st.alpha;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = st.stroke || '#fff';
            ctx.lineWidth = st.lineWidth || 2;
            if (st.dash && typeof ctx.setLineDash === 'function') ctx.setLineDash(st.dash);
            ctx.stroke();
            ctx.restore();
        }

        function text(str, x, y, style) {
            const st = style || {};
            const size = st.size || 16;
            ctx.save();
            if (st.alpha !== undefined) ctx.globalAlpha = st.alpha;
            ctx.font = (st.weight ? st.weight + ' ' : '') + size + 'px ' + (st.font || DEFAULT_FONT);
            ctx.fillStyle = st.fill || '#2d3436';
            ctx.textAlign = st.align || 'center';
            ctx.textBaseline = st.baseline || 'middle';
            if (st.maxWidth) ctx.fillText(String(str), x, y, st.maxWidth);
            else ctx.fillText(String(str), x, y);
            ctx.restore();
        }

        function emoji(ch, x, y, size, style) {
            const st = style || {};
            const fontSize = size || 40;
            ctx.save();
            if (st.alpha !== undefined) ctx.globalAlpha = st.alpha;
            if (st.rotate) {
                ctx.translate(x, y);
                ctx.rotate(st.rotate);
                x = 0; y = 0;
            }
            if (st.scale && st.scale !== 1) {
                ctx.translate(x, y);
                ctx.scale(st.scale, st.scale);
                x = 0; y = 0;
            }
            ctx.font = fontSize + 'px ' + EMOJI_FONT;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(ch), x, y);
            ctx.restore();
        }

        function gradient(x0, y0, x1, y1, stops) {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            (stops || []).forEach(function (st) { g.addColorStop(st.at, st.color); });
            return g;
        }

        // گرادیانت شعاعی با دو مرکز (استاندارد Canvas): (x0,y0,r0) → (x1,y1,r1)
        function radialGradient(x0, y0, r0, x1, y1, r1, stops) {
            const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
            (stops || []).forEach(function (st) { g.addColorStop(st.at, st.color); });
            return g;
        }

        // ابعاد منطقی (CSS px) — نه پیکسل دستگاه
        function size() { return { width: s.width, height: s.height, dpr: s.dpr }; }

        // تبدیل مختصات رویداد به مختصات منطقی بوم
        function toLocal(ev) {
            const rect = (typeof canvas.getBoundingClientRect === 'function')
                ? canvas.getBoundingClientRect()
                : { left: 0, top: 0, width: s.width, height: s.height };
            const cx = (ev && (ev.clientX !== undefined ? ev.clientX : ev.x)) || 0;
            const cy = (ev && (ev.clientY !== undefined ? ev.clientY : ev.y)) || 0;
            return {
                x: cx - (rect.left || 0),
                y: cy - (rect.top || 0)
            };
        }

        let _ro = null;
        if (s.autoResize && typeof window !== 'undefined' && window.addEventListener) {
            s._resizeHandler = function () { if (s.running) resize(); };
            try { window.addEventListener('resize', s._resizeHandler); } catch (e) {}
        }
        // رصد تغییر اندازهٔ میزبان (چیدمان صفحه/چرخش) — دقیق‌تر از رویداد resize
        if (s.autoResize && typeof ResizeObserver === 'function') {
            try {
                _ro = new ResizeObserver(function () { if (s.running) resize(); });
                _ro.observe(canvas);
            } catch (e) { _ro = null; }
        }

        const api = {
            canvas: canvas,
            ctx: ctx,
            start: start,
            stop: stop,
            pause: pause,
            resume: resume,
            destroy: destroy,
            resize: resize,
            clear: clear,
            circle: circle,
            rect: rect,
            line: line,
            text: text,
            emoji: emoji,
            gradient: gradient,
            radialGradient: radialGradient,
            toLocal: toLocal,
            setDraw: function (fn) { s.onFrame = typeof fn === 'function' ? fn : null; return api; },
            setPauseSource: function (fn) { s.pauseSource = typeof fn === 'function' ? fn : null; return api; },
            get width() { return s.width; },
            get height() { return s.height; },
            get dpr() { return s.dpr; },
            get elapsed() { return s.elapsed; },
            get frameCount() { return s.frameCount; },
            get running() { return s.running; },
            get paused() { return s.paused; }
        };

        return api;
    }

    // ---------- تزریق برای تست ----------
    function _inject(overrides) {
        if (!overrides) return;
        if (overrides.now) _now = overrides.now;
        if (overrides.raf) _raf = overrides.raf;
        if (overrides.caf) _caf = overrides.caf;
    }

    const CanvasRenderer = { create: create, _inject: _inject, EMOJI_FONT: EMOJI_FONT };

    if (typeof globalThis !== 'undefined') globalThis.CanvasRenderer = CanvasRenderer;
    if (typeof module !== 'undefined' && module.exports) module.exports = CanvasRenderer;
})();
