// =====================================================
// cleanup.test.js — گام ۸ (B8 + PWA)
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');

// =====================================================
suite('B8 — پاک‌سازی', () => {
    test('setAppState بدون وجود #pause-overlay کرش نمی‌کند', () => {
        const ctx = createContext({});
        run(ctx, `document.getElementById = function () { return null; };`);
        run(ctx, `setAppState(AppState.PAUSED); setAppState(AppState.PLAYING); setAppState(AppState.IDLE);`);
        eq(run(ctx, `true`), true);
    });

    test('manifest.id با نام اپ (پیشوند CACHE_NAME) هماهنگ است', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
        eq(manifest.id, '/neuron-club/');
        ok(manifest.start_url === './index.html', 'start_url');
        ok(manifest.scope === './', 'scope');
        ok(manifest.name.indexOf('نورونی') !== -1, 'نام فارسی سالم');
    });

    test('همه دارایی‌های CORE_ASSETS در sw.js وجود دارند', () => {
        const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
        const block = sw.slice(sw.indexOf('CORE_ASSETS'), sw.indexOf(']', sw.indexOf('CORE_ASSETS')));
        const assets = [...block.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
        ok(assets.length > 10, 'لیست دارایی‌ها');
        const missing = assets.filter((a) => {
            const p = path.join(ROOT, a.replace(/\/$/, ''));
            return !fs.existsSync(p);
        });
        eq(missing, []);
    });

    test('مسیرهای dist/games در CORE_ASSETS هستند', () => {
        const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
        ok(sw.indexOf("'./dist/app.min.js'") !== -1, 'bundle (شامل core/clock/controller)');
        for (const g of ['stroop', 'numhunt', 'wordhunt', 'shapehunt', 'memory', 'symboldiff', 'scattermem', 'riverranger', 'speedmatch', 'suitcase']) {
            ok(sw.indexOf(`'./dist/games/${g}.min.js'`) !== -1, g);
        }
    });

    test('کامنت baseLevel با کد هماهنگ است', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'state.js'), 'utf8');
        ok(src.indexOf('unlocked - 1') === -1, 'کامنت قدیمی نباید بماند');
        ok(src.indexOf('baseLevel: unlockedLevel') !== -1, 'کد baseLevel');
    });

    test('consecutiveErrors در noteAnswerResult روی پاسخ درست صفر می‌شود', () => {
        const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'engine.js'), 'utf8');
        const fn = src.slice(src.indexOf('function noteAnswerResult'), src.indexOf('function showHintModal'));
        ok(/if \(correct\) \{[\s\S]*consecutiveErrors = 0;/.test(fn), 'ریست زنجیره');
    });

    test('!important فقط در موارد ضروری مانده است', () => {
        const css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        const count = (css.match(/!important/g) || []).length;
        ok(count <= 3, `تعداد !important = ${count}`);
    });

    test('کلاس‌های مرده حذف شده‌اند', () => {
        const css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
        for (const dead of ['.menu-subtitle', '.color-btn', '.domain-header', '.card-icon-wrap', '.history-hearts']) {
            ok(css.indexOf(dead + ' ') === -1 && css.indexOf(dead + '{') === -1 && css.indexOf(dead + ',') === -1, dead);
        }
    });

    test('Hint در بازی‌های تک‌جلسه‌ای تایمر را ریست نمی‌کند', () => {
        const ctrl = fs.readFileSync(path.join(ROOT, 'js', 'core', 'game-controller.js'), 'utf8');
        ok(ctrl.indexOf('hintRestartsRound !== false') !== -1, 'گارد کنترلر');
        for (const g of ['shapehunt', 'riverranger', 'wordhunt', 'symboldiff', 'numhunt']) {
            const src = fs.readFileSync(path.join(ROOT, 'js', 'games', g + '.js'), 'utf8');
            ok(src.indexOf('hintRestartsRound: false') !== -1, g);
        }
    });
});
