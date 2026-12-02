// =====================================================
// design-system.test.js — v1.3.2: توکن‌های طراحی و سه تم
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// استخراج مقدار یک توکن از یک بلوک :root یا html[data-theme=...]
function tokenValue(css, blockStart, name) {
    const i = css.indexOf(blockStart);
    if (i === -1) return null;
    const end = css.indexOf('}', i);
    const block = css.slice(i, end);
    const m = block.match(new RegExp('--' + name + '\\s*:\\s*([^;]+);'));
    return m ? m[1].trim() : null;
}

const css = () => read('css/style.css');

// =====================================================
suite('۱.۳.۲ — توکن‌های پایه', () => {
    test('توکن‌های رنگ کامل هستند', () => {
        const c = css();
        for (const t of ['color-primary', 'color-secondary', 'color-accent', 'color-bg',
            'color-surface', 'color-text', 'color-text-muted']) {
            ok(tokenValue(c, ':root {', t), '--' + t);
        }
    });

    test('توکن‌های فاصله با مقادیر مشخص', () => {
        const c = css();
        eq(tokenValue(c, ':root {', 'space-xs'), '4px');
        eq(tokenValue(c, ':root {', 'space-sm'), '8px');
        eq(tokenValue(c, ':root {', 'space-md'), '16px');
        eq(tokenValue(c, ':root {', 'space-lg'), '24px');
        eq(tokenValue(c, ':root {', 'space-xl'), '32px');
    });

    test('توکن‌های سایه (شامل glow)', () => {
        const c = css();
        for (const t of ['shadow-sm', 'shadow-md', 'shadow-lg', 'shadow-glow']) {
            ok(tokenValue(c, ':root {', t), '--' + t);
        }
    });

    test('توکن‌های گردی گوشه', () => {
        const c = css();
        eq(tokenValue(c, ':root {', 'radius-sm'), '8px');
        eq(tokenValue(c, ':root {', 'radius-md'), '12px');
        eq(tokenValue(c, ':root {', 'radius-lg'), '20px');
        eq(tokenValue(c, ':root {', 'radius-full'), '9999px');
    });

    test('توکن‌های تایپوگرافی', () => {
        const c = css();
        eq(tokenValue(c, ':root {', 'font-xs'), '12px');
        eq(tokenValue(c, ':root {', 'font-sm'), '14px');
        eq(tokenValue(c, ':root {', 'font-md'), '16px');
        eq(tokenValue(c, ':root {', 'font-lg'), '20px');
        eq(tokenValue(c, ':root {', 'font-xl'), '28px');
    });

    test('توکن رنگ متنیِ قابل دسترس تعریف شده (هر سه تم)', () => {
        const c = css();
        for (const b of [':root {', 'html[data-theme="child"] {', 'html[data-theme="teen"] {', 'html[data-theme="adult"] {']) {
            ok(tokenValue(c, b, 'color-primary-text'), '--color-primary-text در ' + b);
        }
    });

    test('aliasهای قدیمی برای سازگاری باقی مانده‌اند', () => {
        const c = css();
        for (const a of ['--brand', '--surface', '--surface-2', '--text', '--text-muted', '--shadow-1', '--app-bg', '--touch-min']) {
            ok(c.indexOf(a + ':') !== -1, a);
        }
    });
});

// =====================================================
suite('۱.۳.۲ — سه تم', () => {
    test('تم کودک: نارنجی شاد + زرد + پس‌زمینه گرم', () => {
        const c = css();
        const b = 'html[data-theme="child"] {';
        eq(tokenValue(c, b, 'color-primary'), '#ff7a59');
        eq(tokenValue(c, b, 'color-accent'), '#f9ca24');
        eq(tokenValue(c, b, 'color-bg'), '#fff4e6');
    });

    test('تم نوجوان: بنفش + یاسی + پس‌زمینه بنفش روشن', () => {
        const c = css();
        const b = 'html[data-theme="teen"] {';
        eq(tokenValue(c, b, 'color-primary'), '#6c5ce7');
        eq(tokenValue(c, b, 'color-accent'), '#a29bfe');
        eq(tokenValue(c, b, 'color-bg'), '#f3f0ff');
    });

    test('تم بزرگسال: آبی + آبی روشن + پس‌زمینه خنثی', () => {
        const c = css();
        const b = 'html[data-theme="adult"] {';
        eq(tokenValue(c, b, 'color-primary'), '#0984e3');
        eq(tokenValue(c, b, 'color-accent'), '#74b9ff');
        eq(tokenValue(c, b, 'color-bg'), '#f1f2f6');
    });

    test('سه تم از هم قابل تشخیص‌اند (primary و app-bg متفاوت)', () => {
        const c = css();
        const primaries = [
            tokenValue(c, 'html[data-theme="child"] {', 'color-primary'),
            tokenValue(c, 'html[data-theme="teen"] {', 'color-primary'),
            tokenValue(c, 'html[data-theme="adult"] {', 'color-primary')
        ];
        eq(new Set(primaries).size, 3, 'سه رنگ اصلی متفاوت');

        const bgs = [
            tokenValue(c, 'html[data-theme="child"] {', 'app-bg'),
            tokenValue(c, 'html[data-theme="teen"] {', 'app-bg'),
            tokenValue(c, 'html[data-theme="adult"] {', 'app-bg')
        ];
        for (const b of bgs) ok(b && b.indexOf('gradient') !== -1, 'گرادیانت تم');
        eq(new Set(bgs).size, 3, 'سه پس‌زمینه متفاوت');
    });

    test('هر تم shadow-glow اختصاصی دارد', () => {
        const c = css();
        const glows = [
            tokenValue(c, 'html[data-theme="child"] {', 'shadow-glow'),
            tokenValue(c, 'html[data-theme="teen"] {', 'shadow-glow'),
            tokenValue(c, 'html[data-theme="adult"] {', 'shadow-glow')
        ];
        for (const g of glows) ok(g && g.indexOf('rgba') !== -1, 'glow');
        eq(new Set(glows).size, 3, 'سه glow متفاوت');
    });
});

// =====================================================
suite('۱.۳.۲ — اعمال توکن‌ها', () => {
    test('body از توکن‌های رنگ/فونت استفاده می‌کند', () => {
        const c = css();
        const i = c.indexOf('body {');
        const block = c.slice(i, c.indexOf('}', i));
        ok(block.indexOf('var(--app-bg)') !== -1, 'پس‌زمینه تم');
        ok(block.indexOf('var(--color-text)') !== -1, 'رنگ متن');
        ok(block.indexOf('var(--font-family)') !== -1, 'فونت');
    });

    test('صفحهٔ خوش‌آمد کلاس‌محور است (بدون استایل درون‌خطی رنگی)', () => {
        const html = read('index.html');
        const start = html.indexOf('id="screen-profile-select"');
        const end = html.indexOf('id="screen-family"', start);
        const chunk = html.slice(start, end === -1 ? start + 2500 : end);
        ok(chunk.indexOf('class="welcome-title"') !== -1, 'welcome-title');
        ok(chunk.indexOf('class="welcome-question"') !== -1, 'welcome-question');
        ok(chunk.indexOf('class="welcome-hint"') !== -1, 'welcome-hint');
        ok(chunk.indexOf('style="color:#0984e3') === -1, 'بدون رنگ درون‌خطی');
    });

    test('CSS خوش‌آمد از توکن‌ها استفاده می‌کند', () => {
        const c = css();
        for (const cls of ['.welcome-title', '.welcome-question', '.welcome-hint']) {
            const i = c.indexOf(cls);
            ok(i !== -1, cls);
            const block = c.slice(i, c.indexOf('}', i));
            ok(block.indexOf('var(--') !== -1, cls + ' از توکن');
        }
    });

    test('h1 و container توکنی شده‌اند', () => {
        const c = css();
        const h1 = c.slice(c.indexOf('h1 {'), c.indexOf('}', c.indexOf('h1 {')));
        ok(h1.indexOf('var(--color-primary-text)') !== -1, 'h1 رنگ توکنیِ قابل دسترس');
        const cont = c.slice(c.indexOf('.container {'), c.indexOf('}', c.indexOf('.container {')));
        ok(cont.indexOf('var(--color-surface)') !== -1, 'container سطح توکنی');
        ok(cont.indexOf('var(--radius-lg)') !== -1, 'container گردی توکنی');
        ok(cont.indexOf('var(--shadow-md)') !== -1, 'container سایه توکنی');
    });

    test('آکولادهای CSS متوازن است', () => {
        const c = css();
        eq((c.match(/\{/g) || []).length, (c.match(/\}/g) || []).length);
    });
});
