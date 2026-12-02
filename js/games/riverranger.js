// =====================================================
// GAME: RIVER RANGER (نسخه ۱٫۲ — رندر Canvas)
//   نُوبک دیداری با حیوانات (Kirchner 1958؛ Jaeggi 2008)
//   - L5-6: Lure — آیتم برابر n−1 ظاهر می‌شود تا پاسخ وسوسه شود
//
//   منطق (DDA، n-back، Lure، Miss، امتیاز) دقیقاً مثل نسخه ۷.۲ است.
//   فقط لایهٔ رندر از DOM/CSS به Canvas 2D منتقل شده:
//     - آب گرادیانتی + موج سینوسی متحرک (رنگ‌ها بر اساس تم)
//     - حیوان = دایرهٔ رنگی + ایموجی، با تکان شنا
//     - کلیک → موج دایره‌ای (ripple)
//     - Miss → فلش قرمز ملایم روی کل صفحه
// =====================================================

const RR_ANIMALS = [
    { emoji: '🐟', type: 'fish',    color: '#f6b93b' },
    { emoji: '🐢', type: 'turtle',  color: '#78e08f' },
    { emoji: '🦆', type: 'duck',    color: '#f8c291' },
    { emoji: '🦀', type: 'crab',    color: '#eb6b56' },
    { emoji: '🐊', type: 'croc',    color: '#6ab04c' }
];

// پالت آب بر اساس تم
const RR_WATER = {
    child: { top: '#8be9ff', bottom: '#33b1f0', wave: 'rgba(255,255,255,0.55)', foam: 'rgba(255,255,255,0.28)' },
    teen:  { top: '#8ea6ff', bottom: '#4a63e7', wave: 'rgba(255,255,255,0.45)', foam: 'rgba(255,255,255,0.22)' },
    adult: { top: '#74b9ff', bottom: '#0984e3', wave: 'rgba(255,255,255,0.40)', foam: 'rgba(255,255,255,0.18)' }
};

let riverRangerSession = null;

function startRiverRanger() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;

    const session = {
        key, prefix,
        cfg: null,
        rule: '1back',
        // ===== مدل منطقی (همان نسخهٔ قبلی) =====
        seq: [],
        animals: [],
        nextId: 1,
        // ===== زمان =====
        t: 0,                 // میلی‌ثانیهٔ فعال بازی (با pause متوقف می‌شود)
        drivenByRaf: false,
        logicId: null,
        spawnId: null,
        // ===== جلوه‌ها =====
        effects: [],
        missFlash: 0,
        bubbles: [],
        // ===== اتصال =====
        ctl: null,
        size: { width: 360, height: 400 },
        theme: 'adult'
    };

    // ---------- کمکی ----------
    function currentTheme() {
        try {
            if (typeof document !== 'undefined' && document.documentElement &&
                typeof document.documentElement.getAttribute === 'function') {
                const t = document.documentElement.getAttribute('data-theme');
                if (t === 'child' || t === 'teen' || t === 'adult') return t;
            }
        } catch (e) {}
        return 'adult';
    }

    function palette() { return RR_WATER[session.theme] || RR_WATER.adult; }

    function ruleText(cfg) {
        if (cfg.rule === '1back') {
            let t = '🧠 اگر حیوان جدید با حیوان <strong>قبلی</strong> یکسان بود، کلیک کن!';
            if (getLevel(key) === 1) t += '<br><span style="font-size:12px; color:#636e72;">(مثال: اگر 🐢 دیدی و بعدش دوباره 🐢 آمد، کلیک کن)</span>';
            return t;
        }
        return '🧠 به حیوان قبلی کاری نداشته باش! اگر حیوان جدید با <strong>دو تا قبل از این</strong> یکسان بود، کلیک کن!' +
            '<br><span style="font-size:12px; color:#636e72;">(مثال: 🐟 سپس 🐢 سپس 🐟 ← حالا این ماهی رو کلیک کن!)</span>';
    }

    function say(text) {
        try {
            const fb = document.getElementById(prefix + '-feedback');
            if (fb) fb.innerText = text;
        } catch (e) {}
        if (typeof announce === 'function') announce(text);
    }

    // ---------- تولید حیوان (منطق دست‌نخورده) ----------
    function spawn() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        const cfg = session.cfg;

        const targetIndex = session.rule === '1back' ? session.seq.length - 1 : session.seq.length - 2;
        const isMatch = targetIndex >= 0 && Math.random() < 0.4;

        let animal;
        if (isMatch) {
            animal = session.seq[targetIndex];
        } else if (cfg.lure && targetIndex >= 0 && Math.random() < 0.30) {
            // Lure: تکرار آیتم n−1 (نه n) — شبیه آشنا، ولی تطابق نیست
            const lure = session.seq[session.seq.length - 1];
            if (lure && lure.type !== session.seq[targetIndex].type) animal = lure;
        }
        if (!animal) {
            // انتخاب تصادفی که با آیتم هدف هم‌نوع نباشد.
            // محدودیت تلاش: اگر Math.random تصادفی نباشد، حلقه نباید بی‌نهایت بچرخد.
            let pick = null;
            for (let attempt = 0; attempt < 16; attempt++) {
                const cand = RR_ANIMALS[Math.floor(Math.random() * RR_ANIMALS.length)];
                if (targetIndex < 0 || cand.type !== session.seq[targetIndex].type) { pick = cand; break; }
            }
            if (!pick) {
                pick = RR_ANIMALS.find((x) => targetIndex < 0 || x.type !== session.seq[targetIndex].type) || RR_ANIMALS[0];
            }
            animal = pick;
        }
        session.seq.push(animal);

        const lane = 0.10 + Math.random() * 0.72;   // موقعیت افقی (۰..۱)
        session.animals.push({
            id: session.nextId++,
            type: animal.type,
            emoji: animal.emoji,
            color: animal.color,
            lane: lane,
            x: lane,
            bornAt: session.t,
            shouldClick: isMatch,
            clicked: false,
            missed: false,
            missReported: false,
            resolved: false,
            phase: Math.random() * Math.PI * 2,
            size: 0
        });
    }

    // ---------- پایان یک حیوان ----------
    function resolveMiss(a) {
        if (a.missReported || a.resolved) return;
        a.missReported = true;
        a.resolved = true;
        session.missFlash = 1;
        const p = positionOf(a);
        session.effects.push({ kind: 'popup', x: p.x, y: p.y, text: 'از دست دادی!', color: '#ff6b6b', bornAt: session.t, life: 900 });
        say('از دست دادی!');
        session.ctl.reportTrial(false, 0);
    }

    function tapAnimal(a, x, y) {
        if (!session.ctl || session.ctl.status !== 'running') return false;
        if (!a || a.clicked || a.missReported) return false;
        a.clicked = true;
        a.resolved = true;

        const ok = a.shouldClick;
        session.effects.push({ kind: 'ripple', x: x, y: y, color: ok ? '#ffffff' : '#ff9f9f', bornAt: session.t, life: 620 });
        session.effects.push({
            kind: 'popup', x: x, y: y - 12,
            text: ok ? '+۱۰' : 'این یکی نباید کلیک می‌شد!',
            color: ok ? '#ffffff' : '#ffe3e3',
            bornAt: session.t, life: 900
        });
        if (!ok) session.missFlash = Math.max(session.missFlash, 0.55);
        if (typeof haptic === 'function') haptic(ok ? 'correct' : 'wrong');
        say(ok ? '✅ آفرین!' : '❌ این یکی نباید کلیک می‌شد!');
        session.ctl.reportTrial(ok, ok ? 10 : -5);
        return true;
    }

    // ---------- هندسه ----------
    function swimDurationMs() { return (session.cfg ? session.cfg.swimSpeedSec : 3) * 1000; }

    function positionOf(a) {
        const H = session.size.height;
        const W = session.size.width;
        const dur = swimDurationMs();
        const age = Math.max(0, session.t - a.bornAt);
        const p = Math.min(1, age / dur);
        const radius = Math.max(16, Math.min(30, W * 0.075));
        const startY = -radius * 1.6;
        const endY = H + radius * 1.6;
        const baseY = startY + (endY - startY) * p;
        const wob = Math.sin(age / 260 + a.phase) * (radius * 0.16);
        const drift = Math.cos(age / 520 + a.phase) * (W * 0.012);
        return {
            x: a.x * W + drift,
            y: baseY + wob,
            radius: radius,
            progress: p
        };
    }

    function hitTest(x, y) {
        // از آخر به اول؛ آخرین حیوان رویی‌تر است
        for (let i = session.animals.length - 1; i >= 0; i--) {
            const a = session.animals[i];
            if (a.clicked) continue;
            const p = positionOf(a);
            const dx = x - p.x, dy = y - p.y;
            const hitR = p.radius * 1.35;
            if (dx * dx + dy * dy <= hitR * hitR) return { animal: a, pos: p };
        }
        return null;
    }

    // ---------- پیشبرد زمان (منطق) ----------
    function advanceTime(dt) {
        if (dt <= 0) return;
        session.t += dt;

        const dur = swimDurationMs();
        for (const a of session.animals) {
            if (a.resolved) continue;
            const age = session.t - a.bornAt;
            if (a.shouldClick && !a.clicked && age >= dur - 100) resolveMiss(a);
        }
        session.animals = session.animals.filter((a) => (session.t - a.bornAt) < dur + 250);

        session.missFlash = Math.max(0, session.missFlash - dt / 420);
        session.effects = session.effects.filter((e) => (session.t - e.bornAt) < (e.life || 700));
    }

    // ---------- رسم ----------
    function drawWater(r) {
        const W = r.width, H = r.height;
        const pal = palette();
        const g = r.gradient(0, 0, 0, H, [{ at: 0, color: pal.top }, { at: 1, color: pal.bottom }]);
        r.clear(g);

        // موج‌های سینوسی (۴ لایه، ۲۴ نقطه) — سبک برای موبایل
        const tSec = session.t / 1000;
        for (let layer = 0; layer < 4; layer++) {
            const baseY = H * (0.18 + layer * 0.20);
            const amp = 7 + layer * 2.5;
            const speed = 0.6 + layer * 0.22;
            const phase = tSec * speed + layer * 1.3;
            r.ctx.save();
            r.ctx.beginPath();
            const stepCount = 24;
            for (let i = 0; i <= stepCount; i++) {
                const x = (W * i) / stepCount;
                const y = baseY + Math.sin((i / stepCount) * Math.PI * 2 + phase) * amp;
                if (i === 0) r.ctx.moveTo(x, y); else r.ctx.lineTo(x, y);
            }
            r.ctx.strokeStyle = pal.wave;
            r.ctx.lineWidth = 2 + layer * 0.6;
            r.ctx.stroke();
            r.ctx.restore();
        }

        // حباب‌های آرام
        if (!session.bubbles.length) {
            for (let i = 0; i < 12; i++) {
                session.bubbles.push({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 3, sp: 0.02 + Math.random() * 0.05 });
            }
        }
        for (const b of session.bubbles) {
            b.y -= b.sp * 0.016;
            if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
            r.circle(b.x * W, b.y * H, b.r, { fill: pal.foam });
        }
    }

    function drawAnimals(r) {
        session.animals.forEach((a) => {
            const p = positionOf(a);
            a.size = p.radius;

            // سایهٔ نرم
            r.circle(p.x, p.y + p.radius * 0.72, p.radius * 0.72, { fill: 'rgba(0,0,0,0.13)' });

            // بدنهٔ دایره‌ای با گرادیان
            const body = r.radialGradient(p.x - p.radius * 0.3, p.y - p.radius * 0.35, p.radius * 0.15, p.x, p.y, p.radius, [
                { at: 0, color: '#ffffff' },
                { at: 0.35, color: a.color },
                { at: 1, color: shade(a.color, -0.25) }
            ]);
            r.circle(p.x, p.y, p.radius, { fill: body, stroke: 'rgba(255,255,255,0.85)', lineWidth: 2.5 });

            // ایموجی داخل
            const emojiSize = Math.round(p.radius * 1.15);
            const grayscale = a.clicked ? 0.45 : 1;
            r.emoji(a.emoji, p.x, p.y + p.radius * 0.04, emojiSize, {
                alpha: grayscale,
                rotate: Math.sin(session.t / 300 + a.phase) * 0.12
            });

            // حلقهٔ باید-کلیک‌شود؟ راهنمای ملایم در سطوح پایین
            if (a.shouldClick && !a.clicked && !a.missReported && a.bornAt > 0) {
                const pulse = 0.5 + 0.5 * Math.sin(session.t / 220);
                r.circle(p.x, p.y, p.radius + 4 + pulse * 3, {
                    stroke: 'rgba(255,255,255,' + (0.25 + pulse * 0.35).toFixed(3) + ')',
                    lineWidth: 2
                });
            }
        });
    }

    function drawEffects(r) {
        for (const e of session.effects) {
            const age = session.t - e.bornAt;
            const k = Math.min(1, age / (e.life || 700));

            if (e.kind === 'ripple') {
                const rad = 10 + k * 62;
                r.circle(e.x, e.y, rad, { stroke: 'rgba(255,255,255,' + (1 - k).toFixed(3) + ')', lineWidth: 3 * (1 - k) + 0.6 });
                r.circle(e.x, e.y, rad * 0.6, { stroke: 'rgba(255,255,255,' + (0.6 * (1 - k)).toFixed(3) + ')', lineWidth: 2 });
            } else if (e.kind === 'popup') {
                r.text(e.text, e.x, e.y - k * 26, {
                    size: 14, weight: '700', fill: e.color, align: 'center',
                    alpha: 1 - k
                });
            }
        }

        // فلش قرمز Miss روی کل صفحه
        if (session.missFlash > 0.01) {
            r.rect(0, 0, r.width, r.height, { fill: 'rgba(214,48,49,' + (session.missFlash * 0.30).toFixed(3) + ')' });
        }
    }

    function shade(hex, amt) {
        try {
            const h = String(hex).replace('#', '');
            const num = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
            let r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
            const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
            return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
        } catch (e) { return hex; }
    }

    // نقطه ورود رسم: هم از rAF (مرورگر) و هم از تست
    function renderFrame(frame) {
        const r = frame.renderer;
        if (!r) return;

        // در مرورگر، زمان را rAF جلو می‌برد (نرم‌تر)؛ تایمر منطقی پشتیبان است
        if (frame.dt && !session.drivenByRaf) session.drivenByRaf = true;
        if (frame.dt) advanceTime(frame.dt);

        drawWater(r);
        drawAnimals(r);
        drawEffects(r);
    }

    // ---------- تعریف بازی ----------
    const game = {
        key,
        useCanvas: true,
        canvasHost: prefix + '-area',
        roundTimeMs: (cfg) => cfg.durationSec * 1000,
        hintRestartsRound: false,

        buildRound(cfg) {
            session.cfg = cfg;
            session.rule = cfg.rule;
            session.seq = [];
            session.animals = [];
            session.effects = [];
            session.missFlash = 0;
            session.bubbles = [];
            session.t = 0;
            session.drivenByRaf = false;
            return { cfg };
        },

        renderRound() {
            session.theme = currentTheme();
            const instr = document.getElementById(prefix + '-instruction');
            if (instr) instr.innerHTML = `<span style="color:#d63031;">${ruleText(session.cfg)}</span>`;
            say('');

            // نوار زمان بالای بوم
            if (typeof clock !== 'undefined' && clock && typeof clock.bar === 'function') {
                clock.bar(prefix + '-timer-bar', session.cfg.durationSec * 1000);
            }

            // تایمر منطقی پشتیبان (در تست‌ها فعال، در مرورگر rAF جلو می‌برد)
            if (session.logicId) { try { clock.cancelEvery(session.logicId); } catch (e) {} }
            session.logicId = clock.every(() => {
                if (!session.ctl || session.ctl.status !== 'running') return;
                if (session.drivenByRaf) return;   // rAF زمان را جلو می‌برد
                advanceTime(50);
            }, 50);

            if (session.spawnId) { try { clock.cancelEvery(session.spawnId); } catch (e) {} }
            session.spawnId = clock.every(spawn, session.cfg.spawnDelayMs);
        },

        renderCanvas(frame, info, ctlCtx) {
            const r = ctlCtx && ctlCtx.renderer;
            if (!r) return;
            session.size = { width: r.width, height: r.height };
            renderFrame({
                dt: frame.dt,
                elapsed: frame.elapsed,
                width: r.width, height: r.height,
                renderer: r
            });
        },

        onCanvasResize(size) {
            session.size = { width: size.width, height: size.height };
        },

        onTimeout() {
            if (session.spawnId) { try { clock.cancelEvery(session.spawnId); } catch (e) {} session.spawnId = null; }
            if (session.logicId) { try { clock.cancelEvery(session.logicId); } catch (e) {} session.logicId = null; }
            session.animals = [];
            session.effects = [];
        },

        // کلیک‌ها از طریق reportTrial می‌روند؛ این فقط قرارداد کنترلر است
        validateRound() { return { correct: false }; },

        cleanup() {
            if (session.spawnId) { try { clock.cancelEvery(session.spawnId); } catch (e) {} session.spawnId = null; }
            if (session.logicId) { try { clock.cancelEvery(session.logicId); } catch (e) {} session.logicId = null; }
            session.animals = [];
            session.effects = [];
        }
    };

    const ctl = GameController.create({
        game,
        advanceMs: 0,
        deps: {
            rounds: () => 1,
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'واکنش و حافظه کاری فوق‌العاده‌ای داری!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    // API داخلی برای تست و ورودی بوم
    session.tapAnimal = tapAnimal;
    session.hitTest = hitTest;
    session.positionOf = positionOf;
    session.renderFrame = renderFrame;
    session.advanceTime = advanceTime;
    riverRangerSession = session;

    // اتصال کلیک بوم به منطق بازی
    function bindCanvasInput() {
        const r = ctl.renderer;
        if (!r || !r.canvas) return false;
        const canvas = r.canvas;
        canvas.style.touchAction = 'none';
        canvas.onclick = (ev) => {
            if (!session.ctl || session.ctl.status !== 'running') return;
            const local = r.toLocal(ev);
            const hit = hitTest(local.x, local.y);
            if (hit) {
                tapAnimal(hit.animal, hit.pos.x, hit.pos.y);
            } else {
                // کلیک روی آب: فقط موج بصری
                session.effects.push({ kind: 'ripple', x: local.x, y: local.y, color: '#ffffff', bornAt: session.t, life: 520 });
            }
        };
        return true;
    }

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();

    // رندرر بعد از start ساخته می‌شود
    if (!bindCanvasInput()) {
        if (typeof clock !== 'undefined' && clock && typeof clock.after === 'function') {
            clock.after(bindCanvasInput, 0);
        }
    }
}

// ============ Hooks ============
GAME_STARTERS.riverranger = startRiverRanger;
GAME_PAUSE_HOOKS.riverranger = () => {
    if (!riverRangerSession || !riverRangerSession.ctl) return;
    riverRangerSession.ctl.pause();
};
GAME_RESUME_HOOKS.riverranger = () => {
    if (!riverRangerSession || !riverRangerSession.ctl) return;
    riverRangerSession.ctl.resume();
};
GAME_HINT_RESUME_HOOKS.riverranger = () => {
    if (!riverRangerSession || !riverRangerSession.ctl) return;
    riverRangerSession.ctl.resume();
    riverRangerSession.ctl.hint();
};
GAME_CLEANUP_HOOKS.riverranger = () => {
    if (riverRangerSession && riverRangerSession.ctl) riverRangerSession.ctl.destroy();
    riverRangerSession = null;
};
