// ============================================================
//  game-controller.js — چرخه حیات واحد یک جلسه بازی
//
//  هر بازی فقط چهار تابع خالص می‌دهد:
//    buildRound(cfg)        → round
//    renderRound(round, ctx) → DOM
//    validateRound(round, answer) → { correct, score? }
//    isRoundComplete(round, result) → bool   (پیش‌فرض: true)
//
//  و اختیاری (فقط memory / scattermem / suitcase):
//    customFlow: { phases, onPhaseComplete(phase, ctx) → phase | 'end' }
//
//  کنترلر مالک این‌هاست: DDA، تایمر، Pause/Resume، Hint، Toast،
//  پاک‌سازی، badge زنده و پایان جلسه.
//  هیچ فایل بازی‌ای نباید setTimeout خام بزند.
//
//  وابستگی‌ها تزریق می‌شوند (deps) تا در تست بدون engine.js اجرا شود.
// ============================================================
(function () {
    'use strict';

    // ---------- وابستگی‌های پیش‌فرض = از global ها با تأخیر خوانده می‌شوند ----------
    function defaultDeps() {
        return {
            clock: () => (typeof clock !== 'undefined' ? clock : null),

            dda: {
                init: (key, rounds) => initAdaptiveState(key, rounds),
                report: (correct) => reportAdaptiveTrial(correct),
                level: () => getCurrentAdaptiveLevel(),
                config: (key) => getAdaptiveConfig(key),
                multiplier: () => getAdaptiveScoreMultiplier(),
                reset: () => resetAdaptive()
            },

            ui: {
                badge: (lvl) => {
                    const cur = typeof currentGame !== 'undefined' ? currentGame : null;
                    const meta = cur && GAME_META[cur];
                    const el = meta && document.getElementById(meta.prefix + '-level-badge');
                    if (el) el.innerText = 'سطح ' + toFa(lvl);
                },
                score: (score) => {
                    const cur = typeof currentGame !== 'undefined' ? currentGame : null;
                    const meta = cur && GAME_META[cur];
                    const el = meta && document.getElementById(meta.prefix + '-score');
                    if (el) el.innerText = 'امتیاز: ' + toFa(score);
                },
                screen: (id) => { if (typeof showScreen === 'function') showScreen(id); },
                toast: (text, tone) => defaultToast(text, tone),
                timer: null,
                clearRound: () => {}
            },

            sound: (type) => { if (typeof playSound === 'function') playSound(type); },

            // ثبت خلاصه جلسه در موتور (sessionLog)
            recordSession: (session) => {
                if (typeof captureSession === 'function') captureSession(session);
            },

            // هر پاسخ به موتور گزارش می‌شود تا زنجیره خطا و Hint modal کار کند
            noteAnswer: (correct) => {
                if (typeof noteAnswerResult === 'function') noteAnswerResult(correct);
            },

            // داور پایان جلسه — تنها مالک finalize و ضریب امتیاز است
            // (endSingleGame در engine.js). کنترلر فقط امتیاز خام را می‌نویسد.
            finish: (result) => {
                if (typeof currentGameScore !== 'undefined') currentGameScore = result.score;
                if (typeof endSingleGame === 'function') {
                    endSingleGame(result.name, result.message, result.forceFail);
                }
            },

            // تعداد راند جلسه — از config سطح شروع (رفع B3 در گام ۵)
            rounds: (key, level) => {
                const cfg = GAME_CONFIGS[key] && GAME_CONFIGS[key][level];
                return (cfg && cfg.rounds) || 1;
            },

            // آستانه قبولی — هم‌سطح با ضریب امتیاز (B7)
            threshold: (key, level) => {
                if (typeof getSessionThreshold === 'function') return getSessionThreshold(key, level);
                const cfg = GAME_CONFIGS[key] && GAME_CONFIGS[key][level];
                return (cfg && cfg.threshold) || 0;
            },

            name: (key) => (GAME_META[key] && GAME_META[key].name) || key,
            level: (key) => getLevel(key),
            maxLevel: (key) => getMaxLevelForGame(key, (typeof state !== 'undefined' && state && state.ageGroup) || 'child'),
            onScore: null
        };
    }

    // ---------- Toast پیش‌فرض (DOM) ----------
    // باگ ۴: تایمر حذف نباید به clock سپرده شود؛ وگرنه با pause/exit
    // پیام برای همیشه روی صفحه می‌ماند. اکنون با setTimeout مستقل + پاک‌سازی صریح.
    const TOAST_MS = 1400;
    let _activeLevelToast = null;
    let _levelToastTimer = null;

    function clearLevelToast() {
        if (_levelToastTimer) { clearTimeout(_levelToastTimer); _levelToastTimer = null; }
        if (_activeLevelToast && _activeLevelToast.parentNode) {
            _activeLevelToast.parentNode.removeChild(_activeLevelToast);
        }
        _activeLevelToast = null;
        if (typeof document !== 'undefined') {
            document.querySelectorAll('.level-toast').forEach((n) => n.remove());
        }
    }

    function defaultToast(text, tone) {
        if (typeof document === 'undefined' || !document.body) return;
        clearLevelToast();               // فقط یک پیام در هر لحظه
        const el = document.createElement('div');
        el.className = 'level-toast';
        el.style.cssText = [
            'position:fixed', 'left:50%', 'top:14%', 'transform:translateX(-50%)',
            'background:' + (tone === 'down' ? '#ef4444' : tone === 'up' ? '#22c55e' : '#334155'),
            'color:#fff', 'padding:10px 18px', 'border-radius:999px',
            'font-family:inherit', 'font-size:15px', 'font-weight:700',
            'z-index:9999', 'pointer-events:none', 'box-shadow:0 6px 20px rgba(0,0,0,.25)'
        ].join(';');
        el.innerText = text;
        document.body.appendChild(el);
        _activeLevelToast = el;
        // تایمر مستقل از clock — همیشه اجرا می‌شود
        _levelToastTimer = setTimeout(() => { clearLevelToast(); }, TOAST_MS);
    }

    // ادغام کم‌عمق دو سطح وابستگی (dda/ui جداگانه ادغام می‌شوند)
    function mergeDeps(base, over) {
        if (!over) return base;
        const out = Object.assign({}, base, over);
        out.dda = Object.assign({}, base.dda, over.dda || {});
        out.ui = Object.assign({}, base.ui, over.ui || {});
        return out;
    }

    // ---------- سازنده کنترلر ----------
    function createController(opts) {
        const game = opts.game;
        if (!game || !game.key) throw new Error('game-controller: game.key لازم است');
        if (typeof game.buildRound !== 'function') throw new Error('game-controller: buildRound لازم است');
        if (typeof game.renderRound !== 'function') throw new Error('game-controller: renderRound لازم است');
        if (typeof game.validateRound !== 'function') throw new Error('game-controller: validateRound لازم است');

        const deps = mergeDeps(defaultDeps(), opts.deps);
        const key = game.key;
        const advanceMs = opts.advanceMs !== undefined ? opts.advanceMs : 500;
        const onRound = opts.onRound || null;
        const onEnd = opts.onEnd || null;
        const ddaEnabled = opts.dda !== false;

        const s = {
            status: 'idle',        // idle | running | paused | ended
            score: 0,
            roundIndex: 0,
            roundCount: 0,
            correctCount: 0,
            wrongCount: 0,
            round: null,
            cfg: null,
            startLevel: 1,
            peakLevel: 1,
            locked: false,
            timer: null,
            advanceTimer: null,
            phase: null,           // برای customFlow
            results: [],
            // ===== داده‌های جلسه (v1.1) =====
            startedAt: 0,
            pausedAt: 0,
            pausedMs: 0,
            hintCount: 0,
            pauseCount: 0,
            timeoutCount: 0,
            roundStartedAt: 0,
            trials: []
        };

        function clockRef() {
            const c = typeof deps.clock === 'function' ? deps.clock() : deps.clock;
            return c || null;
        }

        function setBadge() {
            try { deps.ui.badge(deps.dda.level()); } catch (e) {}
        }

        // ---------- Canvas (v1.2) ----------
        // اگر game.useCanvas === true باشد، یک بوم داخل میزبان ساخته می‌شود
        // و در اختیار renderRound قرار می‌گیرد.
        let _renderer = null;

        function canvasHostId() {
            if (typeof game.canvasHost === 'function') return game.canvasHost(s.cfg, ctx());
            if (typeof game.canvasHost === 'string') return game.canvasHost;
            return (GAME_META[key] && GAME_META[key].prefix) ? GAME_META[key].prefix + '-area' : null;
        }

        function ensureCanvas() {
            if (!game.useCanvas) return null;
            if (_renderer) return _renderer;
            if (typeof CanvasRenderer === 'undefined' || !CanvasRenderer || typeof CanvasRenderer.create !== 'function') {
                return null;
            }

            const hostId = canvasHostId();
            const host = hostId && typeof document !== 'undefined' ? document.getElementById(hostId) : null;
            if (!host) return null;

            const canvas = document.createElement('canvas');
            canvas.className = 'game-canvas';
            if (canvas.style) { canvas.style.display = 'block'; canvas.style.width = '100%'; canvas.style.height = '100%'; }
            canvas.setAttribute && canvas.setAttribute('aria-label', deps.name(key));
            if (typeof host.appendChild === 'function') {
                if (host.innerHTML !== undefined) host.innerHTML = '';
                host.appendChild(canvas);
            }

            const options = {
                onFrame: (frame) => {
                    if (s.status !== 'running' && s.status !== 'paused') return;
                    if (typeof game.renderCanvas === 'function') {
                        game.renderCanvas(frame, { round: s.round, cfg: s.cfg, state: s, level: deps.dda.level() }, ctx());
                    }
                },
                onResize: (size) => {
                    if (typeof game.onCanvasResize === 'function') game.onCanvasResize(size, ctx());
                },
                // اگر clock متوقف شد (مثلاً با pauseGame قدیمی)، رندر هم متوقف شود
                pauseSource: () => clockRef(),
                autoResize: true
            };
            _renderer = CanvasRenderer.create(canvas, options);
            return _renderer;
        }

        function destroyCanvas() {
            if (!_renderer) return;
            try { _renderer.destroy(); } catch (e) {}
            _renderer = null;
        }

        // ---------- شروع ----------
        function start() {
            if (s.status === 'running' || s.status === 'paused') return s;
            s.status = 'running';
            s.score = 0;
            s.roundIndex = 0;
            s.correctCount = 0;
            s.wrongCount = 0;
            s.results = [];
            s.locked = false;
            s.peakLevel = 0;
            s.phase = null;
            s.startedAt = Date.now();
            s.pausedAt = 0;
            s.pausedMs = 0;
            s.hintCount = 0;
            s.pauseCount = 0;
            s.timeoutCount = 0;
            s.trials = [];

            s.startLevel = Math.min(deps.level(key), deps.maxLevel(key));
            s.roundCount = deps.rounds(key, s.startLevel);

            // DDA فقط اگر بازی پشتیبانی می‌کند (خودِ init تصمیم نمی‌گیرد)
            if (ddaEnabled) deps.dda.init(key, s.roundCount);

            s.peakLevel = deps.dda.level();
            setBadge();
            deps.ui.score(s.score);

            if (game.customFlow && Array.isArray(game.customFlow.phases)) {
                s.phase = game.customFlow.phases[0];
            }
            nextRound();
            return s;
        }

        // ---------- یک راند ----------
        function nextRound() {
            if (s.status === 'ended') return;
            if (s.roundIndex >= s.roundCount) { end(false); return; }

            s.locked = false;
            s.cfg = deps.dda.config(key) || s.cfg;
            s.round = game.buildRound(s.cfg, {
                roundIndex: s.roundIndex,
                roundCount: s.roundCount,
                level: deps.dda.level(),
                phase: s.phase
            });

            deps.ui.clearRound();
            if (game.useCanvas) {
                const r = ensureCanvas();
                if (r && !r.running) { try { r.start(); } catch (e) {} }
            }
            game.renderRound(s.round, ctx());
            s.roundStartedAt = Date.now();
            setBadge();
            if (onRound) onRound(s.round, ctx());

            // راندهای مقدماتی (مثل warmup نُوبک) بدون پاسخ، خودکار رد می‌شوند
            if (s.round && s.round.skip) {
                const c0 = clockRef();
                const skipMs = s.round.skipMs || 800;
                if (c0) {
                    s.advanceTimer = c0.after(() => {
                        s.advanceTimer = null;
                        s.roundIndex++;
                        if (s.roundIndex >= s.roundCount) end(false);
                        else nextRound();
                    }, skipMs);
                }
                return;
            }

            startRoundTimer();
        }

        function startRoundTimer() {
            const c = clockRef();
            // بازی می‌تواند زمان راند را از کلید خودش بدهد (timeSec / timeLimit)
            const ms = (typeof game.roundTimeMs === 'function')
                ? game.roundTimeMs(s.cfg)
                : (s.cfg && s.cfg.timePerRound);
            if (!c || !ms) return;
            stopRoundTimer();
            s.timer = c.countdown(
                (left) => deps.ui.timer && deps.ui.timer(left, ms),
                () => onTimeout(),
                ms,
                100
            );
        }

        function stopRoundTimer() {
            if (s.timer && typeof s.timer.stop === 'function') s.timer.stop();
            s.timer = null;
        }

        // ---------- ثبت یک تریال (برای بازی‌های چندکلیکی مثل ShapeHunt) ----------
        // امتیاز/DDA/badge/toast/زنجیره خطا همه اینجا متمرکز است.
        function reportTrial(correct, points, opts) {
            if (s.status === 'ended') return null;
            const gained = points || 0;
            const o = opts || {};
            s.score = Math.max(0, s.score + gained);
            if (correct) s.correctCount++; else s.wrongCount++;
            s.results.push({ round: s.roundIndex, correct: !!correct, gained });

            // ثبت ترایال با زمان واکنش (v1.1)
            const rtMs = s.roundStartedAt ? Math.max(0, Date.now() - s.roundStartedAt) : null;
            s.trials.push({
                i: s.roundIndex,
                level: deps.dda.level(),
                correct: !!correct,
                rtMs: rtMs,
                timeout: !!o.timeout,
                stimulus: (s.round && s.round.stimulus !== undefined) ? s.round.stimulus : null
            });

            deps.ui.score(s.score);
            if (deps.onScore) deps.onScore(s.score, { correct: !!correct, gained });

            const ddaResult = deps.dda.report(!!correct);
            s.peakLevel = Math.max(s.peakLevel, deps.dda.level());
            if (ddaResult && ddaResult.changed) {
                setBadge();
                if (typeof announce === 'function') announce('سطح ' + ddaResult.newLevel);
                if (typeof haptic === 'function') haptic('level');
                deps.ui.toast(
                    ddaResult.direction === 'up'
                        ? '🚀 سطح ' + toFa(ddaResult.newLevel) + '!'
                        : '📉 سطح ' + toFa(ddaResult.newLevel),
                    ddaResult.direction
                );
            }

            deps.noteAnswer(!!correct);
            return { correct: !!correct, gained };
        }

        // ---------- پاسخ بازیکن ----------
        function submit(answer) {
            if (s.status !== 'running' || s.locked) return null;
            s.locked = true;
            stopRoundTimer();

            const result = game.validateRound(s.round, answer, s.cfg) || { correct: false };
            const gained = result.score !== undefined
                ? result.score
                : (result.correct ? (s.cfg && s.cfg.points) || 10 : 0);

            deps.sound(result.correct ? 'correct' : 'wrong');
            result.gained = gained;
            reportTrial(!!result.correct, gained);

            // فاز بعدی (customFlow) یا راند بعدی
            const complete = typeof game.isRoundComplete === 'function'
                ? game.isRoundComplete(s.round, result, ctx())
                : true;

            if (complete) advance();
            else s.locked = false;

            return result;
        }

        function onTimeout() {
            if (s.status !== 'running' || s.locked) return;
            s.locked = true;
            s.timeoutCount++;
            deps.sound('wrong');
            reportTrial(false, 0, { timeout: true });
            if (typeof game.onTimeout === 'function') game.onTimeout(s.round, ctx());
            advance();
        }

        // ---------- رفتن به راند بعد ----------
        function advance() {
            if (s.status === 'ended') return;
            const c = clockRef();
            const go = () => {
                s.advanceTimer = null;
                s.roundIndex++;
                if (s.roundIndex >= s.roundCount) end(false);
                else nextRound();
            };
            if (advanceMs > 0 && c) s.advanceTimer = c.after(go, advanceMs);
            else go();
        }

        // ---------- Pause / Resume ----------
        function pause() {
            if (s.status !== 'running') return;
            s.status = 'paused';
            s.pauseCount++;
            s.pausedAt = Date.now();
            const c = clockRef();
            if (c) c.pause();
            if (_renderer) { try { _renderer.pause(); } catch (e) {} }
            clearLevelToast();
            if (typeof game.onPause === 'function') game.onPause(ctx());
        }

        function resume() {
            if (s.status !== 'paused') return;
            if (s.pausedAt) { s.pausedMs += Math.max(0, Date.now() - s.pausedAt); s.pausedAt = 0; }
            s.status = 'running';
            const c = clockRef();
            if (c) c.resume();
            if (_renderer) { try { _renderer.resume(); } catch (e) {} }
            if (typeof game.onResume === 'function') game.onResume(ctx());
        }

        // ---------- Hint (M4: فقط سطح جلسه پایین می‌آید) ----------
        function hint() {
            if (s.status !== 'running') return;
            s.hintCount++;
            if (typeof game.onHint === 'function') game.onHint(s.round, ctx());
            // در بازی‌های تک‌جلسه‌ای (تایمر جلسه) تایمر نباید با Hint از نو شروع شود
            if (game.hintRestartsRound !== false) startRoundTimer();
        }

        // ---------- پایان ----------
        function end(forceFail) {
            if (s.status === 'ended') return;
            s.status = 'ended';
            stopRoundTimer();
            const c = clockRef();
            if (s.advanceTimer && c) c.cancel(s.advanceTimer);
            s.advanceTimer = null;

            const threshold = deps.threshold(key, s.startLevel);
            const wasDDA = ddaEnabled;
            const mult = wasDDA ? deps.dda.multiplier() : 1;
            const finalScore = Math.round(s.score * mult);
            const passed = !forceFail && finalScore >= threshold;

            // 🔴 قاعده تثبیت‌شده (ROADMAP §۱۰٫۱): finalizeAdaptiveSession و اعمال
            // ضریب امتیاز فقط در endSingleGame انجام می‌شود. اگر کنترلر هم آن‌ها را
            // صدا بزند، جلسه دو بار finalize می‌شود و wasDDAUsed در endSingleGame
            // false می‌شود (سطح و badge خراب می‌شود). اینجا فقط peak خوانده می‌شود.
            const peakLevel = wasDDA ? Math.max(s.peakLevel || s.startLevel, s.startLevel) : s.startLevel;
            const badgeLevel = wasDDA
                ? peakLevel
                : (passed ? Math.min(s.startLevel + 1, deps.maxLevel(key)) : s.startLevel);

            const result = {
                key,
                name: deps.name(key),
                score: s.score,
                finalScore,
                multiplier: mult,
                threshold,
                passed,
                forceFail: !!forceFail,
                startLevel: s.startLevel,
                badgeLevel,
                peakLevel,
                rounds: s.roundCount,
                correct: s.correctCount,
                wrong: s.wrongCount,
                wasDDA,
                message: forceFail ? 'بازی تموم شد!' : undefined
            };

            // ===== ساخت داده جلسه (v1.1) =====
            const sessionDraft = buildSession(wasDDA ? peakLevel : s.startLevel);
            result.session = sessionDraft;
            try { deps.recordSession(sessionDraft); } catch (e) {}

            clearLevelToast();
            destroyCanvas();
            if (onEnd) onEnd(result);
            deps.finish(result);
            return result;
        }

        // خلاصه جلسه برای sessionLog (RT، دقت، سطح، Hint/Pause)
        function buildSession(peak) {
            const trials = s.trials.slice(-200);
            const rts = trials.filter((t) => t.rtMs > 0).map((t) => t.rtMs);
            const correctRts = trials.filter((t) => t.correct && t.rtMs > 0).map((t) => t.rtMs);
            const use = correctRts.length ? correctRts : rts;
            const mean = use.length ? Math.round(use.reduce((a, b) => a + b, 0) / use.length) : null;
            const sorted = use.slice().sort((a, b) => a - b);
            const median = sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)]) : null;

            const rtByLevel = {};
            const accLevel = {};
            trials.forEach((t) => {
                if (!t.level) return;
                if (t.correct && t.rtMs > 0) {
                    if (!rtByLevel[t.level]) rtByLevel[t.level] = [];
                    rtByLevel[t.level].push(t.rtMs);
                }
                if (!accLevel[t.level]) accLevel[t.level] = { n: 0, c: 0 };
                accLevel[t.level].n++;
                if (t.correct) accLevel[t.level].c++;
            });
            Object.keys(rtByLevel).forEach((lvl) => {
                const arr = rtByLevel[lvl];
                rtByLevel[lvl] = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
            });

            const rounds = s.correctCount + s.wrongCount;
            const now = Date.now();
            return {
                id: 's_' + now + '_' + Math.random().toString(36).slice(2, 6),
                gameKey: key,
                domain: (GAME_META[key] || {}).domain || null,
                startedAt: s.startedAt || now,
                endedAt: now,
                activeMs: Math.max(0, now - (s.startedAt || now) - (s.pausedMs || 0)),
                startLevel: s.startLevel,
                peakLevel: peak,
                endLevel: s.startLevel,
                rounds: rounds,
                correct: s.correctCount,
                wrong: s.wrongCount,
                timeouts: s.timeoutCount,
                accuracy: rounds ? Math.round((s.correctCount / rounds) * 1000) / 1000 : null,
                meanRtMs: mean,
                medianRtMs: median,
                rtByLevel: rtByLevel,
                accuracyByLevel: accLevel,
                score: s.score,
                hintCount: s.hintCount,
                pauseCount: s.pauseCount,
                exitedEarly: false,
                configVersion: '1.1',
                trials: trials
            };
        }

        // ---------- پاک‌سازی ----------
        function destroy() {
            s.status = 'ended';
            stopRoundTimer();
            const c = clockRef();
            if (s.advanceTimer && c) c.cancel(s.advanceTimer);
            s.advanceTimer = null;
            if (c && typeof c.clearAll === 'function') c.clearAll();
            clearLevelToast();
            destroyCanvas();
            if (typeof game.cleanup === 'function') game.cleanup(ctx());
            deps.dda.reset();
        }

        // ---------- context مشترک برای بازی ----------
        function ctx() {
            return {
                controller: api,
                state: s,
                deps,
                key,
                score: () => s.score,
                addScore: (n) => { s.score += n; deps.ui.score(s.score); },
                level: () => deps.dda.level(),
                cfg: () => s.cfg,
                phase: () => s.phase,
                setPhase: (p) => { s.phase = p; },
                nextRound,
                end,
                toast: deps.ui.toast,
                sound: deps.sound,
                badge: setBadge,
                // v1.2: دسترسی بازی به رندرر/بوم
                get renderer() { return _renderer; },
                get canvas() { return _renderer ? _renderer.canvas : null; },
                useCanvas: !!game.useCanvas
            };
        }

        const api = {
            start, submit, pause, resume, hint, end, destroy, nextRound, reportTrial,
            get status() { return s.status; },
            get score() { return s.score; },
            get roundIndex() { return s.roundIndex; },
            get roundCount() { return s.roundCount; },
            get round() { return s.round; },
            get state() { return s; },
            // v1.2: دسترسی عمومی به تعریف بازی و رندرر
            game: game,
            clearLevelToast: clearLevelToast,
            get renderer() { return _renderer; },
            get canvas() { return _renderer ? _renderer.canvas : null; },
            get canvasHost() { return game.useCanvas ? canvasHostId() : null; },
            ctx
        };
        return api;
    }

    // ---------- رجیستری بازی‌ها (تعریف جدا از اجرا) ----------
    const registry = new Map();

    function register(game) {
        if (!game || !game.key) throw new Error('game-controller: register به key نیاز دارد');
        registry.set(game.key, game);
        return game;
    }

    function get(key) { return registry.get(key) || null; }
    function has(key) { return registry.has(key); }
    function keys() { return Array.from(registry.keys()); }

    // شروع جلسه از روی رجیستری (جایگزین GAME_STARTERS)
    function startGameWith(key, opts) {
        const game = registry.get(key);
        if (!game) return null;
        const c = createController(Object.assign({ game }, opts || {}));
        c.start();
        return c;
    }

    const GameController = {
        create: createController,
        register, get, has, keys,
        start: startGameWith,
        _registry: registry
    };

    if (typeof globalThis !== 'undefined') globalThis.GameController = GameController;
    if (typeof module !== 'undefined' && module.exports) module.exports = GameController;
})();
