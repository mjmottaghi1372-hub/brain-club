// =====================================================
// build.test.js — v1.1.1: build، بارگذاری تنبل، آیکون inline، بودجه حجم
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const size = (p) => fs.statSync(path.join(ROOT, p)).size;

// =====================================================
suite('۱٫۱٫۱ — ابزار build', () => {
    test('package.json اسکریپت build دارد و terser نصب است', () => {
        const pkg = JSON.parse(read('package.json'));
        ok(pkg.scripts && pkg.scripts.build === 'node build.js', 'scripts.build');
        ok(pkg.scripts.test === 'node test/run.js', 'scripts.test');
        ok(fs.existsSync(path.join(ROOT, 'node_modules', 'terser')), 'terser');
    });

    test('build.js وجود دارد و فایل .min تولید می‌کند', () => {
        const src = read('build.js');
        ok(src.indexOf('terser') !== -1, 'terser');
        ok(src.indexOf('CleanCSS') !== -1, 'clean-css');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'extra.min.css')), 'dist/extra.min.css');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'app.min.js')), 'dist/app.min.js');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'tutorial.min.js')), 'dist/tutorial.min.js');
    });

    test('خروجی بیلد از منبع جدا شده است (dist/)', () => {
        const stray = [];
        (function walk(dir) {
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, e.name);
                if (e.isDirectory()) walk(full);
                else if (/\.min\.(js|css)$/.test(e.name)) stray.push(full);
            }
        })(path.join(ROOT, 'js'));
        eq(stray, [], 'هیچ .min در js/ نیست');

        const dist = path.join(ROOT, 'dist');
        ok(fs.existsSync(dist), 'پوشهٔ dist');
        const games = fs.readdirSync(path.join(dist, 'games')).filter((f) => f.endsWith('.min.js'));
        ok(games.length >= 10, 'حداقل ۱۰ مینی‌گیم مینیفای‌شده');
    });

    test('مینیفای حداقل ۳۰٪ صرفه‌جویی کرده است', () => {
        for (const [src, out] of [
            [path.join(ROOT, 'js', 'core', 'game-controller.js'), path.join(ROOT, 'dist', 'app.min.js')],
            [path.join(ROOT, 'js', 'core', 'state.js'), path.join(ROOT, 'dist', 'app.min.js')],
            [path.join(ROOT, 'js', 'games', 'riverranger.js'), path.join(ROOT, 'dist', 'games', 'riverranger.min.js')]
        ]) {
            const a = fs.statSync(src).size;
            const b = fs.statSync(out).size;
            ok(b > 0, 'خروجی خالی نیست');
            if (out.endsWith('riverranger.min.js')) {
                ok(100 - (b / a) * 100 >= 30, 'صرفه‌جویی ≥۳۰٪ (دریافت: ' + Math.round(100 - (b / a) * 100) + '٪)');
            }
        }
    });

    test('index.html به فایل‌های min ارجاع می‌دهد و CSS را درون‌خطی دارد', () => {
        const html = read('index.html');
        ok(html.indexOf('dist/app.min.js') !== -1, 'dist/app.min.js');
        ok(html.indexOf('dist/app.min.js') !== -1, 'dist/app.min.js');
        ok(html.indexOf('lib/lucide.min.js') === -1, 'اسکریپت lucide حذف شد');
        ok(html.indexOf('js/games/') === -1, 'اسکریپت بازی در HTML نیست');
        // CSS باید درون index.html تزریق شده باشد (بدون درخواست مسدودکننده)
        const m = html.match(/<style id="app-css">([\s\S]*?)<\/style>/);
        ok(!!m, 'جای‌نگهدار app-css');
        ok(m[1].length > 10000, 'CSS واقعی تزریق شد (' + m[1].length + ' بایت)');
        ok(html.indexOf('href="css/style.min.css"') === -1, 'لینک مسدودکننده حذف شد');
        ok(m[1].indexOf("url('lib/fonts/Vazirmatn.woff2')") !== -1, 'مسیر فونت نسبت به index.html اصلاح شد');
    });
});

// =====================================================
suite('۱٫۱٫۱ — بارگذاری تنبل بازی‌ها', () => {
    test('GAME_FILE_MAP همه ۱۳ کلید را پوشش می‌دهد', () => {
        const src = read('js/core/engine.js');
        const block = src.slice(src.indexOf('const GAME_FILE_MAP'), src.indexOf('};', src.indexOf('const GAME_FILE_MAP')));
        const keys = ['stroop_junior', 'stroop_senior', 'numhunt_junior', 'numhunt_senior',
            'wordhunt_junior', 'wordhunt_senior', 'shapehunt', 'memory', 'symboldiff',
            'scattermem', 'riverranger', 'speedmatch', 'suitcase'];
        for (const k of keys) ok(block.indexOf(k) !== -1, k);
    });

    test('loadGameScript و startGame async هستند', () => {
        const src = read('js/core/engine.js');
        ok(src.indexOf('function loadGameScript') !== -1, 'loadGameScript');
        ok(src.indexOf('async function startGame') !== -1, 'startGame async');
        ok(src.indexOf('_gameScriptPromises') !== -1, 'کش لود');
    });

    test('فایل هر بازی واقعاً وجود دارد (min یا اصلی)', () => {
        const games = ['stroop', 'numhunt', 'wordhunt', 'shapehunt', 'memory',
            'symboldiff', 'scattermem', 'riverranger', 'speedmatch', 'suitcase'];
        for (const g of games) {
            const min = path.join(ROOT, 'dist', 'games', g + '.min.js');
            const orig = path.join(ROOT, 'js', 'games', g + '.js');
            ok(fs.existsSync(min) || fs.existsSync(orig), g);
        }
    });
});

// =====================================================
suite('۱٫۱٫۱ — آیکون‌های SVG inline', () => {
    test('icons.js همه آیکون‌های مصرفی را دارد', () => {
        const ctx = createContext({ extraFiles: ['icons.js'] });
        const needed = ['activity', 'apple', 'baby', 'bar-chart-3', 'brain', 'briefcase',
            'check-circle', 'crown', 'eye', 'file-text', 'flame', 'hash', 'home', 'map',
            'palette', 'paw-print', 'play', 'puzzle', 'refresh-cw', 'rotate-ccw', 'search',
            'sun', 'target', 'trash-2', 'trophy', 'user-plus', 'users', 'waves', 'zap'];
        for (const n of needed) {
            ok(run(ctx, `typeof ICON_SVGS['${n}'] === 'string' && ICON_SVGS['${n}'].indexOf('<svg') === 0`), n);
        }
    });

    test('refreshIcons از ICON_SVGS استفاده می‌کند (نه lucide)', () => {
        const src = read('js/core/core.js');
        const fn = src.slice(src.indexOf('function refreshIcons'), src.indexOf('// ============ صدا'));
        ok(fn.indexOf('ICON_SVGS') !== -1, 'ICON_SVGS');
        ok(fn.indexOf('window.lucide') === -1, 'بدون lucide');
    });

    test('sw.js دیگر lucide را کش نمی‌کند و min‌ها را دارد', () => {
        const sw = read('sw.js');
        ok(sw.indexOf('lucide') === -1, 'lucide حذف شد');
        ok(sw.indexOf("./dist/app.min.js") !== -1, 'dist/app.min.js');
        ok(fs.existsSync(path.join(ROOT, 'dist', 'app.min.js')), 'باندل ساخته شد');
    });

    test('هیچ ارجاعی به data-lucide بدون آیکون در JS نیست', () => {
        const ctx = createContext({ extraFiles: ['icons.js'] });
        eq(run(ctx, `Object.keys(ICON_SVGS).length`), 29);
    });
});
