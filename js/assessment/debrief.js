// v1.5.2: debrief — محاسبهٔ خلاصهٔ عملکرد از trials
// ماژول خالص: بدون import، بدون side-effect، قابل تست مستقل.
(function (global) {
    'use strict';

    function mean(arr) {
        if (!arr || !arr.length) return null;
        let s = 0;
        for (let i = 0; i < arr.length; i++) s += arr[i];
        return s / arr.length;
    }

    function filterTest(trials) {
        return (trials || []).filter(function (t) { return !t.isPractice; });
    }

    // موتور زمان واکنش را در rtMs ذخیره می‌کند؛ rt فقط برای سازگاری
    function rtOf(t) {
        if (!t) return null;
        if (typeof t.rtMs === 'number') return t.rtMs;
        if (typeof t.rt === 'number') return t.rt;
        return null;
    }

    function summaryCorsi(test) {   // v1.6.8: تمرکز روی spanFinal
        // spanFinal: بالاترین span با ≥۱ پاسخ درست
        let maxCorrectSpan = null;
        for (let i = 0; i < test.length; i++) {
            if (test[i].correct && (maxCorrectSpan === null || test[i].span > maxCorrectSpan)) {
                maxCorrectSpan = test[i].span;
            }
        }
        const ok = test.filter(function (t) { return t.correct; }).length;
        return {
            spanFinal: maxCorrectSpan,
            totalCorrect: ok,
            totalTrials: test.length
        };
    }

    function summaryFlanker(test) {
        // v1.6.9: سه شرط — هم‌خوان / ناهم‌خوان / ناسازگار
        const con = test.filter(function (t) { return t.isCongruent && rtOf(t) > 0; });
        const inc = test.filter(function (t) { return !t.isCongruent && !t.isIncompatible && rtOf(t) > 0; });
        const bad = test.filter(function (t) { return t.isIncompatible && rtOf(t) > 0; });
        const ok = test.filter(function (t) { return t.correct; }).length;
        const rtCon = mean(con.map(rtOf));
        const rtInc = mean(inc.map(rtOf));
        const rtBad = mean(bad.map(rtOf));
        return {
            rtCongruent: rtCon,
            rtIncongruent: rtInc,
            rtIncompatible: rtBad,
            // v1.6.9: اثر فلنکر = میانگین دو شرط دشوار − هم‌خوان
            flankerEffect: (rtCon !== null && rtInc !== null && rtBad !== null)
                ? (((rtInc + rtBad) / 2) - rtCon) : null,
            accuracy: test.length ? ok / test.length : 0,
            totalCorrect: ok,
            totalTrials: test.length
        };
    }

    function summaryNBack(test) {
        const targets = test.filter(function (t) { return t.isTarget; });
        const lures = test.filter(function (t) { return t.isLure; });
        const hits = targets.filter(function (t) { return t.correct; }).length;
        const misses = targets.filter(function (t) { return !t.correct; }).length;
        // v1.6.8: خطای Lure = پاسخ به محرک فریبنده (که ناموفق ثبت شده)
        const lureErr = lures.filter(function (t) { return !t.correct; }).length;
        const crCount = test.filter(function (t) { return !t.isTarget && t.correct; }).length;
        const ok = test.filter(function (t) { return t.correct; }).length;
        const respondedAny = test.some(function (t) { return t.responded; });   // v1.5.9
        return {
            n: test.length ? test[0].n : null,
            targetHits: hits,
            targetMisses: misses,
            lureErrors: lureErr,
            accuracy: (!respondedAny || !test.length) ? 0 : ((hits + crCount) / test.length),   // v1.6.8
            totalCorrect: ok,
            totalTrials: test.length
        };
    }

    function summarySRT(test) {
        const go = test.filter(function (t) { return t.isGo; });
        const nogo = test.filter(function (t) { return !t.isGo; });
        const goOk = go.filter(function (t) { return t.correct && rtOf(t) > 0; });
        const noGoOk = nogo.filter(function (t) { return t.correct; }).length;
        const premature = test.filter(function (t) { return t.errorType === 'premature'; }).length;
        return {
            rtGo: mean(goOk.map(rtOf)),
            accuracyGo: go.length ? goOk.length / go.length : 0,
            accuracyNoGo: nogo.length ? noGoOk / nogo.length : 0,
            prematureCount: premature,
            totalCorrect: test.filter(function (t) { return t.correct; }).length,
            totalTrials: test.length
        };
    }

    function summaryTaskSwitching(test) {
        const ok = test.filter(function (t) { return t.correct; }).length;
        const sw = test.filter(function (t) { return t.isSwitch && rtOf(t) > 0; }).map(rtOf);
        const rp = test.filter(function (t) { return !t.isSwitch && rtOf(t) > 0; }).map(rtOf);
        const rtSwitch = mean(sw);
        const rtRepeat = mean(rp);
        return {
            accuracy: test.length ? ok / test.length : 0,
            rtSwitch: rtSwitch,
            rtRepeat: rtRepeat,
            switchCost: (rtSwitch !== null && rtRepeat !== null) ? (rtSwitch - rtRepeat) : null,
            totalCorrect: ok,
            totalTrials: test.length
        };
    }

    function summaryTowerLondon(test) {
        const ok = test.filter(function (t) { return t.correct; }).length;
        const solved = test.filter(function (t) { return t.solved; }).length;
        const optimal = test.filter(function (t) { return t.optimal; }).length;
        const extra = test.map(function (t) { return (typeof t.extraMoves === 'number') ? t.extraMoves : 0; });
        return {
            accuracy: test.length ? ok / test.length : 0,
            solvedCount: solved,
            optimalCount: optimal,
            extraMovesAvg: mean(extra),
            totalCorrect: ok,
            totalTrials: test.length
        };
    }

    function computeSummary(taskKey, trials) {
        const test = filterTest(trials);
        if (!test.length) return null;
        switch (taskKey) {
            case 'corsi': return summaryCorsi(test);
            case 'flanker': return summaryFlanker(test);
            case 'n-back': return summaryNBack(test);
            case 'srt': return summarySRT(test);
            case 'task-switching': return summaryTaskSwitching(test);
            case 'tower-london': return summaryTowerLondon(test);
            default: return null;
        }
    }

    global.Debrief = { computeSummary: computeSummary };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = global.Debrief;
    }
})(typeof window !== 'undefined' ? window : globalThis);
