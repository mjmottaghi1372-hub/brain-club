// =====================================================
// home-redesign.test.js — v1.3.3: هدر داشبورد + کارت‌های شیشه‌ای
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = () => read('css/style.css');
const nav = () => read('js/ui/navigation.js');

function blockOf(text, selector) {
    const i = text.indexOf(selector);
    if (i === -1) return '';
    const end = text.indexOf('}', i);
    return text.slice(i, end + 1);
}

// =====================================================
suite('۱.۳.۳ — هدر داشبورد', () => {
    test('هدر جدید در HTML با کلاس dash-header', () => {
        const html = read('index.html');
        ok(html.indexOf('class="dash-header"') !== -1, 'dash-header');
        ok(html.indexOf('id="dash-header"') !== -1, 'id هدر');
    });

    test('هدر شامل آواتار، نام، امتیاز و استریک است', () => {
        const html = read('index.html');
        const i = html.indexOf('class="dash-header"');
        const section = html.slice(i, i + 2600);
        ok(section.indexOf('id="menu-profile-avatar"') !== -1, 'آواتار');
        ok(section.indexOf('id="menu-profile-name"') !== -1, 'نام');
        ok(section.indexOf('id="menu-total-score"') !== -1, 'امتیاز');
        ok(section.indexOf('id="streak-value"') !== -1, 'استریک');
        ok(section.indexOf('dash-streak') !== -1, 'کلاس استریک');
    });

    test('شناسهٔ streak-value فقط یک‌بار وجود دارد', () => {
        const html = read('index.html');
        eq((html.match(/id="streak-value"/g) || []).length, 1);
    });

    test('دکمه تغییر پروفایل و دکمهٔ تم در هدر هستند', () => {
        const html = read('index.html');
        const i = html.indexOf('class="dash-header"');
        const section = html.slice(i, i + 2600);
        ok(section.indexOf('showProfileSelect()') !== -1, 'تغییر پروفایل');
        ok(section.indexOf('cycleTheme()') !== -1, 'تغییر تم');
        ok(section.indexOf('aria-label="تغییر تم') !== -1, 'برچسب دسترس‌پذیری تم');
    });

    test('هدر Glassmorphism دارد (backdrop-filter + شفافیت + حاشیه primary)', () => {
        const b = blockOf(css(), '.dash-header {');
        ok(b.indexOf('backdrop-filter: blur(') !== -1, 'blur');
        ok(b.indexOf('rgba(255, 255, 255') !== -1, 'پس‌زمینه نیمه‌شفاف');
        ok(b.indexOf('var(--color-primary)') !== -1, 'حاشیه با primary');
        ok(b.indexOf('var(--shadow') !== -1, 'سایه');
    });

    test('هدر در موبایل نوار باریک و چسبان است', () => {
        const b = blockOf(css(), '.dash-header {');
        ok(b.indexOf('position: sticky') !== -1, 'sticky');
        ok(css().indexOf('@media (max-width: 420px)') !== -1, 'بریک‌پوینت موبایل');
    });

    test('آواتار هدر SVG را در خود جا می‌دهد', () => {
        const c = css();
        ok(c.indexOf('.dash-avatar .avatar-svg') !== -1, 'قاعده SVG آواتار');
    });
});

// =====================================================
suite('۱.۳.۳ — کارت‌های بازی', () => {
    test('کارت با ساختار جدید (main + progress + badges) ساخته می‌شود', () => {
        const src = nav();
        ok(src.indexOf('gcard-main') !== -1, 'gcard-main');
        ok(src.indexOf('gcard-progress') !== -1, 'gcard-progress');
        ok(src.indexOf('gcard-progress-fill') !== -1, 'fill');
        ok(src.indexOf('lumo-card-badges') !== -1, 'badges');
    });

    test('نوار پیشرفت با role=progressbar و aria درست', () => {
        const src = nav();
        ok(src.indexOf('role="progressbar"') !== -1, 'role');
        ok(src.indexOf('aria-valuenow') !== -1, 'aria-valuenow');
        ok(src.indexOf('aria-valuemax') !== -1, 'aria-valuemax');
        ok(src.indexOf('--lvl-pct') !== -1, 'عرض نوار');
    });

    test('کارت شیشه‌ای است (blur 10px + حاشیه primary + سایه)', () => {
        const b = blockOf(css(), '.game-card-lumo {');
        ok(b.indexOf('blur(10px)') !== -1, 'blur(10px)');
        ok(b.indexOf('var(--color-primary)') !== -1, 'حاشیه primary');
        ok(b.indexOf('rgba(255, 255, 255') !== -1, 'نیمه‌شفاف');
    });

    test('افکت Glow روی hover', () => {
        const b = blockOf(css(), '.game-card-lumo:hover {');
        ok(b.indexOf('var(--shadow-glow)') !== -1, 'glow');
    });

    test('افکت Tilt با perspective و rotateX/Y (حداکثر ۵ درجه)', () => {
        const b = blockOf(css(), '.game-card-lumo {');
        ok(b.indexOf('perspective(1000px)') !== -1, 'perspective');
        ok(b.indexOf('rotateX(var(--tilt-x') !== -1, 'rotateX');
        ok(b.indexOf('rotateY(var(--tilt-y') !== -1, 'rotateY');
        ok(nav().indexOf('MAX_DEG = 5') !== -1, 'حداکثر ۵ درجه');
    });

    test('animation-fill-mode ترنسفورم Tilt را قفل نمی‌کند', () => {
        const b = blockOf(css(), '.game-card-lumo {');
        ok(b.indexOf('backwards') !== -1, 'fill-mode = backwards');
        ok(b.indexOf(') both;') === -1, 'both نباشد (ترنسفورم را قفل می‌کند)');
    });

    test('Tilt روی دستگاه لمسی نادیده گرفته می‌شود', () => {
        ok(nav().indexOf("ev.pointerType === 'touch'") !== -1, 'گارد لمسی');
    });

    test('نوار پیشرفت با گرادیانت', () => {
        const b = blockOf(css(), '.gcard-progress-fill {');
        ok(b.indexOf('linear-gradient') !== -1, 'گرادیانت');
        ok(b.indexOf('var(--domain-color') !== -1, 'رنگ دامنه');
    });

    test('آیکون SVG اختصاصی هر بازی از icons استفاده می‌کند', () => {
        const src = nav();
        ok(src.indexOf('data-lucide="${meta.icon}"') !== -1, 'آیکون بازی');
    });
});

// =====================================================
suite('۱.۳.۳ — انیمیشن ورود پله‌ای', () => {
    test('تأخیر ۵۰ms بین کارت‌ها', () => {
        const c = css();
        ok(c.indexOf('animation-delay: calc(var(--i') !== -1, 'delay');
        ok(c.indexOf('* 50ms') !== -1, '۵۰ میلی‌ثانیه');
        ok(c.indexOf('@keyframes cardIn') !== -1, 'کی‌فریم ورود');
    });

    test('shimmer فید-این + اسلاید-آپ', () => {
        const i = css().indexOf('@keyframes cardIn');
        const block = css().slice(i, css().indexOf('}', css().indexOf('to ', i)) + 1);
        ok(block.indexOf('opacity: 0') !== -1, 'شروع شفاف');
        ok(block.indexOf('translateY(') !== -1, 'اسلاید');
    });

    test('احترام به prefers-reduced-motion', () => {
        const c = css();
        const i = c.indexOf('prefers-reduced-motion');
        ok(i !== -1, 'مدیا کوئری');
        const blocks = c.split('prefers-reduced-motion').slice(1, 4).join(' ');
        ok(blocks.indexOf('.game-card-lumo') !== -1, 'کارت‌ها');
    });

    test('--i برای هر کارت تنظیم می‌شود', () => {
        ok(nav().indexOf("setProperty('--i'") !== -1, '--i');
        ok(nav().indexOf('gameIndex++') !== -1, 'شمارنده');
    });
});

// =====================================================
suite('۱.۳.۳ — تم‌سوئیچ', () => {
    test('cycleTheme وجود دارد و چرخهٔ سه‌تایی را می‌چرخاند', () => {
        const src = nav();
        ok(src.indexOf('function cycleTheme()') !== -1, 'cycleTheme');
        ok(src.indexOf("['child', 'teen', 'adult']") !== -1, 'ترتیب تم‌ها');
        ok(src.indexOf('themeOverride') !== -1, 'ذخیرهٔ انتخاب');
    });

    test('applyTheme از themeOverride استفاده می‌کند', () => {
        ok(read('js/app.js').indexOf('themeOverride') !== -1, 'app.js');
        ok(read('js/core/state.js').indexOf('themeOverride') !== -1, 'state.js');
    });
});
