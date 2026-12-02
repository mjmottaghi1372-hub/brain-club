#!/usr/bin/env node
// =====================================================
// اجرای کل تست‌ها — node test/run.js
//   ساختار: test/{core,engine,games,ui,build}/*.test.js
// =====================================================
'use strict';
const fs = require('fs');
const path = require('path');
const harness = require('./_harness');

const GROUPS = ['core', 'engine', 'games', 'assessment', 'ui', 'build'];

function collect(dir) {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) out.push(...collect(full));
        else if (e.name.endsWith('.test.js')) out.push(full);
    }
    return out.sort();
}

const files = [];
const byGroup = {};
for (const g of GROUPS) {
    const dir = path.join(__dirname, g);
    if (!fs.existsSync(dir)) continue;
    byGroup[g] = collect(dir);
    files.push(...byGroup[g]);
}
// هر فایل تستِ باقی‌مانده در ریشه هم اجرا شود
const loose = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
files.push(...loose);

harness.reset();
console.log(`اجرای ${files.length} فایل تست در ${GROUPS.length} دامنه\n${'═'.repeat(50)}`);

for (const g of GROUPS) {
    if (!byGroup[g] || !byGroup[g].length) continue;
    console.log(`\n▸ ${g} (${byGroup[g].length} فایل)`);
    for (const f of byGroup[g]) require(f);
}
for (const f of loose) require(path.join(__dirname, f));

harness.summary();
