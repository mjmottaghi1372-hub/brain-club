const fs = require('fs');

// ============ ۱) simple-rt.js ============
let s = fs.readFileSync('js/assessment/simple-rt.js', 'utf8');

s = s.replace(
    "        stimMs: 500,              // مدت نمایش محرک = پنجرهٔ پاسخ",
    "        // v1.6.6: تمرین کندتر — نمایش ۱۰۰۰ms و پنجرهٔ ۲۰۰۰ms\n" +
    "        get stimMs() { return (engineRef && engineRef.state && engineRef.state.phase === 'practice') ? 1000 : 500; },\n" +
    "        get responseWindowMs() { return (engineRef && engineRef.state && engineRef.state.phase === 'practice') ? 2000 : 1500; },"
);

const oldShow = [
    "        timers.push(clock.after(function () {",
    "            if (locked) return;",
    "            locked = true;",
    "            stimulusOn = false;",
    "            paintStimulus(false);",
    "",
    "            if (currentIsGo) {",
    "                // Go بدون پاسخ → از قلم افتاده",
    "                engineRef.recordTrial(null, false, 'miss', { isGo: true, responded: false, stimMs: CFG.stimMs });",
    "            } else {",
    "                // No-Go بدون کلیک → سرکوب موفق (پاسخ درست)",
    "                engineRef.recordTrial(null, true, null, { isGo: false, responded: false, stimMs: CFG.stimMs });",
    "            }",
    "        }, CFG.stimMs));"
].join('\n');

const newShow = [
    "        // v1.6.6: فقط محو شدن محرک (بدون ثبت نتیجه)",
    "        timers.push(clock.after(function () {",
    "            if (locked) return;",
    "            stimulusOn = false;",
    "            paintStimulus(false);",
    "        }, CFG.stimMs));",
    "",
    "        // v1.6.6: بسته شدن پنجرهٔ پاسخ → ثبت نتیجه",
    "        timers.push(clock.after(function () {",
    "            if (locked) return;",
    "            locked = true;",
    "            stimulusOn = false;",
    "            paintStimulus(false);",
    "",
    "            if (currentIsGo) {",
    "                engineRef.recordTrial(null, false, 'miss', { isGo: true, responded: false, stimMs: CFG.stimMs });",
    "            } else {",
    "                engineRef.recordTrial(null, true, null, { isGo: false, responded: false, stimMs: CFG.stimMs });",
    "            }",
    "        }, CFG.responseWindowMs));"
].join('\n');

if (!s.includes(oldShow)) { console.log('!! srt showStimulus block missing'); process.exit(1); }
s = s.replace(oldShow, newShow);

const oldResp = [
    "    function respond() {",
    "        if (!engineRef || locked) return;",
    "",
    "        // v1.4.9: کلیک پیش از ظهور محرک = پاسخ زودهنگام (ثبت خطا، بدون بازخورد)",
    "        if (!stimulusOn) {",
    "            engineRef.recordTrial(0, false, 'premature', { premature: true, isGo: currentIsGo });",
    "            return;",
    "        }",
    "",
    "        const rt = Math.max(0, engineRef.now() - onsetAt);",
    "        locked = true;",
    "        stimulusOn = false;",
    "        paintStimulus(false);",
    "",
    "        const tooFast = rt < CFG.minValidRtMs;",
    "        // v1.6.1: پاسخ فقط داخل پنجرهٔ ۵۰۰ms معتبر است",
    "        const isTimeout = (rt > CFG.stimMs + 50);",
    "",
    "        if (currentIsGo) {",
    "            if (isTimeout || tooFast) {",
    "                engineRef.recordTrial(rt, false, 'premature',",
    "                    { isGo: true, responded: true, tooFast: tooFast, late: isTimeout });",
    "                playSound('wrong');",
    "            } else {",
    "                engineRef.recordTrial(rt, true, null,",
    "                    { isGo: true, responded: true, stimMs: CFG.stimMs });",
    "                playSound('correct');",
    "            }",
    "        } else {"
].join('\n');

const newResp = [
    "    function respond() {",
    "        if (!engineRef || locked) return;",
    "        // v1.6.6: فقط داخل پنجرهٔ پاسخ معتبر است",
    "        if (engineRef.now() - onsetAt > CFG.responseWindowMs) return;",
    "",
    "        const rt = Math.max(0, engineRef.now() - onsetAt);",
    "        locked = true;",
    "        stimulusOn = false;",
    "        paintStimulus(false);",
    "",
    "        if (currentIsGo) {",
    "            {",
    "                engineRef.recordTrial(rt, true, null,",
    "                    { isGo: true, responded: true, stimMs: CFG.stimMs });",
    "                playSound('correct');",
    "            }",
    "        } else {"
].join('\n');

if (!s.includes(oldResp)) { console.log('!! srt respond block missing'); process.exit(1); }
s = s.replace(oldResp, newResp);

fs.writeFileSync('js/assessment/simple-rt.js', s, 'utf8');
console.log('[1] srt:', s.includes('get responseWindowMs()'), '| respond cleaned:', !s.includes('tooFast = rt'));

// ============ ۲) navigation.js — onEnd aborted ============
let n = fs.readFileSync('js/ui/navigation.js', 'utf8');
const anchorEnd = "            onEnd: function (res) {\n                // v1.5.2: گزارش پایان تسک + ذخیره در تاریخچه";
const newEnd = [
    "            onEnd: function (res) {",
    "                // v1.6.6: خروج کاربر → بازگشت به منو بدون پرش از تسک",
    "                if (res.reason === 'aborted') {",
    "                    window.isInAssessment = false;",
    "                    state.assessmentStatus = 'in_progress';",
    "                    saveState();",
    "                    goToMenu();",
    "                    return;",
    "                }",
    "                // v1.5.2: گزارش پایان تسک + ذخیره در تاریخچه"
].join('\n');
if (!n.includes(anchorEnd)) { console.log('!! onEnd anchor missing'); } else { n = n.replace(anchorEnd, newEnd); }
fs.writeFileSync('js/ui/navigation.js', n, 'utf8');
console.log('[2] nav aborted guard:', n.includes("res.reason === 'aborted'"));

// ============ ۴) corsi turnDelay ============
let c = fs.readFileSync('js/assessment/corsi.js', 'utf8');
c = c.replace('        turnDelayMs: 600,', '        turnDelayMs: 200,   // v1.6.6');
fs.writeFileSync('js/assessment/corsi.js', c, 'utf8');
console.log('[4] corsi:', c.includes('turnDelayMs: 200,'));

// ============ ۵) flanker gap ============
let f = fs.readFileSync('js/assessment/flanker.js', 'utf8');
f = f.replace("justify-content:center;gap:10px;margin:30px 0", "justify-content:center;gap:20px;margin:30px 0");
fs.writeFileSync('js/assessment/flanker.js', f, 'utf8');
console.log('[5] flanker gap20:', f.includes('gap:20px;margin:30px 0'));

// ============ ۶) task-switching windows ============
let t = fs.readFileSync('js/assessment/task-switching.js', 'utf8');
t = t.replace('    responseWindowMs: 2000,', '    responseWindowMs: 2500,   // v1.6.6');
t = t.replace('    practiceWindowMs: 3000,', '    practiceWindowMs: 4000,   // v1.6.6');
fs.writeFileSync('js/assessment/task-switching.js', t, 'utf8');
console.log('[6] ts:', t.includes('responseWindowMs: 2500,'), t.includes('practiceWindowMs: 4000,'));
