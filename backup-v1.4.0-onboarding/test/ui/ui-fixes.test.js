// =====================================================
// ui-fixes.test.js — v1.3.5: پنج اصلاح بصری موبایل
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = () => read('css/style.css');
const nav = () => read('js/ui/navigation.js');
const home = () => read('js/ui/ui-home.js');
const html = () => read('index.html');

function blockOf(text, selector) {
    const i = text.indexOf(selector);
    if (i === -1) return '';
    return text.slice(i, text.indexOf('}', i) + 1);
}

// =====================================================
suite('۱.۳.۵ — حذف تکرار ناوبری در صفحهٔ اصلی', () => {
    test('نوار ابزار فقط کنترل‌های غیرتکراری دارد', () => {
        const h = html();
        const start = h.indexOf('<div class="menu-toolbar">');
        const end = h.indexOf('</div>', start);
        const bar = h.slice(start, end);
        eq((bar.match(/class="tool-btn"/g) || []).length, 2, 'دو دکمه (تب والدین حذف شد)');
        ok(bar.indexOf('showStreakInfo') !== -1, 'روزهای پیاپی');
        ok(bar.indexOf('handleReadFreeClick') !== -1, 'حالت کودک');
    });

    test('آمار/جوایز/خانواده دیگر در نوار ابزار نیستند', () => {
        const h = html();
        const start = h.indexOf('<div class="menu-toolbar">');
        const bar = h.slice(start, h.indexOf('</div>', start));
        ok(bar.indexOf('showStats()') === -1, 'آمار حذف شد');
        ok(bar.indexOf('showAlbum()') === -1, 'جوایز حذف شد');
        ok(bar.indexOf('showFamilyLeaderboard()') === -1, 'خانواده حذف شد');
    });

    test('نوار پایین چهار مقصد یکتاست و با نوار ابزار هم‌پوشانی ندارد', () => {
        const h = html();
        eq((h.match(/class="app-nav-item"/g) || []).length, 4, 'چهار آیتم');
        for (const d of ['home', 'stats', 'album', 'family']) {
            ok(h.indexOf(`data-nav="${d}"`) !== -1, d);
        }
        ok(h.indexOf('data-nav="parent"') === -1, 'والدین در نوار پایین نیست');
    });

    test('«ریست» به جای امن (تنظیمات) منتقل شده', () => {
        const h = html();
        ok(h.indexOf('id="settings-row"') !== -1, 'settings-row');
        const start = h.indexOf('id="settings-row"');
        ok(h.slice(start, start + 400).indexOf('requestReset()') !== -1, 'دکمهٔ ریست');
        const toolbarStart = h.indexOf('<div class="menu-toolbar">');
        const toolbar = h.slice(toolbarStart, h.indexOf('</div>', toolbarStart));
        ok(toolbar.indexOf('requestReset()') === -1, 'ریست از نوار ابزار حذف شد');
        ok(css().indexOf('.settings-btn') !== -1, 'استایل دکمه');
    });
});

// =====================================================
suite('۱.۳.۵ — چیدمان متن کارت‌های بازی', () => {
    test('ستون متن کارت min-width: 0 دارد (ضد سرریز)', () => {
        const info = blockOf(css(), '.lumo-card-info {');
        ok(info.indexOf('min-width: 0') !== -1, 'min-width');
        ok(info.indexOf('overflow: hidden') !== -1, 'overflow');
        const main = blockOf(css(), '.gcard-main {');
        ok(main.indexOf('min-width: 0') !== -1, 'min-width در ردیف');
    });

    test('عنوان و توضیح شکستن کلمه دارند', () => {
        const title = blockOf(css(), '.lumo-card-title {');
        ok(title.indexOf('overflow-wrap: anywhere') !== -1, 'title wrap');
        const desc = blockOf(css(), '.lumo-card-desc {');
        ok(desc.indexOf('overflow-wrap: anywhere') !== -1, 'desc wrap');
        ok(desc.indexOf('line-clamp: 2') !== -1, 'محدود به دو خط');
    });

    test('باکس آیکون کوچک و ثابت است (جا برای متن)', () => {
        const img = blockOf(css(), '.lumo-card-img {');
        ok(img.indexOf('44px') !== -1, '۴۴px');
        ok(img.indexOf('flex: 0 0 44px') !== -1, 'بدون رشد');
    });

    test('در عرض باریک چیدمان عمودی می‌شود', () => {
        ok(css().indexOf('@media (max-width: 480px)') !== -1, 'بریک‌پوینت');
        const i = css().indexOf('@media (max-width: 480px)');
        const block = css().slice(i, i + 600);
        ok(block.indexOf('flex-direction: column') !== -1, 'عمودی');
        ok(block.indexOf('.lumo-card-img') !== -1, 'آیکون تمام‌عرض');
    });
});

// =====================================================
suite('۱.۳.۵ — یکسان‌سازی دکمه‌ها', () => {
    test('as-btn و dw-btn ارتفاع/فونت/گردی یکسان دارند', () => {
        const c = css();
        const i = c.indexOf('/* ================= دکمهٔ اصلی یکسان (v1.3.5) ================= */');
        ok(i !== -1, 'بلوک یکسان‌سازی');
        const block = c.slice(i, i + 1200);
        ok(block.indexOf('.as-btn,\n.dw-btn {') !== -1 || block.indexOf('.as-btn,') !== -1, 'انتخابگر مشترک');
        ok(block.indexOf('height: 48px') !== -1, 'ارتفاع ۴۸');
        ok(block.indexOf('min-height: 48px') !== -1, 'حداقل ارتفاع');
        ok(block.indexOf('font-size: var(--font-sm)') !== -1, 'فونت یکسان');
        ok(block.indexOf('border-radius: var(--radius-md)') !== -1, 'گردی یکسان');
        ok(block.indexOf('padding: 0 var(--space-md)') !== -1, 'پدینگ یکسان');
    });

    test('هر دو دکمه تمام‌عرض و هم‌عرض می‌شوند', () => {
        const c = css();
        ok(c.indexOf('/* v1.3.5: عرض یکسان دکمه‌های اصلی */') !== -1, 'بلوک عرض');
        const i = c.indexOf('/* v1.3.5: عرض یکسان دکمه‌های اصلی */');
        const block = c.slice(i, i + 400);
        ok(block.indexOf('width 100%') !== -1 || block.indexOf('width: 100%') !== -1, 'عرض ۱۰۰٪');
        ok(block.indexOf('.as-content') !== -1, 'ظرف ارزیابی');
    });
});

// =====================================================
suite('۱.۳.۵ — حذف تکرار «تمرین امروز»', () => {
    test('Hero دیگر «تمرین امروز» نیست', () => {
        const src = home();
        ok(src.indexOf('تمرین امروز شما') === -1, 'برچسب تکراری حذف شد');
        ok(src.indexOf('بازی پیشنهادی') !== -1, 'برچسب جدید');
        ok(src.indexOf('شروع بازی') !== -1, 'دکمهٔ پیشنهاد');
    });

    test('تنها اکشن «تمرین امروز» دکمهٔ کارت تمرین است', () => {
        const navSrc = nav();
        ok(navSrc.indexOf('startDailyWorkout') !== -1, 'اکشن تمرین روزانه');
        const homeSrc = home();
        ok(homeSrc.indexOf('startDailyWorkout') === -1, 'hero آن را تکرار نمی‌کند');
    });

    test('کارت تمرین روزانه دارای یک دکمهٔ اصلی است', () => {
        const h = html();
        const start = h.indexOf('id="daily-workout-card"');
        const block = h.slice(start, h.indexOf('</div>\n        </div>', start));
        eq((block.match(/class="dw-btn"/g) || []).length, 1, 'یک دکمه');
    });
});

// =====================================================
suite('۱.۳.۵ — حذف نوار انیمیشنی بالای کارت', () => {
    test('مارک‌آپ و تابع پیش‌نمایش حذف شده‌اند', () => {
        const src = nav();
        ok(src.indexOf('gcard-preview') === -1, 'مارک‌آپ');
        ok(src.indexOf('previewHtml') === -1, 'تابع');
        ok(src.indexOf('GAME_PREVIEW') === -1, 'نگاشت');
    });

    test('کارت از آیکون SVG اختصاصی استفاده می‌کند', () => {
        ok(nav().indexOf('lumo-card-img') !== -1, 'باکس آیکون');
    });
});

// =====================================================
suite('۱.۳.۵ — پایداری', () => {
    test('منطق بازی و ناوبری دست‌نخورده', () => {
        ok(home().indexOf('function navigateTo') !== -1, 'navigateTo');
        ok(nav().indexOf('function renderLumosityGrid') !== -1, 'grid');
        ok(nav().indexOf('state.selectedDomain = domainKey') !== -1, 'فیلتر دسته‌ها');
        ok(read('js/core/game-controller.js').indexOf('reportTrial') !== -1, 'controller');
        ok(read('js/core/clock.js').indexOf('function every') !== -1, 'clock');
    });

    test('مسیرهای ناوبری هر چهار مقصد فعال‌اند', () => {
        const src = read('js/ui/ui-home.js');
        for (const fn of ['goToMenu', 'showStats', 'showAlbum', 'showFamilyLeaderboard']) {
            ok(src.indexOf(fn) !== -1, fn);
        }
    });
});
