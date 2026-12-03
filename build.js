// =====================================================
// build.js — مینیفای و باندل (خروجی در dist/)
//   منبع:  js/{core,ui,games}/*.js  +  css/{base,ui,games,assessment}.css
//   خروجی: dist/app.min.js · dist/extra.min.css · dist/games/*.min.js
//           + تزریق CSS بحرانی داخل index.html
// اجرا: npm run build
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { minify } = require('terser');
const CleanCSS = require('clean-css');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const results = [];

function fmt(n) { return (n / 1024).toFixed(1) + 'KB'; }

function ensureDist() {
    fs.mkdirSync(DIST, { recursive: true });
    fs.mkdirSync(path.join(DIST, 'games'), { recursive: true });
    fs.mkdirSync(path.join(DIST, 'assessment'), { recursive: true });
}

async function minifyJsTo(srcFile, destFile) {
    const code = fs.readFileSync(srcFile, 'utf8');
    const out = await minify(code, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
    if (out.error) throw out.error;
    fs.writeFileSync(destFile, out.code, 'utf8');
    results.push({ to: destFile, before: code.length, after: out.code.length });
    return out.code;
}

function walkJs(dir, list) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walkJs(full, list);
        else if (e.name.endsWith('.js') && !e.name.endsWith('.min.js')) list.push(full);
    }
    return list;
}

// ---------- تقسیم CSS: «بحرانی» (inline) و «بازی‌ها/صفحات ثانویه» (تنبل) ----------
const LAZY_SECTIONS = [
    'Result Page (3.4)',
    'Stats Page',
    'Wordhunt Stopwatch',
    'River Ranger Game (v1.2 — Canvas)',
    'Speed Match Game',
    'Suitcase Game',
    'Interactive Tutorial (تغییر ۲)',
    'Parent Report Boxes',
    'Family Leaderboard',
    'ShapeHunt Dense Grid (Phase 3)',
    'Assessment Screens (v1.4.2)'
];

function splitCss(cssText) {
    const headerRe = /\/\* =+ (.+?) =+ \*\//g;
    const marks = [];
    let m;
    while ((m = headerRe.exec(cssText)) !== null) marks.push({ name: m[1].trim(), start: m.index });

    const blocks = [];
    if (!marks.length || marks[0].start > 0) {
        blocks.push({ name: '(preamble)', text: cssText.slice(0, marks.length ? marks[0].start : cssText.length) });
    }
    for (let i = 0; i < marks.length; i++) {
        const end = i + 1 < marks.length ? marks[i + 1].start : cssText.length;
        blocks.push({ name: marks[i].name, text: cssText.slice(marks[i].start, end) });
    }
    const critical = [], lazy = [];
    for (const b of blocks) (LAZY_SECTIONS.indexOf(b.name) !== -1 ? lazy : critical).push(b.text);
    return { critical: critical.join('\n'), lazy: lazy.join('\n') };
}

function inlineCss(cssText, htmlPath) {
    let html = fs.readFileSync(htmlPath, 'utf8');
    const re = /<style id="app-css">[\s\S]*?<\/style>/;
    if (!re.test(html)) {
        console.warn('⚠ جای‌نگهدار <style id="app-css"> پیدا نشد.');
        return false;
    }
    const inlined = cssText.replace(/url\((['"]?)\.\.\//g, 'url($1');
    html = html.replace(re, '<style id="app-css">' + inlined + '</style>');
    fs.writeFileSync(htmlPath, html, 'utf8');
    return true;
}

// ---------- باندل هستهٔ اپ ----------
// ترتیب دقیقاً مثل اجرای کلاسیک اسکریپت‌ها حفظ می‌شود.
const BUNDLE_ORDER = [
    'core/config', 'core/storage', 'core/state',
    'core/clock', 'core/canvas-renderer', 'core/core',
    'core/game-controller', 'core/engine',
    'assessment/assessment-engine',
    'assessment/debrief',
    'ui/navigation', 'ui/icons', 'ui/avatars', 'ui/ui-home', 'ui/ui-fx',
    'app'
];

async function buildBundle() {
    const parts = BUNDLE_ORDER.map((rel) => {
        const file = path.join(ROOT, 'js', rel + '.js');
        if (!fs.existsSync(file)) throw new Error('bundle: missing js/' + rel + '.js');
        return '/* ===== ' + rel + ' ===== */\n' + fs.readFileSync(file, 'utf8');
    });
    const code = parts.join('\n;\n');
    const out = await minify(code, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
    if (out.error) throw out.error;
    const dest = path.join(DIST, 'app.min.js');
    fs.writeFileSync(dest, out.code, 'utf8');
    results.push({ to: dest, before: code.length, after: out.code.length });
}

(async () => {
    const t0 = Date.now();
    ensureDist();

    // ---- CSS ----
    // v1.4.5: CSS ماژولار — ترتیب اهمیت دارد (base → ui → games → assessment)
    const CSS_MODULES = ['base.css', 'ui.css', 'games.css', 'assessment.css'];
    const srcCss = CSS_MODULES
        .map((f) => fs.readFileSync(path.join(ROOT, 'css', f), 'utf8'))
        .join('\n');
    const { critical, lazy } = splitCss(srcCss);

    const critMin = new CleanCSS({ level: 2 }).minify(critical);
    if (critMin.errors && critMin.errors.length) throw new Error(critMin.errors.join(', '));
    inlineCss(critMin.styles, path.join(ROOT, 'index.html'));
    results.push({ to: '(inline into index.html)', before: critical.length, after: critMin.styles.length });

    const lazyMin = new CleanCSS({ level: 2 }).minify(lazy);
    if (lazyMin.errors && lazyMin.errors.length) throw new Error(lazyMin.errors.join(', '));
    fs.writeFileSync(path.join(DIST, 'extra.min.css'), lazyMin.styles, 'utf8');
    results.push({ to: path.join(DIST, 'extra.min.css'), before: lazy.length, after: lazyMin.styles.length });

    const braces = (critical.match(/\{/g) || []).length - (critical.match(/\}/g) || []).length;
    if (braces !== 0) console.warn('⚠ آکولاد نامتوازن در CSS بحرانی!');

    // ---- بازی‌ها (تنبل) ----
    for (const file of walkJs(path.join(ROOT, 'js', 'games'), [])) {
        const name = path.basename(file, '.js');
        await minifyJsTo(file, path.join(DIST, 'games', name + '.min.js'));
    }

    // ---- بازی‌های ارزیابی (تنبل؛ موتور در باندل است) ----
    for (const file of walkJs(path.join(ROOT, 'js', 'assessment'), [])) {
        if (path.basename(file) === 'assessment-engine.js') continue;
        const name = path.basename(file, '.js');
        await minifyJsTo(file, path.join(DIST, 'assessment', name + '.min.js'));
    }

    // ---- تیوتوریال (تنبل، مستقل از باندل) ----
    await minifyJsTo(path.join(ROOT, 'js', 'ui', 'tutorial.js'), path.join(DIST, 'tutorial.min.js'));

    // ---- باندل هسته ----
    await buildBundle();

    // ---- گزارش ----
    console.log('خروجی'.padEnd(44), 'قبل'.padStart(9), 'بعد'.padStart(9), 'صرفه');
    console.log('-'.repeat(80));
    let b = 0, a = 0;
    for (const r of results.sort((x, y) => y.before - x.before)) {
        b += r.before; a += r.after;
        const rel = r.to.startsWith(ROOT) ? path.relative(ROOT, r.to) : r.to;
        console.log(rel.padEnd(44), fmt(r.before).padStart(9), fmt(r.after).padStart(9),
            (100 - (r.after / r.before) * 100).toFixed(0) + '%');
    }
    console.log('-'.repeat(80));
    console.log('TOTAL'.padEnd(44), fmt(b).padStart(9), fmt(a).padStart(9), (100 - (a / b) * 100).toFixed(0) + '%');
    console.log('CSS بحرانی داخل index.html تزریق شد.');
    console.log('done in', Date.now() - t0, 'ms');
})().catch((e) => { console.error('BUILD FAILED:', e); process.exit(1); });
