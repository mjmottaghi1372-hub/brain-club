// =====================================================
// ui-nav.test.js — v1.3.4: ناوبری دائمی + داشبورد خانه
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok , readCss } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = () => readCss();
const ui = () => read('js/ui/ui-home.js');
const html = () => read('index.html');

function blockOf(text, selector) {
    const i = text.indexOf(selector);
    if (i === -1) return '';
    return text.slice(i, text.indexOf('}', i) + 1);
}

// =====================================================
suite('۱.۳.۴ — ناوبری دائمی', () => {
    test('نوار ناوبری با ۵ آیتم در HTML', () => {
        const h = html();
        ok(h.indexOf('id="app-nav"') !== -1, 'app-nav');
        ok(h.indexOf('aria-label="ناوبری اصلی"') !== -1, 'aria-label');
        eq((h.match(/class="app-nav-item"/g) || []).length, 5, 'پنج آیتم');
        for (const dest of ['home', 'stats', 'album', 'family', 'settings']) {
            ok(h.indexOf(`data-nav="${dest}"`) !== -1, dest);
            ok(h.indexOf(`navigateTo('${dest}')`) !== -1, dest + ' onclick');
        }
    });

    test('هر آیتم آیکون SVG و برچسب دارد (بدون ایموجی)', () => {
        const h = html();
        const start = h.indexOf('id="app-nav"');
        const nav = h.slice(start, h.indexOf('</nav>', start));
        eq((nav.match(/<svg/g) || []).length, 5, 'پنج SVG');
        for (const label of ['خانه', 'سنجش شناختی', 'جوایز', 'خانواده', 'تنظیمات']) {
            ok(nav.indexOf('>' + label + '<') !== -1, label);
        }
    });

    test('ناوبری در موبایل Bottom Bar و در دسکتاپ Sidebar است', () => {
        const b = blockOf(css(), '.app-nav {');
        ok(b.indexOf('position: fixed') !== -1, 'fixed');
        ok(b.indexOf('bottom:') !== -1, 'پایین صفحه');
        ok(css().indexOf('@media (min-width: 980px)') !== -1, 'بریک‌پوینت دسکتاپ');
        const desktop = css().slice(css().indexOf('@media (min-width: 980px)'));
        ok(desktop.indexOf('flex-direction: column') !== -1, 'سایدبار عمودی');
    });

    test('نوار در بازی/تیوتوریال پنهان می‌شود', () => {
        const src = ui();
        ok(src.indexOf('function updateNavVisibility') !== -1, 'updateNavVisibility');
        ok(src.indexOf('gameActive') !== -1, 'وابسته به بازی');
        ok(src.indexOf("indexOf('tutorial')") !== -1, 'تیوتوریال');
        ok(css().indexOf('.app-nav.is-hidden') !== -1, 'کلاس پنهان');
    });

    test('نوار پنهان فوکوس‌پذیر نمی‌ماند (inert / tabindex)', () => {
        const src = ui();
        ok(src.indexOf("'inert' in nav") !== -1, 'inert');
        ok(src.indexOf("setAttribute('inert'") !== -1, 'انتساب inert');
        ok(src.indexOf("setAttribute('tabindex', '-1')") !== -1, 'tabindex منفی');
        ok(src.indexOf("nav.setAttribute('aria-hidden'") === -1, 'aria-hidden حذف شد (تعارض با فوکوس)');
    });

    test('آیتم فعال با aria-current مشخص می‌شود', () => {
        const src = ui();
        ok(src.indexOf('aria-current') !== -1, 'aria-current');
        ok(src.indexOf('is-active') !== -1, 'کلاس فعال');
        ok(src.indexOf('SCREEN_TO_NAV') !== -1, 'نگاشت صفحه→آیتم');
    });

    test('showScreen ناوبری را همگام می‌کند', () => {
        const nav = read('js/ui/navigation.js');
        ok(nav.indexOf('updateNavActive(id)') !== -1, 'updateNavActive');
        ok(nav.indexOf('updateNavVisibility(id)') !== -1, 'updateNavVisibility');
    });

    test('لایهٔ ناوبری به دامنه‌های موجود متصل است', () => {
        const src = ui();
        for (const fn of ['goToMenu', 'showStats', 'showAlbum', 'showFamilyLeaderboard', 'showSettings']) {
            ok(src.indexOf(fn) !== -1, fn);
        }
    });
});

// =====================================================
suite('۱.۳.۴ — داشبورد خانه', () => {
    test('داشبورد خانه از صفحهٔ اصلی حذف شده است', () => {
        const h = html();
        ok(h.indexOf('id="home-dashboard"') === -1, 'بدون کانتینر');
        const resume = h.indexOf('id="dash-resume"');
        const workout = h.indexOf('id="daily-workout-card"');
        const grid = h.indexOf('id="menu-games-grid"');
        ok(resume !== -1 && workout !== -1 && grid !== -1, 'هر سه موجود');
        ok(resume < workout && workout < grid, 'ترتیب درست');
    });

    test('داشبورد شامل بخش‌های کلیدی است', () => {
        const src = ui();
        for (const part of ['hd-hero', 'hd-tile', 'hd-ring', 'hd-hero-btn']) {
            ok(src.indexOf(part) !== -1, part);
        }
    });

    test('کارت پیشنهاد، بازی را با دکمهٔ شروع نشان می‌دهد', () => {
        const src = ui();
        ok(src.indexOf('_suggestGame') !== -1, 'انتخاب بازی');
        ok(src.indexOf("onclick=\"startGame('") !== -1, 'دکمهٔ شروع');
    });

    test('آمار سریع: امروز، BPI، نشان‌ها، استریک', () => {
        const src = ui();
        ok(src.indexOf('_todayStats') !== -1, 'آمار امروز');
        ok(src.indexOf('_bpi') !== -1, 'شاخص تسلط');
        ok(src.indexOf('countBadges') !== -1, 'نشان‌ها');
        ok(src.indexOf('state.streak') !== -1, 'استریک');
    });

    test('حلقهٔ پیشرفت روزانه با SVG و هدف ۱۰ دقیقه', () => {
        const src = ui();
        ok(src.indexOf('function _ring') !== -1, '_ring');
        ok(src.indexOf('stroke-dasharray') !== -1, 'dasharray');
        ok(src.indexOf('dailyGoalSec') !== -1, 'هدف روزانه');
        ok(src.indexOf('10 * 60') !== -1, '۱۰ دقیقه');
    });

    test('داشبورد با هر تم رنگ می‌گیرد (توکن‌ها)', () => {
        const b = blockOf(css(), '.hd-tile {');
        ok(b.indexOf('var(--color-primary)') !== -1, 'primary');
        ok(b.indexOf('var(--radius-lg)') !== -1, 'radius');
        ok(b.indexOf('var(--shadow-sm)') !== -1, 'shadow');
        const hero = blockOf(css(), '.hd-hero {');
        ok(hero.indexOf('var(--color-primary)') !== -1, 'hero primary');
        ok(hero.indexOf('var(--color-accent)') !== -1, 'hero accent');
    });

    test('داشبورد در updateMenuDisplay رندر می‌شود', () => {
        ok(read('js/ui/navigation.js').indexOf('renderHomeDashboard()') !== -1, 'فراخوانی');
    });

    test('انیمیشن ورود پله‌ای برای کاشی‌ها', () => {
        ok(css().indexOf('@keyframes hdIn') !== -1, 'hdIn');
        ok(css().indexOf('calc(var(--i, 0) * 60ms)') !== -1, 'تأخیر پله‌ای');
        ok(css().indexOf('prefers-reduced-motion') !== -1, 'کاهش حرکت');
    });
});

// =====================================================
suite('۱.۳.۴ — منطق دست‌نخورده', () => {
    test('موتور بازی و کنترلر تغییر نکرده‌اند', () => {
        const gc = read('js/core/game-controller.js');
        ok(gc.indexOf('function createController') !== -1, 'کنترلر');
        ok(gc.indexOf('reportTrial') !== -1, 'reportTrial');
        const clock = read('js/core/clock.js');
        ok(clock.indexOf('function every') !== -1, 'clock.every');
        ok(clock.indexOf('function bar') !== -1, 'clock.bar');
    });

    test('لایهٔ UI به DDA دست نمی‌زند', () => {
        const src = ui();
        ok(src.indexOf('initAdaptiveState') === -1, 'بدون init DDA');
        ok(src.indexOf('finalizeAdaptiveSession') === -1, 'بدون finalize DDA');
        ok(src.indexOf('clock.') === -1, 'بدون دستکاری clock');
    });

    test('ui-home در باندل و بوت‌استرپ هست', () => {
        ok(read('index.html').indexOf('dist/app.min.js') !== -1, 'بوت‌استرپ');
        ok(read('build.js').indexOf("'ui/ui-home'") !== -1, 'باندل');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'app.min.js')), 'فایل min');
    });
});
