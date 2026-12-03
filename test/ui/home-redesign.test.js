// =====================================================
// home-redesign.test.js — v1.3.3: هدر داشبورد + کارت‌های شیشه‌ای
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok , readCss } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const css = () => readCss();
const nav = () => read('js/ui/navigation.js');

function blockOf(text, selector) {
    const i = text.indexOf(selector);
    if (i === -1) return '';
    const end = text.indexOf('}', i);
    return text.slice(i, end + 1);
}

// =====================================================
suite('۱.۴.۶ — سلام ساده به‌جای هدر داشبورد', () => {
    test('هدر داشبورد حذف شده است', () => {
        const html = read('index.html');
        ok(html.indexOf('id="dash-header"') === -1, 'بدون dash-header');
        ok(html.indexOf('class="dash-header"') === -1, 'بدون کلاس هدر');
    });

    test('یک سلام ساده با نام پروفایل باقی مانده', () => {
        const html = read('index.html');
        ok(html.indexOf('id="menu-greeting"') !== -1, 'سلام');
        eq((html.match(/id="menu-profile-name"/g) || []).length, 1, 'نام یکتا');
        ok(html.indexOf('menu-total-score') === -1, 'امتیاز از هدر حذف شد');
        ok(html.indexOf('id="streak-value"') === -1, 'استریک از هدر حذف شد');
    });

    test('کاشی‌های داشبورد خانه حذف شده‌اند', () => {
        const html = read('index.html');
        ok(html.indexOf('id="home-dashboard"') === -1, 'بدون home-dashboard');
    });

    test('کارت تمرین، بنر ارزیابی و گرید بازی‌ها باقی مانده‌اند', () => {
        const html = read('index.html');
        ok(html.indexOf('id="daily-workout-card"') !== -1, 'تمرین امروز');
        ok(html.indexOf('id="dash-resume"') !== -1, 'بنر ارزیابی');
        ok(html.indexOf('id="menu-games-grid"') !== -1, 'گرید بازی‌ها');
    });
});
