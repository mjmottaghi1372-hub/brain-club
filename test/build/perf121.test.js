// =====================================================
// perf121.test.js — v1.2.1: آواتار SVG، تقسیم CSS، preload
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const size = (p) => fs.statSync(path.join(ROOT, p)).size;

// =====================================================
suite('۱.۲.۱ — آواتارهای SVG', () => {
    test('همهٔ ۱۵ آواتار SVG دارند', () => {
        const ctx = createContext();
        run(ctx, `var module = undefined;`);
        const src = read('js/ui/avatars.js');
        const vm = require('vm');
        const sandbox = {};
        vm.createContext(sandbox);
        vm.runInContext(src, sandbox);
        const Avatar = sandbox.Avatar;
        ok(!!Avatar, 'Avatar موجود است');
        const list = Avatar.list();
        ok(list.length >= 15, 'حداقل ۱۵ آواتار (بود: ' + list.length + ')');
        for (const emoji of list) {
            const svg = Avatar.get(emoji);
            ok(typeof svg === 'string' && svg.indexOf('<svg') === 0, 'SVG برای ' + emoji);
        }
    });

    test('آواتار ناشناخته → SVG خالی نیست و fallback دارد', () => {
        const vm = require('vm');
        const sandbox = {};
        vm.createContext(sandbox);
        vm.runInContext(read('js/ui/avatars.js'), sandbox);
        const Avatar = sandbox.Avatar;
        eq(Avatar.get('🦖'), null, 'ناشناخته → null');
        ok(Avatar.html('🦖').indexOf('avatar-emoji') !== -1, 'fallback به ایموجی');
        ok(Avatar.html(null).indexOf('<svg') === 0, 'خالی → SVG پیش‌فرض');
    });

    test('آواتارها هیچ گلیف ایموجی در SVG ندارند', () => {
        const svgText = read('js/ui/avatars.js');
        const svgBlocks = svgText.match(/<svg[\s\S]*?<\/svg>/g) || [];
        ok(svgBlocks.length >= 10, 'بلوک‌های SVG');
        for (const b of svgBlocks) {
            const hasEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(b);
            ok(!hasEmoji, 'بدون ایموجی داخل SVG');
        }
    });

    test('صفحهٔ اول دیگر ایموجی خانواده ندارد', () => {
        const html = read('index.html');
        const start = html.indexOf('id="screen-profile-select"');
        ok(start !== -1, 'مارک‌آپ صفحه پیدا شد');
        const end = html.indexOf('id="screen-family"', start);
        const chunk = html.slice(start, end === -1 ? start + 2200 : end);
        ok(chunk.indexOf('👨‍👩‍👧‍👦') === -1, 'ایموجی خانواده حذف شد');
        ok(chunk.indexOf('stat-icon') !== -1, 'آیکون SVG استاتیک جایگزین شد');
    });

    test('navigation از Avatar.html برای آواتار پروفایل استفاده می‌کند', () => {
        const src = read('js/ui/navigation.js');
        ok(src.indexOf('Avatar.html(p.avatar)') !== -1, 'کارت پروفایل');
        ok(src.indexOf('Avatar.get(state.avatar)') !== -1, 'هدر منو');
    });
});

// =====================================================
suite('۱.۲.۱ — تقسیم CSS', () => {
    test('dist/extra.min.css ساخته شده و کوچک است', () => {
        ok(fs.existsSync(path.join(ROOT, 'dist', 'extra.min.css')), 'extra.min.css');
        // v1.4.4: با افزودن CSS شش بازی ارزیابی، سقف به ۲۶KB رسید (همچنان تنبل و خارج از مسیر اولیه)
        ok(size('dist/extra.min.css') < 26000, 'زیر ۲۶KB');
    });

    test('CSS بحرانی داخل index.html است و استایل‌های بازی را ندارد', () => {
        const html = read('index.html');
        const m = html.match(/<style id="app-css">([\s\S]*?)<\/style>/);
        ok(!!m, 'blok app-css');
        const crit = m[1];
        ok(crit.indexOf('.screen{') !== -1 || crit.indexOf('.screen {') !== -1, 'استایل صفحه');
        ok(crit.indexOf('.profiles-grid') !== -1, 'استایل صفحهٔ اول');
        ok(crit.length > 12000, 'CSS بحرانی واقعی (' + crit.length + ')');
        // استایل‌های اختصاصی بازی‌ها باید از critical بیرون رفته باشند
        ok(crit.indexOf('.suitcase-grid') === -1, 'suitcase در critical نیست');
        ok(crit.indexOf('.sm-display-box') === -1, 'speedmatch در critical نیست');
        ok(crit.indexOf('.mem-grid') === -1, 'memory در critical نیست');
    });

    test('CSS تنبل شامل استایل بازی‌ها است', () => {
        const extra = read('dist/extra.min.css');
        ok(extra.indexOf('.suitcase-cell') !== -1, 'suitcase');
        ok(extra.indexOf('.sm-display-box') !== -1, 'speedmatch');
        ok(extra.indexOf('.river-area') !== -1, 'river');
        ok(extra.indexOf('.result-title') !== -1, 'result');
    });

    test('هیچ استایلی گم نشده (مجموع بحرانی+تنبل ≈ کل)', () => {
        const html = read('index.html');
        const crit = (html.match(/<style id="app-css">([\s\S]*?)<\/style>/) || [, ''])[1];
        const extra = read('dist/extra.min.css');
        const total = crit.length + extra.length;
        const orig = size('css/style.css');
        ok(total > orig * 0.45 && total < orig * 1.05, 'نسبت منطقی: ' + total + ' vs ' + orig);
    });

    test('آکولادهای هر دو بخش متوازن‌اند', () => {
        const html = read('index.html');
        const crit = (html.match(/<style id="app-css">([\s\S]*?)<\/style>/) || [, ''])[1];
        const extra = read('dist/extra.min.css');
        for (const [name, css] of [['critical', crit], ['extra', extra]]) {
            const open = (css.match(/\{/g) || []).length;
            const close = (css.match(/\}/g) || []).length;
            eq(open, close, name);
        }
    });

    test('app.js بارگذاری تنبل CSS را دارد', () => {
        const src = read('js/app.js');
        ok(src.indexOf('loadExtraCss') !== -1, 'loadExtraCss');
        ok(src.indexOf('dist/extra.min.css') !== -1, 'مسیر extra');
        ok(src.indexOf('requestIdleCallback') !== -1, 'در زمان بیکاری');
    });
});

// =====================================================
suite('۱.۲.۱ — preload و کش', () => {
    test('index.html فونت را در مسیر اولیه preload نمی‌کند', () => {
        const html = read('index.html');
        ok(html.indexOf('rel="preload"') === -1, 'هیچ preloadی نیست');
        ok(html.indexOf('rel="stylesheet"') === -1, 'هیچ CSS خارجی مسدودکننده نیست');
        const css = read('css/style.css');
        ok(css.indexOf('#screen-profile-select *') !== -1, 'صفحهٔ اول با فونت سیستم');
    });

    test('صفحه‌های ثانویه CSS تنبل را درخواست می‌کنند', () => {
        const nav = read('js/ui/navigation.js');
        for (const fn of ['showStats', 'showAlbum', 'showFamilyLeaderboard', 'showFamilyLeaderboard']) {
            const i = nav.indexOf('function ' + fn);
            ok(i !== -1, fn);
            const chunk = nav.slice(i, i + 260);
            ok(chunk.indexOf('loadExtraCss') !== -1, fn + ' → loadExtraCss');
        }
        ok(read('js/core/engine.js').indexOf('await loadExtraCss()') !== -1, 'startGame منتظر CSS');
    });

    test('sw.js نسخهٔ کش و فایل‌های جدید را دارد', () => {
        const sw = read('sw.js');
        ok(sw.indexOf("CACHE_NAME = 'neuron-club-v18'") !== -1, 'v18');
        ok(sw.indexOf("./dist/extra.min.css") !== -1, 'extra.min.css');
        ok(sw.indexOf("./dist/app.min.js") !== -1, 'bundle.min.js');
    });

    test('آواتارها در باندل dist ثبت شده‌اند', () => {
        ok(fs.existsSync(path.join(ROOT, 'dist', 'app.min.js')), 'dist/app.min.js');
        ok(read('index.html').indexOf('dist/app.min.js') !== -1, 'در fallback بوت‌استرپ');
    });
});
