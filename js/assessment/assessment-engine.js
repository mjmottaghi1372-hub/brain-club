// =====================================================
// ASSESSMENT ENGINE (v1.4.2)
// موتور ارزیابی علمی — عمداً ساده‌تر از موتور تمرین (بازی‌های معمولی):
//   ✗ DDA        ✗ جان/زندگی      ✗ آستانه/سطح         ✗ امتیاز
//   ✓ phases: instructions → practice → ready → test → done
//   ✓ recordTrial(rtMs, correct, errorType)
//
// قرارداد بازی ارزیابی (۲ تابع اجباری):
//   buildRound(cfg, engine) → round
//   renderRound(round, engine) → void
// و اختیاری: instructionsHtml(), practiceRounds, testRounds, cleanup()
// =====================================================
const AssessmentEngine = (function () {
    'use strict';

    const REGISTRY = new Map();
    let active = null;

    function register(game) {
        if (!game || !game.key) throw new Error('assessment: game.key لازم است');
        if (typeof game.buildRound !== 'function') throw new Error('assessment: buildRound لازم است');
        if (typeof game.renderRound !== 'function') throw new Error('assessment: renderRound لازم است');
        REGISTRY.set(game.key, game);
        return game;
    }

    // -------------------------------------------------
    // تقریب معکوس توزیع نرمال استاندارد (Abramowitz & Stegun 26.2.23)
    // برای محاسبهٔ d′ (z-score نرخ برد و هشدار کاذب)
    // -------------------------------------------------
    function _z(p) {
        if (!isFinite(p)) return 0;
        if (p <= 0.0001) p = 0.0001;
        if (p >= 0.9999) p = 0.9999;
        const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687,
            138.3577518672690, -30.66479806614716, 2.506628277459239];
        const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866,
            66.80131188771972, -13.28068155288572];
        const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838,
            -2.549732539343734, 4.374664141464968, 2.938163982698783];
        const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
        const pl = 0.02425;
        let q, r;

        if (p < pl) {
            q = Math.sqrt(-2 * Math.log(p));
            return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
                ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
        }
        if (p > 1 - pl) {
            q = Math.sqrt(-2 * Math.log(1 - p));
            return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
                ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
        }
        q = p - 0.5; r = q * q;
        return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
            (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }

    function _median(arr) {
        if (!arr.length) return null;
        const s = arr.slice().sort((x, y) => x - y);
        const m = Math.floor(s.length / 2);
        return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    }

    // -------------------------------------------------
    // محاسبهٔ نمرات استاندارد از تریال‌های خام (فقط تریال‌های آزمون)
    // -------------------------------------------------
    function computeScores(gameKey, trials) {
        const all = Array.isArray(trials) ? trials : [];
        const t = all.filter((x) => x && !x.isPractice);
        const rts = t.filter((x) => x.correct && x.rtMs !== null && x.rtMs !== undefined)
            .map((x) => x.rtMs);

        if (gameKey === 'srt') {
            // v1.4.4: نمرات Go / No-Go
            const mean = rts.length ? rts.reduce((a, b) => a + b, 0) / rts.length : null;
            const goTrials = t.filter((x) => x.isGo === true);
            const nogoTrials = t.filter((x) => x.isGo === false);
            const misses = t.filter((x) => x.errorType === 'miss').length;
            const falseAlarm = t.filter((x) => x.errorType === 'false_alarm').length;
            // v1.6.8: دقت واقعی = (Go Hits + No-Go CR) / Total
            const goHits = t.filter((x) => x.isGo && x.correct).length;
            const noGoCR = t.filter((x) => !x.isGo && x.correct).length;
            const correctAll = goHits + noGoCR;
            return {
                srt_median_rt: _median(rts),
                srt_mean_rt: mean,
                srt_sd_rt: rts.length > 1
                    ? Math.sqrt(rts.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / rts.length)
                    : null,
                srt_go_trials: goTrials.length,
                srt_nogo_trials: nogoTrials.length,
                srt_go_hits: goHits,
                srt_miss_count: misses,
                srt_false_alarms: falseAlarm,
                srt_accuracy: t.length ? correctAll / t.length : null,
                srt_false_alarm_rate: nogoTrials.length ? falseAlarm / nogoTrials.length : null,
                srt_premature_count: t.filter((x) => x.errorType === 'premature').length,
                srt_valid_trials: t.length
            };
        }

        if (gameKey === 'corsi') {
            const spans = t.map((x) => x.span).filter((v) => typeof v === 'number' && isFinite(v));
            // حداکثر span که حداقل یکی از دو کوشش آن درست بوده
            const bySpan = {};
            t.forEach((x) => {
                if (typeof x.span !== 'number') return;
                bySpan[x.span] = bySpan[x.span] || { ok: 0, n: 0 };
                bySpan[x.span].n++;
                if (x.correct) bySpan[x.span].ok++;
            });
            const passed = Object.keys(bySpan).map(Number)
                .filter((sp) => bySpan[sp].ok > 0);
            return {
                corsi_span_max: passed.length ? Math.max.apply(null, passed) : null,
                corsi_span_mean: spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : null,
                corsi_correct: t.filter((x) => x.correct).length,
                corsi_trials: t.length
            };
        }

        if (gameKey === 'n-back') {
            // v1.8.5: تفکیک بر اساس سطح n و میانگین وزنی d′
            const byN = {};
            t.forEach((x) => {
                const k = (typeof x.n === 'number') ? x.n : 1;
                (byN[k] = byN[k] || []).push(x);
            });
            const levels = Object.keys(byN).map(Number).sort((a, b) => a - b);
            const perLevel = [];
            levels.forEach((k) => {
                const g = byN[k];
                const h = g.filter((x) => x.isTarget && x.correct).length;
                const m = g.filter((x) => x.isTarget && !x.correct).length;
                const f = g.filter((x) => !x.isTarget && !x.correct).length;
                const r = g.filter((x) => !x.isTarget && x.correct).length;
                const nt = h + m, nn = f + r;
                const hrg = (h + 0.5) / (nt + 1);
                const farg = (f + 0.5) / (nn + 1);
                const didNothing = (h === 0 && f === 0);
                perLevel.push({ n: k, trials: g.length, hits: h, misses: m, fa: f, cr: r,
                                dprime: didNothing ? -1 : (_z(hrg) - _z(farg)) });
            });

            const hits = t.filter((x) => x.isTarget && x.correct).length;
            const misses = t.filter((x) => x.isTarget && !x.correct).length;
            const fa = t.filter((x) => !x.isTarget && !x.correct).length;
            const cr = t.filter((x) => !x.isTarget && x.correct).length;
            const nTarget = hits + misses;
            const nNonTarget = fa + cr;
            const hr = (hits + 0.5) / (nTarget + 1);
            const far = (fa + 0.5) / (nNonTarget + 1);
            const didNothing = (hits === 0 && fa === 0);

            // میانگین وزنی d′ بر اساس تعداد ترایال هر سطح
            const totalN = perLevel.reduce((a, b) => a + b.trials, 0);
            const weighted = totalN
                ? (perLevel.reduce((a, b) => a + (b.dprime * b.trials), 0) / totalN)
                : -1;

            return {
                nback_hits: hits,
                nback_misses: misses,
                nback_false_alarms: fa,
                nback_correct_rejections: cr,
                nback_accuracy: t.length ? ((hits + cr) / t.length) : 0,
                nback_hit_rate: hr,
                nback_false_alarm_rate: far,
                nback_dprime: didNothing ? -1 : weighted,
                nback_levels: perLevel,
                nback_max_n: levels.length ? levels[levels.length - 1] : null,
                nback_median_rt: _median(rts),
                nback_targets: nTarget,
                nback_nontargets: nNonTarget
            };
        }

        // استروپ و فلنکر: دقت + RT + اثر تداخل (تفاوت هم‌خوان و ناهم‌خوان)
        if (gameKey === 'tower-london') {
            // v1.8.5: correct = solved · optimal_rate جداگانه
            const okTl = t.filter((x) => x.correct).length;
            const optTl = t.filter((x) => x.optimal).length;
            const extra = t.map((x) => (typeof x.extraMoves === 'number' ? x.extraMoves : 0));
            return {
                tl_accuracy: t.length ? (okTl / t.length) : null,
                tl_optimal_rate: t.length ? (optTl / t.length) : null,
                tl_solved: okTl,
                tl_optimal: optTl,
                tl_extra_moves: extra.length ? (extra.reduce((a, b) => a + b, 0) / extra.length) : null,
                tl_median_rt: _median(rts),
                tl_valid_trials: t.length
            };
        }

        if (gameKey === 'task-switching') {
            // v1.6.2: هزینهٔ تغییر = RT سوییچ − RT تکرار
            const okTs = t.filter((x) => x.correct);
            const sw = okTs.filter((x) => x.isSwitch && typeof x.rtMs === 'number').map((x) => x.rtMs);
            const rp = okTs.filter((x) => !x.isSwitch && typeof x.rtMs === 'number').map((x) => x.rtMs);
            const swRt = _median(sw);
            const rpRt = _median(rp);
            return {
                ts_accuracy: t.length ? (okTs.length / t.length) : null,
                ts_switch_rt: swRt,
                ts_repeat_rt: rpRt,
                ts_switch_cost: (swRt !== null && rpRt !== null) ? (swRt - rpRt) : null,
                ts_switch_trials: sw.length,
                ts_repeat_trials: rp.length,
                ts_valid_trials: t.length
            };
        }
        if (gameKey === 'flanker') {
            // v1.8.5: سه شرط — هم‌خوان / ناهم‌خوان / ناسازگار
            const rtOf = (x) => (typeof x.rtMs === 'number' ? x.rtMs : null);
            const con = t.filter((x) => x.isCongruent).map(rtOf).filter((v) => v !== null);
            const inc = t.filter((x) => !x.isCongruent && !x.isIncompatible).map(rtOf).filter((v) => v !== null);
            const bad = t.filter((x) => x.isIncompatible).map(rtOf).filter((v) => v !== null);
            const conMed = _median(con);
            const incMed = _median(inc);
            const badMed = _median(bad);
            const okF = t.filter((x) => x.correct).length;
            return {
                fl_correct: okF,
                fl_trials: t.length,
                fl_accuracy: t.length ? (okF / t.length) : null,
                fl_median_rt: _median(rts),
                fl_congruent_rt: conMed,
                fl_incongruent_rt: incMed,
                fl_incompatible_rt: badMed,
                fl_interference_ms: (conMed !== null && incMed !== null && badMed !== null)
                    ? (((incMed + badMed) / 2) - conMed) : null,
                fl_timeouts: t.filter((x) => x.rtMs === null).length
            };
        }

        return {};
    }

    // -------------------------------------------------
    // ساخت یک نشست ارزیابی
    // -------------------------------------------------
    function create(opts) {
        const o = opts || {};
        const game = o.game;
        if (!game || !game.key) throw new Error('assessment: game.key لازم است');
        if (typeof game.buildRound !== 'function') throw new Error('assessment: buildRound لازم است');
        if (typeof game.renderRound !== 'function') throw new Error('assessment: renderRound لازم است');

        const deps = o.deps || {};
        const now = deps.now || (() => performance.now());

        const s = {
            key: game.key,
            domain: game.domain || null,
            name: game.name || game.key,
            phase: 'idle',            // idle | instructions | practice | ready | test | done
            trialIndex: 0,
            practiceTotal: game.practiceRounds || 0,
            testTotal: game.testRounds || 0,
            practiceRetries: 0,       // v1.5.0: تعداد تکرار تمرین
            lastTrialEndedWithFlag: false,   // v1.6.5: پایان پس از این تریال
            lastBlockBoundary: 0,     // v1.5.1: آخرین مرز بلوک استراحت
            trials: [],
            startedAt: 0,
            roundStartedAt: 0,
            stimulusOnsetAt: null,
            locked: false,
            round: null
        };

        // ⬇︎ تنها مسیر نوشتن داده — فیلتر practice همین‌جاست
        function emitTrial(rtMs, correct, errorType, extra) {
            const isPractice = (s.phase === 'practice');
            const trial = Object.assign({
                gameKey: s.key,
                phase: s.phase,
                trial: s.trialIndex,
                isPractice: isPractice,
                rtMs: (rtMs === null || rtMs === undefined)
                    ? null
                    : Math.max(0, Math.round(rtMs * 100) / 100),
                correct: !!correct,
                errorType: errorType || (correct ? null : 'incorrect'),
                ts: Date.now()
            }, extra || {});

            s.trials.push(trial);

            // تمرین هرگز به state نمی‌رسد
            if (!isPractice && typeof recordAssessmentTrial === 'function') {
                recordAssessmentTrial(trial);
            }
            if (typeof deps.onTrial === 'function') deps.onTrial(trial, isPractice);
            return trial;
        }

        function cleanupGame() {
            if (typeof game.cleanup === 'function') {
                try { game.cleanup(); } catch (e) {}
            }
        }

        function next() {
            const limit = (s.phase === 'practice') ? s.practiceTotal : s.testTotal;

            if (s.phase === 'practice' && s.trialIndex >= limit) {
                // v1.5.0: آستانهٔ قبولی تمرین — فقط برای تسک‌هایی که practicePassRatio دارند
                const passRatio = (typeof game.practicePassRatio === 'number') ? game.practicePassRatio : null;
                if (passRatio !== null) {
                    const pt = s.trials.filter(function (t) { return t.isPractice; });
                    // v1.8.3: اگر هیچ تریال تمرینی ثبت نشده، مستقیم به آزمون برو
                    if (pt.length === 0) {
                        s.phase = 'ready';
                        if (typeof deps.onPhase === 'function') deps.onPhase('ready');
                        return;
                    }
                    const okCount = pt.filter(function (t) { return t.correct; }).length;
                    const acc = okCount / pt.length;

                    if (acc < passRatio) {
                        const maxRetries = (typeof game.practiceMaxRetries === 'number') ? game.practiceMaxRetries : 0;
                        s.practiceRetries = (s.practiceRetries || 0) + 1;

                        if (s.practiceRetries <= maxRetries) {
                            // تکرار تمرین: ترایال‌های تمرین قبلی پاک و فاز از نو
                            s.trials = s.trials.filter(function (t) { return !t.isPractice; });
                            s.trialIndex = 0;
                            s.phase = 'practice';
                            if (typeof deps.onPhase === 'function') {
                                deps.onPhase('practice-retry', { accuracy: acc, retry: s.practiceRetries });
                            }
                            s.locked = false;
                            s.stimulusOnsetAt = null;
                            api.buildRound({});
                            api.renderRound();
                            return;
                        }

                        // تلاش‌ها تمام شد → تصمیم با کاربر
                        s.phase = 'practiceAborted';
                        if (typeof deps.onPhase === 'function') {
                            deps.onPhase('practiceAborted', { accuracy: acc, retries: s.practiceRetries });
                        }
                        return;
                    }
                }
                s.phase = 'ready';
                if (typeof deps.onPhase === 'function') deps.onPhase('ready');
                return;
            }
            if (s.phase === 'test' && s.trialIndex >= limit) {
                api.end('completed');
                return;
            }
            // v1.6.5: پایان درخواستی تسک پس از ثبت تریال
            if (s.lastTrialEndedWithFlag) {
                s.lastTrialEndedWithFlag = false;
                api.end('low_accuracy');
                return;
            }
            if (s.phase !== 'practice' && s.phase !== 'test') return;

            // v1.5.1: استراحت بین‌بلوکی در فاز آزمون
            if (s.phase === 'test') {
                const bs = (typeof game.blockSize === 'number') ? game.blockSize : 0;
                const restMs = (typeof game.restMs === 'number') ? game.restMs : 20000;
                if (bs > 0) {
                    const testT = s.trials.filter(function (t) { return !t.isPractice; });
                    if (testT.length > 0 && testT.length % bs === 0 && s.lastBlockBoundary !== testT.length) {
                        s.lastBlockBoundary = testT.length;
                        s.locked = true;
                        const sec = Math.round(restMs / 1000);
                        const stage = document.getElementById('asm-stage');
                        if (stage) {
                            stage.innerHTML = '<div style="text-align:center;padding:40px;font-size:1.5rem;color:var(--color-text)">استراحت — ' + sec + ' ثانیه</div>';
                        }
                        setTimeout(function () {
                            if (s.phase !== 'test') return;   // کاربر خارج شد
                            s.locked = false;
                            s.stimulusOnsetAt = null;
                            api.buildRound({});
                            api.renderRound();
                        }, restMs);
                        return;
                    }
                }
            }

            s.locked = false;
            s.stimulusOnsetAt = null;
            api.buildRound({});
            api.renderRound();
        }

        const api = {
            game: game,
            state: s,
            now: now,

            get phase() { return s.phase; },
            get trialIndex() { return s.trialIndex; },
            get practiceTotal() { return s.practiceTotal; },
            get testTotal() { return s.testTotal; },

            start() {
                s.phase = 'instructions';
                s.startedAt = Date.now();
                if (typeof deps.onPhase === 'function') deps.onPhase('instructions');
                return api;
            },

            buildRound(cfg) {
                s.round = game.buildRound(cfg || {}, api);
                s.roundStartedAt = now();
                return s.round;
            },

            renderRound() {
                return game.renderRound(s.round, api);
            },

            // زمان شروع نمایش محرک — مرجع RT
            markStimulusOnset() {
                s.stimulusOnsetAt = now();
                return s.stimulusOnsetAt;
            },
            get stimulusOnsetAt() { return s.stimulusOnsetAt; },

            // پاسخ/پایان یک کوشش (تنها راه ثبت)
            recordTrial(rtMs, correct, errorType, extra) {
                if (s.phase !== 'practice' && s.phase !== 'test') return null;
                if (s.locked) return null;
                s.locked = true;
                const t = emitTrial(rtMs, correct, errorType, extra);
                s.trialIndex++;
                if (extra && extra.endAfterThis) s.lastTrialEndedWithFlag = true;
                next();
                return t;
            },

            beginPractice() {
                s.phase = 'practice';
                s.trialIndex = 0;
                if (typeof deps.onPhase === 'function') deps.onPhase('practice');
                next();
                return api;
            },

            beginTest() {
                s.phase = 'test';
                s.trialIndex = 0;
                s.lastBlockBoundary = 0;   // v1.5.1: ریست مرز بلوک
                if (typeof deps.onPhase === 'function') deps.onPhase('test');
                next();
                return api;
            },

            end(reason) {
                if (s.phase === 'done') return;
                cleanupGame();
                const scores = computeScores(game.key, s.trials);
                s.phase = 'done';
                if (typeof recordAssessmentScore === 'function') {
                    recordAssessmentScore(game.key, scores);
                }
                if (typeof deps.onEnd === 'function') {
                    deps.onEnd({ key: game.key, trials: s.trials, scores: scores, reason: reason || 'completed' });
                }
            },

            abort() {
                cleanupGame();
                s.phase = 'aborted';
            }
        };

        active = api;
        return api;
    }

    function abort() {
        if (active && active.state.phase !== 'done') {
            try { active.abort(); } catch (e) {}
        }
        active = null;
    }

    return {
        create: create,
        register: register,
        computeScores: computeScores,
        abort: abort,
        _z: _z,
        _median: _median,
        get active() { return active; },
        get registry() { return REGISTRY; }
    };
})();

if (typeof globalThis !== 'undefined') globalThis.AssessmentEngine = AssessmentEngine;
