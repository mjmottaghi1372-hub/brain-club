const fs = require('fs');
const path = require('path');

// ---------------- ۱) تقسیم CSS ----------------
const src = fs.readFileSync('css/style.css', 'utf8');
const lines = src.split('\n');

// start line (1-based) → target file | 'DELETE'
const MAP = {
    1: 'base',      // Design Tokens
    75: 'base',     // theme child
    89: 'base',     // theme teen
    103: 'base',    // theme adult
    131: 'base',    // welcome screen
    195: 'ui',      // dash header
    340: 'ui',      // domain tabs
    387: 'ui',      // misc UI (buttons/modals/menus)
    597: 'ui',      // tutorial overlay
    649: 'games',   // result page
    888: 'ui',      // lumosity menu
    914: 'ui',      // glass game card
    992: 'DELETE',  // live preview pv-* (حذف‌شده از navigation.js)
    1236: 'ui',     // daily workout card
    1354: 'ui',     // stats page
    1511: 'base',   // responsive
    1527: 'base',   // lucide icons
    1599: 'DELETE', // assessment card (حذف‌شده از HTML)
    1600: 'DELETE', // سرآیند تکراری
    1652: 'games',  // wordhunt stopwatch
    1686: 'games',  // river ranger
    1707: 'games',  // speed match
    1767: 'games',  // suitcase
    1875: 'games',  // interactive tutorial
    1925: 'ui',     // mobile banner tweaks
    1926: 'ui',     // mobile fixes
    1983: 'ui',     // family profile
    2062: 'ui',     // mascot bubble
    2075: 'ui',     // empty family roles
    2104: 'base',   // RTL number isolation
    2111: 'DELETE', // parent report boxes (screen حذف شده)
    2132: 'ui',     // family leaderboard
    2211: 'games',  // shapehunt dense grid
    2230: 'ui',     // theme + a11y + touch
    2937: 'ui',     // unified primary button
    2993: 'ui',     // profile settings row
    3331: 'assessment' // assessment screens
};

const starts = Object.keys(MAP).map(Number).sort((a, b) => a - b);

// پیدا کردن شروع واقعی هر بخش از روی سرآیند
const headerRe = /^\/\* =+ .+? =+ \*\/$/;
const realStarts = [];
for (let i = 0; i < lines.length; i++) {
    if (headerRe.test(lines[i].trim())) realStarts.push(i + 1);
}

if (realStarts.length !== starts.length) {
    console.log('!! HEADER COUNT MISMATCH', realStarts.length, starts.length);
    process.exit(1);
}

const buckets = { base: [], ui: [], games: [], assessment: [] };
const removed = [];

for (let k = 0; k < realStarts.length; k++) {
    const from = realStarts[k];
    const to = (k + 1 < realStarts.length) ? realStarts[k + 1] - 1 : lines.length;
    const chunk = lines.slice(from - 1, to).join('\n');
    const target = MAP[from];
    const title = lines[from - 1].trim();
    if (target === 'DELETE') {
        removed.push(title);
        continue;
    }
    buckets[target].push('/* --- ' + title.replace(/^\/\* =+ /, '').replace(/ =+ \*\/$/, '') + ' --- */\n' + chunk);
}

const TITLES = {
    base: 'base.css — توکن‌های طراحی، تم‌ها، ریست، ریسپانسیو، RTL',
    ui: 'ui.css — دکمه‌ها، کارت‌ها، منو، هدر، ناوبری، مودال، خانواده',
    games: 'games.css — استایل ۱۳ بازی تمرینی و صفحهٔ نتیجه',
    assessment: 'assessment.css — موتور ارزیابی (۶ صفحهٔ ارزیابی)'
};

for (const name of ['base', 'ui', 'games', 'assessment']) {
    const content = '/* =====================================================\n' +
        '   ' + TITLES[name] + '\n' +
        '   منبع ماژولار — build.js این چهار فایل را به ترتیب می‌خواند\n' +
        '   ===================================================== */\n\n' +
        buckets[name].join('\n\n') + '\n';
    fs.writeFileSync(path.join('css', name + '.css'), content, 'utf8');
    const b = (content.match(/\{/g) || []).length - (content.match(/\}/g) || []).length;
    console.log(name + '.css:', content.split('\n').length, 'lines | braces', b);
}

// style.css → مانیفست @import (برای fallback در app.js و مرور)
const manifest = [
    '/* =====================================================',
    '   style.css — مانیفست ماژول‌های CSS (v1.4.5)',
    '   محتوا به چهار فایل ماژولار منتقل شده است:',
    '     base.css → ui.css → games.css → assessment.css',
    '   build.js مستقیماً همان چهار فایل را می‌خواند.',
    '   این فایل فقط برای fallback مرورگر نگه داشته شده است.',
    '   ===================================================== */',
    '@import url("base.css");',
    '@import url("ui.css");',
    '@import url("games.css");',
    '@import url("assessment.css");',
    ''
].join('\n');
fs.writeFileSync('css/style.css', manifest, 'utf8');

console.log('\nremoved dead sections:', removed.length);
removed.forEach(r => console.log('  -', r));
