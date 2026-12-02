// =====================================================
// static-first.test.js — v1.2.1.1: رندر استاتیک صفحهٔ اول
//   صفحهٔ انتخاب پروفایل باید بدون هیچ JS قابل نمایش باشد.
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// استخراج بخش <body> تا </body> بدون اسکریپت‌ها
function bodyMarkup() {
    const html = read('index.html');
    const start = html.indexOf('<body');
    const end = html.indexOf('<script>', start);
    return html.slice(start, end === -1 ? undefined : end);
}

// =====================================================
suite('۱.۲.۱.۱ — صفحهٔ اول استاتیک', () => {
    test('کارت‌های پروفایل در HTML هستند (نه JS)', () => {
        const body = bodyMarkup();
        const cards = (body.match(/class="profile-card/g) || []).length;
        eq(cards, 4, 'چهار کارت پایه');
        ok(body.indexOf('فرزند اول') !== -1, 'برچسب فرزند اول');
        ok(body.indexOf('مامان') !== -1, 'برچسب مامان');
        ok(body.indexOf('بابا') !== -1, 'برچسب بابا');
        ok(body.indexOf('هنوز ساخته نشده') !== -1, 'متن نقش خالی');
    });

    test('دکمهٔ افزودن عضو در HTML است', () => {
        const body = bodyMarkup();
        ok(body.indexOf('id="add-profile-btn"') !== -1, 'دکمه');
        ok(body.indexOf('افزودن عضو جدید به خانواده') !== -1, 'متن دکمه');
    });

    test('صفحهٔ پروفایل به‌صورت پیش‌فرض active است', () => {
        const body = bodyMarkup();
        ok(/id="screen-profile-select" class="screen active"/.test(body), 'active در HTML');
    });

    test('هیچ <script src> در مسیر رندر اولیه نیست', () => {
        const html = read('index.html');
        const beforeBootstrap = html.slice(0, html.lastIndexOf('<script>'));
        eq((beforeBootstrap.match(/<script\s+src=/g) || []).length, 0, 'بدون اسکریپت خارجی');
        eq((beforeBootstrap.match(/<link[^>]+stylesheet/g) || []).length, 0, 'بدون CSS خارجی');
    });

    test('بوت‌استرپ ترتیب اسکریپت‌ها را حفظ می‌کند و بعد از رنگ‌آمیزی لود می‌کند', () => {
        const html = read('index.html');
        const boot = html.slice(html.lastIndexOf('<script>'));
        ok(boot.indexOf('requestAnimationFrame') !== -1, 'طلب فریم اول');
        ok(boot.indexOf('s.async = false') !== -1, 'حفظ ترتیب');
        ok(boot.indexOf("'dist/app.min.js'") !== -1, 'باندل');
        ok(boot.indexOf("'dist/app.min.js'") !== -1, 'fallback config');
        ok(boot.indexOf("'dist/app.min.js'") !== -1, 'app');
        // app باید آخرین فایل fallback باشد
        const files = boot.match(/'js\/[^']+'/g) || [];
        ok(files[files.length - 1].indexOf('js/app.js') !== -1, 'app آخرین است');
    });

    test('استاب مُدال قبل از لود موتور وجود دارد', () => {
        const html = read('index.html');
        const boot = html.slice(html.lastIndexOf('<script>'));
        ok(boot.indexOf('__pendingProfileModal') !== -1, 'استاب');
        const app = read('js/app.js');
        ok(app.indexOf('__pendingProfileModal') !== -1, 'app آن را بررسی می‌کند');
    });
});

// =====================================================
suite('۱.۲.۱.۱ — فونت خارج از مسیر اولیه', () => {
    test('صفحهٔ اول با فونت سیستم رندر می‌شود', () => {
        const css = read('css/style.css');
        const i = css.indexOf('#screen-profile-select *');
        ok(i !== -1, 'قاعدهٔ فونت سیستم');
        const block = css.slice(i, i + 200);
        ok(block.indexOf('Tahoma') !== -1, 'Tahoma');
        ok(block.indexOf('Vazirmatn') === -1, 'بدون Vazirmatn');
    });

    test('HTML به فونت لینک/preload نمی‌دهد (بدون دانلود زودهنگام)', () => {
        const html = read('index.html');
        ok(html.indexOf('as="font"') === -1, 'بدون preload فونت');
        ok(html.indexOf('rel="preload"') === -1, 'بدون هیچ preload');
        // @font-face داخل CSS درون‌خطی هست ولی تا استفاده نشود دانلود نمی‌شود
        ok(html.indexOf('@font-face') !== -1, 'تعریف فونت در CSS درون‌خطی');
    });

    test('@font-face با font-display: swap تعریف شده (بدون FOIT)', () => {
        const css = read('css/style.css');
        const i = css.indexOf('@font-face');
        ok(i !== -1, '@font-face');
        const block = css.slice(i, i + 320);
        ok(block.indexOf('font-display: swap') !== -1, 'swap');
        ok(block.indexOf('font-display: optional') === -1, 'optional نیست');
    });
});

// =====================================================
suite('۱.۲.۱.۱ — وصلهٔ درجا (بدون بازسازی DOM)', () => {
    test('renderProfiles از innerHTML خالی استفاده نمی‌کند', () => {
        const src = read('js/ui/navigation.js');
        const i = src.indexOf('function renderProfiles');
        const block = src.slice(i, src.indexOf('function showAddProfileModal'));
        ok(block.indexOf("grid.innerHTML = ''") === -1, 'DOM نابود نمی‌شود');
        ok(block.indexOf('querySelectorAll(\'.profile-card\')') !== -1, 'کارت‌های موجود وصله می‌شوند');
        ok(block.indexOf('guest-card') !== -1, 'مهمان‌ها مدیریت می‌شوند');
    });

    test('وضعیت خالی فقط یک‌بار ساخته می‌شود (dataset)', () => {
        const src = read('js/ui/navigation.js');
        const i = src.indexOf('function renderProfiles');
        const block = src.slice(i, src.indexOf('function showAddProfileModal'));
        ok(block.indexOf("card.dataset.state") !== -1, 'نشانهٔ وضعیت');
    });
});
