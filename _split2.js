const fs = require('fs');
const path = require('path');

const src = fs.readFileSync('css/style.css', 'utf8');

// ---------------- حذف هدفمند قواعد مرده ----------------
// فقط سلکتورهای اثبات‌شده‌ی بی‌مصرف (نه کل بخش‌ها)
const DEAD_SELECTOR = [
    /\.gcard-preview\b/,     // پیش‌نمایش زندهٔ کارت (از navigation.js حذف شد)
    /\.pv-[a-z]/,            // کلاس‌های pv-*
    /^@keyframes\s+pv[A-Za-z]/, // کی‌فریم‌های پیش‌نمایش
    /^\.assessment-card$/    // کارت ارزیابی (از HTML حذف شد) — .as-* حفظ می‌شود
];

function stripDead(cssText) {
    let out = '';
    let i = 0;
    const removed = [];
    while (i < cssText.length) {
        const brace = cssText.indexOf('{', i);
        if (brace === -1) { out += cssText.slice(i); break; }

        // اجازه بده @media / @supports به‌عنوان بلوک تودرتو حفظ شوند
        const rawSel = cssText.slice(i, brace);
        const selClean = rawSel.replace(/\/\*[\s\S]*?\*\//g, '').trim();

        if (selClean.startsWith('@media') || selClean.startsWith('@supports')) {
            // بلوک تودرتو: تا brace متناظر جلو برو
            let depth = 0, j = brace;
            for (; j < cssText.length; j++) {
                if (cssText[j] === '{') depth++;
                else if (cssText[j] === '}') { depth--; if (depth === 0) { j++; break; } }
            }
            out += cssText.slice(i, j);
            i = j;
            continue;
        }

        // بدنه تا } متناظر
        let depth = 0, j = brace;
        for (; j < cssText.length; j++) {
            if (cssText[j] === '{') depth++;
            else if (cssText[j] === '}') { depth--; if (depth === 0) { j++; break; } }
        }
        const block = cssText.slice(i, j);

        const isDead = DEAD_SELECTOR.some(re => re.test(selClean));
        if (isDead) {
            // فقط کامنت ابتدای بلوک را نگه دار
            const lead = rawSel.match(/^([\s\S]*?)(?=\.[^\s]|@|[a-zA-Z*:[])/);
            removed.push(selClean.split('\n')[0].slice(0, 60));
            if (rawSel.indexOf('/*') !== -1 && rawSel.trim().indexOf('*/') === -1) {
                out += rawSel.slice(0, rawSel.lastIndexOf('*/') + 2) + '\n';
            }
        } else {
            out += block;
        }
        i = j;
    }
    return { css: out, removed };
}

const cleaned = stripDead(src);
console.log('dead rules removed:', cleaned.removed.length);
cleaned.removed.slice(0, 6).forEach(r => console.log('  -', r));

const lines = cleaned.css.split('\n');

// ---------------- نگاشت بخش‌ها ----------------
// هیچ بخشی دیگر حذف نمی‌شود؛ همه به ماژول مربوطه می‌روند
const MAP = {
    1: 'base', 75: 'base', 89: 'base', 103: 'base', 131: 'base',
    195: 'ui', 340: 'ui', 387: 'ui', 597: 'ui',
    649: 'games',
    888: 'ui', 914: 'ui', 992: 'ui', 1236: 'ui', 1354: 'ui',
    1511: 'base', 1527: 'base',
    1599: 'ui',
    1652: 'games', 1686: 'games', 1707: 'games', 1767: 'games', 1875: 'games',
    1925: 'ui', 1926: 'ui', 1983: 'ui', 2062: 'ui', 2075: 'ui',
    2104: 'base',
    2111: 'ui', 2132: 'ui',
    2211: 'games',
    2230: 'ui', 2937: 'ui', 2993: 'ui',
    3331: 'assessment'
};

const headerRe = /^\/\* =+ .+? =+ \*\/$/;
const realStarts = [];
for (let i = 0; i < lines.length; i++) if (headerRe.test(lines[i].trim())) realStarts.push(i + 1);

const need = Object.keys(MAP).map(Number).sort((a, b) => a - b);
if (realStarts.length !== need.length) {
    console.log('!! COUNT MISMATCH', realStarts.length, need.length);
    process.exit(1);
}
for (let k = 0; k < need.length; k++) {
    if (realStarts[k] !== need[k]) {
        console.log('!! OFFSET MISMATCH at', k, 'expected', need[k], 'got', realStarts[k]);
        process.exit(1);
    }
}

const buckets = { base: [], ui: [], games: [], assessment: [] };
for (let k = 0; k < realStarts.length; k++) {
    const from = realStarts[k];
    const to = (k + 1 < realStarts.length) ? realStarts[k + 1] - 1 : lines.length;
    const chunk = lines.slice(from - 1, to).join('\n');
    const title = lines[from - 1].trim().replace(/^\/\* =+ /, '').replace(/ =+ \*\/$/, '');
    buckets[MAP[from]].push('/* --- ' + title + ' --- */\n' + chunk);
}

const TITLES = {
    base: 'base.css — توکن‌ها، تم‌ها، ریست، ریسپانسیو، RTL',
    ui: 'ui.css — دکمه‌ها، کارت‌ها، منو، هدر، مودال، خانواده',
    games: 'games.css — ۱۳ بازی تمرینی و صفحهٔ نتیجه',
    assessment: 'assessment.css — موتور ارزیابی'
};

for (const name of ['base', 'ui', 'games', 'assessment']) {
    const content = '/* =====================================================\n' +
        '   ' + TITLES[name] + '\n' +
        '   منبع ماژولار — build.js این چهار فایل را به ترتیب می‌خواند\n' +
        '   ===================================================== */\n\n' +
        buckets[name].join('\n\n') + '\n';
    fs.writeFileSync(path.join('css', name + '.css'), content, 'utf8');
    const b = (content.match(/\{/g) || []).length - (content.match(/\}/g) || []).length;
    console.log(name.padEnd(11), String(content.split('\n').length).padStart(5), 'lines | braces', b);
}

// ---------------- style.css → مانیفست ----------------
fs.writeFileSync('css/style.css', [
    '/* =====================================================',
    '   style.css — مانیفست ماژول‌های CSS (v1.4.5)',
    '   محتوا به چهار فایل ماژولار منتقل شده است:',
    '     base.css → ui.css → games.css → assessment.css',
    '   build.js مستقیماً همان چهار فایل را می‌خواند؛',
    '   این فایل فقط برای fallback مرورگر (app.js) نگه داشته شده است.',
    '   ===================================================== */',
    '@import url("base.css");',
    '@import url("ui.css");',
    '@import url("games.css");',
    '@import url("assessment.css");',
    ''
].join('\n'), 'utf8');

// ---------------- اعتبارسنجی سلکتورهای کلیدی ----------------
const all = ['base', 'ui', 'games', 'assessment'].map(n => fs.readFileSync('css/' + n + '.css', 'utf8')).join('\n');
const must = ['.lumo-card-info', '.lumo-card-title', '.lumo-card-img', '.gcard-main', '@keyframes cardIn',
    '.as-btn', '.support-box', '.privacy-note', '.game-card-lumo', '.asm-cage'];
const checks = ['.lumo-card-info', '.lumo-card-title', '.lumo-card-img', '.gcard-main', '@keyframes cardIn',
    '.as-btn', '.support-box', '.privacy-note', '.game-card-lumo', '.asm-corsi-grid'];
checks.forEach(c => console.log((all.indexOf(c) !== -1 ? 'OK  ' : 'MISS'), c));
console.log('gcard-preview removed:', all.indexOf('.gcard-preview') === -1);
