// =====================================================
// ui-polish.test.js — v1.3.4: چیدمان پویا، پیش‌نمایش،
//   داشبورد تحلیلی، گالری جوایز، Toast و ذرات
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = () => read('css/style.css');
const nav = () => read('js/ui/navigation.js');
const fx = () => read('js/ui/ui-fx.js');
const html = () => read('index.html');

function blockOf(text, selector) {
    const i = text.indexOf(selector);
    if (i === -1) return '';
    return text.slice(i, text.indexOf('}', i) + 1);
}

// =====================================================
suite('۱.۳.۴ — چیدمان پویای کارت‌ها', () => {
    test('شبکهٔ کارت‌ها گرید چندستونه است', () => {
        const b = blockOf(css(), '.domain-section {');
        ok(b.indexOf('grid-template-columns') !== -1, 'grid');
        ok(b.indexOf('repeat(2, minmax(0, 1fr))') !== -1, 'دو ستون موبایل');
        ok(css().indexOf('@media (min-width: 720px)') !== -1, 'سه ستون دسکتاپ');
        ok(css().indexOf('@media (max-width: 360px)') !== -1, 'تک‌ستون صفحهٔ کوچک');
    });

    test('کارت‌ها حداقل ارتفاع و ساختار عمودی دارند', () => {
        const b = blockOf(css(), '.game-card-lumo {');
        ok(b.indexOf('flex-direction: column') !== -1, 'عمودی');
        ok(b.indexOf('min-height: 96px') !== -1, 'ارتفاع');
    });
});

// =====================================================
suite('۱.۳.۴ — پیش‌نمایش زندهٔ کارت‌ها', () => {
    test('نوار انیمیشنی بالای کارت حذف شده است', () => {
        const src = nav();
        ok(src.indexOf('previewHtml') === -1, 'تابع پیش‌نمایش حذف شد');
        ok(src.indexOf('gcard-preview') === -1, 'مارک‌آپ پیش‌نمایش حذف شد');
    });

    test('کارت فقط آیکون SVG اختصاصی دارد', () => {
        const src = nav();
        ok(src.indexOf('lumo-card-img') !== -1, 'باکس آیکون');
        ok(src.indexOf('data-lucide="${meta.icon}"') !== -1, 'آیکون بازی');
    });

    test('کلاس‌های pv-* دیگر در کارت استفاده نمی‌شوند', () => {
        ok(nav().indexOf('pv-stroop') === -1, 'بدون کلاس پیش‌نمایش');
    });

});

// =====================================================
suite('۱.۳.۴ — داشبورد تحلیلی آمار', () => {
    test('صفحهٔ آمار ساختار جدید دارد', () => {
        const h = html();
        for (const id of ['stats-donut', 'stats-radar', 'stats-accuracy', 'stats-trend', 'stats-activity', 'stats-domains']) {
            ok(h.indexOf('id="' + id + '"') !== -1, id);
        }
    });

    test('رادار SVG ساخته می‌شود', () => {
        const src = nav();
        ok(src.indexOf('function _radarSvg') !== -1, '_radarSvg');
        ok(src.indexOf('polygon class="shape"') !== -1, 'شکل رادار');
        ok(src.indexOf('polygon class="grid-line"') !== -1, 'شبکه');
        ok(css().indexOf('.an-radar .shape') !== -1, 'استایل');
    });

    test('دونات و اسپارک‌لاین پیاده شده‌اند', () => {
        const src = nav();
        ok(src.indexOf('function _donutSvg') !== -1, 'دونات');
        ok(src.indexOf('function renderScoreTrend') !== -1, 'روند');
        ok(src.indexOf('stroke-dasharray') !== -1, 'داش‌آرای');
        ok(css().indexOf('.an-trend .line') !== -1, 'خط روند');
    });

    test('شناسه‌های قبلی حفظ شده‌اند (سازگاری)', () => {
        const src = nav();
        for (const id of ['stats-bpi', 'stats-bpi-desc', 'stats-streak', 'stats-badges', 'stats-domains', 'stats-activity']) {
            ok(src.indexOf("'" + id + "'") !== -1 || src.indexOf('"' + id + '"') !== -1, id);
        }
    });

    test('دقت کل از sessionLog محاسبه می‌شود', () => {
        const src = nav();
        ok(src.indexOf('function _overallAccuracy') !== -1, 'تابع');
        ok(src.indexOf('sessionLog') !== -1, 'منبع داده');
    });

    test('کارت‌های تحلیلی از توکن‌ها استفاده می‌کنند', () => {
        const b = blockOf(css(), '.an-card {');
        ok(b.indexOf('var(--radius-lg)') !== -1, 'radius');
        ok(b.indexOf('var(--color-primary)') !== -1, 'primary');
    });
});

// =====================================================
suite('۱.۳.۴ — گالری جوایز', () => {
    test('نوار پیشرفت کل آلبوم', () => {
        ok(html().indexOf('id="album-bar"') !== -1, 'album-bar');
        ok(nav().indexOf("getElementById('album-bar')") !== -1, 'به‌روزرسانی');
        ok(css().indexOf('.gal-progress-fill') !== -1, 'استایل');
    });

    test('نشان کسب‌شده افکت درخشان دارد', () => {
        const c = css();
        ok(c.indexOf('.album-badge.earned') !== -1, 'earned');
        ok(c.indexOf('@keyframes badgeGlowPulse') !== -1, 'glow');
        ok(c.indexOf('@keyframes badgeRing') !== -1, 'ring');
        ok(c.indexOf('@keyframes galIn') !== -1, 'ورود');
    });

    test('نشان قفل‌شده خاکستری است', () => {
        const b = blockOf(css(), '.album-badge.locked {');
        ok(b.indexOf('grayscale') !== -1, 'grayscale');
    });

    test('عنوان گروه هر بازی در گالری', () => {
        ok(nav().indexOf('album-group-title') !== -1, 'گروه');
    });
});

// =====================================================
// =====================================================
suite('۱.۳.۴ — Toast و ذرات', () => {
    test('سیستم Toast با aria-live', () => {
        const src = fx();
        ok(src.indexOf('function showToast') !== -1, 'showToast');
        ok(src.indexOf("setAttribute('role', 'status')") !== -1, 'role');
        ok(src.indexOf('aria-live') !== -1, 'aria-live');
        ok(css().indexOf('.toast-host') !== -1, 'استایل');
    });

    test('Toast حداکثر ۳ مورد و حذف خودکار', () => {
        const src = fx();
        ok(src.indexOf('host.children.length > 3') !== -1, 'سقف');
        ok(src.indexOf('toast-out') !== -1, 'انیمیشن خروج');
    });

    test('ذرات: حداکثر ۲۰ و ۳۰fps', () => {
        const src = fx();
        ok(src.indexOf('const MAX = 20') !== -1, 'سقف ۲۰');
        ok(src.indexOf('const FPS = 30') !== -1, '۳۰ فریم');
        ok(src.indexOf('ParticleFX') !== -1, 'ماژول');
    });

    test('ذرات فقط در خانه و نتیجه فعال‌اند', () => {
        const src = fx();
        ok(src.indexOf("'screen-menu'") !== -1, 'خانه');
        ok(src.indexOf("'screen-result'") !== -1, 'نتیجه');
        ok(src.indexOf('function syncParticles') !== -1, 'هماهنگ‌سازی');
        ok(nav().indexOf('syncParticles(id)') !== -1, 'اتصال به showScreen');
    });

    test('بازخورد لمسی و صوتی روی تعاملات', () => {
        const src = fx();
        ok(src.indexOf('installInteractionFeedback') !== -1, 'نصب');
        ok(src.indexOf('is-pressed') !== -1, 'کلاس فشرده');
        ok(src.indexOf('haptic(') !== -1, 'لرزش');
        ok(src.indexOf('playSound(') !== -1, 'صدا');
        ok(css().indexOf('.is-pressed.is-pressed') !== -1, 'استایل بدون important');
    });

    test('پیام تغییر سطح یکتا و خودپاک‌شونده است', () => {
        const gc = read('js/core/game-controller.js');
        ok(gc.indexOf('clearLevelToast') !== -1, 'پاک‌سازی صریح');
        ok(gc.indexOf("_levelToastTimer = setTimeout") !== -1, 'تایمر مستقل از clock');
        ok(gc.indexOf('c.after(remove, TOAST_MS)') === -1, 'تایمر به clock سپرده نشده');
        ok(gc.indexOf('notifyLevelChange') === -1, 'پیام تکراری حذف شد');
    });
});

// =====================================================
suite('۱.۳.۴ — پایداری', () => {
    test('منطق DDA/کنترلر/clock دست‌نخورده', () => {
        const gc = read('js/core/game-controller.js');
        ok(gc.indexOf('function createController') !== -1, 'کنترلر');
        ok(gc.indexOf('reportTrial') !== -1, 'reportTrial');
        const clock = read('js/core/clock.js');
        ok(clock.indexOf('function every') !== -1, 'clock.every');
        ok(clock.indexOf('function bar') !== -1, 'clock.bar');
        const state = read('js/core/state.js');
        ok(state.indexOf('function initState') !== -1, 'initState');
    });

    test('ui-fx در باندل و بوت‌استرپ', () => {
        ok(read('index.html').indexOf('dist/app.min.js') !== -1, 'بوت‌استرپ');
        ok(read('build.js').indexOf("'ui/ui-fx'") !== -1, 'باندل');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'app.min.js')), 'باندل dist');
    });

    test('تعداد !important کنترل‌شده است', () => {
        const count = (css().match(/!important/g) || []).length;
        ok(count <= 3, 'تعداد: ' + count);
    });
});
