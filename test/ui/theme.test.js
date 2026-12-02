// =====================================================
// theme.test.js — فاز ۱٫۱: Design Tokens، تم، لمس، هپتیک، ARIA
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const css = () => fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
const html = () => fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function boot() { return createContext({ extraFiles: [] }); }

// =====================================================
suite('۱٫۱ — Design Tokens و تم', () => {
    test('توکن‌های پایه در CSS تعریف شده‌اند', () => {
        const c = css();
        for (const token of ['--brand:', '--surface:', '--text:', '--touch-min:', '--dur-fast:', '--ease-pop:']) {
            ok(c.indexOf(token) !== -1, token);
        }
    });

    test('هر سه تم child/teen/adult تعریف شده‌اند', () => {
        const c = css();
        ok(c.indexOf('html[data-theme="child"]') !== -1, 'child');
        ok(c.indexOf('html[data-theme="teen"]') !== -1, 'teen');
        ok(c.indexOf('html[data-theme="adult"]') !== -1, 'adult');
    });

    test('applyTheme مقدار معتبر را روی <html> ست می‌کند', () => {
        const ctx = boot();
        eq(run(ctx, `applyTheme('adult')`), 'adult');
        eq(run(ctx, `document.documentElement.getAttribute('data-theme')`), 'adult');
    });

    test('گروه سنی ناشناخته → تم child', () => {
        const ctx = boot();
        eq(run(ctx, `applyTheme(undefined)`), 'child');
        eq(run(ctx, `applyTheme('weird')`), 'child');
    });

    test('state.ageGroup تعیین‌کننده تم است (اتصال switchProfile)', () => {
        const ctx = boot();
        run(ctx, `state.ageGroup = 'teen'; applyTheme(state.ageGroup);`);
        eq(run(ctx, `document.documentElement.getAttribute('data-theme')`), 'teen');
    });
});

// =====================================================
suite('۱٫۱ — هدف لمسی، بازخورد، دسترس‌پذیری', () => {
    test('حداقل ارتفاع دکمه‌ها ۴۸px است', () => {
        const c = css();
        ok(c.indexOf('--touch-min: 48px') !== -1, 'توکن ۴۸');
        ok(c.indexOf('min-height: var(--touch-min)') !== -1, 'اعمال روی دکمه‌ها');
    });

    test('انیمیشن «پاپ» پاسخ درست وجود دارد', () => {
        const c = css();
        ok(c.indexOf('@keyframes popCorrect') !== -1, 'keyframes');
        ok(c.indexOf('.correct { animation: popCorrect') !== -1, 'کلاس correct');
    });

    test('فوکوس مرئی تعریف شده است', () => {
        ok(css().indexOf(':focus-visible') !== -1);
    });

    test('هپتیک با navigator.vibrate کار می‌کند', () => {
        const ctx = boot();
        eq(run(ctx, `haptic('correct')`), true);
        eq(run(ctx, `haptic('wrong')`), true);
    });

    test('playSound از haptic استفاده می‌کند (نه کد تکراری)', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'core.js'), 'utf8');
        const fn = src.slice(src.indexOf('function playSound'), src.indexOf('function speak'));
        ok(fn.indexOf('haptic(') !== -1, 'haptic call');
    });

    test('live region در HTML و تابع announce موجود است', () => {
        ok(html().indexOf('id="a11y-live"') !== -1, 'live region');
        ok(html().indexOf('aria-live="polite"') !== -1, 'aria-live');
        const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'core.js'), 'utf8');
        ok(src.indexOf('function announce') !== -1, 'announce');
    });

    test('کنترلر تغییر سطح را اعلام می‌کند', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'game-controller.js'), 'utf8');
        ok(src.indexOf("announce('سطح '") !== -1, 'announce level');
    });

    test('کلاس sr-only در CSS هست', () => {
        ok(css().indexOf('.sr-only') !== -1);
    });

    test('manifest آیکون ۱۹۲ دارد و CACHE_NAME به‌روز است', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
        ok(manifest.icons.some((i) => i.sizes === '192x192'), 'icon 192');
        const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
        ok(sw.indexOf("CACHE_NAME = 'neuron-club-v17'") !== -1, 'cache v17');
    });
});
